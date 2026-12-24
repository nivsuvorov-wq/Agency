# KEY OS — Background Job Queue Design v0.1

**Current-main status (2026-12-24):** queue migration 021 is registered in the active 001–025 manifest; whether it is applied to any database is UNKNOWN / NOT VERIFIED. Worker and scheduler are separate source entrypoints, not started by Event Core HTTP; no worker/scheduler npm start scripts or approved process-supervision contract exist. Worker handlers are limited to `system.noop.v1` and `calendar.meeting_reminder.v1`; reminder schema prerequisites are deferred. Generic workflow dispatch/execution is NOT_OPERATIONAL. Tests, Actions, database, worker, scheduler and deployment acceptance are NOT_RUN. Repository is PUBLIC; product is INTERNAL_PRODUCT / NOT_PRODUCTION_READY. The original INTERNAL_ONLY label below is historical.  
**Target:** Event Core (canonical backend)  
**Branch:** `feature/key-os-twenty-workspace-foundation`

## 1. Purpose

Define a durable, database-backed background job mechanism for work that must execute outside an HTTP request:

- meeting and task reminders;
- notification delivery;
- CRM and external-system synchronization;
- scheduled automation;
- retryable maintenance and projection work.

This queue is distinct from the employee-facing CRM work queue (tasks, leads, and follow-ups). It is infrastructure, not a user task list.

## 2. Architectural decision

Use PostgreSQL as the initial durable queue store. Do not introduce Redis, BullMQ, RabbitMQ, or a separate broker in this phase.

Reasons:

- Event Core already depends on PostgreSQL;
- job creation can participate in the same transaction as the business event (transactional enqueue/outbox);
- row locking and `FOR UPDATE SKIP LOCKED` support concurrent workers;
- one persistence and backup boundary reduces operational complexity.

The queue must remain behind an adapter so a broker can be introduced later if measured throughput or isolation requirements justify it.

## 3. Execution model

A worker is a separate process/runtime using the same canonical Event Core database. It is not started implicitly by an HTTP request and is not embedded in browser code.

Initial lifecycle:

`queued -> running -> succeeded`

Retry path:

`queued -> running -> retry_wait -> queued -> running`

Terminal failure:

`running -> dead`

Administrative cancellation:

`queued | retry_wait | dead -> cancelled`

A running job is owned by a time-limited lease. If its worker disappears, another worker may reclaim the job after the lease expires.

## 4. Job record contract

The future migration should create a queue table with, at minimum:

- `id`: UUID primary key;
- `job_type`: allowlisted stable handler key, never a dynamic module path;
- `payload`: versioned JSONB containing identifiers and non-sensitive execution parameters;
- `payload_version`: integer;
- `status`: constrained lifecycle state;
- `priority`: bounded integer;
- `run_at`: earliest eligible execution timestamp;
- `attempts`, `max_attempts`: bounded retry counters;
- `idempotency_key`: stable uniqueness boundary for enqueue;
- `created_at`, `updated_at`, `started_at`, `finished_at`;
- `locked_by`, `locked_until`, `heartbeat_at`: lease ownership;
- `last_error_code`: bounded, sanitized code (not raw exception text);
- `correlation_id`: traceable business-event identifier.

Do not put client names, phone numbers, emails, message bodies, access tokens, or arbitrary request bodies in queue payloads. Store references to canonical records and load authorized/minimal data at execution time.

## 5. Enqueue and transactional consistency

Business commands must enqueue follow-up work in the same database transaction as the event that requires it.

Example: when a meeting is created or rescheduled, the transaction writes the meeting change and the corresponding reminder job. If the transaction rolls back, neither is committed.

The enqueue operation must be idempotent. Replaying the same business command must not create duplicate jobs. A changed schedule must invalidate or supersede the prior scheduled reminder using a deterministic key/version tied to the meeting and reminder window.

Never rely on an in-memory timer as the durable source of truth.

## 6. Claiming and concurrency

Workers claim a bounded batch in a short transaction:

1. select eligible `queued` jobs whose `run_at <= now()`, ordered by priority then schedule/creation time;
2. lock candidates with `FOR UPDATE SKIP LOCKED`;
3. mark them `running`, assign worker identity and lease expiry, increment attempts;
4. commit before executing handlers.

Do not hold a database transaction open while calling external APIs.

A worker must heartbeat/extend its lease for long-running work. Lease extension is conditional on both job ID and current `locked_by` owner. A worker that lost its lease must not mark the job complete.

Expired leases are recoverable. Recovery must be safe if the original worker resumes late.

## 7. Delivery semantics and idempotency

The queue provides **at-least-once execution**, not exactly-once side effects.

Every handler that changes external or business state must be idempotent. Use a stable operation key at the destination or a local delivery ledger where the destination has no idempotency support.

A successful external call followed by a worker crash may cause a retry. The handler must detect/reconcile that case rather than duplicate the effect.

Do not claim exactly-once delivery.

## 8. Retry policy

Default policy:

- retry only transient failures (timeouts, connection resets, rate limits, selected 5xx);
- do not retry permanent validation, authorization, or unsupported-handler failures;
- exponential backoff with bounded jitter;
- respect a valid upstream `Retry-After` value, capped by policy;
- enforce per-type maximum attempts and maximum job age;
- move exhausted jobs to `dead` with a sanitized error code.

Retry configuration is per job type, with safe global ceilings. Never retry indefinitely.

## 9. Handler registry and safety

Handlers are registered in a static allowlist, e.g. `meeting.reminder.v1` or `notification.deliver.v1`.

Each handler declares:

- payload schema/version;
- maximum execution time;
- retry classification;
- idempotency strategy;
- whether it may call external services;
- required service identity/permissions.

Never accept a handler name, SQL fragment, URL, or executable code from a job payload.

Background jobs must not inherit a browser actor or trust actor IDs supplied by clients. Use a narrowly scoped service principal and re-check the relevant record state at execution time. A reminder for a deleted, cancelled, rescheduled, or no-longer-relevant record must become a safe no-op.

## 10. Observability and operations

Expose operational metadata, not client content:

- queued/running/retry/dead counts by job type;
- oldest eligible job age;
- execution duration and attempt count;
- lease expiry/reclaim count;
- failure codes and retry volume;
- worker heartbeat and last successful poll.

Keep a bounded job-attempt history or append-only operational event log. Sanitize errors; never persist raw provider responses, credentials, message bodies, or PII.

Dead jobs require a controlled inspect/retry/cancel operation with authorization and audit. A retry creates a new attempt on the same logical job and must preserve its idempotency identity.

## 11. Retention and resource limits

- Set maximum payload bytes and maximum execution duration.
- Bound claim batch size and concurrent handlers.
- Apply per-type concurrency limits to protect external APIs.
- Retain completed job metadata only for a documented period; purge/archive through a separate bounded maintenance job.
- Keep dead jobs long enough for investigation, with a defined retention limit.
- Backups and restore procedures must include queue state and be tested before production use.

## 12. Security and failure behavior

- Database access uses a dedicated least-privilege worker role.
- Worker secrets are supplied by the runtime secret manager, never stored in job rows.
- Queue tables are not exposed directly to browser clients.
- Missing/unknown handlers fail closed and become terminal failures.
- Database outage stops claiming; workers do not spin in a tight retry loop.
- Graceful shutdown stops new claims and allows bounded completion; unfinished leases expire and are reclaimed.
- Metrics/logs use job IDs and correlation IDs, not client identifiers or payload contents.

## 13. Implementation sequence

1. Approve this contract and the initial job types.
2. Add a forward-only PostgreSQL migration for queue and attempt/audit structures.
3. Implement a repository with enqueue, claim, heartbeat, complete, retry, dead-letter, and cancel commands.
4. Implement a static handler registry and worker loop with graceful shutdown.
5. Add deterministic unit, concurrency, retry, lease-expiry, idempotency, and PostgreSQL acceptance coverage.
6. Add operational read-only metrics and audited dead-job controls.
7. Only then connect meeting reminders and notification delivery.
8. Keep the system INTERNAL_ONLY until auth, least-privilege grants, monitoring, restore, and operational acceptance are complete.

## 14. Explicit non-goals

This design does not:

- create or modify CRM employee tasks;
- send email, push, SMS, or messenger notifications by itself;
- expose a public queue API;
- introduce a new message broker;
- promise exactly-once delivery;
- authorize production deployment or migration application.

## 15. Implementation checkpoint (2026-12-10)

Committed to the candidate branch:

- `apps/event-core/server/sql/009_background_job_queue.sql`: queue and attempt-history schema, indexes, lifecycle constraints, updated-at trigger.
- `apps/event-core/server/src/background-job-repository.mjs`: idempotent enqueue (accepts a transaction queryable), concurrent claim using `FOR UPDATE SKIP LOCKED`, lease heartbeat, completion, retry/dead transition, expired-lease recovery, cancellation.
- `apps/event-core/server/src/background-worker.mjs`: isolated worker process, bounded concurrency, static handler allowlist, lease heartbeat, bounded exponential retry, graceful shutdown.
- `apps/event-core/server/package.json`: `start:worker` script.

The initial allowlist contains only `system.noop.v1`. No meeting, notification, email, push, or external integration handler is connected yet.

**Validation boundary:** source files were re-fetched from GitHub after commit. Automated tests, PostgreSQL acceptance, migration execution, deployment, load testing, and production security review have not been run. The migration is a candidate file only and must not be applied until the migration chain and grants are reviewed.


## 16. PostgreSQL acceptance coverage

The queue migration is numbered `020_background_job_queue.sql` to follow the existing Event Core migration chain (001–019). The earlier conflicting 009 filename was removed.

The existing disposable PostgreSQL 16 acceptance runner now invokes a dedicated queue assertion module. Coverage includes:

- migration replay in an isolated schema;
- duplicate enqueue and idempotency-key payload conflict;
- two concurrent workers claiming disjoint jobs;
- heartbeat and completion lease-owner fencing;
- simulated worker crash and expired-lease recovery;
- retry_wait and max-attempt dead-letter transition;
- attempt-history outcomes;
- transactional enqueue rollback;
- invalid handler-key and oversized-payload rejection.

The acceptance runner remains fail-closed: it requires explicit destructive-test opt-in, a loopback PostgreSQL database named `keyos_test`, user `keyos_test`, PostgreSQL 16, and an empty public schema.

**Execution status:** tests were added and wired into the runner, but no PostgreSQL server or test execution was available during this code-edit session. Do not treat the suite as passing until the safe runner reports PASS on the disposable PostgreSQL 16 target.


## 17. Durable scheduler — implementation checkpoint (2026-12-10)

A first scheduler layer has been added on top of the PostgreSQL background queue.

### Scope

- `key_job_schedules` stores one-shot or fixed-interval schedules.
- `key_job_schedule_occurrences` records each materialized occurrence and links it to the resulting background job.
- `createJobSchedulerRepository` supports create, pause, resume, cancel, and due materialization.
- Materialization locks due schedule rows with `FOR UPDATE SKIP LOCKED`, inserts the background job through the same PostgreSQL transaction, records the occurrence, and advances/disables the schedule atomically.
- Concurrent scheduler processes cannot materialize the same locked schedule row.
- Recurring schedules use a fixed elapsed-time interval (60 seconds to one year). After downtime, missed ticks are coalesced: one occurrence is enqueued and the next tick advances to the first future interval. This deliberately avoids a catch-up storm.
- `src/job-scheduler.mjs` is a separate polling process; start with `npm run start:scheduler`. Configure `DATABASE_URL`, optional `PGSSL=disable` for local development, `KEY_SCHEDULER_POLL_MS`, and `KEY_SCHEDULER_BATCH_SIZE`.

### Deliberate limitations

- No cron expressions, local-wall-clock schedules, timezone/DST recurrence, calendar rules, or per-user quiet hours yet.
- No UI/API endpoints for schedule administration yet.
- The scheduler only materializes jobs. The background worker still has an explicit handler allowlist containing only `system.noop.v1`; business jobs will fail closed until their handler and payload contract are registered.
- A recurring interval is elapsed-time based, not “every day at 09:00 local time”.
- No migration was applied to a live database and no process was deployed.

### Acceptance coverage

The PostgreSQL acceptance runner now includes isolated-schema assertions for one-shot materialization, competing scheduler instances, occurrence uniqueness, recurring interval coalescing, pause/resume, cancellation, and input validation. The test module is committed but **has not been executed**; PostgreSQL 16 acceptance remains pending.


## 18. Meeting Reminder Engine — implementation checkpoint (2026-12-10)

The calendar now enqueues durable reminder jobs in the same PostgreSQL transaction as event creation or update.

### Delivery contract

- Every scheduled event creates two jobs per attendee: 24-hour and 1-hour reminders.
- Jobs use the allowlisted handler `calendar.meeting_reminder.v1`.
- The worker re-reads the canonical event and attendee at delivery time. It only creates an Inbox notification when the event is still scheduled, has the exact version captured by the job, starts in the future, and the recipient remains an attendee who has not declined.
- Event edits increment the event version. The edit transaction enqueues new reminder jobs for the current attendee set. Old jobs are not physically deleted; they safely complete as stale no-ops.
- Cancelled/completed events enqueue no new reminders, and previously queued jobs become stale no-ops.
- Inbox deliveries are persisted in `key_calendar_reminder_notifications` and are merged into the existing CRM notification list. Existing per-user read receipts continue to work.
- Unique (actor_id, notification_key) plus `ON CONFLICT DO NOTHING` makes handler delivery idempotent under at-least-once worker execution.

### Files

- `sql/036_calendar_reminder_notifications.sql`
- `src/meeting-reminder-handler.mjs`
- `src/crm-calendar-event-repository.mjs`
- `src/background-worker.mjs`
- `src/crm-notification-repository.mjs`
- `tests/meeting-reminder-postgres-assertions.mjs`

### Limitations

This delivers to the in-app Inbox only. Email, push, SMS, and messenger delivery are not implemented. Jobs are not physically cancelled on edit; version fencing is the safety mechanism. The reminder text contains the scheduled start timestamp in ISO UTC format. No migration has been applied to a live database and no worker has been deployed.

### Verification status

PostgreSQL assertions cover create/reschedule, both reminder offsets, idempotent delivery, stale-version fencing, declined attendee suppression, and cancellation. The suite has been added to the existing PostgreSQL acceptance runner but has **not been executed**. Treat runtime behavior as unverified until the disposable PostgreSQL 16 acceptance runner passes.


## Current-main correction — worker/scheduler invocation and workflow handler boundary (2026-12-24)

The historical instruction above to use `npm run start:scheduler` must not be used as a current package command. Current-main Event Core `package.json` has no `start:worker` or `start:scheduler` scripts. The source entrypoints are `src/background-worker.mjs` and `src/job-scheduler.mjs` under the canonical candidate Event Core package; direct Node invocation is technically possible from that package directory, but no approved deployment/supervision contract is established.

The current worker handler allowlist remains `system.noop.v1` and `calendar.meeting_reminder.v1`; attachment scan recovery is separate. Neither `crm.workflow.trigger.dispatch.v1` nor `crm.workflow.execute.v1` is registered. The scheduler materializes recurring schedules only; it does not dispatch the transactional workflow outbox or execute workflow steps. Do not infer generic workflow automation from queue, scheduler, execution repository or contract source presence. See the current-main Runtime Configuration Contract and Implementation Catalog for the exact process/configuration boundary.

## Current-main notification and reminder delivery correction — 2026-12-24

This correction supersedes the historical implementation claims in §§18 and earlier wherever they imply that calendar reminders or the notification inbox are currently available through the first-slice application.

- **Notification read model:** `crm-notification-repository.mjs` exists in source and derives inbox candidates from assignment/task audit, due tasks, workflow notifications, meeting invitations/reminder rows, first-response policy, showing follow-up and manager operations/KPI signals. It reads per-actor receipts from `key_notification_receipts` and marks a key read with an actor-scoped upsert. This is source behavior only.
- **No mounted notification surface:** current `first-slice-crm-runtime.mjs` does not construct or inject the notification repository; current `crm-http.mjs` has no `/api/crm/notifications` route; current Local Admin BFF has no notification route pattern and the current 17 authenticated-workspace callers contain no notification caller. Historical notification UI/BFF/HTTP matrices describe earlier candidate snapshots, not current main.
- **Calendar producer boundary:** `crm-calendar-event-repository.mjs` contains reminder enqueue logic for `calendar.meeting_reminder.v1`, but the calendar repository is not composed by the current first-slice runtime and calendar routes are absent. Its current constructor does not implement the previously proposed `scheduleReminders` option; do not claim that option disables enqueueing. No current first-slice request can reach this producer.
- **Worker handler:** `background-worker.mjs` registers `calendar.meeting_reminder.v1`; the handler re-reads event/version/attendee state and inserts an in-app row into `key_calendar_reminder_notifications` with an actor/key uniqueness guard. It does not send email, push, SMS or messenger messages.
- **Schema gate:** active migration manifest remains 001–025. Calendar event/reminder schema is deferred; the historical `sql/036_calendar_reminder_notifications.sql` path is absent from current main. The handler and notification repository therefore must not be treated as database-ready or operationally accepted.
- **Scheduler distinction:** `job-scheduler.mjs` only materializes recurring `key_job_schedules`; calendar event code enqueues reminder jobs directly through the queue repository. The scheduler is not a notification dispatcher, and the worker is not an external provider delivery service.

**Current disposition:** notification inbox and calendar reminders are **SOURCE PRESENT / NOT COMPOSED OR ROUTED / SCHEMA NOT ACCEPTED / NOT DEPLOYED**. External-channel delivery is **NOT IMPLEMENTED**. Preserve these sources as provenance; do not expose routes, enable a producer, apply deferred migrations or provision a provider during inventory. Static source/document review only; no tests, Actions, database, migration, worker, scheduler, browser, provider or deployment was run.

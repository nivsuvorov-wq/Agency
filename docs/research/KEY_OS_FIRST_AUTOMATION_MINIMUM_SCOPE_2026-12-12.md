# KEY OS — first automation: minimum useful scope

Date: 2026-12-12  
Status: implemented narrow inbox projection; static review only, no tests or runtime verification.

## Decision

Do **not** implement task-overdue automation as a new workflow. It already exists as a derived notification in `crm-notification-repository.mjs`: open tasks due within the next 24 hours are surfaced to the assigned agent, and managers can see team tasks. Past-due tasks are marked `task_overdue`. Read state reuses `key_notification_receipts`. A new scheduler, worker handler, workflow definition, run table or notification table would duplicate existing behavior.

The first useful automation gap is instead:

**First-response SLA inbox signal** — surface leads that have been assigned but have no outbound interaction after the configured `first_response` threshold.

This is the best first slice because:
- the business rule already exists in `crm-workflow-automation-repository.mjs: preview()`;
- the `first_response` policy and manager-editable threshold already exist;
- the notification inbox already supports derived notification items and read receipts;
- it needs no external provider, no new aggregate and no scheduled execution to appear when the inbox is read;
- the rule can reuse existing scoped lead/contact joins and existing notification read-state.

## Existing KEY OS behavior confirmed

### Task overdue is already surfaced

`crm-notification-repository.mjs:list()` derives:
- `task_due_soon` for open tasks due within 24 hours;
- `task_overdue` for open tasks whose `due_at` is in the past;
- agent scope by `assigned_to`;
- manager scope across the team;
- stable notification key based on task ID and due timestamp;
- read/unread state through `key_notification_receipts`.

Therefore a separate overdue-task workflow would add no meaningful capability in the first release.

### First-response policy exists but is preview-only

`crm-workflow-automation-repository.mjs:preview()` selects leads where:
- a responsible agent is assigned;
- `received_at` is older than configured `first_response.threshold_minutes`;
- there is no outbound interaction for that lead.

It returns a suggested action, but it does not create an inbox notification or perform a side effect. The policy is manager-configurable (enabled + threshold).

The existing workflow notification path supports only explicit workflow definitions and currently has `notify_manager` / `notify_assignee` actions. Its `minEventAgeMinutes` deferral is not a durable scheduled continuation in that legacy engine. Do not extend it for this simple read-model requirement.

## Donor comparison: Twenty

Official Twenty workflow documentation confirms:
- scheduled/time-based triggers;
- record search with filter conditions and bounded result count;
- filter/branch actions;
- create/update record actions;
- delay/wait actions;
- send email and other communication actions;
- workflow run/step logs.

Twenty could express a scheduled first-response check as schedule → search records → filter/branch → notify. That is a useful behavioral reference for future cross-system or side-effecting workflows.

For KEY OS, this first signal is simpler: the candidate set is already a deterministic SQL read model, and the notification inbox already projects derived operational signals. A scheduled workflow would introduce avoidable delivery state and duplicate the inbox query. Independently adapt the useful donor principles—explicit trigger/condition semantics, bounded batches, traceable run outcomes—only when an actual action requires them.

## Minimal first slice

Add one derived notification family to the existing inbox query:
- kind: `first_response_sla`;
- title: overdue first response;
- entity: lead;
- recipient: currently responsible agent; manager may see team-wide candidates if manager inbox policy permits;
- condition: policy enabled, assigned lead, `received_at < now() - threshold`, and no outbound interaction;
- stable key: lead ID + policy key + threshold/config revision or a stable policy-period identity, so read state behaves predictably when threshold changes;
- subject/message: minimal client name and elapsed duration; no contact PII beyond the existing inbox conventions;
- read state: existing `key_notification_receipts`;
- query: bounded, scoped, indexed where possible; preserve manager/agent visibility rules.

No automatic task creation, lead reassignment, client message, email, or manager escalation in this slice. No new scheduler/worker, workflow execution, notification persistence table, domain entity or queue.

## Important semantic safeguards

1. An outbound interaction is the existing first-response evidence. Inbound messages, missed calls and internal notes do not count unless current business policy explicitly changes.
2. The threshold is evaluated against current policy at read time. This is an operational alert, not an immutable SLA breach ledger.
3. If the assigned agent changes, the current responsible agent sees the signal; this is not historical attribution.
4. If any outbound interaction exists, the signal disappears. This is not a claim that the response was timely; if timeliness audit is later required, persist a separate first-response timestamp/cohort fact.
5. The notification must not create duplicate receipts or a new notification table.
6. Manager visibility must follow the existing notification inbox contract, not leak records beyond manager scope.
7. Query result is bounded and deterministic; include elapsed time and reference timestamp.

## Implementation checkpoint

Implemented in `crm-notification-repository.mjs`:
- Added a bounded query using the existing enabled `first_response` policy and its current threshold.
- Includes only assigned leads with no outbound interaction after the lead's current policy threshold has elapsed.
- Agents see only leads currently assigned to them; managers see team-wide candidates under the existing manager inbox scope.
- Projects a stable notification key from lead ID + threshold + policy update timestamp, and reuses the existing per-user read receipt table.
- Uses the threshold-crossing timestamp as the notification's `created_at`; message displays elapsed minutes.
- Merges the projection into the existing inbox list; no new notification persistence or domain table was introduced.

Static follow-up review confirmed the query is included in the Promise result destructuring and merged into the returned items. This is not SQL/runtime verification.

## Remaining verification

- Add focused unit and PostgreSQL acceptance assertions when test execution is authorized.
- Confirm the deployed schema has `key_crm_workflow_policies.updated_at` and that the policy seed exists (source indicates this contract, but no DB was queried).
- Validate inbox UI presentation of the new `first_response_sla` kind when UI rendering is next addressed.

Do not modify:
- workflow definition schema or action registry;
- migrations 045–054;
- background job queue, scheduler or worker;
- workflow execution/effect/wake/provider registry architecture;
- task or lead domain aggregates.

## Verification

Static source review only. No tests, GitHub Actions, database migration, runtime, deployment or production access were used. The code change is committed on the PR branch and is not operationally verified.


## Current-main notification availability correction — 2026-12-24

The historical statements above that task-overdue and first-response SLA items are already surfaced by a current notification inbox are **not true of current main**. They describe a source/branch implementation, not a mounted first-slice capability.

- Current `crm-notification-repository.mjs` (blob `6f76191f4c27820c69f451bcbfe5a7267dca915b`) is source-present, but `first-slice-crm-runtime.mjs` (blob `c86e4663618bb48519ed4fb0397c5236093d2d3e`) does not compose it; current `crm-http.mjs` (blob `78342539c6dfb989189b54251260a24f052ea433`) has no notification route; Local Admin BFF/server/app have no notification route or inbox UI.
- The active manifest 001–025 does not define the notification/calendar/workflow tables queried by this repository. In particular, `key_calendar_events` and attendees are in deferred calendar migration 035; `key_calendar_reminder_notifications` is deferred migration 036; workflow notification schema is in deferred migration 032. `key_notification_receipts` has no definition in the active 001–025 migration set.
- The repository's task-due, first-response, calendar invitation/reminder and workflow notification projections are therefore not a usable current-main inbox. The source must not be treated as operational until schema prerequisites, composition, HTTP/BFF/UI and acceptance are reconciled.
- The worker's `calendar.meeting_reminder.v1` handler is registered in source, but it writes only an in-app notification row requiring deferred migration 036; it does not send email, push or external provider messages. Calendar event producer/runtime is not composed.
- No new scheduler, worker handler, notification table or workflow should be added merely to duplicate this dormant source. Reassess the minimum slice only after a concrete owner-approved use case and current-main vertical-slice plan.

This correction supersedes the earlier "already exists" decision as a current availability claim. It does not change the business rule, create a notification route, activate migrations or authorize implementation. Tests, Actions, runtime, browser and PostgreSQL remain NOT_RUN.

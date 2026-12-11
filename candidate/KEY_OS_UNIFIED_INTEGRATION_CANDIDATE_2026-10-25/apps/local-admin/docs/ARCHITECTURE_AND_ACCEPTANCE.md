# KEY OS Local Admin — architecture and acceptance contract

**Status:** internal design baseline, not a production specification.  
**Scope:** localhost admin candidate with two mutually exclusive modes. This document does not approve production use, real client data or external exposure.

## 1. Current architecture

Local Admin has two mutually exclusive modes. The diagram below describes only `LOCAL_DEMO_ONLY`; it is not the architecture used when Event Core auth mode is enabled.

```text
Browser UI (public/index.html, styles.css, app.js)
            |
            | same-origin JSON over HTTP
            v
HTTP / transport layer (src/server.mjs)
  - local host/origin guard
  - request parsing and response mapping
  - API routes and security headers
            |
            v
Application service (src/application/key-os-service.mjs)
  - validation and use cases
  - lead/task/event business rules
  - audit intent
            |
            v
Repository adapter (src/repositories/local-json-repository.mjs)
  - read/list operations
  - transaction boundary for local mutations
  - entity-specific transaction operations
  - optimistic concurrency contract
            |
            v
LocalStore (src/store.mjs) -> Local JSON file (data/dev-store.json)
  - schema guard, serialized write queue, atomic file replacement
```

The browser is served by the same Local Admin process in both modes. In `LOCAL_DEMO_ONLY`, no external database, CRM or authentication/session service is connected. In `EVENT_CORE_AUTH`, Local Admin switches to a separate same-origin BFF path and does not initialize the local JSON repository.

## 1A. Optional Event Core authentication mode

When both `KEY_EVENT_CORE_URL` and `KEY_EVENT_CORE_ORIGIN` are configured, `src/server.mjs` creates the loopback-only `event-core-auth-proxy`. In this mode:

- `LocalJsonRepository` is not initialized and demo API routes return `404 demo_api_disabled`.
- Browser authentication uses Event Core employee login and MFA; the BFF forwards only explicit authentication and CRM routes.
- The BFF validates route, method and query allowlists, replaces browser Origin with the configured exact Event Core Origin, forwards the opaque session cookie and in-memory CSRF token, and does not persist them.
- Event Core `server/src/server.mjs` composes employee-auth and first-slice CRM runtimes and mounts `crmRuntime.handleCrmRequest` into `createKeyHttpServer`.
- Event Core owns authoritative identity, authorization, CRM repositories, PostgreSQL transactions and audit writes.

This path is source-wired but remains `INTERNAL_ONLY`. It has not been runtime-accepted in this environment. See `docs/security/KEY_OS_LOCAL_ADMIN_EVENT_CORE_INTEGRATION_AUDIT_2026-12-12.md` for the static BFF and route-family trace.

## 2. Current API contract

All write payloads must be JSON objects and are limited to 64 KiB. Error responses use `{ "error": "stable_code" }` where applicable.

| Method / path | Current purpose | Key acceptance conditions |
|---|---|---|
| `GET /api/health` | Local runtime status | Explicitly reports `LOCAL_DEMO_ONLY`, local JSON storage, and `productionConnected: false` |
| `GET /api/dashboard` | Counts and recent audit entries | Counts derived from persisted current snapshot |
| `GET /api/leads` | List leads | Returns `{ items: [...] }` |
| `POST /api/leads` | Create synthetic lead | Name and phone or email required; email format checked; explicit status must be allowed; audit entry written |
| `PATCH /api/leads/:id` | Update status/assignee | Requires `expectedVersion`; missing version returns 428; stale version returns 409; successful update increments `version` and writes audit |
| `GET /api/tasks` | List tasks | Returns `{ items: [...] }` |
| `POST /api/tasks` | Create task | Lead must exist; title required; omitted due date remains unscheduled; supplied date has explicit timezone |
| `PATCH /api/tasks/:id` | Update status/due date | Requires `expectedVersion`; stale version returns 409; successful update increments `version` and writes audit |
| `GET /api/events` | Read event ledger | Returns `{ items: [...] }` |
| `POST /api/events/ingest` | Test event ingestion | Required provider, external ID and type; dedupe identity is provider + external ID + type; replay increments delivery count |
| `GET /api/audit` | Read recent audit entries | Returns up to 200 most recent entries |

## 3. Domain invariants to preserve

1. No real personal/client data in this sandbox; seed and tests use synthetic values.
2. Never invent a task due date. Missing date means `unscheduled: true` and `dueAt: null`.
3. An event replay with the same provider, external ID and type does not create a second ledger row; it increments the existing delivery count.
4. The same external event ID from a different provider is a different identity in this local harness.
5. A task cannot be created for a nonexistent lead.
6. Mutations and their local audit entries are persisted together in the same JSON-store mutation.
9. Lead/task updates require the version the caller read; stale updates return a conflict and do not write audit.
7. If a local persistence operation fails, the in-memory snapshot is restored to the previous value.
8. Local JSON atomic replacement is not equivalent to a database transaction, cross-process locking, or a tamper-resistant audit log.

## 4. Current architectural debt

### A. Local JSON persistence applies only to Demo mode

HTTP routes call `KeyOsService`; the service owns validation and use-case rules; repository adapters own reads and mutation transactions. In `LOCAL_DEMO_ONLY`, `LocalJsonRepository` is the active adapter and serializes a whole JSON snapshot. It is not the persistence layer in `EVENT_CORE_AUTH`. Event Core has its own canonical PostgreSQL repositories and migrations; those remain subject to database and release acceptance.

**Before any Event Core runtime acceptance:** configure a disposable PostgreSQL database and required secrets/origins, review migrations, confirm trusted session and actor mapping, and run authorized database acceptance. Do not use production credentials or real client data. See the Event Core integration audit.

### B. Demo-mode authorization is absent; Event Core mode delegates authorization

`LOCAL_DEMO_ONLY` has no employee identity or server-side CRM authorization and is synthetic-data-only. `EVENT_CORE_AUTH` delegates identity, role/action authorization and resource scoping to Event Core; Local Admin's BFF is not an authorization authority. The Event Core path is source-wired but not runtime-accepted. See `docs/security/KEY_OS_LOCAL_ADMIN_EVENT_CORE_INTEGRATION_AUDIT_2026-12-12.md`.

### C. Authentication and organization scope

There is no login in `LOCAL_DEMO_ONLY`. `EVENT_CORE_AUTH` uses Event Core employee accounts, MFA, opaque server-side sessions and CSRF/Origin verification. Both modes must remain loopback-only and must not be exposed to a LAN, public URL, tunnel or reverse proxy. Production remains prohibited until identity/session, authorization, CSRF/Origin, secret management, audit, backup/restore and operational gates pass.

### D. Demo audit log is a development log only

Audit entries are stored in the same mutable JSON document and can be edited by anyone with filesystem access. This is not an immutable or tamper-evident compliance log.

### E. UI has no browser automation acceptance yet

API integration tests do not prove modal behavior, keyboard navigation, layout at different viewport sizes, accessibility, browser console cleanliness, or the user-visible behavior after a failed request. Add browser smoke tests when a browser automation runtime is available; otherwise keep manual QA explicitly pending.

## 5. Acceptance checklist for the future laptop

### Startup and environment
- [ ] Confirm Node.js major version is 20 or newer.
- [ ] Extract archive and run `npm start` from project directory.
- [ ] Confirm the server binds to loopback and opens at `http://127.0.0.1:4173`.
- [ ] Confirm `/api/health` reports local demo mode and no production connection.
- [ ] Confirm invalid `HOST` values and invalid `PORT` values fail safely.

### UI flows
- [ ] Navigate among Overview, Leads, Tasks, Events, and Audit.
- [ ] Verify “Все лиды” only navigates; the explicit quick action opens the lead form.
- [ ] Create a synthetic lead; verify validation and list/dashboard refresh.
- [ ] Change lead status and assignee; verify reload persistence.
- [ ] Create a task without a date; verify it is marked unscheduled.
- [ ] Assign a task date; verify local input time is represented correctly after refresh.
- [ ] Complete and reopen a task.
- [ ] Submit an event twice with the same identity; verify delivery count increments and row count does not.
- [ ] Verify search and status filters.
- [ ] Test empty/error states, keyboard focus, modal close/cancel, and narrow viewport.

### Persistence and failure behavior
- [ ] Restart server and verify test records remain.
- [ ] Inspect the generated store file only with synthetic data.
- [ ] Simulate invalid JSON store content using a copy; verify startup fails without overwriting the original file.
- [ ] Verify request validation errors are shown clearly in the UI.
- [ ] Confirm no uncaught errors in the browser console or server terminal during normal flows.

### Security boundary
- [ ] Confirm foreign Host/Origin requests are rejected.
- [ ] Confirm oversized/non-JSON write requests are rejected.
- [ ] Confirm the server is not reachable from another device or network interface.
- [ ] Do not connect real client data.

## 6. Release gates

### Gate A — local prototype
- Automated API tests pass.
- Browser smoke tests and the laptop checklist pass.
- UI issues are fixed and regression tests added.

### Gate B — database adapter prototype
- Repository/service boundary is approved.
- PostgreSQL migrations are repeatable against a disposable test database.
- Acceptance tests cover transaction rollback, concurrent duplicate event delivery, referential integrity, and audit consistency.
- No claim of live PostgreSQL acceptance until the suite has actually run against PostgreSQL.

### Gate C — shared/internal deployment
- Authentication/session, role permissions, organization isolation, backup/restore, operational logging, migration rollback, and security review are complete.
- Threat model and data-retention requirements are documented.

### Gate D — production
- Explicit release approval after all applicable blockers and tests are cleared.
- This document and the current local prototype do not constitute that approval.

## 7. Team scaling baseline (10–50 agents)

See [`SCALING_BLUEPRINT.md`](./SCALING_BLUEPRINT.md) for the proposed modular-monolith boundary, users/memberships/roles, organization scoping, assignment model, optimistic concurrency, transactional audit, event idempotency, release gates and open business decisions.

A PostgreSQL schema draft is available at [`db/migrations/001_team_scaling_schema_draft.sql`](./db/migrations/001_team_scaling_schema_draft.sql). It is a design artifact only: it has **not** been executed against PostgreSQL, reviewed for a production deployment, or approved as the final business schema. Do not apply it to a live database.

The current running prototype still uses the local JSON snapshot/mutation API and has no authentication, membership checks, server-enforced per-record permissions, or multi-process concurrency guarantees. These are blockers before shared use and real client data.

## Preliminary team access policy

The owner selected a preliminary direction: agents see only leads assigned to them; only managers/admins may reassign leads. This is documented, not yet enforced by the current local prototype. See `decisions/ACCESS_POLICY_PRELIMINARY.md` for the policy and acceptance tests. Authentication, server-side per-record authorization, organization isolation, transactional audit, and IDOR tests are prerequisites before any shared use or real client data.

## 6.1 Service/repository extraction status — 2026-10-23

- Added `src/application/key-os-service.mjs` for lead, task, and event use cases.
- Added `src/repositories/local-json-repository.mjs` as the development persistence adapter.
- HTTP route handlers no longer manipulate the persisted document or encode domain mutations directly.
- Added direct application-service tests for validation, persistence/audit, and event idempotency.
- Still missing: authenticated actor context, authorization policies, live PostgreSQL acceptance, SQL integration tests against a disposable database, pagination/filter contracts, and real browser tests. The preliminary lead visibility policy is not implemented by this refactor.


## PostgreSQL adapter draft — 2026-10-23

- Added `src/repositories/postgres-repository.mjs` with explicit SQL-backed reads, transaction-scoped inserts/updates, optimistic concurrency, transactional audit, organization scoping, and atomic event delivery deduplication.
- Changed event ingestion use case to use one atomic `upsertEvent` repository operation rather than a pre-read followed by insert/update; this avoids the pre-check race in the PostgreSQL path.
- Added `scripts/migrate-postgres.mjs` with an explicit internal-only opt-in and `pg` package declaration. It has not been executed against any database.
- Added fake-pool contract tests covering rollback on audit failure, organization/version conditions in update SQL, and required organization scope.
- Verification: `npm test` 15/15 PASS; syntax checks passed.
- Not verified: PostgreSQL server connectivity, migration execution, real constraints, real concurrent delivery behavior, auth/session, and runtime adapter integration.


### Authentication schema draft (not active)

Migration `docs/db/migrations/002_auth_credentials_sessions_draft.sql` adds password-hash metadata and an `auth_sessions` table with hashed opaque session/CSRF tokens, expiration and revocation constraints. This migration has only static contract tests; it has not been executed against a PostgreSQL server. No auth service or middleware exists, and the Local JSON runtime is unchanged. Keep `INTERNAL_ONLY`.

# Calendar runtime / HTTP integration — static review

Date: 2026-12-14  
Branch: `feat/calendar-showing-runtime-http`  
Dependency chain: PR #180 → PR #181 → PR #182

## Implemented in this slice

- `first-slice-crm-runtime.mjs` composes the existing `createCrmCalendarEventRepository` over the canonical Event Core pool.
- Reminder scheduling is explicitly disabled in the composition: `scheduleReminders: false`.
- `authz.mjs` exposes calendar capabilities only to agent and manager roles:
  - `calendar.read`
  - `calendar.event.create`
  - `calendar.event.update`
  - `calendar.event.attendance`
  - `calendar.event.respond`
- `crm-http.mjs` exposes:
  - `GET /api/crm/calendar/events?from=&to=&assigneeId=`
  - `POST /api/crm/calendar/events`
  - `PATCH /api/crm/calendar/events/:eventId`
  - `POST /api/crm/calendar/events/:eventId/attendance`
  - `POST /api/crm/calendar/events/:eventId/response`
- Mutations fail closed if request-integrity/CSRF verification is unavailable or rejects the request. The named capability check follows request-integrity validation.
- List range is bounded to 42 days. Agents cannot submit a manager-only `assigneeId` filter. Repository SQL remains authoritative for assigned-lead, responsible-agent, attendee and manager scope.
- Repository errors are mapped to safe 4xx responses for invalid commands, missing resources and calendar conflicts; SQL internals are not exposed.

## Tests prepared

- HTTP contract tests cover range validation, agent filter scope, named capabilities, CSRF rejection, create replay status, attendance and attendee response routing.
- Authz tests cover agent/manager allow and admin deny.
- Runtime test exercises an actual Node HTTP request and confirms the composed calendar repository receives the read query.

## Not included

- Local Admin BFF route allowlist is not yet extended.
- Local Admin browser UI is not implemented.
- Calendar migrations 028/030/032/033 remain inactive pending PR #180/#181 acceptance.
- Reminders remain disabled pending migration 036, worker registration and delivery acceptance.

## Verification boundary

This review is based on GitHub source inspection and authored test contracts. No Node test, PostgreSQL acceptance, browser test, CI workflow, migration execution, production database or production service was run. PR #182 is a source integration candidate, not an accepted runtime deployment.

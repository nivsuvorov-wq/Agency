# Local Admin ↔ Event Core HTTP Route Contract Matrix

**Date:** 2026-12-13  
**Status:** STATIC SOURCE REVIEW / NOT RUNTIME ACCEPTANCE  
**Scope:** Current default-branch source for Local Admin authenticated workspace, BFF proxy allowlist and Event Core CRM HTTP handler.  
**Release boundary:** INTERNAL_ONLY / NOT PRODUCTION APPROVED.

## 1. Executive result

The nine direct authenticated-workspace `crmRequest()` call sites found in `apps/local-admin/public/app.js` currently map to routes and methods admitted by the BFF proxy. The core first-slice calls are:

- `GET /api/crm/me`
- `GET /api/crm/leads?limit=50`
- `GET /api/crm/agents?limit=100`
- `GET /api/crm/tasks?limit=50`
- `PATCH /api/crm/tasks/:taskId/status`
- `GET /api/crm/leads/:leadId/assignment`
- `POST /api/crm/leads/:leadId/assignment`
- `POST /api/crm/leads`
- `POST /api/crm/leads/:leadId/interactions`

This is a narrower and more accurate finding than treating every legacy/demo UI route as an authenticated CRM call. Local Admin has two distinct modes: `EVENT_CORE_AUTH` and `LOCAL_DEMO_ONLY`. When the Event Core proxy is configured, the legacy local-demo API returns `demo_api_disabled`; the CRM workspace uses its own authenticated request helper.

## 2. BFF route allowlist

| Route | Allowed methods | Query keys | UI caller found |
|---|---|---|---|
| `/api/crm/me` | GET | none | Yes |
| `/api/crm/agents` | GET | limit | Yes |
| `/api/crm/leads` | GET, POST | limit, before | Yes |
| `/api/crm/leads/:uuid` | GET | none | No direct call found |
| `/api/crm/leads/:uuid/assignment` | GET, POST | none | Yes |
| `/api/crm/leads/:uuid/interactions` | POST | none | Yes |
| `/api/crm/tasks` | GET | limit, before | Yes |
| `/api/crm/tasks/:uuid` | GET | none | No direct call found |
| `/api/crm/tasks/:uuid/status` | PATCH | none | Yes |

BFF rejects unknown paths with 404, disallowed methods with 405, unsupported/duplicate query parameters with 400, unauthenticated CRM calls with 401, and mutating CRM calls without a valid CSRF token with 403. Mutations require an object body and are size-limited.

## 3. Event Core handler coverage

The current `crm-http.mjs` handler recognizes `/api/crm/me`, `/api/crm/agents`, leads, tasks and contacts. It implements the first-slice lead/task routes above, with principal-derived identity, role checks and mutation verification.

Additional source-level observations:

- `GET /api/crm/contacts/:id` exists in Event Core, but the BFF does not expose it and no direct authenticated-workspace caller was found. This is a deliberate least-privilege boundary unless/until a UI use case is approved.
- `/api/crm/contacts` collection GET is not implemented as a list route; it returns not found.
- The BFF and Event Core do not expose broad write access to contacts or arbitrary CRM resources.
- The BFF is not to be expanded merely to make a dormant UI control appear functional.

## 4. Authentication, cookie, CSRF and Origin contract

Source review confirms:

- BFF forwards the session cookie without persisting it.
- BFF forwards a syntactically valid `x-csrf-token` for mutation requests.
- Browser Origin is not trusted as the upstream Origin; BFF sends the configured exact Event Core HTTPS origin.
- Redirects are manual; responses are bounded.
- CRM routes require a session cookie; CRM mutations additionally require CSRF.
- The session cookie attributes are set by the Event Core auth response and preserved through the BFF response path.

This is source evidence only. It does not prove browser cookie acceptance, proxy/TLS deployment behavior, CSRF lifecycle, or session revocation against a live server.

## 5. MFA allowlist correction

A source mismatch was found: the BFF previously allowlisted three MFA endpoints (`enrollment/start`, `enrollment/confirm`, and `verify`) even though the current owner-approved first-slice policy defers MFA for every role.

Corrective change committed:

- `AUTH_ROUTES` now exposes only `POST /api/auth/login`.
- Proxy contract tests now verify password login forwarding and assert all three MFA routes return 404 without contacting Event Core.

This aligns the BFF surface with the deferred-MFA policy. It does not activate MFA or create optional enrollment in this release.

## 6. Required follow-up before widening scope

1. Add a single source-derived route inventory test that compares every authenticated UI caller with the BFF allowlist and Event Core handler.
2. Add payload/response schema assertions for lead creation, assignment, interaction creation and task status transitions.
3. Add a full HTTP acceptance path with real auth runtime and CRM runtime, then PostgreSQL acceptance in the isolated PG16 target.
4. Keep dormant/unsupported controls hidden or explicitly unavailable; do not broaden BFF methods without approved product scope, role policy, CSRF, audit and repository enforcement.
5. Keep contacts detail, notifications, saved views, automation, attachments, catalog, buyer matching, deals and KPI mutations outside the first-slice allowlist until individually accepted.

## 7. Evidence boundary

- Static source inspection only; no tests were executed in this review.
- The updated BFF test specifications are **AUTHORED / NOT RUN**.
- GitHub Actions remain unavailable due to the exhausted monthly quota.
- No Local Admin browser session, Event Core HTTP server, PostgreSQL database, deployment, secrets or production configuration were touched.
- No runtime, browser, PostgreSQL, TLS/proxy or production acceptance is claimed.

**Release status: INTERNAL_ONLY / NOT PRODUCTION APPROVED.**

## 8. Semantic review of the four first-slice write operations

### 8.1 Manual lead creation

- Manager-only at the HTTP layer, requires CSRF verification and named `lead.create` permission.
- Actor identity is taken from the trusted principal, not the request body.
- Contact name plus phone or email are required; phone/email are normalized for identity matching.
- Existing phone/email identity is not silently merged; it returns HTTP 409 `contact_identity_conflict`.
- Repository serializes retries by request ID, stores a normalized payload hash, and returns the original lead/contact for an identical retry. Reusing the request ID with different content returns 409 `idempotency_conflict`.
- Lead, contact and `lead.created.manual` audit event are committed in one transaction.

**UI note:** the form generates a request ID for each submit attempt. Identity uniqueness currently prevents a second contact from being silently created, but a timeout/retry may surface as an identity conflict rather than a clean idempotent replay. A stable form-level request ID across unchanged retries remains a UX improvement to schedule.

### 8.2 Lead assignment

- Manager-only trusted server session is enforced again inside the assignment repository.
- HTTP route requires CSRF and validates a closed command shape.
- Command includes expected current assignee, lead version and request ID; optional task handoffs carry their own expected assignee/version.
- Repository serializes retries by actor/request ID, hashes the full command, locks actor/recipients and lead, checks active agent eligibility, checks stale lead/task versions, and commits assignment, handoffs, audit and command result transactionally.
- Same request ID with different payload returns an idempotency conflict; stale versions return 409.
- UI currently exposes initial assignment only and deliberately refuses a lead already assigned or carrying tasks. Reassignment/handoff remains unavailable in the UI.

### 8.3 Interaction plus next task

- Agent action requires CSRF and named `interaction.record_and_followup` permission.
- Contact ID and actor ID are derived from the assigned lead and trusted principal; browser cannot choose them.
- Lead ownership is checked before the command and rechecked under a row lock in the repository.
- Interaction, next task and both audit events are committed atomically. Repository checks an idempotency key and payload equality; conflicting reuse returns 409.
- **Defect found and corrected:** the UI previously generated a fresh idempotency key on every submit attempt. If the server committed but the response was lost, retrying could create a second interaction/task. The form now retains its key after a failed request, reuses it on an unchanged retry, clears it after success, and rotates it when the user edits the form.

### 8.4 Task status

- Only assigned-task status mutations are supported; the repository requires an explicit mutation policy and transition policy, locks the task row, checks the transition, updates the shared assignment version, and writes `task.status_changed` audit in the same transaction.
- HTTP layer requires CSRF and a named action (`task.status.complete` or `task.status.cancel`). Reopening via generic PATCH is explicitly rejected.
- The HTTP server creates a transport request ID and passes it to the handler; the repository records it in the audit event.
- **Hardening added:** the HTTP handler now accepts only an object containing exactly `status`; arrays, non-objects and extra fields (including caller-supplied identity) return 400 `invalid_task_status_payload`. The test specification covers these cases.

## 9. Remaining evidence gaps and decisions

1. Manual lead creation should eventually retain its request ID across unchanged UI retries, just as interaction creation now does.
2. Task status has state-based replay behavior (same target status returns current state without a second audit); it does not expose a caller-supplied idempotency key. This is acceptable for the current simple complete/cancel action but should be revisited if status workflows become richer.
3. No end-to-end browser test currently proves form-level retry behavior; the interaction fix is source-reviewed only.
4. Repository unit and PostgreSQL acceptance specifications exist for transactionality, concurrency, audit and idempotency, but none were executed in this review.
5. The first-slice HTTP contract does not yet prove the whole path against a live auth runtime, real CRM repositories and PostgreSQL in one run.

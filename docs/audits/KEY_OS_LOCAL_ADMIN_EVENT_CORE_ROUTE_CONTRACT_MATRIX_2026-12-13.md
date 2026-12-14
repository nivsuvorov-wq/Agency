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

**UI retry behavior:** the form now retains its request ID after a failed request, reuses it on an unchanged retry, clears it after success, and rotates it when the user edits the form. This matches the repository's payload-hash idempotency contract.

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

1. Task status has state-based replay behavior (same target status returns current state without a second audit); it does not expose a caller-supplied idempotency key. This is acceptable for the current simple complete/cancel action but should be revisited if status workflows become richer.
2. No end-to-end browser test currently proves form-level retry behavior; the lead and interaction fixes are source-reviewed only.
3. Repository unit and PostgreSQL acceptance specifications exist for transactionality, concurrency, audit and idempotency, but none were executed in this review.
4. The first-slice HTTP contract does not yet prove the whole path against a live auth runtime, real CRM repositories and PostgreSQL in one run.

## 10. Role and record-scope audit — manager lead/contact separation

### Finding

The owner-approved policy distinguishes:
- manager `lead.read.agency`: read agency-wide lead records, including unassigned leads;
- agent `contact.read.via_assigned_lead`: read contact data only through at least one currently assigned lead;
- manager lead visibility does not grant contact details, tasks, interactions, contact search, or exports.

The manager-specific SQL methods previously selected `contact_id`, joined `key_contacts`, and returned contact name, phone and email. That exceeded the approved manager lead-read scope.

### Corrective changes

- `listAllLeadsForManager()` now selects only lead-domain fields and assignment metadata; it no longer joins `key_contacts` or returns `contact_id` / contact PII.
- `getLeadForManager()` applies the same minimized projection.
- Agent lead list/detail projections remain unchanged and retain contact fields under the agent's assigned-lead scope.
- Local Admin manager list and detail now display a clear message that contact data is available to the responsible agent, rather than rendering absent values as if the contact were missing.
- Repository test specifications assert that manager list/detail SQL contains no contact join, contact ID or contact PII columns while retaining access to unassigned agency leads.

### Other role checks confirmed by source review

- Agent lead reads are scoped by `responsible_user_id = principal.userId` in SQL.
- Manager lead reads use dedicated manager-only repository methods; no admin/operations fallback exists.
- Contact detail repository rejects manager/admin/operations and requires an agent plus an assigned linked lead.
- Task list/detail is agent-only and uses the owner-approved predicate: task assignee OR current owner of its linked lead. Standalone tasks are excluded by the mandatory lead join.
- Task status mutation is narrower than task visibility: current task assignee only, with named action permission, locked transition policy and transactional audit.
- Assignment and reassignment are manager-only; repository resolves actor from trusted auth runtime and checks target eligibility and versions inside the transaction. Reassignment/handoff remains a distinct capability, not a side effect of manager lead-read.

### Evidence boundary / follow-up

This is static source review plus authored repository test specifications; tests were not run. No PostgreSQL or browser acceptance is claimed. Verify that every manager read route returns the minimized projection and that actual HTTP responses do not reintroduce contact fields through serialization. Preserve the current deny-by-default boundary for admin/operations and broad search/export.

## 11. Assignment and task-handoff concurrency review

### Owner policy reconciliation

Issue #48 contains the final owner decision dated 2026-12-12: Option A is approved. Every lead/task handoff recipient must be an active employee with authoritative role `agent` at transaction time. Managers, admins and operations have no first-slice recipient exception. The task recipient may differ from the new lead owner. The issue remains open for implementation/acceptance evidence, not for the recipient-role decision.

The runtime composition explicitly injects this active-agent policy. The repository has no permissive default and revalidates the actor, lead target and all task recipients from `key_users` while holding UUID-sorted `FOR SHARE` locks.

### Source-level concurrency findings

1. **Two managers assign the same lead:** each command locks the lead `FOR UPDATE`, checks expected current assignee and `assignment_version`, then updates with a second version predicate. Competing commands using the same expected version cannot both commit.
2. **Inactive or role-changed recipient:** proposed recipient rows are locked and re-read in the same transaction. A concurrent role/active-state update must serialize with the assignment command; after the role change commits, the active-agent policy rejects the recipient.
3. **Task status changes during handoff:** task status mutation locks the task row and increments the same `assignment_version` used by handoff. Handoff locks the exact open-task set and validates each expected version; a stale preview must conflict rather than silently overwrite the status-side version.
4. **Audit failure:** assignment, task handoff, history, audit and idempotency receipt are inside one transaction. The PostgreSQL acceptance specification injects a task-reassignment audit failure and asserts that lead owner/version, task assignee/version, history and audit all remain unchanged.
5. **Lock ordering:** assignment acquires the idempotency advisory lock, UUID-sorted user-row `FOR SHARE` locks, lead `FOR UPDATE`, then open task rows `FOR UPDATE` ordered by task ID. Task-status mutation locks only its task row and does not then wait for the lead row, avoiding the inverse task-then-lead lock cycle.

### Test coverage and remaining gap

- Existing PostgreSQL acceptance specification includes a two-manager same-lead race, recipient role-change race, task-audit rollback, exact open-task-set/version checks, idempotency replay/conflict and append-only history checks.
- Added a unit regression specification that forces assignment audit insertion to fail and asserts rollback/no commit/no idempotency receipt.
- Added two deterministic, advisory-lock-barrier PostgreSQL acceptance scenarios to the canonical harness using the actual task-status and assignment repositories: (a) status wins first, increments task version and removes the task from the open set, so handoff conflicts without changing lead ownership; (b) handoff wins first, transfers the task, then the former assignee's waiting status command re-evaluates its SQL ownership predicate and returns no row. These cases are authored but not executed.
- No tests were executed in this review. The new unit test and existing PostgreSQL acceptance cases are **AUTHORED / NOT RUN**. CI quota remains exhausted; no PostgreSQL database or live server was contacted.

**Disposition:** no new assignment algorithm change was justified by static review. Keep the route/runtime internal-only, and add the deterministic task-status ↔ handoff PostgreSQL race before claiming concurrency acceptance. Release remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

## 12. Interaction versus reassignment — both lock orders specified

### Canonical source contract

`crm-repository.mjs::recordInteractionAndCreateTask()` and `lead-assignment-repository.mjs::assignLead()` both acquire `FOR UPDATE` on the same `key_leads` row before any state-changing domain writes. The interaction command rechecks that the trusted actor is still the current lead owner after acquiring that lock. The reassignment command locks the lead and then reads/locks the exact open-task set; every task must be represented by the manager's expected handoff list.

### Deterministic PostgreSQL acceptance scenarios added

The canonical `assertCrmInteractionReassignmentRace()` now uses the actual interaction and manager-assignment repositories in both directions. Test-only PostgreSQL trigger barriers pause each command after it has acquired the lead lock, avoiding timing-only sleeps:

1. **Reassignment wins:** assignment pauses at its lead update while holding the lead row. The former owner's interaction waits. Once assignment commits, the interaction rechecks ownership, returns `KEY_CRM_PERMISSION_DENIED`, and persists zero interaction, follow-up task or audit rows.
2. **Interaction wins:** interaction pauses at its first domain insert while holding the lead row. Manager reassignment waits. Once interaction, follow-up task and both audit events commit, the stale manager command's previously empty task-handoff set no longer matches the open tasks and returns `KEY_ASSIGNMENT_OPEN_TASK_SET_CHANGED`. Lead ownership/history remain unchanged; interaction/task/audits remain exactly once.

This establishes the intended conflict behavior: the first transaction may commit, but the second must re-evaluate current state and cannot silently lose the follow-up or write on behalf of a former owner. The manager must refresh the reassignment preview and explicitly hand off the newly created task in a new command.

### Evidence boundary

These are authored deterministic PostgreSQL acceptance specifications, not executed results. No Node tests, PostgreSQL, actual HTTP, browser or CI run was performed. The source contract is statically reviewed; production acceptance remains open. Status remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

## 13. Interaction idempotency — concurrent duplicate, lost-response retry and key conflict

### Deterministic concurrent duplicate

The canonical `assertCrmInteractionTaskAtomicity()` now replaces the timing-dependent `Promise.all` overlap with a PostgreSQL barrier:

1. The first command acquires its command-key advisory lock and lead row, then pauses at the interaction insert using a test-only trigger.
2. A second identical command is started and the harness observes it waiting on the same command-key advisory lock.
3. Releasing the barrier lets the first command commit; the second then reads the persisted command and returns `duplicate: true` with the same interaction/task IDs.

Assertions require exactly one interaction, one next task, and exactly the expected two audit events. This verifies the concurrent request path, not just sequential replay.

### Lost-response retry

After the first command has committed, the harness immediately invokes the same command again with the same idempotency key and unchanged payload. This models the server committing while the client loses the HTTP response. The retry must return `duplicate: true` and the original interaction/task IDs. The audit query asserts that the retry did not append additional events.

### Changed-payload key reuse

Reusing the same actor/key with a changed outcome must return `KEY_CRM_IDEMPOTENCY_CONFLICT` (HTTP 409). Follow-up assertions verify exactly one interaction, one task and two audit events remain, with the original payload unchanged.

The existing acceptance specification also retains checks for incomplete/corrupt audit pairs and rollback when the second audit insert fails.

### Evidence boundary

These are authored PostgreSQL acceptance specifications. They have not been executed. No test runner, PostgreSQL instance, HTTP server, browser or CI was run. CI quota remains exhausted. No database or production data was contacted or changed. Status remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

## Current main source revalidation — 2026-12-14

**This section is the current bounded source snapshot and supersedes the older nine-caller summary in §§1–3.** Historical rows above remain provenance for earlier source versions; they are not current-main evidence.

**Current main:** `d8dc9f046cadc7d5aaf95fe93c70063ba01c6e19`; **application-source snapshot inspected:** `3d6d360215804f553adcf8559eb8f2dd3d80764e` (intervening commits are documentation-only).

| Component | Current main blob SHA |
|---|---|
| Local Admin `public/app.js` | `298a0d52cc6342d36a2831484ccddfcc1c1b5ec0` |
| Local Admin `src/event-core-auth-proxy.mjs` | `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da` |
| Local Admin `src/server.mjs` | `c8ed169b618a1cb29562671b5e221e1fff5419f5` |
| Event Core `server/src/server.mjs` | `cf93816b3fa7d04fc5318f3be9e39fa65852f463` |
| Event Core `server/src/crm-http.mjs` | `78342539c6dfb989189b54251260a24f052ea433` |
| Event Core `server/src/authz.mjs` | `aa21ef6fa2ebbee713ee80c201786bc16d7a2b72` |
| Event Core `server/src/first-slice-crm-runtime.mjs` | `c86e4663618bb48519ed4fb0397c5236093d2d3e` |
| Buyer Matching repository | `63d9734e6426b49d8131ddfd9b7d17aa407f9376` |
| Catalogue repository | `c38551a3b3eca2f28321aec28105c1ce346ba8d3` |
| Lead scope repository | `3e0a04ee8895fc141017c0f616c7e9b1f84f9a73` |
| Task scope repository | `3f636b3876635db22982fa0a597e3a2db3e7e253` |
| Employee directory repository | `303e55ab8b61b20105f445311fbae78fc2a9d358` |
| Manual lead repository | `b5538af87fc2a8c50d901fa1c3fca3f4de2ce596` |
| Lead assignment repository/runtime | `cacab263dd9ba89d8081f885ced565c4d26e40ba` |
| Interaction repository | `39028217b20dcda1c09f322b386bb96c74c72fc1` |
| Contact scope repository | `f38cd2706bc135202a717a52a73814ac5be762f8` |

### Current authenticated-workspace callers

A static scan of current `app.js` found 17 direct `crmRequest()` call sites (helper declaration excluded). Their resolved route families are:

| UI caller / operation | Method + route | BFF | Event Core / policy boundary |
|---|---|---|---|
| Workspace identity | GET `/api/crm/me` | Exact GET | Trusted session principal; returns own ID and role |
| Lead workspace | GET `/api/crm/leads?limit=50` | GET; `limit,before` | Agent current-assignment list; manager agency list |
| Assignable agents | GET `/api/crm/agents?limit=100` | Exact GET; `limit` | Manager + `lead.assign`; active-agent directory |
| Agent task workspace | GET `/api/crm/tasks?limit=50` | GET; `limit,before` | Agent-only task visibility; assignee OR current linked-lead owner predicate |
| Buyer Matching panel | GET `/api/crm/leads/{leadId}/buyer-matching` | Exact GET | Agent/manager; purchase-lead scope; repository read and suggestion calculation |
| Buyer requirement save | POST `/api/crm/leads/{leadId}/buyer-requirement` | Exact POST | CSRF + `buyer_requirement.update`; agent assigned lead / manager agency purchase lead |
| Shortlist add | POST `/api/crm/leads/{leadId}/shortlist` | Exact POST | CSRF + `buyer_shortlist.add`; repository rechecks canonical property eligibility |
| Shortlist status update | PATCH `/api/crm/leads/{leadId}/shortlist/{itemId}` | Exact PATCH | CSRF + `buyer_shortlist.update`; item must belong to scoped lead; transition invariants apply |
| Catalogue dependent reads | GET `/api/crm/catalog/developers?limit=100`, GET `/api/crm/catalog/projects?limit=100` | Collection GET | `catalog.read`; agent/manager; query allowlist and bounded page |
| Catalogue list | GET `/api/crm/catalog/{developers\|projects\|properties}` | Collection GET | `catalog.read`; agent/manager; UI uses `limit,q,status,externalAvailability` as applicable |
| Catalogue create | POST `/api/crm/catalog/{kind}` | Collection POST | Manager + `catalog.manage` + CSRF; owner-approved D-05 §17 |
| Catalogue update | PATCH `/api/crm/catalog/{kind}/{id}` | Item PATCH | Manager + `catalog.manage` + CSRF; no delete route |
| Task status | PATCH `/api/crm/tasks/{taskId}/status` | Exact PATCH | Agent task assignee + CSRF + `task.status.complete` or `task.status.cancel`; no ordinary reopen |
| Lead assignment preview/commit | GET/POST `/api/crm/leads/{leadId}/assignment` | Exact GET/POST | Manager assignment runtime; commit requires CSRF and approved assignment/reassignment action plus transactional lead/task version checks |
| Manual purchase lead | POST `/api/crm/leads` | Collection POST | Manager + CSRF + `lead.create`; strict purchase-only payload and idempotent repository command |
| Interaction + follow-up | POST `/api/crm/leads/{leadId}/interactions` | Exact POST | Agent + CSRF + `interaction.record_and_followup`; assigned-lead scope and atomic interaction/task/audit command |

**Count note:** the 17 call sites include a small number of route expressions resolved through fixed UI values (catalogue kind and selected IDs). The BFF contains 15 explicit route patterns; each observed authenticated-workspace request above resolves to one of them. This is not a claim that every route in the wider historical candidate UI is still present.

### Current BFF contract

- CRM allowlist is a single explicit `CRM_ROUTES` array with 15 patterns.
- Collection catalogue GET permits `limit,offset,q,projectId,developerId,status,externalAvailability`; Event Core independently validates the same current set and bounds.
- CRM requests require a bounded session cookie. Every non-GET CRM request requires a syntactically valid CSRF token; Event Core independently verifies the session-bound request-integrity token.
- Unknown paths return 404; known paths with disallowed methods return 405; unknown/duplicate query keys return 400.
- Mutations require object JSON bodies and are bounded by the BFF request-size limit. The BFF forwards the exact configured Event Core origin, uses manual redirects, bounds response size and does not persist credentials or CRM payloads.
- Local Admin uses `EVENT_CORE_AUTH` when the Event Core proxy is configured; the legacy demo API fails closed in that mode. Without proxy configuration, it remains `LOCAL_DEMO_ONLY`.



### Role × response-field projection — current source snapshot

| Route family | Role / repository projection | Fields returned by source | Current UI consumption / open exposure |
|---|---|---|---|
| `GET /api/crm/me` | Any authenticated active principal; first-slice UI then accepts agent/manager | `user.id, user.role` | Both roles use ID/role only. Unsupported roles receive no workspace. |
| `GET /api/crm/leads` | Agent: assigned-lead query; Manager: agency-wide query | Agent: `lead_id, contact_id, request_type, received_at, source, channel, property, interest_type, interest, status, qualification_status, next_action, next_action_at, responsible_user_id, contact_name, contact_phone, contact_email`. Manager: same lead fields except `contact_id` and contact name/phone/email. | Agent UI renders contact name and phone/email; manager UI explicitly says contact details are available to the responsible agent and displays no client PII. Manager uses responsible agent ID to map to directory display name/email. |
| `GET /api/crm/agents` | Manager only; active agent directory | `id, display_name, email` | UI uses display name, with staff email as fallback in assignment dropdown/label. |
| `GET /api/crm/tasks` and detail | Agent only; SQL scope is task assignee OR current owner of linked lead | `id, contact_id, lead_id, interaction_id, title, description, assigned_to, created_by, due_at, priority, status, created_at, updated_at` | UI renders only title, status, priority and due date. `description` is free text and is returned but not rendered by the current UI; identifiers and audit timestamps are also not consumed. This is a minimization/policy review item, not evidence of cross-record access. |
| `GET /api/crm/catalog/developers` | Agent and manager; `catalog.read` | `id, name, legal_name, website, phone, email, description, status, created_by, updated_by, created_at, updated_at, version` | Generic detail renderer displays all non-null fields except `id, created_by, updated_by, version`; both roles see phone/email. FIELD-05 remains OPEN. |
| `GET /api/crm/catalog/projects` | Agent and manager; `catalog.read` | `id, developer_id, name, city, address, description, website, status, created_by, updated_by, created_at, updated_at, version` | Generic detail renderer displays all non-null fields except IDs/audit actor IDs/version. Description is free text and is visible to both roles. |
| `GET /api/crm/catalog/properties` | Agent and manager; `catalog.read` | `id, project_id, building, section, unit_number, rooms, area_sqm, floor, floors_total, price, currency, finishing, layout_url, description, external_availability, source_kind, source_label, source_note, availability_checked_at, price_checked_at, created_by, updated_by, created_at, updated_at, version` | Generic detail renderer displays all non-null fields except `id, created_by, updated_by, version`. `description` and `source_note` are free text visible to both roles. Availability is an observation, not an inventory lock. |
| `GET /api/crm/leads/{id}/buyer-matching` | Agent: current assigned purchase lead; Manager: agency purchase lead; repository locks and rechecks scope | Requirement is read with `SELECT *`; shortlist rows include IDs/status/position/note/timestamps, property unit/building/section/rooms/area/floor/price/currency/finishing/layout/status, project ID/name/city/address, developer ID/name. Suggestions return ranked property projection plus `matchingV2` and SQL metrics. | UI renders requirement criteria and notes; shortlist displays project/unit/developer/city/price/currency/status; suggestions display project/unit/developer/city/price, disposition, coverage/preference/confidence and criterion label/status/explanation. Requirement and shortlist notes are free text; several returned IDs/timestamps/fields are not currently rendered. |
| Assignment preview | Manager only; `lead.reassign` action | `leadId, currentAssigneeId, leadVersion, tasks[{taskId, assignedTo, dueAt, priority, taskVersion}]` | Current UI uses current assignee, whether open tasks exist, and lead version. It blocks the simple assignment path when a current assignee or open tasks exist. |
| Task status mutation | Agent current task assignee; `task.status.complete/cancel` | Updated item: `id, contact_id, lead_id, title, status, assignment_version, updated_at` | UI ignores response body and reloads the task list. |
| Manual lead creation | Manager; `lead.create` | `duplicate, leadId, contactId` | UI consumes only `duplicate`; identifiers are returned but not rendered. |
| Interaction + follow-up | Agent on assigned lead; `interaction.record_and_followup` | `duplicate, interactionId, taskId` | UI ignores response body and reloads workspace. Interaction notes are stored but omitted from audit payload and not returned in this response. |
| Catalogue create/update | Manager; `catalog.manage` | Full item projection from the corresponding catalogue `SPECS` row | UI ignores mutation response and reloads the selected catalogue. Manager-only form contains developer phone/email and catalogue free-text fields. |
| Buyer requirement / shortlist mutations | Agent/manager within purchase-lead scope; named actions | Requirement save returns requirement + shortlist; shortlist add/update returns mutation item | UI ignores mutation response and reloads Buyer Matching. Free-text notes remain within scoped buyer requirement/shortlist. |

**Non-BFF Event Core route:** `GET /api/crm/contacts/{id}` exists in the Event Core handler and delegates to an agent-only contact-scope repository. It returns only `id,name,phone,email,created_at,updated_at` and requires at least one lead for that contact to be currently assigned to the requesting agent. It is not one of the 15 Local Admin BFF allowlist patterns and has no current direct UI call site; manager access is denied by the repository. Contact collection/search is disabled. Do not count this as an exposed Local Admin route.

**Current-main read-action gap:** lead list/detail handlers still rely on repository role/record predicates without invoking `lead.read.assigned` / `lead.read.agency`; PR #207 adds that named-action gate before repository access. This candidate remains Draft and its tests are NOT_RUN.

**Field-level conclusions:**
- Lead contact PII is intentionally present only in the agent-assigned projection; manager lead list/detail projections omit it.
- Developer phone/email are returned to both roles and rendered to both. FIELD-05 needs an explicit owner decision.
- Free-text fields requiring a consistent handling/retention decision include lead `interest`, task `description`, buyer requirement/shortlist `notes`, catalogue `description` and property `source_note`. Current API/UI visibility is recorded above; no sanitization or masking change is made here.
- The current UI does not consume task descriptions, shortlist notes, or several internal IDs/timestamps returned by APIs. Consider a separate response-minimization change only after confirming there are no other supported consumers.
- Buyer requirement read currently uses `SELECT *` and returns internal metadata (`created_by`, `updated_by`, timestamps) alongside business criteria; shortlist read also returns note/timestamps and suggestion query uses `ranked.*`. This is a schema-coupled response projection: future columns can be exposed without an explicit API contract change. Replace with explicit response allowlists in a separate bounded hardening change; this PR does not alter it.

### Active server composition — correction to historical unmounted statements

Current Event Core `server.mjs` imports and composes `createEmployeeLoginRuntime()` and `createFirstSliceCrmRuntime()`, then injects employee login/MFA and `crmRuntime.handleCrmRequest` into `createKeyHttpServer()`. The current source therefore **mounts** the CRM handler in the INTERNAL_ONLY candidate. Older statements in this document and related historical audits that say the active server leaves CRM/auth unmounted are superseded by this source snapshot.

Source mounting is not runtime acceptance. No server was started; no session, cookie, CSRF, BFF, PostgreSQL, browser, migration, CI or production operation was executed in this revalidation.

### Remaining policy and acceptance gaps

- FIELD-05 remains OPEN: developer phone/email are returned by the catalogue repository and rendered by the generic detail renderer to both agents and managers. Do not mask or further expose those fields until the owner decision is recorded.
- **Lead read named-action gap (current main):** `GET /api/crm/leads`, `GET /api/crm/leads/{id}`, `GET /api/crm/leads/{id}/buyer-matching` and the Event Core-only agent contact detail route rely on role/record predicates but do not yet invoke the already-defined `lead.read.assigned` / `lead.read.agency` action policy. PR #207 adds these checks before repository access; positive/negative tests are authored, NOT_RUN. Repository scope is not removed or weakened.
- Buyer Matching capabilities are present in `authz.mjs` and the merged PR #178/source manifest records them as owner-approved. D-05 policy text and the older authorization inventory previously conflicted; D-05 has now been reconciled with the owner-accepted PR #178 action/role/scope contract. Runtime acceptance remains pending.
- The current route/action map does not close native-field projection, free-text handling, or every response contract. Route match is not proof of correct field projection.
- Tests remain AUTHORED_NOT_RUN unless a separate exact-SHA execution record says otherwise. GitHub Actions, Node, PostgreSQL, browser/E2E, migration and production checks were not run here.


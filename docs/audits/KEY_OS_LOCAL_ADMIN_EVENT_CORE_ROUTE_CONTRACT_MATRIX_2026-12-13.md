

## Current repository/product status precedence — 2026-12-24 (G155)

The `INTERNAL_ONLY / NOT PRODUCTION APPROVED` release label in the original header is historical. Current repository visibility is PUBLIC; product status remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. This matrix is specialist source evidence for RC-0.3. The owner reactivated RC-0.3 on 2026-12-27. The current-main source-only revalidation below supersedes older counts and source identities; it does not authorize product-code changes or imply runtime acceptance. No tests, Actions, runtime, browser, PostgreSQL, migrations or deployment are authorized by this source checkpoint.# Local Admin ↔ Event Core HTTP Route Contract Matrix

**Original date:** 2026-12-13; current-main revalidation: 2026-12-27  
**Status:** STATIC SOURCE REVIEW / RC-0.3 ACTIVE / NOT RUNTIME ACCEPTANCE  
**Scope:** Current default-branch source for Local Admin authenticated workspace, BFF proxy allowlist and Event Core CRM HTTP handler.  
**Release boundary:** INTERNAL_ONLY / NOT PRODUCTION APPROVED.



> **Historical authority/status note (2026-12-14):** RC-0.3 was deferred at that time while SYNC-0 was active. The owner reactivated RC-0.3 on 2026-12-27. The current source snapshot and current task boundary are recorded in the addendum below. All test evidence remains AUTHORED_NOT_RUN / NOT_RUN.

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

**Main:** `3d6d360215804f553adcf8559eb8f2dd3d80764e`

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

### Current authenticated-workspace callers

At the 2026-12-14 source snapshot, a static scan of `app.js` found 17 direct `crmRequest()` call sites (helper declaration excluded). The 2026-12-27 current-main revalidation below supersedes that count with 19 direct call expressions. Their resolved route families are:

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

### Request / response envelope reconciliation — 2026-12-14

This table extends the caller map with the actual request keys and top-level response shape enforced by the current Event Core handler and consumed by the UI. It is **source-confirmed only**; no HTTP/runtime or test execution is implied.

Source blobs checked:
- UI `public/app.js`: `298a0d52cc6342d36a2831484ccddfcc1c1b5ec0`
- Local Admin BFF `event-core-auth-proxy.mjs`: `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da`
- Event Core `crm-http.mjs`: `78342539c6dfb989189b54251260a24f052ea433`
- Lead scope: `3e0a04ee8895fc141017c0f616c7e9b1f84f9a73`
- Task scope: `3f636b3876635db22982fa0a597e3a2db3e7e253`
- Assignment repository: `cacab263dd9ba89d8081f885ced565c4d26e40ba`
- Employee directory: `303e55ab8b61b20105f445311fbae78fc2a9d358`
- Catalogue repository: `c38551a3b3eca2f28321aec28105c1ce346ba8d3`
- Buyer Matching repository: `63d9734e6426b49d8131ddfd9b7d17aa407f9376`
- Interaction repository: `39028217b20dcda1c09f322b386bb96c74c72fc1`
- Manual lead repository: `b5538af87fc2a8c50d901fa1c3fca3f4de2ce596`
- PR #209 Buyer Matching response-minimization candidate: repository `4c32a4237db4d78f03c8202004a0782e58b72bca`; tests `1ff55c16549eea0f7d12b02eccd2a0f798d65c56`.
- PR #209 catalogue read-projection/pagination candidate: repository `5be866fe02cd06a4ec4c4de906419bda255513a7`; tests `aad0e584a61b6b6003527512217febd382096c41`.

| UI caller | Request contract | Response envelope / projection |
|---|---|---|
| Workspace identity | GET; no query/body | `{ user: { id, role } }` |
| Lead workspace | GET; `limit` (1–100), optional `before` lead cursor | `{ items }`; agent projection includes contact ID/name/phone/email under assigned-lead scope; manager projection omits all four contact fields and returns agency-wide lead fields only. |
| Assignable agents | GET; `limit` (1–100); manager + `lead.assign` | `{ items }`; each row is `id, display_name, email`. |
| Agent task workspace | GET; `limit` (1–100), optional `before` task cursor; agent-only | `{ items }`; projection is `id, contact_id, lead_id, interaction_id, title, description, assigned_to, created_by, due_at, priority, status, created_at, updated_at`. `description` is currently returned by main although the UI does not render it; PR #209 proposes removing it (AUTHORED_NOT_RUN). |
| Buyer Matching panel | GET; no query/body; purchase-lead scope | `{ requirement, shortlist, suggestions }`. Main currently returns the full requirement row via `SELECT *` and shortlist metadata/property fields beyond the UI's use. PR #209 candidate narrows requirement to the 15 form fields consumed by `renderBuyerMatchingPanel` (retains `id` internally only for the shortlist join) and shortlist to `id,status,unit_number,price,currency,project_name,city,developer_name`. Candidate source blob `4c32a4237db4d78f03c8202004a0782e58b72bca`; regression test blob `1ff55c16549eea0f7d12b02eccd2a0f798d65c56`; tests NOT_RUN. |
| Buyer requirement save | POST; only `propertyType, city, districts, budgetMin, budgetMax, roomsMin, roomsMax, areaMinSqm, areaMaxSqm, paymentMethods, mortgagePreferred, desiredMoveIn, notes, status, propertyTypeExplicit, criterionImportance, requestId` | `{ requirement, shortlist }`; repository owns normalization/range/enum validation. `notes` is free text. |
| Catalogue dependent developer read | GET; `limit=100` | `{ items, limit, offset }`; main projection includes `created_by,updated_by`; PR #209 candidate read projection removes those internal actor IDs while retaining `id,name,legal_name,website,phone,email,description,status,created_at,updated_at,version`. |
| Catalogue dependent project read | GET; `limit=100` | `{ items, limit, offset }`; main projection includes `created_by,updated_by`; PR #209 candidate read projection removes those internal actor IDs while retaining `id,developer_id,name,city,address,description,website,status,created_at,updated_at,version`. |
| Catalogue list | GET; allowlisted `limit, offset, q, projectId, developerId, status, externalAvailability` (UI sends kind-specific subset) | `{ items, limit, offset }`; per-kind field allowlists and fixed SQL projections are owned by catalogue `SPECS`; main property projection includes `created_by,updated_by`; PR #209 candidate introduces a separate read projection omitting both actor IDs for all three kinds while retaining `version` and display timestamps. |
| Catalogue create/update | POST/PATCH; per-kind `SPECS` fields, plus `requestId` and update `expectedVersion`; manager + `catalog.manage` + CSRF | `{ item }`; unknown fields are rejected; money requires decimal-string input; property price/availability changes require corresponding source-check timestamps. |
| Shortlist add | POST; `propertyId` required; optional `position, note, requestId` | `{ item, duplicate }`; repository independently locks/rechecks purchase-lead scope, active requirement and canonical property availability. |
| Task status | PATCH; body exactly `{ status }`; only `completed` or `cancelled` accepted (reopen is rejected) | `{ item }`; repository enforces task assignee, named action and transition/audit policy. |
| Shortlist status | PATCH; optional `status, position, note, requestId`; status enum `proposed, presented, interested, rejected, removed` | `{ item }`; lead and shortlist-item parent scope are rechecked in repository. |
| Lead assignment preview | GET; no query/body; manager + `lead.reassign` | `{ item }`; item contains `leadId, currentAssigneeId, leadVersion` and open-task snapshots `taskId, assignedTo, dueAt, priority, taskVersion`. |
| Lead assignment commit | POST; `targetAgentId, expectedCurrentAssigneeId, expectedLeadVersion, requestId, reason, taskHandoffs[]`; each handoff has `taskId, expectedAssigneeId, expectedVersion, newAssigneeId` | `{ item }`; repository owns optimistic versions, idempotency, task-handoff and audit transaction. |
| Manual purchase lead | POST; `requestId, requestType='purchase', contact{name, phone, email}, source, channel, interest`; contact requires name and phone or email | `{ item: { duplicate, leadId, contactId } }`; duplicate identity is rejected for human review; no automatic contact merge. |
| Interaction + follow-up | POST; `idempotencyKey, channel, direction, occurredAt, outcome, notes, nextTask{title, description, dueAt, priority}` | `{ item: { duplicate, interactionId, taskId } }`; notes/task description are stored but not returned by the command response. No interaction GET route is mounted. |

### Catalogue form-to-projection reconciliation — 2026-12-14

The Local Admin `catalogFields()` form definitions were compared field-by-field with Event Core `real-estate-catalog-repository.mjs` `SPECS`. The writable form keys and repository input allowlists match exactly for all three record kinds:

- **Developer:** `name, legalName, website, phone, email, description, status`.
- **Project:** `developerId, name, city, address, description, website, status`.
- **Property:** `projectId, building, section, unitNumber, rooms, areaSqm, floor, floorsTotal, price, currency, finishing, layoutUrl, description, externalAvailability, sourceKind, sourceLabel, sourceNote, availabilityCheckedAt, priceCheckedAt`.

The same catalogue GET projection feeds both the list and selected-record detail; there is no separate detail endpoint. The detail renderer displays every non-empty returned field except `id, created_by, updated_by, version`; it does display `created_at` and `updated_at`. Therefore the current catalogue response is not an accidental mismatch with the form: the generic renderer intentionally exposes the business fields returned by the repository.

**Role boundary:** `catalog.read` is available to agents and managers, and there is no per-field projection split. Developer `phone` and `email` are returned by the developer list and displayed to both roles. This is the already-recorded **FIELD-05 owner decision**, not an implementation detail to silently change. Do not mask or expand those fields without the owner's decision. Manager-only create/update remains independently enforced by `catalog.manage`.

Source refs: UI `app.js` blob `298a0d52cc6342d36a2831484ccddfcc1c1b5ec0`; repository `real-estate-catalog-repository.mjs` blob `c38551a3b3eca2f28321aec28105c1ce346ba8d3`.

### Mutation response consumption — 2026-12-14

The UI callsites were checked after each write to distinguish fields actually consumed from fields merely returned:

| Mutation caller | Current response use in UI | Source-level conclusion |
|---|---|---|
| Buyer requirement save | Ignores response; reloads Buyer Matching | Returned requirement/shortlist envelope is not consumed by this caller. |
| Catalogue create/update | Ignores response; reloads catalogue | Returned item is not consumed by this caller. |
| Shortlist add | Ignores response; reloads Buyer Matching | Returned item/duplicate is not consumed by this caller. |
| Task status update | Ignores response; reloads CRM workspace | Returned item is not consumed by this caller. |
| Shortlist status update | Ignores response; reloads Buyer Matching | Returned item is not consumed by this caller. |
| Lead assignment commit | Ignores response; reloads CRM workspace | Returned assignment result is not consumed by this caller. |
| Manual lead create | Consumes only `result.item.duplicate` | `leadId` and `contactId` are not consumed by the current UI caller. |
| Interaction + follow-up | Ignores response; reloads CRM workspace | Current repository already returns only `duplicate,interactionId,taskId`; none are consumed by this caller. |

**Do not turn this table into automatic response deletion.** These are candidate envelope minimizations, not confirmed defects: first-party UI is the observed consumer, but the owner may intend these routes as future integration contracts. Any narrowing should be a deliberate API-contract change with explicit tests and a version/consumer check.

**Assignment preview exception:** the current UI consumes `currentAssigneeId`, `leadVersion` and only the presence of open tasks. The repository returns allowlisted task snapshots (`taskId,assignedTo,dueAt,priority,taskVersion`) that support a future explicit handoff flow; an existing repository test calls this an allowlisted preview. Preserve this contract unless the reassignment UI is intentionally redesigned. This is not a FIELD-05 decision.

**Reconciliation boundary / open items**
- The UI caller, BFF allowlist, Event Core route validator and response envelope are now cross-referenced for all 17 call sites. The table does not yet claim every nested response field is consumed safely by the UI.
- On main, `buyer_requirement` returns the full requirement row from `SELECT *` and shortlist rows include fields the UI does not consume. PR #209 now contains a candidate allowlist projection matching the exact fields consumed by the UI; it retains notes because the form reads/writes them, and keeps the requirement ID internal for the shortlist join. Tests are authored, NOT_RUN.
- On main, catalogue read projections include `created_by` and `updated_by`, although the detail renderer filters them and no current UI caller consumes them. PR #209 now has a distinct `readSelect` for all three catalogue kinds that omits those actor IDs while preserving the write/audit `select` snapshot. The same candidate implements the already-authored `listPage()` repeatable-read snapshot and `count()` contracts, and adds project-name matching to property search; the original tests for these contracts remain in place. Catalogue create/update still return the full write snapshot (including actor IDs), but the current UI ignores those response bodies; narrowing those mutation envelopes remains a separate candidate. Tests remain NOT_RUN.
- Catalogue form fields match all three repository `SPECS` allowlists exactly. The generic detail renderer displays every non-empty response field except `id,created_by,updated_by,version`; developer `phone/email` are visible to both roles and remain FIELD-05 owner decision.
- Active task list/detail returns `description`; PR #209 proposes removing it. Main remains unchanged until that candidate is accepted.
- The BFF rejects unknown/duplicate query keys and disallowed methods before forwarding. Event Core also validates route-specific bodies; do not infer direct-server exposure from the UI route map.
- Lead-assignment preview currently returns `leadId`, `currentAssigneeId`, `leadVersion` and full open-task snapshots; the current UI consumes only `currentAssigneeId`, `leadVersion` and whether `tasks.length` is non-zero. The unused task details are a response-minimization candidate, not an owner policy change.
- Several mutation callers ignore the returned `item` payload and reload their workspace (catalog create/update, task status, shortlist updates, assignment commit and buyer-requirement save). Record exact response fields before narrowing these write envelopes; do not change them by assumption.
- Status for every row: **SOURCE_CONFIRMED / NOT_RUNTIME_ACCEPTED**. Tests remain AUTHORED_NOT_RUN unless an exact-SHA execution record says otherwise.

**Count note:** the 17 call sites include a small number of route expressions resolved through fixed UI values (catalogue kind and selected IDs). The BFF contains 15 explicit route patterns; each observed authenticated-workspace request above resolves to one of them. This is not a claim that every route in the wider historical candidate UI is still present.

### Current BFF contract

- CRM allowlist is a single explicit `CRM_ROUTES` array with 15 patterns.
- Collection catalogue GET permits `limit,offset,q,projectId,developerId,status,externalAvailability`; Event Core independently validates the same current set and bounds.
- CRM requests require a bounded session cookie. Every non-GET CRM request requires a syntactically valid CSRF token; Event Core independently verifies the session-bound request-integrity token.
- Unknown paths return 404; known paths with disallowed methods return 405; unknown/duplicate query keys return 400.
- Mutations require object JSON bodies and are bounded by the BFF request-size limit. The BFF forwards the exact configured Event Core origin, uses manual redirects, bounds response size and does not persist credentials or CRM payloads.
- Local Admin uses `EVENT_CORE_AUTH` when the Event Core proxy is configured; the legacy demo API fails closed in that mode. Without proxy configuration, it remains `LOCAL_DEMO_ONLY`.

### Active server composition — correction to historical unmounted statements

Current Event Core `server.mjs` imports and composes `createEmployeeLoginRuntime()` and `createFirstSliceCrmRuntime()`, then injects employee login/MFA and `crmRuntime.handleCrmRequest` into `createKeyHttpServer()`. The current source therefore **mounts** the CRM handler in the INTERNAL_ONLY candidate. Older statements in this document and related historical audits that say the active server leaves CRM/auth unmounted are superseded by this source snapshot.

Source mounting is not runtime acceptance. No server was started; no session, cookie, CSRF, BFF, PostgreSQL, browser, migration, CI or production operation was executed in this revalidation.

### Remaining policy and acceptance gaps

- FIELD-05 remains OPEN: developer phone/email are returned by the catalogue repository and rendered by the generic detail renderer to both agents and managers. Do not mask or further expose those fields until the owner decision is recorded.
- Buyer Matching capabilities are present in `authz.mjs` and the merged PR #178/source manifest records them as owner-approved. D-05 policy text and the older authorization inventory previously conflicted; D-05 has now been reconciled with the owner-accepted PR #178 action/role/scope contract. Runtime acceptance remains pending.
- The current route/action map does not close native-field projection, free-text handling, or every response contract. Route match is not proof of correct field projection.
- Tests remain AUTHORED_NOT_RUN unless a separate exact-SHA execution record says otherwise. GitHub Actions, Node, PostgreSQL, browser/E2E, migration and production checks were not run here.



## Response contract reconciliation — current source snapshot 2026-12-14

This is a source-level reconciliation of the response fields consumed by the 17 authenticated-workspace `crmRequest()` call sites. It does not claim runtime acceptance. Component blob SHAs at inspection:

| Component | Blob SHA |
|---|---|
| Local Admin `public/app.js` | `298a0d52cc6342d36a2831484ccddfcc1c1b5ec0` |
| Local Admin `event-core-auth-proxy.mjs` | `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da` |
| Event Core `crm-http.mjs` | `78342539c6dfb989189b54251260a24f052ea433` |
| Lead scope repository | `3e0a04ee8895fc141017c0f616c7e9b1f84f9a73` |
| Task scope repository | `3f636b3876635db22982fa0a597e3a2db3e7e253` |
| Buyer Matching repository | `63d9734e6426b49d8131ddfd9b7d17aa407f9376` |
| Real-estate catalogue repository | `c38551a3b3eca2f28321aec28105c1ce346ba8d3` |
| Employee directory repository | `303e55ab8b61b20105f445311fbae78fc2a9d358` |

### BFF response behavior

The Local Admin BFF parses the upstream Event Core response as JSON and returns that parsed object as `body` without field projection or role-specific response shaping. Therefore the Event Core repository projection is the effective browser data boundary. A field omitted by the UI renderer is still transferred to the browser unless the repository omits it.

### UI-consumed response contract

| Caller / route | Fields actually consumed by current UI | Source response / finding |
|---|---|---|
| `GET /api/crm/me` | `user.id`, `user.role` | Event Core returns exactly these two identity fields. |
| `GET /api/crm/leads` | `lead_id`, `request_type`, `interest`, `responsible_user_id`, `source`, `status`, `received_at`, `channel`, `next_action`, `next_action_at`; agent renderer additionally consumes `contact_name/phone/email`. | Agent SQL projection includes contact PII under assigned-lead scope. Manager projection omits `contact_id` and all contact PII; manager UI does not render contact fields. No manager PII exposure was found in this path. |
| `GET /api/crm/agents` | `id`, `display_name`, `email` | Repository returns exactly those directory fields; manager-only route. |
| `GET /api/crm/tasks` | `id`, `title`, `status`, `priority`, `due_at` | Current repository also returns `contact_id`, `lead_id`, `interaction_id`, `description`, `assigned_to`, `created_by`, `created_at`, `updated_at`. None of those additional fields is read by the current task renderer. PR #209 removes `description` only; remaining unused fields are a further minimization candidate. Task scope remains agent-only and is assignment OR current linked-lead responsibility. |
| `GET /api/crm/leads/{id}/buyer-matching` | Requirement: `city`, `districts`, budget/rooms/area bounds, `property_type`, `mortgage_preferred`, `payment_methods`, `desired_move_in`, `property_type_explicit`, `criterion_importance`, `notes`. Shortlist: `id`, `status`, `project_name`, `unit_number`, `developer_name`, `city`, `price`, `currency`. Suggestions: those displayed property fields plus `matchingV2.disposition/coveragePercent/preferenceScore/dataConfidence/criteria[].label/status/explanation`. | Requirement query is `SELECT *`; it includes row/audit metadata not read by the UI. Shortlist query returns `note`, `created_at`, `updated_at` and other property columns not read by the current renderer. Suggestion rows spread `ranked.*` and add `matchingV2SqlMetrics`; the UI reads `matchingV2`, not the SQL metrics or raw metric columns. This is a concrete response-projection minimization gap. Preserve requirement `notes`, which the UI does consume; do not conflate it with unused shortlist `note`. |
| `POST /api/crm/leads/{id}/buyer-requirement` | No response fields; UI displays a toast and reloads Buyer Matching. | Event Core returns requirement and shortlist data that the caller discards. |
| `POST /api/crm/leads/{id}/shortlist` | No response fields; UI displays a toast and reloads Buyer Matching. | Event Core returns the repository result that the caller discards. |
| `PATCH /api/crm/leads/{id}/shortlist/{itemId}` | No response fields; UI reloads Buyer Matching. | Event Core returns the updated item that the caller discards. |
| Catalogue collection GETs (developers/projects/properties) | `id`, `version` (for update form), and every non-null property displayed by the generic detail renderer. | Repository returns `created_by` and `updated_by`, but the UI explicitly filters those keys; they are still transferred. The UI displays developer `phone/email` and description fields to both roles. FIELD-05 remains an owner decision; do not mask or expand this projection without that decision. |
| Catalogue POST/PATCH | No response fields; UI displays a toast and reloads the collection. | Event Core returns the full item, which the current caller discards. |
| `PATCH /api/crm/tasks/{id}/status` | No response fields; UI reloads the CRM workspace. | Caller discards the mutation response. |
| `GET /api/crm/leads/{id}/assignment` | `item.currentAssigneeId`, `item.tasks`, `item.leadVersion`. | Preview response fields consumed by the assignment guard and commit payload. |
| `POST /api/crm/leads/{id}/assignment` | No response fields; UI displays a toast and reloads the workspace. | Caller discards the mutation response. |
| `POST /api/crm/leads` | `item.duplicate` only. | UI uses the duplicate flag to choose the toast; remaining returned item fields are not consumed by this callsite. |
| `POST /api/crm/leads/{id}/interactions` | No response fields; UI displays a toast and reloads the workspace. | Event Core returns only interaction/task IDs. Free-text notes are accepted for the command but are not returned by it. |

### Route/caller absence checks

- The current Local Admin UI loads the selected lead from the lead-list response; no direct caller for `GET /api/crm/leads/{id}` was found.
- No current UI callsite was found for `GET /api/crm/tasks/{id}`; the task workspace uses only the list and status mutation.
- No current UI callsite was found for a contact-detail route; the BFF does not allowlist the Event Core-only contact detail handler.
- These absence findings are scoped to the inspected current `public/app.js` and BFF route allowlist; they are not claims about future clients.

### Disposition

1. **PR #209 candidate:** the active task-list query is narrowed to the five fields consumed by the current UI (`id,title,due_at,priority,status`); task detail separately omits `description`. Scope and composite pagination are unchanged. Assertions are authored, NOT_RUN.
2. **PR #209 candidate:** Buyer Matching requirement/shortlist reads select only fields consumed by the UI. The HTTP handler now allowlists suggestion fields (`id,project_name,unit_number,developer_name,city,price,currency,matchingV2`), keeping raw SQL metrics available to repository parity tests but not exposing them to the browser. Tests are authored, NOT_RUN.
3. **PR #209 candidate:** catalogue collection GET responses omit `created_by`/`updated_by` at the HTTP boundary; regression coverage preserves developer `phone/email` and `version`. The catalogue POST/PATCH response bodies remain full items but are ignored by current UI callers; this is lower priority. Developer contact fields and displayed descriptions remain subject to FIELD-05 / free-text policy; do not alter them silently.
4. Mutation response bodies that are discarded by the current UI may be narrowed after the response contract is explicitly fixed; this is lower priority than read-path field minimization.
5. All findings above are source-confirmed only. Tests remain `AUTHORED_NOT_RUN`; no runtime/BFF/browser/PostgreSQL acceptance is claimed.


## Mutation request contract reconciliation — current source snapshot 2026-12-14

This pass compares the current UI request bodies with the Event Core route allowlists and repository normalizers. It is source-confirmed only; it does not claim that the routes have been exercised end to end.

### Request boundary

The Local Admin BFF requires a non-array JSON object for every mutating request, serializes it, and enforces the configured request-byte limit. It does not implement route-specific field allowlists. Event Core is authoritative for allowed keys, types, enums, IDs, ownership and state transitions.

### UI body → Event Core contract

| Mutation caller | Body emitted by current UI | Event Core / repository contract | Result |
|---|---|---|---|
| `POST /api/crm/leads` | `requestId`, `requestType:'purchase'`, `contact:{name,phone,email}`, `source`, `channel`, `interest` | Top-level allowlist is exactly those keys; contact allowlist is exactly `name,phone,email`. Manager/server-session only; name required; phone or email required; identity collision returns 409 and is not auto-merged. | UI and route schema align. |
| `POST /api/crm/leads/{id}/interactions` | `idempotencyKey`, `channel`, `direction`, `occurredAt`, `outcome`, `notes`, `nextTask:{title,dueAt,priority}` | Top-level allowlist additionally permits optional `nextTask.description`; nested allowlist is `title,description,dueAt,priority`. Repository validates channel/direction enums, timestamps, text limits and agent-only task assignment. Contact and actor IDs are derived from trusted lead/principal state, never request JSON. | UI uses a strict subset. Lead scope is checked before command and rechecked under repository row lock. Response returns IDs only. |
| `POST /api/crm/leads/{id}/assignment` | `targetAgentId`, `expectedCurrentAssigneeId:null`, `expectedLeadVersion`, `requestId` | Route also permits optional `reason` and `taskHandoffs[]`; nested handoff keys are `taskId,expectedAssigneeId,expectedVersion,newAssigneeId`. Runtime validates UUIDs, positive versions, manager session, named assignment action and active-agent recipient policy. | UI uses the initial-assignment subset only. It refuses to proceed if the preview already has an assignee or open tasks; reassignment/handoff is not exposed by this UI. |
| `PATCH /api/crm/tasks/{id}/status` | `{status:'completed'|'cancelled'}` | Route accepts only the `status` key. Repository supports `open,completed,cancelled`, but HTTP explicitly rejects `open`; owner-approved transition graph permits only open → completed/cancelled by the assignee. | Exact UI/HTTP contract match; extra keys and reopen attempts are rejected. |
| `POST /api/crm/leads/{id}/buyer-requirement` | `city,districts,budgetMin,budgetMax,roomsMin,roomsMax,areaMinSqm,areaMaxSqm,propertyType,propertyTypeExplicit,paymentMethods,criterionImportance,mortgagePreferred,desiredMoveIn,notes,requestId` | Repository allowlist is these requirement fields plus `status` and `requestId`. Numeric values are finite/nonnegative; min/max pairs are ordered; arrays are bounded strings; `criterionImportance` permits only nine known criteria with `required|preferred|informational`; mortgage is boolean/null; move-in is ISO date; notes max 3000 chars. | UI fields align. Empty property type is intentionally submitted as `apartment` with `propertyTypeExplicit:false`; do not reinterpret this as explicit buyer confirmation. |
| `POST /api/crm/leads/{id}/shortlist` | `propertyId,requestId` | Route allowlist additionally permits `position,note`; repository validates property UUID, position range and note length, and requires an active buyer requirement plus available property. | UI uses a strict subset. |
| `PATCH /api/crm/leads/{id}/shortlist/{itemId}` | `status,requestId` | Route allowlist additionally permits `position,note`; status enum is `proposed,presented,interested,rejected,removed`. Presented/interested transitions require an active requirement and eligible available property. | UI uses a strict subset; no unsupported status is exposed. |
| `POST /api/crm/catalog/developers` and `PATCH /api/crm/catalog/developers/{id}` | `requestId` plus `name,legalName,website,phone,email,description,status`; update adds `expectedVersion` | Repository kind-specific allowlist is exact. Name required; website/email formats checked; text bounds enforced; update requires positive integer expected version. | UI form field set aligns. |
| `POST /api/crm/catalog/projects` and `PATCH /api/crm/catalog/projects/{id}` | `requestId` plus `developerId,name,city,address,website,description,status`; update adds `expectedVersion` | Repository kind-specific allowlist is exact; developer ID must be UUID and reference an active developer; update uses optimistic version check. | UI form field set aligns. |
| `POST /api/crm/catalog/properties` and `PATCH /api/crm/catalog/properties/{id}` | `requestId` plus `projectId,building,section,unitNumber,rooms,areaSqm,floor,floorsTotal,price,currency,finishing,layoutUrl,description,externalAvailability,sourceKind,sourceLabel,sourceNote,availabilityCheckedAt,priceCheckedAt`; update adds `expectedVersion` | Repository kind-specific allowlist is exact. Numeric inputs are normalized; price must be an exact decimal string; timestamps must parse; availability/source enums are constrained; price/availability changes require fresh checked-at timestamps. | UI converts numeric blanks to null, keeps price as string and timestamps as ISO; fields align. |
 
### Negative and ordering evidence

- Unknown keys are rejected at the Event Core boundary for manual lead, assignment, interaction, shortlist and catalogue mutations; Buyer Matching repository normalizers reject unknown fields; task status rejects any key other than `status`.
- Invalid resource UUIDs, invalid cursor/query parameters, invalid enums, malformed numeric/date values, stale catalogue versions, unsupported task transitions and duplicate contact identities have explicit rejection paths.
- Mutations require the BFF CSRF token and Event Core request-integrity verification. Named action checks are performed before protected repository work; PR #209 adds the missing role-specific gates on lead list/detail, Buyer Matching read and contact detail.
- Interaction actor/contact IDs are not accepted from the browser. The server resolves them from the authenticated principal and currently assigned lead; the repository repeats ownership under lock.
- Assignment initial-create UI sends `expectedCurrentAssigneeId:null`; the runtime derives initial assignment versus reassignment from this concurrency token. The UI does not claim to support task handoff.
- Catalogue write responses and Buyer Matching write responses are discarded by the current UI and followed by a collection/workspace reload; response minimization for these mutation bodies is lower priority than read projections.

### Remaining request-contract questions

1. The generic interaction notes and task description are free-text fields; route validation limits size but does not define content/retention classification. Preserve the current POST-only interaction boundary and keep notes out of read responses.
2. Catalogue `description` and property `sourceNote` are displayed by the generic catalogue renderer; FIELD-05 developer contact visibility and free-text content rules require owner policy before any masking or removal.
3. These request contracts are source-confirmed; negative acceptance tests remain `AUTHORED_NOT_RUN` until the agreed Actions recovery window.


## RC-0.3 positive/negative acceptance crosswalk — current main, 2026-12-14

**Purpose:** map each of the 17 authenticated-workspace UI callers to positive behavior, negative authorization/contract cases, existing test source, and the remaining acceptance gap. This is a source/test-inventory reconciliation only. Every test listed below is **AUTHORED_NOT_RUN** unless an exact-SHA execution record is added later. It does not establish runtime, PostgreSQL, browser or CI acceptance.

| # | UI caller / route family | Positive path to preserve | Negative cases to account for | Existing test source / candidate | Residual gap |
|---:|---|---|---|---|---|---|
| 1 | Workspace identity — GET `/api/crm/me` | Return only the authenticated principal's own ID and role. | Missing/malformed session, inactive user, unknown role, forged browser identity, session/user-store outage. | `authz.test.mjs`; `crm-http.test.mjs` identity and trusted-session cases. | Source coverage exists; actual cookie/session/HTTP behavior remains unaccepted.  | SOURCE_CONFIRMED · AUTHORED_NOT_RUN · NOT_RUNTIME_ACCEPTED |
| 2 | Lead workspace — GET `/api/crm/leads` | Agent sees currently assigned leads; manager sees agency leads including unassigned, with contact PII omitted from manager projection. | Wrong agent/unassigned lead; admin/operations/unknown role; missing/denied read action; forbidden contact fields; malformed cursor/query. | `lead-scope-repository.test.mjs`; current-main `crm-http.test.mjs` contains role-specific `lead.read.assigned` / `lead.read.agency` gate cases. | Named-action gate is in main; tests remain NOT_RUN. FIELD-04 remains an owner decision about a separate manager contact-detail surface.  | SOURCE_CONFIRMED · AUTHORED_NOT_RUN · NOT_RUNTIME_ACCEPTED |
| 3 | Assignable-agent directory — GET `/api/crm/agents` | Manager with `lead.assign` receives only eligible active agents. | Agent/admin/operations denied; unknown role; inactive or ineligible recipient not offered/accepted. | `crm-http.test.mjs` includes agent denial for the directory; `lead-assignment-repository.test.mjs` covers active recipient validation and policy denial. | Add/confirm a focused route-level assertion for manager success plus inactive-agent omission; all source tests NOT_RUN.  | SOURCE_CONFIRMED · AUTHORED_NOT_RUN · NOT_RUNTIME_ACCEPTED |
| 4 | Agent task workspace — GET `/api/crm/tasks` | Agent sees tasks assigned to them OR linked to a currently assigned lead; manager has no general task list. | Unrelated agent; manager/admin/operations; standalone or wrong-parent task; owner reassignment; hidden/free-text fields. | Current-main `task-scope-repository.test.mjs`; PR #213 donor adds `task.read.visible` action gating and narrows the list projection to the five UI-consumed fields. | Main enforces repository role/record scope but has no named `task.read.visible` gate and still transfers unused fields. PR #213 is broad AP-01 Draft, not integrated. Tests NOT_RUN; AUTH-N32 remains open.  | SOURCE_CONFIRMED (record scope) · ACTION_GATE_GAP · AUTHORED_NOT_RUN · NOT_RUNTIME_ACCEPTED |
| 5 | Buyer Matching panel — GET `/api/crm/leads/{id}/buyer-matching` | Assigned agent or manager reads a purchase lead's requirement, shortlist and suggestions. | Wrong lead/agent; non-purchase or missing parent; admin/operations; denied lead-read action; forbidden response fields. | Current-main `buyer-matching-repository.test.mjs` and `crm-http.test.mjs`; PR #213 donor adds role-specific lead-read action gate and response minimization. | Main checks agent/manager role and repository purchase-lead scope, but does not invoke `lead.read.assigned` / `lead.read.agency` on this GET. PR #213 remains broad AP-01 Draft; candidate gate/projection is not in main. Tests NOT_RUN.  | SOURCE_CONFIRMED (role/record scope) · NAMED_ACTION_GAP · AUTHORED_NOT_RUN · NOT_RUNTIME_ACCEPTED |
| 6 | Buyer requirement save — POST `/api/crm/leads/{id}/buyer-requirement` | Agent updates own purchase lead; manager updates agency purchase lead. | Wrong lead/parent/role; missing CSRF or named action; unknown fields; invalid ranges/enums/date; paused/closed requirement; changed-payload idempotency conflict. | `buyer-matching-repository.test.mjs`; `crm-http.test.mjs` CSRF/action/unsupported-role cases; PR #192 direct unassigned-lead mutation test. | Add an explicit route-level cross-parent and invalid-state/idempotency conflict assertion if not already covered by repository fixtures; NOT_RUN.  | SOURCE_CONFIRMED · AUTHORED_NOT_RUN · NOT_RUNTIME_ACCEPTED |
| 7 | Shortlist add — POST `/api/crm/leads/{id}/shortlist` | Add a canonical eligible property to an active requirement; exact replay is safe. | Wrong lead/parent/role; ineligible property/project/developer; unavailable property; missing CSRF/action; duplicate or changed-payload replay. | `buyer-matching-repository.test.mjs`; PR #192 adds locked project/developer eligibility and success/denial fixtures plus unassigned-lead route coverage; `crm-http.test.mjs` mutation policy cases. | Ensure duplicate/replay and wrong-parent cases are explicit in the final acceptance crosswalk; tests NOT_RUN.  | SOURCE_CONFIRMED · AUTHORED_NOT_RUN · NOT_RUNTIME_ACCEPTED |
| 8 | Shortlist status — PATCH `/api/crm/leads/{id}/shortlist/{itemId}` | Update only an item belonging to the scoped lead and active requirement; preserve the defined transition graph. | Wrong lead/item parent; wrong agent; unsupported role/action; invalid state; stale/replayed command; `presented` without held showing for the same lead/property. | `buyer-matching-repository.test.mjs` held-showing and active-requirement/inventory guards; `crm-http.test.mjs` mutation policy; PR #192 unassigned-lead route test. | Held-showing negative is source-tested; positive held-showing acceptance is blocked by calendar schema not mounted in main. Explicit wrong-item-parent coverage must be confirmed.  | SOURCE_CONFIRMED · AUTHORED_NOT_RUN · NOT_RUNTIME_ACCEPTED |
| 9 | Dependent developer read — GET `/api/crm/catalog/developers` | Agent/manager reads bounded catalogue data under `catalog.read`. | Admin/operations/unknown role; malformed query; forbidden field projection; stale/unverified availability must not be presented as a guarantee. | `real-estate-catalog-repository.test.mjs` page/filter tests; D-05 `catalog.read`; PR #209 catalogue projection regression. | No dedicated current-main route-level role matrix was found in the inspected test files. FIELD-05 developer phone/email visibility remains unresolved; do not mask it by assumption.  | SOURCE_CONFIRMED · AUTHORED_NOT_RUN · NOT_RUNTIME_ACCEPTED |
| 10 | Dependent project read — GET `/api/crm/catalog/projects` | Agent/manager reads projects and developer relationship within the shared catalogue. | Same role/query/projection cases as developer read; invalid or inactive parent relationship. | `real-estate-catalog-repository.test.mjs`; D-05 `catalog.read`; PR #209 projection regression. | Route-level role/parent negative coverage not located in the inspected test files; NOT_RUN.  | SOURCE_CONFIRMED · AUTHORED_NOT_RUN · NOT_RUNTIME_ACCEPTED |
| 11 | Catalogue list — GET `/api/crm/catalog/{developers,projects,properties}` | Bounded, filtered collection read; UI receives the fields it actually displays and needs for versioned edits. | Unsupported role; unknown/duplicate query key; malformed filter/cursor; hidden/internal fields; stale availability interpreted as live reservation. | `real-estate-catalog-repository.test.mjs` list/count/filter/pagination tests; BFF proxy catalogue allowlist test; PR #209 response-projection test. | Catalogue actor-ID minimization exists only in #209. FIELD-05 and free-text display/retention policy remain open.  | SOURCE_CONFIRMED · AUTHORED_NOT_RUN · NOT_RUNTIME_ACCEPTED |
| 12 | Catalogue create — POST `/api/crm/catalog/{kind}` | Manager with `catalog.manage` creates a valid developer/project/property with provenance and audit. | Agent/admin/operations; missing CSRF/action; unknown fields; invalid parent/decimal/timestamp; duplicate/replay; unsupported kind. | D-05 §17 defines manager-only `catalog.manage`; repository source has kind-specific normalizers. | No focused create-route/repository positive-negative test was located in the inspected current-main test set. This is an authored-not-run gap, not accepted behavior.  | SOURCE_CONFIRMED · FOCUSED_TEST_NOT_LOCATED · NOT_RUN · NOT_RUNTIME_ACCEPTED |
| 13 | Catalogue update — PATCH `/api/crm/catalog/{kind}/{id}` | Manager updates an existing catalogue record with expected version and audit. | Non-manager; wrong/missing record; missing CSRF/action; unknown fields; stale version; invalid provenance/timestamp. | D-05 §17; repository source has version checks; BFF route test checks method/path allowlist. | No focused update-route/repository stale-version negative test was located in the inspected current-main test set. NOT_RUN.  | SOURCE_CONFIRMED · FOCUSED_TEST_NOT_LOCATED · NOT_RUN · NOT_RUNTIME_ACCEPTED |
| 14 | Task status — PATCH `/api/crm/tasks/{taskId}/status` | Current assignee completes or cancels an open task; audit commits atomically. | Wrong assignee; manager/admin/operations; missing CSRF/action; unknown body keys; reopen/restore or any forbidden transition; audit failure. | `task-scope-repository.test.mjs`; `crm-http.test.mjs`; `first-slice-crm-runtime.test.mjs` actual HTTP-boundary cases. | Repository hard guard and route tests exist; exact-SHA runtime/DB acceptance remains NOT_RUN.  | SOURCE_CONFIRMED · AUTHORED_NOT_RUN · NOT_RUNTIME_ACCEPTED |
| 15 | Lead assignment preview/commit — GET/POST `/api/crm/leads/{id}/assignment` | Manager can perform initial assignment or reassignment; reassignment UI requires a reason and explicit recipient for each open task. Repository commits lead/task changes transactionally with version and idempotency checks. | Non-manager; wrong lead; inactive/ineligible recipient; missing task choice/reason; wrong task parent; stale lead/task version; duplicate key conflict; audit rollback. | Current UI `app.js` includes both initial-assignment and reassignment callers; `lead-assignment-repository.test.mjs`, `crm-http.test.mjs`, `first-slice-crm-runtime.test.mjs`. | Action mismatch: preview repository always authorizes `lead.reassign`, even when the UI is previewing an unassigned lead for initial assignment; POST correctly chooses `lead.assign` vs `lead.reassign`. Needs a bounded code correction. Tests NOT_RUN.  | SOURCE_CONFIRMED · AUTHORED_NOT_RUN · ACTION_PREVIEW_MISMATCH · NOT_RUNTIME_ACCEPTED |
| 16 | Manual purchase lead — POST `/api/crm/leads` | Manager creates a purchase-only lead/contact with trusted actor, provenance and idempotency. | Agent/admin/operations; forged actor; non-purchase/seller/rental payload; missing identity; duplicate contact; missing CSRF/action; changed-payload key reuse. | `manual-lead-repository.test.mjs`; `crm-http.test.mjs` manager-only, forged actor, purchase-only and duplicate-conflict cases. | Provider/webhook ingress and duplicate-delivery E2E are outside this UI caller and remain separate acceptance gaps.  | SOURCE_CONFIRMED · AUTHORED_NOT_RUN · NOT_RUNTIME_ACCEPTED |
| 17 | Interaction + follow-up — POST `/api/crm/leads/{id}/interactions` | Assigned agent records interaction and mandatory next task atomically; actor/contact derive from trusted server state. | Wrong/unassigned lead; manager/admin/operations; forged actor/contact; missing CSRF/action; unknown body key; duplicate/replay or changed-payload conflict; reassignment race; audit failure. | `crm-repository.test.mjs`; `crm-http.test.mjs`; `first-slice-crm-runtime.test.mjs`. | Source tests cover trusted actor, lead lock, idempotency and rollback. No interaction GET/read route is mounted; preserve POST-only notes boundary.  | SOURCE_CONFIRMED · AUTHORED_NOT_RUN · NOT_RUNTIME_ACCEPTED |


**Evidence-state legend:** SOURCE_CONFIRMED means current-main source/wiring was inspected; AUTHORED_NOT_RUN means a relevant test source exists but was not executed; FOCUSED_TEST_NOT_LOCATED identifies a source-level gap; NOT_RUN means no execution evidence; NOT_RUNTIME_ACCEPTED means no route is runtime-accepted. No row is RUNTIME_ACCEPTED.
### Cross-cutting RC-0.3 disposition

- **Wrong role / unsupported action:** lead collection/detail named read gates are in current main. Contact and task read actions are absent from the current first-slice action map; Buyer Matching GET does not invoke the lead-read action. PR #213 carries candidate gates for contact/task and Buyer Matching, but remains a broad Draft stack. Repository-level role and record scope remains enforced for these reads.
- **Wrong record / parent / owner:** lead and task repositories have SQL scope tests; Buyer Matching has cross-agent repository tests and PR #192 direct route coverage. Remaining exact parent/item assertions are identified above as gaps where no focused test was found.
- **Forbidden fields:** manager lead projection omits contact PII. Main still transfers unused task fields, over-reads Buyer Matching requirement/shortlist/suggestion columns, and transfers catalogue actor IDs that the UI filters. PR #209/#213 contain minimization candidates but are not integrated. Keep buyer requirement notes because the UI consumes them; do not add an interaction-notes read route. FIELD-04/05 and free-text content/retention remain owner decisions.
- **Invalid state / stale version:** task transition graph, shortlist held-showing guard, catalogue optimistic-version checks and assignment concurrency/version checks exist in source. Their negative test coverage is uneven; explicit gaps are called out in the caller rows.
- **Execution status:** all test sources above are AUTHORED_NOT_RUN. No local tests, Actions, PostgreSQL, runtime, browser, migration or deployment checks were run for this crosswalk.
- **Not a caller, BFF canonical-path hardening:** current main BFF blob `ddced5ec6130e23b7bf8227d7b5285f00cb1f19a` constructs a WHATWG `URL` and resolves the allowlist against normalized `target.pathname`; it does not compare the original raw path with that canonical path. Current BFF test blob `ff4b08e17615decb80784b3b53dd081edeef50ea` has no raw-path alias regression. Closed-unmerged PR #153 proposed a raw-path equality guard, but its branch is now 3 commits ahead / 4013 behind main and its existing vectors normalize to non-allowlisted paths. Add one discriminating regression for `/api/crm/leads/%2e%2e/me` → normalized `/api/crm/me`, expecting 404 and zero upstream calls. **Disposition:** defense-in-depth / canonical-route contract gap; no privilege escalation or exploit has been demonstrated, and session/action checks remain on the normalized destination. Do not treat this as a P0 exploit or transplant the stale branch; retain the focused test specification for a separately authorized code change.

## Current PR and source precedence refresh — G253 (2026-12-25)

This document remains a specialist static route-contract snapshot, not an active integration plan or runtime acceptance. Older references to PR #209/#192 below describe donor candidate source and test blobs; they do not mean those PRs remain open.

- PR #209 and PR #192 are CLOSED / UNMERGED donor branches. PR #210–#212 and #214 are CLOSED / UNMERGED; PR #213 remains OPEN / DRAFT. PR #213 carries read-action and response-projection candidates alongside the AP-01 calendar/attachment stack; it is not a standalone RC-0.3 change. PR #215 is OPEN / DRAFT but PARKED pending D-09 interaction-history visibility decision. PR #216 is OPEN / DRAFT pending exact-base and browser acceptance.
- Current main invokes `authorizeAction` before lead collection and detail GET: manager uses `lead.read.agency`, agent uses `lead.read.assigned`; missing/false policy denies before repository access. This source change is present in current main with focused tests authored but not executed. PR #213 also proposes named gates for contact/task reads and Buyer Matching; only its lead list/detail gate overlaps main. Its current branch is 70 commits ahead / 244 behind main and changes 58 paths, including deferred AP-01 migrations; do not merge it as an RC-0.3 unit.
- Current first-slice scope remains narrower than historical route families in this document: calendar/showings, attachments, deals/documents and finance are not mounted as accepted first-slice runtime features. AP-01 remains deferred/unregistered.
- For current source state, capability wiring, open blockers and acceptance status, use Release Control and the Implementation Catalog. This file's older candidate projections and route tables are provenance evidence only. No code, route, permission or test was changed by this status note.

## G256 — auth logout and reassignment caller update (2026-12-25)

- Added Local Admin BFF allowlist entry: `POST /api/auth/logout`. It forwards the session cookie and `x-csrf-token`, replaces browser Origin with the configured Event Core origin, and preserves both Set-Cookie values returned by Event Core. Live-session logout is protected by the same exact-Origin/session-bound CSRF verifier as CRM mutations.
- Existing authenticated `GET /api/crm/me` is used during reload to verify the server session before the UI restores the CSRF token from the host-only bootstrap cookie. No new session-read API was added.
- Existing `GET/POST /api/crm/leads/:id/assignment` routes now have a mainline UI caller for manager reassignment. The UI requires a reason and explicit recipient for every open task and submits previewed versions/idempotency through the existing contract. No new route was introduced.
- Catalogue UI request sequencing is a client-side state-ownership correction; it does not change the BFF allowlist.
- Focused tests are authored but NOT RUN; route/browser acceptance remains NOT RUN.


## RC-0.3 current-main revalidation — 2026-12-27 (owner authorized)

**State:** RC-0.3 is ACTIVE by explicit owner authorization on 2026-12-27. This is a read-only source reconciliation. It does not authorize application-code changes, test execution, GitHub Actions, migrations, deployment or real-client data.

**Main:** 4091ad9b8cc514e3936db808f866f0aa639578b7.

### Current source identities

| Surface | Current-main path | Blob SHA |
|---|---|---|
| Local Admin UI | candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/public/app.js | 45a50c4b01c8edc274a7b5bf62e00a65843832b9 |
| Local Admin BFF | candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/src/event-core-auth-proxy.mjs | ddced5ec6130e23b7bf8227d7b5285f00cb1f19a |
| Event Core HTTP | candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-http.mjs | e4670d6472adf7686ddc0856ed75f70adf0ee569 |
| Action policy | candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/authz.mjs | aa21ef6fa2ebbee713ee80c201786bc16d7a2b72 |
| CRM runtime composition | candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/first-slice-crm-runtime.mjs | c86e4663618bb48519ed4fb0397c5236093d2d3e |
| Lead assignment repository/runtime | candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/lead-assignment-repository.mjs | 72001e3f7dbccde76997b54b93b9ae71a0be97df |
| Contact scope repository | candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/contact-scope-repository.mjs | f38cd2706bc135202a717a52a73814ac5be762f8 |
| Task scope repository | candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/task-scope-repository.mjs | 3f636b3876635db22982fa0a597e3a2db3e7e253 |
| Buyer Matching repository | candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/buyer-matching-repository.mjs | 63d9734e6426b49d8131ddfd9b7d17aa407f9376 |
| Catalogue repository | candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/real-estate-catalog-repository.mjs | c38551a3b3eca2f28321aec28105c1ce346ba8d3 |

The UI caller file now contains **19 direct crmRequest call expressions** (helper declaration excluded). The existing crosswalk still has 17 logical caller rows; the old statement that there are 17 direct call sites is stale. The BFF still has **15 explicit CRM route patterns**. The two additional call expressions are the reassignment preview and commit; they reuse the existing assignment GET/POST route and do not add BFF patterns. The POST route has two distinct contract branches: initial assignment (expectedCurrentAssigneeId null, action lead.assign) and reassignment (current assignee, mandatory reason and per-task handoffs, action lead.reassign). The separate POST /api/auth/logout route is not a CRM pattern.

All 19 UI calls resolve to the existing BFF route patterns. The BFF also allowlists lead-detail and task-detail GET routes with no direct current UI caller. Event Core has GET /api/crm/contacts/:id, but the BFF does not allowlist it and no UI caller exists; GET /api/crm/contacts collection returns 404.

### Route, role, record and action reconciliation

- **Lead collection/detail reads:** current main invokes canReadLead before GET /api/crm/leads and GET /api/crm/leads/:id. Manager maps to lead.read.agency; agent maps to lead.read.assigned. The repository separately enforces agency/current-assignment scope. These two named gates are already in main; PR #209's corresponding hunk is superseded.
- **Buyer Matching read:** GET /api/crm/leads/:id/buyer-matching checks agent/manager role and delegates purchase-lead and record scope to the Buyer Matching repository. It does not currently invoke lead.read.assigned / lead.read.agency. PR #213 proposes that named-action gate. This is a policy-consistency gap, not evidence that repository record scope is absent.
- **Contact detail:** Event Core's direct GET /api/crm/contacts/:id has no BFF/UI caller. The contact repository rejects non-active/non-agent principals and requires a currently assigned linked lead. D-05 lists contact.read.via_assigned_lead as a distinct approved visibility invariant, but the current action map does not contain that key and the HTTP route does not invoke it. PR #213 proposes the matching action-map entry and route gate. PR #209 instead uses lead.read.assigned for this route, which does not preserve the distinct D-05 capability name; do not reuse that hunk.
- **Task list/detail:** BFF allows GET /api/crm/tasks and GET /api/crm/tasks/:id; the UI calls only the list. The repository restricts reads to active agents and the task-assignee OR current-linked-lead-owner predicate. D-05 lists task.read.visible as a distinct visibility invariant, but it is absent from the current action map and HTTP handler. PR #213 proposes the action key and route gates. The manager has no general task-read grant.
- **Assignment preview/commit:** the UI now has both initial assignment and reassignment flows. The repository correctly chooses lead.assign or lead.reassign for POST based on expectedCurrentAssigneeId and validates manager identity, versions, idempotency and task handoffs transactionally. However, the shared previewLeadReassignment GET always checks lead.reassign, including when the UI calls it for an unassigned lead before an initial lead.assign. This is a source contract mismatch; the smallest correction is to select the preview action from the locked lead state or expose separate initial/reassignment preview methods. No code change is made here.
- **Other mutations:** buyer_requirement.update, buyer_shortlist.add, buyer_shortlist.update, catalog.manage, lead.create, lead.assign, lead.reassign, interaction.record_and_followup, task.status.complete and task.status.cancel remain distinct action/CSRF/request-validation contracts. Repositories continue to enforce record/parent/state/version/idempotency boundaries.
- **Interaction notes:** the only active interaction route is POST. It accepts notes and next-task description but returns only interaction/task IDs; no interaction GET route exists. Preserve this boundary. Do not add a notes read route or expose dormant generic-record/global-search surfaces.

### UI-consumed fields versus current-main response fields

- **Tasks:** current task list SQL returns id, contact_id, lead_id, interaction_id, title, description, assigned_to, created_by, due_at, priority, status, created_at and updated_at. The current task renderer consumes only id, title, due_at, priority and status. Description is not rendered. The task-detail BFF/Event Core route has no current UI caller. PR #209/#213 contain a five-field task-list projection candidate; it is not in main and tests remain NOT_RUN.
- **Buyer Matching:** current requirement read uses SELECT *; shortlist read returns additional note, property and timestamp fields; suggestion SQL returns ranked.* and SQL metrics. The UI consumes requirement fields including notes, shortlist id/status/project/unit/developer/city/price/currency, and suggestion display fields plus matchingV2. PR #209/#213 contain narrower projections and a suggestion allowlist. Keep buyer requirement notes because the current UI consumes them; do not confuse them with unused shortlist note or interaction notes.
- **Catalogue:** current catalogue collection projections include created_by and updated_by, although the UI filters those keys from the detail renderer. PR #209/#213 contain an HTTP response projection that omits those actor IDs. Developer phone/email and catalogue descriptions remain in the returned/rendered projection for agents and managers; do not mask them without FIELD-05/content-policy decisions.
- **Response-contract status:** source-confirmed UI consumption is not equivalent to an approved privacy/retention policy. The minimization candidates are donor evidence only; no response change is in main and no acceptance is claimed.

### Candidate PR disposition — current live refs

- **PR #209:** CLOSED / UNMERGED. Its branch compares 9 commits ahead / 1832 behind current main and the seven-path comparison includes a 4,327-line catalogue-repository delta. The lead list/detail gate is superseded by current main; its contact gate uses the wrong D-05 action name; its task/Buyer Matching/catalogue projection hunks remain useful donor ideas only. Do not merge or cherry-pick the branch.
- **PR #213:** OPEN / DRAFT. Its branch compares 70 commits ahead / 244 behind main and changes 58 paths, including deferred AP-01 migrations 028, 029, 030, 032, 033 and 035 plus calendar, attachment, showing and deal surfaces. It contains more semantically aligned contact.read.via_assigned_lead and task.read.visible gates, a Buyer Matching lead-read gate and response-projection candidates. Do not merge this broad stack as RC-0.3; use only isolated hunks as donor evidence if a later bounded code task is authorized.
- **PR #153:** CLOSED / UNMERGED against feature/key-os-phase2-won-milestone-ui. Its head branch compares 3 commits ahead / 4013 behind main and changes only the BFF proxy and its tests. The proposed raw-path equality guard is a defense-in-depth idea; the existing test vectors do not normalize to an allowlisted destination.

### BFF raw-path canonicalization disposition

Current BFF constructs a WHATWG URL, checks the allowlist against normalized target.pathname and forwards that normalized target. It does not compare the original request path to the canonical path. A raw alias such as /api/crm/leads/%2e%2e/me normalizes to /api/crm/me and can match the existing allowlist. That route still returns only the authenticated user's own identity; no privilege escalation or data-scope bypass is demonstrated. The exact regression specification is: send the non-canonical alias, expect 404 and zero upstream calls. The old PR #153 vectors target non-allowlisted normalized paths and therefore do not prove this case. Keep this as a canonical-route/defense-in-depth gap, not a P0 exploit. No source or test was changed or run.

### Carry-forward to RC-0.4 — exact owner questions and current safe behavior

- **FIELD-04 — manager contact visibility:** should managers receive any contact-detail projection? Current safe behavior: manager lead list/detail omit contact ID/name/phone/email; the direct contact route is agent-only, assigned-lead scoped and not BFF-exposed. If approved, specify the exact fields, record scope, action, route and whether list/search/export remain denied. Do not infer contact access from agency-wide lead access.
- **FIELD-05 — developer business contacts:** are developer phone/email approved for all agents, or manager-only? Current behavior: catalogue read and UI expose these fields to both agents and managers. Separately, may any future global search match on developer phone/email? The dormant search repository matches them but does not return their values; the search route and UI caller are absent. Do not activate search or change display until both questions are decided.
- **Free-text content and retention:** define allowed content, role visibility and retention/deletion for task.description, interaction notes, next-task description, buyer requirement notes, and developer/project/property descriptions. Current behavior: task.description is returned to agents but not rendered; interaction notes and next-task description are accepted but not returned and have no read route; buyer requirement notes and catalogue descriptions are displayed. The current audit/replay/history sources also retain selected catalogue contact/description and property-history data. Specify purpose, access, retention duration, archival/deletion and whether any future search may index these fields. Until decided, preserve POST-only interaction notes and keep generic record/global search unmounted.
- **Data-store retention:** developer update audit snapshots and catalogue command replay snapshots can contain developer phone/email/description; property history is append-only. No approved retention/cleanup duration is evidenced. Decide retention and access before exposing readers or adding cleanup/purge behavior.

### Acceptance and execution boundary

All tests remain AUTHORED_NOT_RUN / NOT_RUN. Current-main test source identities include: crm-http.test.mjs 4deda3d7856524f1a3f808ade5ec20e8c20d657f; authz.test.mjs ee0eb480682e1ba144271d8c461d6c4928de38ff; task-scope-repository.test.mjs 3fd13026a47221b5d60296a846f461598d1f4fd1; buyer-matching-repository.test.mjs c36e1af0dc02a3226f1afbc5fc7779d7399770cb; real-estate-catalog-repository.test.mjs 7823b67a119a234cf35f8b100cc3b86fa012fdc0; lead-assignment-repository.test.mjs 1acd0c17d2e43c8e3bde159a71aa4618a79cbee1; contact-scope-repository.test.mjs 48f7465008d3a8dfa3e488ffba11b51eb276f513; Local Admin event-core-auth-proxy.test.mjs ff4b08e17615decb80784b3b53dd081edeef50ea. No tests, Actions, runtime, browser, PostgreSQL, migrations or deployment were executed.

**RC-0.3 source-map disposition:** the 19 direct UI call expressions, 15 BFF CRM patterns, Event Core-only contact route, action/record scopes, UI-consumed fields, candidate PR dispositions and raw-path gap are now reconciled in this specialist matrix. Remaining source-conformance gaps are explicitly listed above; FIELD-04/05 and free-text/retention decisions are carried to RC-0.4. This is source-map completion only, not product acceptance or permission to implement the listed gaps.

## Current-main route-contract reconciliation — Buyer Matching, assignment preview and privacy decisions — 2026-12-29

This addendum supersedes conflicting older row and carry-forward statements above. The older rows remain historical audit evidence, not current source status.

- **Row 5 — Buyer Matching GET:** current Event Core handler now maps agent to `lead.read.assigned` and manager to `lead.read.agency`, requires the mapped action before repository access, and fails closed for unsupported roles or missing/denied/throwing policy. Current `crm-http.test.mjs` covers both role mappings, repository call ordering, malformed query rejection and fail-closed cases. The Buyer Matching repository independently enforces purchase-lead and actor/agency scope. This is SOURCE_IMPLEMENTED / TESTS_AUTHORED; runtime/PostgreSQL/browser acceptance remains NOT RUN. The older statement that this route lacks a named lead-read action is superseded.
- **Row 15 — assignment preview:** current `lead-assignment-repository.mjs` locks and reads the lead before selecting the preview action: unassigned lead uses `lead.assign`; already-assigned lead uses `lead.reassign`. `lead-assignment-repository.test.mjs` contains separate tests for both branches. The older claim that every preview uses `lead.reassign` is superseded. The preview remains a manager-only, one-lead, read-only projection; no general task access is granted.
- **D-08 / contact detail:** shared-contact visibility remains the owner-approved assigned-linked-lead rule. The direct Event Core contact-detail route is agent-only and not BFF/UI exposed; contact list/search and manager contact detail remain unavailable. Do not add a separate named contact-read action absent an owner revision of Gate A.
- **D-07 / task reads:** repository scope remains assignee OR current owner of linked lead. This is a repository visibility invariant, not an approved `task.read.visible` action. Do not add that action absent an owner revision of Gate A.
- **FIELD-05:** developer phone/email are owner-approved shared business-contact fields in existing catalogue detail projections for active agents and managers. Do not treat FIELD-05 as an open visibility decision. Developer phone/email remain prohibited as global-search match predicates; global search stays dormant/unmounted.
- **Still open:** catalogue free-text content/retention; FIELD-04 manager contact-detail surface; audit/replay/property-history access and retention; exact route-level catalogue create/update negative coverage where identified in the older rows; and remaining MVP-06 runtime, PostgreSQL, browser, recovery and operational acceptance. The Gate A matrix remains PREPARED / NOT EXECUTED / RELEASE BLOCKED.

No source, test, role grant, route exposure, schema, migration, database, deployment or provider resource was changed by this documentation reconciliation.


## G260 — BFF canonical-path alias rejection implemented — 2026-12-29

This section supersedes the earlier carry-forward item above that listed raw-path canonicalization as an open defense-in-depth gap.

- The BFF now extracts the raw request pathname and compares it with the WHATWG URL parser's canonical `target.pathname` before allowlist resolution. If URL parsing normalized the path (including encoded dot-segment aliases), the BFF returns 404 before upstream access.
- Regression covers `/api/crm/leads/%2e%2e/me` (which previously normalized to `/api/crm/me`): expected 404 and zero upstream calls; the canonical `/api/crm/me` path remains forwarded.
- PR #438 merged at `6bb11af605db89ee1b54756c06532237423bd053`. Exact-head Local Admin authentication/BFF integration tests passed (run `52562359232`); scoped lead record workspace contracts passed (run `52562359261`); operational-status focused acceptance passed (run `52562359383`). Source-tree run `52562361073` completed with all PostgreSQL 16, runtime-role/least-privilege, opaque-session and Argon2id checks passing; broad unit/contract jobs retained the inherited baseline.
- Baseline comparison against `52527629421` across all six suite/runtime pairs: Event Core 79 and Local Admin 48 failures per Node 22.23.4/24/26; **0 new / 0 cleared identities**. Structured failure report validation passed.
- No privilege escalation or data-scope bypass had been demonstrated before the fix; this was defense-in-depth route canonicalization. No allowlist or permission was broadened.
- No shared/live DB, real user data, paid resource, Railway/provider action, deployment or external probe was used. This is not production acceptance.


## G261 — catalogue write-route policy-exception coverage — 2026-12-29

This section supersedes the older row 12–13 wording that no focused route-level create/update tests exist. It does not claim full repository command acceptance.

- **HTTP handler coverage now present:** PR #437 added tests for manager `catalog.manage` authorization before mutation-integrity verification and repository access; agent/action denial; rejected mutation-integrity verification; and unsupported query keys rejected before policy evaluation.
- **Policy exception coverage now present:** PR #439 adds create/update cases where `authorizeAction` throws. Both return the fail-closed 503 response before mutation-integrity verification or repository access.
- **Repository-level coverage:** current `real-estate-catalog-repository.test.mjs` asserts non-manager create/update rejection before DB access. It does not yet provide positive transaction-level create/update tests or focused stale-version/rollback assertions. The PostgreSQL acceptance harness does not currently contain direct catalogue create/update command cases.
- **Disposition:** route authorization and fail-closed ordering are SOURCE_TESTED; repository command transaction, idempotency, audit and optimistic-version behavior remain source implementation / focused repository-test gap / NOT ACCEPTED. Do not equate mocked HTTP handler tests with successful database command acceptance.
- PR #437 merged at `958845153484842025ca00c1959b57962b03dbe0`; PR #439 merged at `af99148cb44d8befa66b3ad9fce5ecc0b0909507`. Exact-head focused tests and guarded PostgreSQL acceptance passed on both PRs. Their broad source-tree suites retained inherited identities only (0 new / 0 cleared against baseline).
- No schema, migration, command semantics, retention, audit payload, permission or deployment behavior changed in these test-only PRs.


## G262 — catalogue developer audit minimization test added — 2026-12-29

- PR #440 adds a repository-level unit regression for developer update audit JSON: before/after snapshots contain only `status` and `version`; phone, email and description values are absent; the mocked transaction commits without rollback.
- This is direct test evidence for the Stage 4 immutable-audit allowlist. It does not test the PostgreSQL implementation, command replay snapshot contents, property-history retention or deletion.
- Remaining catalogue command gaps: no positive PostgreSQL create/update command acceptance, no dedicated stale-version/rollback integration case and no live/shared DB validation. Keep these distinct from the now-covered HTTP action gate and audit JSON unit contract.
- Exact-head source-tree CI and post-merge run `52564592427` both preserved the inherited broad failure baseline (Event Core 79 / Local Admin 48 per Node 22.23.4/24/26; 0 new / 0 cleared identities); all guarded PostgreSQL 16 acceptance jobs passed.


## G263 — property-history allowlist regression added — 2026-12-29

- PR #442 adds a repository-level unit regression for property updates. Property-history and immutable-audit before/after JSON must contain exactly: `price`, `currency`, `external_availability`, `source_kind`, `availability_checked_at`, `price_checked_at`, and `version`.
- The test changes free-text `description` and `source_note` alongside price and asserts those values, `source_label`, and layout URL are absent from history/audit payloads. It also checks the expected `price_changed` and `source_changed` event types.
- PR #442 merged at `3cff99470be55a12579885c66517ba2b91269236`. Exact-head source-tree run `52565774118` executed the Event Core server tests; the new test introduced no failure identity. All committed-source PostgreSQL 16 acceptance jobs passed on Node 22.23.4/24/26; runtime-role/least-privilege, Local Admin PostgreSQL, opaque-session and Argon2id checks passed.
- Broad suite identities remain inherited (Event Core 79 / Local Admin 48 per Node runtime; 0 new / 0 cleared against baseline). Aggregate CI remains red.
- This is unit-test evidence for the Stage 4 field allowlist, not a decision on history retention, readers, archive/deletion, or production acceptance.


## G264 — PR #442 post-merge confirmation — 2026-12-29

- Post-merge main workflow `52566114390` completed with all PostgreSQL 16/runtime-role/least-privilege/opaque-session/Argon2id acceptance jobs passing.
- Broad suite identity comparison against baseline `52527629421`: 0 new / 0 cleared identities across all six Event Core/Local Admin × Node 22.23.4/24/26 pairs. Aggregate CI remains red on inherited failures.
- This confirms no new failure from PR #442; it does not establish production readiness or resolve catalogue replay/history retention governance.


## Current-main correction — BFF raw-path canonicalization guard — 2026-12-30

This addendum supersedes the stale §BFF raw-path canonicalization disposition above. The older finding remains historical evidence of the issue before its source correction; it is not a current-main open gap.

- Current Local Admin BFF source `apps/local-admin/src/event-core-auth-proxy.mjs` (blob `cef127148f268d14ab8f1ff5329f3ca72baebd02`) extracts the raw request pathname and compares it with WHATWG-normalized `target.pathname` before auth/CRM route resolution. A mismatch returns 404 before any upstream call.
- Current BFF test source `apps/local-admin/tests/event-core-auth-proxy.test.mjs` (blob `8b49c79a4994cd343b4064f2800997001c06f1e1`) contains the discriminating regression: `/api/crm/leads/%2e%2e/me` returns 404 with zero upstream calls, while canonical `/api/crm/me` is forwarded normally.
- The focused Local Admin auth-proxy/UI workflow passed on the exact PR #473 head (run `52756899695`); the post-merge main focused Local Admin PostgreSQL, opaque-session and native Argon2id jobs also passed in run `52757360706`. This is focused regression evidence, not full-suite green.
- The current regression test explicitly exercises the encoded dot-segment alias and canonical positive control. It does not separately enumerate every encoded-slash, trailing-slash or backslash variant described in the historical archive; do not claim those individual vectors are covered by this test. The raw/canonical equality guard rejects normalization aliases before routing.
- **Disposition:** the previously recorded raw-path canonicalization gap is CLOSED in current source with a focused regression. No further source change is justified by this finding. The broad inherited CI baseline and all unrelated owner-decision boundaries remain unchanged.

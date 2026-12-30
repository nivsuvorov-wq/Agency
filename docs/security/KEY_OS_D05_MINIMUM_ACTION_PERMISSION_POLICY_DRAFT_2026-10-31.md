# KEY OS — D-05 minimum action-permission policy

**Status:** OWNER-APPROVED FIRST-SLICE POLICY / D-05 LEAD-READ ACTION SOURCE IMPLEMENTED; LOGIN/LOGOUT/SESSION-RESTORE SOURCE WIRED; CREDENTIAL PROVISIONING/RESET NOT WIRED; MFA DEFERRED; ACCEPTANCE NOT RUN / PUBLIC REPOSITORY — INTERNAL_PRODUCT / NOT_PRODUCTION_READY  
**Date:** 2026-10-31  
**Scope:** first CRM vertical slice for one agency and one legal entity  
**Dependencies:** D-03, D-04, Issues #34, #46, #47; D-01 and D-02 owner-decided

> This document narrows D-05 into an implementable review surface. It does not grant runtime permissions, approve new business powers, select an identity provider, mount routes, or authorize production data use. “Proposed” rows remain blocked until explicitly approved and tested.

## 1. Authorization model

Every protected action requires all of the following, independently:

1. **Authenticated principal:** resolved from the trusted server-side session and authoritative active `key_users` row.
2. **Action capability:** a server-side D-05 policy explicitly allows the action for the principal's authoritative role.
3. **Record scope:** repository/SQL predicates prove that the principal may access the specific record and linked records.
4. **Field/transition scope:** the response or mutation is limited to the approved fields and valid state transition.
5. **Request integrity:** state-changing browser requests independently pass Origin/CSRF/content-type checks.

A successful check at one layer never substitutes for another. In particular:
- manager lead visibility does not grant contact/task/interaction access;
- task visibility does not grant task mutation;
- handoff preview does not grant general task list/detail access;
- CSRF/Origin verification is not RBAC;
- hiding a UI control is not authorization.

The principal must not contain a client-supplied `permissions` array. Keep only trusted identity/role/session metadata; evaluate each capability through an application-owned policy. Missing or malformed policy denies by default.

## 2. Capability catalogue — first-slice boundary

| Capability key | Role | Record/field scope | Status | Gate / implementation note |
|---|---|---|---|---|
| `lead.read.assigned` | Agent | Leads where `responsible_user_id = actor` | OWNER-DECIDED scope; implemented read primitive | SQL-scoped list/detail; no unassigned or other-agent lead |
| `lead.read.agency` | Manager | All leads in the single agency, including unassigned | OWNER-DECIDED scope; implemented read primitive | Does not include linked contact details, tasks, interactions, notes or exports |
| `lead.activity.read.agency` | Manager | Read-only allowlisted activity projection for a lead in the single agency | OWNER-APPROVED 2026-12-27; IMPLEMENTED and MERGED in PR #259 at `36d6b9c3016d32cc7ac46653758e68f341be920b`; focused route, PostgreSQL 16 projection and Chromium manager activity privacy acceptance PASS; broad regression remains red | Six event families only; interaction channel/direction/outcome and minimal event metadata; no notes, contact PII, task titles/descriptions, raw audit JSON or mutation rights; repository repeats scope and allowlist checks |
| `contact.read.via_assigned_lead` | Agent | Contact only if at least one linked lead is currently assigned to actor | OWNER-DECIDED scope; implemented read primitive | No contact list/search, edit, merge or export |
| `task.read.visible` | Agent | Task where actor is assignee OR current owner of its linked lead; mandatory linked-lead join | OWNER-DECIDED scope; implemented read primitive | Standalone tasks excluded; no write implied |
| `lead.create` | Manager | Purchase-only manual intake; strict contact/source/channel/interest allowlist | OWNER-DECIDED first-slice action; source-mounted; runtime acceptance pending | CSRF/session integrity, idempotent request ID and transactional contact/lead creation; no sale/rental intake |
| `lead.assign` | Manager | One unassigned lead; target must satisfy the separately approved recipient rule | OWNER-DECIDED action; repository command and HTTP handler source-mounted in INTERNAL candidate; runtime acceptance pending | Initial reason optional; lead lock and atomic history/audit required |
| `lead.reassign` | Manager | One currently assigned lead and its exact open-task set | OWNER-DECIDED action; repository command/preview and HTTP handler source-mounted in INTERNAL candidate; runtime acceptance pending | Reassignment reason mandatory; same-agent request is a no-op; explicit recipient for every open task; atomic handoff; narrow preview only |
| `interaction.record_and_followup` | Agent | One currently assigned lead and its linked contact; follow-up task assigned to actor only | OWNER-APPROVED in section 9; repository ownership guard and HTTP handler source-mounted in INTERNAL candidate; runtime acceptance pending | Actor must come from trusted principal; lead ownership is revalidated under lock before contact/domain/audit writes |
| `task.status.complete` | Agent | Current task assignee only; `open → completed` only | OWNER-APPROVED in section 9; repository graph and handler action check source-mounted in INTERNAL candidate; runtime acceptance pending | No reopen/cross-transition; requires session-bound request integrity and named action |
| `task.status.cancel` | Agent | Current task assignee only; `open → cancelled` only | OWNER-APPROVED in section 9; repository graph and handler action check source-mounted in INTERNAL candidate; runtime acceptance pending | No reopen/cross-transition; requires session-bound request integrity and named action |
| `catalog.read` | Agent, Manager | Shared developer/project/property catalogue; no buyer PII or write access | OWNER-APPROVED for first release (2026-12-14) | Read-only access to developer-owned supply; availability remains a sourced observation |
| `catalog.manage` | Manager | Create/update developers, projects and properties; no delete or external reservation authority | OWNER-APPROVED for first release (2026-12-14) | Writes require CSRF verification, version/idempotency checks and audit history |
| `buyer_requirement.update` | Agent, Manager | Purchase lead only; agent must be current lead owner, manager agency-wide | OWNER-ACCEPTED with merged PR #178 (2026-12-14) | Repository rechecks purchase-lead scope transactionally; paused/closed requirements are not silently reactivated |
| `buyer_shortlist.add` | Agent, Manager | Same purchase-lead scope; property must be canonical and currently eligible | OWNER-ACCEPTED with merged PR #178 (2026-12-14) | Requires mutation integrity and action authorization; duplicate/replay behavior is source-present, runtime acceptance pending |
| `buyer_shortlist.update` | Agent, Manager | Shortlist item must belong to the scoped purchase lead | OWNER-ACCEPTED with merged PR #178 (2026-12-14) | Rechecks active requirement and current property eligibility; `presented` requires completed held showing for same lead/property; deferred calendar evidence remains a blocker |
| `task.status.reopen` / `task.status.restore` | None by default | Exact task; mandatory reason if ever approved | DENY BY DEFAULT | Separate correction action only; never via generic status PATCH |
| `lead.stage.change` | None by default | Assigned lead only if later approved | OPEN / DENY BY DEFAULT | Requires a defined stage graph, role, evidence and audit |
| `contact.merge` | None by default | Explicitly reviewed contact pair | OPEN / DENY BY DEFAULT | Issue #33; manual review, merge/reversal and PII controls unresolved |
| Search, counts, dashboards, exports | None by default | No broader scope than direct reads | DENY BY DEFAULT | Each route needs separate use case, field scope and scoped SQL acceptance |
| Admin/operations CRM data access | None by default | No client data by virtue of role | DENY BY DEFAULT | User/config administration and operational support are separate policy domains |

The table deliberately contains no blanket `crm.read`, `manager.all`, `task.update` or `admin.access` capability.

## 3. Manager assignment and handoff contract

The owner-approved business behavior is:
- manager alone assigns and reassigns leads;
- first assignment reason is optional; reassignment reason is mandatory and nonblank after server normalization;
- same-agent assignment is a no-op with no history/audit/task changes;
- every open task requires an explicit recipient choice;
- lead owner and all selected open-task executors change atomically;
- previous activities, tasks, notes and audit history are preserved.

The narrow manager preview is part of `lead.reassign`, not a manager-wide task read:
- input is one lead ID;
- verify manager capability and current lead scope;
- return only tasks currently open and linked to that lead;
- never expose unrelated tasks, contact list, private interaction history or full task descriptions;
- candidate allowlist pending privacy review: task ID, current assignee identifier, status, due date and priority. Free-text title/description are excluded until their PII exposure is reviewed and approved.
- preview is advisory. Commit must lock/re-read the lead and exact open-task set, compare versions and reject the whole command if anything changed.

Issue #48's owner reconciliation dated 2026-12-12 approves Option A: active agents only. Issue #48 remains open for implementation/acceptance, not for the policy choice. The current runtime composition injects this rule and the assignment repository revalidates the recipient's active state and role inside the transaction. Keep the callback mandatory; do not broaden it without a new owner decision. A foreign key proving that a user exists is insufficient.

## 4. Verified source gaps that must be closed before enabling writes

Bounded source review of the candidate files:
- `crm-http.mjs` accepts a named `authorizeAction` callback for protected mutations, separately from `verifyMutationRequest`; the former checks D-05 capability, the latter checks browser request integrity. The active `server.mjs` entrypoint now initializes `createEmployeeLoginRuntime()` and `createFirstSliceCrmRuntime()` over the canonical pool, then injects login, MFA and CRM handlers into `createKeyHttpServer()`. This is source-level mounting only; it is not proof of successful startup, HTTP/DB acceptance or production safety.
- `crm-http.mjs` contains manager lead-assignment preview/command and agent interaction + follow-up route handlers. `http-server.mjs` can forward `/api/crm/*` only when `crmHandler` is injected. The active Event Core entrypoint now supplies the composed CRM handler. This mounting is authorized for the INTERNAL_ONLY candidate; public exposure and real customer data remain blocked.
- The canonical candidate now contains `lead-assignment-repository.mjs` and migration `017_lead_assignment.sql`: manager-only assignment/reassignment, lead/task row-version checks, exact open-task set, explicit per-task recipients, append-only assignment history, audit and immutable idempotency receipts are transactional. Both action authorization and task-recipient eligibility are mandatory injected policies; there is no default recipient policy.
- `createLeadAssignmentRuntime()` resolves the actor from the trusted auth runtime and passes authoritative DB actor state into the named D-05 action authorizer. `createFirstSliceCrmRuntime()` composes it and the active `server.mjs` now injects its handler. The handoff preview is one-lead-only and omits title/description/contact details; its field allowlist remains a technical proposal pending owner review.
- `task-scope-repository.mjs` enforces the narrow `task_assignee` SQL predicate and hard-coded first-slice graph `open → completed|cancelled` under row lock; same-state is a no-op. A separate injected transition callback is still required and fails closed. `crm-http.mjs` separately checks the named action and request-integrity callback. Issue #47's owner decision closes the transition-policy question; the issue remains open for implementation/acceptance. The task-status handler is source-mounted through the active server's CRM handler injection; runtime acceptance remains pending.
- `crm-repository.mjs` accepts an `actorId` command field and now locks/re-reads the lead by lead ID + contact ID before contact access or writes, then requires `responsible_user_id = actorId`. The command rejects a former owner before contact access and before interaction/task/audit writes. Unit tests cover the denial; PostgreSQL acceptance additionally tests the reassignment-first lock race. The route handler exists, but active-server mounting remains prohibited by the containment decision.
- `lead-scope-repository.mjs`, `contact-scope-repository.mjs` and `task-scope-repository.mjs` contain useful SQL read scopes; those are not a complete route-level policy.

Repository-level protection now exists for the interaction command:
- lead row is locked and revalidated by lead ID + contact ID + current responsible user inside the same transaction;
- former owner is denied before contact read and before domain/audit writes;
- follow-up task remains self-assigned only;
- interaction, task and both audit events remain atomic with idempotency checks;
- PostgreSQL acceptance now holds the lead row lock, starts an interaction command concurrently, commits reassignment to another agent, and verifies the former-owner command is rejected with zero interaction/task/audit rows.

Still required before any reconsideration of route mounting: complete actual-server positive/negative HTTP tests with disposable PostgreSQL; confirm exact Origin/CSRF, trusted-session lifecycle, cookie behavior and deployment TLS/proxy/listener boundaries; reconcile all route-level action capabilities; and satisfy Issue #46's owner-authorized containment/release process. Do not equate feature-source presence with permission for public exposure, production use or real customer data.

## 5. HTTP policy wiring contract

For each source-mounted route:
- inject an immutable, versioned server-side permission policy into the handler/service;
- require a named capability before calling a mutation repository;
- repository methods independently enforce resource scope and transaction invariants;
- no route may rely solely on `principal.role === 'manager'`, UI hiding, `verifyMutationRequest`, or a repository default;
- unknown route/action, missing policy, unknown role and dependency failure fail closed;
- return non-enumerating 404 for out-of-scope resources; use 403 for a known authenticated action denial only where existence is not leaked;
- log/audit authorization failures without session secrets, contact PII or private notes.

Avoid a generic `requirePermission(role)` wrapper that is not tied to an action. The permission key must be named at the route boundary and positive/negative tested.

## 6. Minimum route acceptance matrix

| Route/action | Positive test | Negative tests |
|---|---|---|
| Agent list/detail lead | Own assigned lead | Other agent, unassigned, inactive actor, forged actor ID |
| Manager list/detail lead | Any agency lead including unassigned | Admin/operations, unknown role, session/user-store outage |
| Agent contact detail | Contact through at least one assigned lead | Manager, unrelated agent, contact ID guessing, no assigned linked lead |
| Agent task list/detail | Assignee OR current linked-lead owner | Unrelated agent, manager, standalone task, lead-owner change race |
| Agent interaction + follow-up | Assigned lead, contact matches, follow-up assigned to actor | Other/unassigned lead, forged actor, inactive actor, changed lead owner during transaction, cross-agent task recipient |
| Manager assignment | Unassigned lead, eligible recipient | Agent/admin/operations, already assigned lead, inactive/ineligible recipient, two-manager race |
| Manager reassignment/handoff | Assigned lead + explicit map for every open task | Missing reason, missing task choice, unrelated task ID, stale lead/task version, task status changed after preview, inactive/ineligible recipient, audit failure |
| Task status | Owner-approved current-assignee-only `open → completed` or `open → cancelled`; terminal in ordinary command | Wrong actor, other transitions, missing action policy, failed Origin/CSRF, stale state, audit failure |
| Search/export/merge/admin support | No first-slice route | Deny all roles until separately specified |

For each mounted action, run:
- HTTP tests through the actual Event Core server adapter, not only the framework-neutral handler;
- repository SQL tests with at least two agents, one manager, unassigned lead, shared contact and unrelated/standalone task;
- forged body/header tests;
- audit failure rollback and concurrent-write tests;
- policy absence/unknown role tests;
- session revocation and disabled-user tests.

## 7. What is decided and what remains open

**Owner-decided and must be preserved:** single agency/no teams; Event Core sole CRM write owner; agent assigned-lead scope; manager agency-wide lead read; shared-contact access through an assigned lead; task visibility as executor OR current lead owner; manager-only assignment/reassignment; mandatory reassignment reason; same-agent no-op; per-task explicit open-task recipient selection; no silent bulk transfer.

**Not decided by this document:** exact eligible task-recipient set; whether interaction + follow-up action is approved as first-slice agent capability; task status transition graph; exact D-05 capability map beyond the owner-decided scopes/actions; manager handoff preview fields; admin/operations CRM access; search/count/export; stage changes; contact merge.

**D-03/D-04 remain separate gates:** this draft assumes a trusted principal interface but does not choose the identity provider, approve assurance metadata, or complete the session lifecycle.

## 8. Stop conditions

Keep CRM/auth handlers INTERNAL_ONLY and do not expose CRM writes to production or real customer data until:
- D-03/D-04 are approved and the real session lifecycle/browser boundary is implemented;
- the owner approves the exact D-05 capability rows needed for the first release;
- every route has named permission wiring and positive/negative HTTP tests;
- resource scope is enforced in SQL/transaction;
- interaction repository command enforces assigned-lead scope and has a PostgreSQL reassignment-lock race test;
- assignment/history/handoff/idempotency/recipient policy and task status policy are closed where those actions are exposed;
- audit grants/retention and migration rollback are accepted.

No source, SQL, schema, migration, production configuration or data is changed by this policy draft.


## 9. Owner decisions applied — first-slice D-05 policy (2026-11-01)

This section supersedes conflicting proposed/open labels in the earlier draft. It records approved policy, not proof that every permission is already wired in runtime.

### Explicit D-05 read capabilities
- `lead.read.assigned`: agent reads only leads currently assigned to that agent.
- `lead.read.agency`: manager reads all agency leads, including unassigned leads.

### Separate approved visibility invariants — not blanket D-05 grants
- Contact read follows D-08: an agent may read a shared contact only through at least one currently assigned linked lead. Manager lead-read does not grant contact details.
- Task read follows D-07: current task assignee OR current owner of the linked lead. This grants visibility only, not mutation or manager-wide task access.
- These rules retain their original decision provenance and are not new blanket D-05 capabilities.

### Approved first-slice mutation capabilities
- `interaction.record_and_followup`: agent only, on a lead currently assigned to the trusted actor; follow-up task assigned to that actor only. Repository must lock/revalidate current lead ownership in the same transaction before contact access or any interaction/task/audit write.
- `task.status.complete`: current task assignee only, from `open` to `completed`.
- `task.status.cancel`: current task assignee only, from `open` to `cancelled`.
- `buyer_requirement.update`: agent and manager may update requirements only for a purchase lead in their repository scope (agent: current assigned lead; manager: agency-wide purchase lead). The requirement state is preserved; editing does not reactivate paused/closed profiles.
- `buyer_shortlist.add`: agent and manager may add a canonical property to a shortlist for a purchase lead in the same scope. Repository rechecks lead scope and current property/project/developer eligibility.
- `buyer_shortlist.update`: agent and manager may update a shortlist item belonging to a scoped purchase lead. Active requirement and current property eligibility are rechecked; `presented` requires a completed showing with held attendance for that exact lead/property. Calendar schema and positive PostgreSQL/browser acceptance remain deferred.
- `completed` and `cancelled` are terminal in the ordinary status command. Same-state requests are no-op. No generic PATCH may reopen, restore or cross-transition a terminal task. Any correction requires a separate named action, mandatory reason, append-only audit and a new owner decision.
- Lead assignment/reassignment remains manager-only under the already-approved business contract. Every open-task recipient is selected explicitly and atomically with the lead owner change. This section records active agents only as the approved recipient set. Issue #48's 2026-12-12 owner reconciliation and D-07 decision-register entry agree; the policy choice is closed. The repository still requires an explicit injected policy, and the active runtime supplies the approved active-agent-only rule. Issue #48 remains open for implementation/acceptance, not policy selection.

### Denied / not in first slice
Manager task status mutation or general task list/detail access; admin/operations client-data access by role; generic task update/reopen; cross-agent task delegation; broad search/count/export; dashboards with client data; contact merge; stage changes; client-data deletion.
No permission is granted by UI visibility, lead-read, task-read, handoff preview, role name alone or CSRF validation.

### Implementation gates
Keep named action policy injected and fail-closed; enforce task transitions inside the locked repository transaction and preserve shared task version used by handoff; add actual HTTP positive/negative tests for actions, forged actor fields, Origin/CSRF and no-write behavior. Validate actual origins and TLS/proxy topology. CRM/auth handlers are source-mounted in the INTERNAL_ONLY candidate under the owner's 2026-12-13 authorization. Do not expose production/customer data until all gates pass.

## Authentication policy clarification — 2026-12-12 owner decision

MFA is deferred for every role in the first slice. Password authentication issues the normal server-side session for all active roles. MFA enrollment, TOTP challenge and recovery are not prerequisites for login and are not represented as an enabled first-slice capability. This clarification does not weaken password verification, shared rate limiting, session issuance, Origin/CSRF checks or server-side action/resource authorization.


## 17. Owner decision — developer catalogue permissions (2026-12-14)

The owner confirmed the first-release role split:
- Managers may create and update developers, projects and properties.
- Agents may read the shared catalogue for buyer matching but may not create, update or delete catalogue records.
- No delete capability is granted in this first release.
- No catalogue permission grants access to buyer PII beyond the separately approved CRM capabilities.
- External availability is a sourced observation, not a reservation or stock guarantee.

This decision approves the business permission split only. Runtime enablement remains gated on tests, migration reconciliation, record-scope enforcement and end-to-end acceptance.

## 18. Owner acceptance — Buyer Matching actions (2026-12-14)

The owner accepted PR #178 for merge before automated tests were available. The merged PR body records the exact action contract and actor/resource scope now reflected in `authz.mjs`, the Buyer Matching repository and the source manifest:
- `buyer_requirement.update`, `buyer_shortlist.add` and `buyer_shortlist.update` are available to agent and manager.
- Agent scope is limited to currently assigned purchase leads; manager scope is agency-wide purchase leads; all other roles are denied.
- Repository transactions independently recheck lead ownership/scope. Shortlist writes additionally validate canonical property eligibility; transitions to `presented` require a completed held showing for the same lead/property.

This owner acceptance authorizes the source-level capability contract only. PR #178 is merged at `f725d9b932b00126ba36fc9d2db1870830186aaf`; Node tests, SQL/JS parity, disposable PostgreSQL and browser/E2E acceptance were explicitly deferred. No migration application or runtime acceptance is implied.


## Current-main policy and release reconciliation — 2026-12-24

This document records owner-approved first-slice business permissions and source-level policy contracts. Historical `INTERNAL_ONLY` labels refer to the product's earlier internal release boundary, not repository visibility. Current repository/product status is `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

The current main Event Core entrypoint composes employee login and CRM handlers; source mounting is not runtime or production acceptance. The owner-approved authentication clarification remains: MFA is deferred for every first-slice role; password login issues the normal server-side session for agent, manager, admin and operations; the reserved MFA route returns `404 mfa_deferred`. No MFA capability is available in this slice.

The policy rows and owner decisions in §§9, 17 and 18 remain the business-permission source for this first slice, subject to the explicitly stated record/field scopes and independent request-integrity checks. This policy file does not certify every route or repository implementation. Route-level authorization, SQL predicates, field projections, migration consistency, HTTP behavior and positive/negative acceptance must be reconciled against current main and remain unaccepted where not evidenced. No new capability is granted by this addendum.

No tests, Actions, runtime, browser, PostgreSQL, migrations or deployment were executed for this reconciliation. Production secret/configuration provisioning and all release gates remain outstanding.


## 19. Current-main action-map and authentication wiring reconciliation — 2026-12-24

**Current-main baseline before this documentation batch:** `7c42ee58ca308a209697faf8ed64772cd9f53f5f`. This addendum supersedes older INTERNAL_ONLY labels and implementation claims where they conflict with current source.

- Repository visibility is PUBLIC; product status is INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Employee password login and CRM handlers are source-mounted in the internal Event Core candidate; runtime/browser/PostgreSQL/security acceptance remains NOT_VERIFIED. MFA is deferred for every role; the reserved MFA route returns `404 mfa_deferred`.
- The current `KEY_OS_FIRST_SLICE_ACTION_POLICY` in `authz.mjs` contains 13 named keys: `lead.read.assigned`, `lead.read.agency`, `lead.create`, `lead.assign`, `lead.reassign`, `interaction.record_and_followup`, `task.status.complete`, `task.status.cancel`, `catalog.read`, `catalog.manage`, `buyer_requirement.update`, `buyer_shortlist.add`, `buyer_shortlist.update`. The older master capability register's count of 26 is a historical snapshot, not the current first-slice action-map count.
- `lead.create` is present in both the current D-05 table and `authz.mjs`; it is manager-only, purchase-only, request-integrity protected and backed by the idempotent repository command. No broader intake capability is implied.
- `lead.read.assigned` and `lead.read.agency` are present in the action map. Current `crm-http.mjs` now invokes `authorizeAction` before both lead collection GET and lead detail GET: manager maps to `lead.read.agency`, agent maps to `lead.read.assigned`; missing, false, or throwing policy fails closed with 403 before repository access. This source change is in main at commits `66e6aae4b2564fe62f6740de35f2c509735629b7` and `50f9e6d4a81af2b36d3d5bd703442ec271c117de`, with focused tests added. Tests have not been executed; Gate A/runtime/browser acceptance remains NOT RUN. PR #209 is CLOSED / UNMERGED donor evidence; PR #213 remains OPEN / DRAFT but its D-05 read-action hunk is now overlapping/redundant and must be reconciled before any integration.
- The current BFF has 15 explicit CRM route patterns and the Local Admin UI has 19 direct `crmRequest()` call expressions (17 logical crosswalk rows; reassignment adds a second preview/commit caller pair). Calendar, attachment, deal-document, finance and other advanced route families are not part of this current first-slice BFF/handler surface.
- Logout and browser session restoration are now source-wired in current main: `employee-login-runtime.mjs` returns the logout handler; `server.mjs` injects it; `http-server.mjs` dispatches `POST /api/auth/logout`; Local Admin BFF allowlists logout; `auth-ui.js` exposes sign-out and restores a live session after reload by reading the host-only `__Host-key_os_csrf` cookie and calling `GET /api/crm/me`. Login issues and logout clears the CSRF cookie. The opaque session cookie remains HttpOnly. Auth/session and browser contract tests are authored but NOT_RUN; no HTTP/browser/PostgreSQL/security acceptance is claimed. Credential provisioning/activation/reset delivery remains unmounted and MFA enrollment remains deferred.

Named-action permission, request integrity, record scope, field projection and transaction invariants remain separate controls. No test, Actions, runtime, browser, PostgreSQL, migration or deployment acceptance was performed.


## 20. Owner acceptance — Buyer Matching read authorization (2026-12-27)

The owner approved reusing the existing role-specific lead-read capabilities for Buyer Matching GET. No new `buyer_matching.read` capability is introduced:
- Agent: `lead.read.assigned`.
- Manager: `lead.read.agency`.
- Unsupported roles, absent/false/throwing authorization policy are denied before Buyer Matching repository access.
- The repository's independent lead assignment/agency scope checks remain mandatory; this action check does not replace record-level authorization.
- Buyer Matching write capabilities remain separate and unchanged.

This is a source-level policy decision. Runtime, PostgreSQL and browser acceptance remain separate release gates; no broader read access is granted.

## 21. Current-main authentication and task-field reconciliation — 2026-12-27

**Current source baseline:** authentication and CRM source on main at `30bb1964a1f648e5c727e60b56cf6aca2c80c146`; PR #309 adds browser acceptance only and is merged at `380b5a6d7bd2bf724d7bc5351c5c574f61b27160`. This addendum supersedes the stale implementation/test status in §19; it does not change owner policy.

- The current `KEY_OS_FIRST_SLICE_ACTION_POLICY` contains 20 named keys: `lead.read.assigned`, `lead.read.agency`, `lead.create`, `lead.assign`, `lead.reassign`, `lead.status.start`, `lead.status.close`, `lead.status.reopen`, `interaction.record_and_followup`, `lead.activity.read.agency`, `task.status.complete`, `task.status.cancel`, `catalog.read`, `catalog.manage`, `buyer_requirement.update`, `buyer_shortlist.add`, `buyer_shortlist.update`, `contact.identity.review.agency`, `auth.employee.provision`, and `auth.employee.temporary_password.issue`. The 13-key count in §19 is historical.
- D-07 task visibility remains a separate repository invariant, not a D-05 action grant. Agent task list/detail scope is the task assignee OR the current owner of the linked lead; the repository rejects unsupported roles and independently applies the record predicate. Manager lead-relations projections contain no task summaries. Do not add `task.read.visible` to the D-05 action map.
- D-08 contact visibility remains separate from a generic contact-read grant. The direct Event Core contact-detail route is not exposed by the Local Admin BFF; its repository applies the assigned-lead predicate. No generic contacts list/detail workspace is exposed.
- Employee auth currently mounts password login, logout, first-login password change, admin-only agent provisioning and admin-only temporary-password reissue. The temporary password is shown once; reissue revokes existing sessions/challenges. Activation-token delivery, password-reset delivery and employee-deactivation HTTP routes are not mounted. MFA remains deferred for every role; the reserved route returns `404 mfa_deferred`.
- Session controls are source-composed: opaque server-side session tokens (only token hashes stored), HttpOnly/Secure host-only session cookie, separate synchronizer CSRF cookie, exact trusted-origin checks at the BFF boundary, session-bound CSRF verification, active-user/role re-resolution, idle and absolute expiry, current-session logout revocation, and session revocation on temporary-password reissue. Credential verification uses Argon2id and the shared HMAC-keyed username/client rate limiter.
- Exact focused evidence: Source Tree run `52165894521` on head `e548f348a7ceff3b68db2b0d9770b56c9f505cf8`; Event Core PostgreSQL 16 acceptance PASS on Node 22.23.4, 24 and 26. The Node 22 log records Chromium manager session restore after reload, CSRF rehydration, logout revocation, both cookie clears and protected-route denial, followed by `PostgreSQL acceptance: PASS`. Opaque session resolver PostgreSQL tests and native Argon2id runtime PASS on Node 22/24/26.
- Broad Source Tree remains red on the same baseline set: 132 unit/contract failures and 51 Local Admin PostgreSQL/source-marker failures, with no new failures in this test-only browser acceptance PR. This is not full L3 regression, production or pilot acceptance.

**Open field-policy finding — TASK-FIELD-01:** D-05 §4's candidate task-read allowlist excludes free-text `title` and `description` until PII exposure is reviewed and approved. PR #299 removed `description` from the active agent task list/detail projection, but current `task-scope-repository.mjs` still returns `title`. The Local Admin BFF allowlists task list/detail and lead-relations routes without field filtering, and `app.js` renders `task.title` in the agent task list and lead relations. Under D-07, both the task assignee and current lead owner can see that title. A title may contain personal or contact information; no owner approval for this free-text field was found in the current decision register.

**No policy or code change is made here.** Keep TASK-FIELD-01 open for owner prioritization: explicitly approve the `task.title` field for the existing D-07 visibility scope, or direct that it be removed/replaced in the task response and UI. Do not infer approval from the existence of the task workflow. Production data, deployment, migrations and MFA remain outside this acceptance.


## 22. Current-main employee administration and recovery reconciliation — 2026-12-28

This section supersedes §21's employee-lifecycle route/action snapshot where it conflicts with the owner-approved PR #355/#356 integration recorded in the active Release Control.

- The current `KEY_OS_FIRST_SLICE_ACTION_POLICY` in `authz.mjs` contains **22** named actions. In addition to the 20 actions listed in §21, `auth.employee.deactivate` is present and is granted only to `admin`. This is the explicit owner-approved deactivation decision; it does not grant activation-token issuance or password-reset delivery.
- Employee deactivation is mounted as `POST /api/auth/employees/{employeeId}/deactivate` in Event Core and the Local Admin BFF. The HTTP handler requires an active admin principal, exact mutation integrity, the named action and rate-limit approval. The repository independently rechecks its admin policy while holding actor/target row locks; one transaction disables the target, revokes sessions, outstanding activation/reset tokens and first-login challenges, and appends the deactivation audit event. The principal resolver reloads the authoritative active/role state on each protected request.
- PR #355/#356 provide focused synthetic PostgreSQL/Chromium evidence (Release Control run `52285707872`): admin-only route, strict empty-object request, inactive account, session/token revocation, audit and immediate protected-route denial despite a stale browser cookie. This is focused acceptance, not full L3 or production evidence.
- The current employee administration surface remains deliberately narrow: provisioning and temporary-password reissue create/recover **agent** accounts; temporary secrets are returned once and the employee chooses the permanent password. PR #473 adds the minimal admin-only agent directory UI and read-only route, returning only `id`, `username`, `displayName`, `active` and `activatedAt`; it reuses the existing deactivation and temporary-password reissue actions. Reactivation, role-change, public activation delivery and password-reset delivery remain unmounted. MFA remains deferred for every first-slice role.
- `auth-session-store.mjs` contains a policy-gated `revokeAllSessions` repository method, but the active login runtime does not configure its required authorization callback and no HTTP/BFF route exposes it. Deactivation and temporary-password reissue remain the available scoped revocation paths.
- **Superseded by §23 (2026-12-30):** the prior statement that self-deactivation and last-active-admin protections were missing is stale. Current main now rejects self-deactivation and serializes active-admin offboarding with a transaction-scoped advisory lock and a minimum-one-active-admin invariant; §23 records exact source and acceptance evidence.
- Activation/reset token repository methods and their dormant handlers do not authorize a public activation/reset capability. Their routes remain unmounted and their action keys are absent from the active named-action map.

No new source, route, permission or test was added by this reconciliation. Existing focused evidence is referenced rather than rerun. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


## 23. Current-main sole-admin continuity safeguards — VERIFIED — 2026-12-30

- `employee-credential-repository.mjs` rejects self-deactivation (`actorId === userId`) with 403 before opening a database transaction.
- When the target is an active admin, it locks actor/target rows in sorted order, obtains the transaction-scoped `key-os:admin-deactivation-invariant` advisory lock, counts active admins and denies the change if the count is one or less. This serializes competing admin-offboarding transactions.
- Unit coverage: `employee-credential-repository.test.mjs` verifies self-deactivation is rejected before DB access and asserts row-lock → advisory-lock → active-admin-count ordering.
- PostgreSQL coverage: `employee-credential-postgres-assertions.mjs` runs two concurrent mutual admin-deactivation requests, expects exactly one to commit and one active admin to remain, then verifies that the surviving sole admin cannot deactivate themselves.
- Exact-head PR #471 Event Core PostgreSQL 16 acceptance and post-merge main run `52750501010` both passed the relevant Event Core PostgreSQL/runtime-role acceptance jobs. The post-merge application/test checkpoint is `e62e5cb5fcd30f3b5f02cafed02c22ebe35e539e`; subsequent main changes were documentation-only.
- **Disposition:** the self-deactivation and last-active-admin safeguards are implemented and covered by unit and disposable PostgreSQL concurrency acceptance. No new owner policy decision or source change is needed for these invariants. This does not add another-admin provisioning or break-glass recovery; those remain separate operational constraints. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


## 24. Owner-approved admin employee directory read — 2026-12-30

- Add named capability `auth.employee.directory.read` granted only to `admin`. It is separate from provisioning, temporary-password issue and deactivation; it does not grant any other employee-management action.
- The capability is used only by `GET /api/auth/employees` and is checked after active server-session principal resolution and before the directory repository query.
- The repository independently requires a well-formed active admin server-session principal. It selects only agent rows and the five approved projection fields: ID, username, display name, active flag and activation timestamp. Inactive agents remain listed for administrative visibility.
- This is not a grant to read general employee credentials or broad user records. No email, phone, password hash, token, session or audit data is returned. The endpoint does not expose manager/admin accounts, role mutation, reactivation or deletion.
- PR #473 merged by squash as `ca34cc7800017c5bfe3e1b005c54cb0aec3d271d`. Exact-head focused unit/BFF/HTTP and Chromium/PostgreSQL acceptance passed; broad-suite comparison found zero new failure identities across six suite/runtime pairs. Post-merge main run `52757360706` passed Event Core PostgreSQL 16/runtime-role acceptance; the structured comparator found zero new failure identities across all six suite/runtime pairs. Broad inherited failures remain. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

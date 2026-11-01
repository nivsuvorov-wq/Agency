# CRM HTTP authorization and scope audit — 2026-10-31

**Status: SOURCE AUDIT / INTERNAL_ONLY / NOT AN APPROVAL.** Reviewed the current canonical candidate on `main`; this report is stored in PR #55's isolated integration-audit branch. No canonical source, schema, route, or production behavior was changed.

## Scope and evidence

Reviewed:

- `apps/event-core/server/src/authz.mjs`
- `apps/event-core/server/src/crm-http.mjs`
- `apps/event-core/server/src/server.mjs`
- `apps/event-core/server/src/lead-scope-repository.mjs`
- `apps/event-core/server/src/task-scope-repository.mjs`
- `apps/event-core/server/src/contact-scope-repository.mjs`
- `apps/event-core/server/tests/crm-http.test.mjs`
- `apps/event-core/AUTHORIZATION_DECISION_REGISTER_V46_8.md`
- `apps/event-core/CRM_RESOURCE_SCOPE_DESIGN_DRAFT.md`
- `apps/event-core/AUTH_RBAC_CONTRACT_DRAFT.md`

The handler factory is **not mounted** by `server.mjs`. All findings below describe candidate source and test behavior, not a live CRM HTTP service.

## Route-to-scope matrix

| HTTP surface | Handler behavior | Repository enforcement | Gap / disposition |
|---|---|---|---|
| `GET /api/crm/leads` and `GET /:id` — agent | Dispatches to assigned-lead methods | SQL filters by `responsible_user_id = principal.userId`; repository requires active `agent` | Narrow agent scope exists in candidate |
| Same — manager | Dispatches to manager-wide list/detail | Manager repository requires active `manager`, but SQL has no team/branch predicate | Global manager scope conflicts with the unresolved team-scope decision unless a specific owner approval is evidenced |
| Same — admin / operations | Falls through to agent methods | Agent repository rejects non-agent principal | Denied by repository today; no explicit route permission map or intentional admin/operations behavior |
| `GET /api/crm/tasks` and `GET /:id` | Dispatches all authenticated roles to assigned-task methods | Repository accepts only agents; read predicate is task assignee **OR** current lead owner; linked lead join excludes standalone tasks | Manager/admin/operations denied. Agent task visibility is broader than task mutation authority and must remain separately specified |
| `PATCH /api/crm/tasks/:id/status` | Checks injected request-integrity callback, UUID, and enum `open/completed/cancelled`; then calls repository | Repository accepts only agent and requires constructor policy `task_assignee`; locks task row and writes audit transactionally | CSRF/request-integrity is not D-05 action authorization. Handler does not assert repository policy configuration or an explicit named permission. No transition graph is enforced |
| `GET /api/crm/contacts/:id` | Dispatches to `getContactForAssignedLead` | SQL permits contact read if **any** lead for that contact is assigned to this agent; repository accepts only agents | Shared-contact visibility follows any assigned lead, not a primary contact owner. AUTH-02 remains a business decision |
| `GET /api/crm/contacts` | Explicitly disabled | No list/search repository method | Correctly unavailable for this slice |
| Interaction / task creation | No HTTP route in handler | Proposed command exists only in isolated spike | No HTTP write exposure; must not be added before D-05 action and object-scope contract |
| Lead assignment / handoff | No HTTP route in handler | Proposed repository spike only | No HTTP write exposure; manager authorization and task recipient eligibility remain unresolved |

## Confirmed cross-document inconsistencies

1. **Manager scope.** `lead-scope-repository.mjs` describes manager access to all agency leads as owner-approved and implements unfiltered SQL. The authorization decision register AUTH-06 says there is no team model and recommends team membership plus team-scoped SQL before manager access. `CRM_RESOURCE_SCOPE_DESIGN_DRAFT.md` likewise recommends team-scoped manager reads. The source of the alleged all-agency approval is not evidenced in the reviewed decision register. Do not silently choose either policy: reconcile the approval record and update the register or implementation proposal.
2. **Task visibility.** Current `task-scope-repository.mjs` hardcodes read visibility to `assigned_to = actor OR linked lead responsible_user_id = actor`. The authorization register describes an explicit constructor policy with three candidate values (`lead_owner`, `task_assignee`, `lead_owner_and_assignee`), but the current file supports only `task_assignee` for status mutation and uses a fixed OR read predicate. Documentation is stale or describes a different revision; align it before any wiring.
3. **Action permissions.** `authz.mjs` provides fail-closed `hasPermission/requirePermission`, but `crm-http.mjs` does not receive a permission policy and does not call either helper. Role checks in repositories are not a substitute for action-specific D-05 capabilities.
4. **Task lifecycle.** HTTP enum validation and the database enum do not define legal state transitions. The repository accepts any allowed status from any prior state (same-state is a no-op). This remains blocked by Issue #47.
5. **Principal role set vs resource support.** Principal resolution recognizes `agent`, `manager`, `admin`, and `operations`; CRM repositories currently implement only agent reads/mutations and manager lead reads. This is fail-closed today but not a complete role contract.

## Additional identity and idempotency findings

6. **D-04 principal semantics.** The current principal resolver emits `authMethod: 'host-session'`; the D-04 contract/Issue #46 currently describes `server-session`. This may be adapter metadata versus canonical semantic value, but the contract must choose one meaning and test it. The principal has no assurance field; do not add one without an authoritative source and a defined mapping.
7. **Idempotency receipt after ownership change.** In the isolated proposed interaction repository, exact replay receipt lookup occurs before the lead ownership recheck. An actor who was authorized for the original interaction can replay the exact command after the lead has been reassigned and receive the original interaction/task identifiers. The replay is a no-write response and does not return notes/contact/task content, but the identifiers are returned after current ownership has ended. This behavior is documented in Issue #46; the policy must decide whether minimal receipt retrieval survives reassignment or whether current ownership must be revalidated before every replay response. Do not change the ordering without deciding the retry contract and concurrency behavior.

## Risk and required work before route wiring

| Priority | Finding | Required evidence / closure |
|---|---|---|
| Blocker | No mounted route, no real host session adapter, no actual HTTP-server integration | Close D-03/D-04 and test through the actual server boundary |
| Blocker | No explicit D-05 permission checks on mutations | Owner-approved first-slice permission matrix; named permissions enforced by handler and transaction/repository |
| Blocker | Manager global-vs-team scope conflict | Trace owner approval; choose exact organizational boundary; implement authoritative membership and SQL predicates or document approved global scope |
| Blocker | Task visibility and mutation policies not aligned in docs | One authoritative policy contract; test read and mutation separately |
| Blocker | No task transition graph | Close Issue #47 with transition/action matrix and locked-row enforcement |
| High | Shared contact is visible to any agent with any assigned lead for it | Owner decision on shared-contact semantics; test multiple agents/leads |
| Blocker | Interaction idempotency replay returns minimal resource IDs before rechecking current lead ownership after a reassignment; receipt contract unresolved | Decide whether replay requires current ownership; then test retry/reassignment races without leaking resource content |
| High | No interaction/task-create HTTP route | Add only after D-05 and ownership/idempotency replay contract are resolved |
| High | CSRF/request-integrity callback is generic and not tied to verified host session | Real Origin/CSRF implementation and actual HTTP tests; shared rate limiting |
| High | Admin/operations are recognized principals but have no CRM capability contract | Define minimal job-specific actions/fields; keep client data denied until then |

## Local Admin boundary and latent second-authority risk

A targeted review of the Local Admin candidate confirms a separate, explicitly isolated localhost sandbox:

- `apps/local-admin/README.md` says `INTERNAL_ONLY`, loopback-only, synthetic fixtures only, no production/real forms/external CRM/real client data, no login, and no network exposure.
- Its current `src/server.mjs` uses the Local JSON repository and exposes local CRUD-like lead/task APIs. This is a local test harness, not a production CRM writer.
- A separate `src/repositories/postgres-repository.mjs` exists as a **disconnected draft**. Its data model uses `organizations`, `users`, `organization_memberships`, `leads.assigned_to_user_id` and a lead-derived task scope; it does not use the canonical Event Core `key_leads.responsible_user_id` model or independent task assignees.
- Local Admin's preliminary access matrix says manager/admin can see all leads in their organization, but that document is explicitly preliminary and says the current HTTP app has no authentication/server authorization. It must not be treated as the current Event Core permission decision.

This is **not evidence of an active second production writer**: README and server wiring explicitly show the PostgreSQL adapter is not connected and the app is local-only. It is a latent divergence risk if someone later wires or deploys it without reconciling D-01.

D-01 is owner-approved: Event Core is the sole CRM backend/API/persistence owner; Local Admin is client-only in the target architecture. Therefore:
- Keep the Local Admin local JSON sandbox isolated and synthetic-only.
- Do not wire its PostgreSQL adapter, migrate its schema, or expose its CRUD API as a shared CRM endpoint.
- Any future Local Admin UI must call Event Core APIs; it must not own a second CRM write model.
- Reconcile its preliminary role matrix with the authoritative Event Core D-05 matrix before implementing any UI affordances.

## Safe next sequence

1. Reconcile the manager-scope approval and task-policy documentation; do not change the business scope by inference.
2. Complete the minimum D-05 matrix for lead read, task read, task status, interaction creation, task creation, and lead assignment.
3. Add explicit named action checks at the HTTP boundary and enforce object scope in SQL/transaction.
4. Add tests through the actual Event Core HTTP server for agent/manager/admin/operations, cross-owner access, missing permission policy, CSRF/Origin failure, and database/auth outages.
5. Keep `server.mjs` unchanged and CRM routes unmounted until D-03/D-04/D-05 acceptance is complete.

## Explicit non-changes

- No route mounted.
- No schema or migration changed.
- No manager/team policy selected.
- No task visibility or status-transition policy selected.
- No admin/operations client-data permission granted.
- No production data accessed or changed.

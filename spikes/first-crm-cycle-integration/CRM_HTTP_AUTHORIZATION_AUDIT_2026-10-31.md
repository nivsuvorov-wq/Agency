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

The handler factory is **not mounted** by `server.mjs`. This report was refreshed against main after PR #69, #71 and #84; all findings describe candidate source and test behavior, not a live CRM HTTP service.

## Route-to-scope matrix

| HTTP surface | Handler behavior | Repository enforcement | Gap / disposition |
|---|---|---|---|
| `GET /api/crm/leads` and `GET /:id` — agent | Dispatches to assigned-lead methods | SQL filters by `responsible_user_id = principal.userId`; repository requires active `agent` | Narrow agent scope exists in candidate |
| Same — manager | Dispatches to manager-wide list/detail | Manager repository requires active `manager`, but SQL has no team/branch predicate | Global manager scope conflicts with the unresolved team-scope decision unless a specific owner approval is evidenced |
| Same — admin / operations | Falls through to agent methods | Agent repository rejects non-agent principal | Denied by repository today; no explicit route permission map or intentional admin/operations behavior |
| `GET /api/crm/tasks` and `GET /:id` | Dispatches all authenticated roles to assigned-task methods | Repository accepts only agents; read predicate is task assignee **OR** current lead owner; linked lead join excludes standalone tasks | Manager/admin/operations denied. Agent task visibility is broader than task mutation authority and must remain separately specified |
| `PATCH /api/crm/tasks/:id/status` | Validates the task/status, rejects generic reopen, then requires request-integrity guard before named action authorization for complete/cancel | Repository requires `task_assignee` scope plus a separate injected transition policy, evaluated after row lock; missing/throwing/denying policy fails closed before update/audit | No production action/transition policy is wired; callback is an integration seam, not an approved D-05 matrix or transition graph. Actual Origin/CSRF implementation is still absent |
| `GET /api/crm/contacts/:id` | Dispatches to `getContactForAssignedLead` | SQL permits contact read if **any** lead for that contact is assigned to this agent; repository accepts only agents | Shared-contact visibility follows any assigned lead, not a primary contact owner. AUTH-02 remains a business decision |
| `GET /api/crm/contacts` | Explicitly disabled | No list/search repository method | Correctly unavailable for this slice |
| Interaction / task creation | No HTTP route in handler | Proposed command exists only in isolated spike | No HTTP write exposure; must not be added before D-05 action and object-scope contract |
| Lead assignment / handoff | No HTTP route in handler | Proposed repository spike only | No HTTP write exposure; manager authorization and task recipient eligibility remain unresolved |

## Confirmed cross-document inconsistencies

1. **Manager scope.** `lead-scope-repository.mjs` describes manager access to all agency leads as owner-approved and implements unfiltered SQL. The authorization decision register AUTH-06 says there is no team model and recommends team membership plus team-scoped SQL before manager access. `CRM_RESOURCE_SCOPE_DESIGN_DRAFT.md` likewise recommends team-scoped manager reads. The source of the alleged all-agency approval is not evidenced in the reviewed decision register. Do not silently choose either policy: reconcile the approval record and update the register or implementation proposal.
2. **Task visibility.** Current `task-scope-repository.mjs` hardcodes read visibility to `assigned_to = actor OR linked lead responsible_user_id = actor`. The authorization register describes an explicit constructor policy with three candidate values (`lead_owner`, `task_assignee`, `lead_owner_and_assignee`), but the current file supports only `task_assignee` for status mutation and uses a fixed OR read predicate. Documentation is stale or describes a different revision; align it before any wiring.
3. **Action permissions.** `authz.mjs` provides fail-closed `hasPermission/requirePermission`. After PR #71, `crm-http.mjs` requires an injected `authorizeAction` callback for task complete/cancel, independently of request-integrity validation. The callback is not yet wired to an owner-approved D-05 role/action matrix; no other mutation route exists. Role checks in repositories are not a substitute for the full action contract.
4. **Task lifecycle.** PR #71 added a required injected transition policy evaluated after the task row is locked in the transaction. Missing, throwing or denying policy fails closed; generic PATCH cannot reopen a task. The synthetic acceptance callback only exercises `open → completed`; Issue #47 still owns the actual transition graph and per-transition authority.
5. **Principal role set vs resource support.** Principal resolution recognizes `agent`, `manager`, `admin`, and `operations`; CRM repositories currently implement only agent reads/mutations and manager lead reads. This is fail-closed today but not a complete role contract.

## Additional identity and idempotency findings

6. **D-04 principal semantics.** The current principal resolver emits `authMethod: 'host-session'`; the D-04 contract/Issue #46 currently describes `server-session`. This may be adapter metadata versus canonical semantic value, but the contract must choose one meaning and test it. The principal has no assurance field; do not add one without an authoritative source and a defined mapping.
7. **Idempotency receipt after ownership change — resolved in canonical main.** PR #69 moved the lead row lock and current-owner check before prior interaction receipt lookup. A former owner is therefore rejected before receiving the original interaction/task identifiers after reassignment. The old isolated proposed interaction copy had the unsafe ordering; it has been removed from this integration proof so tests exercise the canonical writer instead.

## Risk and required work before route wiring

| Priority | Finding | Required evidence / closure |
|---|---|---|
| Blocker | No mounted route, no real host session adapter, no actual HTTP-server integration | Close D-03/D-04 and test through the actual server boundary |
| Blocker | No complete owner-approved D-05 action matrix | Keep the current injected task action seam fail-closed; approve and wire named permissions for each first-slice action in handler and transaction/repository |
| Blocker | Manager global-vs-team scope conflict | Trace owner approval; choose exact organizational boundary; implement authoritative membership and SQL predicates or document approved global scope |
| Blocker | Task visibility and mutation policies not aligned in docs | One authoritative policy contract; test read and mutation separately |
| Blocker | No owner-approved task transition graph | Close Issue #47 with transition/action matrix; retain the locked-row fail-closed callback seam |
| High | Shared contact is visible to any agent with any assigned lead for it | Owner decision on shared-contact semantics; test multiple agents/leads |
| Resolved in main | Interaction idempotency replay could return IDs before ownership recheck | PR #69 now locks/rechecks current lead ownership before receipt lookup; preserve this order and its race tests |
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
3. Complete the owner-approved D-05 action matrix and wire it through the injected action-policy seam; enforce object scope in SQL/transaction.
4. Add tests through the actual Event Core HTTP server for agent/manager/admin/operations, cross-owner access, missing permission policy, CSRF/Origin failure, and database/auth outages.
5. Keep `server.mjs` unchanged and CRM routes unmounted until D-03/D-04/D-05 acceptance is complete.

## Explicit non-changes

- No route mounted.
- No schema or migration changed.
- No manager/team policy selected.
- No task visibility or status-transition policy selected.
- No admin/operations client-data permission granted.
- No production data accessed or changed.


## Current-main route/status precedence — 2026-12-24 (G161)

This report is a dated source audit of the isolated PR #55 integration-audit branch, not a current-main route inventory. Its statements that the handler factory is unmounted and that interaction/assignment have no HTTP routes are historical and superseded by later current-main composition.

- Current main composes the first-slice CRM HTTP runtime. Manager lead-assignment preview/command is mounted and BFF-allowlisted; generic lead interaction + next-task is exposed through the current interaction command. These routes do not establish complete policy acceptance.
- Current main has no dedicated lead status-transition route/UI. Contact detail remains Event-Core-only and agent-scoped through an assigned lead; no Local Admin contact workspace/BFF is mounted. Named action-policy traceability gaps remain in the current authorization route-scope trace.
- The report's manager-scope, task-read, shared-contact, D-03/D-04/D-05 and CSRF/Origin findings remain useful historical/design questions only where they are still open in current decision and security registers. Do not copy its old handler table as current routing truth.
- **Disposition: KEEP** as dated authorization provenance. Current source/wiring comes from Implementation Catalog; current open policy gates come from Release Control and the authorization matrix. No permission, route, source or test was changed/run by this notice.

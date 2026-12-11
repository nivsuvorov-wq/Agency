# KEY OS — Twenty permission model transfer audit

**Status:** donor comparison and source-level gap analysis. No permission policy or role expansion implemented.  
**KEY OS branch:** `feature/key-os-workflow-steps-integrated`, PR #151.  
**Twenty snapshot:** `twentyhq/twenty@2742dd438930cf0ebd5e4e971b8d23e93f57dd7c`.

## 1. Twenty implementation inspected

| Twenty component | Capability observed | Transfer implication |
|---|---|---|
| `metadata-modules/role/role.service.ts` | Roles aggregate permission flags, object permissions, field permissions and row-level field permissions. | Permission settings are role-centric and assembled from distinct layers, not a single role-name conditional. |
| `metadata-modules/object-permission/object-permission.service.ts` | Per-role, per-object read/create/update/soft-delete/destroy flags, with read/write consistency validation. | KEY OS can use the distinction between record visibility and allowed mutation actions; do not copy all CRUD flags without matching business policy. |
| `metadata-modules/object-permission/field-permission/field-permission.service.ts` | Per-role field read and update permissions; field permission can be associated with row-level predicate groups. | Supports a future field-level policy matrix beyond the current static metadata visibility rules. |
| `metadata-modules/row-level-permission-predicate/services/row-level-permission-predicate.service.ts` | Configurable row-level predicate rules and groups, with ownership validation and operation-specific rules. | A possible future donor pattern for team/branch scopes, but only if the agency actually adopts that hierarchy and rules. |
| `metadata-modules/related-record-path/related-record-path.service.ts` | Related-record path policy is a separate capability; source is marked Enterprise and entitlement-gated. | Do not copy or depend on this Enterprise subsystem; KEY OS already enforces related-record visibility by checking both endpoints. |
| `modules/settings/roles/role-permissions` | UI separates object overrides, field permissions, permission flags and rule conditions. | If KEY OS later needs configurable roles, expose policy layers separately instead of one large permission form. |

## 2. Existing KEY OS enforcement

- `crm-record-scope-repository.mjs` enforces SQL-level record scope. Agents see their assigned/owned lead records and related records through explicit predicates. Managers have agency-wide read scope guarded by an active manager identity.
- Task visibility and task status mutation are separate: record reads use record scope; agent status changes additionally require assignee scope, an approved transition graph, row lock and atomic audit.
- `object-field-metadata-repository.mjs` enforces role-aware custom-field visibility and write permissions. Agent custom-field writes are restricted to owned leads.
- `object-relation-metadata-repository.mjs` and `record-relation-repository.mjs` require visibility of both linked records before a relation can be read or changed.
- `record-page-widget-registry.mjs` defines supported objects and role allowlists for each widget; the UI is not the security boundary.
- `crm-http.mjs` delegates named mutations to `authorizeAction` and mutation-request verification; repository-level scope and transaction checks remain required.
- Saved-view and record-scope paths currently support `agent` and `manager`; `admin` and `operations` remain denied by default in those repositories.

## 3. Material differences and risks

| Area | KEY OS current state | Decision |
|---|---|---|
| Role model | Fixed first-release roles; the current proven daily workflow is manager/agent. | Preserve until the owner approves a complete role matrix. |
| Manager scope | Agency-wide, not team/branch scoped. | Do not claim or implement branch isolation without a real team hierarchy and approved policy. |
| Object CRUD | A combination of explicit repository methods and named action authorization, not a fully configurable CRUD permission matrix. | Keep command-specific checks; map every business action before generalizing. |
| Field permissions | Static role metadata visibility and write constraints exist; no general user-configurable per-role field policy editor. | Candidate future enhancement only after sensitive-field scope is approved. |
| Row-level predicates | Fixed SQL predicates for current roles; no generic predicate-group runtime. | Do not port Twenty's Enterprise RLS engine into this release. |
| Related-record access | Both linked endpoints are checked by KEY OS relation repositories. | Retain this; it is already the correct security invariant. |
| Admin/operations | Some repositories deny these roles by default. | Do not silently grant them manager rights or invent role behavior. |

## 4. Recommended transfer plan

1. Preserve existing SQL-enforced record scope and endpoint-to-repository checks.
2. Build an owner-approved role/action matrix for manager, agent, admin and operations before changing any role behavior.
3. For each existing mutation, document: action key, allowed roles, record scope, field scope, audit event and idempotency/concurrency requirement.
4. Only then consider a small metadata-driven permission registry for named actions or custom-field read/write flags, reusing current metadata repositories.
5. Consider team/branch row-level predicates only if the agency adopts explicit teams/branches and defines manager visibility, assignment and cross-team exceptions.
6. Keep Enterprise-only Twenty related-record-path features out of the dependency tree.

## 5. No code change from this audit

This comparison did not justify importing Twenty's generic permission engine or changing KEY OS authorization. Doing so now would silently decide unresolved admin/operations permissions, manager scope and sensitive-field policy. The correct action is to retain current explicit server-side checks and prepare a decision/acceptance matrix.

**Verification boundary:** this is a source-level comparison only. No tests, Actions, runtime authorization probes or database migrations were executed.

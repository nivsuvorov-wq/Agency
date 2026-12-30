# KEY OS — CRM foundation audit: saved views, filters and permissions

**Review date:** 2026-12-12  
**Repository:** `nivsuvorov-wq/Agency`  
**Branch:** `feature/key-os-workflow-steps-integrated`  
**PR:** #151 (open, Draft, unmerged)  
**Reviewed PR head:** `41e90f12baf00fa2eff8c7e4f1b02ac36eb8c07d`  
**Base:** `feature/key-os-twenty-workspace-foundation` at `27124329e1b2cd1e0f994f1a0991fbcebb117a45`

## 1. Executive conclusion

The Twenty-derived CRM foundation is materially implemented at source level. KEY OS already has:
- persistent personal and shared saved views;
- personal and agency/team defaults;
- server-side recursive AND/OR filter groups;
- filters over native, custom and related fields;
- role-aware custom-field visibility;
- record-scope enforcement that remains outside and ANDed with user filters;
- parameterized SQL with server-owned object/field adapters.

The core backend design is coherent and should be retained. No replacement subsystem or new entity is justified.

**Previously identified UI completeness defect — corrected on the PR #151 candidate branch, NOT ported to current main:** the candidate branch uses `nestedFilterGroups[]` throughout saved-view restore/save, workspace snapshot/restore, editor rendering and sibling reordering. The regression test `crm-object-workspace-filter-tree.test.mjs` asserts full root-array round-trip. Current-main `apps/local-admin/public/app.js` does not contain this implementation; its matching source-contract test is present but mismatched. The current-main UI gap remains open; browser acceptance is unverified.

**Verification boundary:** this is a static source review. Historical CI checks on the earlier PR #151 branch baseline and stacked PR #152 recorded three failures; job-step responses contained no step data and log downloads returned storage 404. These results are not a current workflow status for the final closed PR #151 head. The exact failure causes remain unknown. No passing unit, PostgreSQL, browser, migration or runtime execution is evidenced.

## 2. Source map

| Concern | Source |
|---|---|
| Saved view persistence and access rules | `src/crm-saved-view-repository.mjs` |
| Saved-view schema | `sql/022_crm_saved_views.sql` |
| Personal/team defaults | `sql/044_crm_saved_view_defaults.sql` |
| Recursive filter normalization | `src/crm-filter-group.mjs` |
| Recursive SQL compiler | `src/crm-filter-group-sql.mjs` |
| Record-level scoping, columns, filters, sorts, groups | `src/crm-record-scope-repository.mjs` |
| Authentication and named-action policy | `src/authz.mjs` |
| HTTP routing and mutation guard | `src/crm-http.mjs` |
| Object workspace state, save/restore and editor | `apps/local-admin/public/app.js` |
| Relevant tests | `tests/crm-filter-group.test.mjs`, `tests/crm-filter-group-sql.test.mjs`, `tests/crm-record-scope-filter-groups.test.mjs`, `tests/crm-http.test.mjs`, `tests/authz.test.mjs` |

## 3. What is already implemented

### 3.1 Saved views

The repository supports:
- personal and shared views;
- agent and manager principals only (other known roles are denied by this repository);
- managers may create shared views; agents may create personal views;
- personal views are readable by their owner; shared views are readable by all authorized CRM principals;
- personal views may be updated/deleted by their owner;
- shared views may be updated/deleted by managers;
- team defaults are manager-only and must point to a shared view;
- personal defaults may point to an owned personal view or a shared view;
- object type is checked when applying a view;
- definitions are normalized server-side before persistence;
- default views are ordered before ordinary views in the list, so they are not lost behind the 100-row cap.

Migration 022 defines saved-view ownership, visibility, object key and JSON-object definition. Migration 044 adds one personal default per user/object and one agency-wide team default per object. Both default tables use foreign keys with cascade on saved-view deletion.

The API requires the configured browser mutation-integrity/CSRF verifier for create, update, delete and default changes. Reads are principal-scoped.

### 3.2 Recursive filters

The backend normalizer:
- accepts AND/OR groups recursively;
- limits depth to 4, total groups to 16, total filters to 32 and string values to 120 characters;
- rejects unknown keys/operators, malformed values and empty nested groups;
- requires a server-owned allowlist for ordinary fields;
- accepts syntactically valid custom-field keys and relation-field keys, which are further constrained during SQL compilation.

The SQL compiler:
- uses server-owned native column maps and static related-object adapters;
- binds user values and relation keys as SQL parameters;
- keeps identifiers/table names out of client control;
- supports equality, contains, empty/not-empty, related existence and related-field comparisons;
- applies related-record visibility rules for agents and validates active manager identity for manager relation predicates.

### 3.3 Record-level scope

The record repository builds the principal's scope as the mandatory first WHERE clause, then appends the user filter expression with AND. Therefore an OR inside a filter tree cannot escape the assigned-record boundary.

Current object scopes:
- contacts: agent sees contacts linked to at least one lead assigned to that agent;
- tasks: agent sees tasks assigned to them or attached to their assigned leads;
- interactions: agent sees interactions on their assigned leads;
- deals: agent sees deals on their assigned leads;
- manager scope: active manager identity is checked against `key_users`, and the manager receives agency-wide scope.

Custom-field reads, filters, sorts and groupings check active metadata and the field's role visibility setting. Related-record filters, sorts and displayed related columns use canonical object adapters and relation metadata.

### 3.4 Authentication and action policy

The principal is resolved from the trusted server session and authoritative user record. Browser-supplied identity/role headers are ignored. Inactive, unknown-role or mismatched users are rejected.

The named-action policy is deny-by-default and intentionally separates role capability from record/field scope. Repository-level SQL scope remains necessary; the named-action policy is not a replacement for it.

## 4. Previously confirmed gap — resolved on PR #151 candidate branch only

The original review found that the UI restored only `definition.filterGroups.groups[0]` and saved a single `nestedFilterGroup`. The PR #151 candidate branch addresses this, but current-main source recheck shows that the change is not ported to main:

- workspace state uses `nestedFilterGroups[]`;
- `applySavedCrmObjectView` restores the complete `definition.filterGroups.groups` array;
- `saveCrmObjectView` serializes the full array;
- workspace snapshots preserve all root groups and restore legacy single-group snapshots;
- editor rendering and reorder operations address root siblings by index;
- `crm-object-workspace-filter-tree.test.mjs` asserts these behaviors and explicitly rejects the old one-child implementation.

**Disposition:** retain the candidate implementation as donor work. Current main still needs the full root-array UI implementation ported and reconciled with its source-contract test; do not close the main UI finding until source, unit test and browser round-trip agree.

## 5. Boundaries / decisions to record

1. **Agency-wide manager scope:** current manager queries are agency-wide; the team-default table has no team identifier. This is consistent with the present single-agency scope, but it is not multi-team/branch isolation. Do not claim branch-level segmentation.
2. **Supported roles:** CRM saved-view and record-scope repositories currently accept only `agent` and `manager`, although the shared auth layer knows `admin` and `operations`. Treat this as an explicit deny-by-default boundary until the owner approves a role matrix; do not silently grant access.
3. **Leads versus generic objects:** leads retain a legacy saved-view definition/path. Recursive object filters are currently used by contacts, tasks and deals. Do not assume the lead saved-view path has identical nested-filter capabilities.
4. **No dedicated end-to-end browser proof:** HTTP tests cover route forwarding and selected related fields, but a full browser round-trip of create → save → reload → edit → save → delete/default remains unverified.

## 6. Existing test intent found in source

- `crm-filter-group.test.mjs`: normalization, nested AND/OR, limits, malformed operators, relation operators and allowlist behavior.
- `crm-filter-group-sql.test.mjs`: parameterized SQL, mandatory scope parameter preservation, custom field visibility, relation existence and related-field predicates.
- `crm-record-scope-filter-groups.test.mjs`: record scope remains mandatory AND, saved-view filter persistence, mixed-mode rejection, related sorting/grouping/display columns and metadata discovery.
- `crm-http.test.mjs`: HTTP route forwarding, saved-view restoration of related fields and filter groups, column discovery and mutation guard coverage.
- `authz.test.mjs`: trusted-session principal resolution, deny-by-default permissions, resource-level checks and named-action policy.

These files show intended assertions only. They were not executed during this review.

## 7. Acceptance matrix for when a runner is available

| ID | Scenario | Expected result |
|---|---|---|
| SV-01 | Agent lists/reads own personal view | Allowed |
| SV-02 | Agent reads another agent's personal view | 404/denied; no data disclosure |
| SV-03 | Agent creates shared view | Denied |
| SV-04 | Manager creates/updates/deletes shared view | Allowed |
| SV-05 | Agent updates/deletes shared view | Denied |
| SV-06 | Agent sets personal default to own/shared view | Allowed |
| SV-07 | Agent sets team default | Denied |
| SV-08 | Manager sets team default to shared view | Allowed |
| SV-09 | Default points to wrong object or another user's personal view | Rejected |
| SV-10 | Personal default takes precedence over team default | Personal view selected |
| FL-01 | Four-level AND/OR tree with multiple siblings | Exact logical tree preserved |
| FL-02 | Tree with 17 groups / 33 filters / depth 5 | Rejected before SQL |
| FL-03 | Unknown field/operator or extra client key | Rejected |
| FL-04 | SQL injection strings in field/value | No identifier injection; values remain bound |
| FL-05 | Agent OR filter attempts to include another agent's records | Still excluded by mandatory scope |
| FL-06 | Related filter references another agent's contact/task/deal | Related row excluded from predicate |
| FL-07 | Hidden custom field used in filter/sort/display | Hidden consistently |
| FL-08 | Empty related relation and inverse relation | Correct has_related/not_related result |
| UI-01 | Load saved view containing two sibling root groups | Both groups retained |
| UI-02 | Edit one nested branch and save | All untouched branches remain unchanged |
| UI-03 | Snapshot/restore workspace with full filter tree | Exact tree retained |
| UI-04 | Reload through URL viewId and personal/team default | Correct view and complete tree restored |
| UI-05 | Save a tree at max supported depth/groups/filters | No silent truncation; clear validation if over limit |
| ROLE-01 | Admin/operations access attempt | Denied until role matrix is explicitly approved |
| ROLE-02 | Manager reads agency-wide records | Allowed only within approved single-agency scope |

## 8. Recommended work order

1. Fix the frontend root-group truncation and make the UI state represent the full filter tree.
2. Add focused regression tests for multi-sibling round-trip and saved-view permission/default matrix.
3. Keep the existing backend compiler and record-scope design; do not create a second filter subsystem.
4. Later, when a runner is available, execute the existing Node suite, guarded PostgreSQL acceptance and browser scenarios from this matrix.
5. Keep the agency-wide manager scope and agent/manager-only role boundary documented; expand only after an approved team/role model exists.

## 9. Review limitations

Inspected the source files and test intent listed above, plus migrations 022 and 044. Did not run Node tests, apply SQL, provision PostgreSQL, launch a browser, inspect production data or deploy. Findings are static-source conclusions, not runtime verification.


## 10. Implementation checkpoint — full filter-tree round-trip

**Status:** source changes committed; runtime verification pending.

The Local Admin object workspace now uses `nestedFilterGroups[]` instead of a single `nestedFilterGroup` child:
- restore reads the complete `definition.filterGroups.groups` array;
- save and record-list requests serialize the complete sibling array;
- workspace snapshots preserve all groups and restore older snapshots that contain the former single-group property;
- the editor renders root siblings, supports adding/removing/reordering root groups, and resolves nested paths for child edits and reorder operations;
- total filter/group limits are calculated across all root siblings rather than only one subtree.

Regression source added:
- `tests/crm-record-scope-filter-groups.test.mjs`: saved-view repository preserves multiple sibling root groups;
- `tests/crm-object-workspace-filter-tree.test.mjs`: source-contract assertions cover complete restore/save/request/snapshot and sibling reordering.

The test files were **not executed**. GitHub Actions remain unavailable due to usage limits; no runtime or browser result is claimed.


## 11. Current-main reconciliation — 2026-12-24

**Scope clarification:** the implementation statements in §§4 and 10 describe the reviewed PR #151 feature branch. They must not be interpreted as proof that the same source changes are present in the current default branch.

Read-only comparison against current main found:

- PR #151 positions 448–449 contain the proposed Local Admin full-tree filter editor/state changes using `nestedFilterGroups[]`.
- Current-main candidate `apps/local-admin/public/app.js` is blob `6d307723149e45587b94b9a38478612254d819e3`; it does not contain `nestedFilterGroups`, `nestedFilterGroup`, `renderNestedFilterGroup` or the corresponding filter-tree editor actions. The branch UI change is **NOT PORTED** to current main.
- Current-main `crm-object-workspace-filter-tree.test.mjs` is present (blob `67cbd39ef37365f614f720bce96627663ae0e191`) and asserts the `nestedFilterGroups[]` source contract. Those assertions do not match the current-main `app.js` read-back. This is a static test/source mismatch; the test was not run, so no test result is claimed.
- Current-main `crm-record-scope-filter-groups.test.mjs` is present (blob `a65bb0a5b6c18463019cffc28f784da1560ed2f2`) and includes the backend saved-view test for preserving sibling root groups. This is separate from the missing Local Admin UI round-trip.

**Current-main disposition:** backend sibling-group persistence is SOURCE_PRESENT; Local Admin full-tree restore/save/render/reorder is NOT PORTED; the UI source-contract test is present but mismatched with current-main source; browser and runtime acceptance remain NOT_RUN. The PR #151 branch implementation remains useful candidate work, but it is not integrated into current main.


## 12. Current Release Control disposition — 2026-12-30

The current authoritative Release Control explicitly places **saved views, advanced object workspaces and multi-level filter-tree UI outside the first operational MVP**. The full `nestedFilterGroups[]` UI implementation described in the historical PR #151 donor branch is therefore not an active porting task. Keep the donor implementation as reference only; do not restore the advanced object workspace or enable its saved-view/filter-tree surface merely to satisfy the inherited source-contract test.

Current main still lacks the PR #151 root-group UI implementation, and `crm-object-workspace-filter-tree.test.mjs` still expresses that deferred contract. Its failure remains visible in the broad baseline and is classified as a deferred-feature contract, not an active first-slice regression, waiver or skipped test. Backend recursive filter and saved-view behavior remains source-present; this note does not claim current UI round-trip or browser acceptance.

Reactivation requires an explicit owner-approved scope change and a bounded vertical slice with the current UI, persistence, role/record-scope and browser round-trip acceptance. Until then, retain the current first-slice UI and do not port the PR #151 donor bundle.

# KEY OS — Release Control

**Control version:** 2026-12-14  
**Repository:** `nivsuvorov-wq/Agency`  
**Product status:** `INTERNAL_ONLY / NOT_RELEASE_READY`  
**Authority:** this is the only active release plan, ordered backlog and work-selection document.

> If another document, PR description, issue, chat message or historical note conflicts with this file, stop and reconcile the evidence here before acting. Supporting documents may contain detailed contracts and evidence; they do not create a competing task order.

## 1. Product objective

Deliver one operational system for a single real-estate agency covering the complete buyer journey:

`inquiry → qualification → requirements → matching → shortlist → showing and feedback → developer-confirmed booking → deal and signed contract → management and financial reporting`.

KEY OS records agency-side work and evidence. It does not own developer inventory, change apartment availability, reserve units or create inventory locks. A booking exists in KEY OS only as a record of confirmation independently made by the developer.

## 2. Current state — source of truth

**Source baseline:** `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc` — last complete application-source/tree inventory. Subsequent `main` commits in this reconciliation stream update control/documentation only; check the live `main` ref before any code change.

### Repository stabilization — completed prerequisite for Gate 0

**Status:** `DONE_SOURCE / OWNER APPROVED`. Repository structure, entrypoints, inventories and supporting documentation are reconciled. This is a source/documentation completion state, not product or runtime acceptance.

**Application-source baseline**
- Source baseline: `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc`; the application-source baseline remains unchanged through the documentation/cleanup merges recorded below.
- Baseline inventory: 911 tracked files, 242 docs, 561 candidate files, 467 Event Core files, 74 Local Admin files and 102 Event Core SQL files. The source catalog/manifest retain this baseline as historical source evidence.

**Current main after repository stabilization**
- 915 tracked files: 250 docs, 559 candidate files, 465 Event Core files, 74 Local Admin files, 100 Event Core SQL files, 4 root `src/` files, 29 archive files and 13 ZIP files. Recursive Git tree was complete (`truncated=false`).
- 229 branch refs.
- 194 PR records: 12 open (all Draft), 136 merged and 46 closed without merge.

**Completed**
- PR #188 — repository cleanup merged at `45cb8ea2639e42c8d0ec49cba8e3808c3ca2a6a8`. README, AGENTS, docs index, Working Agreement, archive index, implementation catalog, source manifest and inventories now follow one control structure.
- PR #188 removed four exact-blob duplicates; each canonical copy remains. No nonduplicate archive, spike, workflow, test or candidate source was removed.
- PR #189 — architecture evidence and post-cleanup inventory reconciliation merged at `374fd99797cc529fe2400143d2f97049061972bf`.
- PR #190 — 49-check acceptance matrix and its documentation-index entry merged at `5faf0c6eaf1a538b3873d0b27e678592b0fd80e5`.
- The architecture audit and acceptance matrix are explicitly REFERENCE ONLY / NOT EXECUTED. They do not create a second work plan or authorize tests, migrations, deployment or feature work.
- Cleanup and branch inventories record all 229 refs and 194 PR records. All 12 open PRs have a disposition and dependency; closed-unmerged and unassociated branches retain provenance/review classifications.
- No branch refs were deleted. Merged-PR branches, backups and unmerged work remain preserved; branch retirement requires exact ancestry/content review and a supported safe deletion operation.

**Remaining candidate work — not part of repository cleanup**
- PR #192 is the single Buyer Matching hardening candidate. Its source/tests are authored but not executed; refresh its base against current `main` before review.
- PR #196 is a distinct event-level feedback/next-task candidate and remains DIRTY (12 ahead / 42 behind #187). Preserve it until its base conflict is reconciled; do not force-push or close it.
- PRs #180–#187 and #201–#204 remain dependent calendar/showing/attachment candidates. Do not merge intermediate states independently; #204 keeps all AP-01 migrations deferred and the active manifest at 001–025.

**Repository stabilization exit criteria — satisfied**
1. Every open PR has an explicit disposition, dependency and live base/head relationship; superseded PRs are closed and unique work is preserved.
2. README, AGENTS, docs index, Working Agreement, implementation catalog and source manifest point to this Release Control and retain a clearly identified source baseline.
3. Cleanup and branch inventories reconcile all 229 refs and 194 PR records; retained unmerged branches have a documented reason.
4. Four exact duplicate removals are present in `main`; canonical source, nonduplicate archives, tests, spikes and workflows are preserved.
5. No tests, CI, database, migration, runtime or browser acceptance is claimed unless actually executed on the exact candidate SHA.

### Gate 0

| Item | Status | Current truth / exit condition |
|---|---|---|
| RC-0.1 — source baseline | `RECORDED / REFRESH ON TRIGGER` | Historical baseline and source reconciliation are recorded. Do not repeat a repository-wide audit. Reopen only for a concrete main-source change, contradiction or failed acceptance. |
| RC-0.2 — evidence register | `PARTIAL / MAINTENANCE REQUIRED` | Supporting evidence exists in the authorization inventory and specialist artifacts. It is not yet a concise, fully reconciled row-level release register. Keep evidence linked to exact source refs and do not recreate completed audits. |
| **RC-0.3 — route, role and action contract** | **`ACTIVE / PARTIAL`** | Authorization matrix and multiple UI → BFF → Event Core traces exist. Full canonical route/caller/role/record/field/action reconciliation is not closed. See §4. |
| RC-0.4 — owner/product decisions | `BLOCKED BY RC-0.3` | Reconcile existing owner decisions into one canonical decision state. Do not ask the owner to decide something already explicitly decided. |
| RC-0.5 — migration and runtime inventories | `NOT STARTED AS A GATE EXIT` | Read-only inventories only, after RC-0.3/0.4. No runner implementation or migration activation. |

**Repository stabilization is DONE_SOURCE. RC-0.3 is active. Gate 0 remains incomplete; no new feature development is authorized before Gate 0 exit.**

### Product and acceptance truth

- PR #178 Buyer Matching is merged. Do not reimplement it as a separate feature. Its remaining gaps are acceptance/evidence, not a duplicate implementation.
- PR #187 is open, Draft and unmerged. Its showing-feedback changes are parked, source-only and untested. They are not release acceptance or permission to continue that feature.
- PR #204 is open, Draft and unmerged. Migration preparation is parked; it does not authorize activation of deferred migrations.
- Other open Draft PRs are candidates, not accepted capabilities. No PR is considered delivered until its exact change is merged into `main` and its acceptance boundary is recorded.
- Test sources that were not executed remain `AUTHORED_NOT_RUN`. No test, runtime, browser, PostgreSQL, migration, deployment or CI pass may be inferred from source inspection.
- Current CRM protected surface remains unavailable for operational use pending the release/security gates. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 3. Single ordered backlog

Only the first eligible item becomes active. If its prerequisite is blocked, no development item is active; later items are not parallel work queues.

| Order | Item | Status | Exit condition |
|---:|---|---|---|
| 1 | **RC-0.3 — complete canonical route/authorization evidence** | **ACTIVE** | Every in-scope UI caller is mapped through BFF to Event Core handler, named action/read policy, record scope and field projection; methods, query/body contracts and negative access cases are accounted for. No unexplained protected write surface. |
| 2 | RC-0.4 — reconcile owner/product decisions | BLOCKED | One canonical decision record for role grants, lead lifecycle, task transitions/handoff, shortlist transitions, showing reaction/follow-up rule, booking evidence, attachment scope/retention and finance source of truth. Reuse existing owner decisions. |
| 3 | RC-0.5 — migration and runtime inventories | BLOCKED | Read-only, ordered migration dependency inventory and runtime/deployment topology inventory with exact evidence and unresolved blockers. |
| 4 | Gate 0 exit review | BLOCKED | Scope, evidence, decisions and operational blockers agree; no contradictory policy remains. Owner confirms Gate 0 exit. |
| 5 | Gate 1 — secure and operable foundation | NOT AUTHORIZED | Authentication/session, authorization, migration process, runtime operations and any in-scope attachment handling accepted. |
| 6 | Gate 2 — daily CRM operations | NOT AUTHORIZED | Lead/contact lifecycle, tasks, interactions, calendar and core workspaces accepted end-to-end. |
| 7 | Gate 3 — property and buyer journey | NOT AUTHORIZED | Catalogue, matching, shortlist, showing/feedback, developer-confirmed booking and deal milestones accepted. |
| 8 | Gate 4 — management and finance | NOT AUTHORIZED | One reconciled financial source of truth and defined, scoped management metrics. |
| 9 | Gate 5 — pilot and release | NOT AUTHORIZED | Agent/manager pilot, security, recovery, operational runbooks and owner release decision on one exact candidate. |

## 4. Active work item — RC-0.3

**Purpose:** establish one complete, evidence-backed authorization and integration map. This is a reconciliation task, not permission to redesign or expand functionality.

### Existing evidence to reuse

- `docs/security/KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md` — detailed authorization, route, negative-case and source evidence.
- `docs/security/KEY_OS_D05_MINIMUM_ACTION_PERMISSION_POLICY_DRAFT_2026-10-31.md` — authoritative owner-approved action, role and resource-scope policy; draft filename is historical, current status is owner-approved first-slice policy.
- This file's archived pre-consolidation history — dated findings and corrections; historical findings must be checked against later superseding entries before reuse.
- Existing source and tests on `main`, plus clearly labelled unmerged PR diffs only where relevant.
- `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` — current-main UI → BFF → Event Core trace, including exact route patterns and source SHAs; historical sections are superseded by its 2026-12-14 current-main refresh.
- `docs/security/KEY_OS_NATIVE_FIELD_DATA_CLASSIFICATION_2026-12-12.md` — native field classification and current FIELD-05/free-text blockers.

### Current-main checkpoint — 2026-12-14

**Bounded source trace completed:** current authenticated Local Admin workspace has 17 direct `crmRequest()` call sites; the current BFF has 15 explicit CRM route patterns. Every observed call resolves to an allowlisted path/method/query contract. Exact component SHAs and the route crosswalk are recorded in the current-main refresh of `KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md`.

Current source refs:
- Current main after documentation reconciliation: `d8dc9f046cadc7d5aaf95fe93c70063ba01c6e19` (application-source snapshot inspected: `3d6d360215804f553adcf8559eb8f2dd3d80764e`; intervening changes are documentation only).
- Local Admin UI: `298a0d52cc6342d36a2831484ccddfcc1c1b5ec0`
- Local Admin BFF: `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da`
- Event Core HTTP: `78342539c6dfb989189b54251260a24f052ea433`
- Event Core action policy: `aa21ef6fa2ebbee713ee80c201786bc16d7a2b72`
- Event Core runtime composition: `c86e4663618bb48519ed4fb0397c5236093d2d3e`
- Active Event Core server: `cf93816b3fa7d04fc5318f3be9e39fa65852f463`

The active Event Core entrypoint source-mounts employee auth and `crmRuntime.handleCrmRequest`. This is INTERNAL_ONLY source composition, not runtime acceptance. No server was started.

**Policy reconciliation completed in source documentation:**
- D-05 §17 confirms agent/manager catalogue read and manager-only create/update, with no delete.
- Buyer Matching capabilities `buyer_requirement.update`, `buyer_shortlist.add` and `buyer_shortlist.update` are recorded as owner-accepted through PR #178, with agent current-assigned purchase-lead scope and manager agency-wide purchase-lead scope. PR #178 remains merged but runtime-unverified.
- FIELD-04 remains OPEN: current manager lead projections omit contact PII; the only current contact detail handler is agent-only and assigned-lead scoped, and is not exposed by the Local Admin BFF. Whether managers should receive contact detail is an owner policy/UX decision.
- FIELD-05 remains OPEN: developer phone/email are returned and rendered to both roles. No projection change is authorized by this source trace.
- Free-text policy remains OPEN for lead interest, task descriptions, buyer requirement/shortlist notes and catalogue descriptions/source notes. The field-level response map records what is returned and rendered; no masking, retention or content-policy change is inferred.

**Completed source mapping:** role-specific lead projections, task/agent-directory/catalogue/buyer-matching/assignment response fields and current UI consumption are now recorded in the route contract matrix. This is static source evidence only.

**Not closed:** owner decisions FIELD-04/FIELD-05; free-text content/retention policy; minimization decision for returned-but-unused fields; exhaustive request/response schema assertions; wrong-record/parent and field-level negative acceptance. Existing tests remain AUTHORED_NOT_RUN.

**Focused source correction candidate:** PR #207 adds the missing `lead.read.assigned` / `lead.read.agency` named-action checks to lead list/detail, Buyer Matching read and Event Core-only contact detail handlers before repository access. Existing repository assignment/agency predicates remain independent. Positive/negative HTTP tests are authored, NOT_RUN; keep #207 Draft until the agreed Actions reset and exact-head test evidence. No merge or runtime acceptance is claimed.

### Remaining output

1. Resolve owner policy decisions FIELD-04 (manager contact detail), FIELD-05 (developer phone/email visibility) and free-text content/retention/visibility. Do not mask or widen fields until decisions are explicit.
2. Replace schema-coupled Buyer Matching response projections (`SELECT *` requirement read and `ranked.*` suggestion result) with explicit API field allowlists; then decide whether to minimize other returned-but-unused fields (task description, shortlist note, assignment-preview task metadata and mutation response bodies) after confirming supported consumers.
3. Finish exhaustive request/response schema assertions and positive/negative case mapping for wrong role, wrong record/parent, wrong owner/assignee, unsupported action, forbidden field and invalid state.
4. Keep BFF allowlists, Event Core validators and UI controls aligned. A visible UI control is not permission; BFF blocking is not proof of complete product wiring.
5. Label each row as source-confirmed, authored-not-run or runtime-accepted. Runtime-accepted requires actual execution on the exact candidate SHA.

### Execution boundary

- Start from the existing matrix and its recorded source refs. Compare only relevant changes since those refs; do not repeat a full repository audit.
- Resolve contradictions by inspecting the exact current `main` source and the later correction/supersession notes. Do not preserve superseded findings as current blockers.
- Do not modify application code merely to make the matrix look complete. If a real defect is found, record it as a bounded finding and stop for prioritization under this control.
- RC-0.3 closes only when the complete matrix is internally consistent and every unresolved item is explicitly carried into RC-0.4 or a later gate.

## 5. Product boundaries and decisions

These rules are fixed unless the owner explicitly changes them:

- Agent and manager are the first-release roles. Unsupported roles fail closed.
- Developer controls inventory availability and reservation confirmation. KEY OS never locks or reserves inventory.
- A showing requires at least one concrete apartment/property; multiple alternatives and multiple ЖК are allowed.
- A showing is not a booking. Booking confirmation and signed-contract commercial `won` are distinct milestones.
- No second CRM core, task/calendar/finance/event/attachment system or parallel source of truth.
- No generic workflow-engine expansion, multi-tenant SaaS, Avito, PBX, external calendar/email sync or broad import/export in the first release unless scope is explicitly reopened.
- No migration activation until the attachment/calendar migration dependency chain is jointly reviewed and accepted. Migration IDs are filename-derived; do not create no-op gaps or casually rename migrations.

Open decisions must be reconciled against existing owner comments and canonical decision artifacts before asking the owner. The same question must not be raised twice merely because a document or PR is stale.

## 6. Work-control rules

1. **One control, one active item.** Every session starts by reading this file from `main` and naming the exact active item and bounded output.
2. **No duplicate work.** Before acting, compare the proposed task with this backlog, current `main`, the relevant evidence artifact and all related open PRs. Reuse existing work.
3. **No activity for activity's sake.** No speculative feature, adjacent refactor, repeated audit, new PR or new tracker unless a concrete gap in the active item requires it.
4. **Draft is not done.** An open or Draft PR is parked candidate work, not a shipped capability. Do not merge, close, delete branches or activate migrations without explicit owner authorization.
5. **Truthful verification.** Record exactly what was run, on which SHA, and its result. Otherwise state `NOT_RUN` or `AUTHORED_NOT_RUN`.
6. **Current CI constraint.** Do not manually dispatch GitHub Actions or create commits just to trigger CI. A substantive approved push may trigger workflows; report the observed result without assuming a pass.
7. **No unsafe environments.** No production/shared database, real client data, unapproved migration, deployment or runtime operation.
8. **Minimal change.** One bounded change at a time. No parallel implementation stacks.
9. **No silent policy decisions.** Unresolved product/permission decisions stay blocked until their existing owner decision is reconciled or a focused owner decision is obtained.

## 7. Task lifecycle and update protocol

Every backlog item has exactly one state:

- `NOT_STARTED`
- `ACTIVE`
- `BLOCKED` — must name the blocking dependency and the condition to unblock
- `DONE_SOURCE` — source change/evidence is present in `main`; runtime acceptance is not implied
- `ACCEPTED` — required acceptance was actually executed on the exact candidate SHA
- `DEFERRED` — deliberately outside current release scope
- `CANCELLED` — explicitly removed from scope, with reason

A task is not complete because a PR was opened, a test was authored, a file was added or a static audit was performed. A source task closes only after the change is in `main`, evidence is linked and remaining acceptance is explicit.

**After every bounded work session, update this same file in the same workstream:**
- change the task state;
- record what changed and what did not;
- link exact paths, PRs and commit SHAs;
- record checks actually executed and their result;
- record blockers and the single next item;
- refresh the main HEAD.

Do not append another dated essay. Edit the relevant status row or decision entry. Keep detailed technical evidence in its specialist artifact and link it here. Preserve superseded history in the archive, not in the active control.

## 8. Historical record

The full pre-consolidation document is preserved verbatim at:

`docs/releases/archive/KEY_OS_RELEASE_CONTROL_HISTORY_SNAPSHOT_2026-12-14.md`

It is a traceability archive only. It is not a second Release Control and must never be used to select the next task without reconciliation against this file and current `main`.

---

**Immediate next action:** continue RC-0.3 by closing the remaining policy/contract gaps (FIELD-04, FIELD-05, free-text and response minimization) using the now-complete first-pass field map. Keep PR #207 Draft until its tests can run on the exact head after Actions quota resets. Reuse the current route trace; do not repeat a repository-wide audit or expand feature scope.

# KEY OS — Repository Stabilization Inventory

**Snapshot date:** 2026-12-14  
**Repository:** `nivsuvorov-wq/Agency`  
**Application-source baseline:** `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc`  
**Inventory capture main:** `d8dc9f046cadc7d5aaf95fe93c70063ba01c6e19`  
**Snapshot boundary:** captured after PR #206 current-main RC-0.3 evidence reconciliation. PR #207 (new RC-0.3 code candidate) and PR #208 (this inventory refresh) are post-snapshot follow-ups and are excluded from the 196-record totals.  
**Cleanup PR #188:** merged into `main` at `45cb8ea2639e42c8d0ec49cba8e3808c3ca2a6a8`  
**Authority:** task order and exit criteria are in [Release Control](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). This file is evidence/inventory only.

## 1. Current repository snapshot

| Item | Verified value |
|---|---:|
| Tracked files on main | 915 |
| `docs/` files | 250 |
| Canonical `candidate/` tree | 559 |
| Event Core subtree | 465 |
| Local Admin subtree | 74 |
| Event Core server source modules | 130 |
| Event Core server test files | 147 |
| Event Core SQL files | 100 |
| Local Admin test files | 20 |
| Archive files | 29 |
| Spike files | 36 |
| Internal release artifacts | 12 |
| Branch refs | 233 (live, fully paginated) |
| PR records | 199 (live reconciliation) |
| Open PRs | 13 (all Draft) |
| Merged PRs | 139 |
| Closed without merge | 47 |

Counts are path-based Git tree counts. They do not imply that every file is active runtime code or that tests have passed.

## 2. Single source of task order

- `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` is the only active control.
- `README.md`, `AGENTS.md` and `docs/INDEX.md` point to it first.
- `docs/DEVELOPMENT_CONTROL.md` is absent from both current main and this candidate; no deletion was made. Release Control is the sole active control.
- `docs/security/KEY_OS_D05_MINIMUM_ACTION_PERMISSION_POLICY_DRAFT_2026-10-31.md` is owner-approved first-slice capability/action policy evidence; runtime acceptance remains pending and Release Control remains the sole task-order authority.
- The implementation catalog describes source presence/wiring only. The PR consolidation register dated 2026-12-13 is historical, not current.

## 3. Canonical files and safe retention

| Area | Disposition | Reason |
|---|---|---|
| `candidate/.../apps/event-core/server/` | KEEP — canonical | Event Core source, repositories, HTTP, authz, SQL and tests. The folder name is historical; do not delete the tree. |
| `candidate/.../apps/local-admin/` | KEEP — canonical | Local Admin UI and BFF. |
| `apps/cfo-cockpit/`, `src/finance/`, `tests/finance/` | KEEP — separate/unmounted work | Existing work is not the current buyer-to-commission runtime, but is not disposable. |
| `spikes/` | KEEP — research/provenance | Isolated experiments; classify individually, do not bulk-delete. |
| `archive/`, `releases/internal/` | KEEP — provenance | Historical packages and internal snapshots are not active runtime. |
| Tests and workflows | KEEP | Test presence is not a pass; workflows may be needed for later CI recovery. |
| Skills and archived source packages | KEEP unless exact duplicate is proven | Historical provenance and reusable source material. |

## 4. Four exact duplicate paths — removed by merged PR #188

All four were verified by exact Git blob SHA against a retained canonical path. All four removals are now present in `main` after merge commit `45cb8ea2639e42c8d0ec49cba8e3808c3ca2a6a8`; each canonical path remains.

| Removed candidate path | Retained canonical path | Exact blob SHA |
|---|---|---|
| `archive/reference-materials/BUG_DIAGNOSTICS.zip` | `archive/skills/OPERATIONS_IMPROVEMENT_SKILL.zip` | `b6bd5cf51b380029144f033d9b6a176dc1a43acb` |
| `src/object-capability-registry.mjs` | `candidate/.../server/src/object-capability-registry.mjs` | `ea0b5c77a172d3987ab3c5cfdbc6077037b3b36c` |
| `candidate/.../sql/deferred/pr151/024_buyer_matching.sql` | `candidate/.../server/sql/024_buyer_matching.sql` | `c6ac91a6ac0ca85110846e6faf9469545f0f96c5` |
| `candidate/.../sql/deferred/pr154/062_buyer_matching_v2_requirement_metadata.sql` | `candidate/.../server/sql/025_buyer_matching_v2_requirement_metadata.sql` | `4f374e1574bd84533d62a5744713ece39407598d` |

The canonical 024 and 025 paths remain in the active migration manifest. The archive CI-bootstrap lockfile copy is retained as historical provenance. No other ZIP/archive/test/skill/workflow deletion is justified by current evidence.



## 4A. Cleanup candidate tree after reconciliation

The merged `main` tree at the inventory capture commit contains 915 tracked files: 250 docs, 559 candidate files, 465 Event Core files, 74 Local Admin files, 100 Event Core SQL files, 4 root `src/` files, 29 archive files and 13 ZIP files. Recursive tree response was complete (`truncated=false`). The cleanup adds six supporting documents and removes four exact duplicate paths.

## 5. PR reconciliation — current open candidates and recent stabilization merges

At the inventory capture commit, all 12 open PRs were Draft. PR #207 and #208 were created after this snapshot; open means candidate work, not accepted functionality. Base/head values below are live GitHub refs captured after the documentation merges.

| PR | Base branch (SHA) | Head branch (SHA) | Status / disposition |
|---:|---|---|---|
| #180 | `main` (`5faf0c6eaf1a`) | `fix/sparse-migration-version-ledger` (`6663555eb02e`) | OPEN / DRAFT; base refresh required before review; base of calendar/showing stack. |
| #181 | #180 (`6663555eb02e`) | `feat/calendar-showing-migrations-028-032` (`aafa7f2de07f`) | OPEN / DRAFT; dependent migration/repository layer; do not merge independently. |
| #182 | #181 (`aafa7f2de07f`) | `feat/calendar-showing-runtime-http` (`937e85d625ec`) | OPEN / DRAFT; dependent Event Core HTTP layer. |
| #183 | #182 (`937e85d625ec`) | `feat/calendar-showing-local-admin-bff` (`f1615e1fb336`) | OPEN / DRAFT; dependent BFF route layer. |
| #184 | #183 (`f1615e1fb336`) | `feat/calendar-showing-local-admin-ui` (`d8064c432c20`) | OPEN / DRAFT; dependent Local Admin calendar UI. |
| #186 | #184 (`d8064c432c20`) | `feat/shortlist-to-showing-handoff` (`9301f89eef35`) | OPEN / DRAFT; shortlist-to-showing handoff; base for #187. |
| #187 | #186 (`9301f89eef35`) | `feat/showing-feedback-runtime-http-ui` (`46ac0477d9e0`) | OPEN / DRAFT; per-property showing feedback; parked source-only candidate. |
| #192 | `main` (`5faf0c6eaf1a`) | `fix/buyer-matching-shortlist-inventory-eligibility-2026-12-14` (`3cf3d645c374`) | OPEN / DRAFT; Buyer Matching hardening; refresh base before review; source/tests authored, not run. |
| #196 | `feat/showing-feedback-runtime-http-ui` (base `5f0a11e79823`) | `integrate/showing-event-feedback-and-property-reactions-2026-12-14` (`22bb434f4048`) | OPEN / DRAFT / DIRTY; 12 ahead / 42 behind; distinct event-level feedback + next-task slice. Preserve and reconcile conflicts before review. |
| #201 | #187 (`46ac0477d9e0`) | `prep/ap01-calendar-migration-029-2026-12-14` (`ccc5b8038841`) | OPEN / DRAFT; deferred calendar 029 candidate; base for #202. |
| #202 | #201 (`ccc5b8038841`) | `prep/ap01-attachment-migration-028-2026-12-14` (`1a9a4b2ff7e6`) | OPEN / DRAFT; deferred attachment 028 candidate; base for #204. |
| #204 | #202 (`1a9a4b2ff7e6`) | `fix/ap01-defer-calendar-chain-until-028-029-ready-2026-12-14` (`c7ff22afe283`) | OPEN / DRAFT; final AP-01 reconciliation candidate. Keep all AP-01 files deferred and active manifest 001–025. |
| #188 | `main` | `chore/repository-cleanup-governance-2026-12-14` (`82be8cb3da1f`) | MERGED at `45cb8ea2639e42c8d0ec49cba8e3808c3ca2a6a8`; 17 paths, four exact-blob duplicates removed. |
| #189 | `main` | `docs/key-os-end-to-end-architecture-audit-2026-12-14` (`51d06c8e6475`) | MERGED at `374fd99797cc529fe2400143d2f97049061972bf`; architecture evidence and inventory reconciliation. |
| #190 | `main` | `docs/key-os-gate-a-acceptance-matrix-2026-12-14` (`7a9021eb9922`) | MERGED at `5faf0c6eaf1a538b3873d0b27e678592b0fd80e5`; 49-check matrix remains PREPARED / NOT EXECUTED. |
| #205 | `main` | `chore/post-stabilization-control-refresh-2026-12-14` (PR head `464757697d9b`; branch now at `6e4c5dc8d3a8`) | MERGED at `3d6d360215804f553adcf8559eb8f2dd3d80764e`; final control/inventory reconciliation. Branch retained and advanced for PR #207. |
| #206 | `main` | `docs/rc03-current-source-route-reconciliation-2026-12-14` (`7530e1baedca`) | MERGED at `d8dc9f046cadc7d5aaf95fe93c70063ba01c6e19`; current-main route/action evidence, 17 UI callsites and 15 BFF patterns; static only, no runtime acceptance. |

### Dependency rules

- Do not merge calendar/showing intermediate PRs #180–#187 independently before final migration disposition is settled.
- #201 → #202 → #204 is the attachment-first AP-01 chain: 028 attachments precedes 029 calendar. PR #204 keeps AP-01 candidates deferred and active manifest 001–025 unchanged.
- #196 is not a duplicate of per-property feedback: it adds event-level reaction and next-task capture. Its current branch is dirty and must be reconciled with #187.
- #192 is the single Buyer Matching hardening review surface. It includes changes formerly split across #191, #193, #194 and #195.
- #189/#190 are supporting documentation, not alternative Release Controls or active gate sequences.

## 6. Closed PRs explicitly superseded and preserved

| PR | Superseded by | Current disposition |
|---:|---|---|
| #185 | #187 / #196 integration path | Closed; event-level slice retained in #196 candidate. |
| #191 | #192 | Closed; PostgreSQL fixture and top-k assertions included in #192. |
| #193 | #192 | Closed; held-showing UI guidance included in #192. |
| #194 | #192 | Closed; cross-agent/unsupported-role tests included in #192. |
| #195 | #192 | Closed; V2 evidence presentation included in #192. |
| #197 | #204 | Closed; developer-inventory boundary fix and regression test included in #204. |
| #198 | #204 | Closed; AP-01 proposal updated with current deferred sequence in #204. |
| #199 | #204 | Closed; migration acceptance changes carried into #204. |
| #200 | #187/#204 | Closed; append-only manifest work retained in candidate stack. |
| #203 | #204 | Closed; filename-derived migration ID acceptance carried into #204. |

The 10 PR closures do not mean their branch refs were deleted. Their branch heads remain in the repository for provenance until separately reviewed.

## 7. Branches and deletion limits

- Historical branch inventory at the original capture: 231 refs; live inventory: 233 refs. The 22 backup refs and 19 branches without a current PR head/base association remain classified in the branch inventory and semantic review.
- Existing semantic review covers the 15 unassociated divergent branches. The other four are behind-only/history refs; neither group is automatically disposable.
- 16 branch refs were added after the earlier 213-branch snapshot; all 16 correspond to PRs, so no new unassociated branch appeared.
- The GitHub connection used here supports branch listing and ref updates, but does not expose a branch-delete operation. No branch ref was deleted.
- Do not delete open PR heads, stacked PR bases, closed-unmerged PR heads or backup checkpoints without exact ancestry/content review and a supported deletion path.

## 7A. Live branch / PR delta after the original cleanup snapshot

The live branch listing is 233 unique refs (four pages, no remaining cursor), compared with 231 in the original snapshot. The only two added refs are the PR #207 closed-unmerged branch and PR #209 open Draft branch. PR #208 merged by reusing the existing post-stabilization branch, so it added no ref.

Current PR totals are 199: 13 open (all Draft), 139 merged and 47 closed without merge. The full current open-PR dependency map is in Release Control and the refreshed Git branch inventory.

**Operational disposition:** only `main` and branches serving as heads/bases of currently open PRs are active development refs. Every other ref is read-only provenance and must not be used as a starting point for new work. The connected GitHub toolset has no branch-delete operation; physical ref retirement remains BLOCKED, while classification and the no-reuse rule are in force. No ref was deleted.

## 8. Verification boundary

- Duplicate checks are Git blob SHA/tree comparisons; no application tests were run.
- No Node, PostgreSQL, browser, deployment or production operation was performed.
- GitHub Actions were not manually dispatched. No test pass is claimed.
- PR #192 and #204 source/test changes remain unexecuted. PR #196 remains dirty.
- Product remains `INTERNAL_ONLY / NOT RELEASE READY`.

**Current work order:** finish repository stabilization exactly as directed by Release Control. Do not use this inventory to start feature development.

## 9. Current-main semantic reconciliation — PR #151 and document inventory

**Review baseline:** application-source baseline 5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc; documentation HEAD at start of this reconciliation 5a4a9af6b6df18d0db1ba2eb6ba45ca894c4efc9. All changes in this section are static repository/tree inspection only; no tests, migrations, database operations, CI or deployment were run.

### 9.1 Verified repository totals

- Current main history at the 2026-12-14 live checkpoint 9710b3177aeaef07c1f98cb6344b7126ec12b45c: **6,657 reachable commits** (66 full pages × 100 plus 57 on page 67).
- Current main tree: **915 tracked blobs**, including **250 docs/** files: 244 Markdown, 3 JSON and 3 other assets.
- All 250 docs/ files have unique Git blob SHAs: **0 exact duplicate document blobs**.
- Current branch refs: **233**; current PR records: **199** (139 merged, 47 closed-unmerged, 13 open).

### 9.2 PR #151 — status and tree reconciliation

- Live PR metadata: **CLOSED / UNMERGED**, 717 commits, 141 changed files; base branch feature/key-os-twenty-workspace-foundation at 27124329e1b2cd1e0f994f1a0991fbcebb117a45; head branch feature/key-os-workflow-steps-integrated at 1fa2084685d6b5cb7eb2436139e1cf3542be9880.
- The PR head is an ancestor of current main (compare main ← PR head: 0 ahead / 3,938 behind; merge base equals PR head). The PR itself was not merged, but its commit history is reachable through later integrations. PR state must not be used as a proxy for whether its commits are in main history.
- PR-head tree: 673 blobs. Current-main tree: 915 blobs. Relative to the PR-head tree, 71 paths are absent from the current tree (45 SQL, 25 research documents, 1 ZIP); 86 shared paths have different blob contents.
- Disposition: preserve PR #151 as historical provenance; do not wholesale merge or restore its old tree. The head ref is technically redundant for commit reachability, but do not delete the ref during this inventory work.

### 9.3 PR #151 SQL disposition

- All 45 SQL paths absent at their old PR #151 locations are preserved under candidate/.../apps/event-core/server/sql/deferred/pr151/. The old 025_canonical_booking_inventory.sql also has a later deferred/pr154 copy.
- These files are **DEFERRED / NOT ACTIVE MIGRATIONS**. Current active manifest is 001–025; the deferred/pr151 directory is provenance and design material, not migration authorization.
- The 45-file group covers legacy object metadata/custom fields/saved views/relations; canonical booking and deal lifecycle; marketing spend, agent commission/KPI and notification receipts; workflow policies/engine/outbox/version/activation/execution/effects/reconciliation/fencing; calendar/showing/recontact; attachment scanning/review; signed-contract evidence and developer handoff.
- preflight_lead_lifecycle_inventory.sql is also preserved under deferred/pr151 and must not be run as an active migration.

### 9.4 PR #151 research documents absent from current main

| PR #151 document | Current-main replacement / disposition |
|---|---|
| KEY_OS_LEAD_CLOSURE_AND_WORK_STATE_PROPOSAL | Partial: architecture/KEY_OS_LEAD_LIFECYCLE_CONTRACT_DRAFT_2026-12-13.md and operations/KEY_OS_BUYER_JOURNEY_TO_COMMISSION_E2E_CONTRACT_2026-12-13.md. Conceptual separation retained; enum/transition/legacy mapping remain unapproved. |
| KEY_OS_LEAD_LIFECYCLE_DECISION_RECONCILIATION | Partial: same lifecycle contract plus architecture/KEY_OS_LEAD_REQUEST_DATA_CONTRACT_DRAFT_2026-12-13.md. Do not treat the old reconciliation as current implementation authorization. |
| KEY_OS_MANAGEMENT_ANALYTICS_INTEGRATION_AUDIT | Partial: analytics/KEY_OS_MANAGEMENT_ANALYTICS_AND_KPI_FRAMEWORK_DRAFT_2026-12-13.md and architecture/WP-10M. Current source status remains in the main implementation catalog. |
| KEY_OS_MANAGEMENT_METRIC_DICTIONARY | Partial: analytics/KEY_OS_MANAGEMENT_ANALYTICS_AND_KPI_FRAMEWORK_DRAFT_2026-12-13.md; no separate fully accepted metric dictionary replaces the old research. |
| KEY_OS_POST_SHOWING_FOLLOW_UP_MINIMUM_SLICE | Partial: research/KEY_OS_BUYER_NO_SHOW_RECONTACT_MINIMUM_SLICE_2026-12-12.md, architecture/KEY_OS_POST_SHOW_FOLLOWUP_AND_LEAD_PROGRESS_CONTRACT_AUDIT_2026-12-11.md and architecture/KEY_OS_SHOWING_FEEDBACK_AND_NEXT_ACTION_CONTRACT_2026-12-11.md. Runtime showing flow remains unaccepted. |
| KEY_OS_PROPERTY_PUBLICATION_DOMAIN_DESIGN | Partial: research/KEY_OS_AVITO_PUBLICATION_INTEGRATION_DESIGN_2026-12-11.md. This is provider-specific and does not replace the full provider-neutral domain design. |
| KEY_OS_PROPERTY_PUBLICATION_PROVIDER_NEUTRAL_CHECKLIST | No exact replacement. architecture/KEY_OS_REAL_ESTATE_REQUEST_AND_PROPERTY_DOMAIN_MATRIX_2026-12-13.md covers the current property domain, not provider publication readiness. Preserve as branch-history research only. |
| KEY_OS_SHOWING_IMPLEMENTATION_SLICE | Partial: architecture/CALENDAR_SHOWING_MVP_IMPLEMENTATION_PLAN_2026-12-14.md and audits/CALENDAR_MIGRATION_STATIC_REVIEW_2026-12-14.md. Calendar/showing implementation remains in Draft PR stack, not accepted main runtime. |
| KEY_OS_SHOWING_MANAGEMENT_ANALYTICS_CONTRACT | Partial: analytics/KEY_OS_MANAGEMENT_ANALYTICS_AND_KPI_FRAMEWORK_DRAFT_2026-12-13.md. No current accepted showing analytics integration. |
| KEY_OS_SHOWING_MINIMAL_CRM_EXTENSION_DESIGN | Partial: architecture/KEY_OS_SHOWING_FEEDBACK_AND_NEXT_ACTION_CONTRACT_2026-12-11.md and architecture/KEY_OS_CALENDAR_SHOWINGS_AND_REMINDERS_ACCEPTANCE_AUDIT_2026-12-11.md. |
| KEY_OS_SHOWING_MINIMAL_DOMAIN_CONTRACT | Partial: architecture/KEY_OS_REAL_ESTATE_REQUEST_AND_PROPERTY_DOMAIN_MATRIX_2026-12-13.md and operations/KEY_OS_BUYER_JOURNEY_TO_COMMISSION_E2E_CONTRACT_2026-12-13.md. Neither is proof of a mounted showing workflow. |
| KEY_OS_SHOWING_PERMISSION_AND_STATE_TRANSITIONS | Partial: audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md, security/KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md and security/KEY_OS_CRM_ROUTE_ROLE_ACTION_MATRIX_2026-12-12.md. Showing routes remain absent from the current CRM runtime. |
| KEY_OS_SHOWING_POSTGRESQL_MIGRATION_CONTRACT | Partial: audits/KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md and audits/KEY_OS_EVENT_CORE_MIGRATION_RUNNER_2026-12-14.md. AP-01 remains deferred; the PostgreSQL acceptance harness has stale 001–023 assertions. |
| KEY_OS_SIGNED_CONTRACT_V1_SCOPE_CORRECTION | Partial: research/KEY_OS_DEVELOPER_DOCUMENT_HANDOFF_V1_2026-12-12.md, architecture/KEY_OS_DEAL_DOCUMENT_REGISTER_DESIGN_2026-12-12.md and architecture/KEY_OS_DEAL_DOCUMENT_CHECKLIST_DESIGN_2026-12-12.md. Product boundary is documented; runtime workflow is not accepted. |
| KEY_OS_TOPNLAB_DOMAIN_API_DEEP_AUDIT | Partial: audits/KEY_OS_TOPNLAB_DOMAIN_WORKFLOW_GAP_AUDIT_2026-12-11.md and audits/KEY_OS_TWENTY_SOURCE_TO_SOURCE_ADOPTION_AUDIT_2026-12-11.md. Research only; external vendor evidence is not product authority. |
| KEY_OS_TOPNLAB_DOMAIN_CAPABILITY_AUDIT | Partial: same current Topnlab workflow-gap and source-to-source adoption audits. |
| KEY_OS_TWENTY_ACTIVITY_TASK_CALENDAR_TIMELINE_TRANSFER_AUDIT | Partial: architecture/KEY_OS_CALENDAR_SHOWINGS_AND_REMINDERS_ACCEPTANCE_AUDIT_2026-12-11.md, architecture/KEY_OS_POST_SHOW_FOLLOWUP_AND_LEAD_PROGRESS_CONTRACT_AUDIT_2026-12-11.md and architecture/KEY_OS_UNIFIED_CALENDAR_PAGINATION_CONTRACT_2026-12-11.md. |
| KEY_OS_TWENTY_ENGINEERING_AUDIT | Partial: audits/KEY_OS_TWENTY_SOURCE_TO_SOURCE_ADOPTION_AUDIT_2026-12-11.md, architecture/KEY_OS_TWENTY_CAPABILITY_PARITY_REGISTER_2026-12-10.md and architecture/KEY_OS_VS_TWENTY_COMPARATIVE_ARCHITECTURE_AUDIT_2026-12-09.md. |
| KEY_OS_TWENTY_FILE_STORAGE_ATTACHMENT_TRANSFER_AUDIT | Partial: architecture/KEY_OS_FILES_AND_ATTACHMENTS_ARCHITECTURE_2026-12-10.md and audits/KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md. Attachment schema and user workflow remain deferred. |
| KEY_OS_TWENTY_FILE_STORAGE_TRANSFER_AUDIT | Same partial replacement as the attachment-transfer audit; preserve as separate donor evidence, not a second implementation plan. |
| KEY_OS_TWENTY_GLOBAL_SEARCH_TRANSFER_AUDIT | No exact current-main replacement. Object capability and record-page documents do not implement or specify the full global-search transfer. Preserve in PR #151 history only; no current scope. |
| KEY_OS_TWENTY_PERMISSION_MODEL_TRANSFER_AUDIT | Partial: security/KEY_OS_D05_MINIMUM_ACTION_PERMISSION_POLICY_DRAFT_2026-10-31.md, security/KEY_OS_AUTHORIZATION_MATRIX_AUDIT_2026-12-12.md and audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md. |
| KEY_OS_TWENTY_RECORD_NAVIGATION_TRANSFER_AUDIT | Partial: architecture/KEY_OS_OBJECT_CAPABILITY_REGISTRY_SPEC_2026-12-12.md, architecture/KEY_OS_UNIFIED_OBJECT_VIEW_PERMISSION_AND_CATALOG_ARCHITECTURE_2026-12-12.md and architecture/KEY_OS_SAVED_VIEW_COMPATIBILITY_AND_CANONICAL_DTO_DESIGN_2026-12-12.md. Source modules are not mounted in the first-slice runtime. |
| KEY_OS_TWENTY_WORKFLOW_RUNTIME_DEEP_AUDIT | Partial: architecture/KEY_OS_WORKFLOW_RUNTIME_END_TO_END_AUDIT_2026-12-11.md, architecture/KEY_OS_WORKFLOW_RUNTIME_INTEGRATION_DESIGN_2026-12-12.md and architecture/KEY_OS_BACKGROUND_JOB_QUEUE_DESIGN_v0.1.md. A general-purpose execution processor is not connected to the CRM runtime. |
| TOPNLAB_DOMAIN_AND_INTEGRATION_RESEARCH | Partial: audits/KEY_OS_TOPNLAB_DOMAIN_WORKFLOW_GAP_AUDIT_2026-12-11.md and audits/KEY_OS_TWENTY_SOURCE_TO_SOURCE_ADOPTION_AUDIT_2026-12-11.md. Preserve original as provenance; do not restore a duplicate current-main research document. |

**Disposition of the 25 documents:** preserve in reachable Git history; do not restore wholesale to docs/. Current replacements are partial for most rows; the global-search and provider-neutral publication research have no exact current-main replacement. No deletion of historical commits or branch refs is authorized by this inventory.

### 9.5 PR #151 archive asset

- archive/reference-materials/BUG_DIAGNOSTICS.zip is present in the PR #151 tree but absent from current main. No exact current-main path was identified. Keep it as history-only provenance; do not restore it unless a later task identifies a unique dependency.

### 9.6 Remaining PR #151 reconciliation

- The 86 paths that exist in both PR #151 and current main but have different blob SHAs still require path-by-path semantic mapping to the later integrating PR/commit and current source purpose.
- The 25-document mapping above is a first semantic replacement pass, not proof that every paragraph or decision was carried forward. The unique portions of each historical document remain available in Git history.
- The branch ref is not deleted. Although its head commit is already reachable from main, the branch remains a useful provenance pointer until the remaining 86 changed paths and all associated PR/commit relationships are reconciled.

## 9.7 PR #151 — disposition of the 86 shared paths whose blobs changed

The 86 paths present in both the PR #151 head tree and current main, but with different Git blob SHAs, have now been divided by current tree area:

| Area | Paths | Disposition |
|---|---:|---|
| Event Core / Local Admin candidate source, manifests, packages and tests | 62 | 50 paths overlap the changed-file lists of later merged PRs; 12 additional paths were checked through current path history and classified below. Keep current source/test paths; no duplicate restoration. |
| docs/ | 20 | 8 paths overlap later merged PR file lists; 12 are historical documents with explicit current authority/replacement below. |
| Other root / workflow / archive metadata | 4 | README, CHANGELOG and archive README were touched by later merged PRs; the CFO Cockpit workflow is retained as separate finance CI. |
| **Total** | **86** | Every path has a retention or supersession disposition; none is a delete candidate. |

The 61 paths that overlap at least one later merged PR's changed-file list are evidence of subsequent evolution, not unique ownership: several PRs touched the same paths and overlap counts are non-additive. The relevant integration sequence includes #160, #163–#165, #168–#171, #174–#176, #178, #188–#190 and #206. PRs #172/#173/#177/#179 also touch some of these paths but were closed unmerged; they are not evidence that their patches entered main. Do not re-import those PRs.

### 12 candidate paths without a later merged-PR changed-file-list match

| Current path (relative to candidate root) | Disposition |
|---|---|
| BRANCH_MANIFEST.json | KEEP — historical branch snapshot. Path history explicitly marks it historical on 2026-12-14; not a live branch authority. |
| apps/event-core/manifest.json | KEEP — historical UI/prototype manifest scope; path history explicitly clarifies this on 2026-12-14. Not the server migration manifest. |
| apps/event-core/package.json | KEEP — preserved V46 UI prototype package scope, clarified on 2026-12-14. Do not treat it as the Event Core server package contract. |
| apps/event-core/server/scripts/run-postgres16-acceptance.mjs | KEEP — legacy PostgreSQL acceptance harness. The current canonical migration-runner harness is server/scripts/run-migration-runner-postgres16-acceptance.mjs; do not cite the legacy script as current migration-runner acceptance. |
| apps/event-core/server/src/postgres-test-safety.mjs | KEEP — shared live PostgreSQL target guard. Path history shows Dec-13 hardening for local Docker bridge addresses and endpoint checks. Guard source is not proof that any acceptance run occurred. |
| apps/event-core/server/src/task-scope-repository.mjs | KEEP — canonical task-scope repository used by the CRM first slice; current code path, not disposable. |
| apps/event-core/server/tests/crm-repository.test.mjs | KEEP — CRM repository regression tests; test authorship only, no current execution claim. |
| apps/event-core/server/tests/deal-postgres-assertions.mjs | KEEP — PostgreSQL assertion fixture for deal/booking/finance source; fixture presence does not mean deal lifecycle is mounted or accepted. |
| apps/event-core/server/tests/postgres-test-safety.test.mjs | KEEP — regression tests for the live PostgreSQL target guard; authored, execution not established here. |
| apps/event-core/server/tests/schema.test.mjs | KEEP — schema regression tests; not a substitute for running PostgreSQL migration acceptance. |
| apps/local-admin/package.json | KEEP — Local Admin package metadata; path history clarifies its BFF role on 2026-12-14. |
| apps/local-admin/tests/local-admin.test.mjs | KEEP — legacy Local Admin test suite; do not infer browser/E2E acceptance from its presence. |

### 12 docs paths without a later merged-PR changed-file-list match

| Current path | Disposition and current relationship |
|---|---|
| docs/architecture/KEY_OS_CRM_DEAL_ENTITY_CONTRACT_DRAFT_2026-11-01.md | KEEP — historical draft. Current deal/booking and commercial lifecycle evidence is in KEY_OS_BOOKING_AND_DEAL_LIFECYCLE_ACCEPTANCE_AUDIT_2026-12-11.md, KEY_OS_DEAL_DOCUMENT_REGISTER_DESIGN_2026-12-12.md and operations/KEY_OS_BUYER_JOURNEY_TO_COMMISSION_E2E_CONTRACT_2026-12-13.md. | CANONICAL / CURRENT | Owner-approved canonical CRM deal/transaction model; implementation remains INTERNAL_ONLY; current source/wiring state is governed by the main implementation catalog. 
| docs/architecture/KEY_OS_DONOR_IMPLEMENTATION_MASTER_ROADMAP_2026-12-12.md | KEEP — donor/strategy reference only; it does not set active phases or task order. Release Control remains the sole task-order authority. | HISTORICAL REFERENCE | Explicitly retired as task-order authority; Release Control is the active backlog and the main catalog is current source/wiring truth. 
| docs/architecture/KEY_OS_ROLE_PERMISSION_RECORD_SCOPE_MATRIX_DRAFT_v0.1.md | KEEP — historical draft. Current security evidence is in security/KEY_OS_AUTHORIZATION_MATRIX_AUDIT_2026-12-12.md, KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md and KEY_OS_AUTHORIZATION_ROUTE_SCOPE_TRACE_2026-12-12.md; the owner-approved D-05 policy remains separate decision evidence. |
| docs/architecture/KEY_OS_TWENTY_IMPLEMENTATION_ROADMAP_2026-12-10.md | KEEP — historical donor implementation detail; not the active roadmap. Use the main Implementation Catalog for source presence and Release Control for task order. | HISTORICAL REFERENCE | Explicitly superseded working roadmap; Release Control and main implementation catalog are current authorities. 
| docs/architecture/KEY_OS_UNIFIED_FINANCE_DOMAIN_DECISION_AND_PLAN_2026-11-01.md | KEEP — historical finance-domain plan. Later finance direction is in finance/KEY_OS_WORKING_PRODUCT_FIRST_FINANCE_REASSESSMENT_2026-12-13.md and finance/KEY_OS_OBLIGATION_LIFECYCLE_AND_APPROVAL_DESIGN_DRAFT_2026-12-13.md; Finance Core/CFO Cockpit remain separate from the mounted buyer CRM runtime. | CANONICAL / CURRENT | Owner-approved CRM + Finance architecture direction; Release Control governs implementation and activation. 
| docs/audits/KEY_OS_EVENT_CORE_RELATIONAL_INTEGRITY_REVIEW_2026-10-31.md | KEEP — historical integrity audit. No exact replacement; use current catalog, current migration-runner contract and current specialist acceptance evidence for present state. |
| docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md | KEEP — decision provenance. Do not delete; verify individual decisions against later owner-approved decisions and Release Control before treating them as current. |
| docs/operations/KEY_OS_BUYER_CRM_LIFECYCLE_CONTRACT_DRAFT_v0.1.md | KEEP — superseded draft. Current end-to-end business contract is KEY_OS_BUYER_JOURNEY_TO_COMMISSION_E2E_CONTRACT_2026-12-13.md. |
| docs/operations/KEY_OS_BUYER_OPERATING_PROCESS_DRAFT_v0.1.md | KEEP — historical draft; use AGENCY_OPERATING_PROCESS_ARCHITECTURE_DRAFT_2026-11-01.md for the process architecture and the 2026-12-13 buyer-to-commission contract for the current end-to-end commercial boundary. |
| docs/research/KEY_OS_BUYER_INQUIRY_WORKFLOW_EVIDENCE_AUDIT_2026-12-12.md | KEEP — research evidence. Current traceability is in audits/KEY_OS_BUYER_JOURNEY_TRACEABILITY_MATRIX_2026-12-13.md, KEY_OS_BUYER_JOURNEY_VERTICAL_TRACE_2026-12-11.md and KEY_OS_BUYER_TO_COMMISSION_ACCEPTANCE_EXECUTION_PLAN_2026-12-13.md. |
| docs/research/KEY_OS_PR151_IMPLEMENTATION_INVENTORY_AND_ACCEPTANCE_MATRIX_2026-12-12.md | KEEP — historical PR #151 snapshot. Current PR #151 tree reconciliation is §9 of this inventory; current source/wiring authority is the main Implementation Catalog and Source Manifest. |
| docs/research/KEY_OS_SHOWING_PROCESS_AND_EXISTING_PRIMITIVES_AUDIT_2026-12-12.md | KEEP — historical research evidence. Current showing/calendar design and acceptance references are architecture/KEY_OS_SHOWING_FEEDBACK_AND_NEXT_ACTION_CONTRACT_2026-12-11.md, architecture/KEY_OS_CALENDAR_SHOWINGS_AND_REMINDERS_ACCEPTANCE_AUDIT_2026-12-11.md and research/KEY_OS_BUYER_NO_SHOW_RECONTACT_MINIMUM_SLICE_2026-12-12.md. |

### Remaining 8 docs paths that were changed by later merged PRs

- docs/INDEX.md — KEEP, current curated navigation; refreshed by later documentation and governance PRs.
- docs/PROJECT_CONTEXT_PASSPORT.md — KEEP, current owner/product context; updated in the later repository status reconciliation.
- docs/WORKING_AGREEMENT.md — KEEP, current working constraints; updated by cleanup governance PR #188.
- docs/architecture/REPOSITORY_STATUS.md — KEEP as a historical snapshot; current repository counts and dispositions are in this cleanup inventory.
- docs/finance/CFO_COCKPIT_DATA_CONTRACT.md and docs/finance/README.md — KEEP as the separate CFO/Finance workstream; not evidence of mounted Event Core finance or buyer-to-commission acceptance.
- docs/security/KEY_OS_D05_MINIMUM_ACTION_PERMISSION_POLICY_DRAFT_2026-10-31.md — KEEP; owner-approved first-slice policy evidence, while route-level negative acceptance remains pending.
- docs/security/KEY_OS_EMPLOYEE_AUTH_IMPLEMENTATION_STATUS_2026-11-01.md — KEEP as historical status; current source/wiring is in the main Implementation Catalog and employee-account lifecycle gap audit.

### Four non-candidate paths

- CHANGELOG.md, README.md, archive/README.md — KEEP; later merged PRs refreshed repository navigation/provenance.
- .github/workflows/cfo-cockpit-finance-kernel.yml — KEEP; historical/separate CFO Cockpit finance CI. It is not the Event Core CRM release pipeline and does not establish finance runtime integration.

**Conclusion for the 86 shared paths:** preserve all current paths. Some were superseded in meaning, but no exact-duplicate basis for deletion was found. The 12 historical docs above remain useful provenance and are not to be restored as active authority. The 12 candidate paths without a later PR-file-list match remain current source/test/prototype artifacts with the limited roles stated above. No code, tests, workflows, migrations or branches were modified as part of this comparison.

## 10. PR disposition register — PR #170–#209

**Snapshot:** live GitHub PR metadata fetched at main baseline `bc3a40db8b4572a26bc199c6ab3586837301e5d8`. PR #169–#209 comprise 41 consecutive PR numbers. PR #1–#168 are represented by 158 records in the historical PR consolidation register; PR #169 has a separate section in that register but its old Draft status is stale.

| PR | Purpose | Live status | Disposition / relationship |
|---:|---|---|---|
| #170 | Local Admin task-status actions | MERGED | Integrated into main; current task action surface. |
| #171 | Reconcile main source inventory and implementation status | MERGED | Integrated documentation baseline; superseded by the 2026-12-14 catalog/manifest and Release Control refreshes. |
| #172 | Local Admin BFF developer-catalogue routing | CLOSED / UNMERGED | Superseded by #175, which changes the same Local Admin server/BFF route surface. Preserve history; do not merge. |
| #173 | Buyer requirements to developer-catalogue matching | CLOSED / UNMERGED / DRAFT | Superseded by merged #178 Buyer Matching first-slice integration. |
| #174 | Reproducible local KEY OS startup configuration | MERGED | Integrated developer setup documentation/configuration. |
| #175 | Developer-catalogue UI through Local Admin BFF | MERGED | Integrated BFF route and UI connection. |
| #176 | Buyer Matching schema migrations 024–025 | MERGED | Current main active manifest includes 001–025. Does not constitute PostgreSQL acceptance; current acceptance script has stale assertions. |
| #177 | Buyer Matching V2 CRM runtime connection | CLOSED / UNMERGED | Superseded by merged #178; preserve as intermediate implementation history. |
| #178 | Buyer Matching first-slice CRM wiring | MERGED | Current main Buyer Matching implementation baseline; later hardening is isolated in open #192/#209. |
| #179 | Documentation sync after Buyer Matching merge | CLOSED / UNMERGED / DRAFT | Its docs are superseded by #188–#190 and the current main catalog/manifest. No separate implementation authority. |
| #180 | Sparse canonical migration-ledger versions | OPEN / DRAFT | Foundation for calendar/AP-01 stack; 6 ahead / 284 behind main at snapshot e330. Stale against current main; keep parked. |
| #181 | Calendar/showing migrations 028–032 | OPEN / DRAFT | Stacked on #180 (25 ahead / 0 behind); AP-01 candidate only, not active migration authorization. |
| #182 | Calendar/showing HTTP API | OPEN / DRAFT | Stacked on #181 (10 ahead / 0 behind); not mounted in current main runtime. |
| #183 | Calendar route allowlist in Local Admin BFF | OPEN / DRAFT | Stacked on #182 (7 ahead / 0 behind); not active in main. |
| #184 | Local Admin calendar workspace | OPEN / DRAFT | Stacked on #183 (32 ahead / 0 behind); candidate UI, not accepted runtime. |
| #185 | Buyer feedback after held showings | CLOSED / UNMERGED / SUPERSEDED | Intermediate command implementation; later #187/#196 contain the showing-feedback candidate line. Not in main. |
| #186 | Buyer shortlist to calendar showing handoff | OPEN / DRAFT | Stacked on #184 (5 ahead / 0 behind); prerequisite for #187. |
| #187 | Showing feedback, per-property reactions and next tasks | OPEN / DRAFT | Stacked on #186 (67 ahead / 0 behind); candidate work only, no merge or acceptance. |
| #188 | Repository cleanup governance | MERGED | Integrated cleanup rules and repository-stabilization controls. |
| #189 | Subordinate end-to-end KEY OS architecture evidence | MERGED | Audit evidence only; subordinate to the implementation catalog and Release Control. |
| #190 | Subordinate KEY OS acceptance matrix | MERGED | Acceptance criteria only; not evidence that tests or release gates passed. |
| #191 | Buyer Matching V2 PostgreSQL fixture/top-k acceptance | CLOSED / UNMERGED / SUPERSEDED | Superseded by #192. |
| #192 | Buyer Matching V2 hardening and acceptance coverage | OPEN / DRAFT | Independent main-based candidate (5 ahead / 299 behind at baseline 26e3330); stale against current main; no test execution or merge. |
| #193 | Explain held-showing requirements in Buyer Matching UI | CLOSED / UNMERGED / SUPERSEDED | Superseded by #192. |
| #194 | Buyer Matching cross-agent authorization tests | CLOSED / UNMERGED / SUPERSEDED | Superseded by #192. |
| #195 | Buyer Matching V2 evidence in CRM UI | CLOSED / UNMERGED / SUPERSEDED | Superseded by #192. |
| #196 | Event-level showing feedback and next-task capture | OPEN / DRAFT / DIRTY | 12 ahead / 64 behind its declared base; preserve unique work, but do not merge, force-push or treat as accepted. |
| #197 | Keep deal lifecycle changes outside developer inventory | CLOSED / UNMERGED / SUPERSEDED | Superseded by #204's AP-01 sequencing/deferral boundary. |
| #198 | AP-01 migration sequence reconciliation | CLOSED / UNMERGED / SUPERSEDED | Superseded by #204. |
| #199 | PostgreSQL migration acceptance for manifest 001–025 | CLOSED / UNMERGED / SUPERSEDED | Its manifest-aware acceptance correction is carried into #204; not present in main. |
| #200 | Append-only migration manifest extensions | CLOSED / UNMERGED / SUPERSEDED | Superseded by #204; no new migration is authorized. |
| #201 | Deferred AP-01 calendar migration 029 | OPEN / DRAFT | Stacked on #187 (4 ahead / 0 behind); deferred candidate, not active manifest. |
| #202 | AP-01 attachment migration 028 | OPEN / DRAFT | Stacked on #201 (5 ahead / 0 behind); attachment-first prerequisite, deferred. |
| #203 | Migration acceptance for sparse ledger IDs | CLOSED / UNMERGED / SUPERSEDED | Its manifest-aware correction is carried into #204; not present in main. |
| #204 | Defer AP-01 calendar chain until attachment-first migrations are ready | OPEN / DRAFT | Stacked on #202 (63 ahead / 0 behind); current AP-01 control candidate. No migrations/tests run; no merge authorized. |
| #205 | Finalize repository stabilization control and inventories | MERGED | Integrated governance baseline; later live refreshes are documented in the cleanup/branch inventories. |
| #206 | RC-0.3 current-main route/authorization evidence | MERGED | Evidence-only documentation. Does not approve or activate RC-0.3. |
| #207 | Named-action policy on lead reads | CLOSED / UNMERGED | Superseded by #209, which carries named-action gates plus read-model field projection changes. |
| #208 | Reconcile repository inventories after RC-0.3 evidence merge | MERGED | Integrated inventory refresh using the existing post-stabilization branch. |
| #209 | Named lead-read policy across CRM read routes | OPEN / DRAFT | 9 ahead / 65 behind main at baseline 26e3330; current candidate includes read-action gates, response-field projection, task-list projection and Buyer Matching read projection. Not merged or accepted. |

**Open-PR snapshot at baseline `26e3330f5065` (2026-12-14):** #180 6/299; #181 25/0; #182 10/0; #183 7/0; #184 32/0; #186 5/0; #187 67/0; #192 5/299; #196 12/64; #201 4/0; #202 5/0; #204 63/0; #209 9/65 (ahead/behind). All 13 are Draft. The comparisons use each PR's live declared base/head refs. Main-based PRs #180, #192 and #209 are diverged; the other open PRs form stacked chains. Refresh comparisons again before any branch operation.

**PR #169–#209 overall disposition:** 13 merged PRs (#169, #170, #171, #174, #175, #176, #178, #188, #189, #190, #205, #206, #208); 15 closed-unmerged PRs retained as superseded/intermediate history; 13 open Draft PRs retained as parked candidates. No PR was merged or closed during this inventory.
## 11. Live main refresh after documentation-only reconciliation

- Live main immediately before this refresh: `26e3330f5065335834e14b1ec977a94c9c66a719`.
- Reachable commit count immediately before this refresh: **6,650** (66 full pages of 100 plus 50 on page 67).
- Tree remains **915 tracked blobs** and **250 docs/** files; the document blob uniqueness check remains 250/250.
- Live refs remain **233**; live PR records remain **199** (139 merged, 47 closed-unmerged, 13 open).
- Application-source baseline remains `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc`. All commits after the 5a4a9af documentation baseline listed in this inventory are documentation-only reconciliation updates; no application source, workflow path, SQL migration or test file was changed.
- The current open-PR ahead/behind figures in §10 were refreshed against live base/head refs at main baseline `26e3330f5065335834e14b1ec977a94c9c66a719`; they are still a snapshot and must be refreshed before any branch operation.
- No PR was merged or closed, no branch was deleted, no test or migration was executed, and no CI workflow was dispatched during this refresh.
## 12. Per-file disposition register — all current docs/

**Snapshot:** main `d434aac697e565db803808e5bb7bed12134861f1`; 6652 reachable commits; 250 tracked docs/ blobs. This register lists every current docs/ path exactly once. Purpose is normalized from each document title and type; status is the operational disposition after header/index/source review. A reference designation does not authorize implementation.

**Disposition counts:** HISTORICAL / SUPERSEDED: 6; DESIGN REFERENCE / NOT AUTHORITY: 60; TRAINING / PROFESSIONAL REFERENCE: 3; ARCHIVE REFERENCE: 1; ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG: 31; HISTORICAL REFERENCE: 50; CANONICAL / CURRENT: 29; UPDATE REQUIRED: 0; AUDIT EVIDENCE / SUBORDINATE: 15; HISTORICAL / SNAPSHOT: 3; SOURCE ASSET / PRESERVE: 3; FINANCE DESIGN / POLICY REFERENCE: 7; INFRASTRUCTURE / INTEGRATION REFERENCE: 4; OPERATING PROCESS / DESIGN REFERENCE: 1; RESEARCH REFERENCE / NOT IMPLEMENTATION: 23; SECURITY EVIDENCE / POLICY REFERENCE: 11; STRATEGY / RESEARCH REFERENCE: 3.

| File | Purpose / role | Disposition | Authority / replacement |
|---|---|---|---|
| docs/academy/source/KEY_Academy_Единая_концепция_обучения_v0.4.md | KEY Academy Единая концепция обучения v0.4 — reference / source material | HISTORICAL / SUPERSEDED | KEY_Academy_Единая_концепция_обучения_v0.5.md |
| docs/academy/source/KEY_Academy_Единая_концепция_обучения_v0.5.md | KEY Academy Единая концепция обучения v0.5 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/academy/source/KEY_Academy_Стандарты_поведения_агента_v0.1.md | KEY Academy Стандарты поведения агента v0.1 — training / competency reference | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/academy/source/KEY_Academy_Ценности_KEY_v1.0.md | KEY Academy Ценности KEY v1.0 — training / competency reference | TRAINING / PROFESSIONAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/academy/source/Обучение_полный_текст.md | Обучение полный текст — reference / source material | ARCHIVE REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/agent-profession/KEY_AGENT_COMPETENCY_MATRIX_v1.0.md | KEY AGENT COMPETENCY MATRIX v1.0 — mapping / acceptance matrix | TRAINING / PROFESSIONAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/agent-profession/KEY_AGENT_PROFESSION_PASSPORT_v1.0.md | KEY AGENT PROFESSION PASSPORT v1.0 — project context | TRAINING / PROFESSIONAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/analytics/KEY_OS_MANAGEMENT_ANALYTICS_AND_KPI_FRAMEWORK_DRAFT_2026-12-13.md | KEY OS MANAGEMENT ANALYTICS AND KPI FRAMEWORK DRAFT 2026-12-13 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/CALENDAR_SHOWING_MVP_IMPLEMENTATION_PLAN_2026-12-14.md | CALENDAR SHOWING MVP IMPLEMENTATION PLAN 2026-12-14 — strategy / implementation plan | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_ASSIGNMENT_CONCURRENCY_VERSIONING_DRAFT_2026-10-31.md | KEY OS ASSIGNMENT CONCURRENCY VERSIONING DRAFT 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_ASSIGNMENT_HISTORY_IDEMPOTENCY_SCHEMA_DRAFT_2026-10-31.md | KEY OS ASSIGNMENT HISTORY IDEMPOTENCY SCHEMA DRAFT 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_BACKEND_HOST_SPIKE_REPORT_DRAFT_v0.1.md | KEY OS BACKEND HOST SPIKE REPORT DRAFT v0.1 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_BACKGROUND_JOB_QUEUE_DESIGN_v0.1.md | KEY OS BACKGROUND JOB QUEUE DESIGN v0.1 — design / specification proposal | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_BOOKING_AND_DEAL_LIFECYCLE_ACCEPTANCE_AUDIT_2026-12-11.md | KEY OS BOOKING AND DEAL LIFECYCLE ACCEPTANCE AUDIT 2026-12-11 — audit / evidence | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_BUYER_MATCHING_EXPLAINABILITY_CONTRACT_2026-12-11.md | KEY OS BUYER MATCHING EXPLAINABILITY CONTRACT 2026-12-11 — contract / interface semantics | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_BUYER_MATCHING_EXPLAINABILITY_DEEP_AUDIT_2026-12-11.md | KEY OS BUYER MATCHING EXPLAINABILITY DEEP AUDIT 2026-12-11 — audit / evidence | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_BUYER_MATCHING_V2_CONTRACT_2026-12-11.md | KEY OS BUYER MATCHING V2 CONTRACT 2026-12-11 — contract / interface semantics | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_CALENDAR_SHOWINGS_AND_REMINDERS_ACCEPTANCE_AUDIT_2026-12-11.md | KEY OS CALENDAR SHOWINGS AND REMINDERS ACCEPTANCE AUDIT 2026-12-11 — audit / evidence | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_CANONICAL_BACKEND_DECISION_REGISTER_DRAFT_v0.1.md | KEY OS CANONICAL BACKEND DECISION REGISTER DRAFT v0.1 — register / inventory | DESIGN REFERENCE / NOT AUTHORITY | KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md |
| docs/architecture/KEY_OS_CANONICAL_DATA_MODEL_DRAFT_v0.1.md | KEY OS CANONICAL DATA MODEL DRAFT v0.1 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_CATALOGUE_AND_BUYER_MATCHING_CONTRACT_AUDIT_2026-12-11.md | KEY OS CATALOGUE AND BUYER MATCHING CONTRACT AUDIT 2026-12-11 — audit / evidence | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_CONTACT_IDENTITY_REVIEW_DESIGN_DRAFT_2026-10-31.md | KEY OS CONTACT IDENTITY REVIEW DESIGN DRAFT 2026-10-31 — audit / evidence | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_CRM_AUDIT_CANDIDATE_IMPORT_2026-10-31.md | KEY OS CRM AUDIT CANDIDATE IMPORT 2026-10-31 — audit / evidence | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_CRM_DEAL_ENTITY_CONTRACT_DRAFT_2026-11-01.md | KEY OS CRM DEAL ENTITY CONTRACT DRAFT 2026-11-01 — contract / interface semantics | CANONICAL / CURRENT | Owner-approved canonical CRM deal/transaction model; implementation remains INTERNAL_ONLY; current source/wiring state is governed by the main implementation catalog. |
| docs/architecture/KEY_OS_CRM_FIRST_SLICE_RELEASE_GATE_REGISTER_2026-10-31.md | KEY OS CRM FIRST SLICE RELEASE GATE REGISTER 2026-10-31 — register / inventory | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_CRM_PERMISSION_AND_SALES_WORKFLOW_INTEGRATION_CONTRACT_DRAFT_2026-12-13.md | KEY OS CRM PERMISSION AND SALES WORKFLOW INTEGRATION CONTRACT DRAFT 2026-12-13 — contract / interface semantics | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_CURRENT_IMPLEMENTATION_BASELINE_2026-12-11.md | KEY OS CURRENT IMPLEMENTATION BASELINE 2026-12-11 — reference / source material | HISTORICAL REFERENCE | Snapshot superseded by KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14. |
| docs/architecture/KEY_OS_DEAL_DOCUMENT_CHECKLIST_DESIGN_2026-12-12.md | KEY OS DEAL DOCUMENT CHECKLIST DESIGN 2026-12-12 — design / specification proposal | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_DEAL_DOCUMENT_REGISTER_DESIGN_2026-12-12.md | KEY OS DEAL DOCUMENT REGISTER DESIGN 2026-12-12 — register / inventory | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_DONOR_IMPLEMENTATION_MASTER_ROADMAP_2026-12-12.md | KEY OS DONOR IMPLEMENTATION MASTER ROADMAP 2026-12-12 — strategy / implementation plan | HISTORICAL REFERENCE | Explicitly retired as task-order authority; Release Control is the active backlog and the main catalog is current source/wiring truth. |
| docs/architecture/KEY_OS_DONOR_TO_IMPLEMENTATION_REGISTER_2026-12-11.md | KEY OS DONOR TO IMPLEMENTATION REGISTER 2026-12-11 — register / inventory | HISTORICAL REFERENCE | Superseded by current main implementation catalog and source manifest. |
| docs/architecture/KEY_OS_FILES_AND_ATTACHMENTS_ARCHITECTURE_2026-12-10.md | KEY OS FILES AND ATTACHMENTS ARCHITECTURE 2026-12-10 — reference / source material | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_FINANCE_UI_BFF_EVENT_CORE_CONTRACT_AUDIT_2026-12-11.md | KEY OS FINANCE UI BFF EVENT CORE CONTRACT AUDIT 2026-12-11 — audit / evidence | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_IDENTITY_AND_TENANT_BOUNDARY_DRAFT_v0.1.md | KEY OS IDENTITY AND TENANT BOUNDARY DRAFT v0.1 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_INACTIVE_EXCHANGE_PREVIEW_AND_CLAIM_POLICY_DRAFT_2026-10-31.md | KEY OS INACTIVE EXCHANGE PREVIEW AND CLAIM POLICY DRAFT 2026-10-31 — audit / evidence | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_LEAD_ASSIGNMENT_CANONICAL_SCHEMA_RECONCILIATION_2026-12-11.md | KEY OS LEAD ASSIGNMENT CANONICAL SCHEMA RECONCILIATION 2026-12-11 — reference / source material | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_LEAD_ASSIGNMENT_COMMAND_CONTRACT_DRAFT_v0.1.md | KEY OS LEAD ASSIGNMENT COMMAND CONTRACT DRAFT v0.1 — contract / interface semantics | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_LEAD_ASSIGNMENT_MIGRATION_017_REVIEW_2026-12-11.md | KEY OS LEAD ASSIGNMENT MIGRATION 017 REVIEW 2026-12-11 — audit / evidence | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_LEAD_LIFECYCLE_COMMAND_CONTRACT_2026-12-11.md | KEY OS LEAD LIFECYCLE COMMAND CONTRACT 2026-12-11 — contract / interface semantics | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_LEAD_LIFECYCLE_CONTRACT_DRAFT_2026-12-13.md | KEY OS LEAD LIFECYCLE CONTRACT DRAFT 2026-12-13 — contract / interface semantics | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_LEAD_REQUEST_DATA_CONTRACT_DRAFT_2026-12-13.md | KEY OS LEAD REQUEST DATA CONTRACT DRAFT 2026-12-13 — contract / interface semantics | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md | KEY OS MAIN IMPLEMENTATION CATALOG 2026-12-14 — reference / source material | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json | KEY OS MAIN SOURCE MANIFEST 2026-12-14 — machine-readable source map | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_MANAGER_LEAD_READ_CANDIDATE_IMPORT_2026-10-31.md | KEY OS MANAGER LEAD READ CANDIDATE IMPORT 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_MARKETING_ATTRIBUTION_ENGINE_DRAFT_2026-12-10.md | KEY OS MARKETING ATTRIBUTION ENGINE DRAFT 2026-12-10 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_MARKETING_ATTRIBUTION_QUERY_ENGINE_DRAFT_2026-12-10.md | KEY OS MARKETING ATTRIBUTION QUERY ENGINE DRAFT 2026-12-10 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_MARKETING_DIRECTORY_DATA_MODEL_DRAFT_2026-12-10.md | KEY OS MARKETING DIRECTORY DATA MODEL DRAFT 2026-12-10 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_MARKETING_DIRECTORY_REVIEW_WORKFLOW_DRAFT_2026-12-10.md | KEY OS MARKETING DIRECTORY REVIEW WORKFLOW DRAFT 2026-12-10 — audit / evidence | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_MASTER_CAPABILITY_REGISTER_2026-12-12.md | KEY OS MASTER CAPABILITY REGISTER 2026-12-12 — register / inventory | HISTORICAL REFERENCE | Superseded by the current main implementation catalog; retain as prior capability snapshot. |
| docs/architecture/KEY_OS_MASTER_READINESS_AND_IMPLEMENTATION_CONTROL_2026-12-12.md | KEY OS MASTER READINESS AND IMPLEMENTATION CONTROL 2026-12-12 — audit / evidence | HISTORICAL REFERENCE | Superseded as active control by KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12. |
| docs/architecture/KEY_OS_NATIVE_EMPLOYEE_AUTH_DECISION_2026-10-31.md | KEY OS NATIVE EMPLOYEE AUTH DECISION 2026-10-31 — policy / decision | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_NORMALIZED_CANDIDATE_IMPORT_2026-10-31.md | KEY OS NORMALIZED CANDIDATE IMPORT 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_OBJECT_CAPABILITY_REGISTRY_QUERY_VS_SAVED_VIEW_CONTRACTS_2026-12-12.md | KEY OS OBJECT CAPABILITY REGISTRY QUERY VS SAVED VIEW CONTRACTS 2026-12-12 — contract / interface semantics | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_OBJECT_CAPABILITY_REGISTRY_SOURCE_RECONCILIATION_2026-12-12.md | KEY OS OBJECT CAPABILITY REGISTRY SOURCE RECONCILIATION 2026-12-12 — reference / source material | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_OBJECT_CAPABILITY_REGISTRY_SPEC_2026-12-12.md | KEY OS OBJECT CAPABILITY REGISTRY SPEC 2026-12-12 — design / specification proposal | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_OBJECT_CAPABILITY_REGISTRY_V2_IMPLEMENTATION_2026-12-12.md | KEY OS OBJECT CAPABILITY REGISTRY V2 IMPLEMENTATION 2026-12-12 — reference / source material | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_POST_SHOW_FOLLOWUP_AND_LEAD_PROGRESS_CONTRACT_AUDIT_2026-12-11.md | KEY OS POST SHOW FOLLOWUP AND LEAD PROGRESS CONTRACT AUDIT 2026-12-11 — audit / evidence | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_POSTGRESQL_MIGRATION_DEPENDENCY_MAP_2026-12-11.md | KEY OS POSTGRESQL MIGRATION DEPENDENCY MAP 2026-12-11 — reference / source material | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_PR145_PHASE_A_EXTRACTION_MAP_2026-12-13.md | KEY OS PR145 PHASE A EXTRACTION MAP 2026-12-13 — reference / source material | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_REAL_ESTATE_REQUEST_AND_PROPERTY_DOMAIN_MATRIX_2026-12-13.md | KEY OS REAL ESTATE REQUEST AND PROPERTY DOMAIN MATRIX 2026-12-13 — mapping / acceptance matrix | CANONICAL / CURRENT | Owner-corrected first-release business scope: buyer purchase and developer inventory; rental/sale exclusions and referral policy are explicit. |
| docs/architecture/KEY_OS_RELATIONAL_INTEGRITY_CANDIDATE_IMPORT_2026-10-31.md | KEY OS RELATIONAL INTEGRITY CANDIDATE IMPORT 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_ROLE_PERMISSION_RECORD_SCOPE_MATRIX_DRAFT_v0.1.md | KEY OS ROLE PERMISSION RECORD SCOPE MATRIX DRAFT v0.1 — mapping / acceptance matrix | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_SAVED_VIEW_COMPATIBILITY_AND_CANONICAL_DTO_DESIGN_2026-12-12.md | KEY OS SAVED VIEW COMPATIBILITY AND CANONICAL DTO DESIGN 2026-12-12 — design / specification proposal | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_SHOWING_FEEDBACK_AND_NEXT_ACTION_CONTRACT_2026-12-11.md | KEY OS SHOWING FEEDBACK AND NEXT ACTION CONTRACT 2026-12-11 — contract / interface semantics | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_SINGLE_AGENCY_SINGLE_LEGAL_ENTITY_DECISION_2026-10-31.md | KEY OS SINGLE AGENCY SINGLE LEGAL ENTITY DECISION 2026-10-31 — policy / decision | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_SOURCE_TO_CANONICAL_MAPPING_DRAFT_v0.1.md | KEY OS SOURCE TO CANONICAL MAPPING DRAFT v0.1 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json |
| docs/architecture/KEY_OS_TASK_RECIPIENT_ELIGIBILITY_DECISION_DRAFT_2026-10-31.md | KEY OS TASK RECIPIENT ELIGIBILITY DECISION DRAFT 2026-10-31 — policy / decision | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_TASK_RECIPIENT_ELIGIBILITY_DRAFT_2026-10-31.md | KEY OS TASK RECIPIENT ELIGIBILITY DRAFT 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_TASK_STATUS_TRANSITION_POLICY_DRAFT_2026-10-31.md | KEY OS TASK STATUS TRANSITION POLICY DRAFT 2026-10-31 — policy / decision | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_TASK_VISIBILITY_CANDIDATE_IMPORT_2026-10-31.md | KEY OS TASK VISIBILITY CANDIDATE IMPORT 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_TWENTY_CAPABILITY_PARITY_REGISTER_2026-12-10.md | KEY OS TWENTY CAPABILITY PARITY REGISTER 2026-12-10 — register / inventory | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | KEY_OS_TWENTY_SOURCE_TO_SOURCE_ADOPTION_AUDIT_2026-12-11; current catalog |
| docs/architecture/KEY_OS_TWENTY_FEATURE_TRANSFER_PLAN_2026-12-09.md | KEY OS TWENTY FEATURE TRANSFER PLAN 2026-12-09 — strategy / implementation plan | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_TWENTY_IMPLEMENTATION_ROADMAP_2026-12-10.md | KEY OS TWENTY IMPLEMENTATION ROADMAP 2026-12-10 — strategy / implementation plan | HISTORICAL REFERENCE | Explicitly superseded working roadmap; Release Control and main implementation catalog are current authorities. |
| docs/architecture/KEY_OS_TWENTY_TOPNLAB_DONOR_ADOPTION_BLUEPRINT_2026-12-11.md | KEY OS TWENTY TOPNLAB DONOR ADOPTION BLUEPRINT 2026-12-11 — reference / source material | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_UNIFIED_CALENDAR_PAGINATION_CONTRACT_2026-12-11.md | KEY OS UNIFIED CALENDAR PAGINATION CONTRACT 2026-12-11 — contract / interface semantics | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_UNIFIED_CRM_CONTRACT_PROPOSAL_v0.1.md | KEY OS UNIFIED CRM CONTRACT PROPOSAL v0.1 — contract / interface semantics | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_UNIFIED_FINANCE_DOMAIN_DECISION_AND_PLAN_2026-11-01.md | KEY OS UNIFIED FINANCE DOMAIN DECISION AND PLAN 2026-11-01 — policy / decision | CANONICAL / CURRENT | Owner-approved CRM + Finance architecture direction; Release Control governs implementation and activation. |
| docs/architecture/KEY_OS_UNIFIED_OBJECT_VIEW_PERMISSION_AND_CATALOG_ARCHITECTURE_2026-12-12.md | KEY OS UNIFIED OBJECT VIEW PERMISSION AND CATALOG ARCHITECTURE 2026-12-12 — reference / source material | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_VS_TWENTY_COMPARATIVE_ARCHITECTURE_AUDIT_2026-12-09.md | KEY OS VS TWENTY COMPARATIVE ARCHITECTURE AUDIT 2026-12-09 — audit / evidence | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WORKFLOW_ACTIVATION_CONTRACT_DRAFT_2026-12-10.md | KEY OS WORKFLOW ACTIVATION CONTRACT DRAFT 2026-12-10 — contract / interface semantics | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WORKFLOW_ACTIVATION_REPOSITORY_CONTRACT_DRAFT_2026-12-10.md | KEY OS WORKFLOW ACTIVATION REPOSITORY CONTRACT DRAFT 2026-12-10 — contract / interface semantics | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WORKFLOW_API_ERROR_CONTRACT_DRAFT_2026-12-10.md | KEY OS WORKFLOW API ERROR CONTRACT DRAFT 2026-12-10 — contract / interface semantics | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WORKFLOW_AUTOMATION_ENGINE_DRAFT_2026-12-10.md | KEY OS WORKFLOW AUTOMATION ENGINE DRAFT 2026-12-10 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WORKFLOW_EXECUTION_CONTRACT_DRAFT_2026-12-10.md | KEY OS WORKFLOW EXECUTION CONTRACT DRAFT 2026-12-10 — contract / interface semantics | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WORKFLOW_EXECUTION_PERSISTENCE_DESIGN_DRAFT_2026-12-10.md | KEY OS WORKFLOW EXECUTION PERSISTENCE DESIGN DRAFT 2026-12-10 — design / specification proposal | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WORKFLOW_EXECUTION_REPOSITORY_CONTRACT_DRAFT_2026-12-10.md | KEY OS WORKFLOW EXECUTION REPOSITORY CONTRACT DRAFT 2026-12-10 — contract / interface semantics | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WORKFLOW_RUNTIME_END_TO_END_AUDIT_2026-12-11.md | KEY OS WORKFLOW RUNTIME END TO END AUDIT 2026-12-11 — audit / evidence | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WORKFLOW_RUNTIME_INTEGRATION_DESIGN_2026-12-12.md | KEY OS WORKFLOW RUNTIME INTEGRATION DESIGN 2026-12-12 — design / specification proposal | ARCHITECTURE REFERENCE / VERIFY AGAINST CATALOG | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WORKFLOW_TRIGGER_DISPATCH_ENGINE_DRAFT_2026-12-10.md | KEY OS WORKFLOW TRIGGER DISPATCH ENGINE DRAFT 2026-12-10 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WORKFLOW_TRIGGER_OUTBOX_CONTRACT_DRAFT_2026-12-10.md | KEY OS WORKFLOW TRIGGER OUTBOX CONTRACT DRAFT 2026-12-10 — contract / interface semantics | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WORKFLOW_TRIGGER_PRODUCER_COVERAGE_MATRIX_DRAFT_2026-12-10.md | KEY OS WORKFLOW TRIGGER PRODUCER COVERAGE MATRIX DRAFT 2026-12-10 — mapping / acceptance matrix | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WORKFLOW_VERSION_REPOSITORY_CONTRACT_DRAFT_2026-12-10.md | KEY OS WORKFLOW VERSION REPOSITORY CONTRACT DRAFT 2026-12-10 — contract / interface semantics | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WP_10K_DEVELOPER_PARTNER_RELATIONSHIP_MANAGEMENT_DRAFT_2026-12-13.md | KEY OS WP 10K DEVELOPER PARTNER RELATIONSHIP MANAGEMENT DRAFT 2026-12-13 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WP_10L_AGENCY_BUSINESS_DEVELOPMENT_STRATEGIC_PARTNERSHIPS_GROWTH_PIPELINE_DRAFT_2026-12-13.md | KEY OS WP 10L AGENCY BUSINESS DEVELOPMENT STRATEGIC PARTNERSHIPS GROWTH PIPELINE DRAFT 2026-12-13 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WP_10M_AGENCY_BUSINESS_INTELLIGENCE_MANAGEMENT_ANALYTICS_DRAFT_2026-12-13.md | KEY OS WP 10M AGENCY BUSINESS INTELLIGENCE MANAGEMENT ANALYTICS DRAFT 2026-12-13 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WP_10N_AGENCY_PEOPLE_TALENT_ORGANIZATIONAL_DEVELOPMENT_DRAFT_2026-12-13.md | KEY OS WP 10N AGENCY PEOPLE TALENT ORGANIZATIONAL DEVELOPMENT DRAFT 2026-12-13 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WP_10O_AGENCY_KNOWLEDGE_CULTURE_INTERNAL_COMMUNICATIONS_DRAFT_2026-12-13.md | KEY OS WP 10O AGENCY KNOWLEDGE CULTURE INTERNAL COMMUNICATIONS DRAFT 2026-12-13 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WP_10P_AGENCY_QUALITY_PROCESS_EXCELLENCE_CONTINUOUS_IMPROVEMENT_DRAFT_2026-12-13.md | KEY OS WP 10P AGENCY QUALITY PROCESS EXCELLENCE CONTINUOUS IMPROVEMENT DRAFT 2026-12-13 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/KEY_OS_WP_10Q_AGENCY_RISK_INTERNAL_CONTROLS_BUSINESS_CONTINUITY_DRAFT_2026-12-13.md | KEY OS WP 10Q AGENCY RISK INTERNAL CONTROLS BUSINESS CONTINUITY DRAFT 2026-12-13 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/architecture/REPOSITORY_STATUS.md | Historical repository/source snapshot; preserves dated implementation and verification chronology | HISTORICAL / SNAPSHOT | Superseded for current tree counts and task order by Release Control and this inventory; current source presence/wiring is in KEY_OS_MAIN_IMPLEMENTATION_CATALOG and KEY_OS_MAIN_SOURCE_MANIFEST. Retain for provenance. |
| docs/audits/2026-10-22_V46_8_initial_audit.md | 2026-10-22 V46 8 initial audit — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/2026-10-23_V46_8_reaudit_round2.md | 2026-10-23 V46 8 reaudit round2 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/2026-10-24_LOCAL_ADMIN_backend_audit.md | 2026-10-24 LOCAL ADMIN backend audit — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/CALENDAR_MIGRATION_STATIC_REVIEW_2026-12-14.md | CALENDAR MIGRATION STATIC REVIEW 2026-12-14 — audit / evidence | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/CATALOGUE_A1_STATIC_REVIEW_UNVERIFIED_2026-12-13.md | CATALOGUE A1 STATIC REVIEW UNVERIFIED 2026-12-13 — audit / evidence | AUDIT EVIDENCE / SUBORDINATE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md | GIT BRANCH INVENTORY 2026-12-14 — register / inventory | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_AP00_BASELINE_PROVENANCE_FREEZE_2026-12-13.md | KEY OS AP00 BASELINE PROVENANCE FREEZE 2026-12-13 — reference / source material | AUDIT EVIDENCE / SUBORDINATE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md | KEY OS AP01 MIGRATION REGISTRY PROPOSAL 2026-12-13 — design / specification proposal | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_BUYER_JOURNEY_TRACEABILITY_MATRIX_2026-12-13.md | KEY OS BUYER JOURNEY TRACEABILITY MATRIX 2026-12-13 — mapping / acceptance matrix | HISTORICAL / SUPERSEDED | Replaced by KEY_OS_BUYER_TO_COMMISSION_TRACEABILITY_MATRIX_2026-12-13. |
| docs/audits/KEY_OS_BUYER_JOURNEY_VERTICAL_TRACE_2026-12-11.md | KEY OS BUYER JOURNEY VERTICAL TRACE 2026-12-11 — audit / evidence | AUDIT EVIDENCE / SUBORDINATE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_BUYER_TO_COMMISSION_ACCEPTANCE_EXECUTION_PLAN_2026-12-13.md | KEY OS BUYER TO COMMISSION ACCEPTANCE EXECUTION PLAN 2026-12-13 — strategy / implementation plan | AUDIT EVIDENCE / SUBORDINATE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_BUYER_TO_COMMISSION_TRACEABILITY_MATRIX_2026-12-13.md | KEY OS BUYER TO COMMISSION TRACEABILITY MATRIX 2026-12-13 — mapping / acceptance matrix | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_CANONICAL_SOURCE_MAPPING_2026-10-31.md | KEY OS CANONICAL SOURCE MAPPING 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_CROSS_MODULE_SOURCE_WIRING_AUDIT_2026-12-11.md | KEY OS CROSS MODULE SOURCE WIRING AUDIT 2026-12-11 — audit / evidence | AUDIT EVIDENCE / SUBORDINATE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_EMPLOYEE_ACCOUNT_LIFECYCLE_INTEGRATION_GAP_2026-12-11.md | KEY OS EMPLOYEE ACCOUNT LIFECYCLE INTEGRATION GAP 2026-12-11 — reference / source material | AUDIT EVIDENCE / SUBORDINATE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_END_TO_END_ARCHITECTURE_AUDIT_2026-12-14.md | KEY OS END TO END ARCHITECTURE AUDIT 2026-12-14 — audit / evidence | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_EVENT_CORE_ASSIGNMENT_WRITE_INVENTORY_2026-10-31.md | KEY OS EVENT CORE ASSIGNMENT WRITE INVENTORY 2026-10-31 — register / inventory | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_EVENT_CORE_MIGRATION_RUNNER_2026-12-14.md | Migration-runner safety and acceptance audit; current-main note supersedes the older 001–023 narrative | AUDIT EVIDENCE / SUBORDINATE | Current manifest is 001–025; current runner/acceptance boundary is in KEY_OS_MAIN_SOURCE_MANIFEST and Release Control. PostgreSQL acceptance script remains stale; PR #204 is a Draft correction candidate, not authorization. |
| docs/audits/KEY_OS_EVENT_CORE_RELATIONAL_INTEGRITY_REVIEW_2026-10-31.md | KEY OS EVENT CORE RELATIONAL INTEGRITY REVIEW 2026-10-31 — audit / evidence | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_GATE_A_ACCEPTANCE_MATRIX_2026-12-14.md | KEY OS GATE A ACCEPTANCE MATRIX 2026-12-14 — mapping / acceptance matrix | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_IDENTITY_AUTHORIZATION_WIRING_AUDIT_2026-10-31.md | KEY OS IDENTITY AUTHORIZATION WIRING AUDIT 2026-10-31 — audit / evidence | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_INTEGRATION_INVENTORY_RECOVERY_CHECKPOINT_2026-12-13.md | KEY OS INTEGRATION INVENTORY RECOVERY CHECKPOINT 2026-12-13 — register / inventory | AUDIT EVIDENCE / SUBORDINATE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_LEGACY_RESPONSIBLE_ID_EXTERNAL_CONSUMER_INVENTORY_WORKSHEET_2026-10-31.md | KEY OS LEGACY RESPONSIBLE ID EXTERNAL CONSUMER INVENTORY WORKSHEET 2026-10-31 — register / inventory | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md | KEY OS LOCAL ADMIN EVENT CORE ROUTE CONTRACT MATRIX 2026-12-13 — mapping / acceptance matrix | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_MVP_READINESS_AND_CODE_HEALTH_AUDIT_2026-11-01.md | KEY OS MVP READINESS AND CODE HEALTH AUDIT 2026-11-01 — audit / evidence | HISTORICAL REFERENCE | KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md |
| docs/audits/KEY_OS_MVP_REUSE_MAP_2026-12-09.md | KEY OS MVP REUSE MAP 2026-12-09 — reference / source material | HISTORICAL / SUPERSEDED | Reuse snapshot superseded by the current main implementation catalog. |
| docs/audits/KEY_OS_PHASE_A_MVP_READINESS_AUDIT_2026-12-13.md | KEY OS PHASE A MVP READINESS AUDIT 2026-12-13 — audit / evidence | HISTORICAL / SUPERSEDED | Superseded as current source/readiness authority by the main implementation catalog and Release Control. |
| docs/audits/KEY_OS_POSTGRES16_CANDIDATE_ACCEPTANCE_2026-10-31.md | KEY OS POSTGRES16 CANDIDATE ACCEPTANCE 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_POSTGRES16_CI_ACCEPTANCE_2026-10-31.md | KEY OS POSTGRES16 CI ACCEPTANCE 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_PR_001_151_PRESERVATION_INTEGRATION_REGISTER_2026-12-13.md | KEY OS PR 001 151 PRESERVATION INTEGRATION REGISTER 2026-12-13 — register / inventory | HISTORICAL / SNAPSHOT | Historical preservation register; current PR #151 tree reconciliation is in REPOSITORY_CLEANUP_INVENTORY §9. |
| docs/audits/KEY_OS_PR_1_151_FIRST_TECHNICAL_RECONCILIATION_2026-12-13.md | KEY OS PR 1 151 FIRST TECHNICAL RECONCILIATION 2026-12-13 — reference / source material | AUDIT EVIDENCE / SUBORDINATE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_PR_CONSOLIDATION_REGISTER_2026-12-13.md | KEY OS PR CONSOLIDATION REGISTER 2026-12-13 — register / inventory | HISTORICAL / SNAPSHOT | Historical PR register; live PR dispositions are in REPOSITORY_CLEANUP_INVENTORY §10. |
| docs/audits/KEY_OS_PR145_PHASE_A_EXTRACTION_MAP_2026-12-13.md | PR #145 Phase A extraction snapshot; preserves historical donor analysis and current-main correction | HISTORICAL / SUPERSEDED | Superseded as an active extraction plan by Release Control, Main Implementation Catalog, Main Source Manifest and this inventory §§9.2–9.7, 13; retain for provenance. |
| docs/audits/KEY_OS_REPOSITORY_WIDE_AUDIT_AND_IMPLEMENTATION_REGISTER_2026-12-11.md | KEY OS REPOSITORY WIDE AUDIT AND IMPLEMENTATION REGISTER 2026-12-11 — register / inventory | HISTORICAL / SUPERSEDED | Superseded by the current main implementation catalog and source manifest. |
| docs/audits/KEY_OS_ROUTE_ROLE_UI_WIRING_MATRIX_2026-12-11.md | KEY OS ROUTE ROLE UI WIRING MATRIX 2026-12-11 — mapping / acceptance matrix | AUDIT EVIDENCE / SUBORDINATE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_RUNTIME_BOUNDARY_AUDIT_2026-10-31.md | KEY OS RUNTIME BOUNDARY AUDIT 2026-10-31 — audit / evidence | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_TOPNLAB_DOMAIN_WORKFLOW_GAP_AUDIT_2026-12-11.md | KEY OS TOPNLAB DOMAIN WORKFLOW GAP AUDIT 2026-12-11 — audit / evidence | AUDIT EVIDENCE / SUBORDINATE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_TRUSTED_PROXY_AND_LOGIN_RATE_LIMITING_GAP_2026-12-11.md | KEY OS TRUSTED PROXY AND LOGIN RATE LIMITING GAP 2026-12-11 — reference / source material | AUDIT EVIDENCE / SUBORDINATE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_TWENTY_SOURCE_TO_SOURCE_ADOPTION_AUDIT_2026-12-11.md | KEY OS TWENTY SOURCE TO SOURCE ADOPTION AUDIT 2026-12-11 — audit / evidence | AUDIT EVIDENCE / SUBORDINATE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_USER_SCENARIO_READINESS_AUDIT_2026-12-11.md | KEY OS USER SCENARIO READINESS AUDIT 2026-12-11 — audit / evidence | AUDIT EVIDENCE / SUBORDINATE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/KEY_OS_VS_TWENTY_COMPARATIVE_ARCHITECTURE_AUDIT_2026-12-09.md | KEY OS VS TWENTY COMPARATIVE ARCHITECTURE AUDIT 2026-12-09 — audit / evidence | AUDIT EVIDENCE / SUBORDINATE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md | REPOSITORY CLEANUP INVENTORY 2026-12-14 — register / inventory | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/REPOSITORY_STRUCTURE_AUDIT_2026-11-01.md | REPOSITORY STRUCTURE AUDIT 2026-11-01 — audit / evidence | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/audits/UNASSOCIATED_BRANCH_SEMANTIC_REVIEW_2026-12-14.md | UNASSOCIATED BRANCH SEMANTIC REVIEW 2026-12-14 — audit / evidence | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/business-plan/source/KEY_BUSINESS_PLAN_v3.pdf | KEY BUSINESS PLAN v3 — strategy / implementation plan | SOURCE ASSET / PRESERVE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/business-plan/source/KEY_Бизнес-план_полный_v2.pdf | KEY Бизнес-план полный v2 — reference / source material | SOURCE ASSET / PRESERVE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/business-plan/source/KEY_Бизнес-план_полный_v2.pptx | KEY Бизнес-план полный v2 — reference / source material | SOURCE ASSET / PRESERVE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md | KEY OS ARCHITECTURE DECISION REGISTER 2026-10-31 — register / inventory | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/AGENCY_FINANCIAL_MODEL_SPEC.md | AGENCY FINANCIAL MODEL SPEC — design / specification proposal | FINANCE DESIGN / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/AGENT_COMPENSATION_POLICY.md | AGENT COMPENSATION POLICY — policy / decision | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/CFO_COCKPIT_DATA_CONTRACT.md | CFO COCKPIT DATA CONTRACT — contract / interface semantics | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/CFO_COCKPIT_DATA_SOURCE_DECISION_DRAFT_v0.1.md | CFO COCKPIT DATA SOURCE DECISION DRAFT v0.1 — policy / decision | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/CFO_COCKPIT_REBUILD_SPEC.md | CFO COCKPIT REBUILD SPEC — design / specification proposal | FINANCE DESIGN / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/EXACT_MONEY_MIGRATION_PLAN.md | EXACT MONEY MIGRATION PLAN — strategy / implementation plan | FINANCE DESIGN / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_AGENT_COMPENSATION_OBLIGATION_AND_PAYOUT_ALLOCATION_DESIGN_DRAFT_2026-12-13.md | KEY OS AGENT COMPENSATION OBLIGATION AND PAYOUT ALLOCATION DESIGN DRAFT 2026-12-13 — design / specification proposal | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_BANK_STATEMENT_ARCHIVE_STORAGE_DESIGN_DRAFT_2026-12-13.md | KEY OS BANK STATEMENT ARCHIVE STORAGE DESIGN DRAFT 2026-12-13 — design / specification proposal | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_BANK_STATEMENT_IMPORT_AND_RECONCILIATION_DESIGN_DRAFT_2026-12-13.md | KEY OS BANK STATEMENT IMPORT AND RECONCILIATION DESIGN DRAFT 2026-12-13 — design / specification proposal | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_BANK_STATEMENT_REGISTRY_AND_PROVENANCE_SCHEMA_DRAFT_2026-12-13.md | KEY OS BANK STATEMENT REGISTRY AND PROVENANCE SCHEMA DRAFT 2026-12-13 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_BANK_STATEMENT_REGISTRY_PERSISTENCE_CONTRACT_DRAFT_2026-12-13.md | KEY OS BANK STATEMENT REGISTRY PERSISTENCE CONTRACT DRAFT 2026-12-13 — contract / interface semantics | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_BUDGETING_AND_PLAN_FACT_CONTROL_DESIGN_DRAFT_2026-12-13.md | KEY OS BUDGETING AND PLAN FACT CONTROL DESIGN DRAFT 2026-12-13 — strategy / implementation plan | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_CFO_FINANCIAL_CALENDAR_AND_LIQUIDITY_FORECAST_DESIGN_DRAFT_2026-12-13.md | KEY OS CFO FINANCIAL CALENDAR AND LIQUIDITY FORECAST DESIGN DRAFT 2026-12-13 — design / specification proposal | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_COMMISSION_RECOGNITION_AND_AGENT_ACCRUAL_POLICY_DRAFT_2026-12-13.md | KEY OS COMMISSION RECOGNITION AND AGENT ACCRUAL POLICY DRAFT 2026-12-13 — policy / decision | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_FINANCIAL_JOURNAL_API_CONTRACT_DRAFT_2026-12-13.md | KEY OS FINANCIAL JOURNAL API CONTRACT DRAFT 2026-12-13 — contract / interface semantics | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_FINANCIAL_SOURCE_TO_API_MAP_DESIGN_DRAFT_2026-12-13.md | KEY OS FINANCIAL SOURCE TO API MAP DESIGN DRAFT 2026-12-13 — design / specification proposal | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_IMMUTABLE_FINANCIAL_MOVEMENT_POLICY.md | KEY OS IMMUTABLE FINANCIAL MOVEMENT POLICY — policy / decision | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_MANAGEMENT_MARGIN_AND_ROMI_POLICY_DRAFT_2026-12-13.md | KEY OS MANAGEMENT MARGIN AND ROMI POLICY DRAFT 2026-12-13 — policy / decision | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_MONTH_END_AGENT_COMPENSATION_CLOSE_DRAFT_2026-12-13.md | KEY OS MONTH END AGENT COMPENSATION CLOSE DRAFT 2026-12-13 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_OBLIGATION_LIFECYCLE_AND_APPROVAL_DESIGN_DRAFT_2026-12-13.md | KEY OS OBLIGATION LIFECYCLE AND APPROVAL DESIGN DRAFT 2026-12-13 — design / specification proposal | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_TOCHKA_STATEMENT_IMPORT_PIPELINE_DESIGN_DRAFT_2026-12-13.md | KEY OS TOCHKA STATEMENT IMPORT PIPELINE DESIGN DRAFT 2026-12-13 — design / specification proposal | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_UNIFIED_FINANCIAL_JOURNAL_AND_TRACEABILITY_DESIGN_DRAFT_2026-12-13.md | KEY OS UNIFIED FINANCIAL JOURNAL AND TRACEABILITY DESIGN DRAFT 2026-12-13 — audit / evidence | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_UNIFIED_OBLIGATION_REGISTER_DESIGN_DRAFT_2026-12-13.md | KEY OS UNIFIED OBLIGATION REGISTER DESIGN DRAFT 2026-12-13 — register / inventory | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/KEY_OS_WORKING_PRODUCT_FIRST_FINANCE_REASSESSMENT_2026-12-13.md | KEY OS WORKING PRODUCT FIRST FINANCE REASSESSMENT 2026-12-13 — reference / source material | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/MINIMUM_DEAL_AND_CASH_REGISTER_SPEC.md | MINIMUM DEAL AND CASH REGISTER SPEC — register / inventory | FINANCE DESIGN / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/README.md | README — navigation / directory index | FINANCE DESIGN / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/RUB_DECIMAL_MONEY_CONTRACT.md | RUB DECIMAL MONEY CONTRACT — contract / interface semantics | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/schemas/cfo-register-snapshot-v1.schema.json | cfo-register-snapshot-v1.schema — reference / source material | FINANCE DESIGN / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/finance/templates/cfo-register-snapshot-v1.empty.json | cfo-register-snapshot-v1.empty — reference / source material | FINANCE DESIGN / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/INDEX.md | INDEX — navigation / directory index | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/infrastructure/DISASTER_RECOVERY_RUNBOOK_V1.md | DISASTER RECOVERY RUNBOOK V1 — reference / source material | INFRASTRUCTURE / INTEGRATION REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/infrastructure/INFRASTRUCTURE_DESIGN_V1.md | INFRASTRUCTURE DESIGN V1 — design / specification proposal | INFRASTRUCTURE / INTEGRATION REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/infrastructure/PROVIDER_SELECTION_MATRIX.md | PROVIDER SELECTION MATRIX — mapping / acceptance matrix | INFRASTRUCTURE / INTEGRATION REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/infrastructure/RAILWAY_STAGING_READINESS_AUDIT_2026-11-01.md | RAILWAY STAGING READINESS AUDIT 2026-11-01 — audit / evidence | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/integration/KEY_OS_MVP_INTEGRATION_REGISTER_2026-12-13.md | KEY OS MVP INTEGRATION REGISTER 2026-12-13 — register / inventory | INFRASTRUCTURE / INTEGRATION REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/operations/AGENCY_OPERATING_PROCESS_ARCHITECTURE_DRAFT_2026-11-01.md | AGENCY OPERATING PROCESS ARCHITECTURE DRAFT 2026-11-01 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/operations/KEY_OS_BUYER_CRM_IMPLEMENTATION_GAP_REPORT_DRAFT_v0.1.md | KEY OS BUYER CRM IMPLEMENTATION GAP REPORT DRAFT v0.1 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | KEY_OS_BUYER_JOURNEY_TO_COMMISSION_E2E_CONTRACT_2026-12-13.md; current catalog |
| docs/operations/KEY_OS_BUYER_CRM_LIFECYCLE_CONTRACT_DRAFT_v0.1.md | KEY OS BUYER CRM LIFECYCLE CONTRACT DRAFT v0.1 — contract / interface semantics | DESIGN REFERENCE / NOT AUTHORITY | KEY_OS_LEAD_LIFECYCLE_CONTRACT_DRAFT_2026-12-13.md; Buyer-to-Commission E2E contract |
| docs/operations/KEY_OS_BUYER_JOURNEY_TO_COMMISSION_E2E_CONTRACT_2026-12-13.md | KEY OS BUYER JOURNEY TO COMMISSION E2E CONTRACT 2026-12-13 — contract / interface semantics | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/operations/KEY_OS_BUYER_OPERATING_PROCESS_DRAFT_v0.1.md | KEY OS BUYER OPERATING PROCESS DRAFT v0.1 — reference / source material | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/operations/KEY_OS_LEAD_QUALIFICATION_AND_LOSS_REASON_DESIGN_DRAFT_2026-12-13.md | KEY OS LEAD QUALIFICATION AND LOSS REASON DESIGN DRAFT 2026-12-13 — design / specification proposal | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/operations/KEY_OS_MANAGER_LEAD_DISPATCH_AND_CAPACITY_DESIGN_DRAFT_2026-12-13.md | KEY OS MANAGER LEAD DISPATCH AND CAPACITY DESIGN DRAFT 2026-12-13 — design / specification proposal | DESIGN REFERENCE / NOT AUTHORITY | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/operations/KEY_OS_RUNTIME_CONFIGURATION_CONTRACT_2026-12-11.md | KEY OS RUNTIME CONFIGURATION CONTRACT 2026-12-11 — contract / interface semantics | OPERATING PROCESS / DESIGN REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/operations/MANUAL_LEAD_MEASUREMENT_STARTER_2026-10-31.md | MANUAL LEAD MEASUREMENT STARTER 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/operations/MINIMUM_OPERATING_MEASUREMENT_BASELINE_2026-10-31.md | MINIMUM OPERATING MEASUREMENT BASELINE 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/product/KEY_OS_PRODUCT_GUARDRAILS.md | KEY OS PRODUCT GUARDRAILS — reference / source material | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/PROJECT_CONTEXT_PASSPORT.md | PROJECT CONTEXT PASSPORT — project context | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/releases/archive/KEY_OS_RELEASE_CONTROL_HISTORY_SNAPSHOT_2026-12-14.md | KEY OS RELEASE CONTROL HISTORY SNAPSHOT 2026-12-14 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md | KEY OS FIRST AGENCY RELEASE CONTROL 2026-12-12 — reference / source material | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_AGENCY_WORKFLOW_MAP_2026-12-12.md | KEY OS AGENCY WORKFLOW MAP 2026-12-12 — reference / source material | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_AVITO_PUBLICATION_INTEGRATION_DESIGN_2026-12-11.md | KEY OS AVITO PUBLICATION INTEGRATION DESIGN 2026-12-11 — design / specification proposal | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_BOOKING_TRANSACTION_LIFECYCLE_AUDIT_2026-12-11.md | KEY OS BOOKING TRANSACTION LIFECYCLE AUDIT 2026-12-11 — audit / evidence | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_BUYER_FINANCIAL_QUALIFICATION_DESIGN_2026-12-12.md | KEY OS BUYER FINANCIAL QUALIFICATION DESIGN 2026-12-12 — design / specification proposal | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_BUYER_FINANCIAL_QUALIFICATION_LOCAL_ADMIN_UI_AUDIT_2026-12-12.md | KEY OS BUYER FINANCIAL QUALIFICATION LOCAL ADMIN UI AUDIT 2026-12-12 — audit / evidence | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_BUYER_INQUIRY_WORKFLOW_EVIDENCE_AUDIT_2026-12-12.md | KEY OS BUYER INQUIRY WORKFLOW EVIDENCE AUDIT 2026-12-12 — audit / evidence | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_BUYER_NO_SHOW_RECONTACT_MINIMUM_SLICE_2026-12-12.md | KEY OS BUYER NO SHOW RECONTACT MINIMUM SLICE 2026-12-12 — reference / source material | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_CRM_FOUNDATION_SAVED_VIEWS_FILTERS_PERMISSION_AUDIT_2026-12-12.md | KEY OS CRM FOUNDATION SAVED VIEWS FILTERS PERMISSION AUDIT 2026-12-12 — audit / evidence | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_CRM_RECORD_PAGES_FIELDS_RELATIONS_AUDIT_2026-12-12.md | KEY OS CRM RECORD PAGES FIELDS RELATIONS AUDIT 2026-12-12 — audit / evidence | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_DEAL_SIGNED_CONTRACT_CONFIRMATION_DESIGN_2026-12-11.md | KEY OS DEAL SIGNED CONTRACT CONFIRMATION DESIGN 2026-12-11 — contract / interface semantics | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_DEVELOPER_DOCUMENT_HANDOFF_V1_2026-12-12.md | KEY OS DEVELOPER DOCUMENT HANDOFF V1 2026-12-12 — reference / source material | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_DEVELOPER_HANDOFF_MINIMUM_SLICE_2026-12-11.md | KEY OS DEVELOPER HANDOFF MINIMUM SLICE 2026-12-11 — reference / source material | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_DONOR_ALIGNMENT_AUDIT_2026-12-12.md | KEY OS DONOR ALIGNMENT AUDIT 2026-12-12 — audit / evidence | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_FIRST_AUTOMATION_MINIMUM_SCOPE_2026-12-12.md | KEY OS FIRST AUTOMATION MINIMUM SCOPE 2026-12-12 — reference / source material | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_FIRST_RESPONSE_SLA_AUTOMATION_MINIMUM_SLICE_2026-12-12.md | KEY OS FIRST RESPONSE SLA AUTOMATION MINIMUM SLICE 2026-12-12 — reference / source material | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_FULL_DONOR_CAPABILITY_AUDIT_2026-12-11.md | KEY OS FULL DONOR CAPABILITY AUDIT 2026-12-11 — audit / evidence | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_GITHUB_DONOR_RESEARCH_2026-12-11.md | KEY OS GITHUB DONOR RESEARCH 2026-12-11 — reference / source material | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_MASTER_DONOR_COVERAGE_MATRIX_2026-12-12.md | KEY OS MASTER DONOR COVERAGE MATRIX 2026-12-12 — mapping / acceptance matrix | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_PR151_IMPLEMENTATION_INVENTORY_AND_ACCEPTANCE_MATRIX_2026-12-12.md | KEY OS PR151 IMPLEMENTATION INVENTORY AND ACCEPTANCE MATRIX 2026-12-12 — register / inventory | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_PROPERTY_CATALOG_TWENTY_TOPNLAB_TRANSFER_AUDIT_2026-12-11.md | KEY OS PROPERTY CATALOG TWENTY TOPNLAB TRANSFER AUDIT 2026-12-11 — audit / evidence | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_SHOWING_PROCESS_AND_EXISTING_PRIMITIVES_AUDIT_2026-12-12.md | KEY OS SHOWING PROCESS AND EXISTING PRIMITIVES AUDIT 2026-12-12 — audit / evidence | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_SHOWING_PROJECT_AND_PROPERTY_TARGETS_DESIGN_2026-12-12.md | KEY OS SHOWING PROJECT AND PROPERTY TARGETS DESIGN 2026-12-12 — design / specification proposal | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/research/KEY_OS_TWENTY_OBJECT_BY_OBJECT_COVERAGE_AUDIT_2026-12-12.md | KEY OS TWENTY OBJECT BY OBJECT COVERAGE AUDIT 2026-12-12 — audit / evidence | RESEARCH REFERENCE / NOT IMPLEMENTATION | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_ARGON2ID_NODE_PACKAGE_SELECTION_2026-11-01.md | KEY OS ARGON2ID NODE PACKAGE SELECTION 2026-11-01 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_AUTHORIZATION_MATRIX_AUDIT_2026-12-12.md | KEY OS AUTHORIZATION MATRIX AUDIT 2026-12-12 — mapping / acceptance matrix | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md | KEY OS AUTHORIZATION NEGATIVE TEST INVENTORY 2026-12-12 — register / inventory | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_AUTHORIZATION_ROUTE_SCOPE_TRACE_2026-12-12.md | KEY OS AUTHORIZATION ROUTE SCOPE TRACE 2026-12-12 — audit / evidence | SECURITY EVIDENCE / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_CRM_ROUTE_ROLE_ACTION_MATRIX_2026-12-12.md | Current-main first-slice CRM route/action matrix with historical route inventory retained for comparison | SECURITY EVIDENCE / POLICY REFERENCE | Subordinate to Release Control; RC-0.3 remains deferred. Use MAIN_IMPLEMENTATION_CATALOG, MAIN_SOURCE_MANIFEST, KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX and KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY for current evidence. |
| docs/security/KEY_OS_D04_TRUSTED_PRINCIPAL_HTTP_BOUNDARY_PROPOSAL_2026-11-01.md | KEY OS D04 TRUSTED PRINCIPAL HTTP BOUNDARY PROPOSAL 2026-11-01 — design / specification proposal | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_D05_MINIMUM_ACTION_PERMISSION_POLICY_DRAFT_2026-10-31.md | KEY OS D05 MINIMUM ACTION PERMISSION POLICY DRAFT 2026-10-31 — policy / decision | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_EMPLOYEE_AUTH_IMPLEMENTATION_STATUS_2026-11-01.md | KEY OS EMPLOYEE AUTH IMPLEMENTATION STATUS 2026-11-01 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_FINANCE_READ_MODEL_SCOPE_AND_AGGREGATION_AUDIT_2026-12-12.md | KEY OS FINANCE READ MODEL SCOPE AND AGGREGATION AUDIT 2026-12-12 — audit / evidence | SECURITY EVIDENCE / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_IDENTITY_PROVIDER_EVALUATION_DRAFT_2026-10-31.md | KEY OS IDENTITY PROVIDER EVALUATION DRAFT 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_IDENTITY_SESSION_TRUSTED_PRINCIPAL_CONTRACT_DRAFT_2026-10-31.md | KEY OS IDENTITY SESSION TRUSTED PRINCIPAL CONTRACT DRAFT 2026-10-31 — contract / interface semantics | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_KPI_MARKETING_AUTOMATION_CONTRACT_TRACE_2026-12-12.md | KEY OS KPI MARKETING AUTOMATION CONTRACT TRACE 2026-12-12 — audit / evidence | SECURITY EVIDENCE / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_LOCAL_ADMIN_EVENT_CORE_INTEGRATION_AUDIT_2026-12-12.md | KEY OS LOCAL ADMIN EVENT CORE INTEGRATION AUDIT 2026-12-12 — audit / evidence | SECURITY EVIDENCE / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_LOGIN_RATE_LIMITER_DESIGN_2026-11-01.md | KEY OS LOGIN RATE LIMITER DESIGN 2026-11-01 — design / specification proposal | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_METADATA_WRITE_CONTRACT_TRACE_2026-12-12.md | KEY OS METADATA WRITE CONTRACT TRACE 2026-12-12 — audit / evidence | SECURITY EVIDENCE / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_NATIVE_FIELD_DATA_CLASSIFICATION_2026-12-12.md | KEY OS NATIVE FIELD DATA CLASSIFICATION 2026-12-12 — reference / source material | SECURITY EVIDENCE / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_P0_UI_PAYLOAD_CONTRACT_TRACE_2026-12-12.md | KEY OS P0 UI PAYLOAD CONTRACT TRACE 2026-12-12 — audit / evidence | SECURITY EVIDENCE / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_SHOWING_ATTACHMENT_FINANCE_CONTRACT_TRACE_2026-12-12.md | KEY OS SHOWING ATTACHMENT FINANCE CONTRACT TRACE 2026-12-12 — audit / evidence | SECURITY EVIDENCE / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_UI_BFF_EVENT_CORE_CALLER_MATRIX_2026-12-12.md | KEY OS UI BFF EVENT CORE CALLER MATRIX 2026-12-12 — mapping / acceptance matrix | SECURITY EVIDENCE / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/security/KEY_OS_WP_0_4_UI_PROJECTION_AND_ASYNC_STATE_AUDIT_2026-12-12.md | KEY OS WP 0 4 UI PROJECTION AND ASYNC STATE AUDIT 2026-12-12 — audit / evidence | SECURITY EVIDENCE / POLICY REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/strategy/AGENCY_PROJECT_DIAGNOSTIC_REGISTER_2026-10-31.md | AGENCY PROJECT DIAGNOSTIC REGISTER 2026-10-31 — register / inventory | HISTORICAL REFERENCE | KEY_OS_PRODUCT_STRATEGY_AND_PHASED_ROADMAP_2026-12-13.md |
| docs/strategy/CLIENT_DISCOVERY_INTERVIEW_GUIDE_2026-10-31.md | CLIENT DISCOVERY INTERVIEW GUIDE 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/strategy/HIGH_PERFORMANCE_REAL_ESTATE_AGENCY.md | HIGH PERFORMANCE REAL ESTATE AGENCY — reference / source material | STRATEGY / RESEARCH REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/strategy/KEY_OS_PRODUCT_STRATEGY_AND_PHASED_ROADMAP_2026-12-13.md | KEY OS PRODUCT STRATEGY AND PHASED ROADMAP 2026-12-13 — strategy / implementation plan | STRATEGY / RESEARCH REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/strategy/source/Выжимка_KEY.md | Выжимка KEY — reference / source material | STRATEGY / RESEARCH REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/strategy/VORONEZH_HOUSING_MARKET_EVIDENCE_NOTE_2026-10-31.md | VORONEZH HOUSING MARKET EVIDENCE NOTE 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/strategy/VORONEZH_PROPERTY_SUPPLY_AND_AGENCY_ACCESS_EVIDENCE_REGISTER_2026-10-31.md | VORONEZH PROPERTY SUPPLY AND AGENCY ACCESS EVIDENCE REGISTER 2026-10-31 — register / inventory | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/strategy/VORONEZH_PROPERTY_SUPPLY_INITIAL_SNAPSHOT_2026-10-31.md | VORONEZH PROPERTY SUPPLY INITIAL SNAPSHOT 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/strategy/VORONEZH_REAL_ESTATE_COMPETITOR_LANDSCAPE_PRELIMINARY_2026-10-31.md | VORONEZH REAL ESTATE COMPETITOR LANDSCAPE PRELIMINARY 2026-10-31 — reference / source material | HISTORICAL REFERENCE | No exact successor asserted; retain as reference and do not treat as active authority. |
| docs/WORKING_AGREEMENT.md | WORKING AGREEMENT — operating rules | CANONICAL / CURRENT | No exact successor asserted; retain as reference and do not treat as active authority. |



**Manual authority corrections:** The CRM Deal Entity contract and Unified Finance Domain decision are owner-approved canonical models despite their older filename dates. The Real Estate Request/Property matrix is the corrected owner scope baseline. Donor roadmaps, prior readiness/capability snapshots, the older buyer-journey matrix and PR preservation registers are historical or superseded; their successor relationships are stated in the per-file rows. These overrides supersede filename/date-only heuristics.

**Deletion decision:** zero DELETE_CANDIDATE entries. All 250 docs/ files have unique blob SHAs. Historical or superseded documents remain in main as provenance unless a separate owner-approved archive/removal decision is made. The 25 PR #151 documents absent from current docs/ are separately mapped in §9.4.
### 9.7 PR #151 shared-path changes — later provenance

- The 86 paths that exist in both PR #151's head tree and current main but have different blob SHAs are not orphaned. Current-main file-list intersections show later merged PR provenance across #163, #164, #168, #169, #170, #171, #178, #188, #189, #190 and #206. PRs #174 and #175 also touch overlapping Local Admin/runtime files. These later main versions supersede the PR #151 snapshots; where multiple PRs touched one path, the path must be attributed to all contributing changes rather than one exclusive owner.
- Ten additional path updates outside those later-PR intersections have latest-commit association with earlier merged PRs: #4 (Local Admin test baseline), #89 (permission matrix), #93 (task status/concurrency scope), #118 (canonical booking schema test), #120 (Finance/deal PostgreSQL assertions), #133 (unified Finance architecture decision), #135 (finance CI workflow), and #165 (exact-money contract, Finance repository test and finance README).
- Seventeen latest commit SHAs for the remaining changed-path groups have no associated PR according to GitHub's commit-to-PR association endpoint. These are direct main-history commits, not missing branch work:

| Direct commit | File(s) / purpose |
|---|---|
| 8f72c06d7525 | candidate/BRANCH_MANIFEST.json — explicitly marked as a historical snapshot. |
| cf21750f57bb | candidate/apps/event-core/manifest.json — clarifies historical Event Core UI manifest scope. |
| b7d94af99935 | candidate/apps/event-core/package.json — clarifies preserved V46 UI prototype package scope. |
| e3cc25c79790 | Event Core PostgreSQL acceptance script — removes an unused runner target variable; does not validate acceptance. |
| d2267ddadfd8 | Event Core PostgreSQL test-safety guard — completes local Docker bridge address checks. |
| d826a6c030fc | Event Core PostgreSQL test-safety tests — covers local Docker bridge and rejects public database addresses. |
| aaa7b8223176 | Local Admin package metadata — aligns package description with its BFF role. |
| 0bc70ba77c20 | CRM Deal Entity contract — records the buyer-to-commission process; owner-approved model, implementation INTERNAL_ONLY. |
| 990e899887c2 | Donor Implementation Master Roadmap — retires it as active task-order authority. |
| 6e5d470b3d35 | Twenty Implementation Roadmap — aligns the historical roadmap with Release Control. |
| 53d3359465f1 | Event Core relational integrity review — records CRM history-chain and deletion-safety review. |
| caa52295036c | Architecture Decision Register — reconciles status with owner-approved decisions. |
| 97140f48a112 | Buyer CRM lifecycle contract, buyer operating process and inquiry workflow evidence — reconciles lifecycle and inactive-exchange authority. |
| b92d7b8ca988 | PR #151 implementation inventory — documents the verified calendar/showing authorization matrix. |
| f6221f83a43e | Showing process audit — records implementation follow-up in the process audit. |
| b07e6456cf60 | D05 permission policy — reconciles Buyer Matching owner-approved action policy. |
| 28d43fecece5 | Employee authentication status — supersedes historical auth status with current MFA policy. |

- The direct commits above are already reachable from main and have no PR association; they must be classified by their own purpose, not forced into a PR number.
- Combined with the later merged-PR intersections and earlier PR associations, the 86 shared-path changes have a provenance family assigned. Exact per-line commit blame for paths touched by several PRs remains a finer-grained follow-up; no PR #151 version should be restored over the current main version.

## 13. Live commit and branch reconciliation — 2026-12-14

**Live checkpoint:** 9710b3177aeaef07c1f98cb6344b7126ec12b45c (docs: map PR151 changed paths to later PR and direct commits). This section supersedes earlier live-count and open-PR comparison snapshots where they conflict.

### 13.1 Reachable history and source-baseline delta — verified 2026-12-15

- Main HEAD at audit capture (before this inventory update): `21d955f63e26543cecdaafc8430b9e1904e0fa84f8`. This register update is a subsequent documentation-only main commit and is outside the 335-commit audit range. The application-source baseline `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc` has 6,342 reachable commits; current main therefore has **6,677 reachable commits**.
- GitHub compare reports **335 commits ahead / 0 behind** from the application-source baseline to current `main`.
- The 335-commit delta is now reconciled by exact PR-list membership and commit structure:

| Provenance group | Commits | Evidence / disposition |
|---|---:|---|
| PR #188 | 98 | Exact PR commit-list membership; repository cleanup governance, including internal branch-sync commits. |
| PR #189 | 33 | Exact PR commit-list membership; subordinate architecture audit evidence. |
| PR #190 | 26 | Exact PR commit-list membership; subordinate Gate A acceptance matrix, not execution evidence. |
| PR #205 | 4 | Exact PR commit-list membership; repository stabilization control and inventory. |
| PR #206 | 10 | Exact PR commit-list membership; RC-0.3 route/action evidence. |
| PR #208 | 17 | Exact PR commit-list membership; post-stabilization inventory reconciliation. |
| Main merge commits for #188, #189, #190, #205, #206, #208 | 6 | Six two-parent merge commits; separate from the PR commit-list totals. |
| Single-parent direct-main commits outside the six PR lists | 141 | 140 documentation-changing commits plus one empty/no-op commit. All 141 were individually checked against GitHub commit-to-PR associations; none has an associated PR. |
| **Total** | **335** | 188 PR-list commits + 6 merge commits + 141 single-parent direct-main commits. |

The 39 internal branch-sync merge commits are already included in the 188 commits attributed to the six PR commit lists; they are not additional direct-main commits. The six main merge commits are counted separately. Of the 141 single-parent direct-main commits, 46 had been individually checked before this pass (the 38-commit tail, six post-tail records, and two later checkpoint commits); this pass completed the remaining **95/95**. Every one of those 95 returned an empty PR-association list. Ninety-four changed only documentation/control files; one (`4bb6eb5554388d8af93ad9e50a69adaff3d47a8d`) has no changed files and an identical tree to its parent. All are retained as main-history provenance; no commit is a deletion candidate.

The 141 direct-main commits are provisionally grouped by purpose: Release Control/gate sequencing; repository/branch/document inventory; PR/dependency/head status; RC-0.3 route/authorization evidence; source-manifest/catalogue/acceptance crosswalk; and other documentation/control. This completes the bounded 335-commit source-baseline delta inventory. The **6,342-commit history prefix before the application-source baseline remains unclassified** and is the next major commit-provenance workstream.

### 13.1A. SHA-level disposition — 38-commit documentation tail

Range: `97140f48a112b9a91e00cc552d626868ad1a5ce1` → `648643c2bcfde793fff9f6ec0ef727d59330d7c7` (38 commits after the checkpoint, as returned by GitHub compare). Each commit was individually fetched. All 35 have one parent, change exactly one documentation file, and `GET /commits/{sha}/pulls` returned no associated PR. Disposition: `DIRECT_MAIN_DOC_CONTROL / KEEP_PROVENANCE`; later edits may supersede content but do not erase commit provenance.

| Commit SHA | Functional purpose | Origin | Disposition |
|---|---|---|---|
| `d5c11d9b708458cd868cb5726b0a1f915b2c5bac` | Activate owner-directed repository inventory / Release Control | Direct main; no PR association | KEEP_PROVENANCE |
| `5a4a9af6b6df18d0db1ba2eb6ba45ca894c4efc9` | Reconcile migration-runner audit with manifest | Direct main; no PR association | KEEP_PROVENANCE |
| `94b862b0256f1cca05249137a33d169a9fdf3640` | PR #151 history and document dispositions | Direct main; no PR association | KEEP_PROVENANCE |
| `ef4c78a8ab57fbfa37d862c4faeff8d74f0795d8` | Refresh PR #151 provenance register | Direct main; no PR association | KEEP_PROVENANCE |
| `e330200fc682e02a87cba59dbb8083a0e8811c59` | Refresh branch comparison baseline | Direct main; no PR association | KEEP_PROVENANCE |
| `897c0fc8a59f013b811b58028fafb4a01de1a340` | Update unassociated-branch semantic-review count | Direct main; no PR association | KEEP_PROVENANCE |
| `4f0e36a37198e2c9bc97ed5c90e6eafed0c6117c` | Correct deferred migration acceptance classification | Direct main; no PR association | KEEP_PROVENANCE |
| `529b31e427e96c49e51160e3a95cf17f8f0745fd` | Classify PRs #170–#209 and dependencies | Direct main; no PR association | KEEP_PROVENANCE |
| `17a6fb40ebaf50f4954e17dc2d1d5061bda2e2df` | Add merged PR #169 disposition | Direct main; no PR association | KEEP_PROVENANCE |
| `bb9989695de6ddd4936357da13039a26457b5e20` | Correct PR #169 historical status | Direct main; no PR association | KEEP_PROVENANCE |
| `c88d3c1e7d01b73f60e3f143c083a8235a3cb243` | Align documentation index with PR/migration state | Direct main; no PR association | KEEP_PROVENANCE |
| `8676b02ae6925f8e8464b519fc1be147ab430b29` | Record live main and repository totals | Direct main; no PR association | KEEP_PROVENANCE |
| `3091b256c100d226e20c007e7c0433e9b4fe345b` | Refresh open-PR branch comparisons | Direct main; no PR association | KEEP_PROVENANCE |
| `a7e378cfb71f7b05a12240b9e06ec5c2735e583d` | Reconcile historical PR #1–#168 statuses | Direct main; no PR association | KEEP_PROVENANCE |
| `696dac2d8f945dc2fc81e2e23e32a55b80bd7ebd` | Correct 15 stale PR status rows | Direct main; no PR association | KEEP_PROVENANCE |
| `06226de9940a12e2fe755909158baa7f42c84870` | Normalize historical PR register table | Direct main; no PR association | KEEP_PROVENANCE |
| `d297662e87fa5518af57d15bee17fca1a78ec0ab` | Clarify PR register authority | Direct main; no PR association | KEEP_PROVENANCE |
| `c906519f4644229c89763523998a4ca303de030c` | Revalidate 233 branch refs | Direct main; no PR association | KEEP_PROVENANCE |
| `26e3330f5065335834e14b1ec977a94c9c66a719` | Refresh open-PR comparisons | Direct main; no PR association | KEEP_PROVENANCE |
| `75db6920453a6532f846ed7b4aca8ddeb33f8c84` | Refresh inventory counts and PR baselines | Direct main; no PR association | KEEP_PROVENANCE |
| `d434aac697e565db803808e5bb7bed12134861f1` | Refresh main SHA in branch inventory | Direct main; no PR association | KEEP_PROVENANCE |
| `c86ad0ccf9b8b452cb4e17847336cc670923615d` | Inventory and classify all 250 documents | Direct main; no PR association | KEEP_PROVENANCE |
| `960023d16598d2d76062494156c5a54ad09b896a` | Classify PR #151 shared-path changes | Direct main; no PR association | KEEP_PROVENANCE |
| `4077bfbee4ef5e08061bc941204a3ad57864e500` | Correct document authority and supersession statuses | Direct main; no PR association | KEEP_PROVENANCE |
| `79d39619ef5a402331a886bbaee15c2931afad15` | Reconcile per-file disposition counts | Direct main; no PR association | KEEP_PROVENANCE |
| `9710b3177aeaef07c1f98cb6344b7126ec12b45c` | Map PR #151 changed paths to later PR/direct changes | Direct main; no PR association | KEEP_PROVENANCE |
| `3d9e6e67141478c7829a175774a99d3c831e23d7` | Record live commit and branch checkpoint | Direct main; no PR association | KEEP_PROVENANCE |
| `1dfea09ec39e6f277020920f45ebc7704ddc9abe` | Correct PR #145 ancestry and source paths | Direct main; no PR association | KEEP_PROVENANCE |
| `2aaa1cbfc943910b489e18b9fb4b22181028f09a` | Resolve PR #145 extraction-map disposition | Direct main; no PR association | KEEP_PROVENANCE |
| `c397c915912c1ad9fd46ac3f1e51c8b28dba4a0d` | Reconcile PR #145/#151 live status | Direct main; no PR association | KEEP_PROVENANCE |
| `75f622a445abb189537a2f59ed52517b9b43cd2e` | Mark repository status report as historical snapshot | Direct main; no PR association | KEEP_PROVENANCE |
| `465548d5c9f72abbf729aa3808e3d2f153854b27` | Resolve remaining document disposition statuses | Direct main; no PR association | KEEP_PROVENANCE |
| `8b8f3f15548c5601c7aecb8e1effd083b606de93` | Complete 233-row live branch inventory | Direct main; no PR association | KEEP_PROVENANCE |
| `761724bbf88ef02bffd2a9f0f7aadacd8c0743d6` | Refresh live open-PR comparisons | Direct main; no PR association | KEEP_PROVENANCE |
| `5be29836163b054ae3604e795225dd395b39ffe5` | Correct repository inventory baseline and checkpoint | Direct main; no PR association | KEEP_PROVENANCE |
| `eb4ba8ebc10b19296e4b6832148fcbb50a4ad8d1` | Add SHA-level documentation provenance register | Direct main; no PR association | KEEP_PROVENANCE |
| `b7d78df2212d1d89823ae5b67bae68825b7259fb` | Correct commit-delta arithmetic and checkpoint wording | Direct main; no PR association | KEEP_PROVENANCE |
| `648643c2bcfde793fff9f6ec0ef727d59330d7c7` | Reconcile closed PR #207 and open PR #209 branch dispositions | Direct main; no PR association | KEEP_PROVENANCE |

### 13.1B. Post-tail direct-main documentation commits — 8 verified SHAs

These commits follow the 38-commit range in §13.1A. Each was individually fetched; each has exactly one parent, changes only one documentation file, and GitHub's commit-to-PR association endpoint returned no associated PR. Disposition: `DIRECT_MAIN_DOC_CONTROL / KEEP_PROVENANCE`.

| Commit SHA | Functional purpose | Origin | Disposition |
|---|---|---|---|
| `105c05984c46b932b01bf5dfe185eb01a4f40cc2` | Extend SHA-level commit provenance register | Direct main; one parent; docs-only; no PR association | KEEP_PROVENANCE |
| `a4f6dc85bdd810ba2035f60b93f27d768d014bdf` | Checkpoint repository inventory continuation | Direct main; one parent; docs-only; no PR association | KEEP_PROVENANCE |
| `3b37b7e351fb8caecfadf8430b9e1904e0fa84f8` | Refresh repository inventory checkpoint in Release Control | Direct main; one parent; docs-only; no PR association | KEEP_PROVENANCE |

| `7586741bb41b9fe110da797360bd0f61019de37d` | Reconcile main commit provenance checkpoint and add the three post-tail SHA records | Direct main; one parent; docs-only; no PR association | KEEP_PROVENANCE |
| `c83e113ce1c2a8f10ff2468d9beaccf96e9b2440` | Checkpoint repository inventory continuation and record the 333-commit source-baseline delta | Direct main; one parent; docs-only; no PR association | KEEP_PROVENANCE |
| `912fe7330042ce833c95e17b1b406a864e95f083` | Synchronize repository inventory and release checkpoint; incorporate the next source-baseline delta | Direct main; one parent; docs-only; no PR association (verified 2026-12-15) | KEEP_PROVENANCE |
| `7d981ed0d431ec66d4307acc99ad9e216a881cbe` | Record latest main inventory checkpoint provenance | Direct main; one parent; docs-only; no PR association (verified 2026-12-15) | KEEP_PROVENANCE |
| `21d955f63e26543cecdaafc8430b9e1904e0fa84f8` | Reconcile Release Control with latest main provenance | Direct main; one parent; docs-only; no PR association (verified 2026-12-15) | KEEP_PROVENANCE |

### 13.1C. SHA-level disposition — remaining 95 direct-main commits

**Verification date:** 2026-12-15. **Verification range:** the 95 single-parent commits not covered by §§13.1A–13.1B, selected from the exact application-source-baseline-to-current-main comparison. For every SHA below, GitHub's commit endpoint was checked for parent count and changed-file paths, and `GET /commits/{sha}/pulls` returned an empty association list. Every commit has exactly one parent. Ninety-four change documentation/control material only; one is an empty commit with an unchanged tree. These are direct-main provenance records, not unmerged PR work.

Disposition for all rows: `DIRECT_MAIN_DOC_CONTROL / KEEP_PROVENANCE`. The no-op commit is retained as historical provenance and is not a content-change candidate.

| Commit SHA | Functional purpose | Changed file(s) |
|---|---|---|
| `421508a527cba645fb0c2c22180e3cc53a97e95a` | Reconcile Release Control with current repository cleanup | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `1a9932c20b3220fd4f97bb1b63c941096effc56a` | Update Release Control after repository reconciliation | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `b0748fcaf8780061f79a9cb8bea34ed43499f628` | Clarify application-source baseline and inventory counts | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `4ed3679e37c40c58c0e54642818d2fe640fc5073` | Consolidate repository stabilization state and source snapshot | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `5caf5d38be46824d75ba467d5bf62a624f5eadf6` | Record completed cleanup review and owner-approval boundary | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `263e76195035eba2a95e02cef79139cf30eb52b8` | Reconcile live PR dependencies, mergeability and stacked-doc status | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `c69b436d8f11ee5499396af0d648b74b545ddd86` | Record reconciled PR dependency state | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `4bb6eb5554388d8af93ad9e50a69adaff3d47a8d` | Finalize PR dependency checkpoint; empty commit, tree identical to parent | `— (no changed files; tree identical to parent)` |
| `bc3a40db8b4572a26bc199c6ab3586837301e5d8` | Refresh Release Control with live PR, Buyer Matching and AP-01 reconciliation | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `d14a6121b0d0ecad43cda340ce9b5aef2827913f` | Remove stale PR SHAs and correct current candidate dispositions | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `7fd569213a6e53dffcc2369b828a9823c81543dc` | Correct cleanup candidate diff count | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `89d6817cc6f241fd51cf39c950cdcd6e4ccf7f04` | Correct active gate and cleanup status | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `b07e6456cf6056bd5b36f47812314dc33ca3535e` | Reconcile Buyer Matching owner-approved action policy | `docs/security/KEY_OS_D05_MINIMUM_ACTION_PERMISSION_POLICY_DRAFT_2026-10-31.md` |
| `c0d1b03ad047c86cb97b0ba1cd50da6cf7869a25` | Reconcile live branch and PR control state | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `9651bcf14102fcc3a8ba75196aa282ec6c0d13ad` | Refresh branch inventory with live ref delta | `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md` |
| `17404f967a0da85deaa8d221c3ba0eaae98a0ccb` | Enforce active branch allowlist | `AGENTS.md` |
| `cf813609559ca47fca65fb4f96a00043357b3794` | Refresh cleanup inventory live counts | `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` |
| `e0b57569ea883a8500c20acc073f24c63fe951f4` | Correct native contact and catalogue field classification | `docs/security/KEY_OS_NATIVE_FIELD_DATA_CLASSIFICATION_2026-12-12.md` |
| `dd63c8c25b531fa32749bdca0bbba6e06ac74ec5` | Reconcile RC-0.3 field exposure decisions | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `8adb6d5d7c14c1476dfdbbdb33c66ba64e361a41` | Reconcile active free-text response surface | `docs/security/KEY_OS_NATIVE_FIELD_DATA_CLASSIFICATION_2026-12-12.md` |
| `5996eeb134eaa98b0c94d9197aaeda1d2fc5e6e1` | Record free-text source exposure and minimization | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `2380bfeeef13fd243d78708e5360e3b3e21596de` | Refresh PR #209 branch head status | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `df6f59de40791869eac71619ac62e961281965ef` | Refresh PR #209 branch head inventory | `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md` |
| `376b716e93018906381961eda958cba05c1319e0` | Record in-place PR #209 base reconciliation | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `01ea8c9be190da94b650911ce52b551e69f0a70c` | Record PR #209 in-place base reconciliation | `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md` |
| `e827baaa8368235731222a3a73f95dbcb56cb8a9` | Record completed in-place PR #209 rebuild | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `5180c35591a9b17de28dbb607c21f9ec52344b11` | Record rebuilt PR #209 branch head | `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md` |
| `2988a239e6feea8653a5534d76d9a1c69adfcf0c` | Refresh live open-PR dependency and divergence status | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `b0706ce0fce0114d75b4a0d9f20aebd38b815745` | Reconcile live open-PR heads and branch inventory | `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md` |
| `9721af28c15064bfcbd36f64eb95ce1d6ae349ce` | Reconcile CRM caller request and response envelopes | `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` |
| `39669def82015de09542503d3fcbbbd095f03064` | Record current rebuilt PR #209 head | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `b85d8d0f645688b2ab5bde669358a21490f4646b` | Record rebuilt PR #209 head in branch inventory | `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md` |
| `5aebc2407a93bffb42c011ffb5dd705b565ef422` | Record Buyer Matching response-minimization candidate | `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` |
| `8ee8ead27563438296a17825fd67379329887ea9` | Reconcile CRM UI response projections and minimization gaps | `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` |
| `3f60fc6d39fc4e56047ebe1ab0886b53f91cfbe7` | Refresh live open-PR divergence counts | `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md` |
| `a8e6bb19d43de84d1e4bf5b1c74c588a07589289` | Reconcile RC-0.3 candidate and live PR divergence | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `5f4bf68e7d6019b69e0b80d0f80700d10d2419d6` | Record completed response-contract pass and PR #209 projection scope | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `6cdfc1483d50b6cc801c352a4ca46d3808410f9a` | Record PR #209 task and Buyer Matching response allowlists | `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` |
| `976a7b36606fa6557062052649c5563b2c663425` | Record Buyer Matching suggestion response allowlist | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `df75284b04a1857cec849b8212f87bfa9a07637c` | Record reopened PR #209 and latest live comparisons | `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md` |
| `cde8aa3d3bb31762f179c630f85fc27cc3fee91a` | Record reopened PR #209 and latest Release Control status | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `072b892edabb5a02a807bde8ba6c4477a8f8a21b` | Refresh live PR #209 head and response scope | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `fa5d91baf934536d3e0a7b570dc81c240a3118e5` | Reconcile catalogue UI fields and response over-return | `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` |
| `56cc506a8bbe92856dfef86b33e32f8f9ac7e81d` | Refresh live PR #209 branch inventory | `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md` |
| `b61edb8644675c3db17909fac7a3c7b1825f6cf7` | Make PR #209 live-ref status metadata-driven | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `dc2efe80c6ed30a466d50ba58a2b7baaa941d6c8` | Make PR #209 head comparison metadata-driven | `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md` |
| `53e2c9116e34673af08b205ca08338f803ba0de2` | Map CRM mutation response consumption | `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` |
| `97c3c0ca51867680bc88f9e53125a4275106d8c4` | Record catalogue response-minimization candidate | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `3bb43771c6ed0badaaba47c29d27da4315289632` | Record catalogue response actor-field minimization candidate | `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` |
| `97e1389072b29b454dd03606bc438c1714fdd5f4` | Record catalogue read-projection minimization | `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` |
| `181a417a1158ecfa6bad90d538eabc71197a44fe` | Reconcile catalogue read and pagination candidate | `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` |
| `89bc75b3fd43cd90f00e3d2d145e14092f3ec625` | Refresh live open-PR divergence counts | `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md` |
| `04206cc809174016315f441140baacc9f3ae7040` | Reconcile CRM mutation request schemas with UI callers | `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` |
| `4700d8d6346836ee41510aed52727c1a01da04fb` | Advance RC-0.3 from catalogue trace to acceptance mapping | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `75ee09c4b716c66dd4553378e6fbdec39cee1a99` | Record completed mutation request-contract reconciliation | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `84ca62358dd3446aea125c1f9171351f61d5a3bc` | Enforce session continuity and anti-drift control | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `b14428d699e064a76d1c262661198d135718051b` | Map RC-0.3 caller acceptance crosswalk | `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` |
| `dd5e28debe0740084c8bae2165501c311a09f4da` | Record RC-0.3 acceptance crosswalk and live PR state | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `6deea7dec78401935e52a06bbb17162aaf9232c0` | Checkpoint RC-0.3 crosswalk work | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `a27b59ff1db10e95ab66037b7b70b18ca05774b7` | Qualify BFF path-alias hardening finding | `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` |
| `f8a803633f8723394b7a52724c039d48f268855c` | Refine RC-0.3 next action after BFF review | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `98d3d619d6936126c2f8c3efda5b2422c78f7a4b` | Align RC-0.3 continuation checkpoint | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `594ede95b4df0313641e1ae24993a8e6764dcdd8` | Switch active workstream to source-of-truth synchronization | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `a9d1faabb9b30d86c697ffad0b80137da88652e0` | Define canonical implementation catalog and reconcile inventory snapshots | `docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md` |
| `6f87d3aa802c52b2e5cdb2f479f25cf82a1bee29` | Synchronize machine-readable source manifest with canonical model | `docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json` |
| `5b58a9f6778e0b5741b0602678124eb56a6f104a` | Align architecture audit with canonical source and evidence hierarchy | `docs/audits/KEY_OS_END_TO_END_ARCHITECTURE_AUDIT_2026-12-14.md` |
| `2d100b352df26a5470878355efeb22613d0287f8` | Clarify acceptance matrix authority and execution boundary | `docs/audits/KEY_OS_GATE_A_ACCEPTANCE_MATRIX_2026-12-14.md` |
| `03ee928cd987f1063301acccef3edb78c68f2965` | Clarify curated index and canonical document roles | `docs/INDEX.md` |
| `caa52295036c7fdb193671e87dd7af978b88d753` | Reconcile decision register status with owner-approved decisions | `docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md` |
| `6cbbee2f10c60da5b794d26ed89be91d795065ce` | Reconcile end-to-end business flow and architecture evidence | `docs/audits/KEY_OS_END_TO_END_ARCHITECTURE_AUDIT_2026-12-14.md` |
| `2d673d4768c5aab7729d424eb6143a009c72ae80` | Checkpoint source-of-truth synchronization and lock CI execution | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `a5eabee261d6dee82fd7f399a5be73d1fe0a61d2` | Align root source inventory interpretation | `docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md` |
| `2af2693202f6a4620436246ba9b7c3178286af1d` | Retire superseded readiness-control authority | `docs/architecture/KEY_OS_MASTER_READINESS_AND_IMPLEMENTATION_CONTROL_2026-12-12.md` |
| `990e899887c2fa9a015706a1476d0f8c9b4eb353` | Retire donor roadmap as active task-order authority | `docs/architecture/KEY_OS_DONOR_IMPLEMENTATION_MASTER_ROADMAP_2026-12-12.md` |
| `6e5d470b3d35000d798d12decadf1e00df751fef` | Align historical Twenty roadmap with Release Control | `docs/architecture/KEY_OS_TWENTY_IMPLEMENTATION_ROADMAP_2026-12-10.md` |
| `88a94d88add5fa709f951361854ab416e23e070a` | Mark route contract matrix as deferred RC-0.3 evidence | `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` |
| `d5379d09a8f34902331a97af05cb892cf8d3022b` | Complete capability status map for all source-manifest entries | `docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md` |
| `36368eafa24e5b593b560715dc1f00f412e58dc3` | Remove duplicate capability row and clarify finance boundary | `docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md` |
| `976e4afaaa80c69829789a8bd2df0aa087f6b6b0` | Mark authorization test inventory as evidence only | `docs/security/KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md` |
| `2fd4caec596752b69de523735d5daba1100a82dc` | Index superseded controls and historical snapshots | `docs/INDEX.md` |
| `80353efe9504f5359f6ccf2b63b57666cbfe4d78` | Assign stable capability IDs across implementation catalog | `docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md` |
| `356835d6699ecaeea534905b11d5db08a2819770` | Link manifest capabilities to canonical catalog sections | `docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json` |
| `1f76cf0ca6f5a31b95518030017e12e08efc6d75` | Link acceptance-matrix scope to canonical capability IDs | `docs/audits/KEY_OS_GATE_A_ACCEPTANCE_MATRIX_2026-12-14.md` |
| `ae71bea68e22e12b0a7cbcc989495e4aa3dbbfa8` | Close source synchronization and activate evidence crosswalk | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `cbd77fb5c0a42b005ee0a3212ffa35cb711af09d` | Complete capability evidence and PR linkage in source manifest | `docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json` |
| `9386c681913f1d01f6f873a372c824d58274e68a` | Complete capability evidence crosswalk for all 18 IDs | `docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json` |
| `64f0a2f6706fb3643dc55e31a49726989c5bc853` | Verify exact source paths and current PR evidence | `docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json` |
| `285a23da323f9613398f2c3d3c9e5cb00197528f` | Complete human-readable capability evidence and PR crosswalk | `docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md` |
| `04e831b45e3249a03632a42227c8b373988e17b6` | Correct calendar PR dependency and dirty-candidate disposition | `docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json` |
| `6ceb1c867fc7f20090b2640e535bce5b94ca0a21` | Distinguish migration prerequisite and dirty feedback PR | `docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md` |
| `b31b4418155d01096b4ea142114a97d3c2a84a4c` | Map Gate A checks to canonical capability IDs | `docs/audits/KEY_OS_GATE_A_ACCEPTANCE_MATRIX_2026-12-14.md` |
| `dd11e5851d80980ab44a7576e15a5053d85c6cbe` | Close RC-0.2 evidence crosswalk and record owner hold | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `bdfa0f1d50591c94343367530ced112ecb2475b6` | Remove stale synchronization-prerequisite wording | `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` |
| `4b8bdcccff2ce5920987be8086ef268a6e08d404` | Align manifest work order with completed RC-0.2 owner hold | `docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json` |
| `97140f48a112b9a91e00cc552d626868ad1a5ce` | Reconcile lifecycle and inactive-exchange authority across seven documentation files | `docs/architecture/KEY_OS_CRM_FIRST_SLICE_RELEASE_GATE_REGISTER_2026-10-31.md`; `docs/architecture/KEY_OS_INACTIVE_EXCHANGE_PREVIEW_AND_CLAIM_POLICY_DRAFT_2026-10-31.md`; `docs/architecture/KEY_OS_LEAD_LIFECYCLE_CONTRACT_DRAFT_2026-12-13.md`; `docs/operations/KEY_OS_BUYER_CRM_LIFECYCLE_CONTRACT_DRAFT_v0.1.md`; `docs/operations/KEY_OS_BUYER_OPERATING_PROCESS_DRAFT_v0.1.md`; `docs/operations/KEY_OS_LEAD_QUALIFICATION_AND_LOSS_REASON_DESIGN_DRAFT_2026-12-13.md`; `docs/research/KEY_OS_BUYER_INQUIRY_WORKFLOW_EVIDENCE_AUDIT_2026-12-12.md` |

**Result:** 95/95 individually checked; 0 associated PRs; 94 documentation-changing commits; 1 empty/no-op commit; 0 application-source changes. The 95 are now fully classified by purpose and changed path. Combined with the 46 previously checked direct-main commits in §§13.1A–13.1B, all 141 single-parent direct-main commits in the 335-commit delta have SHA-level PR-association checks complete.

### 13.1D Historical-prefix SHA inventory — batch 01 (10 commits)

This batch covers the next ten commits inspected in the pre-application-source-baseline history walk. For every SHA, the GitHub commit record, parent list, changed-file list and `GET /commits/{sha}/pulls` association were checked. PR association was then corroborated against the PR's commit list for exact SHA membership.

| SHA | Parent count | Changed path / observed tree effect | PR association | Classification / disposition |
|---|---:|---|---|---|
| `28a09e643eb818ca91f9e8b9671bc758664d5ee5` | 1 | `docs/architecture/KEY_OS_LEAD_ASSIGNMENT_COMMAND_CONTRACT_DRAFT_v0.1.md` (+1/-1) | #43; exact PR commit-list membership | Historical documentation: specify lead-scoped manager handoff preview endpoint. Retain as merged-PR provenance. |
| `73570ad8695b1e1e84612ebccdbd63cd321f8034` | 1 | Empty changed-file list | #43; exact PR commit-list membership | Empty/no-op historical commit inside merged PR #43. Retain as provenance; no tree change. |
| `1657f091c97c5be100753d5a46605f0e46ceeed6` | 1 | `docs/architecture/KEY_OS_LEAD_ASSIGNMENT_COMMAND_CONTRACT_DRAFT_v0.1.md` (+1) | #43; exact PR commit-list membership | Historical documentation: link task lifecycle policy gate. Retain as merged-PR provenance. |
| `8d80bd6e3aa4d88c23f94b392d0ab7b2ab643bc4` | 1 | `docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md` (+2/-1) | #43; exact PR commit-list membership | Historical documentation: link task lifecycle policy gate in decision register. Retain. |
| `510e7be8e5920ee456e464c7c9c4f9aa627cb10d` | 1 | `docs/audits/KEY_OS_IDENTITY_AUTHORIZATION_WIRING_AUDIT_2026-10-31.md` (+1/-1) | #43; exact PR commit-list membership | Historical documentation: link task lifecycle policy gate in identity/authorization audit. Retain. |
| `715893b94529e00e9ae5b37d23c12393bfe26fb3` | 1 | `docs/architecture/KEY_OS_TASK_RECIPIENT_ELIGIBILITY_DRAFT_2026-10-31.md` (+5/-1) | #43; exact PR commit-list membership | Historical documentation: separate task recipient and status mutation policy. Retain. |
| `16a6cf82095d1e717cd45bd59ce37d39a1d522ae` | 1 | Added `docs/operations/MINIMUM_OPERATING_MEASUREMENT_BASELINE_2026-10-31.md` (+180) | #26; exact PR commit-list membership | Historical operating-model document: minimum operating measurement baseline. Retain as merged-PR provenance. |
| `15a07883a479bed790d62ebebabedd9953832c63` | 1 | `docs/strategy/HIGH_PERFORMANCE_REAL_ESTATE_AGENCY.md` (+5) | #26; exact PR commit-list membership | Historical documentation: link minimum operating measurement baseline from agency strategy. Retain. |
| `5d85e46131265826f8adb8685198459563e772de` | 1 | Added `docs/strategy/AGENCY_PROJECT_DIAGNOSTIC_REGISTER_2026-10-31.md` (+141) | #26; exact PR commit-list membership | Historical project diagnostic register. Retain as merged-PR provenance. |
| `65a6ce2afca2193fea56120c4fe61d3a2ab2470a` | 1 | `docs/strategy/HIGH_PERFORMANCE_REAL_ESTATE_AGENCY.md` (+4) | #26; exact PR commit-list membership | Historical documentation: link diagnostic register from strategy. Retain. |

**Batch result:** 10/10 SHAs checked; all have exactly one parent; 9 have documentation-tree changes and 1 is empty/no-op; 6 are exact members of merged PR #43 and 4 are exact members of merged PR #26; 0 application-source changes. PR #43 is titled “docs: reconcile CRM architecture, permissions and identity evaluation”; PR #26 is titled “docs: high-performance real estate agency operating model”. Both PRs are closed as merged and report merge commit `ea09a46df4c1984426d6d4fdcd8368dd6509b4b8`. These commits are historical PR-owned commits, not direct-main unassociated commits. No deletion or history rewrite is proposed.

### 13.1E Historical-prefix SHA inventory — earliest repository foundation slice (10 commits)

This is the oldest ten-commit slice reachable from the application-source baseline, checked oldest-to-newest. For each SHA, the GitHub commit record, parent list, changed-file list and commit-to-PR association were inspected. The eight non-merge commits associated with PR #1 were corroborated against the complete eight-commit PR commit list.

| SHA | Parent count | Changed path / observed tree effect | PR association | Classification / disposition |
|---|---:|---|---|---|
| `9c78821407b3f1dcea2049195693b9484d8ca400` | 0 | Added `README.md` (+2) | No PR association | Repository root / initial commit. Retain as the root of repository history; not a deletion candidate. |
| `3b0d221571738145a07a7b86b041f8639168f509` | 1 | `README.md` (+32/-2) | #1; exact PR commit-list membership | Repository purpose and safety-boundary documentation. Retain as merged-PR provenance. |
| `efef4618e9c442c1d8fd19eb484a3029c8c46cf5` | 1 | Added `.gitignore` (+46) | #1; exact PR commit-list membership | Repository foundation / ignore rules. Retain. |
| `e8324d0cf163218a5d50081058111265a4234750` | 1 | Added `.editorconfig` (+12) | #1; exact PR commit-list membership | Repository foundation / editor conventions. Retain. |
| `9d3e4cb33bd6443e746a34093632b05ea1ef4d19` | 1 | Added `.env.example` (+7) | #1; exact PR commit-list membership | Repository foundation / environment-variable template. Retain. |
| `a536a3f1262bfeaf538d60f04e7b37e3d69b087b` | 1 | Added `CONTRIBUTING.md` (+26) | #1; exact PR commit-list membership | Repository contribution guidance. Retain. |
| `50c767d93243b87a1bd7333edea9c759c9965096` | 1 | Added `CHANGELOG.md` (+6) | #1; exact PR commit-list membership | Initial changelog. Retain. |
| `8c8b12aa11ac03f66d98b36980956b59f2c2e371` | 1 | Added `docs/agent-profession/KEY_AGENT_PROFESSION_PASSPORT_v1.0.md` (+359) | #1; exact PR commit-list membership | KEY agent profession passport v1.0. Retain as foundational domain documentation. |
| `b6617717f2a0ba9c05c057c0089a97c3c792036b` | 1 | Added `docs/agent-profession/KEY_AGENT_COMPETENCY_MATRIX_v1.0.md` (+355) | #1; exact PR commit-list membership | KEY agent competency matrix v1.0. Retain as foundational domain documentation. |
| `0dac14c4abd794f3eb1e5c46546eb5c2908dbaed` | 2 | Merge tree includes the eight PR #1 files listed above | #1; merge commit | Merge commit for PR #1, “Chore/repository foundation 2026 10 31”. Retain as merge provenance. |

**Slice result:** 10/10 commits inspected; 1 root commit, 8 single-parent commits exactly present in merged PR #1, and 1 two-parent merge commit for PR #1. PR #1 is closed as merged and reports merge SHA `0dac14c4abd794f3eb1e5c46546eb5c2908dbaed`. The tree changes are repository scaffolding, README/governance text, environment template and foundational agent-profession documents; no application-source path changed. No deletion or history rewrite is proposed.

### 13.1F Historical-prefix SHA inventory — uploaded source material and first candidate snapshot (10 commits)

This slice is the next ten commits after the initial repository-foundation slice, checked oldest-to-newest. Parent counts, changed paths, commit-to-PR associations and the PR merge SHA records were checked. Three commits are the GitHub-recorded merge commits for PRs #4, #2 and #6; the remaining seven have no PR association.

| SHA | Parent count | Changed path / observed tree effect | PR association | Classification / disposition |
|---|---:|---|---|---|
| `cc188ee7a673a0f8d38a662d9514e61b2d22d6ef` | 1 | Added root `KEY_OS_BACKEND_ADMIN_AUDIT_2026-10-24.md` (+482) and `KEY_OS_TRANSACTIONAL_AUDIT_2026-10-22.zip` | None | Uploaded audit report plus opaque ZIP artifact. Retain pending content-level review of the ZIP and mapping of root-level historical material into the current docs/archive taxonomy. |
| `05d84733dbcdce400772711d7b03e43d5042798e` | 1 | Added `KEY_OS_POSTGRES_ACCEPTANCE_HARNESS_CHECKPOINT_2026-10-23.zip` | None | Opaque uploaded acceptance-harness archive. Retain pending content-level inspection and provenance mapping. |
| `4c91d85f5ffa8f7d8dd9e3535370b4636b5f303d` | 1 | Added `Скил улучшение операционной.zip` | None | Opaque uploaded operations-improvement skill archive. Retain pending content-level inspection and provenance mapping. |
| `8e2b823d487a4f69f88fd5f616b7346856324150` | 1 | Added `22.10. Key OS.md` (+226) | None | Historical KEY OS source/working note uploaded at repository root. Retain pending reconciliation with canonical documentation. |
| `f82135f1dc37ebbef839546a7997a30071071259` | 1 | Modified `KEY_OS_BACKEND_ADMIN_AUDIT_2026-10-24.md` (+10/-145); added `KEY_OS_V46_8_REAUDIT_ROUND2.md` (+247) | None | Historical audit revision and round-two re-audit report. Retain as audit provenance; determine canonical/archive placement during document reconciliation. |
| `f0916c76bf3de02d16aed1ccde40271ac5bf02ce` | 1 | Added `Диагностика багов.zip` and `Разработка моб приложений.zip` | None | Two opaque uploaded reference archives. Retain pending content-level inspection and provenance mapping. |
| `077aa94ba9721444b0bbaffe1c9046f1e79c105d` | 1 | Added `KEY_OS_POSTGRES16_VERTICAL_SLICE_PREP_2026-10-26 (1).zip` | None | Opaque uploaded PostgreSQL 16 vertical-slice preparation archive. Retain pending content-level inspection and provenance mapping. |
| `61bf5757b53bf3f67fba32986515f386806b1dbb` | 1 | 209 files; 87,610 insertions. Three root workflows under `.github/workflows/`; 194 files under `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/`; three CI lockfiles, one patch, one preparation script, four audit/architecture documents and three internal release artifacts. Candidate subtree includes Event Core and Local Admin source, tests, SQL migrations, manifests, build/release bundles and evidence. | PR #4; exact `merge_commit_sha` match | Major source-bearing candidate snapshot and PostgreSQL 16 acceptance/CI integration. This is executable application/candidate material, but located under the dated candidate snapshot rather than the current canonical application-source root. Do not equate it with current production source; preserve it as historical candidate provenance and reconcile its contents against later normalized/current source before any archive or deletion decision. |
| `9d0df4c34cfe158316b0dc924c86ef4c1d6471ae` | 1 | README update; added `archive/README.md`, `docs/architecture/REPOSITORY_STATUS.md`; moved five historical artifacts into archive subfolders (two audit packages, two reference-material ZIPs, one operations skill ZIP); renamed three audit documents into `docs/audits/`. | PR #2; exact `merge_commit_sha` match | Repository organization and inventory/status normalization. Retain as historical archive-structure transition; its renames are provenance, not redundant duplicate additions. |
| `498498c482dd61bc87efefdab5b60abaf9c598e8` | 1 | Added three architecture drafts: canonical backend decision register (152 lines), canonical data model (138), source-to-canonical mapping (88). | PR #6; exact `merge_commit_sha` match | Canonical backend/data-model architecture draft set. Retain as historical design input; reconcile authority against current architecture and Release Control before treating as active. |

**Slice result:** 10/10 commits inspected; seven one-parent commits have no PR association; three one-parent commits are the recorded merge commits for merged PR #4, #2 and #6 respectively. Seven commits add uploaded files or historical notes; the eighth adds a large 209-file source-bearing candidate snapshot; the ninth reorganizes repository/archive documentation; the tenth adds canonical architecture drafts. The 209-file candidate commit is a material source-bearing historical artifact and is explicitly not classified as documentation-only. ZIP contents were not extracted or reviewed in this pass; their classification is limited to filenames and Git metadata. No files or refs were deleted or rewritten.

### 13.1G Historical-prefix SHA inventory — candidate hardening and early agency architecture (10 commits)

This slice is the next ten commits in chronological order after §13.1F. Parent counts, changed paths and commit-to-PR associations were checked. For PR-associated commits, the recorded `merge_commit_sha` was compared with the inspected SHA; PR #18's uploaded source commit and PR #26's strategy commit were also found in the PR commit lists.

| SHA | Parent count | Changed path / observed tree effect | PR association | Classification / disposition |
|---|---:|---|---|---|
| `119aef23e5c7f3c54a496479e48e85b3f0a9424c` | 1 | Pinned source-tree workflow update; archive README and archived CI bootstrap assets/ZIP relocation; canonical data-model/source mapping and repository-status corrections. | PR #7; SHA equals PR `merge_commit_sha` | CI source-tree acceptance consolidation and archive/bootstrap separation. Retain as merged PR provenance. |
| `8e1ad7f454a231f975e0c423bc1f1e18e0dbd730` | 1 | Voice proxy hardening: source-tree workflow, candidate Event Core runtime safety module/server/tests, environment/readme updates, two archive workflow additions, identity/tenant boundary draft, canonical mapping/audit/decision-register updates, normalized candidate ZIP/hash update. | PR #10; SHA equals PR `merge_commit_sha` | Security hardening of the historical candidate's voice-proxy boundary plus refreshed candidate and architecture evidence. Contains executable source/test changes under the dated candidate tree; not a current-root source change. Retain for provenance and later source-lineage reconciliation. |
| `89f72b98709e27c7dda7172c93d4de26cbf3d7a2` | 1 | Added four HTML artifacts: CEO plan/financial model; modified KEY agency index v28; carousel/financial-model presentation; branch financial plan and employee KPIs. | PR #18; exact PR commit-list membership | Uploaded standalone agency operating/financial-model artifacts. Retain pending comparison with canonical strategy and product source; do not assume these HTML files are current application source. |
| `640cb8d36c37fc1f8a7029c668027ae79460fb54` | 2 | Merge tree contains the four HTML files added by `89f72b...`. | PR #18; SHA equals PR `merge_commit_sha` | Two-parent merge commit for PR #18. Retain as merge provenance. |
| `723ce392a21ac12a6b71e31ca567da6c6d5397c1` | 1 | Added `docs/architecture/KEY_OS_SINGLE_AGENCY_SINGLE_LEGAL_ENTITY_DECISION_2026-10-31.md` (+63). | PR #16; SHA equals PR `merge_commit_sha` | Owner decision: one agency and one legal entity. Retain as a governing business-boundary decision, subject to current authority crosswalk. |
| `9d36d80afd134febacd05c69fe49a02a789d21e0` | 1 | Added `docs/strategy/HIGH_PERFORMANCE_REAL_ESTATE_AGENCY.md` (+386). | PR #26; exact PR commit-list membership | Foundational high-performance agency operating model. Retain as strategic source material; reconcile its active/superseded decisions against current strategy and Release Control. |
| `1abf25e886166d8f3488c3d1429e907f30a13621` | 1 | Candidate Event Core SQL migrations `009_relational_integrity_constraints.sql` and preflight; PostgreSQL acceptance tests; source-tree workflow; relational-integrity import/audit documents and internal candidate hash/ZIP. | PR #15; SHA equals PR `merge_commit_sha` | Candidate runtime/database hardening for relational integrity. Contains SQL and tests inside the dated candidate tree; preserve as source-bearing candidate history, not as proof that the current root has this migration applied. |
| `57907573fa58e6966a97a6c19bd41a28682e23a9` | 1 | README and six architecture/audit/decision documents updated to align canonical backend/data model, identity/tenant boundary, source mapping, repository status, runtime boundary and architecture decisions. | PR #27; SHA equals PR `merge_commit_sha` | Documentation reconciliation following the single-agency owner decision. Retain as merged decision-history provenance. |
| `05db455cbb897c3101cac08acbb2b06af6c9d341` | 1 | Added `docs/architecture/KEY_OS_LEAD_ASSIGNMENT_COMMAND_CONTRACT_DRAFT_v0.1.md` (+370). | PR #28; SHA equals PR `merge_commit_sha` | Draft audited lead-assignment command contract. Retain as historical architecture contract; authority and implementation status must be resolved against current source/manifest. |
| `6d475ae13b0b94e317eb81829d756f3d010c3d12` | 1 | Added `docs/architecture/KEY_OS_ROLE_PERMISSION_RECORD_SCOPE_MATRIX_DRAFT_v0.1.md` (+228). | PR #23; SHA equals PR `merge_commit_sha` | Draft role/permission/record-scope matrix. Retain as historical authorization design input; reconcile against current identity/authorization controls. |

**Slice result:** 10/10 commits inspected; all 10 have PR associations. Seven are one-parent PR merge commits whose SHA exactly matches the PR's `merge_commit_sha`; PR #18 contributes one exact PR-listed source commit and its two-parent merge commit; PR #26 contributes one exact PR-listed strategy commit. PRs #7, #10, #18, #16, #26, #15, #27, #28 and #23 are all closed as merged. This slice includes executable candidate code, SQL migrations and tests under the dated candidate snapshot, plus separate HTML planning artifacts and architecture/strategy documents. It is not documentation-only. No application root was modified by this inventory update, and no deletion/ref rewrite is proposed.

### 13.1H Historical-prefix SHA inventory — early CRM contracts and first Event Core proof merges (10 commits)

This is the next ten commits in chronological order after §13.1G, taken from the oldest page of the application-source baseline history (GET /commits?sha=5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc&per_page=100&page=64). For each SHA, the commit metadata, parent count, changed-file list and commit-to-PR association were checked. Five commits are one-parent GitHub PR merge commits whose SHA exactly matches the PR's merge_commit_sha; the other five have no associated PR. PR commit-list membership was checked separately: the merge SHAs are not listed as ordinary PR commits and must be classified by merge-SHA equality, not by commit-list membership.

| SHA | Parent count | Changed path / observed tree effect | PR association | Classification / disposition |
|---|---:|---|---|---|
| 8360f7a6e763fe0a035267bd87ee66677f695913 | 1 | Updated five documents: docs/architecture/KEY_OS_BACKEND_HOST_SPIKE_REPORT_DRAFT_v0.1.md, KEY_OS_UNIFIED_CRM_CONTRACT_PROPOSAL_v0.1.md, docs/operations/KEY_OS_BUYER_CRM_IMPLEMENTATION_GAP_REPORT_DRAFT_v0.1.md, KEY_OS_BUYER_CRM_LIFECYCLE_CONTRACT_DRAFT_v0.1.md, and KEY_OS_BUYER_OPERATING_PROCESS_DRAFT_v0.1.md. | #17; exact merge_commit_sha match; 27 PR commits | Buyer CRM lifecycle and operating-process contract, aligned to the single-agency boundary. Retain as merged-PR design/provenance; current authority is determined by the later Release Control, Passport and decision records. |
| f6691cd14215e69b02414146b587565541f6a960 | 1 | Updated candidate Event Core task-scope-repository.mjs, PostgreSQL acceptance and task-scope tests; updated source-tree CI workflow; added task-visibility candidate-import/status documents and internal ZIP/checksum artifacts. | #35; exact merge_commit_sha match; 11 PR commits | Owner-approved task visibility enforcement (task assignee OR current lead owner) and candidate PostgreSQL proof. Retain source/tests/workflow and release artifacts as candidate provenance; merge status does not establish current runtime acceptance. |
| d53789706626eafaf34543928cdfb7ee46e4a618 | 1 | Added isolated spikes/postgres-session-resolver/ SQL, resolver/user-loader modules, package files, tests and README; updated source-tree CI workflow. | #36; exact merge_commit_sha match; 10 PR commits | Isolated PostgreSQL opaque-session resolver proof/spike. Retain as research and implementation provenance; it is not the canonical mounted Event Core session runtime merely because it exists in the repository. |
| ba107988725f665166e8e7e63a80a97eaff511e8 | 1 | Updated candidate Event Core authz.mjs, crm-http.mjs, lead-scope-repository.mjs, authorization/HTTP/repository/PostgreSQL tests; updated source-tree CI workflow; added manager-lead-read candidate import/status and internal ZIP/checksum artifacts plus a session-resolver integration test. | #37; exact merge_commit_sha match; 21 PR commits | Manager agency-wide lead-read scope and distinction between authentication dependency outages and invalid sessions. Retain as candidate source/test and provenance; do not infer acceptance or production wiring from the merge. |
| 9d36001144f97771f4373fca348f73e789c5d70a | 1 | Updated candidate Event Core crm-repository.mjs, CRM repository and PostgreSQL acceptance tests; updated source-tree CI workflow; added CRM-audit candidate import/status and internal ZIP/checksum artifacts. | #38; exact merge_commit_sha match; 9 PR commits | Atomic CRM interaction/task/audit write candidate. Retain as source/test and merged-PR provenance; no current test or runtime acceptance is claimed by this inventory pass. |
| 30cbb15833d20178c621bb20904900575424a086 | 1 | Updated docs/architecture/REPOSITORY_STATUS.md. | No PR association | Direct-main documentation update recording CRM audit and relational acceptance as merged. Retain as historical status/provenance; later canonical Catalog and Release Control determine current status. |
| c7622b144672b44b8a72c48562372a2887af5057 | 1 | Updated docs/architecture/KEY_OS_CANONICAL_BACKEND_DECISION_REGISTER_DRAFT_v0.1.md. | No PR association | Direct-main reconciliation of backend decision evidence after CRM proof merges. Retain as historical architecture decision evidence; the current Decision Register and Release Control remain authoritative. |
| 71952dbc9a661fc254716ae16112c0f752cd9fbf | 1 | Updated docs/architecture/KEY_OS_BACKEND_HOST_SPIKE_REPORT_DRAFT_v0.1.md. | No PR association | Direct-main reconciliation of backend-host spike findings against merged candidate proofs. Retain as historical research/provenance; not a competing implementation decision. |
| 1bbbae3124aa9831583a720c2ec72b833fe84af0 | 1 | Updated docs/architecture/KEY_OS_ROLE_PERMISSION_RECORD_SCOPE_MATRIX_DRAFT_v0.1.md. | No PR association | Direct-main update of authorization-matrix implementation evidence. Retain as historical draft/provenance; current action/route evidence and owner-approved decisions supersede stale status claims. |
| 4135b612c99f16a9915048e2922885e6e518f2d9 | 1 | Updated docs/architecture/REPOSITORY_STATUS.md. | No PR association | Direct-main documentation recording task-visibility issue closure evidence. Retain as historical status/provenance; do not treat it as a new implementation or an independent control document. |

**Batch result:** 10/10 SHAs inspected; all have one parent. Five are exact GitHub merge-SHA matches for closed/merged PRs #17, #35, #36, #37 and #38; the other five have no PR association and change documentation only. The five PR merges include buyer-CRM design documents, candidate Event Core source/tests, CI workflow updates, an isolated session-resolver spike and internal evidence archives. This batch is therefore mixed documentation, candidate application source, tests, CI and research—not documentation-only. No files, PRs, branches or refs were deleted or rewritten. No tests, Actions, runtime, database, migrations or deployment were run in this inventory pass.

### 13.1I Historical-prefix SHA inventory — contact identity and Event Core ownership decisions (10 commits)

This is the next ten commits in chronological order after §13.1H, continuing from the oldest application-source-baseline history page into the next page. For each SHA, the commit metadata, one-parent ancestry, changed-file list and commit-to-PR association were checked. One SHA is the exact merge_commit_sha for merged PR #39; six are exact members of merged PR #43's commit list; three have no PR association. PR #43's merge commit is a separate SHA (ea09a46df4c1984426d6d4fdcd8368dd6509b4b8) and is not one of the six ordinary PR commits listed below.

| SHA | Parent count | Changed path / observed tree effect | PR association | Classification / disposition |
|---|---:|---|---|---|
| 571a3abcb7e7dc1df4d7ef6b4e2dc35f3199c4e0 | 1 | Added docs/architecture/KEY_OS_CONTACT_IDENTITY_REVIEW_DESIGN_DRAFT_2026-10-31.md. | No PR association | Direct-main contact identity collision/manual-review workflow design. Retain as historical design input; reconcile its proposal status against current D-08 and later contact-policy evidence. |
| 8018b2d47958037228e7dd3607c40f1f34223461 | 1 | Updated docs/architecture/KEY_OS_CANONICAL_BACKEND_DECISION_REGISTER_DRAFT_v0.1.md. | No PR association | Direct-main documentation linking the contact identity review design into the draft decision register. Retain as provenance; current Decision Register and Release Control determine authority. |
| 43bbf273f027454c01a1899b7d359d5d20c0633c | 1 | Updated docs/architecture/REPOSITORY_STATUS.md. | No PR association | Direct-main repository-status update recording remaining architecture/workflow gates. Retain as historical status provenance, not as a separate active control. |
| 1006e3015b433fd6f868e99bcf500dfba7429f9c | 1 | Updated docs/architecture/KEY_OS_LEAD_ASSIGNMENT_COMMAND_CONTRACT_DRAFT_v0.1.md, KEY_OS_ROLE_PERMISSION_RECORD_SCOPE_MATRIX_DRAFT_v0.1.md, and REPOSITORY_STATUS.md. | #39; exact merge_commit_sha match; 3 PR commits | Merged documentation reconciliation of task visibility against the merged implementation, including assignment contract, role/scope matrix and repository status. Retain as PR #39 provenance; current source and owner decisions supersede stale status claims. |
| 0a693413dd94b3e3608e19f68be409ec682322a9 | 1 | Updated docs/audits/KEY_OS_RUNTIME_BOUNDARY_AUDIT_2026-10-31.md. | #43; exact PR commit-list membership | Records owner approval of Event Core as canonical CRM backend in runtime-boundary evidence. Retain as owner-decision provenance; do not treat the audit as a separate work order. |
| 73f388ea53932ff7236f4fe69da83819692b747e | 1 | Updated docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md. | #43; exact PR commit-list membership | Records owner approval of Event Core CRM backend in the architecture decision register. Retain as governing decision history; later explicit decisions and current Release Control remain authoritative. |
| feb9d103e5efeee30c9479f72091a84cdd153a35 | 1 | Updated docs/audits/KEY_OS_CANONICAL_SOURCE_MAPPING_2026-10-31.md. | #43; exact PR commit-list membership | Aligns source mapping with approved Event Core ownership. Retain as historical source-mapping provenance; current Implementation Catalog and Source Manifest are the live source map. |
| 14763e0b8aa14513e32825964a2817a30ae7a576 | 1 | Updated docs/architecture/REPOSITORY_STATUS.md. | #43; exact PR commit-list membership | Updates repository status with the approved CRM backend decision. Retain as PR #43 historical status evidence; later current-main status documents supersede snapshot wording. |
| 93c3719ff4a0797bb359d70a00179fb9ef8feba0 | 1 | Added docs/security/KEY_OS_IDENTITY_SESSION_TRUSTED_PRINCIPAL_CONTRACT_DRAFT_2026-10-31.md. | #43; exact PR commit-list membership | Provider-neutral identity/session/trusted-principal contract draft. Retain as security design provenance; reconcile with owner-approved D-03/D-04 and current source/acceptance status. |
| 17f5a29b0d257406b065167730b4d1b3aa574543 | 1 | Updated docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md. | #43; exact PR commit-list membership | Links D-03/D-04 to the identity contract. Retain as decision-register provenance; current Decision Register remains the curated authority. |

**Batch result:** 10/10 SHAs inspected; all have one parent and all change documentation only. One is the exact merge SHA for merged PR #39; six are exact commit-list members of merged PR #43; three have no PR association. The batch records contact-identity review design, task-visibility reconciliation, Event Core ownership approval and identity/session contract provenance. All ten are KEEP / historical provenance; none is a deletion candidate. No application source, workflow, branch or ref was changed. No tests, Actions, runtime, browser, database, migrations or deployment were run.

### 13.1J Historical-prefix SHA inventory — single-agency security and identity mapping reconciliation (10 commits)

This is the next ten commits in chronological order after §13.1I, continuing from the application-source-baseline history page 63. All ten SHA values were confirmed as exact members of merged PR #43's commit list (PR #43 reports 134 commits; the ten SHAs were found in the returned commit-list page). The PR merge commit is a separate SHA: ea09a46df4c1984426d6d4fdcd8368dd6509b4b8. Each non-empty commit has one parent and modifies documentation only. The final SHA is an empty commit with zero additions and zero deletions.

| SHA | Parent count | Changed path / observed tree effect | PR association | Classification / disposition |
|---|---:|---|---|---|
| a4215c70d4fbee8963210687a87e11b468c215f3 | 1 | Modified docs/audits/KEY_OS_CANONICAL_SOURCE_MAPPING_2026-10-31.md (3 additions, 3 deletions). | #43; exact PR commit-list membership | Corrects single-agency mapping assumptions in the canonical-source audit. Retain as merged audit provenance; the current Source Manifest and Implementation Catalog remain the live source map. |
| 2c51bdae5ed65adfe064b7b7f7c18f3a4d10723b | 1 | Modified docs/audits/KEY_OS_CANONICAL_SOURCE_MAPPING_2026-10-31.md (3 additions, 3 deletions). | #43; exact PR commit-list membership | Corrects audit finding titles to align with the approved single-agency model. Retain as provenance, not as a separate active policy. |
| d005d00772e5ffc892ab425a91303046303a26c3 | 1 | Modified docs/audits/KEY_OS_CANONICAL_SOURCE_MAPPING_2026-10-31.md (4 additions, 4 deletions). | #43; exact PR commit-list membership | Reframes the security blocker against the approved single-agency scope. Retain as audit evidence; current security decisions and Release Control determine remaining blockers. |
| 45b424639d0e665510c1f217257df56a557c6917 | 1 | Modified docs/audits/KEY_OS_CANONICAL_SOURCE_MAPPING_2026-10-31.md (6 additions, 6 deletions). | #43; exact PR commit-list membership | Documents session-lifecycle and contact-review gaps in the canonical source mapping. Retain as gap-analysis provenance; do not treat the document as proof those gaps are closed. |
| 0a0af266bf238e839d0ffa0bcd16472046707878 | 1 | Modified docs/audits/KEY_OS_CANONICAL_SOURCE_MAPPING_2026-10-31.md (3 additions, 3 deletions). | #43; exact PR commit-list membership | Aligns task mapping with owner-approved handoff rules. Retain as audit provenance; implementation acceptance remains a separate evidence question. |
| 963ced66204ef2c2dd3d0d0054da21463fe6c680 | 1 | Modified docs/audits/KEY_OS_RUNTIME_BOUNDARY_AUDIT_2026-10-31.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Links the runtime-boundary audit to the identity/session contract. Retain as audit traceability; it does not itself implement runtime behavior. |
| df14a0d095e2041255d9fee693e7cd847db5ad48 | 1 | Modified docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Removes a stale task-policy statement from the decision register. Retain as correction provenance; current Decision Register is authoritative. |
| 730958adaf2b2b3744cb0b08812cf1a961e5196b | 1 | Modified docs/audits/KEY_OS_CANONICAL_SOURCE_MAPPING_2026-10-31.md (3 additions, 3 deletions). | #43; exact PR commit-list membership | Corrects identity and audit mapping for a single agency. Retain as audit provenance; current source mapping supersedes the dated snapshot. |
| 55b323848f132f8d70ce4a345aadb5db7e08256c | 1 | Modified docs/audits/KEY_OS_CANONICAL_SOURCE_MAPPING_2026-10-31.md (12 additions, 13 deletions). | #43; exact PR commit-list membership | Replaces obsolete tenant assumptions with approved agency security invariants. Retain as security-model reconciliation evidence; no separate tenant-isolation workstream should be inferred from superseded assumptions. |
| 3cc6de525f7ed6858359e5ab0225942a051519e8 | 1 | Empty commit: zero additions, zero deletions, no changed files. | #43; exact PR commit-list membership | No content change. Retain only as Git/PR history provenance; do not count as a document edit or implementation change. |

**Batch result:** 10/10 SHAs inspected; all are exact commit-list members of merged PR #43. Nine commits change documentation only; one is empty. No application source, tests, workflows, runtime or deployment artifacts were changed in this batch. All nine document edits are KEEP / historical provenance; the empty commit is KEEP / history-only, not a deletion target in this inventory. No tests, Actions, runtime, browser, database, migrations or deployment were run.

### 13.1K Historical-prefix SHA inventory — repository status, runtime boundary and CRM contract reconciliation (10 commits)

This is the next ten commits in chronological order after §13.1J. The first two commits continue the history chain after the empty SHA recorded in §13.1J; the remaining eight continue forward through the same chronological history page. All ten SHA values were confirmed as exact members of merged PR #43's commit list. PR #43's merge commit remains the separate SHA ea09a46df4c1984426d6d4fdcd8368dd6509b4b8. All ten commits have one parent and modify documentation only.

| SHA | Parent count | Changed path / observed tree effect | PR association | Classification / disposition |
|---|---:|---|---|---|
| c342bd6cd17b2df321ae2630b6ad216296826532 | 1 | Modified docs/architecture/REPOSITORY_STATUS.md (6 additions, 6 deletions). | #43; exact PR commit-list membership | Reconciles repository status with the approved backend and identity proposal. Retain as historical status provenance; current Release Control and implementation evidence supersede dated status claims. |
| 91019343e5efb6ed8125d2c1192e3bb721c830b3 | 1 | Modified docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md (6 additions, 2 deletions). | #43; exact PR commit-list membership | Clarifies remaining architecture gates in the decision register. Retain as decision-history evidence; current Decision Register and Release Control govern open/closed state. |
| ee20de76a7e2893acd99b6b555deae58a9181e56 | 1 | Modified docs/audits/KEY_OS_CANONICAL_SOURCE_MAPPING_2026-10-31.md (31 additions, 29 deletions). | #43; exact PR commit-list membership | Reconciles canonical source mapping with the approved single-agency scope. Retain as dated audit provenance; the current Source Manifest and Implementation Catalog are the live source map. |
| 6a67ecc6825463cb501d97cc6b266df2c775c019 | 1 | Modified docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md (4 additions, 4 deletions). | #43; exact PR commit-list membership | Reconciles voice and provider boundaries in architecture decisions. Retain as decision provenance; current approved boundaries take precedence. |
| 9846d92202a8a17ce87647b14d010676674ca661 | 1 | Modified docs/audits/KEY_OS_RUNTIME_BOUNDARY_AUDIT_2026-10-31.md (3 additions, 3 deletions). | #43; exact PR commit-list membership | Corrects runtime-audit implementation sequence. Retain as audit evidence; it does not itself demonstrate that the sequence was executed. |
| d83a45fd6e4aeb53be26679eb8ad5fa5160a3ad9 | 1 | Modified docs/operations/KEY_OS_BUYER_CRM_IMPLEMENTATION_GAP_REPORT_DRAFT_v0.1.md (11 additions, 11 deletions). | #43; exact PR commit-list membership | Reconciles buyer CRM gap report with merged baseline and D-01. Retain as gap-analysis provenance; the report is not runtime acceptance evidence. |
| e227d6072449ef177db96afc329329031b5891fe | 1 | Modified docs/architecture/KEY_OS_CANONICAL_DATA_MODEL_DRAFT_v0.1.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Aligns canonical data-model draft with D-01. Retain as historical design provenance; do not treat a draft as a migration or deployed schema. |
| c37537e94f86df9ab7c9b23f3f84349c3b3854b4 | 1 | Modified docs/operations/KEY_OS_BUYER_CRM_IMPLEMENTATION_GAP_REPORT_DRAFT_v0.1.md (2 additions, 2 deletions). | #43; exact PR commit-list membership | Updates buyer CRM capability matrix against merged PR evidence. Retain as evidence reconciliation; current capability status must be read from the canonical catalog and acceptance records. |
| 90bb0d0d6f7381a16a2f93d606cdbf732663c1e4 | 1 | Modified docs/architecture/KEY_OS_ROLE_PERMISSION_RECORD_SCOPE_MATRIX_DRAFT_v0.1.md (13 additions, 9 deletions). | #43; exact PR commit-list membership | Reconciles D-05 permission matrix with owner decisions. Retain as authorization design provenance; current role/action/route evidence governs actual enforcement. |
| 50b36afa544ab250da255bccfdf16750d8f62196 | 1 | Modified docs/architecture/KEY_OS_LEAD_ASSIGNMENT_COMMAND_CONTRACT_DRAFT_v0.1.md (7 additions, 7 deletions). | #43; exact PR commit-list membership | Aligns assignment command contract with D-01 and identity gates. Retain as command-contract design provenance; merged documentation is not proof of runtime enforcement. |

**Batch result:** 10/10 SHAs inspected; all have one parent, documentation-only changes and exact commit-list membership in merged PR #43. The batch reconciles repository status, architecture gates, source mapping, provider/voice boundaries, runtime sequence, buyer-CRM capability gaps, canonical data model, role/permission scope and lead-assignment command contract. All ten are KEEP / historical provenance; none is a deletion candidate. No application source, tests, workflows, runtime or deployment artifacts were changed. No tests, Actions, runtime, browser, database, migrations or deployment were run.

### 13.1L Historical-prefix SHA inventory — identity provider research and assignment command design (10 commits)

This is the next ten commits in chronological order after §13.1K. All ten have one parent, change documentation only, and are exact commit-list members of merged PR #43. PR #43's merge commit is the separate SHA ea09a46df4c1984426d6d4fdcd8368dd6509b4b8. The PR contains 134 commits across 28 changed files.

| SHA | Parent count | Changed path / observed tree effect | PR association | Classification / disposition |
|---|---:|---|---|---|
| 1a06cb3d7a293a0360177e0a679f8455da76ce18 | 1 | Modified docs/architecture/KEY_OS_ROLE_PERMISSION_RECORD_SCOPE_MATRIX_DRAFT_v0.1.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Distinguishes resolved and open authorization decisions in the D-05 draft matrix. Retain as decision-boundary provenance; the draft does not itself approve every permission. |
| 90e6cc0dcf20b575710d4bf13e9be18588f0dc06 | 1 | Added docs/security/KEY_OS_IDENTITY_PROVIDER_EVALUATION_DRAFT_2026-10-31.md (77 lines). | #43; exact PR commit-list membership | Provider research only; explicitly NOT SELECTED. Compares existing corporate IdP, Yandex Identity Hub, Keycloak, conditional Entra ID and native accounts; sets acceptance criteria and synthetic PoC. Retain as research provenance, not procurement or vendor-selection approval. |
| 7d72407e77dc213bf8d88ce3af4dddeae837df4f | 1 | Modified docs/security/KEY_OS_IDENTITY_SESSION_TRUSTED_PRINCIPAL_CONTRACT_DRAFT_2026-10-31.md (2 additions). | #43; exact PR commit-list membership | Adds provider-research linkage to the provider-neutral identity/session/trusted-principal contract. Retain as security design provenance; the document itself states implementation is pending and D-03/D-04 remain open. |
| 14c003859c81643b4629bd3833d409ec7da386e8 | 1 | Modified docs/architecture/KEY_OS_LEAD_ASSIGNMENT_COMMAND_CONTRACT_DRAFT_v0.1.md (9 additions, 6 deletions). | #43; exact PR commit-list membership | Clarifies canonical assignee field and remaining assignment gates. Retain as command-contract design provenance; not an approved migration or proof of a deployed command. |
| a3ebc29f4129da046d8fa323584837b0addf5525 | 1 | Modified docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Clarifies D-04 trusted-principal decision status. Retain as decision history; current Decision Register governs current state. |
| c66e419e7d101861d51f2b78a371ccc70788474f | 1 | Added docs/architecture/KEY_OS_ASSIGNMENT_CONCURRENCY_VERSIONING_DRAFT_2026-10-31.md (135 lines). | #43; exact PR commit-list membership | Technical proposal for monotonic row versions, transaction locking, manager preview and conflict-safe handoff. Explicitly NOT APPROVED FOR MIGRATION. Retain as technical research; no schema migration or runtime change is authorized by this document. |
| 52f268981b71a3533641905880d3cdd3895e03ab | 1 | Added docs/architecture/KEY_OS_TASK_RECIPIENT_ELIGIBILITY_DRAFT_2026-10-31.md (85 lines). | #43; exact PR commit-list membership | Recipient eligibility policy proposal; Option A (active agents only) is recommended but NOT OWNER-APPROVED. Retain as policy proposal; do not treat it as an enforced or approved rule. |
| dc2711615ff5461982ead822bece8348cde5ae4f | 1 | Modified docs/architecture/REPOSITORY_STATUS.md (2 additions, 2 deletions). | #43; exact PR commit-list membership | Adds index/status linkage for identity and assignment design drafts. Retain as historical status provenance; current Release Control and canonical docs supersede dated status snapshots. |
| 40c385310d09d625b6ea5c413446ea25752abc50 | 1 | Added docs/audits/KEY_OS_EVENT_CORE_ASSIGNMENT_WRITE_INVENTORY_2026-10-31.md (82 lines). | #43; exact PR commit-list membership | Read-only source audit: enumerates 51 Event Core server paths and reviews 41 code/SQL files, including 15 tests; records no current lead/task reassignment command and identifies existing writer paths. Ten support files were path-inventoried but not content-audited. Retain as source-audit provenance, not production/runtime audit or acceptance. |
| 2dc3dfe64747896e2ad161355e76adf4428467fc | 1 | Modified docs/architecture/KEY_OS_ASSIGNMENT_CONCURRENCY_VERSIONING_DRAFT_2026-10-31.md (17 additions, 4 deletions). | #43; exact PR commit-list membership | Refines concurrency/versioning design using the completed writer inventory and lock-order analysis. Retain as technical proposal provenance; no migration approval. |

**Cross-document status cautions:** the identity-provider evaluation is expressly not selected; the trusted-principal contract describes implementation as pending and says D-03/D-04 remain open; the task-recipient Option A is a recommendation only; concurrency/versioning is not approved for migration; and the Event Core writer inventory is a read-only repository snapshot, not production evidence. These distinctions must remain intact when later reconciling the documents with current decision records and implementation evidence.

**Batch result:** 10/10 SHAs inspected; all have one parent, documentation-only changes and exact commit-list membership in merged PR #43. All ten are KEEP / historical research, design, audit or status provenance; none is a deletion candidate. No application source, tests, workflows, runtime or deployment artifacts were changed. No tests, Actions, runtime, browser, database, migrations or deployment were run.

### 13.1M Historical-prefix SHA inventory — assignment writer closure and schema/idempotency proposal (10 commits)

This is the next ten commits in chronological order beginning with the recorded next SHA after §13.1L. All ten have one parent, change documentation only, and are exact commit-list members of merged PR #43. PR #43's merge commit is the separate SHA ea09a46df4c1984426d6d4fdcd8368dd6509b4b8; the PR contains 134 commits across 28 changed files. All ten SHAs were found in the first 100 entries of the PR commit list and individually associated with PR #43 by the commit-to-PR endpoint. None is the PR merge commit.

| SHA | Parent count | Changed path / observed tree effect | PR association | Classification / disposition |
|---|---:|---|---|---|
| 692b9d1db0e6b03fbf4d19f0718e8404c5429f42 | 1 | Modified docs/architecture/KEY_OS_LEAD_ASSIGNMENT_COMMAND_CONTRACT_DRAFT_v0.1.md (8 additions, 6 deletions). | #43; exact PR commit-list membership | Closes the Event Core assignment-writer inventory gap in the contract: the completed 51-file read-only inventory identifies the only inspected application lead insert as omitting both assignee fields, and Migration 004 as the only inspected writer of responsible_user_id (one-time backfill). Keeps legacy responsible_id unchanged, prohibits speculative dual-write, and leaves external/reporting consumers unverified. Retain as assignment-contract and source-audit provenance; no implementation or migration authorization. |
| 6f0b2b37f34916fea77e7f2a2ee378a05748198e | 1 | Modified docs/architecture/REPOSITORY_STATUS.md (3 additions, 3 deletions). | #43; exact PR commit-list membership | Updates repository status after assignment writer audit; clarifies remaining identity, legacy-consumer, assignment/history and acceptance gates. Retain as historical status provenance, subordinate to current Release Control and canonical evidence. |
| 4b1691247b2f7631d55bba42117b21a69244670c | 1 | Modified docs/architecture/KEY_OS_CANONICAL_DATA_MODEL_DRAFT_v0.1.md (14 additions, 14 deletions). | #43; exact PR commit-list membership | Reconciles the draft canonical model with owner-approved D-01 (Event Core sole CRM backend/API/persistence owner; Local Admin client-only) and single-agency boundary; clarifies lead/task assignment history and related model fields. Retain as model-design provenance; the document explicitly remains a draft and does not approve a complete production schema or migration. |
| b938295a3696602344a246846a405c602c2ddafd | 1 | Modified docs/architecture/KEY_OS_CANONICAL_BACKEND_DECISION_REGISTER_DRAFT_v0.1.md (10 additions, 9 deletions). | #43; exact PR commit-list membership | Records D-01 as OWNER-DECIDED and preserves other decision-specific OPEN/PROPOSED states. Historical alternatives remain analysis, not active backend selection. Retain as decision provenance; do not promote unresolved decisions to approved. |
| bd0b1e7504cc8b0f005f0ca8e9fc785e6c84eb03 | 1 | Modified docs/architecture/KEY_OS_SOURCE_TO_CANONICAL_MAPPING_DRAFT_v0.1.md (7 additions, 7 deletions). | #43; exact PR commit-list membership | Aligns source mapping with approved backend ownership and completed assignee writer inventory; documents legacy responsible_id, nullable responsible_user_id, assignment-history gap and unverified external consumers. Retain as source-mapping provenance; mapping is not a migration or external-consumer sign-off. |
| 641e792b9fe070fdbbad007634939ce90be019dc | 1 | Modified docs/architecture/KEY_OS_CRM_AUDIT_CANDIDATE_IMPORT_2026-10-31.md (2 additions, 2 deletions). | #43; exact PR commit-list membership | Corrects candidate-import boundary: D-01 selects Event Core as sole CRM backend, but this does not establish production readiness or authorize deployment; login/session, CSRF/Origin, full permission matrix, task eligibility and handoff remain open. Retain as candidate architecture provenance, not runtime acceptance. |
| 4062ba1a796d932449cba9d0a7a450ff1570f878 | 1 | Modified docs/architecture/KEY_OS_IDENTITY_AND_TENANT_BOUNDARY_DRAFT_v0.1.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Aligns the identity boundary with the owner-approved single-agency model: manager agency-wide lead scope is approved, while admin CRM access remains deny-by-default until action/resource permissions are approved. Retain as security-policy provenance; no blanket admin grant or tenant selector. |
| 952457b4a53ad2999bd5895913d14b958e2675bc | 1 | Added docs/architecture/KEY_OS_ASSIGNMENT_HISTORY_IDEMPOTENCY_SCHEMA_DRAFT_2026-10-31.md (182 lines). | #43; exact PR commit-list membership | Adds a technical schema proposal for command receipts, append-only lead/task assignment history and replay-safe manager assignment/handoff. It records current schema facts and gaps, proposed relations, transactional atomicity and idempotency behavior. Explicit status: TECHNICAL SCHEMA PROPOSAL / NOT APPROVED FOR MIGRATION / INTERNAL_ONLY. Retain as technical design provenance; do not treat proposed tables/triggers or behavioral rules as implemented. |
| 5f43ac09876d5e472db6f16fcafe2f3e6d62a730 | 1 | Modified docs/architecture/KEY_OS_ASSIGNMENT_HISTORY_IDEMPOTENCY_SCHEMA_DRAFT_2026-10-31.md (25 additions, 23 deletions). | #43; exact PR commit-list membership | Refines receipt lifecycle: processing receipt is inserted as the first transactional write; assignment-history rows reference it; it transitions once to completed with a non-null result; trigger rules reject other updates/deletes/truncates; pending receipt remains uncommitted and retry behavior follows unique-constraint serialization. Receipt retention and backup/restore semantics remain OPEN. Retain as schema-proposal refinement, not migration approval or runtime evidence. |
| aa788147b07a36af91b4219b2145f96551f8c586 | 1 | Modified docs/architecture/REPOSITORY_STATUS.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Adds the assignment history/idempotency schema proposal and Event Core write-path audit to the architecture/status index. Retain as historical index provenance; it does not change the proposal's approval state. |

**Cross-document status cautions:** D-01 backend ownership and the single-agency boundary are owner-approved; that does not make the candidate import production-ready or approve a complete schema. The identity provider/session and trusted-principal work remains separately gated. The assignment history/idempotency schema is explicitly NOT APPROVED FOR MIGRATION; receipt retention and disaster-recovery semantics remain OPEN. The Event Core writer inventory is read-only repository evidence, and external/reporting consumers of legacy responsible_id remain unverified. Preserve responsible_id unchanged and do not infer dual-write or retirement approval.

**Batch result:** 10/10 SHAs inspected; all have one parent, documentation-only changes and exact commit-list membership in merged PR #43. All ten are KEEP / historical architecture, source-mapping, decision, status or technical-proposal provenance; none is a deletion candidate. No application source, tests, workflows, runtime or deployment artifacts were changed. No tests, Actions, runtime, browser, database, migrations or deployment were run.

### 13.1N Historical-prefix SHA inventory — audit-scope correction, buyer lifecycle reconciliation and source acceptance record (10 commits)

This is the next ten commits in chronological order after §13.1M, beginning with 9a383d9af0f518f9b8ef1cfdb6c64968bf3844c9. All ten have one parent, change documentation only, and are exact commit-list members of merged PR #43. PR #43's separate merge commit is ea09a46df4c1984426d6d4fdcd8368dd6509b4b8; all ten SHAs are individually returned by the commit-to-PR association endpoint and appear in PR #43's first commit-list page. None is the merge commit.

| SHA | Parent count | Changed path / observed tree effect | PR association | Classification / disposition |
|---|---:|---|---|---|
| 9a383d9af0f518f9b8ef1cfdb6c64968bf3844c9 | 1 | Modified docs/audits/KEY_OS_EVENT_CORE_ASSIGNMENT_WRITE_INVENTORY_2026-10-31.md (2 additions, 2 deletions). | #43; exact PR commit-list membership | Corrects the audit's scope statement: all 51 server paths were enumerated; all 41 code/SQL files (including 15 tests) were content-inspected; the remaining 10 non-code support files were path-inventoried but not content-audited. Retain as audit-integrity provenance; do not describe the 51 paths as 51 content-reviewed files. |
| da282d3bde62f13cbe431bfcd9aef81dd4474c81 | 1 | Modified docs/architecture/KEY_OS_ASSIGNMENT_CONCURRENCY_VERSIONING_DRAFT_2026-10-31.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Aligns the concurrency proposal's evidence statement with the corrected audit scope (51 paths enumerated, 41 code/SQL files content-reviewed, 10 support files not content-audited). Retain as technical-proposal provenance; the document remains NOT APPROVED FOR MIGRATION. |
| f36779dd29be8edaef3966b16f547afb297eea36 | 1 | Modified docs/architecture/KEY_OS_LEAD_ASSIGNMENT_COMMAND_CONTRACT_DRAFT_v0.1.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Corrects the assignment command contract's reference to the source audit and preserves the legacy-field compatibility warning: do not dual-write guessed values, null or remove legacy responsible_id before external/reporting/export consumer checks and rollback design. Retain as draft contract and evidence-scope provenance, not runtime authorization. |
| de96ebe7fb4516171394b8ff58e7432b96f7880c | 1 | Modified docs/architecture/KEY_OS_LEAD_ASSIGNMENT_COMMAND_CONTRACT_DRAFT_v0.1.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Replaces the overbroad claim that all 51 files were inspected with the precise statement: 41 code/SQL files inspected and 51 paths enumerated. Retain as correction history; external consumer verification and non-destructive migration/rollback remain prerequisites before legacy-field retirement. |
| bfed0d433335c1efa38d4aacb3e55999bfa4401c | 1 | Modified docs/architecture/REPOSITORY_STATUS.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Updates Issue #34 status with the precise audit scope and keeps manager assignment/handoff, row-version, recipient, identity/session/CSRF, permission, audit and idempotency gates open. Retain as historical status provenance; current Release Control and specialist evidence govern. |
| 869f65de5122b35de24851bf87c6d53029e4bdff | 1 | Modified docs/operations/KEY_OS_BUYER_CRM_LIFECYCLE_CONTRACT_DRAFT_v0.1.md (13 additions, 15 deletions). | #43; exact PR commit-list membership | Reconciles task visibility/shared-contact scope with implementation evidence from PRs #35/#37, while explicitly leaving manager handoff and general delegation unimplemented; updates unresolved D-03–D-10 gates and approved D-01/D-02 boundary. The current file now labels itself HISTORICAL DRAFT / SUPERSEDED for lifecycle and exchange policy (2026-12-14), with current lifecycle and manager-only exchange rules moved to newer canonical documents. Retain as historical decision and implementation-boundary provenance; do not use its old exchange-claim language as current policy. |
| 5909f9c0f269ff31de0d43905a7c4d5dc64fa823 | 1 | Modified docs/architecture/KEY_OS_CANONICAL_DATA_MODEL_DRAFT_v0.1.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Corrects decision-state wording: D-01 (Event Core sole CRM backend/write owner) and single-agency boundary are OWNER-DECIDED; D-03 OPEN, D-04 PROPOSED, D-05 partially decided; full canonical schema and production gates remain DRAFT/OPEN. Retain as decision-status provenance; merged source/CI does not equal production approval. |
| 8c190caba23a1f3a3e57cf41f62f4085b8b7d679 | 1 | Modified docs/architecture/REPOSITORY_STATUS.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Clarifies that the Event Core code/SQL write-path inventory is complete while external BI/reporting/export consumers of legacy responsible_id remain unverified; trusted identity/session, permissions, audit controls and release gates remain open. Retain as historical status provenance; it prevents conflating internal source review with external compatibility verification. |
| d682b124a3acbcfacf219a522199deb24c89294f | 1 | Modified docs/operations/KEY_OS_BUYER_OPERATING_PROCESS_DRAFT_v0.1.md (5 additions, 3 deletions). | #43; exact PR commit-list membership | Records an intermediate operating-process revision: manager-controlled reassignment with individually selected open-task recipients, mandatory nonblank reassignment reason, optional initial-assignment reason, same-agent no-op and atomic lead/task handoff. This revision also temporarily described an agent-claimable inactive exchange; the current main document has since been corrected to manager-only exchange, with agents unable to browse or self-claim. Retain as process-rule evolution provenance; the superseded claim rule is not current policy. |
| ae688caa50a0703521b917eabd831cc0d3147c9b | 1 | Modified docs/architecture/REPOSITORY_STATUS.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Adds a record that PR #43's workflow ran at head 8c190caba23a1f3a3e57cf41f62f4085b8b7d679 and completed SUCCESS with 4/4 jobs, alongside the earlier PR #35/#38 PostgreSQL acceptance record. Retain as historical acceptance-record provenance only. This inventory pass did not inspect or run Actions and does not extend that result to later commits or current runtime acceptance. |

**Cross-document status cautions:** the corrected assignment audit covers 51 enumerated paths but only 41 content-reviewed code/SQL files; its 10 support files were not content-audited. The assignment command and concurrency/versioning documents remain drafts, and legacy responsible_id cannot be retired until external/reporting/export consumers and rollback are checked. The 2026-10-31 buyer lifecycle contract is explicitly superseded for current lifecycle/exchange policy; the intermediate agent-claimable exchange wording in the buyer operating process revision is superseded by the current manager-only rule. Task visibility/shared-contact acceptance recorded for PR #35/#37 and the PR #43 workflow result do not prove manager assignment/handoff, complete permission policy, production readiness or acceptance of later source revisions.

**Batch result:** 10/10 SHAs inspected; all have one parent, documentation-only changes and exact commit-list membership in merged PR #43. All ten are KEEP as audit correction, architecture/command-contract, business-rule evolution, decision-state or historical acceptance provenance; none is a deletion candidate. No application source, tests, workflows, runtime or deployment artifacts were changed. No tests, Actions, runtime, browser, database, migrations or deployment were run in this pass.

### 13.1O Historical-prefix SHA inventory — PR #43 CI evidence, concurrency lock-order corrections and documentation cleanup (10 commits)

This is the next ten commits in chronological order after §13.1N, beginning with 08e3c9f0e85aed49dc02ce61dc287966842222a3. All ten have one parent, change documentation only, and are exact commit-list members of merged PR #43. Each SHA is individually associated with PR #43 by the commit-to-PR endpoint and appears in PR #43's first 100-commit page. PR #43 metadata: 134 commits, 28 changed files, merged 2026-12-13; its distinct merge commit is ea09a46df4c1984426d6d4fdcd8368dd6509b4b8. None of these ten is the merge commit.

| SHA | Parent count | Changed path / observed tree effect | PR association | Classification / disposition |
|---|---:|---|---|---|
| 08e3c9f0e85aed49dc02ce61dc287966842222a3 | 1 | Modified docs/architecture/KEY_OS_CANONICAL_DATA_MODEL_DRAFT_v0.1.md (2 additions, 1 deletion). | #43; exact PR commit-list membership | Adds the recorded PR #43 full source-tree workflow result: run #41216335331 on then-current PR head 8c190caba23a1f3a3e57cf41f62f4085b8b7d679, SUCCESS 4/4 jobs. Clarifies that this verifies the candidate source and disposable PostgreSQL acceptance in the context of the documentation PR, not proposed migrations or production readiness. Retain as historical CI-evidence provenance; the run/result is recorded in repository documentation and was not independently rerun or queried in this inventory pass. |
| 840a6b9cd0591f87722bbdb2fea184f403b8f613 | 1 | Modified docs/architecture/KEY_OS_LEAD_ASSIGNMENT_COMMAND_CONTRACT_DRAFT_v0.1.md (16 additions, 13 deletions). | #43; exact PR commit-list membership | Strengthens the proposed manager reassign command with expected lead row_version, exact open-task set and per-task row_version; rejects updated_at as a reliable concurrency token; requires deterministic actor/receipt/lead/task/recipient lock order, authorization revalidation before replay result disclosure, and no partial writes on stale state. It explicitly says the lead row_version does not exist until a separately reviewed migration is approved. Retain as command-contract/concurrency provenance; not an implemented command, schema or migration approval. |
| 2e76c4dc6dee484861483a853b19621d18496888 | 1 | Modified docs/architecture/KEY_OS_ASSIGNMENT_CONCURRENCY_VERSIONING_DRAFT_2026-10-31.md (6 additions, 6 deletions). | #43; exact PR commit-list membership | Corrects transaction and lock order: lock and revalidate trusted actor first, then acquire/insert idempotency receipt, then lead/tasks/recipients; hold actor lock through commit. A completed replay result is returned only after current authorization is revalidated; deactivated actors or revoked capabilities cannot retrieve it. Retain as technical proposal refinement; status remains NOT APPROVED FOR MIGRATION. |
| fcf6b2c53c11a5409569f962bf160b568cb0c075 | 1 | Modified docs/architecture/KEY_OS_ASSIGNMENT_HISTORY_IDEMPOTENCY_SCHEMA_DRAFT_2026-10-31.md (16 additions, 16 deletions). | #43; exact PR commit-list membership | Aligns receipt insertion with actor-first lock/revalidation and tightens history reason check: initial assignment may have NULL/blank reason; reassignment requires non-empty reason. Refines transaction/replay protocol and lock order. Retain as schema-proposal provenance only; explicitly NOT APPROVED FOR MIGRATION. |
| 37d2dd0ac8e2e279fffab6527193e9f2a8e819ac | 1 | Modified docs/architecture/KEY_OS_ROLE_PERMISSION_RECORD_SCOPE_MATRIX_DRAFT_v0.1.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Corrects a section heading number from 8 to 11; no substantive policy change. Retain as documentation-maintenance provenance; no deletion because it is part of the reviewed PR history. |
| 59632984dc3f8a513b4a71a9d6897447bc32d400 | 1 | Modified docs/operations/KEY_OS_BUYER_OPERATING_PROCESS_DRAFT_v0.1.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Corrects a section heading number from 10 to 13; no substantive process change. Retain as documentation-maintenance provenance. Current process rules must be taken from the reconciled current document, not inferred from this numbering-only commit. |
| b2c2cdb4825c88d2e1ee0eeebfd1457583d47ac6 | 1 | Modified docs/architecture/REPOSITORY_STATUS.md (3 additions, 3 deletions). | #43; exact PR commit-list membership | Narrows the canonical source-tree CI trigger description to candidate/release/session-resolver/workflow paths plus an explicit allowlist of candidate-import/audit documents; explicitly says this is not a general CI for arbitrary Markdown. Updates Issue #32 acceptance wording with PR #43 run evidence. Retain as historical CI-scope/status provenance. Do not infer that every documentation edit triggers CI or that a successful workflow means assignment/handoff is implemented. |
| 8e17baecd025ab102afb58cfd3065b78d2f18d9a | 1 | Modified docs/architecture/REPOSITORY_STATUS.md (2 additions, 2 deletions). | #43; exact PR commit-list membership | Updates the PR #43 CI record to head 840a6b9cd0591f87722bbdb2fea184f403b8f613 and run #41217277348, recorded SUCCESS 4/4 jobs; notes earlier successful PR-head runs #41216335331 and #41216453041. Clarifies subsequent documentation-only edits do not change source tree, SQL, migrations or workflow. Retain as historical acceptance evidence; not an independently re-run result in this pass. |
| 48e95fe83a32bc6cfed252758f1c7c5a1ec99d1e | 1 | Modified docs/architecture/REPOSITORY_STATUS.md (1 addition, 1 deletion). | #43; exact PR commit-list membership | Corrects the post-CI documentation-commit count in the PR #43 status narrative from three to four. Retain as status-history provenance; no source or CI configuration change. |
| 757b62a5732ea3fb5fd6dcead1dbdfcbbc1214c0 | 1 | Modified docs/architecture/REPOSITORY_STATUS.md (2 additions, 2 deletions). | #43; exact PR commit-list membership | Removes the brittle exact count of later documentation-only commits and replaces it with a general statement that subsequent commits contain section-numbering and CI-status wording corrections. Retain as documentation-maintenance provenance; no source, SQL, migration or workflow change. |

**Cross-document status cautions:** PR #43's recorded 4/4 workflow results are source-tree/disposable-PostgreSQL acceptance evidence at the named PR heads, not production acceptance, and this pass did not run or independently query Actions. The workflow path filter is an explicit allowlist, not a generic Markdown trigger. Issue #32's shared-contact/task-visibility slice is separately implemented and accepted; Issue #34 manager lead assignment/handoff remains separate and unimplemented. The assignment command, row_version concurrency model and history/idempotency schema remain drafts/proposals and are NOT APPROVED FOR MIGRATION. The role/scope matrix remains DRAFT / NOT APPROVED / INTERNAL_ONLY even though it records some owner-decided boundaries; it does not grant runtime permissions. The buyer operating process is current process design, but does not authorize implementation or production release.

**Batch result:** 10/10 SHAs inspected; all have one parent, documentation-only changes and exact commit-list membership in merged PR #43. All ten are KEEP as CI-evidence, technical design, policy-documentation or status-maintenance provenance; none is a deletion candidate. No application source, tests, workflows, runtime or deployment artifacts were changed. No tests, Actions, runtime, browser, database, migrations or deployment were run in this pass.

### 13.2 Live open-PR refs and comparisons

All 233 branch refs and all 199 PR records were re-read from GitHub. The 13 open PRs remain Draft. The comparison rows below are the last verified snapshot against main `9710b3177aea`; current main has since advanced documentation-only to `c83e113ce1c2`. Refresh all 13 comparisons before any branch operation. Comparisons must use live branch ref SHAs for both base and head, not stale base.sha values cached in PR metadata.

| PR | Current base ref (SHA) | Current head ref (SHA) | Ahead / behind | Disposition |
|---:|---|---|---:|---|
| #180 | main (9710b3177aea) | fix/sparse-migration-version-ledger (6663555eb02e) | 6 / 306 | Diverged; keep parked. |
| #181 | fix/sparse-migration-version-ledger (6663555eb02e) | feat/calendar-showing-migrations-028-032 (aafa7f2de07f) | 25 / 0 | Stacked candidate; deferred. |
| #182 | feat/calendar-showing-migrations-028-032 (aafa7f2de07f) | feat/calendar-showing-runtime-http (937e85d625ec) | 10 / 0 | Stacked candidate; deferred. |
| #183 | feat/calendar-showing-runtime-http (937e85d625ec) | feat/calendar-showing-local-admin-bff (f1615e1fb336) | 7 / 0 | Stacked candidate; deferred. |
| #184 | feat/calendar-showing-local-admin-bff (f1615e1fb336) | feat/calendar-showing-local-admin-ui (d8064c432c20) | 32 / 0 | Stacked candidate; deferred. |
| #186 | feat/calendar-showing-local-admin-ui (d8064c432c20) | feat/shortlist-to-showing-handoff (9301f89eef35) | 5 / 0 | Stacked candidate; deferred. |
| #187 | feat/shortlist-to-showing-handoff (9301f89eef35) | feat/showing-feedback-runtime-http-ui (46ac0477d9e0) | 67 / 0 | Stacked candidate; deferred. |
| #192 | main (9710b3177aea) | fix/buyer-matching-shortlist-inventory-eligibility-2026-12-14 (3cf3d645c374) | 5 / 306 | Diverged; keep parked. |
| #196 | feat/showing-feedback-runtime-http-ui (46ac0477d9e0) | integrate/showing-event-feedback-and-property-reactions-2026-12-14 (22bb434f4048) | 12 / 64 | Diverged/dirty; preserve and reconcile before review. |
| #201 | feat/showing-feedback-runtime-http-ui (46ac0477d9e0) | prep/ap01-calendar-migration-029-2026-12-14 (ccc5b8038841) | 4 / 0 | Stacked candidate; deferred. |
| #202 | prep/ap01-calendar-migration-029-2026-12-14 (ccc5b8038841) | prep/ap01-attachment-migration-028-2026-12-14 (1a9a4b2ff7e6) | 5 / 0 | Stacked candidate; deferred. |
| #204 | prep/ap01-attachment-migration-028-2026-12-14 (1a9a4b2ff7e6) | fix/ap01-defer-calendar-chain-until-028-029-ready-2026-12-14 (c7ff22afe283) | 63 / 0 | Stacked candidate; deferred. |
| #209 | main (9710b3177aea) | fix/rc03-lead-read-action-enforcement-v2-2026-12-14 (39092d3fe46b) | 9 / 72 | Diverged; keep parked. |

Four PR base SHAs in GitHub PR metadata are stale relative to their current base refs: #180, #192 and #209 still record older main SHAs; #196 records 5f0a11e79823 while its base branch is now 46ac0477d9e0. All 13 head refs match their current PR head SHAs. No base/head ref was modified.

### 13.3 Safety boundary

No application source, workflow, SQL migration or test file was changed in this reconciliation. No PR was merged or closed, no branch was deleted or rewritten, and no tests, CI workflows, database operations, migrations or deployment were run. The product remains INTERNAL_ONLY / NOT_RELEASE_READY.
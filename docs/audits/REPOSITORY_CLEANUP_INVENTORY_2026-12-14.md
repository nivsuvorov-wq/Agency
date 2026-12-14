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

- Current main history: **6,633 reachable commits** (GitHub commits API pagination: 66 full pages × 100 plus 33 on page 67).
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
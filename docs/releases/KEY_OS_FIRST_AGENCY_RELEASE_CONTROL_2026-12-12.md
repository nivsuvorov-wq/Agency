# KEY OS — Release Control

**Control version:** 2026-12-15  
**Repository:** `nivsuvorov-wq/Agency`  
**Repository visibility:** `PUBLIC`  
**Product status:** `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`  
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

**Repository-stabilization inventory snapshot**
**Inventory snapshot main:** `d8dc9f046cadc7d5aaf95fe93c70063ba01c6e19`; PR #207 is excluded from these snapshot counts.
- 915 tracked files: 250 docs, 559 candidate files, 465 Event Core files, 74 Local Admin files, 100 Event Core SQL files, 4 root `src/` files, 29 archive files and 13 ZIP files. Recursive Git tree was complete (`truncated=false`).
- 233 branch refs at the live 2026-12-14 reconciliation; all refs were enumerated across four pages, with no pagination remainder.
- 199 PR records: 13 open (all Draft), 139 merged and 47 closed without merge. The 3 post-snapshot PRs are #207 (closed unmerged), #208 (merged) and #209 (open Draft). **Freshness warning (2026-12-15):** these ref/PR totals and the base/head comparisons are the 2026-12-14 snapshot; they were not re-enumerated during §13.1AV. Refresh all branch refs and PR records before any branch or PR action.

**Completed**
- PR #188 — repository cleanup merged at `45cb8ea2639e42c8d0ec49cba8e3808c3ca2a6a8`. README, AGENTS, docs index, Working Agreement, archive index, implementation catalog, source manifest and inventories now follow one control structure.
- PR #188 removed four exact-blob duplicates; each canonical copy remains. No nonduplicate archive, spike, workflow, test or candidate source was removed.
- PR #189 — architecture evidence and post-cleanup inventory reconciliation merged at `374fd99797cc529fe2400143d2f97049061972bf`.
- PR #190 — 49-check acceptance matrix and its documentation-index entry merged at `5faf0c6eaf1a538b3873d0b27e678592b0fd80e5`.
- PR #205 — final repository-control and inventory reconciliation merged at `3d6d360215804f553adcf8559eb8f2dd3d80764e`.
- PR #206 — current-main RC-0.3 route/action evidence reconciliation merged at `d8dc9f046cadc7d5aaf95fe93c70063ba01c6e19`; this is static source evidence only, not runtime acceptance.
- The architecture audit and acceptance matrix are explicitly REFERENCE ONLY / NOT EXECUTED. They do not create a second work plan or authorize tests, migrations, deployment or feature work.
- The supporting branch/cleanup inventories retain the original 231-ref / 196-PR snapshot and now have a live delta: +2 refs (#207 and #209; #208 reused an existing branch), +3 PR records. Current totals are 233 refs and 199 PRs. All 13 open PRs have a disposition in this control. Closed-unmerged and unassociated branches retain provenance/review classifications.
- No branch refs were deleted. The current GitHub connection exposes branch listing and ref updates but no branch-delete operation. Branch retirement is therefore an explicit BLOCKED cleanup subtask, not a completed action. The existing inventory identifies 128 exact merged-PR-head refs as technical deletion candidates, 22 backup refs whose tips are reachable from main, and additional behind-only refs; do not bulk-delete closed-unmerged or divergent work.

**Live branch-retirement control — 2026-12-14**

The complete live branch listing returned **233 unique refs over four pages**. The two refs added after the 231-ref inventory are:
- `fix/rc03-lead-read-action-enforcement-2026-12-14` — closed-unmerged PR #207; 24 commits ahead / 18 behind main; preserve until its unique commits are confirmed represented by #209.
- `fix/rc03-lead-read-action-enforcement-v2-2026-12-14` — PR #209 remains OPEN / DRAFT on the same branch. It contains named-action gates plus task-list, Buyer Matching, suggestion and catalogue read-response minimization; it also implements the existing catalogue `listPage()` / `count()` contracts and project-name search. The PR was reopened on the same branch after temporary base-ref resets; no replacement PR was created. Exact live head/base SHAs, ahead/behind counts and mergeability are taken from PR #209 metadata rather than frozen in this control. Previous candidate heads `d9edf0247d05f1f79822bf0a12ea4eb234321858`, `c5216ab222e6e37b57290ad1505e49d3c87032fc`, `1553a4a4957debf7cd1fdac6bbb0de6ad538dac5`, `7156b9a436b9495c110a7bcbc79ec87fc9cc0975` and pre-sync lineage `4fde20505a3b763a520dc8e7acd64f4538d21825` remain provenance.

The 22 `backup/*` refs, 15 divergent unassociated branches and four behind-only/history refs retain their existing semantic classifications in `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md` and `docs/audits/UNASSOCIATED_BRANCH_SEMANTIC_REVIEW_2026-12-14.md`. These are provenance evidence, not work queues.

**Working rule from now on:** only `main` and branches named as heads/bases of currently open PRs are active development refs. Every other branch is read-only provenance; do not start work from it or create a replacement branch from it. Before creating any branch/PR, search the current Release Control, open PR map and existing branch inventory for the same scope. If an old branch contains unique code, recover that exact commit/change into the one canonical candidate; do not recreate it from memory.

**Retirement blocker:** the connected GitHub toolset currently has no branch-delete operation. No branch deletion can be executed from this session. This does not justify leaving branch state ambiguous: candidates are classified above, but physical retirement remains BLOCKED until a safe deletion capability is available. Do not use force ref updates as a substitute for deletion.

**Remaining candidate work — not part of repository cleanup**
- PR #207 is closed unmerged and superseded by PR #209; its branch remains preserved pending final unique-commit check. PR #209 is the current Draft RC-0.3 candidate: named-action enforcement for lead list/detail, Buyer Matching read and Event Core-only contact detail; task, Buyer Matching and catalogue read-response minimization. Live compare on 2026-12-14: `main...39092d3fe46b01df102567e5f7e288f722eb6015` = 9 ahead / 7 behind (diverged); PR base SHA `97e1389072b29b454dd03606bc438c1714fdd5f4`. Tests are authored, NOT_RUN; keep Draft.
- PR #192 is the single Buyer Matching hardening candidate. Live compare on 2026-12-14: `main...3cf3d645c3740c1e82610371075d03fb690b0284` = 5 ahead / 241 behind (diverged); PR base SHA `bc3a40db8b4572a26bc199c6ab3586837301e5d8`. Keep Draft; no merge. It shares three files with #209 (`buyer-matching-repository.mjs`, `buyer-matching-repository.test.mjs`, `crm-http.test.mjs`), but inspected patch hunks have distinct scopes: #209 read projections/named lead-read gates; #192 locked catalogue eligibility and unassigned-lead/unsupported-role coverage. Preserve both; reconcile on a common current-main base before either can be considered independently.
- PR #180 is the sparse migration-ledger foundation candidate. Live compare: 6 ahead / 236 behind `main`; GitHub reports not mergeable. Keep Draft and parked behind Gate 0. Do not merge until the migration inventory/acceptance gate authorizes it.
- PR #196 is a distinct event-level feedback/next-task candidate and remains DIRTY (12 ahead / 64 behind its current base #187). Preserve its unique work; do not force-push, close or merge. It is not part of the active calendar stack.
- PRs #181–#187 and #201–#204 form one dependent calendar/showing/attachment stack. Live base/head compares are exact (0 behind each immediate base): #181 25 ahead, #182 10, #183 7, #184 32, #186 5, #187 67, #201 4, #202 5, #204 63. Keep all Draft; do not merge intermediate states independently. #204 keeps all AP-01 migrations deferred and the active manifest at 001–025.
- The current open set is 13 PRs, all Draft: #180–#184, #186–#187, #192, #196, #201–#202, #204 and #209. Exact live head/base refs and comparison results are maintained in the branch inventory; this is a status snapshot, not authorization to merge.

**Repository stabilization exit criteria — satisfied**
1. Every open PR has an explicit disposition, dependency and live base/head relationship; superseded PRs are closed and unique work is preserved.
2. README, AGENTS, docs index, Working Agreement, implementation catalog and source manifest point to this Release Control and retain a clearly identified source baseline.
3. The supporting inventory reconciles all 233 live refs and 199 PR records; every retained unmerged/divergent branch has a documented preserve/review reason. Safe branch-ref retirement remains BLOCKED until a delete operation is available and exact candidate SHAs are reconfirmed.
4. Four exact duplicate removals are present in `main`; canonical source, nonduplicate archives, tests, spikes and workflows are preserved.
5. No tests, CI, database, migration, runtime or browser acceptance is claimed unless actually executed on the exact candidate SHA.

### Gate 0

| Item | Status | Current truth / exit condition |
|---|---|---|
| RC-0.1 — source baseline | `RECORDED / REFRESH ON TRIGGER` | Historical baseline and source reconciliation are recorded. Do not repeat a repository-wide audit. Reopen only for a concrete main-source change, contradiction or failed acceptance. |
| **RC-0.2 — evidence register** | **`DONE_SOURCE / RECONCILED`** | All 18 canonical capability IDs now have exact current-main source paths, source/wiring state, live PR disposition or explicit no-PR mapping, acceptance scope/check IDs, NOT_RUN/NOT_ACCEPTED state and unresolved blocker. Catalog, Manifest and Acceptance Matrix crosswalks are aligned. No test execution. |
| **RC-0.3 — route, role and action contract** | **`DEFERRED BY OWNER`** | Authorization matrix and multiple UI → BFF → Event Core traces exist. Full canonical route/caller/role/record/field/action reconciliation is not closed. See §4. |
| RC-0.4 — owner/product decisions | `DEFERRED; reconcile only after project-wide source-of-truth synchronization` | Reconcile existing owner decisions into one canonical decision state. Do not ask the owner to decide something already explicitly decided. |
| RC-0.5 — migration and runtime inventories | `DEFERRED; no execution or inventory expansion during synchronization` | Read-only inventories only, after RC-0.3/0.4. No runner implementation or migration activation. |

**Repository stabilization is DONE_SOURCE for its original bounded checkpoint; it did not complete per-document, per-commit, per-PR or per-branch semantic disposition. SYNC-0 is DONE_SOURCE. RC-0.2 is DONE_SOURCE. RC-0.3 remains DEFERRED BY OWNER. The owner-directed repository-wide inventory completion workstream is ACTIVE outside the RC gate sequence; it is documentation/provenance-only and does not reactivate RC-0.3 or advance RC-0.4/0.5. Gate 0 remains incomplete; no feature development or acceptance execution is authorized.**

### Product and acceptance truth

- PR #178 Buyer Matching is merged. Do not reimplement it as a separate feature. Its remaining gaps are acceptance/evidence, not a duplicate implementation.
- PR #187 is open, Draft and unmerged. Its showing-feedback changes are parked, source-only and untested. They are not release acceptance or permission to continue that feature.
- PR #204 is open, Draft and unmerged. Migration preparation is parked; it does not authorize activation of deferred migrations.
- Other open Draft PRs are candidates, not accepted capabilities. No PR is considered delivered until its exact change is merged into `main` and its acceptance boundary is recorded.
- Test sources that were not executed remain `AUTHORED_NOT_RUN`. No test, runtime, browser, PostgreSQL, migration, deployment or CI pass may be inferred from source inspection.
- Current CRM protected surface remains unavailable for operational use pending the release/security gates. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; public repository visibility does not authorize operational or production use.

## 3. Single ordered backlog

Only the first eligible item in the RC gate sequence may become active. At most one workstream is ACTIVE. The owner-directed repository-wide inventory completion in §3C is the current documentation/provenance workstream outside that gate sequence; it does not activate a deferred RC item or create a parallel feature queue.

| Order | Item | Status | Exit condition |
|---:|---|---|---|
| 0 | SYNC-0 — project-wide source-of-truth synchronization | DONE_SOURCE | Canonical document roles, source baseline vs inventory snapshot, all 18 capability IDs, architecture flow, acceptance boundary, PR provenance and owner-decision status are reconciled in existing artifacts. |
| 0A | **Owner-directed repository-wide inventory completion** | **ACTIVE** | Assign explicit purpose/disposition to every current document, all main-history commits, all 199 PRs and all 233 branch refs; reconcile current tree with historical PR/branch content. Documentation/provenance only; no RC gate activation. |
| 1 | **RC-0.2 — reconcile release evidence register** | **DONE_SOURCE** | All 18 capability IDs have traceable source/wiring evidence, relevant PR disposition or explicit no-PR mapping, acceptance scope/status, exact source paths and explicit blockers in existing Catalog/Manifest/Matrix. |
| 2 | RC-0.3 — route, role and action contract | DEFERRED BY OWNER | RC-0.2 is closed. Resume only on a separate explicit owner instruction; existing 17-caller crosswalk and PR candidates are preserved. |
| 3 | RC-0.4 — reconcile owner/product decisions | DEFERRED | Reconcile existing owner decisions; do not ask duplicate questions. |
| 4 | RC-0.5 — migration and runtime inventories | DEFERRED | Read-only inventories only when selected; no runner implementation or migration activation. |
| 5 | Gate 0 exit review | BLOCKED | Scope, evidence, decisions and operational blockers agree; owner confirms Gate 0 exit. |
| 6 | Gate 1 — secure and operable foundation | NOT AUTHORIZED | Authentication/session, authorization, migration process, runtime operations and in-scope attachment handling accepted. |
| 7 | Gate 2 — daily CRM operations | NOT AUTHORIZED | Lead/contact lifecycle, tasks, interactions, calendar and core workspaces accepted end-to-end. |
| 8 | Gate 3 — property and buyer journey | NOT AUTHORIZED | Catalogue, matching, shortlist, showing/feedback, developer-confirmed booking and deal milestones accepted. |
| 9 | Gate 4 — management and finance | NOT AUTHORIZED | One reconciled financial source of truth and defined, scoped management metrics. |
| 10 | Gate 5 — pilot and release | NOT AUTHORIZED | Agent/manager pilot, security, recovery, operational runbooks and owner release decision on one exact candidate. |

## 3A. Completed SYNC-0 checkpoint

| Field | Record |
|---|---|
| Item / state | SYNC-0 — DONE_SOURCE |
| Outcome | Existing canonical documents now share one authority model: Release Control owns work order; Implementation Catalog owns human-readable capability/source/wiring state; Source Manifest mirrors its 18 stable capability IDs; End-to-end Audit maps the buyer-to-commission flow; Acceptance Matrix records the limited Gate A acceptance scope and NOT RUN state; Repository Inventory owns repository/PR/branch provenance; INDEX is curated navigation. |
| Reconciliations | Application-source baseline `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc` is distinct from repository inventory snapshot `d8dc9f046cadc7d5aaf95fe93c70063ba01c6e19`. Superseded readiness control and donor/Twenty roadmaps are marked historical/reference-only. Owner-approved decisions are distinguished from open/partial decisions. RC-0.3 route matrix and authorization inventory are evidence-only while RC-0.3 is deferred. |
| Changes | Catalog stable IDs commit `80353efe9504f5359f6ccf2b63b57666cbfe4d78`; Manifest capability linkage commit `356835d6699ecaeea534905b11d5db08a2819770`; Acceptance Matrix scope linkage commit `1f76cf0ca6f5a31b95518030017e12e08efc6d75`; historical controls and supporting evidence annotated in commits recorded in repository history. |
| Verification | Positions 271–340 were enumerated in order from Compare API pages 3–34; each batch contains ten consecutive single-parent commits. Read-back confirmed current-main `crm-notification-repository.mjs` contains `first_response_sla` and showing follow-up projections; current-main `crm-calendar-event-repository.mjs` contains showing/property-link source; migrations 054 and 055 remain deferred and are not in the active migration tree. Current main after the inventory update is `7f0c592ef8d5b35c8b1d854da11b118694c87807`. No tests, Actions, runtime, browser, database, migrations or deployment were executed. |
| Remaining work | The 6,342-commit application-source-baseline prefix is not yet fully classified. The next unclassified chronological SHA is `cf8c0135f7ea15c5afa53f5b159a7a004b7872f5` (subject: “ci(auth): remove temporary lockfile bootstrap workflow”). Sequential oldest-prefix batches now include §§13.1E–AJ; §13.1D remains a separate later batch. Existing document, PR and branch inventories remain in progress; physical branch deletion is blocked and unauthorized. |

## 3B. Completed RC-0.2 checkpoint

| Field | Record |
|---|---|
| Item / state | RC-0.2 — DONE_SOURCE / RECONCILED (2026-12-14) |
| Outcome | All 18 canonical capability IDs are cross-linked between the human-readable Implementation Catalog and machine-readable Source Manifest. Each row has current source paths, source/wiring state, PR disposition or explicit no-PR mapping, acceptance scope/check IDs, NOT_RUN/NOT_ACCEPTED state and a concrete blocker. |
| Source verification | Current-main recursive Git tree at `b31b4418155d01096b4ea142114a97d3c2a84a4c` was complete (`truncated=false`); every exact file path listed under all 18 Manifest capability `source_paths` was present. No runtime or tests were executed. |
| PR verification | Live PR metadata checked for #151, #175, #178, #180–#184, #186–#187, #192, #196, #201–#204 and #209. #175/#178 MERGED; #151 CLOSED_UNMERGED historical; #180–#184/#186–#187/#192/#201–#204/#209 OPEN/DRAFT; #196 OPEN/DRAFT and DIRTY. #180 is the sparse migration-ledger prerequisite; #196 is separate event-level feedback work, not the calendar stack. |
| Acceptance mapping | Gate A has 49 authored checks, all NOT RUN. Primary mappings: auth/session A-05–A-13/A-44/A-49; CRM A-14–A-18/A-23–A-27/A-45/A-47; manual intake A-19–A-22/A-28/A-45; catalogue A-29–A-34; Buyer Matching A-35–A-43/A-46/A-48. A-42/A-43 only test the fail-closed calendar dependency; A-34 only tests demo-backend isolation for Local Admin. Other capability IDs are outside Gate A and remain NOT_ACCEPTED/NOT_RUN. |
| Document commits | Implementation Catalog `6ceb1c867fc7f20090b2640e535bce5b94ca0a21`; Source Manifest `04e831b45e3249a03632a42227c8b373988e17b6`; Gate A Acceptance Matrix `b31b4418155d01096b4ea142114a97d3c2a84a4c`. |
| Verification | Positions 261–270 match Compare API page 3 exactly; all ten have one parent. Current-main app.js read-back confirms purchase-range labels/helper, planned funding-route label, mortgage preference clarification, privacy/provenance notes, search-criteria percentage explanation and aligned importance labels. Existing form field names and matching logic are unchanged. No tests, Actions, runtime, browser, production data query, migrations or deployment were executed. |
| Remaining blockers | Gate 0 remains incomplete. RC-0.3 route/role/action reconciliation remains DEFERRED BY OWNER. RC-0.4/0.5 remain downstream and cannot be advanced out of order. Product remains INTERNAL_ONLY / NOT_RELEASE_READY. |
| Execution boundary | No tests, Actions, runtime, browser, PostgreSQL, migrations, deployment, code changes, PR merges/closures, branch/ref changes or deletions. |
| Next action | Inventory global PR #151 commit positions 261–270 from Compare API page 3, then continue in ten-commit batches through position 467. |


## 3C. Owner-directed repository-wide inventory completion

**State: ACTIVE by explicit owner instruction on 2026-12-14.** This workstream is a documentation/provenance reconciliation outside the RC-0.3 gate. It does not reactivate RC-0.3, advance RC-0.4/0.5, authorize feature development or change Gate 0 status.

### Required coverage and disposition

- **Current repository tree:** account for every tracked file in the complete recursive main tree. The verified tree baseline is `97140f48a112b9a91e00cc552d626868ad1a5ce1` (the lifecycle reconciliation checkpoint): recursive tree complete (`truncated=false`), 915 blobs and 250 `docs/` files (244 Markdown, 3 JSON and 3 other assets). The previously recorded `4b8bdcccff2ce5920987be8086f268a6e08d404` does not resolve to a commit in this repository and is corrected here.
- **Documents:** assign every current document a purpose, authority level, status, canonical/replacement relationship, references and disposition: KEEP_CURRENT, UPDATE, HISTORICAL_REFERENCE, ARCHIVE_CANDIDATE or DELETE_CANDIDATE. Historical documents absent from main but present in reachable PR/branch history also require a purpose and replacement mapping.
- **Commits:** enumerate every commit reachable from main and assign its SHA to a functional change, originating PR/branch or direct-main change, and current disposition. Distinguish commit ancestry from surviving tree content. Do not rewrite or delete commit history; a superseded commit remains provenance.
- **Pull requests:** classify all 199 PRs by current GitHub state, base/head, merge/head SHA, actual inclusion in main, unique surviving file changes, supersession and branch disposition. GitHub MERGED/CLOSED status alone is not an inclusion test.
- **Branches:** classify all 233 refs by exact head SHA, relation to main, associated PR/change set, unique content and KEEP / PRESERVE_FOR_PROVENANCE / DELETE_CANDIDATE disposition. No ref deletion without separate owner authorization.

### Verified starting evidence

- The application-source baseline remains 5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc; repository/documentation commits after that baseline do not change the application-source baseline.
- **Commit provenance checkpoint (verified 2026-12-15):** the application-source baseline `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc` has 6,342 reachable commits. At audit checkpoint `21d955f63e26543cecdaafc8430b9e1904e0fa84f8`, GitHub compare reported 335 commits ahead / 0 behind. Those 335 are fully partitioned: 188 commits by exact membership in PR #188 (98), #189 (33), #190 (26), #205 (4), #206 (10) and #208 (17); six separate main merge commits; and 141 single-parent direct-main commits outside those PR lists. All 141 direct-main commits have per-SHA commit-to-PR checks completed; all returned no associated PR. Of those 141, 140 change documentation/control files and one (`4bb6eb5554388d8af93ad9e50a69adaff3d47a8d`) is an empty commit with a tree identical to its parent. The 95 checks completed in this pass are recorded in `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1C; the prior 46 are in §§13.1A–13.1B. Two subsequent inventory-maintenance commits (`f3d26fca58e59242bab888794fc7232761de0d2f`, `d282572f9c9419cb51bde56dbf2283f41832504b`) each have one parent, modify only that inventory file and have no PR association. They are outside the 335-commit audit range. At that historical pre-update checkpoint, main `d282572f9c9419cb51bde56dbf2283f41832504b` was 337 commits ahead of the application-source baseline (6,679 reachable commits). The live main before the §13.1AV inventory update was `df3198b0ddd5b041cdc9fd0f96d1bbd001e71e8c` (461 ahead / 0 behind; 6,803 reachable). The §13.1AV update advanced main to `8e006ffd75617a724fc3a7af081f0afc3bfbfc1a` (462 ahead); Release Control checkpoint update to `0313d6a9ceb2c77abf7d37bdb56a9c4231930940` (463 ahead); PR #43 merge-tree reconciliation update to `54deaac9c3c0157d5468c7a28e3d1fa1b96487b1` (464 ahead); PR #43 document reconciliation update to `09febf8bbc588d0246380e163fa238495fad26d2` (467 ahead); §13.1AW inventory update to `f215271e5bee273e26ccb2ce6db9795e4372b9cd` (469 ahead / 0 behind; 6,811 reachable). This Release Control update is a separate documentation-only follow-up. No application-source paths changed in these inventory/control updates.
- Live PR inventory: 199 records — 139 MERGED, 47 CLOSED without merge, 13 OPEN. All 139 merged PR results have a demonstrable content path into main: 138 merge commits are ancestors of main; PR #5's merge commit is not an ancestor, but its complete tree SHA is identical to PR #4's main merge tree. Among closed-unmerged PRs, #151 and #42 have head commits reachable from main; do not classify by PR state alone.
- Branch inventory reconciliation: all 233 live refs are represented by 233 unique rows in `GIT_BRANCH_INVENTORY_2026-12-14.md`; the two previously omitted rows were PR #207 (closed-unmerged, preserve) and PR #209 (open Draft, keep). All 232 non-main branch SHAs matched live heads at the 2026-12-15 pre-update snapshot. The 13 open PRs were individually compared against exact live base/head branch SHAs at main `b7d78df2212d1d89823ae5b67bae68825b7259fb`; these are dated snapshot values, and the three later documentation commits require a fresh compare before branch operations. PR #207 was 24 ahead / 137 behind and changed nine paths; PR #209 was 9 ahead / 83 behind and changed seven paths. They share only `crm-http.mjs` and `crm-http.test.mjs`; #207's seven additional paths are documentation, while #209 has five additional application/test paths. Preserve #207 for semantic mapping; keep #209 Draft. This is inventory classification only and does not reactivate RC-0.3.
- PR #145 and #151 are part of the later integration ancestry through #170. Their old “not in main” conclusions in earlier snapshots are superseded. From the #151 tree, 45 SQL files are preserved as exact blob copies under the deferred migration area; 25 research documents have no exact copy in current main and require semantic replacement mapping. The 28 legacy SQL paths from #145 are exact copies in that deferred area.
- The lifecycle reconciliation checkpoint 97140f48a112b9a91e00cc552d626868ad1a5ce1 aligns the active lifecycle contract, buyer operating process and older exchange drafts with the owner-approved manager-only exchange rule. It also distinguishes commercial lost reasons from operational close, qualification and proposed deal-loss reasons.

### Session checkpoint — 2026-12-24

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 271–340 in §§13.1DU–EA; positions 261–270 are in §13.1DT, 251–260 in §13.1DS, 241–250 in §13.1DR, 231–240 in §13.1DQ, 221–230 in §13.1DP, 211–220 in §13.1DO, 201–210 in §13.1DN, 191–200 in §13.1DM, 181–190 in §13.1DL, 171–180 in §13.1DK, 161–170 in §13.1DJ, 151–160 in §13.1DI, 141–150 in §13.1DH, 131–140 in §13.1DG, 121–130 in §13.1DF, 111–120 in §13.1DE, 101–110 in §13.1DD, 91–100 in §13.1DC, 81–90 in §13.1DB, 71–80 in §13.1DA, 61–70 in §13.1CZ, 51–60 in §13.1CY, 41–50 in §13.1CX, 31–40 in §13.1CW and 1–30 in §§13.1CT–CV. Positions 341–717 remain. |
| Evidence examined | PR #151 is CLOSED / NOT MERGED (closed 2026-12-13), with 717 commits / 141 changed files; base `feature/key-os-twenty-workspace-foundation` at `27124329e1b2cd1e0f994f1a0991fbcebb117a45`, HEAD `1fa2084685d6b5cb7eb2436139e1cf3542be9880`. PR #152 was merged into the feature branch, not directly into main. Nevertheless, current main before this inventory update (`49e920c620b78f408e3b8616214df175025b06b0`) contains PR #151 HEAD in its ancestry (compare: main is 4,347 commits ahead, zero behind). Positions 271–340 were checked against Compare API pages 3 (ten commits per batch), with single-parent chains. Current main tree contains showing calendar/interaction/notification source; migrations 054/055 are under `sql/deferred/pr151/`, while the active SQL migration set is 001–025. |
| Changes made | Added commit-level dispositions for PR #151 positions 271–340 in `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §§13.1DU–EA (commit `7f0c592ef8d5b35c8b1d854da11b118694c87807`). No application code, schema, migration, configuration or branch was changed. |
| Verification | Positions 261–270 match Compare API page 3 exactly; all ten have one parent. Current-main app.js read-back confirms purchase-range labels/helper, planned funding-route label, mortgage preference clarification, privacy/provenance notes, search-criteria percentage explanation and aligned importance labels. Existing form field names and matching logic are unchanged. No tests, Actions, runtime, browser, production data query, migrations or deployment were executed. |
| Blockers / decisions | Showing and notification source code is SOURCE_PRESENT, not runtime-accepted. Migrations 054/055 remain deferred; no database or browser acceptance is claimed. Generic workflow execution remains outside the approved first-response inbox slice. The candidate `BRANCH_MANIFEST.json` still says `release_status: INTERNAL_ONLY`; its candidate-snapshot scope must be classified before changing it, because repository visibility and product release status are separate. The main source manifest dated 2026-12-14 remains a historical snapshot, not a live inventory. Positions 341–717 remain. |
| Next action | Inventory global PR #151 commit positions 341–350 from Compare API page 3, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Exit condition

This workstream remains ACTIVE until every current document, every commit reachable from main, every PR record and every branch ref has an explicit, evidence-backed purpose and disposition; every historical-only source has a current replacement or an explicit provenance-only rationale; and the resulting inventories agree with the current main tree and one another. Only then can repository cleanup decisions be made without guessing.

### Execution boundary

No tests, GitHub Actions, runtime, browser, database, migrations, deployment, application-code changes, PR merges/closures, branch/ref changes or deletions. Documentation-only commits may update existing canonical inventories and contracts; they must not touch workflow paths or trigger CI.

## 4. Deferred work item — RC-0.3

**State: DEFERRED BY OWNER on 2026-12-14.** The detailed evidence below is retained as provenance and must not be treated as the active task. SYNC-0 and RC-0.2 are closed; RC-0.3 remains deferred until the owner explicitly reactivates it.

## 4A. Deferred RC-0.3 evidence and checkpoint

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
- Main: `3d6d360215804f553adcf8559eb8f2dd3d80764e`
- Local Admin UI: `298a0d52cc6342d36a2831484ccddfcc1c1b5ec0`
- Local Admin BFF: `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da`
- Event Core HTTP: `78342539c6dfb989189b54251260a24f052ea433`
- Event Core action policy: `aa21ef6fa2ebbee713ee80c201786bc16d7a2b72`
- Event Core runtime composition: `c86e4663618bb48519ed4fb0397c5236093d2d3e`
- Active Event Core server: `cf93816b3fa7d04fc5318f3be9e39fa65852f463`

The active Event Core entrypoint source-mounts employee auth and `crmRuntime.handleCrmRequest`. This is internal-product source composition, not runtime acceptance; public repository visibility does not change the acceptance boundary. No server was started.

**Policy reconciliation completed in source documentation:**
- D-05 §17 confirms agent/manager catalogue read and manager-only create/update, with no delete.
- Buyer Matching capabilities `buyer_requirement.update`, `buyer_shortlist.add` and `buyer_shortlist.update` are recorded as owner-accepted through PR #178, with agent current-assigned purchase-lead scope and manager agency-wide purchase-lead scope. PR #178 remains merged but runtime-unverified.
- **FIELD-04 remains an owner decision:** current manager lead list/detail projections omit contact ID/name/phone/email. The only Event Core `GET /api/crm/contacts/{id}` handler is agent-only and requires a currently assigned lead; the Local Admin BFF does not allowlist it. Contact collection/search is disabled. Do not infer agency-wide contact visibility from manager lead visibility.
- **FIELD-05 remains an owner decision:** catalogue developer phone/email are returned to agent and manager reads and rendered by the catalogue detail UI. Global search source matches on phone/email but does not return those values; no global-search UI callsite or mounted route was verified. The owner must decide both agent visibility and permission to use those fields for search. Do not change projection or matching without that decision.
- **Free-text source finding:** active task list/detail returns `task.description` to agents under assignee OR current-lead-owner scope; the current UI does not render this field. Manager principals are rejected by the task repository. The active interaction POST accepts notes but returns only interaction/task IDs; no interaction GET route exists. Generic record and global-search repositories are not mounted by the current runtime.
- **Response-contract pass completed (source-only):** all 17 authenticated-workspace callers now have a consumed-response-field crosswalk in the existing route matrix. The BFF passes upstream JSON bodies through without field filtering; Event Core projections are the browser data boundary. The matrix records exact source SHAs and distinguishes fields consumed by UI from fields merely transferred.
- **Request-contract pass completed (source-only):** current UI mutation bodies are reconciled against Event Core route allowlists and repository normalizers for manual lead, interaction, assignment, task status, Buyer Matching, shortlist and all three catalogue kinds. The BFF validates JSON-object shape and size; Event Core remains authoritative for field names, types, enums, IDs, versions and state. No source-level UI/server payload mismatch was found in the inspected callers. Negative acceptance remains NOT_RUN.
- **RC-0.3 positive/negative acceptance crosswalk completed (source-only):** all 17 authenticated-workspace callers are mapped to positive behavior, negative role/record/parent/assignee/action/field/state cases, existing test sources and explicit authored-not-run gaps in `KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` §RC-0.3. No test or runtime acceptance is claimed.
- **PR #209 is the current code candidate** for named-action gates on lead list/detail, Buyer Matching read and Event Core-only contact detail. Its current candidate narrows the active task-list projection to the five UI-consumed fields (`id,title,due_at,priority,status`), removes the unused task description from task detail, narrows Buyer Matching requirement/shortlist reads, allowlists suggestion fields at the HTTP boundary (`id,project_name,unit_number,developer_name,city,price,currency,matchingV2`) and omits unused `created_by`/`updated_by` from catalogue collection GET responses while preserving developer phone/email. Raw SQL metrics remain available to repository parity tests but are not sent to the browser. Regression assertions are authored; all tests remain NOT_RUN. It does not change FIELD-04/05 owner policy.

**Not closed:** FIELD-04/05 owner decisions; allowed content/retention rules for catalogue descriptions, requirement notes and interaction notes; dormant global-search response minimization before any future mounting; exhaustive negative acceptance. Catalogue actor IDs are covered by the #209 candidate; developer phone/email visibility remains unchanged pending FIELD-05. Existing tests remain AUTHORED_NOT_RUN.

### Remaining output

1. Review the PR #209 action-gate and response-minimization changes as one bounded candidate; preserve the interaction-notes boundary (POST returns IDs only; do not add a read route). Keep all tests NOT_RUN.
2. Carry FIELD-04, FIELD-05 and free-text content/retention decisions into RC-0.4 with exact owner questions and safe current behavior. Reuse existing decision artifacts; do not ask duplicate questions. Do not mask developer phone/email or displayed descriptions without owner policy.
3. Confirm no additional active UI caller consumes task, Buyer Matching or catalogue fields excluded by PR #209; if a caller is found, update the same response contract and tests rather than creating a parallel implementation.
4. **DONE_SOURCE:** map the 17 UI callers to positive/negative cases, test sources and authored-not-run gaps in the existing route matrix. Runtime acceptance remains NOT_RUN.
5. Keep BFF allowlists, Event Core validators and UI controls aligned. Label each row as source-confirmed, authored-not-run or runtime-accepted. Runtime-accepted requires actual execution on the exact candidate SHA.
6. Review the current-main BFF raw-path canonicalization gap recorded in the route matrix: assess the closed-unmerged #153 proposal against the current `event-core-auth-proxy.mjs` and define the smallest safe source/test disposition. Do not claim exploitability, change code, or run tests/Actions without separate authorization.

### Execution boundary

- Start from the existing matrix and its recorded source refs. Compare only relevant changes since those refs; do not repeat a full repository audit.
- Resolve contradictions by inspecting the exact current `main` source and the later correction/supersession notes. Do not preserve superseded findings as current blockers.
- Do not modify application code merely to make the matrix look complete. If a real defect is found, record it as a bounded finding and stop for prioritization under this control.
- RC-0.3 closes only when the complete matrix is internally consistent and every unresolved item is explicitly carried into RC-0.4 or a later gate.

### Deferred RC-0.3 session checkpoint

| Field | Current record |
|---|---|
| Active gate / item | Deferred: Gate 0 / RC-0.3 — route, role, action and field-projection evidence |
| State | DEFERRED BY OWNER; evidence remains PARTIAL |
| Last completed step | Classified global PR #151 positions 251–260 in §13.1DS; positions 241–250 are in §13.1DR, 231–240 in §13.1DQ, 221–230 in §13.1DP, 211–220 in §13.1DO, 201–210 in §13.1DN, 191–200 in §13.1DM, 181–190 in §13.1DL, 171–180 in §13.1DK, 161–170 in §13.1DJ, 151–160 in §13.1DI, 141–150 in §13.1DH, 131–140 in §13.1DG, 121–130 in §13.1DF, 111–120 in §13.1DE, 101–110 in §13.1DD, 91–100 in §13.1DC, 81–90 in §13.1DB, 71–80 in §13.1DA, 61–70 in §13.1CZ, 51–60 in §13.1CY, 41–50 in §13.1CX, 31–40 in §13.1CW and 1–30 in §§13.1CT–CV. Positions 261–467 remain. |
| Evidence examined | Live PR #151: CLOSED / NOT MERGED, 717 commits / 141 files, HEAD `1fa2084685d6b5cb7eb2436139e1cf3542be9880`. Pre-checkpoint main `9705f59b3519912d7d9868666b40190d620f2667` compares as 4336 commits ahead of PR #151 HEAD, zero behind. Compare API page 3 positions 261–270 are ten unique, single-parent SHAs. Main app.js now contains the adapted copy-only UI clarification in `renderBuyerMatchingPanel`; the PR branch's materially different full app.js was not copied. |
| Changes made | Ported the approved copy-only financial UI clarifications into current-main `app.js` in commits `7c3ed3e0a20f784ddc50bdafc3b33577b0d9a79f` and `33e7a2cbf0d95ddf7b6082aeb60d0c2ce1d57e60`. Updated Decision Register, Local Admin UI audit, roadmap and §13.1DT. Restored missing §13.1DO inventory section and reconciled §13.1DT. No field/API/schema/persistence/matching logic changed. |
| Verification | Positions 261–270 match Compare API page 3 exactly; all ten have one parent. Current-main app.js read-back confirms purchase-range labels/helper, planned funding-route label, mortgage preference clarification, privacy/provenance notes, search-criteria percentage explanation and aligned importance labels. Existing form field names and matching logic are unchanged. No tests, Actions, runtime, browser, production data query, migrations or deployment were executed. |
| Blockers / decisions | Broader financial qualification remains PROPOSED: no minimum budget/income/down-payment threshold, readiness score, finance aggregate, new fields, API mutation or workflow is approved. The copy-only UI scope is approved and ported to main, but runtime/browser acceptance was not run. Buyer Matching vertical-slice tests, disposable PostgreSQL parity, browser acceptance and migrations 024–025 remain deferred. `crm.workflow.execute.v1` remains unregistered; migrations 052/053 remain deferred. Global PR #151 positions 271–467 remain. Preserve PR #152's classification in §§13.1BT–BU. |
| Next action | Inventory global PR #151 commit positions 231–240 from Compare API page 3, then continue in ten-commit batches through position 467. |
| Explicitly not authorized | No tests or GitHub Actions; no merge/close/delete/ref update; no runtime, browser, database, migration, deployment or production access; no application-code change without a separately bounded defect decision. |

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
6. **Actions and tests are owner-locked.** Do not dispatch, trigger, rerun or check GitHub Actions; do not run local tests or acceptance commands. This prohibition remains in force even if quota availability changes. Only a separate explicit owner instruction may change it. Documentation commits are not permission to execute or inspect CI.
7. **No unsafe environments.** No production/shared database, real client data, unapproved migration, deployment or runtime operation.
8. **Minimal change.** One bounded change at a time. No parallel implementation stacks.
9. **No silent policy decisions.** Unresolved product/permission decisions stay blocked until their existing owner decision is reconciled or a focused owner decision is obtained.


### Mandatory session control — anti-drift protocol

This protocol is binding for every development, audit, planning and continuation session. Chat history is not the project state; this Release Control and its linked evidence are.

**Session start / resume**
1. Read this file from the live main ref before taking any project action. Do not rely on a prior assistant summary, remembered task, old PR body or chat-only checkpoint when the live control is available.
2. Establish the active gate, one active backlog item, its exact bounded output, current blockers and last recorded checkpoint.
3. Read only the specialist evidence linked to that active item and inspect only relevant current source/PR changes since its recorded SHAs. Do not restart completed audits.
4. If the active item or last checkpoint cannot be established from this control and linked evidence, STOP. Restore the missing state from the named artifacts; do not invent a task, create a new audit, or ask the owner to repeat decisions already recorded.

**One-task execution boundary**
- Exactly one backlog item may be ACTIVE. Subtasks are allowed only when they directly produce that item's stated output.
- Before each action, verify that it advances the active item's exit criteria. If not, do not perform it; record a newly discovered issue under the appropriate existing backlog item or blocker.
- No scope expansion, parallel workstream, duplicate implementation, new roadmap, tracker or audit document without a concrete gap and explicit owner authorization.
- A finding does not automatically authorize a code change. Record evidence, impact and proposed disposition; continue only within the active item's authority.
- Preserve the existing no-tests/no-Actions constraint until the owner explicitly changes it and the CI limitation is resolved. No test, workflow, runtime, browser, database, migration or deployment execution is implied by static inspection.

**Task closure is evidence-based**
A task may leave ACTIVE only when its exit criteria are individually accounted for and the control records:
- outcome and exact scope completed;
- source paths, PR numbers, commit/tree SHAs and relevant evidence references;
- checks actually executed, or explicit NOT_RUN / AUTHORED_NOT_RUN labels;
- unresolved items transferred to named backlog entries with dependencies;
- the next single eligible item and why it is now eligible.

Use DONE_SOURCE only when the relevant source/evidence is in main; use ACCEPTED only after the required acceptance was actually executed on the exact candidate SHA. A review, static trace, authored test, open PR or merged code alone is not runtime acceptance.

**No silent reopening**
A completed item is not repeated because a new session starts, context is missing, a summary is short, or a similar idea is proposed in chat. Reopen it only for one of these reasons, recorded in this control: (a) a concrete contradiction in current source/evidence; (b) a relevant source change after the recorded SHA; (c) a failed acceptance; or (d) an explicit owner decision changing scope/policy. Reopening must name the new evidence and the smallest affected portion; it must not trigger a repository-wide re-audit.

**Session end / interruption checkpoint**
Before ending a bounded work session, update this same Release Control in the same workstream. Record the last completed action, files/PRs/SHAs examined or changed, exact findings, what was deliberately not done, active item status, blockers and one next action. If work is interrupted before a result is established, leave the item ACTIVE or BLOCKED and record the precise stopping point; never mark it complete by implication.

**Owner-facing continuation rule**
When the owner says “continue”, “go ahead” or equivalent, resume the one recorded next action. Do not reinterpret the request as permission to redesign, re-audit, broaden scope, run tests, merge PRs, delete branches or change architecture. If a necessary action is outside the recorded authority, stop and request only that specific authorization.

**Drift recovery rule**
If the assistant notices that it has started work outside the active item, it must stop immediately, not defend or extend the detour. Re-read this control, identify the exact point of drift, record any useful finding under the correct existing item, and resume the last valid checkpoint. The owner should not have to diagnose and correct the drift.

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


### Required session checkpoint format

Every session-end update must keep a compact checkpoint in this control (update the existing active-item section; do not create a separate session-log document):

| Field | Required content |
|---|---|
| Active gate / item | One exact gate and backlog ID |
| State | One allowed lifecycle state |
| Last completed step | Classified global PR #151 positions 251–260 in §13.1DS; positions 241–250 are in §13.1DR, 231–240 in §13.1DQ, 221–230 in §13.1DP, 211–220 in §13.1DO, 201–210 in §13.1DN, 191–200 in §13.1DM, 181–190 in §13.1DL, 171–180 in §13.1DK, 161–170 in §13.1DJ, 151–160 in §13.1DI, 141–150 in §13.1DH, 131–140 in §13.1DG, 121–130 in §13.1DF, 111–120 in §13.1DE, 101–110 in §13.1DD, 91–100 in §13.1DC, 81–90 in §13.1DB, 71–80 in §13.1DA, 61–70 in §13.1CZ, 51–60 in §13.1CY, 41–50 in §13.1CX, 31–40 in §13.1CW and 1–30 in §§13.1CT–CV. Positions 261–467 remain. |
| Evidence examined | Live PR #151: CLOSED / NOT MERGED, 717 commits / 141 files, HEAD `1fa2084685d6b5cb7eb2436139e1cf3542be9880`. Pre-checkpoint main `9705f59b3519912d7d9868666b40190d620f2667` compares as 4336 commits ahead of PR #151 HEAD, zero behind. Compare API page 3 positions 261–270 are ten unique, single-parent SHAs. Main app.js now contains the adapted copy-only UI clarification in `renderBuyerMatchingPanel`; the PR branch's materially different full app.js was not copied. |
| Changes made | Ported the approved copy-only financial UI clarifications into current-main `app.js` in commits `7c3ed3e0a20f784ddc50bdafc3b33577b0d9a79f` and `33e7a2cbf0d95ddf7b6082aeb60d0c2ce1d57e60`. Updated Decision Register, Local Admin UI audit, roadmap and §13.1DT. Restored missing §13.1DO inventory section and reconciled §13.1DT. No field/API/schema/persistence/matching logic changed. |
| Verification | Positions 261–270 match Compare API page 3 exactly; all ten have one parent. Current-main app.js read-back confirms purchase-range labels/helper, planned funding-route label, mortgage preference clarification, privacy/provenance notes, search-criteria percentage explanation and aligned importance labels. Existing form field names and matching logic are unchanged. No tests, Actions, runtime, browser, production data query, migrations or deployment were executed. |
| Blockers / decisions | Broader financial qualification remains PROPOSED: no minimum budget/income/down-payment threshold, readiness score, finance aggregate, new fields, API mutation or workflow is approved. The copy-only UI scope is approved and ported to main, but runtime/browser acceptance was not run. Buyer Matching vertical-slice tests, disposable PostgreSQL parity, browser acceptance and migrations 024–025 remain deferred. `crm.workflow.execute.v1` remains unregistered; migrations 052/053 remain deferred. Global PR #151 positions 271–467 remain. Preserve PR #152's classification in §§13.1BT–BU. |
| Next action | Inventory global PR #151 commit positions 231–240 from Compare API page 3, then continue in ten-commit batches through position 467. |
| Explicitly not authorized | Relevant prohibitions for the next session |

A continuation response must derive its next action from this checkpoint. If this table is stale or conflicts with the active-item section, reconcile the conflict in this file before further work. Do not create another source of truth.

## 8. Historical record

The full pre-consolidation document is preserved verbatim at:

`docs/releases/archive/KEY_OS_RELEASE_CONTROL_HISTORY_SNAPSHOT_2026-12-14.md`

It is a traceability archive only. It is not a second Release Control and must never be used to select the next task without reconciliation against this file and current `main`.

---

**Current work selection: ACTIVE — owner-directed repository-wide inventory completion (§3C).** RC-0.2 is DONE_SOURCE; RC-0.3 remains DEFERRED BY OWNER and is not the active task. Do not start RC-0.3, RC-0.4 or RC-0.5 without a separate explicit owner instruction. No application-code changes, tests, GitHub Actions, runtime, browser, database, migrations, deployment, merges, PR closures, branch/ref changes or deletions. Actions and tests remain prohibited until the owner gives a separate explicit instruction, regardless of quota availability.

### Session checkpoint — 2026-12-24 (continuation)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 341–350 in §13.1EB. Positions 271–340 remain recorded in §§13.1DU–EA; no re-audit of earlier ranges. |
| Evidence examined | Current main before this update: `5d310871a1782749bb9e558155a0643061c8c7dd`. Compare API page 3 positions 341–350: ten consecutive single-parent commits. Read back current-main candidate source files for CRM HTTP, CRM repository, notification repository, task scope and Local Admin UI; checked deferred migration 055. |
| Changes made | Added per-commit dispositions and cross-file dependency finding to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1EB. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Current-main candidate notification repository contains the buyer-no-show reminder projection, but it references `key_tasks.calendar_event_id`. Migration 055 is under `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/deferred/pr151/`; it is not active. Current-main candidate CRM HTTP/repository/task-scope and Local Admin files do not contain the corresponding task command, task detail projection or UI action. The no-show feature is therefore PARTIAL / NOT ACCEPTED. Static review only. |
| Blockers / decisions | Do not activate migration 055 or claim a usable recontact workflow. API/task/UI pieces require explicit reconciliation. No tests, Actions, runtime, browser, database or deployment. Positions 351–717 remain. |
| Next action | Inventory global PR #151 commit positions 351–360 from Compare API page 4, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 2)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 351–360 in §13.1EC. Positions 341–350 are in §13.1EB; positions 271–340 remain in §§13.1DU–EA. |
| Evidence examined | Compare API page 4 positions 351–360: ten consecutive single-parent commits. Read back current-main candidate calendar repository and Local Admin UI; checked the no-show recontact dependencies recorded in §13.1EB. |
| Changes made | Added per-commit dispositions and current-main source/UI reconciliation to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1EC. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Current-main candidate `crm-calendar-event-repository.mjs` contains manager correction with reason and the downstream guard `showing_outcome_already_used`. Current-main candidate Local Admin `app.js` lacks the showing-result labels, attendance/recontact controls and correction UI. Migration 055 and the event-linked task path remain deferred/incomplete. Static source review only. |
| Blockers / decisions | Backend correction guard is source-present, not runtime-accepted. Calendar UI and full buyer-no-show recontact path are not integrated. Do not claim a complete showing workflow or activate deferred migrations. No tests, Actions, runtime, browser, database or deployment. Positions 361–717 remain. |
| Next action | Inventory global PR #151 commit positions 361–370 from Compare API page 4, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 3)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 361–370 in §13.1ED. Positions 351–360 are in §13.1EC; positions 341–350 in §13.1EB; positions 271–340 in §§13.1DU–EA. |
| Evidence examined | Compare API page 4 positions 361–370: ten consecutive single-parent commits. Read back current-main candidate Sales Analytics repository, Widget Aggregation repository and Local Admin UI; checked deferred migration dependencies. |
| Changes made | Added per-commit dispositions and backend/schema/UI reconciliation to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1ED. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Current-main candidate Sales Analytics and Widget Aggregation contain showing metrics and the corrected held-follow-up denominator. Current-main candidate Local Admin UI lacks the showing panel. Backend query depends on deferred migrations 054/055. Existing `meetings_logged` semantics remain unchanged. Static source review only. |
| Blockers / decisions | Showing analytics is SOURCE_PRESENT / SCHEMA DEFERRED in backend and NOT PORTED in UI; end-to-end acceptance remains NOT_RUN. Do not activate migrations or add KPI targets. No tests, Actions, runtime, browser, database or deployment. Positions 371–717 remain. |
| Next action | Inventory global PR #151 commit positions 371–380 from Compare API page 4, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 4)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 371–380 in §13.1EE. Positions 361–370 are in §13.1ED; positions 351–360 in §13.1EC; positions 341–350 in §13.1EB. |
| Evidence examined | Compare API page 4 positions 371–380: ten consecutive single-parent commits. Read current-main Sales Analytics, Widget Aggregation, Local Admin UI, finance decision document and recursive main tree for referenced analytics documents. |
| Changes made | Added per-commit dispositions, missing-document checks and roadmap/source mismatch to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1EE. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Backend showing analytics and denominator key are present in current-main candidate source; Local Admin showing report is absent. Migrations 054/055 remain deferred. The showing analytics contract, management analytics integration audit and metric dictionary referenced by the roadmap are absent from the current-main tree; the finance document's branch status addendum is also absent. Current-main roadmap text overstates UI integration and contains unresolved document references. |
| Blockers / decisions | Do not treat PR-branch UI/docs as integrated. A later bounded documentation repair must reconcile roadmap claims and either port reviewed companion docs or remove/replace dangling references. Finance addendum requires separate current-source reconciliation. No tests, Actions, runtime, browser, database or deployment. Positions 381–717 remain. |
| Next action | Inventory global PR #151 commit positions 381–390 from Compare API page 4, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 5)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 381–390 in §13.1EF. Positions 371–380 are in §13.1EE; positions 361–370 in §13.1ED; positions 351–360 in §13.1EC; positions 341–350 in §13.1EB. |
| Evidence examined | Compare API page 4 positions 381–390: ten consecutive single-parent commits. Checked current-main recursive tree for all five research artifacts referenced/created in this batch and reviewed the roadmap sections. |
| Changes made | Added per-commit dispositions and missing-document/reference reconciliation to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1EF. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Full donor capability audit is present in main. Deep Twenty workflow audit, Topnlab API audit, property publication design and provider-neutral checklist are absent, while roadmap sections reference them. The management metric dictionary from position 380 is also absent, and the roadmap references it. These are unresolved documentation links. |
| Blockers / decisions | Retain candidate research documents pending content review; do not treat roadmap links as proof of integration. Later repair must either port reviewed artifacts or correct/remove dangling references without erasing historical decisions. No feature implementation is authorized. Positions 391–717 remain. |
| Next action | Inventory global PR #151 commit positions 391–400 from Compare API page 4, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 6)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 391–400 in §13.1EG. Positions 381–390 are in §13.1EF; positions 371–380 in §13.1EE. |
| Evidence examined | Compare API page 4 positions 391–400: ten consecutive single-parent commits. Checked current-main tree for Avito, booking lifecycle and signed-contract design artifacts; reviewed the current-main finance-independent booking and publication decisions. |
| Changes made | Added per-commit dispositions and Avito/booking lifecycle reconciliation to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1EG. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Avito design, booking transaction lifecycle audit and signed-contract confirmation design are present in main. Avito is explicitly deferred by the later decision. Booking audit's initial “no lifecycle” conclusion is superseded; migration 026 and existing lifecycle must be reused. Provider-neutral checklist remains absent despite roadmap reference. |
| Blockers / decisions | Avito remains deferred. Signed-contract confirmation is a design slice, not accepted implementation. Preserve the existing deal lifecycle and attachment boundary; no second aggregate/document store. No tests, Actions, runtime, browser, database or deployment. Positions 401–717 remain. |
| Next action | Inventory global PR #151 commit positions 401–410 from Compare API page 5, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 7)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 401–410 in §13.1EH. Positions 391–400 are in §13.1EG; positions 381–390 in §13.1EF. |
| Evidence examined | Compare API page 5 positions 401–410: ten consecutive single-parent commits. Read current-main signed-contract design, deal lifecycle repository, CRM HTTP, authorization policy, runtime composition, attachment repository and deferred migrations 056/060. |
| Changes made | Added per-commit dispositions and end-to-end signed-contract wiring reconciliation to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1EH. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Current-main repository requires signed date and allows optional evidence, but manager action is absent from current `authz.mjs`, callback is absent from runtime composition, and lifecycle HTTP route/payload is absent from current `crm-http.mjs`. Attachment retention guard is source-present but depends on deferred columns. Migrations 056/060 remain deferred. AI is explicitly deferred for V1; manual manager confirmation is the current rule. |
| Blockers / decisions | Signed-contract confirmation is not wired end-to-end. Do not apply migrations or claim API acceptance. The manual V1 decision is already embedded in the design/roadmap; standalone scope-correction file is missing. No tests, Actions, runtime, browser, database or deployment. Positions 411–717 remain. |
| Next action | Inventory global PR #151 commit positions 411–420 from Compare API page 5, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 8)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 431–440 in §13.1EK. Positions 421–430 are in §13.1EJ; 411–420 in §13.1EI; 401–410 in §13.1EH; 391–400 in §13.1EG; 381–390 in §13.1EF; 371–380 in §13.1EE; 361–370 in §13.1ED; 351–360 in §13.1EC; 341–350 in §13.1EB. |
| Evidence examined | Compare API page 5 positions 431–440: ten consecutive single-parent commits. Read current-main deal lifecycle repository and unit tests, Sales Analytics repository and tests, PostgreSQL assertion fixture, migration manifest and Local Admin UI. |
| Changes made | Corrected the duplicated/off-by-ten batch numbering through positions 430, then added per-commit dispositions and current-main source/schema/UI/test reconciliation for positions 431–440 in docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md §13.1EK. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Current-main deal lifecycle repository and focused unit tests are present; Sales Analytics derives won from contract_signed and its unit tests are present. The Local Admin won panel and PostgreSQL replay/role-downgrade assertions are absent. Active migrations.manifest.json lists only 001–025; 026/056/060 remain deferred, so lifecycle/analytics queries are schema-blocked. The repository is still not wired through current-main runtime/HTTP/action policy. Tests were not run. |
| Blockers / decisions | Signed-contract workflow remains SOURCE PARTIAL / SCHEMA DEFERRED / HTTP NOT WIRED / UI NOT PORTED / ACCEPTANCE NOT RUN. Do not activate migrations or claim end-to-end availability. No tests, Actions, runtime, browser, database or deployment. Positions 441–717 remain. |
| Next action | Inventory global PR #151 commit positions 441–450 from Compare API page 5, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 11)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 431–440 in §13.1EK. Positions 421–430 are in §13.1EJ; 411–420 in §13.1EI; 401–410 in §13.1EH; 391–400 in §13.1EG; 381–390 in §13.1EF; 371–380 in §13.1EE; 361–370 in §13.1ED; 351–360 in §13.1EC; 341–350 in §13.1EB. |
| Evidence examined | Compare API page 5 positions 431–440: ten consecutive single-parent commits. Checked current-main master roadmap, PR inventory, saved-view audit, recursive filter test and current Local Admin UI. |
| Changes made | Added per-commit dispositions and clarified the master-roadmap / Release-Control boundary in `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1EK. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Master donor roadmap, PR inventory, saved-view audit and sibling-group regression test are present in main. Recursive filter UI implementation from PR positions 438/439 is absent from current-main Local Admin `app.js`; backend test source exists but has not been run. Release Control remains the active execution control for the full-repository reconciliation. |
| Blockers / decisions | WP-02 recursive filter UI round-trip remains open. Do not mark saved views complete. Continue Release Control, not a fresh audit. No tests, Actions, runtime, browser, database or deployment. Positions 441–717 remain. |
| Next action | Inventory global PR #151 commit positions 441–450 from Compare API page 5, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 12)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 441–450 in §13.1EL. Positions 431–440 are in §13.1EK; 421–430 in §13.1EJ; 411–420 in §13.1EI. |
| Evidence examined | Compare API page 5 positions 441–450: ten consecutive single-parent commits. Read current-main Local Admin app.js, filter-tree source-contract test, local-admin test, saved-view audit, master roadmap, record-page repository/test and record-page audit. |
| Changes made | Added per-commit dispositions and filter-tree source/test/roadmap mismatch to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1EL. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Current-main Local Admin `app.js` has no recursive filter-tree editor symbols, while a present source-contract test expects them and the audit/roadmap claim the fix is implemented. Record-page `instanceId` repository/test fix is present, but migrations remain deferred. No tests were run. |
| Blockers / decisions | WP-02 filter-tree UI must remain OPEN / NOT PORTED until main source is reconciled; do not mark it fixed based on branch test/docs. Record-page feature remains schema-deferred. No tests, Actions, runtime, browser, database or deployment. Positions 451–717 remain. |
| Next action | Inventory global PR #151 commit positions 451–460 from Compare API page 5, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 13)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 451–460 in §13.1EM. Positions 441–450 are in §13.1EL; 431–440 in §13.1EK; 421–430 in §13.1EJ. |
| Evidence examined | Compare API page 5 positions 451–460: ten consecutive single-parent commits. Read current-main calendar repository, real-estate catalogue repository, CRM HTTP, Local Admin app.js, multi-property source-contract test, migration manifest and donor master roadmap. |
| Changes made | Added per-commit dispositions and multi-property showing source/schema/API/UI reconciliation to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1EM. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Calendar repository property-link source is present; migration 057 is deferred. Current HTTP, catalogue projection and Local Admin UI lack corresponding propertyIds/project-name support; source-contract test is present but unrun and its expected patterns are absent. Twenty-primary / Topnlab-domain donor strategy is recorded in main. |
| Blockers / decisions | Multi-property showing is not end-to-end integrated. Do not mark the feature complete or activate migration 057. Keep one calendar event per client appointment. Continue Release Control. No tests, Actions, runtime, browser, database or deployment. Positions 461–717 remain. |
| Next action | Inventory global PR #151 commit positions 461–470 from Compare API page 5, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 14)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 461–470 in §13.1EN. Positions 451–460 are in §13.1EM; 441–450 in §13.1EL. |
| Evidence examined | Compare API page 6 positions 461–470: ten consecutive single-parent commits. Read current-main calendar repository, timeline-scope repository, Local Admin UI, multi-property/timeline source-contract tests and master roadmap; checked current-main tree for the donor transfer audit. |
| Changes made | Added per-commit dispositions and calendar timeline source/schema/UI reconciliation to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1EN. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Calendar repository and timeline read-model code are present but depend on deferred migrations 054/057. Current Local Admin UI lacks multi-property and timeline rendering; present source-contract tests expect missing UI patterns. Donor transfer audit referenced by roadmap is absent from main. Task/interaction aggregates remain canonical. |
| Blockers / decisions | Multi-property showing and timeline are not end-to-end integrated. Do not mark the UI complete or activate migrations. Keep task/interaction storage unchanged. Continue Release Control. No tests, Actions, runtime, browser, database or deployment. Positions 471–717 remain. |
| Next action | Inventory global PR #151 commit positions 471–480 from Compare API page 6, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 15)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 481–490 in §13.1EP. Positions 471–480 are in §13.1EO; 461–470 in §13.1EN; 451–460 in §13.1EM; 441–450 in §13.1EL. |
| Evidence examined | Compare API page 5 positions 481–490: ten consecutive single-parent commits. Read current-main global-search repository, Local Admin app.js, interaction/catalogue source-contract tests and master roadmap; checked current-main tree for the permission/global-search/record-navigation donor audits. |
| Changes made | Corrected the duplicated PR #151 batch label for positions 481–490 and recorded per-commit dispositions plus interaction-search/catalogue-navigation source/UI reconciliation in docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md §13.1EP. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Interaction search SQL is present under lead-owner visibility. Current Local Admin app.js lacks the interaction result label/navigation and catalogue URL/deep-link restoration. Source-contract tests are present but expect missing UI patterns; they were not run. Permission/global-search/record-navigation donor audit documents referenced by the master roadmap are absent from current main. |
| Blockers / decisions | Do not mark interaction search UI or catalogue navigation complete. Retain manager/agent policy; do not expand roles. Missing donor audit links remain documentation-reconciliation items. No tests, Actions, runtime, browser, database or deployment. Positions 491–717 remain. |
| Next action | Inventory global PR #151 commit positions 491–500 from Compare API page 5, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 16)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 481–490 in §13.1EP. Positions 471–480 are in §13.1EO; 461–470 in §13.1EN; 451–460 in §13.1EM. |
| Evidence examined | Compare API page 7 positions 481–490: ten consecutive single-parent commits. Read current-main storage/scanner/content-validation modules, CRM attachment repository, server/runtime composition, CRM HTTP, Local Admin proxy/UI, migration manifest and restored attachment architecture document. |
| Changes made | Added per-commit dispositions and attachment runtime/API/UI/schema reconciliation to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1EP. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Storage-key validation and scanner/content-validation modules are present, but attachment runtime is not composed into `server.mjs`/first-slice runtime; attachment HTTP/BFF/UI routes are absent; migrations 034/058/059 remain deferred; storage/scanner providers are unprovisioned. Lead-tab deep-link code is absent while its source-contract test is present. Event Core banner still says INTERNAL_ONLY. |
| Blockers / decisions | Attachment pipeline is SOURCE MODULES PRESENT / NOT WIRED / SCHEMA DEFERRED / PROVIDERS UNPROVISIONED / ACCEPTANCE NOT RUN. Do not claim attachment endpoints/UI are available. Status banner requires later terminology reconciliation. No tests, Actions, runtime, browser, database or deployment. Positions 491–717 remain. |
| Next action | Inventory global PR #151 commit positions 491–500 from Compare API page 7, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 17)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 491–500 in §13.1EQ. Positions 481–490 are in §13.1EP; 471–480 in §13.1EO. |
| Evidence examined | Compare API page 7 positions 491–500: ten consecutive single-parent commits. Read current-main scanner, validator, storage adapter, attachment repository, scanner/storage runtime factories, first-slice runtime, Event Core server, CRM HTTP, Local Admin proxy/UI, migration manifest and architecture document. |
| Changes made | Added per-commit dispositions and attachment runtime-composition reconciliation to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1EQ. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | ClamAV, content validation, S3 quarantine read/promotion and scanner-gated repository source/tests are present. However first-slice runtime/server do not compose them; attachment HTTP/BFF/UI routes are absent; migrations 034/058/059 are deferred; S3 and clamd are unprovisioned. The architecture doc overstates current route/UI integration. |
| Blockers / decisions | Attachment pipeline remains MODULES PRESENT / RUNTIME NOT COMPOSED / HTTP+BFF+UI NOT WIRED / SCHEMA DEFERRED / PROVIDERS UNPROVISIONED / ACCEPTANCE NOT RUN. Do not claim a usable attachment feature. No tests, Actions, runtime, browser, database or deployment. Positions 501–717 remain. |
| Next action | Inventory global PR #151 commit positions 501–510 from Compare API page 7, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 17)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 491–500 in §13.1EQ. Positions 481–490 are in §13.1EP; 471–480 in §13.1EO; 461–470 in §13.1EN; 451–460 in §13.1EM. |
| Evidence examined | Compare API page 7: positions 491–500 are ten consecutive single-parent commits. Current main HEAD before this checkpoint: 644913f31406e84db7e791ebdb6dbb99e4f7f0e6; PR #151 HEAD 1fa2084685d6b5cb7eb2436139e1cf3542be9880 is its ancestor (main ahead 4,393 / behind 0). Compared recursive trees: main 917 blobs, PR branch 673; 513 same-path/same-blob, 91 changed at same path, 69 feature-only, 313 main-only; 46 feature-only blobs are exact copies moved elsewhere in main, leaving 23 unmatched research documents. |
| Changes made | Added §13.1EQ to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md with per-commit dispositions, ancestry/tree comparison, the 23 unmatched research documents, candidate replacement map and attachment runtime/dependency reconciliation. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | PR #151 is CLOSED / NOT MERGED; PR #152 is merged into the PR #151 branch. PR #151 HEAD is nevertheless in current-main ancestry through later integration. Main preserves 45 migration/preflight blobs under sql/deferred/pr151/ and the duplicate archive ZIP under archive/skills/. Attachment storage-key validation is present; attachment runtime/routes/BFF/UI are not mounted; active migrations remain 001–025; AWS SDK packages are absent from current-main package.json/lockfile despite dynamic imports in the storage factory. |
| Blockers / decisions | Do not merge or cherry-pick PR #151 wholesale. Do not activate deferred migrations or claim attachment/showing/developer-handoff flows accepted. The 23 unmatched research documents and 91 changed-path files require semantic mapping. Correct stale attachment architecture/ClamAV UI claims and missing donor-audit links in later documentation-only slices. No tests, Actions, runtime, browser, database, migrations, S3, ClamAV or deployment. Positions 501–717 remain. |
| Next action | Inventory global PR #151 commit positions 501–510 from Compare API page 8, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 18)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 501–510 in §13.1ER. Positions 491–500 are in §13.1EQ; 481–490 in §13.1EP; 471–480 in §13.1EO; 461–470 in §13.1EN; 451–460 in §13.1EM. |
| Evidence examined | Compare API page 8: positions 501–510 are ten consecutive single-parent commits. Current main before this checkpoint: b6f05056153aeb918d1da69a396bef82e2b541b5; PR #151 HEAD remains an ancestor (main ahead 4,400 / behind 0). Read current-main ClamAV scanner, content validator, scan recovery, attachment repository, S3 adapter/runtime factory, tests, migration 058, server composition, CRM runtime/HTTP, BFF and Local Admin source. |
| Changes made | Added §13.1ER to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md with per-commit dispositions and current-main attachment scanner/runtime/schema/dependency reconciliation. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Scanner, content-validation, S3-compatible adapter and attachment repository modules are source-present. They are not mounted into server/first-slice runtime; attachment HTTP/BFF/UI routes are absent; migrations 034/058/059 are deferred; AWS SDK packages are missing from current-main package.json/lockfile despite dynamic imports; no S3/ClamAV providers are provisioned. |
| Blockers / decisions | Attachment capability remains SOURCE MODULES PRESENT / NOT MOUNTED / SCHEMA DEFERRED / AWS SDK DEPENDENCIES MISSING / PROVIDERS UNPROVISIONED / ACCEPTANCE NOT_RUN. Do not claim upload/download/review capability. Do not enable S3 or apply migrations. Positions 511–717 remain. |
| Next action | Inventory global PR #151 commit positions 511–520 from Compare API page 8, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 19)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 511–520 in §13.1ES. Positions 501–510 are in §13.1ER; 491–500 in §13.1EQ; 481–490 in §13.1EP. |
| Evidence examined | Compare API page 8: positions 511–520 are ten consecutive single-parent commits. Current main before this checkpoint: b6f05056153aeb918d1da69a396bef82e2b541b5; PR #151 HEAD remains an ancestor (main ahead 4,400 / behind 0). Read current-main scanner/runtime factory, ClamAV client, storage adapter, attachment repository, server composition, first-slice runtime, CRM HTTP, .env.example, tests and deferred migration 058. |
| Changes made | Added §13.1ES to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md with per-commit dispositions and current-main scanner wiring/configuration reconciliation. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | ClamAV scanner, content validator and storage/repository modules are source-present, but active server and first-slice runtime do not instantiate them; old CLAMAV_HOST server wiring is not ported; newer KEY_ATTACHMENT_CLAMAV_* factory is also not composed; migration 058 remains deferred; tests remain NOT_RUN. |
| Blockers / decisions | Attachment capability remains NOT MOUNTED / SCHEMA DEFERRED / DEPENDENCIES AND PROVIDERS NOT READY / ACCEPTANCE NOT_RUN. Do not enable storage, claim usable endpoints/UI or apply migrations. The old mandatory attachment/manager approval signing rule is superseded by the later optional-evidence developer-confirmed rule. Positions 521–717 remain. |
| Next action | Inventory global PR #151 commit positions 521–530 from Compare API page 9, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


## Session checkpoint — PR #151 positions 491–500

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 491–500 in §13.1EQ. Positions 481–490 remain in §13.1EP. |
| Evidence examined | Compare API page 50; all ten commit diffs; current-main attachment architecture contract and later §13.1EP reconciliation findings. |
| Changes made | Added §13.1EQ to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Positions 492–493 add lead-record tab deep links and source-contract tests; 494–495 harden S3 object-key validation and test it; 496 temporarily replaces the attachment architecture document with literal `test`; 500 restores/expands it. The restored document's claim that attachment routes are exposed conflicts with later current-main source inspection in §13.1EP and requires correction. |
| Dispositions | Keep source/test and storage hardening/test; keep dated donor audit and roadmap history; mark 496 as superseded destructive intermediate state; retain 500 restoration but correct stale route-availability claims. |
| Verification | Static commit-diff and source/document inspection only. Tests and browser/runtime acceptance were not run. |
| Next action | Inventory global PR #151 positions 501–510 from Compare API page 51, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 20)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 521–530 in §13.1ET. Positions 511–520 are in §13.1ES; 501–510 in §13.1ER; 491–500 in §13.1EQ; 481–490 in §13.1EP. |
| Evidence examined | Compare API page 9: positions 521–530 are ten consecutive single-parent commits. Current main before this checkpoint: b840e3e48dede03bbb150edb91a9c95922f59e62; PR #151 HEAD remains an ancestor (main ahead 4,408 / behind 0). Read current-main scanner, attachment repository, source tests, PostgreSQL acceptance harness, ClamAV config factory, .env.example, server README and donor roadmap. |
| Changes made | Added §13.1ET to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md with per-commit dispositions and current-main ClamAV timeout/concurrency/PostgreSQL/configuration reconciliation. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Scanner timeout/concurrency and fail-closed source logic are present. Source/unit tests exist but were not run. Attachment-specific PostgreSQL acceptance from the PR branch is absent from current-main tests/postgres-acceptance.mjs; migration 058 remains deferred. Current docs use CLAMAV_HOST names while the unmounted scanner factory expects KEY_ATTACHMENT_CLAMAV_* names. |
| Blockers / decisions | Attachment capability remains NOT MOUNTED / SCHEMA DEFERRED / POSTGRES ACCEPTANCE ABSENT / PROVIDERS UNPROVISIONED / ACCEPTANCE NOT_RUN. Do not wire or enable the scanner as part of this inventory item. Resolve env naming and stale documentation only in a bounded documentation/configuration reconciliation. Positions 531–717 remain. |
| Next action | Inventory global PR #151 commit positions 531–540 from Compare API page 9, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


## Session checkpoint — PR #151 positions 501–510

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 501–510 in §13.1ER. Positions 491–500 are in §13.1EQ; 481–490 in §13.1EP. |
| Evidence examined | Compare API page 51; all ten commit diffs; current-main Event Core server/runtime/repository/scanner source and active migration manifest. |
| Changes made | Added §13.1ER to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Positions 504–509 add candidate ClamAV scanning, storage read/promotion and scan-gated repository lifecycle. Position 510 only injects an optional scanner into a runtime factory; it does not provision/configure a scanner in the server entrypoint. Current main has scanner/content-validation source but active runtime composition is still absent; migration 058 is not in the active manifest. |
| Dispositions | Merge duplicate audit and roadmap additions (501/502); keep semantic correction (503); keep scanner/storage/repository code and tests as candidate work; postpone migration 058; keep 510 as incomplete wiring only. |
| Verification | Static source/diff inspection only. No tests, Actions, database, migrations, scanner service, storage provider, browser or runtime was run. |
| Next action | Inventory global PR #151 positions 511–520 from Compare API page 52, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 21)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 531–540 in §13.1EU. Positions 521–530 are in §13.1ET; 511–520 in §13.1ES; 501–510 in §13.1ER. |
| Evidence examined | Compare API page 9: positions 531–540 are ten consecutive single-parent commits. Read current-main ClamAV scanner, content validator, attachment repository, scanner factory, scan-recovery module, standalone background-worker, unit/source tests, PostgreSQL acceptance harness, .env.example and donor roadmap. |
| Changes made | Added §13.1EU to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. Corrected §13.1ER: current-main background-worker.mjs imports and invokes createAttachmentScanRecovery; worker launch/deployment is not verified. No application code, SQL, config, migration activation, branch or PR was changed. |
| Verification | Current main uses a one-scan process cap; content/OOXML validation source and unit tests are present. The standalone background-worker entrypoint runs stale-scan recovery in source, but server.mjs does not launch it and no worker process/deployment was verified. PostgreSQL scan-state acceptance is absent; migration 058 remains deferred. |
| Blockers / decisions | Attachment capability remains NOT MOUNTED / SCHEMA DEFERRED / POSTGRES ACCEPTANCE ABSENT / S3+CLAMAV PROVIDERS UNPROVISIONED / WORKER LAUNCH UNVERIFIED / ACCEPTANCE NOT_RUN. Do not enable attachment endpoints or alter the one-scan cap. Positions 541–717 remain. |
| Next action | Inventory global PR #151 commit positions 541–550 from Compare API page 10, then continue in ten-commit batches through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 22: inventory deduplication)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | PR #151 positions 531–540 are recorded in §13.1EU. §13.1ER covers positions 501–510; its current-main worker/source reconciliation is now a distinct §13.1ER.1 addendum. Duplicate position tables were removed. |
| Changes made | Deduplicated the second §13.1ER table, retained its current-main attachment source/worker findings as §13.1ER.1, and aligned the first §13.1ER compare reference to page 51. No application code, SQL, config, migration, branch or PR was changed. |
| Current state | Attachment scanner/content validation source exists; recovery source is wired into the standalone background-worker entrypoint, but worker launch is unverified. HTTP/BFF/UI routes and active schema remain absent/deferred. Current one-scan process cap is retained. |
| Next action | Continue with global PR #151 commit positions 541–550 from Compare API page 10, then proceed sequentially through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 22)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 541–550 in §13.1EV. Positions 531–540 remain in §13.1EU; 521–530 in §13.1ET; 511–520 in §13.1ES. |
| Evidence examined | Compare API page 54; all ten commit diffs; current-main ClamAV scanner, attachment scanner runtime, content validator, attachment repository, unit tests and PostgreSQL acceptance harness. |
| Changes made | Added §13.1EV to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Positions 547–550 are reflected in current-main content/OOXML validator and tests, but attachment runtime/routes remain unmounted. Branch positions 541–543 propose concurrency default 2/max 16; current main remains capped at one scan per process. Position 546's PostgreSQL acceptance claim is not supported by current-main acceptance tests; migration 058 remains deferred. |
| Dispositions | Keep validator and tests; keep corrected scanner fixture; do not port higher concurrency defaults; correct donor roadmap's unsupported PostgreSQL acceptance claim. |
| Verification | Static source/diff inspection only. No tests, Actions, PostgreSQL, migrations, S3, ClamAV, browser or runtime was run. |
| Next action | Inventory global PR #151 positions 551–560 from Compare API page 55, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 23)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 541–550 in §13.1EV. Positions 541–550 are in §13.1EV; 531–540 in §13.1EU. |
| Evidence examined | Compare API page 55; all ten commit diffs; current-main stale-scan recovery module, background worker, attachment repository, content validator, scanner, recovery unit tests, PostgreSQL acceptance harness, migration manifest and deployment note. |
| Changes made | Added §13.1EW to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Current main contains stale-scan recovery and background-worker scheduling, recovery unit tests, bounded OOXML XML-part memory and tombstone-first deletion. Donor PostgreSQL acceptance assertion at 555 is absent from current-main acceptance harness. Position 557's concurrency default of four conflicts with current-main one-scan safety cap. Positions 559–560 are empty/no-diff commits. |
| Dispositions | Keep recovery/worker, unit tests, OOXML bound and tombstone-first deletion; retain 555 as donor-only acceptance work; reject concurrency increase; retain empty commits as provenance only. |
| Verification | Static source/diff inspection only. No tests, Actions, PostgreSQL, migrations, S3, ClamAV, browser or runtime was run. |
| Next action | Inventory global PR #151 positions 561–570 from Compare API page 56, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 24)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 561–570 in §13.1EX. Positions 551–560 are in §13.1EW; 541–550 in §13.1EV. |
| Evidence examined | Compare API page 56; all ten commit diffs; current-main recovery module/unit tests, OOXML validator, active migration manifest, ClamAV guide, server `.env.example`, Event Core README and donor implementation roadmap. |
| Changes made | Added §13.1EX to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Current main has migration-guarded stale-scan recovery and tests, plus ZIP local-header consistency validation. Donor positions 567–568 are not reflected in current-main sample env/README. Donor roadmap §6L overstates current-main PostgreSQL acceptance and carries obsolete concurrency defaults; current main retains one scan per process. |
| Dispositions | Keep migration guard/tests and ZIP validation; retain donor-only documentation 567–568 for provenance; correct roadmap §6L; reject concurrency 2/4 defaults. |
| Verification | Static source/diff inspection only. No tests, Actions, PostgreSQL, migrations, S3, ClamAV, browser or runtime was run. |
| Next action | Inventory global PR #151 positions 571–580 from Compare API page 57, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 24)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 571–580 in §13.1EY. Positions 561–570 are in §13.1EX; 551–560 in §13.1EW. |
| Evidence examined | Compare API page 58 (`per_page=10`): ten consecutive single-parent commits. Read current-main S3 adapter/tests, attachment repository scan tests, OOXML validator, attachment architecture doc and donor-audit tree presence. |
| Changes made | Added per-commit dispositions and ETag/OOXML/concurrency reconciliation to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1EY. No code, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Verification | Conditional promotion/ETag race checks and corrected OOXML validation are present. Current pipeline concurrency is one; two-concurrent test is superseded. Current architecture doc distinguishes candidate source from missing main runtime/HTTP/UI/schema/dependencies. Donor audit remains absent. |
| Blockers / decisions | Preserve one-scan cap and fail-closed object promotion. No production acceptance. Continue sequentially. No tests, Actions, runtime, browser, database, migrations, S3, ClamAV or deployment. Positions 581–717 remain. |
| Next action | Inventory global PR #151 commit positions 581–590 from Compare API page 59, then continue sequentially through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 25)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 571–580 in §13.1EY. Positions 561–570 are in §13.1EX; 551–560 in §13.1EW. |
| Evidence examined | Compare API page 57; all ten commit diffs; current-main attachment repository, S3 adapter, scanner, scan-gate tests and S3 adapter tests. |
| Changes made | Added §13.1EY to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Current main contains scan-safe deletion and ETag-bound HEAD/GET/promotion controls with tests. Donor positions 563–566 raise concurrency to two; current main retains one active full processing pipeline per process. |
| Dispositions | Keep positions 571–572 and 577–580; reject the concurrency increase and its matching test/documentation expectations at 573–576. |
| Verification | Static source/diff inspection only. No tests, Actions, PostgreSQL, migrations, S3, ClamAV, browser or runtime was run. |
| Next action | Inventory global PR #151 positions 581–590 from Compare API page 58, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Session checkpoint — 2026-12-24 (continuation 26)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 581–590 in §13.1EZ. Positions 571–580 are in §13.1EY; 561–570 in §13.1EX. |
| Evidence examined | Compare API page 58; all ten commit diffs; current-main S3 adapter/repository/validator/scanner, focused tests and attachment architecture contract. |
| Changes made | Added §13.1EZ to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Current main has ETag-bound HEAD/GET/conditional promotion, OOXML root/part validation and final one-scan-per-process caps. Position 588's two-operation test is an intermediate state superseded by positions 589–590. Architecture contract now separates candidate source from unintegrated runtime/HTTP/UI/schema. |
| Dispositions | Keep positions 581–587 and 589–590; mark position 588 as superseded; retain donor audit/architecture provenance. |
| Verification | Static source/diff inspection only. No tests, Actions, PostgreSQL, migrations, S3, ClamAV, browser or runtime was run. |
| Next action | Inventory global PR #151 positions 591–600 from Compare API page 59, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Session checkpoint — 2026-12-24 (continuation 27)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 591–600 in §13.1FA. Positions 581–590 are in §13.1EZ; 571–580 in §13.1EY. |
| Evidence examined | Compare API page 59; all ten commit diffs; current-main Event Core .env.example, scanner/repository/server, validator tests, scan-gate tests, ClamAV guide and architecture/roadmap records. |
| Changes made | Added §13.1FA to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Current main has the one-scan cap, docs and tests, plus valid XLSX/arbitrary-ZIP fixtures. Donor server scanner construction/injection is absent from current main. Donor roadmap's PostgreSQL acceptance assertion is not present in current-main acceptance harness; migration 058 remains deferred. |
| Dispositions | Keep single-scan controls and OOXML tests; keep server wiring as donor-only; correct roadmap's PostgreSQL acceptance claim; retain position 600 as no-diff history. |
| Verification | Static source/diff inspection only. No tests, Actions, PostgreSQL, migrations, S3, ClamAV, browser or runtime was run. |
| Next action | Inventory global PR #151 positions 601–610 from Compare API page 60, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 23)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 551–560 in §13.1EW. Positions 541–550 are in §13.1EV. |
| Evidence examined | Compare API page 55; all ten commit records; current-main scan recovery module, background worker, OOXML validator, ClamAV scanner, attachment repository, unit tests, PostgreSQL acceptance test, package.json, active migration manifest and ClamAV deployment note. |
| Changes made | Added §13.1EW to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Current main contains stale scan recovery source and worker call site, but recovery safely skips when attachment schema is absent; active manifest remains 001–025 and no worker start script/process activation was verified. Donor PostgreSQL attachment acceptance test is absent from current main. OOXML cap and tombstone-before-delete are present; durable storage-cleanup retry remains missing. Commits 559–560 are empty. |
| Dispositions | Keep source/unit tests/OOXML bound/one-scan cap/tombstone ordering; defer donor PostgreSQL test pending schema and authorization; no-op for empty commits 559–560. |
| Verification | Static source/commit inspection only. No tests, Actions, PostgreSQL, migrations, worker, S3, ClamAV, browser or runtime was run. |
| Next action | Inventory global PR #151 positions 561–570 from Compare API page 56, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 25: PR #151 index reconciliation)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Correction | Reconciled the attachment sequence against exact Compare API pages and SHA order. Canonical mapping: §13.1EU = 531–540 (page54); §13.1EV = 541–550 (page55); §13.1EW = 551–560 (page56); §13.1EX = 561–570 (page57); §13.1EY = 571–580 (page58); §13.1EZ = 581–590 (page59). Removed duplicate/mislabelled tables and shifted position labels to the verified global commit sequence. The two-scan intermediate commits are 563–566, not 573–576. |
| Last completed step | Classified global PR #151 positions 581–590 in §13.1EZ. |
| Evidence examined | Rechecked Compare API pages 54–59 with `per_page=10`; confirmed commit SHA sequence for each ten-commit range. Verified position 590 (`9c24409`) has the same tree SHA as its parent and is an empty/no-diff commit. |
| Changes made | Rebuilt §13.1EU–EZ with the correct SHA-to-position mapping, removed duplicate EY/EZ tables, moved the scan-safe deletion/concurrency proposal batch into §13.1EX, and moved the single-scan/OOXML batch into §13.1EZ. Corrected the concurrency range to 563–566. No application code, SQL, config, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Current findings | Current main preserves one full attachment-processing pipeline per process. Positions 563–566 are an intermediate two-scan proposal and are superseded by later single-scan commits. ETag-bound object promotion, object-replacement protection, OOXML root checks and single-scan tests are present in source. Attachment runtime/HTTP/UI/schema/provider gates remain open. |
| Next action | Inventory global PR #151 commit positions 591–600 from Compare API page 60, then continue sequentially through position 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 24)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 561–570 in §13.1EX. Positions 551–560 are in §13.1EW. |
| Evidence examined | Compare API page 56; all ten commit diffs; current-main recovery/validator source and tests, .env.example, Event Core README, donor implementation roadmap §6L, and ClamAV attachment contract. |
| Changes made | Added §13.1EX to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Recovery guard and ZIP local-header consistency checks are present. Current .env.example lacks the documented recovery-worker settings; Event Core README lacks the concise validation/recovery section. Donor roadmap §6L has stale concurrency and PostgreSQL acceptance claims. Current ClamAV contract correctly retains one-scan policy and not-deployed boundary. |
| Dispositions | Keep source/tests/ClamAV contract; correct roadmap §6L; record .env.example and README alignment tasks for a later controlled documentation/config update. |
| Verification | Static source/diff inspection only. No tests, Actions, PostgreSQL, migrations, worker, S3, ClamAV, browser or runtime was run. |
| Next action | Inventory global PR #151 positions 571–580 from Compare API page 57, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 28)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 601–610 in §13.1FB. Positions 591–600 are in §13.1FA; 581–590 in §13.1EZ. |
| Evidence examined | Compare API page 60; all ten commit records/diffs; current-main Event Core migration manifest/files, attachment repository, deal lifecycle repository, CRM HTTP handler, runtime/server, Local Admin proxy and tests; donor proxy at position 609 inspected for structural integrity. |
| Changes made | Added §13.1FB to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Manager-review repository source is partially present in current main, but migrations 058/059 are absent; runtime and HTTP routes are not composed; deal lifecycle does not require manager approval. Positions 607–610 are donor-only; position 609's 1,494-line proxy is structurally corrupted by repeated route/function fragments and must not be copied. Position 601 is empty. |
| Dispositions | Keep one-scan policy; mark 601 no-op; retain current-main review repository source as incomplete; defer migration, deal-signing gate and routes; reject donor proxy as-is; do not treat donor tests as current-main acceptance. |
| Verification | Static source, diff and tree inspection only. No tests, Actions, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 611–620 from Compare API page 61, then continue sequentially through 717. Separately reconcile duplicate inventory headings and stale checkpoint ordering without losing evidence. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 25)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 571–580 in §13.1EY. Positions 561–570 are in §13.1EX. |
| Evidence examined | Compare API page 57; all ten commit diffs; current-main attachment repository, S3 adapter, scanner, source-contract/unit tests and deferred migration 058 path. |
| Changes made | Added §13.1EY to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Current main has active-scan deletion protection, one-scan full pipeline cap and ETag-bound validation/read/promotion. Donor concurrency limits 2/4 are superseded. Current-main crm-attachment-scan-gate.test.mjs has two static defects: migration path points to absent active-root file, and promoteObject regex omits sourceETag. |
| Dispositions | Keep current-main safety controls and tests; reject higher concurrency; record source-contract test repairs for later authorized implementation. |
| Verification | Static source/diff inspection only. No tests, Actions, S3, PostgreSQL, migrations, browser or runtime was run. |
| Next action | Inventory global PR #151 positions 581–590 from Compare API page 58, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 26)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 581–590 in §13.1EZ. Positions 571–580 are in §13.1EY. |
| Evidence examined | Compare API page 58; all ten commit diffs; current-main validator, attachment repository, S3 adapter, scanner, focused tests and files/attachments architecture contract. |
| Changes made | Added §13.1EZ to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | ETag-bound HEAD/GET/conditional promotion, OOXML root/empty-entry validation and the one-scan cap are present in current main. The canonical architecture contract correctly separates candidate source from unintegrated runtime/HTTP/UI/schema. The refreshed donor transfer audit is not found at its recorded current-main path. |
| Dispositions | Keep source/tests/architecture contract and one-scan cap; retain position 585 as donor-only evidence pending provenance/path reconciliation. |
| Verification | Static source/diff inspection only. No tests, Actions, PostgreSQL, migrations, S3, ClamAV, browser or runtime was run. |
| Next action | Inventory global PR #151 positions 591–600 from Compare API page 59, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 27)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 591–600 in §13.1FA. Positions 581–590 are in §13.1EZ. |
| Evidence examined | Compare API page 59; all ten commit diffs; current-main .env.example, ClamAV contract, scanner/server source, OOXML tests and attachment architecture documentation. |
| Changes made | Added §13.1FA to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Final one-scan cap is consistent in current source/tests/contract. .env.example remains incomplete. Donor server scanner wiring is not in current main. Roadmap still incorrectly says configurable up to 16 and claims unsupported PostgreSQL attachment acceptance. Valid XLSX/ZIP test sources are present; commit 600 is empty. |
| Dispositions | Keep current one-scan policy/tests/OOXML fixtures/contract; donor-only for 595; update .env.example and roadmap later; no-op for 600. |
| Verification | Static source/diff inspection only. No tests, Actions, PostgreSQL, migrations, S3, ClamAV, browser or runtime was run. |
| Next action | Inventory global PR #151 positions 601–610 from Compare API page 60, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 29: PR #151 Compare API index correction)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Correction | Compare API page numbers with `per_page=10` map as follows: page 60 = positions 591–600; page 61 = positions 601–610; page 62 = positions 611–620. The prior continuation 28 incorrectly treated page 60 as positions 601–610. Its referenced §13.1FB table begins with `2a674b4` and ends with `fba04f6`, which are positions 591–600. It is not evidence that 601–610 were complete. |
| Last completed step | Classified global PR #151 positions 601–610 in new §13.1FC of `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. The previous §13.1FB table is reinterpreted as positions 591–600. |
| Evidence examined | Exact Compare API ordered SHA sequence for positions 561–610; all ten position-601–610 commit diffs; current-main attachment repository/tests, active migration manifest and deferred SQL directory, deal repository/acceptance fixture, CRM HTTP handler, Local Admin and ClamAV attachment contract. |
| Changes made | Appended §13.1FC with the canonical page-to-position mapping, explicit correction of the mislabelled/duplicate prior sections, and dispositions for positions 601–610. No prior inventory evidence was deleted. Updated only repository inventory/release-control documentation. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branches or PRs were changed. |
| Key findings | Repository-level manager-review methods and focused unit tests are present in current main, but migration 059 is deferred, active manifest remains 001–025, and HTTP/UI integration is absent. Current-main deal signing does not require manager approval; donor migration 060 and current ClamAV contract retain optional evidence. Positions 602–610 are not current-main PostgreSQL/HTTP/UI acceptance. |
| Dispositions | Keep current-main repository source/unit-test evidence as incomplete; defer migration and acceptance; do not adopt mandatory manager approval for signing; retain donor UI/routes as provenance only. |
| Verification | Static commit/diff/tree/source inspection only. No tests, Actions, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 611–620 from Compare API page 62, then continue sequentially through 717. Use exact SHA sequence and explicit position range; do not equate page number with position number. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 28)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 601–610 in §13.1FB. Positions 591–600 are in §13.1FA. |
| Evidence examined | Compare API page 60; all ten commit diffs; current-main attachment repository, deal-lifecycle repository, CRM HTTP handler, Local Admin proxy/tests, architecture contract and deferred migration status. |
| Changes made | Added §13.1FB to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Manager-review repository methods are present but schema 059 is deferred and routes are not wired. Donor position 606 makes manager approval mandatory for signed-contract confirmation, contradicting the canonical policy that review is optional and not a legal/signing gate. Large BFF rewrite remains donor-only. |
| Dispositions | Keep one-scan policy; defer optional manager-review schema/API/UI; reject position 606; separately audit the large BFF rewrite; no-op for empty position 601. |
| Verification | Static source/diff inspection only. No tests, Actions, PostgreSQL, migrations, S3, ClamAV, browser or runtime was run. |
| Next action | Inventory global PR #151 positions 611–620 from Compare API page 61, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 29)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 611–620 in §13.1FC. Positions 601–610 are in §13.1FB. |
| Evidence examined | Compare API page 61; all ten commit diffs; current-main attachment/deal repositories, CRM HTTP handler, Local Admin app/proxy, deferred migration status and canonical attachment architecture contract. |
| Changes made | Added §13.1FC to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Repository-level manager-review methods exist but depend on deferred migration 059 and are not exposed in current-main HTTP/BFF/UI. The donor test/docs changes at 614/620 make manager approval mandatory for signed-contract confirmation, contradicting the canonical policy that review is optional and not a legal/signing gate. |
| Dispositions | Keep optional review feature artifacts as donor-only; defer schema/routes/UI; reject mandatory signing approval at 614 and 620. |
| Verification | Static source/diff inspection only. No tests, Actions, PostgreSQL, migrations, browser, runtime, S3 or ClamAV was run. |
| Next action | Inventory global PR #151 positions 621–630 from Compare API page 62, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 29)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; PR #151 chronological inventory |
| State | ACTIVE |
| Position mapping | Use §13.1FC as authoritative: Compare API page 56 = positions 551–560; page 57 = 561–570; page 58 = 571–580; page 59 = 581–590; page 60 = 591–600; page 61 = 601–610; page 62 = 611–620. Page number must not be copied directly as the starting position. |
| Last completed step | Classified global PR #151 positions 611–620 in §13.1FD. Positions 601–610 are classified in §13.1FC. |
| Correction to prior checkpoint | Continuation 28 incorrectly labelled page 60 as positions 601–610. It is superseded: page 60 is positions 591–600; page 61 is positions 601–610. The exact ordered SHA sequence is controlling. |
| Evidence examined | Compare API page 62; all ten commit diffs; current-main Event Core README, architecture/ClamAV contracts, deal lifecycle, migration manifest, Local Admin app/proxy/tests; donor proxy at positions 618 and 619. |
| Changes made | Added §13.1FD to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Donor manager-review docs claim mandatory approval, conflicting with current-main optional-evidence policy. Deal upload/review UI and proxy routes are donor-only. Position 618 is a corrupted proxy intermediate; 619 restores a compact 191-line allowlist, still not integrated in current main. Position 620 UI still requires approved attachment before offering contract_signed and conflicts with optional evidence. |
| Dispositions | Keep donor UI/docs as provenance; keep 619 as clean donor source only; mark 618 superseded; reject mandatory manager approval as a signing prerequisite; correct donor UI before transfer. |
| Verification | Static source/diff inspection only. No tests, Actions, PostgreSQL, migrations, S3, ClamAV, browser, runtime or deployment was run. |
| Next action | Inventory global PR #151 positions 621–630 from Compare API page 63, using §13.1FC mapping. Continue through 717 without restarting prior audits. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 30)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 621–630 in §13.1FD. Positions 611–620 are in §13.1FC. |
| Evidence examined | Compare API page 62; all ten commit diffs; current-main attachment intent response, CRM HTTP/proxy/UI, canonical attachment architecture and donor proxy snapshots. |
| Changes made | Added §13.1FD to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Donor deal upload UI expects intent.item.id, but the repository returns attachment.id under attachment; this is a concrete API contract mismatch. Current main has no attachment HTTP/proxy/UI integration. Proxy position 628 is malformed; 629 restores an explicit allowlist. Documentation positions 621–624 repeat the rejected mandatory manager-review signing gate. |
| Dispositions | Keep donor UI only after API contract repair and integration review; reject broken proxy 628; retain 629 as donor repair only; remove mandatory manager-review signing semantics; preserve conditional evidence UI only after policy decoupling. |
| Verification | Static source/diff inspection only. No tests, Actions, browser, API runtime, PostgreSQL, migrations, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 631–640 from Compare API page 63, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 32: PR #151 positions 621–630)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 621–630 in §13.1FE. Positions 611–620 are in §13.1FD; 601–610 are in the canonical mapping recorded in §13.1FC. |
| Evidence examined | Compare API page 63 with `per_page=10`; all ten commit diffs; current-main OOXML validator/tests, schema test and migration manifest, Local Admin app/CSS/proxy/tests, ClamAV attachment contract and canonical architecture document. |
| Changes made | Added §13.1FE to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Positions 626 and 628's OOXML overlap/symlink hardening and tests are already present in current main. Position 630's exact-origin CORS policy is already documented in current main. Positions 621, 623, 625 and 627 remain candidate UI/docs; 622 depends on deferred migration 059; 629 tests proxy routes not present in current main. |
| Dispositions | Keep existing OOXML controls/tests and CORS contract; retain UI and proxy additions as donor-only; do not activate migration 059 or count donor schema/proxy tests as current-main acceptance. Preserve optional-evidence/no-mandatory-review signing policy. |
| Verification | Static commit/diff/current-main source inspection only. No tests, Actions, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 631–640 from Compare API page 64, then continue sequentially through 717. Keep using the exact ordered SHA list and canonical page-to-position mapping. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 31)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 631–640 in §13.1FE. Positions 621–630 are in §13.1FD. |
| Evidence examined | Compare API page 63; all ten commit diffs; current-main OOXML validator/tests, schema test and deferred migration, Local Admin app, canonical attachment contract and ClamAV deployment document. |
| Changes made | Added §13.1FE to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | OOXML overlap/symlink protection and tests are present. Manager-review migration test and deal UI/proxy changes remain donor-only. Upload response-shape defect persists. Exact-origin CORS policy is correctly documented. Donor docs repeat mandatory manager approval and attempt to add AI provider selection as a V1 gate; both conflict with current product boundaries. |
| Dispositions | Keep OOXML hardening/tests and exact-origin CORS; defer manager-review schema test; donor-only for UI/proxy additions; reject mandatory signing review and AI-provider expansion of V1 gates. |
| Verification | Static source/diff inspection only. No tests, Actions, browser, API runtime, PostgreSQL, migrations, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 641–650 from Compare API page 64, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 32)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 641–650 in §13.1FF. Positions 631–640 are in §13.1FE. |
| Evidence examined | Compare API page 64; all ten commit diffs; current-main OOXML validator/tests, Local Admin app, canonical attachment architecture, PR-level implementation inventory and ClamAV contract. |
| Changes made | Added §13.1FF to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Local ZIP CRC/size validation and tests are present in main. Position 643 fixes the donor upload response mismatch but is not in main. Position 650 updates PR-head inventory only. Multiple donor docs/tests still require manager approval for signing, contrary to current product policy. |
| Dispositions | Keep ZIP hardening/tests; retain upload response fix as donor-only; treat status addenda as provenance only; reject mandatory review gate; keep AI outside V1. |
| Verification | Static source/diff inspection only. No tests, Actions, browser, API runtime, PostgreSQL, migrations, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 651–660 from Compare API page 65, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 33)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; PR #151 chronological inventory |
| State | ACTIVE |
| Canonical mapping | §13.1FC is authoritative: page 63 = positions 621–630; page 64 = positions 631–640; page 65 = positions 641–650. The second §13.1FE block that labels page-63 SHAs as positions 631–640 is a duplicate/mislabelled historical block, not a new batch. |
| Last completed step | Classified global PR #151 positions 631–640 in §13.1FF. Positions 621–630 are covered by the canonical page-63 block; 611–620 by §13.1FD; 601–610 by §13.1FC. |
| Correction to prior checkpoint | The earlier checkpoint that pointed from positions 621–630 to page 63 is superseded. Page 63 is 621–630; the next range 631–640 is page 64. Use exact SHA sequence and §13.1FC mapping. |
| Evidence examined | Compare API page 64; all ten commit diffs; current-main OOXML validator/tests, Local Admin app, deal acceptance fixture, attachment architecture/ClamAV docs and PR #151 inventory artifact. |
| Changes made | Added §13.1FF to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Local-header CRC/size validation is present in main, but its dedicated regression test is absent. Position 633 fixes the donor upload-intent response property. Deal UI and related docs remain donor-only. Position 640's source recheck is donor-branch evidence and conflicts with actual current-main runtime/UI composition and the optional-evidence policy. |
| Dispositions | Keep source validation; record test gap; retain upload response fix as candidate only; reject mandatory review gate; scope donor UI/docs to PR branch; correct current-main PR #151 inventory document's branch/main scope separately. |
| Verification | Static source/diff inspection only. No tests, Actions, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 641–650 from Compare API page 65, using §13.1FC mapping. Continue through 717 without restarting prior audits. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 31)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; PR #151 chronological inventory |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 631–640 in §13.1FF. Positions 621–630 are in §13.1FE; positions 611–620 are in the first §13.1FD block. |
| Position-mapping correction | The second block previously headed “§13.1FD … positions 621–630” repeats the exact SHA sequence already classified in §13.1FD as positions 611–620. It is now explicitly marked as a superseded duplicate, not a second batch. Use §13.1FE for the verified 621–630 sequence and §13.1FF for 631–640. |
| Evidence examined | Compare API page 64; all ten commit diffs; current-main OOXML validator/tests, deal-lifecycle repository/tests, files-and-attachments architecture contract, Local Admin app and auth proxy. |
| Changes made | Added §13.1FF to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`; marked the duplicate §13.1FD block as superseded. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Positions 631–632 are already present in current-main OOXML validation/test source. Position 636's ETag-bound promotion contract is already documented in main. Position 633 is a valid donor UI response-shape correction but no attachment UI exists in current main. Position 635 and position 640 repeat the rejected mandatory manager-review signing gate. Candidate UI/proxy claims in 634 and 637–640 are not current-main integration evidence. |
| Dispositions | Keep existing OOXML hardening/tests; retain donor UI fix/docs as provenance only; preserve ETag contract as already reconciled; reject mandatory manager-review signing semantics; keep attachment UI/routes donor-only until separately authorized and integrated. |
| Verification | Static source/diff inspection only. No tests, Actions, PostgreSQL, migrations, browser, API runtime, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 641–650 from Compare API page 65, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 35: PR #151 positions 631–640 index correction)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Correction | The preceding §13.1FE heading said positions 631–640, but its SHA rows `199cb63`–`e23d2c8` are positions 621–630 (Compare API page 63, `per_page=10`). Actual positions 631–640 are `b22a91a`–`ed4fd1b` (page 64). The prior checkpoint's next page 64 for positions 641–650 was also off by one; positions 641–650 are page 65. The new §13.1FF records the correction and actual 631–640 batch. |
| Last completed step | Classified global PR #151 positions 631–640 in §13.1FF. |
| Evidence examined | Compare API page 64; all ten commit diffs; current-main OOXML validator/tests, attachment repository, CRM HTTP/runtime/server, Local Admin app/proxy, migration manifest, canonical architecture, donor roadmap and PR-level implementation inventory. |
| Changes made | Added §13.1FF with canonical SHA-to-position correction and current-main dispositions. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Local-header CRC/size validation and tests are present in main. Upload-intent response-shape fix is donor UI only. PR branch has evolved attachment runtime/UI/API, but PR #151 remains CLOSED / NOT MERGED; current main still lacks attachment runtime composition, HTTP routes and Local Admin UI. Mandatory manager approval and AI/OCR as a V1 gate remain rejected. |
| Dispositions | Keep existing validator/test work; preserve donor UI/docs/API specification with explicit scope labels; reject mandatory review gate and AI/OCR scope expansion. |
| Verification | Static commit/diff/current-main source inspection only. No tests, Actions, browser, API runtime, PostgreSQL, migrations, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 641–650 from Compare API page 65, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 34: PR #151 positions 651–660)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; PR #151 chronological inventory |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 651–660 in §13.1FG of REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. |
| Evidence examined | Compare API page 65 (base 27124329e1b2cd1e0f994f1a0991fbcebb117a45, head 1fa2084685d6b5cb7eb2436139e1cf3542be9880; 717 total commits); all ten commit diffs; final candidate-head storage factory/server/package/env/test files; exact current-main blob comparison. |
| Key findings | Current main contains the lazy-loaded fail-closed S3 factory (position 653) and its fail-closed configuration test (658), but current-main server.mjs does not wire the factory or inject attachmentStorage. Candidate PR head adds server wiring and AWS dependencies, but package.json declares AWS SDK packages absent from package-lock.json, making the clean-install pair inconsistent. Candidate env settings and final server-wiring test remain donor-only. |
| Dispositions | Keep the current lazy-loaded factory and config tests; do not claim active S3 runtime integration; retain candidate wiring/env/test changes as donor-only pending explicit integration decision and lockfile regeneration in a trusted registry-connected environment. No npm ci or tests were run. |
| Changes made | Added §13.1FG to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md (commit 88dc5082cc8f33e3698966860000aeba1b690710). No application code, SQL, config, tests, Actions, runtime, browser, database, migrations, deployment, branches or PRs were changed. |
| Verification | Static commit/diff/current-main blob comparison and candidate-head file inspection only. No tests, npm install/ci, Actions, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 661–670 from Compare API page 66, preserving the exact base/head SHA sequence. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 34)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; PR #151 chronological inventory |
| State | ACTIVE |
| Canonical mapping | §13.1FC controls: page 65 = positions 641–650; page 66 = positions 651–660; page 67 = positions 661–670. The existing §13.1FG block that labels page-65 S3-factory SHAs as positions 651–660 is misnumbered and must not be treated as a separate batch. |
| Last completed step | Classified global PR #151 positions 651–660 in §13.1FH. Positions 641–650 are covered by the page-65 sequence; 631–640 by §13.1FF; 621–630 by the canonical page-63 sequence. |
| Correction to prior checkpoint | The earlier checkpoint that labelled page 65 as positions 651–660 is superseded. Page 65 is 641–650; page 66 is 651–660. Use exact SHA sequence and §13.1FC mapping. |
| Evidence examined | Compare API page 66; all ten commit diffs; current-main product/architecture/PR151 inventory docs, deal lifecycle repository/tests, CRM HTTP/runtime, active migration manifest and deferred migrations 056/060. |
| Changes made | Added §13.1FH to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Developer-handoff scope and optional signed-contract evidence are reflected in current-main docs and repository/unit-test source. The repository is not composed in the active runtime, HTTP endpoint is absent, and migrations 056/060 remain deferred. Page-65 S3 factory section was misnumbered; current main still lacks server S3 wiring/dependencies/provider. |
| Dispositions | Keep product rule and optional-evidence repository/unit test; retain HTTP route/test as donor-only; preserve deferred migrations; do not claim S3 wiring from donor documentation. |
| Verification | Static source/diff/document inspection only. No tests, Actions, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 661–670 from Compare API page 67, using §13.1FC mapping. Continue through 717 without restarting prior audits. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 36)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; PR #151 chronological inventory |
| State | ACTIVE |
| Canonical mapping | Compare API page 65 = positions 641–650; page 66 = 651–660; page 67 = 661–670; page 68 = 671–680. Use the exact ordered SHA sequence, not duplicate/mislabelled historical headings. |
| Last completed step | Classified global PR #151 positions 671–680 in §13.1FI. |
| Evidence examined | Compare API page 67; all ten commit diffs; current-main lifecycle repository/tests, runtime composition, CRM HTTP handler, PostgreSQL acceptance, deferred migrations 056/060, Local Admin app and canonical product-policy docs. |
| Key findings | Optional evidence semantics are present in current-main repository source, but deal-lifecycle HTTP/runtime/UI integration is absent. Migration 060 and PostgreSQL/UI acceptance changes remain deferred candidate work. Developer legal handoff and optional internal review are already reflected in current-main policy documents. |
| Changes made | Added §13.1FI to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application source, SQL, config, tests, Actions, runtime, browser, database, migrations, deployment, branches or PRs were changed. |
| Verification | Static commit/diff/source/document inspection only. No tests, Actions, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 681–690 from Compare API page 68, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 36)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 681–690 in §13.1FJ. Positions 671–680 are in §13.1FI. |
| Evidence examined | Compare API page 68; all ten commit diffs; current-main deal lifecycle source/tests, signed-contract design, roadmap, PR inventory, ClamAV contract and Decision Register. |
| Changes made | Added §13.1FJ to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Future signed-date guard/test are already in main. Developer-handoff and optional-evidence policy is already reflected in canonical docs. Main Decision Register lacks the signed-contract clarification; Event Core README could use a concise corrected status. Standalone scope/transfer audits are donor-only and would duplicate current docs. |
| Dispositions | Keep existing source/tests/policy; record Decision Register and README alignment tasks; do not duplicate donor audits. |
| Verification | Static source/diff inspection only. No tests, Actions, browser, API runtime, PostgreSQL, migrations, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 691–700 from Compare API page 69, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; PR #151 chronological inventory |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 681–690 in §13.1FJ. Positions 671–680 remain classified in §13.1FI. |
| Evidence examined | Ten consecutive single-parent commits after 5e87b671; signed-contract scope/design docs, candidate Event Core README, candidate lifecycle repository/test, decision register, ClamAV document and PR inventory snapshots. |
| Key findings | Developer legal teams own legal processing; manager confirmation is a commercial milestone; signed_at is mandatory and attachment optional. Future signed dates are rejected with five-minute clock-skew tolerance; source and test are present but unexecuted. PR inventory counts/status remain dated PR-branch evidence. |
| Dispositions | Keep owner-approved developer-handoff policy; retain future-date guard/test as source artifacts; preserve candidate docs with scope labels; do not infer runtime, HTTP/UI, migration or production acceptance. |
| Verification | Static commit/diff/current-main file inspection only. No tests, Actions, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Changes made | Removed duplicate draft sections from the inventory and added §13.1FJ. No application code, SQL, active configuration, branch, ref or PR was changed. |
| Next action | Inventory global PR #151 positions 691–700 from the exact ordered ancestry after 170a0fb5, then continue through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |



### Authoritative session checkpoint — 2026-12-24 (continuation 37)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; PR #151 chronological inventory |
| State | ACTIVE |
| Canonical mapping | Compare API page 67 = positions 661–670; page 68 = positions 671–680; page 69 = positions 681–690. Use exact SHA sequence where old duplicate headings disagree. |
| Last completed step | Classified global PR #151 positions 681–690 in §13.1FJ. |
| Evidence examined | Compare API page 68; ten commit diffs and changed-file paths; current-main lifecycle repository/test, Decision Register, ClamAV contract, signed-contract design, PR implementation inventory and live PR #151 metadata. |
| Key findings | Future-date rejection and its unit test are already present in main. D-INT-06 remains ambiguously worded about “verified signed-contract evidence”; PR #151 inventory top-level status says draft/open despite live state CLOSED / NOT MERGED. The developer-handoff/optional-file rule is already reflected in canonical architecture docs. |
| Dispositions | Keep current-main future-date validation/test; reconcile D-INT-06 and PR #151 metadata in a dedicated documentation pass; retain branch-only research/UI material as provenance; do not treat candidate UI or deferred migrations as main integration. |
| Changes made | Added §13.1FJ to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application source, SQL, config, tests, Actions, runtime, browser, database, migrations, deployment, branches or PRs were changed. |
| Verification | Static commit/diff/source/document/live-PR inspection only. No tests, Actions, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 691–700 from Compare API page 69, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 37: verified PR #151 page map)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; PR #151 chronological inventory |
| State | ACTIVE |
| Canonical mapping | New inventory §13.1FJ is controlling. Compare API page 63 = positions 631–640 (199cb63…e23d2c8); page 64 = 641–650 (b22a91a…ed4fd1b); page 65 = 651–660 (c76a481…609061b); page 66 = 661–670 (b0e60c1…036a8ea); page 67 = 671–680 (f782824…5e87b67); page 68 = 681–690 (5507b96…170a0fb). |
| Correction to prior checkpoint | The later checkpoint that shifted pages 65–68 one range earlier was wrong. It is superseded by the direct Compare API page fetches recorded in §13.1FJ. Do not use page65=641–650 or page68=671–680. |
| Last completed step | Classified global PR #151 positions 671–680 in canonical §13.1FI, identified by first SHA f782824 and last SHA 5e87b67. |
| Evidence examined | Direct Compare API fetches for pages 63–68 with per_page=10, fixed base/head SHAs, all ten ordered SHAs per page; reviewed duplicate/mislabelled §13.1F* sections and their first-SHA identities. |
| Changes made | Added §13.1FJ to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md (commit ae7978c676d7134672a2f5b8b6198a7d119fada3). No source code, SQL, config, tests, Actions, runtime, browser, database, migrations, deployment, branches or PRs were changed. |
| Key findings | The chronological batches through 671–680 are complete. Several repeated/mislabelled §13.1FF–FI blocks exist; duplicate tables must not be counted as new commits. The exact SHA range, not the heading number alone, identifies each batch. |
| Dispositions | Use §13.1FJ as the page map; preserve duplicate evidence pending a dedicated document-consistency pass; do not restart or recount completed ranges. |
| Verification | Static Compare API pagination and document-index comparison only. No tests, Actions, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 681–690 from Compare API page 68, beginning 5507b96 and ending 170a0fb; continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 38: PR #151 positions 681–690)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; PR #151 chronological inventory |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 681–690 in §13.1FK. Positions 671–680 are complete in §13.1FI; canonical page mapping is §13.1FJ. |
| Evidence examined | Compare API page 68, per_page=10, fixed base/head SHA sequence; all ten commit diffs; current-main signed-contract design, Decision Register, Event Core README/ClamAV guide, lifecycle repository/tests and PR implementation inventory. |
| Changes made | Added §13.1FK to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md (commit e9826d7bb5617368c53d282bc909a1bd21b4c611). No application code, SQL, config, tests, Actions, runtime, browser, database, migrations, deployment, branches or PRs were changed. |
| Key findings | Positions 684–685 (future signed-date guard and unit test) are already present in current main. The D-INT-06 Decision Register wording remains ambiguous about optional file evidence; PR inventory status claims about S3/UI remain stale against main source. The standalone scope and Twenty audit documents are absent from main but their policy is already represented elsewhere. |
| Dispositions | Keep current source/design; record D-INT-06 and PR inventory status as documentation follow-ups; retain missing transfer-audit files as donor provenance; do not import duplicate policy docs or claim donor runtime/UI/acceptance. |
| Verification | Static commit/diff/blob/document comparison only. No tests, Actions, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 691–700 from Compare API page 69, continuing sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24 (continuation 38)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; PR #151 chronological inventory |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 691–700 in §13.1FK. Positions 681–690 are in §13.1FJ. |
| Evidence examined | Compare API page 69; all ten commit diffs; current-main roadmap, signed-contract design, workflow map, PR inventory, developer-handoff minimum-slice document and canonical deal-document-register design. |
| Changes made | Added §13.1FK to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Developer-handoff policy and task-scope boundary are present in main. Earlier lifecycle-only and four-event audit-ledger handoff designs are superseded by the canonical manual deal-document register design (migration 066, feature-branch candidate, NOT_APPLIED). PR metadata snapshot 679/138 is superseded by 717/141. |
| Dispositions | Keep policy/task boundary; donor-only for UI label; mark earlier handoff designs superseded; retain stale PR counts as historical only. |
| Verification | Static source/diff/document inspection only. No tests, Actions, PostgreSQL, migration, browser, runtime or deployment was run. |
| Next action | Inventory global PR #151 positions 701–710 from Compare API page 70, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 39)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; PR #151 chronological inventory |
| State | ACTIVE |
| Canonical mapping | Compare API page 69 = positions 691–700; page 70 = positions 701–710. Use exact SHA sequence where duplicate historical headings disagree. |
| Last completed step | Classified global PR #151 positions 691–700 in §13.1FL. |
| Evidence examined | Compare API page 69; ten commit diffs and changed-file paths; current-main workflow map, handoff minimum-slice design, signed-contract design, donor roadmap, PR inventory, Local Admin UI and live PR metadata. |
| Key findings | Current main already contains the signed-contract design, workflow-map developer-handoff boundary/task restrictions and handoff minimum-slice design. The latter remains a design recommendation, not implementation. Current-main Local Admin has no lifecycle UI. PR inventory metadata remains stale against live PR #151 state (closed, unmerged, final head 1fa2084, 717 commits). |
| Dispositions | Keep existing workflow/design records; do not add a handoff schema without demonstrated need and owner approval; retain candidate UI as donor-only; refresh PR inventory metadata in a separate documentation pass. |
| Changes made | Added §13.1FL to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application source, SQL, config, tests, Actions, runtime, browser, database, migrations, deployment, branches or PRs were changed. |
| Verification | Static commit/diff/blob/document/live-PR inspection only. No tests, Actions, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 701–710 from Compare API page 70, then continue sequentially through 717. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 36)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; PR #151 chronological inventory |
| State | ACTIVE |
| Canonical mapping | §13.1FC controls the page-to-position sequence. Page 70 = positions 691–700; page 71 = positions 701–710. Verify the exact ordered SHA list before using a page number. |
| Last completed step | Classified global PR #151 positions 691–700 in §13.1FK. Positions 681–690 are in the preceding §13.1FJ checkpoint. |
| Evidence examined | Compare API page 70; all ten commit diffs; current-main PR inventory/roadmap/handoff docs, lifecycle repository/tests, Local Admin app, CRM HTTP/runtime, active migration manifest and deferred migrations 061/066. |
| Changes made | Added §13.1FK to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, configuration, tests, Actions, runtime, browser, database, migrations, deployment, branch or PR was changed. |
| Key findings | Handoff lifecycle states and repository unit tests are present in main, but migration 061 is deferred, schema test is absent, API route and Local Admin UI are not integrated. A cross-PR design conflict remains between lifecycle statuses, audit-ledger handoff events and PR154's three-table document register migration 066; registration semantics remain unresolved. |
| Dispositions | Keep source-level handoff rules; defer schema/API/UI activation; reconcile the V1 model and registration meaning before migration. Keep live PR metadata instead of stale hard-coded counts. |
| Verification | Static source/diff/document inspection only. No tests, Actions, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 701–710 from Compare API page 71, using §13.1FC mapping. Continue through 717 without restarting prior audits. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #151 positions 701–710)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; PR #151 chronological inventory |
| State | ACTIVE |
| Last completed step | Classified global PR #151 positions 701–710 in §13.1FM. Positions 691–700 remain classified in §13.1FL. |
| Evidence examined | Ten consecutive single-parent commits after 293fa4f3; PR inventory/roadmap, migration 061, lifecycle repository/tests, schema test, Local Admin UI and developer-handoff V1 document; current-main runtime, HTTP and active/deferred migration state. |
| Key findings | New handoff statuses exist in current-main candidate repository/test source, but migration 061 is deferred, schema test is absent, and runtime/HTTP/UI are not integrated. A model conflict remains between lifecycle milestones and the later manual deal-document register (migration 066); registration semantics remain unresolved. S3 wiring claims remain PR-head-only. |
| Dispositions | Keep source-level lifecycle changes as candidate material; defer migration 061 and UI/schema integration; reconcile lifecycle vs document-register model and registration semantics before activation; correct PR/S3 metadata scope. |
| Verification | Static commit/diff/current-main source/document inspection only. No tests, Actions, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Changes made | Added §13.1FM to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application code, SQL, active configuration, branch, ref or PR was changed. |
| Next action | Inventory global PR #151 positions 711–717 from the exact ordered ancestry after 6670854b, then close the PR #151 chronological pass and continue the wider repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |



### Authoritative session checkpoint — 2026-12-24 (continuation 40)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; PR #151 chronological inventory |
| State | ACTIVE |
| Canonical mapping | Compare API page 71 (URL parameter page=70) = positions 701–710; page 72 (URL parameter page=71) = positions 711–717. Use the fixed base/head SHA sequence and exact commit order. |
| Last completed step | Classified global PR #151 positions 701–710 in §13.1FM. |
| Evidence examined | Compare API page 71; ten commit diffs and changed-file paths; current-main lifecycle repository/tests, schema tests, active migration manifest, deferred migration 061, Local Admin, runtime/HTTP composition and handoff V1 design. |
| Key findings | Handoff statuses and transition tests are already present in main, but migration 061 remains deferred, schema assertion is absent, and lifecycle HTTP/runtime/UI integration is not complete. Main's transition graph is stricter than the donor diff; retain main's graph. |
| Dispositions | Keep current-main lifecycle source/tests; do not activate migration 061; retain candidate schema/UI changes as donor-only; use the existing lifecycle, not a second handoff aggregate; registration semantics remain an open release decision. |
| Changes made | Added §13.1FM to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No application source, SQL, config, tests, Actions, runtime, browser, database, migrations, deployment, branches or PRs were changed. |
| Verification | Static commit/diff/source/test/manifest/document inspection only. No tests, Actions, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Next action | Inventory global PR #151 positions 711–717 from canonical Compare API page 72 (URL parameter page=71), then reconcile the complete PR inventory with current main. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 41 — PR #151 final positions 711–717)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; close PR #151 chronological pass and continue repository-wide reconciliation. |
| State | ACTIVE |
| Canonical mapping correction | Compare API pages 63–72 map to global positions 621–717 in ten-commit batches, with page 72 containing the final seven commits: page 63 = 621–630; 64 = 631–640; 65 = 641–650; 66 = 651–660; 67 = 661–670; 68 = 671–680; 69 = 681–690; 70 = 691–700; 71 = 701–710; 72 = 711–717. The earlier continuation 40 page mapping was one page early and is superseded. |
| Last completed step | Classified global PR #151 positions 711–717 in §13.1FP of REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. The complete 717-position base-to-head comparison is now classified. |
| Evidence examined | Compare API pages 69–72 and all 37 diffs for positions 681–717; current-main lifecycle repository/unit/schema tests, Local Admin app, handoff design and deal-document-register proposal; live repository, PR #151/#152 metadata and commit ancestry. |
| Key findings | PR #151 is CLOSED / NOT MERGED, with 717 commits and 141 changed files; PR #152 is merged at 1fa2084685d6b5cb7eb2436139e1cf3542be9880. That merge commit is an ancestor of current main, but the current tree does not preserve every file: migration 061 and its schema assertions are absent, and the inspected Local Admin app has no handoff UI; lifecycle repository/unit-test portions remain present. The separate Deal Document Register document is explicitly DESIGN PROPOSAL — NOT IMPLEMENTED and contains unresolved owner decisions; it is not an approved replacement model. |
| Dispositions | Keep current-main lifecycle source and unit-test artifacts with their non-acceptance boundary; defer migration 061, schema assertions and UI integration; do not activate lifecycle milestones or document-register migration 066 until one coherent V1 model and registration semantics are explicitly approved. Preserve CI/lockfile issues as unresolved evidence; do not infer test execution/root cause from unavailable logs. |
| Changes made | Added §§13.1FN–13.1FP to REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md and recorded the authoritative page/position correction. Inventory commit: 182f988dc4fea082813e93b40e347adbaf52fa33. No application source, SQL, config, tests, Actions, runtime, browser, database, migrations, deployment, branches, refs or PRs were changed. |
| Verification | Static Compare API SHA/page verification; commit diff inspection; current-main file/blob reads; live PR metadata; ancestry comparison. No tests, Actions, package installation, PostgreSQL, migrations, browser, runtime, S3, ClamAV or deployment was run. |
| Next action | Continue §3C outside PR #151: reconcile the remaining PRs, all branches/refs, candidate/archive/spikes/releases trees, documents and configurations against current main. Inventory each object and dependencies before assigning keep/update/merge/postpone/delete. Do not restart RC-01 or RC-0.2. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (repository-wide inventory baseline)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and main reconciliation; PR #151 chronology is complete. |
| State | ACTIVE |
| Main | Public repository; default branch main; inspected HEAD cf4fe14a7812ffa3dab83d622f77a3f3d74a255d. |
| Live inventory snapshot | 233 branches; 199 PRs total; 13 open (all draft); 186 closed; 139 merged; 47 closed/unmerged; 54 draft PRs across states; 192 unique PR head branch names. |
| Last completed step | Classified PR #151 positions 711–717; all 717 PR #151 commits now have a chronological inventory. Added §14.1 baseline and open-PR dependency map. |
| Open PR structure | Main stack #180→#181→#182→#183→#184→#186→#187→#201→#202→#204; divergent blocked/dirty #196; independent main-based #192 and #209. All 13 open PRs are drafts. |
| Key risks | #180/#192/#209 are not mergeable; #196 is blocked/dirty and diverged from #187; #204 is mergeable but stacked and must not be merged alone. 41 branches are not unique PR head names but are not presumed unused. |
| Changes made | Added §14.1 to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. No source, SQL, config, tests, Actions, runtime, browser, database, migrations, deployment, branches or PRs were changed. |
| Verification | Live repository/branch/PR REST snapshot; all three branch pages; both pages of PR search; details for all 13 open PRs. |
| Next action | Inspect changed-file sets and ancestry of open PRs, beginning with #180 and independent main-based #192/#209; then map all 233 branches, 47 closed-unmerged PRs and 139 merged PRs to current main. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (open PR triage)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide reconciliation beyond PR #151. |
| State | ACTIVE |
| Completed | PR #151 chronological pass complete (717/717). Repository snapshot §14.1 and open-PR triage §14.2 recorded. |
| Live snapshot | 233 branches; 199 PRs; 13 open (all draft); 139 merged; 47 closed/unmerged; 192 unique PR head branch names. |
| Key findings | Main stack #180→#181→#182→#183→#184→#186→#187→#201→#202→#204. #196 is blocked/dirty and divergent from #187. #192 and #209 are main-based but deeply behind/diverged. #209's 4,327-line catalogue file is byte-identical to current main; remaining six file deltas need review. |
| Dispositions | No PR/branch changes. Review #180, #192 and #209 unique deltas; then #196 and the dependent stack. Never merge a stacked child independently; no migrations or tests are authorized. |
| Evidence examined | Live PR pages and details for all 13 open PRs; changed-file lists for #180/#192/#196/#204; direct current-main comparisons for #180/#192/#209; exact blob equality for #209 catalogue file. |
| Changes made | Added §14.2 to repository inventory. No source, SQL, config, tests, Actions, runtime, browser, database, migrations, deployment, branches or PRs were changed. |
| Next action | Continue open-PR review in dependency order, beginning with unique deltas in #180, then #192 and #209; map all branch SHAs/PR ancestry before decisions. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


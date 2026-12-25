| Updated inventory | §13.1G102; commit c0145fedc01d13246c61754a2da2ddef33d67f45; blob 507dfdf35016fd369e19ec26ae6a09599a6c5bae. |# KEY OS — Release Control

**Control version:** 2026-12-25  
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

**Historical checkpoint:** repository stabilization, SYNC-0 and RC-0.2 retain their recorded DONE_SOURCE states; RC-0.3 remains DEFERRED BY OWNER and Gate 0 remains incomplete. The former §3C repository-wide documentation/provenance workstream is superseded as the active task by the Owner amendment above. Gate 0 incompletion is not a blocker to the separately owner-authorized Main-first development workstream. No acceptance or production readiness is implied.

### Product and acceptance truth

- PR #178 Buyer Matching is merged. Do not reimplement it as a separate feature. Its remaining gaps are acceptance/evidence, not a duplicate implementation.
- PR #187 is open, Draft and unmerged. Its showing-feedback changes are parked, source-only and untested. They are not release acceptance or permission to continue that feature.
- PR #204 is open, Draft and unmerged. Migration preparation is parked; it does not authorize activation of deferred migrations.
- Other open Draft PRs are candidates, not accepted capabilities. No PR is considered delivered until its exact change is merged into `main` and its acceptance boundary is recorded.
- Test sources that were not executed remain `AUTHORED_NOT_RUN`. No test, runtime, browser, PostgreSQL, migration, deployment or CI pass may be inferred from source inspection.
- Current CRM protected surface remains unavailable for operational use pending the release/security gates. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; public repository visibility does not authorize operational or production use.

## 3. Single ordered backlog

At most one workstream is ACTIVE. The Owner amendment above is the current active work order and supersedes the former §3C documentation/provenance loop. Deferred RC gates remain deferred; Main-first work must not imply their completion or bypass the separate safety/release controls.

| Order | Item | Status | Exit condition |
|---:|---|---|---|
| 0 | SYNC-0 — project-wide source-of-truth synchronization | DONE_SOURCE | Canonical document roles, source baseline vs inventory snapshot, all 18 capability IDs, architecture flow, acceptance boundary, PR provenance and owner-decision status are reconciled in existing artifacts. |
| 0A | **Main-first development (Owner amendment 2026-12-25)** | **ACTIVE** | Use live main as product truth; perform bounded source-level diagnosis and implementation through the existing canonical open-PR surface; verify each change proportionately and record exact evidence. No repeated repository-wide inventory. |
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




### Authoritative checkpoint — PR #151 pagination correction and repository-wide continuation (2026-12-24)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main |
| State | ACTIVE |
| Correction | The continuation re-fetched Compare API pages 54–70 but labelled page 54 as positions 541–550. Page 54 is positions 531–540. The continuation labels §13.1EV–FK were therefore offset by +10 and duplicated existing canonical rows. Those duplicate tables have been removed; unique observations are preserved in inventory §13.1FM. |
| PR #151 result | Existing inventory covers direct PR #151 positions 1–694. Positions 695–716 are the 22 PR #152 commits already classified in §§13.1BT–BU. Position 717 is their merge into the PR #151 feature branch, classified in §13.1CS. Do not recount or restart PR #151/PR #152. |
| PR state | PR #151 CLOSED / NOT MERGED; PR #152 CLOSED / MERGED into PR #151's feature branch. Mainline ancestry reachability does not imply production release or acceptance. |
| Changes made | Removed the duplicate continuation blocks from the end of docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md and added §13.1FM with the corrected page map and unique findings. No application source, SQL, config, tests, Actions, branches, refs or PRs were changed. |
| Verification | Re-fetched Compare API pages 54–70; matched SHA ranges to existing canonical rows; checked PR #152's 22-commit cross-reference and position-717 merge record. Static only. |
| Next action | Continue §3C after the completed PR #151/152 history. Use the existing PR #160 and PR #168 inventory/merge records to identify the next unclassified commit batches, then reconcile branches/refs, docs, configurations, candidate/archive/spike/release trees against current main. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only Release Control/inventory updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 42 — open PR and branch snapshot)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; current open-PR dependency graph and branch refs. |
| State | ACTIVE |
| Last completed step | Completed the 717-position PR #151 base-to-head chronological pass (§§13.1FN–13.1FP) and captured the live PR/branch inventory in §13.2 of REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md. |
| Repository snapshot | Public repository; default branch main; current main at capture cf4fe14a7812ffa3dab83d622f77a3f3d74a255d. 199 PRs total: 139 merged, 47 closed/unmerged, 13 open. 233 branches: 192 match a PR head ref; 41 do not, including 22 backup branches. |
| Open PR findings | #209 and #192 are direct-main candidates but their bases are stale against current main (respectively 9 ahead / 632 behind and 5 ahead / 866 behind). #180 is the root of the calendar/AP-01 stack and is 6 ahead / 866 behind current main. The dependency chain is #180 → #181 → #182 → #183 → #184 → #186 → #187 → #201 → #202 → #204. #196 is explicitly BLOCKED / DIRTY and its body reports 12 ahead / 42 behind #187 with overlapping files. |
| Dispositions | Keep #209 as replacement for #207; keep #192 as consolidated replacement for #191/#193/#194/#195; retain #180–#204 as one draft dependency stack with #204 the latest migration reconciliation; preserve #196 separately until conflicts are deliberately reconciled. Recently closed unmerged PR supersession links are recorded in §13.2. No branch or PR was merged/closed/deleted. |
| Changes made | Added §13.2 to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md (commit 38a3a7f9a63ee7c7e9ec1ff86a5e185c06d3f344). No source, SQL, manifest, config, tests, Actions, runtime, browser, database, migrations, deployment, branches, refs or PRs were changed. |
| Verification | Live PR/branch pagination, PR metadata, changed-file lists, dependency/base refs, Compare API ahead/behind checks and PR body review. No tests, Actions, package installation, database, migrations, browser, runtime or deployment was run. |
| Next action | Inventory the 13 open PRs against current-main source and their dependency graph, beginning with direct-main candidates #209 and #192 and root migration-runner candidate #180. Then reconcile the remaining 47 closed-unmerged PRs and all 233 branch refs. Inspect branch content/dependencies before any keep/update/merge/postpone/delete decision. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 43 — deep review of #180, #192 and #209)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide reconciliation beyond PR #151; open-PR deep review and dependency audit. |
| State | ACTIVE |
| Main | Public repository; default branch `main`; current HEAD after documentation-only inventory update: `fc815bd9fe423d649942ae86b00f7c3075c945b5`. Source comparisons in this pass use the exact pre-documentation main SHA `dbbe1938e3a21dbb61559a634021ed834d1f3d60`; no source files changed in the inventory update. |
| Last completed step | Deep-reviewed PR #180, #192 and #209; added §13.3 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` (inventory commit `fc815bd9fe423d649942ae86b00f7c3075c945b5`). |
| #180 finding | 6 ahead / 878 behind main, diverged. Sparse migration-version source is not in main, but its source blob is identical to the descendant #204 branch; #204's test is extended. Active manifest remains identical and limited to 001–025. Keep #180 as provenance; do not merge independently. |
| #192 finding | 5 ahead / 878 behind main, diverged. Eight unique Buyer Matching source/test/UI files; includes property/project/developer row-lock eligibility, role/scope tests, migration-025 fixture correction and held-showing/evidence UI guidance. Preserve as the single consolidated candidate; rebase/reconcile before review. Tests and acceptance remain NOT RUN. |
| #209 finding | 9 ahead / 644 behind main, diverged. Six non-catalogue security/projection deltas may be useful, but the catalogue repository file is corrupted on the PR head: current main blob `c38551a3` is 18,661 bytes / 287 lines; PR head blob `5be866f` is 297,310 bytes / 4,611 lines and contains five duplicate `createRealEstateCatalogRepository` declarations. Commit `dfec576` introduced +4,327/-3 and the repeated copies. The earlier §13.2 claim that this file was byte-identical to main is explicitly superseded. Block raw merge; preserve the remaining donor changes for reconstruction/review. |
| Stack finding | #204 is 224 ahead / 878 behind main; #187 152/878; #201 156/878; #202 161/878. The #180–#204 chain is diverged from current main. #204 descends from #180 and carries its migration-runner source, but all AP-01 SQL remains deferred and active manifest remains 001–025. |
| Dispositions | #180: provenance only, no independent merge. #192: keep consolidated candidate, rebase/reconcile. #209: block raw PR due duplicated module; retain non-catalogue donor changes. #181–#204: keep as one stacked candidate chain, no child merge or migration activation. #196 remains separately BLOCKED / DIRTY. |
| Verification | Live PR metadata; exact Compare API checks against immutable main SHA; current-main and PR-head blob comparisons; PR #209 commit-history inspection; static diff/file inspection. No Node commands, tests, Actions, PostgreSQL, migrations, runtime, browser, S3, ClamAV or deployment were run. |
| Changes made | Added §13.3 to repository inventory. No application source, SQL, manifest, config, tests, Actions, runtime, browser, database, migrations, deployment, PRs, branches or refs were changed. |
| Next action | Continue open-PR dependency order: inspect #181 migration/schema and #182 runtime composition against current main, then #183/#184/#186/#187; separately reconcile #196's overlapping edits. After the open queue, map all 233 branch refs and 47 closed-unmerged PRs to exact ancestry and unique tree content. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only Release Control/inventory updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 44 — calendar stack PRs #181–#182)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide reconciliation beyond PR #151; open-PR dependency audit. |
| State | ACTIVE |
| Main | Current HEAD before this Release Control update: `95518c51afcb47bb881ebd0145b3fc4ac4e90c73`. Code comparisons for this batch use immutable source baseline `dbbe1938e3a21dbb61559a634021ed834d1f3d60`; subsequent commits in this session are documentation-only. |
| Last completed step | Reviewed PR #181 migration/schema and PR #182 runtime/HTTP composition; added §13.4 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` (inventory commit `95518c51afcb47bb881ebd0145b3fc4ac4e90c73`). |
| #181 findings | 25 commits, stacked on #180; 31 ahead / 878 behind main, diverged. Adds root SQL 028/030/032/033, repository changes and PostgreSQL acceptance helper, but active manifest stays 001–025 and no tests/migrations were run. Its migration numbering is superseded by #204's attachment-first deferred AP-01 sequence. |
| #182 findings | 10 commits, stacked on #181; 41 ahead / 878 behind main, diverged. Adds calendar runtime composition and protected HTTP routes. Current main has a calendar repository baseline but no calendar HTTP route and no runtime composition. BFF/UI are not included; #183/#184 remain dependencies. Tests/acceptance NOT RUN. |
| Documentation integrity | Main retains `docs/releases/archive/KEY_OS_RELEASE_CONTROL_HISTORY_SNAPSHOT_2026-12-14.md`; both #181 and #204 delete it. This is unrelated to calendar scope. Preserve the archive and exclude/restore this deletion in any future integration. |
| Dispositions | #181: keep as schema/repository provenance; do not merge root SQL or activate. #182: keep as stacked runtime/HTTP donor; do not merge independently. #204 remains the later AP-01 reconciliation package; all AP-01 SQL stays deferred. |
| Changes made | Added §13.4 to repository inventory. No application source, SQL, manifest, config, tests, Actions, runtime, browser, database, migrations, deployment, PRs, branches or refs were changed. |
| Verification | Live PR metadata; Compare API ancestry; exact current-main and branch file/blob reads; migration manifest/path checks; archive snapshot presence/absence across refs. Static only. |
| Next action | Inspect #183 and #184 BFF/UI changes against current main, then #186/#187. Reconcile #196 separately; preserve the archive snapshot and keep AP-01 migrations deferred. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only Release Control/inventory updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 45 — calendar BFF/UI PRs #183–#184)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide reconciliation beyond PR #151; open-PR dependency audit. |
| State | ACTIVE |
| Main | Current HEAD before this Release Control update: `c6441ac147bcce810bd148262ca1518448d34ce2`. Code comparisons use immutable source baseline `dbbe1938e3a21dbb61559a634021ed834d1f3d60`; later changes in this session are documentation-only. |
| Last completed step | Reviewed PR #183 BFF allowlist and PR #184 Local Admin calendar workspace; added §13.5 to repository inventory (commit `c6441ac147bcce810bd148262ca1518448d34ce2`). |
| #183 findings | 7 commits, 2 files; 48 ahead / 878 behind main, diverged. Adds narrow calendar BFF allowlist and proxy tests; no UI or migration activation. Tests NOT RUN. |
| #184 findings | 32 commits, 11 files; 80 ahead / 878 behind main, diverged. Adds Local Admin Calendar view and UI contract test; bounded 42-day range, purchase-lead-only creation, available-property checks, no reservation semantics, reminders disabled, shortlist status read-only. Requires #180–#183; Node/PostgreSQL/browser/CI acceptance NOT RUN. |
| Current-main gap | Main has a calendar repository baseline but no calendar HTTP routes, runtime composition, BFF calendar allowlist or Local Admin Calendar view. These are separate stacked candidate layers, not an operational feature. |
| Dispositions | #183 and #184: keep as stacked BFF/UI donors; do not merge independently. Keep strict allowlist/CSRF, 42-day limit and product boundaries. Older root migration 030 is superseded by #204's deferred AP-01 sequence. |
| Changes made | Added §13.5 to repository inventory. No application source, SQL, manifest, config, tests, Actions, runtime, browser, database, migrations, deployment, PRs, branches or refs were changed. |
| Verification | Live PR metadata; exact Compare API ancestry; current-main and branch file/blob reads for BFF, proxy tests, Local Admin UI and calendar UI tests. Static only. |
| Next action | Inspect #186 shortlist-to-calendar handoff and #187 showing-feedback integration, then review #196 as a separate divergent candidate. Preserve the archive snapshot and keep AP-01 SQL deferred. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only Release Control/inventory updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 46 — shortlist/showing PRs #186–#187)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide reconciliation beyond PR #151; open-PR dependency audit. |
| State | ACTIVE |
| Main | Current HEAD before this Release Control update: `00f7433ccde30724e0804251cc5a5acedc2f6ae3`. Code comparisons use immutable source baseline `dbbe1938e3a21dbb61559a634021ed834d1f3d60`; later changes are documentation-only. |
| Last completed step | Reviewed PR #186 shortlist-to-calendar handoff and PR #187 showing-feedback/next-task workflow; added §13.6 to repository inventory (commit `00f7433ccde30724e0804251cc5a5acedc2f6ae3`). |
| #186 findings | 5 commits, 3 files; 85 ahead / 878 behind main, diverged. Adds retry-safe shortlist-to-showing prefill UI; no status graph, reservation, developer booking or reminders. Functionality is carried by descendant #187. |
| #187 findings | 67 commits, 23 files; 152 ahead / 878 behind main, diverged. Adds calendar/showing HTTP, runtime, BFF, UI, held-showing and per-property feedback/next-task flow. Current main has baseline repositories but no calendar HTTP routes, runtime composition, BFF route or Calendar UI. Active manifest remains 001–025; #187's 028/030/032/033/035 activation is superseded by #204's deferred attachment-first AP-01 sequence. |
| Acceptance boundary | #187's Node, PostgreSQL, HTTP/BFF, browser and Actions acceptance are explicitly NOT RUN. Held showing/feedback is not a booking, reservation or commission event. No workflow outbox, reminders or shortlist history is included. |
| Dispositions | #186: keep as provenance/parent slice, no independent merge. #187: keep as primary showing-workflow donor, not accepted release; reconcile with #204 and #196 before any integration. |
| Changes made | Added §13.6 to repository inventory. No source, SQL, manifest, config, tests, Actions, runtime, browser, database, migrations, deployment, PRs, branches or refs were changed. |
| Verification | Live PR metadata; exact Compare API ancestry; current-main and #187 branch blob checks for UI, HTTP, runtime, BFF, manifest, calendar repository and showing-feedback repository. Static only. |
| Next action | Inspect #196's unique event-level reaction/next-task delta and conflict surfaces against #187; then compare #201/#202/#204 and all non-PR-head branch refs. Preserve the archive snapshot and keep AP-01 migrations deferred. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only Release Control/inventory updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 47 — PR #196 reconciliation)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide reconciliation beyond PR #151; open-PR dependency audit. |
| State | ACTIVE |
| Main | Current HEAD before this Release Control update: `31cf6ea3edd6756817b6fe91fc49dd321b8cbc4d`. Source comparisons use immutable PR heads #187 `46ac0477` and #196 `22bb434f`. |
| Last completed step | Compared PR #196 directly with #187, including current branch blobs and all nine changed paths; added §13.7 to repository inventory (commit `31cf6ea3edd6756817b6fe91fc49dd321b8cbc4d`). |
| #196 current divergence | 12 commits ahead / 64 behind #187; merge base `5f0a11e7982396900639e705b3b7581c93ce03bf`. Its PR body still says 12/42 and is stale. |
| Key finding | Event-level held-showing reaction + atomic next-task capability is already implemented in #187: identical `crm-http.mjs` blob and the same interaction command/form. #196 is not a distinct missing feature. |
| Regressions in #196 | Drops #187's lead-owner projection, event-linked follow-up task projection and showing-agent-must-own-lead checks; changes task relationship lookup; adds manager-selectable showing agent contrary to #187's current-owner rule; removes manager read-only per-property feedback and related tests. |
| Disposition | #196 remains OPEN / DRAFT but is classified as a stale, superseded alternative. Preserve the branch/PR as provenance; do not merge, cherry-pick, force-push, close or delete. Any manager reassignment concept requires a separate explicit owner decision. |
| Verification | Direct Compare API; exact blob equality for CRM HTTP; current branch file comparisons for calendar repository, CRM repository, Local Admin UI and tests; static review only. No tests, Node, PostgreSQL, browser, Actions, runtime or deployment was run. |
| Changes made | Added §13.7 to repository inventory. No application source, SQL, manifest, config, tests, Actions, runtime, browser, database, migrations, deployment, PRs, branches or refs were changed. |
| Next action | Continue with #201/#202/#204 migration reconciliation, then map all non-PR-head branch refs and closed-unmerged PRs. Keep AP-01 SQL deferred and preserve the Release Control archive. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only Release Control/inventory updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 48 — AP-01 PRs #201/#202/#204)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide reconciliation beyond PR #151; open-PR dependency and migration audit. |
| State | ACTIVE |
| Main | Current HEAD before this Release Control update: `7c775231ac8f1af494b69ab46efb458ddc1ab90d`. Code comparisons use immutable source baseline `dbbe1938e3a21dbb61559a634021ed834d1f3d60`; later commits in this session are documentation-only. |
| Last completed step | Reconciled PR #201, #202 and #204 migration preparation; added §13.8 to repository inventory (commit `7c775231ac8f1af494b69ab46efb458ddc1ab90d`). |
| #201/#202 findings | Deferred calendar 029 and attachment 028 SQL blobs are byte-identical in their preparation PRs and descendant #204. Both PRs remain stacked Draft provenance; no independent merge or registration. |
| #204 findings | 63 commits, 27 files; 224 ahead / 878 behind main, diverged. Carries the sparse migration runner, attachment-first 028/029 sequence, dependent 030/032/033/035 SQL under `sql/deferred/ap01/`, and attachment repository/scan-recovery hardening. Active manifest remains identical to main at 001–025. |
| Acceptance/security boundary | Node, PostgreSQL 16, full Event Core, Local Admin, browser/E2E and Actions acceptance are NOT_RUN. Actions jobs had runner_id=0 and zero steps. Residual gates include cleanup worker/alerting, non-uploader deletion policy, missing attachment/deal-lifecycle HTTP/runtime wiring and quarantine PUT URL TTL behavior. |
| Documentation integrity | #204 carries a different 1,866-line Release Control file and deletes the 1,917-line archive snapshot. Main's current Release Control and archive must be preserved; exclude/restore these changes in any future integration. |
| Dispositions | #201/#202: provenance only, content carried by #204. #204: keep as single latest AP-01 reconciliation candidate, Draft; no merge or migration activation. All AP-01 SQL stays deferred. |
| Changes made | Added §13.8 to repository inventory. No application source, SQL, manifest, config, tests, Actions, runtime, browser, database, migrations, deployment, PRs, branches or refs were changed. |
| Verification | Live PR metadata; exact Compare API ancestry; migration manifest/path and SQL blob checks across #201/#202/#204; attachment repository/scan-recovery blobs; Release Control/archive presence checks. Static only. |
| Next action | Inspect remaining #204 file-level deltas and reconcile attachment/runtime/Release Control scope, then map all 233 branch refs and 47 closed-unmerged PRs. Preserve archive and keep AP-01 SQL deferred. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only Release Control/inventory updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 49 — PR #181 control-document blocker)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide reconciliation beyond PR #151; preserve the active Release Control and audit PR-stack collateral changes. |
| State | ACTIVE |
| Last completed step | Added §13.9 to REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md (inventory commit `99e2df398d7c259d54d90e49aceccb7cce9c01c3`) documenting PR #181's Release Control replacement and archive deletion. |
| PR #181 finding | PR #181 is Draft, 25 commits / 16 files, based on #180. Its description covers migrations/repository foundations but omits two changed docs: it replaces the active Release Control (+1,813/−131) with a different 1,866-line `first-agency release control`, and deletes the 1,917-line historical archive snapshot. |
| Authority conflict | Main's active Release Control is the 883-line `KEY OS — Release Control` with §3C repository-wide inventory authority. The PR branch version asserts a separate backlog authority, carries old INTERNAL_ONLY status and includes an `owner-approved manual deal-document register` claim contradicted by main's `DESIGN PROPOSAL — NOT IMPLEMENTED` document. |
| Stack impact | PR #181 is inherited by #182/#183/#184/#186/#187/#201/#202/#204. The #204 tree also lacks the archive and contains the alternate Release Control. Any future integration must exclude the alternate control replacement and archive deletion; preserve main's active control and archive. |
| Dispositions | Keep PR #181 technical work as dependent donor only; reject its collateral Release Control replacement and archive deletion; audit any unique evidence section-by-section. No PR merge/closure or branch/ref change. |
| Changes made | Added §13.9 to repository inventory. No application source, SQL, manifest, config, tests, Actions, runtime, browser, database, migrations, deployment, PRs, branches or refs were changed. |
| Verification | PR #181 live metadata/file list/body; current-main and branch Release Control blob/line comparisons; archive presence/absence; current canonical document-register status. Static only; no tests, Actions, runtime, browser, database, migrations or deployment. |
| Next action | Continue #204 attachment/runtime/security file-level reconciliation. Then inventory the 41 branches without PR-head matches and the remaining 47 closed-unmerged PRs, preserving all refs until ancestry/content/dependencies are checked. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 50 — PR #204 attachment/security and harness reconciliation)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide inventory; finish open-PR file-level reconciliation, then inventory non-PR-head branches and closed-unmerged PRs. |
| State | ACTIVE |
| Main | Current main before this documentation update: `704bc704725b3154c7f35e4907588dfa01ac35b2`. PR #204 head: `c7ff22afe283654e3153607a6a588fc01f4af2e0`; compare: 224 ahead / 890 behind, diverged; merge base `bc3a40db8b4572a26bc199c6ab3586837301e5d8`. |
| Last completed step | Completed the remaining PR #204 attachment/security and migration-harness file reconciliation; added §13.10 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` (inventory commit `7a0eba676b98cdb5617f3f22688a20d8a1d207d1`). |
| #204 attachment findings | Parent-first authorization locking is implemented in the PR head for deal/lead and relevant lead/contact/property/showing scopes before attachment-row operations. Former booking agent has deal-scoped read-only attachment access; agent projections omit manager-only metadata. Current main's candidate copy does not contain the complete lock protocol. |
| Scan-recovery correction | PR #204 changes retryable/stale recovery audit action from `scan_rejected` to `quarantined`; actual malware/content rejection remains `scan_rejected`. Current-main candidate recovery source still has the old action. |
| Concurrency evidence | New PostgreSQL race assertions cover reassignment-vs-download/delete, reassignment-vs-contract confirmation and confirmation-vs-delete. They are authored only; no PostgreSQL execution or concurrency acceptance occurred. |
| Migration harness | Main candidate PostgreSQL harness still assumes the 001–023 recovery endpoint and synthetic version 24 despite manifest 001–025. PR #204 corrects recovery to the manifest suffix and moves unknown-history probe above registered versions. Unit/PostgreSQL acceptance remains NOT RUN. |
| Residual security gates | Cleanup worker/alerting for private orphan objects absent; non-uploader deletion policy unresolved; attachment/deal-lifecycle HTTP/runtime wiring absent in main; quarantine PUT URL cannot be revoked before TTL expiry. Parent-first locking is source-addressed but not concurrency-proven. |
| Dispositions | #204 remains the single Draft AP-01 reconciliation candidate; do not merge. Preserve source/harness corrections as donor material. All AP-01 SQL remains deferred; active manifest stays 001–025. #201/#202 provenance only; #203 redundant; #197/#198 superseded corrections carried by #204. |
| Changes made | Added §13.10 to the repository inventory. No application source, SQL, manifest, config, tests, Actions, runtime, browser, database, migrations, deployment, PRs, branches or refs changed. |
| Verification | PR #204 live metadata and 27 changed paths; current-main/PR-head blob reads for attachment repository, scan recovery, tests, migration harness, manifest, lifecycle source and AP-01 documents; current Compare API result. Static only. |
| Next action | Start complete paginated inventory of non-PR-head branch refs. Record exact head SHA, PR-head association, ancestry/merge base, unique commits and unique tree paths before assigning keep/update/merge/postpone/delete. Then reconcile remaining closed-unmerged PRs. No branch/ref deletion. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 51 — live branch census and ancestry map)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory; non-PR-head branch/ref review and closed-unmerged PR reconciliation. |
| State | ACTIVE |
| Main | Current main before this checkpoint update: `1e5429a19cede03e025d4400364ee1b3fa250f23`. |
| Last completed step | Paginated all branch refs and PR records; mapped every non-PR-head ref to exact head SHA and ancestry; added §13.11 to repository inventory (commit `26533c43a24f83b65fdfb11ebedf17991b6b564e`). |
| Live counts | 233 branches (100 + 100 + 33); 199 PRs (100 + 99); 13 open, 139 merged, 47 closed-unmerged. 190 branch heads exactly match current PR head SHAs. |
| Non-PR-head refs | 42 non-main refs have no current PR-head SHA match, representing 41 unique head SHAs (one duplicated backup SHA). 20 backup refs / 19 unique SHAs and 5 other refs are ancestors of main (ahead 0). 17 refs have divergent unique history. |
| Divergent branch review | Recorded exact ahead/behind/merge-base for all 17 unique heads. Initial changed-path/commit-message review complete. Deep source review identified: loopback voice-proxy guard already identical to main; lockfile repair branch adds only a privileged workflow; archive rebuild branch carries auth-store 503 and opaque-session spike; developer handoff and workflow-step branches remain deferred donors. |
| Branch/PR association | Branch #9 and #10 tips do not equal their recorded PR head SHAs; branch-name similarity is not treated as exact PR-head match. |
| Dispositions | Ancestor-only backup/history refs: preserve pending retention review, no unique commits to cherry-pick. Divergent refs: retain pending file/dependency review; no whole-branch merge. No branch deletion or ref update. |
| Changes made | Added §13.11 to repository inventory. No source, SQL, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Verification | Full branch and PR API pagination; exact SHA matching; Compare API ancestry for all 41 unique unmatched heads; changed-path and commit-message lists for all 17 divergent branches; targeted blob comparisons. Static only. |
| Next action | Deep-review divergent branch groups in dependency order: contact identity warning/preflight; interaction lead-owner scope; developer handoff; workflow-step persistence. Then finance and PR145 review branches, then archive/session spikes. After that reconcile the 47 closed-unmerged PRs. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 52 — identity and workflow branch reconciliation)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide inventory; reconcile divergent non-PR-head branch trees and dependencies. |
| State | ACTIVE |
| Last completed step | Deep-reviewed contact identity warning/preflight, interaction lead-owner scope, developer handoff and workflow-step persistence branches; added §13.12 to repository inventory (commit `677299470dec914243ce59e336051fd0301230de`). |
| Contact identity warning branch | 8 unique commits; adds manual-review warning migration 010 and legacy intake source/tests. Main already owns migration version 010, so branch migration cannot be activated unchanged. Keep donor only; no auto-merge. |
| Contact identity preflight branch | 5 unique commits; preflight source, README, PostgreSQL acceptance and workflow blobs are identical to main; branch unit test is older than main. Superseded content; retain branch pointer pending retention review. No live DB scan. |
| Interaction owner-scope branch | 2 unique commits; main already locks lead and checks current responsible owner before interaction writes. Keep provenance; no cherry-pick absent a specific missing assertion. |
| Developer handoff branch | 6 unique commits; same deferred 061/lifecycle/UI donor reconciled in PR #151/#152. Lifecycle source partly present in main; migration 061 and UI absent. Do not activate. |
| Workflow-step persistence branch | 4 unique commits; migration 044 absent from main/active manifest; branch repository is an older, smaller version than current main. Contract says PostgreSQL acceptance pending / no worker. Keep historical workflow-engine donor only. |
| Dispositions | Preserve all refs pending final retention policy. No branch merge, update or deletion. Keep migrations 010/044/061 deferred and preserve active manifest 001–025. |
| Changes made | Added §13.12 to repository inventory. No application source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Verification | Exact main/branch blob reads for the identity-warning migration/repository/tests, preflight source/tests/workflow, interaction repository, handoff source, workflow-step migration/repository/contract. Static only; no tests or database operations. |
| Next action | Review finance branches and PR145 A1 documentation branches, then archive/session/security branch group. Continue to the 47 closed-unmerged PRs after branch-level review. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation 53 — Finance and PR145 branch review)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide inventory; non-PR-head branch review. |
| State | ACTIVE |
| Last completed step | Reviewed Finance UI/evidence-gate and PR145 A1 catalogue-review branches; added §13.13 to repository inventory (inventory commit `5fc3342066a6132adcf84cdfbbd72861d3c0889e`). |
| CFO Cockpit UI branch | 5 unique commits; adds a 4,999-line UI file absent from main. Keep as historical donor; reconcile against current adapters/kernel/snapshot before any reuse. |
| Finance evidence-gate branch | 1 unique commit; adds required evidence_ref/reconciled_by for reconciled movements and purpose for other inflow/outflow. Current main adapter has the fields but lacks these validations. Keep as candidate control; requires current-source reconciliation and tests. |
| PR145 A1 review branches | Both refs carry the exact same 8,839-byte review document blob. Current main lacks the document. Useful historical blocker evidence, but migration-runner statements are stale; retain one canonical review and the second as duplicate provenance pending retention review. |
| Dispositions | No branch merge or update. No catalogue or Finance code/migration/test changes. |
| Changes made | Added §13.13 to repository inventory. No application source, SQL, manifest, config, tests, Actions, runtime, browser, database, migrations, deployment, PR, branch or ref was changed. |
| Verification | Current-main/branch Finance tree and file reads; finance adapter commit diff; exact PR145 review blob comparison and current-main index check. Static only. |
| Next action | Inspect archive/session/security branch group, including normalized ZIP/checksum provenance and CI workflow permissions. Then close out the remaining non-PR-head refs and proceed to 47 closed-unmerged PRs. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no application-code or package-manifest changes; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — 2026-12-24: PR #160 / #168 live merge reconciliation

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main |
| State | ACTIVE |
| Main SHA at this checkpoint | 70cb3fe9384b67adc2c8bd24cafe6e6688351867 |
| Completed | Corrected the PR #151 Compare API pagination offset and removed duplicate continuation tables; §13.1FM preserves the corrected map. Added §13.1FN with PR #160/#168 live merge and file-level reconciliation. |
| PR #151 / #152 | PR #151 direct commits 1–694, stacked PR #152 commits 695–716 and merge position 717 are reconciled. Do not restart or recount. |
| PR #160 | CLOSED / MERGED; 336 commits, 87 changed paths; Compare API exposes all 336 (PR commits endpoint caps at 250); 14 internal merge commits. Current main has 48 exact PR-head blobs and 39 changed blobs; no changed path absent. Commit-level purpose inventory remains pending. |
| PR #168 | CLOSED / MERGED; 43 commits, 14 changed paths; 1 internal merge. Current main has 3 exact PR-head blobs, 9 changed blobs and 2 absent donor paths. Catalogue migration 020 was reconciled as canonical 023; standalone donor MIGRATION_REGISTRY was not adopted. |
| Merge ancestry | Both PRs entered main through octopus merge b6681b8cfafb1d1744c2ad120d2dc7727b3cf848, whose parents include main base, PR #151 head, PR #160 head and PR #168 head. Both branch refs remain at their merged heads; no deletion was performed. |
| Current source state | Employee auth/CRM, catalogue repository/routes, buyer-matching and Local Admin catalogue UI/proxy are source-integrated. Local Admin still defaults to LocalJsonRepository without Event Core proxy configuration. |
| Migration state | Main has manifest 001–025, 020_crm_history_integrity.sql, 023_real_estate_catalog.sql and a guarded manifest-backed migration runner. Migration 023 is registered, not proven applied. No DB or migration was touched. |
| Acceptance | Node tests, PostgreSQL 16 acceptance, browser/E2E, Actions, runtime, S3/ClamAV and deployment remain NOT_RUN / NOT_ACCESSED. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. |
| Documentation updated | AP00, AP01 and Phase A readiness historical snapshots now carry 2026-12-24 current-state addenda. Main implementation catalog and source manifest refreshed; manifest records 917 tracked files and current PR160/168 integration. PR consolidation register and branch inventory already carry merged status. |
| Next action | Begin PR #160 commit-level purpose classification using Compare API, first 20 commits; then continue sequentially through all 336. After that, complete PR #168's 43 commit rows and reconcile any remaining file-level differences. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no PR merges/closures; no branch/ref deletion. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 1–20)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Current main before this documentation update | `40cffce88cdbdb64eaef00239bda969dab0bd5a7`. |
| Completed | Added §13.1FO to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 Compare API positions 1–20 of 336. Inventory update commit: `25fe535498998d5d77dfca521a229471e83d8740`. |
| Classification | All 20 commits are single-parent. Six result blobs remain exact on current main (positions 3, 11, 12, 16, 18, 19); seven are integrated/evolved (1, 2, 5, 6, 9, 17, 20); seven are transient workflow/debug steps later removed or reversed (4, 7, 8, 10, 13, 14, 15). No missing unique feature identified in this slice. |
| Important technical findings | Native Argon2id dependency/adapter, PHC ordering compatibility, CI runtime matrix and migration 015 are present in current main. Temporary write-permission bootstrap workflows are not present. Final adapter keeps strict PHC output validation. Migration 015 is registered, not proven applied. |
| Acceptance | Static commit and current-main blob/source inspection only. No tests, Actions, package installation, database, migration execution, runtime or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR or branch refs changed. |
| Next action | Continue PR #160 Compare API positions 21–40, then sequentially through all 336. After PR #160, complete PR #168's commit-level classification and continue the remaining repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 21–40)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Completed | Added §13.1FP to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 Compare API positions 21–40. Inventory update commit: `6c098a1005d1d8fb42f5a6726fd364c76114c4e9`. |
| Classification | Positions 22–28, 30–31, 33 and 35 are exact current-main blobs; positions 21, 29 and 34–40 are integrated/evolved or superseded source/docs. No missing unique feature identified in this slice. |
| Important technical findings | Migration 016 and shared PostgreSQL login limiter are present and registered; CSRF Origin/session-bound verifier is present. Login handler/service/credential reader exist but `server.mjs` does not mount `/api/auth/login`; route-wiring guard remains a deliberate release boundary. Migrations 015/016 registered, application state unknown. |
| Acceptance | Static commit and source inspection only. No tests, Actions, package installation, database access or migration execution. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR or branch refs changed. |
| Next action | Continue PR #160 Compare API positions 41–60, then sequentially through all 336. After PR #160, complete PR #168's commit-level classification and continue the remaining repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — PR #160 commits 1–20

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide inventory and main reconciliation |
| State | ACTIVE |
| Last completed step | Classified PR #160 commit positions 1–20 in inventory §13.1FO. |
| Evidence | Compare API pages 1–2; all 20 commit metadata/diffs; current main Argon2 adapter, employee credential repository, package/lockfile, migration 015 and source-tree CI workflow. |
| Key findings | Argon2id dependency/adapter/credential persistence and native acceptance test are present in main. Migration 015 is registered. Temporary bootstrap workflows and debug instrumentation were removed in the donor sequence; the surviving source-tree CI verifies the committed lockfile checksum and includes the runtime acceptance command. |
| Verification | Static source review only. No tests, npm install, Actions, database, migration, runtime or deployment was run. |
| Next action | Inventory PR #160 positions 21–40 from Compare API pages 3–4; continue sequentially through all 336 commits. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no database/migrations; no runtime, browser or deployment; no branch/ref deletion. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 41–60; runtime-state correction)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Completed | Added §13.1FQ to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 positions 41–60 and correcting the previous incomplete login-route inspection. Inventory update commit: `6f579b906ee09c5a463ef4d0cb4472a6e2e36770`. |
| PR #160 coverage | Positions 1–60 of 336 classified in §13.1FO–FQ. Continue sequentially; do not restart. |
| Corrected current source state | Current `server.mjs` composes `createEmployeeLoginRuntime` and `createFirstSliceCrmRuntime` over one PostgreSQL pool, and passes login, MFA and CRM handlers to `createKeyHttpServer`. Current `http-server.mjs` handles `/api/auth/login`, `/api/auth/mfa/*` and `/api/crm/*`. Current `server-wiring.test.mjs` asserts this composition. Candidate runtime source is mounted; deployment/production acceptance remains unproven. The contrary sentence in §13.1FP is superseded by the explicit correction in §13.1FQ. |
| Important technical findings | Login service, Argon2id adapter, shared limiter, session/CSRF controls, named-action authorizer and CRM runtime are source-composed. Runtime configuration requires explicit parameters/secrets. No DB migration application or current CI acceptance was verified. |
| Acceptance | Static commit and source inspection only. No tests, Actions, package installation, database access or migration execution. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR or branch refs changed. |
| Next action | Continue PR #160 Compare API positions 61–80, then sequentially through all 336. After PR #160, complete PR #168's commit-level classification and continue the remaining repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 21–40 — corrected live wiring)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 chronological commit-purpose inventory. |
| State | ACTIVE |
| Current source-review baseline | `40cffce88cdbdb64eaef00239bda969dab0bd5a7`; inventory/control documentation updates are later commits. |
| Completed | Corrected and replaced the stale §13.1FP content in `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. The section now records PR #160 Compare API positions 21–40, exact current-main blob status, migration registration and live route wiring. Inventory update commit: `b739f79f32a497c53176558db9d1d68916ec723b`. |
| Classification | Positions 22–28, 30–31, 33 and 35 are exact current-main blobs; positions 21, 29, 34, 36–40 are integrated/evolved; position 32 is an intermediate test state superseded by position 33. No missing unique auth source file identified in this slice. |
| Corrected live-wiring finding | Current `src/server.mjs` DOES call `createEmployeeLoginRuntime()` and inject `authRuntime.handleLoginRequest`; it also injects `crmRuntime.handleCrmRequest`. The prior §13.1FP checkpoint statement that the login endpoint was not mounted is stale and is superseded by this checkpoint. The employee-auth status document still contains stale PR #131 statements saying login and CRM are not injected. |
| Security/operations boundary | Login runtime requires explicit HTTPS Origins, Argon2 parameters, HMAC/rate-limit policy, session lifetimes and request-body limit; missing configuration fails closed. MFA handler is mounted as a deferred 404 response (`mfa_deferred`) because MFA is deferred for all roles in the first slice. Route injection does not mean production readiness. |
| Migration status | Migrations 015 and 016 are registered in the active 001–025 manifest. Their applied database state was not checked. |
| Acceptance | Static commit, tree, manifest, runtime-config and server-wiring inspection only. No tests, Actions, PostgreSQL, migration execution, browser, runtime startup, environment-secret inspection or deployment. Historical CI claims were not rerun or independently verified here. |
| Changes made | Documentation-only correction to the repository inventory and this Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR or branch refs changed. |
| Next action | Continue PR #160 Compare API positions 41–60 in order, then continue sequentially through all 336. After PR #160, complete PR #168's commit-level classification and continue the wider repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 41–60)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Main SHA before this documentation update | `de08539ed29b5afcaea1035d7990e5a0c4621ca9`. |
| Completed | Added §13.15 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 Compare API positions 41–60 of 336. |
| Classification | All 20 commits are single-parent. Eighteen surviving changed paths have later current-main blobs; the temporary runtime unit test created at position 45 was moved to the native acceptance suite and removed at position 49. No missing unique feature identified in this slice. |
| Important technical findings | Current `server.mjs` mounts employee login, the deliberately deferred MFA handler and CRM over one canonical pool. MFA is not implemented merely because its route is mounted. The first-slice CRM composition has expanded to assignment, manual lead intake, employee directory, real-estate catalog and buyer matching. The employee-auth status document still has stale route-wiring prose and remains a documentation follow-up. |
| Acceptance | Static commit/diff and current-main source/tree inspection only. No tests, Actions, package installation, database access, migration execution, runtime startup, browser, S3/ClamAV or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No application source, SQL, manifest, config, tests, Actions, runtime, browser, database, migration, deployment, PR, branch or ref was changed. |
| Next action | Continue PR #160 Compare API positions 61–80, then sequentially through all 336. After PR #160, complete PR #168's 43 commit rows and reconcile remaining repository objects. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 61–80)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Completed | Added §13.1FR to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 positions 61–80. Inventory update commit: `1893fd958bf37a245fca6fd6a98c28880a03363b`. |
| PR #160 coverage | Positions 1–80 of 336 classified in §13.1FO–FR. Continue sequentially; do not restart. |
| Findings | RFC 6238 TOTP primitive and tests are present; TOTP itself is not evidence that MFA is production-ready. Lead-assignment repository, migration 017, trusted assignment runtime and CRM HTTP integration are present in current main. Migration 017 is registered, not proven applied. |
| Source-state correction | Position 61's old documentation claim that login/CRM were unmounted is superseded. Current `server.mjs` mounts login, MFA and CRM handlers; §13.1FQ contains the direct source correction. |
| Acceptance | Static commit and source inspection only. No tests, Actions, package installation, database access or migration execution. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR or branch refs changed. |
| Next action | Continue PR #160 Compare API positions 81–100, then sequentially through all 336. After PR #160, complete PR #168's commit-level classification and continue the remaining repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 81–100; MFA boundary clarified)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Completed | Added §13.1FS to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 positions 81–100 and clarifying the deferred MFA route. Inventory update commit: `8488d89430cbca76ba8306c79290f5c247182717`. |
| PR #160 coverage | Positions 1–100 of 336 classified in §13.1FO–FS. Continue sequentially; do not restart. |
| Findings | Trusted manager server-session enforcement is exact in current assignment repository. TOTP primitive, AES-GCM envelope, MFA repository and migration 018 exist as candidate source; migration 018 is registered, not proven applied. The HTTP MFA seam is injected, but `handleMfaRequest` returns `mfa_deferred` / 404; no active MFA enrollment/verification endpoint. |
| Source-state correction | Login and CRM are mounted in candidate Event Core. MFA is not operational: only a deferred 404 handler is injected. §13.1FS qualifies the broad wording in §13.1FQ. |
| Acceptance | Static commit and source inspection only. No tests, Actions, package installation, database access, migration execution or KMS access. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR or branch refs changed. |
| Next action | Continue PR #160 Compare API positions 101–120, then sequentially through all 336. After PR #160, complete PR #168's commit-level classification and continue the remaining repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Session checkpoint — PR #160 commits 21–40

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide inventory and main reconciliation |
| State | ACTIVE |
| Last completed step | Classified PR #160 commit positions 21–40 in inventory §13.1FP. Positions 1–20 are in §13.1FO. |
| Evidence | Compare API pages 3–4; all 20 commit diffs; current main server.mjs/http-server.mjs, employee-login-runtime, runtime config, rate limiter, CSRF verifier, auth status and .env.example. |
| Key findings | Main mounts password login and CRM handlers using the composed employee-login runtime. MFA is deferred for every role by owner decision; /api/auth/mfa/* returns 404 mfa_deferred. Required Argon2/rate-limit/session/origin settings have local sample values only; production values remain unapproved. Positions 37–39 are superseded intermediate route-unmount guards. |
| Verification | Static source review only. No tests, npm install, Actions, database, migrations, runtime, browser or deployment was run. |
| Next action | Inventory PR #160 positions 41–60 from Compare API pages 5–6, then continue sequentially through all 336 commits. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no database/migrations; no runtime, browser or deployment; no branch/ref deletion. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 101–120)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Completed | Added §13.1FT to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 positions 101–120. Inventory update commit: `2c886e8639d1979350275df952f6976b52a1da24`. |
| PR #160 coverage | Positions 1–120 of 336 classified. Continue sequentially; do not restart. |
| Findings | Current CRM runtime includes interaction and manager assignment commands. Runtime configuration requires explicit HTTPS Origins, Argon2id parameters, rate-limit policy, HMAC secret, session lifetimes and request limits. MFA repository/schema exists but the mounted MFA handler still returns `mfa_deferred` / 404. Migration 018 is registered, not proven applied. |
| Acceptance | Static commit and source inspection only. No tests, Actions, package installation, database access or migration execution. |
| Documentation integrity | The inventory currently contains repeated/misaligned §13.1 subsection identifiers from concurrent continuation edits (including repeated 13.1FO/FP and a 13.15 heading). Preserve all content; perform a dedicated numbering/duplicate reconciliation after the current commit sequence is fully classified. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR or branch refs changed. |
| Next action | Continue PR #160 Compare API positions 121–140, then sequentially through all 336. After PR #160, complete PR #168's commit-level classification and continue the remaining repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 101–120)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Main SHA before this documentation update | `091af4d64bb7fa8c1340b8699e386548aab5764f`. |
| Completed | Added §13.17 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 Compare API positions 101–120 of 336. |
| PR #160 coverage | Positions 1–120 of 336 are classified in the inventory. Older duplicate blocks for positions 1–20 and 21–40 remain visible; they are documentation duplication, not additional unreviewed commits. Preserve them until exact-content/dependency comparison authorizes cleanup. |
| Classification | All 20 commits are single-parent. Exact current-main blobs: positions 102, 107 and 112. Position 112 branches from position 102. Other changed-file results are integrated/evolved. |
| Important technical findings | MFA enrollment expiry is checked before DB writes; MFA remains deferred in login. Interaction/follow-up and manager assignment routes are source-integrated. Migration 018 is registered, not proven applied. Runtime config requires explicit HTTPS Origin, Argon2, rate-limit/HMAC, session-lifetime and body-size settings; no production environment or secrets were inspected. |
| Acceptance | Static commit/diff and current-main source/tree/manifest inspection only. No tests, Actions, package installation, database access, migration execution, runtime startup, browser, S3/ClamAV or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No application source, SQL, manifest, config, tests, Actions, runtime, browser, database, migration, deployment, PR, branch or ref was changed. |
| Next action | Continue PR #160 Compare API positions 121–140, then sequentially through all 336. After PR #160, complete PR #168's 43 commit rows and reconcile remaining repository objects. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 121–140)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Completed | Added the PR #160 positions 121–140 classification to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` in commit `091af4d64bb7fa8c1340b8699e386548aab5764f`. |
| PR #160 coverage | Positions 1–140 of 336 classified. Continue sequentially; do not restart. |
| Findings | Current Event Core candidate server mounts login and CRM over one canonical pool; login request body is bounded while streaming and client context uses socket peer. First-manager bootstrap is a local CLI/service path with credential activation and audit trail, not public self-registration. MFA route remains deferred 404. |
| Acceptance | Static commit and source inspection only. No tests, Actions, package installation, database access or bootstrap operation. |
| Documentation integrity | Inventory and Release Control contain concurrent continuation edits and repeated/misaligned subsection identifiers. Preserve all content; perform a dedicated exact-content/heading reconciliation after the current commit sequence is fully classified. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR or branch refs changed. |
| Next action | Continue PR #160 Compare API positions 141–160, then sequentially through all 336. After PR #160, complete PR #168's commit-level classification and continue the remaining repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 141–160)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Completed | Added §13.1FV to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 positions 141–160. Inventory update commit: `ad8822db09ca54c79de93aec2b8a8a60811cc9d4`. |
| PR #160 coverage | Positions 1–160 of 336 classified. Continue sequentially; do not restart. |
| Findings | MFA enrollment and challenge source components exist, including TOTP, encrypted secret, challenge storage, and migrations 018/019. They are not active in the login runtime. Current owner policy defers MFA for every role; password login issues a normal session, and `/api/auth/mfa/*` returns `mfa_deferred` / 404. Challenge integration attempts in positions 151–160 are superseded by this owner policy. |
| Acceptance | Static commit and source inspection only. No tests, Actions, package installation, database access or migration execution. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR or branch refs changed. |
| Next action | Continue PR #160 Compare API positions 161–180, then sequentially through all 336. After PR #160, complete PR #168's commit-level classification and continue the remaining repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative correction — 2026-12-24 (PR #160 positions 141–142 PostgreSQL bootstrap fixture)

| Field | Current record |
|---|---|
| Correction | The §13.1FV conclusion incorrectly stated that the first-manager bootstrap PostgreSQL assertion remains integrated in the current acceptance harness. Direct current-main reads show `tests/postgres-acceptance.mjs` and `scripts/run-postgres16-acceptance.mjs` do not import or invoke `assertFirstManagerBootstrap`. |
| Actual state | `tests/first-manager-bootstrap-postgres-assertions.mjs` remains as a standalone fixture, but the temporary runner integration introduced at PR #160 positions 141–142 is absent from current main. Inventory §13.1FV was corrected accordingly in commit `38dc5155785c0aeb1b08e3e367ccc165b7fe84c0`. |
| Disposition | Keep the assertion module as authored acceptance material; do not claim it is part of the current PostgreSQL acceptance run or that it passed. No test/runner/source code was changed. |
| Next action | Continue PR #160 Compare API positions 161–180 in order. |
| Acceptance | Static source read only. No tests, Actions, PostgreSQL, migration, runtime or deployment was run. |


### Authoritative correction — 2026-12-24 (recheck of PR #160 positions 141–142 against exact current-main tree)

| Field | Verified current-main state |
|---|---|
| Main SHA | `54bca4ec3c8047acfe2f24fbc441feadae5acf93` |
| PostgreSQL acceptance harness | `tests/postgres-acceptance.mjs` blob `4f935ed6bea3e357f0158a14c481335d20df43a0`; imports `assertFirstManagerBootstrap` at line 12, creates the isolated bootstrap schema at line 2133 and invokes the assertion at line 2139. |
| PostgreSQL runner | `scripts/run-postgres16-acceptance.mjs` blob `caf34606709823cc9efaa48b0b218e6ea974d9f1`; after safety preflight, it spawns `tests/postgres-acceptance.mjs`. |
| Correct status | Positions 141–142 are integrated into the current PostgreSQL acceptance harness/runner. The previous correction claiming no import or invocation was incorrect and is superseded by this exact tree/blob and source read. The suite remains NOT_RUN in this inventory pass. |
| MFA credential state | `employee-login-credential-reader.mjs` blob `c57135c6bb56d66fe4c52b3cc95a262f2be5a90a` still selects and returns `mfa_state` as `mfaState`. `employee-login-service.mjs` explicitly ignores that state under the 2026-12-12 owner policy; MFA remains deferred for every role. |
| Changes made | Documentation-only correction to §13.1FV and this Release Control checkpoint. No source, tests, runner, SQL, manifest or runtime code changed. No acceptance, tests or Actions were run. |
| Next action | Continue PR #160 Compare API positions 161–180. |

### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 161–180)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Completed | Added §13.1FW to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 positions 161–180. Inventory update commit: `25876f7f7cc9a63a4d91a26b2ed1f07e3800d911`. |
| PR #160 coverage | Positions 1–180 of 336 classified. Continue sequentially; do not restart. |
| Findings | Positions 163–180 record a temporary MFA challenge/enrollment integration path. It is superseded by the 2026-12-12 owner policy deferring MFA for every role. Current login runtime excludes the challenge/enrollment services and injects only `mfa_deferred` / 404. Migration 019 remains registered and referenced by schema acceptance source; no database application or test execution was established. |
| Preserved evidence | TOTP, encrypted secret, enrollment, challenge repository and HTTP modules remain dormant candidate artifacts. Keep them as historical/source evidence; do not recompose or mount under current policy. |
| Acceptance | Static commit and source inspection only. No tests, Actions, PostgreSQL, migration execution, KMS, secret inspection, runtime, browser or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR or branch refs changed. |
| Next action | Continue PR #160 Compare API positions 181–200, then sequentially through all 336. After PR #160, complete PR #168's commit-level classification and continue the remaining repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative correction — 2026-12-24 (PR #160 position 180 exact blob)

| Field | Verified current-main state |
|---|---|
| Main SHA | `a3eae71e418e63202ef59f8350e973d33cd98c3c` |
| Position 180 | Commit `2a5440060d68` changes `employee-login-credential-reader.mjs` to the exact blob `c57135c6bb56d66fe4c52b3cc95a262f2be5a90a`, which is still the current-main blob. Add position 180 to the exact-blob set for §13.1FW. |
| Credential-state semantics | The current reader does select and return `mfa_state` as `mfaState`. The current `employee-login-service.mjs` explicitly ignores that state under the 2026-12-12 owner policy and issues a normal session after password verification for every role. Do not confuse “read from DB” with “used as an MFA gate.” |
| Correction | §13.1FW's prior wording that the reader does not select MFA state, and its exact-blob list omitting position 180, are corrected in inventory commit to follow. |
| Next action | Continue PR #160 Compare API positions 181–200. |

### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 181–200)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Completed | Added §13.1FX to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 positions 181–200. Inventory update commit: `45dbb8b5b8922d7490a15f2699c00dd43263ef12`. |
| PR #160 coverage | Positions 1–200 of 336 classified. Continue sequentially; do not restart. |
| Findings | Positions 181–200 continue the historical MFA challenge/login integration. Current owner policy still defers MFA for every role; login runtime excludes the challenge/enrollment services and the MFA route remains `mfa_deferred` / 404. Migration 019 and its schema/challenge acceptance assertions remain in candidate source; no database application or test execution was established. |
| Disposition | Keep dormant MFA source, schema and acceptance evidence as historical/candidate material. Do not restore challenge login, MFA-specific config or enrollment routes without a new owner decision. |
| Acceptance | Static commit and source inspection only. No tests, Actions, PostgreSQL, migration execution, KMS, secret inspection, runtime, browser or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR or branch refs changed. |
| Next action | Continue PR #160 Compare API positions 201–220, then sequentially through all 336. After PR #160, complete PR #168's commit-level classification and continue the remaining repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 201–220)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Main SHA before this documentation update | `6659926a5542d61cf9c41374560a60fbc7ad495a`. |
| Completed | Added §13.1FY to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 Compare API positions 201–220 of 336. |
| Classification | Six exact current-main blobs: positions 207, 210, 212, 213, 214 and 219. Positions 202–206 are five verified empty commits. Other nine changed-file results are later blobs. |
| Important technical findings | The exact-role session issuance guard is active: current password login passes the role from credential lookup into session creation. Local Admin uses a loopback-only Event Core proxy and disables demo JSON in authenticated mode. Browser login is active, but MFA UI calls remain dormant: proxy allowlist contains login only and Event Core's MFA handler returns `mfa_deferred`. |
| Acceptance | Static commit/diff, tree/blob and source inspection only. No tests, Actions, package installation, database, migration, runtime, browser or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Next action | Continue PR #160 Compare API positions 221–240, then sequentially through all 336. After PR #160, complete PR #168's commit-level classification and continue the remaining repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 221–240)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Completed | Added §13.1FZ to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 positions 221–240. Inventory update commit: `d6e107859ae7916264dbeba550fd8e13251aa995`. |
| PR #160 coverage | Positions 1–240 of 336 classified. Continue sequentially; do not restart. |
| Findings | Local Admin/Event Core bridge is integrated in source: loopback-only proxy, exact HTTPS Origin, bounded bodies/responses, explicit auth/CRM allowlists, and authenticated CRM principal endpoint. Authenticated mode disables demo JSON. The local auth UI still contains unreachable MFA panels; backend and proxy support login only under the deferred-MFA policy. |
| Acceptance | Static commit and source inspection only. No tests, Actions, runtime startup, browser, network, database or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, HTML, JS, config, workflow, tests, Actions, runtime, browser, DB, migration, deployment, PR or branch refs changed. |
| Next action | Continue PR #160 Compare API positions 241–260, then sequentially through all 336. After PR #160, complete PR #168's commit-level classification and continue the remaining repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative correction — 2026-12-24 (Local Admin README catalog-routing statement — corrected)

| Field | Verified current-main state |
|---|---|
| Source-review baseline | `b454adcbabf8920413cdd19d53cbe7fe7188508d`. |
| Current source | Local Admin `src/server.mjs` includes `url.pathname.startsWith('/api/crm/catalog/')` in its Event Core proxy route gate. `src/event-core-auth-proxy.mjs` allowlists catalog routes. Event Core `crm-http.mjs` exposes the catalog API. |
| Correction applied | Replaced the stale README “Important integration gap” claim with the accurate current route status. README update commit: `b454adcbabf8920413cdd19d53cbe7fe7188508d`; new blob: `74e30acf57b2c2cf545853365df242dc2bee5017`. Inventory correction commit: `e88f16ed5c6ba287ace25d819832090775b72567`. |
| Remaining boundary | The separate `/api/crm/contacts` path remains absent from the Local Admin BFF allowlist. Catalog route presence is source-level evidence only; browser/network acceptance was not run. |
| Disposition | README remains KEEP, with the stale catalog statement now corrected. No catalog source or route code was changed. |
| Next action | Continue PR #160 Compare API positions 241–260. |

### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 241–260)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Main SHA before this documentation update | 90752e48f5455f4090d525391b1e956b46782b4d. |
| Completed | Added §13.1G0 to docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md, classifying PR #160 Compare API positions 241–260 of 336. |
| Classification | All 20 commits have changed files and one parent. Exact current-main blob: position 249. The other 19 results have later blobs; no empty commits. |
| Important technical findings | Authenticated CRM workspace, trusted /api/crm/me, manager-only lead.create, transactional manual lead/contact creation and manager-only active-agent directory are source-integrated. Local Admin proxy routes these through Event Core. The stale README catalog-routing statement has now been corrected. |
| Acceptance | Static commit/diff, tree/blob and source inspection only. No tests, Actions, package installation, database, runtime, browser or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Next action | Continue PR #160 Compare API positions 261–280, then sequentially through all 336. After PR #160, complete PR #168's commit-level classification and continue the remaining repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative correction — 2026-12-24 (PR #160 positions 251–258: manual contact route claims)

| Field | Current record |
|---|---|
| Correction | Inventory §13.1G0 now records that the current handler explicitly returns 404 for `GET /api/crm/contacts`; the Local Admin proxy has no contacts route; manual lead repository rejects duplicate phone/email identity and does not implement `lead.create_from_existing_contact`. |
| Documentation conflict | `KEY_OS_CRM_ROUTE_ROLE_ACTION_MATRIX_2026-12-12.md` nevertheless lists manager `GET /api/crm/contacts?q=...` and describes `lead.create_from_existing_contact` as an available POST capability. D-05 capability catalogue also omits `lead.create`, although current authz/handler/route matrix use it as manager-only. |
| Disposition | Keep current narrow source behavior. Do not treat contact search/existing-contact linking as implemented. Reconcile D-05 and route-role matrix as a documentation-only follow-up after the PR #160 commit sequence; no feature or permission expansion is authorized. |
| Inventory update | Addendum committed in `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` at `ce96d34d475fcbbf03aa25f1a1f6ccb20042961e`. |
| Next action | Continue PR #160 Compare API positions 261–280. |
| Acceptance | Static source/document inspection only; no tests, Actions, runtime, browser, database or deployment. |


### Authoritative correction — 2026-12-24 (manual lead phone-key normalization regression)

| Field | Verified current-main state |
|---|---|
| Source | Current manual-lead-repository.mjs blob b5538af87fc2a8c50d901fa1c3fca3f4de2ce596 strips a leading 7/8 from 11-digit numbers in normalizePhone. Current 001_init.sql generated phone_key strips non-digits only and preserves all digits. |
| Historical correction | PR #160 position 254 (2fca8f6a02c4) changed the normalizer to preserve all digits; its blob was b7d92115e2b06058f5fd865da7a22e1ec20e00a6. |
| Regression provenance | PR #164 merge/import commit c01d2d46c0339437d46e44a5a0efdb644898a3cd imported the earlier prefix-stripping implementation. PR #169 commit acf89b28a8fd02cbeb6ee5babe8b4dc725773961 narrowed manual intake but did not change the normalizer. |
| Risk | App-side lookup may miss the same identity when a stored 11-digit number and a new 10-digit national form differ by country prefix; the generated unique key preserves all digits, so those representations can produce distinct keys. This is a potential duplicate-identity gap, not evidence that duplicate rows already exist. |
| Disposition | UPDATE/FIX CANDIDATE. Choose one canonical phone-key policy and align manual input normalization, SQL generated key and existing data/backfill. Do not silently auto-merge contacts. No code/SQL changed. |
| Inventory update | Recorded in §13.1G0 and phone-key regression addendum; inventory update commit caba02fde332a83be577927928ed2565d41e542e. |
| Acceptance | Static source/schema/history inspection only. No tests, Actions or database queries were run to reproduce the case. |
| Next action | Continue PR #160 Compare API positions 261–280. |


### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 261–280)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Completed | Added §13.1G1 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 positions 261–280. Inventory commit: `eaa6d55f9d40f9dee4b68f4c11baa88b0d1695a0`. |
| PR #160 coverage | Positions 1–280 of 336 classified. Continue sequentially; do not restart. |
| Findings | Manager lead-intake and active-agent-directory routes are integrated in current source; manager-only authorization, CSRF, payload allowlist, idempotency hash, trusted principal and audit actor are enforced. The current UI creates first and assigns separately; do not infer atomic create-and-assign. |
| Important current-main discrepancy | Manual-lead input normalization strips a leading 7/8 from 11-digit numbers, while schema-generated `phone_key` preserves all digits. PR #160 position 254 corrected this historically, but a later import reintroduced the mismatch. Treat as a potential duplicate-identity gap; no code or SQL changed. |
| Documentation boundary | The D-05/route matrix mismatch for `lead.create`, `lead.create_from_existing_contact` and manager contact search remains recorded in §13.1G0. Keep current narrow implementation; do not expand route/action scope by inference. |
| Acceptance | Static commit, source and schema inspection only. No tests, Actions, package installation, database queries, runtime, browser or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Next action | Continue PR #160 Compare API positions 281–300, then sequentially through all 336. After PR #160, complete PR #168's commit-level classification and continue the remaining repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative correction — 2026-12-24 (phone-key normalization: migration 007 supersedes 001/002)

| Field | Verified current-main state |
|---|---|
| Main SHA | cce1c682c60a69b74e24cf1a63607106490273b7 |
| Application normalizer | manual-lead-repository.mjs removes non-digits and strips the leading 7/8 from 11-digit Russian phone values to produce a 10-digit key. |
| Final registered schema definition | migrations.manifest.json lists 001, 002, then 007_phone_key_ru_normalization.sql. Migration 007 drops/recreates phone_key using the same 7/8-prefix-to-10-digit normalization as the application. |
| Prior error | The previous phone-key regression addendum read only 001_init.sql and omitted registered migration 007. Its claim that current generated phone_key preserves all digits and conflicts with application normalization was incorrect. Position 254's preserve-all-digits change was later superseded; current application code and final registered migration definition align. |
| Remaining unknown | No database was queried. It is not verified whether any target database has actually applied migration 007. Its read-only preflight must be reviewed against a non-production copy before applying; the unique index intentionally fails on collisions and does not merge/delete contacts. |
| Disposition | Remove the alleged source/schema mismatch as a current-main defect. Keep migration 007 and its preflight. Treat target DB migration status and preflight results as UNKNOWN until separately verified. No code, SQL, manifest or DB changed. |
| Next action | Continue PR #160 Compare API positions 261–280. |


### Authoritative correction — 2026-12-24 (withdraw phone-key mismatch finding)

| Field | Corrected record |
|---|---|
| Prior claim | The preceding correction described a mismatch between `manual-lead-repository.mjs` prefix-stripping and the `001_init.sql` digits-only generated `phone_key`. That claim was incomplete and is withdrawn. |
| Current schema chain | `migrations.manifest.json` registers `007_phone_key_ru_normalization.sql` after 001/002. Migration 007 drops/recreates the generated `phone_key` with the same Russian 11-digit 7/8-prefix-to-10-digit normalization as the current application `normalizePhone`. |
| Correct disposition | Current application normalizer and final registered migration 007 are source-level aligned. The earlier 001/002 expression is superseded in the registered migration chain. No application-code fix is supported by this evidence. |
| Remaining uncertainty | Whether migration 007 has been applied to any target database remains UNKNOWN. Its read-only preflight and migration execution have not been performed. Do not silently auto-merge contacts. |
| Inventory correction | §13.1G0 now explicitly withdraws the false mismatch and records the migration-007 alignment. No source, SQL or database was changed or queried. |
| Next action | Continue PR #160 positions 281–300; do not treat phone normalization as a confirmed source/schema bug. |
| Acceptance | Static source/manifest/migration inspection only. No tests, Actions or database operations. |

### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 281–300)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Completed | Added §13.1G2 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 positions 281–300. Inventory commit: `5073c290983330aae219dd4437b0d01e28448665`. |
| PR #160 coverage | Positions 1–300 of 336 classified. Continue sequentially; do not restart. |
| Findings | Current application phone normalization matches registered migration 007; previous claimed mismatch is withdrawn. Manual-lead and webhook repositories share canonical submission/contact advisory-lock namespaces. Manager revalidation and active-agent directory are transactional/source integrated. Current PostgreSQL acceptance source checks lead/contact atomicity, idempotency, phone identity equivalence, audit rollback and active-agent directory, but was not run. |
| Acceptance | Static source, migration manifest, SQL and acceptance-source inspection only. No tests, Actions, PostgreSQL, migration execution, runtime, browser or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Next action | Continue PR #160 Compare API positions 301–320, then positions 321–336. After PR #160, complete PR #168's commit-level classification and continue the remaining repository inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (continuation — PR #160 positions 301–320)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #160 commit-level purpose inventory. |
| State | ACTIVE |
| Completed | Added §13.1G3 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 positions 301–320. Inventory commit: `a5b76c24c2663041ce5923adb6438f23227ecfee`. |
| PR #160 coverage | Positions 1–320 of 336 classified. Continue with the final 16 positions; do not restart. |
| Findings | Task completion/cancellation UI is integrated for current assignee. Positions 312/313/316/320 are two-parent integration/documentation merges; position 317 is empty. The auth/CRM foundation and CRM runtime paths from merges 312/316 are all present on current main, with later evolution. Historical “MFA required before manager/admin login” wording in merge 316 is superseded by the 2026-12-12 owner policy deferring MFA for every role. |
| Documentation disposition | Integration/recovery/strategy/preservation documents from positions 313–320 remain historical snapshots or owner-review drafts; current Release Control §3C remains the work order. |
| Acceptance | Static commit, parent/diff, current-main tree/blob and documentation inspection only. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Next action | Continue PR #160 Compare API positions 321–336, then close the 336-position commit sequence before proceeding to PR #168 and the remaining repository-wide objects. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #160 complete: 336/336 head positions)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide reconciliation against current main; close PR #160 commit sequence and reconcile its octopus-merge parents. |
| State | ACTIVE |
| Completed | Added §13.1G4 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #160 positions 321–336 and the merge result. Inventory commit: `d3d39f59097656c7daa88195d822a1e7868499a9`. |
| PR #160 coverage | **336/336 positions classified.** The 336-position Compare API head sequence is closed. |
| Merge finding | PR #160 merged at `b6681b8cfafb1d1744c2ad120d2dc7727b3cf848`, a four-parent octopus merge with parents: pre-merge main `ea09a46`; PR #151 head `1fa2084`; PR #160 head `a89fae5`; PR #168 head `6f4e7ca`. Current main is a descendant (`ahead_by=3894`, `behind_by=0`). |
| PR #151 status nuance | GitHub marks PR #151 CLOSED / UNMERGED (`merged_at=null`, `merge_commit_sha=null`), but its head SHA `1fa2084` is a direct parent of the octopus merge. Its branch content is therefore integrated into main through the PR #160/#168 octopus merge. Do not treat PR #151 as donor-only or delete its branch based solely on PR metadata. |
| PR #168 | GitHub marks PR #168 MERGED at the same octopus merge; head `6f4e7ca`. Its commit sequence still requires separate purpose inventory. |
| Next action | Inventory PR #168's exact base/head commit sequence, then resume PR #151 from the last verified checkpoint (positions 621–630 completed; next 631–640), using the octopus merge ancestry and current main as the comparison baseline. |
| Acceptance | Static Compare API, PR metadata, commit-parent, diff and current-main ancestry inspection only. No tests, Actions, runtime, browser, database, migrations or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #168 complete: 43/43 head positions)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory/reconciliation against current main; PR #168 Phase A A1 catalogue history. |
| State | ACTIVE |
| Main SHA before this documentation update | `59b5d840086a2c53e3f293b10b5a5d3a3db79f4d`. |
| Completed | Added §13.1G5 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying all 43 PR #168 commits and its final 14-file diff. |
| PR #168 | CLOSED / MERGED at four-parent octopus merge `b6681b8cfafb1d1744c2ad120d2dc7727b3cf848`; head `6f4e7ca89b3f8c6de9993a5ac072925e676ea818` is parent 4. Compare base/head: 43 ahead, 0 behind; one two-parent branch-sync merge at position 40; one empty commit at position 8. |
| Current-main comparison | Current main was `59b5d840086a2c53e3f293b10b5a5d3a3db79f4d`, 3,897 commits ahead of octopus merge and 0 behind. PR final 14 paths: 3 exact blobs, 9 evolved blobs, 2 donor SQL/registry files relocated intact under `sql/deferred/pr168/`. |
| Key disposition | Keep canonical catalogue implementation; migration 020 donor renamed/adapted to canonical 023 and registered in current JSON manifest. Keep old 020 SQL and donor registry only as deferred provenance. Historical Phase A/AP-01 docs need status notices. No source or SQL changes. |
| Acceptance | Static Compare API, commit/diff, PR metadata, current-main tree/blob and source/document inspection only. No tests, Actions, PostgreSQL, migration execution, browser, runtime or deployment. Actual database migration state remains UNKNOWN. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Next action | Resume PR #151's 717-position commit history from the last verified checkpoint (positions 621–630 completed; next 631–640), then continue remaining repository PRs, branches, docs and configuration objects. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative correction — 2026-12-24 (PR #168 catalogue audit evidence)

| Field | Current record |
|---|---|
| Inventory update | Added the A1 audit-document reconciliation to §13.1G5 in `REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, commit `78241329a0815896a7d713cbc6e4e16793a76888`. |
| Current price handling | Catalogue server/write path uses decimal strings and PostgreSQL `numeric(18,2)`; the old A1-B2 Number-coercion claim is superseded for catalogue persistence. A later PR #178 buyer-matching card display still formats via JavaScript Number, a separate display-only precision risk. |
| Current schema | Donor migration 020 is deferred; registered canonical 023 contains freshness constraints and no generic metadata dependency. No database application is established. |
| Acceptance gap | `real-estate-catalog-postgres-assertions.mjs` remains standalone; current PostgreSQL acceptance runner does not invoke `assertRealEstateCatalog`. Unit/HTTP test source exists but no tests were run. |
| Next action | Resume PR #151 from last verified positions 621–630; next positions 631–640. Reconcile all claims against the four-parent octopus merge and current main. |

### Authoritative session checkpoint — 2026-12-24 (PR #168 complete: 43/43 head positions)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #168 commit-level purpose inventory. |
| State | ACTIVE |
| Main SHA before this documentation update | `418455df018e91ca5abfe21bb6026ff1a4f36260`. |
| Completed | Added §13.1G5 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`; all 43 PR #168 Compare API positions classified. |
| PR metadata / ancestry | PR #168 CLOSED / MERGED at `b6681b8cfafb1d1744c2ad120d2dc7727b3cf848`; head `6f4e7ca89b3f8c6de9993a5ac072925e676ea818` is a direct parent of the four-parent octopus merge. |
| Commit topology | 43 positions: 42 one-parent commits, one two-parent merge at position 40; position 8 is empty. |
| Current-main comparison | Exact same-path blobs at positions 29, 32, 33, 38. Exact blobs relocated under deferred PR #168 paths at positions 9 and 36. Other changes are later/evolved or represented by canonical migration 023. |
| Migration decision | Donor migration 020 conflicts with main's already-owned number 020. Preserve donor 020 and donor registry under `sql/deferred/pr168/`; canonical catalogue migration is registered as active `023_real_estate_catalog.sql`. Do not execute migrations. |
| Documentation issue | Event Core README has a current-main notice but retains a historical ingress-scaffold body that omits the current catalogue subsystem. Classify **KEEP + UPDATE** for the later documentation reconciliation pass. |
| Acceptance | Static PR/Compare API, parent/diff, tree/blob, source and manifest inspection only. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Next action | Resume PR #151 from the last verified checkpoint: positions 621–630 complete; next positions 631–640. Use exact Compare API sequence and current-main/merge ancestry. Do not reopen PR #160 or repeat earlier ranges. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative checkpoint correction — 2026-12-24 (after PR #168 completion)

| Field | Corrected current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory/reconciliation beyond the completed PR histories. |
| State | ACTIVE |
| Completed PR histories | PR #151/#152 are already reconciled in §§13.1FM–FP; PR #160 is 336/336 in §§13.1FC–G4; PR #168 is 43/43 in §13.1G5. The old pointer to PR #151 positions 631–640 is stale and must not be followed. |
| Latest completed repository-wide work | §§13.11–13.13: live branch-ref census, identity/workflow branches, Finance and PR145 A1 review branches. |
| Next action | Inspect the remaining archive/session/security divergent branch group, including normalized ZIP/checksum provenance and CI workflow permissions. Then close out remaining non-PR-head refs and proceed to the 47 closed-unmerged PRs. |
| Guardrails | Preserve refs until content, ancestry, unique commits, paths and dependencies are reviewed. No tests/Actions, runtime, browser, DB, migrations, S3, ClamAV, deployment, PR merges/closures or branch/ref changes/deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #151 positions 631–640)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide reconciliation against current main; PR #151 commit-level purpose inventory. |
| State | ACTIVE |
| Main SHA before this documentation update | `f38955801a1eb4cf3350f667361ecf72b4937f59`. |
| Completed | Added §13.1G6 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #151 positions 631–640 of 717. |
| Commit classification | Ten one-parent commits, all with changed files. Exact same-path current-main blobs: positions 631–632. |
| Security finding | OOXML local-header CRC/size integrity hardening and its regression test are present in current main. Test not executed. |
| UI/runtime finding | Donor upload-intent UI fix and “UI complete” docs are not evidence of current-main UI. PR #151 head, octopus merge and current main Local Admin app.js have no attachment UI. Current architecture says HTTP/runtime/UI integration incomplete; S3 disabled by default and production S3/ClamAV acceptance absent. |
| Business rule | Signed-contract manager confirmation requires signed date; attachment optional. If supplied, it must be same-deal, clean, available and integrity-verified. Manager attachment review is not a signing prerequisite. |
| Acceptance | Static Compare API, commit/diff, parent, current-main/head/merge tree and docs inspection only. No tests, Actions, runtime, browser, DB, migrations, S3, ClamAV or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Next action | Continue PR #151 Compare API positions 641–650, then sequentially. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (archive/session/security unassociated branch group)

| Field | Verified current-main state |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current `main`; close the remaining archive/session/security divergent unassociated branch group before proceeding to non-PR-head refs and closed-unmerged PRs. |
| State | ACTIVE |
| Main SHA before this documentation update | `f38955801a1eb4cf3350f667361ecf72b4937f59`. |
| Tree verification | Recursive Git tree complete (`truncated=false)): 917 blobs and 120 tree entries. The 917 tracked-file count and all top-level file-category counts match the current source manifest. |
| Documentation delta | Compare from manifest capture `61335b66846b5f31e3b340d62eecc0e7f08200ed` to current main returned 57 commits, 0 behind, and 9 changed paths. The changes are control, inventory, catalog/manifest and status documentation; no application source, SQL migration or runtime configuration path changed. The manifest's `audited_commit` remains the last source-inventory capture, not a claim that it equals the current documentation head. |
| `chore/repair-event-core-server-lockfile` | Live head `ae297d9cff4d551254d63110ab25290b2e10482c`; compare to main: 1 ahead / 4,668 behind, one changed file. Its sole contribution is a one-off lockfile-repair workflow with `contents: write`, restricted by both trigger and job guard to this branch and pushing only to its own ref. Main has no such workflow; all seven active root workflows declare `contents: read`. Current lockfile/checksum maintenance is represented by the main source-tree CI and current checksum manifest. **Disposition: SUPERSEDED; retain history, do not port or enable the write-capable workflow.** |
| `ops/rebuild-normalized-archive-v1` | Live head `949b942a27b959e0924fe942a13bef610f1157e8`; compare to main: 31 ahead / 7,315 behind, 15 changed files. Its normalized ZIP blob is `82b291ae48967f53a4b2b934c050b07624432d22`; current main ZIP blob is `b30f099ea1cc85fca99f00eaf9a4a97658b95201`. Existing ZIP central-directory inspection records identical 196-entry path sets and four differing entry CRC/size records; the branch ZIP contains older authz/CRM snapshots. Branch archive checksum declares `927e5f4d01a772ea6ff8e235471f1d5c7ba13a6c666b67cd0b3bad8c41ce7801`; current main checksum declares `e60e5b74dafb59719410e235a4e5fcd115b45adbbd049f99a6713ab3e8279414`. The branch lockfile checksum values differ from current main for Event Core server and Local Admin; the Event Core root lockfile value matches. **Disposition: SUPERSEDED / technical retirement candidate; retain provenance, do not replace main archive or port branch code.** |
| `spike/opaque-session-proof-v3` | Live head `f5e95398f2b240891982679ec81d5511c73a03b6`; compare to main: 10 ahead / 7,315 behind, nine changed files. Its dedicated workflow is read-only (`contents: read`); main's source-tree CI already includes the newer session-resolver spike job. The branch resolver predates current idle-expiry and CSRF-token-hash loading. **Disposition: SUPERSEDED BY MAIN; retain history, do not port its resolver or workflow.** |
| `spike/postgres-trusted-session-resolver` | Live head `c4221ff7d5ce564cd9894f56775a11ac568191fa`; compare to main: 9 ahead / 7,315 behind, two changed files. It contains an older candidate-path PostgreSQL cookie resolver; current main has the newer standalone session proof and authorization composition, including idle expiry and CSRF hash loading. **Disposition: SUPERSEDED SECURITY SPIKE; retain history, do not port.** |
| Workflow permission result | All seven root workflows currently in main were fetched individually; each has explicit `permissions: contents: read`. No current root workflow requests `contents: write`, `pull-requests: write` or `actions: write`. The old repair workflow's write permission is branch-scoped and is not part of main. |
| Checksum/archive boundary | Current main checksum manifests and Git blob identities were compared with the old branch records. The historical branch ZIP was not downloaded or re-extracted in this checkpoint; the 196-entry/four-difference result is reused from the prior documented central-directory inspection. A checksum declaration is provenance, not proof of a CI run or deployment. |
| Branch deletion | No branch was deleted. The connected GitHub toolset has no branch-delete operation; do not use force ref updates as a substitute. Retire only after owner approval and safe deletion capability. |
| Acceptance | Static Git tree, live ref, Compare API, workflow, checksum-manifest and existing archive-inspection evidence only. No tests, GitHub Actions, package installation, database, migrations, runtime, browser, deployment or network acceptance. |
| Changes made | Documentation-only update to this Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, PR, branch or ref was changed. |
| Next action | Close out the remaining non-PR-head refs using the live branch census and existing semantic review; then proceed to the 47 closed-unmerged PRs, checking exact ancestry, unique commits, changed paths and dependencies before assigning dispositions. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #151 positions 641–650)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide reconciliation against current main; PR #151 commit-level purpose inventory. |
| State | ACTIVE |
| Main SHA before this documentation update | `06e236761723c7bb55d6034347d5c9fde34c856a`. |
| Completed | Added §13.1G7 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #151 positions 641–650 of 717. |
| Commit classification | Ten one-parent commits, all with changed files. Exact same-path current-main blobs: positions 643 and 648. |
| Current-main S3 boundary | Standalone lazy S3 factory and disabled-by-default config test are present. Active `server.mjs`, package manifest/lockfile and server-wiring tests do not include S3/ClamAV composition or AWS SDK dependencies. PR #151 runtime wiring commits are donor-only, not current-main runtime integration. |
| Acceptance | Static Compare API, commit/diff, parent and current-main source/config/docs inspection only. No tests, Actions, package installation, DB, migrations, runtime, browser, S3, ClamAV or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Next action | Continue PR #151 Compare API positions 651–660, then sequentially. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #151 positions 651–660)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide reconciliation against current main; PR #151 commit-level purpose inventory. |
| State | ACTIVE |
| Main SHA before this documentation update | `3041adde40cd3bc1e9a2b4c3104475076a8167d3`. |
| Completed | Added §13.1G8 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #151 positions 651–660 of 717. |
| Commit classification | Ten one-parent commits, all with changed files. All ten changed-file blobs have later current-main versions; no exact same-path blobs or empty commits. |
| Business rule confirmed in current source | `contract_signed` requires manager authorization and a valid past signed date. Attachment evidence is optional; if supplied, it must be same-deal, available, clean, SHA-256 verified and scanned. Manager document review is not a prerequisite. |
| Document/retention boundary | KEY OS records agency-side progress and optional evidence; developer legal team owns legal preparation/validation/registration. Attachment retention is conditional on an actual agency need. |
| S3 boundary | Position 651 donor S3 wiring claim is not current-main evidence; see §13.1G7. |
| Acceptance | Static Compare API, commit/diff, parent, current-main source and documentation inspection only. No tests, Actions, runtime, browser, DB, migrations, S3, ClamAV or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Next action | Continue PR #151 Compare API positions 661–670, then sequentially. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (live branch census and closed-unmerged PR structural pass)

| Field | Verified current-main state |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current `main`; continue commit-level review of closed-unmerged PR history. |
| State | ACTIVE |
| Main SHA before this documentation update | `06e236761723c7bb55d6034347d5c9fde34c856a`. |
| Live branch census | GitHub matching-refs returned **233 branch refs**. The 233-row `GIT_BRANCH_INVENTORY_2026-12-14.md` table contains 233 unique names: no missing or extra refs. All 232 non-main branch SHAs match the inventory snapshot; the only SHA difference is `main`, which advanced through the documentation-only Release Control commits recorded above. |
| Open PR census | 13 open PRs, all Draft: #180–#184, #186–#187, #192, #196, #201–#202, #204 and #209. Current heads/bases match the previously recorded dependency map. No PR was merged, closed or retargeted. |
| Closed-unmerged PR census | Two complete GitHub pages returned **47 closed PRs with `merged_at=null`** (23 on page 1, 24 on page 2). Exact PR numbers: #3, #8, #9, #11–#14, #19–#22, #24–#25, #29–#31, #40–#42, #44, #51–#52, #77, #81, #98, #130, #146–#149, #151, #153, #172–#173, #177, #179, #185, #191, #193–#195, #197–#200, #203 and #207. A non-null `merge_commit_sha` on a closed PR is not treated as proof of merge; `merged_at` and ancestry are checked separately. |
| Structural PR pass | All 47 PR records were fetched and their final changed-file lists compared with current-main blob paths/SHAs. This is a PR-level structural pass, **not yet the full per-commit purpose inventory**. PR #151's 717-position history is already reconciled in the earlier §§13.1FM–FP record and is not restarted. |
| Key lineage dispositions | #3/#8/#9/#11/#12–#14 and #19–#31 are historical architecture, security, test and source candidates whose changed paths are retained, evolved, renamed, removed as exact duplicates, or superseded by later canonical work; their old PR statuses do not authorize replay. #40–#42 are superseded by consolidated PR #43; current documentation paths are evolved. #51 and #52 are isolated lead-assignment/contact-identity spikes whose source remains under `spikes/`, not active runtime. #77's knowledge-base and compensation material is largely retained, with later README/index and archive path changes; #81's finance specification is retained as a draft. #98 explicitly declined changes to the immutable CFO archive reference and duplicate data-contract proposal. #130's login service is evolved in current main through the later auth integration. #146–#149 are superseded workflow-step iterations; their source evolved into the PR #151 line and migration IDs were relocated/deferred to avoid collisions. |
| Recent PR lineage | #153 is a validation-only branch whose two BFF/proxy files are evolved in current main; its specific route-alias behavior still requires commit-level confirmation before acceptance. #172 is superseded by #175. #173/#177 Buyer Matching changes are represented by later merged/evolved main source; do not treat their old branches as merge candidates. #179 is a documentation sync with all five paths evolved. #185 is superseded by #187. #191/#193/#194/#195 are superseded by the still-open Draft #192; their distinct test/UI contributions must be checked against #192 before final disposition, and are not accepted merely because the files exist in main. #197–#203 are superseded/carried into the still-open Draft AP-01 chain ending at #204; no intermediate PR is independently mergeable. #207 is superseded by open Draft #209; tests remain NOT_RUN. |
| Important unported item | PR #14 adds a cursor-context PostgreSQL test file that is absent from current main. Its stated scenario assumes cross-organization reuse; current owner scope is one agency/one legal entity. Preserve as historical test evidence and assess whether any same-agency cross-agent cursor assertion is still needed; do not silently count the absent file as implemented. |
| PR #151 ancestry | PR #151 head `1fa2084685d6b5cb7eb2436139e1cf3542be9880` is a direct parent of octopus merge `b6681b8cfafb1d1744c2ad120d2dc7727b3cf848`; it is integrated into current main through that merge despite GitHub's `merged_at=null` status. Its 717 positions were already classified; do not repeat them. |
| Remaining commit-level work | The other 46 closed-unmerged PRs still require sequential commit-level purpose, parent/diff, unique-change and current-main ancestry classification. PR-level structural results are not a substitute. Start with PR #3's 12 commits; then proceed in ascending PR-number order, skipping only already-completed ranges and PR #151. |
| Acceptance | Static GitHub PR metadata, changed-file lists, current-main tree/blob comparison and existing documentation only. No tests, Actions, package installation, PostgreSQL, migrations, runtime, browser, deployment or network acceptance. |
| Changes made | Documentation-only update to this Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, PR, branch or ref was changed. |
| Next action | Begin PR #3's exact commit-sequence inventory (12 commits), classify each commit's purpose and current-main disposition, then continue sequentially. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Correction — PR #151 signed-contract lifecycle is candidate source, not mounted runtime

Current-main composition was checked after §13.1G8: `deal-lifecycle-repository.mjs` contains the optional-evidence rule, but `first-slice-crm-runtime.mjs` does not compose it and `crm-http.mjs` does not expose deal-lifecycle routes. Active migration manifest ends at 025; PR #151 migrations 026, 056 and 060 are under `sql/deferred/pr151/`. Therefore this is retained candidate source/tests, not an active CRM capability. No migrations or tests were run. Keep deferred pending explicit scope/integration review.


### Authoritative session checkpoint — 2026-12-24 (PR #151 positions 661–670; integration-boundary correction)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; PR #151 commit-level purpose inventory. |
| State | ACTIVE |
| Main SHA before this documentation update | `fa92c806c3c29a3ab3ae4b2764dd438e63086bdb`. |
| Completed | Added §13.1G9 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`; inventory commit: `cfd9b223056f75a641863c575425b4f933d99aa7`. |
| Commit classification | PR #151 positions 661–670: ten one-parent commits, all with changed files. Exact current-main blob matches: position 666 and 669 design documents. Position 665 migration 060 is an exact blob relocated under `sql/deferred/pr151/`. |
| Corrected §13.1G8 statement | Positions 657–658 are exact current-main blob matches. The deal-lifecycle repository and unit test are present, but not composed into current HTTP/runtime. The earlier “all ten later blobs/no exact matches” statement is superseded. |
| Current integration boundary | Current `crm-http.mjs`/tests, `first-slice-crm-runtime.mjs`, `server.mjs`, Local Admin `app.js`, PostgreSQL acceptance harness and active migration manifest do not provide the PR #151 deal attachment/signed-contract workflow. Migrations 056/060 are deferred; active manifest is 001–025. S3/ClamAV composition and AWS SDK dependencies are absent from current main. |
| Business rule retained | Manager-authorized `contract_signed` requires a valid signed date; attachment is optional and, if supplied, must be same-deal, available, clean and integrity-verified. Developer legal team owns legal processing; internal review is optional. This is repository-source present, not end-to-end accepted. |
| Documentation disposition | Keep the attachment architecture and signed-contract design records. **KEEP + UPDATE** the PR #151 implementation inventory and donor master roadmap where branch-only S3/UI/acceptance claims are described as current-main integration; correct PR #151 status to CLOSED / UNMERGED. |
| Acceptance | Static Compare API, commit/diff, parent, exact tree/blob, current-main source, migration-manifest and documentation inspection only. No tests, Actions, package installation, database, migrations, runtime, browser, S3, ClamAV or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Next action | Continue PR #151 Compare API positions 671–680, then sequentially. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (closed-unmerged PR #3 complete: 12/12 commits)

| Field | Verified current-main state |
|---|---|
| Active gate / item | §3C — commit-level inventory of closed-unmerged PRs; PR #3 canonical architecture/inventory documentation and archive organization. |
| State | ACTIVE |
| Main SHA before this documentation update | `0ebb90e1b5b3b5f36c7684b8d3508ed82d0efcff`. |
| PR metadata | PR #3 is CLOSED with `merged_at=null`; head `1f230d6d820d1ff66da239e792f2d545fe1e1924`; 12 commits; 14 changed paths. All 12 commits have exactly one parent. |
| Position 1 — `e9e6f197a125` | Adds `docs/architecture/REPOSITORY_STATUS.md`, the first repository/source inventory snapshot. Current file is retained but explicitly marked historical; current inventory/control is in Release Control, Catalog and Manifest. **KEEP — historical baseline with superseding-status notice.** |
| Position 2 — `c1865fbbd1a0` | Adds `archive/README.md`, recording archive provenance, exact blobs and safe handling. Current file is retained and expanded. **KEEP + UPDATE — canonical archive index.** |
| Position 3 — `fac87ef71e80` | Moves two audit ZIPs into `archive/audit-packages/`, reference ZIPs into `archive/reference-materials/`, the skills ZIP into `archive/skills/`, and three audit reports into `docs/audits/`. The current tree retains the audit ZIPs, mobile ZIP, canonical skills ZIP and audit reports. `BUG_DIAGNOSTICS.zip` was an exact blob duplicate of the retained skills ZIP and was removed in cleanup PR #188; its history remains. **KEEP canonical paths; duplicate path removal is justified by exact blob identity.** |
| Position 4 — `394906c304e2` | Rewrites root README to describe the actual repository tree and safety boundary. Current README is evolved and points to Release Control, Catalog, Manifest and docs index. **KEEP + UPDATE — current entry point.** |
| Position 5 — `e1b836d284f9` | Creates the canonical data-model draft, initially proposing organization/membership/tenant entities. This was a proposal, not an approved schema. Current document explicitly records the owner decision for one agency/one legal entity and excludes organization/membership/multi-tenant entities from the target model. **KEEP — historical proposal with owner-decision correction.** |
| Position 6 — `fbd299c8da5a` | Updates the model draft with source-tree and CI evidence as it stood on 2026-10-31. Current document retains this as dated historical evidence; old ZIP/CI status is not current acceptance. **KEEP — historical evidence, not release status.** |
| Position 7 — `f1d923251a58` | Adds the source-to-canonical mapping draft. Current file is retained and corrected for the single-agency target; organization and membership are excluded from the canonical model. **KEEP + UPDATE — mapping reference, not migration authority.** |
| Position 8 — `6b9b245a8448` | Empty commit: no changed files and no diff. **NO CONTENT CONTRIBUTION — preserve commit only as Git history; no file action.** |
| Position 9 — `7bf8cf338c75` | Adds the canonical backend decision register proposal. Current document is explicitly marked HISTORICAL PROPOSAL; section 9 supersedes earlier open/proposed language for owner decisions. **KEEP — decision provenance; not a second authority.** |
| Position 10 — `51ecaa187883` | Updates data-model draft to CI run #43 and a normalized candidate ZIP checksum. This is dated historical acceptance evidence and does not establish present runtime/production readiness. **KEEP — historical CI snapshot.** |
| Position 11 — `3d787630b73e` | Updates the same draft to CI run #44. The artifact and run details are historical and superseded by later committed-source integration and current acceptance boundaries. **KEEP — historical CI snapshot; do not treat as current verification.** |
| Position 12 — `1f230d6d820d` | Updates the model draft with PR #5's committed source tree and run #12 acceptance. The current source tree is now present under `candidate/`; the old snapshot does not prove today's tests, migrations or production state. **KEEP — historical source-import evidence.** |
| Current-main file reconciliation | PR #3's final 14-path diff: 7 exact current-main blobs, 6 evolved current-main blobs and 1 absent path. The absent path is the duplicate `BUG_DIAGNOSTICS.zip`; its canonical identical blob remains at `archive/skills/OPERATIONS_IMPROVEMENT_SKILL.zip`. No PR #3 application source, SQL migration or runtime configuration was introduced. |
| Overall disposition | **CLOSED / UNMERGED; NO REPLAY.** Retain and use the evolved canonical documentation/archive paths; retain the empty commit only in history; do not restore the duplicate ZIP or revive obsolete tenant proposals/CI status. |
| Acceptance | Static PR commit sequence, one-parent topology, per-commit file/diff inspection, final PR changed-file list and current-main blob comparison only. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Changes made | Documentation-only update to this Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, PR, branch or ref was changed. |
| Next action | Continue with PR #8's exact 28-commit sequence and classify each commit's purpose, changed paths, ancestry and current-main disposition; then continue ascending PR order. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #151 positions 661–670)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide reconciliation against current main; PR #151 commit-level purpose inventory. |
| State | ACTIVE |
| Main SHA before this documentation update | `b7a9c476c4d6d11e893fb12dc01a62e97ae8459b`. |
| Completed | Added §13.1G9 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #151 positions 661–670 of 717. |
| Commit classification | Ten one-parent commits, all with changed files. No exact same-path blobs; position 665's exact migration blob is preserved at a deferred path. |
| Migration boundary | Migration 060 is under `sql/deferred/pr151/`, excluded from active manifest. Migrations 026 and 056 are also deferred; active chain ends at 025. |
| Runtime/UI boundary | Deal lifecycle module is candidate source but not composed by first-slice runtime or exposed by current CRM HTTP handler. Donor UI changes at positions 663/668 are absent from final PR head, octopus merge and current main app.js. |
| Business boundary | Developer legal team owns legal preparation/validation/registration; agency file checks are not legal approval. Evidence remains optional and retention conditional on agency need. |
| Acceptance | Static Compare API, commit/diff, parent, source/tree, merge tree and migration/docs inspection only. No tests, Actions, DB, migrations, runtime, browser, S3, ClamAV or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Next action | Continue PR #151 Compare API positions 671–680, then sequentially. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (closed-unmerged PR #8 complete: 28/28 commits)

| Field | Verified current-main state |
|---|---|
| Active gate / item | §3C — commit-level inventory of closed-unmerged PRs; PR #8 stale architecture/source-mapping branch. |
| State | ACTIVE |
| Main SHA before this documentation update | `ecae849e2ae6fd97de60b74ea69cf81bfed0420d`. |
| PR metadata | PR #8 is CLOSED with `merged_at=null`; head `567051bec6371b9ca7a6bd12910c43520cb2a0e2`; 28 commits, all single-parent; 16 changed paths. Its body explicitly says it was superseded by clean main-based PR #9 after PR #4 and #5 had merged. No direct PR #8 merge is inferred. |
| Positions 1–3 | `bbdfbc2e2713` adds source-mapping/security-gap audit; `5c75775940ae` adds architecture decision register; `3696ddff38cd` adds draft identity/tenant boundary. Current corresponding audit/decision/model docs are retained but evolved and corrected by the owner-approved single-agency decision. **KEEP as historical design/provenance; do not restore multi-tenant proposal as target.** |
| Positions 4–6 | `f0f0297a88c2` adds loopback-only voice-proxy bind guard; `5bcfb21397a0` wires the guard into Event Core startup; `223e8f2f2a1a` adds unit tests for loopback allow/unsafe bind rejection. The guard source blob is exact in current main; server and test files are evolved. **KEEP — security hardening is retained in current source; current tests not run in this inventory.** |
| Positions 7–9 | `902561a8c73d` updates `.env.example`; `c8f98de10556` updates server README; `4d73dec48685` records the residual proxy trust boundary in the source-mapping audit. Current paths are evolved. **KEEP — documentation remains useful, but proxy trust is not production-enabled; host session/CSRF/Origin and remote-proxy allowlisting remain separate gates.** |
| Positions 10–11 | `a6b833ad8814` adds branch-scoped candidate refresh/PostgreSQL acceptance workflow with `contents: write`; `480b832cbf70` pins Node 22.23.4. The refresh workflow is not in current main. Its write permission is limited to the old architecture branch; it must not be reintroduced into main. **SUPERSEDED; retain historical CI provenance only.** |
| Positions 12–13 | `ca650a4d5917` and `6b17b58e9074` refresh normalized ZIP/checksum and import-status evidence after security hardening. They are successive artifact snapshots on the old branch, not distinct canonical source releases. Current main has a later ZIP/checksum. **SUPERSEDED; do not copy old archives or checksums.** |
| Position 14 | `4440bb0d5358` makes ZIP packaging deterministic: sorted paths, fixed timestamps, `zip -D -X`, and same-run byte comparison. **KEEP THE REPRODUCIBILITY REQUIREMENT; current main source-tree CI independently rebuilds and checks the normalized ZIP.** |
| Position 15 | `9a0f13858561` refreshes the archive/checksum after reproducible packaging. **SUPERSEDED artifact snapshot; no separate source change.** |
| Position 16 | `fd5b02dcfc73` adds committed-source byte-reproducibility verification to source-tree CI. **KEEP THE CONTROL; current main CI performs a normalized ZIP rebuild/comparison.** |
| Positions 17–18 | `753a06486e84` pins Actions, Node and PostgreSQL image and disables cancellation; `2cbc076bfaa1` pins PostgreSQL digest and avoids unnecessary refresh commits. Current main workflows retain pinned actions/Node/PostgreSQL digest and explicit `contents: read`; the old write-capable refresh workflow remains absent. **KEEP the security/reproducibility controls as evolved in main; do not port old workflow.** |
| Positions 19–20 | `53ca1fd43eeb` corrects the voice-proxy PR reference; `5d6c5b567248` updates identity-boundary status. Both are documentation-only and current docs are evolved. **KEEP as historical updates; current owner/security status supersedes their dated wording.** |
| Position 21 | `3d5bcedf9597` adds `KEY_OS_PROJECT_STATUS_2026-10-31.md`. This path is absent from current main; current Catalog, Manifest and Release Control provide the active project/source status. **SUPERSEDED; do not resurrect a parallel status authority.** |
| Position 22 | `13c686cada33` pins Node/actions/PostgreSQL digest in the legacy materializer workflow. That workflow is absent from current main; its pinned-runtime controls are reflected in the current source-tree CI where applicable. **SUPERSEDED; history only.** |
| Positions 23–24 | `2f207b13516d` expands branch-scoped refresh triggers and lockfile validation; `44c495a5c512` adds workflow-run-triggered archive verification. Both alter the old `contents: write` refresh pipeline, not the current read-only main pipeline. **SUPERSEDED; do not port the workflow or its write permission.** |
| Position 25 | `68e144ab49b7` adds cross-organization direct-ID, task/audit/event scoping assertions to Local Admin PostgreSQL integration tests. Current test file is evolved and retains organization-scoped list, membership, assignment and event-idempotency tests, but no direct-ID `getLead` assertion is present. The Local Admin organization model is not the owner-approved target model. **PRESERVE as historical test evidence; do not count direct-ID cross-organization assertion as current coverage. Assess same-agency cross-agent direct-ID coverage separately in Event Core.** |
| Position 26 | `e29df2bcd861` refreshes the normalized ZIP/checksum after position 25. **SUPERSEDED artifact snapshot; current main artifact is later and must remain authoritative.** |
| Positions 27–28 | `173f3de5cbcc` gates archive parity on non-PR events; `567051bec637` adds extraction parity, checksum validation and archive integrity checks to the old refresh workflow. Current main source-tree CI has read-only archive integrity, checksum and reproducibility checks. **KEEP the validation requirements as evolved in main; do not port the old branch-scoped refresh mechanism.** |
| Current-main reconciliation | PR #8 final diff has 16 paths: 1 exact blob (`runtime-safety.mjs`), 12 evolved paths and 3 absent paths (two old refresh/materializer workflows and the dated project-status file). The 3 absent paths are superseded; the old normalized archive and sidecar are evolved historical artifacts, not canonical. |
| Overall disposition | **CLOSED / UNMERGED / SUPERSEDED BY #9/#10 AND LATER MAIN. NO REPLAY.** Retain the loopback guard, its evolved tests, current docs and reproducibility/security controls. Do not restore branch-scoped write workflows or old archive snapshots. Keep the unported direct-ID test gap explicit. |
| Acceptance | Static PR commit sequence, one-parent topology, per-commit file/diff inspection, final PR changed-file list and current-main blob/source inspection only. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. Historical Actions claims in PR descriptions were not rerun or revalidated. |
| Changes made | Documentation-only update to this Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, PR, branch or ref was changed. |
| Next action | Continue with PR #9's exact 26-commit sequence; distinguish its unique source/docs from duplicated PR #8 history and branch-scoped write workflow before final disposition. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #151 positions 671–680)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide reconciliation against current main; PR #151 commit-level purpose inventory. |
| State | ACTIVE |
| Main SHA before this documentation update | `2895322e31ca7d63ace011ef8e5f83859e27be6e`. |
| Completed | Added §13.1G10 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #151 positions 671–680 of 717. |
| Commit classification | Ten one-parent commits, all with changed files. No exact same-path blobs; current files are evolved or donor-only docs are absent. |
| Source finding | Candidate deal-lifecycle module retains future signed-date rejection with five-minute clock-skew allowance; test source evolved but NOT_RUN. Module is not composed by first-slice runtime; CRM HTTP has no lifecycle routes; migrations 026/056/060 remain deferred. |
| Business boundary | Developer legal team owns legal preparation/validation/registration. ClamAV is technical malware scanning, not legal approval. Manager attachment review is optional and not a prerequisite for the signed milestone. |
| Acceptance | Static Compare API, commit/diff, parent, current-main source, migration and docs inspection only. No tests, Actions, DB, migrations, runtime, browser, S3, ClamAV or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Next action | Continue PR #151 Compare API positions 681–690, then sequentially. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (closed-unmerged PR #9 complete: 26/26 commits)

| Field | Verified current-main state |
|---|---|
| Active gate / item | §3C — commit-level inventory of closed-unmerged PRs; PR #9 clean main-based voice-proxy/security and CI follow-up. |
| State | ACTIVE |
| Main SHA before this documentation update | `2895322e31ca7d63ace011ef8e5f83859e27be6e`. |
| PR metadata | PR #9 is CLOSED with `merged_at=null`; head `701ba8c0d35f1b460e4a74d71abb041368288e16`; 26 commits, all single-parent; 14 changed paths. Its body says PR #10 superseded it; no PR #9 merge is inferred. |
| Positions 1–3 | `a42f463ebf6b` rebases source-tree CI onto the clean main-based branch; `be39b1ae11b2` and `cfb098476949` sync the environment example and server README for the loopback proxy boundary. Current paths are evolved; **KEEP the current documentation/CI controls, not this old branch state.** |
| Positions 4–6 | `192970295828` adds `runtime-safety.mjs`; `8e4f5ead7bcb` wires it into server startup; `ec5ddfba5424` adds loopback/non-loopback tests. The guard source is exact in current main; server and test blobs are evolved. **KEEP — the loopback fail-closed control is present in current source.** |
| Position 7 | `a9573e7d5dac` adds the identity/tenant-boundary draft. Current document is evolved and explicitly excludes multi-tenant organization scope under the owner-approved single-agency decision. **KEEP as corrected historical security contract.** |
| Positions 8–12 | `2527d65634db` updates normalized import provenance; `0e3f24f4231f` adds dated project status; `5cedefec4f91` adds source-mapping/security audit; `d3d274255fef` adds decision register; `6e6bf395d1bc` syncs the archive checksum sidecar. Import/audit/decision docs and sidecar are evolved; the dated project-status file is absent and superseded by current Catalog/Manifest/Release Control. **KEEP evolved docs and provenance; do not restore the parallel status file or old checksum.** |
| Position 13 | `5396f2aa8d5f` adds a main-based candidate refresh workflow with `contents: write`. It is not in current main. **SUPERSEDED; retain history only.** |
| Position 14 | `0a7ff3f52017` updates dated project status after PR #4/#5 were merged. The status path is absent from current main; current source/control docs supersede it. **HISTORY ONLY.** |
| Position 15 | `5c2c8b37138d` adds fetch-depth and rebase-before-push to the refresh workflow to avoid branch races. **SUPERSEDED with the workflow.** |
| Position 16 | `810723cf7490` refreshes the binary normalized ZIP; binary diff is not text-readable. Its final archive snapshot is superseded by later main archive/checksum state. **DO NOT COPY.** |
| Positions 17–18 | `dca5da952c34` corrects archive source provenance and records the main-based refresh; `32e1f97d574c` updates project status after PR #9 acceptance. The import document is evolved; project-status path is absent. **KEEP provenance update; status snapshot is superseded.** |
| Positions 19–20 | `39e45352110a` adds `npm audit --audit-level=high` gates to source-tree CI; `096e1c65df42` adds the same gate to candidate refresh. **UNPORT​ED SECURITY CONTROL.** Current main source-tree CI runs `npm ci --no-audit` and contains no `npm audit` step. Record as an explicit review gap; do not silently count as implemented or add without a separate approved scope/dependency review. |
| Position 21 | `c6a30869cdab` restores main push validation and prevents follow-up baseline jobs after a failed refresh. This is specific to the old dual-workflow architecture; current main uses a single read-only source-tree CI. **SUPERSEDED by current workflow topology.** |
| Position 22 | `e15067c2406d` documents the high-severity dependency audit gate. The import document is evolved, but the control itself is not active in current main. **KEEP as historical design/evidence; current CI gap remains.** |
| Position 23 | `539337d1f037` removes workflow-run chaining and runs full archive/lockfile checks on pull requests. Current main CI performs PR source integrity, archive and lockfile checks. **KEEP the acceptance intent as evolved in main.** |
| Position 24 | `bc4b342e8ea8` separates read-only candidate testing from a dependent release-publishing job; the publish job receives the write permission only after acceptance. This is safer than the earlier workflow-wide write token, but the refresh/publish workflow is not present in current main. **RETAIN AS FUTURE DESIGN REFERENCE ONLY; do not port automatically.** |
| Position 25 | `cc552c982a7b` refuses publication if the tested source branch moved before publishing. **KEEP AS A FUTURE PUBLISHER INVARIANT; not an active current-main workflow.** |
| Position 26 | `701ba8c0d35f` records source-tree and dependency-audit evidence. The import document is evolved; run references are historical. **KEEP as dated evidence, not current acceptance.** |
| Current-main reconciliation | PR #9 final diff has 14 paths: 1 exact blob (`runtime-safety.mjs`), 11 evolved paths and 2 absent paths (the refresh workflow and dated project-status document). Current main has seven root workflows with explicit `contents: read`; its source-tree CI pins Actions/Node/PostgreSQL and checks archive/lockfile integrity/reproducibility. The separate write-token publisher workflow is absent. |
| Overall disposition | **CLOSED / UNMERGED / SUPERSEDED BY #10 AND LATER MAIN. NO REPLAY.** Keep loopback guard, evolved docs, pinned/read-only CI and archive integrity checks. Explicitly record the absent high-severity npm audit gate and the unported publisher safeguards as review items, not active features. |
| Acceptance | Static PR commit sequence, one-parent topology, per-commit file/diff inspection, final PR changed-file list and current-main workflow/source inspection only. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Changes made | Documentation-only update to this Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, PR, branch or ref was changed. |
| Next action | Continue with PR #11's exact three-commit sequence and verify how its two documentation corrections were carried into PR #13/#43 and current main. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PR #151 positions 671–680)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory/reconciliation; PR #151 commit-level purpose pass. |
| State | ACTIVE |
| Completed | Added §13.1G10 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #151 Compare API positions 671–680 of 717. |
| Classification | Ten single-parent commits, linear sequence, one changed file each. Seven changed paths have later current-main blobs; three donor document paths are absent from main. |
| Important source boundary | The future-date guard and validation test are present in candidate source. The deal-lifecycle repository remains unmounted: no first-slice runtime composition, CRM HTTP route, Local Admin proxy/UI, or active migrations 026/056/060. Those migrations remain under `sql/deferred/pr151/`; active manifest ends at 025. |
| Documentation follow-up | Candidate `DECISION_REGISTER.md` D-INT-06 still says `won` requires “verified signed-contract evidence”; update to trusted developer status + signed date, with attachment optional. Do not treat this wording correction as authorization to activate lifecycle migrations or runtime. |
| Acceptance | Static Compare API, commit/diff, parent, current-main tree/blob, source wiring, migration manifest and documentation inspection only. No tests, Actions, package installation, database, migrations, runtime, browser, S3, ClamAV or deployment. |
| Changes made | Documentation-only Inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Next action | Continue PR #151 Compare API positions 681–690, then sequentially through position 717. After the 717-position purpose pass, reconcile remaining repository objects, divergent branches and closed-unmerged PRs. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (closed-unmerged PRs #11–#13 complete: 22/22 commits)

| Field | Verified current-main state |
|---|---|
| Active gate / item | §3C — commit-level inventory of closed-unmerged PRs; repository provenance, Event Core relational integrity and Local Admin tenant-test proposals. |
| State | ACTIVE |
| Main SHA before this documentation update | `bf9969e9c6e1f724b0753776bbd190686b07264e`. |
| PR #11 metadata | CLOSED / `merged_at=null`; head `e9ce6a13bf71d8a76cc3c059ece60bb10ba3ef10`; 3 one-parent commits; 2 changed paths. |
| PR #11 position 1 — `a8f2ee762dba` | Updates source-mapping audit provenance to the post-PR #10 main baseline and normalized archive checksum. **KEEP — current audit path is evolved; retain as dated provenance.** |
| PR #11 position 2 — `51c8f6091696` | Updates `REPOSITORY_STATUS.md` with PR #10/main CI evidence and source baseline. **KEEP — current repository status is evolved; not release authority.** |
| PR #11 position 3 — `e9ce6a13bf71` | Adds a precise list of what the existing Local Admin two-organization tests do and do not prove, including missing direct-ID, task/audit/event reads, cross-agent and HTTP/session/search/cursor coverage. **KEEP — gap classification remains useful; do not overstate the tests as full IDOR acceptance.** |
| PR #11 disposition | **CLOSED / UNMERGED; DOCUMENTATION-ONLY; superseded/evolved in current main and later PR #13 evidence.** Both changed paths have evolved current-main blobs; no source or SQL changes. |
| PR #12 metadata | CLOSED / `merged_at=null`; one one-parent commit `2ff37d9ba3df`; one changed path. |
| PR #12 position 1 — `2ff37d9ba3df` | Adds the Event Core relational-integrity review: independently validated contact/lead/task references can permit cross-contact relations through direct SQL/future write paths even when current repository code composes consistent values. It is explicitly a static review/proposal, not a migration or backend approval. Current review file is evolved. **KEEP — historical integrity audit and design input; no schema change authorized by this PR.** |
| PR #13 metadata | CLOSED / `merged_at=null`; head `887e1b3a155f9dbf8b4762391e61ca152da57310`; 18 one-parent commits; 6 changed paths. |
| PR #13 positions 1 and 10 — `3d83cc084c40`, `920a5cb95205` | Add temporary branch-scoped `contents: write` refresh workflows for PostgreSQL acceptance. Positions 4 and 13 (`7478f7693615`, `e2357bbfcad4`) delete those workflows. **Final branch tree contains no refresh workflow; do not port the privileged workflow.** |
| PR #13 position 2 — `8797da4ecd0a` | Adds direct-ID `getLead`/`getTask` isolation, organization-scoped task/audit/event collection reads and provider/event-key isolation to Local Admin PostgreSQL integration tests. **NOT PRESENT in current main test file.** |
| PR #13 positions 3 and 12 — `cb8caa62ca96`, `62a1b028d366` | Regenerate normalized ZIP/checksum for the proposed tenant-test branch; branch checksum changes from `39f1a1f...` to `1f9f675c...`. These are branch-only test artifacts, not the current main normalized ZIP. **SUPERSEDED; do not copy archive/checksum.** |
| PR #13 positions 5–9 — `cc0259fe92ec`, `b509d69eeff8`, `c2ba9fd661ac`, `8e3357c4322f`, `eb1c5a9d5e34` | Update source audit, repository status and provenance to distinguish main baseline from the proposed tenant-test release, and record the branch's committed-source acceptance. **KEEP as dated evidence; current status/catalog/manifest and Release Control supersede the old baseline.** |
| PR #13 position 11 — `31b993fbc09d` | Adds PostgreSQL manager/agent resource-visibility assertions to the proposed Local Admin test suite. **NOT PRESENT in current main test file.** |
| PR #13 positions 14–18 — `8878ddf3b068`, `5ed715e84349`, `f344fdf69f2f`, `4cd72e430974`, `887e1b3a155f` | Correct workflow-event versus tested-source provenance, record repeated manager/agent visibility and residual gaps, and document final branch CI run #43 (3/3 jobs). These are historical branch-only acceptance records; no current-main test run is implied. **KEEP as historical evidence, not active acceptance.** |
| PR #13 current-main reconciliation | All six final PR #13 paths have evolved current-main blobs: Local Admin `postgres.integration.test.mjs`, normalized-import provenance, repository status, source-mapping audit, checksum sidecar and ZIP. Current Local Admin integration test has organization-scoped list, membership/assignment, optimistic concurrency, audit rollback and event-idempotency tests, but no direct-ID `getLead`/`getTask` test and no manager/agent visibility test. |
| PR #13 scope decision | The proposed tests assume Local Admin's two-organization schema. Owner-approved target is one agency/one legal entity; Local Admin PostgreSQL adapter is not the active HTTP runtime. Preserve these tests as historical candidate evidence; do not count them as current Event Core same-agency authorization acceptance or automatically port the organization model. Any same-agency cross-agent direct-ID gap must be assessed against Event Core separately. |
| PR #13 acceptance boundary | Its recorded GitHub Actions runs #15/#17/#18/#43 are historical branch-run claims only. No run was initiated or independently revalidated in this inventory. |
| Overall dispositions | PR #11: KEEP evolved documentation. PR #12: KEEP evolved static integrity audit. PR #13: CLOSED / UNMERGED; preserve historical test evidence and provenance; do not merge or port its multi-organization schema/test architecture automatically. |
| Acceptance | Static PR commit sequence, one-parent topology, per-commit file/diff inspection, final PR changed-file list and current-main source/test comparison only. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Changes made | Documentation-only update to this Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, PR, branch or ref was changed. |
| Next action | Continue with PR #14's exact 12-commit sequence; isolate the unported pagination-cursor test and determine whether any same-agency cross-agent cursor invariant remains necessary. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #151 positions 681–690)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide reconciliation against current main; PR #151 commit-level purpose inventory. |
| State | ACTIVE |
| Main SHA before this documentation update | `db11736285d4f1b8bd73943f69ef771d327265a5`. |
| Completed | Added §13.1G11 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying PR #151 positions 681–690 of 717. |
| Commit classification | Ten one-parent commits, all with changed files. Exact same-path current-main blobs: positions 683, 689 and 690. |
| Product boundary | Developer legal team owns legal preparation/review/registration. KEY OS records agency-side handoff; manager confirms commercial signing from trusted developer status. Existing lead tasks are not a deal-scoped legal checklist. |
| Implementation boundary | Developer-handoff minimum-slice doc is design only. Current main first-slice runtime/CRM HTTP do not mount deal lifecycle; migrations 026/056/060 remain deferred. Donor UI label change is not retained in current main. |
| Documentation follow-up | Update donor-branch provenance in signed-contract design and roadmap; do not state donor API/UI as current-main functionality. |
| Acceptance | Static Compare API, commit/diff, parent, current-main source and docs inspection only. No tests, Actions, DB, migrations, runtime, browser, S3, ClamAV or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, config, tests, Actions, runtime, browser, DB, migration, deployment, PR, branch or ref was changed. |
| Next action | Continue PR #151 Compare API positions 691–700, then sequentially. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (closed-unmerged PR #14 complete: 12/12 commits)

| Field | Verified current-main state |
|---|---|
| Active gate / item | §3C — commit-level inventory of closed-unmerged PRs; pagination cursor reuse and repository-scope test proposal. |
| State | ACTIVE |
| Main SHA before this documentation update | `5600faa87c334ad11855d0b8eec775bcaab296a9`. |
| PR metadata | PR #14 is CLOSED with `merged_at=null`; head `c80d937be0751dd1bcf14dd475bfea8472290fae`; 12 one-parent commits; 4 final changed paths. It is stacked on PR #13's branch, not directly on main. |
| Position 1 — `d33899239a22` | Adds cursor-reuse assertions to the Local Admin PostgreSQL integration test, using `decodeListCursor` and manager-issued pagination state. |
| Position 2 — `936effcb3fe1` | Documents that cursor payload is a position marker, not an authorization credential; row visibility must still be enforced by SQL scope. It explicitly says this is not authenticated HTTP pagination acceptance. |
| Position 3 — `f36f02759aa3` | Adds a temporary branch-scoped artifact refresh workflow with `contents: write`. |
| Position 4 — `e569a1181779` | Refreshes the branch normalized ZIP and creates a one-off `.zip.sha256` sidecar. |
| Position 5 — `d9acdc5c4bcd` | Removes the inline cursor test from the normalized Local Admin source tree so that candidate source remains immutable; the test is moved to a separate CI harness. |
| Position 6 — `2c62caf8a94f` | Deletes the temporary privileged refresh workflow. Final PR tree does not retain it. |
| Position 7 — `3cb582fb09dc` | Adds `ci/key-os-pagination-scope-acceptance.test.mjs`, a separate disposable-PostgreSQL harness that reuses a manager cursor in agent and second-organization contexts. |
| Position 8 — `0355e205a739` | Adds a workflow step to execute that harness against disposable PostgreSQL. |
| Position 9 — `bba83e0b486b` | Refreshes the branch ZIP/checksum after moving the test to `ci/`. This is a branch artifact, not current main. |
| Position 10 — `bd1761363264` | Documents the CI harness boundary and clarifies that cursor integrity is not an authorization boundary. |
| Position 11 — `89cdc3ae21cf` | Adds `ci/**` to PR/push path filters so harness-only changes trigger CI. |
| Position 12 — `c80d937be075` | Records branch committed-source run #52 (3/3 jobs) as successful; this is historical branch-only evidence. |
| Current-main reconciliation | PR #14 final diff has 4 paths: source-tree CI and source-mapping audit have evolved current-main blobs; `ci/key-os-pagination-scope-acceptance.test.mjs` and the one-off ZIP checksum sidecar are absent. The Local Admin integration test was reverted to the prior source state before the final commit. Current main has no separate pagination harness or cursor-specific acceptance step. |
| Security interpretation | The test demonstrates a useful repository-level principle for the Local Admin multi-organization candidate: a decoded/reused cursor must not widen the SQL predicates already enforced by the repository. It does not prove active HTTP route, trusted-session or Event Core behavior. Current owner target is one agency/one legal entity, and Local Admin PostgreSQL is not the active HTTP runtime. |
| Overall disposition | **CLOSED / UNMERGED; KEEP AS HISTORICAL SECURITY TEST EVIDENCE; DO NOT PORT THE MULTI-ORG HARNESS AS-IS.** The same-agency cross-agent cursor invariant remains a separate question for the active Event Core read path; it is not proven by PR #14 and must not be marked complete. |
| Acceptance | Static PR commit sequence, one-parent topology, per-commit file/diff inspection, final PR changed-file list and current-main source/workflow comparison only. Historical Actions run #52 was not rerun. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Changes made | Documentation-only update to this Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, PR, branch or ref was changed. |
| Next action | Continue with PR #19's exact two-commit sequence and then PRs #20–#22, tracing the session-spike evolution into current main without reopening already completed branch-family review. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (closed-unmerged PRs #19–#22 complete: 22 unique commits)

| Field | Verified current-main state |
|---|---|
| Active gate / item | §3C — commit-level inventory of closed-unmerged PRs; opaque PostgreSQL session resolver and trusted-principal spike family. |
| State | ACTIVE |
| Main SHA before this documentation update | `3933b3ec39f58f0a59fbcb2d398afa936e907e58`. |
| Shared ancestry | PR #19 has 2 commits; PR #20 repeats those 2 and adds 3 (5 total); PR #21 repeats those 5 and adds 3 (8 total); PR #22 repeats those 8 and adds 14 (22 total). All unique commits are single-parent. Do not count the shared first commits as separate new changes in each PR. |
| PR #19 positions 1–2 | `54e812a5ed7f` adds `key_sessions` SQL with a SHA-256 token hash, user FK, absolute expiry, revocation and last-seen fields; `572b73bfdbe7` adds the cookie parser/hash lookup adapter. **KEEP as the first isolated technical proof; both current-main files are evolved.** |
| PR #20 positions 3–5 | `f2a315835154` adds unit coverage for hashed opaque cookies and malformed/duplicate/oversized tokens; `7930985419d0` adds an isolated package manifest; `aa07ae05a2f9` adds guarded disposable loopback PostgreSQL acceptance. Package manifest is exact in current main; test and SQL/adapter files are evolved. **KEEP as spike test provenance, not production acceptance.** |
| PR #21 positions 6–8 | `a8a0f2e31737` adds a dedicated read-only spike workflow; `81cd0ecadf93` documents the proof and its explicit exclusions (no login, issuance/rotation/logout, cookie policy, CSRF/Origin, rate limiting, recovery, MFA or production HTTP wiring); `f3762df9d836` adds the spike to the consolidated source-tree CI. The dedicated workflow was removed by PR #22; current main retains the spike in the root source-tree CI. **KEEP the consolidated CI job and README limitations; no separate workflow.** |
| PR #22 position 9 — `2cf6af1b3f90` | Temporarily removes the expiry-after-creation constraint to allow expired sessions to remain stored for negative tests. The constraint is later restored in position 15 with explicit test coverage. **Intermediate correction only; not final state.** |
| PR #22 position 10 — `c118e1620854` | Removes the redundant dedicated spike workflow after the root source-tree CI job exists. **KEEP this consolidation; dedicated workflow absent from current main.** |
| PR #22 positions 11–13 | `e23524624b14` adds authoritative `key_users` loader (ID, role and active state come from DB, not browser); `f354371fdc63` adds session-to-trusted-principal unit integration; `ca8466f344e5` extends PostgreSQL acceptance through `createPrincipalResolver`. User loader is exact in current main; tests are evolved. **KEEP — trusted identity composition remains in the isolated spike/test surface.** |
| PR #22 position 14 — `1427d8db519c` | Documents that the initial fail-closed principal resolver conflated invalid credentials and dependency outages. Later PR #24 changes the contract to distinguish 401 from 503; current docs/source are evolved. **KEEP as historical defect-to-fix provenance.** |
| PR #22 positions 15–16 | `f681e64e9587` restores the expiry-after-creation SQL constraint; `23ef50e74d8d` adds PostgreSQL negative coverage for invalid expiry intervals. Current schema/test are evolved. **KEEP the invariant and regression intent.** |
| PR #22 positions 17–19 | `0b04e2e597cf` adds a pinned package lock; `63b495d1e634` switches CI from `npm install` to `npm ci`; `f9a5d7aa4fc7` documents deterministic installation. Package lock and manifest are exact in current main; CI and README are evolved. **KEEP.** |
| PR #22 positions 20–22 | `a3ea0283c9bc` documents expiry-after-creation; `49f112d912a0` discloses missing idle timeout/last-seen updates; `68e8e9736274` discloses missing session-retention/cleanup policy. Current README is evolved and more explicit. **KEEP as lifecycle limitations; these gaps must not be hidden by unit/DB tests.** |
| Current-main reconciliation | PR #19 final 2 paths are evolved. PR #20 final 5 paths include exact package manifest plus evolved SQL/adapter/tests. PR #21 final 8 paths include exact package manifest, evolved spike files/root CI and absent dedicated workflow. PR #22 final 10 paths include exact package manifest, lockfile and user loader, with the remaining schema/adapter/tests/README/CI evolved. |
| Current-main session state | Current isolated spike schema stores hashes for both session and CSRF tokens, absolute and idle expiry, revocation and last-seen timestamps. Resolver accepts only the `__Host-key_os_session` cookie, validates active users, updates last-seen and slides idle expiry without exceeding absolute expiry; a separate loader returns the session-bound CSRF hash. This is source-level state in the isolated spike, not proof of production HTTP wiring. |
| Production boundary | Current spike README still says no login/password verification, issuance/rotation, logout endpoint, cookie attribute enforcement, CSRF/Origin middleware wiring, rate limiting, recovery, MFA or production HTTP wiring. Later login/auth composition elsewhere in the candidate does not make this spike itself a complete production session lifecycle. |
| Overall disposition | **PRs #19–#22 CLOSED / UNMERGED; KEEP EVOLVED SPIKE AND TEST PROVENANCE.** Use current main's evolved schema/adapter/user loader/CSRF/idle-expiry behavior and consolidated CI as the reference. Do not resurrect old versions or the removed dedicated workflow. No production migration or HTTP activation is authorized by these PRs. |
| Acceptance | Static commit sequence, one-parent topology, per-commit file/diff inspection, final PR changed-file lists and current-main source/README/CI comparison only. Historical Actions runs were not rerun. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Changes made | Documentation-only update to this Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, PR, branch or ref was changed. |
| Next action | Continue with PR #24's 15-commit sequence, then PR #25 and #29; reconcile auth 401/503 semantics and same-agency lead-scope behavior with current main before final dispositions. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PR #24 auth dependency outage sequence)

| Field | Verified current-main state |
|---|---|
| Active gate / item | §3C — commit-level inventory of closed-unmerged PRs; trusted-principal and authorization dependency boundary. |
| State | ACTIVE |
| Main SHA before this documentation update | `0780e8c3fe3b9802e9b72461a7e79c8817caecac`. |
| PR metadata | PR #24, “Distinguish auth dependency outages from invalid sessions”, CLOSED / DRAFT / UNMERGED; 15 single-parent commits. Head `fdb8e59dadf28bd5af2ae5364e4d5ee7c116b8c9`. Its recorded base is `spike/opaque-session-proof-v2` at `1427d8db519c`, an intermediate PR #22 commit; the branch later advanced to `68e8e9736274`. Do not merge or replay without rebasing and revalidating the full boundary. |
| Position 1 — `20469823ae8e` | Adds a generic 503 `authentication_service_unavailable` error. Explicit invalid session status 401 remains an authentication denial; session-provider and authoritative-user-store dependency failures become 503. |
| Position 2 — `a6c4379cec50` | Splits unit assertions for invalid/disabled/mismatched identities (401) from session/user-store dependency failures (503), without leaking internal errors. |
| Position 3 — `408a54cd520d` | Adds CRM HTTP boundary tests: user-store outage → generic 503; explicit invalid session → 401; repositories must not be queried before identity resolution. |
| Position 4 — `33d780b29160` | Temporarily changes inactive/unsupported-role expectations to 503. |
| Position 5 — `0aa5a17ad744` | Corrects position 4: inactive/unsupported identities remain 401; only actual database/provider exceptions become 503. This is the final intended classification. |
| Position 6 — `a4d9d4d173d0` | Extends principal integration tests through the CRM HTTP handler for 401/503 and non-disclosure. |
| Position 7 — `ddb9e580e993` | Changes CRM HTTP handling to preserve 401/403 and map unexpected identity dependency failures to generic 503. |
| Position 8 — `e9f0d9b5f824` | Adds Event Core server unit/contract tests independently of the archive-integrity gate. |
| Position 9 — `d0c17ad56c03` | Moves Local Admin/Event Core/server test steps before the normalized archive comparison, so an archive mismatch does not hide test failures. |
| Position 10 — `03023ff7c3e9` | Removes installed `node_modules` directories before comparing the candidate tree with the archive, avoiding dependency-install noise in source/archive parity checks. |
| Position 11 — `91c366612c94` | Changes object-level authorization checker exceptions to generic 503; an explicit false result remains 403. |
| Position 12 — `3fb2e5cf5bbc` | Adds tests for object-level authorization dependency outages (503) versus negative/malformed decisions (403). |
| Position 13 — `6d0a1fb38f8c` | Temporarily adds a PR-branch-scoped archive rebuild helper with `contents: write` and persisted checkout credentials. It is limited to the same-repository `fix/auth-store-outage-status-v1` PR branch. |
| Position 14 — `9d8d00ccef75` | Regenerates the branch normalized ZIP and sidecar; branch sidecar declares `927e5f4d...`. These are branch artifacts, not current main. |
| Position 15 — `fdb8e59dadf2` | Removes the one-time privileged archive rebuild helper. The final PR tree does not retain it. |
| Current-main code reconciliation | Current `authz.mjs`, `crm-http.mjs`, `authz.test.mjs`, `crm-http.test.mjs` and the spike principal-integration test have evolved blobs, but current source retains the same behavior: invalid identity 401; session/user-store outage 503; explicit object denial 403; object-checker outage 503; generic public error bodies. Verification flags: `{"authz503":true,"authz401":true,"objectChecker503":true,"http503":true,"workflowReadOnly":true,"workflowNoRebuildHelper":true,"workflowServerTests":true,"workflowNodeModulesPrune":false}`. |
| Current-main CI reconciliation | Current source-tree workflow is read-only (`contents: read`) and has independent Event Core server tests. The `node_modules` pruning step from PR #24 is **not** present in current main (verified false); treat that step as branch-only. The workflow contains no temporary rebuild helper. No workflow was run. |
| Archive reconciliation | PR #24 ZIP blob `82b291ae48967f53a4b2b934c050b07624432d22`, sidecar blob `13579e76e1024c79666746a8838178f1e6799851`, declared digest `927e5f4d...`; current main ZIP blob `b30f099ea1cc85fca99f00eaf9a4a97658b95201`, sidecar blob `8bce9c1fa6bb64376b2eda058900992dcd2e207a`, declared digest `e60e5b74...`. Do not copy the PR artifact or sidecar. |
| Overall disposition | **CLOSED / UNMERGED / SUPERSEDED BY CURRENT-MAIN AUTHORIZATION IMPLEMENTATION. KEEP the 401/503/403 contract and tests as provenance; no code cherry-pick required. Do not restore the temporary write-enabled archive helper or branch ZIP.** |
| Acceptance | Static PR metadata, 15-commit/one-parent sequence, per-commit diffs, final PR changed-file list, current-main source/test/workflow/blob comparison only. Historical Actions run #86 was not rerun. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Changes made | Documentation-only Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, archive, PR, branch or ref was changed. |
| Next action | Continue with PR #25, then PR #29, as directed by the preceding checkpoint. Reconcile same-agency lead-scope behavior with current main; do not reopen the already reviewed session-spike branch family. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PR #25 two-agent lead isolation acceptance)

| Field | Verified current-main state |
|---|---|
| Active gate / item | §3C — commit-level inventory of closed-unmerged PRs; same-agency lead resource isolation. |
| State | ACTIVE |
| Main SHA before this documentation update | `bba606bc2a4657f84bdc86188610fbf8b78ca824`. |
| PR metadata | PR #25, “Add PostgreSQL acceptance for two-agent lead isolation”, CLOSED / DRAFT / UNMERGED; head `75af09a0d742d9f550614971ebb586385838dcab`; 9 commits. Base was PR #24 branch `fix/auth-store-outage-status-v1` at `3fb2e5cf5bbc`, an intermediate PR #24 commit. Position 6 is a two-parent merge joining the refreshed PR #24 head `fdb8e59dadf2` with the lead-scope test branch. |
| Position 1 — `32c1660df591` | Adds PostgreSQL 16 acceptance for two active agents, one shared contact, two assigned leads and one unassigned lead. Each agent must list only its own lead, must not fetch the other agent's lead by guessed UUID, must not see the unassigned lead, and must still fetch its own lead. |
| Position 2 — `5bcea6fe5a9c` | Fixes the unassigned fixture to use empty legacy `responsible_id` plus null `responsible_user_id`, satisfying the existing legacy constraint without assigning the lead. |
| Positions 3–5 — `6d0a1fb38f8c`, `9d8d00ccef75`, `fdb8e59dadf2` | Exact duplicate PR #24 positions 13–15: temporary branch-scoped archive rebuild helper, ZIP/sidecar regeneration, then helper removal. Do not count as new PR #25 source behavior. |
| Position 6 — `faa9e393228f` | Two-parent merge of PR #24's refreshed final head with the lead-scope test branch. This carries the 401/503 base and the new PostgreSQL test together; it is not a new product feature beyond those parents. |
| Position 7 — `7b06e84862c7` | Adds a second one-time branch-specific `contents: write` archive rebuild helper for `test/lead-scope-postgres-acceptance-v1`. |
| Position 8 — `12f481fe7ac6` | Regenerates the PR branch normalized ZIP and sidecar; sidecar declares `4eb20267...`. Branch artifact only. |
| Position 9 — `75af09a0d742` | Removes the temporary lead-scope archive rebuild helper. Final PR tree does not retain it. |
| Current-main test reconciliation | Current `server/tests/postgres-acceptance.mjs` contains an evolved `assertLeadScopeIsolation` using the same two-agent/shared-contact/two-assigned/one-unassigned scenario. Current main additionally verifies manager visibility across all agency leads, including the unassigned queue. The current root source-tree workflow includes Event Core PostgreSQL 16 acceptance and is read-only. The test blob is evolved, not identical to PR #25. |
| Acceptance boundary | This proves repository-level same-agency agent row isolation and manager-wide repository visibility in the disposable PostgreSQL acceptance source. It does not by itself prove authenticated HTTP route enforcement or production readiness. PR #25 body explicitly limits its proof to repository acceptance. |
| Archive / workflow reconciliation | PR #25 branch ZIP blob `510b7f387ffd040e5fef9ec734a33aa2720b0e64`, sidecar blob `8b17f633acbee4b2f46db39473d31019275be6ed`, declared digest `4eb20267...`; current main ZIP blob `b30f099ea1cc85fca99f00eaf9a4a97658b95201`, sidecar blob `8bce9c1fa6bb64376b2eda058900992dcd2e207a`, declared digest `e60e5b74...`. Current main has no branch-scoped rebuild helper and keeps workflow permissions read-only. |
| Overall disposition | **CLOSED / UNMERGED; KEEP THE LEAD-SCOPE ACCEPTANCE IN CURRENT MAIN; DO NOT PORT THE DUPLICATE TEST OR BRANCH ZIP AGAIN.** Current main extends the proof with manager-wide visibility. The helper is removed in the final PR tree; do not restore it. |
| Acceptance | Static PR metadata, commit sequence/parent graph, per-commit diffs, final PR changed-file list, current-main PostgreSQL acceptance source and workflow comparison only. Historical Actions run #90 was not rerun. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Changes made | Documentation-only Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, archive, PR, branch or ref was changed. |
| Next action | Continue with PR #29, as directed by the preceding checkpoint; reconcile the same-agency lead-scope and session authorization boundary without reopening the completed session-spike branch-family audit. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PRs #29–#44 reconciled; PR #43 fully inspected)

| Field | Verified current-main state |
|---|---|
| Active gate / item | §3C — commit-level inventory of closed-unmerged PRs, then-current merged PR #43 and the zero-net PR #44. |
| State | ACTIVE |
| Main SHA before this documentation update | `695ce4ec027dffba93165aea500bf3719e8bd3db`. |
| Current repository census | 233 branch refs; 199 PRs total (13 open, 186 closed; 139 merged, 47 closed-unmerged); 917 tracked blob paths (1,037 recursive tree entries including 120 tree objects). The census is from live GitHub API results, not the older prose totals. |
| File-count reconciliation | Snapshot tree `d8dc9f046cadc7d5aaf95fe93c70063ba01c6e19` contains 915 blobs. Current main contains 917 blobs: exactly two added paths and zero removed paths relative to that snapshot: `docs/research/KEY_OS_LEAD_CLOSURE_AND_WORK_STATE_PROPOSAL_2026-12-12.md` and `docs/research/KEY_OS_LEAD_LIFECYCLE_DECISION_RECONCILIATION_2026-12-12.md`. The 915 count is correct for the snapshot; do not misread the 1,035/1,037 recursive tree-entry totals as file counts. |
| PR #24 | CLOSED / UNMERGED; 15 single-parent commits. The 401/503/403 distinction and its tests are present in current main in evolved authz/HTTP/test blobs. Temporary write-enabled archive-refresh workflow and branch archive are absent. Keep the behavioral contract and historical regression provenance; no cherry-pick. |
| PR #25 | CLOSED / UNMERGED; 9 commits, including a two-parent merge of PR #24 ancestry and the lead-scope test branch. Current PostgreSQL acceptance contains an evolved two-agent/shared-contact/assigned-vs-unassigned isolation test and manager visibility checks. Keep current test; do not re-add duplicate test or branch ZIP. |
| PR #29 | CLOSED / UNMERGED; 16 commits. Adds manager-wide lead list/detail repository scope, including unassigned leads, while preserving agent assigned-only access and denying manager contact/task reads by implication. Current main contains the evolved manager repository methods and tests. The merged PR #37 is the integration point for manager-wide lead reads and auth-outage handling. Keep current implementation; no cherry-pick. |
| PR #30 | CLOSED / UNMERGED; 67 single-parent commits. The substantive source sequence hardens atomic interaction + next-task + audit writes: exactly one audit event of each expected type, entity-scoped audit verification, unrelated audit-row exclusion, changed-payload idempotency conflict, persisted task/contact/lead/creator relationship checks, rejection of unapproved cross-user task assignment, mandatory lead linkage and UUID-case normalization. Unit and PostgreSQL acceptance were extended alongside the source. Current `crm-repository.mjs` blob `39028217b20dcda1c09f322b386bb96c74c72fc1` contains these invariants; current unit/PG acceptance blobs are evolved. PR #38 is the merged integration point. Repeated temporary archive-refresh workflows were added and removed within the branch; neither helper exists in current main. Do not copy branch ZIP/checksum updates. |
| PR #31 | CLOSED / UNMERGED; 13 single-parent documentation commits across four architecture documents. It reconciles the owner-approved single-agency / single-legal-entity decision, removes target-model organization/membership assumptions and preserves server-side role/resource authorization. All four current-main files are evolved and retain the decision. Keep current documents; no cherry-pick or rollback. |
| PR #37 / #38 | MERGED. PR #37 integrates manager-wide lead reads and auth dependency outage handling. PR #38 integrates CRM interaction/task/audit atomicity and its acceptance. These merged PRs explain why useful PR #24/#25/#29/#30 behavior is already present in main despite those source PRs remaining unmerged. |
| PR #40 | CLOSED / UNMERGED; two single-parent documentation commits reconciling the buyer CRM gap report with the then-current merged baseline and approved backend decision. Its only changed file is evolved in current main; stale claims that PR #30 or PR #29 were not in main are no longer present. Keep the current evolved gap report. |
| PR #41 | CLOSED / UNMERGED; five single-parent documentation commits across five files. It reconciles owner-approved agent/manager lead visibility, task-read scope, D-01/D-07 and remaining identity/assignment gates. All five final paths are evolved in current main. Keep current evolved records; no cherry-pick. |
| PR #42 | CLOSED / UNMERGED; four single-parent documentation commits recording D-01 Event Core ownership. Its four exact commits are the first four commits of merged PR #43. Treat PR #42 as superseded by PR #43; do not count or apply the same changes twice. |
| PR #43 | MERGED 2026-12-13; 134 single-parent commits, 28 changed paths; merge commit `ea09a46df4c1984426d6d4fdcd8368dd6509b4b8`. All 134 commits were inspected in sequence. The first four repeat PR #42; the remaining 130 extend the documentation/control set. Current main contains all 28 paths: 8 exact blobs and 20 evolved blobs; none are absent. The set covers backend and single-agency decisions, provider-neutral identity/session contract and provider research, D-05 action-policy draft, assignment concurrency/history/idempotency design, task-recipient and task-status policy drafts, inactive-exchange gates, source/authorization/assignment-write audits, legacy `responsible_id` external-consumer worksheet, and consolidated first-slice release gates. These are design/audit records, not authorization to mount routes, migrate production data or deploy. |
| PR #44 | CLOSED / UNMERGED; two single-parent commits, final PR changed-file list is empty. Position 1 adds a 236-line `KEY_OS_CONTACT_IDENTITY_REVIEW_WORKFLOW_DRAFT_2026-10-31.md`; position 2 deletes that exact file. The final branch therefore has zero net file changes. Current main retains the separate canonical `KEY_OS_CONTACT_IDENTITY_REVIEW_DESIGN_DRAFT_2026-10-31.md` (blob `d4fe9685c9da3695faa712826ee9d1890218fca1`) and does not contain the temporary WORKFLOW filename. Disposition: no-op / do not restore the add-then-delete draft; keep the existing design document. |
| Cross-PR source reconciliation | Current main CRM source contains the PR #30 invariants: exact audit pair scoped to the interaction/task IDs, complete replay payload and persisted relationship comparison, cross-user assignment denial, mandatory lead ID, and lowercase UUID normalization. Current source-tree workflow remains read-only; the two temporary archive-refresh workflow paths are absent. This is static source/blob comparison only. |
| Overall disposition | **PRs #24, #25, #29–#31, #40–#42, #44: CLOSED / UNMERGED; preserve only behavior and documentation already evolved into current main; no cherry-pick, archive restoration or branch cleanup. PR #43: MERGED; keep all current evolved documentation and audits. PR #37/#38 are the merged source integration points.** |
| Acceptance | Live PR metadata, commit lists and parent topology, per-commit diffs for PRs #24/#25/#29/#30/#31/#40/#41/#42/#43/#44, final changed-file lists, current-main tree/blob comparison and source-file inspection only. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Changes made | Documentation-only update to this Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, archive, PR merge/closure, branch deletion or ref rewrite. |
| Next action | Continue with PR #51 (three-commit transactional assignment/task-handoff proof), then PR #52 (one-commit collision-safe contact-intake proof), and continue ascending through the remaining PRs. Compare every final diff with current main before deciding keep/update/merge/defer/delete. Do not restart RC-01/RC-0.2 or reopen PR families already reconciled here. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PR #29 manager-wide agency lead read scope)

| Field | Verified current-main state |
|---|---|
| Active gate / item | §3C — commit-level inventory of closed-unmerged PRs; manager/agent lead visibility boundary in the single-agency model. |
| State | ACTIVE |
| Main SHA before this documentation update | `b07de32635acb80d2e18fc7e4d9fef9e5df6088d`. |
| PR metadata | PR #29, “feat: add manager-wide read scope for agency leads”, CLOSED / DRAFT / UNMERGED; head `5ba9a8e3bf5722938203dc207624914266061813`; base `test/lead-scope-postgres-acceptance-v1` at PR #25 head `75af09a0d742d9f550614971ebb586385838dcab`. All 16 commits have one parent; no merge commit. |
| Positions 1–5 | `6b3f280773d1` adds `listAllLeadsForManager` / `getLeadForManager` with manager-only scope; `812b734cedde` routes manager lead list/detail through those methods; `0eeae526158f` adds repository role-boundary tests; `71f96387a2ed` adds HTTP manager list/detail tests and checks task/contact/mutation denial; `7baa621c8302` adds PostgreSQL acceptance for manager visibility of assigned and unassigned leads. |
| Positions 6–8 | `54d05c9715fe` adds a temporary branch-scoped `contents: write` archive helper; `e450f256547a` regenerates the branch ZIP; `468a1b846cd8` removes the helper. No helper remains in the final PR tree. |
| Position 9 | `3317d0d20017` separates manager lead list/detail methods in the repository object to avoid ambiguous or shared query scope. |
| Positions 10–12 | `ce8eb10c690f` adds a second temporary archive helper; `82ca70ebd33e` regenerates the branch ZIP; `5fcfbac5c96f` removes the helper. No helper remains in the final PR tree. |
| Position 13 | `d2cbe4e21299` strengthens PostgreSQL acceptance by comparing the manager queue with all leads in the agency schema, including the unassigned queue. |
| Positions 14–16 | `d17757f81623` adds a third temporary archive helper; `83881157d7a1` regenerates the branch ZIP; `5ba9a8e3bf57` removes the helper. No helper remains in the final PR tree. |
| Current-main repository / HTTP reconciliation | Current main has evolved versions of `lead-scope-repository.mjs`, `crm-http.mjs`, their unit/HTTP tests and `postgres-acceptance.mjs`. Manager list/detail use manager-scoped repository methods; agents remain filtered to assigned leads; the PostgreSQL acceptance source checks two-agent isolation and manager visibility of all agency leads including unassigned leads. |
| Current-main runtime reconciliation | `first-slice-crm-runtime.mjs` composes `createLeadScopeRepository` and `createCrmHttpHandler`; current `server.mjs` mounts the CRM handler through the employee-auth runtime. The server explicitly identifies itself as an internal candidate, not production-ready; production use is not approved. |
| Current-main permission refinement | Manager contact/task access is not implied by lead visibility. Current main has separate explicit manager assignment and manual lead-create routes guarded by action authorization and CSRF. These are later additions beyond PR #29's read-only scope; do not treat manager role as blanket access. |
| Test boundary | The two-agent PostgreSQL scenario proves repository-level row isolation and manager-wide lead visibility. It is not a 10-agent scale/performance test. HTTP tests separately cover manager lead list/detail and denial of unrelated task/contact scope. No test or workflow was run in this review. |
| Archive / workflow reconciliation | PR #29 branch sidecar declares `19d6cd7c76f3e92c7de508ee1d3121f4d35391807593eb81c582efbb42b0c551`; current main sidecar declares `e60e5b74dafb59719410e235a4e5fcd115b45adbbd049f99a6713ab3e8279414`. Current main workflow is read-only and contains no rebuild helper. Do not copy the PR artifact or sidecar. |
| Overall disposition | **CLOSED / UNMERGED; KEEP THE EVOLVED MANAGER/AGENT LEAD-SCOPE IMPLEMENTATION IN CURRENT MAIN. No cherry-pick or merge required. Keep PR #29 as provenance; do not restore any of its three temporary archive helpers or branch ZIP.** |
| Acceptance | Static PR metadata, 16-commit/one-parent sequence, per-commit diffs, final PR changed-file list, current-main repository/HTTP/runtime/PostgreSQL acceptance and workflow inspection only. Historical Actions run #101 was not rerun. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Changes made | Documentation-only Release Control checkpoint and correction of PR #24's node_modules-pruning status. No source, SQL, manifest, runtime configuration, tests, workflow, archive, PR, branch or ref was changed. |
| Next action | Continue with PR #30, which addresses atomic audit events for CRM interactions and follow-up tasks. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PR #51 reconciled; PR #52 opened for review)

| Field | Verified current-main state |
|---|---|
| Active gate / item | §3C — continue ascending PR inventory after PR #44; PR #51 and #52 checked. |
| Main SHA before this checkpoint | `ca0cf0b94804b827b735c83c39c29e29ea0d28af`. |
| PR #51 | CLOSED / UNMERGED; 3 single-parent commits (`e640cb236ba2`, `cb3730e9ae7c`, `79d38af89cb2`), 9 added paths. |
| PR #51 commit 1 | Adds isolated transactional assignment proof: manager-only trusted actor check, injected fail-closed authorization and recipient policies, initial assignment, reason-required reassignment, same-agent no-op, atomic lead/task/history/audit/idempotency writes, lock ordering, versions and replay conflict behavior. |
| PR #51 commit 2 | Adds PostgreSQL concurrency acceptance for a recipient role-change race. A concurrent role update holds the recipient row; assignment waits on its `FOR SHARE` lock and then rejects the recipient based on committed authoritative role state. |
| PR #51 commit 3 | Adds an explicit PASS log for that race acceptance; no production behavior change. |
| PR #51 paths vs main | All 9/9 final PR paths exist in current `main` with exact matching Git blob SHA: workflow `.github/workflows/key-os-lead-assignment-spike.yml`; `spikes/lead-assignment/{DESIGN.md,README.md,package.json,package-lock.json,sql/001_lead_assignment.sql,src/repository.mjs,tests/postgres-acceptance.mjs,tests/repository.test.mjs}`. |
| Integration provenance | The exact files were subsequently integrated by merged PR #55 (`test: integrate CRM cycle proofs against canonical Event Core`), merge commit `ca7a43dbbd85b92d6d2874e3aac1a7b9e96c365c`, merged 2026-11-01. The main-branch file history for `spikes/lead-assignment/src/repository.mjs` identifies PR #55's commit `ca7a43dbbd85`. Thus PR #51 itself remains unmerged, but its complete nine-file proof is present in main through PR #55. Do not cherry-pick or recreate it. |
| PR #51 disposition | KEEP current isolated proof and its tests/workflow as internal technical evidence; mark source PR SUPERSEDED BY PR #55 / CLOSED-UNMERGED. Do not wire into CRM runtime, create production migration, or replace canonical source/archive. |
| Remaining PR #51 blockers | Issue #48 remains OPEN: eligible task-recipient policy is not owner-approved. The active-agent-only callback used in fixtures is explicitly a test fixture/recommendation, not an accepted production rule. D-03/D-04 trusted session principal, D-05 action-policy wiring, Issue #47 task-status/version/lock contract, Issue #45 legacy `responsible_id` consumer verification, interaction/follow-up ownership revalidation, and handoff-preview field/route approval remain gates. The spike itself states no HTTP route/UI, production migration, login/session implementation, or deployment is included. |
| PR #52 | CLOSED / UNMERGED; one single-parent commit `9707d8924a1e`, 9 added paths. It is the next object under inspection, not yet dispositioned. Its design states normalized phone/email collision is review evidence, not proof of identity; new intake creates a provisional contact/lead and review candidates, without auto-attachment or auto-merge. Normalizers remain injected and unresolved. |
| Acceptance | Live PR metadata, all PR #51 commit parents/diffs, PR #51 final changed-file list, current-main recursive tree/blob comparison for all nine paths, merged PR #55 metadata and file list, main file history, and Issue #48 state/body. Static inspection only. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Changes made | Documentation-only update to this Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, archive, PR merge/closure, branch deletion or ref rewrite. |
| Next action | Complete PR #52 commit and all nine path comparisons against main, then continue ascending PR inventory. Do not restart RC-01/RC-0.2 or reopen previously reconciled PR families. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PRs #52–#53 reconciled)

| Field | Verified current-main state |
|---|---|
| Main SHA before this checkpoint | `dbed5afa585b31791fc4ab635d5b71fd8ff1d112`. |
| PR #52 | CLOSED / UNMERGED; one single-parent commit `9707d8924a1e181b9181be693b56cc8a0f213d49`; 9 added paths. |
| PR #52 core behavior | Isolated collision-safe contact intake: normalized phone/email matches trigger a human-review case; each provider submission creates its own provisional contact and lead; no silent attachment, auto-merge or inferred identity. Uses injected phone/email normalizers, sorted hashed advisory locks, provider/submission idempotency, exact replay and changed-payload conflict. Review candidates preserve all matching contacts and key kinds; raw lead metadata and review summary avoid copied contact PII. |
| PR #52 paths vs main | Of 9 PR paths: 6 exact blobs, 2 evolved blobs, 1 absent. Exact: `spikes/contact-identity-review/DESIGN.md`, `package.json`, `package-lock.json`, `sql/001_contact_identity_review.sql`, `src/repository.mjs`, `tests/repository.test.mjs`. Evolved: `README.md` and `tests/postgres-acceptance.mjs`. Absent: standalone workflow `.github/workflows/key-os-contact-identity-review-spike.yml`. |
| PR #52 integration provenance | Core proof files were subsequently integrated by merged PR #55 (`ca7a43dbbd85b92d6d2874e3aac1a7b9e96c365c`, merged 2026-11-01). The standalone PR #52 workflow was not carried over; the merged combined workflow `.github/workflows/key-os-first-crm-cycle-integration.yml` now triggers on contact-identity spike paths and runs both unit and PostgreSQL acceptance. Do not restore a duplicate standalone workflow. |
| PR #54 extension | Merged 2026-11-01, merge commit `8fc01a9763ba69a430cb9fa5ec1bc81ea0366b3a`; two single-parent commits. Adds privacy-safe, in-memory `summarizeLegacyContactIdentity` preflight and tests, handles empty/invalid values, extends README and synthetic PostgreSQL acceptance. It is not a live database scanner: no connection to real data, pagination, report persistence, writes, index changes or migration. Keep the preflight as a pure helper and its synthetic proof; do not treat it as operational audit of production contacts. |
| PR #52 disposition | SUPERSEDED BY PR #55 for the core intake proof and PR #54 for the preflight extension. Keep the current evolved isolated spike and combined workflow. Do not cherry-pick, restore the standalone workflow, merge contacts, change canonical indexes, or wire production routes. Issue #33 remains open for review/merge lifecycle, normalization policy, reviewer access, data retention and cutover decisions. |
| PR #53 | MERGED 2026-10-31; 6 single-parent documentation commits, 4 changed paths. Records owner decision D-01: Event Core is sole CRM backend/API/persistence owner; Local Admin is client/interface only, with no independent CRM writes. It also reconciles repository status, buyer CRM gap report and README, and records the then-current PR #51/#52 spike status. |
| PR #53 paths vs main | All 4 paths exist but all are evolved in current main: `README.md`, `docs/architecture/REPOSITORY_STATUS.md`, `docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md`, `docs/operations/KEY_OS_BUYER_CRM_IMPLEMENTATION_GAP_REPORT_DRAFT_v0.1.md`. Keep current evolved versions; no cherry-pick or rollback. The historical PR #53 snapshots are not the current authoritative text. |
| PR #53 documentation follow-up | The PR #53 baseline references PR #51/#52 as draft isolated proofs. Later PR #55 integrated the proof paths into main as isolated spikes; this does not put them into the canonical candidate or production runtime. Preserve that distinction. Review current docs later for wording synchronization; do not rewrite architecture or lifecycle decisions during this inventory pass. |
| Acceptance | Live PR metadata and commit parents/diffs for #52/#53/#54/#55; final PR changed-file lists; current-main recursive tree/blob comparison for all PR #52/#53 paths; current combined workflow and preflight source inspection; Issue #48 remains open from prior checkpoint. Static inspection only. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Changes made | Documentation-only update to Release Control. No source, SQL, manifest, runtime configuration, tests, workflow, archive, PR merge/closure, branch deletion or ref rewrite. |
| Next action | Continue ascending with PR #56; inspect each commit and final changed-file list against current main. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PR #56 reconciled)

| Field | Verified current-main state |
|---|---|
| Main SHA before this checkpoint | `47d2cd05363c746de0bb1a3d0fd1c56e18dbe42d`. |
| PR #56 | MERGED 2026-10-31; 5 single-parent documentation commits; 5 changed paths; merge commit `c4fcf27cc1b7854fc49bc5d38e5c96401c950cc0`. |
| Decision recorded | D-03 is OWNER-DECIDED: native KEY OS employee accounts with individual login/password; Event Core owns credential verification and opaque server-side sessions; no external SSO/managed IdP dependency in the initial model. |
| Explicitly still open | Login identifier (email vs assigned username), initial account provisioning, password enrollment/reset, MFA, session idle/absolute expiry, throttling/lockout, cookie/TLS/CSRF deployment details, secrets, backup and incident response. D-04 trusted-principal contract and HTTP integration remain OPEN. The decision does not authorize login endpoints, real credential processing or protected route activation. |
| PR #56 paths vs main | All 5 paths exist: 3 exact blobs (`KEY_OS_IDENTITY_AND_TENANT_BOUNDARY_DRAFT_v0.1.md`, `KEY_OS_NATIVE_EMPLOYEE_AUTH_DECISION_2026-10-31.md`, and `KEY_OS_BUYER_CRM_IMPLEMENTATION_GAP_REPORT_DRAFT_v0.1.md`); 2 evolved (`REPOSITORY_STATUS.md` and `KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md`). Keep current evolved versions; no cherry-pick or rollback. |
| Issue cross-check | Issue #33 remains OPEN. Its owner-approved no-auto-attach/no-auto-merge rule is consistent with the contact-identity spike; reviewer access, merge/unmerge, normalization, shared identifiers and migration/index strategy remain unresolved. |
| PR #56 disposition | KEEP as owner decision and implementation boundary. D-03 closes only the authentication-model choice; it does not close D-04/D-05 or authorize runtime implementation. |
| Acceptance | Live PR metadata, five commit parents/diffs, final changed-file list, current-main tree/blob comparison and Issue #33 state/body. Static inspection only. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Changes made | Documentation-only update to Release Control. No source, SQL, manifest, runtime configuration, tests, workflow, archive, PR merge/closure, branch deletion or ref rewrite. |
| Next action | Continue ascending with PR #57 and subsequent PRs. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #57 complete: 2/2 commits)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory/reconciliation against current main; merged PR #57 Node.js compatibility matrix. |
| State | ACTIVE |
| Main SHA before this documentation update | `cb8212a84bb01e58874122b3a5646461e48a7f3e`. |
| Completed | Added §13.1G15 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying both PR #57 commits and its one-file workflow diff. |
| PR #57 | MERGED 2026-10-31 at `7d24de71081f8970d049390e4ae9e410f33f51a5`; 2 single-parent commits; one changed path; merge commit is an ancestor of current main. |
| Current-main state | Node 22.23.4 / 24 / 26 matrix remains in the source-tree, Local Admin PostgreSQL 16 and Event Core PostgreSQL 16 jobs; current main expanded the matrix to two additional jobs. All seven active workflows remain read-only in their permissions. |
| Historical CI evidence | PR #58 records run `41245380978` as 12/12 success. This is historical and does not certify current source or production readiness. |
| Acceptance | Static PR/Compare API, merge ancestry, current-main workflow inspection only. No tests, Actions, package installation, database, migration, runtime, browser or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, archive, PR, branch or ref was changed. |
| Next action | Continue with PR #58, then proceed ascending through subsequent PRs. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #58 complete: 1/1 commit)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory/reconciliation against current main; merged PR #58 historical Node matrix CI result. |
| State | ACTIVE |
| Main SHA before this documentation update | `622885b705362d71271454693ba4d739213f32a5`. |
| Completed | Added §13.1G16 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying the sole PR #58 commit and its one-file documentation diff. |
| PR #58 | MERGED 2026-10-31 at `bc89a8eb4ca693fc1c2ecc1027bc9ccd35ac952c`; one single-parent commit; one changed path; merge commit is an ancestor of current main. |
| Historical evidence | PR #58 recorded CI run `41245380978` as SUCCESS, 12/12 jobs. Current `REPOSITORY_STATUS.md` has later CI evidence and remains authoritative; the old run is retained only in inventory. |
| Acceptance | Static PR/Compare API, merge ancestry and current-main documentation/workflow inspection only. No tests, Actions, package installation, database, migration, runtime, browser or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, archive, PR, branch or ref was changed. |
| Next action | Continue with PR #59, then proceed ascending through subsequent PRs. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #58 historical CI evidence)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; closed PR commit-level inventory. |
| State | ACTIVE |
| Main SHA before this checkpoint | 17b7ca4b15c4b02d270090210b59184d9977bff2. |
| Completed | PR #58, one documentation-only commit `2a1e558d92d19281e02945d6e9616ea888f6fa97`, merged through squash commit `bc89a8eb4ca693fc1c2ecc1027bc9ccd35ac952c`. The merge commit is an ancestor of current main. |
| Historical CI evidence | Run `41245380978` is verified directly: completed / success, head SHA `7d24de71081f8970d049390e4ae9e410f33f51a5` (PR #57 merge), 12/12 jobs successful. Coverage: source integrity/unit/build, Local Admin PostgreSQL 16 acceptance, Event Core PostgreSQL 16 acceptance and opaque-session resolver unit/PostgreSQL 16 tests, each across Node 22.23.4, 24.x and 26.x. |
| Current documentation state | PR #58's old run ID is no longer repeated in the later current-main `docs/architecture/REPOSITORY_STATUS.md`; that file records newer CI runs and remains the current status authority. Preserve PR #58's run as historical evidence in the repository inventory, not as current readiness evidence. |
| Inventory | PR #58 commit-level record is already present in `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`; do not duplicate it. |
| Acceptance | Static PR/Compare API, commit ancestry, Actions run/job metadata and current-main status-document inspection only. No tests or Actions were run or rerun. |
| Changes made | Release Control checkpoint only. No source, SQL, manifest, workflow, archive, test, PR, branch or ref was changed. |
| Next action | Continue with PR #59 and subsequent ascending PRs. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #59 bounded voice response and immutable CI artifacts)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; closed PR commit-level inventory. |
| State | ACTIVE |
| Main SHA before this checkpoint | 50e470182ff8526a06367a23480883df561abdb6. |
| Completed | PR #59, six single-parent commits, five changed paths; added §13.1G16 to the repository inventory. PR is MERGED through `62c86f451549712b0fe45a38bd4fb4b387431375`. |
| Current-main result | Exact current-main blobs for `voice-transcription.mjs` and `voice-transcription.test.mjs`; README, source-tree CI workflow and REPOSITORY_STATUS have later current-main blobs. |
| Security/operational boundary | Provider response streaming hard-limited to 64 KiB; oversized/unneeded bodies cancelled; default provider timeout 45 seconds; process-local limiter capped at 10,000 principals with expiry pruning. It is not a distributed quota. Active CI workflow permissions remain `contents: read`; current source ZIP is built and uploaded per commit/Node line, while versioned release archives remain immutable. |
| Historical CI evidence | Post-merge run `41246025122` verified SUCCESS, 12/12 jobs, exact head SHA `62c86f451549712b0fe45a38bd4fb4b387431375`. This is historical evidence only. |
| Acceptance | Static PR/Compare API, current-main source/workflow and historical Actions run/job inspection only. No tests or Actions were run or rerun. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, workflow, archive, test, PR, branch or ref was changed. |
| Next action | Continue with PR #60 and subsequent ascending PRs. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #59 complete: 6/6 commits)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory/reconciliation against current main; merged PR #59 voice response bounds and immutable CI artifact model. |
| State | ACTIVE |
| Main SHA before this documentation update | `45c9cde1c92f5796e73b68f7bed98b3419fec62f`. |
| Completed | Added §13.1G17 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying all six PR #59 commits and the five-path final diff. |
| PR #59 | MERGED at `62c86f451549712b0fe45a38bd4fb4b387431375`; 6 single-parent commits; merge commit is an ancestor of current main. |
| Current-main state | Exact voice source and test blobs retained; README, workflow and status docs evolved. Provider JSON capped at 64 KiB; process-local limiter bounded at 10,000 principals; 45-second default timeout. Current CI creates deterministic per-commit source ZIP artifacts (30-day retention) and treats versioned archives as immutable historical snapshots. |
| Remaining limitation | Rate limiting is process-local, not distributed; browser/device HTTPS acceptance and production gateway quotas remain open. |
| Historical CI evidence | PR #59 run `41246025122` SUCCESS 12/12; later current-main run `41246338819` SUCCESS 12/12. No tests or Actions were run in this review. |
| Acceptance | Static PR/Compare API, commit ancestry, source/test/workflow/README/status inspection only. No tests, Actions, package installation, database, migration, runtime, browser or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, archive, PR, branch or ref was changed. |
| Next action | Continue with PR #60, then proceed ascending through subsequent PRs. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #60 historical voice-hardening CI record)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; closed PR commit-level inventory. |
| State | ACTIVE |
| Main SHA before this checkpoint | 1eea2dbe3014a78b89a6aa2f82dbb63be1ab84b7. |
| Completed | PR #60, one single-parent documentation-only commit, merged through squash commit `4e0d9e4d22dfae253bc56862d7b90500cd8137fa`. Added §13.1G17 to the repository inventory. |
| Historical evidence | PR #60 records PR #59 post-merge CI run `41246025122`; run metadata was verified as SUCCESS, 12/12 jobs, exact head SHA `62c86f451549712b0fe45a38bd4fb4b387431375`. |
| Cross-document discrepancy | PR #60 records source ZIP hash `529a74aa2f19894d98359f476cd52c4455f3811d4f200b970b2425e2c47b3957`; later current-main `REPOSITORY_STATUS.md` shows `1e99b5597a060de33a29c3c43e8942c462232d83328407a55d80313f691c637f` while citing the same run. The 30-day Actions artifact listing is now empty. Preserve both values; do not silently overwrite either. |
| Current status | Later `REPOSITORY_STATUS.md` remains the current status snapshot and records newer CI runs. PR #60 is historical evidence only. |
| Acceptance | Static PR/Compare API, commit ancestry, historical Actions metadata and current status-document inspection only. No tests or Actions were run or rerun. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, workflow, archive, test, PR, branch or ref was changed. |
| Next action | Continue with PR #61 and subsequent ascending PRs. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #60 complete: 1/1 commit)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory/reconciliation against current main; merged PR #60 historical voice/CI status note. |
| State | ACTIVE |
| Main SHA before this documentation update | `1f506df2f308b44bf6ee69b3f8c05b3458314048`. |
| Completed | Added §13.1G18 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`, classifying the sole PR #60 commit and its one-file documentation diff. |
| PR #60 | MERGED 2026-10-31 at `4e0d9e4d22dfae253bc56862d7b90500cd8137fa`; one single-parent commit; merge commit is an ancestor of current main. |
| Historical status | PR #60 records run `41246025122` SUCCESS 12/12 and ZIP hash `529a74aa...`; later current-main historical status repeats the run ID but gives `1e99b559...`. This is an unresolved provenance conflict. Run metadata confirms success/head SHA; artifact listing is empty after 30-day retention. Preserve both claims; do not select a hash without recovered log/artifact evidence. |
| Current status authority | `REPOSITORY_STATUS.md` now labels itself a historical technical snapshot. Current repo inventory and Release Control govern current state. Current CI treats versioned archives as immutable and uploads per-commit source artifacts. |
| Acceptance | Static PR/Compare API, merge ancestry, current/historical status-document and run-metadata inspection only. No tests, Actions, package installation, database, migration, runtime, browser or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, runtime configuration, tests, workflow, archive, PR, branch or ref was changed. |
| Next action | Continue with PR #61, then proceed ascending through subsequent PRs. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #61 natural test-runner shutdown)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; closed PR commit-level inventory. |
| State | ACTIVE |
| Main SHA before this checkpoint | 88cce18ca0ae753ca59f5478d134babc14386a76. |
| Completed | PR #61, three single-parent commits and three changed paths; added §13.1G18 to the repository inventory. PR is MERGED through `4ebd76be5dd6d72760c65b5fcc6118198152093a`. |
| Current-main result | Event Core root and server package scripts and focused test README command no longer use `--test-force-exit`; current main has later blobs retaining the change. |
| Historical CI evidence | Post-merge run `41246338819` verified SUCCESS, 12/12 jobs, exact head SHA `4ebd76be5dd6d72760c65b5fcc6118198152093a`, across Node 22.23.4, 24.x and 26.x. |
| Acceptance | Static PR/Compare API, current-main package/README and historical Actions run/job inspection only. No tests or Actions were run or rerun. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, workflow, archive, test, PR, branch or ref was changed. |
| Next action | Continue with PR #62 and subsequent ascending PRs. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PR #62 natural test-shutdown CI evidence)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; closed PR commit-level inventory. |
| State | ACTIVE |
| Main SHA before this checkpoint | 57592537c20f8792e9c4d99f194906cc17555403. |
| Completed | PR #62, one single-parent documentation-only commit, merged through `c34b26efcfa9c2a2b2a5ebced14fccce233b46cd`. Added §13.1G19 to the repository inventory. |
| Historical CI evidence | PR #62 records run `41246338819`; verified with PR #61 as SUCCESS, 12/12 jobs, exact head SHA `4ebd76be5dd6d72760c65b5fcc6118198152093a`. It is one run recorded in two adjacent PRs, not two independent runs. |
| Cross-document discrepancy | PR #60/#62 recorded ZIP hash `529a74...` for PR #59 run `41246025122`; later current-main status doc shows `1e99b5...` beside the same run reference. Preserve both and reconcile the hash-to-run association later; no artifact remains in the 30-day Actions listing. |
| Current status | Later current-main `REPOSITORY_STATUS.md` retains PR #61 and newer CI runs; it remains the status authority pending the explicit hash clarification. |
| Acceptance | Static PR/Compare API, ancestry and status-document inspection only. No tests or Actions were run or rerun. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, workflow, archive, test, PR, branch or ref was changed. |
| Next action | Continue with PR #63 and subsequent ascending PRs. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Authoritative session checkpoint — 2026-12-24 (PRs #63–#69; next PR #70 multi-parent merge)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; ascending PR commit-level inventory. |
| State | ACTIVE |
| Main SHA before this checkpoint | `cec2d799856df29d31cd6ce30f919a183e05d408`. |
| Completed | PRs #63–#69; added §13.1G20–§13.1G26 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. Seven PRs, 23 single-parent commits total. |
| Exact current-main blobs | PR #66 positions 3 and 7; PR #69 position 4. Other reviewed commit-result blobs are represented by later current-main blobs. |
| Main findings | PR #63 preserves an unresolved PR #60/#63 source ZIP hash discrepancy. PR #64 is a dated 2026-11-01 readiness audit, not current readiness. PR #65 preserves the historical candidate manifest and has stale body prose behind a superseding banner. PR #66/#68 establish Node >=22 and lockfile metadata. PR #67 records owner-approved manager read scope for all single-agency leads, without contact/task expansion. PR #69 serializes reassignment and interaction writes on the same lead row lock, denying stale former-owner writes. |
| Acceptance | Static PR/commit/diff and current-main source/document comparison only. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, workflow, tests, PR, branch or ref was changed. |
| Next action | Inspect PR #70 and the shared seven-parent merge commit `ea09a46df4c1984426d6d4fdcd8368dd6509b4b8`, then reconcile its sibling PRs #26, #43, #73, #127 and #129 by exact parent membership and changed paths. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |

### Correction — PR #24 archive hygiene check (2026-12-24)

The earlier PR #24 checkpoint marked `workflowNodeModulesPrune=false` and stated that node_modules pruning was absent from current main. That was an overly strict exact-step check. Full current `.github/workflows/key-os-source-tree-ci.yml` inspection shows the equivalent operation in the reproducible archive build:

`find "$ROOT" -type d -name node_modules -prune -exec rm -rf {} +`

The original PR #24 step placement/variable name is not byte-identical, but the archive-hygiene behavior is present in evolved current main. Correct interpretation: `workflowNodeModulesPruneExact=false`; `workflowNodeModulesPruneEquivalent=true`. Keep the workflow read-only and do not restore any temporary archive-rebuild helper. The inventory's supplementary PR #24 row 10 has been corrected accordingly.


### Authoritative session checkpoint — 2026-12-24 (PR #70 and shared seven-parent merge; next PR #71)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; ascending PR commit-level inventory. |
| State | ACTIVE |
| Main SHA at start of this batch | `16e93acc2510bcdea6709ead508db56ae37bcb08`. |
| Current main after documentation checkpoint | `0cb6a2e138b3544d958c59c99d8be1fd017bcece`. |
| Completed | PR #70 and sibling PRs #26, #43, #73, #127, #129 reconciled through shared seven-parent merge `ea09a46df4c1984426d6d4fdcd8368dd6509b4b8`. Six exact PR heads are parents of the merge commit; 171 single-parent commits across the six PRs. |
| Main findings | 44 unique changed paths (45 PR path entries because #43/#73 both change `REPOSITORY_STATUS.md`); all present in the merge tree and current main. Current-main blobs: 16 exact, 28 evolved, none absent. Fourteen net-new paths relative to the merge's first parent. PR #26 strategy/market docs remain hypotheses and dated research; PR #73 is a process draft; PR #127 records Railway preference but not production approval; PR #129 records Argon2id package selection, now integrated at source level with runtime acceptance pending. |
| Cross-document follow-up | D-04 and Argon2id decision docs retain historical manager/admin MFA-mandatory wording. Current 2026-12-12/13 owner policy defers MFA for every role; current auth/status docs supersede the old wording. D-04 also has a stale proposal-only disposition. Carry these as documentation-alignment items; do not restore mandatory MFA. |
| Inventory record | Added §13.1G27 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. Commit `9e281e1a8536c7694c18928a27d9aa520c7e6a98`; Markdown code-span normalization commit `0cb6a2e138b3544d958c59c99d8be1fd017bcece`. |
| Acceptance | Static GitHub PR/commit/diff/parent/tree/blob and documentation inspection only. No tests or Actions were run; no package installation, runtime, browser, database, migrations, S3, ClamAV or deployment. |
| Changes made | Documentation-only inventory and Release Control checkpoint. No source, SQL, manifest, workflow, test, PR, branch or ref was changed. |
| Next action | Inspect PR #71, then PR #72, continuing ascending. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PRs #71–#79; next PR #80)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; ascending PR commit-level inventory. |
| State | ACTIVE |
| Main SHA at start of this batch | `2283456eb9382f76d51e734076095f87d683bb14`. |
| Current main after documentation checkpoint | `77206841e40b178fbaa8ebbedd6c76d3e469ece8`. |
| Completed | PR #71, #72, #74, #75, #76, #77, #78 and #79 reconciled. PR #73 was already reconciled as a sibling of the shared PR #26/#43/#70/#73/#127/#129 merge in §13.1G27. |
| Key results | PR #71's five source/test paths are present in evolved form with named task-action authorization and locked status-transition/audit handling. PR #72's Working Agreement is evolved and makes Release Control the sole active queue. PR #74 is a zero-change merge. PR #75's three business-plan binaries were moved by #78 with exact blob identity. PR #76's six materials are preserved at canonical paths. PR #77 remains closed/unmerged; five generic design-reference files are absent and deferred, while its compensation-policy blob was independently integrated by PR #79. PR #78 reorganized 31 paths with 27 exact retained blobs and four evolved docs; no content blob was lost. PR #79 formally integrated the owner-approved compensation policy. |
| Important current state | Compensation policy is a working commercial rule, not a legal contract or finance system; ИП contract treatment and legal/accounting questions remain open. Historical business-plan PDFs/PPTX were not text-extracted; use only as source material, not as current forecast. |
| Inventory record | Added §§13.1G28–G35 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. Commit `77206841e40b178fbaa8ebbedd6c76d3e469ece8`. |
| Acceptance | Static GitHub PR/commit/diff/merge/ancestry/tree/blob and documentation inspection only. No tests or Actions were run; no packages were installed; no runtime, browser, database, migrations, S3, ClamAV or deployment was used. |
| Changes made | Documentation-only inventory and Release Control checkpoint. PR #71's existing source/test code was inspected, not changed. No source, SQL, manifest, workflow, test, PR, branch or ref was changed in this batch. |
| Next action | Inspect PR #80 and its four commits / four changed paths, then continue ascending. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PR #80 reconciled; next PR #81)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; ascending PR commit-level inventory. |
| State | ACTIVE |
| Main SHA at start of this batch | `2e856d474dca00800405a47437514e610aabe6af`. |
| Current main after inventory checkpoint | `832992b1daa5bb91834abcac52c6adb599672220`. |
| Completed | PR #80, four single-parent commits and four changed paths; added §13.1G36 to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. PR #80 is CLOSED / MERGED through one-parent squash commit `ad2811ba2dad3a3231d7e9bca5f43e32ff610016`, verified as an ancestor of current main. |
| Current-main result | All four PR paths are present. The context passport, root README and docs index have evolved blobs; the diagnostic-register change remains an exact blob match. No changed content is absent. The passport preserves owner-confirmed role/operating context while distinguishing dated assumptions and unresolved legal, aggregator and finance questions. |
| Inventory record | §13.1G36 added to the repository inventory in commit `832992b1daa5bb91834abcac52c6adb599672220`. |
| Acceptance | Static GitHub PR/commit/diff/merge/ancestry/tree/blob and document inspection only. No tests or Actions were run; no packages were installed; no runtime, browser, database, migrations, S3, ClamAV or deployment was used. |
| Changes made | Documentation-only update to the repository inventory and this Release Control checkpoint. No source, SQL, manifest, workflow, test, PR, branch or ref was changed. |
| Next action | Inspect PR #81 and continue ascending. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PRs #81–#95 reconciled; next PR #96)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; ascending PR commit-level inventory. |
| State | ACTIVE |
| Main SHA at start of this batch | `0701b0b23c1d860b83f49dd2ec75b39824e7186c`. |
| Current main after inventory checkpoint | `3f065bfc21cdc5d9909efc6302c983b6799f5e7f`. |
| Completed | PRs #81–#95 reconciled; added §§13.1G37–G46 to the repository inventory. PR #81 is CLOSED / UNMERGED and superseded by PR #95. PRs #82–#95 are CLOSED / MERGED; 67 single-parent commits across those 14 PRs. |
| Main findings | #82/#83 context and PR-map docs are superseded by later evolved Working Agreement/status docs. #84–#88 preserve request-integrity ordering, unmounted-route guards, actual HTTP negative acceptance and D-04 source evidence. #89 records owner-approved D-03/D-04/D-05 policy. #90 adds first-slice principal/action/browser-integrity primitives and isolated session proof. #92 adds optional HTTP acceptance seam but does not mount CRM routes in active server composition. #93 adds migration 010 and shared task mutation version with atomic audit behavior. #94 records acceptance/status. #95 is the canonical refined minimum finance-register spec replacing #81. |
| Current-main reconciliation | Every changed path from merged PRs #82–#95 is present. Exact/evolved blob counts and per-PR dispositions are recorded in §§13.1G38–G46. PR #81's draft is not merged; its useful finance-register work is carried by #95. The current docs index is curated and no longer contains #81/#95's finance reading-order item; the finance README retains the spec link. |
| Important boundaries | Owner-approved security policy does not equal production acceptance. The optional CRM HTTP test seam and default-unmounted 404 guard remain distinct from live route activation. Migration 010 is source/manifest evidence only; no database execution is claimed. Minimum finance-register spec remains DRAFT / NOT OWNER-APPROVED. |
| Inventory record | §§13.1G37–G46 added in commit `3f065bfc21cdc5d9909efc6302c983b6799f5e7f`. |
| Acceptance | Static GitHub PR/commit/diff/merge/ancestry/tree/blob and targeted document inspection only. Historical CI evidence is recorded only where the PR chain explicitly reports it; no tests or Actions were run or rerun in this inventory. No package installation, runtime, browser, database, migrations, S3, ClamAV or deployment. |
| Changes made | Documentation-only update to the repository inventory and this Release Control checkpoint. No source, SQL, manifest, workflow, test, PR, branch or ref was changed. |
| Next action | Inspect PR #96 and continue ascending. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PR #204 and unassociated branch review complete; next PR #81)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main. |
| State | ACTIVE |
| Main SHA at start of this batch | `0701b0b23c1d860b83f49dd2ec75b39824e7186c`. |
| Main after inventory and branch-inventory documentation updates | `05456c0d9d024ac13309db35401dd437f2053806`. |
| Completed | PR #204 file-level attachment/runtime/security/harness reconciliation retained as §13.8–13.10; all 17 divergent non-PR-head branches now have file-level dispositions in §13.11–13.14. Live 233-ref census confirms no branch names added/removed. |
| Key results | PR #204 remains the sole Draft AP-01 reconciliation candidate; #201/#202 remain provenance. AP-01 SQL stays deferred and active manifest remains 001–025. The branch inventory distinguishes 17 divergent refs, five ancestor-only non-backup refs and 22 backup refs (19 unique SHAs). Archive/session branches are provenance only; current main's isolated session spike is more complete than the older divergent alternatives. |
| Security / operational boundary | Privileged branch-only and archived workflows were inspected but not run. No ZIP/checksum from divergent branches was adopted. No branch or PR was merged, closed, deleted or rewritten. |
| Acceptance | Static GitHub metadata, compare ancestry, recursive tree/blob and source/workflow/document inspection only. No tests, Actions, package installation, database, migrations, runtime, browser, S3, ClamAV or deployment. |
| Changes made | Documentation-only updates to repository cleanup inventory and branch inventory. No source, SQL, manifest, workflow, tests, archive, PR, branch or ref was changed. |
| Next action | Continue with PR #81, then resume the remaining closed-unmerged PR and repository-object reconciliation. Do not restart completed PR #151/#160 ranges or the PR #204 review. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. RC-0.3 remains DEFERRED BY OWNER. |\n

### Authoritative session checkpoint — 2026-12-24 (PR #81 reconciled; next PR #82)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; ascending PR inventory. |
| State | ACTIVE |
| Main SHA at start of this batch | `c23ff35cee1e508840f854f21966d95ff82460da`. |
| Main after inventory update | `e725a47bed187fd0a915c01bcc19dd980a3eb173`. |
| Completed | PR #81: three single-parent commits / three paths; added §13.1G37 to the repository cleanup inventory. PR is CLOSED / UNMERGED; all three changed paths are already represented in current main with evolved content. |
| Key result | The minimum deal/cash register specification remains a project document, NOT OWNER-APPROVED. Current main's version is more complete than the closed PR branch, particularly around refunds/storno, partial receipts and double-deduction prevention. No reapplication is required. |
| Acceptance | Static PR/commit/diff/ancestry/tree/blob/document inspection only. No tests, Actions, finance import, bank data, runtime or deployment. |
| Changes made | Documentation-only update to the repository cleanup inventory. No source, SQL, manifest, workflow, test, archive, PR, branch or ref was changed. |
| Next action | Inspect PR #82 and continue ascending. Keep the remaining closed-unmerged PR review open; do not restart completed ranges. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PRs #81–#100 reconciled; next PR #101)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; ascending PR commit-level inventory. |
| State | ACTIVE |
| Main SHA at start of this batch | `c23ff35cee1e508840f854f21966d95ff82460da`. |
| Current main after inventory checkpoint | `e62d32ab6968f0ac3a50a442dd5e54ac7df28d6e`. |
| Completed | PRs #81–#100 reconciled; §§13.1G37–G51 now record the PR-level and current-main dispositions. This checkpoint supersedes the earlier §3C next-action note that pointed back to PR #81: PRs #81–#95 had been completed in the intervening inventory update. |
| Main findings | #81 is closed-unmerged and superseded by refined #95. #82–#95 are merged and their changed paths are all present. #96 establishes CFO Cockpit as a finance workstream; #97 implements the calculation kernel and tests; #99 adds agent isolation/unallocated-movement gates; #100 adds expense obligations. #98 is closed-unmerged; none of its own blobs were merged. Its data-contract path was independently developed on main; its archived JSX edit was not adopted. |
| Current-main reconciliation | For #96/#97/#99 all changed paths are present with evolved blobs; #100 has exact kernel/test blobs and evolved spec/README. #98's specific changes are absent despite matching path names. Historical CI evidence from #97/#99/#100 is recorded in the inventory but was not rerun. |
| Product / finance boundary | CFO Cockpit kernel is a calculation component with synthetic-data tests, not a production accounting system, bank import, tax engine, P&L or payout service. The minimum register and related finance specifications remain drafts; no real data or payouts are authorized by these PRs. |
| Inventory record | §§13.1G47–G51 added in commit `e62d32ab6968f0ac3a50a442dd5e54ac7df28d6e`. |
| Acceptance | Static GitHub PR/commit/diff/merge/ancestry/tree/blob/path-history and document inspection only. No tests or Actions were run or rerun; no package installation, runtime, browser, database, migrations, S3, ClamAV or deployment. |
| Changes made | Documentation-only update to the repository inventory and this Release Control checkpoint. No source, SQL, manifest, workflow, test, PR, branch or ref was changed. |
| Next action | Inspect PR #101 and continue ascending. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PR #82 reconciled; next PR #83)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; ascending PR inventory. |
| State | ACTIVE |
| Main SHA at start of this batch | `f2b40a4b7887e907f46a3a7b0b84f304c7a776c5`. |
| Main after inventory update | `3f6b04050ccebf0bf3e9438910509703189bfed0`. |
| Completed | PR #82: three single-parent commits / three paths; merge SHA `aa25eca93a4af3394827ece324b8adf2ad78f9f3` verified as an ancestor of current main. Added §13.1G38 to the repository cleanup inventory. |
| Key result | The index, Working Agreement and repository status remain in current main with evolved blobs. PR-era session-context/PR-queue material is historical; Release Control remains the sole active queue. No restoration or cherry-pick is required. |
| Acceptance | Static PR/commit/ancestry/diff/tree/blob/document inspection only. No tests, Actions, runtime, database, migrations or deployment. |
| Changes made | Documentation-only update to the repository cleanup inventory. No source, SQL, manifest, workflow, test, archive, PR, branch or ref was changed. |
| Next action | Inspect PR #83 and continue ascending. Keep the remaining closed-unmerged PR review open; do not restart completed ranges. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PR #83 reconciled; next PR #84)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; ascending PR inventory. |
| State | ACTIVE |
| Main SHA at start of this batch | `27f0c5bf980c05a91676700bcdecba2d2663838c`. |
| Main after inventory update | `44d4333135e3e90787f33cd9be2e37e016205268`. |
| Completed | PR #83: one single-parent commit / three paths; merge commit `d1cb0da8973115d0a2ba5c766c808dc237fceaa7` verified as an ancestor of current main. Added §13.1G39 to the repository cleanup inventory. |
| Key result | PR #83's context-loading and technical queue updates are superseded by later current-main index, Working Agreement and repository status. Keep the current concise Release Control hierarchy; do not restore the PR-era queue snapshot. |
| Acceptance | Static PR/commit/ancestry/diff/tree/blob/document inspection only. No tests, Actions, runtime, database, migrations or deployment. |
| Changes made | Documentation-only update to the repository cleanup inventory. No source, SQL, manifest, workflow, test, archive, PR, branch or ref was changed. |
| Next action | Inspect PR #84 and continue ascending; retain the remaining closed-unmerged PR review as a separate pending stream. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PR #84 reconciled; next PR #85)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; ascending PR inventory. |
| State | ACTIVE |
| Main SHA at start of this batch | `48a8779479c716b98b780042e9bb03c3d9dee368`. |
| Main after inventory update | `b2f22c34bcaef0ab83054ad237dac1adf2b319ef`. |
| Completed | PR #84: two single-parent commits / two paths; merge commit `28fa8f47c4ab4db8b3f7193500aedbf294d7c731` verified as an ancestor of current main. Added §13.1G40 to repository cleanup inventory. |
| Key result | Task-status mutation retains request-integrity-before-action ordering and a regression assertion. Two catalog write branches still call `catalog.manage` authorization before request-integrity verification; record as a separate pre-activation audit item. No code change was made. |
| Acceptance | Static PR/commit/ancestry/diff/source/test inspection only. No tests, Actions, runtime, browser, database or deployment. |
| Changes made | Documentation-only update to repository cleanup inventory. No source, SQL, manifest, workflow, test, archive, PR, branch or ref was changed. |
| Next action | Inspect PR #85 and continue ascending; retain the catalog ordering follow-up in the security/HTTP boundary review. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migrations, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PRs #81–#100 completion reconciled; next PR #101)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; ascending PR commit-level inventory. |
| State | ACTIVE |
| Main SHA at start of this reconciliation | `48a8779479c716b98b780042e9bb03c3d9dee368`. |
| Current main after inventory correction | `ba587925f74596cb1b8da80b313292776101a5b9`. |
| Completed | PRs #81–#100 are reconciled in inventory §§13.1G37–G51. The newer PR #83 checkpoint that said “next PR #84” is superseded: PRs #84–#88 are covered in §13.1G39 and PRs #89–#100 in §§13.1G40–G51. Duplicate appended PR #81/#82/#83 headings were consolidated into the original G37/G38 entries; the commit-level details are retained. |
| Current-main result | #81 is closed-unmerged and superseded by #95. #82–#97, #99–#100 are merged and their changed paths are represented on current main. #98 is closed-unmerged; its proposed archive JSX change was not adopted and its data-contract path was independently developed on main. PRs #96–#100 establish the CFO Cockpit finance workstream and its calculation kernel, adapters, view model, expense ledger and snapshot validation, but do not establish production accounting, bank import, tax or payout operations. |
| Inventory record | §§13.1G37–G51 retained as the unique ascending PR81–100 record; duplicate G37–G39 appendices consolidated in commit `ba587925f74596cb1b8da80b313292776101a5b9`. |
| Acceptance | Static GitHub PR/commit/diff/merge/ancestry/tree/blob/path-history and document inspection only. Historical CI evidence is preserved where reported by PR records; no tests or Actions were run or rerun in this inventory. No package installation, runtime, browser, database, migrations, S3, ClamAV or deployment. |
| Changes made | Documentation-only update to the repository inventory and this Release Control checkpoint. No source, SQL, manifest, workflow, test, PR, branch or ref was changed. |
| Next action | Inspect PR #101 and continue ascending. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PRs #101–#110 reconciled; next PR #111)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; ascending PR commit-level inventory. |
| State | ACTIVE |
| Main SHA at start of this batch | `a8ec0018a5c966a20e1fc484e4be48bf6a827f23`. |
| Current main after inventory checkpoint | `bf5c01e00767694736a43a279f08f311bea00f51`. |
| Completed | PRs #101–#110 reconciled; added §§13.1G52–G61 to the repository inventory. All ten PRs are CLOSED / MERGED and contain 64 single-parent commits. |
| Main findings | #101 establishes strict register adapters and contract validation; #102 isolates the CFO UI working copy; #103 adds the register-backed view model; #104 removes misleading demo-profit/ROMI claims; #105 adds a no-data-safe register panel; #106–#107 align CI coverage and implementation status; #108 adds identity/link integrity; #109 records the 52-test integrity checkpoint; #110 adds a versioned in-memory snapshot parser, schema, empty template and tests. |
| Current-main reconciliation | Every changed path is present. Exact/evolved blob dispositions are recorded per PR in §§13.1G52–G61. Historical CI runs are retained as evidence but were not rerun. The snapshot parser is in-memory only; the finance flow has no production import, persistence, real-data access, audit trail or payout operation. |
| Inventory record | §§13.1G52–G61 added in commit `bf5c01e00767694736a43a279f08f311bea00f51`. |
| Acceptance | Static GitHub PR/commit/diff/merge/ancestry/tree/blob and document inspection only. No tests or Actions were run or rerun; no package installation, runtime, browser, database, migrations, S3, ClamAV or deployment. |
| Changes made | Documentation-only update to the repository inventory and this Release Control checkpoint. No source, SQL, manifest, workflow, test, PR, branch or ref was changed. |
| Next action | Inspect PR #111 and continue ascending. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PRs #111–#120 reconciled; next PR #121)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main; ascending PR commit-level inventory. |
| State | ACTIVE |
| Main SHA at start of this batch | `a5d8f9f396d23d58ec059d829335410f63e1feb6`. |
| Current main after inventory checkpoint | `3f2af24add08aaa433e96c3d2dd27e9d407ef97e`. |
| Completed | PRs #111–#120 reconciled; added §§13.1G62–G71 to the repository inventory. All ten PRs are CLOSED / MERGED and contain 42 single-parent commits. |
| Main findings | #111–#114 add snapshot/no-data/completeness safeguards. #115 is a superseded draft source decision; #116 records owner approval for one unified CRM+Finance Event Core domain. #117 proposes the canonical deal; #118 records owner approval and candidate migration 011; #119 adds a guarded internal deal-creation repository command; #120 adds candidate Finance migration 012 and schema tests. |
| Current-main reconciliation | Every changed path is present. Exact/evolved blobs are recorded in §§13.1G62–G71. Candidate manifest contains 011 and 012 within active sequence 001–025, but no production database migration or HTTP route activation is claimed. No real customer/bank data or production finance operation is present. |
| Inventory record | §§13.1G62–G71 added in commit `3f2af24add08aaa433e96c3d2dd27e9d407ef97e`. |
| Acceptance | Static GitHub PR/commit/diff/merge/ancestry/tree/blob and targeted candidate-manifest inspection only. Historical CI evidence is preserved where reported by PR records; no tests or Actions were run or rerun. No package installation, runtime, browser, database, migrations, S3, ClamAV or deployment. |
| Changes made | Documentation-only update to the repository inventory and this Release Control checkpoint. No source, SQL, manifest, workflow, test, PR, branch or ref was changed. |
| Next action | Inspect PR #121 and continue ascending. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (user-directed PR #180–#209 reconciliation; current-main revalidation)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main. Active user-directed block: PRs #180–#209; do not restart PR #151–153 or the stale chronological queue ending at PR #121. |
| State | ACTIVE |
| Main SHA at start of this batch | `dc653124d0de68a4891655e6a238559026beac1b`. |
| Main after inventory update | `f96219c9b0cab76aceb9a26cda78b2ba7978f8b3`. |
| Completed in this pass | Refreshed current-main ancestry for #180–#187, #192, #196, #201, #202, #204 and #209; verified #187→#204 and #180→#204 ancestry; resolved #187/#196 overlap; compared #192/#209 source/test deltas; confirmed #204's manifest and deferred SQL. Added §13.15 to the repository cleanup inventory. |
| Key decisions | #204 remains the single Draft AP-01 candidate; active manifest stays 001–025 and all six AP-01 SQL files stay under deferred/ap01. #196 is a stale/regressive alternative to #187. #192's multi-row eligibility lock and role/test hardening must survive a clean #209 reconstruction, but its property predicate must use #204's schema-correct external_availability field because migration 023 defines no key_properties.status column. Raw #209 remains blocked by a malformed catalogue repository with five duplicate declarations and a truncated leading block. |
| Current runtime distinction | Core CRM/employee-auth runtime is mounted internally, but calendar-specific runtime composition, HTTP routes, Local Admin BFF allowlist and UI are still absent in current main. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY; no operational or production acceptance is inferred. |
| Acceptance | Static PR/commit/ancestry/diff/tree/blob/source/test/schema inspection only. No tests, Actions, PostgreSQL, migrations, runtime, browser/E2E, S3, ClamAV or deployment. |
| Changes made | Documentation-only update to repository cleanup inventory. No source, SQL, manifest, workflow, tests, PR, branch or ref was changed. |
| Next action | Prepare a clean file-level #209 reconstruction specification from current main, explicitly preserving #192's authorization/eligibility coverage and #204's external-availability + parent-row lock behavior. Keep AP-01 deferred; no code/branch operation without explicit authorization. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (PRs #121–#209 reconciled; remaining repository-wide work retained)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main. |
| State | ACTIVE — not complete. |
| Main SHA at start of this batch | de6f49ed6fcad9abf14e6cbd6a01e0cffd82d416. |
| Documentation commits | Inventory batch dc653124d0de68a4891655e6a238559026beac1b; correction commit 68644e17e06df963f230313692483d742ff07121. Application source was not changed. |
| Completed | PRs #121–#209 reviewed for metadata, base/head/dependency, commit history, changed paths and current-main blob/provenance. Added §§13.1G72–G79 to the repository cleanup inventory. |
| Key integration result | #160 is a four-parent octopus integration of #151/#160/#168; #170 then merges the #145 workspace head. The migration families from #145/#151/#168 are preserved byte-for-byte under deferred namespaces rather than activated. Active manifest remains 001–025. |
| Open candidate set | 13 Draft PRs: #180, #181, #182, #183, #184, #186, #187, #192, #196, #201, #202, #204 and #209. #196 remains BLOCKED / DIRTY; #204 is the single AP-01 deferral candidate; #192 is the consolidated Buyer Matching hardening candidate; #209 must not be used as a source for its corrupted catalogue repository file. |
| Main technical boundary | CRM, catalogue and Buyer Matching source are present and partially runtime-wired. Calendar/showing feedback, attachment storage/scanning, workflow execution, deal lifecycle and Finance remain incomplete or deferred. MFA is owner-deferred. Product remains PUBLIC repository / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. |
| Acceptance | Static GitHub PR/commit/diff/ancestry/tree/blob/source/manifest/document inspection only. No tests, Actions, package installation, runtime, browser, database, migrations, S3, ClamAV or deployment. |
| Changes made | Documentation-only update to repository cleanup inventory and this Release Control checkpoint. No source, SQL, manifest, workflow, test, PR, branch or ref was changed. |
| Next action | Continue the remaining repository-wide inventory: inspect PR #151 Compare API positions 691–717; disposition the 23 PR151 research documents absent from main; then inspect the 19 non-backup branches with no current PR association and reconcile any remaining unclassified repository objects. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |



### Comparison-baseline refresh — 2026-12-24

The current-main comparison table in repository inventory §13.15 was refreshed against main `9681894029d1958a4c07312a629645c7ee1614d2` after the prior documentation-only checkpoint. The behind counts are now #180–#187/#201/#202/#204/#192 = 1081, #196 = 1096 and #209 = 847. No source or PR branch changed. Current main after the inventory refresh is `763ae7fec976283b76e6b57d52f4ee220fd01e87`.


### Authoritative session checkpoint — 2026-12-24 (PR #151 final-range and research-document reconciliation)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — not complete. |
| Main SHA at start of this batch | `0956cba53a84ea35f39b12dfef954ad1838980c5`. |
| Documentation update | Repository inventory §13.1G80 committed as `c888f5ef65b8ad607129af19b5df00103708d091`; no application source changed. |
| Completed | Corrected the stale pending pointer for PR #151 positions 691–717: positions 688–694 are already in §13.1CR; positions 695–716 are PR #152 and already in §§13.1BT–BU; position 717 is the branch merge in §13.1CS. Reviewed and semantically dispositioned all 23 PR #151 branch-only research documents in §13.1G80. |
| Key boundary | PR #151's full 717-position history is reconciled. The 23 research files remain reachable from the PR #151 head and are retained as provenance; no wholesale restore, archive or deletion. Current-main docs are active references only where their scope and implementation status are explicitly supported. |
| Current remaining work | Inspect and disposition the 19 non-backup branches with no current PR association; then reconcile any remaining unclassified repository objects and update canonical docs that still overstate branch-only S3, showing, workflow or handoff integration. |
| Acceptance | Static GitHub metadata, Compare API, commit/file content, current-main documentation and provenance review only. No tests, Actions, runtime, browser, PostgreSQL, migration execution, S3, ClamAV or deployment. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (live branch disposition stream reconciled)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — not complete. |
| Main SHA at start of this batch | `db47223f524e34612c92b463e750248a73507e18`. |
| Documentation commits | Branch inventory refresh `56709f8580ab7d98fa91edc7e6be0b01fd4fed6a`; semantic-review correction `93c2b63185c0bba5e2479e195261a4d01523a177`; repository inventory update `a925b3bd3a21f1a99700e71568c822bb9e214cab`. |
| Completed | Reconciled all 233 live branch refs against all 199 PR records. Current branch inventory now distinguishes 15 divergent + 2 behind-only non-backup unassociated refs, and 22 backup refs / 21 unique SHAs. All 17 non-backup unassociated refs have semantic dispositions; all 21 backup SHAs are ancestors of main. Corrected stale branch counts in the semantic review and branch inventory. |
| PR #151 completion | The 717-position Compare API inventory is recorded in §§13.1G80–G82; the 23 branch-only research documents have semantic dispositions. Do not repeat this work or use the earlier stale “691–717 pending” pointer. |
| Key result | The live unassociated-branch stream is complete. No unassociated branch content needs a merge or restore. Branch deletion remains unauthorized. |
| Current remaining work | Continue §3C with the remaining repository-wide file/document/configuration inventory and reconciliation of stale claims against current-main source. Do not restart PR audits or re-open the completed branch stream unless live refs change. |
| Acceptance | Static GitHub branch/PR APIs, Compare API ancestry, branch semantic review and documentation reconciliation only. No tests, Actions, package installation, runtime, browser, database, migrations, S3, ClamAV or deployment. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (branch stream closed; repository file/configuration inventory)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current `main`; remaining scope is files, documents, configurations and stale implementation claims. |
| State | ACTIVE — not complete. |
| Current Release Control blob | `c4b051969607f0f34031249b6c2398a7c1f9e73e`. |
| Current repository inventory blob | `8dfb45f8a804f94e03d46bc18f6a96af929d7615`; §13.1G84 is the latest branch-disposition record. |
| Completed | PR #151 positions 691–717 and all 23 branch-only research documents are reconciled in §§13.1G80–G83. All 17 live non-backup unassociated refs and 22 backup refs / 21 unique SHAs are reconciled in §13.1G84. Do not repeat these streams. |
| Corrected live branch result | 233 live branch refs; 199 PR records; 17 unassociated non-backup refs (15 divergent, two behind-only); 22 unassociated backup refs (21 unique SHAs). Earlier checkpoint counts of 19 non-backup refs / 19 unique backup SHAs are superseded. |
| Remaining work | Inventory remaining repository files and configurations; identify stale, duplicate, superseded or unsupported documents; compare canonical claims against current-main source, imports, routes, manifest and runtime composition. For each object record KEEP / UPDATE / MERGE / DEFER / DELETE with dependency/provenance evidence. No deletion without dependency review. |
| Acceptance | Static GitHub tree/blob/content/source/configuration inspection and documentation reconciliation only. No tests, Actions, package installation, runtime, browser, database, migrations, S3, ClamAV or deployment. |
| Changes made | This checkpoint is documentation-only. No application source, SQL, manifest, workflow, tests, PR, branch or ref changed. |
| Next action | Establish a file-level inventory baseline from the current-main tree, then process remaining documentation/configuration clusters and reconcile unsupported claims. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (main tree and workflow inventory)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current `main`; remaining scope is semantic file/document/configuration review and stale implementation claims. |
| State | ACTIVE — not complete. |
| Current-main tree baseline | `97e4b8e91ecd13a058a4f54a9223581036359200`; recursive tree returned 917 blobs, `truncated=false`. |
| Inventory record | §13.1G85 added to `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`; documentation commit `9bc1472d879e27cd708eee5b39e606e443db84ca`; resulting inventory blob `c8a6bfb747bebf22d0816a153a22591d00b55ef2` was re-read and verified. |
| Completed | Classified AGENTS.md, CONTRIBUTING.md, .env.example and all seven current GitHub Actions workflows. Extracted workflow path targets were checked against the complete tree; no missing target was found. Candidate-path workflows are extant candidate/spike checks, not proof of main runtime acceptance. |
| Key finding | Root CFO Cockpit workflow targets current root src/apps/tests. Candidate Event Core workflows target extant candidate paths. Event Core unit workflow's push trigger is restricted to legacy feature branch plus workflow_dispatch. Known candidate Event Core package-lock/AWS SDK mismatch remains unresolved. |
| Acceptance | Static tree, workflow and file-content inspection only. No tests, Actions dispatch, package install, runtime, browser, database, migrations, S3, ClamAV or deployment. |
| Changes made | Documentation-only update to repository cleanup inventory. No source, workflow, config, SQL, manifest, PR, branch or ref changed. |
| Next action | Reconcile source manifest/catalogue against root apps/src/tests and candidate/deferred namespaces; continue file/document/configuration inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (first file-tree and canonical inventory reconciliation)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide file/document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — not complete. |
| Verified inventory baseline | Commit/tree `61335b66846b5f31e3b340d62eecc0e7f08200ed`; recursive Git tree complete (`truncated=false`), 917 blobs. |
| Verified counts | 917 total; 559 candidate; 465 Event Core; 74 Local Admin; 252 docs; 29 archive; 36 spikes; 12 internal release artifacts; 8 .github entries. |
| Canonical files reconciled | Implementation Catalog and Source Manifest now agree on 917/559/465/74/252/29 and the same audited snapshot `61335b66846b5f31e3b340d62eecc0e7f08200ed`. Source Manifest JSON was parsed after update and its complete inventory object was verified. |
| Documentation decisions | KEEP `README.md`, `AGENTS.md`, `docs/INDEX.md` and `archive/README.md` as navigation/guardrail documents. `docs/architecture/REPOSITORY_STATUS.md` is explicitly historical/reference-only and must not be used as current backlog. Candidate directory name is historical; its code is in main, but file presence does not prove runtime wiring or acceptance. |
| Changes made | Documentation-only: corrected current tree counts in Implementation Catalog and Source Manifest, aligned their audited snapshot, and verified the resulting blobs. No application source, SQL, manifest allowlist, workflow, tests, PR, branch or ref was changed. |
| Acceptance | Static recursive Git tree, file/blob and JSON inspection only. No tests, Actions, package installation, runtime, browser, database, migrations, S3, ClamAV or deployment. |
| Next action | Continue file-level review of the remaining 252 docs and 29 archive files by clusters, beginning with canonical architecture/audit claims versus current source/runtime wiring. Preserve unique provenance; no deletion without dependency review. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (source catalog and infrastructure proposal reconciled)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current `main`; continue file/document/configuration semantic review. |
| State | ACTIVE — not complete. |
| Tree baseline | `97e4b8e91ecd13a058a4f54a9223581036359200`; 917 blobs; `truncated=false`. |
| Completed | Inspected current implementation catalog, source manifest, README, AGENTS, REPOSITORY_STATUS and infrastructure design proposal. Added inventory §13.1G86. Corrected stale catalog counts/migration range and clarified that Railway is a candidate only, not an approved deployment. |
| Changed documents | Catalog blob `2152a24e0fab3cc3da88175efc674ce256bb389c`; infrastructure design blob `bb1c534206d892359efe36e89fa3b3c2527d767b`; repository inventory blob `1bca3c5c69379fed034934dfbb973a9d95b96855`. All were re-read after update. Manifest blob `cefecd854a56cfba7030e8749ac2a76dc77d2af8` was already consistent and was not changed. |
| Key correction | Current tree counts and active migration registration are 917 tracked files and migrations 001–025. Application-source baseline `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc` remains distinct from repository-tree baseline. Repository is PUBLIC; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. |
| Acceptance | Static GitHub file/tree/content inspection and documentation reconciliation only. No tests, Actions, package installation, runtime, browser, database, migrations, S3, ClamAV or deployment. |
| Changes made | Documentation-only; no application source, SQL, manifest, workflow, PR, branch or ref changed. |
| Next action | Continue with the next unreviewed document/configuration cluster, comparing each current claim against source, manifest and runtime wiring; do not repeat PR, branch or workflow inventory. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |



### Authoritative session checkpoint — 2026-12-24 (documentation snapshot and branch-count reconciliation)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide file/document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — not complete. |
| Completed in this batch | Corrected the stale 19-unique-SHA statement in `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md` to 21, matching the 22 live backup refs / 21 unique SHAs in cleanup inventory §13.1G84. Updated the reference-only end-to-end audit to distinguish the historical Dec 14 915/250 snapshot from the verified Dec 24 917/252 snapshot. |
| Canonical inventory | Implementation Catalog and Source Manifest agree on the verified snapshot `61335b66846b5f31e3b340d62eecc0e7f08200ed`: 917 total / 559 candidate / 465 Event Core / 74 Local Admin / 252 docs / 29 archive. The full tree was not truncated. |
| Verification | Re-fetched each modified file from `main` and confirmed the expected corrected text/blob. No application source or runtime configuration changed. |
| Next action | Continue auditing remaining architecture/audit documents and repository configuration for stale implementation claims; retain explicitly historical snapshots with clear dates rather than rewriting their evidence. |
| Acceptance boundary | Static GitHub tree/blob/content inspection only. No tests, Actions, package installation, runtime, browser, database, migrations, S3, ClamAV or deployment. No PR merge/closure, branch/ref changes or deletions. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (source catalog and migration-harness reconciliation)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide file/document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — not complete. |
| Current repository-tree baseline | `97e4b8e91ecd13a058a4f54a9223581036359200`; 917 tracked blobs; tree not truncated. |
| Completed this batch | Reconciled Implementation Catalog counts with current Source Manifest/tree; clarified historical infrastructure proposal; appended current-main reconciliation to end-to-end architecture audit; classified migration runner contract and PostgreSQL acceptance harness. |
| Updated records | Repository inventory §13.1G86–G87; architecture audit current-main addendum; Implementation Catalog §9/current-main addenda; infrastructure design current-main reconciliation. All changed documents were re-read after writes. |
| Key finding | Active manifest 001–025, but PostgreSQL acceptance harness remains stale: treats 023 as final, rollback/ledger assertions are inconsistent with 024–025, and 024 is treated as unknown. It remains NOT RUN / NOT VALIDATED; do not execute. Candidate PR #199/#203/#204 corrections are not main acceptance evidence. |
| Unchanged canonical data | Source Manifest already agrees with current 917-file tree and migration registration; no manifest change. Docs INDEX warning is accurate. Gate A matrix remains prepared / NOT EXECUTED. |
| Changes made | Documentation-only. No application source, SQL, manifest, workflow, tests, PR, branch or ref changed. |
| Next action | Continue remaining static documentation/configuration clusters and reconcile source/wiring claims. Do not repair or run the stale acceptance harness without explicit authorization. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (authentication and runtime configuration document reconciliation)

| Field | Current record |
|---|---|
| Active gate / item | §3C — repository-wide file/document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — not complete. |
| Completed this batch | §§13.1G86–G88: source catalog/migration harness; architecture audit; employee authentication, D-04 trusted-principal boundary and runtime configuration. |
| Updated documents | `docs/operations/KEY_OS_RUNTIME_CONFIGURATION_CONTRACT_2026-12-11.md`; `docs/security/KEY_OS_D04_TRUSTED_PRINCIPAL_HTTP_BOUNDARY_PROPOSAL_2026-11-01.md`; inventory §13.1G88. Each update was re-read after write. |
| Retained without edit | Employee auth implementation status already contains current-main reconciliation; provider evaluation and identity/session contract remain research/reference drafts; candidate security drafts remain candidate-only. |
| Key policy facts | MFA deferred for all first-slice roles; password login issues normal server session; reserved MFA route returns 404. Login/CRM route source mounting is not runtime or production acceptance. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. |
| Remaining open gates | Actual TLS/proxy topology and header stripping; exact production Origin; numeric session lifetimes; benchmarked Argon2id parameters; rate-limit thresholds/operations; secret provisioning/rotation; monitoring, backups/restore, incident response; HTTP/security acceptance. |
| Changes made | Documentation-only. No application source, SQL, manifest, workflow, tests, PR, branch or ref changed. |
| Next action | Continue with full identity/session trusted-principal contract, action-permission (D-05) documents and current API authorization evidence. No test execution or production changes. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (D-03/D-04/D-05 and authorization trace reconciliation)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide file/document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed this batch | §13.1G89: identity/session trusted-principal contract, D-05 policy, authorization matrix audit and route/repository scope trace. |
| Updated records | `KEY_OS_IDENTITY_SESSION_TRUSTED_PRINCIPAL_CONTRACT_DRAFT_2026-10-31.md`; `KEY_OS_D05_MINIMUM_ACTION_PERMISSION_POLICY_DRAFT_2026-10-31.md`; `KEY_OS_AUTHORIZATION_MATRIX_AUDIT_2026-12-12.md`; `KEY_OS_AUTHORIZATION_ROUTE_SCOPE_TRACE_2026-12-12.md`; cleanup inventory §13.1G89. All writes re-read and verified. |
| Owner-approved identity policy | Native KEY OS employee accounts; immutable assigned username; Argon2id; server-side session; no external IdP dependency in first slice. MFA deferred for all roles; reserved MFA route returns 404. |
| Authorization policy | D-05 first-slice grants and subsequent catalogue/Buyer Matching decisions remain explicit and scoped. No blanket role access or new capability inferred. |
| Current implementation evidence | Employee login and CRM handlers are source-composed/mounted in the internal Event Core candidate. This is not runtime, HTTP, PostgreSQL, browser or production acceptance. |
| Remaining authorization work | Full route × method × role × action/read-policy × SQL predicate × field projection trace; unresolved FIELD-05, attachment deletion, free-text retention, calendar read and analytics/KPI/reporting scopes; positive/negative acceptance remains NOT_RUN. |
| Product boundary | `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |
| Changes made | Documentation-only. No application source, SQL, manifest, workflow, PR, branch or ref changed. |
| Next action | Continue with route-level evidence and unresolved scope/field decisions. Preserve policy/source/acceptance distinctions; do not infer permissions. |
| Not authorized | No tests/Actions, package installation, runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merge/closure or branch/ref changes/deletions. RC-0.3 remains deferred by owner. |


### Authoritative session checkpoint — 2026-12-24 (architecture contract/audit cluster reconciled)

| Field | Current record |
|---|---|
| Active gate / item | §3C — complete repository-wide inventory and reconciliation against current main. |
| State | ACTIVE — architecture/document clusters remain. |
| Main SHA at start of this batch | 7c42ee58ca308a209697faf8ed64772cd9f53f5f. |
| Completed | Reconciled current-main claims in showing feedback contract, calendar/showing and booking/deal audits, Finance UI/BFF audit, catalogue/Buyer Matching audit, Buyer Matching V2 contract, donor-to-implementation register, PR145 extraction map and PostgreSQL migration dependency map. Added §13.1G88 to repository cleanup inventory. |
| Key corrections | Main does not support calendarEventId in the interaction command or mount calendar/showing routes; #187 contains both feedback grains and #196 overlaps. Main does not mount Finance routes/runtime. Deal-lifecycle source/unit test are present, but migration 061 and UI/runtime are deferred. Catalogue/Buyer Matching are mounted with active migrations 023–025 and authored tests, not accepted. |
| Acceptance | Static source, route, runtime composition, migration manifest and documentation inspection only. No tests, Actions, runtime, browser, database, migrations, S3, ClamAV or deployment. |
| Changes made | Documentation-only updates to architecture contracts/audits and inventory. No application source or configuration changed. |
| Next action | Continue the remaining architecture and audit document clusters, then finance/security/operations/research/strategy documents and the 29 archive assets. Preserve dated snapshots; add current-main notices only where their claims could be mistaken for present status. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration execution, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. Documentation-only inventory/Release Control updates remain within §3C. RC-0.3 remains DEFERRED BY OWNER. |



### Authoritative session checkpoint — 2026-12-24 (Event Core route source and BFF allowlist reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — owner-directed repository-wide file/document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G90: statically reconciled the current Event Core CRM handler, first-slice runtime composition, server/HTTP mounting, D-05 action policy, assignment/task repositories and Local Admin BFF route gate/allowlist. |
| Current source evidence | `crm-http.mjs` 456-line blob `78342539c6dfb989189b54251260a24f052ea433`; `first-slice-crm-runtime.mjs` `c86e4663618bb48519ed4fb0397c5236093d2d3e`; Event Core `server.mjs` `92da6c7c5535bd75a90c0d3ae30365bcc936d84a`; `http-server.mjs` `79417a779fe8019febd2e472e51d3df87b077138`; BFF `event-core-auth-proxy.mjs` `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da`; Local Admin `server.mjs` `c8ed169b618a1cb29562671b5e221e1fff5419f5`. |
| Key correction | Current BFF has 15 explicit CRM patterns and includes assignment preview/commit, Buyer Matching writes and manager catalogue create/update. Older 76-pattern and “assignment absent / Buyer Matching and catalogue writes blocked” statements are stale. Contact detail remains Event-Core-only and is not exposed through Local Admin. |
| D-05 result | Inspected first-slice assignment, interaction/follow-up, task-status, Buyer Matching and catalogue capabilities align with the owner-approved role/action/resource policy at source level. Task repository still returns description/created_by fields; field minimization and free-text classification remain open. No complete route × SQL predicate × response-field certification is claimed. |
| Additional source gap | Dormant `createAuthenticatedCrmHttpHandler()` helper does not forward `buyerMatchingRepository`; active server composition bypasses that helper and uses `createFirstSliceCrmRuntime()`. Recorded as DEFER, not an active route failure. BFF path matching uses URL-normalized pathname; canonical raw-path hardening remains separate defense-in-depth review. |
| Updated inventory | `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1G90; final documentation commit `7a341dac743101d9cd8acc4efad144c24d81dd7c`; blob `d413fcdf803451a38017f0862d1c71614f32d379`. Re-fetched and verified. |
| Specialist-document disposition | Keep D-05 and route matrices as evidence. Route matrix and Local Admin ↔ Event Core contract matrix require refresh if/when RC-0.3 is reauthorized; no specialist matrix was edited in this batch. |
| Acceptance boundary | Static GitHub source/document inspection only. No tests, Actions, package installation, runtime, browser, PostgreSQL, migrations, S3, ClamAV or deployment. No source, SQL, manifest, workflow, PR, branch or ref changed. |
| Next action | Continue §3C documentation/configuration inventory with the next unreviewed security/architecture evidence cluster. |
| Explicitly not authorized | No test/Actions execution, package installation, runtime/browser/database/migration/deployment activity, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER**; this entry does not reactivate it. |


### Authoritative session checkpoint — 2026-12-24 (native field and negative-test evidence reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — repository-wide file/document/configuration inventory against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G91: rechecked native field classification, task response projections, named lead-read actions and existing negative-test source. |
| Lead read finding | `authz.mjs` defines `lead.read.assigned` / `lead.read.agency`; current `crm-http.mjs` GET leads branch does not invoke `authorizeAction` for either key. It delegates by role to SQL-scoped repository methods. This is a D-05 consistency and test gap, not evidence of cross-agent disclosure. Existing §20 in the negative-test inventory already records it. |
| Field finding | Task list/detail SQL returns `description` and `created_by`; observed UI does not render description. Current task repository tests cover scope, role denial, transition, rollback and DB failure but do not assert the complete response-field allowlist. No projection change was made. |
| Free text / contact | Interaction notes are accepted on POST but not returned; no interaction GET route is mounted. Generic record/global search remains unmounted. FIELD-05 developer phone/email remain returned/rendered to both roles pending owner policy. |
| Updated inventory | `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1G91; current blob `33e39e38a8f17dda4670d71357710090c81b3b79`; re-fetched and verified. |
| Specialist-document disposition | Native field classification and negative-test inventory are KEEP; their current-main addenda are controlling over historical sections. Authorization matrix and route-scope trace remain historical evidence and should be refreshed only if RC-0.3 is reauthorized. |
| Acceptance boundary | Static source/document/test-source inspection only. No tests, Actions, runtime, browser, PostgreSQL, migrations, S3, ClamAV or deployment. No source, SQL, manifest, workflow, PR, branch, ref, role grant or field projection changed. |
| Next action | Continue §3C inventory with the next unreviewed security/configuration and operational-document cluster. |
| Explicitly not authorized | No test/Actions execution, runtime/browser/database/migration/deployment activity, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (runtime configuration and local authentication boundary reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — repository-wide document/configuration inventory against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G92: reconciled runtime configuration contract, current auth config source/test, .env example, employee-login runtime, first-manager bootstrap, Event Core host and Local Admin proxy. |
| Key correction | Current first-slice auth runtime requires 15 environment values, not the historical 25. MFA encryption/TOTP/enrollment/challenge values are not required; MFA is deferred for every role and reserved handler returns `404 mfa_deferred`. Historical bootstrap text requiring MFA is superseded by current bootstrap source, which issues normal password-authenticated manager login. |
| Trust boundary | Login rate-limit client key trusts TCP peer address only and ignores forwarded headers. Local Admin binds loopback and accepts only loopback Event Core upstream with exact HTTPS upstream Origin. No trusted reverse-proxy/public multi-user contract or logout BFF route is present. |
| Updated runtime contract | `docs/operations/KEY_OS_RUNTIME_CONFIGURATION_CONTRACT_2026-12-11.md` addendum; commit `2d166f6059ae61e85cfa9c8334f419620e3b206c`; blob `447e355615e8d478a555192c33d50a20f3adde4a`. Re-fetched and verified. |
| Updated inventory | `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1G92; commit `e75e6844b8decdee88a71cca3a3b9220a6e5b812`; blob `f30bc102e7e3409b66a442f456bb57bfac485c48`. Re-fetched and verified. |
| Acceptance boundary | Static source/document/test-source inspection only. No tests, Actions, runtime, browser, PostgreSQL, migration, bootstrap, deployment or network probe. No source, SQL, manifest, workflow, PR, branch or ref changed. |
| Next action | Continue §3C inventory with the next unreviewed operations/security and configuration document cluster. |
| Explicitly not authorized | No test/Actions execution, runtime/browser/database/migration/bootstrap/deployment activity, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (operations and recovery readiness reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — repository-wide document/configuration inventory against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G93: reconciled operational capability register, master readiness history, Phase A audit, buyer-to-commission execution plan and PR #151 current-main disposition. |
| Operational status | Backup/restore SEC-03 and observability/alerting SEC-04 remain NOT_AUDITED / NOT_ACCEPTED. Runtime supervision is source-partial only. AP-01 remains blocked; no accepted migration runner/DB role separation/restore rehearsal is evidenced. |
| Attachment status | PR #151 current-main correction confirms S3 storage factory is not instantiated by Event Core server and AWS SDK dependencies are absent from current package metadata. Production private storage, ClamAV, retention, signed URL and recovery acceptance remain absent. Keep file storage unavailable for production claims. |
| Logout correction | Capability-register ID-01 addendum says logout SOURCE_WIRED, but current source contradicts it: isolated `employee-logout-http.mjs` exists; employee-login runtime does not compose it; Event Core HTTP server has no logout dispatch; Local Admin BFF AUTH_ROUTES contains login only. Treat logout as NOT_WIRED / NOT_ACCEPTED. |
| Updated inventory | `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1G93; commit `861a312158240694d257915c6c8bcde459bc4a18`; blob `95a8de08e1c31acdfc8cb3e62211c586c6ce5388`. Re-fetched and verified. |
| Document disposition | Keep capability register and master readiness control as historical references, not current status authorities. Keep Phase A audit, AP execution plan and PR #151 inventory with current-main addenda. No source or specialist document changed in this block. |
| Acceptance boundary | Static source/document inspection only. No tests, Actions, runtime, browser, PostgreSQL, migration, backup/restore, S3, ClamAV or deployment. No source, SQL, config, manifest, workflow, PR, branch, ref, role, credential or deployment resource changed. |
| Next action | Continue §3C with the next unreviewed deployment/configuration and observability source cluster; do not execute acceptance or operational drills. |
| Explicitly not authorized | No test/Actions execution, runtime/browser/database/migration/backup/bootstrap/storage/deployment activity, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (deployment and observability evidence reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — repository-wide document/configuration inventory against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G94: reconciled Event Core/Local Admin package scripts and entrypoints, health/shutdown behavior, infrastructure proposal and Railway staging audit. |
| Current source boundary | Event Core auth/CRM handlers are mounted at source level. Event Core defaults to loopback; Local Admin remains loopback-only. `GET /health` is basic `{ok:true}`, not DB-aware readiness. SIGTERM/SIGINT close handlers exist, but bounded drain/supervisor/restart/worker-recovery acceptance is absent. |
| Observability | Startup/error output exists; structured redacted logs, metrics, tracing, alert routing, incident runbook and access-review acceptance remain unverified. Event Core package exposes one API start command; no worker/scheduler start script is listed in that package. |
| Migration correction | Current Event Core package exposes a manifest-backed migration runner; the old Railway audit statement that no runner exists is historical. AP-01 remains blocked and no migration was executed. |
| Updated Railway audit | `docs/infrastructure/RAILWAY_STAGING_READINESS_AUDIT_2026-11-01.md` current-main addendum; commit `bbc352229ec17e249e3fc700a9d42ae1bbad30e1`; blob `4631f05b8eda889ec39a2095edbf134b8e53282b`. Re-fetched and verified. |
| Updated inventory | `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1G94; commit `95b607d34f309a73347cad4fd5cdc8b00eaf0141`; blob `1defb6d4c0234149f228dfd9f7a4e2d29e5d6050`. Re-fetched and verified. |
| Deployment status | Railway remains a candidate only for future synthetic staging. No provider, deployment topology, production resource, DB, secret, bucket or real-data flow is approved or provisioned. |
| Acceptance boundary | Static source/document inspection only. No tests, Actions, runtime, browser, PostgreSQL, migration, backup/restore or deployment. No source, SQL, config, manifest, workflow, PR, branch, ref or provider resource changed. |
| Next action | Continue §3C with the next unreviewed security/data lifecycle and workflow-operation documentation cluster. |
| Explicitly not authorized | No test/Actions execution, runtime/browser/database/migration/backup/storage/bootstrap/deployment activity, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (security identity and D-05 documents reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide file/document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Main SHA at start of this batch | `95b607d34f309a73347cad4fd5cdc8b00eaf0141`. |
| Completed | Inventory §13.1G94: reconciled current security/identity document statuses, Argon2id/IdP/rate-limiter records, implementation catalog and source manifest auth lifecycle notes. Identity/session, D-04 and D-05 headers now reflect current owner decisions and product status. |
| Key corrections | Native KEY OS employee accounts are the owner-approved first-slice model; no external IdP dependency. MFA is deferred for all roles. Login+CRM are source-mounted; logout and CSRF session restoration are not wired. D-05 explicitly lists manager-only purchase-only `lead.create`; 13 action keys are present. Named lead-read action keys remain unused by current GET handlers; PR #209 remains OPEN / DRAFT / UNMERGED. |
| Specialist route documents | Caller matrix, route-scope trace and CRM route-role matrix remain historical and unchanged while RC-0.3 is DEFERRED BY OWNER. Current-source corrections are retained in inventory §§13.1G90–G94 and negative-test inventory §20; no route-hardening implementation or permission change was made. |
| Acceptance | Static source/document review only. No tests, Actions, runtime, browser, PostgreSQL, migrations, bootstrap, backup/restore, S3, ClamAV or deployment. |
| Next action | Continue §3C deployment/configuration, backup/restore, observability and operational-support source/document clusters; preserve historical proposals and distinguish design from provisioned/verified operations. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration, bootstrap, backup/restore drill, S3, ClamAV or deployment; no PR merges/closures; no branch/ref changes or deletions. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (data lifecycle and workflow operations reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — repository-wide document/configuration inventory against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G95: attachment retention/deletion, employee account lifecycle, free-text classification and workflow runtime operations reconciled. |
| Attachments | Repository/scanner/storage source exists but attachment migrations remain deferred, routes/runtime/UI are not wired, AWS SDK dependencies/provider/ClamAV are not provisioned. Upload remains unavailable. Current delete source has a signed-contract evidence guard only; no approved general retention schedule or object-cleanup reconciler is evidenced. |
| Employee lifecycle | Login/session handling exists; provisioning, activation/reset delivery, deactivation/offboarding and revoke-all are not composed into a complete operator HTTP/UI lifecycle. Logout remains unwired. |
| Data policy | Free-text task descriptions are returned but unused by UI; interaction notes are accepted but not returned. Retention/visibility policy remains open. Do not mount dormant global search or expand fields. |
| Workflow | Worker registers only `system.noop.v1` and `calendar.meeting_reminder.v1`, plus stale attachment scan recovery. No workflow outbox dispatcher or trigger/execute handler. Scheduler only materializes due schedules. Workflow migrations remain deferred; no workflow automation release claim. |
| Updated workflow audit | `docs/architecture/KEY_OS_WORKFLOW_RUNTIME_END_TO_END_AUDIT_2026-12-11.md`; commit `3e76ede8001e548d466749310c51f60757d2e9ce`; blob `7755f686c3b859ad23f04dd425265204d4c3e854`. Re-fetched and verified. |
| Updated attachment architecture | `docs/architecture/KEY_OS_FILES_AND_ATTACHMENTS_ARCHITECTURE_2026-12-10.md`; commit `382937584c30aac6368983794199e679c9fd2bca`; blob `94c6c98b75470864ce5be91e4606602810c7d2ca`. Re-fetched and verified. |
| Updated inventory | `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1G95; commit `830546ba94d0e24ccac18e988e5aab0ee29ea456`; blob `6d9a3c1c92a86aa71e109911479cb59b1982b4e2`. Re-fetched and verified. |
| Acceptance boundary | Static source/document inspection only. No tests, Actions, worker, scheduler, queue, server, DB, migration, object storage, scanner, browser, provider or real-data operation. No source, SQL, manifest, config, PR, branch, ref, account or object changed. |
| Next action | Continue §3C with the next unreviewed security policy, data governance and access/incident-control documents; reconcile only against current-main evidence. |
| Explicitly not authorized | No test/Actions execution, runtime/browser/database/migration/backup/storage/bootstrap/deployment activity, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (audit and database security controls reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — repository-wide document/configuration inventory against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G96: audit-ledger trigger boundary, migration/runtime DB identity split, least-privilege gap, identity/session controls and secret/proxy operations gates reconciled. |
| Audit ledger | Active migration 006 blocks ordinary UPDATE/DELETE/TRUNCATE on `key_audit_events`. This is not absolute immutability; privileged owners can alter/disable triggers. Audit payload policy, reader/export authorization, monitoring, retention, backup and restore remain open. |
| DB identities | Migration runner uses a distinct `DATABASE_MIGRATION_URL` and restricted migration role at source level. HTTP server uses `DATABASE_URL`. No effective runtime grants/ownership were inspected; non-owner least-privilege role remains NOT_ACCEPTED. |
| Identity/session | Password login and opaque session handling are source-mounted. Logout, browser CSRF restoration after hard reload, revoke-all, deactivation/offboarding are not fully wired. MFA remains deferred by owner. |
| Secrets/proxy | Production secret provisioning/rotation, exact Origin/TLS, trusted proxy/header stripping, rate-limit alerting and recovery remain unverified. |
| Updated audit report | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/AUDIT_APPEND_ONLY_HARDENING_REPORT.md`; commit `855018df1433668f5cfd97338633d0d9cd3b53cf`; blob `c0236cbb6e9456423ae5e8011c9b5e264b25a05f`. Re-fetched and verified. |
| Updated inventory | `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1G96; commit `d3dd3d3db4c518a105985deded5a7bdf9c04cdfe`; blob `d21738f5bfc4d00d6541754e252a8951c16b99fb`. Re-fetched and verified. |
| Acceptance boundary | Static source/document inspection only. No roles/grants/credentials/SQL/migrations/database/tests/Actions/runtime/browser/deployment changed or accessed. No object was deleted. |
| Next action | Continue §3C with the next unreviewed security policy and production trust-boundary documents, checking current source wiring and preserving historical provenance. |
| Explicitly not authorized | No test/Actions execution, runtime/browser/database/migration/backup/storage/bootstrap/deployment activity, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (operations, infrastructure and Local Admin artifacts reconciled)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide file/document/configuration inventory against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Main SHA at start of this batch | `33e2249d7dc9314a7ac5d9c372dbd15601699ed1`. |
| Completed | Inventory §13.1G97: operations/process drafts, infrastructure/provider/recovery proposals, Local Admin manifest/README, and legacy PostgreSQL runbook/checkpoint cluster. |
| Corrections | Local Admin manifest no longer claims the catalogue route gate is missing; it now records current source routing and explicitly distinguishes login, deferred MFA, absent logout and absent CSRF restore. The old Local Admin PostgreSQL runbook is marked historical/not current execution instructions. Operations drafts and process contracts carry current product status without being promoted to approved regulation or runtime. |
| Operational boundary | Railway remains a preferred candidate only; no provider/resource is approved or provisioned. RPO ≤ 60m / RTO ≤ 4h remain untested design targets. No backup/restore, failover, alerting, readiness/liveness or supervised worker topology is accepted. Event Core health is process-only; PostgreSQL acceptance harness has stale 001–023 expectations against active 001–025 manifest and must not be run. |
| Acceptance | Static document/source inspection only. No tests, Actions, package installation, server, browser, PostgreSQL, migration, bootstrap, backup/restore, S3, ClamAV, failover or deployment. |
| Next action | Continue §3C finance, analytics, marketing and strategy document clusters. Separate owner-approved business rules, draft models, source-only calculation code, active route wiring and executed acceptance. |
| Explicitly not authorized | No tests or GitHub Actions; no package installation; no runtime, browser, database, migration, bootstrap, backup/restore, S3, ClamAV, failover or deployment; no PR merges/closures; no branch/ref changes or deletions. RC-0.3 remains DEFERRED BY OWNER. |


### Authoritative session checkpoint — 2026-12-24 (BFF and trusted-proxy boundary reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — repository-wide document/configuration inventory against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G97: reconciled Local Admin BFF route allowlist, login/logout/session restoration, MFA deferral, TCP-peer trust and shared-proxy rate-limit behavior. |
| BFF | Current proxy has 15 explicit CRM route patterns. Auth allowlist contains only `POST /api/auth/login`; older 81/85 pattern counts and MFA route allowlist statements are historical. |
| Session lifecycle | Logout is absent from Event Core HTTP, BFF and UI. CSRF token is in module memory; no session bootstrap/rehydration exists after hard reload. |
| Trust boundary | Local Admin and Event Core remain loopback-bound; BFF upstream must be loopback and exact HTTPS Origin is required. Event Core ignores forwarded headers and uses TCP peer for login client bucket. A shared proxy may collapse multiple employees into one client bucket. |
| Owner policy | MFA remains deferred for all first-slice roles. No public edge, trusted proxy propagation or public multi-user deployment is approved. |
| Updated BFF audit | `docs/security/KEY_OS_LOCAL_ADMIN_EVENT_CORE_INTEGRATION_AUDIT_2026-12-12.md`; commit `bef1d32b893a62e4566bdf4642d6c0b0c43e9723`; blob `17303ec09f69faef263c27aea3b4599d9ed2f81b`. Re-fetched and verified. |
| Updated inventory | `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1G97; commit `061abc57514b2a4402bc0274485f52d570262a6c`; blob `5bf2a3d268d3c8d0c7381693298ad6a1c101714f`. Re-fetched and verified. |
| Acceptance boundary | Static source/document inspection only. No HTTP, browser, proxy, network, database, test, Actions or deployment run. No source/config/secret/route/permission/PR/branch/ref changed. |
| Next action | Continue §3C with the next unreviewed security policy and data-governance documents; preserve owner decisions and historical provenance. |
| Explicitly not authorized | No test/Actions execution, runtime/browser/database/migration/backup/storage/bootstrap/deployment activity, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (identity, retention and workflow operations reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — repository-wide document/configuration inventory against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G95: identity/session lifecycle, audit/privacy retention, attachment deletion/storage boundaries, workflow outbox/worker and migration-runner status reconciled against current-main specialist documents and source references. |
| Identity | Login source is mounted. Logout handler is isolated and not wired through runtime, HTTP, BFF or UI. CSRF/session restore is not rehydrated after reload. Repository-level password-reset/deactivation/session-revocation methods do not establish an accepted employee lifecycle HTTP flow. |
| Data retention | Append-only audit integrity exists, but approved audit retention/read/export policy, general record retention, legal hold, purge/archive and complete erasure procedures remain unestablished. |
| Attachments | Source exists but runtime/HTTP/UI and active migrations are absent; AWS SDK, private storage and clamd provisioning are not ready. Uploads remain unavailable. Soft-delete/evidence guard in dormant source is not a general retention regime; cleanup reconciliation remains open. |
| Workflow | Selected transactional outbox producers exist; no dispatcher calls `enqueuePending()`. Worker has only noop and calendar reminder handlers; no trigger-dispatch or workflow-execute handlers. Generic workflow execution remains NOT_OPERATIONAL / NOT_ACCEPTED. |
| Migration correction | Manifest-backed migration runner source exists; AP-01 remains blocked and no DB migration or acceptance was executed. |
| Updated capability register | `docs/architecture/KEY_OS_MASTER_CAPABILITY_REGISTER_2026-12-12.md`; commit `c7010c9e54a19f2aaaab4fe1484f7aaff2dc1a35`; blob `17228720eb69d893cc72f0b92c67ec02dd7dec8a`. Re-fetched and verified. |
| Updated inventory | `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1G95; commit `d81eaa995817c418183092fe53c53c8057b3620f`; blob `7054118f550e71831ab0d31c68cdb57e85eab507`. Re-fetched and verified. |
| Acceptance boundary | Static documentation/source-reference review only. No tests, Actions, runtime, browser, PostgreSQL, migration, worker, scheduler, S3, ClamAV, backup/restore or deployment. No source, SQL, manifest, dependency, config, workflow, PR, branch, ref, credential, storage provider, object or employee account changed. |
| Next action | Continue §3C through remaining data governance, audit-read access, configuration/secret lifecycle and workflow/scheduler deployment contracts. |
| Explicitly not authorized | No test/Actions execution, runtime/browser/database/migration/backup/storage/bootstrap/deployment activity, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (authentication and secret lifecycle reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — repository-wide document/configuration inventory against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G96: corrected historical authentication baseline statements and reconciled current login/session wiring, employee lifecycle, rate-limit configuration and production secret-management gaps. |
| Authentication | Password login is source-mounted. Logout, browser session/CSRF restore, admin revoke-all and offboarding HTTP flow are not wired. Repository-level reset/deactivation/revocation primitives do not establish end-to-end employee administration. MFA remains deferred for every first-slice role. |
| Secrets | Runtime validates explicit Origin, Argon2id, HMAC/rate-limit, session lifetime and body-size configuration. Local .env samples are not production secrets. No production secret manager, rotation cadence, version overlap, emergency revoke/recovery procedure or named owner is approved. |
| Rate limiting | HMAC bucket primitives are source-present; thresholds, trusted public client-key topology, HMAC key lifecycle, cleanup ownership and alert routing remain open. |
| Updated baseline | `docs/architecture/KEY_OS_CURRENT_IMPLEMENTATION_BASELINE_2026-12-11.md` §39; commit `9a8a01292f6f5160b3613d6d8520eb7bd0974cfa`; blob `a964b01011b3deac13b01106feb63d3418cedb0d`. Re-fetched and verified. |
| Updated inventory | `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1G96; commit `4c2257e0296d7941423d5a565e732a5157936f15`; blob `e73323cedfafe892fc8c5289912aa80cdf1f56d6`. Re-fetched and verified. |
| Acceptance boundary | Static document/source-reference review only. No tests, Actions, runtime, browser, PostgreSQL, migration, key rotation, secret provisioning, backup/restore or deployment. No source, SQL, config, sample secret, credential, session, employee, workflow, PR, branch, ref, external secret manager or deployment resource changed. |
| Next action | Continue §3C with remaining audit-log read/export controls, incident response/break-glass and operational ownership; reconcile any historical status claims before using them as current evidence. |
| Explicitly not authorized | No test/Actions execution, runtime/browser/database/migration/backup/storage/bootstrap/deployment activity, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (workflow key custody and retention controls reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository document/configuration inventory against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G96: workflow trigger/outbox, execution/signing-key custody, receipt retention and operational ownership contracts reconciled. |
| Outbox | Five registered producer paths are source-wired. `enqueuePending()` has no active runtime caller. Trigger-dispatch and workflow-execute worker handlers are both absent. |
| Signing keys | Event Core verification boundary uses public keys and immutable key versions; private key custody belongs to a dedicated signing service/KMS. No live KMS/signer/provider integration, key catalogue administration, rotation/revocation operations or compromise recovery is accepted. |
| Retention | Outbox and evidence receipt DELETE/TRUNCATE are blocked; approved retention duration, legal hold, archival/export, purge schedule and cleanup runbook remain owner decisions. |
| Updated workflow execution contract | Commit `5eb6f0d4ba903b993c97274c8b07ff0c9e3e33c0`; blob `774fca9c28eda285de3ed37983bd27a13cf4c919`. Re-fetched and verified. |
| Updated outbox contract | Commit `8597be86f1737eec547d640ec8ce3d978fe78b0c`; blob `383f4c777a7983281a104c58d4468a35fc816b38`. Re-fetched and verified. |
| Updated inventory | `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1G96; commit `afdb589b5f548458e770217719e0f3f3d3c3cc30`; blob `4dd37755d4f7d55ac6f7b4f50d4feb88aeaa1d38`. Re-fetched and verified. |
| Acceptance boundary | Static document/source-reference review only. No tests, Actions, runtime, browser, PostgreSQL, migration, worker, scheduler, KMS, signing service, provider, backup/restore or deployment. No source, SQL, manifest, dependency, key, credential, queue/database record, PR, branch, ref or provider resource changed. |
| Next action | Continue §3C with the remaining operational ownership, access review, audit-read controls and data lifecycle policies; reconcile the remaining historical documents without starting RC-0.3. |
| Explicitly not authorized | No test/Actions execution, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/deployment activity, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (finance and analytics source availability reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G98: reconciled finance source/API maps, finance journal draft, commission-recognition policy, management analytics/KPI framework, marketing attribution design and FIN capability rows. |
| Finance | Finance repositories/read model and schema primitives exist, but current first-slice runtime does not compose them; CRM HTTP and Local Admin BFF expose no finance routes. Finance/journal API claims in historical branch documents are not current-main availability. |
| Commission | Recognition-event matrix, agent-month close, cross-month receipt tiers, guarantee allocation and own-client evidence remain owner-review decisions. No statutory accounting, final accrued commission, agent debt or automatic withholding is authorized. |
| Marketing / analytics | Campaign/spend/analytics and sales/KPI modules remain source-only/partial and not mounted. No accepted campaign → lead → reconciled receipt → ROMI path, manager scorecard or agent ranking. |
| CFO Cockpit | Separate isolated root application/kernel, not connected to Event Core Finance ledger or current live CRM data. |
| Updated finance source map | Commit `6e1586d8aef00c0002ca4638641b9cf6b748f555`; blob `e56d3db9df659b9fdf36e58fc8928926a80cc4fc`. Re-fetched and verified. |
| Updated finance journal contract | Commit `ea6afc49baee778631e58791fbe4b75691a5bb65`; blob `a0c4eb4c10be57eddded2b43c3feb3e2fdf7b29a`. Re-fetched and verified. |
| Updated analytics framework | Commit `a3cb0c51a0b8a71b89b38fedfb15b5554edac5c2`; blob `3b8a980804afbe8b492a7def5ec18356b1270bfc`. Re-fetched and verified. |
| Updated marketing attribution draft | Commit `a373d259fc78ca0f42cf79b04c643b67f0408da5`; blob `071a2f3e3453689794b6bc99232c141f32e8b085`. Re-fetched and verified. |
| Updated capability register | Commit `257a782e7744413f1815d420357a1f9ad280bed6`; blob `d94a36c2b13a3bc2437fe7e7ba0a027211dd37c7`. Re-fetched and verified. |
| Updated inventory | `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1G98; commit `59e5e37763acb4803f6a39434b9de4ea475b32fc`; blob `fc5f49b35b53dc0dc7d0a6f4fd2f7664a4bf8c84`. Re-fetched and verified. |
| Acceptance boundary | Static document/source inspection only. No tests, Actions, runtime, browser, PostgreSQL, migration, bank import, payment, reconciliation or deployment. No source, SQL, schema, finance record, credential, provider, PR, branch, ref or business policy changed. |
| Next action | Continue §3C with strategy/management reporting, sales analytics and operating-process documents; distinguish draft targets and metrics from mounted sources and owner-approved rules. |
| Explicitly not authorized | No test/Actions execution, runtime/browser/database/migration/worker/scheduler/backup/storage/bank/payment/deployment activity, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (strategy, lifecycle and management intelligence reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository document/configuration inventory and reconciliation against current main. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G99: reconciled historical readiness/roadmap authority, Agency Workflow Map, lead lifecycle contract and WP-10M management intelligence draft. |
| Lead lifecycle | Four dimensions remain distinct. Buyer purchase enquiries with developer-owned supply is the controlling first-release scope; earlier sale/seller-side wording in §17 is superseded by owner decision §18. Full qualification/loss/archive transition workflow is not mounted/accepted on current main. |
| Management intelligence | WP-10M remains a target architecture / owner-review draft. Sales/KPI/marketing/operations read models and Finance Core are not mounted as a management analytics product. No approved metric catalogue, agent ranking, compensation/disciplinary use, snapshot retention or export policy. |
| Historical readiness | Master readiness document is explicitly superseded/reference-only. Release Control remains the sole active work order; no historical roadmap or old gate sequence is reactivated. |
| Updated lead lifecycle contract | Commit 323c11574d69e72a88197c49c390d874d6038058; blob ddba278d24f498cb24023568faed39e1275c4c5d. Re-fetched and verified. |
| Updated WP-10M draft | Commit 77f07a75f7925f0dcc3108c454c31a4ce3f44000; blob 1475442ede85d3c403bed380937e3a9f737f31fd. Re-fetched and verified. |
| Updated inventory | §13.1G99; commit ff2e1f5c38cc86eec737fb45f6db0176d3ca1db7; blob ce7b814d3c11e94f5dad12266b151692d1cd90ff. Re-fetched and verified. |
| Acceptance boundary | Static document/source review only. No tests, Actions, runtime, browser, PostgreSQL, migration, worker, scheduler, export or deployment. No source, schema, query, UI, metric, permission, business policy, PR, branch, ref or data changed. |
| Next action | Continue §3C with the remaining product guardrails, working agreement, role/permission and owner decision records; reconcile stale status and scope claims without starting RC-0.3. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/export/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (audit-read and data lifecycle reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — owner-directed repository-wide inventory completion against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G100: audit-read boundary, database immutability, general retention/deletion, archive and dormant attachment lifecycle reconciled. |
| Audit ledger | Main migrations 005/006 provide `key_audit_events` and UPDATE/DELETE/TRUNCATE guards. These do not protect against privileged table-owner/superuser changes. AP-01 database role separation and deployed grant verification remain open. |
| Audit read/export | No audit reader or export route exists in the enumerated 15-pattern first-slice BFF/HTTP surface. Keep deny-by-default; no read permission is implied by write-side audit events. |
| Retention / deletion | No approved global retention schedule, legal hold, archival/export/purge procedure, deletion SLA or accountable owner is evidenced. Lead/contact archive is not implemented; history constraints are not an erasure workflow. |
| Attachments | Attachment repository/storage/scanner and related migrations remain dormant/deferred and are not exposed by current first-slice runtime/HTTP/BFF/UI. Candidate soft-delete and signed-contract evidence guard are not an active product deletion capability or general retention policy. |
| Updated inventory | `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §13.1G100; commit `00b97605d6fb6c8b0736add1678adb0d70171780`; blob `952ed590c1dd9683dece49ff58b71674277b6ac8`. Re-fetched and verified. |
| Acceptance boundary | Static document/source-map review only. No tests, Actions, runtime, browser, PostgreSQL, migration, DB-role probe, export, erasure, backup, storage, scanner or deployment. No source, SQL, manifest, config, credential, policy, PR, branch or ref changed. |
| Next action | Continue §3C with the remaining operational ownership and incident/break-glass materials, plus configuration and workflow/scheduler deployment contracts; reconcile historical status claims against current main. |
| Explicitly not authorized | No tests or GitHub Actions; no runtime, browser, database, migrations, worker/scheduler, backup/storage, bootstrap, KMS or deployment activity; no PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (product governance and role-policy records reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository document/configuration inventory and reconciliation against current main. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G101: Product Guardrails, Working Agreement, Architecture Decision Register and Role/Permission/Record-Scope draft reconciled. |
| Product governance | Product Guardrails remain current. Working Agreement remains current and mandates one active work item with Release Control as sole task-order authority. Both retained unchanged. |
| Decision register | Updated current-main and owner-decision precedence; later owner decisions supersede only the exact policy they cover. No adjacent permission/business approval inferred. Commit 74cd258faa4417fd69748056cbe6ef54eddd7968; blob b39a7cf7ab507b6010b74f940bdb5426d8ae6b78. |
| Role matrix | Updated stale 2026-10-31 claim that CRM routes are unmounted. Current source mounting does not convert the wider draft into grants; only explicit D-05 actions/scopes remain authorized. Commit 19f847669b2972b8c9b7470628b5bacda2a11582; blob 86b349cb302f4dcfa785374915ebacd63a852a6b. |
| Updated inventory | §13.1G101; commit e1c1d5ccef3612d22dfa8c0edb3039d82ae92d85; blob a9addbfbe6d0e4e0bbd301e47810a401a564f223. Re-fetched and verified. |
| Acceptance boundary | Static document review only. No tests, Actions, runtime, browser, PostgreSQL, migration, worker, scheduler, export or deployment. No source, schema, route, permission, business rule, data, PR, branch, ref or deployment resource changed. |
| Next action | Continue §3C with the remaining incident response, break-glass, operational ownership and deployment/configuration contracts; preserve the current owner restrictions and do not restart completed audits. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/export/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (finance exact-money and current UI boundary reconciled)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Main SHA at start of this batch | `55829fb907f3e126a73f4aed2ff63aa28312cf21`. |
| Completed | Inventory §13.1G102 supplements §13.1G98 with current Finance UI/API and exact-money evidence. Finance README, working-product reassessment, immutable movement policy, CFO data contract, exact-money migration plan and rebuild spec now distinguish isolated source from mounted runtime. |
| Finance boundary | Local Admin is CRM-only. CFO Cockpit is a separate localStorage prototype. Event Core finance repository/read-model and migration 012 are source-present but unmounted; no Finance HTTP/BFF route exists. Current kernel/adapters use Number; `rubMoney` is present but not integrated. |
| Exact-money gate | PostgreSQL NUMERIC strings must not be passed to the current Number-based view-model. Primitive exists; kernel/adapter integration and boundary tests remain pending. The historical workflow #48 result is not current-main acceptance. |
| Acceptance | Static source/document review only. No tests, Actions, package installation, browser, server, PostgreSQL, migration, bank import, payment, reconciliation, storage, backup/restore or deployment. |
| Next action | Continue §3C with incident response, break-glass, operational ownership, deployment/configuration and remaining analytics/marketing/strategy artifacts. Keep RC-0.3 deferred and do not implement Finance routes or payment flows. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/export/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (incident response and recovery ownership reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G102: reconciled Disaster Recovery Runbook v1, Infrastructure Design v1, runtime configuration and identity/session break-glass requirements. |
| Disaster recovery | Runbook updated to identify A/B/C as conceptual, providers/backups/restore compute/DNS as unselected, roles/on-call as unassigned, and RPO ≤60m / RTO ≤4h as proposed and untested. Finance/files/MFA checks are not current first-slice capabilities. |
| Incident / break-glass | No approved security incident procedure, emergency access/revocation process, credential compromise response, protected contact roster or post-use review was found. Break-glass remains an owner decision; no emergency privilege path is authorized. |
| Runtime / deployment | Configuration inventory remains source-derived. Production Origin/TLS/proxy, secrets/rotation, session/rate-limit values, monitoring, worker/scheduler supervision and backup/restore remain open. |
| Updated runbook | `docs/infrastructure/DISASTER_RECOVERY_RUNBOOK_V1.md`; commit `66743199bd6831b8c5f37eac45e904bc63b72019`; blob `927d9244ffffa319cb780b27f4e3e2110a2e22a1`. Re-fetched and verified. |
| Updated inventory | §13.1G102; commit 2025f8a8aec91e423f7bae3cc93c1c6e3e17815c; blob 54cf844b609738f53832ea3bfbd716676e67f5fd. |
| Acceptance boundary | Static document review only. No tests, Actions, runtime, browser, PostgreSQL, backup/restore, failover, DNS, KMS, secret rotation, worker, scheduler or deployment. No provider, operational owner, secret, credential, policy, RPO/RTO commitment, topology, source, SQL, manifest, config, route, permission, data, PR, branch, ref or deletion. |
| Next action | Continue §3C with the remaining operational ownership and workflow/scheduler deployment contracts; verify current process scripts and config references without executing processes. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/restore/storage/bootstrap/KMS/provider/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (worker/scheduler packaging reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G103: worker/scheduler entrypoints, package scripts, optional environment settings, handler coverage and operational deployment boundary reconciled. |
| Package scripts | Current Event Core `package.json` has no `start:worker` or `start:scheduler` scripts. Worker and scheduler are separate Node entrypoint files and are not launched by HTTP server. |
| Worker | Only `system.noop.v1` and `calendar.meeting_reminder.v1` handlers; attachment scan recovery is separate. No workflow trigger-dispatch or workflow-execute handler. |
| Scheduler | Materializes recurring schedules only; it is not the outbox dispatcher or workflow step runner. |
| Operations | Process supervision, health/readiness, metrics/alerting, restart policy and accountable on-call ownership remain unaccepted. No runtime process was started. |
| Updated runtime configuration contract | Commit `e72a0e2e3a3a848cf6343cdea2a3df84ae10b307`; blob `5b7764bf786f66c9c86cc520daf0dd947876d718`. Re-fetched and verified. |
| Updated background queue design | Commit `ebd3daa6ae9c9f9704132ad4b5f1bed092007578`; blob `98112e8f0d30c50352ced919fe575e1efe2fac61`. Re-fetched and verified. |
| Updated repository-wide audit register | Commit `08d1e55670c9462ec198e5443ed04167c248da3c`; blob `2a897f3ee7560bc37819e63aa72d2eaffe89cff8`. Re-fetched and verified. |
| Updated implementation catalog | Commit `dcad2363c93ccc8a17ef6dd910fba572ecb4baa5`; blob `7257f47d7e78ea3a21087a84fb46a04d277fa9db`. Re-fetched and verified. |
| Updated inventory | §13.1G103; commit `38719484e5100f46f37b8ef56d63f110d45f133c`; blob `273c139d00863a60bd94c966603a29e4d823c60b`. Re-fetched and verified. |
| Acceptance boundary | Static GitHub source/document inspection only. No tests, Actions, runtime, browser, PostgreSQL, migration, worker, scheduler, deployment or network probe. No source, package script, dependency, SQL, manifest, configuration, policy, PR, branch, ref or data changed; no object deleted. |
| Next action | Continue §3C with operational ownership, access review and observability/alert-delivery contracts; verify the accountable owner, escalation, service identity and evidence-retention boundaries without creating policy or starting processes. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (employee credential lifecycle and key-custody boundary reconciled)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Main SHA at start of this batch | `79ee14ec5fec272eb7297a0536d2b3ba48ab6f74`. |
| Completed | Inventory §13.1G104: employee credential provisioning/activation/reset, email relay, bootstrap, signing-key control plane and identity-lifecycle wiring reviewed. |
| Current identity boundary | Login and CRM are source-mounted. Provision/issue/public activation-reset modules and email adapters are source-present but not imported by active server or dispatched by HTTP; Local Admin BFF/UI has no employee panel or lifecycle endpoints. Logout/session restore/offboarding remain unwired. |
| Configuration boundary | Credential delivery would require relay URL/token/public origin and rate-limit injection; no relay is configured. These optional values are not in the active login runtime contract. Migration 014 is present in active manifest but unapplied/unaccepted. |
| Key custody / incident | Key-management document is a pure administrative contract, not KMS implementation. No approved break-glass path, incident procedure, on-call contact, KMS provider, dual-control execution or recovery evidence. |
| Updated documents | Employee-auth implementation status, native-auth decision, identity/session contract, implementation catalog, source manifest, Local Admin README/manifest and runtime configuration contract. |
| Acceptance | Static source/document review only. No tests, Actions, runtime, browser, PostgreSQL, migration, bootstrap, email, KMS, secret rotation, backup/restore or deployment. |
| Next action | Continue §3C with remaining architecture/source clusters and branch/document disposition; preserve owner-approved identity decisions without treating unmounted lifecycle modules as delivered. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/bootstrap/email/KMS/secret rotation/backup/restore/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (operational ownership and audit access reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G105: operational ownership, incident/break-glass authority, health/request correlation, audit-read boundary and database-role evidence reconciled. |
| Operational ownership | Runbook role titles exist, but no accountable service owner/on-call roster is selected in repository evidence. Names/contacts are intended for an external protected register; that register was not accessed. |
| Health / observability | `GET /health` returns static `{ok:true}`; it does not verify database or application readiness. Request IDs exist for login/MFA/CRM handler contexts; central structured logs, metrics and alert delivery are not established. |
| Audit ledger | Migrations 005/006 provide write-side append-only trigger controls only; owners/superusers can bypass them. No audit read/export route is exposed. |
| DB role separation | `key_runtime` / `key_migrator` are placeholders in the environment sample. AP-01 privilege-separation requirements are proposal-only; no effective grants or role probes were verified. |
| Access review / break-glass | No approved review cadence, accountable reviewer, revocation SLA or emergency access procedure. Remain owner-gated. |
| Updated inventory | §13.1G105; commit `03879b3eb60cd4dbffd68f5cfbbe39cffceaea74`; blob `decc0ae14dd5efbc114fddd4d370969e435793c0`. Re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No database, role/grant probe, health request, process, test, Actions, runtime, browser, migration, external operational register, secret or deployment was accessed. No source, SQL, route, permission, policy, PR, branch, ref or data changed; no object deleted. |
| Next action | Continue §3C with the remaining observability/logging, backup evidence and data-access review artifacts; distinguish source-level request IDs and static health from operational monitoring and verified access controls. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (observability and recovery evidence reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G106: logging/metrics/alerting, health/readiness, backup/export and restore/failover evidence reconciled. |
| Health | Event Core `GET /health` is static `{ok:true}`; no DB/dependency readiness check is established. |
| Observability | Request IDs and basic console/stdout/stderr process events exist; central structured logs, metrics, tracing and alert delivery are not established. |
| Backup / restore | No repository backup automation was evidenced by targeted source searches. No provider/account, independent backup domain, restore rehearsal or measured RPO/RTO is verified. DR cadence is a proposed future schedule only. |
| Ownership | Operational evidence requirements exist in the DR runbook, but named owner/on-call and protected external register remain unverified. |
| Updated inventory | §13.1G106; commit `7f584c7ccc4d31c3a029dc2acdbf1439f56da4e6`; blob `5901ba18d0a933be05b6a08d2ad51eb40cd8fbb3`. Re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No health request, process, metrics/alert endpoint, provider console, backup, restore, database, test, Actions or deployment was accessed or executed. No source, config, secret, policy, provider, PR, branch, ref or data changed; no object deleted. |
| Next action | Continue §3C with the remaining data-access, privacy and operational evidence-retention artifacts; identify which existing controls are source-level versus owner-approved policy and which require external evidence. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (field classification and authorization traceability reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G107: native field classification and authorization negative-test status/source hashes revalidated. |
| Source status | Six Event Core source blobs re-fetched; hashes match the existing specialist traces. |
| Field policy | FIELD-05 developer phone/email visibility remains unresolved; task description and interaction-note boundaries remain as documented; no masking or visibility expansion inferred. |
| Authorization | Named lead-read, contact-read, task-read and Buyer Matching read action-mapping gaps remain. Repository SQL scope predicates are present; no unscoped access is asserted. |
| Donor boundary | PR #209 remains donor-only; its field projections/action gates are not current-main implementation. |
| Updated specialist docs | Native Field Data Classification commit `cdbfabf49bc052f89cbfc4875cad295ee07ca2d9`, blob `7c6ea952bd4ed9756db15eca97bcb9cc3df538ec`; Authorization Negative-Test Inventory commit `b9815a0e358adbf391707af10ad64ba23dfd4d6a`, blob `bf146713db2b4d172b96b4dc25d734ac41b3d092`. Both re-fetched and verified. |
| Updated inventory | §13.1G107; commit `defa4f14a4bf5eb5bbeaf8b34f9d7efc456dad0f`; blob `1c25c22eb3fb3e861dc916d77735b05a5bdd6d2f`. Re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No tests, Actions, runtime, browser, PostgreSQL, migration, access probe or deployment. No source, route, permission, field projection, policy, PR, branch, ref or data changed. |
| Next action | Continue §3C with the remaining data-flow and privacy artifacts; reconcile audit metadata, free-text content and retention rules against current routes and field projections without changing owner policy. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (audit and replay data minimization reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G108: audit, replay/idempotency and property-history data flows traced. |
| CRM audit | Interaction notes/contact PII/task title/description are excluded; IDs and command metadata remain. Manual-lead audit stores contact ID and source/status. Task status and assignment audit store state/version/assignee identifiers. |
| Buyer Matching audit | Free-text notes are stripped; structured budget/payment/mortgage/move-in requirements remain in audit JSON. |
| Catalogue audit/replay | Developer update audit before/after snapshots and `key_catalog_commands.response_snapshot` can contain developer phone/email; property history stores full property row snapshots. No retention/cleanup policy is defined. |
| Updated field classification | Commit `38f511d88c40019acab2bbf5f7beaa4a640753cb`; blob `5175172c9f19f886324c99831788beaec5d9aae5`. Re-fetched and verified. |
| Updated inventory | §13.1G108; commit `424432e99edcae23e4824499e7ce1c9c48ab5b4b`; blob `0168cd32c6760ad5769698cff7f3490b7a052268`. Re-fetched and verified. |
| Acceptance boundary | Static source/SQL/document review only. No tests, Actions, runtime, database, migration, export, erasure or deployment. No source, SQL, projection, route, permission, policy, data, PR, branch or ref changed. |
| Next action | Continue §3C with the remaining privacy, data retention and export/erasure contracts; distinguish linkable identifiers and structured preference data from direct PII, and keep retention decisions owner-gated. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (cross-domain retention and erasure boundary reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G109: retention/export/erasure boundaries reconciled across CRM, audit, catalogue replay/history, workflow, attachments and security data. |
| CRM records | Broad export and client-data deletion remain denied; lead archive/erasure is not implemented. Hard-delete restrictions are not an archive workflow. |
| Audit / catalogue / workflow | Audit ledger, catalogue replay snapshots/property history and workflow outbox/evidence have distinct retention requirements; no general retention/legal-hold/purge policy is approved. |
| Attachments | Storage/schema/routes remain deferred or source-only; signed-evidence guard is not a general retention policy. |
| Export / erasure | No general CRM export, subject export, account-wide erasure or cross-store backup/object deletion workflow. Deny by default remains. |
| Owner policy | Decision Register D-09/D-10 and data-governance ownership remain open; no universal retention period inferred. |
| Updated inventory | §13.1G109; commit `54ebffbdf7fc2976927b13d92b240c94b64873df`; blob `44acfcdaf19eb3e4e1d3295064c7c2af1f5181d1`. Re-fetched and verified. |
| Acceptance boundary | Static document/source review only. No tests, Actions, runtime, database, migration, export, erasure, backup, storage, provider or production data accessed. No source, schema, policy, route, permission, credential, PR, branch, ref or data changed; no object deleted. |
| Next action | Continue §3C with the remaining document/configuration inventory and reconcile stale operational/security status claims, preserving the existing deny-by-default policy and owner gates. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (repository status and historical release labels reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G110: repository visibility/product status, migration manifest count and Event Core startup-banner wording reconciled across five reference documents. |
| Current status | Repository `PUBLIC`; product `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |
| Migration manifest | Active list is 001–025, blob `9656df2ba9514deec38ba4bfa5d6ba17945ec453`; 001–023 references are historical. |
| Startup banner | Current server blob `92da6c7c5535bd75a90c0d3ae30365bcc936d84a` does not print `INTERNAL_ONLY`; old notes claiming so are corrected. |
| Updated documents | Repository Status; Files and Attachments Architecture; Donor Implementation Master Roadmap; Route/Role/UI Wiring Matrix; Master Readiness and Implementation Control. All five were re-fetched and verified. |
| Updated inventory | §13.1G110; commit `ff8237635b5cf33e8e301b36e09273e125614271`; blob `1c5007dd212f95fee8b1ddfa27e63090ac576786`. Re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No tests, Actions, runtime, browser, database, migration, deployment or real-data access. No source, schema, manifest, route, permission, business rule, data, PR, branch or ref changed. |
| Next action | Continue §3C with the remaining repository document/configuration inventory; prioritize files that still make current-main claims about product wiring, migration state, runtime acceptance or owner policy. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (root guidance and security status precedence reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G111: root README/AGENTS and specialist security-status precedence checked. |
| Root guidance | README and AGENTS correctly identify `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`, Release Control as sole work-order authority, and source/runtime/acceptance distinctions. |
| Identity / AP-01 | Identity/session contract already has current product status; AP-01 current-main reconciliation correctly states manifest 001–025, runner source present, no migration applied/accepted, AP-01 blocked. |
| Updated specialist docs | Role/Permission/Record-Scope Matrix commit `f2d23d868a9fa7641bbe4465c9ecd2ac3288e2ae`, blob `133024b908480d3b338c8760d83bce2659ae29e7`; Relational Integrity Review commit `dff3fe25a8e985ad68944a6e3ec972b7b0ebd3f1`, blob `0fd58823069010a22e98d2d7574f8312ac7a38d1`. Both re-fetched and verified. |
| Updated inventory | §13.1G111; commit `07bdcae081896d8316dfd5748dc64c9efbc40cc8`; blob `6e69dd6cc80d652ea04130e036ed15f0a591e7a6`. Re-fetched and verified. |
| Acceptance boundary | Static document/source read-back only. No tests, Actions, runtime, browser, database, migration or deployment. No source, schema, SQL, manifest, permission, role, policy, route, test, PR, branch, ref or data changed. |
| Next action | Continue §3C with the remaining repository document/configuration inventory; prioritize current-main claims that are not already superseded by later implementation catalog or Release Control addenda. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (root documentation and source-manifest snapshot reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G112: root documentation map and machine-readable Source Manifest snapshot boundary reviewed. |
| Root guidance | README, AGENTS, INDEX, Project Context Passport, Working Agreement and Product Guardrails are aligned on current status, Release Control authority and source/runtime/acceptance distinctions. |
| Source Manifest | JSON remains a dated snapshot: audited commit `29241533427ff03d88a3906ab22f3d7b5ca5c465`, 917 tracked files / 252 docs files at that snapshot. It is not regenerated by later docs-only commits. |
| Updated root docs | README commit `a02adba940d72bac9964ed92515d52e8436829da`, blob `4b000a10582873d52f754469339a3d878c53634d`; INDEX commit `a96fb502541185a801b1ef987b42d569d5331546`, blob `3abfcb8b84cc7de9b868cee9290e82d73af5a23c`. Both re-fetched and verified. |
| Updated inventory | §13.1G112; commit `c3f7f88c9309969058a2fbfd1f268a839817d15e`; blob `b2997199e3d854ea013721c58f5557f91d125cab`. Re-fetched and verified. |
| Acceptance boundary | Static document review only. No tests, Actions, runtime, browser, database, migration, deployment or real-data access. No source, schema, package, route, permission, test, PR, branch, ref or data changed. |
| Next action | Continue §3C with the remaining repository document/configuration inventory; prioritize any remaining documents that still claim to be live source-of-truth, active backlog or current runtime status despite being dated snapshots. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (historical MVP integration register reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G113: historical MVP Integration Register and stale route-mounting claims reconciled. |
| Current source | Event Core `server.mjs` blob `92da6c7c5535bd75a90c0d3ae30365bcc936d84a` composes employee login and first-slice CRM handlers. Older “ingress/voice only” claims are stale against this exact source. |
| Product / acceptance | Repository PUBLIC; product PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Source composition is not runtime acceptance; tests, PostgreSQL, browser/E2E, Actions and deployment remain NOT_RUN / NOT_ACCESSED. |
| Updated register | `docs/integration/KEY_OS_MVP_INTEGRATION_REGISTER_2026-12-13.md`; blob `188f25afee9650410e6331fad8d2772eae81711a`; current-main precedence section re-fetched and verified. |
| Updated inventory | §13.1G113; commit `206ae4742780fe9de012fe60486d4f68a537013a`; blob `f63332b9288691270fcaf2262e17467044433d61`; re-fetched and verified. |
| Acceptance boundary | Documentation/source read-back only. No source, SQL, manifest, config, route, permission, migration, test, PR, branch, ref or data changed. No tests, Actions, runtime, browser, database, migration or deployment was run. |
| Next action | Continue §3C with the next unreconciled historical integration/readiness documents; prioritize explicit conflicts with current Implementation Catalog, Source Manifest and exact current source over generic old status wording. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (historical user-scenario booking rule reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G114: historical User Scenario Readiness Audit corrected for owner booking boundary, current source wiring and current product status. |
| Booking boundary | Developer owns availability/reservation confirmation. KEY OS records developer-confirmed booking evidence; no reservation, hold, lock, release or inventory side effect. |
| Current source boundary | Event Core login/first-slice CRM handlers are source-mounted. Calendar/showing, booking/deal lifecycle, attachments, Finance and generic workflow remain unmounted/source-only/deferred; full buyer-to-commission journey is not accepted. |
| Updated historical audit | docs/audits/KEY_OS_USER_SCENARIO_READINESS_AUDIT_2026-12-11.md; commit `f4f8fd5be1112a128015e3e827a8f7423a23d7e0`; blob `764ea9750c7ecfe8659a5e4f10bc9dba23f9470a`. Re-fetched and verified. |
| Updated inventory | §13.1G114; commit `e2990b3600d033a9348dca16062034eadc46c0b0`; blob `ce6e9ec63a9e17a1f4255f62a97f173d9e4ed4da`. Re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No tests, Actions, runtime, browser, PostgreSQL, migration, booking, reservation, inventory operation, production data or deployment. No source, schema, policy, route, permission, PR, branch, ref or data changed. |
| Next action | Continue §3C with the next historical integration/readiness document that contains current-main or owner-policy claims; do not treat historical recommendations as active tasks. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (buyer-to-commission AP-01 status precedence reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G115: buyer-to-commission acceptance plan's stale migration-runner/registry blocker corrected against current source. |
| Current migration source | Manifest 001–025, blob `9656df2ba9514deec38ba4bfa5d6ba17945ec453`; runner blob `5047cf5c413094a6c487e6f6573d59c265fee8e5`; package blob `d407ca49e56e169a0174d76f748d4348edbcf04f`. |
| AP-01 | Runner and main registry are present; former absence/020 collision wording is stale. AP-01 remains NOT ACCEPTED pending target ledger/checksum reconciliation, dependency/owner decisions, effective DB-role/grant verification and separately authorized PostgreSQL 16 fresh/upgrade acceptance. Migration application state UNKNOWN / NOT VERIFIED. |
| Updated acceptance plan | `docs/audits/KEY_OS_BUYER_TO_COMMISSION_ACCEPTANCE_EXECUTION_PLAN_2026-12-13.md`; commit `3094a336f96002e729a542f9f29812f990a4c2d5`; re-fetched and verified. |
| Updated inventory | §13.1G115; commit `69529fc6fa92932e717e53a18e8b4b2033e5ec9e`; blob `1a28a1bdca07766af43a54aff637bc9003e72f58`. Re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No database ledger/grants, tests, Actions, runtime, browser, migration, bootstrap or deployment. No source, SQL, manifest, config, policy, route, permission, PR, branch, ref or data changed; no deletion. |
| Next action | Continue §3C with the next unreconciled finance/commercial policy and implementation documents, comparing Finance source presence and wiring against the actual Event Core composition and preserving the distinction between expected commission, receivables, cash receipt and payout. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (PR #145/#151 historical reconciliation corrected for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G116: PR #145/#151 technical reconciliation and preservation register corrected against live PR status and merge ancestry. |
| PR #145 | CLOSED / MERGED to its feature base at `6942d8a799cf8239c103b4f951b240ebb8510f81`; later carried into main through #170 merge `8e0378f2fd2e69969d521d8608109c8f33f4ebe2`. |
| PR #151 | CLOSED / UNMERGED; 717 commits / 141 changed paths; head is an ancestor of main through #160 octopus merge `b6681b8cfafb1d1744c2ad120d2dc7727b3cf848`; selected content only was retained/evolved/deferred. |
| Updated historical documents | Technical Reconciliation blob `da2ebaa7b37a04a57b404e5e18927a608dc84177`; Preservation & Integration Register blob `2de1962b23f74af4ec929a7684edc762628f6ae9`. Both re-fetched and verified. |
| Updated inventory | §13.1G116; commit `6802984026e86205b19a7dcce838d39a7a951da6`; blob `78f6b6554db8dfa276ea5d0fede551624dc9b7f0`. Re-fetched and verified. |
| Acceptance boundary | Live PR metadata and static document/ancestry read-back only. No PR action, branch/ref change, source, SQL, migration, test, Actions, runtime, browser, database or deployment. No object deleted. |
| Next action | Continue §3C with finance/commercial policy and implementation documents; compare Finance source presence and wiring against actual Event Core composition, preserving the distinctions between expected commission, receivables, cash receipt and payout. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (Finance architecture and compensation wiring reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G117: Finance architecture, API contracts, CFO data contract and agent compensation policy reconciled against current source wiring. |
| Finance Core | Migration 012/repository/read-model primitives exist; current first-slice runtime does not compose them and CRM HTTP has no Finance routes. |
| Local Admin / CFO | Current BFF, Local Admin server and app.js expose no Finance workspace. Root CFO Cockpit remains isolated and not ledger-connected. |
| Exact money | CFO data contract identifies Number-based kernel/adapters; isolated decimal-string primitive is not wired. Do not connect PostgreSQL NUMERIC values to this path. |
| Compensation | Owner-approved policy only; legal/contract review and open refund/direct-deduction questions remain. No operational agent payout workflow. |
| Updated architecture plan | `docs/architecture/KEY_OS_UNIFIED_FINANCE_DOMAIN_DECISION_AND_PLAN_2026-11-01.md`; commit `5ca5ab40ef4f655d503425407f670ddd29e4aa0c`; re-fetched and verified. |
| Updated inventory | §13.1G117; commit `c32af37a3d65068b8cf8a97ec6f75f79ef2d051d`; blob `e5355704bfde07dfcaec0001c5bc7b5b0683fe9a`. Re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No tests, Actions, database, migration, financial data, runtime, browser, bank, payment, payout or deployment. No source, schema, route, permission, UI, ledger, policy, PR, branch, ref or data changed. |
| Next action | Continue §3C with the next unreconciled finance/operations source-of-truth artifacts, checking whether historical CFO, marketing and bank-import plans remain isolated proposals or have been superseded by later main-source corrections. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (buyer-to-commission and compensation attribution clarified for §3C)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G118: buyer-to-commission traceability and agent-compensation attribution clarification recorded. |
| Buyer-to-commission matrix | Buyer Matching source/migrations 024/025 are in main; showing #187, deal lifecycle, attachments, Finance and generic workflow remain unmounted/source-only/deferred. |
| Compensation policy | Owner-approved rates/guarantee/base/payout date unchanged. Booking means developer-confirmed booking recorded by the agency; no KEY OS inventory reservation. Contact-level exclusivity remains an owner clarification because one contact may have multiple leads/deals. |
| Updated documents | Traceability Matrix blob `21bfc07a3e1ffd6b512f9f3c3b250c30af7aeb62`; Agent Compensation Policy blob `4de681fbcdcfe055d01cfc0418c529acaca862da`. Both re-fetched and verified. |
| Updated inventory | §13.1G118; commit `89743c8890f3ee07dadf24f094e0e2d6ccb2706a`; blob `897e1a8313cee80a9d19bb6ee88d44bc63e3ba38`. Re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No tests, Actions, runtime, browser, PostgreSQL, migration, payment, finance operation or deployment. No source, schema, route, permission, rate, guarantee, deduction rule, payout date, policy or data changed. |
| Next action | Continue §3C with the next unreconciled finance/operations source-of-truth artifacts, especially historical CFO, marketing and bank-import plans, distinguishing isolated proposals from current-main wiring. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (bank import, journal and marketing draft boundaries reconciled for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G119: bank statement import, unified financial journal and marketing attribution drafts reconciled against current-main source wiring. |
| Bank import | Adapter/pipeline and pure draft-builder source only; registry SQL remains deferred `.sql.draft`; builder returns `not_persisted`. No batch/line persistence, API route, live bank connection or accepted import. |
| Finance journal | Candidate WP-0.4cb/cc endpoints are not current-main routes. Finance repository/read model are not composed into first-slice runtime; Local Admin has no Finance BFF/UI. |
| Marketing | Query-engine remains design-only; campaign/spend/analytics modules are source-only/partial and not mounted. No accepted campaign-to-receipt-to-ROMI chain. |
| Updated documents | Bank import design commit `54603a2206b0e4125d9d1ca3e91bbb35c7858637`; journal design commit `a6e4c0457f1fc6d218699c8088540d89cbaa7d70`; marketing query-engine commit `6384cce4b4348bfad26fc98d32d85a2cd910e270`. All three re-fetched and verified. |
| Updated inventory | §13.1G119; commit `87178170aaf4409e65e58e3aafa62ee98e849c65`; blob `a07fd28481433b6574d2b2432b466e9f667c2ad4`. Re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No bank/provider, storage, database, migration, tests, Actions, runtime, browser, payment, payout or deployment. No source, schema, route, UI, ledger, metric, policy, credential, PR, branch, ref or data changed. |
| Next action | Continue §3C with the remaining analytics/KPI and marketing governance documents, ensuring historical candidate route/metric claims remain distinct from current-main implementation and owner-approved metric policy. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (KPI, marketing and automation branch provenance reconciled for §3C)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G120: KPI/marketing/automation trace and Topnlab domain-workflow audit reconciled against current-main source composition. |
| KPI / marketing | Feature-branch KPI plans, marketing spend/analytics and workflow routes are historical source provenance; current main does not mount these route/UI families. |
| Source fixes / tests | KPI idempotency and marketing decimal-validation fixes remain branch provenance; tests authored but NOT_RUN. No CI/Actions or runtime acceptance. |
| Metric governance | Cohort maturity, ownership-at-event, booking/signed/completed semantics, qualification/loss reasons, KPI target governance, campaign attribution and ROMI denominator/source policy remain unresolved. No ranking, target or automated action approved. |
| Updated documents | KPI/marketing/automation trace commit `138f7a90e3fb3459fbf6ef9164385e1f9eb6796d`; Topnlab gap audit commit `449bc00116f8169726c6cfe91e930c42ce68b5bd`. Both re-fetched and verified. |
| Updated inventory | §13.1G120; commit `b09400848a0f8cccbfca606a7ee07e00fcf889e6`; blob `760c6acc20215f1411d871343c5559724494fcbb`. Re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No tests, Actions, runtime, browser, database, migration, campaign, bank, payment, financial data or deployment. No source, schema, route, BFF, UI, KPI target, scoring rule, policy, PR, branch, ref or data changed. |
| Next action | Continue §3C with the next unreconciled operational/source-of-truth artifacts. Reconcile workflow/automation and notifications documentation against the current queue, worker and scheduler entrypoints, registry and active server/BFF composition; do not infer execution from repository presence. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (Tochka registry SQL path corrected for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G121: stale Tochka statement-registry SQL path corrected in both registry design documents. |
| Exact artifact | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/deferred/pr154/drafts/080_tochka_statement_registry.sql.draft`, blob `ad481320619e880462ca84d1e8dfd032484e091c`; not a migration, outside manifest 001–025. |
| Updated docs | Persistence Contract blob `3d9355d24406bec756196bc935bbd7d53c2711ce`; Registry and Provenance Schema blob `6cfb6b73f052619cb57b69276a46aaf18600a249`. Both re-fetched and verified. |
| Updated inventory | §13.1G121; commit `9b3388ac1bb6f089bb2f9380d0572b84e28c2569`; blob `9b1af0c7e9f3884180d9b237560aedf94ff65cea`. Re-fetched and verified. |
| Acceptance boundary | Static path/source/document review only. No tests, Actions, database, migration, bank/provider, storage, runtime, scheduler, payment or deployment. No source, SQL draft, manifest, provider, credential, policy, route, PR, branch, ref or data changed. |
| Next action | Continue §3C with workflow/automation and notifications documentation, reconciling triggers, handler registry, worker/scheduler and server/BFF composition. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (workflow queue and scheduler runtime reconciled for §3C)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G122: workflow automation, outbox, execution, queue, scheduler, runtime configuration and capability-register documents reconciled. |
| Workflow automation | Producer events are source-wired; no active outbox dispatcher caller; neither `crm.workflow.trigger.dispatch.v1` nor `crm.workflow.execute.v1` is registered. |
| Scheduler / worker | Scheduler materializes recurring schedules only. Worker handles noop and meeting reminders plus separate attachment scan recovery. No workflow delay/resume or step execution. |
| Process operations | No package worker/scheduler scripts or accepted process supervisor, readiness, metrics/alerting or deployment contract. Do not start processes during inventory. |
| Workflow persistence | Execution/wake/step/effect source exists; migrations remain deferred outside active manifest 001–025; tests remain NOT_RUN. |
| Updated document | `docs/architecture/KEY_OS_WORKFLOW_AUTOMATION_ENGINE_DRAFT_2026-12-10.md`; commit `27917e7b32bb3f0504f2c2323bbdb8b9d4f67704`; re-fetched and verified. |
| Updated inventory | §13.1G122; commit `ccf5d2508576333e860f47ba395dd744d6184fb6`; blob `da3c4c459a4801f295c7dc057e90f13da123eef1`; re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No tests, Actions, worker, scheduler, queue, database, migration, browser, provider, KMS, runtime or deployment. No source, schema, route, registry, permission, PR, branch, ref or data changed. |
| Next action | Continue §3C with notification delivery and calendar reminder producer/handler evidence. Reconcile notification repository, producer contracts, delivery attempts, provider adapters and reminder handler against the current worker registry and mounted CRM routes; distinguish in-app notification persistence from actual push/email delivery. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (notification and calendar reminder boundaries reconciled for §3C)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G123: calendar reminder handler, notification repository, deferred schema, runtime composition, routes and UI reconciled. |
| Reminder handler | `calendar.meeting_reminder.v1` is registered in worker source; handler revalidates event/attendee and idempotently inserts an in-app notification row only. |
| Schema / calendar | Calendar schema 035 and reminder table 036 remain deferred outside active manifest 001–025. Calendar repository is not composed; CRM HTTP has no calendar route. |
| Notification inbox | Repository source exists but is not composed or routed; Local Admin BFF/app.js have no calendar or notification UI. No external email/push provider delivery. |
| Updated documents | Calendar MVP plan commit `69515fd031fad2f8a06b2c1e0d877eae54d24426`; implementation roadmap commit `c7139fb43734d4517e06ae0be9ec62f66d9d1390`. Both re-fetched and verified. |
| Updated inventory | §13.1G123; commit `1d492dc6bd7deb56a21bc5f166103d42fae572d7`; blob `05764b6e0d30b8632cfac79c05995446f44a30e4`; re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No tests, Actions, worker, scheduler, queue, database, migration, browser, provider, email, push or deployment. No source, schema, route, BFF, UI, policy, PR, branch, ref or data changed. |
| Next action | Continue §3C with CRM notifications and operational reminders: inspect notification read repository query composition, event/task reminder producers, current HTTP action mounts and candidate migration chain; reconcile stale security/caller-matrix claims that notification repository is runtime-injected. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (notification route and repository composition corrected for §3C)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G124: notification repository injection, HTTP/BFF/UI availability and branch-era route matrices reconciled against current main. |
| Notification repository | Source exists but current first-slice runtime does not construct/inject it; CRM HTTP has no notification GET/POST route. |
| Caller / authorization matrices | Updated to mark notification/calendar route rows as historical candidate-branch evidence, not current-main availability. Caller matrix commit `26a79e5375467fb81119e0c25b3b9f5856373ffb`; route-scope trace commit `fec38d9cbf5486e7b00d0b478f4f01dd4f122272`. Both re-fetched and verified. |
| Calendar reminders | Handler registered in worker source; schema 035/036 deferred; no mounted calendar producer/API/UI. Handler only inserts in-app DB record; no external email/push delivery. |
| Updated inventory | §13.1G124; commit `4629e5a0f116c2df7f42dd66a0f96ab615209e6b`; blob `ea3c5b2454842083aa43a9ace2b951de2539e0c5`; re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No tests, Actions, worker, scheduler, queue, database, migration, browser, provider, email, push or deployment. No source, schema, route, composition, BFF, UI, permission, PR, branch, ref or data changed. |
| Next action | Continue §3C by reconciling notification producer and recipient semantics, task/assignment/reminder event paths, and migration dependency map. Identify which notification types have current producer evidence versus branch-only SQL/UI contracts; verify that no current first-slice event producer silently queues calendar reminders. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (notification inbox and reminder delivery reconciled for §3C)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G123: notification read model, calendar reminder producer/handler, queue/worker/scheduler, migration state and historical route documents reconciled. |
| Notification repository | Source derives inbox candidates and per-actor read receipts, but current first-slice runtime does not construct/inject it; CRM HTTP has no notification route; Local Admin BFF/UI have no notification caller. |
| Calendar reminder producer | Calendar repository contains queue enqueue logic but is not composed or routed. Its current constructor does not implement the previously proposed `scheduleReminders` option. |
| Reminder handler | Worker registers `calendar.meeting_reminder.v1`; handler revalidates event/version/attendee and writes an idempotent in-app reminder row only. No external email/push/SMS/messenger delivery. |
| Schema | Active manifest remains 001–025. Calendar/reminder schema is deferred; historical `036_calendar_reminder_notifications.sql` path is absent. No database readiness or migration acceptance. |
| Process operations | Worker/scheduler are separate entrypoints without accepted process supervision/readiness/metrics/alerting/deployment. Scheduler materializes recurring schedules only; it is not the notification dispatcher. |
| Updated documents | Queue design commit `ef3dbdaf817809c5adcd484c5ea8425363d50528`; caller matrix `79697acc4c3bd31e2f8d491bcd887b9e4b301347`; master capability register `01819b1a91c971a8a18a94466712218a7c88924a`; main implementation catalog `cbfff99626efd7573a9d7fcbf3c4fdac0dc39e8f`. All four re-fetched and verified. |
| Updated inventory | §13.1G123; commit `db74ac24149c4c88bdf8f28dff68247bfac3ba7b`; blob `91507ce158bde08c484c6aa044c509c7b2c35c79`; re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No tests, Actions, database, migration, worker, scheduler, browser, provider, runtime or deployment. No source, SQL, manifest, route, BFF, UI, policy, PR, branch, ref or data changed. |
| Next action | Continue §3C with the next unreconciled capability and its exact source/configuration wiring; prioritize the remaining current-main source-of-truth artifacts rather than repeating workflow/notification review. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (supplemental historical notification claims corrected for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G125: seven additional historical automation/transfer/baseline documents reconciled to the current notification/reminder boundary; core current-main disposition remains in §§13.1G123–G124. |
| Current notification status | Repository source-only/uncomposed; no CRM HTTP/BFF/UI inbox; active schema 001–025 lacks notification/calendar/workflow dependencies; reminder handler registered in source but no active calendar producer/schema; no external email/push delivery. |
| Updated documents | First Automation Minimum Scope; First Response SLA Minimum Slice; Twenty Implementation Roadmap; Twenty Feature Transfer Plan; Current Implementation Baseline; Donor-to-Implementation Register; Workflow Runtime End-to-End Audit. All seven re-fetched and verified. |
| Updated inventory | §13.1G125; commit `024303ae1e527a6918f92804eaad181275f9ee30`; blob `eea312aa05cfa2301a3fd7c9432604ce9686c1b6`. Re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No tests, Actions, worker, scheduler, database, migration, browser, provider, email, push, runtime or deployment. No source, schema, route, BFF, UI, worker registry, permission, policy or data changed. |
| Next action | Continue §3C with the next unreconciled capability and exact current-main source/configuration wiring; do not repeat workflow/notification review. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |

### Technical supplement to G125 — workflow producer and notification chain reconciled for §3C

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G125: workflow audit-vs-outbox producer coverage, notification recipient/schema semantics and calendar reminder producer/handler chain reconciled. |
| Workflow trigger producers | Five registry event types have domain audit writes, but manual-lead, CRM interaction/task and lead-assignment repositories do not append outbox rows. Status: AUDIT_EVENT_SOURCE_PRESENT / OUTBOX_APPEND_NOT_WIRED. |
| Outbox exception | Only other source call site is unmounted `crm-showing-feedback-repository.mjs`; it requires deferred migrations 040/064. No active relay caller; worker has no trigger-dispatch or execute handler. |
| Notification projection | 14 query branches derive per-agent and manager signals. Depends on deferred 030/031/032/035/036/054; all-or-nothing Promise.all. Repository is not composed, routed or UI-wired. `markRead` is actor-scoped but lacks current-inbox membership validation. |
| Calendar reminder chain | Calendar repository enqueues 24h/1h jobs on create/update in transaction, but is not composed/routed by first slice. Worker handler validates event/attendee and inserts in-app row only; no external delivery. Schema 035/036/054/057 remains deferred (catalogue 023 active). |
| Updated documents | Workflow runtime audit, current implementation baseline, migration dependency map, main implementation catalog, master capability register, Twenty roadmap, producer coverage matrix, dispatch draft and this inventory/RC checkpoint updated with current-main precedence. |
| Updated inventory | §13.1G125; commit and blob recorded after sequential updates and read-back. |
| Acceptance boundary | Static source/document review only. No tests, Actions, worker, scheduler, queue, database, migration, browser, provider, runtime or deployment. No source, SQL, manifest, route, BFF, UI, policy, PR, branch, ref or data changed. |
| Next action | Continue §3C with the next unreconciled current-main capability and source/configuration wiring; do not repeat workflow/notification review. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (attachment subsystem and storage runtime reconciled for §3C)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G126: attachment repository, storage/scanner source, worker recovery, dependencies, migrations, UI/BFF and retention boundaries reconciled. |
| Attachment availability | Repository/storage/validator/scanner source exists, but Event Core runtime/HTTP, Local Admin BFF/UI and attachment schema are not wired. Upload/download remain unavailable. |
| Schema/dependencies | Migrations 034/056/058/059/060 remain deferred outside 001–025. AWS SDK packages are absent from package.json and package-lock. No private S3 or clamd provider provisioned. |
| Worker recovery | Separate periodic recovery checks table existence and skips safely if absent; it only resets stale scan claims to quarantined and does not scan/promote. |
| Retention | No approved general retention/legal-hold/export/erasure schedule or active cleanup/reconciliation worker. |
| Updated document | ClamAV guide commit `74d4a6a052436f1e75eea79b44c621a048b1d922`; re-fetched and verified. |
| Updated inventory | §13.1G126; commit `7288b29ecb9264292b17a72852009898fca8cf0a`; blob `0b221a120f54659b0c30a22b6c4b2201130a1654`; re-fetched and verified. |
| Integrity note | Inventory contains duplicate §13.1G123 heading; §13.1G124 is present before the later duplicate; §13.1G125 is assigned to supplemental notification corrections. Existing entries preserved; G126 uses next unoccupied identifier. Heading normalization remains pending. |
| Acceptance boundary | Static source/document review only. No tests, Actions, package installation, worker, scheduler, database, migration, S3, ClamAV, browser, upload/download or deployment. No source, dependency, lockfile, schema, route, UI, provider, object, PR, branch, ref or data changed. |
| Next action | Continue §3C with the import/export and data portability surface. Reconcile current-main export/import source, authorization, privacy/retention constraints and any dormant donor contracts; distinguish absent general-purpose platform from any narrow existing download/export endpoints. |
| Explicitly not authorized | No tests/Actions, package installation, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |

### Authoritative session checkpoint — 2026-12-24 (import/export and data portability reconciled for §3C)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G127: current Event Core/Local Admin import/export surface, narrow attachment download primitive, infrastructure portability design, privacy/authorization and legacy external-consumer boundaries reconciled. |
| General import/export | No CSV/XLSX importer, exporter, export job, generated-file route or data portability UI/API in current first-slice CRM HTTP, Local Admin BFF or authenticated UI. OPS-05 = MISSING / NOT_IMPLEMENTED / NOT_AUTHORIZED. |
| Narrow download primitive | Attachment repository `createDownload` exists as source only; not composed/routed, no BFF allowlist, storage disabled by default. Not a current download endpoint or general export. |
| Infrastructure portability | PostgreSQL/S3-compatible/container/independent-copy principles are design guidance, not an implemented user-level export or verified recovery/exit drill. |
| Privacy and compatibility gates | Named source/use case, canonical external IDs, no-auto-merge duplicate review, idempotency, scoped row/field export, provenance/audit, lawful purpose and retention/deletion are prerequisites. Legacy `responsible_id` external consumers remain unresolved separately. |
| Updated documents | Master capability register `d34e0b16cd65e04f3a3b7fa2f3fcc3457a791c50`; main implementation catalog `470d0d1442f889bb07e4e90f9018d31086d75611`; Twenty feature transfer plan `3d12d34b81d3b69047b4e9d9fbd2cda814df1445`; Twenty implementation roadmap `fcf695f976884734ba721cdbc6998e308d2012a3`; full donor capability audit `748f187055364195d2f7fc715759da8eb433115d`; master donor coverage matrix `f38c6ea8424d267a70b979016e39e056f8e37098`; donor implementation roadmap `7dc5db281b45c284c5b0a48804dfe5cee89a50c7`; infrastructure design `9b34df9a446c39f29995ae51fcd9cde1b8c80251`; current implementation baseline `5e4adde555ec1bc33a7f1fd44c21bd73db9711a6`. |
| Updated inventory | §13.1G127; commit `ae2698dfff5619b61223a30736525747eb2392dc`; blob `5fdec7950d4120691729c869983879d2ab17df58`; re-fetched and marker-verified. |
| Acceptance boundary | Static source/document review only. No tests, Actions, parser, import, export, browser, server, database, migration, backup, storage, provider, recovery drill or deployment. No source, schema, route, UI, data, policy, PR, branch, ref or object changed. |
| Next action | Continue §3C with the next unreconciled capability and exact current-main source/configuration wiring; keep external `responsible_id` consumer verification separate until its evidence is available. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |

### Authoritative session checkpoint — 2026-12-24 (narrow import-helper boundaries clarified for §3C inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G128: narrow CFO JSON snapshot and Tochka statement-preparation helpers distinguished from general import/export. |
| CFO snapshot | JSON parser validates a versioned snapshot only; no persistence/upload/transmission or user file-import UI. |
| Tochka | Injected read-only transport and disabled-by-default S3 archive adapter; prepare/review pipeline sets database persistence, cash movement creation and reconciliation to false; registry planner is pure/no DB client. No live bank API or credentials verified. |
| Updated inventory | §13.1G128; commit `1a04c9e40c3e600b9350fbf757f273da4ac33b91`; blob `ed06cb0315ada9bfc8e3698a5a686de9df80d27b`. Re-fetched and verified. |
| Acceptance boundary | Static source/README review only. No tests, parser invocation, bank API, S3, storage, network, database, migration, import, export, payment, reconciliation or deployment. No code, schema, credentials, provider, data or route changed. |
| Next action | Continue §3C with the next unreconciled capability and exact current-main source/configuration wiring; keep external `responsible_id` consumer verification separate until its evidence is available. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |

### Authoritative session checkpoint — 2026-12-24 (G130: legacy assignee compatibility reconciled for §3C)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G130: legacy `responsible_id`, canonical `responsible_user_id`, migration 017, assignment runtime/HTTP/BFF and external consumer compatibility reconciled. |
| Legacy field | `responsible_id` remains in migration 001. Migration 004 preflight reads it; migration 004 one-time backfill maps only UUID-shaped values matching current users into `responsible_user_id`, preserving legacy text. No current application source read/write was found under Event Core `server/src` or Local Admin `src`. |
| Current assignment | Active migration 017 supplies assignment versions/history/receipts. Runtime, CRM HTTP GET/POST assignment route and Local Admin BFF allowlist are present. Command writes `responsible_user_id`, task assignees, history, receipt and audit; no legacy dual-write and no workflow outbox append. |
| External compatibility | Issue #45 remains OPEN. BI, reports, spreadsheets, exports, warehouse, integrations, scripts, ad-hoc SQL and operator procedures remain NOT CHECKED OUTSIDE REPOSITORY. Preserve `responsible_id` unchanged. |
| Updated documents | External consumer worksheet `f92a2441ce346dcc726d60c35c6dc825375e743a`; assignment schema reconciliation `cf711be6b646760bf599e496725915cd55cfd448`; assignment writer inventory `a6529ed8b4e789ec96004f48d602c05fd00b78fb`; CRM release-gate register `f43cc61afdc96185a686ba7f7faf2f1f11f45fec`; Repository Status `f0c49dc16081df4dd222d97cc97600230281805e`; current implementation baseline `3df26123415eb78ce78f2058721ae7b12688e93c`; main implementation catalog `8902461df81056b96e1b20751e0394161d7eb206`; assignment JSDoc-only correction `ab870aeab8f8924341c13e97db06d550b263edd8`. |
| Updated inventory | §13.1G130; commit `eefbd3f7cca553fe41e1ce43e13ae2e112e50f51`; blob `be8bf27512f93384f25d9ab970ca764a68a6c085`; re-fetched and marker-verified. |
| Acceptance boundary | Static source/document review only. No tests, Actions, PostgreSQL, migration, preflight execution, production data, issue closure, route activation, browser, runtime or deployment. No schema, policy, route behavior or data changed. |
| Next action | Continue §3C with the next unreconciled current-main capability; keep Issue #45 external verification open until actual reporting/integration/operator owners provide evidence. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |

### Authoritative session checkpoint — 2026-12-24 (G131: contact identity and intake writers reconciled for §3C)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide document/configuration inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G131: contact schema/normalization, provider ingress, manual intake, dormant contact update source, isolated contact-review spike, writer divergence and release gates reconciled. |
| Contact schema | One phone/email on `key_contacts`, global unique indexes. Active migration 007 aligns Russian 10/11-digit leading 7/8 phone key; not an approved universal normalization policy. Email app matching trims/lowercases; DB unique index lowercases stored values without trimming. |
| Provider ingress | Composed and mounted. Auto-attaches to one existing phone/email match; cross-contact match returns 409 without a durable review case. Non-empty field conflicts are copied into `raw_metadata.contactConflicts`, including PII. |
| Manual purchase intake | Composed and routed. Rejects any matching phone/email with 409 before contact/lead insertion; no provisional contact/review case. Collision behavior differs from provider ingress. |
| Other writer source | `crm-record-command-repository.mjs::updateContactDetails` is source-present but not composed/routed in current first-slice runtime; no contact PATCH route in current CRM HTTP/BFF. |
| Review spike | `spikes/contact-identity-review` has provisional contacts/contact points/all-candidate review cases and synthetic acceptance, but remains isolated; no canonical migration, backfill, writer cutover or review queue. PR #52 closed unmerged; PR #54/#55 evidence does not ship the spike. |
| Status | CRM-04 = PARTIAL / INCONSISTENT ACROSS WRITERS / NOT RELEASE ACCEPTED. Owner invariant (warning + manual review; never auto-merge or silently attach) is not consistently met. A-19–A-22 NOT RUN. |
| Updated documents | Contact identity design `bf249c16308ff1dcb54bf12160d19da7007862c9`; master capability register `af0de5b60f4dfef72eb886bc04bbef1d4104e51d`; main implementation catalog `82669897516e82352a6cdb0fdb1b936de2557c82`; buyer inquiry workflow audit `0906ca9d61850ec3b2aff4e7525e8bfe31eb2d18`; Repository Status `fe288a3ef227af2a468b8ead763504d56e5da924`. |
| Updated inventory | §13.1G131; commit `a844327e1d2ace71896fefdf05356885669c50ca`; blob `63f7009128b9b7765024ebb3a9fe741e84ec0eca`; read-back verification pending. |
| Acceptance boundary | Static source/document review only. No tests, Actions, runtime, browser, database, migration, preflight, real PII, index change, route, deployment or issue closure. No source/schema/policy/data changed. |
| Next action | Continue §3C with the next unreconciled capability and current-main source/configuration wiring; keep contact identity design/cutover blocked pending owner-approved normalizer, full writer/reader inventory, review permissions/privacy and rollback. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (voice and external form ingress reconciled for §3C)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G129 and §13.1G132: voice transcription security/privacy boundary and external form webhook/purchase intake boundary reconciled. |
| Voice | Event Core mounts optional `POST /api/voice/transcribe`; auth is service bearer or loopback-guarded trusted proxy; no Local Admin BFF/UI; audio is sent to OpenAI without handler persistence/logging; consent, provider terms, retention, CSRF/session and device acceptance remain open. D-12 stays OPEN. |
| External form ingress | `POST /webhooks/forms/:provider` uses HMAC and transaction-scoped provider/submission idempotency; `/internal/leads` returns 410. Provider contract, timestamp/replay, rate limiting, consent and E2E remain open. External normalizer omits `request_type`; leads remain NULL/unresolved. |
| Contact identity | §13.1G131 records provider/manual writer incompatibility and silent-attachment/PII duplication risks; no all-writer cutover or acceptance is authorized. |
| Updated documents | Voice catalog commit `4a98a17afa03e47419d70c4c89c59a0ea1bf7731`; D-12 decision register commit `1203fa81501b191f204d431fb0662677657bf82a`; form catalog commit `4ba32848be2d0e6cf39cb65d9a7b38352b39d31b`; Event Core README commit `94db03ef766ce60dacd915eb32ffe308c883bbe5`; End-to-End Architecture Audit commit `8a135b51f42b2a56d5d445fc2d3c51449ac9a2ef`. All re-fetched and marker-verified. |
| Updated inventory | §13.1G129 commit `13038d3acf364a32f48dd0cad09b4f68f2ec28e9`; §13.1G132 commit `0e4cb04efd621ed86381a371c2162b24e960bc1e`. Both re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No provider request, test, Actions, runtime, browser/device, secret access, network, database, migration or deployment. No source, secret, route, provider, data, policy, PR, branch or ref changed. |
| Next action | Continue §3C with the next unreconciled current-main capability; verify contact read/detail/list routes and Local Admin BFF/UI parity against the current caller matrix, without assuming repository presence equals a user-facing contact workspace. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (contact route and workspace parity reconciled for §3C)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G133: contact detail, collection/search and edit route status reconciled across Event Core, Local Admin BFF/UI and current route/caller matrices. |
| Contact detail | Event Core-only `GET /api/crm/contacts/:id`, agent-only through assigned-lead scope, minimized projection. Not exposed by Local Admin BFF; current UI embeds contact fields within agent lead detail. |
| Contact list/search | `GET /api/crm/contacts` returns 404; no collection/search workspace. |
| Contact edit | `crm-record-command-repository.updateContactDetails` remains source-only, not composed and no HTTP route. |
| Manager visibility | Manager lead projections omit contact ID/PII; no manager contact-detail route. Preserve least-privilege boundary. |
| Updated document | Main Implementation Catalog commit `111d932c007e75cad9d5bb418c8d22c716e59c43`; blob `3081dc83a2b45fb346b1766dd1a4c85477ae30cd`; re-fetched and verified. |
| Updated inventory | §13.1G133; commit `02cf0df3afe8c20ff30def1f2a11a34389f89ff7`; blob `e30f422c3db689a19d09772625f4e7a6c9721506`; re-fetched and verified. |
| Acceptance boundary | Static source/document review only. No tests, Actions, runtime, browser, database, migration or real contact data was used. No source, schema, route, BFF, UI, role policy, PR, branch, ref or data changed. |
| Next action | Continue §3C with the next unreconciled current-main capability; use the implementation catalog and source manifest to select a capability not already covered by G129–G133, G130–G132, finance, notifications, attachments or workflow reviews. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G134: metadata, saved views, record pages and object-capability registry reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G134: advanced CRM search, saved views, object/field metadata, record-page layout/widget configuration, relations and object-capability registry source presence reconciled against current-main runtime composition, HTTP routes, Local Admin BFF/UI and migration allowlist. |
| Source modules | Current main contains `crm-global-search-repository.mjs`, `crm-saved-view-repository.mjs`, `record-page-layout-repository.mjs`, `record-page-widget-config-repository.mjs`, `record-relation-repository.mjs`, `object-field-metadata-repository.mjs`, `object-relation-metadata-repository.mjs`, `object-capability-registry.mjs`, `object-capability-registry-v2.mjs` and `object-capability-client-metadata-v2.mjs`. |
| Runtime / API / UI | None of these modules is composed by `first-slice-crm-runtime.mjs`; current `crm-http.mjs` has no metadata, custom-field, saved-view, record-page, widget-config, relation-metadata or capability-metadata routes. Local Admin BFF and `app.js` have no matching allowlist, editor or record-page consumer. Repository/source presence does not establish a user-facing capability. |
| Registry disposition | V1 and V2 object-capability registries coexist. No canonical version is selected or mounted. V2's client-safe projection is a pure source helper, not an endpoint. Registry declarations do not grant role permissions, record scope or field authorization and cannot replace server-side named-action enforcement. |
| Migration / acceptance | The active migration allowlist remains 001–025; migration application state is UNKNOWN / NOT VERIFIED. These capabilities are outside Gate A acceptance scope; no acceptance checks are mapped. No tests, Actions, runtime, browser, database, migration or deployment were run. |
| Canonical records | Implementation Catalog §4.10 already records the current-main boundary. Source Manifest capability IDs `advanced_crm_search_saved_views_metadata_record_pages` and `object_capability_registry` remain `SOURCE_ONLY_NOT_MOUNTED` and `MULTIPLE_SOURCE_VERSIONS_NOT_SELECTED_OR_MOUNTED`, respectively. No catalog/manifest status upgrade is justified. |
| Updated inventory | §13.1G134; this Release Control checkpoint is the authoritative workstream record. Supporting current-main source map remains `docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md` §4.10; machine mirror remains `docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json`. |
| Disposition | KEEP source as dormant provenance; do not delete, select a registry version, wire routes/BFF/UI, activate migrations or expand permissions as part of inventory. No source, schema, route, BFF, UI, registry, permission, test, PR, branch, ref or data changed. |
| Next action | Continue §3C's remaining file-level inventory across `archive/`, `releases/`, `spikes/`, `docs/`, `.github/` and package/configuration surfaces. Reconcile exact current-main purpose, dependencies, references and provenance; do not reopen already completed G129–G134 or the finance, notification, attachment and workflow clusters. |
| Explicitly not authorized | No tests/Actions, package installation, runtime/browser/database/migration/worker/scheduler/storage/provider/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |

### Authoritative session checkpoint — 2026-12-24 (G134: generic record/relation current-main boundary reconciled for §3C)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G134: generic record browser, contact relations, relation metadata schema, current runtime/BFF/UI composition and latent contact-PII/audit blockers reconciled. G132 and G133 were already present and were not duplicated. |
| Active migration boundary | Manifest is 001–025. `023_real_estate_catalog.sql` is active. `022_object_relation_metadata.sql` and `023_record_relations.sql` remain under `sql/deferred/pr151/`; neither relation DDL file is in the active manifest. |
| Current runtime | `server.mjs` mounts `createFirstSliceCrmRuntime`. It does not compose generic record, lead-relation, record-relation, metadata, page-layout/widget or generic filter-group repositories. |
| Current routes/callers | No generic `/api/crm/records`, lead-relations, record-relations or contact-leads route in current `crm-http.mjs`; no matching Local Admin BFF pattern or verified authenticated UI caller. Contact collection remains 404. |
| Dormant policy blockers | Generic contact/relation source projections return phone/email to manager principals under active-manager-wide scope; dormant relation add/remove has no append-only audit event. Not a current exposure, but blocks activation pending owner-approved PII, scope, mutation and audit policy. |
| Updated documents | Main Implementation Catalog `f4c5bf847115885e9782b8b63f226f66ece7a1f1`; Native Field Data Classification `80cf81a4ee42afe6069d6d095bb2fcae16fc58b7`; CRM Route Role Action Matrix `2c31551c65d1b3ad2c944480599b1f2d4bb24e55`; UI/BFF/Event Core Caller Matrix `e60428ac4caa7bffa387568428b92d8978495ccf`; Repository Status `a9270d8e16383285e5a6191ccd20fadbdb19fe11`. |
| Updated inventory | §13.1G134; commit `fe112229a18f51095107a6ddec20317486945367`; blob `f08e17db194dfdd6ce48f8c573e6b50dc4ba4f1b`; read-back verification pending. |
| Acceptance boundary | Static source, active manifest and document review only. No tests/Actions, runtime, browser, PostgreSQL, migration/preflight, real contact data, route/BFF/UI/policy change or deployment. No source/schema/data/branch/ref mutation or deletion. |
| Next action | Continue §3C with the next unreconciled current-main capability; keep generic record/relation sources and deferred DDL dormant until owner policy, migration ordering, row scope, field minimization and relation audit are approved. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G135: historical archive inventory and provenance boundary reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G135: current-main archive structure, archive README, prior structure audit, repository status, known exact-duplicate dispositions and active-vs-archived CI workflow boundary reconciled. |
| Archive structure | `archive/audit-packages/` contains three preserved technical audit/acceptance ZIPs; `archive/ci-bootstrap/` contains historical workflows, patches and lockfiles; `archive/reference-materials/` contains reference ZIP/library material; `archive/skills/` contains retained skill packages; `archive/legacy-business-materials/` contains historical business, finance, strategy, CFO Cockpit and prototype artifacts. |
| Exact duplicate | `archive/reference-materials/BUG_DIAGNOSTICS.zip` was byte-identical by Git blob to `archive/skills/OPERATIONS_IMPROVEMENT_SKILL.zip`; the former path was removed in cleanup PR #188 and the retained canonical copy and former path provenance are documented in `archive/README.md`. Do not recreate the duplicate or remove the retained copy. |
| Other archive dispositions | The MOBILE_APP_DEVELOPMENT reference ZIP remains preserved without an approved duplicate disposition. The duplicate CI-bootstrap lockfile remains historical provenance and is not the active candidate lockfile. Three audit ZIPs are preserved; their internal contents were not inspected in this pass and their names/checksums are not evidence of acceptance. |
| Active workflow boundary | `archive/ci-bootstrap/workflows/` contains historical materialization/refresh workflow sources; they are not active GitHub Actions workflows. Current active workflow inventory remains separately under `.github/workflows/`; archived workflow files must not be copied back or triggered. |
| Legacy business artifacts | CFO Cockpit source and audits remain historical demo/provenance; the selected v4 JSX is copied to `apps/cfo-cockpit/` with documented source blob identity, but the copy remains a demo UI, not an approved finance system. Historical strategy/CEO/finance HTML and agency prototype files remain reference material, not active product runtime. |
| Historical audit boundary | `docs/audits/REPOSITORY_STRUCTURE_AUDIT_2026-11-01.md` is a dated structural snapshot (372 entries at that time), not current inventory. It explicitly did not unpack ZIPs or modify candidate/releases/spikes/.github. Preserve its historical conclusions only where corroborated by current README and current-main references. |
| Disposition | KEEP archive contents and provenance. No archive ZIP was extracted or rewritten; no binary blob, path, source, workflow, lockfile, release artifact, PR, branch, ref or data changed. No deletion is authorized. |
| Evidence limitation | GitHub content search plus current archive README and referenced documents establish directory roles and named dispositions, but did not return a complete 29-path recursive archive tree. Full per-file archive enumeration and binary ZIP manifest/license review remain OPEN; do not describe G135 as complete archive-byte/content audit. |
| Updated inventory | §13.1G135; this Release Control checkpoint is the authoritative workstream record. `archive/README.md` remains the canonical archive usage/provenance guide. |
| Next action | Continue §3C with `releases/internal/`: enumerate all release artifacts and checksum sidecars, map each artifact to exact source tree/commit, CI run, checksum and consuming workflow/docs, and distinguish retained historical release evidence from active distributable/current source. Then proceed to `spikes/`, `.github/`, and package/configuration surfaces. |
| Explicitly not authorized | No tests/Actions, package installation, ZIP extraction into repository, runtime/browser/database/migration/worker/scheduler/storage/provider/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |

### Authoritative session checkpoint — 2026-12-24 (G134: contact relationships and dormant linked-record PII projections reconciled for §3C)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide inventory and reconciliation against current `main`. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G134: active contact scope, manager lead/task projections, shared-contact behavior, dormant generic record/lead-relations repositories, linked PII projections and relational-integrity migration lineage reconciled. G129–G133 remain preserved as prior checkpoints. |
| Active contact route | Event Core-only `GET /api/crm/contacts/:id`; active agent only; at least one currently assigned lead; returns ID/name/phone/email/timestamps. Not in Local Admin BFF allowlist or standalone UI. Named `contact.read.via_assigned_lead` action is not called by handler. |
| Manager projections | Manager lead list/detail omit contact ID and direct contact PII. Agency-wide lead read does not grant contact detail/search or private interaction history. |
| Task projections | Agent task read includes `contact_id`/`lead_id` linkable identifiers but no contact name/phone/email; visibility remains task assignee OR current linked-lead owner. It does not grant contact/lead detail. |
| Dormant repositories | `lead-relations-scope-repository.mjs` and `crm-record-scope-repository.mjs` are not composed by first-slice runtime and have no current HTTP route. Their manager projections can expose contact PII; lead-relations additionally returns interaction notes/task descriptions. **Do not mount as-is.** |
| Relational integrity | Active migration manifest lists 009 and 020. Source chain contains composite contact/lead and interaction/contact controls; target DB application state remains UNKNOWN because no DB was queried. |
| Updated documents | Inventory §13.1G134 commit `23bcbae6969a100a0bb761be460a46498c6cf911`; Main Implementation Catalog `3e1c75ec99bb5d4941ec3a99b09c7c8a1b3de357`; Native Field Data Classification `6fa98969e3ba34823f79fa6713317d6d481f3b3d`; UI/BFF Caller Matrix `c2c671ba21adf795083969e4721da900fdc47cac`; CRM Route Role Action Matrix `bc329a11c8a3d78e3a8950e240bf5fcab23731bc`; Authorization Route Scope Trace `9f6c4bb3b1fc9caaffe922624b919b23c6112b85`; Object Capability Registry Spec `9d7b7bb4149977664577a4cea0fa2cabf0957f5e`. |
| Acceptance boundary | Static source/document review only. Contact-scope unit/PostgreSQL test source was inspected but not run. No Actions, runtime, browser, database, migration, preflight or real PII was used. No source, schema, route, role, field policy or data changed. |
| Next action | Continue §3C with the next unreconciled capability from current implementation catalog/source manifest; preserve G134's hold on generic/relationship repositories until owner policy, action mapping, field projection and complete scope acceptance exist. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G136: internal release snapshots and checksum/CI consumption reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G136: all 12 entries recorded by the current implementation catalog for `releases/internal/` reconciled as five versioned ZIP snapshots, five SHA-256 sidecars and two lockfile checksum manifests; current active workflow consumption was checked against exact file paths. |
| Versioned ZIPs | `KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED_2026-10-31.zip` (SHA-256 `e60e5b74dafb59719410e235a4e5fcd115b45adbbd049f99a6713ab3e8279414`); `KEY_OS_CANDIDATE_RELATIONAL_INTEGRITY_2026-10-31.zip` (`61e3bb1cf7ec91be525f89370e9c4054c93dff3f8d138bc9ebcfc4c3d4f9d88c`); `KEY_OS_CANDIDATE_TASK_VISIBILITY_2026-10-31.zip` (`34918c9697c4529c978b7af5e7defd2ccac7b8685d8e4e9b3e7063fa9721ef3d`); `KEY_OS_CANDIDATE_MANAGER_LEAD_READ_2026-10-31.zip` (`d71d7df821ab3c0d0078f3de4e9a4a627ac74a2cda05d5c6e218d40394723993`); `KEY_OS_CANDIDATE_CRM_AUDIT_2026-10-31.zip` (`4cda3b6a641ec95ab18217b8a55f77ae1409ee47f98c9ee1af548d98b8aba43f`). Each has its own committed `.sha256` sidecar. |
| Lockfile manifests | `KEY_OS_CANDIDATE_POSTGRES16_LOCKFILES_2026-10-31.sha256` and `KEY_OS_CANDIDATE_POSTGRES16_LOCKFILES_2026-11-01.sha256` are distinct historical manifests, not duplicates. The Event Core server lockfile hash differs between snapshots (`99b63c3d...` in 10-31 vs `5eba221a...` in 11-01); Event Core root and Local Admin hashes are unchanged. The later 11-01 manifest is the one consumed by the current source-tree workflow. |
| Active workflow consumption | `.github/workflows/key-os-source-tree-ci.yml` verifies SHA-256 and ZIP integrity for the four versioned snapshots Relational Integrity, Task Visibility, Manager Lead Read and CRM Audit. It checks all three lockfiles against the 2026-11-01 manifest. The normalized 10-31 ZIP has a sidecar but is not included in that workflow's four-snapshot verification block. |
| Current source packaging | The active workflow separately rebuilds a deterministic ZIP from the exact committed candidate source tree, checks archive integrity and uploads the ZIP plus checksum as a 30-day Actions artifact named with commit SHA and Node line. This ephemeral artifact is the current-source snapshot; it is not a new committed versioned release under `releases/internal/`. |
| Evidence / limits | Sidecar contents, blob identities and workflow references were fetched statically. The 2026-12-13 technical reconciliation records the three 2026-11-01 lockfile hashes as recomputed from exact source-branch contents and matching. No Actions run, test, ZIP extraction, independent archive re-hash, or current lockfile regeneration was performed in this pass. A checksum sidecar and authored workflow are not evidence that a fresh workflow run passed. |
| Disposition | KEEP all five versioned snapshots and all five sidecars as immutable historical provenance; KEEP both dated lockfile manifests. Do not overwrite or compare these dated ZIPs as if they were the latest candidate source. No release artifact, checksum, package lock, workflow, source, PR, branch, ref or data changed. |
| Updated inventory | §13.1G136; this Release Control checkpoint is the authoritative workstream record. `docs/architecture/REPOSITORY_STATUS.md` and `docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md` remain supporting references; their release count and historic CI descriptions must not be interpreted as current runtime/production approval. |
| Next action | Continue §3C with `spikes/`: enumerate all 36 current-main spike files, identify branch/PR provenance, source dependencies and any overlap with mounted candidate modules, and assign KEEP/UPDATE/MERGE/POSTPONE/DELETE only after checking references. |
| Explicitly not authorized | No tests/Actions, package installation, ZIP extraction, runtime/browser/database/migration/worker/scheduler/storage/provider/deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G137: isolated spike clusters and CI/runtime boundary reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G137: four current-main spike clusters identified and their README/design/package/SQL/CI boundaries reviewed: lead-assignment, contact-identity-review, first-crm-cycle-integration, and postgres-session-resolver. The catalog's 36-file count is retained as a snapshot; this pass did not obtain a complete recursive 36-path listing. |
| Lead assignment | Isolated transactional command proof with per-task handoff, row locking, idempotency receipts, append-only histories and audit. Its SQL 001_lead_assignment.sql explicitly applies only to disposable test schemas and is not a canonical migration. No Event Core runtime composition, HTTP route or Local Admin UI mount is established. PR #51 was closed unmerged; PR #55 later carried the spike source and integration evidence. |
| Contact identity review | Isolated provisional-contact/contact-point/review-case proof. Matching phone/email is a manual-review signal; no auto-merge or silent attach. Normalizers are injected and no production national/international policy is selected. Preflight is an in-memory summarizer, not a live operational scanner. No canonical migration/backfill, writer cutover, review route/UI or runtime mount. PR #52 was closed unmerged; PR #54 merged the read-only preflight additions and PR #55 merged the combined evidence/source updates. |
| First CRM cycle integration | Synthetic PostgreSQL 16 integration audit composes canonical migrations 001–009 with assignment/contact proofs and the canonical interaction writer. Its README explicitly treats the split contact-writer behavior as a confirmed gap; it does not promote the proposed repositories or change canonical source/schema/routes/archive. PR #55 merged this evidence corpus. |
| PostgreSQL session resolver | Isolated opaque-session resolver proof; README states it is not part of the normalized candidate archive or active server. It validates cookie/session resolution and active-user state, but is not login/password, issuance/rotation, logout, CSRF/Origin middleware, rate limiting, recovery/MFA or production HTTP wiring. Package metadata is an isolated spike (pg 8.16.3; Node engine >=20), not the canonical Event Core package contract. |
| CI relationship | .github/workflows/key-os-first-crm-cycle-integration.yml has path triggers and jobs for lead-assignment, contact-identity-review and first-crm-cycle-integration. .github/workflows/key-os-source-tree-ci.yml has a separate session-resolver-spike job and path trigger. These are authored workflow definitions; no workflow was run in G137 and no current acceptance result is inferred. |
| PR provenance caveat | Session-resolver PRs #19–#22 and #24 are closed unmerged, while current-main spike files and a current workflow job exist. The exact later merge/copy provenance for the final current-main session spike version remains to be mapped before any branch/source cleanup decision. |
| Cross-cluster dependency | The lead-assignment proof's proposed schema adds key_leads.assignment_version, but canonical migration chain does not. Current lead lifecycle contract documents that only the spike DDL adds that field; do not treat it as deployable schema. Contact identity spike does not resolve the current provider/manual-intake split-writer inconsistency already recorded in G131. |
| Disposition | KEEP all four spike clusters as isolated evidence/provenance; do not mount, port wholesale, activate their DDL, or delete them. No source, schema, route, BFF, UI, workflow, PR, branch, ref or data changed. |
| Updated inventory | §13.1G137; this Release Control checkpoint is the authoritative workstream record. Supporting evidence: each cluster README/DESIGN/package metadata, .github/workflows/key-os-first-crm-cycle-integration.yml, .github/workflows/key-os-source-tree-ci.yml, and the existing lead lifecycle/contact identity contracts. |
| Next action | Complete the missing file-level spike listing and resolve session-resolver provenance; then reconcile the active .github/workflows/ inventory against actual path triggers, jobs, permissions, action pins, artifact retention and historical CI claims. |
| Explicitly not authorized | No tests/Actions, package installation, migration execution, runtime/browser/database, route/UI wiring, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G138: active GitHub Actions workflow inventory and execution boundaries reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G138: all seven current-main files under .github/workflows/ fetched and their triggers, path filters, permissions, jobs, action pinning and test scopes statically reviewed. This matches the seven-workflow count in the source manifest. |
| Canonical candidate CI | key-os-source-tree-ci.yml is the broad candidate PR/push workflow plus workflow_dispatch. It has read-only contents permission, cancel-in-progress false, Node matrix 22.23.4/24/26, and five job groups expanded across the matrix (baseline, Local Admin PostgreSQL 16, Event Core PostgreSQL 16, session-resolver spike, Argon2id native runtime), yielding 15 jobs. It verifies four immutable release ZIPs/sidecars and the 2026-11-01 lockfile manifest, runs unit/build/PostgreSQL acceptance, and builds/uploads an exact-current-source ZIP artifact with 30-day retention. |
| Targeted CRM workflows | key-os-lead-assignment-spike.yml runs the isolated lead-assignment unit and disposable PostgreSQL 16 proof on spike path changes. key-os-first-crm-cycle-integration.yml runs assignment/contact proof and the combined synthetic PostgreSQL integration audit on the relevant spike and candidate SQL/source paths. Both are read-only contents workflows; the overlapping lead-assignment path is intentional scope separation (standalone proof vs integrated audit), not evidence of production wiring. |
| Local Admin workflow | local-admin-auth-ui.yml runs Local Admin syntax checks and Node tests for Local Admin candidate changes; it is a separate targeted check and does not replace the broad source-tree workflow's PostgreSQL acceptance. |
| Finance workflows | finance-repository-contract.yml runs Event Core finance repository/read-model/schema contract tests on finance-source/test and finance-contract-document changes. cfo-cockpit-finance-kernel.yml runs separate root CFO Cockpit unit tests and JSX bundle validation. The latter is not the Event Core finance ledger and does not establish a production financial runtime. |
| Legacy feature-branch workflow | event-core-unit-tests.yml is scoped to pushes on feature/key-os-phase2-won-milestone-ui plus workflow_dispatch, not a general pull_request workflow. It uses actions/checkout@v4 and actions/setup-node@v4 tags rather than full commit-SHA pins, and has cancel-in-progress true. Do not treat it as the canonical current-main CI or assume it runs for every PR. Historical docs already record failed runs with unavailable logs; test execution/root cause was not verified. |
| Supply-chain boundary | The six other current workflows use full commit-SHA pins for checkout/setup-node where inspected; the broad workflow also pins upload-artifact. The legacy feature-branch workflow is the exception. Workflow file presence and authored commands do not prove a successful current run. |
| Permissions / effects | The reviewed workflows declare contents: read. No repository write permission or deployment job was identified in the reviewed job definitions. The broad workflow uploads temporary Actions artifacts only; this is not a committed release promotion. No workflow was triggered or executed in G138. |
| Documentation reconciliation | Repository Status calling key-os-source-tree-ci.yml the only canonical CI is compatible with the existence of targeted specialist workflows, but wording must not be read as meaning there are no other active workflows. The 2026-12-11 baseline's five-workflow count is stale relative to the seven-file current inventory. |
| Disposition | KEEP all seven workflow definitions. Keep event-core-unit-tests.yml as a clearly legacy branch-scoped workflow until its branch/path purpose is explicitly retired; do not broaden or delete it in this inventory pass. No workflow, trigger, permission, action pin, secret, branch, PR, source or data changed. |
| Updated inventory | §13.1G138; this Release Control checkpoint is the authoritative workflow inventory record. Supporting current-main files are the seven workflow YAMLs under .github/workflows/. |
| Next action | Continue §3C with root/package/configuration surfaces: inventory package manifests and lockfiles, engine constraints, scripts, dependency declarations, environment examples, Docker/compose, repository metadata and public-facing descriptions; reconcile every claim to current-main source and the actual product status. |
| Explicitly not authorized | No tests/Actions, package installation, workflow dispatch, runtime/browser/database/migration, deployment, secret access, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G139: package manifests, lockfiles, environment examples and repository config reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G139: root package/configuration surfaces and the three candidate package manifests/lockfiles reviewed; runtime environment examples checked against current source-derived configuration. |
| Root package surface | No root package.json, package-lock.json, .npmrc, Dockerfile or docker-compose.yml exists at the paths checked. Root .env.example is explicitly generic (NODE_ENV, PORT, DATABASE_URL, LOG_LEVEL), not a ready-to-run configuration for either application. Root .gitignore excludes .env/.env.* and secrets/key material, while explicitly allowing .env.example. |
| Event Core UI package | apps/event-core/package.json is a preserved browser/localStorage prototype package with TypeScript 5.6.3; its lockfile root devDependency matches. It is not the canonical CRM backend package. |
| Event Core server package | server/package.json declares Node >=22, pg 8.16.3 and argon2 0.45.1; package-lock root dependencies and engine metadata match. Scripts include start, unit tests, guarded PostgreSQL acceptance, Argon2 runtime acceptance, local first-manager bootstrap and migration runner. The server package does not declare AWS SDK dependencies. |
| Local Admin package | local-admin/package.json declares Node >=22 and pg 8.16.3; package-lock root dependencies and engine metadata match. Local Admin remains loopback UI/BFF; JSON mode is synthetic demo only. |
| Optional attachment dependency gap | Current attachment-storage-runtime.mjs dynamically imports @aws-sdk/client-s3 and @aws-sdk/s3-request-presigner only when KEY_ATTACHMENT_S3_ENABLED=true, but neither dependency is declared in the current Event Core server package.json or package-lock root. S3 attachment storage therefore cannot be enabled from the current locked package set without a separately approved dependency/lockfile update. Keep S3 disabled; no provider was provisioned. This is a source/configuration gap, not an executed runtime failure. |
| Event Core environment | Its .env.example includes the 15 currently required first-slice auth configuration values plus database, migration-role, webhook, internal token, bootstrap and optional voice settings. first-slice-runtime-config.mjs confirms the 15 required auth keys. Example values are local-only; no production values or secrets are approved. MFA variables from the historical 25-variable table are not required because MFA is deferred. |
| Local Admin environment | Its .env.example is explicitly local-development-only; Event Core proxy URL and Origin must be configured together. Without both, only synthetic Local JSON demo mode is used. Node does not auto-load .env; the example documents explicit --env-file startup. |
| Documentation correction | candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/README.md was updated to remove stale claims that CRM HTTP handlers remain unmounted and that the candidate directory is INTERNAL_ONLY as a visibility label. It now distinguishes PUBLIC repository visibility from INTERNAL_PRODUCT / NOT_PRODUCTION_READY, records source-level login/CRM composition and MFA deferral, and retains the no-production-approval boundary. Commit e3091b97d99d97703e4808204644bcda857b382f; blob 1247039c0755774b0aca6d6a0317c30eb45cc35a; fetched back and verified. |
| Disposition | KEEP current package manifests/lockfiles and env examples. Do not add S3 packages, select deployment values, run bootstrap/migrations or alter package scripts as part of inventory. Root generic .env.example remains a generic template, not an app-specific setup guide. No dependency, lockfile, secret, runtime, route, workflow or data changed. |
| Verification boundary | Static GitHub file reads only. No npm install/ci, dependency resolution, tests, Actions, runtime, database, migration, bootstrap or deployment was executed. |
| Updated inventory | §13.1G139; this Release Control checkpoint is the authoritative workstream record. Supporting current-main files: root .gitignore/.env.example; candidate Event Core UI/server and Local Admin package.json/package-lock.json/.env.example; first-slice-runtime-config.mjs; attachment-storage-runtime.mjs. |
| Next action | Continue §3C with repository-wide public-facing and configuration claims: reconcile README, docs/INDEX, project context passport, product guardrails, architecture decision register, security/environment guidance and repository metadata against current Release Control and exact current-main wiring; preserve dated historical snapshots rather than rewriting chronology. |
| Explicitly not authorized | No tests/Actions, npm install/ci, package changes, secret access, bootstrap, runtime/browser/database/migration, provider provisioning, deployment, PR merge/closure, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G137: global search scope and dormant PII projection reconciled for §3C)

| Field | Current record |
|---|---|
| Active workstream | §3C — complete repository-wide inventory and reconciliation against current main. |
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G137: global-search repository, role-specific SQL, result projection, route/BFF/UI composition, source-contract test and stale route/capability claims reconciled. Inventory §13.1G136 now mirrors the previously recorded internal-release snapshot/checksum checkpoint; this was documentation synchronization, not a second archive audit. |
| Runtime boundary | crm-global-search-repository.mjs exists but is not composed by first-slice-crm-runtime.mjs; current crm-http.mjs has no /api/crm/search dispatch; Local Admin BFF has no search pattern; current app.js has no authenticated search caller. SOURCE_ONLY / NOT_MOUNTED / NOT_BFF_OR_UI_WIRED / NOT_ACCEPTED. |
| Agent SQL scope | Leads by current responsible agent; contacts through any assigned lead; tasks by task assignee OR current lead owner; interactions/deals by current lead owner. Contact results include phone/email in subtitle; interaction results include free-text notes in subtitle. |
| Manager SQL scope | agent=false removes CRM row predicates for lead/contact/task/interaction/deal branches. This would expose contact PII, tasks and interaction history outside current manager policy. Do not mount as-is. |
| Catalogue search | Developer phone/email are searched but omitted from result fields; match/no-match is a FIELD-05 discovery side channel. Project/property search is not assignment-filtered. |
| Test source | crm-global-search-interactions.test.mjs expects UI interaction-result label/navigation patterns absent from current app.js. Static source mismatch; test not run. |
| Capability register | CRM-07 corrected to SOURCE_PRESENT / NOT_MOUNTED / NOT_BFF_OR_UI_WIRED / NOT_RELEASE_ACCEPTED. Main Source Manifest already records the advanced CRM search bundle as SOURCE_ONLY_NOT_MOUNTED. |
| Updated documents | Inventory §13.1G137 commit 3f615aa4a7801c6a1889a050c583fbb91739fdd5; Main Implementation Catalog c0474f818a0d3d821f0a4a532d5ac02e9bcdf8cf; Native Field Classification 992eb5aba9d1056bcd119ea74ad1b5ece81b63bd; CRM Route Role Action Matrix bbbe68d341a177cc7d00b70c16ca4c5d2a54a86e; Authorization Route Scope Trace 395d3660d8a63b04518d7fef6dca2df5b0452568; UI/BFF Caller Matrix 7c596cfb3a5aa38e8bdc99828ac39e1b862b0473; Authorization Negative-Test Inventory 18530fe24a2f9e3f70f271532883a730d08f30a7; Master Capability Register 11c9381cd53447a2757caca496e9ca6de11dd7fb; Current Implementation Baseline d19f1ad1221c19a929c531b6b8a2da0dfde85b7a. |
| Acceptance boundary | Static source/document review only. No tests, Actions, runtime, browser, database, migration, preflight or real PII was used. No source, route, BFF, UI, role, field policy, schema or data changed. |
| Next action | Continue §3C with the next unreconciled file/capability cluster; keep global search dormant until owner-approved manager/agent policy, named read action, result-field minimization, free-text policy, FIELD-05 searchability and route/UI acceptance are complete. |
| Explicitly not authorized | No tests/Actions, runtime/browser/database/migration/worker/scheduler/backup/storage/bootstrap/KMS/export/erasure/payment/bank/payout/deployment, PR merge/closure, branch/ref changes or deletions. RC-0.3 remains DEFERRED BY OWNER. |



### Authoritative session checkpoint — 2026-12-24 (G140: public-facing project context, product guardrails and decision-register consistency reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G140: root README, docs/INDEX, AGENTS.md, WORKING_AGREEMENT.md, PROJECT_CONTEXT_PASSPORT.md, product guardrails, Манифест.md and architecture decision register reviewed for source-of-truth hierarchy, current product status, owner decisions and stale engineering directives. |
| Source-of-truth hierarchy | Root README and AGENTS direct work to Release Control as the sole active work order. WORKING_AGREEMENT confirms one active task and no parallel plans. docs/INDEX separates current control/source maps from historical snapshots. These are mutually consistent. |
| Public/product status | Root README, AGENTS, product guardrails and architecture decision register consistently distinguish PUBLIC repository visibility from INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Public source does not authorize real customer data, production migration or deployment. |
| Project context passport | Remains dated v1.0 (2026-11-01) with a technical-context addendum dated 2026-12-14. It is a business/owner context source, not a technical capability registry; its technical pointer directs readers to the current main implementation catalog and source manifest. No owner-approved business fact was changed. |
| Product guardrails | Current status and PR acceptance rules align with Release Control: distinguish source presence/wiring/test execution/acceptance; do not infer production approval; public visibility is not release approval. No correction required. |
| Architecture decision register | Individual decision states are explicitly reconciled in its 2026-12-24 addendum. D-01/D-02 and first-slice D-03/D-04/D-05 remain bounded as stated; broader adjacent permissions and D-12 remain open. No decision was inferred or upgraded. |
| Манифест.md | Its opening note correctly identifies it as strategic vision/master prompt, not a register of implemented functions. The old “first task” section remains historical product-strategy direction and does not override Release Control. Preserve it; do not restart product discovery from that section. |
| Disposition | KEEP these documents as current context/governance references. No further edit was justified in this pass; preserve dated history and owner-approved decisions. No business, product, legal, finance, architecture or permission decision changed. |
| Updated inventory | §13.1G140; this Release Control checkpoint is the authoritative workstream record. Supporting references: README.md, AGENTS.md, docs/WORKING_AGREEMENT.md, docs/INDEX.md, docs/PROJECT_CONTEXT_PASSPORT.md, docs/product/KEY_OS_PRODUCT_GUARDRAILS.md, Манифест.md and docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md. |
| Next action | Continue §3C with root repository metadata and contributor/security surfaces: inspect LICENSE, CONTRIBUTING, SECURITY, CHANGELOG, .github templates and issue forms; reconcile public contribution/security claims with the actual repository and product release boundary. |
| Explicitly not authorized | No tests/Actions, issue/PR changes, business or product decision changes, secret access, runtime/browser/database/migration, deployment, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G141: public repository metadata and contributor/security surfaces reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G141: repository metadata, root README, CONTRIBUTING, CHANGELOG, conventional LICENSE/SECURITY paths and GitHub contribution-template paths reviewed. |
| Repository metadata | GitHub metadata confirms repository `nivsuvorov-wq/Agency`, default branch `main`, visibility `public`, `archived=false`; authenticated account has admin/maintain/push permissions. Metadata response did not establish a license or security policy. |
| License | Root `LICENSE` path returns 404. No license grant or open-source license is inferred from public visibility. Do not add a license, copyright grant or reuse claim without the owner's explicit legal decision. Third-party donor code remains subject to its own license restrictions. |
| Security disclosure | Root `SECURITY.md` path returns 404; no checked `docs/security/README.md` or `SECURITY_CONTACT.md` path exists. No security-reporting contact, private vulnerability reporting setting or disclosure SLA was established by the available metadata. Do not invent an email, channel or response promise. Owner/security decision required before publishing a policy. |
| Contribution guidance | `CONTRIBUTING.md` exists and requires source-of-truth/architecture review, focused branches/PRs, synthetic data, tests for behavior changes, honest failed-check reporting and no silent release-status change. This is compatible with current working agreement. Its branch guidance is general contributor policy, not authorization to bypass Release Control. |
| PR template | `.github/pull_request_template.md` exists and includes scope, architecture, privacy/security, validation, exact commit, known gaps, guardrail result and release/decision boundary. Keep. |
| Issue templates | Conventional Markdown/YAML bug/feature templates and `config.yml` were not found at the checked `.github/ISSUE_TEMPLATE/` paths; code search for `ISSUE_TEMPLATE` returned no matching files. Because a complete recursive `.github` tree listing was not available, record as NOT FOUND AT CHECKED PATHS rather than a definitive exhaustive absence. No template added. |
| Changelog reconciliation | `CHANGELOG.md` was stale: its Unreleased list described private/internal-only setup and a 905-file intermediate snapshot despite current public visibility and 917-file snapshot. Rewritten to a dated 2026-12-24 reconciliation entry and retained prior bullets under explicitly historical notes. Commit `bd7747fe0befe67a6d5eae6386f2942f857268fc`, blob `cee44141a9f1079784a6666b111980b23152c755`; fetched back and verified. |
| Disposition | KEEP README, CONTRIBUTING and PR template. UPDATE CHANGELOG as above. BLOCK license/security-policy authoring on explicit owner/legal/security direction; do not infer terms or disclosure channels. Issue templates remain optional and uncreated pending complete tree inventory and an actual contribution need. No repository setting, permission, license, security contact, issue, PR, branch, source or data changed. |
| Verification boundary | Static GitHub metadata and file reads only. No settings mutation, issue/PR action, tests, Actions, runtime, deployment or security-reporting configuration change. |
| Updated inventory | §13.1G141; this Release Control checkpoint is the authoritative workstream record. Supporting current-main files: README.md, CONTRIBUTING.md, CHANGELOG.md, .github/pull_request_template.md; checked missing paths LICENSE, SECURITY.md and .github/ISSUE_TEMPLATE/*. |
| Next action | Continue §3C with repository metadata/configuration and remaining root/docs claims; obtain a complete recursive current-main path inventory where available, then reconcile any remaining documentation references to obsolete counts, visibility labels, workflows and release state. |
| Explicitly not authorized | No license selection, security contact/disclosure SLA, GitHub security-setting changes, issue/PR actions, tests/Actions, runtime/database/migration/deployment, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G142: historical inventory and workflow-status claims reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G142: current-main precedence and stale workflow claims in the 2026-12-14 Repository Cleanup Inventory and historical Repository Status were reconciled without rewriting dated evidence. |
| Repository Status | Its section 5 previously called key-os-source-tree-ci.yml the only active/canonical CI, which obscured six specialist/legacy workflows. Updated to distinguish the broad candidate workflow, five specialist workflows and the legacy feature-branch workflow; recorded current static permissions/action-pin scope and clarified that historical 12/12 CI evidence applies only to its exact commit, not a fresh run of the current seven-file inventory. Commit `16a56329f842b3ee46147c87493a6d6cfa80e3b9`, blob `3f055e94b831ef1a1458a1b985cf3b11afb34279`; fetched back and verified. |
| Repository Cleanup Inventory | The 2026-12-14 document's 915-file count, 196-record provenance scope, PR/branch totals and INTERNAL_ONLY wording are snapshot-specific. Added a 2026-12-24 precedence note: current repository PUBLIC, product INTERNAL_PRODUCT / NOT_PRODUCTION_READY, source-manifest snapshot 917 files; Release Control governs later PR/branch changes and Main Implementation Catalog/Source Manifest govern current source/wiring. Original snapshot boundary and evidence were preserved. Commit `512625bc5754521cabaf4e3805a3cd643f1978e0`, blob `f29bc68219139f87366f2819654b1c1b5356703d`; fetched back and verified. |
| Historical wording policy | Dated audit and branch/PR snapshots may retain `INTERNAL_ONLY`, old route-mount claims, prior counts or historical CI status when clearly tied to their original date/commit. Do not bulk-rewrite historical conclusions; add a current-main precedence note only where a reader could mistake the snapshot for current state. |
| Disposition | UPDATE the two documents as above; KEEP their historical evidence. No source, schema, workflow definition, branch, PR, issue, release artifact or data changed. No CI was run. |
| Updated inventory | §13.1G142; this Release Control checkpoint is authoritative. Supporting documents: `docs/architecture/REPOSITORY_STATUS.md` and `docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md`. |
| Next action | Continue §3C by checking remaining current-main index/manifest/capability claims against the actual source tree, especially counts, active workflow references and stale capability wording. Keep dated branch and PR evidence immutable in meaning. |
| Explicitly not authorized | No tests/Actions, source/schema/runtime changes, production operations, license/security-policy decisions, PR/issue changes, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G143: implementation catalog / source manifest snapshot provenance reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G143: Implementation Catalog and machine-readable Source Manifest compared for snapshot identity, source baseline, current-main audit references, inventory counts, capability count and verification boundaries. |
| Confirmed shared inventory | Both artifacts describe the 2026-12-24 repository snapshot as 917 tracked files / 252 docs / 559 candidate files; manifest records 29 archive, 36 spike, 12 internal release, 7 workflow and 8 `.github/` files. Application-source baseline remains `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc` and is distinct from repository inventory snapshot. |
| Provenance defect | Source Manifest `repository_inventory_snapshot` contained `de97d3dbe886909dd14b346f9709473f5d4925ef`, which GitHub returned as `No commit found`. Catalog and End-to-end Architecture Audit independently identify `61335b66846b5f31e3b340d62eecc0e7f08200ed` as the 2026-12-24 complete 917-file tree snapshot. The latter SHA was fetched successfully and its commit metadata confirmed. |
| Correction | Replaced only the invalid `repository_inventory_snapshot` value in `docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json` with the corroborated `61335b66846b5f31e3b340d62eecc0e7f08200ed`. JSON parsed after update; referenced commit fetched successfully. Commit `d5215c1dd7fd2163160785694db7387e93ed09fc`, blob `74fde05bbc80e2aa4fd08862b635f8da321a7be7`. |
| Other SHA semantics | Manifest `audited_commit` (`29241533427ff03d88a3906ab22f3d7b5ca5c465`), nested current-main reconciliation audit (`97e4b8e91ecd13a058a4f54a9223581036359200`) and application-source baseline are distinct references with distinct meanings; they were not collapsed or replaced. |
| Disposition | UPDATE the single invalid snapshot pointer. KEEP the Catalog and all other manifest metadata. No application source, capability, migration, route, permission, workflow, PR, branch, ref or data changed. No tests/Actions/runtime were run. |
| Updated inventory | §13.1G143; this Release Control checkpoint is authoritative. Supporting references: Main Implementation Catalog, Main Source Manifest, End-to-end Architecture Audit and the verified commit metadata for `61335b66846b5f31e3b340d62eecc0e7f08200ed`. |
| Next action | Continue §3C with the remaining documentation/configuration clusters; verify machine-readable manifest paths and capability statuses against source where current claims remain consequential. Do not restart the already reconciled archive/release/spike/workflow/package streams. |
| Explicitly not authorized | No tests/Actions, package installation, runtime/browser/database/migration/deployment, capability or policy changes, PR/branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G144: curated documentation index links validated against current main for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G144: all 35 relative file links in `docs/INDEX.md` resolved through current-main file reads. No broken link was found among the curated entries. |
| Navigation quality | The index correctly declares itself curated navigation, not a complete docs inventory; points to Release Control as the only active work order; separates Catalog/Manifest/acceptance evidence; and labels older master roadmaps, capability registers, branch/PR audits and dated plans as historical/subordinate. Its final note correctly distinguishes the dated Source Manifest from a live per-commit mirror. |
| Limitation | This validates the 35 authored relative file links only. It is not a full recursive docs inventory, does not verify external URLs, and does not prove that every relevant document is indexed. |
| Disposition | KEEP `docs/INDEX.md` unchanged. All 35 checked targets exist in current main. No docs/index file, source, route, permission, test, workflow, PR, branch, ref or data changed. |
| Updated inventory | §13.1G144; Release Control remains authoritative. Supporting file: `docs/INDEX.md` and the 35 current-main linked targets. |
| Next action | Continue §3C with the remaining high-impact docs clusters and manifest-to-source capability claims; prioritize current operational/security/configuration claims over historical strategy snapshots. |
| Explicitly not authorized | No tests/Actions, package installation, runtime/browser/database/migration/deployment, policy changes, PR/branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G145: root and .github directory inventories verified exhaustively for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G145: GitHub Contents API directory listings checked for repository root, `.github/`, `.github/workflows/`, `docs/`, `releases/internal/` and `spikes/`; root configuration files were fetched and reviewed. |
| Root tree | Exactly 8 root files: `.editorconfig`, `.env.example`, `.gitignore`, `AGENTS.md`, `CHANGELOG.md`, `CONTRIBUTING.md`, `README.md`, `Манифест.md`. This matches Source Manifest `root_files: 8`. No root `LICENSE`, `SECURITY.md`, package manifest, lockfile, Dockerfile or compose file exists. Nine root directories are `.github/`, `apps/`, `archive/`, `candidate/`, `docs/`, `releases/`, `spikes/`, `src/`, `tests/`. |
| Root config | `.editorconfig` enforces UTF-8/LF, final newline, spaces/2-space indentation and Markdown trailing-space exception. `.env.example` contains generic local placeholders only. `.gitignore` excludes `.env`, secrets, keys/certificates, dependencies/build outputs, local DBs, uploads/storage and logs while allowing `.env.example`/`.env.template`. No correction required. |
| GitHub directory | `.github/` has exactly `pull_request_template.md` and `workflows/`; `.github/ISSUE_TEMPLATE/` is absent (directory endpoint returned 404). `.github/workflows/` has exactly seven YAML files, matching the manifest. This resolves G141's earlier incomplete-tree caveat. |
| Other directory counts | `docs/` root contains 19 immediate entries (3 files and 16 directories; recursive count remains 252 in manifest). `releases/internal/` contains exactly 12 files (5 ZIPs, 5 SHA-256 sidecars, 2 lockfile manifests). `spikes/` contains exactly four cluster directories, matching G137's four cluster inventory; the recursive 36-file per-path listing remains open. |
| Changelog correction | Updated the 2026-12-24 changelog entry to record the exhaustive `.github/` listing and confirmed absence of `ISSUE_TEMPLATE/`. Commit `bacf5a7a8e9ad037743d0facfa3c7078a0d49447`, blob `aaf80b4881779a909f0659ffdd8eb4102fce2207`; fetched back and verified. |
| Disposition | KEEP root configuration and the PR template. No issue templates are present; do not create them without need. License and security policy remain blocked on explicit owner/legal/security direction. No file, setting, workflow, permission, issue, PR, branch, ref or data changed in the directory inventory itself. |
| Updated inventory | §13.1G145; Release Control remains authoritative. Evidence: exact current-main directory listings and fetched `.editorconfig`, `.env.example`, `.gitignore`. |
| Next action | Continue §3C with recursive per-file docs/configuration inventory and remaining capability claims. Use directory API for exact trees rather than relying solely on code search; do not treat dated snapshot counts as live. |
| Explicitly not authorized | No license/security-policy decisions, issue-template creation, tests/Actions, package installation, runtime/browser/database/migration/deployment, PR/branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G146: complete recursive current-main tree reconciled with Source Manifest for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G146: fetched GitHub's recursive Git tree for current `main`; response `truncated=false`. The recursive-tree response returned identifier `746ee3fadb748f111505a900329d2760b97f6ab5`; it was incorrectly labeled as a HEAD commit in this checkpoint. The verified tree response had `truncated=false` and 1,037 entries = 917 blobs/files + 120 directories. The identifier itself is not used as a commit SHA; current branch HEAD must be read from `git/ref/heads/main` when needed. |
| Top-level counts | 917 files total; `candidate/` 559; `docs/` 252; `archive/` 29; `spikes/` 36; `releases/internal/` 12; root `apps/` 4; root `src/` 4; root `tests/` 5; `.github/` 8; root files 8. Every checked count matches the current Source Manifest inventory. |
| Candidate counts | Event Core 465; Local Admin 74; Event Core server `src/` 130; Event Core server `tests/` 147; Event Core server `sql/` 100; Local Admin `src/` 8; Local Admin `tests/` 20. All match the manifest. |
| Docs structure | 3 direct files (`INDEX.md`, `PROJECT_CONTEXT_PASSPORT.md`, `WORKING_AGREEMENT.md`) plus 16 subdirectories. Recursive per-directory counts: academy 5; agent-profession 2; analytics 1; architecture 92; audits 44; business-plan 3; decisions 1; finance 29; infrastructure 4; integration 1; operations 10; product 1; releases 2; research 25; security 20; strategy 9. Sum = 252. |
| GitHub structure | `.github/` 8 files exactly: one PR template plus seven workflow YAMLs. No issue-template directory. Matches G145 and manifest. |
| Snapshot provenance | Current HEAD `746ee3f...` is later than the manifest's historical `repository_inventory_snapshot` `61335b...`; current tree counts remain identical. Keep `61335b...` as the explicitly dated inventory snapshot and use `746ee3f...` as the current tree read. The Source Manifest is a dated snapshot, not an automatically refreshed mirror. |
| Disposition | KEEP Source Manifest counts; no count mismatch found. The earlier invalid `de97...` pointer was corrected in G143. No file, source, schema, workflow, branch, ref, PR, issue or data changed during this read-only tree check. |
| Updated inventory | §13.1G146; Release Control remains authoritative. Evidence: complete current-main recursive tree response, `truncated=false`, SHA `746ee3f...`, plus the fetched Source Manifest and Catalog. |
| Next action | Continue §3C with semantic review of the remaining `docs/architecture/` and `docs/audits/` clusters against current-main source; prioritize docs whose top-level status/claims may still be read as current rather than historical. |
| Explicitly not authorized | No tests/Actions, package installation, runtime/browser/database/migration/deployment, license/security-policy decisions, PR/issue changes, branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G147: architecture policy/lifecycle draft provenance reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G147: seven high-impact architecture policy/lifecycle documents reviewed for owner-decision status, branch provenance, current-main wiring claims and obsolete release labels. |
| Historical decision register | `KEY_OS_CANONICAL_BACKEND_DECISION_REGISTER_DRAFT_v0.1.md` is explicitly marked HISTORICAL PROPOSAL and records D-01 as owner-decided in its body; later sections contain pre-current-main auth/route claims. Keep as decision/provenance history, subordinate to current Decision Register and Release Control. Do not revive its old options or stale route statements. |
| Role/scope draft | `KEY_OS_ROLE_PERMISSION_RECORD_SCOPE_MATRIX_DRAFT_v0.1.md` remains DRAFT / NOT APPROVED. Its 2026-12-24 addenda already distinguish current product status and the narrow direct-contact route from unmounted generic-record policy. Keep as a future generic-record policy model; no new grants implied. |
| Task-recipient drafts | `KEY_OS_TASK_RECIPIENT_ELIGIBILITY_DECISION_DRAFT_2026-10-31.md` and `KEY_OS_TASK_RECIPIENT_ELIGIBILITY_DRAFT_2026-10-31.md` overlap but are not byte-identical and present different option sets (three vs four). Both preserve owner-approved task visibility/handoff invariants while leaving recipient-role policy unresolved in their text. No evidence supports merging or deleting either; keep both as historical decision proposals until Issue #48 / current Release Control resolves their status. |
| Lead lifecycle branch contract | `KEY_OS_LEAD_LIFECYCLE_COMMAND_CONTRACT_2026-12-11.md` is explicitly pinned to feature branch `feature/key-os-phase2-won-milestone-ui`; it includes branch-specific schema/route statements and later corrections. Keep as branch provenance, not current-main implementation authority. |
| Lead lifecycle current contract | `KEY_OS_LEAD_LIFECYCLE_CONTRACT_DRAFT_2026-12-13.md` contains owner-approved four-dimension semantics and a 2026-12-24 current-main scope/wiring reconciliation, but its header still called the release boundary INTERNAL_ONLY. Updated the header to `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY` and clarified the older label is historical; no lifecycle implementation or release authorization was added. Commit `4dcfc31c7e3aa4468f2b515eb1720f404a9fcc82`, blob `a888042e9767ab357346a992bb6eb4021fdfbb14`; fetched back and verified. |
| CRM permission/sales workflow contract | `KEY_OS_CRM_PERMISSION_AND_SALES_WORKFLOW_INTEGRATION_CONTRACT_DRAFT_2026-12-13.md` is explicitly a static audit of feature branch `feature/key-os-phase2-won-milestone-ui`, not current main. Keep as branch-specific provenance; do not use its route matrix or its final INTERNAL_ONLY line as current-main status. |
| Disposition | UPDATE only the current-main lead lifecycle contract status header. KEEP the other six documents with their explicit draft/historical/branch scope. No policy, role, recipient, route, lifecycle transition, schema, source, permission or runtime behavior changed. No tests/Actions/DB/browser/deployment run. |
| Updated inventory | §13.1G147; Release Control remains authoritative. Supporting paths are the seven architecture documents reviewed in this checkpoint. |
| Next action | Continue §3C with the remaining architecture and audit documents; compare current-main contracts with the live Decision Register and source, and preserve branch-only snapshots as provenance rather than deleting them. |
| Explicitly not authorized | No policy/permission/recipient decisions, source/schema/routes, tests/Actions, runtime/database/migration/deployment, PR/branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G148: Buyer Matching, catalogue and adjacent workflow audit provenance reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G148: six Buyer Matching/catalogue/calendar/booking architecture audits and contracts reviewed for branch provenance, stale implementation claims and current-main addenda. |
| Buyer Matching V2 | `KEY_OS_BUYER_MATCHING_V2_CONTRACT_2026-12-11.md` explicitly separates its 2026-12-11 feature-branch appendices from current main. Its current-main reconciliation correctly records source/runtime composition, active migrations 024/025, unrun tests/PG/browser acceptance, open Draft PR #192 and corrupted candidate blob in #209. KEEP; use Catalog/Manifest/RC for current source. |
| Explainability contract | `KEY_OS_BUYER_MATCHING_EXPLAINABILITY_CONTRACT_2026-12-11.md` had a contradictory header saying implementation not started while §8 recorded a first explainability slice as source-present. Updated header to say source-present in the dated branch snapshot and added a current-main status note (Buyer Matching source/evaluator/routes composed; migrations 024/025 active; tests/PG/browser/E2E NOT_RUN; #192 Draft). Commit `2bd91c2e73cca4f092b8d5ebe6cc16b5761f2f79`, blob `4e06a6f836d4187257d382e51fbc5fba44ad2d24`; fetched back and verified. |
| Deep explainability audit | `KEY_OS_BUYER_MATCHING_EXPLAINABILITY_DEEP_AUDIT_2026-12-11.md` retains dated branch source findings and V2 source checkpoints. Keep as technical provenance; its test and performance caveats remain relevant, but it is not the current capability register. |
| Catalogue audit | `KEY_OS_CATALOGUE_AND_BUYER_MATCHING_CONTRACT_AUDIT_2026-12-11.md` has a current-main addendum correcting its old NO_FOCUSED_TEST_FOUND branch conclusion: current main has repository/evaluator/HTTP/source-guard test files, all NOT_RUN. It correctly keeps booking/E2E acceptance open. KEEP. |
| Booking/deal audit | `KEY_OS_BOOKING_AND_DEAL_LIFECYCLE_ACCEPTANCE_AUDIT_2026-12-11.md` has a current-main addendum: deal source/unit test present, but migration 061 deferred, deal repository not composed, no deal routes/UI. KEEP as branch audit with explicit current-main correction. |
| Calendar/showing audit | `KEY_OS_CALENDAR_SHOWINGS_AND_REMINDERS_ACCEPTANCE_AUDIT_2026-12-11.md` has a current-main addendum: calendar/showing source is not composed/routed on main; active migrations remain 001–025; #187 Draft candidate, #196 blocked/dirty, #204 AP-01 deferral. KEEP as branch provenance, not runtime status. |
| Disposition | UPDATE only the explainability contract header/current-main note. KEEP the remaining five contracts/audits with their dated branch/current-main boundaries. No Buyer Matching logic, score, query, schema, route, permission, test, PR or runtime behavior changed. No tests/Actions/PG/browser/deployment run. |
| Updated inventory | §13.1G148; Release Control remains authoritative. |
| Next action | Continue §3C through remaining architecture contracts and the audit directory, especially workflow/calendar/deal documents whose branch-local implementation may be mistaken for current main. |
| Explicitly not authorized | No feature implementation, matching-policy changes, schema/routes, tests/Actions, runtime/database/migration/deployment, PR/branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |

### Authoritative session checkpoint — 2026-12-24 (G149: infrastructure, provider selection and disaster recovery docs reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G149: Infrastructure Design, Provider Selection Matrix, Railway Staging Readiness Audit, Disaster Recovery Runbook and Runtime Configuration Contract reviewed against current Event Core/Local Admin composition. |
| Provider status | Railway is a preferred candidate only. No provider/account, contract/DPA, paid resource, production topology, independent backup provider, alternate recovery compute or DNS/control-plane provider is selected/provisioned. |
| Current runtime boundary | Event Core source mounts password login and bounded CRM handlers, but has no accepted readiness, production supervision, structured observability, backup/restore or deployment. Local Admin is loopback-only; optional Event Core BFF is not a public cloud topology. |
| Recovery boundary | DR Runbook remains a draft/non-executable A/B/C scenario. No replication/WAL/PITR, independent backup, object/file copy, DNS failover, recovery compute, on-call roster or restore/failover rehearsal is evidenced. RPO ≤60 minutes and RTO ≤4 hours remain proposed targets, not accepted SLOs. |
| Storage/config | S3 storage factory is not instantiated; AWS SDK dependencies are absent from current package metadata. No bucket/scanner/retention or document route is accepted. MFA is deferred for all first-slice roles; no MFA config is required. Active 15-variable login config has no production values; credential relay is separate and unconfigured. Worker/scheduler supervision and login-bucket cleanup scheduling remain open. |
| Document disposition | KEEP all five documents with their current-main addenda. No text correction was required in this pass. Infrastructure and DR checklists remain planning prompts only; do not execute or provision. |
| Updated inventory | §13.1G149; commit `8e01fe6baff2ad5acea794464e5abbbb103681f4`; blob `f0b9c130c73ad3e62b0aa13455bb7fd32d4c8cd2`; read-back verification pending. Repository Status §37 commit `13aaf8a0d6ffb8d883c711b93ff2f89caa7eee04`; blob `1412c24e747dee5676dfc190f1807d6765ece306`. |
| Acceptance boundary | Static document/source review only. No tests/Actions, package installation, runtime, browser, database, migration, backup/restore, provider operation or deployment was run. |
| Next action | Continue §3C through remaining architecture contracts and audit directory, especially workflow/calendar/deal documents whose branch-local implementation may be mistaken for current main. |
| Explicitly not authorized | No provider/resource/secret/backup/storage/DNS/production action, tests/Actions, runtime/database/migration/deployment, PR/branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G150: background queue and workflow activation/dispatch documentation reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G150: five workflow/background-job design and contract documents reviewed against current Event Core package, active migration manifest, worker registry and Main Implementation Catalog. |
| Background queue design | `KEY_OS_BACKGROUND_JOB_QUEUE_DESIGN_v0.1.md` had a top-level INTERNAL_ONLY / migration-unapplied status that obscured later current-main corrections. Header updated: migration 021 is registered (database applied state UNKNOWN), worker/scheduler are separate entrypoints without package start scripts or approved supervision, worker allowlist is noop + calendar reminder, reminder schema is deferred, generic workflow dispatch/execution NOT_OPERATIONAL, acceptance NOT_RUN. Commit `bc7442d62f981847f189ddbccca4d13390b4cc9c`, blob `56d8e2a86eee51d2ebb9ac279cd8609b0b880e89`; fetched back and verified. |
| Workflow activation repository | `crm-workflow-activation-repository.mjs` is source-present, but migration 042 is under `sql/deferred/pr151/` and absent from active manifest 001–025. PostgreSQL acceptance is authored/NOT_RUN; the repository is not composed into first-slice runtime and no workflow dispatcher/worker activates or executes it. Header updated to current PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY status and this source-only boundary. Commit `b64330750fa4b35cf89d75cc62057dfb3c917d41`, blob `a8b8a3e06b19c025133ff4a5ff4b2020c9114bbe`; fetched back and verified. |
| Other workflow evidence | `KEY_OS_WORKFLOW_RUNTIME_END_TO_END_AUDIT_2026-12-11.md`, `KEY_OS_WORKFLOW_RUNTIME_INTEGRATION_DESIGN_2026-12-12.md`, `KEY_OS_WORKFLOW_AUTOMATION_ENGINE_DRAFT_2026-12-10.md`, `KEY_OS_WORKFLOW_TRIGGER_PRODUCER_COVERAGE_MATRIX_DRAFT_2026-12-10.md` and related trigger/execution drafts consistently distinguish source repositories from missing outbox dispatcher, trigger handler and execution handler. Current-main corrections supersede earlier branch-only producer/handler claims. |
| Cross-document conclusion | Workflow definition/version/activation/execution repositories and durable queue/scheduler sources exist, but the workflow migration set is deferred, active manifest is 001–025, the outbox has no active dispatcher caller, worker has no trigger-dispatch or workflow-execution handler, and no operational worker/scheduler supervision is approved. Generic workflow automation is NOT_OPERATIONAL / NOT_ACCEPTED. |
| Disposition | UPDATE two top-level status headers; KEEP all remaining workflow design/audit documents as bounded technical provenance. Do not register handlers, activate migration 042/053, run worker/scheduler or expose workflow routes as part of inventory. No runtime, schema, policy or permission changed. |
| Updated inventory | §13.1G150; Release Control remains authoritative. |
| Next action | Continue §3C with the remaining architecture/operations/security docs; verify that current-main claims are either tied to current source or explicitly marked as dated branch proposals. |
| Explicitly not authorized | No workflow runtime, migration, worker/scheduler, provider, KMS, tests/Actions, database, deployment, policy, PR/branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G149: workflow automation draft status and runtime boundary reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G149: reviewed the workflow automation, activation, execution, persistence, dispatch and trigger-producer architecture documents against current-main catalog and runtime audits. |
| Runtime boundary reaffirmed | Workflow definition/version/execution foundations are partially source-present. Current active migration manifest remains 001–025; workflow migrations 042/053 remain deferred. The worker registers only `system.noop.v1` and `calendar.meeting_reminder.v1`; neither `crm.workflow.trigger.dispatch.v1` nor `crm.workflow.execute.v1` is registered. No active outbox dispatcher loop invokes `enqueuePending()`. Trigger/condition re-evaluation, atomic step orchestration, safe action-effect recovery and provider dispatch remain incomplete. Generic workflow automation remains NOT_OPERATIONAL / NOT_ACCEPTED. |
| Document updates | Added current-main provenance notes to `KEY_OS_WORKFLOW_ACTIVATION_CONTRACT_DRAFT_2026-12-10.md`, `KEY_OS_WORKFLOW_EXECUTION_CONTRACT_DRAFT_2026-12-10.md`, `KEY_OS_WORKFLOW_EXECUTION_PERSISTENCE_DESIGN_DRAFT_2026-12-10.md` and `KEY_OS_WORKFLOW_TRIGGER_DISPATCH_ENGINE_DRAFT_2026-12-10.md`. Each note clarifies that historical `INTERNAL_ONLY` labels do not describe repository visibility (repository PUBLIC; product INTERNAL_PRODUCT / NOT_PRODUCTION_READY) and that the drafts do not authorize runtime, migrations or deployment. The notes explicitly point to current-main gates rather than implying completed capability. |
| Verified commits | Activation contract: `bde92980526ed5de662600abe944deef91177797`; execution contract: `96b3a99186419ddea19e28ba826bfee09ca6bee6`; persistence design: `42171839fbdf4dbadde5cc88ee382a5898e9248b`; dispatch engine: `5c9f1de0232497d92606a4627a055047e0185561`. All four changes were fetched back and verified. |
| Kept unchanged | Workflow Runtime Integration Design (bounded design with current-main correction), Workflow Automation Engine Draft (already has current-main status), Background Job Queue Design (detailed current-main correction), Trigger Producer Coverage Matrix (G125 correction), Runtime End-to-End Audit (branch audit with current-main chain correction), activation repository contract (current-main source/deferred migration status). These remain provenance/evidence documents; no consolidation or deletion. |
| Disposition | UPDATE four draft documents for provenance/status clarity; KEEP all architecture designs and branch audits. No workflow behavior, event producers, queue, worker, scheduler, action handler, migration, route, permission or business policy changed. No tests/Actions/DB/worker/scheduler/browser/provider/deployment run. |
| Updated inventory | §13.1G149; Release Control remains authoritative. |
| Next action | Continue §3C with the remaining `docs/architecture/` documents and then `docs/audits/`; inspect each cluster's current-main addenda and reconcile only demonstrably stale present-tense claims. |
| Explicitly not authorized | No workflow activation/dispatch, handler registration, DDL, migrations, tests/Actions, runtime/database/deployment, policy/permission changes, PR/branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G150: object-capability, canonical data and lead/contact architecture docs reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G150: reviewed object-capability registry, saved-view/query contracts, unified object/view architecture, canonical data model, contact identity review, lead assignment/schema, and buyer request data contract documents against current-main catalog and implementation addenda. |
| Object capability cluster | Registry v1/v2 and source reconciliation remain non-authoritative metadata/parity designs. They do not drive HTTP allowlists, permission checks, Local Admin, saved-view validation or command dispatch. Contact generic routes and broad manager contact access remain unmounted/unapproved; manager contact PII and lead-relation note projections remain a policy gate. Saved-view/query architecture remains a design proposal; no migration or persisted JSON rewrite authorized. Keep all documents. |
| Canonical data model | The 2026-10-31 document remains a target schema draft, not current active schema. Added a current status note distinguishing repository PUBLIC from product INTERNAL_PRODUCT / NOT_PRODUCTION_READY and pointing to active manifest 001–025 plus current Catalog/Manifest/RC. Commit `eaf8d453926f81f1a8ef89d25cb79e0b21542e8c`; fetched back and verified. |
| Contact identity | G131 current-main reconciliation remains controlling: partial/inconsistent behavior across provider ingress and manual purchase intake; isolated contact-identity spike is not canonical. Added a clear current repository/product status clarification without changing the owner-approved manual-review invariant or authorizing schema/backfill/cutover. Commit `97b243eb14e2b8e5eb5a59927c159b1cd375035a`; fetched back and verified. |
| Lead assignment | Migration 017 is active in source manifest; current assignment repository is composed and route/BFF path exists. This does not prove runtime/PostgreSQL/security acceptance. Legacy `responsible_id` remains preserved pending external consumer verification Issue #45. No additional change required. |
| Buyer request | Owner-confirmed business boundary is purchase-only/new-build developer inventory; exact schema/API/UI, permissions, provider mapping, migration and acceptance remain gated. Added current PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY clarification; no feature approval implied. Commit `0f3ebd873bcfea9a0495aeba00833d2b996371fc`; fetched back and verified. |
| Disposition | UPDATE three docs for current status clarity; KEEP all reviewed object capability, saved-view, lead assignment, schema and identity designs as historical/specification/provenance artifacts. No business rule, role, permission, field projection, query, route, schema, migration, runtime or data changed. No tests/Actions/DB/browser/deployment run. |
| Updated inventory | §13.1G150; Release Control remains authoritative. |
| Next action | Continue §3C with remaining architecture domains (finance, files/attachments, marketing attribution, real-estate/deal/showing contracts, import donor artifacts and long-range WP drafts), then reconcile the audit directory. |
| Explicitly not authorized | No feature expansion, contact identity cutover, permission changes, DDL, migrations, tests/Actions, runtime/database/deployment, PR/branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G151: finance, attachments and marketing architecture domains reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G151: seven architecture documents reviewed across Finance, files/attachments and Marketing Attribution/Directory. |
| Finance boundary | Finance UI/BFF/Event Core audit's current-main correction is controlling: no Finance routes, BFF allowlist, runtime composition or Finance workspace are present on main. Finance source/schema primitives remain unmounted; CFO Cockpit is an isolated local prototype not connected to the Event Core ledger; compensation/payout is policy, not operational workflow. Unified Finance plan already contains this current-main correction; keep. |
| Attachments boundary | Architecture document's current-main corrections remain consistent: upload unavailable; attachment schema/routes/UI/storage/scanner are not wired into first-slice runtime; active manifest 001–025 does not include deferred attachment migrations; S3 SDK dependencies/provider provisioning are absent; general retention/legal hold/orphan cleanup/export/erasure are not approved. Preserve dormant source; no activation. |
| Marketing boundary | Attribution Engine remains design-only/not mounted; no accepted campaign→lead→reconciled commission receipt→ROMI workflow. Query engine remains specification-only; CAC/ROAS/ROMI and contribution metrics lack approved agency revenue, cost-scope, attribution, maturity, FX/refund/credit and causal methodology. Marketing Directory Data Model and Review Workflow lacked a current product-status note; added PUBLIC repository / INTERNAL_PRODUCT / NOT_PRODUCTION_READY clarification and reiterated that taxonomy, permissions, persistence, review writes and migrations are not approved. Commits `4715cb8e8baac2f24db61d0f83ea2aaded70ae28` and `3242d95f6835a7de20080ad0ca3f296031686d31`; both fetched back and verified. |
| Kept unchanged | Finance UI/BFF audit, unified Finance domain plan, files/attachments architecture, Marketing Attribution Engine and Query Engine. Their current-main corrections are already explicit and align with the Catalog/Manifest. |
| Disposition | UPDATE two marketing draft status notes; KEEP the other five architecture documents and their current-main boundaries. No finance calculation, ledger, campaign metric, taxonomy, review permission, attachment route, storage provider, retention policy, schema, migration, source, UI or runtime changed. No tests/Actions/DB/browser/deployment run. |
| Updated inventory | §13.1G151; Release Control remains authoritative. |
| Next action | Continue §3C with real-estate/deal/showing contracts, migration/dependency maps, import/donor artifacts and long-range WP drafts; then move to the remaining architecture files and audit directory. |
| Explicitly not authorized | No Finance integration, attachment activation, marketing attribution or directory writes, DDL, migrations, tests/Actions, runtime/database/deployment, PR/branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G152: deal, property, document and assignment contract status reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G152: reviewed deal entity, real-estate request/property domain, deal document checklist/register, lead assignment command, migration dependency map and PR145 extraction provenance. Compared claims with current Main Implementation Catalog, active migration manifest and current-main source corrections. |
| Deal entity | Corrected the stale reference from migration 010 to base deal migration 011. Added current-main boundary: base `key_deals` table exists, but lifecycle migration 061 is deferred; deal/lifecycle/document repositories are not composed in first-slice runtime or mounted as CRM routes/BFF/UI. Developer-confirmed booking, immutable booking-agent snapshot, signed-contract→won, handoff and deal transitions remain NOT_OPERATIONAL / NOT_ACCEPTED. Commit `5233b958914363928024ed53623773eb0e66d512`, fetched back and verified. |
| Real-estate domain | Added current-main implementation boundary to the owner-confirmed buyer + developer-inventory domain matrix: buyer intake/catalogue/matching source is present; calendar/showing and deal/document flows remain unmounted; lifecycle/document migrations deferred. Clarified that the displayed buyer-to-commission flow is target domain sequence, not accepted E2E. Commit `a9451195250fd68b170f4fd1fea266d8c15b4680`, fetched back and verified. |
| Document checklist/register | Corrected the checklist's “active branch implements” language: the manual register is donor/candidate source, not a current operational feature. Migration 066 is deferred; repository not composed/mounted. Added matching current-main note to the register design, distinguishing source presence from DB/runtime operation. Commits `452c026e74d92a6cf840d79918f06e19d893a8b7` and `981d2e1e81f5d0dc0dad42ae01c3f1f8ca495c83`; both fetched back and verified. |
| Assignment command | Added current-main reconciliation to the old v0.1 command draft: migration 017 active; assignment repository composed and HTTP/BFF route wired; writes `responsible_user_id`, history, command receipt and audit, not legacy `responsible_id` or workflow outbox. Issue #45 external compatibility remains OPEN; preserve legacy field. Commit `103096fca6fea7f6d202d929172c1e9d1d0ba264`, fetched back and verified. |
| Migration and donor provenance | Current active Event Core migration sequence remains 001–025. Migration 061 deal lifecycle and 066 document register remain deferred; no SQL was applied. PR145 extraction map already carries a current-main provenance notice; do not reapply donor branch wholesale. Archived candidate-import docs remain historical provenance, not current implementation authority. |
| Disposition | UPDATE five documents for stale or ambiguous current-main claims; KEEP the remaining proposal/donor documents as historical provenance. No deal/booking behavior, commission policy, document policy, role, permission, schema, route, UI, runtime, data or migration changed. No tests/Actions/DB/browser/deployment run. |
| Updated inventory | §13.1G152; Release Control remains authoritative. |
| Next action | Continue §3C with the remaining architecture documents: identity/tenant boundaries, native auth decision, inactive exchange, task status/recipient policy, single-entity decision, unified CRM contract, WP 10K–10Q strategic drafts and master readiness/parity roadmaps. Then reconcile the remaining audit directory. |
| Explicitly not authorized | No booking/deal lifecycle implementation, document-register activation, policy/permission changes, DDL, migrations, tests/Actions, runtime/database/deployment, PR/branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G153: identity, task policy and historical capability references reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G153: reviewed identity/tenant boundary, native employee auth decision, inactive exchange policy, task status transitions, task recipient eligibility, single-agency decision, unified CRM proposal, historical implementation baseline, master capability register and master readiness snapshot. |
| Identity/auth | Added current-main correction to the identity/tenant draft: native employee login and first-slice CRM handler are source-mounted; provisioning/activation/reset, logout dispatch, hard-reload session restore and full employee lifecycle remain unwired; migration 014 active but unapplied/unaccepted; MFA deferred by owner. Native auth decision already carries matching current-main lifecycle status. |
| Task status | Added current-main note to the owner-approved terminal transition policy: task status command source and selected audit writes exist in CRM repository/HTTP; tests and runtime/security acceptance remain NOT_RUN. No reopen/override/evidence fields inferred. Commit `c168fe48bda7a085e18aea940aec1ccc488d8df2`, fetched back and verified. |
| Task recipient | Added current-main boundary to both recipient-policy drafts: migration 017 and assignment/selected task-recipient source path are wired; Issue #48 eligible-role policy remains OPEN; active-agent-only is NOT APPROVED; no automatic bulk transfer; Issue #45 legacy field compatibility remains open. Both files were updated and fetched back successfully; no owner policy decision was made. |
| Single agency / unified CRM | Added clarifications preserving owner-decided one-agency/one-legal-entity boundary and marking older unified CRM proposal as provenance, not current capability authority. No multi-tenant work inferred. |
| Historical registers | Added current PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY clarification to dated baseline and master capability snapshot; master readiness document already explicitly superseded and subordinate to Release Control, so retained unchanged. Inactive agent-claim exchange draft already explicitly marked SUPERSEDED; kept unchanged. |
| Disposition | UPDATE eight docs with current-main status/provenance notes; KEEP the historical auth, recipient, CRM and capability decision documents as records. No identity policy, role, task transition, recipient eligibility, tenant model, route, schema, runtime, permission or production decision changed. No tests/Actions/DB/browser/deployment run. |
| Updated inventory | §13.1G153; Release Control remains authoritative. |
| Next action | Continue §3C with the remaining architecture strategy/roadmap and WP 10K–10Q documents; distinguish future agency operating-model proposals from approved KEY OS scope and current implemented capabilities. Then reconcile the remaining audit directory. |
| Explicitly not authorized | No identity/session lifecycle expansion, task-recipient policy decision, task override, tenant schema, permission change, DDL, migrations, tests/Actions, runtime/database/deployment, PR/branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G154: donor roadmaps and WP-10K–10Q strategic contracts reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G154: reviewed donor implementation roadmap, Twenty parity/transfer/implementation references, Twenty+Topnlab adoption blueprint, comparative architecture audit, and strategic work packages WP-10K through WP-10Q. |
| Donor strategy references | Donor Implementation Master Roadmap and Twenty implementation roadmap are explicitly historical/reference-only and subordinate to Release Control. Twenty feature-transfer plan and parity register are branch-specific donor provenance, not runtime dependencies or current capability registers. Topnlab proprietary source was not inspected; its materials are documented product/domain references only. No wholesale donor merge, license conclusion or platform migration inferred. |
| Strategic work packages | WP-10K Developer/Partner Relations, WP-10L Business Development, WP-10N People/Talent, WP-10O Knowledge/Communications, WP-10P Quality/Continuous Improvement and WP-10Q Risk/Continuity remain documentation-only target contracts requiring owner review. Added explicit current status: repository PUBLIC / product INTERNAL_PRODUCT / NOT_PRODUCTION_READY; no proposed module, record, metric, workflow, permission or integration is implemented/approved by these documents. |
| WP-10M | Already contains a current-main availability reconciliation: management analytics dashboards/read models are not mounted; Finance Core is not mounted; no production metric governance or employee ranking policy approved. Kept unchanged. |
| Verified updates | WP-10K `a2bc2c8bb4d7944d4b401d20379ad7b5bb703be5`; WP-10L `f9d2ae1965120db60b601952d52bcc7e0452681f`; WP-10N `ed7d8e97b22fdd936d47bee9e6a8fbdec0ad015a`; WP-10O `a4c038c881b458a8fae99ca72c72c5dddf83e74c`; WP-10P `3aff0dd53e7976de5b3f4b2b07c4131c7dcc2ff6`; WP-10Q `c7bffb2a1408633e52d178f07fb15b42c3c5dd78`. All six were fetched back and verified. |
| Disposition | UPDATE six strategic work-package documents for explicit current product/implementation boundaries; KEEP donor strategy and historical parity documents. No module, schema, route, permission, metric, finance, HR, partner, communications, quality, risk, policy, source, UI or runtime changed. No tests/Actions/DB/browser/deployment run. |
| Updated inventory | §13.1G154; Release Control remains authoritative. |
| Next action | Finish the remaining architecture directory review, especially `REPOSITORY_STATUS.md`, current catalog/manifest consistency, and any remaining domain-specific contracts. Then move to `docs/audits/` and reconcile historical audit conclusions with current main. |
| Explicitly not authorized | No WP module implementation, donor import, platform migration, metric/HR/finance/risk policy, DDL, migrations, tests/Actions, runtime/database/deployment, PR/branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G155: repository status, source mapping and backend host proposal reconciled; G146 identifier wording corrected)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G155: reviewed `REPOSITORY_STATUS.md`, current Source Manifest metadata and status semantics, backend-host spike report, source-to-canonical mapping, CRM first-slice release-gate register and comparative Twenty audit. |
| Repository status | `REPOSITORY_STATUS.md` explicitly marks itself a historical multi-snapshot summary and points to Release Control, current Implementation Catalog and Source Manifest. Its current header correctly states PUBLIC repository / INTERNAL_PRODUCT / NOT_PRODUCTION_READY and source-mounted login/CRM handlers; historical claims below remain subordinate. KEEP unchanged. |
| Source Manifest | Machine-readable snapshot dated 2026-12-24, branch main, with 917 tracked files and `tree_truncated=false`; counts match the full recursive tree inventory previously retrieved. Manifest role is explicitly a machine-readable mirror of the Implementation Catalog, not an independent work order or acceptance authority. Its `audited_commit` and `repository_inventory_snapshot` are snapshot provenance, not a live auto-updating pointer. KEEP unchanged. |
| Backend host decision | Historical spike report still said D-01 OPEN. Added a current-main note: Event Core is owner-selected CRM backend/API/persistence owner; Local Admin is client/BFF; original spike exit criteria and production acceptance were not thereby satisfied. Commit `a54472575a4ffe03dbffadf33290874e69f67afa`, fetched back and verified. |
| Source mapping | Added current-main reconciliation: D-01/D-03 owner decisions, migration 017 assignment history, migrations 022–025 purchase/catalogue/matching, current CRM composition, and preserved legacy `responsible_id` pending Issue #45. Commit `e1e6c94c258c6bcb55cc875be0463468cef376ce`, fetched back and verified. |
| Existing controls | CRM first-slice gate register already has G128 current-main assignment/legacy-field correction; comparative Twenty audit remains a dated preliminary comparison and does not establish a final platform migration decision. No additional change warranted. |
| G146 correction | G146's 917-file/1,037-entry count and `truncated=false` remain valid. The returned recursive-tree identifier was incorrectly called a HEAD commit. The wording is corrected; exact `main` commit identity must come from the Git ref endpoint, not the recursive-tree response. |
| Disposition | UPDATE two historical architecture documents; KEEP repository status, manifest, gate register and comparative audit. No source, schema, runtime, route, permission, migration, test, workflow, branch, ref, PR or data changed. No tests/Actions/DB/browser/deployment run. |
| Updated inventory | §13.1G155; Release Control remains authoritative. |
| Next action | Continue remaining architecture documents and then reconcile `docs/audits/` against current main. Preserve dated snapshot provenance and do not infer acceptance from manifest/source presence. |
| Explicitly not authorized | No platform migration, DDL, migrations, tests/Actions, runtime/database/deployment, PR/branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |

### Authoritative session checkpoint — 2026-12-24 (G156: calendar pagination, deal lifecycle dependency and release-label status reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G156: corrected the remaining branch-level unified calendar route claim; reconciled base deal lifecycle migration dependency; corrected historical product-label wording in buyer-to-commission/workflow documents; added current-main boundary to the branch vertical trace and dated implementation baseline. |
| Calendar | The unified calendar pagination contract's GET /api/crm/calendar, BFF and UI claims are feature-branch evidence only. Current first-slice runtime does not compose calendar repositories; current crm-http has no calendar route; Local Admin BFF/UI has no matching path. The reminder handler's source registration is not a calendar producer/runtime. Calendar 035/036 remain deferred. |
| Deal lifecycle | Migration 011 creates the base key_deals table and is active in manifest 001–025. Lifecycle base migration 026 and handoff extension 061 remain deferred under sql/deferred/pr151/. Deal/lifecycle/document repositories are not composed into first-slice runtime or mounted as CRM HTTP/BFF/UI routes. Document register migration 066 remains deferred under sql/deferred/pr154/. Developer-confirmed booking, signed-contract→won, handoff and deal transitions remain NOT_OPERATIONAL / NOT_ACCEPTED. |
| Release-label status | Buyer-to-Commission Traceability Matrix, its Acceptance Execution Plan and Workflow Trigger Producer Coverage Matrix now distinguish their historical INTERNAL_ONLY labels from current repository PUBLIC / product INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Historical dates and decisions were preserved. |
| Updated documents | Unified calendar pagination contract 065a85cc681f3c49b7a89d9519ac1cc1720b128a; deal entity contract e58701fe12470bcefc880d2bf01495fcfa7971b5; booking/deal lifecycle audit 438dcba5e8895401c8f2ea40d2cc4d4e63807b96; PostgreSQL migration dependency map 0630fb54d7a6ce8b8f9eb3937e5600e35adc512d; buyer journey vertical trace 4cd03176c5f3ca8e4244eba926038c79f987f9cd; buyer-to-commission matrix e123727fa380e71df308f87955f0f06de0818c91; acceptance execution plan 8a35bb96b57ae414af7153dc8e2721e5a3f948fc; workflow producer matrix c96735e27f1b675ccee531bdfc4f9756228a19aa; current implementation baseline a90ac3e46a6a0147b439a6629129932e12a33762. |
| Inventory/status synchronization | Inventory commit 80936ac31431f3ca780a96245c9b49d20ffd0a62, blob 1fb2612b88f6afaf7355f28209a10561255812fc; Repository Status §38 commit 2391503d035b7f39042297117876ad57c44a2696, blob 0bc642903adaf05a1520d94b685af0473c50dfea. The inventory now records G149–G156 cross-references and explicitly notes the duplicate G149 identifier in Release Control; no renumbering was attempted. |
| G139 technical supplement | The current root workflow consumes the 2026-11-01 lockfile sidecar. It expects Event Core server package-lock SHA-256 5eba221a...; current main after package rename commit a7f3b73... hashes to 3cbada53.... The other two lockfiles match. If reached, sha256sum --check deterministically fails for that one file. Failed run #2246 exposed no step records, so this is not claimed as the sole failure cause. Sidecar remains unchanged because touching releases/internal triggers Actions and no CI window is authorized. |
| Acceptance boundary | Static source/document review only. No tests/Actions, runtime, browser, database, migration, sidecar change, package install, deployment or production data was used. No route, schema, policy or business behavior changed. |
| Next action | Continue remaining architecture documents, then reconcile docs/audits against current main. Preserve dated snapshot provenance and distinguish current-main source/wiring from acceptance. |
| Explicitly not authorized | No calendar/deal/document-register implementation, policy/permission change, DDL, migration, tests/Actions, runtime/database/deployment, sidecar refresh, PR/branch/ref changes or deletions. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G155: audit directory status/provenance reconciliation)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G155: reviewed the remaining architecture status/control documents and began semantic reconciliation of the 44-file `docs/audits/` directory, separating current-main evidence from historical branch/PR/ZIP snapshots and superseded matrices. |
| Architecture closeout | `REPOSITORY_STATUS.md` already has a current 2026-12-24 main/status notice and current G149 infrastructure reconciliation; keep its historical snapshots intact. Files/Attachments and Unified Finance architecture documents already contain current-main corrections, and the CRM release-gate register carries G128/G9 assignment and legacy-field gate precedence. Buyer-request and role-scope contracts already carry current owner scope/current-main boundaries. No new changes needed to those files in this pass. |
| Audit corrections | Added G155 current-main precedence to Calendar Migration Static Review, Catalogue A1 Unverified Static Review, and Event Core Migration Runner audit. The Calendar file's update commit is `58a8aa2a9e90f8ea5541f72d7014c48bd9c2fdf4`; fetch-back confirms the G155 note is present (the API-normalized body differed in newline serialization, so byte-for-byte equality was not used as the verification criterion). Catalogue A1 commit `3edf527887375ade365024cd24a33d81ee71ba9a` and Migration Runner commit `ac3781c04fa8ab0f1aa1793fdb54330642c918dc` were fetched back and verified. |
| Historical audits | Added explicit historical provenance/current status notices to the three 2026-10-22/23/24 ZIP/candidate audits (`87556a384cb2a07f327f462fd96d55efea70faab`, `41801eb1ec6169405643b656339a449ff2648d98`, `c62880d1b118d44945d0fba77f43b93ec47d1144`). Updated 2026-10-31 canonical source mapping (`c2a7b7d2dd2f450124f9e603f760cf6eb962ce36`), assignment write inventory (`8cd55cb831bba7026683cf6a80bcce66656f12c2`) and historical PostgreSQL candidate acceptance record (`0a9e7801c440ed79a4e10b7f627fa4c5e58167ae`). All seven changes were fetched back and their G155/current-status notes verified. |
| Existing authoritative notices retained | End-to-end architecture audit, Gate A matrix, Phase A readiness audit, Buyer-to-Commission matrix/plan, integration recovery checkpoint, PR #1–151 preservation/technical reconciliation, cross-module wiring, employee lifecycle, route-role/UI matrix, repository-wide audit, proxy/rate-limit gap, Topnlab gap, Twenty adoption, user-scenario readiness and legacy responsible_id worksheet already contain current-main/status precedence. Buyer Journey Traceability Matrix remains explicitly SUPERSEDED; do not revive it. |
| Key current conclusions | Active migration manifest remains 001–025. Catalogue migration 023 and Buyer Matching 024/025 are active source assets; applied DB state remains UNKNOWN / NOT VERIFIED. Calendar/showing and reminder schema remain deferred/unmounted. Deal lifecycle 061 and document register 066 remain deferred. The PostgreSQL acceptance harness is stale against the 25-entry manifest and has NOT_RUN. Historical CI PASS records apply only to their exact old commits. Issue #45 remains OPEN; legacy `responsible_id` must remain unchanged. |
| Disposition | UPDATE seven historical audit files for explicit current-main/status precedence; KEEP superseded matrices and dated CI evidence as provenance. No source, schema, migration, permission, route, branch, PR, ref, database, test or deployment changed/executed. |
| Updated inventory | §13.1G155; Release Control remains authoritative. |
| Next action | Continue the remaining audit-directory semantic pass: PR/branch inventory and cleanup chronology, route/role/security audits, top-level repository structure and any stale current-state claims. Then complete a cross-directory consistency check of the architecture/audit counts and ensure Release Control G152–G155 is the latest contiguous work log. |
| Explicitly not authorized | No migration, tests/Actions, PostgreSQL, runtime/browser, deployment, PR/branch/ref manipulation, deletions, source changes or policy changes. **RC-0.3 remains DEFERRED BY OWNER.** |

### Authoritative session checkpoint — 2026-12-24 (G157: lead lifecycle and post-show follow-up current-main boundary reconciled for §3C)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G157: corrected the lifecycle command contract's obsolete assignment-route claim; separated current generic interaction/follow-up from branch-only showing/no-show flows; clarified request-data and showing-feedback release status. |
| Assignment | Migration 017 is active and supplies shared lead version/history/idempotency schema. Manager GET/POST assignment route is mounted in Event Core and allowlisted in Local Admin BFF. The older §13 statement that assignment lacks an HTTP route is superseded. |
| Lead lifecycle | No dedicated lead status-transition route or UI exists on current main. Manual create accepts an initial legacy status allowlist; descriptive lead PATCH does not mutate status. Owner-approved lifecycle dimensions remain a business contract, not an accepted transition graph/command. |
| Post-show | Current main exposes generic lead interaction + next-task command, but not calendarEventId or showing-event verification. Calendar/showing/no-show recontact routes are absent; 035/036 remain deferred. The showing-feedback repository is source-only/not composed. CRM interaction writes audit but no workflow outbox; no general dispatcher is active. Branch-specific held-showing/no-show/recontact flows are NOT_CURRENT_MAIN / NOT_ACCEPTED. |
| Buyer request | Purchase-only scope is owner-confirmed. Request type/details schema and provider mapping remain design-only. Historical INTERNAL_ONLY labels are clarified as dated snapshots; current product status remains PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. |
| Updated documents | Lead Lifecycle Command Contract b7c28b9accc71f657357ac65b8ca80516a98d147; Post-Show Follow-Up Audit bf5a1099f284779197a06b6dabfda8dc187a2e2e; Buyer Request Data Contract aadffe4d7fdd29a8aff7fa49a7b1412205051a51; Showing Feedback Contract 3f71b3f5bbf681ca337667400c85b5d787d5548d. |
| Updated inventory/status | Inventory §13.1G157 pending read-back; Repository Status §39 pending read-back. |
| Acceptance boundary | Static source/document review only. No tests/Actions, PostgreSQL, migration, runtime, browser, worker, scheduler or deployment was run. |
| Next action | Continue the audit-directory semantic pass: PR/branch inventory and cleanup chronology, route/role/security audits, top-level repository structure and stale current-state claims; then cross-check architecture/audit counts and reconcile the non-monotonic Release Control checkpoint sequence. |
| Explicitly not authorized | No lead lifecycle implementation, calendar/showing/no-show workflow, outbox/worker activation, schema/permission change, tests/Actions, database/migration/runtime/browser/deployment, PR/branch/ref manipulation or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G156: live branch/PR, security-audit and repository-root reconciliation)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G156: re-read all live branch refs and PR records; refreshed current-main ancestry comparisons for all main-based open candidates; reviewed the remaining route/role/security audit cluster and re-counted the complete root/.github/recursive Git tree at exact current main. |
| Exact current main | `3f71b3f5bbf681ca337667400c85b5d787d5548d` at the start of G156. The documentation-only branch inventory refresh is committed as `a5af458aafea046584fcd7720c2a432c9800d33e`; its read-back blob is `37801155623886269381b867f1ebb171f7ed4908`. |
| Live refs and PRs | Fully paginated branch API: 100 + 100 + 33 = 233 refs, 233 unique names. Fully paginated PR API: 100 + 99 = 199 unique records: 13 open, 139 merged, 47 closed-unmerged; all 13 open PRs are Draft. The live refresh is appended to `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md`. |
| Open PR graph | Main-based candidates remain divergent against current main: #180 6 ahead / 1,572 behind; #192 5 ahead / 1,572 behind; #209 9 ahead / 1,338 behind. Stacked calendar/showing/AP-01 PRs remain dependency-relative, ahead-only at their declared base snapshots; do not treat them as independent main-based changes or merge intermediate layers. No branch/base/PR operation was performed. |
| Unassociated refs | The prior live disposition remains: 15 divergent non-backup refs semantically reviewed; two behind-only non-backup refs are ancestors of main; 22 backup refs resolve to 21 unique ancestor-only SHAs. All are KEEP / provenance; no deletion or restore is authorized. |
| Route/role/security audit | Re-read route-role/UI matrix, cross-module wiring audit, employee-account lifecycle gap, repository-wide audit, identity/authorization audit, authorization matrix, negative-test inventory and route-scope trace. Their current-main addenda already supersede historical branch-only route/status statements. Current policy-to-code trace gaps remain explicit: named lead-read/contact-read/task-read/Buyer Matching actions are not all wired; repository SQL scope is not equivalent to action-policy acceptance. Direct contact detail remains Event-Core-only and agent-scoped; manager generic contact/search/relationship repositories remain unmounted or not approved. MFA is owner-deferred. Tests, HTTP, PostgreSQL and browser acceptance remain NOT_RUN. No new grants or source changes. |
| Root and recursive tree | Re-fetched complete recursive Git tree at `3f71b3f5...`: `truncated=false`, 1,037 entries = 917 blobs + 120 directories. Counts match G146/Source Manifest: candidate 559; docs 252 (audits 44); archive 29; spikes 36; releases/internal 12; root apps 4; root src 4; root tests 5; .github 8. Root contains 8 files and 9 directories. .github contains one PR template and seven workflow YAMLs. No unexpected root object or count drift found. |
| Document dispositions | KEEP the 44 audit files as indexed provenance/evidence; the Buyer Journey Traceability Matrix remains SUPERSEDED. KEEP branch inventory and semantic review with the G156 live refresh. KEEP historical Repository Structure Audit; its 372-entry counts and old recommendations are superseded by G145/G146 and the exact G156 tree read. Existing route/security addenda are sufficient; no additional edits required to those audit documents in this pass. |
| Acceptance boundary | GitHub metadata, Git tree and static document/source review only. No tests/Actions, Node, PostgreSQL, HTTP server, browser, migration, database, deployment, provider or production data. No PR, issue, branch, ref, permission, policy or runtime behavior changed. |
| Updated inventory | §13.1G156; Release Control remains the sole task-order authority. Branch inventory refresh commit: `a5af458aafea046584fcd7720c2a432c9800d33e`. |
| Next action | Continue §3C with the remaining audit-directory semantic reconciliation and cross-directory consistency: validate every one of the 44 audit entries against the current Implementation Catalog, Source Manifest, decision register and Release Control; inspect remaining files not yet read in full, resolve only demonstrably stale present-tense claims, then reconcile the inventory index/counts. |
| Explicitly not authorized | No feature implementation, route/policy/permission change, tests/Actions, database/migration, runtime/browser/deployment, PR/issue edits, branch/base/ref manipulation or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (G158: audit-directory historical status and cross-register reconciliation)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G158: continued the 44-file audit-directory semantic pass against current main, Implementation Catalog, Source Manifest, Repository Status, Gate A and live PR inventory. Reviewed the legacy V46.8/Local Admin audit snapshots, calendar and catalogue static reviews, AP-00/AP-01 provenance, PR consolidation/preservation/technical reconciliation registers, recovery checkpoint, Gate A, migration-runner/PostgreSQL evidence, comparative architecture audit, repository-wide implementation register, cleanup chronology and current-main source/status addenda. |
| Sequence integrity | G157 already exists as the lead-lifecycle/post-show checkpoint. G156 appears in two separate dated Release Control entries, and the G156 branch/root checkpoint was appended after G157. G149 is also duplicated in the historical sequence. Do not renumber, merge or delete history in this pass. Treat the headings as provenance IDs with non-monotonic ordering; a dedicated sequence/index reconciliation remains open. This checkpoint is G158, not a rewrite of G156/G157. |
| Historical audits | The October V46.8 and Local Admin audits are dated candidate-artifact evidence, not current-main implementation or security acceptance. Their current-main status notices correctly prevent executing embedded repair instructions or importing old findings as live facts. KEEP. Calendar and catalogue static reviews already have current-main precedence addenda; keep their SQL/source findings as provenance, with calendar/showing migrations 035/036 deferred and catalogue A1 branch conclusions unverified. KEEP. |
| AP-00 / AP-01 | AP-00 remains a 2026-12-13 provenance freeze; current-main addendum correctly records PR #160/#168 integration, canonical migration 023 and the active 001–025 manifest. AP-01 remains a design/provenance proposal, not authority to apply SQL; its current-main addendum correctly records the runner, manifest, migration-role guard and unknown applied DB state. KEEP both; no SQL or DB action. |
| PR records | PR Consolidation Register retains historical counts (158 PRs) as a dated 2026-12-13 snapshot; its G158 addendum now points to the live G156 branch inventory (199 PRs: 13 open/all Draft, 139 merged, 47 closed-unmerged). PR Preservation and Technical Reconciliation registers correctly distinguish PR #145 merge into feature base then carried to main via #170, and PR #151 closed-unmerged but ancestral through octopus integration with selective path retention. KEEP all registers; no PR/ref operation. |
| Recovery checkpoint | The 2026-12-13 integration recovery checkpoint's old #131/#137/#145 immediate action list is superseded by later main integration and Release Control. G158 addendum marks it as historical provenance; do not restart its sequence. KEEP. |
| Gate A / PostgreSQL | Gate A A-01–A-49 remains PREPARED / NOT EXECUTED / RELEASE BLOCKED. The 2026-10-31 PostgreSQL CI PASS is valid only for its exact historical run #28 and commit a35e39b548021daf5677860d14a29270c037e001; G158 addendum explicitly prevents treating it as current-main acceptance. Current migration runner harness remains stale against manifest 001–025 and NOT_RUN; applied DB ledger remains UNKNOWN / NOT VERIFIED. KEEP evidence; no tests, Actions or database operations. |
| Comparative architecture | Twenty comparison remains PRELIMINARY / DECISION NOT MADE. No platform migration, Twenty adoption or hybrid decision is authorized. G158 addendum makes the old bounded PoC/license recommendation non-executable absent a new owner decision. KEEP. |
| Current-main implementation boundary | Main Implementation Catalog, Source Manifest and Repository Status remain authoritative for present source/wiring. Source presence, migration registration and authored tests do not establish runtime, DB, browser or production acceptance. Current product remains PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. |
| Updated documents | G158 status addenda committed to KEY_OS_VS_TWENTY_COMPARATIVE_ARCHITECTURE_AUDIT_2026-12-09.md, KEY_OS_POSTGRES16_CI_ACCEPTANCE_2026-10-31.md, KEY_OS_INTEGRATION_INVENTORY_RECOVERY_CHECKPOINT_2026-12-13.md, and KEY_OS_PR_CONSOLIDATION_REGISTER_2026-12-13.md. |
| Acceptance boundary | Static GitHub metadata and document/source review only. No tests/Actions, Node, PostgreSQL, HTTP, browser, migration, database, runtime, provider, production data or deployment. No source, schema, policy, permission, route, branch, ref, PR or business behavior changed. |
| Next action | Continue the remaining docs/configuration inventory beyond the already reviewed audit subset; reconcile docs/INDEX.md, audit directory references, source-manifest document status and package/configuration surfaces. Inspect the remaining audit files not yet read in full; only amend current-state claims where exact main evidence demonstrates a conflict. Then produce one cross-directory KEEP / UPDATE / MERGE / POSTPONE / DELETE disposition table without deleting anything. |
| Explicitly not authorized | No feature implementation, route/policy/permission change, SQL/DDL, migration, tests/Actions, database, runtime/browser/deployment, platform migration, PR/branch/ref manipulation or deletion. RC-0.3 remains DEFERRED BY OWNER. |



### Authoritative session checkpoint — 2026-12-24 (G159: root CI, package, environment and local database configuration inventory)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Reviewed baseline | Exact main before G159 documentation updates: `eed19d99eadf18ee5b3844d645b55010f15fb196`; recursive tree complete (`truncated=false`). Reviewed all 7 root workflow YAMLs, 3 current application package manifests, root and Event Core environment examples, root `.gitignore` / `.editorconfig`, both local PostgreSQL compose files, and the historical lockfile checksum sidecar. |
| Root workflows | Seven workflows exist. `key-os-source-tree-ci.yml` is the primary root acceptance matrix (Node 22.23.4/24/26; pinned PostgreSQL 16.15 image; read-only contents permission; push/PR path filters and manual dispatch). The known stale Event Core server lockfile hash remains in the sidecar: expected `5eba221a...`, current package-lock hash previously measured as `3cbada53...`; this makes the source-integrity check deterministically fail if reached. The PostgreSQL runner acceptance harness also remains stale against manifest 001–025. Do not trigger or repair CI in this pass. |
| Other workflow scope | First-CRM-cycle and lead-assignment workflows are scoped to their spike/source paths and use disposable PostgreSQL services. Finance kernel workflow covers root finance paths; finance repository contract is PR-only; Local Admin auth UI is PR/manual. `event-core-unit-tests.yml` is a legacy feature-branch-only push workflow for `feature/key-os-phase2-won-milestone-ui` (branch still exists); it uses `npm install` and is not the main CI entry point. Keep these separate from current root acceptance status. |
| Permissions and triggers | All seven root workflow files declare `permissions: contents: read`. Root source-tree CI is path-filtered to candidate/release and selected source-integrity docs/spike paths; documentation-only edits to audits/Release Control do not match those filters. No workflow was dispatched or run. |
| Package manifests | Event Core frontend artifact is explicitly described as a historical V46.8 browser/localStorage prototype; its scripts build/test that artifact. Event Core server is the canonical backend package with Node >=22, HTTP start, tests, guarded PostgreSQL acceptance, migration runner and first-manager bootstrap scripts; it has no worker/scheduler start scripts. Local Admin is browser UI + loopback BFF with Node >=22 and Local JSON demo mode. No package scripts were executed. |
| Environment/config | Root `.env.example` contains generic placeholders only. Event Core server `.env.example` separates runtime and migration URLs/roles, loopback HOST, explicit auth/rate-limit/session policy values and local-only dummy secrets; voice secrets are server-side only. No actual environment, secret, credential or deployment configuration was accessed. `.gitignore` excludes `.env`, secret/key files, local DBs, uploads and local state; `.editorconfig` is consistent UTF-8/LF/2-space formatting. |
| Local DB compose | Event Core and Local Admin local PostgreSQL compose files use floating `postgres:16-alpine` tags, unlike CI's digest-pinned PostgreSQL 16.15 image. Treat these as local development helpers, not reproducible CI or production deployment definitions. This is a reproducibility note, not authorization to change compose files. |
| Disposition | KEEP all 7 root workflows and existing package/config files. Preserve the branch-scoped legacy workflow as separate historical/targeted CI. Record two known blockers (stale lockfile sidecar; stale Event Core PostgreSQL acceptance harness) and the local compose image-tag reproducibility gap. No config, workflow, lockfile, sidecar or package file changed. |
| Acceptance boundary | Static GitHub tree/file review only. No Actions, Node/npm, package installation, Docker, PostgreSQL, tests, runtime, browser, secrets, database or deployment were accessed or run. |
| Next action | Continue cross-directory documentation and configuration reconciliation: verify `docs/INDEX.md` coverage and authority links, compare audit/config references against Source Manifest and Release Control, then inspect remaining root/`candidate`/`spikes` operational scripts and release artifacts. Preserve existing RC-0.3 deferral and do not touch `releases/internal/` because that path triggers root CI. |
| Explicitly not authorized | No workflow dispatch, Actions run, test, npm install, Docker, DB/migration, runtime, browser, secret configuration, package/config edit, lockfile/sidecar refresh, source implementation, PR/branch/ref manipulation or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (G160: root documentation authority and navigation consistency)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Checked README, AGENTS, CONTRIBUTING, docs/INDEX, Project Context Passport, Working Agreement and archive README against current main and Release Control. Parsed internal Markdown links in README, docs/INDEX, AGENTS and Project Context Passport against the complete recursive tree. |
| Authority consistency | README, AGENTS, docs/INDEX and Working Agreement consistently designate Release Control as the sole active work order; Implementation Catalog as source/wiring authority; Source Manifest as dated machine-readable snapshot; Repository Cleanup Inventory as provenance/inventory; and Gate A as acceptance evidence only. No competing backlog or control document was found in this subset. |
| Navigation | All 36 internal links in docs/INDEX and all 9 README links resolve. AGENTS contains no Markdown links. Project Context Passport has 10 internal links; its business-plan/source/ target resolves to an existing empty directory, not a missing path. docs/INDEX explicitly describes itself as curated navigation rather than a complete file list. No broken file link found. |
| Source Manifest | README and docs/INDEX already clarify that the JSON manifest is a dated snapshot with its own audited_commit, not a live generated view. No refresh of the historical snapshot was required by this check. |
| Passport correction | The Passport's 2026-12-14 technical summary could be read as implying that all named modules are operational. Added a narrow G160 clarification: calendar/showing routes/runtime are not mounted; deal lifecycle/document register migrations are deferred and no deal lifecycle route is mounted; Finance persistence primitives do not equal an API/workspace; CFO Cockpit is separate from Event Core. The Catalog remains authoritative for exact capability status. Commit: 182c2c5cbe329686e8424307f3b5d432f64c6129. |
| Process guidance | CONTRIBUTING recommends short-lived branches and PR review; AGENTS/Working Agreement require Release Control-first, one bounded task and no unapproved branch/ref manipulation. This pass made documentation-only updates directly through the connected GitHub contents API on main, consistent with prior inventory sessions; this is a process-governance point to reconcile before future nontrivial changes. No source/code change or feature integration occurred. |
| Disposition | KEEP README, AGENTS, CONTRIBUTING, docs/INDEX, Passport, Working Agreement and archive README. UPDATE only the Passport's technical availability clarification. No index change was needed because its links and authority map are already accurate. |
| Acceptance boundary | Static document/tree/link review only. No tests/Actions, Node, package installation, runtime, browser, database, migration, secret, provider or deployment operation. |
| Next action | Continue the remaining repository-wide docs/configuration inventory with archive/, releases/, spikes/ and operational scripts. Reconcile file purposes and references against the exact tree, then produce the final cross-directory disposition matrix. Keep all deletions postponed until dependencies and provenance are verified. |
| Explicitly not authorized | No feature implementation, tests/Actions, database/migration, runtime/browser/deployment, workflow or package changes, branch/ref/PR manipulation, platform migration or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (G161: spikes, release snapshots and archive provenance)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G161: enumerated releases/internal (12 files), spikes (4 packages / 36 files), archive (29 files) and key nested archive directories. Reviewed spike READMEs/design/cutover notes, package manifests, first-CRM-cycle authorization audit, archive README and release checksum sidecars. No ZIP was extracted or executed. |
| Release snapshots | `releases/internal/` contains four dated candidate ZIP archives and their SHA-256 sidecars, plus two PostgreSQL/lockfile checksum manifests. They are immutable historical candidate artifacts and referenced by the root source-tree workflow. KEEP all 12 files. Do not refresh/delete sidecars or archives: changes under releases/internal trigger root CI, and the 2026-11-01 Event Core server lockfile checksum is already stale. No artifact checksum was recomputed from downloaded binary content in this pass. |
| Spikes | Four isolated packages remain under `spikes/`: contact-identity-review, first-crm-cycle-integration, lead-assignment and postgres-session-resolver. Their SQL, tests and package manifests are proposal/acceptance fixtures, not production migrations or runtime wiring. KEEP all 36 files; no promotion, merge or deletion. |
| Current-main corrections | Current main separately has active migration 017 and a mounted manager assignment preview/command route; this does not promote the isolated lead-assignment spike or resolve task-recipient policy. Current main has a mounted generic interaction/follow-up command and native login/session source; this does not promote the first-CRM-cycle or session-resolver spikes. Contact identity remains partial/inconsistent; the spike's contact-point model and normalizer are not canonical. The first-CRM-cycle authorization audit's old no-route statements were corrected as historical branch findings; current route/action gaps remain in the canonical security trace. |
| Label precedence | `INTERNAL_ONLY` in spike reports describes the proof's internal technical scope/no-production approval, not current repository visibility. Repository is PUBLIC; product is INTERNAL_PRODUCT / NOT_PRODUCTION_READY. G161 addenda make this distinction and current-main precedence explicit. |
| Archive | `archive/README.md` correctly identifies archive/ci-bootstrap workflows, patches and lockfiles as historical/non-active. Audit-package ZIPs, skills/reference ZIPs and legacy business materials are retained as provenance. No ZIP was unpacked, no archive object was changed, and no archived workflow was activated. KEEP. |
| Disposition | KEEP all 12 release artifacts, all 36 spike files and all 29 archive files. UPDATE only current-main/status addenda to spike README/design/audit documents. No MERGE, DELETE or runtime promotion. |
| Updated documents | G161 addenda committed to contact-identity README/design, lead-assignment README/design, first-CRM-cycle README/authorization audit and postgres-session-resolver README. |
| Acceptance boundary | Static GitHub tree/file review only. No tests, Actions, Node/npm, package installation, Docker, PostgreSQL, ZIP extraction, runtime, browser, secrets, database, migration or deployment. |
| Next action | Continue the remaining repository-wide file-level review of `candidate/` operational scripts and source-adjacent documentation, then reconcile `spikes/` source/test manifests and archived ZIP provenance references against current inventory. Keep all deletion decisions postponed pending dependency/provenance checks. |
| Explicitly not authorized | No test/Actions, package install, ZIP extraction, database/migration, runtime/browser/deployment, release artifact or sidecar modification, spike promotion, source change, branch/ref/PR manipulation or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (G162: candidate operational scripts and migration command safety)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Baseline | Exact current-main source tree at `12a55b67c3f1d1bce8b0b370aa249636bf92bae4`; complete recursive tree, 559 candidate files. G161 already exists in this Release Control and remains the authoritative spike/release/archive checkpoint. No duplicate G161 was created. |
| Baseline verification helper | `scripts/verify-baselines.sh` runs Local Admin `npm test`, the historical Event Core `build/build.py`, and Event Core `npm test`; it overwrites three tracked `evidence/*_OUTPUT.txt` snapshots. It is not current root CI and is not a read-only verifier. KEEP as dated helper, but do not run during inventory or treat its output as fresh evidence. |
| Historical UI builder | `apps/event-core/build/build.py` assembles the V46.8 prototype bundle under `release/` from a manifest and fixed byte/hash values. The frontend package is historical localStorage prototype, not the current CRM runtime. KEEP as provenance; do not rebuild or overwrite the artifact. |
| First-manager bootstrap | `server/scripts/bootstrap-first-manager.mjs` is exposed as `npm run bootstrap:first-manager`; it is local-only, requires interactive TTY, hidden password entry, and exact `CREATE FIRST MANAGER` confirmation, then creates the first manager in the selected database. This is a consequential DB write, not a harmless setup check. KEEP; never execute without a separately approved local disposable target and owner instruction. |
| Canonical Event Core migration | `npm run migrate` points to `src/migration-runner.mjs`, which consumes `sql/migrations.manifest.json` (25 ordered entries), requires distinct migration/runtime role configuration and environment/database confirmation, and is the current migration entry point. No migration was run and applied DB state remains UNKNOWN / NOT VERIFIED. |
| Stale legacy Event Core migrator | `scripts/migrate-event-core.mjs` is a separate legacy runner using `key_event_core_schema_migrations` and `KEY_EVENT_CORE_ALLOW_MIGRATIONS`; it is not the package `migrate` command and current code search found no active caller. It scans the top-level SQL directory independently of the canonical JSON manifest. KEEP as historical source for now; POSTPONE any deletion until provenance/dependency review; do not invoke alongside the canonical runner. |
| Event Core acceptance scripts | `npm run test:postgres` invokes the guarded PostgreSQL 16 acceptance runner and tests; `npm run test:migrations:postgres` invokes the migration-runner acceptance harness. The latter still hardcodes a complete 001–023 ledger and 23-row idempotent result, while current `migrations.manifest.json` contains 25 entries (001–025). This is a confirmed static stale-harness mismatch. Do not execute or edit it in this pass; root CI/Actions remain owner-blocked. |
| Local Admin startup | `run-local.sh` / `.cmd` simply call `npm start`; README says this is loopback-only, and without Event Core URL/origin the app starts synthetic Local JSON demo mode. KEEP as local demo launchers; no real client data and no public exposure. |
| Local Admin migration hazard | `npm run db:migrate:internal` directly invokes `scripts/migrate-postgres.mjs`. The runner itself checks only `KEY_ALLOW_INTERNAL_MIGRATIONS=1` and `KEY_DATABASE_URL` before connecting; it does not enforce loopback or `key_os_test`. Those checks exist only in the separate `run-postgres-acceptance.sh` wrapper, which is bypassed by the package command. The target guard can also be explicitly widened by wrapper opt-ins. These are separate Local Admin draft migrations, not Event Core migrations. **Do not run `db:migrate:internal` or use this runner on any shared/production database.** Existing dated Local Admin and AP-01 audits already flag this boundary; no code was changed. |
| Local Admin acceptance helpers | `run-postgres-acceptance.sh` performs target checks, local tests, draft migrations, creates temporary failure-injection SQL/triggers, and cleans them up; the two `assert-postgres-migration*-rollback.mjs` scripts read the resulting DB state. `verify-artifact.sh` only checks a supplied local artifact and prints its checksum. KEEP; do not execute any DB-mutating helper during this pass. |
| Disposition | KEEP all 13 reviewed scripts/build helpers as source/provenance; UPDATE only documentation-level safety/status precedence. POSTPONE deletion of the legacy Event Core migrator and any duplicate helper until full reference/provenance review. Do not MERGE or promote Local Admin draft migrations. |
| Acceptance boundary | Static source/package/manifest/search review only. No shell, Python, Node/npm, package installation, artifact build, test, database connection, migration, bootstrap, Docker, Actions, runtime, browser or deployment was executed. No source, schema, package, workflow, branch, ref or PR changed. |
| Next action | Continue G163 with candidate source-adjacent documentation, evidence snapshots, branch manifest, deferred migration registry and SQL/preflight inventory. Reconcile deferred migration paths and numbering against the 001–025 active manifest and current Release Control, without applying SQL or deleting draft files. |
| Explicitly not authorized | No code/config/package/workflow changes, tests/Actions, build, DB/migration/bootstrap, runtime/browser/deployment, branch/ref/PR manipulation, spike promotion or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### G162 supplement — 2026-12-24 (candidate acceptance-path reconciliation)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G162: reviewed all 10 candidate operational scripts, current Event Core migration manifest/runner, PostgreSQL acceptance harness and tests, Event Core/Local Admin package command exposure, candidate README and historical integration gate/status documents. Searched current repository references for the legacy runner and Local Admin migrator. |
| Canonical Event Core migration path | Active manifest is contiguous 001–025; canonical runner is `src/migration-runner.mjs`, exposed as `npm run migrate`, and requires separate DATABASE_MIGRATION_URL/migration role, exact environment/database confirmation, distinct runtime role, checksum ledger and transactional execution. Applied database state remains UNKNOWN / NOT VERIFIED. No migration executed. |
| Legacy Event Core runner | `scripts/migrate-event-core.mjs` uses old `key_event_core_schema_migrations` history and `KEY_EVENT_CORE_ALLOW_MIGRATIONS` / DATABASE_URL. It is not in current package scripts; current search found only a historical Release Control archive reference. KEEP as legacy provenance; do not invoke. |
| Event Core PostgreSQL acceptance mismatch | Root workflow calls `run-postgres16-acceptance.mjs` → `tests/postgres-acceptance.mjs`. The test suite manually applies selected SQL through migration 020, omits active manifest migrations 021–025 and does not exercise the canonical migration runner. It therefore is not complete 001–025 acceptance. Separately, `run-migration-runner-postgres16-acceptance.mjs` is a runner-specific harness but still treats 023 as final and expects 22 ledger rows; this conflicts with the 25-entry manifest. Both remain NOT_RUN; neither was executed or repaired. |
| Local Admin legacy migrator safety | Local Admin package still exposes `db:migrate:internal` → `scripts/migrate-postgres.mjs`, which reads only old Local Admin draft migrations. The migrator itself checks KEY_ALLOW_INTERNAL_MIGRATIONS and KEY_DATABASE_URL but not target host/database; target checks are in `run-postgres-acceptance.sh`. Direct package-script invocation bypasses that wrapper guard. **Do not run this command or runner against any database.** This is a documented safety blocker; no source fix authorized. |
| Other scripts | `bootstrap-first-manager.mjs` is guarded local-only with production refusal and explicit interactive confirmation; not executed. Local Admin assertion scripts and shell acceptance wrapper belong to the old Local Admin draft schema. `verify-artifact.sh` checks a supplied artifact checksum. Candidate `verify-baselines.sh` runs historical baseline tests and writes evidence files; it is not current root CI and was not run. |
| Documentation corrections | Updated Event Core server README with canonical migration/acceptance precedence; Local Admin README with direct-migrator safety warning; candidate Implementation Status and Integration Gate Matrix as historical snapshots; Lead Lifecycle Proposal with current no-transition-route boundary. |
| Disposition | KEEP all scripts and docs as provenance pending a separately authorized cleanup/security decision. UPDATE status/precedence notices only. No script, package, SQL, manifest, workflow, lockfile, database, test or runtime changed. |
| Acceptance boundary | Static GitHub source/reference review only. No Node/npm, package installation, tests, Actions, Docker, PostgreSQL, database, migration, HTTP, browser, secrets or deployment. |
| Next action | Continue candidate source-adjacent document and operational-script inventory: verify the remaining candidate README/docs against the current Implementation Catalog and Release Control, then inspect the candidate evidence outputs and baseline manifest without rerunning tests or rewriting historical evidence. |
| Explicitly not authorized | No test/Actions, Node/npm, package install, Docker, DB/migration, runtime/browser/deployment, script invocation, code/SQL/package/workflow changes, PR/branch/ref manipulation or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (G163: candidate Event Core documentation status reconciliation)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G163: checked Event Core server acceptance/runtime/action-executor docs, attachment scanning contract, V46 release decision, V46.8 authorization register, marketing attribution spec and the candidate's current decision/gate notes. |
| Authorization register | AUTHORIZATION_DECISION_REGISTER_V46_8 is a dated draft. Its no-CRM-route statement and pre-mount gate list are superseded by limited current-main auth/CRM composition. Current named-action, contact/task read-scope and Buyer Matching gaps remain; MFA is owner-deferred. Added current-main precedence; KEEP historical decisions. |
| V46 release decision | RELEASE_DECISION_AND_NEXT_GATE records owner-reported manual QA and automated test claims for the historical localStorage prototype only. It is not current Event Core release acceptance. Added exact scope and status notice; KEEP. |
| Marketing attribution | The V46 app-side attribution model is not a live CRM connector. Event Core is current canonical backend owner; external form provider, provider-specific signature/retry/consent acceptance and Yandex Metrica counter remain unverified. Added correction; KEEP. |
| Runtime and action executor | FIRST_SLICE_LOCAL_RUNTIME accurately records source composition but lacked a clear acceptance boundary; G163 adds NOT_RUN and current route/module exclusions. ACTION_EXECUTOR_CONTRACT is explicitly a pure contract with no provider call, worker orchestration or deployment; KEEP without edit. |
| Attachment boundary | CLAMAV_ATTACHMENT_SCANNING already has a current-main addendum: modules source-present but uncomposed; routes/BFF/UI and migrations deferred; AWS SDK absent; S3/ClamAV unprovisioned; upload unavailable. Its startup-banner wording correction is already present. KEEP. |
| Acceptance checklist | ACCEPTANCE_TESTS is a checklist, not execution evidence. No checkboxes were treated as passed. Current Gate A remains PREPARED / NOT EXECUTED / RELEASE BLOCKED. |
| Updated documents | G163 addenda committed to AUTHORIZATION_DECISION_REGISTER_V46_8.md, RELEASE_DECISION_AND_NEXT_GATE.md, MARKETING_ANALYTICS_INTEGRATION_SPEC.md and server/docs/FIRST_SLICE_LOCAL_RUNTIME.md. |
| Acceptance boundary | Static document/source review only. No tests/Actions, Node, PostgreSQL, HTTP, browser, provider, Metrica, database, migration, worker, scheduler or deployment. |
| Next action | Continue candidate documentation inventory for remaining Event Core and Local Admin source-adjacent reports; reconcile all remaining status statements against the Implementation Catalog, Source Manifest and Release Control, then review the remaining candidate evidence outputs and branch manifest as dated provenance. |
| Explicitly not authorized | No source/permission/route change, test/Actions, database/migration, runtime/browser/provider/deployment, workflow/package change, PR/branch/ref manipulation or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (G164: candidate evidence outputs and branch manifest provenance)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Completed | Inventory §13.1G164: reviewed BRANCH_MANIFEST.json and 12 dated evidence/test-output files across candidate/evidence and Event Core. Verified candidate README's existing historical-snapshot boundary and added a concise evidence-output clarification. |
| Branch Manifest | BRANCH_MANIFEST.json is explicitly HISTORICAL_CANDIDATE_SNAPSHOT_2026-10-25. Its hashes, release_status INTERNAL_ONLY and test evidence describe that candidate snapshot, not current main. It already points to current Implementation Catalog and machine manifest; KEEP unchanged. |
| Unit/build evidence | ADMIN_TEST_OUTPUT, CRM_BUILD_OUTPUT, CRM_TEST_OUTPUT, CRM_TEST_OUTPUT_R01 and TESTS_INDIVIDUAL_FINAL record historical candidate results only. CRM_TEST_OUTPUT and R01 show candidate suite PASS; the build log records artifact integrity PASS for its exact output. None establishes current-main or production acceptance. |
| PostgreSQL evidence | POSTGRES16_RUNNER_UNIT_TESTS (69/69) and POSTGRES16_SAFETY_TESTS (6/6) are unit/guard evidence only. POSTGRES16_RUNNER_FAIL_CLOSED_CHECK and POSTGRES_ACCEPTANCE_NOT_RUN record refusal because explicit disposable-target confirmation/connection was absent. They are not live PostgreSQL PASS. |
| Timeout evidence | TEST_OUTPUT_ROOT_NPM_TEST_TIMEOUT and RETRY are partial historical logs (62 tests in the captured tail); preserve as evidence of those exact runs, not as current-main status. |
| Updated document | Candidate root README now states exact scope of evidence outputs and that no log should be rerun or overwritten during inventory. Commit: f4eb3c3c902a9082d3a3f4fa7677dde22365939e. |
| Disposition | KEEP BRANCH_MANIFEST and all historical evidence logs. No deletion, rewrite, regeneration, test rerun, archive rebuild or checksum update. |
| Acceptance boundary | Static GitHub text review only. No tests, Actions, Node, package installation, build, ZIP, PostgreSQL, database, runtime, browser or deployment. |
| Next action | Continue the remaining candidate source-adjacent documentation and evidence inventory; compare dated reports against current Catalog/Release Control, then review the remaining source and SQL inventory by subsystem without executing it. |
| Explicitly not authorized | No tests/Actions, Node/npm, package installation, build, ZIP extraction, DB/migration, runtime/browser/deployment, evidence rewrite, branch/ref/PR manipulation or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (G165: exact recursive tree and source-manifest count reconciliation)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Exact main | `eed6b01ac111b137192d99faffe593ad78affed0`; recursive Git tree returned `truncated=false`. |
| Whole-tree counts | 917 blobs total; candidate 559 (Event Core 465, Local Admin 74); docs 252 (audits 44); archive 29; spikes 36; releases/internal 12; .github 8; root files 8. |
| Candidate subcounts | Event Core server source modules 130; Event Core server test files 147; Event Core server SQL files 100; Local Admin source modules 8; Local Admin tests 20. These exact values match Source Manifest inventory fields. |
| Manifest reconciliation | Source Manifest audited_commit remains the dated snapshot `29241533427ff03d88a3906ab22f3d7b5ca5c465`, not the current main SHA. Its recorded 917/559/465/74/130/147/100/252/29/36/12/8 counts nevertheless still match the exact current recursive tree. docs/INDEX and README already say the manifest is a dated snapshot, not live-generated; do not rewrite its provenance merely because counts still match. |
| Active migration registry | Current Event Core manifest contains exactly 25 unique contiguous entries, 001–025; every referenced SQL file exists in the current tree. This verifies file/manifest presence only, not database application or acceptance. |
| Disposition | KEEP Source Manifest as dated snapshot; no file-count correction required. Preserve exact current tree counts in Release Control and Repository Cleanup Inventory. No source, SQL, manifest, database or test changed. |
| Acceptance boundary | Git tree and JSON/path existence checks only. No tests/Actions, Node/npm, package installation, PostgreSQL, migration, runtime, browser or deployment. |
| Next action | Continue the remaining source-adjacent documentation/configuration review and final cross-directory disposition; reconcile every remaining candidate/operations document with current catalog, then inspect remaining root/source references for stale current-state claims. |
| Explicitly not authorized | No code/SQL/manifest change, tests/Actions, database/migration, runtime/browser/deployment, branch/ref/PR manipulation or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (G166: Local Admin historical design and deferred SQL provenance reconciliation)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Baseline | Current main before this checkpoint: 6ff81660529e53d7acae1cc9860ccf8a8eecbd9a; exact recursive tree previously verified complete, candidate 559 files, Event Core 465 / Local Admin 74. G163–G165 already exist and are not repeated. |
| Local Admin documents | Reviewed 13 Local Admin design, API, scaling, access-policy, authentication, threat-model, migration, operations and acceptance documents. They describe the 2026-10-23 Local JSON sandbox and disconnected PostgreSQL repository/draft schema, not the current Local Admin BFF/Event Core architecture. KEEP as dated design provenance; do not treat their route, auth, role, organization or migration tables as current implementation/policy. |
| Architecture and tenancy | ARCHITECTURE_AND_ACCEPTANCE, REPOSITORY_CONTRACT, SCALING_BLUEPRINT, API_LIST_CONTRACT_DRAFT and ACCESS_POLICY_PRELIMINARY describe the old standalone Local Admin/organization-scoped design. The old multi-organization/membership model is not the current canonical single-agency architecture. Current Event Core owns CRM persistence/API; Local Admin is interface/BFF with synthetic Local JSON demo only. |
| Authentication and roles | Local Admin AUTHENTICATION_* / ROLE_* documents and 001/002 draft auth migrations are design-only and do not describe the current Event Core login/session implementation. Current Local Admin BFF exposes login only; no logout UI/BFF, employee provisioning/reset UI or MFA proxy; MFA remains deferred for all first-slice roles. Old role tables are not an active authorization matrix. Use current Implementation Catalog and security route/action traces. |
| Local Admin acceptance and migration | POSTGRES_INTEGRATION_ACCEPTANCE and MIGRATION_HISTORY_AND_AUTH_PREFLIGHT are old Local Admin schema instructions. Their db:migrate:internal command directly invokes a draft migrator that lacks a target host/database guard; G162 records the hazard. Do not execute this runbook or package command. TOOL_EXECUTION_POLICY is a historical tool/process note, not the active Release Control work order. |
| Event Core adjacent contracts | ACTION_EXECUTOR_CONTRACT and KEY_MANAGEMENT_CONTROL_PLANE are pure contracts, not provider/KMS implementations. CLAMAV_ATTACHMENT_SCANNING already records that scanner/storage modules are uncomposed, providers absent and uploads unavailable. FIRST_SLICE_LOCAL_RUNTIME already has the G163 current-main acceptance boundary. KEEP these docs with their existing scopes. |
| Deferred SQL inventory | 70 tracked entries under server/sql/deferred/: PR150=1, PR151=45, PR154=22, PR168=2. Composition: 68 .sql files, one .sql.draft, one MIGRATION_REGISTRY.md. They are donor/proposal history outside active manifest 001–025. No SQL was applied. |
| Numeric collisions and variants | Deferred folders are not one executable sequence. Reused prefixes include 020/021/022/023/025/044/061 across donor paths. PR168 020_real_estate_catalog differs from active 023_real_estate_catalog; active 020 is crm_history_integrity. PR151 020_background_job_queue differs from active 021_background_job_queue. PR150 044 workflow-execution-steps and PR151 045 execution-steps are distinct revisions. PR151 and PR154 025 booking-inventory files differ. PR151 061 developer-document handoff and PR154 061 finance accounts/transfers are unrelated schemas. Do not flatten, glob, renumber or apply these donor paths. |
| PR168 registry | deferred/pr168/MIGRATION_REGISTRY.md is not adopted. Its 001–020 list ends with donor 020_real_estate_catalog and omits active main 020 plus migrations 021–025. Current AP-01 and Implementation Catalog already record this collision and canonicalization of the catalogue migration as 023. KEEP as historical donor evidence only. |
| Preflights and draft | PR151 preflight_lead_lifecycle_inventory.sql and PR154 002_phone_key_normalization_preflight.sql are read-only/manual diagnostics, not migrations. PR154 080_tochka_statement_registry.sql.draft remains a draft suffix and is outside the active manifest. Keep separate from executable SQL. |
| Manifest authority | Current Event Core migrations.manifest.json is the sole active sequence, 25 unique contiguous entries 001–025; G165 verified every listed file exists. Registration does not prove application. Applied database ledger remains UNKNOWN / NOT VERIFIED. |
| Sequence integrity | Release Control currently contains two G162 checkpoint headings (G162 candidate script/safety and G162 acceptance-path reconciliation). G158 already records other historical duplicate IDs. Do not renumber or rewrite history; continue with G166 and treat each entry as a dated provenance checkpoint. |
| Disposition | KEEP Local Admin design docs, Event Core pure contracts, all 70 deferred SQL/registry assets and the read-only preflight files as provenance. No MERGE or DELETE decision. POSTPONE any donor migration promotion or cleanup until a single dependency-aware registry and explicit owner approval exist. |
| Acceptance boundary | Static document, tree, SQL-header and blob-identity review only. No tests/Actions, Node/npm, package installation, SQL execution, PostgreSQL/database, migration, bootstrap, runtime, browser, provider, KMS, ClamAV, S3 or deployment. No source, schema, package, workflow, branch, ref or PR changed. |
| Next action | Continue subsystem-level source/test inventory in Event Core and Local Admin against the Implementation Catalog and Source Manifest; identify unmounted/dormant modules, tests without active callers, and stale source-adjacent claims. Then assemble the final cross-directory KEEP / UPDATE / MERGE / POSTPONE / DELETE disposition table without deleting anything. |
| Explicitly not authorized | No code/SQL/manifest/package/workflow change, test/Actions, database/migration/bootstrap, runtime/browser/provider/deployment, branch/ref/PR manipulation, spike promotion or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (G167: Event Core and Local Admin source/test composition inventory)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Baseline | Exact recursive main tree `93cee9dc5c22d5851c73d68e2e61e294fce58e49`, `truncated=false`. Counts: Event Core server src 130; Event Core server tests 147; Local Admin src 8; Local Admin tests 20. These match the G165/Source Manifest snapshot counts. |
| Event Core active composition | `server.mjs` constructs one PostgreSQL pool, lead ingress repository, employee login/session runtime, first-slice CRM runtime, external-form ingress and server-side voice transcription handler. `first-slice-crm-runtime.mjs` composes lead/task/contact scope, CRM interaction, lead assignment, manager manual lead intake, employee directory, real-estate catalogue and Buyer Matching repositories. This is source-level composition only; no server or database was started. |
| Current CRM HTTP surface | `crm-http.mjs` dispatches the first-slice lead/task/assignment/interaction, agent directory, scoped contact-detail, catalogue and Buyer Matching paths. `GET /api/crm/contacts` remains 404; direct contact detail is limited to an assigned lead. There is no dedicated lead status-transition route/UI, calendar/showing runtime, deal lifecycle route, Finance API/workspace or attachment upload route. Named action/read-scope acceptance remains incomplete. |
| Event Core source not composed into first slice | The 130-file src tree also contains source for calendar/showing/feedback, deal lifecycle/document register, Finance and marketing, notification/global search/operations, attachment storage/scanning, workflow/action effects, generic metadata/relations/record pages, background worker/scheduler, KPI and Tochka statement import. These remain module-level source/contracts unless the Implementation Catalog records a specific mounted surface; do not infer a feature from importability or tests. |
| Employee security boundary | Login/session is composed. Credential provisioning/issue/reset/email, logout handler, and MFA modules are source-present but not a complete mounted employee lifecycle. Local Admin proxy exposes login only; no logout/MFA/provisioning route. MFA remains deferred for all first-slice roles. |
| Local Admin composition | `apps/local-admin/src/server.mjs` binds loopback only. With Event Core URL + origin configured it creates the allowlisted Event Core BFF proxy and disables the Local JSON demo API. Without both, it creates LocalJsonRepository/KeyOsService synthetic demo mode. The server does not import/construct Local Admin PostgresRepository. Local Admin remains UI/BFF, not a second canonical CRM writer. |
| BFF allowlist | Auth: POST login only. CRM: explicit allowlist for me/agents, leads, tasks/status, assignment, interaction, catalogue and Buyer Matching. No contact list/detail, logout or MFA proxy. Current UI/BFF source does not establish full product workflow or acceptance. |
| Test inventory | Event Core 147 files comprise 122 `*.test.mjs`, 2 `*.acceptance.mjs`, 21 PostgreSQL assertion helpers and 2 PostgreSQL acceptance entry files. Package `npm test` selects only `tests/*.test.mjs`; `test:argon2` and guarded PostgreSQL acceptance are separate commands. Local Admin has 20 `*.test.mjs` files; PostgreSQL integration tests are gated. Test-file presence or authored assertions are not execution evidence. |
| Acceptance status | No tests/Actions, Node/npm, package installation, server, HTTP, browser, PostgreSQL, database, migration, worker, scheduler, provider or deployment was run. Current Gate A remains PREPARED / NOT EXECUTED / RELEASE BLOCKED; product remains PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. |
| Disposition | KEEP all 130 Event Core source modules, 147 test/helper files, 8 Local Admin src modules and 20 Local Admin test files. Treat uncomposed modules as dormant/source-only and tests as authored evidence, not acceptance. No MERGE or DELETE decision. |
| Next action | Continue G168 with module-to-caller/test mapping for dormant subsystems (workflow, scheduler/worker, calendar/showing, deal lifecycle, Finance, attachments, search/metadata and credential lifecycle); compare imports, runtime composition, HTTP/BFF routes, migration prerequisites and package scripts. Identify dead or stale modules only after exact caller/reference search. |
| Explicitly not authorized | No source, schema, route, policy, permission, package, workflow or test change; no test/Actions, database/migration, runtime/browser/provider/deployment, branch/ref/PR manipulation, module promotion or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (G168: dormant module caller map and default-suite stale test blockers)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Baseline | Exact current main before G168: 503a17bbc70b3f2ebf5195d5140897643f875ec8; complete recursive tree. Re-read server.mjs, first-slice-crm-runtime.mjs, crm-http.mjs, Local Admin server/BFF, package scripts, targeted source/test files and root source-tree workflow. No runtime or test was executed. |
| Active call graph | Event Core server composes employee login/session, first-slice CRM, form ingress and voice transcription. First-slice CRM composes lead/task/contact scope, CRM interaction, assignment, manual lead intake, employee directory, real-estate catalogue and Buyer Matching. Local Admin is loopback-only; configured Event Core proxy mode disables Local JSON demo APIs, while unconfigured mode uses synthetic LocalJsonRepository. Local Admin server does not construct its PostgresRepository. |
| Dormant modules confirmed by caller search | Calendar repository/event, deal lifecycle/document register, Finance repository/read model, attachment repository/storage/scanner, global search, workflow/outbox/effect, metadata/relations/record pages, background worker/scheduler, credential lifecycle and other isolated modules have source and often tests, but are not composed by current server/first-slice runtime unless explicitly listed above. Scheduler has a separate source entrypoint/repository but no package start script; no worker/scheduler start script is exposed. Current route/BFF and Implementation Catalog remain authoritative. |
| Historical false-positive audits | BUYER_JOURNEY_VERTICAL_TRACE has a G154 correction limiting its calendar/deal route claims to the feature branch. FINANCE_UI_BFF_EVENT_CORE_CONTRACT_AUDIT has a current-main reconciliation that explicitly removes Finance from current runtime/BFF. MASTER_READINESS_AND_IMPLEMENTATION_CONTROL is explicitly marked superseded in docs/INDEX; its old credential-runtime composition claim is not current. KEEP these as historical evidence; do not use their old call graphs. |
| Default-suite selection | Event Core package test command is `node --test --test-concurrency=1 tests/*.test.mjs` (122 files). Root source-tree CI invokes `npm test` for Event Core across Node 22.23.4/24/26 after lockfile-sidecar validation. |
| Confirmed stale default tests | At least five current `*.test.mjs` files are inconsistent with current main and active migration layout: `crm-calendar-event-properties.test.mjs` reads top-level 057 (only under deferred/pr151) and asserts calendar HTTP/UI wiring; `crm-calendar-event-idempotency.test.mjs` reads top-level 074 (only under deferred/pr154) and asserts calendar routes/UI; `crm-showing-feedback-source.test.mjs` reads top-level 063/064 (only under deferred/pr154) and asserts showing-feedback runtime/HTTP/BFF/UI composition; `crm-attachment-scan-gate.test.mjs` reads top-level 058 (only under deferred/pr151); `deal-assignment-finance-contract.test.mjs` reads top-level 026/028/066–068/072–073 (deferred only) and asserts deal/document/finance runtime, HTTP and BFF composition absent from current main. These paths are confirmed absent from active sql/ and present only in deferred donor directories. Because these are included by the default `tests/*.test.mjs` glob, the suite will fail if execution reaches these tests; this is a static conclusion, not an observed test run. |
| CI implication | Root source-tree CI first validates lockfile sidecars; G159 already records the stale Event Core server lockfile hash. If that blocker is resolved, the same workflow's default npm test step includes the stale tests above, so another deterministic failure surface is expected. No workflow was triggered. |
| Acceptance boundary | Static call-graph, package-script, test-path and tree checks only. No tests/Actions, Node/npm, package installation, server, HTTP, browser, PostgreSQL, database, migration, worker, scheduler, provider or deployment. |
| Disposition | KEEP dormant source/tests as provenance until a complete subsystem decision. Mark the five default-suite tests as UPDATE/POSTPONE candidates for later owner-authorized reconciliation; do not move deferred SQL into active root or fake runtime composition merely to satisfy tests. No source, test, SQL, package or workflow changed. |
| Next action | Continue G169 with a test-to-source and route-to-BFF consistency audit for the remaining default-suite contract tests, then produce a bounded list of tests that assert branch-only features or deferred SQL paths. Reconcile test intent against current capability status before any test edit or feature promotion. |
| Explicitly not authorized | No tests/Actions, source/test/SQL/package/workflow change, migration, database, runtime/browser/provider/deployment, branch/ref/PR manipulation, module promotion or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (G169: default test evidence-level and route-to-BFF consistency)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Baseline | Current main before this checkpoint: b3f3aac39fa4c206f93882d5c0187d033c3f700e. Static review of representative default-suite tests, source imports, server composition, CRM HTTP and Local Admin proxy allowlist. No test or process executed. |
| Active-surface tests | server-wiring.test checks source composition statically. first-slice-crm-runtime.test exercises the composed handler and Node HTTP with fake pools/repositories; crm-http.test exercises handler contracts with mocks. Local Admin event-core-bff-http-contract.test starts the Local Admin process and a synthetic Event Core HTTP server to verify proxy/CSRF boundaries. These are useful source/contract/in-process checks, not PostgreSQL, browser, deployed-server or production acceptance. |
| Dormant-module unit tests | Calendar availability, showing-feedback repository, deal lifecycle/document register, Finance repository/read model, attachment repository and employee credential runtime tests validate isolated modules with fake pools or pure dependencies. They do not prove that the module is imported by server.mjs, composed by first-slice-crm-runtime, dispatched by crm-http, allowlisted by the BFF or available in the UI. Keep their result classification as MODULE_CONTRACT / NOT_RUNTIME_ACCEPTANCE. |
| Global search | crm-global-search-interactions.test checks repository SQL patterns and UI rendering/navigation only. It does not assert an Event Core HTTP route or Local Admin BFF route; current server composition does not mount a global-search route. Treat it as source/UI contract only, not a working search capability. |
| Credential/logout/MFA | employee-credential-runtime.test validates pure runtime object composition, but server.mjs does not instantiate it. employee-logout-http.mjs is not imported/mounted. MFA source modules are present, but employee login runtime returns the deferred 404 seam; Local Admin proxy exposes POST login only. No complete employee provisioning/logout/MFA workflow is accepted. |
| Worker/scheduler | background-worker.mjs and job-scheduler.mjs are standalone process entrypoints with their own pools; neither has a package start script or current supervised process contract. Their repositories/tests are not evidence that a worker/scheduler is deployed or running. The worker's attachment recovery only resets stale scanning claims when schema exists; it does not scan files or make attachments available. |
| Route/BFF comparison | Current Event Core crm-http and Local Admin BFF share the bounded first-slice route family for leads/tasks/assignment/interactions/catalogue/Buyer Matching; BFF adds login and does not expose contact list/detail, logout/MFA, calendar/showing, deal/document, Finance, attachments, workflow or global search. Contact list remains 404; direct contact detail remains assigned-lead scoped. |
| Test classification | Keep tests in the repository. Label test evidence by level: static source assertion, pure/module contract, mocked HTTP, synthetic Node HTTP/BFF, PostgreSQL assertion helper, live PostgreSQL acceptance, browser acceptance and production/deployment acceptance are distinct. Only exact executed artifacts can advance a gate. |
| Disposition | KEEP module tests as source-level regression assets; UPDATE evidence classification only. The five stale tests from G168 remain UPDATE/POSTPONE candidates. No route, test, module, BFF, worker, scheduler or package change. |
| Acceptance boundary | Static test-source/import/route review only. No tests/Actions, Node/npm, package installation, HTTP process, browser, PostgreSQL, database, migration, worker, scheduler, provider or deployment. |
| Next action | Continue G170 with the remaining source-to-route/action permission trace and package/process entrypoint inventory, reconcile every exposed BFF route against current Event Core handler and named-action policy, then consolidate all discovered dormant/blocked capabilities into one final disposition matrix. |
| Explicitly not authorized | No tests/Actions, source/test/route/BFF/permission/package/workflow change, DB/migration, runtime/browser/provider/deployment, branch/ref/PR manipulation, module promotion or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (G170: named-action, route/BFF and process-entrypoint trace)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Baseline | Current main before this checkpoint: 014e93fa91130638421b206d20204b7f8a155121. Re-read authz.mjs, crm-http.mjs, employee-login-runtime.mjs, http-server.mjs, first-slice-crm-runtime.mjs, Local Admin BFF route table and existing authorization route-scope trace. Static only. |
| Action policy | authz.mjs defines 13 first-slice named actions. Writes with explicit checks include lead.create, lead.assign/reassign via assignment runtime, interaction.record_and_followup, task.status.complete/cancel, catalog.read/manage, buyer_requirement.update and buyer_shortlist.add/update. Resource scope and transactional invariants remain independent. |
| Lead reads | GET /api/crm/leads list/detail branches do not call authorizeAction. The action map contains lead.read.assigned and lead.read.agency but neither is invoked by these handlers. Repository methods still apply manager agency-wide or agent assigned-lead SQL scope. This is a policy-to-code traceability gap, not proof of unscoped reads. |
| Task reads | GET /api/crm/tasks list/detail do not call authorizeAction. D-05's task.read.visible key is absent from authz.mjs; task repository still applies assignee/current-lead-owner predicates. Record as a named-action gap; do not infer missing SQL scope. |
| Contact read | GET /api/crm/contacts/:id has no named action call. D-05's contact.read.via_assigned_lead key is absent from authz.mjs; contact repository restricts detail to an agent with a currently assigned lead. The route is not exposed by Local Admin BFF. Contact list remains 404. |
| Buyer Matching read | GET /api/crm/leads/:id/buyer-matching checks agent/manager role and repository lead scope but no named action. D-05 does not define a buyer.matching.read mapping; reusing lead.read.* or adding a dedicated action requires owner/policy decision. Buyer requirement and shortlist writes do use named actions. |
| Agent directory | GET /api/crm/agents uses manager role and lead.assign action authorization. This is the current implementation; a dedicated directory-read action has not been introduced. |
| BFF and MFA | Local Admin BFF auth allowlist is POST /api/auth/login only. CRM allowlist covers me/agents/leads/tasks/assignment/interactions/catalogue/Buyer Matching. It excludes direct contacts, logout, MFA, calendar/showing, deal/document, Finance, attachments, workflow and global search. Event Core's MFA handler is a deliberate 404 mfa_deferred stub; logout handler source is not mounted. |
| Process entrypoints | Event Core package exposes start, migrate, tests and first-manager bootstrap. background-worker.mjs and job-scheduler.mjs are standalone Node entrypoints with their own DB pools, but no package start scripts or current supervisor/process contract. No worker/scheduler was launched. |
| Existing security trace precedence | KEY_OS_AUTHORIZATION_ROUTE_SCOPE_TRACE already records the same lead/task/contact/Buyer Matching read gaps, current route table and G134/G137 corrections. KEY_OS_AUTHORIZATION_MATRIX_AUDIT remains partial, not certification. G170 records a current-source cross-check; it does not replace those specialist traces. |
| Disposition | KEEP existing route/action policy and traces; do not invent or grant missing actions. Record read-action gaps as OPEN / POLICY-TO-CODE TRACEABILITY, while preserving the independent SQL scope boundary. Keep BFF exclusions and process-entrypoint limitations. No code, route, policy, permission, package or workflow changed. |
| Acceptance boundary | Static source, route, action-map, BFF and package-script review only. No tests/Actions, Node/npm, package installation, HTTP, browser, PostgreSQL, database, migration, worker, scheduler or deployment. |
| Next action | Continue G171 with the remaining route/action field-projection and native-data policy cross-check, then consolidate the final cross-directory dispositions and unresolved dependencies. Do not start implementation or run acceptance without a new explicit owner decision. |
| Explicitly not authorized | No new action grants, route/BFF/UI changes, source/test/SQL/package/workflow changes, tests/Actions, DB/migration, runtime/browser/provider/deployment, branch/ref/PR manipulation, module promotion or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (G171: native-field projection and specialist security-document reconciliation)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Baseline | Current main before this checkpoint: d74991075c84ac91f4802a95215af03e67373f05. Re-read native field classification, D-05 policy, authorization route-scope trace, CRM route/action matrix, specialist showing/attachment/finance trace and exact current source projections. |
| Lead/contact projection | Agent lead list/detail joins contact name/phone/email only for assigned leads. Manager lead list/detail projection omits contact ID and contact PII. Direct contact detail returns id/name/phone/email/timestamps only for an active agent with at least one currently assigned lead; no contact list/search or BFF proxy exists. Manager contact-detail remains an open UX/API decision, not an implied manager permission. |
| Task/interaction fields | Agent task projection includes contact_id/lead_id and task description, scoped to task assignee OR current lead owner; it does not include contact name/phone/email. Interaction notes are free text, scoped to assigned lead. Manager task/interaction-note access is not part of current first slice. Content/retention policy for free-text notes/descriptions remains open. |
| Catalogue FIELD-05 | Developer phone/email are returned by current catalogue read projection to agents and managers. Owner decision remains OPEN. Dormant global-search code also matches developer phone/email, creating a match/no-match discovery side channel if ever mounted; global search is not currently exposed. Do not silently redact or widen. |
| Generic record/relations | Generic record and lead-relations repositories are not composed/routed. Their manager projections include contact PII, interaction notes, task descriptions and deal metadata, broader than current owner-approved manager lead projection. Keep SOURCE_ONLY / NOT_COMPOSED / NOT_ROUTED / NOT_APPROVED; do not activate without explicit manager field policy, per-endpoint scope, mutation audit and negative acceptance. |
| Attachment decisions | FIELD-01 review feedback projection is resolved at source. FIELD-02 property attachment read scope and FIELD-03 former booking-agent read-only deal access are OWNER-APPROVED / SOURCE-FIXED, but attachment/deal/document routes are not mounted/BFF-exposed in current main. FIELD-04 manager contact detail remains open; FIELD-05 developer contact visibility remains open. Non-uploader attachment deletion and free-text retention remain open. No current attachment exposure is implied. |
| Specialist document corrections | Appended current-main decision-status addendum to KEY_OS_CRM_ROUTE_ROLE_ACTION_MATRIX_2026-12-12.md (supersedes its older FIELD-02/03 open wording while retaining route-unmounted boundary). Appended current-main branch-scope addendum to KEY_OS_SHOWING_ATTACHMENT_FINANCE_CONTRACT_TRACE_2026-12-12.md (its MATCHED rows belong to feature/key-os-phase2-won-milestone-ui, not main). Native Field Classification, Route Scope Trace and Negative Test Inventory already contain current corrections and were retained without redundant edits. |
| Other open policy | Read-action wiring gaps from G170 remain. Calendar read policy, analytics/KPI/reporting read scope, Buyer Matching read-action mapping, shortlist transition graph, FIELD-04/05, free-text handling and non-uploader attachment deletion remain open as separately recorded. No permission is inferred from UI, role name, BFF or repository source. |
| Disposition | KEEP specialist traces as historical/source evidence; UPDATE only the two stale status boundaries above. No MERGE/DELETE, route, field, policy, source, schema, permission or test change. |
| Acceptance boundary | Static SQL projection/source/doc review only. No tests/Actions, Node/npm, HTTP, browser, PostgreSQL, database, migration, storage, scanner, finance operation or deployment. |
| Next action | Continue G172 with a consolidated disposition matrix for all reviewed docs, audits, configs, scripts, tests, spikes and deferred SQL; then continue unreviewed source/configuration families. Preserve every file until references and provenance are checked. |
| Explicitly not authorized | No code, route, field, policy, permission, test, SQL, package or workflow change; no tests/Actions, database/migration, runtime/browser/provider/deployment, branch/ref/PR manipulation, module promotion or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (G172: consolidated disposition matrix for reviewed repository families)

| Field | Current record |
|---|---|
| State | ACTIVE — PARTIAL CONSOLIDATION ONLY. Full repository inventory is not complete. |
| Baseline | Current main before this checkpoint: 9fa048a2018a0d99602f8b6e02c98f84ec349607. Consolidates only the families reviewed in G156–G171; does not certify every candidate/source/config/test file. |
| Release Control / Implementation Catalog / Source Manifest | **KEEP.** Release Control §3C is the sole work-order authority; Implementation Catalog is current source/wiring authority; Source Manifest is a dated snapshot. Do not create a parallel backlog or treat the JSON manifest as live-generated. |
| Repository inventory / PR / branch records | **KEEP.** Branch inventory, PR consolidation/preservation/technical registers and cleanup inventory retain provenance. Live PR totals belong to G156 refresh; historical register counts remain dated snapshots. No branch/ref/PR deletion, merge or force-push authorized. |
| Historical audits / recovery / acceptance | **KEEP** as dated evidence. Add or retain narrow current-main precedence notices where old branch claims conflict. Gate A remains PREPARED / NOT EXECUTED / RELEASE BLOCKED; historical PASS evidence remains exact-SHA only. No test/DB/deployment acceptance inferred. |
| Root docs / navigation / passport | **KEEP** README, AGENTS, CONTRIBUTING, docs/INDEX, Working Agreement and archive README. **UPDATE** Project Context Passport technical availability clarification already committed. Link checks found no broken file links; business-plan/source/ is an existing empty directory. |
| Archive / release evidence / branch manifest | **KEEP** archived workflows, manifests, checksum sidecars and evidence outputs as historical provenance. Do not reactivate archive workflows or overwrite tracked evidence. Stale Event Core lockfile sidecar remains a CI blocker. |
| Spikes / design proposals | **KEEP / POSTPONE promotion.** Contact Identity, First CRM Cycle, Lead Assignment and Session Resolver remain isolated proof/design material. Twenty comparison is preliminary; no platform choice. RC-0.3 remains owner-deferred. |
| Candidate scripts / package / environment | **KEEP.** Do not run baseline helper (overwrites tracked evidence), V46.8 builder, first-manager bootstrap or Local Admin internal migrator. Preserve stale Event Core migration acceptance harness finding and Local Admin target-guard hazard. No config edits. |
| Local Admin historical docs | **KEEP** as 2026-10-23 standalone Local JSON/PostgreSQL design provenance; do not treat as current architecture/policy. Current Local Admin is UI/BFF, Event Core owns CRM persistence. |
| Deferred SQL / PR migration donors | **KEEP / POSTPONE promotion or deletion.** 70 donor entries, colliding numeric prefixes and variant schemas. Active manifest 001–025 is the only current migration sequence. No flattening, globbing, migration application or deletion. |
| Source modules / tests | **KEEP** all current source and test assets. Uncomposed modules remain SOURCE_ONLY / NOT_MOUNTED. Tests are classified by evidence level. Five stale default-suite tests are UPDATE/POSTPONE candidates pending authorized reconciliation; do not promote dormant routes or move donor SQL to make them pass. |
| Security / route / native field docs | **KEEP** specialist traces; **UPDATE** current-main status addenda already added to CRM Route Role Action Matrix and Showing/Attachment/Finance trace. Open policy-to-code gaps and FIELD-04/05/free-text/attachment deletion decisions remain open. Do not grant permissions. |
| MERGE / DELETE | **NONE APPROVED** in the reviewed families. No content was deleted or merged. Every removal remains postponed until provenance, references and dependency graph are checked. |
| Sequence integrity | Duplicate historical IDs include G149, G156 and now G162; G157 and G161 were already present before those later checkpoints. No renumbering or history rewrite. Current continuation uses G172. |
| Next action | Continue G173 with the remaining unreviewed Event Core and Local Admin source modules/tests and application/UI files; then inventory remaining candidate/release/archive/configuration files and reconcile all references. Only after full coverage, produce a repository-wide final disposition table. |
| Explicitly not authorized | No feature implementation, test/Actions, DB/migration/bootstrap, runtime/browser/provider/deployment, config/package/workflow changes, branch/ref/PR manipulation, module promotion, merge or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |



### Authoritative session checkpoint — 2026-12-24 (G173: Event Core / Local Admin source, UI and default-test reconciliation)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Baseline | Exact main before this checkpoint: a0dd405c41b7ef178f45d1cd8ba60f3611596e0a; recursive tree remains complete at 917 blobs. G173 reconciles 130 Event Core source modules, 8 Local Admin source modules, 4 public UI files and the default test globs against the current Implementation Catalog and Source Manifest. |
| Event Core composition | First-slice mounted source: login/session, leads/tasks/assignment/interactions, manual purchase intake, developer/project/property catalogue, Buyer Matching and voice transcription HTTP handler. Runtime/provider/browser acceptance remains NOT_RUN. Calendar/showings, advanced CRM/search/saved views/metadata/relations, analytics/KPI, marketing, attachments and workflow/notification producer chains remain SOURCE_ONLY / NOT_MOUNTED. Deal/document lifecycle and Finance remain partial schema/repositories, not mounted. Worker/scheduler entrypoints are separate and have no current supervisor contract; object-capability registry variants remain unselected. |
| Local Admin source | Active: server.mjs and event-core-auth-proxy.mjs. Local JSON service/store/pagination are LOCAL_DEMO_ONLY and disabled when Event Core proxy mode is active. PostgresRepository and migration-integrity are not imported by the current server and remain dormant legacy adapter source. The db:migrate:internal command retains the G162 target-database guard hazard. |
| Local Admin UI | app.js exposes first-slice CRM plus Buyer Matching and catalogue, with CRM calls aligned to the BFF allowlist. It has no Finance, marketing, calendar/showing, attachment, deal-document, global-search or generic record-page UI. auth-ui.js retains activation/reset and MFA route references, but the BFF forwards login only; manager employee-provisioning UI is absent. Treat those fragments as unavailable/unwired. |
| Test inventory correction | G172's partial matrix said five stale default-suite files. G173 static inspection expands this to 15 expected-failure candidates: six Event Core files (the five G168 tests plus first-crm-lifecycle-http-contract.test.mjs, which expects an unmounted timeline route) and nine Local Admin files (bff-http-integration, auth-ui-contract, catalog-ui-request-sequence, crm-record-tab-deep-link, crm-ui-request-sequence, finance-overview-request-sequence, finance-payment-execution-boundary, lead-list-request-sequence, marketing-attribution-ui-contract). The Local Admin suite's 20-file default glob selects these; static source markers/routes are absent. This is not an observed test run. |
| Test scope | Four Local Admin BFF tests remain source-consistent: event-core-auth-proxy, event-core-bff-http-contract, catalogue-bff-http-integration and auth-proxy-mode.integration. Local JSON tests validate demo mode; Local Admin Postgres/migration tests validate a dormant adapter, and PostgreSQL integration tests are environment-gated. The Event Core UI test test_voice_controller_cloud.cjs is tracked but omitted from the root npm test command. |
| Disposition | KEEP all source, UI and test files. Mark unmounted Event Core modules SOURCE_ONLY / NOT_COMPOSED / NOT_ROUTED; Local JSON DEMO_ONLY; Local Admin Postgres adapter DORMANT. Mark the 15 mismatched tests UPDATE/POSTPONE candidates pending authorized test reconciliation; do not activate routes or promote SQL to satisfy tests. Inventory addendum committed in Repository Cleanup Inventory §13.1G173. |
| Acceptance boundary | Static source, route, UI marker, package-glob and test-selection review only. No tests/Actions, Node/npm, package installation, HTTP server, browser, PostgreSQL, database, migration, worker, scheduler, provider or deployment. |
| Next action | Continue G174 with the remaining root CFO source/kernel/tests, exact archive/release artifact provenance and final root configuration/reference closure. Then reconcile the remaining unreviewed candidate/release/archive/configuration families before declaring the inventory complete. |
| Explicitly not authorized | No code/UI/test/SQL/package/config/workflow change, test/Actions, database/migration/bootstrap, runtime/browser/provider/deployment, branch/ref/PR manipulation, module promotion, merge or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G174: root CFO workstream and release/archive/configuration provenance)

| Field | Current record |
|---|---|
| State | ACTIVE — NOT COMPLETE. |
| Baseline | Exact main before this checkpoint: c14bcb1cd7a9769a2e779e2a7dba0f22541f7580; recursive tree remains complete at 917 blobs. G174 reviewed the 13 root CFO/Finance files, seven workflow paths plus PR template, 12 internal release artifacts and 29 archive files. |
| CFO workstream | Four apps/cfo-cockpit files, four src/finance modules and five tests/finance files are an isolated CFO demo/calculation kernel, not Event Core Finance runtime. CFOCockpit accepts optional financeRegisters; absent registers show an explicit no-factual-data state. The JSX has no network fetch/XHR/WebSocket call; legacy demo records persist in localStorage. The exact-money kernel, adapters and bounded snapshot parser consume supplied/synthetic data only. No CRM/bank source, authentication, upload store, ingestion audit or primary-document confirmation is connected. |
| CFO tests | Five root finance test files cover adapters, exact RUB arithmetic, view-model, snapshot and no-data semantics with synthetic fixtures. README/CI documentation describes 62 checks and JSX bundle validation; no Actions/test execution is claimed. |
| Release artifacts | releases/internal has five dated ZIPs and seven sidecars. Five sidecars hash their ZIPs; two POSTGRES16_LOCKFILES sidecars hash three package-lock files. The 2026-11-01 sidecar expects server lockfile SHA 5eba221a..., while current server lockfile differs (current hash prefix 3cbada53). Both sidecars remain dated provenance. ZIP bytes were not extracted or independently rehashed. |
| Archive | 29 blobs include three audit ZIPs, archived CI bootstrap assets, legacy business/CFO/financial material, skills and reference libraries. archive/README states the audit ZIPs were not unpacked and PR #188 removed the exact duplicate BUG_DIAGNOSTICS archive. No further deletion or archive workflow reactivation. |
| Workflows/config | Seven current workflows plus PR template; G85/G159 root workflow and environment/config checks remain authoritative. Workflow presence is not execution evidence. README/INDEX preserve the single-source hierarchy and PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY status. Source Manifest remains a dated snapshot at audited_commit 29241533427ff03d88a3906ab22f3d7b5ca5c465; its 917-file counts still match current tree but are not regenerated by docs-only commits. |
| Disposition | KEEP all 13 CFO files, 12 release artifacts, 29 archive files, workflows, PR template and root configuration. No CFO integration, checksum regeneration, ZIP extraction/rehash, workflow/config edit, merge or deletion. G174 inventory is in Repository Cleanup Inventory §13.1G174. |
| Acceptance boundary | Static source, README, workflow path, sidecar text and recursive tree inspection only. No tests/Actions, Node/npm, package installation, network integration, browser, ZIP extraction, PostgreSQL, database, migration, provider or deployment. |
| Next action | Continue G175 with a final current-main coverage reconciliation across candidate subtrees, docs per-file register, workflow/config inventory, branch/PR provenance and all G156–G174 checkpoints. Identify any remaining unreviewed files and produce the final KEEP / UPDATE / MERGE / POSTPONE / DELETE disposition. Do not claim completion until every tracked file is accounted for. |
| Explicitly not authorized | No code/UI/test/SQL/package/config/workflow change, test/Actions, database/migration/bootstrap, runtime/browser/provider/deployment, branch/ref/PR manipulation, module promotion, merge or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |


### Authoritative session checkpoint — 2026-12-24 (G175: final tracked-tree and provenance reconciliation)

| Field | Current record |
|---|---|
| State | **REPOSITORY INVENTORY COMPLETE AS OF THIS MAIN SHA.** Product/release acceptance remains incomplete. |
| Baseline | Exact main before this checkpoint: 10aa372eebd603bfc1e560c120df245f10ade513; recursive tree complete (truncated=false). |
| File coverage | 917 tracked blobs accounted: candidate 559, docs 252, archive 29, releases/internal 12, spikes 36, .github 8, root CFO/UI/Finance files 13 and root governance/config files 8. Candidate is 465 Event Core + 74 Local Admin. The Source Manifest's dated 917-file counts still match; its audited_commit remains 29241533427ff03d88a3906ab22f3d7b5ca5c465. |
| Docs register | Historical §12 per-file register has 250 unique paths at its exact snapshot commit. Current docs/ has 252; direct comparison found exactly two later research docs missing from that snapshot and no stale/extra register paths. Added current-main supplement in Repository Cleanup Inventory §13.1G175: lead closure/work-state proposal (partially approved research) and lead lifecycle decision reconciliation (partial conceptual approval; implementation remains gated). Historical 250-file register/counts were not rewritten. |
| Live refs | 233 unique branches, 199 unique PRs, 13 open PRs: #209, #204, #202, #201, #196, #192, #187, #186, #184, #183, #182, #181, #180. Direct-main open PRs: #209, #192, #180; the other ten remain on dependent branches. No ref or PR operation performed. |
| Final disposition | KEEP all 917 tracked files and provenance. UPDATE only the two-file docs register supplement. MERGE none. POSTPONE RC-0.3, Gate A, database/migration acceptance, dormant modules, deferred SQL, test-suite reconciliation, CFO integration and runtime/provider acceptance. DELETE none. The 15 static default-suite mismatches and omitted test_voice_controller_cloud.cjs remain identified, not repaired. |
| Completion boundary | Repository inventory is complete at the file/family/provenance level for this main SHA. This does not certify tests, runtime, database state, security acceptance or production readiness. No source, test, SQL, package, configuration, workflow, branch, ref or PR changed. |
| Next action | Return to the next active Release Control task without repeating repository inventory. Keep RC-0.3 DEFERRED BY OWNER. If main changes, update the exact tree/PR snapshot before relying on these counts. |
| Explicitly not authorized | No feature implementation, test/Actions, database/migration/bootstrap, runtime/browser/provider/deployment, branch/ref/PR manipulation, module promotion, merge or deletion. **RC-0.3 remains DEFERRED BY OWNER.** |


### G175 supplement — exact path-set and manifest content-drift reconciliation (2026-12-24)

The G175 final inventory baseline was fefa06fff0c05d2a3fae48bdf6ded015535ceb89. The branch inventory refresh and specialist-document corrections advanced main to 57ff47f0f95b140476db4f43175275ecfb8b1cc2. Recomparison against the Source Manifest's audited_commit 29241533427ff03d88a3906ab22f3d7b5ca5c465 confirms: 917 blobs in both trees; zero added paths; zero removed paths; 176 changed blob contents (152 docs, 15 candidate, 7 spikes, README and CHANGELOG one each). The only changed candidate source file is lead-assignment-repository.mjs; its diff is comment-only and changes no behavior. Thus the manifest's dated inventory counts remain valid, but its source/content baseline is not a live hash mirror. The 250-file docs register plus two identified research additions reconciles exactly to 252 current docs paths. The G175 branch inventory supplement records current live ref/PR counts and compare results. No source, schema, package, workflow, branch or PR changed as part of this verification; no tests/Actions/runtime/DB/deployment executed.


### Authoritative session checkpoint — 2026-12-25 (G176: current-main branch/PR synchronization baseline)

| Field | Current record |
|---|---|
| Owner direction | On 2026-12-25 the owner explicitly authorized autonomous decisions and set the current objective to bring the repository into a coherent state against main, including branches, documents and files. This starts the branch-to-main reconciliation phase within §3C; it does not reactivate RC-0.3 or authorize tests, database/migration execution, deployment or production acceptance. |
| Current main | bfef6bfaf934bdd956cce42bbeb80b236cc13721. Parent: bc48a3e9113947f67772ac09b362905afbe2ab1b. The three commits after G175 are documentation-only: 57ff47f refreshes the branch/PR inventory, bc48a3e records the exact manifest drift check in this control, and bfef6bf records the same check in Repository Cleanup Inventory. No application-source path changed in these commits. |
| Live repository refs | Re-read all three branch API pages: 233 unique refs (100 + 100 + 33). All 233 branch names are present in the complete branch register. 232 non-main branch tips match their recorded 12-character SHA exactly; only main advanced. The G175 live snapshot recorded main at bbb20b86db5649615782f5f117d944ff26fc7e5e. The complete per-ref table comparison confirms that all 232 non-main live tips match their recorded SHA prefixes; no current live branch name is missing from the register. |
| Live PR records | 199 total: 139 merged, 47 closed-unmerged, 13 open; all 13 open PRs remain Draft. All 13 open head refs match their current branch tips. The existing base/head dependency graph is unchanged. |
| Main-based open PR comparisons | Against current main bfef6bf: #209 = 9 ahead / 1,433 behind; #192 = 5 ahead / 1,667 behind; #180 = 6 ahead / 1,667 behind. All are divergent, not fast-forward candidates. |
| Stacked candidates | #181 25/0, #182 10/0, #183 7/0, #184 32/0, #186 5/0, #187 67/0, #201 4/0, #202 5/0 and #204 63/0 relative to their declared dependency-base tips. This is stack-relative, not main-relative. #204 is 224 ahead / 1,667 behind main. |
| Separate dirty candidate | #196 is 12 ahead / 64 behind its current base branch #187 (not its stale PR metadata base); it remains BLOCKED / DIRTY. Against main its compare is 115 ahead / 1,682 behind. Preserve its distinct event-level behavior; do not force-push, close or merge. |
| #209 blocker | Current PR #209 head contains five exported declarations of createRealEstateCatalogRepository (lines 889, 1774, 2679, 3564 and 4461; 4,611 lines / 297,310 bytes). Current main contains one declaration (line 137; 287 lines / 18,661 bytes). Raw #209 is BLOCKED / DO NOT MERGE. Preserve the remaining six-file security/projection donor work; reconstruct the catalogue file from current main plus only the intended change before a future candidate review. |
| #192 / #180 / calendar stack | #192 remains a distinct Buyer Matching hardening donor (8 files; 216 additions / 6 deletions); tests are NOT RUN. #180 remains the sparse migration-ledger prerequisite (2 files; 73 additions / 44 deletions), not a standalone merge. #181–#187 and #201–#204 remain one dependent calendar/showing/AP-01 stack; #204 preserves deferred AP-01 SQL and active migrations 001–025. No candidate is accepted for merge or release. |
| Non-open refs | The 22 backup refs (21 unique SHAs) remain provenance and are ancestor-only per the prior full compare. The 15 divergent non-backup unassociated refs retain their semantic-review dispositions; two behind-only refs remain historical ancestors. The 47 closed-unmerged PR heads remain preserved pending unique-change mapping. Merged-PR-head technical deletion candidates are not auto-deleted. |
| Synchronization decision | Do not move all branch tips to main: doing so would erase independent candidate/provenance history. Do not raw-merge stale candidates. The safe sequence is to preserve each ref, map unique changes to current main, rebuild only approved active candidates from current main, then test on exact candidate SHAs when Actions/Node/PostgreSQL capacity and authorization permit. Historical/backup refs remain immutable until their provenance and retirement capability are settled. |
| Actions taken | Read-only live ref/PR refresh and exact #209 file comparison only. No branch/ref/PR update, merge, close, force-push or deletion. No tests, Actions, package installation, database, migrations, runtime, browser or deployment. |
| Next active item | BRANCH-SYNC-01 — reconcile the three main-based candidates (#209 donor reconstruction, #192 Buyer Matching hardening, #180 migration-ledger foundation) against current main, starting with the smallest bounded source diff and preserving every original head. Then resolve the dependent #181–#204 stack as one chain and #196 separately. Keep RC-0.3 DEFERRED BY OWNER. |

G176 boundary: this checkpoint refreshes the synchronization baseline; it does not claim that branches are already synchronized or that any PR is merge-ready. Product remains PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY.


### Authoritative session checkpoint — 2026-12-25 (G177: post-G176 current-main comparison refresh)

| Field | Current record |
|---|---|
| Main baseline | bfbfb8616c4b942c2bcbfc5791373603654f56d3. This is the main HEAD after five G176 documentation-only commits (a996d25, d15a4e5, 7211974, b549250, bfbfb86); no application-source path changed in those commits. |
| Branches and PRs | Live inventory remains 233 unique branch refs and 199 PRs (139 merged, 47 closed-unmerged, 13 open; all 13 open Draft). All current branch names remain represented in the branch register; 232 non-main branch tips match the last complete per-ref SHA table. All 13 open PR head refs match their current branch tips. |
| Current main-based comparisons | #209 9 ahead / 1,438 behind (7 changed files); #192 5/1,672 (8 files); #180 6/1,672 (2 files); #204 224/1,672 (58 files); #196 115/1,687 (38 files). All are divergent from main. #196 is separately 12 ahead / 64 behind its current base branch #187 and remains DIRTY. |
| Merge/rebase decision | No PR is a safe fast-forward. #209 remains blocked by five duplicate catalogue repository declarations; #192 and #180 remain untested donors; #204 is a dependent AP-01 deferral stack, not a standalone merge; #196 remains dirty against its moving base. Preserve all heads and dependencies. |
| Action boundary | This is a fresh compare-only refresh after G176 documentation commits. No branch/ref/PR update, merge, close, force-push or deletion; no tests/Actions/Node/PostgreSQL/database/migration/runtime/browser/deployment. |
| Next active item | BRANCH-SYNC-01 remains active: reconstruct #209's intended non-duplicated donor changes on current main, preserve original #209 head, then reconcile #192 and #180. Do not start RC-0.3. |

G177 confirms that the G176 document updates changed only documentation and did not reduce the divergence of any open candidate. Repository synchronization remains incomplete.


### Authoritative session checkpoint — 2026-12-25 (G178: BRANCH-SYNC-01 / PR #209 donor reconstruction)

| Field | Current record |
|---|---|
| Active workstream | §3C owner-directed branch-to-main reconciliation; BRANCH-SYNC-01. RC-0.3 remains DEFERRED BY OWNER. |
| Main baseline | `7c2f6d72d489880d8a8ff596f57f7aa6fecc5e59`. This was the exact main SHA used as the reconciliation branch parent and PR #210 base. |
| Original PR #209 | Preserved unchanged: still open Draft, head `39092d3fe46b01df102567e5f7e288f722eb6015`, base SHA `97e1389072b29b454dd03606bc438c1714fdd5f4`. Its five duplicate exported catalogue repository declarations remain a hard blocker; raw #209 is not mergeable as a donor. |
| Reconstructed candidate | Created `reconcile/pr209-approved-read-projections-2026-12-25` from the exact current-main baseline. Opened Draft PR **#210** to main: https://github.com/nivsuvorov-wq/Agency/pull/210. Head SHA `44f249aed1c4523294d163616566268bf2f56408`; 9 commits from main (7 reconciliation commits plus the 2 subsequent policy/test completions), 7 changed paths. PR #210 is not merged and is not release acceptance. |
| Reconstructed scope | Current-main based, bounded changes: role-specific named lead-read checks for lead list/detail, Buyer Matching GET and agent-only contact detail; fail-closed missing/denied policy with 503 preserved; Buyer Matching requirement/shortlist SQL and suggestion response projection; removal of internal actor IDs from catalogue read projections while preserving contact fields and optimistic version; task read projection narrowed to fields consumed by current first-slice UI; regression tests added for policy and projection behavior. |
| Exclusions and preservation | The duplicated catalogue repository body from raw #209 was not copied. No manager contact permission was added. Original #209 head and all pre-existing refs remain untouched. Only the new reconciliation branch and PR #210 were created. |
| Static review | Compared the seven-file candidate diff against current main, inspected raw #209 patches for the relevant routes, and checked the current Local Admin UI contract: task list consumes id/title/status/priority/due_at; Buyer Matching uses shortlist item id/status and suggestion id/project/unit/developer/city/price/currency/matchingV2; catalogue edit forms use version and ordinary business fields, not actor IDs. This is static compatibility review, not runtime proof. |
| Verification boundary | No tests, Node/npm, GitHub Actions, database, migrations, runtime, browser, provider or deployment were executed. PR #210 was opened as Draft only; no merge, close, force-push or deletion. GitHub reported mergeable=false at creation; do not infer merge readiness. |
| Next active item | Continue BRANCH-SYNC-01 with PR #192 Buyer Matching hardening as a separate current-main donor. Preserve #192's original head; inspect its 8 changed files and exact commits, identify unique changes already present in main, then rebuild only non-duplicated and owner-approved deltas. Do not start RC-0.3 or the dependent AP-01 chain yet. |

G178 advances the branch-reconciliation phase by producing a reviewable current-main candidate for the non-duplicated PR #209 changes. It does not synchronize all branches, accept the candidate, or complete repository/product readiness.


### Authoritative session checkpoint — 2026-12-25 (G179: BRANCH-SYNC-01 / PR #192 Buyer Matching reconstruction)

| Field | Current record |
|---|---|
| Active workstream | §3C owner-directed branch-to-main reconciliation; BRANCH-SYNC-01. RC-0.3 remains DEFERRED BY OWNER. |
| Main baseline | `fff1fecb709dd9d562afd393e36a8b7401e52e9d`, including G178's documentation-only records. |
| Original PR #192 | Preserved unchanged: open Draft; head `3cf3d645c3740c1e82610371075d03fb690b0284`; base metadata SHA `bc3a40db8b4572a26bc199c6ab3586837301e5d8`. Its raw branch remains a historical donor, not the current-main integration candidate. |
| Reconstructed candidate | Created `reconcile/pr192-buyer-matching-hardening-2026-12-25` from exact main `fff1fec`. Opened Draft PR **#211** to main: https://github.com/nivsuvorov-wq/Agency/pull/211. Head SHA `d3a84113e6dd3efbadcc2049a7d9d913473392a8`; 8 commits ahead / 0 behind at comparison; 8 changed paths. PR #211 is unmerged and not release acceptance. GitHub reported mergeable=false at creation. |
| Unique source delta | The add-to-shortlist path now locks property, project and developer rows and checks property available + project active/completed + developer active. Current main already had the same eligibility rule for shortlist status transitions, but not for initial add. |
| Test/fixture delta | Added role/capability coverage, inventory eligibility tests, cross-agent and unsupported-role repository coverage, direct HTTP unassigned-lead tests, and bounded top-k ranking-prefix assertion. Corrected the PostgreSQL acceptance fixture from nonexistent/deferred `062` path to existing active `025_buyer_matching_v2_requirement_metadata.sql`; no SQL file was run or changed. |
| UI delta | Added user-readable required-criteria gate, criterion importance/status, confidence labels, held-showing prerequisite and error mapping. Preserved current main's stronger financial/privacy guidance in buyer notes instead of reverting to older donor wording. |
| Compatibility | The direct HTTP test explicitly permits the existing `lead.read.assigned` action, so it remains compatible with the separate PR #210 read-policy candidate. PR #210 and #211 are independent main-based Draft candidates; their shared test-file changes require final combined review before either is merged. |
| Verification boundary | Static diff, existing migration-path tree and UI-contract inspection only. No tests, Node/npm, GitHub Actions, PostgreSQL, database, migrations, runtime, browser, provider or deployment executed. No original branch/PR changed; no merge, close, force-push or deletion. |
| Next active item | Continue BRANCH-SYNC-01 with PR #180 sparse migration-ledger foundation. Inspect its two changed files and exact commits against current main; port only code/document changes that remain valid. Do not execute migrations or tests; preserve #180 and its dependent #181–#204 stack. |

G179 advances the branch-reconciliation phase by producing a separate current-main candidate for the unique PR #192 Buyer Matching hardening. It does not complete synchronization or authorize migration/test execution.


### Authoritative session checkpoint — 2026-12-25 (G180: BRANCH-SYNC-01 / PR #180 sparse ledger reconstruction)

| Field | Current record |
|---|---|
| Active workstream | §3C owner-directed branch-to-main reconciliation; BRANCH-SYNC-01. RC-0.3 remains DEFERRED BY OWNER. Migration execution remains gated. |
| Main baseline | `aba2f11200959da0a4362af52a8a657eabc2eac6`. This is newer than the G179 baseline; G180 uses the live current main, not the historical SHA in G179. |
| Original PR #180 | Preserved unchanged: open Draft, head `6663555eb02ea5367760bbfea0358dee077df6ae`, old base SHA `bc3a40db8b4572a26bc199c6ab3586837301e5d8`. Original test sequence 028/030/032 is obsolete; no original branch or PR was rewritten. |
| Superseding donor | PR #204 contains the later attachment-first sequence and deferred-manifest assertions. Its current head is `c7ff22afe283654e3153607a6a588fc01f4af2e0`; it remains open Draft and is not merged or authorized for merge. |
| Reconstructed candidate | Created `reconcile/pr180-sparse-ledger-current-main-2026-12-25` from exact main. Opened Draft PR **#212**: https://github.com/nivsuvorov-wq/Agency/pull/212. Head SHA `d0ec96754814f20c6a4d27045fbe3ef80ff7a494`; 2 commits ahead / 0 behind; exactly 2 changed files. GitHub reported mergeable=false at creation. |
| Source delta | Migration runner parses immutable numeric filename prefixes, enforces unique strictly increasing IDs and exact legacy 001–025 prefix, checks existing ledger rows against filename-derived IDs, and records pending migrations under numeric IDs rather than array indexes. Source is the sparse-ledger implementation from #180/#204. |
| Test delta | Uses canonical future sequence 028 attachments / 029 calendar / 030 / 032 / 033 / 035; asserts existing 001–025 ledger numbering is unchanged, new IDs are filename-derived and repeat invocation is idempotent. Static contract asserts AP-01 remains in `sql/deferred/ap01/` and active manifest remains exactly 001–025. No SQL or manifest was changed. |
| Verification boundary | Static source, donor and manifest-contract inspection only. No tests, Node/npm, GitHub Actions, PostgreSQL, database, migrations, runtime, browser, provider or deployment executed. No original branch/PR changed; no merge, close, force-push or deletion. |
| Next active item | BRANCH-SYNC-01 completed its bounded donor reconstruction set for #209, #192 and #180. Next reconcile the dependent #181–#204 AP-01 stack as one chain against current main, beginning with an inventory of its unique source deltas and superseded donors. Keep every original head intact; do not activate SQL or merge individual stack members. Then handle #196 separately. RC-0.3 remains DEFERRED BY OWNER. |

G180 completes the three isolated donor reconstructions, not repository-wide branch synchronization. PRs #210, #211 and #212 are independent current-main Draft candidates and require combined review for shared-file interactions before any merge decision. All three are unmerged; tests are NOT RUN.


### Authoritative session checkpoint — 2026-12-25 (G181: BRANCH-SYNC-01 / AP-01 dependency-stack inventory)

| Field | Current record |
|---|---|
| Active workstream | §3C owner-directed branch-to-main reconciliation; BRANCH-SYNC-01. RC-0.3 remains DEFERRED BY OWNER. No AP-01 SQL activation or migration execution. |
| Main baseline | `a21b8eea111dd35682bce4fd1626724784378d9a` (includes G180 inventory and Release Control checkpoints). |
| Calendar foundation | #181 (16 changed files, 31 commits ahead of old base), #182 (7 files, 10 commits), #183 (2 files, 7 commits), #184 (11 files, 32 commits), #186 (3 files, 5 commits), #187 (23 files, 67 commits) form a dependent calendar/showing chain. Their historical PR bases are chained; each compares against current main with a common old merge base and a large behind count. Do not treat individual compare-ahead counts as portable commits or mergeability. |
| Superseded donors | #185 is closed/superseded by #187. #191, #193, #194 and #195 are closed/superseded by #192. #197 and #198 are closed/superseded by #204. #199 and #200 are closed/superseded in the migration-acceptance/runner line. #203 is closed and its filename-version PostgreSQL harness correction is carried into #204. No changes from these closed donors should be replayed independently without checking the consolidated head. |
| AP-01 numbering | #181/#187's earlier active 028 calendar / 030 / 032 / 033 / 035 sequence is superseded. #201 prepares deferred calendar 029; #202 prepares deferred attachment 028; #204 establishes attachment-first order 028 attachments, 029 calendar, 030 showing integrity, 031 still deferred/no-show recontact, 032 event-property links, 033 idempotency, 034 intentionally unused (Buyer Matching V2 metadata already exists as active 025), 035 per-property feedback. |
| #204 consolidated head | Open Draft; head `c7ff22afe283654e3153607a6a588fc01f4af2e0`, base #202 head `1a9a4b2ff7e6ec27c0f5de50e38b5b4c1c4f1e0b`; 27 changed files in its own PR diff. It carries the attachment-first migration deferral, attachment runtime/security changes, PR #197 deal-lifecycle boundary correction, PR #198 AP-01 proposal reconciliation and PR #203 acceptance-harness correction. |
| Manifest and SQL status | Live main manifest is exactly 001–025. #204 head also keeps exactly 001–025. In #204, AP-01 SQL files 028/029/030/032/033/035 exist only under `sql/deferred/ap01/`; active SQL paths for these files are absent. No migration executed. |
| #204 residual gates | ATT-AUTH-RACE-01 source fix uses parent-first deal/lead locking before attachment locking, but concurrency behavior is source-reviewed only. ATT-CLEANUP-01 private storage orphan after failed deletion still lacks a production reconciliation worker/alerting. ATT-DELETE-POLICY-01 non-uploader deletion policy unresolved. ATT-ROUTE-WIRING-01 attachment/deal-lifecycle repositories are not mounted in inspected CRM HTTP/runtime. ATT-UPLOAD-CAPABILITY-01 issued quarantine PUT URL cannot be revoked before TTL; completion rechecks scope. These remain blockers, not accepted behavior. |
| PR #196 | Separate event-level reaction + atomic next-task candidate, 12 commits ahead / 42 behind its #187 base, with five overlapping files in repository, UI and evidence docs. Existing PR body records attempted reconciliation stopped without writes. Preserve its unique event-level behavior and unique `calendar-ui-contract.test.mjs`; do not merge or discard until deliberate conflict resolution against #187/#204. |
| Verification boundary | Static PR metadata, changed-file inventory, manifest reads and source/doc statements only. No tests, Node/npm, GitHub Actions, PostgreSQL, database, migrations, runtime, browser, provider or deployment executed. Automatic Actions runs described in #204 had runner_id=0 and zero steps; not code test results. |
| Next active item | Build a single current-main reconciliation candidate for the #181–#187 calendar/showing source chain plus the superseding #201–#204 AP-01 deferral/security changes. Preserve original PR refs and #196 as separate. First port source/tests/docs in bounded groups, exclude superseded migration SQL/manifest registration, keep canonical AP-01 SQL deferred, and carry the G179/G180 current-main Buyer Matching and sparse-ledger fixes rather than overwriting them. Do not merge; candidate remains Draft pending explicit tests and disposable PostgreSQL/browser acceptance. |

G181 completes the structural inventory of the #181–#204 dependency stack; it does not integrate the feature into main. All original branches and PRs remain unchanged. The next step is a separate current-main candidate reconstruction, not an individual merge of stack members.


### Authoritative session checkpoint — 2026-12-25 (G182: BRANCH-SYNC-01 / current-main AP-01 reconstruction)

| Field | Current record |
|---|---|
| Active workstream | §3C owner-directed branch-to-main reconciliation; BRANCH-SYNC-01. RC-0.3 remains DEFERRED BY OWNER. No AP-01 SQL activation or migration execution. |
| Main baseline used | `4d666795a8f7e5f30d638d5cd88f313d6a11149b` (G181 main, including the G181 Release Control checkpoint). |
| Reconciliation candidate | Draft PR **#213**: https://github.com/nivsuvorov-wq/Agency/pull/213. Branch `reconcile/ap01-stack-current-main-2026-12-25-g182`; head `82ba7ff54ea363d9bfd6f803e23e4b1d1304d8da`; base SHA `4d666795a8f7e5f30d638d5cd88f313d6a11149b`; 3 commits, 57 changed files (+3464 / -462). Created directly from current main; remains Draft and unmerged. |
| Reconstructed scope | Ports the valid source/test/documentation chain from #181–#187 and #201–#204 into one current-main candidate. Adds #210 read-policy/catalogue/task-scope changes, #211 Buyer Matching hardening, and #212 sparse-ledger implementation where files overlap. Original donor PRs and refs remain unchanged except the superseded #196 disposition below. |
| Shared-file reconciliation | `crm-http.mjs` combines #204 calendar/showing routes with #210 role-specific lead-read actions and response projection. `buyer-matching-repository.mjs` retains `property_id` in the shortlist projection because calendar handoff consumes it; shortlist add also checks `external_availability='available'`, active/completed project, active developer, and locks all three rows. `crm-http.test.mjs`, Buyer Matching tests, authz tests and Local Admin `app.js` combine the calendar path with #210/#211 policy and UI safeguards. Migration runner and tests match the #212 sparse-ID implementation. |
| AP-01 migration boundary | Six candidates 028 attachments, 029 calendar, 030 showing integrity, 032 event-property links, 033 idempotency and 035 per-property feedback exist only under `sql/deferred/ap01/`. Migration 031 remains deferred; 034 remains intentionally unused. Active manifest remains exactly 001–025. No AP-01 filename is registered and no SQL was executed. |
| Documentation preservation | Current main Release Control and its historical archive were preserved; the stale Release Control replacement and archive deletion inherited by #204 were excluded. The dated implementation-baseline and showing-contract rewrites from #204 were also excluded rather than replacing newer main documentation. AP-01 preparation and static-review evidence was ported as supporting audit material. |
| #211 exclusions | `crm-ui-request-sequence.test.mjs` was not ported: its assertions target sales/attachment loader functions absent from the reconciled #204 UI tree. `buyer-matching-v2-postgres-assertions.mjs` was not ported because it is not wired into `postgres-acceptance.mjs`; retain as a donor artifact pending a deliberate harness decision. |
| PR #196 disposition | Closed as superseded, not merged. All 9 changed paths were already present in #187; normalized `crm-repository.mjs` content was identical; #187's calendar repository had the stronger follow-up-task projection; and #187's UI contract test covered the same event-level form with stricter responsible-agent and manager-read-only assertions. PR #196 head branch and commit history are preserved. Its manager reassignment variant was not adopted. |
| Outstanding attachment gates | ATT-AUTH-RACE-01 parent-first locking is source-ported but concurrency behavior remains untested. ATT-CLEANUP-01 storage-orphan reconciliation worker/alerting is absent. ATT-DELETE-POLICY-01 non-uploader deletion policy remains unresolved. ATT-ROUTE-WIRING-01 attachment/deal-lifecycle repositories are still not mounted through the inspected CRM HTTP/runtime. ATT-UPLOAD-CAPABILITY-01 issued quarantine PUT URL cannot be revoked before TTL; completion rechecks scope. These remain blockers. |
| Verification boundary | Static GitHub diff/file inspection only. No tests, Node/npm, GitHub Actions, PostgreSQL, database, migrations, runtime, browser, provider or deployment executed. PR #213 is a review candidate, not an accepted release. |
| Next active item | Review PR #213's 57-file source/test delta in bounded groups, confirm no regressions in the shared CRM/UI files, and keep the attachment gates open. When Actions capacity returns, run unit tests and disposable PostgreSQL/browser acceptance. Do not merge #213 or register/execute AP-01 SQL before those gates are satisfied. |

G182 completes the first current-main reconstruction of the #181–#187 plus #201–#204 AP-01 chain. It does not complete repository-wide branch synchronization or authorize merge/release. PRs #210, #211, #212 and #204 remain unmerged donor/candidate PRs; PR #213 is the consolidated Draft review surface. Original donor branches remain preserved.


### Authoritative session checkpoint — 2026-12-25 (G182: BRANCH-SYNC-01 / consolidated AP-01 current-main candidate)

| Field | Current record |
|---|---|
| Active workstream | §3C owner-directed branch-to-main reconciliation; BRANCH-SYNC-01. RC-0.3 remains DEFERRED BY OWNER. No AP-01 SQL activation or migration execution. |
| Main baseline | `b715be911bed53ef20c80eb12190700710035728`. |
| Consolidated candidate | Open Draft PR **#214**: https://github.com/nivsuvorov-wq/Agency/pull/214. Branch `reconcile/ap01-calendar-showing-current-main-2026-12-25`; head `5e6763a5367818c97a8b630e8008bcce723ddf1c`; 70 commits ahead / 1 behind; 58 changed paths; GitHub reported mergeable=false. This is a current-main reconstruction candidate, not a merge or release approval. |
| Source scope | Reconstructs #181–#187 calendar/showing runtime/UI chain and #204 attachment-first AP-01 deferral/security changes. Includes #197 deal-lifecycle inventory boundary, #198 registry proposal reconciliation, #203 migration acceptance harness correction, and sparse ledger support from #180/#212. |
| Current-main safeguards carried | #209/#210 named lead-read actions and minimal read projections; #192/#211 shortlist add inventory lock checks, Buyer Matching API projection, evidence UI and tests; current-main privacy note preserved. The calendar HTTP handler and UI were adapted to these safeguards rather than replacing them. |
| Migration state | Active manifest remains exactly 001–025. Six AP-01 SQL files 028/029/030/032/033/035 exist only under `sql/deferred/ap01/` in #214. No active registration, migration, database access or production execution. 031 remains deferred/not included; 034 intentionally unused. |
| Separate conflict candidate | #196 remains open Draft and BLOCKED / DIRTY. Its event-level reaction/next-task slice is not included in #214. Preserve it for deliberate comparison; do not close, discard or force-push. |
| Original refs | #181–#187, #196, #201–#204, #209–#212 remain unchanged. #210/#211/#212 source deltas are carried into #214, but their original PRs remain open Draft donors pending final combined review. Closed superseded donors remain closed. |
| Verification boundary | Static source, test-source, migration path/manifest and docs inspection only. No tests, Node/npm, GitHub Actions, PostgreSQL, database, migrations, runtime, browser, provider or deployment executed. No automatic test result is claimed. |
| Next active item | Reconcile #196's event-level reaction + next-task behavior against #214's #187 per-property feedback/overall interaction flow. Compare all nine #196 paths and exact command/data contracts. Preserve unique semantics and the branch-only UI test; produce a separate current-main Draft candidate or explicit conflict disposition. Do not merge. Then review #214's full 58-file diff and its one-commit ancestry gap before any acceptance decision. |

G182 advances BRANCH-SYNC-01 by reconstructing the calendar/showing/attachment stack as one current-main Draft candidate while preserving AP-01 deferral and Buyer Matching/read-policy safeguards. Repository-wide synchronization is still incomplete; #214 is not tested, not mergeable at creation, and not release accepted.


### Authoritative session checkpoint — 2026-12-25 (G183: BRANCH-SYNC-01 / PR #196 conflict disposition)

| Field | Current record |
|---|---|
| Active workstream | §3C owner-directed branch-to-main reconciliation; BRANCH-SYNC-01. RC-0.3 remains DEFERRED BY OWNER. |
| Candidate under comparison | Draft PR #214, head `5e6763a5367818c97a8b630e8008bcce723ddf1c`, contains the current #187/#204 calendar/showing implementation plus #210/#211/#212 current-main safeguards. |
| PR #196 state | Original #196 remains open Draft and BLOCKED / DIRTY; head `22bb434f40483f7e3779d371de961d10d7413e92`. No original branch or PR was modified or closed. |
| Event-level feedback | Already present in #187 current head and #214: `calendarEventId` command field, constrained meeting reaction, exact completed/held/ended showing verification under row lock, same-lead/contact and responsible-agent checks, actor-scoped idempotency, atomic interaction + next-task + audit, and the calendar-card form gated to the current responsible agent and current lead owner. |
| UI/read-model coverage | #187/#214 already carry `lead_responsible_user_id`, showing-linked `follow_up_task` projection, manager read-only per-property feedback and event-linked task visibility. #214 calendar UI contract already tests current-agent-only feedback/task authoring and manager read-only visibility. |
| #196 path-by-path result | `crm-http.mjs`: identical blob to #187 head. `crm-repository.mjs`: same event-linked command semantics; only a trivial content difference. `crm-http.test.mjs` and `crm-repository.test.mjs`: event-level regression coverage already exists in #187/#214. `app.js` and `calendar-ui-contract.test.mjs`: #196 is an older snapshot; #187/#214 contain the event form plus later manager read-only and follow-up task projection. `KEY_OS_SHOWING_FEEDBACK_AND_NEXT_ACTION_CONTRACT` and `BUYER_FLOW_CALENDAR_INTEGRATION_STATIC_REVIEW`: #196's wording is older; #214 retains current-main contract/audit material. |
| Regressive #196 delta | Its `crm-calendar-event-repository.mjs` patch removes the current `lead_responsible_user_id` projection and the showing-linked `follow_up_task` projection; it also changes active-event-task detection to an older `key_tasks.calendar_event_id` path rather than the current `key_interactions.calendar_event_id` join. Do not port this file. |
| Disposition | #196 has no unique source behavior left to port into #214. KEEP #196 open/unchanged as provenance for now; mark its candidate delta SUPERSEDED BY current #187/#214 for reconciliation purposes. Do not merge, cherry-pick or close it automatically. No new PR required. |
| Verification boundary | Static blob, patch and test-source comparison only. No tests, Node/npm, GitHub Actions, PostgreSQL, database, migrations, runtime, browser, provider or deployment executed. |
| Next active item | Review #214's complete 58-file diff and its one-commit ancestry gap; verify each source/test/docs group against current main and current RC. Then reconcile the remaining open branch families outside #181–#204, starting with #209–#212 original donor status and the other open PRs from the live repository list. No merge until acceptance gates pass. |

G183 closes the #196 source-conflict question: its event-level feedback behavior is already in the current #187 head; its older repository/UI patch would regress the newer owner/read-model safeguards. #196 remains preserved but is not an integration blocker for #214. This does not constitute runtime or release acceptance.


### Authoritative checkpoint — 2026-12-25 (G183: consolidate competing AP-01 candidates)

| Field | Current record |
|---|---|
| Primary candidate | Keep Draft PR **#213** as the single AP-01 calendar/showing/attachment reconciliation surface: https://github.com/nivsuvorov-wq/Agency/pull/213. Branch `reconcile/ap01-stack-current-main-2026-12-25-g182`. |
| Superseded duplicate | PR **#214** is CLOSED as superseded by #213; branch `reconcile/ap01-calendar-showing-current-main-2026-12-25` and commits are preserved. No deletion, force-push or merge. |
| PR #196 | CLOSED as superseded by #187; branch and commit history preserved. No merge or deletion. |
| Candidate comparison | At G183 review, #213 had 57 changed paths and 5 commits ahead / 4 behind current main. #214 had 58 paths and 70 commits ahead / 3 behind. Neither candidate was accepted or merged. #213 is preferred because it retains `property_id` for calendar handoff, carries the #210 read-policy tests and #211 unassigned-lead tests, preserves two deal-lifecycle safeguards, and uses the #204 decision that calendar reminders remain disabled by default. |
| #214 defects resolved by selection | #214's shortlist projection omitted `property_id` although its calendar UI reads `item.property_id`; its idempotency acceptance fixture omitted purchase-lead type and expected duplicate reminders; it dropped former-booking-agent read-only and developer-inventory nonmutation tests; its CRM HTTP tests omitted named lead-read and direct unassigned-lead coverage; it carried stale Release Control/inventory changes. These deltas are not adopted. |
| #213 refinements | Candidate now retains three held-showing/presentation regression tests from #214, retains `property_id` in the minimized shortlist projection, and uses a calendar-evidence error message consistent with the wired calendar workflow. |
| Pre-existing Local Admin test issue | The current-main `crm-ui-request-sequence.test.mjs` remains unchanged; its assertions reference loader functions absent from the current-main/candidate `app.js`. This is a pre-existing test-suite blocker to resolve before acceptance, not a feature delta from #214. The standalone Buyer Matching V2 PostgreSQL assertion module remains excluded until wired into the acceptance harness. |
| Migration boundary | Active manifest remains exactly 001–025. AP-01 SQL 028/029/030/032/033/035 remains under `sql/deferred/ap01/`; 031 deferred; 034 intentionally unused. No SQL execution or registration. |
| Verification boundary | Static GitHub tree/file/test-source comparison only. No tests, Node/npm, GitHub Actions, PostgreSQL, database, migrations, runtime, browser, provider or deployment executed. |
| Next active item | Synchronize current G183 main documentation ancestry into #213, then perform bounded static review of its 57-file delta. Keep #213 Draft; run unit, disposable PostgreSQL and browser acceptance only when capacity returns. Do not merge or activate AP-01 SQL. |

G183 resolves the duplicate-candidate problem: #213 is the only active consolidated review surface; #214 and #196 are closed with their branches retained. The earlier G182 #214 record is historical and superseded by this checkpoint. Repository-wide branch synchronization and acceptance remain incomplete.


### G183 follow-up — #213 ancestry synchronized; duplicate closed (2026-12-25)

The consolidated branch `reconcile/ap01-stack-current-main-2026-12-25-g182` now includes current main checkpoint `84ec90efd86bd20c96f7673349cd08d9061ef15e` through two-parent merge commit `74e9f2da41a3efb1c0386c8f97cb116154f52798`. At this checkpoint, comparing main to the candidate returned **6 commits ahead / 0 behind / 57 changed paths**. PR #213 remains the sole active Draft candidate and is unmerged.

PR #214 has been closed as superseded by #213; its branch and commits are preserved. PR #196 remains closed as superseded by #187; its branch and commits are preserved. No donor branch was deleted or force-pushed.

The #213 candidate retains the calendar-required shortlist `property_id`, named lead-read and unassigned-lead HTTP tests, former-booking-agent read-only and inventory-nonmutation deal tests, the default-disabled reminder contract, and the three held-showing/presentation regression tests. Current main Release Control and archive are unchanged in the candidate. The pre-existing Local Admin request-sequence test mismatch remains an acceptance blocker. No tests or SQL were executed.


### Authoritative session checkpoint — 2026-12-25 (G184: BRANCH-SYNC-01 / canonical candidate consolidation)

| Field | Current record |
|---|---|
| Active workstream | §3C owner-directed branch-to-main reconciliation; BRANCH-SYNC-01. RC-0.3 remains DEFERRED BY OWNER. No AP-01 SQL activation or migration execution. |
| Canonical candidate | Keep Draft PR **#213** as the single AP-01 calendar/attachment reconciliation candidate: https://github.com/nivsuvorov-wq/Agency/pull/213. Branch `reconcile/ap01-stack-current-main-2026-12-25-g182`; head `ba46a53ced6b06576ba66784826f8ba9309dc71e`; latest main `84ec90efd86bd20c96f7673349cd08d9061ef15e`; compare 8 ahead / 0 behind, 57 changed paths; GitHub reports mergeable=true / clean. This is not a merge or release approval. |
| Duplicate candidate cleanup | PR #214 is closed as a duplicate reconstruction. PRs #210, #211 and #212 are closed as superseded by #213. Their branches are preserved unchanged as provenance; no branch was deleted. |
| Original donor refs | #180, #192, #209 remain open Draft donors. #181–#184, #186–#187, #201–#204 remain open Draft dependent source PRs. #196 is closed as superseded by #187; its branch remains preserved. Superseded #185, #191, #193–#195, #197–#200 and #203 remain closed. |
| #213 scope | Carries the calendar/showing/attachment stack and AP-01 deferral, sparse migration ledger, named lead-read policy/projections, Buyer Matching inventory/evidence hardening, and current-main privacy guidance. Excludes the #214-only Local Admin request-sequence test edits because their assertions reference loader functions absent from the current-main UI source. |
| Migration state | Active manifest remains exactly 001–025. Six AP-01 SQL files 028/029/030/032/033/035 exist only under `sql/deferred/ap01/` in #213. No migration executed. |
| Verification boundary | Static source, tests-as-text, tree and manifest inspection only. No tests, Node/npm, GitHub Actions, PostgreSQL, database, migrations, runtime, browser, provider or deployment executed. #213 remains Draft pending acceptance. |
| Next active item | Reconcile the remaining original open donors against #213/main: #209 read-policy branch, #192 Buyer Matching hardening branch and #180 sparse-ledger branch are now superseded by code carried into #213. Confirm their residual deltas are empty or documented, then move to the remaining independent open PR families outside this AP-01 chain. Keep original branches intact; no merge/delete. |

G184 selects #213 as the sole current-main AP-01 candidate and removes duplicate open integration paths (#210–#212 and #214) without deleting their branches. #196 is confirmed superseded by #187 and remains closed. The repository is not fully synchronized: original donor PRs and the other open feature branches still require reconciliation.


### G183 final synchronization snapshot — 2026-12-25

At main `b6d3cc6bcb2ed9088bf10081ab6349ed1de353e9`, the sole active candidate is Draft PR #213, head `a53a111b57e5e94a8af9688d927afc48ff50562c`. Comparing main to that candidate returned **9 commits ahead / 0 behind / 57 changed paths**. The branch includes the G183 main checkpoint and preserves current Release Control/archive content. PR #214 and PR #196 are closed as superseded; both branches remain preserved. No tests, SQL or database operations were run. Any subsequent main-only Release Control update may put the Draft one documentation commit behind; this is not source acceptance or a reason to merge.


### Authoritative session checkpoint — 2026-12-25 (G185: BRANCH-SYNC-01 / original donor disposition)

| Field | Current record |
|---|---|
| Active workstream | §3C owner-directed branch-to-main reconciliation; BRANCH-SYNC-01. RC-0.3 remains DEFERRED BY OWNER. |
| Canonical candidate | Draft PR #213 remains the single current-main AP-01 candidate. Latest verified head before this checkpoint: `ba46a53ced6b06576ba66784826f8ba9309dc71e`; compare was 8 ahead / 0 behind latest main `84ec90efd86bd20c96f7673349cd08d9061ef15e`, 57 changed paths, mergeable=true/clean. Candidate docs must be synchronized after this G185 main checkpoint. |
| Original PR #180 | Closed as SUPERSEDED BY #213. Sparse migration-runner source is byte-identical in #213; candidate tests supersede old sequence with canonical attachment-first deferred 028/029/030/032/033/035. Original branch preserved unchanged. |
| Original PR #192 | Closed as SUPERSEDED BY #213. Shortlist eligibility and Buyer Matching hardening carried with current `external_availability` field, active/completed project + active developer checks under row locks, role/scope/API tests and evidence UI. Branch-only request-sequence test additions intentionally excluded because referenced loader functions are absent from current-main UI source. Original branch preserved unchanged. |
| Original PR #209 | Closed as SUPERSEDED BY #213. Named lead-read actions and minimal projections carried. The original branch's `real-estate-catalog-repository.mjs` expands to ~297 KB of repeated declarations; it was not copied. #213 uses the bounded clean implementation and tests. Original branch preserved unchanged. |
| Duplicate reconstructed PRs | #210/#211/#212 closed as superseded by #213; #214 closed as duplicate; branches preserved. |
| Superseded #196 | Closed as superseded by #187/#213 after all nine paths were compared; branch preserved. |
| Remaining open stack | #181–#184, #186–#187, #201/#202/#204 remain open Draft donors/dependent source branches; #213 is their current-main consolidated candidate. Do not merge individual members. |
| Migration boundary | Active manifest remains 001–025. AP-01 SQL remains under `sql/deferred/ap01/` only in #213. No migration executed. |
| Verification boundary | Static source, tests-as-text, file-size, tree and manifest review only. No tests, Node/npm, GitHub Actions, PostgreSQL, database, migrations, runtime, browser, provider or deployment executed. |
| Next active item | Synchronize G185 RC/inventory into #213, recheck candidate head/mergeability and live open-PR list, then review the remaining AP-01 donor PRs (#181–#184, #186–#187, #201/#202/#204) for any source delta not represented in #213. After that, continue with independent open PR families outside AP-01. |

G185 closes the original #180/#192/#209 donor PRs as superseded without deleting their branches. Their relevant deltas are represented in #213; duplicate open PR paths are reduced. The remaining dependent AP-01 PRs stay open until the canonical candidate passes acceptance gates.


### Authoritative session checkpoint — 2026-12-25 (G186: BRANCH-SYNC-01 / AP-01 donor stack consolidated)

| Field | Current record |
|---|---|
| Active workstream | §3C owner-directed branch-to-main reconciliation; BRANCH-SYNC-01. RC-0.3 remains DEFERRED BY OWNER. No AP-01 SQL activation or migration execution. |
| Canonical candidate | Draft PR #213 only: https://github.com/nivsuvorov-wq/Agency/pull/213. Branch `reconcile/ap01-stack-current-main-2026-12-25-g182`; latest verified head `9795145185ef28fd08917093f73b2d9ce84a584c`; main `500890f642fe61dcf0f7a8f03a7862667e58911a`; compare 14 ahead / 5 behind, 60 changed paths; GitHub mergeable=true / clean. G185 RC/inventory text is synchronized on the branch. |
| AP-01 donor PR closure | #181–#184, #186–#187, #201/#202/#204 closed as SUPERSEDED BY #213. Their original branches remain preserved. No individual stack member merged. |
| Original donor closure | #180/#192/#209 closed as superseded by #213; their original branches remain preserved. #196 closed as superseded by #187/#213. |
| Duplicate candidate closure | #210/#211/#212 closed as superseded by #213; #214 closed as duplicate. All reconstructed branches remain preserved; no branch deletion. |
| Open PR inventory | Live GitHub open-PR list now contains exactly one PR: #213. This is an administrative consolidation result, not a claim that all 233 branch refs are synchronized. |
| Migration state | Active manifest remains exactly 001–025. AP-01 SQL 028/029/030/032/033/035 remains deferred only in #213. No migration executed. |
| Verification boundary | Static source, tests-as-text, manifest/tree and PR metadata review only. No tests, Node/npm, GitHub Actions, PostgreSQL, database, migrations, runtime, browser, provider or deployment executed. |
| Next active item | Begin branch-ref reconciliation outside the closed PR stack: inventory all live branch refs against current main and #213, identify branches whose changes are (a) already contained, (b) represented only by closed donor PRs, (c) contain unique unreviewed changes, or (d) backup/stale. Do not delete, force-push or rewrite branch refs. First produce a per-branch disposition and only fast-forward/update branches where the exact ancestry proves it safe. |

G186 consolidates the entire AP-01 PR stack into one Draft current-main candidate and closes all duplicate/stacked PRs without deleting branches. The live PR queue is now unambiguous: #213 only. Full repository branch synchronization remains incomplete and is the next active phase.


### Authoritative session checkpoint — 2026-12-25 (G187: BRANCH-SYNC-01 / live branch-ref delta)

| Field | Current record |
|---|---|
| Active workstream | §3C owner-directed branch-ref reconciliation. RC-0.3 remains DEFERRED BY OWNER. No branch mass-rebase, force-push or deletion. |
| Live branch inventory | GitHub REST branch listing now returns **240 branch refs / 237 unique head SHAs**, compared with the G175 baseline of 233 refs. The net +7 are the seven `reconcile/*` branches created during this reconstruction sequence. |
| Prefix counts | `docs/*` 56; `feat/*` 23; `fix/*` 22; `backup/*` 22; `finance/*` 20; `feature/*` 19; `integration/*` 16; `chore/*` 7; `reconcile/*` 7; `architecture/*` 6; `spike/*` 6; `security/*` 6; `ci/*` 2; `audit/*` 2; `auth/*` 2; remaining singleton prefixes/root refs 24. All 240 refs are unprotected. |
| New reconcile branch dispositions | `reconcile/ap01-stack-current-main-2026-12-25-g182`: KEEP as canonical PR #213 branch. `reconcile/ap01-calendar-showing-current-main-2026-12-25`: KEEP as closed duplicate #214 provenance. `reconcile/pr180-sparse-ledger-current-main-2026-12-25`, `reconcile/pr192-buyer-matching-hardening-2026-12-25`, `reconcile/pr209-approved-read-projections-2026-12-25`: KEEP as closed superseded PR #212/#211/#210 provenance. |
| Orphan reconcile refs | `reconcile/pr180-sparse-migration-ledger-2026-12-25` has no PR; its runner delta was compared to #213. The only source difference was the more specific preflight-script rejection branch; that behavior is now restored in #213, and #213 tests include the preflight assertion plus the AP-01 deferred sequence. `reconcile/pr209-pr192-buyer-matching-2026-12-25` has no PR; its seven-file read-policy/Buyer Matching delta is represented in #213, with current `external_availability` and AP-01 calendar additions. KEEP both as provenance; no deletion. |
| Open PR inventory | Exactly one open PR remains: Draft #213. All stacked AP-01 and donor PRs are closed as superseded; branches remain. |
| Canonical candidate | PR #213 current head `6f7eec24d5797678dc8f4eaf11962fc9205953be`; current main `0a9476e6b877929e61cd7f70dcb8ac82d7c4b94d`; compare 18 ahead / 2 behind, 60 changed paths; GitHub mergeable=true / unstable. Preflight migration guard was restored from orphan ledger branch. |
| Branch safety | No branch refs have been deleted, force-pushed, or mass-updated. Closed PR status does not mean branch content is synchronized. Backup branches remain immutable snapshots. |
| Next active item | Continue the pre-existing G175 branch inventory rather than restarting it. Reconcile non-AP01 branch families using the existing branch/provenance register: first security/auth/CRM interaction fixes, then finance and workflow branches, then docs/architecture/spikes and backup refs. For each branch, compare exact head to main/#213 and classify KEEP / UPDATE / MERGE / POSTPONE / DELETE; do not move refs unless fast-forward ancestry and all unique deltas are proven. |

G187 records the seven-branch delta and resolves both orphan reconciliation branches. The 240 refs are inventoried at name/head-SHA level, not all content-synchronized. The AP-01 PR queue is consolidated; repository-wide branch synchronization remains active.


### G186 follow-up — live branch-ref inventory, first pass (2026-12-25)

| Measure | Snapshot |
|---|---:|
| Live branch refs | 240 |
| PRs in GitHub inventory | 200 |
| Open PRs | 1 — #213 |
| Closed PRs | 199 (136 merged, 63 closed unmerged) |
| Unique PR head refs / local branches linked to PRs | 193 / 193 |
| Unlinked branch refs | 47 |
| Unlinked `backup/*` refs | 22 (21 unique head SHAs; one duplicate pair) |
| Unlinked non-backup refs | 25: 5 fully contained in main, 20 with unique commits |

The 22 backup refs remain immutable checkpoints. The duplicate-head pair is `backup/post-auth-foundation-integration-2026-12-13` and `backup/pre-crm-runtime-integration-2026-12-13` (same SHA `ee892fefa6dd7b8c4f69b431136de7b2cecac2fc`). The 5 non-backup refs with zero commits ahead / zero changed files against main are `chore/repository-foundation-2026-10-31`, `docs/reconcile-key-os-policy-implementation-2026-10-31`, `docs/record-http-acceptance-and-password-policy-review-2026-11-01`, `feature/key-os-phase2-won-milestone-ui`, and `integration/pr-1-151-preservation-2026-12-13`. Keep them as historical refs; do not delete.

The 20 unlinked non-backup refs with unique commits are recorded in the repository inventory §13.1G186. First-pass comparison against main and #213 shows independent or divergent content in architecture/organization docs, CI acceptance, contact identity, developer handoff, workflow persistence, finance, archive rebuild, catalogue review, and session-resolver spikes. The two `reconcile/*` donor refs are provenance for work already represented in #213, but their branch-specific test/source blobs differ and remain preserved. No unlinked branch was merged, deleted, force-pushed or rebased.

Candidate #213 at this snapshot: head `6f7eec24d5797678dc8f4eaf11962fc9205953be`; main `0a9476e6b877929e61cd7f70dcb8ac82d7c4b94d`; compare 18 ahead / 2 behind / 60 changed paths; GitHub reports mergeable=true. This is not a merge decision. The comparison is a snapshot; branch-ref reconciliation remains incomplete.

Next: perform file-level review of the 20 unique unlinked refs, prioritizing the 209-file CI acceptance branch and the unregistered migration candidates 010/044/061. Then review PR-linked branches in bounded groups. Preserve all refs until dependencies and unique deltas are reconciled.


### Authoritative session checkpoint — 2026-12-25 (G188: BRANCH-SYNC-02 / security, auth and CRM branch family)

| Field | Current record |
|---|---|
| Active workstream | BRANCH-SYNC-02: reconcile non-AP01 security/auth/CRM branch families using G175 branch register. RC-0.3 remains DEFERRED BY OWNER. |
| Merged security/auth branches | `auth/argon2id-runtime-2026-11-01` (#131), `security/argon2id-package-selection-2026-11-01` (#129), `security/approved-session-principal-policy-2026-11-01` (#90), `security/shared-task-version-status-transition-2026-11-01` (#93), `security/testable-crm-http-boundary-2026-11-01` (#92), `security/voice-proxy-boundary-2026-10-31` (#10), `security/voice-response-bounds-2026-11-01` (#59) all map to merged PRs. KEEP branch refs as historical provenance; do not force-update squashed/older merge heads. |
| Employee login | `auth/employee-login-service-2026-11-01` (#130, closed unmerged) is superseded by current-main employee-login source. The branch's manager/admin `additional_verification_required` gate differs from current main's explicit first-slice policy: MFA is deferred for every role and valid password creates the normal server-side session. Do not port old gate. KEEP branch as provenance. No login route is mounted by this source alone. |
| Auth outage status | `fix/auth-store-outage-status-v1` (#24, closed unmerged) is an older snapshot. Current main has the expanded authz/CRM HTTP dependency-outage boundary and the current postgres session resolver; the branch's shorter resolver/authz/http snapshots are not a safe replacement. KEEP branch as provenance; no cherry-pick. |
| CRM interaction ownership orphan | `fix/interaction-command-lead-owner-scope-2026-10-31` has no PR. It contains an older lead/contact/agent lock implementation; current main and merged #69 tests implement the current trusted-principal + named-action + lead-row-lock contract. No distinct delta proven. KEEP as provenance; do not overwrite current source. |
| CRM atomicity donor | `fix/crm-interaction-audit-atomicity-v1` (#30, closed unmerged) is a large old snapshot based on the opaque-session spike, including authz/CRM files, PostgreSQL acceptance changes, spike files and a release ZIP. Current main has later interaction/task/audit transaction and authorization code. KEEP the branch and artifact as historical provenance; do not transplant its mixed snapshot. |
| Contact identity warning orphan | `fix/contact-identity-warning-no-auto-merge-2026-10-31` has no PR and adds `010_contact_identity_warnings_manual_review.sql`. That migration conflicts with the immutable active 001–025 sequence because 010 is already `010_task_assignment_version.sql`. Current main uses explicit `KEY_CONTACT_IDENTITY_CONFLICT` fail-closed/manual-review behavior rather than this warning-table migration. POSTPONE; do not register or renumber the migration. |
| Catalogue BFF | `fix/catalogue-bff-route-current-main` (#175 merged) is historical. `fix/local-admin-catalog-bff-routing` (#172 closed unmerged) is superseded by #175. KEEP both refs; do not port old BFF routing. |
| Merged CRM fixes | `fix/crm-http-explicit-action-authorization` (#71), `fix/crm-interaction-lead-owner-lock` (#69), `fix/crm-request-integrity-before-action` (#84), `fix/event-core-relational-integrity` (#15), and `fix/task-visibility-owner-rule` (#35) are merged. KEEP as provenance; current main contains later/current policy contracts. |
| Candidate state | #213 remains the sole open Draft PR. Current source fixes in this family are not being added to #213 unless a concrete missing delta is found; AP-01 candidate remains separate. |
| Verification boundary | Static branch metadata, file existence/blob comparisons, and source/test text only. No tests, Node/npm, GitHub Actions, PostgreSQL, database, migrations, runtime, browser, provider or deployment executed. |
| Next active item | Continue BRANCH-SYNC-02 with remaining CRM and task-scope branches not yet covered, then finance/workflow branches. For each, compare current-main implementation and exact branch delta; only promote demonstrably unique, still-valid changes. Preserve historical branches and artifacts. |

G188 classifies the first security/auth/CRM branch family. No branch ref was changed. The only clearly non-integrable orphan in this pass is the contact-identity warning migration because it collides with immutable migration ID 010; it remains POSTPONED. Merged branches are kept as provenance rather than artificially fast-forwarded.


### Authoritative session checkpoint — 2026-12-25 (G189: BRANCH-SYNC-03 / finance branch family)

| Field | Current record |
|---|---|
| Active workstream | BRANCH-SYNC-03: finance branch/provenance reconciliation. RC-0.3 remains DEFERRED BY OWNER. No finance runtime integration or data ingestion is authorized by this branch audit. |
| Merged finance branches | The following finance refs map to merged PRs and remain historical provenance: CFO Cockpit foundation/kernel/view-model/working-copy (#96/#97/#102/#103), register adapter contract/expense ledger/agent isolation (#101/#100/#99), demo labels/status panel/CI/spec status (#104–#108), register snapshot validator (#110), no-data state (#112), period completeness warning (#114), exact decimal contract (#135), and cleanup (#106). KEEP; do not rewrite branch heads. |
| Superseded finance branch | `finance/minimum-deal-cash-register` (#81 closed unmerged) is superseded by `finance/minimum-deal-cash-register-rebased-2026-11-01` (#95 merged). KEEP old branch for provenance; no replay. |
| Orphan UI branch | `finance/cfo-cockpit-ui-v5-2026-11-01` has no PR and adds a 263 KB / ~4,999-line standalone React cockpit. Static inspection shows demo seed data, `localStorage` persistence/reset and no backend register connector. This remains a demo/prototype, not a production CFO surface. KEEP isolated; POSTPONE integration. |
| Orphan movement-evidence branch | `finance/cfo-movement-evidence-gate-2026-11-01` has no PR and one source delta in `src/finance/cfoCockpitAdapters.mjs`: require evidence_ref + reconciled_by for reconciled movements, require purpose for other inflow/outflow, and retain agent/expense link validation. Current main adapter has not incorporated these stricter movement gates. No test file or acceptance evidence is attached to this branch. KEEP as candidate design; POSTPONE until finance contract/test coverage and real register ingestion are approved. |
| Finance integration boundary | G174 remains authoritative: CFO Cockpit is an isolated demo/calculation kernel; it has no verified CRM/bank connector, authenticated ingestion, source-document confirmation or production reconciliation workflow. Demo fixtures/localStorage are not financial facts. Do not connect this branch family to live CRM/bank data or claim production readiness. |
| Verification boundary | Static branch metadata, file and adapter comparison only. No tests, Node/npm, GitHub Actions, database, migrations, runtime, browser, provider or deployment executed. |
| Next active item | Continue BRANCH-SYNC-03 with the workflow/feature branches: identify the canonical workflow execution/persistence line and distinguish merged implementation from abandoned v1/v2/v3 and rebased copies. Preserve unique work; do not mass-merge. |

G189 classifies the finance family. Most branches are merged historical work; the two unmerged orphan branches are preserved and explicitly POSTPONED. No finance code was changed.


### Authoritative session checkpoint — 2026-12-25 (G189: BRANCH-SYNC-02 / remaining CRM and task-scope branches)

| Branch family | Finding | Disposition |
|---|---|---|
| PR #207 named lead-read v1 | Its two source/test paths overlap the superseding #209/#213 implementation. Its seven additional documentation paths are already present in current main with later blob versions; no missing documentation transplant remains. | KEEP as closed-unmerged provenance; no cherry-pick. |
| PR #29 manager lead-scope v1 | Main `lead-scope-repository.mjs` is newer (5,108 bytes vs 4,694); the ten test cases are retained with stronger PII-exclusion coverage. Main CRM HTTP and PostgreSQL acceptance files are substantially more complete than the donor snapshots. | KEEP as superseded provenance. |
| PR #25 two-agent lead isolation acceptance | Its PostgreSQL acceptance snapshot is 27,598 bytes versus current main's 107,634-byte expanded acceptance source; its workflow/archive changes are historical. | KEEP as superseded provenance. |
| PR #14 pagination cursor acceptance | Unique `ci/key-os-pagination-scope-acceptance.test.mjs` (6,275 bytes) tests that a manager-issued cursor cannot widen agent or organization visibility. This file is not in current main. It is an isolated acceptance artifact, not wired into the current harness. | KEEP as a unique test candidate; POSTPONE integration until current Local Admin schema, fixtures and CI wiring are reviewed. |
| PR #194 Buyer Matching cross-agent tests | Test-only branch explicitly superseded by #192; its access-boundary cases are represented in the later Buyer Matching tests and #213. | KEEP as superseded provenance. |
| PR #40 Buyer/CRM gap report | The report is present in main in the later PR #43 documentation package; donor version is superseded. | KEEP as historical provenance. |
| Merged CRM/task branches | #39, #55, #85, #87, #137/#158, #141, #142, #144/#170, #163 and #178 remain recorded as merged PR heads in the branch register. | KEEP; no branch deletion or forced synchronization. |

The #14 cursor acceptance script is the only concrete unique test artifact identified in this remaining CRM/task-scope pass. No production source delta from #14 is adopted. PR #213 remains Draft and separate from this historical Local Admin pagination test.

Current snapshot: main `a2219317880464f9b6c26ffae748252cd604fd69`; PR #213 head `715d1e1ebae81ac92a0663b45cf98bdfb849961e`; compare **22 ahead / 9 behind / 60 changed paths**. No branch refs were changed. No tests, Actions, PostgreSQL, SQL, runtime or browser acceptance executed.

Next active item: BRANCH-SYNC-03 — review finance and workflow branches using the existing provenance register. Preserve all branch refs; do not merge, rebase, force-push or delete during inventory.


### Authoritative session checkpoint — 2026-12-25 (G190: BRANCH-SYNC-03 / finance and workflow families)

| Family | Verified disposition |
|---|---|
| Workflow persistence #150 | Merged branch head is an ancestor of main. Migration 044 is preserved byte-for-byte at `sql/deferred/pr150/044_crm_workflow_execution_steps.sql`; it is not in the active manifest. |
| Workflow engine #151 | Closed-unmerged branch head is an ancestor of main. Its workflow/action-effect migrations 045–061 are retained under `sql/deferred/pr151/`; none are registered or executed. |
| Developer handoff #152 | Merged branch head is an ancestor of main. Migration 061 is preserved byte-for-byte under `sql/deferred/pr151/061_deal_developer_document_handoff.sql`. Current main repository and tests are newer than the unlinked v1 donor; main requires handoff before contract preparation on new and legacy paths. |
| Unlinked workflow/developer donors | The unlinked workflow persistence branch carries the same 044 migration blob as deferred PR150 but an older repository (29.6 KB vs 52.0 KB). The unlinked developer-handoff branch carries the same 061 blob as deferred PR151 but older repository/tests/docs. KEEP as provenance; no port. |
| CFO Cockpit UI v5 | Unique 263,106-byte `src/finance/cfoCockpit/KEYCFOCockpit.jsx` is absent from main. KEEP as a separate finance workstream; do not merge into the CRM release. |
| CFO movement evidence | Donor adapter is older (7,802 bytes) than current main (8,841 bytes). SUPERSEDED BY MAIN; no port. |
| CFO demo labels PR #98 | Closed unmerged. Its archive JSX and duplicate data-contract proposal are not adopted; current direction is the canonical CFO rebuild spec/kernel. KEEP branch as historical provenance. |
| Minimum deal/cash register PR #81 | Superseded by merged PR #95, which rebased and refined the specification. KEEP original branch; no port. |
| Other finance PRs | CFO kernel/register/data-source/status PR family #96–#115 and decimal contract #135 are recorded as merged. KEEP their branch refs as historical provenance; no deletion. |

Active migration manifest remains exactly 001–025. Migrations 044 and 045–061 remain deferred under PR150/PR151 directories. No SQL activation, migration execution, tests, Actions, PostgreSQL, runtime or browser acceptance occurred.

Snapshot: main `2d90e70d6e24fd7a3c0f9431a1125878407d3046`; candidate PR #213 head `41c42ae3c2540ecc07b880fadc35ead6fea79de6`; compare 24 ahead / 11 behind / 60 changed paths. PR #213 remains Draft. No branch refs changed.

Next active item: BRANCH-SYNC-04 — reconcile documentation/architecture and isolated spikes using the existing provenance register, then perform the backup-ref review. Preserve every ref; do not merge or delete during inventory.


### Authoritative session checkpoint — 2026-12-25 (G191: BRANCH-SYNC-04 / docs, architecture, spikes and backups)

- `architecture/canonical-data-model-and-ci-2026-10-31` and `chore/key-os-repository-organization-2026-10-31` are historical documentation/archive branches. The architecture branch's three canonical model/backend/mapping documents are explicitly PROPOSAL / NOT APPROVED; the audit is an October archive. No runtime source delta is accepted.
- `docs/reconcile-key-os-policy-implementation-v2/v3` are divergent policy-document drafts; keep both refs, use current main/Release Control as authority.
- `integration/pr145-phase-a-a1-catalogue` and `-v2` are documentation-only divergent snapshots. Their PR #145 attribution is incorrect; the corrected copy `CATALOGUE_A1_STATIC_REVIEW_UNVERIFIED_2026-12-13.md` is explicitly unverified and cannot authorize code/migration work.
- `ops/rebuild-normalized-archive-v1` is historical archive evidence, not a source donor. Its normalized ZIP differs from main (196 paths, four differing entries; branch checksum manifest stale); old authz/CRM and session-resolver files are superseded.
- Both session-resolver spike branches remain isolated. Main contains the more complete `spikes/postgres-session-resolver` proof; neither spike authorizes production session/login lifecycle. Their SQL 010 remains outside the active manifest.
- All 22 `backup/*` refs (21 unique head SHAs) were compared independently against main and candidate #213: every unique head is an ancestor of both (0 ahead / 0 changed files). The duplicate pair remains two separately named refs. KEEP all backups; no deletion.
- Current live inventory: 240 refs / 237 unique SHAs; 200 PRs (136 merged, 63 closed-unmerged, 1 open #213); 193 local PR-head refs; 47 unlinked refs (22 backups, 25 non-backup). This supersedes older G176-era closed-unmerged count of 47.
- No branch/ref was deleted, force-pushed, rebased or merged in this pass. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment executed.

Snapshot: main `dd49777737f65afcb07594ef087c36a781f21549`; candidate PR #213 head `41c42ae3c2540ecc07b880fadc35ead6fea79de6`; compare 24 ahead / 11 behind / 60 changed paths. PR #213 remains Draft.

Next active item: BRANCH-SYNC-05 — reconcile the remaining PR-linked branch refs whose tips have advanced after their PR merge/closure, using the existing provenance register. Preserve all refs and review exact tree deltas before any mutation.


### Authoritative session checkpoint — 2026-12-25 (G192: BRANCH-SYNC-05 / reconcile-ref delta)

Live REST refresh confirms 240 branch refs / 237 unique SHAs and 200 PRs: 1 open (#213), 136 merged, 63 closed-unmerged. There are 193 unique PR-head refs and 22 unique PR-base refs; all head/base refs are local. 47 refs have no PR-head association (22 backups, 25 non-backup); 44 have neither head nor base association (22 backups, 22 non-backup).

The seven refs absent from the older 233-row inventory are now mapped in §13.1G192. They are the #210–#214 reconciliation branches plus two unlinked donor snapshots. #213 is the only open PR. #214's 58 changed paths are all present in #213: 47 blobs are identical, 11 are different, and no path is missing. The differing paths are later candidate versions in migration runner, Buyer Matching/CRM tests, Local Admin UI and documentation; no unique path from #214 needs to be restored. #210/#211/#212 are closed superseded donors; the two unlinked reconcile refs remain provenance only.

Three duplicate-head SHA groups exist across all refs:
- `a89fae5b59904e1966e12a7aa82e78404bbfd518`: `backup/final-integration-state-2026-12-13-v2` and `integration/mvp-code-2026-12-13`.
- `ee892fefa6dd7b8c4f69b431136de7b2cecac2fc`: `backup/post-auth-foundation-integration-2026-12-13` and `backup/pre-crm-runtime-integration-2026-12-13`.
- `7a1d21498d91b272fccec1f797634e303dfea502`: `backup/pre-integration-docs-branch-2026-12-13` and `docs/key-os-crm-permission-sales-contract-2026-12-13`.

Merged-PR head inventory: 129 unique branch refs; 126 still exactly match their merged PR head SHA. Three refs moved after merge: `main`, `feature/key-os-twenty-workspace-foundation` (#145), and `security/voice-proxy-boundary-2026-10-31` (#10). No deletion was performed.

Snapshot: main `431d941d47abffd27ed1b42632838b4aed6cc283`; candidate #213 head `41c42ae3c2540ecc07b880fadc35ead6fea79de6`; compare 24 ahead / 13 behind / 60 changed paths. PR #213 remains Draft. No branch refs changed.

Next: inspect only the two merged-PR branches whose tips advanced after merge (#145 and #10), then continue closed-unmerged PR-head reconciliation. Preserve all refs; no force-push, rebase or deletion.


### Authoritative session checkpoint — 2026-12-25 (G193: moved merged-PR branch tips)

The two merged-PR branches whose current tips differ from their merged PR heads have now been reviewed:

- **PR #145 — `feature/key-os-twenty-workspace-foundation`:** current branch is 12 commits ahead of the merged PR head and 0 behind it, with six changed paths. The post-merge additions are the workflow persistence line (044), its repository/acceptance tests and architecture drafts. Main contains the same 044 migration blob under `sql/deferred/pr150/`; current main repository, PostgreSQL acceptance and workflow assertions are substantially newer (52,044 vs 29,583 bytes; 107,634 vs 96,269; 29,424 vs 18,929). The roadmap/contract docs in the branch are older. No unique source path remains to port. Keep the branch as historical provenance.
- **PR #10 — `security/voice-proxy-boundary-2026-10-31`:** current branch is one commit ahead of the merged PR head and 0 behind, changing only `.github/workflows/key-os-source-tree-ci.yml`. Main's workflow is newer and includes the isolated Postgres session-resolver path/acceptance; the branch's server implementation is older than main, whose voice-proxy guard is already present. No unique source delta remains to port. Keep the branch as historical provenance.

Merged-PR head inventory remains 129 unique refs, 126 exact current tips and three moved refs (main, #145, #10). No deletion was performed.

Snapshot: main `dde469e14f7c0310204f1733bcb8ebc4101a1202`; candidate #213 head `41c42ae3c2540ecc07b880fadc35ead6fea79de6`; compare 24 ahead / 14 behind / 60 changed paths. PR #213 remains Draft.

Next active item: BRANCH-SYNC-06 — continue the 63 closed-unmerged PR-head review in bounded groups, prioritizing branches not already superseded by later merged work. Preserve all refs; do not delete, rebase or force-push.


### Authoritative session checkpoint — 2026-12-25 (G194: closed-unmerged legacy PR review, batch 1)

Reviewed the remaining older closed-unmerged PRs against their documented successor chains and current main:

- #8 → #9 → merged #10; #11/#12/#13 and #31/#41/#42 are historical architecture/tenant-boundary reviews. Their docs/tests are present in main in later versions; no independent source port.
- #19–#22 session resolver experiments are superseded by the more complete isolated `spikes/postgres-session-resolver` proof in main. They remain non-production spikes.
- #24 auth-store outage semantics (401 invalid identity, 503 dependency outage, 403 explicit denial) are present in current main with expanded authz/CRM HTTP tests. The donor's authz/CRM HTTP code and tests are older.
- #51 lead-assignment code/tests are present in main under `spikes/lead-assignment/`; it remains INTERNAL_ONLY and is not wired into the production runtime.
- #77 is the only distinct content set in this batch: 23 changed paths, 14 absent from main (business plan, academy, legacy HTML, strategy and design-reference materials). Keep the branch as a separate historical business-knowledge snapshot. Do not copy these materials into product source or overwrite current docs without owner review.
- #153's two validation-only source changes were applied to the Phase2 branch, which is already contained in main. #172 is superseded by merged #175; #173/#177 by merged #178; #179 by the later AP-01 reconciliation; #200's append-only-manifest intent is represented in the filename-derived sparse-ID runner contract. No donor is to be merged independently.

This batch adds no production source change. Closed-unmerged branches remain preserved; no branch refs were deleted or updated. No tests, Actions, PostgreSQL, SQL, runtime or deployment executed.

Snapshot: main `4a9d286afd68b074460d073af4a462f211ec4a11`; candidate #213 head `41c42ae3c2540ecc07b880fadc35ead6fea79de6`; compare 24 ahead / 15 behind / 60 changed paths. PR #213 remains Draft.

Next active item: continue the remaining closed-unmerged PR-head audit, grouping older branches by their explicit superseding PRs and isolating any genuinely unique files before considering cleanup.


### Authoritative session checkpoint — 2026-12-25 (G195: BRANCH-SYNC-06 / closed-unmerged PR batch 2)

- Refreshed live PR #213 before continuing the branch audit. It remains the only open PR, Draft, not merged. Current head `41c42ae3c2540ecc07b880fadc35ead6fea79de6`; live main `e0118b6bfb7e192d76f39f4bdbc6c19006ea04b8`; merge base `500890f642fe61dcf0f7a8f03a7862667e58911a`; comparison is 24 ahead / 16 behind / 60 changed paths, status diverged, GitHub mergeable=false. PR #213's body was corrected with this live snapshot; no branch ref or source file was changed. Do not merge until a real tree-level reconciliation incorporates the 16 main-only commits and resolves shared-file conflicts.
- PR #44 (contact identity collision design) has zero changed paths against current main; the exact design document is already present. KEEP branch as provenance; no port. The design remains proposal-only; issue #33 tracks implementation.
- PR #51 (lead-assignment spike): exact blob comparisons confirm workflow, package files, SQL, repository implementation and both unit/PostgreSQL acceptance tests are identical to current main. The donor README/DESIGN differ, but current main versions are longer/current. KEEP branch as provenance; no source/test/documentation port. The spike remains isolated under `spikes/lead-assignment/`; it does not authorize runtime route/UI wiring or production migration.
- PR #52 (contact-identity review spike): repository implementation, SQL, package files and repository test are identical to current main. Current main's README/DESIGN and PostgreSQL acceptance fixture are newer; the donor's acceptance fixture predates the main fixture's read-only legacy collision preflight and broader coverage. The donor-only workflow `.github/workflows/key-os-contact-identity-review-spike.yml` is absent from main; do not restore it without a separate CI-scope decision. KEEP branch as provenance; no unique source/test delta to port. Contact identity remains an isolated spike, not a production intake/review workflow.
- This batch found no missing product-source change and no safe branch cleanup candidate. Preserve all closed-unmerged refs; do not delete, rebase or force-push.
- Verification was static blob/path comparison only. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment executed.

Next active item: continue BRANCH-SYNC-06 with the next unreviewed closed-unmerged PR family after #52, preserving refs and checking exact blobs against current main before any port or cleanup.


### Authoritative session checkpoint — 2026-12-25 (G196: BRANCH-SYNC-06 / closed-unmerged PR batches 3–4)

This checkpoint continues from G195. It does not reopen RC-0.1/0.2 or activate RC-0.3/0.4/0.5. All dispositions below are static PR metadata, path and source/blob comparisons; they do not imply runtime acceptance.

**PR #53–#80 / documentation and early foundation**
- #53–#60 and #61–#76: merged PR history; retain branch refs as provenance. No re-integration task is created by their existence.
- #77 is closed unmerged. Its 23-path knowledge-base reorganization was superseded in two bounded steps: #78 merged the repository structure/archive/navigation work; #79 merged the remaining approved agent-compensation policy. Keep #77 as provenance; do not replay its broad file moves or overwrite current docs. PR #80's project context passport is merged.
- #81 minimum deal/cash-register specification is closed unmerged and superseded by merged #95, which rebased/refined the same three documentation paths on current main. Keep #81 as provenance; no replay. The specification remains DRAFT / NOT OWNER-APPROVED.
- #82–#97 are merged documentation/security/finance work. #98 is closed unmerged; its proposed archive JSX edits and duplicate data-contract document were explicitly rejected in favor of the canonical CFO rebuild spec/kernel. Keep #98 as provenance; no port.
- #99–#120 are merged finance/auth/domain work. The merged CFO Cockpit kernel, adapters, view model, UI status panel, snapshot validator and data-quality safeguards remain a calculation/read-model foundation only; no verified live finance source or production ingestion is implied. Unified CRM + Finance architecture is owner-approved, but runtime/release gates remain separate.

**PR #121–#145 / unified finance, authentication and CRM integration**
- #121–#126: merged Finance commands/read models and opaque employee-session/credential foundations; documentation records remaining Argon2id provider, login, MFA, abuse, deployment and protected-route gates.
- #127 infrastructure design is merged as a draft/reference package; Railway and proposed recovery targets are not production approvals.
- #129 Argon2id package decision is merged documentation. #130 login-service draft is closed unmerged and superseded by #131; preserve it as provenance.
- #131–#145 contain the cumulative authentication, CRM runtime, bootstrap, MFA, Local Admin, task, workspace and workflow-foundation history. The integration lineage was subsequently consolidated through #163/#164 and the Phase A integration line; do not re-import these donors individually.
- #142–#144 and #145 are merged on their recorded integration ancestry; verify current-main tree/RC state before interpreting an individual PR's base branch as proof of direct main merge.
- #146–#149 are closed-unmerged workflow-step attempts, explicitly superseded by #150. #150 is merged on the workflow foundation branch; its migration 044 remains deferred, not activated.
- #151's workflow/effect-ledger increment is preserved in the later workflow/developer handoff integration lineage. #152 is merged on its recorded stacked base; migration 061 remains deferred. Do not merge or activate these donor PRs independently.
- #153 is closed unmerged validation-only work; its two source changes were applied to the Phase2 branch, with no successful CI claim. #154 is a merged documentation checkpoint on its recorded integration ancestry.
- #155–#170 are merged integration/reconciliation packages. #163/#164 are clean-main imports of the auth/CRM/MFA source slices; #165 imports exact-money boundaries; #168/#169 cover catalogue and purchase-intake integration; #170 is a merged PR-template update. Their merged state does not supersede current release acceptance gates.

**PR #171–#180 / current buyer-matching and migration transition**
- #171 is merged source-inventory/status documentation. Its findings are historical snapshots; refresh against live main before code action.
- #172 is closed unmerged and superseded by merged #175, which adds the Local Admin catalogue BFF route gate and real-HTTP test. No replay of #172.
- #173 and #177 are closed unmerged; their Buyer Matching implementation is superseded by merged #178. Preserve donor refs; no independent merge.
- #174 local-development configuration/runbook is merged; it retains INTERNAL_ONLY and explicit migration/runtime setup boundaries.
- #176 merged Buyer Matching schema migrations 024/025 into the active sequence. The current active manifest therefore remains 001–025, not the pre-#176 001–023 snapshot in older notes.
- #178 merged the Buyer Matching CRM vertical slice. This is source-wiring evidence, not proof of end-to-end runtime acceptance.
- #179 is a closed-unmerged documentation/migration review snapshot with stale AP-01 sequence 028/030/032 and pre-sparse-runner assumptions. Its claims are superseded by the later attachment-first AP-01 reconciliation and PR #213; keep as historical provenance, do not replay.
- #180 is now **closed unmerged**, explicitly superseded by PR #213. Its sparse numeric migration-runner source is carried byte-identically in #213; its old test fixture sequence 028/030/032 is obsolete. The current candidate fixture uses deferred 028/029/030/032/033/035. Active manifest remains 001–025; AP-01 SQL remains deferred; no SQL executed. Preserve #180 branch/history; do not merge independently.

**Batch outcome**
- No unique product-source delta from #77, #81, #98, #130, #146–#149, #153, #172, #173, #177, #179 or #180 is authorized for independent transplant.
- PR #51/#52/#44 dispositions remain as recorded in G195: exact current-main source/test coverage or newer main documents; the isolated spikes are not production wiring. PR #52's donor-only workflow remains excluded pending a CI-scope decision.
- All donor branches remain preserved. No branch deletion, force-push, rebase or source merge was performed in this checkpoint.
- No tests, GitHub Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance was executed.
- No migration manifest change was made. Active manifest is 001–025; AP-01 attachment/calendar candidates 028/029 and remaining 030/032/033/035 remain deferred.

**Next active item:** continue BRANCH-SYNC-06 with the next unreviewed closed-unmerged PR family after #180, using the current live main tree and exact blob/path comparison. Preserve every ref; isolate only genuinely missing source/test artifacts. Do not use PR numbers or old PR descriptions as substitutes for live branch/tree evidence.


### G197 — clarification to G196 PR #77 disposition (2026-12-25)

G196's wording that PR #77 was "superseded in two bounded steps" must be read narrowly and is corrected here to avoid implying full content equivalence.

- PR #78 superseded the overlapping repository-root cleanup, archive moves, navigation and structure work. PR #79 separately carried the agent-compensation policy into main.
- G194's exact path review remains authoritative: PR #77 had 23 changed paths, of which 14 were absent from main at that review. Those absent business-plan, Academy, legacy HTML, strategy and design-reference materials were not all transplanted by #78/#79.
- Therefore #77 is **PARTIALLY SUPERSEDED / KEEP AS HISTORICAL KNOWLEDGE SNAPSHOT**, not fully superseded. Do not replay its broad reorganization. The 14 unique materials remain preserved on the donor branch; individually review only if a current business task needs one. Do not move them into KEY OS product source or overwrite current business documents without owner review.
- No branch or file mutation was made for #77. This correction supersedes any broader reading of the G196 summary.

### G198 — BRANCH-SYNC-06 / PR #181–#214 donor reconciliation (2026-12-25)

This checkpoint records the live PR metadata review and current-main comparison performed after G197. It does not claim source/runtime acceptance.

**Calendar, showing and AP-01 donors**
- #181–#184 (calendar/showing migrations, Event Core HTTP, Local Admin BFF and UI), #186 (shortlist-to-showing handoff), #187 (unified showing feedback/property reactions/next tasks), #201 (calendar 029), #202 (attachment 028), and #204 (AP-01 deferral/runner acceptance) are closed-unmerged and explicitly superseded by canonical candidate #213. Preserve their refs as provenance; do not merge them separately.
- #185's event-level feedback/atomic next-task work is superseded by #187. #196 is superseded by #187 after the recorded bounded comparison: all nine changed paths are represented, #187 has the stronger responsible-agent/follow-up-task behavior and tests, and the manager-reassignment variant is not adopted.
- #180 remains superseded by #213; sparse numeric filename-prefix ledger handling is represented in #213. Do not revive the stale 028/030/032 sequence.
- #213 remains the sole AP-01/calendar/showing reconciliation review surface. It is still open, Draft, unmerged, and not merge-ready. Its head is 41c42ae3c2540ecc07b880fadc35ead6fea79de6 on reconcile/ap01-stack-current-main-2026-12-25-g182. A fresh comparison against live main reports 24 commits ahead / 20 behind / 60 changed paths, status diverged; GitHub PR metadata reports mergeable=false. Do not merge, force-push, or claim branch synchronization.
- The active Event Core migration manifest was fetched directly from live main and contains exactly 001–025. AP-01 migrations remain deferred and unregistered; no SQL was executed. The candidate must be synchronized by a real tree-level merge/reconciliation, not by editing snapshot prose or copying stale RC files.

**Buyer Matching and read-policy donors**
- #191 is superseded by #192. #193–#195 are superseded by #192. #192 is in turn superseded by #213; its approved eligibility, scope, evidence/UI and regression changes are represented there, but its standalone PostgreSQL assertion module is excluded because it is not wired into the acceptance harness and references absent deferred migration 062. Preserve all original branches; no separate merge.
- #207 is superseded by #209. #209 is reconstructed in #210 and then superseded by #213. #210 and #211 are also superseded by #213. Their approved named lead-read policy, minimized response projections, Buyer Matching hardening and tests are represented in the single candidate; no donor is to be merged independently.
- #214 is closed-unmerged and superseded by #213. Its regressions include loss of shortlist property_id required by the calendar handoff, weaker idempotency/reminder expectations, and omitted lead-read, authorization and lifecycle regression coverage. Keep the donor branch for provenance.

**Other PRs in this reviewed interval**
- #188, #189, #190, #205, #206 and #208 are merged documentation/governance or evidence checkpoints. Their merged status does not mean tests or product runtime acceptance occurred; retain their history.
- #197 and #198 are closed-unmerged and superseded by #204/#213. #199 and #200 are closed-unmerged and superseded by #204; specifically, do not transplant ordinal-ledger semantics from #200.
- No branch was deleted, rebased, force-pushed or merged in this checkpoint. No tests, Actions, PostgreSQL, browser, runtime or deployment acceptance were executed.
- Current disposition is provenance preservation plus one canonical candidate. No duplicate donor merge path is authorized.

**Next active item:** continue with exact path/blob reconciliation of the remaining closed-unmerged PR families outside #181–#214 and refresh the Git branch inventory against live refs. Before any candidate merge, reconcile the 20 main-only commits into #213 with a real merge and review all 60 changed paths. Preserve the active migration boundary 001–025 and all deferred AP-01 SQL.

### G199 — BRANCH-SYNC-06 live repository census (2026-12-25)

Fresh complete GitHub branch pagination returned **240 unique refs** (100 + 100 + 40; no next cursor). Prefix distribution: docs 56; feat 23; fix 22; backup 22; finance 20; feature 19; integration 16; chore 7; reconcile 7; test 7; architecture 6; security 6; spike 6; unprefixed 5; audit 2; auth 2; ci 2; prep 2; and one each cfo-cockpit, design, infra, integrate, main, ops, source and validation. These are counts, not deletion groups. The 22 backup refs remain preserved.

Fresh PR search: **64 closed-unmerged PRs** and **one open PR**. The sole open PR is #213 (Draft, unmerged); this is not a full merged-PR count because the merged search endpoint is capped at 100 results. Do not treat earlier historical counts as current totals.

Fresh PR #213 comparison against live main: candidate head 41c42ae3c2540ecc07b880fadc35ead6fea79de6; merge base 500890f642fe61dcf0f7a8f03a7862667e58911a; **24 commits ahead / 22 behind / 60 changed paths**, status `diverged`; GitHub PR metadata `mergeable=false`. PR #213 remains unsynchronized and must not be merged. Its recorded base SHA is stale relative to live main.

Repository default branch is `main`; visibility is public. No branch was deleted, rebased, force-pushed or merged in this census. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance were run. Active migration manifest remains 001–025; AP-01 remains deferred.

Next: classify the remaining 240 refs by exact head SHA and associated PR, starting with non-PR/orphan refs and duplicate reconciliation candidates. Do not infer safety from prefix or branch age. Keep all refs until path/tree provenance and current-main equivalence are established.
### G200 — exact comparison of reconciliation branches against PR #213 (2026-12-25)

Fresh comparison after G199 documentation commits: PR #213 head 41c42ae3c2540ecc07b880fadc35ead6fea79de6 remains 24 ahead / 24 behind / 60 changed paths versus live main, status diverged; GitHub mergeable=false. This supersedes G199's earlier 22-behind observation, which was captured before the two G199 commits had both landed.

**Sparse migration donor branches**
- `reconcile/pr180-sparse-migration-ledger-2026-12-25`: `migration-runner.mjs` blob is identical to #213. Its `migration-runner.test.mjs` is not identical: donor retains an older test labelled for 028/030/032 and lacks the candidate's explicit test that all AP-01 028/029/030/032/033/035 SQL remains deferred and absent from the active 001–025 manifest. Do not port the old test.
- `reconcile/pr180-sparse-ledger-current-main-2026-12-25`: test blob matches #213, but runner differs only in the preflight-script validation block. #213 has the stronger explicit rejection and error message (`Migration manifest must not include preflight scripts.`); retain #213 version. Neither donor branch is a superior replacement. Preserve both refs.

**Buyer Matching #192 donor branch**
- The #192 reconciliation branch has eight changed paths relative to main. Against #213, the repository source, authorization tests, buyer matching tests, SQL-parity tests, HTTP tests and Local Admin UI are not blob-identical. The candidate contains newer/integrated implementations and includes the required held-showing evidence checks; the donor's separate `buyer-matching-v2-postgres-assertions.mjs` is absent from #213 and remains excluded pending a valid migration/harness contract.
- Donor-only UI copy and request-sequence test assertions are not transplanted: the candidate has since integrated calendar/showing behavior, and the donor test is tied to request-loader functions not present in the candidate. However, the semantic equivalence of every changed assertion is not yet fully established. Keep the donor as provenance; no independent merge.

**Read-projection #209 donor branch — review gate reopened**
- #209's `real-estate-catalog-repository.mjs`, `task-scope-repository.mjs`, and corresponding catalog test blobs are identical to #213. Its CRM HTTP and Buyer Matching source/test blobs differ because #213 includes later integrated routes and behavior.
- The #209 shortlist projection test intentionally asserted a minimized response excluding most internal fields. #213's current shortlist query returns `property_id` (required by calendar handoff) plus `unit_number`, `price`, `currency`, `project_name`, `city`, and `developer_name`. This is not blob-equivalent to #209's narrower projection. The additional fields may be used by the current UI/HTTP mapping; do not strip them blindly. Mark the response minimization as **OPEN REVIEW**, verify actual UI consumption and least-data necessity, then retain only fields justified by the calendar handoff/UI contract. G198's broad statement that all #209 projection hardening is fully carried is qualified by this finding.
- Keep both #209 reconciliation branches as provenance. Do not merge either donor; do not claim the minimized projection gate is closed until the review is completed.

**Disposition and next action**
- All seven `reconcile/*` refs remain preserved. The alternate `reconcile/ap01-calendar-showing-current-main-2026-12-25` is a separate 73-ahead/36-behind, 58-path diverged candidate and is not interchangeable with #213; it requires its own tree review before selection.
- No source file, branch ref, migration manifest or PR state was changed in this comparison. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance were run.
- Next: inspect the current Local Admin UI consumers of the shortlist response, close the #209 least-data review with a field-by-field contract, then perform a real merge/reconciliation of main-only commits into the chosen candidate. Do not merge while the branch is diverged or the review gates remain open.
### G201 — close field-level #209 shortlist projection review (2026-12-25)

The G200 OPEN REVIEW is now resolved at static contract level after inspecting the exact current Local Admin UI and Event Core HTTP projection.

- The shortlist UI directly renders `project_name`, `unit_number`, `developer_name`, `city`, `price`, and `currency`; it uses `property_id` in the `data-bm-showing` action to create the calendar showing. The repository projection selects only `si.id`, `si.property_id`, `si.status`, `p.unit_number`, `p.price`, `p.currency`, `pr.name AS project_name`, `pr.city`, and `d.name AS developer_name`.
- These fields have a concrete current consumer. The extra display fields are not an accidental raw-row leak; the projection excludes `position`, `note`, timestamps, building/section, rooms, area, floor, finishing, layout URL, property status, project/developer IDs, address and other non-UI columns. `property_id` is the minimum handoff key required by the calendar.
- Decision: **KEEP the current #213 projection**. Do not copy #209's narrower projection verbatim because it would remove fields the current UI renders and the property key needed for calendar handoff. Preserve #209's least-data principle; if the UI contract changes, re-evaluate the exact field list. This closes the #209 response-minimization review for the current UI contract.

**Fresh candidate status after G200:** #213 remains Draft/open/unmerged and not mergeable. Live comparison is 24 ahead / 25 behind / 60 changed paths, status `diverged`, merge base 500890f642fe61dcf0f7a8f03a7862667e58911a. The one additional main-only commit since G200 is the G200 documentation checkpoint itself; this is expected while Release Control continues to be maintained on main. Candidate head remains 41c42ae3c2540ecc07b880fadc35ead6fea79de6; recorded PR base SHA remains stale.

No source files or branch refs changed in G201. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance were run.
### G202 — backup branch ancestry audit (2026-12-25)

All 22 live `backup/*` refs were fetched with their exact head SHAs and compared to `main`. Every one is a strict ancestor of current `main` (`ahead_by=0`, `behind_by>0`, `changed_paths=0`, merge base equals the backup head). Thus no backup branch contains unique commits or a tree delta absent from main. One duplicate pointer was found: `backup/post-auth-foundation-integration-2026-12-13` and `backup/pre-crm-runtime-integration-2026-12-13` both point to `ee892fefa6dd7b8c4f69b431136de7b2cecac2fc`. The oldest/most divergent pointer is `backup/pre-integration-docs-branch-2026-12-13`, still an ancestor of main.

Disposition: **HISTORICAL CHECKPOINT / NO UNIQUE SOURCE DELTA / PRESERVE FOR NOW**. These refs do not need merging or source reconciliation. Since the GitHub connector exposes no dedicated delete-branch operation in this session, no branch deletion was attempted. If a later cleanup pass removes redundant refs, retain at least one clearly named checkpoint for each meaningful milestone; commit history remains reachable through main.

Next active family: inspect non-backup branches with no current PR association, first `nivsuvorov-wq-patch-*`, `spike/*`, `test/*`, and remaining `docs/*`/`fix/*` candidates. Compare exact heads to main and then inspect unique paths before disposition. Do not infer branch safety from age or prefix.
### G203 — orphan branch family review: patch refs, opaque-session spikes, and test donors (2026-12-25)

**Patch refs.** All four `nivsuvorov-wq-patch-1..4` heads were compared to main. Each is a strict ancestor (ahead 0, behind >0, zero changed paths, merge base equals head). No unique content; historical refs only. No merge or deletion.

**Opaque-session spike refs.** Six `spike/*` refs were compared. Five `spike/opaque-session-proof*` branches diverge from main but contain only older spike-directory versions of the isolated PostgreSQL session resolver. Main already contains a more developed spike with `__Host-key_os_session`, required idle timeout, idle/absolute expiry enforcement, CSRF-token-hash loading and updated README/test coverage. The v3 branch's old cookie name, no idle expiry, no CSRF loader and weaker SQL are inferior; do not transplant. `spike/postgres-trusted-session-resolver` contains two files under an old normalized candidate snapshot path absent from main; these are an older candidate adapter/test and do not supersede the more advanced isolated spike or current active auth runtime. Keep all six as historical provenance; no code merge.

**Test donors.** Seven `test/*` refs are diverged. The focused `test/buyer-matching-cross-agent-scope-coverage-2026-12-14` branch contains two additional tests not present in current main's Buyer Matching repository test file: every repository operation (`get/save/addProperty/suggest/updateItem`) must stop before buyer/shortlist/inventory access for an unassigned agent; and every operation must reject unsupported roles before opening a DB connection. Current main source's shared `lockLead` is called by all five operations and `validate` rejects roles before DB access, so the intended behavior appears implemented. Main tests currently prove the denied scope and unsupported-role behavior only for `get`, not every operation. This is a genuine regression-coverage gap, not a confirmed source bug. Keep the donor branch and record a test-port candidate; do not append tests to main without running the relevant Node suite.

Other test refs in this batch (`actual-http-crm-route-absence`, `crm-routes-remain-unmounted`, `lead-scope-postgres-acceptance-v1`, `pagination-scope-acceptance`, `remove-forced-exit`, `tenant-isolation-acceptance`) contain old candidate snapshot, CI workflow, test, or release-archive paths. They remain pending exact semantic comparison to current main; no blanket merge or deletion.

**PR association.** GitHub PR search returned no PRs for the six opaque-session spike heads. The patch refs are historical ancestry only. The buyer cross-agent test branch has no matching open/closed PR association in the search result.

No branch was changed or deleted. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance were executed. Next: finish exact comparison of the remaining six `test/*` donors, then proceed to the `docs/*` and `fix/*` branch families. Keep the buyer cross-agent test coverage gap open until tests can be run.
### G203 — spike/test/patch branch-family disposition (2026-12-25)

Live page-3 refs were compared by exact branch head against main. The compare endpoint reports large behind counts because these branches share older merge bases; use ahead count and per-path delta, not the behind number alone, to judge retained work.

**Four `nivsuvorov-wq-patch-*` refs:** all are strict ancestors of main (ahead 0, changed paths 0). They contain no unique commits or tree delta. Disposition: historical/automatic patch checkpoints; no merge; preserve for now.

**Six `spike/*` refs:** all are old-baseline, diverged experiment refs sharing merge base `723ce392a21ac12a6b71e31ca567da6c6d5397c1`. Ahead counts range 2–22. They contain variants of `spikes/postgres-session-resolver/`, including `010_server_sessions.sql`, resolver modules, package manifests, acceptance tests, and CI workflows; `spike/postgres-trusted-session-resolver` instead adds a candidate-local resolver and test. PR search associates the first spike families with closed PRs titled `Add PostgreSQL session and trusted-principal proof`, `Session resolver isolated CI`, `Session validation spike`, and `Draft session schema and resolver spike`; v3 and candidate-local resolver have no matching PR returned. Disposition: **KEEP AS DORMANT EXPERIMENT / NO MERGE**. The session schema SQL, DB resolver and CI activation are not approved for the active 001–025 manifest or runtime. Preserve as provenance; do not activate SQL or workflows.

**Seven `test/*` refs:** all diverged from main and carry isolated old-baseline deltas. `test/actual-http-crm-route-absence` (2 ahead/2 paths) and `test/crm-routes-remain-unmounted` (1 ahead/1 path) preserve guards against premature route mounting; these are historical evidence, not a reason to unmount current routes. `test/remove-forced-exit` (3 ahead/3 package/readme paths) preserves a process-exit test-runner fix; not merged without checking current package scripts. `test/lead-scope-postgres-acceptance-v1` (35 ahead/16 paths) includes PostgreSQL acceptance tests, dormant session-resolver spike files, workflow changes and normalized ZIP/hash artifacts; keep as acceptance donor, do not merge binary artifacts or activate DB/CI. `test/pagination-scope-acceptance` (30 ahead/9 paths) and `test/tenant-isolation-acceptance` (18 ahead/6 paths) contain overlapping older PostgreSQL integration, documentation and normalized ZIP/hash changes; preserve for evidence, no bulk merge.

**Buyer Matching test donor:** `test/buyer-matching-cross-agent-scope-coverage-2026-12-14` (3 ahead/3 paths; closed PR titled `[SUPERSEDED BY #192] test: cover Buyer Matching cross-agent authorization boundaries`) contains three test cases absent from current main: assignment-scope denial across all repository operations, unsupported-role rejection before DB access across all operations, and direct HTTP read/mutation hiding of unassigned leads. These are valuable coverage gaps, but the branch is based on an older tree and is superseded by #192. Disposition: **PRESERVE AS TEST DONOR; PORT ONLY AFTER REBASE/ADAPTATION AND RUNNABLE TEST VALIDATION**. No source changes or tests were applied in this pass.

All 17 refs above remain intact. No branch was deleted, merged, force-pushed, or rebased. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance were run. Next: continue through remaining docs/fix/feat/finance/integration branches, prioritizing unique main-missing paths and distinguishing current source from historical release artifacts.
### G204 — docs/feat/fix branch-family audit, first source-delta block (2026-12-25)

Fetched all 101 live refs matching `docs/*`, `feat/*`, and `fix/*` across the branch listing. This checkpoint records exact compare results for indices 80–100 (21 refs). The compare endpoint reports very large behind counts for several 2026-10 branches because their histories descend from older imported baselines; disposition is based on ahead commits, changed paths and exact file inspection, not behind count alone.

**Historical/superseded candidates — preserve, do not merge wholesale:**
- `fix/auth-store-outage-status-v1` (29 ahead/15 paths) and `fix/crm-interaction-audit-atomicity-v1` (102/19) contain old candidate source, PostgreSQL session-resolver spike, old workflow and normalized ZIP/hash release artifacts. Preserve as evidence; do not activate spike SQL/CI or copy generated ZIP/hash artifacts.
- `fix/contact-identity-warning-no-auto-merge-2026-10-31` (8/5), `fix/event-core-relational-integrity-2026-10-31` (4/9), and `fix/task-visibility-owner-rule-2026-10-31` (11/8) contain old candidate source, SQL/acceptance, workflow and historical release snapshots. Keep as donor evidence; no bulk transplant into current candidate.
- `fix/crm-interaction-lead-owner-lock-2026-11-01` (4/3), `fix/crm-request-integrity-before-action-2026-11-01` (2/2), `fix/interaction-command-lead-owner-scope-2026-10-31` (2/2), and `fix/crm-http-explicit-action-authorization-2026-11-01` (1/5) are narrow older source/test donors. Do not merge old source trees; their security intent must be checked against current route/authorization contracts before any targeted test or code port.
- `fix/local-admin-catalog-bff-routing` (3/2) and `fix/catalogue-bff-route-current-main` (2/2) are older BFF routing/test variants; preserve for comparison, no merge.

**Current integration families requiring targeted reconciliation:**
- Buyer Matching: `fix/buyer-matching-held-showing-ui-feedback` (2/2), `fix/buyer-matching-shortlist-inventory-eligibility` (5/8), `fix/buyer-matching-v2-acceptance-migration-path` (3/2), and `fix/buyer-matching-v2-ui-evidence-display` (2/2). These are donor variants over current candidate files. Do not merge separately: compare against the integrated #213 tree and #192/#209 evidence before deciding whether any test assertion is still missing. The shortlist inventory branch's standalone PostgreSQL assertion and SQL-parity tests remain unapproved for activation absent the reviewed migration/harness contract.
- `fix/deal-lifecycle-developer-inventory-boundary` (6/3) is not a clean replacement: its repository file is older (8,769 bytes vs main's 10,004 bytes) and lacks current `property_id`-based inventory transition/audit handling present in main. Preserve as provenance; do not transplant.
- `fix/rc03-lead-read-action-enforcement` (24/9) and `fix/rc03-lead-read-action-enforcement-v2` (9/7) are historical security-contract donors. V2 `crm-http.mjs` differs materially from main: it adds explicit read-action checks and strips created_by/updated_by in one response, while main currently maps shortlist suggestions to a raw repository result. Keep for a focused security/data-minimization review; do not replace the current HTTP module wholesale. V2 Buyer Matching repository also differs and needs line-level review before any port.

**Migration sequence — do not reintroduce superseded 028/030/032 chain:**
- `fix/migration-ledger-filename-version-acceptance` (139/44) contains a sparse ledger implementation and migration runner acceptance work, but its manifest explicitly adds `028_crm_calendar_events.sql`, `030_crm_showing_integrity.sql`, `032_calendar_event_properties.sql`, `033_calendar_event_command_idempotency.sql`, and `035_calendar_event_property_feedback.sql`. This sequence is stale relative to current PR #204's 028/029 attachment/calendar plan. Do not transplant this manifest or activate its SQL. Keep only the reusable migration-ledger/filename-validation concepts where verified against #213.
- `fix/sparse-migration-version-ledger` (6/2) contains the general sparse numeric migration validation and preserves immutable 001–025 prefix, but its runner is not blob-identical to #213/main and its test/manifest pair is not sufficient as a standalone donor. #213 remains the selected implementation because it includes the explicit preflight-script rejection and matching current tests.
- `fix/migration-postgres-acceptance-001-025` (5/2) adds a dedicated PostgreSQL 16 acceptance runner and audit documentation. Preserve as an acceptance-harness donor; do not run it while Actions/DB acceptance is unavailable, and do not infer acceptance from its existence.

**No source or branch mutation in G204.** No branch was deleted, merged, rebased or force-pushed. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance were run. Next: finish indices 0–79 (docs and feature families), then inspect the high-priority RC03 security donors and any still-open buyer/calendar deltas against the chosen #213 candidate. Main remains the authoritative source; donor refs are not release state.
### G205 — documentation branch audit, indices 0–9 (2026-12-25)

Exact compare against live main for the first 10 of 101 `docs/*`/`feat/*`/`fix/*` refs:

- `docs/agency-operating-process-architecture-draft-2026-11-01` and `docs/approve-event-core-as-canonical-crm-backend`: strict ancestors of main (ahead 0, zero changed paths). No action.
- `docs/align-single-agency-architecture-v1` (13 ahead/4 paths): older architecture drafts (canonical backend/data model/identity and tenant boundary/source mapping). Preserve as design provenance; do not merge over later canonical architecture.
- `docs/ap01-migration-sequence-reconciliation-2026-12-14` (4/1): donor AP-01 proposal is longer than main's current copy, but its §17.8 records the old PR #187 layout 028/030/032/033/035 and old 001–025 ordinal-ledger proposal. Main's current AP-01 document already carries a 2026-12-24 current-main reconciliation and explicitly supersedes older current-state claims. Do not overwrite main with this donor; retain its historical SQL/runner review as provenance and preserve the current 028/029 decision in active RC.
- `docs/approved-d03-d04-d05-policy-2026-11-01` (6/6) and `docs/authorization-matrix-draft-v0-1` (12/1): older role/scope/action matrix and trusted-principal policy drafts. Main's corresponding matrix has a newer/larger blob; keep donors for traceability, do not overwrite or merge stale policy drafts. Reconcile only if a concrete control is absent from current security contracts.
- `docs/business-knowledge-base-2026-11-01` (9/23): contains business, academy, design-reference and legacy archive material. Its `docs/INDEX.md` and `AGENT_COMPENSATION_POLICY.md` are older/smaller than the current main versions (main 8,053 vs donor 1,865 bytes; compensation 7,356 vs 5,428 bytes). Main also contains newer buyer/finance docs. However, the donor branch includes source PDFs and legacy HTML/archive items absent from main (including `KEY — Бизнес-план v3.PDF`); preserve branch as historical source. Do not bulk-merge its 23 paths. A later content pass should decide whether unique originals belong under `archive/` or whether current main already contains equivalent information.
- `docs/buyer-operations-process-v0-1` (27/5): older buyer-process/CRM contract drafts. Main's corresponding buyer process file is larger and more recent; keep donor for decision history, no overwrite.
- `docs/cfo-data-source-decision-draft-2026-11-01` (3/2) and `docs/cfo-no-data-status-2026-11-01` (2/2): older CFO Cockpit decision/status variants. Current main has evolved finance contracts/specs; preserve donors, no direct merge. Demos remain non-factual; no CFO data source is activated by these refs.

**G205 disposition:** no source or branch changes. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance. Main's newer versions remain authoritative; unique business-source originals are retained as a separate archive-review queue. Next: indices 10–19.
### G206 — documentation branch audit, indices 10–19 (2026-12-25)

Exact compare against live main for the next 10 of 101 `docs/*`/`feat/*`/`fix/*` refs:

- `docs/cfo-register-integrity-status` (2 ahead/2 paths) and `docs/cfo-snapshot-v1-status` (2/2): older CFO Cockpit README/rebuild-spec status snapshots. Main's rebuild spec and app README have newer content; preserve as history, no overwrite. Do not treat snapshots as proof that registers or data sources are connected.
- `docs/clarify-manager-lead-scope` (1/1): only an older `REPOSITORY_STATUS.md` snapshot; main status is substantially newer (144 KB vs 24 KB). No transplant.
- `docs/contact-identity-review-design` (2 ahead/0 changed paths): commit-only history with no tree delta. No source reconciliation required.
- `docs/d04-trusted-principal-contract`: strict ancestor of main (ahead 0, no changed paths). No action.
- `docs/decide-native-employee-auth` (5/5): older employee-auth decision and related drafts. Main's decision document is newer/larger (6,869 vs 5,966 bytes) and current identity/tenant contracts supersede the donor. Preserve provenance only.
- `docs/engineering-session-context-and-pr-queue` (3/3) and `...-v2` (1/3): old session context/queue snapshots. V2 `WORKING_AGREEMENT.md` is longer but contains duplicated §10 and old instructions that conflict with current main's concise governance: Release Control is the single queue, one active task, no manual Actions, no production/shared DB, no bulk deletion. Main's version is authoritative; do not restore the older text.
- `docs/finalize-policy-records` (5/5): older role/scope and buyer lifecycle policy drafts. Main matrix is newer/larger; keep only as decision provenance.
- `docs/finance-model-evidence-alignment` (3/2): the `AGENCY_FINANCIAL_MODEL_SPEC.md` file is blob-identical to main; its remaining delta is documentation/README only. No financial model content needs transplant.

**G206 disposition:** no source or branch changes. CFO and finance docs remain evidence-first; no demo values are treated as actuals. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance. Next: indices 20–29.
### G207 — documentation branch audit, indices 20–29 (2026-12-25)

Exact compare against live main for indices 20–29:

- `docs/finance-model-roadmap-correction` (3/3): older unified-finance decision/plan and finance docs; main unified-finance decision is newer/larger (25,897 vs 23,047 bytes). No overwrite.
- `docs/high-performance-agency-operating-model-v1`, `docs/identity-session-contract-d03-d04`, and `docs/key-os-crm-permission-sales-contract`: strict ancestors of main, no changed paths. No action.
- `docs/integrate-agent-compensation-policy` (2/2): older compensation policy (5,428 bytes vs main 7,356); current main remains authoritative. No transplant.
- `docs/key-context-passport` (4/4): older passport, README, index and strategy diagnostic. Main passport is newer/larger (15,997 vs 14,107 bytes); keep donor for provenance, do not overwrite.
- `docs/key-os-crm-deal-contract` (1/1): older deal entity contract; main version is newer/larger (13,296 vs 8,998 bytes). No transplant.
- `docs/key-os-employee-auth-status` (1/1): older repository-status snapshot; no transplant.
- `docs/key-os-end-to-end-architecture-audit`: strict ancestor, no changed paths.
- `docs/key-os-finance-integration-status` (3/3): older repository status and CFO contract/spec. Main CFO data contract is newer/larger (10,926 vs 8,856 bytes); no overwrite or import.

**G207 disposition:** current main versions supersede these donor docs. No unique source change identified for transfer in this block; retain branch refs as historical provenance. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance. Next: indices 30–39.
### G208 — documentation branch audit, indices 30–39 (2026-12-25)

Exact compare against live main for indices 30–39:

- `docs/key-os-gate-a-acceptance-matrix` and `docs/rc03-current-source-route-reconciliation`: strict ancestors of main, zero changed paths.
- `docs/key-os-product-guardrails` (6/5): older PR template, AGENTS.md, README, INDEX and product guardrails. Main AGENTS.md is newer/larger (4,823 vs 2,390 bytes); main guardrails are also newer. No overwrite.
- `docs/keyos-status-after-http-and-task-version-acceptance` (5/3): older architecture decision/source mapping/status docs; preserve as provenance, no overwrite of current canonical docs.
- `docs/local-development-environment` (3/3): its Event Core `.env.example` is blob-identical to main; remaining README/env documentation deltas are not a new configuration implementation. No source transplant.
- `docs/main-repository-structure-audit` (2/31): large legacy/archive donor including original business plan PDFs, historical HTML, academy sources, CFO cockpit JSX, ZIP reference packs and root profession passport. Keep as an archive-content review source; do not bulk merge 31 paths or reintroduce root-level duplicates. For each absent original, decide whether it belongs under `archive/` and preserve provenance/checksum before any import.
- `docs/main-source-of-truth` (19/19): donor README, passport and source manifest are older/smaller than main (manifest 4,690 vs 53,227 bytes; passport 14,810 vs 15,997). Current main source manifest is the expanded authoritative inventory; no donor overwrite.
- `docs/mvp-reuse-map` (3/2): reuse map file is blob-identical to main; no content transplant.
- `docs/reconcile-buyer-crm-gap-report` (2/1) and `docs/reconcile-d01-owner-decision` (6/4): historical buyer gap and D01 decision drafts/status snapshots. Preserve for decision provenance; current main implementation catalog/status and architecture decision register remain authoritative. Do not overwrite them with older snapshots.

**G208 disposition:** main remains authoritative; unique legacy originals from the structure-audit branch are queued for content-level archive review only. No refs/source changed. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance. Next: indices 40–49.
### G206 — documentation branch audit, indices 10–19 (2026-12-25)

Compared the next 10 refs in the live `docs/*` family:

- `docs/cfo-register-integrity-status` (2 ahead/2 paths) and `docs/cfo-snapshot-v1-status` (2/2): older CFO README/spec snapshots. Main versions are larger and include the 2026-12-24 data-exchange and current-main status addenda. Preserve as historical snapshots; no overwrite.
- `docs/clarify-manager-lead-scope` (1/1): only changes old `REPOSITORY_STATUS.md`; main has extensive later current-main sections through G171/G174. No transplant.
- `docs/contact-identity-review-design` (2 ahead, zero changed paths) and `docs/d04-trusted-principal-contract` (behind, zero changed paths): no tree delta to recover.
- `docs/decide-native-employee-auth` (5/5): older D-03 native-auth decision and identity/session notes. Main status document now includes the approved D-03/D-04/D-05 decisions and later session/route evidence; keep donor for provenance only.
- `docs/engineering-session-context-and-pr-queue` (3/3) and `...-v2` (1/3): old INDEX/WORKING_AGREEMENT/REPOSITORY_STATUS snapshots. Main's working agreement and repository status have moved forward substantially; no overwrite.
- `docs/finalize-policy-records` (5/5): older role/scope matrix and buyer lifecycle/operating process drafts. Main matrix contains later owner-approved policy and current-main route/status reconciliation; no overwrite.
- `docs/finance-model-evidence-alignment` (3 ahead, zero changed paths): its financial-model spec blob is exactly identical to main; no content to port.

All ten refs are historical/superseded or have no unique tree delta. No source or branch changes. No tests/Actions/DB/SQL/runtime/browser/deployment acceptance.
### G209 — documentation branch audit, indices 40–49 (2026-12-25)

Exact compare against live main for indices 40–49:

- `docs/reconcile-key-os-policy-implementation` and `docs/record-http-acceptance-and-password-policy-review`: strict ancestors of main, no changed paths.
- Policy reconciliation v2 (4/4), v3 (6/6), and task-visibility status (3/3) are historical drafts. The sampled v2/v3 lead-assignment, buyer-lifecycle and canonical-backend documents are all older/smaller than main (lead assignment 31,440 vs 34,895 bytes; buyer lifecycle 24,529 vs 24,726; backend decision register 12,095 vs 16,974). Preserve as decision provenance; no overwrite or bulk merge.
- `docs/record-natural-test-shutdown`, `docs/record-node-ci-matrix`, and `docs/record-voice-hardening`: each is a one-commit, one-path old `REPOSITORY_STATUS.md` snapshot. Main status is current and materially more comprehensive. No transplant.
- `docs/refresh-key-os-context-and-pr-map` (2/2) and `docs/refresh-key-os-current-state` (1/1): old working-agreement/status snapshots. Current main working agreement explicitly makes Release Control the only queue and forbids duplicate trackers; no overwrite.

**G209 disposition:** no unique implementation/source change identified. Retain all donor refs for historical provenance; current main policy/contract/status documents remain authoritative. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance. Next: indices 50–59.
### G207 — documentation branch audit, indices 20–29 (2026-12-25)

Compared the next 10 refs in the live `docs/*` family:

- `docs/finance-model-roadmap-correction` (3/3): older finance-domain decision/plan and finance spec/readme snapshots. Main versions include a 2026-12-24 current-main finance-wiring/release-status correction. Do not overwrite.
- `docs/high-performance-agency-operating-model-v1`, `docs/identity-session-contract-d03-d04`, and `docs/key-os-crm-permission-sales-contract-2026-12-13`: behind main, zero unique changes. No action.
- `docs/integrate-agent-compensation-policy` (2/2): older compensation policy and finance README. Main policy includes current CRM attribution/implementation boundary; no overwrite.
- `docs/key-context-passport` (4/4): historical context passport, INDEX, README and diagnostic-register changes. Main passport is larger and contains a 2026-12-24 technical status clarification; preserve branch for provenance, do not overwrite.
- `docs/key-os-crm-deal-contract` (1/1): older deal entity contract. Main has owner decisions, developer-inventory/commission-path correction and current lifecycle/migration boundary supplements; no overwrite.
- `docs/key-os-employee-auth-status` (1/1): old repository-status snapshot, superseded by main's extensive current-main reconciliation.
- `docs/key-os-end-to-end-architecture-audit` behind main with no unique tree delta.
- `docs/key-os-finance-integration-status` (3/3): older repository-status, CFO data-contract and rebuild-spec snapshots. Main has later repository, money-boundary, adapter/wiring and current-main status supplements. No overwrite or activation of data imports.

All ten refs are historical/superseded or have no unique tree delta. No source or branch changes. No tests/Actions/DB/SQL/runtime/browser/deployment acceptance. Next: indices 30–39.
### G210 — docs and feature branch audit, indices 50–59 (2026-12-25)

Exact compare against live main for indices 50–59:

- `docs/refresh-node22-verification` (4/4): older CHANGELOG, candidate README/BRANCH_MANIFEST and status snapshot. Current branch manifest in main is newer/larger (39,431 vs 38,884 bytes). No overwrite; no fresh Node verification was run.
- `docs/single-agency-single-legal-entity-decision` (1/1): older decision document; preserve as history, do not overwrite current architecture decisions.
- `docs/sync-main-after-buyer-matching-merge` (16/5): older README, calendar plan, source manifest and migration review. Main calendar plan is newer/larger (15,672 vs 12,275 bytes); main source manifest is much more complete (53,227 vs 14,080 bytes). No overwrite.
- `docs/update-current-source-zip-hash` (1/1) and `docs/update-security-policy-implementation-status` (5/3): old repository-status and decision/mapping snapshots; no transplant.
- `docs/working-agreement-operating-priority` (1/1): longer historical working agreement (9,136 bytes) but predates current single-queue governance. Main's 5,332-byte agreement is the operative contract: Release Control alone orders work, one active task, no parallel trackers, no manual Actions or production/shared DB actions. Do not restore donor wording.
- `feat/buyer-matching-crm-vertical-slice` (52/13): its core `buyer-matching-repository.mjs` is blob-identical to main; remaining paths are older candidate/UI/test variants and historical source manifest/catalogue docs. No wholesale merge; retain donor for any test-only delta review.
- Calendar feature branches `feat/calendar-showing-local-admin-bff` (48/27), `...-ui` (80/34), and `...-migrations-028-032` (31/18) are old integrated vertical-slice candidates with unregistered 028/030/032/033 SQL and older runtime/UI/tests. The migrations branch's manifest is blob-identical to main 001–025; its extra SQL files are not registered there. These branches do not implement the current PR #204 028/029 attachments/calendar plan. Do not merge or activate their SQL. Preserve as provenance; current PR #204/#213 contract governs.

**G210 disposition:** no source or branch changes. Core Buyer Matching repository already matches main; old calendar SQL stays unregistered/deferred. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance. Next: indices 60–69.
### G208 — documentation branch audit, indices 30–39 (2026-12-25)

Compared the next 10 refs in the live `docs/*` family:

- `docs/key-os-gate-a-acceptance-matrix` and `docs/rc03-current-source-route-reconciliation`: behind main, zero changed paths.
- `docs/key-os-product-guardrails` (6/5): adds historical PR template, AGENTS.md and product guardrails. The guardrails document already exists in main with a slightly larger blob; do not overwrite. Treat branch PR template/AGENTS additions as historical candidates only; inspect current root policy before any selective reuse.
- `docs/keyos-status-after-http-and-task-version-acceptance` (5/3): older canonical-backend/source-mapping/status docs. Main status and decision documents contain later integration and current-main reconciliations; no overwrite.
- `docs/local-development-environment` (3/3): `.env.example` is byte-identical to main; its server README is older (26,839 vs 31,831 bytes) and main contains current external-form ingress and migration/runtime precedence addenda. The Local Admin `.env.example` is donor-only; inspect current env conventions before considering addition. No environment file copied.
- `docs/main-repository-structure-audit` (2/31): large archive relocation/structure proposal. Main audit is newer and includes G155 provenance/status notice; donor records broad renames/removals and old structure. Preserve for provenance, do not replay bulk renames or removals.
- `docs/main-source-of-truth-2026-12-14` (19/19): important historical source-of-truth donor, but its implementation catalog is older/smaller (17,295 vs 69,570 bytes) and manifest older/smaller (4,690 vs 53,227 bytes). Main has expanded current-main catalog, manifest, test map and #160/#168/current-source addenda. Keep branch as historical snapshot; never replace current catalog/manifest.
- `docs/mvp-reuse-map-2026-12-09` (3/2): exact audit document blob already identical to main; no content to port.
- `docs/reconcile-buyer-crm-gap-report` (2/1): older gap-report version is longer than main but follows a different earlier outline; main has a newer buyer workflow and single-agency implementation sequence. Preserve as decision-history donor; do not overwrite without a line-level semantic reconciliation.
- `docs/reconcile-d01-owner-decision` (6/4): older D-01/decision-register/gap-report snapshots; main contains later owner-decision and current implementation evidence. No overwrite.

All ten refs preserved. No source/branch mutations. No tests/Actions/DB/SQL/runtime/browser/deployment acceptance. Next: indices 40–49.
### G211 — feature branch audit, indices 60–69 (2026-12-25)

Exact compare against live main for indices 60–69:

- `feat/calendar-showing-runtime-http` (41/25) and `feat/held-showing-feedback-command` (90/35): old calendar/showing vertical slices with 028/030/032/033 SQL, candidate runtime, UI and test variants. These are not the selected PR #204 layout (028/029 attachments/calendar). Preserve as historical donors; do not merge wholesale or activate SQL. Held-showing feedback repository differs from main and needs contract-level comparison only if #213 leaves a concrete gap.
- Contact identity preflight (2/5), rebased preflight (5/5), and identity review spike (1/9): isolated legacy-identity detection/preflight experiments plus dedicated workflows and SQL. Keep dormant; do not activate workflows or apply SQL. No production identity auto-merge is authorized by these spikes.
- `feat/key-os-deal-command-repository` (5/5): deal repository source is blob-identical to main; no source transplant. Preserve branch tests/acceptance as historical provenance.
- `feat/key-os-deal-entity-migration-011` (8/5): migration 011 SQL is blob-identical to main; no SQL transplant. Keep branch-specific acceptance/tests only as evidence for later review.
- `feat/key-os-employee-credentials` (21/9): credential repository differs slightly from main (16,144 vs 16,176 bytes); current main remains selected. Keep branch as historical test donor; do not replace auth/credential source wholesale.
- `feat/key-os-finance-commands` (7/3): finance repository differs slightly from main (21,403 vs 21,423 bytes); main remains selected. No wholesale transplant.
- `feat/key-os-finance-core-migration-012` (13/6): finance migration 012 is blob-identical to main; no SQL transplant. Preserve tests/acceptance donor only.

**G211 disposition:** current main already contains the deal repository, migration 011 and finance migration 012 byte-for-byte. Older credential/finance repository variants remain non-authoritative. Calendar/identity SQL and workflows stay dormant. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance. Next: indices 70–79.

### G211 — BRANCH-SYNC-07: feature branch family, indices 60–69 (2026-12-25)

Live repository comparison refresh:
- `main` currently resolves to `b012678e6e5915c04454c03874f1bbe22b929f61`.
- Canonical AP-01 candidate #213 remains at `41c42ae3c2540ecc07b880fadc35ead6fea79de6`, open Draft, not merged, GitHub mergeable=false.
- Fresh compare `main...reconcile/ap01-stack-current-main-2026-12-25-g182`: diverged, 24 commits ahead / 53 behind / 60 changed paths. This supersedes earlier candidate comparison snapshots. No merge or branch-ref update.

Exact donor review against current main for feature-family indices 60–69:
- `feat/calendar-showing-runtime-http` (41 ahead / 25 changed paths) and `feat/held-showing-feedback-command` (90 / 35): old calendar/showing source, tests and 028/030/032/033 SQL variants. Their implementation lineage is superseded by the attachment-first AP-01 candidate #213. Do not merge or activate donor SQL; retain refs as provenance.
- `feat/key-os-contact-identity-preflight` and `...-rebased`: the legacy preflight source and first-CRM-cycle workflow are byte-identical to current main. The rebased donor's test is older/smaller than main (3,123 vs 3,685 bytes). No transplant.
- `feat/key-os-contact-identity-review-spike`: isolated historical review-table/schema prototype with its own migration 001 and workflow. It is not the current fail-closed contact identity contract. Keep isolated; do not activate its SQL or workflow.
- `feat/key-os-deal-command-repository`: deal repository blob is byte-identical to main (SHA `42562c376bb1981f521d05b12a2bab4340d4222a`). No transplant.
- `feat/key-os-deal-entity-migration-011`: migration 011 blob is byte-identical to main (SHA `8271dd030ae3be4aa3e98e179db6f6474349e778`). No transplant or re-registration.
- `feat/key-os-employee-credentials`: migration 014 is byte-identical to main (SHA `2a4668045c4959c794cd36d83846528a692b54d2`); donor repository is older than main (16,144 vs 16,176 bytes) and has a narrower Argon2id PHC parser/older role set. No transplant.
- `feat/key-os-finance-commands`: donor finance repository is older than main (21,403 vs 21,423 bytes); no transplant.
- `feat/key-os-finance-core-migration-012`: migration 012 is byte-identical to main (SHA `1c3f1400d9488fed445618213757f66e0c39b6b2`). No transplant or re-registration.

Disposition: KEEP all ten refs as provenance; MERGE none; DELETE none; POSTPONE isolated contact-identity review-table prototype. Current main source/migration files remain authoritative. No tests, Actions, PostgreSQL, SQL, runtime, browser, provider or deployment acceptance was run. Next: indices 70–79 of the 101-ref docs/feat/fix family.

### G212 — feature/AP-01 donor audit, indices 70–79 (2026-12-25)

Exact compare against live main for indices 70–79 and targeted blob checks against candidate #213:

- `feat/key-os-finance-read-model` (6/3): finance read-model source is blob-identical to main; its PR #122 is merged. No transplant.
- `feat/key-os-first-crm-cycle-integration-audit` (6/27) and `feat/key-os-lead-assignment-command-spike` (3/9): isolated contact-identity/lead-assignment spikes with SQL, package manifests, PostgreSQL acceptance and dedicated workflows. Preserve as dormant experiments; do not activate SQL or workflows.
- `feat/key-os-session-store` (10/6): older auth-session store/SQL and PostgreSQL test variant. Preserve for provenance; no wholesale source replacement.
- `feat/key-os-unified-finance-domain` (3/3): older finance domain decision/README/spec docs; current main finance contracts and decision docs are newer. No overwrite.
- `feat/manager-lead-read-scope-v1` (51/18): old candidate authorization/lead-scope implementation plus PostgreSQL session resolver spike and normalized ZIP/hash artifacts. Its `lead-scope-repository.mjs` differs from #213 (4,694 vs 5,108 bytes). Preserve as security donor; no bulk merge, no ZIP/SQL/workflow activation.
- `feat/migration-runner-append-only-manifest` (2/2): runner and tests are not blob-identical to #213; #213's pair is newer/larger (13,414 vs 13,148 bytes; tests 11,568 vs 10,088) and includes explicit preflight-script rejection. Do not transplant this branch independently.
- `feat/shortlist-to-showing-handoff` (85/34; closed PR #186): old calendar repository differs from #213 (27,666 vs 28,456 bytes); no separate merge.
- `feat/showing-feedback-runtime-http-ui` (152/44; closed PR #187): showing-feedback repository file is blob-identical to #213, but the wider branch contains old SQL/runtime/UI/test and migration variants. No separate merge.
- `fix/ap01-defer-calendar-chain-until-028-029-ready` is closed PR #204 (224 ahead/58 changed paths vs main; 1719 behind candidate #213). Its PR body explicitly says **SUPERSEDED BY PR #213**, directs that its useful changes are represented in #213, and says not to merge the stack independently. It preserves the approved deferred AP-01 layout: 028 attachments, 029 calendar, 030 showing integrity, 031 deferred no-show recontact, 032 event/property links, 033 idempotency, 034 unused, 035 property feedback. Active manifest remains immutable 001–025; all six AP-01 SQL files remain under `sql/deferred/ap01/`. PR #204 is closed/unmerged and remains provenance only.

**G212 disposition:** #204/#186/#187 are not independent merge targets; #213 is the selected integrated candidate. Keep all donor refs. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance. Next: final indices 80–100 have already been reviewed in G204; reconcile the complete 101-ref family register and then inspect remaining unclassified branch prefixes.

### G212 — BRANCH-SYNC-08: feature branch family, indices 70–79 (2026-12-25)

Live candidate comparison after G211 documentation commits:
- Main: `ec7aa03c1c0bb09f4d081560cff1a508d2150a91`.
- PR #213 head: `41c42ae3c2540ecc07b880fadc35ead6fea79de6`.
- Compare: diverged, 24 ahead / 57 behind / 60 changed paths. PR remains open Draft and not mergeable. No merge or ref update.

Donor findings:
- `feat/key-os-finance-read-model` (6 ahead / 3 paths): isolated finance read-model source/test donor. Keep separate from CRM/AP-01 integration; POSTPONE any adoption until a finance-domain acceptance contract and source-level parity review.
- `feat/key-os-first-crm-cycle-integration-audit` (6 / 27) and `feat/key-os-lead-assignment-command-spike` (3 / 9): contain isolated contact-identity and lead-assignment spikes, dedicated workflows and prototype SQL. Keep as research/provenance; do not activate workflows or apply spike SQL.
- `feat/key-os-session-store` (10 / 6): session-store implementation and migration 013 donor. Preserve for a dedicated identity/session source and migration parity review; do not independently port or register SQL from this branch.
- `feat/key-os-unified-finance-domain` (3 / 3): historical finance-domain decision and README variants. Keep as provenance; current main finance contracts remain authoritative.
- `feat/manager-lead-read-scope-v1` (51 / 18): earlier lead-read authorization, repository and CI snapshot, including opaque-session spike artifacts. Its policy lineage is superseded by the later named lead-read action/projection implementation carried in #213. No wholesale transplant.
- `feat/migration-runner-append-only-manifest` (2 / 2): older migration-runner/test variant. Sparse-ID behavior is already represented in #213; do not merge this donor independently or replace the current candidate runner.
- `feat/shortlist-to-showing-handoff` and `feat/showing-feedback-runtime-http-ui`: earlier calendar/showing stack variants, superseded by consolidated #213. Keep as provenance; do not merge separately or activate their older manifest sequence.
- `fix/ap01-defer-calendar-chain-until-028-029-ready` (224 / 58): source/evidence donor for the attachment-first 028/029 deferral and dependent AP-01 files. Its useful preparation/evidence is represented in #213, while all AP-01 SQL remains under `sql/deferred/ap01/` and active manifest remains 001–025. Keep as provenance; no independent merge or SQL execution.

Disposition: KEEP all ten refs; MERGE none; DELETE none; POSTPONE finance read-model and session-store donor adoption pending their own bounded parity/acceptance review. Do not activate spike SQL/workflows or the AP-01 migration chain. No tests, Actions, PostgreSQL, SQL, runtime, browser, provider or deployment acceptance was run. Next: indices 80–89 of the 101-ref docs/feat/fix family.


### G213 — BRANCH-SYNC-09: fix branch family, indices 80–89 (2026-12-25)

Live candidate comparison after G212 documentation commits:
- Main: `5b6ef68a81d12dddff58f40ece71b54536990d5e`.
- PR #213 head: `41c42ae3c2540ecc07b880fadc35ead6fea79de6`.
- Compare: diverged, 24 commits ahead / 61 behind / 60 changed paths. Keep Draft; no merge or ref update.

Donor findings:
- `fix/auth-store-outage-status-v1` (29 ahead / 15 paths) and `fix/crm-interaction-audit-atomicity-v1` (102 / 19): historical auth/CRM snapshots with opaque PostgreSQL session-resolver spike files and old normalized ZIP artifacts. Current main has later authz/CRM boundaries. Keep provenance; no cherry-pick or workflow/SQL activation.
- `fix/buyer-matching-held-showing-ui-feedback` (2 / 2), `fix/buyer-matching-shortlist-inventory-eligibility` (5 / 8), `fix/buyer-matching-v2-acceptance-migration-path` (3 / 2), and `fix/buyer-matching-v2-ui-evidence-display` (2 / 2): donor behavior is represented selectively in #213; the Local Admin request-sequence test variants are not adopted because their assertions depend on loader functions absent from the current UI source. The standalone Buyer Matching V2 PostgreSQL assertion file remains excluded because its required migration/harness contract is absent. No separate donor merge.
- `fix/catalogue-bff-route-current-main` (2 / 2): superseded by merged catalogue BFF route #175. Keep branch as provenance; no transplant.
- `fix/contact-identity-warning-no-auto-merge` (8 / 5): adds proposed migration 010, but current main already uses 010 for task-assignment versioning and its contact-identity contract is fail-closed/manual-review without this warning table. POSTPONE; do not register or renumber the migration.
- `fix/crm-http-explicit-action-authorization` (1 / 5): earlier CRM action authorization and task-scope snapshot superseded by current named-action policy. No transplant.
- `fix/crm-interaction-lead-owner-lock` (4 / 3): historical owner-lock variant; current main's later interaction transaction and owner-scope implementation remain authoritative. No transplant.

Disposition: KEEP all ten refs; MERGE none; DELETE none; POSTPONE migration 010 and the standalone Buyer Matching V2 assertion module. No tests, Actions, PostgreSQL, SQL, runtime, browser, provider or deployment acceptance was run. Next: indices 90–100, final 11 refs of the docs/feat/fix family.

### G213 — architecture/audit/auth branch audit, first 10 nonstandard refs (2026-12-25)

Exact compare against live main:

- `architecture/align-single-agency-boundary-v1` (30/8), `architecture/canonical-data-model-and-ci` (12/14), `architecture/canonical-data-model-drafts` (3/3), and `architecture/canonical-source-mapping` (65/211): old architecture drafts, prior candidate snapshots, old workflows, audit/test-output artifacts and archive ZIPs. Preserve as historical source/provenance; do not merge wholesale or restore old candidate tree.
- `architecture/canonical-source-mapping-main` (27/14) and `architecture/repository-status-and-audit-refresh` (3/2): older source mapping/runtime-safety/status snapshots. Current main source manifest/status are newer and more comprehensive. No overwrite.
- `audit/event-core-relational-integrity` (1/1) and `audit/key-os-mvp-readiness` (2/2): historical audit reports; retain for chronology, not as current acceptance evidence.
- `auth/argon2id-runtime` is a strict ancestor of main (0 ahead/0 changed).
- `auth/employee-login-service` (18/3): login service/credential reader/test files differ from main. Main reader and test are larger; service branch is slightly larger but not blob-identical. Preserve as security donor; no source replacement until behavior-by-behavior review of current auth/session contract.

**G213 disposition:** no source or branch changes. Old candidate snapshots, workflows and audit outputs remain provenance only; no test/CI pass inferred. Next: continue nonstandard refs beginning with CFO Cockpit/chore/CI/design.
### G214 — CFO/chore/CI/design branch audit (2026-12-25)

Compared the next 12 nonstandard refs against live main:

- `cfo-cockpit/demo-data-and-finance-labels` (10/2): older archived CFO JSX and finance data-contract variant. Keep the legacy UI under archive provenance; current main CFO contract remains authoritative. Never treat demo values as financial actuals.
- `chore/ci-consolidation` (22/13) and `ci/key-os-postgres16-acceptance` (46/209): historical candidate/CI bootstrap snapshots, old workflows, lockfiles, scripts, test outputs and ZIP artifacts. Preserve as evidence; do not restore old workflow topology, materialization pipelines or candidate tree wholesale. CI branch does not prove PostgreSQL acceptance.
- `chore/key-os-repository-organization` (6/11): historical archive organization and audit packages; preserve as archive provenance, no bulk merge.
- `chore/node22-engine-support` (7/5): old package/lockfile and checksum snapshot; current package files are authoritative. No lockfile transplant.
- `chore/post-stabilization-control-refresh`, `chore/repository-cleanup-governance`, and `chore/repository-foundation`: strict ancestors of main, no tree delta.
- `chore/repair-event-core-server-lockfile` (1/1): isolated workflow-only repair branch. Do not activate or run Actions; inspect only if a current lockfile repair is separately demonstrated.
- `ci/node-compatibility-matrix` (2/1): old workflow-only Node matrix variant. No transplant while current Actions constraints remain.
- `design/lead-assignment-command-contract-v0-1` (18/1): old draft contract; main lead-assignment command contract is newer and more complete. No overwrite.
- `docs-status-refresh` (4/4): old CHANGELOG, candidate README/branch manifest and repository-status snapshot; current main docs are authoritative.

**G214 disposition:** preserve historical CI/archive evidence, do not reintroduce old workflows or snapshots. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance. Next: feature/* and finance/* families.
### G215 — feature/* branch-family audit (2026-12-25)

Compared all 19 `feature/*` refs against live main:

- 13 refs are strict ancestors of main with zero changed paths: CRM interaction HTTP vertical slice, employee MFA enrollment/login, current developer-handoff v1, Phase2 won milestone UI, twenty-workspace foundation, workflow-execution persistence final, integrated workflow steps, Local Admin auth/MFA UI, CRM API bridge, CRM workspace, lead intake/assignment UI, task-status actions and owner-first manager bootstrap. No merge/source reconciliation required.
- `feature/key-os-developer-handoff-v1` (6/6): old candidate adds migration 061, deal lifecycle/UI and tests plus research doc. This is a later developer-document handoff extension, not in the current bounded first-release scope; preserve as future feature donor, do not activate migration 061.
- Workflow execution branches `feature/key-os-workflow-execution-steps` (16/6), `...-v2` (16/6), `...-v3` (14/6), `...-persistence` (21/6), and `...-persistence-rebased` (4/4) contain migration 044/045, workflow execution repository, PostgreSQL acceptance and future roadmap/contract docs. These are future workflow-engine scope, not required for the 10-agent minimal CRM first release. Preserve as dormant feature history; do not activate SQL or acceptance workflows and do not merge any variant.

**G215 disposition:** 13 ancestor refs need no action; six divergent feature refs are explicitly deferred future scope. No source or branch changes. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance. Next: finance/* family.

### G216 — AP-01 candidate live-state refresh and finance-ref closure (2026-12-25)

**Live PR #213 state — refreshed from GitHub, supersedes every earlier numeric snapshot in this document and in the PR body:**

- PR #213 is OPEN / DRAFT; GitHub reports `mergeable=false`.
- Head SHA: `c330023199bc2c28101f285c7f7352933b7b9f52`.
- Current `main` SHA at comparison: `b78004c0e643d744f55e0bdcadaf4e50a073ede6`.
- Compare `main...head`: **20 commits ahead / 69 behind**, status `diverged`, merge base `500890f642fe61dcf0f7a8f03a7862667e58911a`, **60 changed paths**.
- This replaces stale PR-body values (including 20/5) and older G211–G215 snapshots. Do not treat PR-body comparison prose as live metadata.

**AP-01 migration boundary from the current candidate diff:**

- Candidate contains deferred SQL files 028, 029, 030, 032, 033 and 035 under `candidate/.../sql/deferred/ap01/`.
- This diff alone does not establish that these files are registered or executable. Preserve the PR's explicit boundary: active manifest 001–025; AP-01 remains deferred; no SQL execution.
- The attachment-first sequence remains the governing preparation: 028 attachments, 029 calendar; later AP-01 files remain deferred. Do not restore the superseded 028/030/032-only sequence from PR #180.
- Candidate has 60 changed paths spanning Event Core, Local Admin, tests and audit/control documents. The full diff is not merge authorization.

**Finance ref closure:**

- `finance/rub-decimal-contract-2026-11-01` compares as `behind`, 0 commits ahead, 0 changed paths, 7,942 commits behind current `main`. It is an ancestor/provenance ref with no unique delta; no transplant or branch mutation.
- Existing G189 finance dispositions remain authoritative for the other finance refs. No finance branch is reopened as active work by this pass.

**Disposition:** KEEP PR #213 Draft; no merge, rebase, force-push, branch deletion, SQL registration or execution. Continue source-level review of the 60 candidate paths against the current tree before any integration decision. No tests, Actions, PostgreSQL, runtime, browser or deployment acceptance was executed.

### G216 — finance/* branch-family audit (2026-12-25)

Compared all 20 `finance/*` refs against live main and checked representative source blobs:

- Ten CFO Cockpit branches cover CI path cleanup, demo labels, foundation, kernel, register integrity, status panel, spec status, UI v5, view model and working copy. They are historical feature slices, not merge targets. Main kernel is materially newer/larger (20,270 vs 11,788 bytes); main view model and register panel are also newer/larger. The adapters source in `cfo-cockpit-register-integrity` is already blob-identical to main. Main's current CFO data contract/rebuild spec govern.
- `finance/cfo-expense-ledger` (10/4) and `finance/cfo-kernel-agent-isolation-and-unallocated-gates` (10/4): older kernel/spec/test branches; preserve as feature provenance, no source replacement.
- `finance/cfo-movement-evidence-gate` (1/1): adapter-only historical variant; current adapter source remains selected.
- `finance/cfo-no-data-states` (3/3) and `finance/cfo-period-completeness-warning` (2/2): older UI/view-model/data-contract variants. Main register panel/view-model are newer; do not overwrite.
- `finance/cfo-register-adapters-contract` (19/6) and `finance/cfo-register-snapshot-v1` (11/8): older adapter/contract/schema/snapshot branches with workflow changes. Preserve as design evidence; do not activate CI or import snapshots as live facts.
- `finance/minimum-deal-cash-register` (3/3) and its rebased variant (4/3): older specification/README/index versions. Current main finance specification and policy remain authoritative.
- `finance/rub-decimal-contract` is a strict ancestor of main (0 ahead/0 changed).

**G216 disposition:** all 20 finance branches are either superseded by main, ancestor refs, or historical feature donors. No finance source transplant required by this audit. Demo fixtures/snapshots remain non-factual; no bank/CRM data connection or financial acceptance is implied. No tests, Actions or runtime checks were run.

### G215 — BRANCH-SYNC-10: workflow execution and developer handoff donors (2026-12-25)

- Live main: `5ae78c2abe8c5a210e4b4bf102828a664e8234de`.
- Workflow execution branches were compared against main. The execution-steps v1/v2/v3 source blobs are identical; v3's test snapshot is older than main. The step-persistence and rebased source blobs are identical to one another and older than main's 52 KB implementation. Main already contains workflow-step persistence/read/locking/update/completion behavior and a larger PostgreSQL assertion suite.
- Donor SQL files 044/045 are not adopted. Their registration and migration-ID/dependency compatibility remain unverified; no SQL activation.
- The persistence-final, integrated-workflow, developer-handoff-current and twenty-workspace refs have no tree delta against main (ancestor/provenance only).
- The older developer-handoff-v1 branch has six ahead commits and six changed paths, including proposed migration 061 and deal-lifecycle source/tests. KEEP for bounded comparison only; do not register 061 or transplant wholesale.
- Full branch-level evidence and SHA values: `docs/audits/BRANCH_SYNC_G215_WORKFLOW_AND_HANDOFF_2026-12-25.md`.
- Disposition: KEEP all refs; MERGE none; DELETE none; no ref updates. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance.
- Live PR #213 comparison refreshed: main `5ae78c2abe8c5a210e4b4bf102828a664e8234de`, head `41c42ae3c2540ecc07b880fadc35ead6fea79de6`, merge base `500890f642fe61dcf0f7a8f03a7862667e58911a`; diverged, 24 ahead / 65 behind / 60 paths. Keep Draft; no merge.

Next: continue remaining feature/finance branch families.

### G217 — integration/prep/security/source branch audit (2026-12-25)

Compared the remaining `integrate/*`, `integration/*`, `prep/*`, `security/*`, `ops/*`, `source/*`, `validation/*` and `infra/*` refs against live main; additionally inspected PR #201/#202 and selected exact blobs.

**Buyer Matching / AP-01 integration donors**
- `integrate/buyer-matching-schema-024-025` (6/5): old 024/025 migration/runner variant. Its 024 carries V2 metadata columns (`property_type_explicit`, `criterion_importance`) that current main separates into canonical migration 025. The donor 025 file is blob-identical to main; the donor 024 differs and duplicates/misplaces the metadata. Keep current main split; do not transplant donor 024.
- `integrate/buyer-matching-v2-runtime` (22/10) and `integration/buyer-matching-first-slice` (21/10): older Buyer Matching runtime/schema/test variants. Current main already contains the selected source; no wholesale merge.
- `integrate/showing-event-feedback-and-property-reactions` (115/38): older calendar/showing chain with 028/030/032/033/035 SQL. Superseded by the attachment-first layout; no merge or SQL activation.
- `prep/ap01-attachment-migration-028` is PR #202 (161/48); `prep/ap01-calendar-migration-029` is PR #201 (156/46). Both PRs are closed/unmerged and their descriptions explicitly say **SUPERSEDED BY PR #213**. #202 prepares deferred attachment migration 028; #201 prepares deferred calendar 029. Both say active manifest stays 001–025, SQL stays under `sql/deferred/ap01/`, no migration execution, and no independent merge. PR #204 reconciles their stack; #213 is the selected integrated candidate.

**CRM/auth/security and first-slice integration donors**
- `integration/crm-first-slice-clean-import` (53/53) and `integration/manager-mfa-local-admin-slice` (53/51): old wide candidate snapshots with auth/login/MFA/lead-assignment/UI/SQL/acceptance changes. Preserve as provenance; no bulk merge, no MFA enablement or SQL/workflow activation.
- `integration/crm-interaction-audit` (9/8) and `integration/manager-lead-read-auth` (21/13): old CRM audit and manager-read candidate implementations plus normalized ZIP/hash artifacts. Preserve as targeted security/audit donors; current main/#213 source remains selected.
- `security/approved-session-principal-policy` (18/14), `security/shared-task-version-status-transition` (11/4), `security/testable-crm-http-boundary` (6/5), `security/voice-proxy-boundary` (33/19), and `security/voice-response-bounds` (6/5): historical security/runtime/voice source and test variants. Keep for targeted review only; do not activate PostgreSQL session resolver SQL or historical workflows. `security/argon2id-package-selection` is an ancestor with zero tree delta.
- `integration/opaque-session-proof` (10/10) and `ops/rebuild-normalized-archive-v1` (31/15): dormant PostgreSQL session resolver/normalized candidate archive variants. Preserve, no workflow or SQL activation.
- `validation/rc-0.3-proxy-contract` (3/2): older Local Admin auth-proxy contract/test variant. Keep as donor evidence; do not replace the current proxy wholesale.

**Finance, infrastructure and provenance**
- `integration/finance-exact-money-boundary` (8/8): `rubMoney.mjs` and Event Core `finance-repository.mjs` are both blob-identical to main. No source transplant.
- `integration/infrastructure-and-recovery-docs` (4/4): all four documents exist in main; three are newer/larger there, and `PROVIDER_SELECTION_MATRIX.md` is blob-identical. No overwrite.
- `integration/argon2id-decision-record` (1/1): historical decision-doc delta only; current security docs remain authoritative.
- `integration/mvp-baseline` (2/2): old MVP integration register/index; preserve as history. `integration/mvp-code`, `integration/key-os-10p-catalogue`, `integration/pr145-phase-a-extraction`, `integration/pr-1-151-preservation`, and `infra/infrastructure-design-v1` are ancestors with zero tree delta.
- `integration/pr145-phase-a-a1-catalogue` (3/2) and v2 (2/2): historical catalogue static-review docs; preserve, no source changes.
- `source/import-normalized-candidate` (37/204): old normalized candidate import snapshot with legacy workflows, audit/test-output artifacts and ZIP/hash releases. Preserve as provenance only; no bulk restore.

**G217 disposition:** PR #201/#202/#204 are closed, unmerged donor stack superseded by #213. Active migration manifest remains 001–025; AP-01 migrations remain deferred. No source or branch changes. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance.
### G218 — complete live branch census and reconciliation-candidate tie-break (2026-12-25)

Fetched all three GitHub branch-list pages: **240 refs total including `main` (239 non-main)**. Prefix census:

| Family | Refs |
|---|---:|
| `backup/*` | 22 |
| `spike/*` | 6 |
| `test/*` | 7 |
| `nivsuvorov-wq-patch-*` | 4 |
| `reconcile/*` | 7 |
| `docs/*` + `feat/*` + `fix/*` | 101 |
| Remaining prefixes (`architecture`, `audit`, `auth`, `cfo-cockpit`, `chore`, `ci`, `design`, `feature`, `finance`, `infra`, `integrate`, `integration`, `ops`, `prep`, `security`, `source`, `validation`, root `docs-status-refresh`) | 92 |
| `main` | 1 |

Every non-main ref is now assigned a family-level disposition in G202–G217 or earlier G200–G201 records. No refs were deleted, force-pushed, merged or rebased. Ancestor refs have no unique tree delta; historical candidate/spike/feature refs remain preserved as provenance; current main copies are retained where they are newer.

**Seven reconciliation refs — final exact tie-break against candidate #213 (`41c42ae3`):**
- `reconcile/ap01-stack-current-main-2026-12-25-g182` is exactly identical to #213 (0 ahead/0 behind/0 changed paths). It is a redundant mirror, not a second candidate.
- `reconcile/ap01-calendar-showing-current-main-2026-12-25` is 73 ahead/36 behind/58 changed paths vs #213. Its AP-01 deferred SQL 028/029 and attachment/calendar repositories plus CRM HTTP are blob-identical to #213. Its migration runner is older/weaker (does not include #213's explicit preflight-script rejection); its migration-runner test is identical. Its Local Admin UI is older and lacks #213's added matching-score explanation and stronger showing-evidence message. **#213 remains the preferred candidate; do not merge the alternate branch.**
- Sparse ledger refs remain split inferior variants: `pr180-sparse-migration-ledger` has #213's runner but an older test; `pr180-sparse-ledger-current-main` has #213's test but weaker runner. Keep #213's matched runner/test pair.
- PR #192 donor remains an 8-path historical Buyer Matching variant; separate PostgreSQL assertion file remains unapproved for activation. PR #209 projection review is closed against actual UI consumers (G201); current projection is retained.

**Fresh PR #213 status after G217 main documentation updates:** still OPEN / DRAFT / UNMERGED / `mergeable=false`. Live compare `main` → candidate: 24 commits ahead, 76 behind, 60 changed paths; merge base `500890f642fe61dcf0f7a8f03a7862667e58911a`. Candidate head `41c42ae3c2540ecc07b880fadc35ead6fea79de6`; recorded PR base SHA remains stale. This is not a merge authorization. The 76-commit drift must be reconciled at tree level before any merge decision.

**Boundary remains:** active migration manifest 001–025; AP-01 028/029/030/032/033/035 remain deferred under `sql/deferred/ap01/`; no SQL execution. Tests/Actions/PostgreSQL/runtime/browser/deployment acceptance have not been run in this work pass.
### G219 — first path-level reconciliation of the 60-path #213/main delta (2026-12-25)

Static source/schema comparison confirms #213 contains several deliberate correctness fixes over current main. These are not cosmetic branch differences:

1. **Migration ledger:** main runner hard-requires a contiguous 001–025 list. #213 preserves the immutable 001–025 prefix, validates unique strictly increasing sparse numeric filenames, rejects preflight scripts, and tests that AP-01 028/029/030/032/033/035 stay deferred and unregistered. Keep #213 runner/test pair; do not restore the old contiguous-only gate.
2. **Buyer Matching / catalog availability:** migration 023 defines `key_properties.external_availability` and has no property `status` column. Main Buyer Matching and timeline repositories query `key_properties.status`; #213 uses `external_availability`. This is a schema/runtime mismatch in main, not a reason to copy main code into #213.
3. **Deal lifecycle / inventory authority:** migration 011 defines `key_deals.booking_agent_id` and does not define `key_deals.property_id`. Main deal lifecycle queries `d.property_id` and attempts to update `key_properties.status`; migration 023 explicitly states external availability is a sourced observation and deal lifecycle must not mutate it. #213 uses the schema-backed booking-agent ownership fields and removes the invalid inventory mutation. Keep #213 behavior; no developer inventory status may be changed by CRM lifecycle.
4. **Showing evidence:** #213 `crm-repository.mjs` binds a showing interaction to `calendarEventId` and verifies that the same lead/contact/agent has a completed, held showing whose end time has passed. Main does not carry this evidence gate. Keep #213 gate.
5. **Showing feedback/outbox:** main `crm-showing-feedback-repository.mjs` calls `key_workflow_trigger_outbox`; active manifest 001–025 contains no `key_workflow_trigger_outbox` table (021 defines only background jobs and attempts). Main therefore references an unregistered table. #213 deliberately defers workflow-trigger publication until an approved trigger registry exists and uses `external_availability` for property display. Keep #213 behavior; do not add an unapproved outbox migration.
6. **HTTP/auth:** #213 adds calendar/showing-feedback endpoints, action-specific read authorization, and strips internal creator/updater metadata from shortlist responses. Main has no equivalent calendar/feedback routes in this handler and returns raw shortlist suggestions. Keep #213 additions; retain the G201 field-level projection review.
7. **Task read projection — OPEN REVIEW:** main task-scope repository returns contact/lead/interaction IDs, description, assigned_to and created_by; #213 candidate returns a narrower set. Before accepting the narrower shape, inspect Local Admin consumers and HTTP mapping field-by-field. Do not copy either projection blindly.
8. **Showing feedback role policy — OPEN REVIEW:** #213 allows manager read at repository level while retaining agent-only feedback recording; confirm HTTP policy and agency-scope contract against the current manager read authorization before closing.

**G219 disposition:** candidate #213 is materially stronger than main on migration validation, schema-aligned availability, deal ownership/inventory boundaries, held-showing evidence and calendar/feedback HTTP. Two focused gates remain (task response fields; manager feedback read policy). No source files or branch refs changed. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance were run.
### G220 — close response/role reviews; fix attachment property-scope schema mismatch (2026-12-25)

**G219 open reviews closed:**
- Task response projection: Local Admin CRM task list consumes only `id`, `title`, `status`, `priority`, and `due_at`; status controls use `id/status`. Candidate `listAssignedTasks` returns exactly those fields. No other CRM UI consumer of `contact_id`, `lead_id`, `interaction_id`, `description`, `assigned_to` or `created_by` was found in the candidate app. Keep the minimized candidate projection.
- Showing feedback: candidate repository permits active managers to list feedback agency-wide; agents can list only events they are responsible for. Recording remains agent-only and HTTP mutation requires `interaction.record_and_followup` plus mutation verification. UI renders manager feedback read-only. This matches the manager-read/agent-authorship split; close review.

**New static defect found and fixed on PR #213 branch:**
- Candidate attachment property-parent authorization previously queried `key_deals.property_id` in both lock and scope predicates. Active migration 011 defines `booking_agent_id`, `project_ref` and `property_ref` but no `property_id`; no active or deferred AP-01 migration adds `key_deals.property_id`. The old test fixture mocked the nonexistent column, masking the schema mismatch.
- Replaced the invalid deal/property relationship with the schema-backed access graph: agent property attachments are readable only when the property is on an active buyer requirement's shortlist (`key_buyer_requirements` + `key_buyer_shortlist_items`, status proposed/presented/interested) or linked to an assigned showing. Authorization rows are locked before attachment capability/metadata operations. Manager property read remains agency-wide; agent property writes remain denied.
- Updated `crm-attachment-repository.test.mjs` fixture/assertions to cover active shortlist scope, out-of-scope denial, showing scope and the absence of `key_deals.property_id` references.
- Candidate branch commits: source fix `23f4a601`; test/fixture updates `3efbd6a`, `a1e5c99`, `b45a046`, `a114303`. **Tests were not run** because the repository's Actions/DB acceptance gate remains unavailable; this is a static source/test update only.

**Fresh PR #213 state after G220:** open Draft, unmerged, mergeable=false; candidate head now `a114303d3f1ee93fb9ba20d46fef7fa33faa164b`; base SHA remains stale. Compare main → candidate: 29 ahead / 80 behind / 60 changed paths; merge base `500890f642fe61dcf0f7a8f03a7862667e58911a`. Do not merge yet.

**Remaining release gate:** AP-01 runtime repositories/routes are constructed by `createFirstSliceCrmRuntime` while all dependent AP-01 tables (attachments 028, calendar 029, showing 030, links 032, idempotency 033, feedback 035) remain deferred/unregistered. Before merge/release, explicitly prove these routes cannot be reached until the approved migration/feature gate is active, or add an explicit route/runtime gate. No SQL activation or database execution.
### G221 — fail-closed AP-01 runtime gate (2026-12-25)

G220's remaining runtime/schema activation gate is now addressed on the PR #213 branch:

- `createFirstSliceCrmRuntime` accepts explicit `enableAp01Calendar` (default `false`) and rejects non-boolean values.
- Calendar and showing-feedback repositories are constructed and injected only when this option is explicitly true. The normal server entrypoint calls the runtime without the option, so the calendar/showing-feedback HTTP routes return 404 and do not query deferred AP-01 tables by default.
- Added a runtime test covering default 404/no deferred-table access and explicit opt-in route wiring. This is a fail-closed integration gate, not migration activation.
- Required AP-01 SQL remains deferred: 028 attachments, 029 calendar, 030 showing integrity, 032 event/property links, 033 idempotency, 035 property feedback. No migration was registered or executed.
- Commits: runtime gate `389312c`; test `908a952`. Together with G220 attachment-scope correction, PR #213 head is `908a95222187cc9658c46bdd7f018a7dc0f9dae0`.

**Validation status:** source/test changes were statically inspected; tests, Actions, PostgreSQL, SQL, runtime, browser and deployment acceptance were not run.

Fresh PR #213 status: OPEN / DRAFT / UNMERGED / mergeable=false. Live main→candidate comparison: 31 ahead / 82 behind / 60 changed paths; merge base `500890f642fe61dcf0f7a8f03a7862667e58911a`. Continue tree-level reconciliation; no merge.
### G222 — close remaining AP-01 interaction route bypass (2026-12-25)

Follow-up review found a second path into deferred calendar tables: the ordinary interaction endpoint accepted optional `calendarEventId` and passed it to `crmRepository`, even when `enableAp01Calendar=false`. The calendar routes themselves were fail-closed, but a direct POST could still reach `key_calendar_events`.

Fixed on PR #213 branch:
- `crm-http.mjs` now returns 404 for an interaction carrying `calendarEventId` when the calendar repository is disabled, before lead lookup or interaction transaction.
- Extended `first-slice-crm-runtime.test.mjs` to assert that this direct request returns 404 and triggers neither calendar-table reads nor interaction writes.
- Normal server entrypoint leaves `enableAp01Calendar` false, so all AP-01 calendar/showing access paths are now gated: calendar collection/event routes, feedback routes and interaction evidence binding.
- Commits: HTTP guard `5f02edf`; test `766e557`. Tests remain unrun.

Fresh PR #213: head `766e557416636d92be4527c2e0b60665a692143a`, OPEN/DRAFT/UNMERGED/mergeable=false; main→candidate 33 ahead / 84 behind / 60 paths; merge base `500890f642fe61dcf0f7a8f03a7862667e58911a`.

Release boundary unchanged: AP-01 SQL 028/029/030/032/033/035 remains deferred and unregistered; no database execution or runtime acceptance.
### G223 — AP-01 SQL/source dependency crosswalk (2026-12-25)

Static review of the six deferred migrations against candidate repositories:

- **028 attachments:** parent types include lead/contact/deal/property; states include pending/quarantined/scanning/available/rejected/deleted; audit action constraint includes `quarantined` and `scan_rejected`. `attachment-scan-recovery.mjs` now uses `quarantined`, which is schema-valid. Attachment repository uses 011 `booking_agent_id` for former booking-agent read and 024 active shortlist / 029+032 assigned-showing links for property scope. The invalid `key_deals.property_id` reference has been removed. No attachment HTTP handler is composed into the active runtime; repository remains staged.
- **029 calendar:** creates calendar events and attendees. **030 showing integrity** adds purpose, responsible agent, attendance result and composite interaction-to-event/lead/contact integrity; historical events default to meeting and are not backfilled as showings.
- **032 property links:** links events to existing catalog properties; no property inventory status is mutated.
- **033 command idempotency:** creates `key_calendar_event_command_idempotency`, which calendar repository uses for create/update/attendance/respond command replay. This dependency is why the calendar repository remains disabled by default.
- **035 property feedback:** creates append-only versioned feedback for event/property pairs; trigger requires completed held showing, ended window and responsible agent authorship. Repository and UI enforce manager read-only / responsible-agent write.
- `createFirstSliceCrmRuntime` gates calendar and feedback repository construction behind `enableAp01Calendar=false`; HTTP routes return 404 by default. Interaction POST with `calendarEventId` is also rejected before lead lookup/transaction when disabled. Thus deferred calendar tables are not queried by ordinary server startup.
- `deal-lifecycle-repository.mjs` is not wired into the first-slice runtime and depends on a separate `key_deal_lifecycle_events` schema not present in active 001–025. Keep it dormant; do not infer deal lifecycle availability or merge/release it as an active first-slice feature.

**G223 disposition:** AP-01 dependency chain is statically cross-referenced and default runtime access is fail-closed. All six SQL files remain deferred/unregistered. No SQL execution, tests, Actions, PostgreSQL, runtime, browser or deployment acceptance.
### G224 — hide AP-01 calendar UI while schema is deferred (2026-12-25)

Backend route gating alone left the Local Admin UI showing a Calendar tab and a shortlist “Schedule showing” action while the default server runtime returned 404. Added a matching fail-closed UI gate:

- `AP01_CALENDAR_ENABLED = false` is the explicit frontend default.
- Calendar navigation is omitted from lead, catalog and calendar workspaces while disabled; shortlist “Schedule showing” action is hidden.
- Calendar loader and showing-feedback loader return without network calls when disabled; event navigation and shortlist handoff also require the flag.
- Added a UI contract test that checks default-off state and all entry-point guards. Calendar source/UI remains present for later owner-approved activation; no feature was deleted.
- Commits: app UI gate `929d886`, nav/loader correction `3ad9205`, nav syntax correction `419cb7e`, UI test `93a4a5e`. Tests not run.

PR #213 head `93a4a5eea480e6a550d2fe3a902d85e5e4a9e9e0`; open Draft/unmerged/not mergeable. Current main→candidate compare 37 ahead / 88 behind / 60 paths; merge base `500890f642fe61dcf0f7a8f03a7862667e58911a`.

Release boundary unchanged: AP-01 SQL remains deferred/unregistered and no SQL/DB/runtime acceptance has occurred.
### G225 — repair duplicated Local Admin auth-proxy module (2026-12-25)

Path-level review of the #213 Local Admin BFF found `event-core-auth-proxy.mjs` had grown to 495 lines by three concatenated copies: duplicate `configurationUrl`, `resolveCrmRoute` and exported `createEventCoreAuthProxy` declarations plus a stray fragment from the CRM route array after the first function body. This was a syntax-breaking donor artifact.

Repaired the candidate file to one canonical 179-line module: one CRM route allowlist (including calendar, feedback and Buyer Matching routes), one set of helper functions and one exported proxy factory. The ordinary proxy still uses the explicit allowlist, loopback upstream, exact configured HTTPS Origin, cookie/CSRF forwarding, body/response limits and no-store behavior. Calendar routes remain blocked downstream by the default-off backend and UI feature gates.

Commit: `8cc2b6d8303a86689a6850fb1f3ed4bf4dc65c49`. Static structure check: 179 lines, one `CRM_ROUTES`, one `createEventCoreAuthProxy`, calendar and feedback routes present. Tests not run.

PR #213 head `8cc2b6d8303a86689a6850fb1f3ed4bf4dc65c49`; OPEN/DRAFT/UNMERGED/mergeable=false; main→candidate 38 ahead / 90 behind / 60 paths; merge base `500890f642fe61dcf0f7a8f03a7862667e58911a`.
### G226 — current candidate checkpoint after G225 (2026-12-25)

Final live refresh for this work block: PR #213 remains OPEN / DRAFT / UNMERGED / mergeable=false. Head `8cc2b6d8303a86689a6850fb1f3ed4bf4dc65c49`; recorded base SHA `4d666795a8f7e5f30d638d5cd88f313d6a11149b` is stale. `main` → candidate comparison is diverged: 38 ahead / 92 behind / 60 changed paths; merge base `500890f642fe61dcf0f7a8f03a7862667e58911a`.

G200–G225 have completed branch census, donor disposition and initial static review of core migration/schema/runtime/UI/proxy paths. Targeted fixes were committed only to the PR #213 branch (attachment property scope, AP-01 backend/API/UI gates, auth-proxy duplicate-block cleanup); Release Control and Branch Inventory were updated on main. No donor branch was deleted or merged.

**Next work is not another inventory restart:** reconcile the remaining 60 changed paths against 92 main-only commits at tree level, prioritizing auth proxy/runtime, migration runner/acceptance harness, calendar/attachment/feedback modules, and their tests/docs. Preserve current main-only improvements where needed; do not merge #213 until all 60 paths are dispositioned and the candidate is rebased/reconstructed on current main. No tests/Actions/DB/SQL/runtime/browser/deployment acceptance has been run.

### G227 — PR #213 tree-level reconciliation with current main (2026-12-25)

| Field | Current record |
|---|---|
| Active gate / item | §3C — owner-directed repository-wide inventory completion; reconcile the existing AP-01 candidate without restarting prior audits. |
| State | DONE — candidate tree synchronized to the refreshed current-main snapshot; PR remains Draft and unmerged pending review/acceptance. |
| Main baseline examined | `d6e221d95d0f0259f3b806511582cde7df32eb9b`. Candidate before reconciliation: `8cc2b6d8303a86689a6850fb1f3ed4bf4dc65c49`. Merge base: `500890f642fe61dcf0f7a8f03a7862667e58911a`. |
| Tree-level disposition | Compared all blobs at main, candidate and merge base. Of 63 differing paths: 57 candidate-only paths were carried; 3 main-only paths were preserved; the current-main versions of the Release Control and Repository Cleanup Inventory were preserved over older candidate copies; one candidate deletion of `buyer-matching-v2-postgres-assertions.mjs` was not applied, preserving the existing donor file. No unresolved source-file conflict remained. |
| Change | Created the initial merge commit `edb49d465b7984ccf671c293415e1b4b113431ef` with parents current main `d6e221d95d0f0259f3b806511582cde7df32eb9b` and prior candidate head `8cc2b6d8303a86689a6850fb1f3ed4bf4dc65c49`. Re-synchronized the same branch after each control/source-inventory documentation update; latest sync commit `8163b81c08d12e3af3b2ccd0cab5562f3657124b` has main `e48e8c85e719934e8086a847cdc34899adfcd12c` as first parent. All ref updates used expected-SHA protection. |
| Verification | Latest live compare at the source-document checkpoint: PR #213 is 43 ahead / 0 behind / 57 changed paths, merge base `e48e8c85e719934e8086a847cdc34899adfcd12c`. PR is OPEN / DRAFT / UNMERGED; GitHub reports mergeable=true. Static navigation check: all 36 relative links in `docs/INDEX.md` resolve. Manifest check: 18 capability rows, 85 source-path refs and 43 document refs; all file refs exist, and the two directory-scope refs (`src/finance/`, `tests/finance/`) resolve to current tree directories. These are tree/content checks only, not acceptance. |
| Documentation snapshot | Refreshed the Source Manifest and Implementation Catalog to 2026-12-25: 918 tracked files / 253 docs; synchronized the Changelog and End-to-End Architecture Audit; updated Release Control and repository/branch inventory records. The candidate was re-synchronized after these updates. |
| Blockers / decisions | Preserve PR #213 as Draft. Do not merge or activate AP-01 migrations. No GitHub Actions, unit tests, PostgreSQL, SQL, runtime, browser or deployment acceptance was run. The Finance Accounts/Transfers audit remains a separate deferred donor review and is not activated by this tree reconciliation. |
| Next action | Resume §3C repository-wide file/document/configuration inventory from the existing G85 checkpoint: reconcile remaining architecture/audit documents and repository configuration against current-main source, imports, routes, manifest and runtime composition; correct stale claims without restarting the completed PR #151 or branch streams. PR #213 remains Draft until its review and acceptance gates are satisfied. |
| Explicitly not authorized | No destructive ref/file cleanup, migration registration or execution, production data access, runtime/deployment or merge. |


### G230 — source-manifest and implementation-catalog baseline synchronization (2026-12-25)

| Field | Current record |
|---|---|
| Active gate / item | §3C — continue the repository-wide semantic file/document/configuration inventory from G85; no restart of completed PR #151 or branch streams. |
| State | DONE — canonical source snapshot references synchronized. |
| Verified tree | Main baseline `2d22d148842ffa9f86fa688593b2339d0bc7a018`; recursive Git tree contains 918 blobs, `truncated=false`, including 253 files under `docs/`. Category counts remain aligned with the machine-readable Source Manifest. |
| Finding | Source Manifest still pointed its audited/repository snapshot fields at `d6e221d...`, while the current tree had advanced by 14 documentation-only commits. Compare API confirms 7 changed paths since that baseline: 6 documentation files and `CHANGELOG.md`; no application-source, SQL, workflow or runtime configuration changes. |
| Changes | Updated Source Manifest audited/repository snapshot to `2d22d148842ffa9f86fa688593b2339d0bc7a018` (commit `54c5a1a9e5527d0bc816379462cb7c00bb8bc36a`); updated Implementation Catalog snapshot reference (commit `be1410695b0c15f3d56efd737951fec692b48313`). Counts unchanged: 918 total / 253 docs; active migration registration remains 001–025. |
| Verification boundary | Git tree, compare API and file-content verification only. Source code did not change in the audited interval. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance. |
| Next action | Continue §3C semantic audit of remaining specialist architecture/security/product documents and configuration surfaces. Preserve historical snapshots with explicit dates; correct only claims that conflict with current-main evidence. Recheck PR #213 synchronization against the final documentation head; keep it Draft. |
| Explicitly not authorized | No feature activation, migration registration/execution, PR merge/closure, branch deletion, production access, runtime/deployment or destructive cleanup. |


### G231 — current-main checkpoint recovery and PR #213 synchronization (2026-12-25)

| Field | Current record |
|---|---|
| State | DONE — recovered current GitHub state and synchronized the existing candidate branch; semantic inventory continues from G85. |
| Main baseline | `c151e9a8661bbc8a24cd621efba2b1a18184443f`; recursive tree: 918 blobs, not truncated; 253 docs. Compared with prior G230 baseline `2d22d148842ffa9f86fa688593b2339d0bc7a018`: 5 commits ahead / 0 behind / 5 changed paths, all governance/documentation-only. |
| PR #213 before refresh | Head `048189022a86a610112b2a02699195f9b1eb292d`; comparison 45 ahead / 5 behind / 57 paths. Three-way blob comparison against merge base `2d22d148842ffa9f86fa688593b2339d0bc7a018` found 57 candidate-only paths and zero conflicts or candidate deletions. |
| Change | Rebuilt existing PR head on current main, preserving all 57 candidate-only paths. Merge commit `f5d283fc526f3d96b0839ca9f8c1ca8002af4f88`; expected-SHA update succeeded. |
| Verification | Live compare: 46 ahead / 0 behind / 57 changed paths; merge base equals main `c151e9a8661bbc8a24cd621efba2b1a18184443f`. PR #213 remains OPEN / DRAFT / UNMERGED; GitHub reports mergeable=true. |
| Documentation | Source Manifest and Implementation Catalog references refreshed to the current-main snapshot. Tree counts unchanged: 918 total / 253 docs; active migration manifest 001–025. |
| Boundaries | No tests, Actions, PostgreSQL, SQL execution, runtime, browser, deployment or production-data acceptance. No migration activation, branch deletion or PR merge. |
| Next | Continue §3C semantic inventory from G85: review remaining specialist docs/configuration against actual source, imports, routes and runtime wiring; update only proven contradictions. Keep PR #213 Draft pending independent acceptance. |



### G232 — implementation-catalog inventory count correction (2026-12-25)

| Field | Current record |
|---|---|
| State | DONE — one stale inventory count in the canonical implementation catalog corrected. |
| Evidence | Source Manifest at snapshot `c151e9a8661bbc8a24cd621efba2b1a18184443f`: 918 tracked files / 253 docs; recursive tree complete. Main after that snapshot has only documentation/control commits. |
| Finding | Catalog §“Refreshed inventory counts” still claimed 917 tracked files / 252 docs and cited the older `97e4b8e...` snapshot. This contradicted the manifest and later repository inventory. |
| Change | Updated catalog to 918 / 253 and explicitly labeled `c151e9a...` as the dated repository inventory snapshot; noted later main commits are documentation-only. Historical 917/252 snapshots elsewhere remain unchanged and dated as historical evidence. |
| Verification boundary | Catalog now agrees with the Source Manifest counts; no source files, application behavior or migration state changed. No tests, Actions, PostgreSQL, runtime, browser or deployment acceptance. |
| Next | Continue semantic inventory of specialist documents and configuration surfaces. Keep PR #213 Draft; synchronize its branch after the current control-document checkpoint. |


#### G232 — PR #213 synchronization result

- After the catalog correction and G232 control/inventory records landed on main, the existing PR #213 branch was rebuilt using a three-way tree comparison against merge base `2e0bd638adc7e208fd5db76cdd6d1ad54afc2254`.
- All 57 previously reviewed candidate-only paths were preserved; no unresolved tree conflicts or candidate deletions were found.
- Synchronization commit: `a535efdd36a7e610ddd5f82abc84e82664f72843`; first parent main `3c50a868c95589e376a2c0216e3edc88eb5a81cf`, second parent prior PR head `d7e608301172d2fea1321fc6ca466cae1f12184c`.
- Live compare immediately after synchronization: 48 ahead / 0 behind / 57 changed paths; merge base equals main. PR #213 remains OPEN / DRAFT / UNMERGED. GitHub mergeability was not yet resolved at the time of this record.
- No tests, Actions, PostgreSQL, SQL execution, runtime, browser, deployment or production-data acceptance.


#### G232 — final control-document synchronization

- The G232 branch-inventory entry was committed after the first synchronization record. To keep the candidate based on the complete control-document state, PR #213 was synchronized again.
- Final synchronization commit: `a37856b78a3ef7a725371c921e089f4bbec0cc75`; first parent main `45cf9c779e486ddac00fded94d43216feaf92f4d`, second parent prior PR head `a535efdd36a7e610ddd5f82abc84e82664f72843`.
- Final compare at this checkpoint: 49 ahead / 0 behind / 57 changed paths; merge base equals main. PR #213 remains OPEN / DRAFT / UNMERGED. Mergeability status is pending/unknown; no merge attempted.


### G233 — live PR-state correction in implementation catalog (2026-12-25)

| Field | Current record |
|---|---|
| State | DONE — stale open/Draft labels corrected using live GitHub PR metadata. |
| Finding | The Implementation Catalog still described PRs #180–#187, #192, #196, #201–#204 and #209 as OPEN/DRAFT. Live API confirms these are CLOSED / UNMERGED; PR #178 is MERGED; PR #213 is the only currently OPEN / DRAFT PR. |
| Change | Updated the catalog's summary and capability-table provenance cells: closed candidates are now explicitly labeled CLOSED/UNMERGED donor evidence; PR #213 is identified as the consolidated AP-01 candidate. No code, SQL, manifest or runtime wiring changed. |
| Verification | Re-read the catalog after update; no stale open/Draft labels remain for the closed PR set. The migration manifest remains 001–025; AP-01 remains deferred. |
| Acceptance boundary | PR status is repository workflow metadata, not feature acceptance. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance. |
| Next | Continue semantic review of the remaining architecture/security/finance/infrastructure documents. Keep PR #213 Draft; synchronize after the G233 control record. |



### G234 — owner-directed transition from inventory-only work to Main-first development (2026-12-25)

**Owner direction:** The owner explicitly confirmed that the latest working decision is to stop repeating repository-wide inventory and move to Main-first development. This entry is the current work order and supersedes earlier §3C/G85 instructions wherever they require inventory-only work, prohibit application-source changes, or direct the session back to G85/G-series inventory.

| Field | Current direction |
|---|---|
| Active workstream | **MAIN-FIRST DEVELOPMENT.** Treat live `main` as the authoritative product baseline. Do not restart G85 or continue G-series inventory as the default task. |
| Objective | Move the existing KEY OS toward a coherent, usable first-slice CRM for the agency's 10-agent operating model. Prefer fixing proven defects and completing existing user paths over adding speculative modules or producing more audit documents. |
| Work method | Start from current `main`; inspect the exact source, runtime wiring, relevant tests and overlapping open PRs for one bounded user-facing task. Reuse existing code. Keep one active change set and update this Release Control only when the task materially changes. |
| Source-change authorization | **AUTHORIZED** for bounded application-source, UI, API, test and directly necessary configuration changes selected under this Main-first workstream. This supersedes older inventory-only/source-change prohibitions. Use the existing active PR branch when its scope matches; otherwise follow repository branch discipline and create no duplicate candidate. Do not push experiments directly to `main`. |
| Test authorization | Local, deterministic checks and relevant unit tests are authorized when dependencies are already available and execution is safe. Report exact commands, commit SHA and observed results. Do not install packages merely to make a check run. |
| Still prohibited without separate explicit approval | GitHub Actions dispatch, production/shared database access, applying or registering migrations, SQL execution against a live database, real client data, production secrets, deployment, release/production activation, irreversible data operations, PR merge, destructive branch/ref/file cleanup. Keep AP-01 SQL deferred and unregistered unless a separate activation decision is made. |
| Product/security boundaries | Preserve fail-closed authorization, privacy, audit and data-integrity controls. Do not invent business policy, customer commitments, pricing/compensation, role grants or data visibility. Keep repository `PUBLIC`, product `INTERNAL_PRODUCT / NOT_PRODUCTION_READY` until acceptance is evidenced. |
| PR #213 | Existing open Draft candidate remains unmerged. Review it against live `main`; do not assume mergeability or acceptance from historical snapshots. Preserve unique work and its history. |
| Verification language | Distinguish static review, locally executed tests, CI, PostgreSQL acceptance, runtime/browser acceptance and production readiness. Anything not actually run remains `NOT_RUN` / `AUTHORED_NOT_RUN`. |
| Completion protocol | One bounded task at a time. State the problem, expected behavior, acceptance criteria, exact paths/SHAs, checks actually run, unverified layers, blockers and exactly one next action. No cosmetic documentation commits or parallel plans. |

**Superseded instructions:** G227–G233 next-action statements that resume semantic inventory from G85; older checkpoints that prohibit all source changes; inventory-only §3C as the active workstream. Those records remain historical provenance and are not deleted.

**Current next action:** perform a focused Main-first review of the highest-impact existing CRM user path and its source/test wiring, then implement the first bounded, evidence-backed defect or missing behavior. Do not begin another repository-wide census.


### G235 — owner-directed repository synchronization execution plan (2026-12-25)

**Owner direction:** Establish one persistent, step-by-step synchronization plan so work can continue across chats without repeating audits or losing decisions. This plan is part of this Release Control; it is not a second roadmap, backlog or tracker. Release Control remains the sole authority. This section supersedes G234's previous “Current next action” only by defining the ordered synchronization sequence below; the Main-first, one-task-at-a-time and safety boundaries in G234 remain in force.

#### Objective and definition of synchronized

Bring the current repository to one coherent, evidence-backed state across:
1. current `main` source and runtime wiring;
2. UI → BFF → Event Core → repository → schema/migration paths;
3. open PRs and preserved donor/branch changes;
4. canonical documentation, source manifest and architecture evidence;
5. tests and acceptance status.

“Synchronized” does **not** mean every branch has the same tree as `main`, every historical document is rewritten, every old PR is merged, or all migrations are activated. It means every active change has one disposition and dependency path; unique historical work is preserved and mapped; canonical docs describe the same current source state; and unverified behavior remains explicitly unaccepted.

#### Operating rules

- Exactly one synchronization item is ACTIVE at a time. Do not start a later phase while its dependencies are unresolved.
- `main` is the product truth. Open PRs are candidates, not truth; closed/unmerged branches are read-only donor evidence unless selected by the active item.
- Before any action, read this Release Control, this G235 checkpoint, the relevant specialist evidence and only the exact source/PR paths in scope.
- Reuse existing inventories, Catalog, Manifest, Acceptance Matrix and PR evidence. Do not repeat completed inventories unless a defined reopen trigger is met.
- Never bulk-rebase, merge, close, delete or force-update branches to make them look synchronized. Preserve unique commits and record KEEP / REWORK / PARK / MERGE-CANDIDATE / RETIRE-CANDIDATE dispositions with evidence.
- A PR merge, migration registration/activation, GitHub Actions dispatch, production/shared DB access, deployment or destructive cleanup remains separately gated as specified in G234 and the earlier owner decisions.
- No task is DONE because a plan, test or PR exists. Use the lifecycle states in §7 and record exact SHAs and checks.
- Every work session ends by updating this same Release Control with the last completed substep and exactly one next action. Do not create a separate session log.

#### Ordered synchronization plan

| ID | Workstream and required output | Entry / exit criteria | Status |
|---|---|---|---|
| SYNC-00 | **Lock the live baseline.** Record exact `main` SHA, complete tree counts, current open PRs/issues, and the canonical control/evidence documents. | Exit: baseline and freshness boundary are explicit; no historical snapshot is mistaken for live state. | DONE_SOURCE — source baseline before G235: `f70a8094ca0e18c2755ce65b504c9c53c90cd872`; tree verified complete: 1,038 entries / 918 blobs / 253 docs. G235 added only control-document changes after this source baseline; the application-source tree is unchanged. Refresh the live main head at every continuation. |
| SYNC-01 | **Reconcile active PR candidates and overlapping diffs.** Build one path-level and dependency-level map for every open PR; identify shared files, unique changes, supersession, base/head freshness and the single safe integration order. | Exit: each open PR has a KEEP / REWORK / PARK / MERGE-CANDIDATE disposition; every changed path is mapped to a capability and conflict owner; no overlapping candidate is merged independently. | DONE_MAP — G236 |
| SYNC-02 | **Reconcile first-slice application architecture.** Trace each in-scope user path end-to-end: Local Admin UI → BFF allowlist/auth/CSRF → Event Core route/authorization → runtime composition → repository → database schema. Identify source-present, wired, missing and contradictory segments. | Exit: each in-scope capability has one current-main implementation path and no undocumented competing path; defects are separated from deferred scope. | DONE_MAP — G239; lead-read action wiring remains a recorded implementation defect; reassignment UI remains a candidate feature |
| SYNC-03 | **Reconcile data model and migrations.** Compare repositories, SQL schema, active manifest, migration runner, deferred migration folders and acceptance assertions. Preserve migration numbering/dependencies and document intentional gaps. | Exit: active vs deferred migrations are unambiguous; SQL/repository/test contracts agree; no migration is registered or executed without separate approval. | ACTIVE — G239 |
| SYNC-04 | **Synchronize canonical documentation.** Reconcile Release Control, Implementation Catalog, Source Manifest, architecture/route matrices, Acceptance Matrix, Changelog and docs index against the verified current-main source. Correct only proven stale claims; retain dated historical snapshots as history. | Exit: canonical docs agree on source paths, wiring, PR state, migration state and acceptance status; navigation resolves; no competing plan is introduced. | NOT_STARTED |
| SYNC-05 | **Complete branch and provenance dispositions.** Refresh live refs/PR metadata only where required by SYNC-01; reuse the existing branch/cleanup inventory; map unique branch/commit content to main, an active PR or preserved donor evidence. | Exit: every currently relevant branch/PR has an evidence-backed disposition and no unique change is orphaned. Physical deletion is not required for synchronization and remains separately gated. | NOT_STARTED |
| SYNC-06 | **Verification and acceptance reconciliation.** Map each required check to the exact candidate SHA and classify it as AUTHORED_NOT_RUN, NOT_RUN, PASS, FAIL, SKIP or BLOCKED. Run only permitted local deterministic checks; do not dispatch Actions or access live/shared DBs. | Exit: no test/acceptance claim exceeds the evidence; failures have owners and follow-up items; required checks are explicitly accounted for. | NOT_STARTED |
| SYNC-07 | **Synchronization exit review.** Recheck the live main SHA and all canonical artifacts; verify PR/branch dispositions, unresolved blockers, dependency order and release boundaries. | Exit: one coherent current-main state, no unresolved contradictory active instructions, no lost unique changes, and a single next product/release decision. Does not itself mean production-ready. | NOT_STARTED |

#### Live starting register — 2026-12-25

The PR comparisons below are pinned to the pre-G235 source baseline `f70a8094ca0e18c2755ce65b504c9c53c90cd872`. Subsequent G235 commits changed only this Release Control document; they do not represent application-source drift. The open PR list currently contains three Draft candidates. Refresh live base/head comparisons before any PR/ref operation:

| PR | Scope | Live compare against main | Shared-surface warning | Initial treatment |
|---|---|---:|---|---|
| #213 | AP-01 calendar / attachment / showing-feedback integration | 70 ahead / 0 behind; 57 candidate paths at source baseline | Touches Local Admin `public/app.js` and `src/event-core-auth-proxy.mjs`, plus Event Core runtime, repositories, SQL and tests. | KEEP Draft; reconcile all changed paths and migration dependencies before any merge decision. |
| #215 | Agent-scoped lead interaction history | 1 ahead / 0 behind; 8 changed paths at source baseline | Touches `crm-http.mjs`, `crm-repository.mjs`, Local Admin `public/app.js` and BFF. | KEEP Draft; reconcile with #213 and #216 before integrating shared files. |
| #216 | Manager lead reassignment with explicit open-task handoff | 8 ahead / 0 behind; 2 changed paths at source baseline | Touches Local Admin `public/app.js`, also changed by #213 and #215. | KEEP Draft; do not merge independently until shared UI changes are reconciled. |

Issue #217 tracks the Local Admin suite failures observed during the #216 CI run (79 passed, 64 failed, 2 skipped) and requires a base-`main` comparison before those failures can be labeled pre-existing. Five focused reassignment UI tests passed in that run; this does not offset the full-suite failure. No runtime, browser or PostgreSQL acceptance is established.

**Immediate overlap rule:** `public/app.js` is shared by #213, #215 and #216; `event-core-auth-proxy.mjs` is shared by #213 and #215. Treat these as one integration surface during SYNC-01. Do not cherry-pick or merge the PRs independently until their exact hunks, dependencies and current-main behavior have been reconciled. AP-01 migrations remain deferred and unregistered.

#### Checkpoint protocol for every continuation

Update this section or the relevant active workstream entry in this same Release Control with:
- Active ID and state;
- last completed substep (exact path/PR/commit SHA);
- findings and disposition decisions;
- files/PRs/branches changed, if any;
- exact checks executed and results, or NOT_RUN;
- unresolved blockers and the condition to unblock;
- exactly one next action.

A new chat must begin by reading the live Release Control and resuming the recorded next action. Do not infer progress from chat length, recent messages or an assistant summary.

#### Reopen and anti-duplication rules

A completed substep may be reopened only for: (a) a relevant source change after its recorded SHA; (b) a concrete contradiction; (c) a failed required check; or (d) an explicit owner decision changing scope. Reopen only the affected substep and record the triggering evidence. Missing chat context, a new chat, a similar question or an old stale snapshot is not a reopen reason.

**Current active item: SYNC-01 — reconcile the three open PRs and their shared-file/dependency surface.**
**Next action:** inspect the exact diff hunks and runtime dependencies for the shared `public/app.js` and `event-core-auth-proxy.mjs` surfaces across #213/#215/#216; then map each remaining changed path to the capability/source map and record one safe integration order before making further code changes.


### G236 — live PR tree, overlap and integration-order reconciliation (2026-12-25)

**Baseline and method**
- Live `main`: `251d092e2f3b12fcb5b8e844e4a8b8b7fa4a18c2`; recursive tree `290b1bd1de8414c94cf205d1248309c07118be23`, 1,038 entries, `truncated=false`.
- Compared each PR head's recursive Git tree against that exact main tree, not merely the PR API's base-relative changed-file list. This separates candidate-unique blobs from changes already present on main.
- PR heads: #213 `413aeeca7bc896b12c6742e08c098a9ac8fed17b`; #215 `ae90513dbd09026f2fe93b0e625da2b9ce878ec9`; #216 `77852b82781767c633c14209470b513eac8a6665`. All three still declare base SHA `f70a8094ca0e18c2755ce65b504c9c53c90cd872`.
- All three branch histories are three commits behind live main. The main-only commits are `06effe0` (G235 plan), `c404150` (G235 checkpoint refresh) and `251d092` (comparison snapshot pin); each changes only this Release Control file. No application-source drift is represented by those three commits.

**Tree-level unique-change result**
| PR | Branch tree entries | Actual blob/path differences vs live main | Candidate-unique paths | Current state |
|---|---:|---:|---:|---|
| #213 | 1,054 | 58 | 57 AP-01 / CRM / test / audit paths plus one divergent Release Control blob | OPEN / DRAFT; GitHub mergeable=false; 70 ahead / 3 behind |
| #215 | 1,040 | 9 | 8 interaction-history paths plus one inherited Release Control difference | OPEN / DRAFT; GitHub mergeable=true; 1 ahead / 3 behind |
| #216 | 1,039 | 3 | 2 reassignment UI/test paths plus one inherited Release Control difference | OPEN / DRAFT; GitHub mergeable=true; 8 ahead / 3 behind |

The PR API's changed-file totals are base-relative and must not be read as candidate-unique path counts. For #213 it reports 66 changed files, while the live-tree comparison finds 57 candidate-unique paths; several listed documentation paths (including the current Catalog, Source Manifest, Branch Inventory and Changelog) have identical blobs on PR #213 and live main. Do not duplicate those already-synchronized documents.

**#213 — canonical AP-01 foundation candidate**
- Candidate-unique path map:
  - Migration/acceptance preparation: `scripts/run-migration-runner-postgres16-acceptance.mjs`; deferred SQL `028_crm_attachments.sql`, `029_crm_calendar_events.sql`, `030_crm_showing_integrity.sql`, `032_calendar_event_properties.sql`, `033_calendar_event_command_idempotency.sql`, `035_calendar_event_property_feedback.sql`.
  - Event Core source: `attachment-scan-recovery.mjs`, `authz.mjs`, `buyer-matching-repository.mjs`, `crm-attachment-repository.mjs`, `crm-calendar-event-repository.mjs`, `crm-http.mjs`, `crm-repository.mjs`, `crm-showing-feedback-repository.mjs`, `deal-lifecycle-repository.mjs`, `first-slice-crm-runtime.mjs`, `migration-runner.mjs`, `real-estate-catalog-repository.mjs`, `task-scope-repository.mjs`, `timeline-scope-repository.mjs`.
  - Event Core tests/assertions: `attachment-concurrency-postgres-assertions.mjs`, `attachment-scan-recovery.test.mjs`, `authz.test.mjs`, `buyer-matching-repository.test.mjs`, `buyer-matching-v2-sql-parity.test.mjs`, `calendar-event-idempotency-postgres-assertions.mjs`, `calendar-purchase-scope.test.mjs`, `crm-attachment-repository-scan.test.mjs`, `crm-attachment-repository.test.mjs`, `crm-attachment-scan-gate.test.mjs`, `crm-calendar-event-availability.test.mjs`, `crm-calendar-event-idempotency.test.mjs`, `crm-calendar-event-properties.test.mjs`, `crm-http.test.mjs`, `crm-repository.test.mjs`, `crm-showing-feedback-http.test.mjs`, `crm-showing-feedback-postgres-assertions.mjs`, `crm-showing-feedback-repository.test.mjs`, `crm-showing-feedback-source.test.mjs`, `deal-lifecycle-repository.test.mjs`, `first-slice-crm-runtime.test.mjs`, `meeting-reminder-postgres-assertions.mjs`, `migration-runner.test.mjs`, `postgres-acceptance.mjs`, `real-estate-catalog-repository.test.mjs`.
  - Local Admin: `public/app.js`, `src/event-core-auth-proxy.mjs`, `tests/calendar-ui-contract.test.mjs`, `tests/event-core-auth-proxy.test.mjs`.
  - Audit evidence: AP-01 attachment migration 028 preparation; AP-01 calendar migration 029 preparation; Buyer Flow / Calendar static review; Calendar migrations 028–032 static review; Calendar runtime/HTTP static review; AP-01 migration registry proposal; Event Core migration-runner review.
- Shared hunks reviewed: #213 adds calendar state/UI behind `AP01_CALENDAR_ENABLED = false`, calendar BFF allowlist routes, calendar/showing HTTP and repository composition, and calendar-linked interaction feedback. The runtime flag defaults to false; AP-01 SQL remains in `sql/deferred/ap01/` and is not added to the active manifest. Migration runner supports sparse numeric IDs while preserving immutable 001–025 prefix.
- #213 also carries current-main read-policy changes for leads, contacts and tasks. Its `crm-http.mjs` and `crm-repository.mjs` changes overlap the files changed by #215; these must be integrated as one combined HTTP/repository change, not separate cherry-picks.
- The PR branch's Release Control blob (`95b91f6845fce92fbb9a879ada5278af89008d24`) is divergent from canonical main (`f99b49c672d6f39349f4b517f3e01460960949fa`); its tail contains a branch-local G238 checkpoint and a different history. It is not an acceptable replacement for main's Release Control. Preserve candidate-specific G238 evidence in this checkpoint; never copy the branch's whole Release Control over main.

**#215 — agent-scoped interaction-history candidate**
- Eight unique paths: Event Core `crm-http.mjs`, `crm-repository.mjs`, `crm-http.test.mjs`, `crm-interaction-history.test.mjs`; Local Admin `public/app.js`, `event-core-auth-proxy.mjs`, `crm-interaction-history-ui.test.mjs`, `event-core-auth-proxy.test.mjs`.
- HTTP GET branch is agent-only, requires `lead.read.assigned`, accepts bounded `limit`, and calls a repository query constrained by current lead owner. Projection is limited to channel, direction, timestamp and actor display name; notes/outcome are excluded. Managers are denied. BFF extends the existing interaction route from POST-only to GET/POST with only the `limit` query.
- Shared UI insertion is in the selected-lead detail panel; the same `crmState` initialization line and selected-lead render path are touched by #213 and #216. Integrate after #213's state/render changes, then preserve the existing POST interaction/follow-up flow.

**#216 — manager reassignment UI candidate**
- Two unique paths: Local Admin `public/app.js` and `tests/lead-reassignment-ui-contract.test.mjs`.
- UI uses existing GET/POST `/api/crm/leads/:id/assignment`; no new API, repository, SQL or migration. It previews current owner/open tasks, requires a reason, chooses a new active agent and explicit recipient per open task, and carries version/idempotency data.
- Its `crmState` initialization and selected-lead detail panel overlap the insertion surface used by #213/#215. Integrate last, after the combined CRM state and detail-panel composition is settled.
- Existing verification evidence remains: JS syntax/static focused checks and five focused UI tests passed; the full Local Admin suite failed (79 passed, 64 failed, 2 skipped). Base-main comparison of those failures remains unresolved; no browser/PostgreSQL acceptance.

**Disposition and safe order (not merge authorization)**
1. #213 — KEEP / REWORK / MERGE-CANDIDATE: foundational AP-01 + current-main CRM read-policy package. First resolve its false mergeability, refresh its base with the three main-only Release Control commits without replacing canonical main RC, and review its 57 candidate-only paths and tests.
2. #215 — KEEP / REWORK / PARK until #213's `crm-http.mjs`, `crm-repository.mjs`, BFF and UI are reconciled. Then integrate the additive agent-only GET history route and tests.
3. #216 — KEEP / REWORK / PARK until the UI state and selected-lead detail panel have been reconciled with #213/#215. Then integrate the UI-only reassignment panel and focused test.
4. All PRs remain Draft and unmerged. Do not merge, cherry-pick, force-update, activate migrations or dispatch Actions in this checkpoint.

**SYNC-01 result:** DONE_MAP. Exact tree differences, unique path groups, shared-file hunks, candidate dispositions and one safe integration order are recorded. The three Release Control branch copies are excluded from integration; canonical main remains authoritative. No branch/ref/PR was changed. No tests, Actions, PostgreSQL, SQL execution, runtime, browser or deployment acceptance was performed.

**Current active item: SYNC-02 — reconcile first-slice application architecture against live main.**
**Next action:** trace the current-main lead/task/assignment/interaction and Buyer Matching user paths from Local Admin callers through BFF allowlist/auth/CSRF, Event Core HTTP authorization, runtime composition and repositories to their SQL/schema contracts; record source-present vs wired vs deferred vs accepted separately. Treat #213/#215/#216 as candidate deltas only, not current product truth.


### G237 — current-main first-slice architecture trace (2026-12-25)

**Verified entrypoints and runtime composition**
- Event Core `src/server.mjs` imports `createFirstSliceCrmRuntime`, creates the canonical PostgreSQL pool and employee-login auth runtime, composes CRM runtime, then passes `crmRuntime.handleCrmRequest` into `createKeyHttpServer`. The CRM HTTP handler is mounted in the current Event Core server source.
- `first-slice-crm-runtime.mjs` composes lead scope, CRM interaction, lead assignment, task scope, contact scope, manual lead, employee directory, real-estate catalog and Buyer Matching repositories. It does not compose calendar, attachment or showing-feedback repositories.
- Local Admin `src/server.mjs` binds to loopback only. With both `KEY_EVENT_CORE_URL` and `KEY_EVENT_CORE_ORIGIN` set, it creates the Event Core BFF and disables Local JSON demo API routes; without both, it runs synthetic Local JSON demo mode. Its outer CRM route gate covers leads, tasks and catalog paths, but not contacts or calendar.
- The BFF uses an explicit route/method/query allowlist, requires a session cookie for CRM calls, and requires a valid CSRF token for non-GET methods. It forwards only the configured Event Core origin. Current allowlist includes leads, assignment, interaction POST, tasks, catalog and Buyer Matching; it does not include contacts, interaction-history GET or calendar routes.

**Current-main capability wiring matrix**
| Capability | Local Admin UI | BFF | Event Core HTTP | Runtime / repository | SQL / migration | Current classification |
|---|---|---|---|---|---|---|
| Lead list/detail | Authenticated workspace loads leads; selected lead detail is rendered from loaded list | GET collection and item routes allowed | GET collection and item routes present | Agent assigned-lead and manager agency-lead SQL scopes composed | Base CRM tables; migrations 003/004/008/009/017/020 | SOURCE_WIRED; explicit named lead-read action is declared but not invoked in current HTTP list/detail handlers; record/role scope remains in repositories |
| Manual lead creation | Manager-only create form | POST leads allowed | POST validates CSRF, manager role and `lead.create` | Manual lead repository composed | Contact/lead/audit and request-type schema; 003/005/009/022 | SOURCE_WIRED; acceptance NOT_RUN |
| Initial assignment / reassignment | UI exposes initial assignment only; no reassignment panel | GET/POST assignment allowed | Preview GET and command POST present | Assignment runtime/repository composed; trusted manager session, named `lead.assign` / `lead.reassign`, row locks, version checks, audit and active-agent recipient validation | Migrations 010 and 017 | BACKEND_SOURCE_WIRED; reassignment UI MISSING on main; #216 is candidate delta only |
| Task list/detail/status | Agent task workspace and status controls | GET list/item and PATCH status allowed | GET list/item; PATCH only completed/cancelled, with CSRF and named status action | Task repository composed; read scope is agent-only (assignee OR current lead owner); status mutation scope is assignee-only with transition graph | Migrations 003/008/010/017/020 | SOURCE_WIRED; no named read action is currently enforced; status actions are enforced; acceptance NOT_RUN |
| Interaction recording + follow-up | Agent form posts interaction and next task | POST interactions allowed | POST validates CSRF, `interaction.record_and_followup`, assigned-lead scope and payload | CRM repository writes interaction/task/audit atomically | Migrations 003/005/009/020 | SOURCE_WIRED; GET interaction history is absent from main; #215 is candidate delta only |
| Buyer Matching | Requirements, suggestions and shortlist UI present | GET buyer matching; POST requirement/shortlist; PATCH shortlist item | Matching and command routes present with named actions | Buyer Matching repository composed | Migrations 023/024/025 | SOURCE_WIRED; DB/browser acceptance NOT_RUN |
| Developer / project / property catalog | Catalog UI present | Collection and item routes allowed | Read/write routes present with `catalog.read` / `catalog.manage` | Real-estate catalog repository composed | Migration 023 | SOURCE_WIRED; acceptance NOT_RUN |
| Individual contact read | No current UI caller | No contact route in allowlist or outer Local Admin route gate | GET `/api/crm/contacts/:id` exists; collection GET deliberately returns 404 | Contact repository composed; SQL limits agent to contacts linked to assigned leads | Existing contact/lead schema, 003/004/009 | SOURCE_PRESENT / HTTP_ONLY; not reachable through current Local Admin BFF |
| Calendar / showing feedback / attachments | No current-main UI | No current-main allowlist | No current-main routes | Not composed in current-main CRM runtime | AP-01 candidate SQL not in active manifest | NOT_IN_MAIN_RUNTIME; PR #213 candidate only, default-disabled and deferred |

**Named-action reconciliation**
- Current `KEY_OS_FIRST_SLICE_ACTION_POLICY` declares `lead.read.assigned` and `lead.read.agency`, but current HTTP lead list/detail handlers do not call the action authorizer. Their current record/role scope is still enforced by `lead-scope-repository.mjs`; this is an explicit action-layer wiring gap, not evidence of unrestricted lead reads.
- Current task list/detail handlers do not call a named read action; the task repository independently enforces agent-only scope and task/lead assignment predicates. The current policy has no `task.read.visible` entry.
- Contact HTTP GET relies on the contact repository's agent/assigned-lead scope; no named contact-read action is currently declared or invoked. The BFF omission means the path is not browser-wired.
- Assignment repository internally invokes the trusted authorization callback with `lead.assign` or `lead.reassign`; task status HTTP invokes `task.status.complete` / `task.status.cancel`; interaction POST invokes `interaction.record_and_followup`; catalog routes invoke `catalog.read` / `catalog.manage`.
- PR #213 adds explicit lead-read action checks, a task-read action, and a contact-read action while retaining repository-level scope. It also adds AP-01 routes behind a false-by-default runtime flag. These are candidate changes, not current-main behavior.

**Schema / migration evidence**
- The active manifest at `sql/migrations.manifest.json` contains exactly migrations 001–025. Relevant current first-slice contracts include: 003 interactions/tasks; 004 responsible-user FK; 005–006 append-only audit; 008 lead/task pagination indexes; 009 relational lead/contact/interaction/task integrity; 010 task assignment version; 017 immutable lead/task assignment history and idempotent commands; 020 CRM history integrity; 022 purchase request type; 023 developer/project/property catalog; 024 Buyer Matching requirements/shortlist; 025 criterion-importance metadata.
- Migration runner on main requires the exact contiguous reviewed 001–025 manifest. The applied database state remains UNKNOWN_NOT_VERIFIED; no database was accessed and no migration was executed.
- Tests and PostgreSQL assertion modules exist in source, but this architecture trace did not execute them. Node, PostgreSQL, browser, Actions and deployment acceptance remain NOT_RUN / NOT_ACCESSED as previously recorded.

**SYNC-02 status:** ACTIVE — entrypoint, BFF, HTTP, runtime composition, repository scopes and active migration contracts mapped. Remaining exit work is to reconcile the tests/acceptance matrix against these exact routes and identify untested or mismatched contracts without running restricted CI or database operations.

**Next action:** compare the current-main Event Core and Local Admin test files for lead read, contact read, assignment, task read/status, interaction POST, Buyer Matching and catalog against the route/wiring matrix above; record authored-vs-wired-vs-executed status and concrete contract mismatches.


### G238 — first-slice test and acceptance-contract reconciliation (2026-12-25)

**Baseline**
- Live `main` at start of this checkpoint: `303a41f779fedc6b8915104ebef5311b1dc0b8e0`; canonical RC blob before this update: `bedd58ab2645fc9688b8a0953ad07c9119c56911`.
- Reviewed test source at the exact live-main tree. This was source inspection only: no Node test command, PostgreSQL, browser, GitHub Actions, workflow dispatch or deployment was run.
- Test source presence is classified `AUTHORED_NOT_RUN`, not PASS.

**Test coverage map**
| Capability | Current-main test evidence | Coverage conclusion |
|---|---|---|
| Lead list/detail | `crm-http.test.mjs` passes trusted principal to scoped repositories; `lead-scope-repository.test.mjs` asserts agent SQL scope, manager-wide reads, unassigned leads, invalid roles and no cross-agent fallback | AUTHORED_NOT_RUN; repository scope covered; HTTP named read-action wiring is not asserted |
| Contact detail | `crm-http.test.mjs` asserts HTTP contact detail delegates to scoped repository; `contact-scope-repository.test.mjs` checks assigned-lead SQL scope and rejects invalid/non-agent principals | AUTHORED_NOT_RUN; HTTP path exists, but Local Admin BFF test explicitly expects contact route to return 404, so browser reachability is intentionally absent |
| Initial assignment / reassignment | `lead-assignment-repository.test.mjs` covers transaction support, manager policy, eligible agent, versioning, history/audit, task handoff, idempotency, rollback and stale state; `crm-http.test.mjs` covers preview/command mapping; `lead-list-request-sequence.test.mjs` contains a test expecting a `data-crm-reassign` UI handler | Backend AUTHORED_NOT_RUN. The UI test is inconsistent with live-main `public/app.js`: current source has only initial assignment `data-crm-assign`; it explicitly rejects already-assigned leads/tasks and has no `data-crm-reassign` handler. This is a concrete authored-test/source mismatch, not evidence that reassignment UI exists |
| Task read/status | `task-scope-repository.test.mjs` covers executor-OR-current-lead-owner read predicate, separate assignee-only mutation, transition policy, version lock, audit and rollback; `crm-http.test.mjs` covers named status action and HTTP mapping | AUTHORED_NOT_RUN; repository and status-action contracts covered; no named read action currently exists or is asserted |
| Interaction recording | `crm-repository.test.mjs` covers atomic interaction + next-task transaction, identity normalization, idempotency, relation integrity, audit verification and rollback; `crm-http.test.mjs` covers assigned-lead scope, trusted actor/contact, CSRF/action denial and hidden unassigned lead | AUTHORED_NOT_RUN; POST write path covered; no GET history endpoint or history test exists on main |
| Buyer Matching | `buyer-matching-repository.test.mjs`, `crm-http.test.mjs`, and `event-core-auth-proxy.test.mjs` cover repository/HTTP/BFF reads, writes, named mutation actions, CSRF, role and bounded query handling | AUTHORED_NOT_RUN; route contract is represented; no live DB/browser acceptance |
| Catalog | `real-estate-catalog-contract.test.mjs`, `real-estate-catalog-http.test.mjs`, `real-estate-catalog-repository.test.mjs`, and Local Admin BFF/catalogue integration tests cover role, action, query, CSRF, optimistic version and route forwarding | AUTHORED_NOT_RUN; route contract represented; no live DB/browser acceptance |

**Concrete mismatches and gaps**
1. **Stale reassignment UI test in main.** `local-admin/tests/lead-list-request-sequence.test.mjs` line 25 expects `data-crm-reassign`, a reassignment handler and independent task recipient choices. Current-main `public/app.js` contains only initial-assignment `data-crm-assign`; its handler refuses any lead that already has an assignee or open tasks. The feature is present in candidate PR #216, not current main. The test should be moved/rewritten as a candidate-specific test or the feature should be implemented; do not make main falsely pass by weakening the assertion.
2. **Contact HTTP/BFF reachability split.** Event Core HTTP and contact repository support scoped contact detail, but Local Admin BFF test `event-core-auth-proxy.test.mjs` explicitly expects `GET /api/crm/contacts` to return 404. There is no current UI caller. Keep classified as HTTP_ONLY until product scope explicitly requires browser contact detail and a minimal safe route/UI contract is approved.
3. **Lead read named-action gap not tested.** The current HTTP test harness omits `authorizeAction` by default and the lead list/detail test only asserts repository delegation with trusted principal. It does not assert `lead.read.assigned` / `lead.read.agency`. SQL scope tests provide defense-in-depth but do not close the action-layer wiring gap recorded in G237.
4. **Task read named-action gap not tested.** Repository tests strongly assert SQL visibility scope, but no HTTP test requires a named `task.read.visible` action. Current policy does not declare this action.
5. **Interaction history is not a tested main capability.** Current CRM repository and UI tests cover POST write/follow-up, not a read timeline from persisted interaction rows. #215 remains a candidate for this capability.
6. **Execution/acceptance evidence absent from this pass.** All source test files above are `AUTHORED_NOT_RUN`. PostgreSQL assertion scripts and browser/static contracts are not execution evidence. PR #216's prior CI failure remains a separate known failure record (79 passed / 64 failed / 2 skipped); no fresh base-main comparison or rerun is authorized here.

**SYNC-02 status:** ACTIVE — architecture wiring and source-test contract map now exist. It is not complete because action-layer read policy gaps, contact exposure scope, and stale reassignment test ownership require an explicit disposition. No product code or tests were changed in this checkpoint.

**Current active item remains SYNC-02.**
**Next action:** inspect Gate A Acceptance Matrix and Product Guardrails / Decision Register for owner-approved scope of contact detail, lead/task read action policy, interaction history and manager reassignment; reconcile the stale reassignment test against that authority, then update only the canonical matrix and RC. Do not infer new product policy from test expectations.


### G239 — owner-decision reconciliation and Gate A scope closure (2026-12-25)

**Baseline and document updates**
- Live `main` before this checkpoint: `92340c8f2fdb1583e54e1f99bdbaad96e5aa255e`.
- Gate A Acceptance Matrix updated in commit `ba59e5be0abb8c34e91e1bdb35fd965071bbd168` (new blob `ad72168499df33e8826c54304d23984ca80bcd34`). Only a dated scope clarification was added; no acceptance row changed from NOT RUN and no execution was authorized.
- The matrix remains REFERENCE ONLY / PREPARED / NOT EXECUTED. Product Guardrails remain the engineering standard, not a substitute for owner decisions. The Architecture Decision Register and its current-main reconciliation control D-05/D-07/D-08/D-09 states.

**Owner-policy findings**
1. **Lead reads — approved named actions; current route gap.** D-05 first-slice action policy explicitly approves `lead.read.assigned` for agents and `lead.read.agency` for managers. Main's SQL scopes and tests are present, but current HTTP lead GET handlers do not invoke the action authorizer. This is an implementation defect to fix before Gate A; add HTTP tests asserting action denial occurs before repository access. Do not treat SQL scope alone as closing the named-action contract.
2. **Task reads — owner-approved resource scope, no separate named action approved.** D-07 explicitly approves visibility to the task assignee OR current lead owner. Main repository SQL and tests enforce this predicate. D-05's approved named-action map has no task-read action; broader action matrix remains open. Do not add `task.read.visible` as if it were owner-approved. Preserve SQL resource scope and existing status-action checks.
3. **Contact details — approved narrow agent scope, browser route intentionally closed.** D-08 allows an agent to read contact details only when at least one linked lead is assigned to that agent; manager-wide lead visibility does not grant contact PII. Main repository and HTTP detail handler enforce/delegate the narrow scope. Local Admin BFF explicitly returns 404 for contacts and there is no UI caller. A standalone contact workflow is not required by Gate A; keep it unexposed unless a concrete user path and minimal projection are separately approved.
4. **Interaction write vs read history.** Gate A A-27 requires append semantics for interaction writes with correct lead/actor/time and no overwrite. Main POST interaction + next-task transaction and repository tests represent that write contract. A-27 does not approve a GET history/timeline. D-09 activity/external-event/audit read, projection and retention policy remains OPEN. PR #215's GET history route/UI is PARKED pending an explicit owner decision; do not infer read permission from the approved interaction-recording action.
5. **Manager reassignment.** D-06/D-07 and Gate A A-24 approve manager reassignment with mandatory reason, optimistic concurrency, auditable assignment history, and explicit per-open-task recipient selection in one atomic command. Main backend is present; main UI panel is missing. PR #216 is aligned with the approved user capability but remains Draft and unaccepted. The stale main test in `lead-list-request-sequence.test.mjs` expecting `data-crm-reassign` belongs to this candidate feature; do not weaken it or claim the UI is in main.
6. **Candidate #213 scope is not merge-ready as one unit.** Its patch contains the approved lead-read action wiring fix, but also adds `contact.read.via_assigned_lead`, `task.read.visible`, and calendar action names. The latter additions exceed the explicitly approved D-05 first-slice named-action map; calendar actions are outside Gate A. Disposition: REWORK / SPLIT. Extract the lead-read fix with focused HTTP tests; park unapproved named actions and separately gated AP-01 calendar/showing/attachment work. No merge or cherry-pick is authorized.

**Updated PR disposition overlay (no ref changed)**
| PR | G239 disposition | Reason |
|---|---|---|
| #213 | REWORK / SPLIT | Keep only the owner-approved lead-read action fix in the Gate A slice; park new task/contact/calendar named actions and AP-01 scope |
| #215 | PARK | Interaction-history GET/read permissions and projection remain under OPEN D-09 |
| #216 | KEEP / REWORK CANDIDATE | Reassignment UI aligns with D-06/D-07/A-24; keep Draft until full-suite failure is compared with base and required acceptance is later authorized |

This overlay refines G236's file/dependency map; it does not repeat the inventory or alter any PR/branch/ref. No code, tests, migration manifest, SQL, branch or PR was changed. No tests, Actions, runtime, browser, PostgreSQL, migration or deployment were executed.

**SYNC-02 status:** DONE_MAP — the first-slice architecture is traced; implemented paths, approved gaps, intentionally closed routes, and policy-deferred candidate work are separated. The lead-read action omission and reassignment UI absence remain product implementation defects, not blockers to completing the architecture map.

**Current active item: SYNC-03 — reconcile data model and migrations.**
**Next action:** compare the live-main SQL schema files and migrations 001–025 against the runtime repository queries and their unit/PostgreSQL assertion tests; identify schema objects with no consumer, repository queries with no migration support, and test/schema drift. Separately map PR #213's deferred AP-01 migrations against PR #204's approved sparse sequence, without registering or executing any migration.


### G240 — live-main migration/schema consumer reconciliation (2026-12-25)

**Baseline**
- Live main: 5936c019f135c756e55ce3ca8226c1519f002c67; recursive tree dd75e6b0a67bdffb895207586df68f9c106e54b8, 1,038 entries, truncated=false.
- Active manifest blob 9656df2ba9514deec38ba4bfa5d6ba17945ec453: exactly 25 entries, 001_init.sql through 025_buyer_matching_v2_requirement_metadata.sql.
- Current-main migration runner blob 5047cf5c413094a6c487e6f6573d59c265fee8e5 validates the exact reviewed 001–025 sequence; it does not auto-discover SQL files. Preflight scripts and all sql/deferred/** donors are outside the manifest.
- Current-main runner tests author the 25-entry fresh-install, idempotency, checksum-drift, unknown-ledger and rollback contracts. These are source tests only; none were executed in this checkpoint.

**Current-main migration → source consumer map**
| Migration | Schema capability | Source consumer / status |
|---|---|---|
| 001 | contacts, leads, lead events | ingress lead repository and first-slice CRM repositories |
| 002, 007 | phone-key normalization revisions | contacts/manual-lead repository; sequential migration history |
| 003 | users, interactions, tasks | CRM repository, lead/task/contact scopes |
| 004, 009 | lead owner FK and relational lead/contact/interaction/task integrity | lead/task/contact/CRM repositories |
| 005, 006 | append-only audit table and mutation/truncate guards | CRM, assignment, catalog, session and command repositories |
| 008 | lead/task cursor and scope indexes | lead/task scoped list queries |
| 010, 017, 020 | task assignment version; immutable lead/task assignment and command history; CRM history constraints | assignment runtime, task scope, audit/history repositories |
| 011 | deals and deal audit | deal-repository.mjs source exists; not composed by first-slice-crm-runtime.mjs |
| 012 | finance commission bases, expenses, movements and audit | finance-repository.mjs source exists; not composed by first-slice CRM runtime |
| 013–016 | sessions, credentials/activation, Argon2 constraint, login rate limits | session store, credential reader and login runtime; current login runtime composes sessions/rate limiter |
| 018–019 | MFA state and pre-auth challenges | repositories/services exist, but login runtime explicitly returns mfa_deferred/404 and does not initialize MFA keys, challenge storage or TOTP; schema is intentionally dormant for this slice |
| 021 | background jobs and attempts | background-job repository exists; not composed by first-slice CRM runtime. Job-scheduler repository additionally references key_job_schedules and key_job_schedule_occurrences, whose donor migration remains under deferred/pr151/021_job_scheduler.sql, not active |
| 022 | purchase-only lead request type | manual lead repository and request-type validation |
| 023 | developers, projects, properties, property history and catalog commands | real-estate catalog repository; also Buyer Matching joins catalog |
| 024 | buyer requirements and property shortlist | Buyer Matching repository |
| 025 | Buyer Matching V2 requirement metadata and checks | Buyer Matching SQL evaluator/repository and SQL/JS parity contract |

This map distinguishes source presence from runtime wiring. Deal/finance, job queue/scheduler and MFA modules are not silently promoted to the 10-agent first-slice runtime merely because their migrations or repositories exist.

**Buyer Matching ↔ AP-01 dependency is explicitly gated**
- Current-main Buyer Matching shortlist reads and ordinary proposed/rejected/removed updates use active 023–025 catalogue/requirements tables.
- Transition to the presented state probes to_regclass('key_calendar_event_properties') first. If AP-01 schema is absent, it returns showing_evidence_unavailable before querying calendar tables; if present, it requires a completed held showing for the same lead and property.
- buyer-matching-repository.test.mjs explicitly covers the absent-schema rejection and the missing-held-showing rejection. Therefore these references are a guarded future integration seam, not an unconditional query against a missing active table.
- No calendar/showing table is created by active migrations 001–025.

**AP-01 sequence reconciliation: #204 decision vs current main and #213 candidate**
- PR #204's owner-approved sparse sequence is 028 attachments; 029 calendar events/attendees; 030 showing integrity; 031 no-show recontact task intentionally deferred; 032 event/property links; 033 calendar command idempotency; 034 intentionally unused because Buyer Matching V2 metadata already exists in active 025; 035 per-property showing feedback.
- PR #213 head 413aeeca7bc896b12c6742e08c098a9ac8fed17b carries exactly six canonical files under sql/deferred/ap01/: 028, 029, 030, 032, 033 and 035. It omits 031 and 034 as required. Its migration-runner test asserts these files remain outside the active 001–025 manifest and exercises a future sparse version suffix [28,29,30,32,33,35] while preserving the original 001–025 prefix.
- Current main does not yet contain the canonical deferred/ap01/ folder. It still has older donor copies under deferred/pr151/ and deferred/pr154/: attachment 034 plus scan/review refinements 058/059; calendar 035; showing integrity 054; no-show follow-up 055; property links 057; feedback 063; command idempotency 074. These are provenance donors, not the canonical AP-01 sequence and not active migrations.
- The canonical #213 AP-01 files consolidate/refine those older donor slices: 028 combines attachment metadata/lifecycle with scan/review state; 029 is the canonical calendar base; 030 is showing integrity; 032 links calendar events to catalogue properties; 033 adds command idempotency; 035 adds append-only per-property feedback. Keep old donor paths for now; no deletion or replacement is authorized by this static map.
- PR #213 also contains unrelated deferred/pr151/ and deferred/pr154/ donors. Do not treat the presence of canonical AP-01 files on that branch as authorization to merge the full PR. G239's REWORK/SPLIT disposition remains controlling.

**Schema/test drift and unresolved boundaries**
1. Active manifest and current runner agree on 001–025; sparse AP-01 support is candidate-only in #213 and must not be copied without the approved split/review.
2. The background-job scheduler source references schedule tables whose migration is still deferred; neither scheduler nor worker is mounted by the first-slice runtime. Treat as dormant source, not a live capability.
3. Deal and finance repositories consume 011/012 schema but are outside the current first-slice runtime composition; their independent runtime/API acceptance remains unproven.
4. MFA schema and repository source exist, but login runtime explicitly defers MFA; do not activate MFA as a consequence of schema presence.
5. The AP-01 presented shortlist transition is correctly guarded by an optional schema probe and a held-showing query; this dependency remains unavailable until the complete AP-01 sequence is separately accepted.
6. All tests and PostgreSQL assertion files inspected remain AUTHORED_NOT_RUN. No PostgreSQL connection, schema introspection, migration execution, Actions, runtime or browser test occurred. Actual database migration history remains UNKNOWN_NOT_VERIFIED.

**SYNC-03 status:** ACTIVE — active 001–025, principal first-slice consumers, dormant/out-of-slice repositories, and AP-01 canonical-vs-donor numbering are mapped. No SQL, manifest, source, branch or PR was changed.

**Next action:** perform the column/constraint-level reconciliation for the first-slice schema: compare migrations 003/004/005/006/008/009/010/017/020/022/023/024/025 against repository SELECT/INSERT/UPDATE predicates and unit/PostgreSQL assertion contracts; record any column, FK, check, trigger, index or authorization expectation that is absent, stale or only statically asserted. Keep all DB/CI execution blocked.


### G241 — Buyer Matching property-state schema mismatch (2026-12-25)

**Finding — BLOCK for Buyer Matching PostgreSQL acceptance**
- Active migration 023 creates key_properties with external_availability (available / unavailable / unknown), source provenance and verification timestamps. It does not create a key_properties.status column.
- No other active migration 001–025 adds key_properties.status. The deferred canonical-booking donor 025 only adds the composite property/project key and deal references; it does not add property status. The older deferred catalogue donor also defines external_availability and does not add property status.
- Current-main buyer-matching-repository.mjs selects p.status, filters candidates with p.status='available', and rechecks p.status='available' before shortlist transitions. These statements reference a column absent from the active schema.
- Current-main buyer-matching-v2-postgres-assertions.mjs inserts key_properties(..., status, ...) and later changes status to reserved/available. Against a clean schema created from active 001–025, this fixture cannot execute because status does not exist.
- Current-main real-estate-catalog-repository.mjs property projection and accepted input fields use external_availability, not status. Its PostgreSQL assertion explicitly rejects reserved as an externalAvailability value. This confirms a semantic split in current source: catalogue defines externally observed availability; Buyer Matching assumes a separate internal property status.
- The ordinary unit tests use mocked SQL responses and therefore do not expose this missing-column mismatch. PostgreSQL acceptance is authored but not run.

**Owner-decision boundary**
- Architecture Decision Register D-11 (developer/development/property catalog) remains OPEN. It recommends canonical property entities with source, verification time, status and price/offer history, but does not approve the meaning, allowed transitions or ownership of a separate internal property status.
- Do not silently replace p.status with external_availability, add a status column, or treat a booking as a reservation. Those are different business semantics and require the D-11 decision to be closed.
- Safe technical options to take to the owner: (A) Buyer Matching eligibility follows external_availability only, with the reserved state removed from its assumptions; or (B) define a separately owned internal property lifecycle/status with explicit transitions and a new migration. Neither option is approved by this checkpoint.

**Required disposition**
- Mark Buyer Matching suggest and shortlist availability transitions BLOCKED for PostgreSQL acceptance until the owner-approved property availability/status contract is explicit and schema, repository SQL, catalogue API and fixtures agree.
- Preserve current main and all candidate refs unchanged. Do not patch code/tests or add a migration based solely on the current fixture expectation.
- D-11 remains OPEN; this checkpoint records a defect and decision requirement, not a new owner decision.

**SYNC-03 status:** ACTIVE — first concrete column-level schema drift identified and documented. Other first-slice migration/repository contracts still require the same review. No SQL, manifest, source, test, branch or PR was changed; no database or test execution occurred.

**Next action:** continue the column-level review of CRM lead/task/contact and assignment schema (003/004/009/010/017/020) against repository queries and tests, then review catalog/Buyer Matching constraints (022–025) after recording the D-11 blocker. Keep all DB/CI execution blocked.


### G242 — CRM lead/task/contact and assignment schema contract review (2026-12-25)

**Lead and contact contracts**
- Lead scope repository reads request_type, received_at, source, channel, status and responsible_user_id; migrations 001, 004 and 022 provide these columns. Agent lead list/detail predicates are constrained by responsible_user_id; manager list/detail intentionally omits contact PII.
- Contact scope uses key_contacts joined through key_leads and requires at least one linked lead assigned to the agent. This matches owner-decided D-08's narrow agent scope. The BFF contact route remains intentionally closed per G239; no standalone contact workflow is required by Gate A.
- Migration 009 provides the composite lead/contact key and interaction/task foreign-key pairing. Migration 020 tightens the interaction and task lead/contact relationship to RESTRICT, matching the repositories' linked-lead model.
- Manual lead creation writes request_type='purchase'; migration 022 allows only NULL or purchase, so the current write contract is supported. Historical NULL values remain possible and are not silently backfilled.

**Task and assignment contracts**
- Task scope reads assigned_to, lead_id, contact_id, interaction_id, due_at, priority, status and timestamps from migration 003; assignment_version is introduced by 010 and maintained for both lead and task by 017.
- D-07's SQL visibility predicate is implemented as task assignee OR current responsible agent of the linked lead. Status mutation is narrower: assignee-only, row-locked, transition-checked, version-checked and audited. Unit tests assert the distinction between read visibility and write authority.
- Migration 017 supplies key_lead_assignments, key_task_assignments and key_lead_assignment_commands; migration 020 supplies the composite task/lead FK. Repository commands use the corresponding actor/request IDs, payload hash, version and history columns.
- Reassignment repository locks the target users, lead and open task set, then writes current assignment, per-task history, audit and idempotency receipt in one transaction. Schema columns and unit-test query contracts align at source level.

**Potential null-lead task gap — data-dependent**
- Migration 003 allows key_tasks.lead_id to be NULL, and migration 020 does not make it NOT NULL.
- Task list, detail and status queries use an INNER JOIN to key_leads. A task with NULL lead_id would therefore be invisible through these repository methods even to its assigned_to user.
- D-07 describes visibility as task assignee OR current owner of the linked lead, but does not explicitly decide whether standalone/null-lead tasks are valid. No database was inspected, so the presence of such rows is UNKNOWN.
- Disposition: do not add NOT NULL or change the join by inference. Keep as a data-integrity acceptance question: on a separately authorized disposable/test dataset, assert that all Gate A tasks have a linked lead, or obtain an owner decision for standalone tasks before changing the contract.

**Audit immutability boundary**
- Migrations 006 and 017 add trigger-level rejection of audit/history row mutation and truncate operations; repositories append audit events in the same transaction as the protected write.
- D-10 remains OPEN: trigger guards alone do not prove the runtime DB role lacks table ownership or UPDATE/DELETE/TRUNCATE privileges, and retention/backup/restore controls remain unaccepted. Do not mark audit immutability PASS from schema triggers or unit tests alone.

**Evidence classification**
- The migration DDL and repository SQL columns inspected are SOURCE_ALIGNED for the linked-lead Gate A path.
- The task NULL-lead behavior is a DATA_DEPENDENT_OPEN question, not a proven live-data defect.
- The Buyer Matching key_properties.status mismatch from G241 remains BLOCKED pending D-11 owner decision and source/schema/test reconciliation.
- All test files remain AUTHORED_NOT_RUN. No PostgreSQL, CI, runtime or browser execution occurred.

**SYNC-03 status:** ACTIVE — linked-lead CRM and assignment schema contracts mapped; null-lead task and role-level audit controls retained as explicit open gates. No code, SQL, manifest, branch or PR changed.

**Next action:** complete the catalog/Buyer Matching column-level pass: reconcile every property/project/developer SELECT and mutation field, source/freshness checks, Buyer Matching V2 criterion metadata, shortlist state constraints and the D-11 property-state blocker. Do not make a business-state choice or run database/CI checks.


### G243 — catalog/Buyer Matching schema reconciliation and SYNC-03 closure (2026-12-25)

**Catalog contract**
- Migration 023 and real-estate-catalog-repository.mjs agree on developer and project status columns, property source/freshness fields, numeric precision, property version, property history and catalog idempotency commands.
- Property schema fields include external_availability, source_kind, source_label/source_note, availability_checked_at and price_checked_at. Catalog repository accepts only available/unavailable/unknown for external availability, requires verification timestamps for known availability/price, and deliberately does not expose a property status field.
- Property history event values generated by the repository (created, price_changed, availability_changed, source_changed, details_changed) match the migration check constraint. Catalog unit/PostgreSQL assertion sources cover exact money precision, freshness timestamps, version conflicts, idempotency, access roles, append-only history and audit. All remain AUTHORED_NOT_RUN.

**Buyer Matching contract**
- Migrations 024/025 provide the requirement and shortlist columns, criterion-importance JSON object/value constraints, property_type_explicit metadata, budget/rooms/area checks, unique requirement/property pair and shortlist status check.
- Buyer Matching V2 repository/evaluator source and SQL/JS parity test refer to the 025 metadata fields and the expected ranking/unknown/unsupported semantics.
- The one confirmed blocking schema drift is the property status mismatch from G241: Buyer Matching uses p.status and its PostgreSQL fixture inserts status, while the catalog schema provides only external_availability. The active schema and candidate deferred booking inventory do not add status. D-11 remains OPEN, so no technical patch may choose the business semantics.
- Calendar evidence for presented status is separately gated by to_regclass and held-showing evidence; AP-01 tables remain absent from active manifest and the #213 AP-01 branch remains unmerged. This guard does not resolve the missing property status column used by suggestion and availability checks.

**SYNC-03 exit**
- Active migration manifest, migration-runner contract, first-slice repository consumers, dormant/out-of-slice repositories, AP-01 sparse sequence, schema/consumer mapping and source-test drift have been reconciled and recorded in G240–G243.
- Known blockers/open items are preserved rather than hidden: Buyer Matching property-state mismatch (D-11 OPEN); potential NULL-lead task rows (data-dependent); role-level audit ownership/privileges and retention (D-10 OPEN); database history UNKNOWN_NOT_VERIFIED; all tests AUTHORED_NOT_RUN.
- SYNC-03 is therefore closed as a completed static reconciliation map, not as database/schema acceptance or a claim that defects are fixed.

**SYNC-03 status:** DONE_MAP — G240/G241/G242/G243.
**Current active item: SYNC-04 — synchronize canonical documentation.**
**Next action:** inspect the live Implementation Catalog, Source Manifest, Gate A Acceptance Matrix, Changelog and docs/INDEX.md against G236–G243 and current source. Identify stale claims, missing blockers and duplicate authority; update only the canonical docs that need correction, keep one Release Control, and preserve all acceptance statuses as NOT RUN where execution evidence is absent.

### G244 — canonical documentation synchronization and live PR status refresh (2026-12-25)

**Live source baseline and tree**
- Application-source baseline: f70a8094ca0e18c2755ce65b504c9c53c90cd872. Current main immediately before this Release Control update: ff141d2b7afc8be36f14625cffa623d16ad3d8de; comparison is 29 commits ahead / 0 behind, with exactly six changed paths, all canonical documentation: CHANGELOG.md, docs/INDEX.md, Implementation Catalog, Source Manifest, Gate A Acceptance Matrix and this Release Control. No application source, SQL, workflow, runtime configuration or test code changed.
- Recursive tree: 1,038 entries / 918 blobs / 253 docs; truncated=false. Source Manifest parses as valid JSON. All 78 unique file source references and 7 unique document references resolve; its two directory-scope references (src/finance/ and tests/finance/) also exist. All 36 relative links in docs/INDEX.md resolve.
- Source Manifest retains c151e9a8661bbc8a24cd621efba2b1a18184443f as its historical inventory snapshot and f70a8094ca0e18c2755ce65b504c9c53c90cd872 as application-source baseline. No stale live-main pointer remains in the manifest.

**Canonical documents reconciled**
- Implementation Catalog: updated source baseline, current capability blockers, live PR inventory and AP-01/Buyer Matching schema drift. Explicitly separates main implementation from unmerged candidate behavior.
- Source Manifest: updated machine-readable PR dispositions and blockers for CRM, Buyer Matching, calendar/showings and attachments; records D-11 property-state schema drift and the three active Draft candidates.
- Gate A Acceptance Matrix: added current-main blockers for Buyer Matching property-state mismatch, lead-read named-action invocation, interaction history, manager reassignment and AP-01. Matrix remains PREPARED / NOT EXECUTED / RELEASE BLOCKED; all rows remain NOT RUN.
- Changelog and docs/INDEX.md: recorded the G244 documentation reconciliation and linked the three current open Draft PRs. Release Control remains the sole active work order.

**Live PR status — comparison snapshot main f0b11980be3f1adf957733d3583a662ae609eac4**
| PR | Status | Ahead / behind / changed paths | GitHub mergeable | Disposition |
|---|---|---:|---|---|
| #213 | OPEN / DRAFT / UNMERGED | 70 / 25 / 58 | false | AP-01 consolidated candidate; keep deferred; no merge |
| #215 | OPEN / DRAFT / UNMERGED | 1 / 25 / 8 | false | Agent interaction-history candidate; not integrated |
| #216 | OPEN / DRAFT / UNMERGED | 8 / 25 / 2 | false | Manager reassignment UI candidate; keep Draft |

These comparisons are a timestamped snapshot at the named main SHA, not a live promise. All three candidates are diverged; #213 has a broad shared-file surface, #215/#216 overlap current CRM UI/BFF surfaces. Do not merge or cherry-pick independently.

Donor status refreshed against live GitHub: #180, #181, #182, #183, #184, #186, #187, #192, #196, #201, #202, #204 and #209 are CLOSED / UNMERGED. Preserve their branches and provenance; do not infer that closure authorizes deletion or that all unique behavior was discarded.

**Confirmed blockers carried forward**
- D-11 remains OPEN. Current-main Buyer Matching repository and PostgreSQL assertion fixture refer to key_properties.status; active migration 023 defines external_availability only. A clean database from active migrations 001–025 cannot satisfy that fixture as written. PR #213 contains a candidate schema-aligned revision but remains unmerged.
- D-05 lead-read actions remain a current-main implementation gap: SQL scope and policy-map entries exist, but lead GET handlers do not invoke the named-action authorizer. PR #213 carries a candidate revision; not integrated.
- PR #215 omits free-text interaction notes/outcome pending field-visibility approval; PR #216 full Local Admin suite reported 64 failures and requires exact-base comparison and browser acceptance.
- AP-01 migrations 028/029/030/032/033/035 remain deferred/unregistered; 031 intentionally deferred and 034 intentionally unused. Runtime/UI gate remains disabled by default.
- D-10 role-level audit privileges/ownership and retention remain OPEN; NULL-lead task presence remains DATA_DEPENDENT_UNKNOWN; actual database migration history remains UNKNOWN_NOT_VERIFIED.

**SYNC-04 status:** DONE — canonical Catalog, Manifest, Acceptance Matrix, Changelog and docs/INDEX reconciled and validated. No application code or acceptance status was changed.
**Current active item: SYNC-05 — complete branch and provenance dispositions.**
**Next action:** reuse the completed G218/§13.1 branch census rather than restarting it. Refresh only live refs changed since that census; reconcile the three open PR branches (#213/#215/#216), confirm their unique changes and overlap against the existing branch-family dispositions, and verify every remaining non-main ref has a keep/park/retire-candidate decision with provenance. Do not delete refs, merge PRs, or alter source while mapping.

**Execution boundary:** no tests, GitHub Actions, PostgreSQL, migration execution, runtime, browser, deployment or production data were used in G244. All acceptance statuses remain NOT RUN / AUTHORED_NOT_RUN as previously recorded.
### G245 — SYNC-05 branch/provenance census reconciliation (2026-12-25)

**Live census snapshot**
- Main at census: c9aaf6b16a9e7708f9f5a3a6b305a7b11b731b8a. GitHub returned 243 branch refs (100 + 100 + 43) and 206 PR records (100 + 100 + 6): 3 open / 139 merged / 64 closed-unmerged.
- The older complete branch table had 233 rows. It omitted 10 currently live refs: seven reconciliation refs already present in later G192/G218 census counts but not appended to that table, plus three branches created after G218. All 10 have now been added. The full table has 243 unique branch rows; all non-main row SHAs match live refs, with main recorded at the census snapshot SHA.
- The only open PR heads are #213, #215 and #216; their base is main. At the G245 main snapshot: #213 70 ahead / 30 behind / 58 changed paths; #215 1 ahead / 30 behind / 8 paths; #216 8 ahead / 30 behind / 2 paths. All are diverged and GitHub reports mergeable=false.
- Summary and open-PR dependency chain in Git Branch Inventory were refreshed to 243 refs / 206 PRs / 3 open / 139 merged / 64 closed-unmerged. The 13 former open PR-head rows were reclassified as CLOSED_UNMERGED. The only OPEN PR HEAD rows now are #213/#215/#216.
- Repository Cleanup Inventory current snapshot table was refreshed to 918 tracked files / 253 docs / 243 refs / 206 PRs / 3 open / 139 merged / 64 closed-unmerged. Both inventory documents explicitly state that no refs were deleted.

**New and previously unlisted branch dispositions**
| Branch family / ref | Provenance | Disposition |
|---|---|---|
| feat/lead-interaction-history-main-first | Earlier 9-commit interaction-history implementation; no PR; 8 changed paths | KEEP as provenance; superseded by v2; no independent port |
| feat/lead-interaction-history-main-first-v2 / #215 | One-commit main-first candidate; 8 changed paths; minimal agent-only projection | KEEP OPEN/DRAFT; review candidate only |
| fix/manager-lead-reassignment-ui / #216 | Eight commits; Local Admin UI and focused contract test only | KEEP OPEN/DRAFT; full-suite failures and browser acceptance remain gates |
| reconcile/ap01-calendar-showing-current-main / #214 | 73 ahead / 169 behind / 58 paths; PR body explicitly supersedes it with #213 | KEEP CLOSED_UNMERGED provenance; no merge/delete |
| reconcile/ap01-stack-current-main / #213 | Consolidated AP-01 candidate; 70 ahead / 30 behind / 58 paths | KEEP OPEN/DRAFT; sole AP-01 review surface; no merge |
| reconcile/pr180-sparse-ledger-current-main / #212 | Two-path sparse-ledger candidate; superseded by #213 | KEEP CLOSED_UNMERGED provenance |
| reconcile/pr180-sparse-migration-ledger | No-PR sparse-ledger sibling; two paths | KEEP provenance; its runner source blob is used by #213, but its test blob is not |
| reconcile/pr192-buyer-matching-hardening / #211 | Eight-path Buyer Matching hardening reconstruction; superseded by #213 | KEEP CLOSED_UNMERGED provenance |
| reconcile/pr209-approved-read-projections / #210 | Seven-path named-action/read-projection reconstruction; superseded by #213 | KEEP CLOSED_UNMERGED provenance |
| reconcile/pr209-pr192-buyer-matching | No-PR combined Buyer Matching/read-projection donor; seven paths | KEEP provenance; no independent merge/port |

**Exact provenance checks**
- #210, #211, #212 and #214 PR bodies explicitly state SUPERSEDED BY PR #213; their branches remain unchanged and preserved.
- Sparse migration pair: #213's migration-runner source blob matches the no-PR sparse-migration-ledger sibling, while #213's migration-runner test blob matches the #212 branch. Keep this selected source/test pairing; do not replace either file based only on branch ancestry.
- Interaction history: original and v2 branches touch the same eight paths; CRM repository blob is identical. V2 refines HTTP/UI/BFF test and implementation details; auth-proxy source is 173 lines on v2 vs 335 lines on the original branch. Keep original as provenance; #215 v2 is the only active review candidate.
- Manager reassignment #216 remains a two-file UI-only candidate. Reported full Local Admin suite: 79 passed / 64 failed / 2 skipped; focused reassignment tests passed. Exact-base comparison and browser acceptance remain unresolved.
- Existing 22 unassociated non-backup refs and 22 backup refs remain preserved under the previous branch-family dispositions. No branch was created, moved, force-pushed or deleted; no PR was merged.

**SYNC-05 status:** DONE_MAP — G245; complete 243-ref table and live PR census reconciled, newly surfaced refs classified, donor provenance retained. This is a disposition map, not authorization for deletion or merge.
**Current active item: SYNC-06 — verification and acceptance reconciliation.**
**Next action:** reconcile every first-slice capability and active candidate against exact-SHA test source, recorded CI/check results, and Gate A rows. Separate authored tests from executed tests; classify each as AUTHORED_NOT_RUN / NOT_RUN / PASS / FAIL / BLOCKED / SKIP using actual evidence. Carry forward the 64 Local Admin failures and the Buyer Matching/D-05 blockers. Do not start Actions, run PostgreSQL, execute migrations, or claim PASS without the required owner authorization and exact-SHA evidence.

**Execution boundary:** G245 used GitHub metadata, refs, commit ancestry and static file/blob comparisons only. No test, Actions, PostgreSQL, SQL, runtime, browser, deployment or production-data execution.
### G246 — SYNC-06 first acceptance-evidence reconciliation (2026-12-25)

**Baseline and evidence rule**
- Current main at review: `ea5460dad36c9bad10288abd5dddb96e3b27ea98`. Gate A matrix blob: `262215bdc70cf723540bb218cfcea04edc4f4ca6`. Matrix remains PREPARED / NOT EXECUTED; all A-01–A-49 remain NOT RUN. This checkpoint does not convert authored tests or static source checks into execution evidence.
- Current exact source blobs: `crm-http.mjs` `78342539c6dfb989189b54251260a24f052ea433`; `crm-http.test.mjs` `66ab0e62a8020a24725f27ac5336644f699533de`; `buyer-matching-repository.mjs` `63d9734e6426b49d8131ddfd9b7d17aa407f9376`; migration `023_real_estate_catalog.sql` `d85a834704bb060cba9e57fa787198914e629091`; Buyer Matching repository tests `c36e1af0dc02a3226f1afbc5fc7779d7399770cb`; PostgreSQL assertion fixture `de9818aaa0e710cb6536ec7bc9fe7e74ff123281`; SQL parity tests `b04c5648e2f145337d7870848f2b7fac564e15c0`.
- Tests are present in source, but this pass did not run npm, CI/Actions, PostgreSQL, HTTP runtime, browser or deployment. Classify them AUTHORED_NOT_RUN; do not mark PASS.

**Static source-to-acceptance findings**
- **A-14–A-16 / P0 authorization blocker:** current CRM lead GET collection/item handlers pass trusted principals to scoped repositories, but do not invoke the owner-approved `lead.read.agency` / `lead.read.assigned` named-action authorizer before repository access. The current `crm-http.test.mjs` contains generic lead/task scoped-repository route coverage, but no demonstrated negative tests for missing/denied lead-read action enforcement. SQL record scoping is present and remains a separate defense; this finding is a policy-to-handler enforcement gap. Status: NOT RUN; implementation gap OPEN.
- **A-35–A-43 / Buyer Matching database blocker:** migration 023 defines `key_properties.external_availability` with available/unavailable/unknown semantics, but does not define `key_properties.status`. Current Buyer Matching repository queries `p.status` and `p.status='available'`; its PostgreSQL assertion fixture inserts and updates that missing column. The active 001–025 schema therefore cannot satisfy this fixture as written. D-11 remains OPEN. Do not substitute external availability for a distinct lifecycle state or add a column without owner approval. Status: NOT RUN; PostgreSQL acceptance BLOCKED by schema/source mismatch.
- **A-36/A-37:** evaluator, SQL ranking and parity tests are authored (including SQL-before-LIMIT and metric parity assertions), but remain NOT RUN; they cannot establish parity while the database schema mismatch remains.
- **A-42/A-43:** repository tests and SQL contracts include the fail-closed held-showing/presentation guard. Calendar/showing schema remains deferred and unregistered; positive showing evidence is not accepted. Keep presentation fail-closed. Tests remain AUTHORED_NOT_RUN.
- **A-24 manager reassignment:** backend preview/command support is present on main; the manager UI candidate remains PR #216 OPEN/DRAFT and unmerged. Prior reported Local Admin full-suite result is 79 passed / 64 failed / 2 skipped; focused reassignment tests were reported passing. These are historical candidate-run results, not current-main acceptance. Exact-base and browser acceptance remain outstanding.
- **A-27 interaction history:** current accepted first-slice scope is append-only interaction POST with trusted actor/time and transactional next-task behavior. It does not approve an interaction-history GET/timeline. D-09 remains OPEN; PR #215 stays parked. Do not expand A-27 to treat the GET projection as accepted.
- **A-06–A-09 migration/database evidence:** active manifest and runner are source-present, but applied target ledger/checksums and effective runtime/migration DB-role grants remain UNKNOWN / NOT VERIFIED. No target database was queried; these rows remain NOT RUN, not PASS.

**SYNC-06 disposition at G246**
- Completed a static exact-SHA evidence map for the highest-risk open areas. Gate A remains PREPARED / NOT EXECUTED / RELEASE BLOCKED; all A-01–A-49 remain NOT RUN.
- Current blocking implementation/policy items: lead-read named-action enforcement (A-14–A-16); Buyer Matching `status` schema contract / D-11 (A-35–A-43); manager reassignment UI acceptance (A-24); unresolved D-09 activity-history read policy (A-27 boundary); unverified migration ledger and DB role grants (A-06–A-09).
- Next: continue SYNC-06 by mapping the remaining first-slice capability rows to exact current-main source and authored test blobs, recording only source/test existence and static gaps. Then prepare an owner-approval and execution-prerequisite checklist. Do not run tests, Actions, PostgreSQL, migrations, runtime or browser acceptance without the explicit authorization already required by Release Control.

**Execution boundary:** static GitHub source/blob/document review only. No tests, Actions, PostgreSQL, SQL execution, runtime, browser, deployment or production data.
### G247 — SYNC-06 authentication/session acceptance evidence map (2026-12-25)

**Baseline**
- Current main: 2262255906b0bd2981e60cde1bbdbc4a838ff8d5. Relative to G246 source baseline ea5460dad36c9bad10288abd5dddb96e3b27ea98, this is one documentation-only commit; application source is unchanged. All findings below are static source/test inspection, not execution evidence.

**A-10 / A-11 — login success and denial**
- Current source blobs: employee-login-http.mjs a73619ef239bc46783b5cd7350443692aa44c378; employee-login-service.mjs b6fcf8d76a88b4e545eadba3da1e5cf9e8ff576d.
- Authored test blobs: employee-login-http.test.mjs e25c1eaf4cacf6e242cc4c4e4a4dc7cc5268b830; employee-login-service.test.mjs b200c2497629861dea0e952a926945adbf611309.
- Static coverage includes HTTPS Origin allowlisting, method/path/content-type/body bounds, generic invalid-credential response, inactive/unactivated account denial, password mismatch denial, and no session issuance on failed authentication. Successful login returns a CSRF token and host-only Secure/HttpOnly/SameSite=Lax session cookie. Status: AUTHORED_NOT_RUN; no login acceptance PASS.

**A-12 — expiry, revocation and logout**
- Current source blobs: auth-session-store.mjs 9beacc4130c42ce2007ffe6967604c8c61818b7a; employee-logout-http.mjs e3cfda453af0b3811da0e2e7709a3fa9da0e90ca.
- Authored test blobs: auth-session-store.test.mjs c4cc3072c0be603065f92a782886b64b7ffdbb01; employee-logout-http.test.mjs cebee5da4b1f6a5e7dabafecff5fd44ac6628c90.
- Session resolver query rejects revoked, absolute-expired, idle-expired or inactive-user sessions; tests inspect the SQL predicates. Store also has actor-bound current-session revocation and atomic audit, plus rotation/revoke-all contracts. These tests use mocked PostgreSQL pools and are not database execution evidence.
- Logout handler verifies session-bound CSRF, revokes only the current actor-owned session and clears the cookie; its focused test is authored. However, employee-login-runtime.mjs e04f62531ac82b2effc16f8ec7166fa2e2bfc1cc does not construct or return a logout handler; server.mjs 92da6c7c5535bd75a90c0d3ae30365bcc936d84a and http-server.mjs 79417a779fe8019febd2e472e51d3df87b077138 mount login/MFA/CRM but no logout route. Local Admin proxy AUTH_ROUTES contains only POST /api/auth/login (blob 56fc3efcce0e95c8d10be3f33fcdbaaaef4208da); Local Admin server auth route allowlist also omits logout (blob c8ed169b618a1cb29562671b5e221e1fff5419f5).
- Disposition: session-expiry/revocation primitives are source-present and tests authored; end-to-end logout is NOT WIRED. A-12 remains NOT RUN and implementation/wiring gap OPEN.

**A-13 — CSRF and mutation integrity**
- Current verifier blob: session-mutation-integrity.mjs 5e4505fcf60cf5af3a488410e0ba8cc1b5b95928. Authored tests: session-mutation-integrity.test.mjs e6aa133e424d09e26c0635318eb4f95359fe0adc; runtime composition test employee-login-runtime.acceptance.mjs c2a1391047ef6d26dfd54ced4bd10c4730e057f5.
- Static verifier requires mutation method, exact HTTPS Origin allowlist, JSON content type, well-formed session-bound CSRF token, stored hash lookup and timing-safe comparison; missing or invalid values fail closed. Tests cover hostile/missing origins, wrong/missing tokens and invalid methods/content types. Status: AUTHORED_NOT_RUN; no runtime/HTTP acceptance PASS.

**Related browser rows A-44 / A-49**
- Local Admin auth UI blob auth-ui.js 66478848b0ee30e7834df534856a9ac9f2ac0544 stores csrfToken only in module memory, shows the login screen on proxy-mode page load, and does not restore an existing session or rehydrate a CSRF token after hard reload. The auth UI contract test blob is cd903a9839f70e7d7bf451c7f7c5111982182843; it asserts no localStorage/sessionStorage but does not establish a working restore path. The current HTML auth surface blob is 11a633482a57a7186022907e84e83e9c914feb09 and has no logout control.
- A-44 login is source-present, but logout navigation/control is absent and backend logout is unmounted. A-49 server-side session validation exists, but browser refresh/session restoration is not wired. Both remain NOT RUN; A-49 has a confirmed UI/session-restore gap.

**SYNC-06 disposition at G247**
- Mapped A-10–A-13 and related A-44/A-49 against exact current-main source and authored-test blobs. No test was executed; all affected rows remain NOT RUN. Test source existence is recorded as AUTHORED_NOT_RUN, never PASS.
- Confirmed authentication/session work items to carry forward: wire the existing logout handler through Event Core runtime/HTTP and Local Admin BFF/UI; define and implement a safe session-restore/CSRF rehydration path for browser reload; retain current fail-closed Origin/CSRF verifier. Do not invent a client-side session token store or relax cookie protections.
- Next: map the remaining CRM and manual-intake rows A-17–A-23, A-25–A-28 against exact current-main source/test blobs, keeping the G246 lead-read and D-09 blockers intact. Then map catalogue rows A-29–A-34 and browser rows A-45–A-48. Do not run Actions, tests, PostgreSQL, migrations, runtime or browser acceptance without the explicit authorization required by Release Control.

**Execution boundary:** GitHub metadata and static source/test inspection only. No tests, Actions, PostgreSQL, SQL execution, runtime, browser, deployment or production data.

### G248 — SYNC-06 CRM and manual-intake acceptance evidence map (2026-12-25)

**Baseline and evidence rule**
- Current main at review: `122cea8fa775bc0cf61aba0b3e5df43fadbc4c9b`. G247 is a documentation-only commit relative to the G246 application-source baseline; the application source baseline remains `f70a8094ca0e18c2755ce65b504c9c53c90cd872`. All findings below are static source/test inspection. No row is upgraded to PASS.
- Current source blobs: `crm-http.mjs` `78342539c6dfb989189b54251260a24f052ea433`; `authz.mjs` `aa21ef6fa2ebbee713ee80c201786bc16d7a2b72`; `manual-lead-repository.mjs` `b5538af87fc2a8c50d901fa1c3fca3f4de2ce596`; `lead-assignment-repository.mjs` `72001e3f7dbccde76997b54b93b9ae71a0be97df`; `lead-scope-repository.mjs` `3e0a04ee8895fc141017c0f616c7e9b1f84f9a73`; `task-scope-repository.mjs` `3f636b3876635db22982fa0a597e3a2db3e7e253`; `contact-scope-repository.mjs` `f38cd2706bc135202a717a52a73814ac5be762f8`.
- Current authored test blobs: `crm-http.test.mjs` `66ab0e62a8020a24725f27ac5336644f699533de`; `manual-lead-repository.test.mjs` `fb49ac7c3021ce2a6066fb6ede509655afa06d84`; `crm-repository.test.mjs` `9d9ad9c35cbe6492f94483a15e3734b1b0ee7c9e`; `contact-scope-repository.test.mjs` `48f7465008d3a8dfa3e488ffba11b51eb276f513`; `lead-assignment-repository.test.mjs` `1acd0c17d2e43c8e3bde159a71aa4618a79cbee1`; `lead-scope-repository.test.mjs` `017ba26f2054f1b7a4710164348d809ac3120d85`; `task-scope-repository.test.mjs` `3fd13026a47221b5d60296a846f461598d1f4fd1`.

**A-17 / A-18 — unsupported roles and audit atomicity**
- `authz.test.mjs` `ee0eb480682e1ba144271d8c461d6c4928de38ff` and `crm-http.test.mjs` contain deny-by-default role coverage, including rejection before repository access. `manual-lead-repository.test.mjs` contains an atomic contact + lead + audit creation contract; `task-scope-repository.test.mjs` verifies task status/audit transaction ordering and rollback when audit storage fails. `crm-repository.test.mjs` verifies interaction/next-task transaction and audit rollback behavior.
- These are authored unit/contract tests using mocked repository/database dependencies; they do not prove live HTTP, database isolation or production audit durability. Status: AUTHORED_NOT_RUN; A-17/A-18 remain NOT RUN.

**A-19–A-22 — manual intake, idempotency and contact identity**
- `crm-http.mjs` and `manual-lead-repository.mjs` are the current intake route/repository sources. `crm-http.test.mjs` covers manager-only lead creation, rejection of browser-supplied actor identity, rejection of agent creation and non-purchase request types. `manual-lead-repository.test.mjs` covers trusted-manager requirements, atomic creation, duplicate request replay, conflicting idempotency payload and no silent phone/email identity merge.
- `crm-repository.test.mjs` contains explicit Russian phone identity normalization tests for 7/8/10-digit forms and shared contact identity keys. This is authored source-level evidence, not executed normalization or database acceptance.
- Status: A-19–A-22 test sources are AUTHORED_NOT_RUN. No provider ingress or webhook claim is implied.

**A-23 / A-25 — assignment and agent self-escalation boundary**
- `lead-assignment-repository.mjs` and `lead-assignment-repository.test.mjs` cover initial assignment, same-agent no-op, reassignment, task recipient handoff, assignment history, audit writes, idempotency, recipient-policy denial and rollback before domain writes. `crm-http.test.mjs` covers manager assignment routes and fail-closed mutation handling.
- `lead-scope-repository.test.mjs` covers manager and agent role scope, independently scoped agent queries and denial of unsupported roles. `crm-http.test.mjs` covers rejection of agents attempting manager-only lead creation/staff enumeration. No broad task permission expansion is authorized.
- Status: AUTHORED_NOT_RUN. The owner-approved task visibility rule remains executor OR current linked-lead owner; do not add `task.read.visible` without a policy decision.

**A-26 / A-27 — task lifecycle and interaction write**
- `task-scope-repository.mjs` / `task-scope-repository.test.mjs` cover task read predicate, locked status transitions, audit ordering, audit-failure rollback and role/scope denial. `crm-repository.test.mjs` covers interaction + next-task creation in one transaction, idempotency replay, actor/lead/task relationship integrity and audit rollback. `crm-http.test.mjs` covers trusted actor/contact derivation, scoped lead reads, idempotent interaction replay and fail-closed action/CSRF handling.
- A-27 remains append-only interaction POST in the accepted first-slice scope. It does not approve interaction-history GET or timeline projection; D-09 remains OPEN and PR #215 stays parked.
- Status: AUTHORED_NOT_RUN. No task/interaction runtime acceptance is claimed.

**A-28 — provider ingress boundary**
- The reviewed current-main evidence supports manual intake only. No provider/webhook end-to-end acceptance artifact was identified in the first-slice test set. Manual intake and idempotency tests are not substitutes for provider authentication, delivery replay and ingress contract acceptance.
- Status: NOT RUN / OUTSIDE CURRENT MANUAL-INTAKE ACCEPTANCE; preserve the provider-ingress blocker.

**SYNC-06 disposition at G248**
- Mapped A-17–A-23 and A-25–A-28 to current-main source and authored-test blobs. Test artifacts are AUTHORED_NOT_RUN; all corresponding Gate A rows remain NOT RUN.
- Carry-forward blockers remain: A-14–A-16 lead GET named-action invocation gap; A-24 reassignment UI acceptance; A-27 D-09 read-policy boundary; A-28 provider ingress not accepted; A-35–A-43 Buyer Matching `status` / D-11 schema mismatch; A-06–A-09 migration ledger and DB-role evidence not verified.
- Next: map catalogue rows A-29–A-34 and browser rows A-45–A-48 against exact current-main source/test blobs. Do not run Actions, tests, PostgreSQL, migrations, runtime or browser acceptance without the explicit authorization required by Release Control.

**Execution boundary:** GitHub metadata and static source/test inspection only. No tests, Actions, PostgreSQL, SQL execution, runtime, browser, deployment or production data.

### G249 — SYNC-06 catalogue and browser acceptance evidence map (2026-12-25)

**Baseline and evidence rule**
- Current main at review: `46f9df61b44d4b256ac7651a6949423700bba159`. The commits after G248 are documentation-only; the application-source baseline remains `f70a8094ca0e18c2755ce65b504c9c53c90cd872`. All findings are static source/test inspection plus previously existing candidate CI results recorded in Gate A matrix G246; no workflow was triggered or rerun here.
- Current source blobs: `real-estate-catalog-repository.mjs` `c38551a3b3eca2f28321aec28105c1ce346ba8d3`; migration `023_real_estate_catalog.sql` `d85a834704bb060cba9e57fa787198914e629091`; Local Admin proxy `event-core-auth-proxy.mjs` `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da`; Local Admin UI `public/app.js` `6d307723149e45587b94b9a38478612254d819e3`; Local Admin server `src/server.mjs` `c8ed169b618a1cb29562671b5e221e1fff5419f5`.
- Current authored test blobs: Event Core `real-estate-catalog-contract.test.mjs` `5964071c23e71b48ae83bacd9dd36fdbda8e0a64`; `real-estate-catalog-http.test.mjs` `a99553f4d00243f78c10fb8bb06a62b5d30a51ca`; `real-estate-catalog-repository.test.mjs` `83062a04bbb90afe41e41ec001625ee0118a0e68`; Local Admin `catalogue-bff-http-integration.test.mjs` `9c9cc1ba914ee269252b4feae928bd08dc862e0b`; `event-core-auth-proxy.test.mjs` `11237bca97315dd386e1d9dc2b84a44ff498cd44`; `auth-proxy-mode.integration.test.mjs` `4650ff75223191043d2fcda081aad76f9fe7f66a`; `catalog-ui-request-sequence.test.mjs` `6c15589b97314e25edcf2ecc8347227e46a1ee98`; `crm-ui-request-sequence.test.mjs` `821e91a3a3ca545d07709e56818e2a9b1c56476e`; `lead-list-request-sequence.test.mjs` `24e5038b2746f4ca060d4c0d12e1d23eba13d178`; `event-core-bff-http-contract.test.mjs` `00a9a2c49c7228375c28940c6be3d6c6441ca24c`.

**A-29–A-32 — catalogue read, role scope, provenance and staleness**
- Current source is the Event Core `real-estate-catalog-repository.mjs`, HTTP surface in `crm-http.mjs`, and active catalogue migration 023. Authored contract tests cover decimal-text money handling, explicit source/check timestamps, rejection of unverified availability, separation of external availability from internal deal states, and stale/missing observation timestamp clearing. HTTP tests cover authorized agent reads, manager-only writes, optimistic version tokens and fail-closed mutation checks. Repository tests cover bounded pagination and repeatable-read page/count consistency.
- These are source/test contracts only. Migration 023 still defines `external_availability`, not the separate Buyer Matching `key_properties.status` lifecycle column; do not conflate catalogue external availability with Buyer Matching state. Status: AUTHORED_NOT_RUN; A-29–A-32 remain NOT RUN.

**A-33–A-34 — BFF allowlist and demo-backend isolation**
- Local Admin proxy source `event-core-auth-proxy.mjs` and server `src/server.mjs` are present. `event-core-auth-proxy.test.mjs` contains explicit developer-catalogue route allowlist and query/mutation-boundary coverage; `catalogue-bff-http-integration.test.mjs` checks allowlisted GET/POST forwarding. `auth-proxy-mode.integration.test.mjs` asserts Event Core mode does not initialize or serve demo JSON records. `event-core-bff-http-contract.test.mjs` covers authenticated CRM forwarding through the real Event Core HTTP server.
- These integration tests have not been executed in this reconciliation. Status: AUTHORED_NOT_RUN; A-33/A-34 remain NOT RUN.

**A-45 — manager workflow browser surface**
- Current UI source is `apps/local-admin/public/app.js`. `crm-ui-request-sequence.test.mjs` covers lead workspace request sequencing, manual lead idempotency across retries, interaction idempotency and stale-response/error-state behavior. `lead-list-request-sequence.test.mjs` covers lead list pagination and a recipient-choice contract for reassignment. The latter does not establish an accepted reassignment UI: G246 still records the current-main UI gap and PR #216 remains an unmerged Draft candidate.
- Status: AUTHORED_NOT_RUN; A-45 remains NOT RUN. The candidate CI evidence recorded in Gate A G246 reports 64 Local Admin test failures on #213/#215/#216; there is no exact-base main run, so these failures cannot be attributed to current main or treated as a main PASS/FAIL.

**A-46–A-48 — agent workflow, isolation and UI error states**
- `crm-ui-request-sequence.test.mjs` covers stale request suppression and explicit error/loading cleanup in several workspaces; `catalog-ui-request-sequence.test.mjs` covers catalogue filter snapshots and stale-response suppression. Backend agent-scope tests remain the relevant record-isolation contracts; Local Admin proxy tests constrain the forwarded CRM/catalogue routes.
- No dedicated current-main browser acceptance test was identified for the complete Agent A Buyer Matching workflow. Existing backend Buyer Matching tests do not establish browser acceptance. Cross-agent backend isolation source tests do not replace the required separate-browser-context A-47 scenario. Status: authored partial coverage where noted, all A-46–A-48 remain NOT RUN.

**Candidate CI evidence carry-forward (read-only)**
- Gate A matrix G246 records pre-existing exact-head Actions results: #213 6/17 success and 11/17 failure; #215 7/17 success and 10/17 failure; #216 6/16 success and 10/16 failure. No workflow was triggered by G249.
- All three candidate heads fail the source-integrity package-lock checksum check and Event Core PostgreSQL acceptance at manual-lead fixture/repository contract mismatch (`invalid_unsupported_fields`; fixture supplies `property`, `interestType`, `status` and omits required `requestType='purchase'`). The manual intake source blob is identical across main and all three candidate heads. Do not weaken repository validation to satisfy the stale fixture.
- All three candidates report 64 Local Admin UI test failures; without an exact-base main run, attribution remains UNKNOWN. Narrow Argon2id and session-resolver checks pass on the candidates, but do not accept the complete auth/session or Gate A scope.

**SYNC-06 disposition at G249**
- Mapped A-29–A-34 and A-45–A-48 to exact current-main source and authored-test blobs. Test artifacts remain AUTHORED_NOT_RUN; all these Gate A rows remain NOT RUN. A-46 has no dedicated complete Buyer Matching browser acceptance test identified; A-47 still requires real separate-context browser evidence.
- Current blocker set remains: A-12 logout handler not wired; A-14–A-16 lead GET named-action enforcement gap; A-19–A-22 candidate PostgreSQL fixture/repository contract mismatch; A-24 reassignment UI candidate unmerged; A-27 D-09 history-read policy unresolved; A-28 provider ingress not accepted; A-35–A-43 Buyer Matching `status` / D-11 mismatch; A-44/A-49 logout and session restoration gaps; A-06–A-09 migration ledger and DB-role evidence not verified.
- Next: prepare a consolidated SYNC-06 owner-approval and execution-prerequisite checklist, reconcile the exact candidate CI failure provenance and the source/test mismatch owners, then perform a completeness pass over A-01–A-49. Do not run Actions, tests, PostgreSQL, migrations, runtime or browser acceptance without the explicit authorization required by Release Control.

**Execution boundary:** GitHub metadata, static source/test inspection and read-only review of existing candidate CI records only. No tests, Actions, PostgreSQL, SQL execution, runtime, browser, deployment or production data.
# Current operational snapshot — 2026-12-26

> Read this compact operational snapshot and the single active Release Control item only. Detailed historical checkpoints are preserved in the linked archive and are not a startup reading assignment.

- **Product:** first-agency KEY OS, target 10 agents; `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.
- **Authority:** this file alone controls work order, acceptance gates, blockers and release status. `docs/PROJECT_STATE.md` is a compact navigation summary, not a competing plan.
- **Current workstream:** No product item is ACTIVE. RC-0.3 is DONE_SOURCE. RC-0.4 and RC-0.5 remain DEFERRED; this policy update does not silently activate either gate. The next product task must be selected in this Release Control and produce a bounded MVP vertical slice, not another broad audit.
- **Engineering execution reset — PR #232:** merged to `main` at `781563be6a6a84e726624f4e0a473fc3d0c78a22`. Updated Engineering Guide, Release Control, AGENTS, Project State, Working Agreement and README to enforce vertical MVP delivery, contract-first work, task-bounded donor/skills research, up to five independent workstreams under one integrator, up to ten isolated local test lanes, and evidence-based progress. Documentation-only; no application code or runtime behavior changed; no tests or Actions were run. The next product task remains to be explicitly selected/activated in this Release Control; no deferred gate was silently activated.
- **Latest RC-0.3 checkpoint:** PR #229 is CLOSED / MERGED. Squash merge commit: `e288af7af908e0fd4dd1fd26ba0ed88ee9348df7`. Exactly 3 documentation files changed; no product source, tests, SQL, migrations, workflows, runtime configuration or deployment changed. Product PR #219 remains separate and untouched.
- **Documentation model added:** `docs/PROJECT_STATE.md` (quick context/navigation), `docs/development/KEY_OS_ENGINEERING_GUIDE.md` (concise operating standard); AGENTS/README/INDEX now direct progressive reading.
- **Latest completed verification evidence (older PR head `bd6815dce3e7645f28c1407903c253eb37ffdb72`):** Fast Feedback SUCCESS (run 51993324011); Local Admin authentication UI SUCCESS (51993323940); CRM compatibility audit SUCCESS (51993324024). Source Tree CI FAILURE (51993323926): PostgreSQL acceptance, migration runner, native Argon2id, credential lifecycle/browser and CRM UI/BFF jobs passed; source-integrity/unit/build failed on Node 22/24/26. These results are historical evidence for that tested snapshot, not the current PR head or release approval.
- **Source architecture reconciliation — historical first pass (superseded by current-main 0B checkpoint below):** main `4bdc052278ab7daa807c35c51075f60dd0b59f06` was reviewed read-only. Event Core owns CRM API/domain/persistence; Local Admin is a loopback UI/BFF with strict allowlists. Approved lead-status transitions are absent from main but implemented in PR #219 candidate (`979343465ab253b4da3a788d41cf498aef1916c4`). Candidate-vs-main is 995 commits ahead / 4 behind / 165 files. Surgical extraction is possible but nontrivial: candidate `crm-repository.mjs` adds status plus unrelated methods; `crm-http.mjs` adds multiple routes; lead-scope adds workload and lifecycle projections; candidate UI replaces `app.js` with new `crm-ui.js`/`crm.css`; active candidate migrations are 026 contact identity, 027 interaction history cursor, 028 lead lifecycle. Main's strict runner allows only 001–025, so isolated extraction would need a new main-sequence migration 026 plus runner/test updates and a targeted UI adaptation. Candidate provisioning remains partial: activate/password-reset completion is mounted, but employee provision, activation-link issuance, reset-link issuance and deactivation handlers are unmounted; no Local Admin BFF route exposes them. Contacts workspace, deal lifecycle/documents, calendar/showing and finance runtime are unmounted. Buyer Matching/catalogue are source-wired; full acceptance remains unverified on main. No product source changed.
- **G419 completion:** PR #221 was merged after explicit owner authorization. The isolated documentation/governance change set integrated 35 files (19 added, 16 modified, zero deleted), with zero application/source/SQL/CI changes. Main now contains `docs/PROJECT_STATE.md`, the authority map, reconciled architecture references, inventory overlay, and preserved G266–G275 history. Merge commit: `fe6624e6d8d73c7c75b566c9f2693b34fcf0f993`. No tests or Actions were run; this was documentation-only.

---

# KEY OS — Release Control

**Control version:** 2026-12-27  
**Repository:** `nivsuvorov-wq/Agency`  
**Repository visibility:** `PUBLIC`  
**Product status:** `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`  
**Authority:** this is the only active release plan, ordered backlog and work-selection document.


> If another document, PR description, issue, chat message or historical note conflicts with this file, stop and reconcile the evidence here before acting. Supporting documents may contain detailed contracts and evidence; they do not create a competing task order.

## Standing owner delegation — PR merge authority

**Permanent owner decision, effective 2026-12-27:** the owner delegates merge decisions to the integrator for every PR the integrator independently determines is ready. Do not ask for per-PR merge approval. This standing authorization remains in force across sessions unless the owner explicitly revokes or changes it.

A PR is merge-ready only after all applicable conditions are satisfied:
1. Its exact current diff and head SHA have been reviewed; its base is current enough that no unreviewed main-only changes or unresolved conflicts are being hidden.
2. It is within the scope of an authorized Release Control item and does not activate deferred work, migrations, deployment, production access or other separately gated activity.
3. Its implementation is complete for the PR's stated scope; dependencies and overlapping PRs are reconciled; no known blocking review, security, privacy, data-integrity or correctness issue remains.
4. Required checks have passed on the exact head SHA. If checks are not applicable (for example, a documentation-only correction), the reason and the review evidence are recorded. Missing, stale, skipped or failed required checks are not passes.
5. The final diff contains no accidental scope, generated secrets, unsafe migration activation, weakened tests or unverified production behavior.

The mergeable flag, a green subset of checks, or a Draft/Ready label alone never establishes readiness. A Draft PR may be marked Ready only after the same review proves it complete; then merge it without asking the owner. If it is not ready, fix it when safely within scope or leave it blocked with the exact reason and next action.

Use the repository's permitted merge method, pass the reviewed head SHA as an expected-head guard where supported, and verify the resulting merge state and commit SHA. Update this Release Control after each merge. Never claim a merge before GitHub confirms it.

This delegation supersedes prior generic wording that required separate owner approval for each merge. It does not override task scope, explicit deferrals, acceptance gates, security constraints, or any separate restriction on tests, migrations, deployment, data access, branch deletion or history rewriting.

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
| **RC-0.3 — route, role and action contract** | **`DONE_SOURCE — 2026-12-27`** | Current-main source-only review is recorded in §4 and the specialist matrix: 19 direct UI call expressions, 17 logical crosswalk rows, 15 BFF CRM patterns, Event Core-only routes, action/record/field mapping, raw-path disposition and RC-0.4 carry-forward questions. Documentation-only PR #229 merged at `e288af7af908e0fd4dd1fd26ba0ed88ee9348df7`. No runtime acceptance or code change is implied. |
| RC-0.4 — owner/product decisions | `DEFERRED; reconcile only after project-wide source-of-truth synchronization` | Reconcile existing owner decisions into one canonical decision state. Do not ask the owner to decide something already explicitly decided. |
| RC-0.5 — migration and runtime inventories | `DEFERRED; no execution or inventory expansion during synchronization` | Read-only inventories only, after RC-0.3/0.4. No runner implementation or migration activation. |

**Historical checkpoint (superseded 2026-12-27):** repository stabilization, SYNC-0 and RC-0.2 retain their recorded DONE_SOURCE states. RC-0.3 was deferred at the time of this historical note and Gate 0 remained incomplete. The owner explicitly reactivated RC-0.3 on 2026-12-27; see the current checkpoint below. No acceptance or production readiness is implied.

### Product and acceptance truth

- PR #178 Buyer Matching is merged. Do not reimplement it as a separate feature. Its remaining gaps are acceptance/evidence, not a duplicate implementation.
- PR #187 is open, Draft and unmerged. Its showing-feedback changes are parked, source-only and untested. They are not release acceptance or permission to continue that feature.
- PR #204 is open, Draft and unmerged. Migration preparation is parked; it does not authorize activation of deferred migrations.
- Other open Draft PRs are candidates, not accepted capabilities. No PR is considered delivered until its exact change is merged into `main` and its acceptance boundary is recorded.
- Test sources that were not executed remain `AUTHORED_NOT_RUN`. No test, runtime, browser, PostgreSQL, migration, deployment or CI pass may be inferred from source inspection.
- Current CRM protected surface remains unavailable for operational use pending the release/security gates. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; public repository visibility does not authorize operational or production use.

## 3. Single ordered backlog

At most one workstream is ACTIVE. G419, 0B, RC-0.2 and RC-0.3 are DONE_SOURCE. No backlog item is ACTIVE. RC-0.3 closed after its documentation-only checkpoint merged; product-code remediation, tests/Actions, migrations and deployment were not part of that work. RC-0.4 and RC-0.5 remain DEFERRED.

| Order | Item | Status | Exit condition |
|---:|---|---|---|
| 0 | SYNC-0 — project-wide source-of-truth synchronization | DONE_SOURCE | Canonical document roles, source baseline vs inventory snapshot, all 18 capability IDs, architecture flow, acceptance boundary, PR provenance and owner-decision status are reconciled in existing artifacts. |
| 0A | **G419 — architecture documentation reconciliation** | **DONE_SOURCE** | Isolated documentation-only PR #221 merged to main after explicit owner authorization; main verified at merge commit `fe6624e6d8d73c7c75b566c9f2693b34fcf0f993`. No product-code or CI changes. |
| 0B | **Main-first source architecture reconciliation** | **DONE_SOURCE** | Read-only source/wiring comparison and evidence-based gap matrix recorded in the canonical Release Control. Documentation-only PR #227 merged to `main` at `6b9b5dbc27398c5910aa59a6e66ac761feb45521`. No product-code change, tests, migration, deployment or real-data use. Any product-code extraction requires a separately bounded authorization. |
| 1 | **RC-0.2 — reconcile release evidence register** | **DONE_SOURCE** | All 18 capability IDs have traceable source/wiring evidence, relevant PR disposition or explicit no-PR mapping, acceptance scope/status, exact source paths and explicit blockers in existing Catalog/Manifest/Matrix. |
| 2 | RC-0.3 — route, role and action contract | DONE_SOURCE — 2026-12-27 | Current-main source reconciliation is recorded in the specialist matrix and canonical checkpoint. PR #229 merged at `e288af7af908e0fd4dd1fd26ba0ed88ee9348df7`. Implementation gaps and owner-policy questions remain explicit; no tests or runtime acceptance. |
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
| Reconciliations | Application-source baseline `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc` is distinct from repository inventory snapshot `d8dc9f046cadc7d5aaf95fe93c70063ba01c6e19`. Superseded readiness control and donor/Twenty roadmaps are marked historical/reference-only. Owner-approved decisions are distinguished from open/partial decisions. RC-0.3 route matrix and authorization inventory were evidence-only while RC-0.3 was deferred; the owner reactivated the source-reconciliation task on 2026-12-27. |
| Changes | Catalog stable IDs commit `80353efe9504f5359f6ccf2b63b57666cbfe4d78`; Manifest capability linkage commit `356835d6699ecaeea534905b11d5db08a2819770`; Acceptance Matrix scope linkage commit `1f76cf0ca6f5a31b95518030017e12e08efc6d75`; historical controls and supporting evidence annotated in commits recorded in repository history. |
| Verification | Positions 271–340 were enumerated in order from Compare API pages 3–34; each batch contains ten consecutive single-parent commits. Read-back confirmed current-main `crm-notification-repository.mjs` contains `first_response_sla` and showing follow-up projections; current-main `crm-calendar-event-repository.mjs` contains showing/property-link source; migrations 054 and 055 remain deferred and are not in the active migration tree. Current main after the inventory update is `7f0c592ef8d5b35c8b1d854da11b118694c87807`. No tests, Actions, runtime, browser, database, migrations or deployment were executed. |
| Remaining work | At the time SYNC-0 closed, a separate repository-wide provenance inventory remained and was tracked in §3C. That workstream is now PAUSED / SUPERSEDED as an active task; its detailed checkpoint is preserved in the Release Control History Archive. Do not treat the old commit-prefix continuation as current next action. |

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
| Next action | None for RC-0.2; this item is complete. The separate PR #151 provenance inventory was tracked under §3C and is now paused/superseded; see the Release Control History Archive. |


## 3C. Historical inventory workstream — paused / superseded

**State:** `PAUSED / NOT CURRENT WORK ORDER`.

The owner-directed repository-wide inventory was previously active. The owner amendment on 2026-12-25 moved product work to Main-first development; the owner-requested G419 documentation context-load reduction is the current bounded process task. The older inventory checkpoint must not be resumed merely because its detailed continuation table remains in historical evidence.

The full §3C scope, evidence, PR #151 commit-position checkpoint, exit criteria and execution boundaries were preserved verbatim in the [Release Control History Archive](archive/KEY_OS_RELEASE_CONTROL_HISTORY_2026-12-26.md), under “Historical workstreams moved out of active Release Control”.

Resume this inventory only if the owner explicitly reauthorizes it or a later Release Control item selects a specific bounded part. Do not treat it as the active next action. No branch deletion or history rewriting is authorized.

## 4. RC-0.3 — route, role and action contract

**State: ACTIVE BY OWNER AUTHORIZATION on 2026-12-27.** The 2026-12-14 deferral is superseded. SYNC-0, 0B and RC-0.2 are DONE_SOURCE. Continue from the existing evidence below and the 2026-12-27 current-main revalidation; do not repeat broad audits.

## 4A. Existing RC-0.3 evidence and historical checkpoint

**Purpose:** establish one complete, evidence-backed authorization and integration map. This is a reconciliation task, not permission to redesign or expand functionality.

### Existing evidence to reuse

- `docs/security/KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md` — detailed authorization, route, negative-case and source evidence.
- `docs/security/KEY_OS_D05_MINIMUM_ACTION_PERMISSION_POLICY_DRAFT_2026-10-31.md` — authoritative owner-approved action, role and resource-scope policy; draft filename is historical, current status is owner-approved first-slice policy.
- This file's archived pre-consolidation history — dated findings and corrections; historical findings must be checked against later superseding entries before reuse.
- Existing source and tests on `main`, plus clearly labelled unmerged PR diffs only where relevant.
- `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` — current-main UI → BFF → Event Core trace, including exact route patterns and source SHAs; historical sections are superseded by its 2026-12-14 current-main refresh.
- `docs/security/KEY_OS_NATIVE_FIELD_DATA_CLASSIFICATION_2026-12-12.md` — native field classification and current FIELD-05/free-text blockers.

### Historical current-main checkpoint — 2026-12-14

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
- **Historical PR #209 candidate (as assessed 2026-12-14):** it proposed lead-read gates, task/Buyer Matching/catalogue response minimization and an Event Core-only contact gate. Its live status and current disposition are superseded by the 2026-12-27 revalidation below: PR #209 is CLOSED / UNMERGED, its lead list/detail gate is already in main, and its contact action name does not match the distinct D-05 contact visibility key. The remaining projection changes are donor evidence only; do not merge or cherry-pick its stale branch.

**Not closed:** FIELD-04/05 owner decisions; allowed content/retention rules for catalogue descriptions, requirement notes and interaction notes; dormant global-search response minimization before any future mounting; exhaustive negative acceptance. Catalogue actor IDs are covered by the #209 candidate; developer phone/email visibility remains unchanged pending FIELD-05. Existing tests remain AUTHORED_NOT_RUN.

### Original completion checklist (current status superseded by the 2026-12-27 checkpoint)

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

### Historical deferred RC-0.3 session checkpoint — 2026-12-14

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



### Current-main RC-0.3 checkpoint — 2026-12-27

| Field | Current record |
|---|---|
| Active gate / item | None. RC-0.3 — DONE_SOURCE. |
| State | DONE_SOURCE on 2026-12-27. Documentation-only PR #229 merged to main at `e288af7af908e0fd4dd1fd26ba0ed88ee9348df7`; exactly three documentation files changed. No product source, tests, SQL, migrations, workflows, runtime configuration or deployment changed. |
| Main baseline | `4091ad9b8cc514e3936db808f866f0aa639578b7`; RC-0.3 documentation closeout merge: `e288af7af908e0fd4dd1fd26ba0ed88ee9348df7`. |
| Caller / route map | Current Local Admin app.js has 19 direct crmRequest call expressions; the existing crosswalk has 17 logical rows; the BFF has 15 explicit CRM route patterns. The two added call expressions are reassignment preview and commit, reusing the existing assignment route. Event Core contact detail remains outside the BFF and has no UI caller. |
| Source identities | UI 45a50c4b01c8edc274a7b5bf62e00a65843832b9; BFF ddced5ec6130e23b7bf8227d7b5285f00cb1f19a; Event Core HTTP e4670d6472adf7686ddc0856ed75f70adf0ee569; authz aa21ef6fa2ebbee713ee80c201786bc16d7a2b72; CRM runtime c86e4663618bb48519ed4fb0397c5236093d2d3e; assignment repository 72001e3f7dbccde76997b54b93b9ae71a0be97df; contact repository f38cd2706bc135202a717a52a73814ac5be762f8; task repository 3f636b3876635db22982fa0a597e3a2db3e7e253; Buyer Matching repository 63d9734e6426b49d8131ddfd9b7d17aa407f9376; catalogue repository c38551a3b3eca2f28321aec28105c1ce346ba8d3. |
| Completed source reconciliation | Lead list/detail named actions are in main. All 19 UI calls map to BFF patterns. Initial assignment and reassignment request branches are separately traced. UI-consumed task, Buyer Matching and catalogue fields are checked against current repository/HTTP projections. PR #209, #213 and #153 are re-evaluated against live refs. Raw-path canonicalization is classified as defense-in-depth with one discriminating regression specification. Full details are in the 2026-12-27 addendum of KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md. |
| Known source-conformance gaps | Buyer Matching GET lacks the named lead-read action gate; contact.read.via_assigned_lead and task.read.visible are D-05 visibility keys absent from the current action map/HTTP gates; assignment preview always checks lead.reassign even for initial assignment; task, Buyer Matching and catalogue response minimization candidates are not in main; BFF raw-path alias rejection is not implemented. These are findings, not authorization to change code. |
| Candidate PR disposition | PR #209 CLOSED / UNMERGED, 9 ahead / 1832 behind; do not merge/cherry-pick. PR #213 OPEN / DRAFT, 70 ahead / 244 behind, 58 changed paths including deferred AP-01; do not merge as RC-0.3. PR #153 CLOSED / UNMERGED, 3 ahead / 4013 behind; use only as defense-in-depth donor evidence. No product PR was merged or modified. |
| RC-0.4 carry-forward | FIELD-04 manager contact-detail scope; FIELD-05 developer phone/email visibility and future searchability; free-text allowed content, role visibility and retention; audit/replay/property-history retention. Current safe behavior and exact questions are in the specialist matrix. RC-0.4 remains DEFERRED until separately selected. |
| Verification | Static source inspection only. Test sources remain AUTHORED_NOT_RUN / NOT_RUN. No tests, GitHub Actions, runtime, browser, PostgreSQL, migration, deployment or production acceptance were executed. |
| Process deviation | No new process deviation during this RC-0.3 source review. The earlier PR #228 check-run metadata-query deviation remains recorded in its historical checkpoint; do not repeat it. |
| Blockers / decisions | The source map is reconciled, but the listed implementation gaps remain. FIELD-04/05 and free-text/retention questions require owner policy in RC-0.4. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. |
| Next action | Select and activate the smallest eligible MVP vertical slice in this Release Control after resolving only its necessary existing owner decisions. Do not reopen unrelated deferred decisions or start another repository-wide audit. |
| Explicitly not authorized | This policy checkpoint does not itself authorize application-code changes, deferred migrations, deployment, real-client data access, branch deletion or history rewriting. Relevant isolated local tests are permitted only within a subsequently ACTIVE item. GitHub Actions restrictions remain as stated in §6. PR merging follows standing delegation. |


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
4. **Draft is not done.** An open or Draft PR is parked candidate work, not a shipped capability. Review it against the standing merge-delegation criteria. If fully ready, mark it Ready and merge without per-PR approval; otherwise preserve its Draft/blocked state and record the exact blocker. Branch deletion and migration activation remain separately gated.
5. **Truthful verification.** Record exactly what was run, on which SHA, and its result. Otherwise state `NOT_RUN` or `AUTHORED_NOT_RUN`.
6. **Testing is part of authorized engineering work.** For an ACTIVE item, run relevant local L0–L2 tests in isolated non-production environments and parallelize up to ten independent lanes only when isolation is proven. Run L3 at the control points defined by the item. Never use production/shared databases or real client data. GitHub Actions must not be manually dispatched, rerun or inspected through prohibited check-run metadata; use normal PR-triggered workflows when available and respect quota/outage restrictions. If a required gate cannot run, record the exact blocker; do not mark acceptance.
7. **No unsafe environments.** No production/shared database, real client data, unapproved migration, deployment or runtime operation.
8. **Bounded parallel delivery.** One active Release Control item and one integrator; up to five independent, isolated workstreams may execute sub-tasks under that item. No competing backlog, overlapping file ownership or unintegrated parallel stacks.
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
- No scope expansion, duplicate implementation, new roadmap, tracker or audit document without a concrete gap. Up to five bounded workstreams and ten isolated test lanes are permitted by the Engineering Guide when they directly advance the active item's exit criteria.
- A finding does not automatically authorize a code change. Record evidence, impact and proposed disposition; continue only within the active item's authority.
- Run relevant isolated local tests for an ACTIVE item under rule 6. Do not manually dispatch/rerun GitHub Actions or query prohibited check-run metadata; respect CI quota/outage limits. Runtime, browser, database, migration or deployment operations remain subject to the item's explicit gates.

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
When the owner says “continue”, “go ahead” or equivalent, resume the one recorded next action. Do not redesign, repeat audits or activate deferred product gates by implication. Running relevant isolated local tests is part of an authorized active engineering item under rule 6. PR merging is governed by the permanent standing owner delegation above. If a necessary action is outside task scope or a separate gate, record the precise blocker.

**Drift recovery rule**
If the assistant notices that it has started work outside the active item, it must stop immediately, not defend or extend the detour. Re-read this control, identify the exact point of drift, record any useful finding under the correct existing item, and resume the last valid checkpoint. The owner should not have to diagnose and correct the drift.

## 6A. Mandatory MVP execution standard

The Engineering Guide is binding for all work under an ACTIVE item. Deliver complete vertical business slices, not isolated layers. Before implementation, establish the contract and acceptance scenarios; search task-relevant skills.sh/installed skills and mature open-source donors; use up to five genuinely independent workstreams with one integrator; and run up to ten isolated test lanes where safe. If an actual multi-agent runtime or skills.sh access is unavailable, disclose that limitation and do not claim it was used. Donor/skill research must be bounded by the active slice. Record Adopt / Adapt / Reject and exact provenance for donor decisions. Documentation is supporting evidence, not a progress metric.

**MVP progress metric:** count complete, wired, tested and accepted user-visible business scenarios on exact SHAs. Do not count documents, commits, open PRs, authored-but-unrun tests or source-only components as accepted MVP progress.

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

Every session-end update keeps one compact checkpoint in this control. Historical checkpoints are preserved in the archive; do not restore an old next action merely because it appears there.

| Field | Current record |
|---|---|
| Active gate / item | None. RC-0.3 — DONE_SOURCE. |
| State | RC-0.3 is DONE_SOURCE. PR #229 merged to main at `e288af7af908e0fd4dd1fd26ba0ed88ee9348df7`; main-first source reconciliation 0B and RC-0.2 remain DONE_SOURCE. No item is ACTIVE; RC-0.4 and RC-0.5 remain DEFERRED. |
| Last completed step | Revalidated current main 4091ad9b8cc514e3936db808f866f0aa639578b7 and updated the specialist route matrix with current UI/BFF/Event Core identities, all caller/route/action/field findings, candidate PR dispositions, raw-path disposition and RC-0.4 carry-forward questions. Corrected the D-05 current UI call-expression count from 17 to 19. |
| Evidence-based contract | 19 direct UI crmRequest call expressions; 17 logical crosswalk rows; 15 BFF CRM patterns. Each crosswalk row is explicitly labeled SOURCE_CONFIRMED, AUTHORED_NOT_RUN or NOT_RUN; no row is RUNTIME_ACCEPTED. Lead list/detail action gates are in main. Buyer Matching read lacks the lead-read named action; contact.read.via_assigned_lead and task.read.visible are absent from the current action map/HTTP gates; assignment preview always checks lead.reassign even for initial assignment. Current task, Buyer Matching and catalogue responses still transfer fields not consumed by the UI; minimization remains donor-only. |
| Candidate PR disposition | PR #209 CLOSED / UNMERGED (9 ahead / 1832 behind); PR #213 OPEN / DRAFT (70 ahead / 244 behind; 58 changed paths incl. deferred AP-01); PR #153 CLOSED / UNMERGED (3 ahead / 4013 behind). None merged or modified. |
| RC-0.4 carry-forward | FIELD-04 manager contact visibility; FIELD-05 developer phone/email display and searchability; free-text content/visibility/retention; developer audit/replay and property-history retention. Current safe behavior and exact owner questions are in the specialist matrix. RC-0.4 remains deferred. |
| Source evidence | Specialist matrix 2026-12-27 addendum. Current source blobs: UI 45a50c4b01c8edc274a7b5bf62e00a65843832b9; BFF ddced5ec6130e23b7bf8227d7b5285f00cb1f19a; Event Core HTTP e4670d6472adf7686ddc0856ed75f70adf0ee569; authz aa21ef6fa2ebbee713ee80c201786bc16d7a2b72; runtime c86e4663618bb48519ed4fb0397c5236093d2d3e. |
| Verification | Static source inspection only. Test sources remain AUTHORED_NOT_RUN / NOT_RUN. No tests, GitHub Actions, runtime, browser, PostgreSQL, migrations, deployment or production acceptance were executed. |
| Process deviation | No new process deviation in this RC-0.3 review. The earlier PR #228 check-run metadata-query deviation remains recorded in the historical checkpoint. |
| Blockers / decisions | Source-map reconciliation is complete; source-conformance gaps and owner decisions remain explicit. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. |
| Next action | None for RC-0.3. Resume only a separately selected downstream item; no tests, runtime acceptance, product-code remediation or deployment is implied. |
| Explicitly not authorized | No application-code change, test execution, GitHub Actions, migration execution/activation, product PR merge, deployment, real-client data access, branch deletion or history rewriting. |

A continuation response must resume the one next action above. If CI results are unavailable or the head changes, refresh the PR and update this same checkpoint; do not restart broad audits.

## 8. Historical record

The append-only session checkpoints, completed G-task reports, historical PR/branch inventories and their original evidence are preserved verbatim in [KEY OS Release Control History Archive](archive/KEY_OS_RELEASE_CONTROL_HISTORY_2026-12-26.md).

This archive is for traceability only. It is not a second Release Control and must never be used to select the next task without reconciliation against the current operational snapshot, this ordered backlog and live repository state.


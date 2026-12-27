# Current operational snapshot — 2026-12-27

> Read this compact operational snapshot and the single active Release Control item only. Detailed historical checkpoints are preserved in the linked archive and are not a startup reading assignment.

- **Product:** first-agency KEY OS, target 10 agents; `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.
- **Authority:** this file alone controls work order, acceptance gates, blockers and release status. `docs/PROJECT_STATE.md` is a compact navigation summary, not a competing plan.
- **Current workstream:** `MVP-06 — MVP regression and pilot readiness` is the sole ACTIVE item. MVP-01–MVP-05 are complete at their documented focused source/acceptance boundaries; L3 regression, security/privacy, recovery and 10-agent pilot readiness remain open.
- **Latest merges:** PR #235 (MVP-03) at `fe4287751e82ba40a59a7daff91689a179d951a9`; PR #236 at `89ac77c7de08721a49ba400858c3cfe6e7b0ddca`; PR #238 at `a58c95f8f09c8dd9902dd74fd2810964070859a0`; PR #240 at `932f7ec6904b72190ccaf3aa123b8f8f7de5ec35`; PR #241 (MVP-04 Buyer Matching) at `f3e8090da03be7ec255e8303bdf4d5880facde9d`. PR #252 (MVP-05 contact identity convergence) at `7b9fbbbf31a71d86e5ca27f51e419d341eac7c0c`. PR #259 (MVP-05 manager activity read) at `36d6b9c3016d32cc7ac46653758e68f341be920b`; PR #261 (MVP-05 assignment-preview action alignment) at `aed6b5329b0946f8233a7cbb965eb1ecfc0a6849`. PR #273 (HTTP lead handoff acceptance) at `a95853af5a187792637b147f87b8c1d85894c08d`; PR #274 (Release Control synchronization) at `d91084c0a56db5b2440ef261baf5c0fa3e5c810f`; PR #275 (manager handoff UI fix + Chromium acceptance) at `0471569e012abe800a23fd712c8443ca5046b41b`; PR #277 (multi-task mixed-recipient Chromium handoff acceptance) at `0087b74704a84c40538c27c40548e1f377f90199`; PR #278 (Release Control synchronization) at `c7a505896824533304634a341c98f9f7974bc202`. PR #279 (MVP-06 activation) at `d445791bc8d9b2ff7e56ce409238a4b121bc057a`; PR #280 (auth regression fixture corrections and Event Core test-runner separation) at `f06972c9864bbefcf54eb0b7a37ae00129beabb4`; PR #281 (MVP-06 CRM test-fixture repairs) at `f48ec5c4ad1ab05dd2a97fabe348fd87d7a9a11c`. PR #293 (D-05/D-07 manager task-visibility correction) at `6aa21cc21623780e17542c6489c1c3ef64125054`; PR #296 (Release Control synchronization) at `8d45d9944e8e2fee07adb8f5b16071768aca601a`. PR #297 (bounded employee-auth runtime security configuration) at `b0b7b083011b0ea95a7d5542bbd43b41e691b137`; PR #299 (agent task-description privacy minimization) at `a65a30ff8d0a3b6ec021cf9e6455252c9a79c97c`; PR #300 (MVP-06 credential actor validation and auth-contract repairs) at `30bb1964a1f648e5c727e60b56cf6aca2c80c146`; PR #309 (Chromium session-restore/logout acceptance) at `380b5a6d7bd2bf724d7bc5351c5c574f61b27160`.
- **D-11:** CLOSED by owner approval on 2026-12-27 for MVP-04. Use `external_availability` solely as an external observation; matching requires last-known `available` plus `availability_checked_at`; expose source and check time; do not add internal lifecycle or imply reservation.
- **MVP-04 result:** PR #241 is MERGED into `main` at `f3e8090da03be7ec255e8303bdf4d5880facde9d` (squash). It aligns Buyer Matching eligibility to approved `external_availability`, enforces owner-approved read authorization and independent repository scope, displays source/check time, and connects the authenticated Local Admin workspace. PR #239 was superseded and remains closed.
- **Acceptance:** exact tested application/test head `04e70b52027d3e782c6b63aa3f6da7913d3166a4` and its documentation-only PR descendants passed focused Local Admin auth proxy/UI, lead-record URL/BFF/UI, Event Core scoped-read/Buyer Matching authorization, and focused Event Core + disposable PostgreSQL 16 + Chromium acceptance. Browser log explicitly records `PASS: Chromium agent buyer requirements → explainable external-availability suggestion → persisted shortlist` and `PostgreSQL acceptance: PASS`. Event Core PostgreSQL 16 acceptance passed on Node 22/24/26; opaque session resolver PostgreSQL tests and native Argon2id runtime passed on Node 22/24/26. Buyer Matching SQL/JS parity and held-showing fail-closed assertions were included in focused PostgreSQL acceptance. Broad Source Tree unit/regression/build and Local Admin PostgreSQL suites remain red on inherited finance/deal/marketing/loader, record-page, calendar/showing/attachment, feedback and legacy contracts; preserve all failures and do not weaken or skip tests. Merge was accepted by GitHub through the normal squash path; no manual dispatch/rerun or required-check bypass was used. This is focused slice acceptance, not full CRM regression, production readiness, or showing/feedback lifecycle acceptance.
- **Remaining owner decisions:** shortlist predecessor-state transition graph and append-only feedback history. Buyer Matching GET authorization is OWNER APPROVED / SOURCE IMPLEMENTED in PR #241: agent → `lead.read.assigned`, manager → `lead.read.agency`; repository lead scope remains independently enforced.
- **Safety boundary:** no manual GitHub Actions dispatch/rerun, prohibited check-run metadata queries, branch deletion or history rewriting.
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

## Engineering Operating Standard — owner-approved 2026-12-27

This standard is binding for all subsequent KOS work. It optimizes elapsed time and cost per accepted user-facing capability; it does not relax correctness, security, privacy, data-integrity or release gates.

### 1. Work decomposition and parallelism

- The primary unit of delivery is one vertical user journey spanning the relevant UI → BFF/API → domain/Event Core → repository/database → audit/event trail → acceptance boundary.
- Prefer 2–3 genuinely independent workstreams in parallel. Maximum concurrency is 5 only when file ownership, contracts and integration boundaries are demonstrably independent. Do not start parallel work merely to fill a quota.
- One integrator owns task selection, contract reconciliation, integration, evidence and Release Control updates. Do not claim independent agents unless separate execution capacity actually exists.
- Define file ownership and interface contracts before parallel implementation. Never allow concurrent writers to modify the same files.

### 2. Branch and PR discipline

- One functional vertical slice normally uses one branch and one PR, containing its related application, contract, test and necessary documentation changes.
- Do not create a branch or PR per file, test, or tiny implementation step. Extend the existing active candidate when the change belongs to the same slice and ownership boundary.
- Before creating a branch, reconcile the active Release Control item and existing open PRs/branches for overlapping scope. Reuse a suitable active branch; create a new branch only for a distinct, independently reviewable slice.
- Keep PRs reviewable and bounded. Do not combine unrelated features merely to reduce PR count.

### 3. Risk-based CI and test selection

- **L0 — every change:** syntax, formatting/lint/type/schema checks where configured, changed-contract checks and the narrowest relevant unit tests.
- **L1 — every functional PR:** affected component unit/integration tests, authorization and privacy-negative cases, and directly adjacent contract tests.
- **L2 — by impact:** run the required integration path for changed boundaries (for example BFF/Event Core, disposable PostgreSQL, browser/Chromium, or supported runtime matrix). Select it from an explicit change-impact map; do not run unrelated stacks by habit.
- **L3 — before release/pilot decisions:** broad regression, security/privacy, recovery/restore, operational readiness and the agreed end-to-end pilot acceptance set.
- Security, authentication, authorization, privacy, migrations and data-integrity changes always retain their relevant negative and integration tests. Risk-based selection is not permission to skip, weaken, quarantine or relabel a failing test.
- Do not rerun an unchanged failing workflow without a new code SHA or concrete infrastructure/transient-failure evidence. Never manually dispatch or rerun Actions where the existing safety boundary prohibits it.

### 4. Automated CI failure diagnostics

For each relevant failed run, produce one compact diagnostic record containing: tested commit SHA; workflow/job; failing test IDs/names; source/test file and line where available; assertion/error and stack trace; command/runtime; and comparison with the latest valid baseline for the same workflow, job and runtime.

Classify each failure as **new**, **pre-existing**, **resolved**, **infrastructure/transient**, or **unclassified**. Compare exact failing test identities and relevant baseline SHA; do not call a failure unrelated based only on its subsystem name or changed-file intuition. Preserve unclassified failures as blockers to the claims they affect. Avoid repeatedly downloading full logs when a cached diagnostic for the same run/SHA is already complete.

### 5. Documentation and evidence

- This Release Control remains the sole source for active work order, status, blockers, decisions and next action.
- Keep normative technical behavior in the relevant contract documents and verified execution evidence in the existing evidence register/Release Control.
- Do not create parallel plans, duplicate status summaries or new process documents for information that belongs in these canonical locations. Historical archives remain traceability-only.
- Update only the affected canonical record when a decision, implementation state or evidence changes; do not repeat broad audits or rewrite unrelated documentation.

### 6. Delivery metrics and cost baseline

Track these measures per completed vertical slice:
- **Lead time:** elapsed time from the slice becoming the selected active implementation item to merge plus completion of its applicable acceptance gates.
- **Rework rate:** share of completed slices requiring a corrective implementation cycle after their first integrated acceptance attempt; record the cause.
- **First-pass acceptance rate:** completed slices passing all applicable L0–L2 gates on their first integrated acceptance attempt, divided by all completed slices in the measurement window.
- **Cost per accepted slice:** model tokens when usage data is available, CI billable minutes, and elapsed engineering/tool time. Record unavailable components as unavailable; do not fabricate estimates or infer token usage from message count.
- Establish the initial baseline from the next three completed vertical slices. Do not backfill historical metrics without source evidence. Use the measures to remove waste, not to justify weakening quality gates.

### 7. Quality and release invariants

No optimization overrides exact-SHA review, fail-closed authorization, independent repository/resource scope, privacy minimization, immutable audit requirements, disposable-database boundaries, or the existing restrictions on production access, migrations, deployment, Actions reruns and history/branch deletion. A slice is complete only when its user-facing outcome and applicable evidence are both present.

---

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
| RC-0.4 — owner/product decisions | `DEFERRED / NON-BLOCKING FOR MVP FAST TRACK` | Reconcile only the exact existing decision that blocks an ACTIVE MVP slice; do not create a blanket decision gate or ask duplicate questions. |
| RC-0.5 — migration and runtime inventories | `DEFERRED / NON-BLOCKING FOR MVP FAST TRACK` | Review only the schema/runtime dependency required by the ACTIVE vertical slice. No blanket inventory and no production migration execution. |

**Historical checkpoint (superseded 2026-12-27):** repository stabilization, SYNC-0 and RC-0.2 retain their recorded DONE_SOURCE states. RC-0.3 was deferred at the time of this historical note and Gate 0 remained incomplete. The owner explicitly reactivated RC-0.3 on 2026-12-27; see the current checkpoint below. No acceptance or production readiness is implied.

### Product and acceptance truth

- PR #178 Buyer Matching is merged. Do not reimplement it as a separate feature. Its remaining gaps are acceptance/evidence, not a duplicate implementation.
- PR #187 is open, Draft and unmerged. Its showing-feedback changes are parked, source-only and untested. They are not release acceptance or permission to continue that feature.
- PR #204 is open, Draft and unmerged. Migration preparation is parked; it does not authorize activation of deferred migrations.
- Other open Draft PRs are candidates, not accepted capabilities. No PR is considered delivered until its exact change is merged into `main` and its acceptance boundary is recorded.
- Test sources that were not executed remain `AUTHORED_NOT_RUN`. No test, runtime, browser, PostgreSQL, migration, deployment or CI pass may be inferred from source inspection.
- Current CRM protected surface remains unavailable for operational use pending the release/security gates. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; public repository visibility does not authorize operational or production use.

## 3. Single ordered backlog — MVP fast track

**Roadmap decision (2026-12-27):** the former sequential Gate 0 → Gate 5 program is replaced as the execution order by a bounded first-agency MVP fast track. Historical Gate 0 evidence remains valid; broad RC-0.4/0.5 inventories and owner-decision reconciliation are no longer blanket prerequisites. Resolve a deferred decision only when it blocks the active slice. Exactly one product item is ACTIVE.

**MVP acceptance target:** one agency, 10 agents, manager and agent roles; secure employee access; complete lead operations; contact/interaction/task history; developer catalogue; buyer requirements, matching and shortlist; manager visibility and audit; verified PostgreSQL-backed browser journeys. Calendar integrations, attachments, deal documents, finance/compensation, marketing, custom objects, saved views and multi-tenant SaaS are outside the first operational MVP unless a concrete dependency is approved.

| Order | Item | Status | Exit condition |
|---:|---|---|---|
| 0 | SYNC-0 — project-wide source-of-truth synchronization | DONE_SOURCE | Canonical document roles, source baseline, capability IDs, architecture flow, acceptance boundary, PR provenance and owner decisions reconciled. |
| 0A | G419 — architecture documentation reconciliation | DONE_SOURCE | PR #221 merged at `fe6624e6d8d73c7c75b566c9f2693b34fcf0f993`. |
| 0B | Main-first source architecture reconciliation | DONE_SOURCE | PR #227 merged at `6b9b5dbc27398c5910aa59a6e66ac761feb45521`; RC-0.3 source contract completed by PR #229. |
| 1 | RC-0.2 — release evidence register | DONE_SOURCE | All 18 capability IDs mapped to source, wiring, PR disposition and acceptance state. |
| 2 | RC-0.3 — route, role and action contract | DONE_SOURCE — 2026-12-27 | Current-main source reconciliation recorded; PR #229 merged at `e288af7af908e0fd4dd1fd26ba0ed88ee9348df7`. |
| 3 | MVP-01 — Lead operational status lifecycle | DONE_SOURCE / FOCUSED L0–L2 PASS | PR #222 merged at `caeececc2a11770aaa2b580cdce455e84279f85c`. Exact-head lead workflow and CRM compatibility audit passed. Broad Local Admin L3 failures remain visible and are not represented as full regression acceptance. |
| 4 | MVP-02 — Lead record workspace, interaction timeline and pagination | DONE_SOURCE / FOCUSED L0–L2 PASS | PR #225 merged at `fd9b5a9ae2ed20ad9e5d4f6dc80c745784b9fb99`. Focused workspace contracts, MVP-01 regression and CRM compatibility passed on product source SHA `9d29516796e4f6c15f7a2a96ca1fcac62cfb3353`. Broad Local Admin auth UI and Source Tree CI failures remain recorded; this is not full L3 regression acceptance. |
| 5 | MVP-03 — Employee provisioning and first-login | DONE_SOURCE / FOCUSED L0–L2 PASS | PR #235 squash-merged at `fe4287751e82ba40a59a7daff91689a179d951a9`. Admin-only provisioning/reissue, one-time temporary secret, employee-owned permanent password, Argon2id, fail-closed Pwned Passwords k-anonymity, audit/rate limits, Local Admin/BFF and disposable PostgreSQL 16 + Chromium first-login acceptance passed on exact source head `4774e10d4e1950206912054d17bd247218da0c02`. Broad legacy CI failures remain visible; not full L3 or production acceptance. |
| 6 | **MVP-04 — Core buyer workflow** | **DONE_SOURCE / FOCUSED L0–L2 PASS** | PR #241 merged at `f3e8090da03be7ec255e8303bdf4d5880facde9d`. Verified purchase requirements → explainable external-availability match → persisted shortlist on disposable PostgreSQL 16 + Chromium; SQL/JS parity, role/resource scope, and held-showing fail-closed guard passed. Full showing/feedback lifecycle and an owner-approved predecessor-state graph are not claimed. |
| 7 | **MVP-05 — Core CRM integration and manager operations** | **DONE_SOURCE / FOCUSED L0–L2 PASS** | Contact identity convergence/review, manager activity read, workload, initial assignment, agent task completion, interaction/follow-up, lead lifecycle, HTTP and browser handoff are integrated on main. Focused PostgreSQL 16 + Chromium journeys and role/record-scope contracts pass on exact tested heads. Broad legacy regression remains red; this is not L3, production or pilot acceptance. |
| 8 | **MVP-06 — MVP regression and pilot readiness** | **ACTIVE** | Triage the current broad CI failures against MVP-01–MVP-05 changed paths; distinguish inherited deferred-domain/source-marker failures from real core regressions without skipping or weakening tests. Then close L3 security/privacy, recovery and operational checks and collect 10-agent pilot evidence. Exact-SHA release decision only; no production deployment is authorized. |
| 9 | Phase 2 — showings, developer-confirmed booking and deal milestones | DEFERRED | Activate only after core MVP is accepted and migration/schema dependencies are reviewed. |
| 10 | Phase 3 — finance, compensation and management reporting | DEFERRED | Activate after core MVP; preserve one canonical finance source of truth. |
| 11 | RC-0.4 — owner/product decision reconciliation | DEFERRED / NON-BLOCKING | Resolve only a specific unresolved decision that blocks an active MVP item; reuse existing owner decisions and never ask duplicates. |
| 12 | RC-0.5 — migration/runtime inventory | DEFERRED / NON-BLOCKING | Review only migrations/runtime dependencies required by the active vertical slice; no blanket inventory or migration activation. |

**Candidate disposition:** #222, #225 and #235 merged. #224's stable occurredAt retry behavior is included in #225. #223 remains QA/CI support; broad legacy Local Admin failures remain visible. PR #226 remains an unmerged donor and is no longer needed for MVP-03; do not merge it wholesale. PR #219 remains a broad donor, not a merge target. PR #178 is the existing Buyer Matching implementation for MVP-04; it was merged before runtime acceptance and must be verified, not reimplemented. #213/AP-01 and legacy non-main donor #145 remain outside first MVP scope.

**Roadmap control:** this fast track supersedes the former Gate 0 exit-review sequencing for first-agency MVP execution. It does not declare any feature ACCEPTED, authorize production use, or activate deferred migrations.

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
| Next action | PR #259 is MERGED at `36d6b9c3016d32cc7ac46653758e68f341be920b`; its manager-only `lead.activity.read.agency` projection remains complete at its focused acceptance boundary. PR #261 (`fix/mvp05-assignment-preview-action-2026-12-27`) is MERGED by squash into `main` at `aed6b5329b0946f8233a7cbb965eb1ecfc0a6849` from exact head `4915b2951f675437b485fb5555c8ec3b97b14774`. It fixes the initial-assignment preview mismatch: unassigned leads authorize `lead.assign`; already-assigned leads authorize `lead.reassign`; task rows are not read after permission denial. The new unit case passed in broad Event Core test output; focused lead-record/BFF/UI and operational-status workflows passed; focused Event Core/PostgreSQL 16/Local Admin acceptance passed, including 75/75 Event Core and 20/20 Local Admin tests and Chromium first-agency flows. Normal GitHub squash merge succeeded; no manual Actions dispatch/rerun or required-check bypass. Broad Source Tree CI remains RED and is not represented as full regression: Local Admin 111/164 pass (51 fail), Event Core regression 777/871 pass (94 fail), Event Core server 791/883 pass (92 fail). Of the Local Admin failures, 47 are in `crm-ui-request-sequence.test.mjs`, whose legacy source-marker expectations do not match the current `app.js`; both files are identical on PR #261 base and head. Event Core failures are distributed across unrelated/deferred domains and none of the failing test files are in PR #261's changed-file set. Preserve all failures; do not skip or weaken tests. PR #263 (`feat/mvp05-manager-workload-2026-12-27`) is MERGED by squash into `main` at `de7f59bd51fea9d0fbf2449d33985b44a14611b6` from validated code head `c123b7e4019165b7abe771d54bc98591f213c12c`. It wires the existing single-query `getManagerWorkloadSummary` into manager-only `GET /api/crm/workload`, protected by `lead.read.agency` and `lead.assign`, through Local Admin BFF and the authenticated manager UI. It displays per-agent lead counts and open/overdue/due-today task counts plus agency-level unassigned/inactive-owner counts; no task-level details, new permission, migration or schema. Focused Event Core/PostgreSQL 16/Local Admin + Chromium acceptance PASS (run `52145386770`, job `161243742156`); scoped route and lead-record/BFF/UI contracts PASS (run `52145386791`); Local Admin auth proxy/UI PASS (run `52145386833`); Event Core PostgreSQL 16 acceptance PASS on Node 22/24/26 (run `52145386780`, jobs `161243713333`, `161243713163`, `161243713420`). Manager workload tests pass on Node 22/24/26. Normal GitHub squash merge succeeded; post-merge verification confirms `main` is exactly the merge commit. Broad Source Tree remains RED on inherited legacy Local Admin source-marker/Finance tests and deferred Event Core regression/server suites; Local Admin PostgreSQL acceptance remains RED on the same legacy Local Admin suite. No workload failure is identified. Preserve all failures; do not weaken or skip tests. PR #219 remains donor-only; do not merge it wholesale. PR #265 (`test/mvp05-manager-initial-assignment-2026-12-27`) is MERGED by squash into `main` at `724eaa5a5f89f52379cf7426692f4d13e2f9180a` from validated code head `c290ccd846d0fa4ab7e1fb0b80f8bd8347801967`. It adds Chromium acceptance for the existing manager inline initial-assignment path: unassigned lead preview → selected active agent → commit with expected null assignee and previewed version → persisted owner, one assignment-version increment and one `lead.assigned` audit event. Application code was unchanged.

Focused evidence on validated code head:
- Event Core/PostgreSQL 16/Local Admin + Chromium acceptance: run `52146900113`, job `161248552234` — PASS. Log confirms `PASS: Chromium manager inline initial assignment → preview, commit, persisted owner and lead.assigned audit`.
- Lead record URL/BFF/UI contracts: run `52146900121` — PASS, including the initial-assignment UI contract.
- Local Admin auth proxy/UI: run `52146900147` — PASS.
- PostgreSQL 16 acceptance and transactional assignment/task-handoff checks — PASS.
- Broad Source Tree remains RED on inherited legacy Local Admin source-marker/Finance tests and deferred Event Core suites. No new initial-assignment failure identified. Preserve inherited failures; do not weaken or skip tests.

Normal GitHub squash merge succeeded; post-merge verification confirms `main` is exactly the merge commit. No manual Actions dispatch/rerun or required-check bypass. PR #267 (`test/mvp05-agent-task-completion-2026-12-27`) is MERGED by squash into `main` at `bdb279995f66075b885f4770cdd9643cf06e6df5` from validated code head `4114d452a370fa74ba522d081a4c36fa2a1b7035`. It adds Chromium acceptance for the existing agent task workflow after manager assignment: task appears in the assigned agent's task list → agent completes it → task status/version and one `task.status_changed` audit event persist → manager workload aggregate refreshes without exposing task details. It also adds focused UI contracts for agent-only task loading and open-task actions. Test-only; no application code changes.

Focused evidence on validated code head:
- Event Core/PostgreSQL 16/Local Admin + Chromium acceptance: run `52147665289`, job `161251009514` — PASS. Browser log confirms `PASS: Chromium agent task list → completion → task.status_changed audit → refreshed manager workload aggregate`; PostgreSQL acceptance PASS.
- Lead record URL/BFF/UI contracts: run `52147641649`, job `161250932573` — PASS, 37/37 UI contracts including the new agent-task cases.
- Local Admin auth proxy/UI: run `52147641677`, job `161250932848` — PASS.
- Event Core PostgreSQL 16 acceptance from committed source: run `52147641661`, Node 22/24/26 jobs `161250932912`, `161250933028`, `161250932917` — PASS.
- Broad Source Tree remains RED on inherited Local Admin source-marker/Finance tests and deferred Event Core regression/server suites. Local Admin PostgreSQL acceptance remains RED on the same legacy Local Admin suite. New agent task tests and focused acceptance pass. Preserve inherited failures; do not weaken or skip tests.

Normal GitHub squash merge succeeded; post-merge verification confirms `main` is exactly the merge commit. No manual Actions dispatch/rerun or required-check bypass. PR #269 (`test/mvp05-agent-interaction-followup-2026-12-27`) is MERGED by squash into `main` at `4a4d4c28723724c1b81b518cf3d69d3193fae5cf` from validated code head `97adef4621d946e7c2ad853490385f41d3353c64`. It adds Chromium acceptance for the existing agent interaction/follow-up workflow: agent opens assigned lead → records interaction and notes → schedules follow-up task → interaction/task persist atomically with audit → manager timeline shows approved outcome but excludes notes and task title. It also adds focused UI contracts for the agent form and idempotent submission. Test-only; no application code changes.

Focused evidence on validated code head:
- Event Core/PostgreSQL 16/Local Admin + Chromium acceptance: run `52148510864`, job `161253773390` — PASS. Browser log confirms agent interaction + follow-up task, task-list visibility, atomic persistence/audit and manager timeline privacy; PostgreSQL acceptance PASS.
- Lead record URL/BFF/UI and scoped Event Core read-route contracts: run `52148510844`, job `161253717321` — PASS, 39/39 UI contracts; scoped route job `161253717665` — PASS.
- Local Admin auth proxy/UI: run `52148510885`, job `161253718520` — PASS.
- Event Core PostgreSQL 16 acceptance from committed source: run `52148510863`, Node 22/24/26 jobs `161253784566`, `161253784370`, `161253784691` — PASS.
- Broad Source Tree remains RED on inherited Local Admin source-marker/Finance tests and deferred Event Core regression/server suites. Local Admin PostgreSQL acceptance remains RED on the same legacy Local Admin suite. New interaction/follow-up tests and focused acceptance pass. Preserve inherited failures; do not weaken or skip tests.

Normal GitHub squash merge succeeded; post-merge verification confirms `main` is exactly the merge commit. No manual Actions dispatch/rerun or required-check bypass. PR #271 (`test/mvp05-lead-status-lifecycle-2026-12-27`) is MERGED by squash into `main` at `9aeb9662eb9f77870148906a2e9d5ebf436815df` from validated code head `d844bfdbd6b100203f59b4aecd43403667c5ecbd`. It adds Chromium acceptance for the existing role-scoped lead lifecycle: agent starts work → close is blocked while a linked task is open → agent completes the task and closes with a required reason → agent cannot reopen → manager reopens with a required reason. It verifies lifecycle-version increments and three audit events. It also adds focused UI contracts for role-appropriate transitions, reason requirements and versioned submission. Test-only; no application code changes.

Focused evidence on validated code head:
- Event Core/PostgreSQL 16/Local Admin + Chromium acceptance: run `52149405428`, job `161256555960` — PASS. Browser log confirms agent transition to in-progress, close blocked by open task, successful close after task completion, agent no-reopen boundary and manager reopen with reason/versioned audit.
- Lead record URL/BFF/UI and scoped Event Core read-route contracts: run `52149372741`, job `161256527549` — PASS, 41/41 UI contracts; scoped route job `161256527942` — PASS.
- Local Admin auth proxy/UI: run `52149405492`, job `161256586851` — PASS.
- Event Core PostgreSQL 16 acceptance from committed source: run `52149405523`, Node 22/24/26 jobs `161256962431`, `161256962215`, `161256962581` — PASS.
- Broad Source Tree remains RED on inherited Local Admin source-marker/Finance tests and deferred Event Core regression/server suites. Local Admin PostgreSQL acceptance remains RED on the same legacy Local Admin suite. New lead lifecycle tests and focused acceptance pass. Preserve inherited failures; do not weaken or skip tests.

Normal GitHub squash merge succeeded; post-merge verification confirms `main` is exactly the merge commit. No manual Actions dispatch/rerun or required-check bypass. Next active action: continue MVP-05 from merged `main`, selecting the next smallest missing end-to-end manager/agent workflow from current runtime evidence. PR #219 remains donor-only; do not merge it wholesale. Do not reactivate deferred Finance, calendar, deal or marketing scope.

Product remains INTERNAL_ONLY / NOT_PRODUCTION_READY. No production DB/data, shared migrations or deployment. |



PR #273 (`test/mvp05-http-lead-handoff-acceptance-2026-12-27`) is MERGED by squash into `main` at `a95853af5a187792637b147f87b8c1d85894c08d` from exact validated head `6574d95f813f3a62c15740271e770c77401a5281`. Test-only: adds HTTP + PostgreSQL 16 acceptance for manager reassignment with an exact open-task handoff set. It verifies preview versions, rejection of incomplete handoff without partial mutation, atomic lead/task transfer to another active agent, former-owner scope revocation, new-owner visibility, idempotent replay, persisted assignment versions and both audit events. No application source or schema changed.

Focused evidence on validated code head:
- Source Tree run `52160564115`: Event Core PostgreSQL 16 acceptance PASS on Node 22.23.4, 24 and 26; all three logs include the new HTTP handoff acceptance PASS. Node 22.23.4 also ran the existing Chromium first-agency journey and all existing browser scenarios passed; that browser suite does not yet exercise the reassignment handoff UI itself.
- Native Argon2id and opaque session resolver jobs PASS across the tested Node versions.
- Broad Source Tree and Local Admin PostgreSQL jobs remain RED on inherited Local Admin source-marker/Finance/Marketing contracts and deferred Event Core domains outside this PR's single changed test file. Preserve these failures; do not weaken or skip tests.
- Normal GitHub squash merge succeeded; post-merge verification confirms `main` is exactly `a95853af5a187792637b147f87b8c1d85894c08d`. No manual Actions dispatch/rerun or required-check bypass.

PR #275 (`fix(mvp05): open lead handoff UI and cover Chromium acceptance`) is MERGED by squash into `main` at `0471569e012abe800a23fd712c8443ca5046b41b` from exact validated head `866cf94ad79c0bfcce3564d5d564a5978e475a73`. It fixes the manager reassignment navigation defect by switching the selected lead record to the Actions tab before loading the preview, and adds a real Chromium + PostgreSQL 16 acceptance for the UI handoff. The browser test verifies exact open-task preview, explicit task recipient selection, atomic lead/task ownership transfer, both assignment versions, lead/task audit events, former-owner revocation and new-owner visibility.

Focused evidence on exact merged head:
- Focused Event Core/PostgreSQL 16/Local Admin workflow `52161489440`, job `161295225072` — PASS. Log explicitly records `PASS: Chromium manager lead reassignment UI → exact open-task preview → explicit task recipient → atomic transfer, versions, audit and former/new owner visibility`, followed by `PostgreSQL acceptance: PASS`.
- Event Core PostgreSQL 16 acceptance from committed source `52161489404`: Node 22.23.4, 24 and 26 — PASS.
- Lead record URL/BFF/UI contracts, scoped Event Core read-route contracts, Local Admin auth proxy/UI tests, focused Event Core unit/contract tests, focused Local Admin BFF/UI tests, Argon2id and opaque session resolver — PASS.
- Broad Source Tree and Local Admin PostgreSQL jobs remain RED on inherited source-marker/contract failures across Finance, Marketing, Calendar, Attachments and other deferred domains. These are outside this narrow manager handoff change; no tests were weakened or bypassed.
- Normal GitHub squash merge succeeded; post-merge verification confirms `main` is exactly `0471569e012abe800a23fd712c8443ca5046b41b`. No manual Actions dispatch/rerun or required-check bypass.

PR #277 (`test(mvp05): cover multi-task mixed-recipient browser handoff`) is MERGED by squash into `main` at `0087b74704a84c40538c27c40548e1f377f90199` from exact validated head `4aad88ae37bbec06a66ff23f65782de4ed92fa90`. Test-only: extends the manager reassignment Chromium acceptance to two open tasks attached to the same lead but distinct interactions, with one task transferred to the target agent and one retained by its existing active owner. The UI must render both task-recipient selectors and the manager explicitly selects the target for each. PostgreSQL assertions verify the retained task's owner and assignment version remain unchanged, only the lead and actually transferred task emit reassignment audit events, and the new/former owners see the correct lead/task scope. No application source, schema or migration changed.

Focused evidence on exact merged head:
- Source Tree run `52162184449`: Event Core PostgreSQL 16 acceptance from committed source PASS on Node 22.23.4, 24 and 26. Node 22 job `161297461204` explicitly records `PASS: Chromium manager lead reassignment UI → two-task preview → mixed recipient handoff/no-op → versions, audit and former/new owner visibility`, followed by `PostgreSQL acceptance: PASS`.
- Opaque session resolver PostgreSQL tests and native Argon2id runtime passed across Node 22/24/26.
- Broad Source Tree and Local Admin PostgreSQL jobs remain RED on inherited Local Admin source-marker/Finance/Marketing/Calendar and deferred Event Core contracts (including unrelated Toсhka statement/record-page contracts). Preserve failures; do not weaken or skip tests.
- Normal GitHub squash merge returned `merged: true`; PR is CLOSED / MERGED and post-merge verification confirms `main` is exactly `0087b74704a84c40538c27c40548e1f377f90199`. No manual Actions dispatch/rerun or required-check bypass.

MVP-05 exit checkpoint — 2026-12-27: the required core CRM journeys are now represented by merged source and focused runtime/browser evidence: contact identity convergence and protected review (#252); manager activity read (#259); assignment-preview authorization alignment (#261); manager workload (#263); manager initial assignment (#265); agent task completion (#267); agent interaction/follow-up (#269); lead lifecycle (#271); HTTP handoff (#273); browser handoff UI (#275); and multi-task mixed-recipient browser handoff (#277). Exact focused PostgreSQL 16 + Chromium acceptance for the last remaining handoff edge passed on Node 22/24/26, including the no-op retained-task version/audit invariant. MVP-05 is therefore DONE_SOURCE / FOCUSED L0–L2 PASS, not fully regression-accepted or production-ready. Broad Source Tree and Local Admin PostgreSQL failures remain visible and are carried into MVP-06; no test was weakened or bypassed.

### MVP-06 initial broad-CI reconciliation — 2026-12-27

| Field | Current record |
|---|---|
| Item / state | MVP-06 remains ACTIVE. Initial comparison of the broad Source Tree and Local Admin PostgreSQL failures against the current MVP-01–MVP-05 test baseline is complete. |
| Current main | Post-merge `main` is exactly `f48ec5c4ad1ab05dd2a97fabe348fd87d7a9a11c` (PR #281). |
| Baseline comparison | PR #281 CI run `52163161870` tested exact head `bc66cf6eb6ec6c86c40e9f14a130f3b18bccdceb` against base `f06972c9864bbefcf54eb0b7a37ae00129beabb4`; post-merge main run `52163439129` confirms the same remaining broad failure classes. The immediately preceding main run `52163135512` showed 90 Event Core server unit/contract failures; PR #281 reduces this to 88 by fixing two deterministic test-fixture defects. The Local Admin unit/contract suite remains 51 failures, unchanged; Local Admin PostgreSQL acceptance remains 51 failures. |
| PR #280 test-runner change | PR #280 fixes the CSRF cookie-path assertion and passes SQL values into the credential fixture. It also removes the duplicate `server/tests/*.test.mjs` invocation from the generic Event Core regression/build script; the same server suite continues to run in the dedicated `Event Core server unit and contract tests` CI step. No server tests are skipped. The generic Event Core regression/build step now passes; the dedicated server suite remains visibly red with 88 failures. |
| PR #281 corrections | The first-slice CRM fake pool now returns an empty result for the identity-root contact lookup, so the intended out-of-scope contact assertion returns 404 instead of a fixture-induced 503. The related-lead grouping fake now matches `GROUP BY 1` before the broader `COUNT(DISTINCT ...)` predicate. Both corrected tests pass on Node 22.23.4, 24 and 26. PR #281 is merged at `f48ec5c4ad1ab05dd2a97fabe348fd87d7a9a11c`; test-only, no application source/API/schema/migration change. |
| Focused acceptance | Event Core PostgreSQL 16 acceptance passed on Node 22.23.4, 24 and 26 on PR #281 exact head and post-merge main. Node 22 Chromium logs on main run `52163439129` record contact collision review/merge/unmerge, manager activity privacy, manager workload, initial assignment, two-task mixed-recipient handoff, and first-login acceptance PASS, followed by `PostgreSQL acceptance: PASS`. Opaque session resolver PostgreSQL tests and native Argon2id runtime passed on Node 22/24/26. |
| Remaining broad failures | Source Tree still fails only at Local Admin unit/contract (51) and Event Core server unit/contract (88) steps; Local Admin PostgreSQL acceptance fails on its 51-test legacy suite. The two PR #281 fixture tests now pass. Preserve the remaining failures and assertions; do not skip, weaken or label the full suite green. The focused MVP-01–MVP-05 acceptance remains distinct from full L3 regression. |
| Safety boundary | No manual Actions dispatch/rerun, production/shared database, production migration, deployment, real-client data, backup/restore or failover operation. The disaster-recovery runbook remains draft / not approved / not exercised; its checklists are not executable authority. |
| Next action | Continue MVP-06 with the L3 security/privacy boundary review, starting from the current-main employee authentication, session, CSRF, logout/revocation, employee lifecycle and role/resource-scope composition. Reconcile stale security-status prose against current source and exact acceptance evidence; do not treat old source-only reports as current truth. Then address recovery/operational gates from approved, non-production evidence only. No production release or 10-agent pilot approval is implied. |


### MVP-06 D-05/D-07 manager task-visibility correction — 2026-12-27

| Field | Current record |
|---|---|
| Item / state | MVP-06 remains ACTIVE. PR #293 is MERGED into `main` at `6aa21cc21623780e17542c6489c1c3ef64125054` from exact reviewed head `641a0d1887b5b1fab8efe00bc384a785d8899503`. |
| Security finding | The mounted lead-relations read allowed a manager with agency-wide lead visibility to receive task summaries for every linked task. D-05 does not grant managers task visibility through lead visibility. |
| Source correction | `crm-repository.mjs` now emits task summaries only for agent principals and applies D-07 as task assignee OR current responsible agent of the linked lead. Manager lead relation access remains available, contact PII remains null, and task summaries are empty. No permission, route, schema, migration or production behavior was added. |
| Exact-head focused evidence | SUCCESS on `641a0d1887b5b1fab8efe00bc384a785d8899503`: lead-record URL/BFF/UI and scoped Event Core read-route contracts (run `52164309709`); Event Core compatibility audit (run `52164309730`); focused Event Core + disposable PostgreSQL 16 + Local Admin acceptance (run `52164309766`). The focused PostgreSQL job completed SUCCESS. |
| Broad regression comparison | Source Tree CI on the PR head failed in the same broad Local Admin unit/contract, Event Core server unit/contract and Local Admin PostgreSQL acceptance job classes as the immediately preceding main baseline `f48ec5c4ad1ab05dd2a97fabe348fd87d7a9a11c` (run `52163439129`). The baseline already had 51 Local Admin unit/contract failures, 88 Event Core server failures and 51 Local Admin PostgreSQL failures. The PR did not touch those deferred-domain files; preserve all failures and assertions. This is not full L3 regression acceptance. |
| Merge | PR #293 merged normally; GitHub confirmed `merged: true`, merge commit `6aa21cc21623780e17542c6489c1c3ef64125054`, and the live `main` ref resolves to that exact SHA. No manual Actions dispatch/rerun or check bypass was used. |
| Next action | Continue the single active MVP-06 L3 security/privacy boundary review from current `main`: employee authentication, session, CSRF, logout/revocation, employee lifecycle and role/resource-scope composition. Reconcile stale security-status prose against current source and exact acceptance evidence. The D-05/D-07 lead-relations finding is closed; the broader L3 review, recovery/operational gates and 10-agent pilot readiness remain open. |
| Safety | No production/shared database, production migration, deployment, real-client data, backup/restore or failover operation. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |


### MVP-06 L3 authentication/session boundary review — 2026-12-27

| Field | Current record |
|---|---|
| Current main | `380b5a6d7bd2bf724d7bc5351c5c574f61b27160` after PR #309. PR #300 at `30bb1964a1f648e5c727e60b56cf6aca2c80c146` hardened credential actor identity and repaired auth contracts; PR #299 at `a65a30ff8d0a3b6ec021cf9e6455252c9a79c97c` removed unused free-text task descriptions; PR #293 remains the D-05/D-07 manager task-visibility correction. |
| Runtime security configuration | PR #297 merged at `b0b7b083011b0ea95a7d5542bbd43b41e691b137`. The active runtime parser now bounds Argon2id memory/time/parallelism and hash/salt lengths, validates memory-to-parallelism ratio, bounds rate-limit policy and enforces retention > window + block, and constrains session idle/absolute lifetimes. Exact config tests, Event Core PostgreSQL acceptance, opaque session PostgreSQL tests and native Argon2id runtime passed on Node 22/24/26. These are safety bounds only; they do not approve production parameter values or replace target-runtime benchmarking. |
| Mounted employee-auth flow | Active Event Core composition mounts password login, first-login temporary-password change, admin-only agent provisioning/reissue, logout and protected CRM handlers. Local Admin restores an existing session by reading the host-only CSRF bootstrap cookie and requesting authenticated `GET /api/crm/me`; there is no localStorage/sessionStorage credential persistence. |
| Session / request integrity | Opaque session and CSRF tokens are stored server-side as hashes; idle and absolute expiry are enforced; cookies are host-only with Secure attributes; mutations require exact Origin, JSON content type and session-bound CSRF. Logout revokes only the current session and clears both cookies. Principal role/active state is resolved from the authoritative employee record, not browser identity headers. |
| Exact-head browser/session evidence | PR #309 merged at `380b5a6d7bd2bf724d7bc5351c5c574f61b27160`, reviewed head `e548f348a7ceff3b68db2b0d9770b56c9f505cf8`, run `52165894521`. Chromium reloaded an authenticated manager workspace, verified the login form stayed hidden, confirmed the protected CRM shell returned, verified CSRF token rehydration from the synchronizer cookie, logged out, confirmed both host-only cookies were cleared, proved `GET /api/crm/me` returned 401, and checked PostgreSQL session revocation plus exactly one audit event. Node 22 log records `PASS: Chromium manager session restore after reload → CSRF rehydration → logout revocation, cookie clearing and protected-route denial`, followed by `PostgreSQL acceptance: PASS`. Event Core PostgreSQL/Chromium acceptance passed on Node 22/24/26; opaque session PostgreSQL and native Argon2id runtime passed on Node 22/24/26. |
| Credential lifecycle | The active user workflow is administrator-issued temporary password followed by employee-created permanent password. Repository-level activation/reset and deactivation operations exist. PostgreSQL acceptance covers activation/reset and atomic offboarding revocation, but public activation/reset delivery handlers are not mounted. Employee deactivation has no active HTTP/BFF route, and `auth.employee.deactivate` is absent from the first-slice named-action policy. Do not treat offboarding as an available application capability or grant a new action without an owner-approved scope. |
| MFA | Explicit owner-approved deferral for every first-slice role remains in force; reserved MFA routes return 404. Do not add a role exception. |
| D-05/D-07/D-08 action boundary | PR #310 was CLOSED / NOT MERGED after review. Do not convert the D-07 task-visibility or D-08 assigned-lead contact-visibility invariants into additional blanket named-action grants. Preserve their existing agent-only repository scope; manager lead-read does not imply task/contact access. No contact list/search or new BFF route is authorized. |
| Broad regression truth | PR #309 broad CI remains RED: 132 Event Core server unit/contract failures, 51 Local Admin unit/contract failures and 51 Local Admin PostgreSQL acceptance failures, matching the preceding main baseline. The new auth/HTTP tests passed; the exact Node 22/24/26 Event Core PostgreSQL/Chromium, opaque-session and native Argon2id checks passed. Do not describe the broad suite as green or full L3 acceptance. Preserve all remaining assertions and failures. |
| Next action | Close the remaining L3 operational/recovery gates using non-production evidence: define and verify rate-limit bucket cleanup ownership/schedule, approve deployment-specific Origin/TLS/proxy and trusted-client-key derivation, benchmark/approve production Argon2/session/rate-limit values, and exercise backup/restore/failover against disposable data. Keep employee offboarding and activation/reset delivery blocked at their current route/action boundaries until separately approved. Then collect 10-agent pilot evidence; no production deployment or pilot approval is implied. |
| Safety | No production/shared database, production migration, deployment, live client data, backup/restore or failover operation. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; no 10-agent pilot approval is implied. |



### MVP-06 owner topology decision — 2026-12-27

| Field | Decision / contract |
|---|---|
| Owner decision | APPROVED: browser → trusted HTTPS edge/reverse proxy → Local Admin BFF → private Event Core. The alternative direct browser → Event Core path is rejected for this first-agency deployment. |
| Public application boundary | Only the HTTPS edge is internet-facing. It terminates TLS and forwards browser traffic to Local Admin. Local Admin remains the sole browser-facing application/BFF and serves the CRM UI and its same-origin API. Event Core has no public route. |
| Edge → BFF trust | The edge must strip all client-supplied forwarding and identity headers before setting its own canonical client-address metadata. Local Admin may consume that metadata only after validating the immediate TCP peer against an explicit, narrow trusted-edge address allowlist. Accept exactly one canonical client address; reject missing, malformed, duplicated or chained values. Never trust a browser-supplied forwarding header or infer trust from Host/Origin alone. |
| BFF → Event Core trust | Event Core remains private and accepts application traffic only from the explicitly trusted Local Admin peer/network. The BFF must replace browser Origin with the exact configured HTTPS application origin, as it does today. Client-address propagation for login rate limiting requires a separate authenticated BFF-to-Event-Core contract (request-bound signature or mutually authenticated transport); a plain custom header is not trusted. Event Core must reject client-key metadata from every other peer and retain the direct socket peer as the fail-closed fallback only when the selected policy explicitly allows it. |
| Rate-limit behavior | Preserve all three HMAC buckets: normalized username, trusted client address, and username/client pair. Verify independent employees behind one edge do not share one global client bucket, while repeated attempts from one client and against one account remain bounded. Do not change production thresholds or HMAC bucket secret as part of topology work. |
| Origin / browser security | Local Admin accepts only the exact configured public HTTPS Origin for browser API requests in edge mode. Preserve session-cookie, CSRF, same-origin and route allowlist behavior. No wildcard origins, arbitrary forwarded host/proto, permissive CORS or public Event Core routes. |
| Deployment parameters still required | The edge product/provider and exact peer CIDRs; public hostname/origin; private BFF↔Event Core network boundary; chosen BFF↔Event Core authentication mechanism and secret/certificate lifecycle; health checks, timeouts, logging/monitoring and operator ownership. These are deployment inputs, not inferred defaults. |
| Implementation boundary | The owner has approved the request-path architecture, not a specific hosting provider, public hostname, proxy CIDR, secret value, certificate or production deployment. Keep current loopback/private-only behavior until these exact values and the authenticated propagation contract are implemented and tested. No production config, migration, deployment or real-client data access is authorized by this decision. |

### MVP-06 trusted HTTPS edge and BFF client-identity implementation — PR #325

| Field | Current record |
|---|---|
| Item / state | MVP-06 L3 security/privacy boundary remains ACTIVE. PR #325 is OPEN / DRAFT. Source implementation head `f1f4abfeee5e361b3ed0e12683cb5161406a9d79` passed exact-head focused acceptance and security tests; this RC evidence update is a documentation-only descendant and must complete its own exact-head CI before merge. Implementation is not merged or deployed. |
| Owner-approved topology | Browser → trusted HTTPS edge/reverse proxy → Local Admin BFF → private Event Core. This PR implements the Local Admin trust boundary and authenticated BFF-to-Event-Core client-address assertion without selecting a provider, public hostname, production CIDR, secret value or deployment. |
| Edge → BFF contract | Edge mode requires exact HTTPS `KEY_LOCAL_ADMIN_PUBLIC_ORIGIN`, explicit `KEY_LOCAL_ADMIN_TRUSTED_PROXY_CIDRS`, `KEY_EVENT_CORE_URL`, and `KEY_EVENT_CORE_ORIGIN` exactly equal to the public origin. Local Admin validates the request Host against that origin, validates the immediate TCP peer against the configured CIDR allowlist, and accepts exactly one canonical IP in `X-Forwarded-For`; duplicate, chained, malformed or untrusted-peer requests fail closed. CIDR ranges broader than IPv4 /24 or IPv6 /64 are rejected. The edge must strip client-supplied forwarding/identity headers before setting its own canonical value. |
| BFF → Event Core contract | Local Admin signs the trusted client IP for login, first-login password change, employee provisioning and temporary-password reissue using HMAC-SHA256 with request timestamp, method and path. Local Admin uses `KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET`; Event Core uses the same secret as `KEY_OS_BFF_CLIENT_IDENTITY_SECRET`. Event Core accepts signed identity only from its loopback BFF peer, validates timestamp window, method/path binding and signature with timing-safe comparison, and rejects partial/invalid metadata. When the BFF identity secret is configured, unsigned requests from non-loopback peers are rejected; unsigned loopback development requests retain socket-peer identity. Forwarding headers are not trusted. |
| Focused exact-head evidence | SUCCESS on `f1f4abfeee5e361b3ed0e12683cb5161406a9d79`: Local Admin auth proxy/UI and edge-ingress integration tests; Event Core signed-identity verification including rejection of unsigned non-loopback peers; focused Event Core + disposable PostgreSQL 16 + Local Admin acceptance; Event Core PostgreSQL 16 acceptance on Node 22/24/26; opaque-session resolver PostgreSQL tests on Node 22/24/26; native Argon2id runtime on Node 22/24/26; lead-record URL/BFF/UI and scoped Event Core read-route contracts. |
| Broad regression truth | Source Tree unit/contract/build remains RED on Node 22/24/26. Compared with baseline run `52163439129`, the combined Source Tree failure-name sets on Node 22/24/26 each contain 132 names versus 139 at baseline: no new failing names; the same seven baseline failures cleared on all three versions. Local Admin PostgreSQL 16 acceptance has the identical 51 failing test names as baseline on Node 22/24/26. These are inherited broad CRM/finance/marketing/showing/legacy failures, not accepted as a full L3 regression pass. Preserve all assertions and failures. |
| Deployment boundary | No production secret, hostname, provider, TLS termination, proxy CIDR, private network, health/timeout/monitoring ownership or deployment is configured by this PR. Event Core BFF peer validation remains loopback-only; a separate-host/private-network deployment requires an explicitly approved peer-authentication contract before configuration is broadened. No production migration, deployment, production/shared DB or real-client data access. |
| Next action | Complete the exact-head CI review, then integrate only if the normal merge path accepts the known inherited broad-regression failures as non-required checks. After merge, continue MVP-06 L3 operational/recovery gates: owner-approved provider and exact peer ranges, secret/certificate lifecycle, TLS/Origin deployment contract, backup/restore/failover against disposable data, and 10-agent pilot evidence. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |

### MVP-06 PR #316 operational-gate reconciliation — 2026-12-27

| Field | Current record |
|---|---|
| Current main | PR #316 is MERGED. The live `main` ref resolves to exact merge commit `28d0817d2584187cbddd2883aa570976ec9f747c`; GitHub reports PR #316 merged at 2026-12-27T20:33:36Z. |
| Implemented gate | Event Core now owns bounded login-rate-limit cleanup: one immediate pass after listen, then every 60 minutes; overlapping runs are suppressed; errors are logged without database details; the unreferenced timer is stopped during shutdown. The existing configured prune batch size and PostgreSQL `FOR UPDATE SKIP LOCKED` behavior remain in force. |
| Focused evidence | The rate-limiter design record identifies scheduler unit tests and Event Core PostgreSQL 16 acceptance as passing on exact PR #316 head `8462a043f1b1ec2434c81eedf6c483fb19d5e1fd`, with Node 22.23.4/24/26 coverage; native Argon2id and opaque-session PostgreSQL checks also passed on those runtimes. This is focused evidence, not broad regression acceptance. |
| Broad regression | Post-merge Source Tree run `52167594411` on exact main SHA `28d0817d2584187cbddd2883aa570976ec9f747c` is RED: Local Admin unit/contract, Event Core server unit/contract and Local Admin PostgreSQL acceptance steps failed. The individual failing test identities and baseline comparison have not been established in this record. Classify these failures as UNCLASSIFIED for now; do not attribute them to PR #316 or call them inherited without exact test-level comparison. Do not rerun the unchanged workflow absent a new SHA or concrete transient-failure evidence. |
| Remaining operational gates | Cleanup scheduling is source-implemented and focused-tested. Production HMAC secret provisioning/rotation, production rate-limit thresholds, target-topology trusted-client-key derivation, monitoring/alerting, and operational ownership remain unapproved / NOT_RUN. |
| Next action | Resolve the target request-path topology before implementing any trusted-proxy/client-key behavior: (1) browser → HTTPS edge → Event Core API directly, with Local Admin UI served separately; or (2) browser → HTTPS edge → Local Admin BFF → private Event Core. Until an owner decision selects one, retain loopback/private-only boundaries, ignore forwarding headers, and do not implement public-origin or trusted-proxy support. The existing audit `KEY_OS_TRUSTED_PROXY_AND_LOGIN_RATE_LIMITING_GAP_2026-12-11.md` is the design constraint. |
| Safety | No production configuration, public exposure, proxy trust, production database, migration, deployment, backup/restore or failover was performed. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |

### MVP-06 TASK-FIELD-01 — task title field approval — 2026-12-27

| Field | Current record |
|---|---|
| Finding | Current agent task list/detail repository projection still selects and returns free-text `task.title`. Local Admin BFF allowlists `/api/crm/tasks`, `/api/crm/tasks/:id` and `/api/crm/leads/:id/relations` without a field mask; `app.js` renders the title in task cards and lead-relation cards. |
| Existing privacy policy | D-05 §4's candidate task-read allowlist excludes free-text title and description until PII exposure is reviewed and approved. PR #299 removed `description` from active agent task list/detail projections; it did not remove `title`. |
| Record scope | D-07 independently limits task rows to the task assignee OR the current owner of the linked lead. The manager lead-relations projection contains no task summaries after PR #293. This row scope does not itself approve free-text title visibility. |
| Exposure | Both the task assignee and current lead owner can see the title. A title may contain personal/contact information. No owner decision approving this field/scope was found in the current decision register. |
| State | OPEN / OWNER PRIORITIZATION REQUIRED. No application code, response projection, UI or permission was changed. Do not infer approval from the existence of task creation or task execution. |
| Decision required | Approve `task.title` for the existing D-07 scope only, or direct that the free-text title be removed/replaced in the API and UI. The decision must explicitly cover visibility to the current lead owner when a different agent is assigned the task. |
| Relation to active work | This field decision is a separate pilot privacy gate. Continue non-production recovery/operational work from the current MVP-06 next action where independent; do not change task title exposure before owner resolution. |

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



### MVP-02 completed checkpoint — 2026-12-27

| Field | Current record |
|---|---|
| Item / state | MVP-02 — DONE_SOURCE / FOCUSED L0–L2 PASS. PR #225 squash-merged to main at `fd9b5a9ae2ed20ad9e5d4f6dc80c745784b9fb99`. |
| Product source tested | `9d29516796e4f6c15f7a2a96ca1fcac62cfb3353`. Later branch commits changed only Release Control and Project State documentation. |
| Contract delivered | Lead record tabs, deep links/history, cursor pagination and stale-response protection; role-scoped relations; manager-only metadata timeline with free-text notes excluded; idempotent retry preserving original occurredAt. |
| Exact-head focused evidence | Workspace contracts SUCCESS (`52018945053`); MVP-01 regression SUCCESS (`52018945090`); CRM compatibility audit SUCCESS (`52018945164`). Event Core PostgreSQL 16 acceptance and native Argon2id passed on Node 22/24/26. |
| Known broad CI failures | Local Admin authentication UI FAILURE (`52018945077`): inherited activation-route 404/403 and stale loader-contract tests. Source Tree CI FAILURE (`52018945028`): server package-lock checksum mismatch and Local Admin finance/deal acceptance gaps. These remain visible; no tests were weakened or skipped. This is not full L3 regression acceptance. |
| Related PRs | #224 absorbed into #225; #222 and #225 merged. #223 remains QA/CI support and is not a second product stream. |
| Next action | MVP-03 employee provisioning and first-login is now the sole ACTIVE item. |

### MVP-03 completed checkpoint — 2026-12-27

| Field | Current record |
|---|---|
| Item / state | MVP-03 — DONE_SOURCE / FOCUSED L0–L2 PASS. PR #235 squash-merged to main at `fe4287751e82ba40a59a7daff91689a179d951a9`. |
| Product/test source head | `4774e10d4e1950206912054d17bd247218da0c02`; post-merge main is the exact merge commit above. |
| User-approved credential invariant | Admin issues a temporary password only. Employee must choose the permanent password on first login. Admin must never set, receive or learn the permanent password. |
| Delivered contract | Admin-only agent provisioning and temporary-password reissue; high-entropy one-time temporary secret with bounded expiry; temporary credential yields only a short-lived first-login challenge, never a normal session; employee chooses permanent password; challenge is single-use, expiry-bound and credential-version-bound; Argon2id; fail-closed Pwned Passwords k-anonymity using only a five-character SHA-1 prefix; session revocation on reissue/password change; audit, rate limits, replay/concurrency protections; Local Admin/BFF UI. |
| Exact-head focused evidence | Local Admin auth proxy/UI SUCCESS (`52024975350`); lead record workspace contracts SUCCESS (`52024975326`); lead operational status SUCCESS (`52024975334`); CRM compatibility audit SUCCESS (`52024975320`); focused Event Core unit/contracts + isolated PostgreSQL 16 + Chromium first-login + Local Admin BFF/UI SUCCESS (`52024975334`, job `160857887313`). Event Core PostgreSQL 16 acceptance, opaque session resolver tests and native Argon2id runtime passed on Node 22/24/26 (`52024975411`). |
| Defects corrected | Trusted HTTPS browser Origin behind the configured reverse proxy is accepted only when it exactly matches the configured origin; untrusted origins remain rejected. Async trusted socket peer resolution is awaited before rate-limit evaluation. Chromium acceptance now resolves the employee using the canonical identity field. CI browser job is pinned to Ubuntu 24.04 because the previous ubuntu-latest image resolved to Ubuntu 26.04, unsupported by the pinned Playwright release. |
| Known broad CI failures | Source Tree CI remains red on unrelated legacy Local Admin finance/deal UI and PostgreSQL contracts plus Event Core workflow/deal regressions. These failures were not hidden, skipped or weakened. The active provisioning-focused acceptance is green; this is not full L3 regression or production acceptance. |
| Migration boundary | Migration 027 is registered in the source manifest and was exercised only against disposable PostgreSQL 16. It has not been applied to any shared or production database. No deployment or real-client data access. |
| Next action | MVP-04 is now the sole ACTIVE item: verify and complete the Buyer Matching workflow already merged in PR #178, starting from current main. Prove migrations 024–025, SQL/JS metric parity, role/resource scope, shortlist transitions and held-showing fail-closed behavior on disposable PostgreSQL 16; then run Local Admin browser acceptance. Keep calendar/showing migrations and production changes deferred. |
| Explicitly not authorized | Production deployment, production/shared DB access, real client data, production migration execution, branch deletion or history rewriting. Manual GitHub Actions dispatch/rerun and prohibited check-run metadata queries remain disallowed. |

### MVP-04 active checkpoint — 2026-12-27

| Field | Current record |
|---|---|
| Item / state | MVP-04 — ACTIVE. Current main: `fe4287751e82ba40a59a7daff91689a179d951a9`. |
| Existing implementation | PR #178 “Wire Buyer Matching into the first-slice CRM” merged at `f725d9b932b00126ba36fc9d2db1870830186aaf`. It connects Buyer Matching repository, Event Core routes, Local Admin BFF and UI; source presence/wiring is not runtime acceptance. |
| Acceptance gap | PR #178 was merged with Node tests, SQL/JS metric parity, disposable PostgreSQL and browser/E2E acceptance NOT RUN. The held-showing positive path remains unverified; absent calendar-property schema must continue to fail closed. D-11 is an owner-decision blocker: migration 023 defines `key_properties.external_availability`, while the merged repository/fixture query `key_properties.status`; do not map one to the other or add a lifecycle column without approval. |
| Schema boundary | Current migration manifest registers 024 buyer matching and 025 requirement metadata. Verify both on a disposable PostgreSQL 16 database only. Do not execute shared/production migrations. Calendar/showing migrations and deal workflow remain out of scope. |
| Next action | Inspect the exact current Buyer Matching repository, SQL migrations 024–025, HTTP/BFF allowlists, UI callers and the bounded PR #213 donor changes. Resolve D-11 with the owner before changing property-state semantics. Non-blocked contract/test review may continue, but do not claim clean-database PostgreSQL acceptance until the schema/query contract is explicitly settled. Then run focused unit/contract tests, isolated PostgreSQL 16 SQL/JS parity and browser journey. Do not duplicate the evaluator or merge PR #213 wholesale. |
| Owner decisions | D-11 is OPEN and must be resolved before implementing or accepting property-state eligibility: choose whether MVP-04 uses only the external availability observation (without a separate lifecycle state) or adds a distinct property lifecycle field with explicit transitions. Preserve purchase-only matching, role/resource scope, explainable scoring and explicit held-showing requirement for the `presented` shortlist state. |

A continuation response must resume the single MVP-04 action above; do not reopen MVP-01–MVP-03 or repeat broad audits.

### MVP-04 continuation checkpoint — 2026-12-27

| Field | Current record |
|---|---|
| Item / state | MVP-04 — ACTIVE. Current main: `a58c95f8f09c8dd9902dd74fd2810964070859a0`, following PR #238. |
| PR #239 | OPEN / DRAFT; branch `test/mvp04-buyer-matching-schema-acceptance-2026-12-27`; exact head `f3087db7f5bd6018c70b1ef251b5ef2dfc47a1bc`; base main `a58c95f8f09c8dd9902dd74fd2810964070859a0`; 2 files, +71/-0. Adds schema-only checks for migrations 024–025 and wires them into the disposable PostgreSQL 16 harness. |
| PR #239 review | Static diff/source review completed. Constraint names and expected column/type assertions align with migrations 024–025 by inspection. The harness requires `KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1` and a disposable database URL. No Node test, PostgreSQL 16 run, browser acceptance or GitHub Actions result exists for this head. Keep Draft; no merge. |
| Source review | Buyer Matching Event Core HTTP routes, repository, D-05 policy, Local Admin BFF allowlist and route tests were inspected at main `a58c95f8...`. BFF allows the exact GET/POST/PATCH Buyer Matching routes and requires CSRF on mutations. Repository scope locks the parent purchase lead: agents only their currently assigned leads; managers agency-wide; unsupported roles denied. Item update joins the item through the requested lead, preventing cross-parent mutation. SQL ranks candidates before LIMIT and JS does not re-sort the limited page. |
| Owner decision — D-11 | OPEN. Migration 023 defines `key_properties.external_availability`; Buyer Matching repository and PostgreSQL parity fixture query `key_properties.status`. Do not map the fields, add a lifecycle column or claim clean-database acceptance until the owner selects the property-state contract. |
| Owner decision — Buyer Matching read authorization | **CLOSED / APPROVED.** Reuse `lead.read.assigned` for agents and `lead.read.agency` for managers. No new `buyer_matching.read` capability. The handler fails closed before repository access when the role/action is unsupported, the policy is absent/false or the policy throws. Repository lead assignment/agency scope remains independently enforced. Implemented in PR #241; focused tests authored, NOT_RUN. |
| Owner decision — shortlist lifecycle | The accepted status vocabulary is `proposed`, `presented`, `interested`, `rejected`, `removed`. Source enforces active requirement/current property eligibility for `interested` and `presented`, and a completed held showing for the same lead/property before `presented`. A complete predecessor-state transition graph and append-only feedback history are not implemented or owner-approved. Do not invent transition rules or derive them from buyer reactions. |
| Other source findings | `suggest` applies canonical SQL ranking before LIMIT and preserves SQL order in JS. SQL/JS parity assertions cover the full metric projection, but remain NOT_RUN. The schema-only PR #239 does not resolve D-11 and does not execute repository matching SQL. |
| Verification | Source-only review. No local Node runtime, disposable PostgreSQL 16, browser, or permitted CI execution was available in this continuation. No tests were run. No production/shared database, migrations, deployment or real-client data were used. |
| Next action | Continue only non-policy source/test preparation while PR #239 remains Draft. Before end-to-end Buyer Matching acceptance, obtain the D-11 property-state decision and Buyer Matching GET named-action mapping; then run the exact-head disposable PostgreSQL, focused route/repository and browser gates. |
| Explicitly not authorized | No property-state semantic change, new read grant, shortlist transition graph, production migration, deployment, real-client data, manual Actions rerun or branch/history deletion. |

## 8. Historical record

The append-only session checkpoints, completed G-task reports, historical PR/branch inventories and their original evidence are preserved verbatim in [KEY OS Release Control History Archive](archive/KEY_OS_RELEASE_CONTROL_HISTORY_2026-12-26.md).

This archive is for traceability only. It is not a second Release Control and must never be used to select the next task without reconciliation against the current operational snapshot, this ordered backlog and live repository state.



### MVP-04 D-11 implementation checkpoint — 2026-12-27

| Field | Current record |
|---|---|
| Owner decision | **D-11 CLOSED / APPROVED FOR MVP-04.** Use `external_availability` as an external observation only. Suggestions and shortlist eligibility require `available` and non-null `availability_checked_at`. Show `source_label` (fallback `source_kind`) and check timestamp. No freshness TTL is inferred; no internal property lifecycle, reservation or guarantee is introduced. |
| Source changes | `buyer-matching-repository.mjs` now projects external availability/source/check time for shortlist and suggestions; `suggest`, `addProperty` and `updateItem` use the approved external-observation contract. Manual `addProperty` now also enforces the same active/completed project and active developer eligibility as suggestions and status advancement, locking all three rows for share. No `key_properties.status` reference remains in this repository. |
| Local Admin | Buyer Matching suggestions and shortlist now render the external observation, source and checked timestamp with explicit non-reservation wording. |
| PostgreSQL fixtures | Corrected the stale metadata migration path from 062 to active 025 and removed the non-active generic metadata migration reference; fixture leads explicitly use `request_type='purchase'`; catalogue fixtures populate `created_by`/`updated_by`, `availability_checked_at` and `price_checked_at`; fixtures verify source/time projection, fail-closed behavior when the observation becomes unavailable, and rejection of manual additions under paused projects or inactive developers. |
| Schema / harness | Incorporated PR #239 schema assertions into the consolidated candidate, expanded them to migration-023 observation fields and timestamp constraints, and wired both schema and repository SQL/JS parity assertions into the guarded PostgreSQL acceptance harness. |
| Candidate | PR #241 OPEN / DRAFT; branch `fix/mvp04-external-availability-contract-2026-12-27`; based on main `932f7ec6904b72190ccaf3aa123b8f8f7de5ec35`. PR #239 is CLOSED / UNMERGED after its schema assertions were verified in the consolidated candidate. |
| Verification | Source read-back and diff inspection only; latest application/test source commits are `953b2ce2f70a07122e7c7ea56b5e370df3cb023b`, `245dd5c2b46eec837afa6612167a097b74b30c2e` and `52d7a5f94acb142cc5573ed832cffddf00bc8ed5` (later commits update control documentation). No Node test, disposable PostgreSQL 16, browser acceptance or GitHub Actions run. Local container has Node.js 22 but no repository checkout, PostgreSQL client or Docker runtime; outbound GitHub access fails DNS. Available GitHub integration exposes repository operations but no Codespaces or remote shell action. All related acceptance remains NOT_RUN. |
| Remaining blockers | Shortlist predecessor-state graph and append-only feedback history remain unapproved. Held-showing positive path remains deferred with calendar; existing fail-closed guard is unchanged. Runtime Node/PostgreSQL 16/browser acceptance remains NOT_RUN. |
| Next action | Buyer Matching GET now invokes the owner-approved role-mapped lead-read action before repository access; focused positive/negative route tests are authored. Keep PR #241 Draft. Run focused Node L0/L1 checks, disposable PostgreSQL 16 L2 acceptance and Local Admin browser acceptance on the exact current PR head when an isolated runtime is available; do not dispatch/rerun Actions. |

### MVP-04 exact-head acceptance continuation — 2026-12-27

| Field | Current record |
|---|---|
| Candidate | PR #241 OPEN / DRAFT; current head `c0b089e3c18aaa17cd703ffee4a587a522f90af5`; base `932f7ec6904b72190ccaf3aa123b8f8f7de5ec35`; 47 commits ahead / 0 behind; 15 changed paths. Application/test source head assessed below is `3b1f257606c35f478740d52113c79b8e377ee931`; the two subsequent commits update only Release Control and Project State documentation. |
| Application-source-head focused checks | SUCCESS on source SHA `3b1f257606c35f478740d52113c79b8e377ee931`: Local Admin auth proxy/UI (`52115547845`); lead-record URL/BFF/UI and Event Core scoped read-route contracts, including Buyer Matching authorization (`52115547852`). Fresh automatic workflows for docs-only current PR head `c0b089e3c18aaa17cd703ffee4a587a522f90af5` are queued/pending; await their result before treating required checks as exact-head complete. |
| PostgreSQL 16 | On source SHA `3b1f257606c35f478740d52113c79b8e377ee931`, Event Core acceptance passed on Node 24 and Node 26 in Source Tree CI (`52115547881`; jobs `161148531111`, `161148531211`). Node 22 acceptance was still running with Chromium installed and `RUN_CHROMIUM_ACCEPTANCE=1`; focused Event Core/PostgreSQL/Local Admin acceptance workflow `52115547797` was also still running. No Node 22 or Chromium pass is claimed. New automatic workflows for current PR head `c0b089e3c18aaa17cd703ffee4a587a522f90af5` are pending/in progress. |
| Local Admin PostgreSQL / broad regression | On source SHA `3b1f257606c35f478740d52113c79b8e377ee931`, Local Admin PostgreSQL acceptance and Source Tree unit/regression/build jobs failed. Logs show inherited finance/deal/marketing/loader contracts and broader Event Core suites outside the active Buyer Matching slice; the focused Buyer Matching route allowlist contract passed. Preserve these failures; do not weaken, skip or relabel them as passes. Fresh current-PR-head workflows are pending/in progress. |
| Buyer Matching browser journey | Added an authenticated Chromium scenario to the guarded Event Core PostgreSQL harness: creates a purchase lead and eligible catalogue fixture, opens the matching tab through the supported CRM deep link, submits buyer requirements, verifies explainable external-availability/source/timestamp copy, adds the property, and asserts persisted shortlist state. It is not accepted until the current-head Chromium log prints the explicit scenario PASS line. |
| Owner decisions | D-11 is CLOSED / APPROVED. Buyer Matching GET authorization is CLOSED / APPROVED: agent `lead.read.assigned`, manager `lead.read.agency`; route contracts passed on this exact head. Shortlist predecessor-state transition graph and append-only feedback history remain unapproved and are not invented. |
| Safety / merge | No Actions dispatch/rerun, check-run metadata query, production/shared DB, production migration, deployment or real-client data. Keep PR #241 Draft and unmerged until the current PR head has completed applicable focused Node/PostgreSQL/Chromium evidence and required-check disposition is reviewed. |
| Next action | Read the in-progress current-head Node 22 Event Core PostgreSQL/Chromium and focused acceptance results. Fix only an evidenced failure inside MVP-04; otherwise update this checkpoint with final exact-head evidence, then reassess PR readiness without masking broad legacy failures. |

### MVP-04 browser acceptance blocker — authentication-to-CRM bootstrap

| Field | Current record |
|---|---|
| Evidence | On source head `3bf222cbc433a7d7633ebafbcc443bd5bacc01f1`, focused Event Core PostgreSQL 16 acceptance passed on Node 24 and 26 (`52116047538`, jobs `161149864994` and `161149865074`). Node 22 PostgreSQL job reached the Chromium path but failed; focused acceptance run `52116047541` failed at the same browser step. |
| Root cause | Browser log: `locator.waitFor: Timeout` waiting for `[data-crm-refresh]:not([disabled])` in `assertBuyerMatchingBrowser()`. Static trace showed `app.js` starts `loadCrmWorkspace()` only on `keyos:authenticated`, while `auth-ui.js` successfully showed the authenticated panel but never dispatched that event. This left CRM workspace bootstrap unstarted and the refresh control disabled. |
| Correction | Source commit `e444cec0b194ba9e2350d35615837b74554d8814` dispatches `keyos:authenticated` from the shared `showAuthenticated()` path, covering both password login and cookie-based session restoration. Contract test commit `45aab02b9212aeb57108ac5d4d47eef64b39d97e` asserts both dispatch and the CRM listener. |
| Current PR state | PR #241 OPEN / DRAFT; head `45aab02b9212aeb57108ac5d4d47eef64b39d97e`; base `932f7ec6904b72190ccaf3aa123b8f8f7de5ec35`. Automatic workflows for this new head have not yet appeared in the workflow-run listing. |
| Next action | Wait for automatic exact-head focused auth UI + Chromium/PostgreSQL workflows. Require the browser log to print `PASS: Chromium agent buyer requirements → explainable external-availability suggestion → persisted shortlist`; also confirm Node 22 Event Core PostgreSQL pass. Do not mark the journey accepted or merge until those exact-head results exist. Preserve broad inherited Local Admin/Source Tree failures. |


### MVP-04 merge and MVP-05 activation — 2026-12-27

| Field | Current record |
|---|---|
| MVP-04 disposition | DONE_SOURCE / FOCUSED L0–L2 PASS. PR #241 squash-merged into `main` at `f3e8090da03be7ec255e8303bdf4d5880facde9d`. |
| Proven workflow | Agent purchase requirements → explainable Buyer Matching suggestion with external availability/source/check time → persisted shortlist. Exact tested source head `04e70b52027d3e782c6b63aa3f6da7913d3166a4`; focused checks passed on its documentation-only descendants. PostgreSQL 16 disposable acceptance and Chromium journey passed; Event Core PostgreSQL acceptance passed on Node 22/24/26. |
| Additional guardrails | Agent/manager named read actions and independent resource scope passed; SQL/JS parity and ranking-before-LIMIT passed; held-showing requirement fails closed when showing-property evidence is unavailable. External availability remains an observation, never a reservation guarantee. |
| Not claimed | Full legacy regression, production readiness, showing/feedback lifecycle, complete shortlist predecessor-state graph, append-only feedback history, production migration or deployment. Broad inherited legacy suites remain failed and visible. |
| Active item | MVP-05 — Core CRM integration and manager operations. |
| Selected vertical | Contact identity convergence (Issue #33) is COMPLETE: PR #252 merged and post-merge `main` verification passed. |
| Current-main evidence | Provider ingress and manager manual intake now share transactional contact-point intake. Phone/email matches create provisional contacts and durable review cases; no silent attachment. Contact points carry `ru-v1` / `email-v1`; canonical identity projections resolve alias groups. Manager-only review/merge/unmerge routes enforce `contact.identity.review.agency`; generic contact list `GET /api/crm/contacts` remains 404 and no general contacts workspace is claimed. |
| Owner-approved invariants | Issue #33: any normalized phone/email match creates a manual-review candidate; no silent attachment, automatic merge or deletion; phone→A plus email→B preserves both candidates for review; shared family identifiers must be representable. |
| Owner decision — normalization (APPROVED 2026-12-27) | `ru-v1`: retain ASCII digits only; when exactly 11 digits begin with `7` or `8`, remove the first digit; otherwise retain digits unchanged. `email-v1`: trim surrounding whitespace and lowercase. These are versioned match-key transforms only, not contact validity checks or proof of identity. No international aliases, extensions or provider-specific equivalence. Store the normalization version with each contact point; future changes require an explicit re-normalization plan. |
| Owner decision — collision review access (APPROVED 2026-12-27) | Review queue and resolution entry points are manager-only, enforced server-side by `contact.identity.review.agency`; agents cannot enumerate review cases or candidate contacts. Within the protected review workflow, the manager may see full phone/email only for contacts participating in that specific collision. Raw contact values are excluded from audit metadata, logs, traces and generic review summaries. Retention/deletion/legal-erasure duration remains deferred; this decision does not set a retention period. |
| Owner decision — merge/unmerge semantics (APPROVED 2026-12-27) | Manager explicitly selects the survivor from contacts in the specific review case; the other contact becomes its alias. Merge is non-destructive: preserve all contact rows, leads, interactions, tasks, deals, attribution values and original FKs; no physical deletion, record reassignment or field overwrite. Resolve canonical identity through the alias relationship. Unmerge compensates only the exact alias relationship from the referenced merge; preserve rows/relationships, retain new records written to survivor there, keep original records linked to their original contacts, and append immutable merge-history + audit events without erasing the original merge event. Both commands are manager-only (`contact.identity.review.agency`), transactional and idempotent. Audit/history excludes raw phone/email/name values. |
| Current-main source reconciliation (2026-12-27) | PR #252 is merged on main. Provider ingress and manager manual intake both call `prepareContactIdentityIntake` and `createContactIdentityReviewCase` within their write transactions. Active lead/contact, relations, global-search and record-scope readers use canonical root/point projections. Managers cannot access contact PII through generic search/record routes; full phone/email is visible only in the protected review case for participating contacts. Generic contacts list/detail workspace remains outside Issue #33 scope. |
| Migration / donor incompatibility | Current main manifest is 001–028: 026 lead lifecycle, 027 employee temporary-password first login, 028 contact identity review. PR #219 remains a stale 996-commit donor with its conflicting migration 026; it is excluded and must not be transplanted. Legacy unique contact indexes remain registered and are not retired by PR #252. |
| Candidate evidence disposition | PR #252 MERGED into `main` at `7b9fbbbf31a71d86e5ca27f51e419d341eac7c0c`; tested application/test head `3c4ac921a63b717bb62b0ca9497ab73434039222`. Exact-head Event Core unit/contracts, disposable PostgreSQL 16 acceptance on Node 22/24/26, Local Admin BFF/UI, lead-record route/BFF/UI, first CRM cycle and Chromium manager collision-review → survivor merge → original-FK preservation → compensating unmerge → reopened-case + PII-free audit all PASS. Contact-identity-specific tests pass. Broad Source Tree and Local Admin PostgreSQL suites remain red on unrelated inherited auth-session, object-capability, finance/deal/marketing, calendar/attachment and legacy UI contracts; no tests were weakened. Issue #33 CLOSED as completed. Retention/deletion/legal-erasure duration remains deferred. |
| Implementation boundary | Contact identity convergence is integrated into main. Legacy unique indexes remain in place. The merged slice used synthetic data and disposable PostgreSQL 16 only; no production/shared DB migration, real-client data, deployment or index retirement occurred or is authorized. Any real-data cutover requires separate approval. |
| Next action | PR #252 is already MERGED. Verified PR head `e5e60de05d134ffc5466dbb809386c00f77cb501`, merge commit `7b9fbbbf31a71d86e5ca27f51e419d341eac7c0c`, and closed Issue #33. Focused Event Core + disposable PostgreSQL 16 + Chromium acceptance passed on tested application/test head `3c4ac921a63b717bb62b0ca9497ab73434039222`; broad regression remains red as recorded above. Do not repeat merge. The manager activity-read contract was subsequently approved under D-09A; implementation and acceptance are recorded in the current §3B action. |

### MVP-04 exact-head buyer workflow acceptance — 2026-12-27

| Field | Current record |
|---|---|
| Candidate | PR #241 OPEN / DRAFT; tested application/test head `3af99239e7152e00aff6367630d4c10400ba9269`; latest PR head before this checkpoint is documentation-only descendant `a43666bf194a803b668e77026b7c021f7fc9f496`; base `932f7ec6904b72190ccaf3aa123b8f8f7de5ec35`; 64 commits ahead / 0 behind; 19 changed paths. |
| Authentication-to-CRM defects | Chromium exposed missing `keyos:authenticated` dispatch and a still-hidden `.app-shell`. Corrected in `e444cec0b194ba9e2350d35615837b74554d8814` and `1ad1a0fc946dd46f1aa6a821ccd6bac97c385214`; `auth-ui-contract.test.mjs` asserts event dispatch/listener wiring and shell visibility. Focused Local Admin auth proxy/UI passes on the current docs descendant (run `52118531298`, 24/24). |
| Buyer Matching test corrections | The first broad run revealed two test-only defects in the active slice. Commit `ed1dfb63f7bc31b18629aa091020a90ec41a4277` changes the whitespace-only city fixture from literal backslash sequences to actual tab/newline characters. Commits `d326bd9fd9cbe11dba63f30709ce68e7eb80b4c8` and `3af99239e7152e00aff6367630d4c10400ba9269` make the held-showing test normalize SQL whitespace, select the evidence query after the schema probe, and verify lead/property bindings and all required predicates. Both tests PASS on Node 22/24/26. No behavior or acceptance criteria were weakened. |
| Exact-head focused checks | SUCCESS on tested application/test head `3af99239e7152e00aff6367630d4c10400ba9269`, and the latest docs-only descendant `a43666bf194a803b668e77026b7c021f7fc9f496`: Local Admin auth proxy/UI (24/24; runs `52118293102`, `52118531298`); lead-record URL/BFF/UI and Event Core scoped-read/Buyer Matching authorization (runs `52118293113`, `52118531284`). |
| PostgreSQL / browser | SUCCESS: focused Event Core, disposable PostgreSQL 16 and Local Admin acceptance on current docs descendant (run `52118531257`, job `161158028476`); log explicitly records `PASS: Chromium agent buyer requirements → explainable external-availability suggestion → persisted shortlist` and `PostgreSQL acceptance: PASS`. Source Tree Event Core PostgreSQL 16 acceptance passed on Node 22/24/26 (run `52118531281`, jobs `161158042727`, `161158043151`, `161158043132`). Opaque session resolver PostgreSQL tests and native Argon2id runtime passed on Node 22/24/26. |
| Broad regression | Source Tree CI remains FAILED on the current docs descendant. Local Admin unit/contract suite: 103/156 pass, 51 fail. Event Core regression suite: 739/833 pass, 94 fail. Event Core server unit/contract suite: 753/845 pass, 92 fail. Local Admin PostgreSQL acceptance fails across Node 22/24/26. Remaining failures are in broad finance/deal/marketing/loader, record-page, workflow, calendar/showing/attachment/feedback and legacy contracts; the Buyer Matching whitespace and held-showing tests now pass. Other matching-adjacent failures belong to deferred showing/feedback or catalogue search scope. Do not hide, skip or weaken these failures. |
| Owner decisions / deferred policy | D-11 CLOSED / APPROVED. Buyer Matching GET authorization CLOSED / APPROVED: agent `lead.read.assigned`, manager `lead.read.agency`; repository lead scope remains independently enforced. Shortlist predecessor-state graph and append-only feedback history remain unapproved and are not invented. The current vertical slice proves requirements → explainable match → persisted shortlist; it does not claim showing/feedback lifecycle acceptance. |
| Merge readiness | Product-slice L0–L2 and Chromium acceptance are proven. Repository rulesets listing is empty; branch-protection endpoint is inaccessible to this integration (403), so exact required-check policy is not independently readable. No review submissions or inline review threads are present; GitHub reports the PR mergeable. Do not bypass protections. Use the normal Ready/merge path only if the host accepts it; if blocked by a required check, keep PR OPEN and record the exact blocker. |
| Safety | No manual Actions dispatch/rerun, prohibited check-run metadata query, production/shared DB, production migration, deployment or real-client data. |
| Next action | MVP-04 is complete at the focused acceptance boundary. Activate MVP-05 from current main: inspect only existing contact, interaction, task and lead assignment/handoff source/runtime wiring and focused tests; select the smallest missing end-to-end manager/agent workflow, then implement and verify it on disposable PostgreSQL + browser. Preserve inherited broad failures and do not activate calendar, deal, finance or marketing scope without a demonstrated dependency. |

### MVP-06 rate-limit cleanup scheduler — post-merge evidence — 2026-12-27

| Field | Current record |
|---|---|
| Implementation | PR #316 MERGED into `main` at `28d0817d2584187cbddd2883aa570976ec9f747c`; reviewed PR head `2f1b3b07b7cde10439142c5c62f50a5803d479a4`. Event Core owns bounded login-rate-limit bucket cleanup: immediate run after listen, then hourly; overlapping runs are skipped; failures are sanitized and retried on the next interval; timer is unreferenced and stopped on shutdown. |
| Focused evidence | On the post-merge main SHA, all four scheduler unit tests pass on Node 22, 24 and 26. Event Core PostgreSQL 16 acceptance passes on Node 22, 24 and 26. Opaque session resolver PostgreSQL tests and native Argon2id runtime pass on all three versions. |
| Broad regression baseline | Source Tree run `52167114033` on the pre-merge PR candidate and post-merge main run `52167594411` both have the same failing test-name set in the source unit/contract jobs for Node 22, 24 and 26; no new failing test names were observed. Local Admin PostgreSQL failure markers are identical on Node 22/24/26 between those runs. The broad suites remain red; this is evidence of no observed regression from PR #316, not a clean full regression pass. |
| Failure scope | The broad failures include deferred Tochka statement-registry/import contracts and Local Admin finance, marketing and showing UI contracts. PR #316 changes only the Event Core rate-limit scheduler/server composition, its focused tests and the rate-limiter design document; it does not touch those failing domains. Do not repair or suppress deferred finance/marketing/showing tests under this scheduler item. Keep these failures visible as existing broad-regression blockers until their domains are explicitly activated and prioritized. |
| Disposition | Rate-limit cleanup scheduler is COMPLETE at focused L0–L2 acceptance. Broad L3 regression remains FAILED / NOT ACCEPTED. No production thresholds, HMAC secret, proxy topology, monitoring ownership, production migration or deployment is approved by this merge. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |
| Next action | Resume the single active MVP-06 L3 security/privacy boundary work order. Keep TASK-FIELD-01 open for owner decision; do not change `task.title` visibility. Do not repeat scheduler tests absent a scheduler-related change or regression. |


# Current operational snapshot — 2026-12-28

> Startup context only. Read this snapshot and the single active Release Control item; consult historical evidence only when the active task requires it.

- **Product:** first-agency KEY OS, target 10 agents; `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.
- **Authority:** this file is the sole work queue and release-status authority. `docs/PROJECT_STATE.md` is navigation/product context only.
- **Application/source-test/workflow baseline:** `17eb0f7e33686574dbabd9f74d64afae8904910b` (PR #407 merge; includes the latest recovery-harness test and CI workflow changes). At comparison time, live `main` was `3141cee6bef035c4a8ca081002ba0e346d90a299`; the baseline-to-main comparison showed 30 commits ahead, 0 behind, with documentation-only file changes. This correction is committed as `a7af124e32f061db4017c17cdf99e861b5e587c8`. The former `3fc536d787e9af3e1447a3760850f9d57e50469f` snapshot baseline was stale: 46 commits before `17eb0f7` include test-harness and workflow changes, so it must not be used as the current source/test baseline.
- **Engineering-context simplification — 2026-12-28:** PR #404 and subsequent documentation-only main updates reduced startup routing and removed duplicate/contradictory process policy. `AGENTS.md` + this snapshot are the entry point; Engineering Guide is the sole execution procedure; specialist feedback-loop material is now tooling-only (174 → 65 lines); skills remain optional; donor-first development is selective and gap-driven under the Engineering Guide, with KOS contracts authoritative and no wholesale donor merges; serial-first policy is consistent across RC, Guide and feedback-loop reference. No runtime source, tests or release gates were changed. Do not repeat a repository-wide documentation sweep without a concrete conflict.
- **Active workstream:** `MVP-06 — MVP regression and pilot readiness`, using owner-approved incremental CI debt management. Maintain the known-failure baseline; do not block unrelated approved MVP work on exhaustive historical inventory. For each change, run impact-selected checks, isolate only new failures, fix confirmed MVP regressions, and revisit unchanged debt at relevant integration/release gates. Broad L3 regression and operational/recovery gates remain open.
- **Privacy decisions:** TASK-FIELD-01 and FIELD-05 are implemented/recorded in main. Agent task projections hide free-text `task.title` while preserving D-07 row scope. Developer phone/email remain visible only as shared business contacts in the existing catalogue scope; global-search matching by those fields is prohibited. Audit/replay/history retention and access remain unresolved.
- **Property availability:** D-11 is CLOSED. `external_availability` is an external observation only; show source and check time; never imply reservation or introduce an internal lifecycle.
- **Current release blockers:** broad inherited Source Tree/Local Admin failures remain visible; staging and live pilot remain BLOCKED. The live egress/network verification needs a disposable environment, but any Railway/paid-resource test requires separate explicit owner cost approval. No resource or billable action is authorized by this snapshot.
- **Recovery runbook:** `docs/infrastructure/DISASTER_RECOVERY_RUNBOOK_V1.md` has been reconciled to accepted first-slice auth/CRM scope, PR #366 trusted-edge/Caddy evidence and the single disposable PR #407 logical backup/restore test (merge `17eb0f7e33686574dbabd9f74d64afae8904910b`; exact-head run `52340433138`; post-merge run `52340971629`). It remains `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`; independent backup, WAL/PITR, provider recovery, failover and approved RPO/RTO do not exist.
- **Next action:** continue MVP-06 with impact-selected checks and incremental failure triage. Do not spend the critical path completing an exhaustive historical failure inventory. Investigate only newly observed failures or known failures newly relevant to changed code/active MVP gates; keep unchanged unrelated failures in the baseline ledger. Broad regression remains required at integration/release gates. Continue non-billable recovery-readiness work; keep the paid network test blocked and do not create infrastructure, deployment or production access.
- **Superseded PR disposition:** #365 closed after its unique runbook improvements were ported and reconciled with newer PR #370 evidence; #368 closed after its PR #366 evidence was recorded here; #371 closed because current main already uses the stronger `.crm-header`-scoped logout selector. No unique accepted implementation was discarded; no branches were deleted.
- **Safety:** no production/shared DB, real client data, paid resources, manual Actions reruns, deployment, branch deletion or history rewriting outside the explicit Release Control delegation.


---

# KEY OS — Release Control

**Control version:** 2026-12-28  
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

- The primary unit of delivery is one complete vertical user journey spanning the relevant UI → BFF/API → domain/Event Core → repository/database → audit/event trail → acceptance boundary.
- **Serial execution is the default.** Parallelize read-only retrieval/analysis when it reduces elapsed time. Parallel implementation or test execution is justified only when the runtime provides actual independent execution capacity, contracts are stable, file ownership is disjoint, and databases, fixtures, ports, services and filesystems are isolated. There is no minimum or target number of workstreams; one integrator remains accountable for the whole slice.
- Do not simulate parallelism by creating extra branches, PRs, workstreams or repeated test runs. One functional slice should remain one coherent candidate unless a genuinely independent boundary is proven.
- One integrator owns task selection, contract reconciliation, integration, evidence and Release Control updates. Do not claim independent agents unless separate execution capacity actually exists.
- Define file ownership and interface contracts before any justified parallel implementation. Never allow concurrent writers to modify the same files.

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

### 8. Execution enforcement — owner reaffirmed 2026-12-28

The owner reaffirmed that the engineering controls in §§1–6 are mandatory, not suggestions. Apply them without creating another plan or tracker:

1. **Preflight:** refresh live `main`; read the one active item; inspect overlapping open PRs and recent merges before any branch/PR action. Reuse an existing candidate where scope matches.
2. **Task packet:** define outcome, acceptance, contracts, file ownership, dependencies and L0/L1/L2 checks in the active work context; do not create a separate document.
3. **Execution:** serial by default. Parallelize only when actual independent execution capacity, stable contracts, disjoint file ownership and isolated resources are demonstrated; no lane-count target exists. One integrator owns the result.
4. **CI:** select checks by impact; start with run/job/step summaries; compare exact failure identities against the same workflow/job/runtime baseline; wait for required checks. Pending is not pass. Do not rerun unchanged failures or read full logs without a concrete unresolved question.
5. **Integration:** review the complete diff and exact head against current main; merge only under the standing delegated criteria above.
6. **Closeout:** record exact SHAs, checks, unresolved items and one next action here. Measure the next three completed slices; mark unavailable metrics unavailable. Adopt process changes only after repeatable before/after evidence shows improvement without loss of assurance.

The [Engineering Guide](../development/KEY_OS_ENGINEERING_GUIDE.md) is the single detailed execution procedure. This reaffirmation adds no separate task queue. It does not authorize Railway resources, paid actions, deployment, production access, manual Actions reruns, branch deletion or history rewriting.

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
| Item / state | MVP-06 L3 security/privacy boundary remains ACTIVE. PR #325 is MERGED into `main` at `297696da7ed0c0bba7672c9cbf741df2bd3bc09f`, from exact reviewed PR head `8fbcab87dfa756e2b1c3512ae1ab51dcad6e7f60`. Live `main` was verified at the same merge SHA. Source implementation is merged; it is not deployed. |
| Owner-approved topology | Browser → trusted HTTPS edge/reverse proxy → Local Admin BFF → private Event Core. The merge implements the Local Admin trust boundary and authenticated BFF-to-Event-Core client-address assertion without selecting a provider, public hostname, production CIDR, secret value or deployment. |
| Edge → BFF contract | Edge mode requires exact HTTPS `KEY_LOCAL_ADMIN_PUBLIC_ORIGIN`, explicit `KEY_LOCAL_ADMIN_TRUSTED_PROXY_CIDRS`, `KEY_EVENT_CORE_URL`, and `KEY_EVENT_CORE_ORIGIN` exactly equal to the public origin. Local Admin validates the request Host against that origin, validates the immediate TCP peer against the configured CIDR allowlist, and accepts exactly one canonical IP in `X-Forwarded-For`; duplicate, chained, malformed or untrusted-peer requests fail closed. CIDR ranges broader than IPv4 /24 or IPv6 /64 are rejected. The edge must strip client-supplied forwarding/identity headers before setting its own canonical value. |
| BFF → Event Core contract | Local Admin signs the trusted client IP for login, first-login password change, employee provisioning and temporary-password reissue using HMAC-SHA256 with request timestamp, method and path. Local Admin uses `KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET`; Event Core uses the same secret as `KEY_OS_BFF_CLIENT_IDENTITY_SECRET`. Event Core accepts signed identity only from its loopback BFF peer, validates timestamp window, method/path binding and signature with timing-safe comparison, and rejects partial/invalid metadata. When the BFF identity secret is configured, unsigned requests from non-loopback peers are rejected; unsigned loopback development requests retain socket-peer identity. Forwarding headers are not trusted. |
| Focused exact-head evidence | SUCCESS on `8fbcab87dfa756e2b1c3512ae1ab51dcad6e7f60`: Local Admin auth proxy/UI and edge-ingress integration tests; Event Core signed-identity verification including rejection of unsigned non-loopback peers; focused Event Core + disposable PostgreSQL 16 + Local Admin acceptance; Event Core PostgreSQL 16 acceptance on Node 22/24/26; opaque-session resolver PostgreSQL tests on Node 22/24/26; native Argon2id runtime on Node 22/24/26; lead-record URL/BFF/UI and scoped Event Core read-route contracts. |
| Broad regression truth | Source Tree unit/contract/build remains RED on Node 22/24/26. Compared with baseline run `52163439129`, the combined Source Tree failure-name sets on Node 22/24/26 each contain 132 names versus 139 at baseline: no new failing names; the same seven baseline failures cleared on all three versions. Local Admin PostgreSQL 16 acceptance has the identical 51 failing test names as baseline on Node 22/24/26. These are inherited broad CRM/finance/marketing/showing/legacy failures, not accepted as a full L3 regression pass. Preserve all assertions and failures. |
| Deployment boundary | No production secret, hostname, provider, TLS termination, proxy CIDR, private network, health/timeout/monitoring ownership or deployment is configured by this merge. Event Core BFF peer validation remains loopback-only; a separate-host/private-network deployment requires an explicitly approved peer-authentication contract before configuration is broadened. No production migration, deployment, production/shared DB or real-client data access. |
| Next action | Continue MVP-06 L3 operational/recovery gates. Owner decision 2026-12-28: Railway is approved only for isolated staging on synthetic data; no production provider selection, real data, production secrets, public production deployment or paid/billable resources. A Railway no-cost plan is not yet verified in the owner's account. **New ingress blocker:** Railway does not publish stable source CIDRs for its HTTP edge; the app-visible TCP peer is a changing proxy address. Its `X-Real-IP` header is overwritten by the edge, but the app receives no authenticated edge identity. This does not satisfy PR #325's explicit immediate-peer CIDR trust contract. Do not guess a range, trust `100.64.0.0/10`, trust `X-Real-IP` without an approved trust boundary, or weaken the guard. Static outbound IPs are outbound-only and Pro-tier, so they do not solve inbound trust. Keep staging deployment BLOCKED pending a fail-closed ingress design compatible with Railway or a provider with a verifiable trusted-peer contract. Continue only code/documentation preparation and synthetic local acceptance; test recovery only after isolated staging is actually established. The 10-agent pilot remains separately gated. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |

### MVP-06 owner decision — Railway synthetic-data staging — 2026-12-28

| Field | Current record |
|---|---|
| Decision | **APPROVED WITH RESTRICTIONS.** Use Railway only for an isolated, non-production staging environment containing synthetic data. This approval is limited to staging compatibility and workflow validation; it is not a general hosting-provider selection. |
| Cost boundary | No paid plan, paid resource, billable usage or subscription may be activated under this approval. If Railway requires payment or creates billable usage, stop and obtain separate explicit cost approval before proceeding. |
| Data boundary | No real client, employee, contact, lead, deal, financial, identity or other personal/confidential data. No production credentials, production secrets, production database, production DNS or public production exposure. Use staging-only secrets and synthetic fixtures. |
| Architecture boundary | Preserve the owner-approved browser → trusted HTTPS edge → Local Admin BFF → private Event Core topology. Any staging peer CIDRs, hostname/Origin, TLS, network policy and secret values must be staging-specific; do not copy them into production configuration. |
| Recovery boundary | Backup/restore/failover exercises are authorized only against disposable synthetic staging data, after the staging boundary is verified. This does not select an independent production backup provider or approve production recovery operations. |
| Remaining gates | Legal/data-flow review remains required before any personal data; production provider selection, production secrets/certificates, independent backup, operational ownership, production deployment and the 10-agent pilot remain unapproved. |

### MVP-06 Railway staging ingress compatibility finding — 2026-12-28

| Field | Current record |
|---|---|
| Railway public edge | Railway's public HTTP edge overwrites `X-Real-IP`, `X-Forwarded-For`, `X-Forwarded-Proto` and `X-Forwarded-Host`. Railway support confirms that the socket peer seen by the app is a proxy address with **no published stable source CIDR**; `100.64.0.0/10` is not a supported allowlist. Railway also confirms no app-visible signed edge header, mTLS edge identity or edge-only ingress marker. |
| Existing PR #325 contract | Local Admin requires an explicit immediate TCP-peer CIDR allowlist before consuming one canonical `X-Forwarded-For` value. Event Core accepts signed BFF client identity only from its loopback BFF peer. Railway's public ingress does not satisfy the first contract as implemented; splitting Local Admin and Event Core into separate Railway services also does not satisfy the loopback-only Event Core peer contract. |
| Misleading alternatives excluded | Railway Static Outbound IPs apply only to outbound traffic and are a Pro-plan feature; they cannot establish an inbound trusted-peer range. Railway private networking uses WireGuard and internal DNS, but the published contract does not provide a stable peer CIDR suitable for this application allowlist. Do not infer one from a runtime observation or use the shared `100.64.0.0/10` range. |
| Security disposition | **STAGING IMPLEMENTATION PATTERN APPROVED / DEPLOYMENT STILL BLOCKED.** Owner approved 2026-12-28: Cloudflare Quick Tunnel with exact email allowlist + one-time PIN → Caddy header normalization → Local Admin BFF → loopback Event Core, all app processes in one Railway service/container. Approval is for code preparation and synthetic-data staging only; no resource creation, deployment, paid usage or real data is authorized by this decision. Preserve PR #325 fail-closed checks. |
| Candidate no-cost pattern | **Code implementation merged** in PRs #337 and #338: Cloudflare Quick Tunnel → Caddy header normalizer → Local Admin BFF → loopback Event Core, with all processes in one staging container. The Caddyfile, staging Dockerfile and fail-closed launcher are present in `main`; CI validates Caddy syntax, builds the image and exercises header normalization. No Railway service, tunnel, public domain, volume or deployment exists. Railway's public edge/domain must not expose the app directly. |
| Cloudflare constraints | Quick Tunnels require no Cloudflare account or domain, but create a temporary random `trycloudflare.com` hostname; anyone with the URL can reach it unless email allowlisting is enabled. `--allowed-mail` supports one-time email PINs and requires `cloudflared` 2026.9.2+. Quick Tunnels have no uptime guarantee, a 200 in-flight request limit and no SSE support. The launcher discovers the generated hostname before starting Local Admin/Event Core and binds all Origins exactly. Cloudflare Tunnel requires outbound TCP or UDP port 7844; no inbound port is required. CI verifies Caddy replaces forged/repeated inbound XFF with the supplied `CF-Connecting-IP`, strips alternate client-IP headers and rejects missing CF identity. This validates Caddy normalization, not an end-to-end provider-edge test; the trust assumption remains that only Cloudflare Quick Tunnel reaches loopback Caddy and Cloudflare overwrites client-supplied `CF-Connecting-IP`. |
| Railway public cost/resource constraints | Current public Free-plan documentation: $0, no card, $5 resource credit per month, up to 3 services at 1 vCPU / 0.5 GB RAM each; services sleep after 5–10 minutes without outbound traffic and stop when the $5 is exhausted. A persistent tunnel keeps outbound traffic active and therefore consumes the shared credit instead of allowing sleep. Trial is 30 days with a one-time $5 grant and 1 GB RAM; Limited Trial has restricted outbound ports, which may block Cloudflare's required 7844. Free-plan 0.5 GB RAM is tight for one container containing cloudflared, Caddy, Local Admin and Event Core: the CI Argon2id reference benchmark alone peaked around 308–312 MiB at concurrency 10, and that is not a production memory guarantee. Postgres would need its own service. No credit card, upgrade, billable overage or paid plan is approved. |
| Account-specific gate | The actual Railway workspace state (Free, Full Trial or Limited Trial), remaining credit, and whether outbound TCP/UDP 7844 is allowed are UNKNOWN. The Railway connector is not connected, so account-specific limits cannot be read. No resource/service has been created and no network probe has been run. |
| Next action | PR #337 MERGED at `8e0e07d19e5b33c94565a87d77dd7341dba24158`. PR #338 MERGED at `2f430c8010ba01b49228f0654b3162e674ef844e`; RC synchronization PR #339 MERGED at `8b88e5b68766a4b4ccd25cc74a5b5ca4f9605356` (current `main` verified at that SHA). The staging-only container/launcher pins Node 22.23.4, Caddy 2.11.8 and cloudflared 2026.9.2; enforces exact email allowlist and Quick Tunnel origin; validates exact Origin, matching >=32-byte BFF secrets, complete Event Core runtime policy, synthetic-only Railway-private PostgreSQL and rejects SSL disable; minimizes child-process environments; keeps Caddy/Local Admin/Event Core loopback-only; performs no migrations, employee bootstrap, seed writes or port exposure. Exact-head PR run `52176409808` and post-merge `main` run `52176745134` both PASS all staging-specific steps: Caddy binary validation, Docker image build, cloudflared `--allowed-mail` flag check, live Caddy header-normalization integration and six staging runtime/contract tests; Event Core PostgreSQL 16 acceptance PASS Node 22/24/26; Local Admin auth proxy/UI PASS; opaque session resolver and native Argon2id checks PASS. Both runs remain red only on existing broad gates: Source Tree 132 exact failing test signatures on Node 22/24/26 and Local Admin PostgreSQL 51 exact failing signatures on Node 22/24/26; post-merge signatures were compared to the PR-head run and are identical (zero new failures, zero cleared failures). These failures remain visible and unmodified; no baseline suppression. The selector-only Chromium acceptance correction (`[data-auth-logout]:visible`) fixed the Node 22 Event Core PostgreSQL acceptance without weakening assertions. Argon2id reference benchmark values remain unapproved for deployment; no defaults were introduced. **Next:** see the subsequent Railway account preflight record: account integration is connected and Trial/credit state is verified, but outbound TCP/UDP 7844 remains unverified and a non-resource probe path is unavailable. Do not create a Railway service/database/tunnel/domain/volume or deploy until account limits, outbound connectivity and no-billable boundary are verified. No resource, service, tunnel, domain or volume exists; no real data or production credentials used. |

Sources (Railway documentation and Railway support responses reviewed 2026-12-28):
- Public edge and request headers: https://docs.railway.com/networking/edge-networking and https://docs.railway.com/networking/public-networking/specs-and-limits#technical-specifications
- Private networking: https://docs.railway.com/networking/private-networking and https://docs.railway.com/networking/private-networking/how-it-works
- Static outbound IPs: https://docs.railway.com/networking/static-outbound-ips
- Free plan and limits: https://docs.railway.com/pricing/free-plan
- Railway support confirms no stable ingress CIDRs or authenticated edge identity: https://station.railway.com/questions/how-should-an-http-service-verify-railwa-6ba6f7aa and https://station.railway.com/questions/is-100.64-0-0-10-the-documented-source-r-c8648416

Ingress evaluation sources (public documentation reviewed 2026-12-27):
- Cloudflare Quick Tunnels (account/domain requirements, access, limits): https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/
- Cloudflare visitor-IP headers and origin trust requirements: https://developers.cloudflare.com/fundamentals/reference/http-headers/
- Cloudflare Tunnel connectivity / outbound port 7844: https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/troubleshoot-tunnels/connectivity-prechecks/
- Caddy reverse_proxy header overwrite/delete and XFF defaults: https://caddyserver.com/docs/caddyfile/directives/reverse_proxy
- Railway Free/Trial resource, cost and network limits: https://docs.railway.com/pricing/free-plan

### MVP-06 owner decision — protected Cloudflare Quick Tunnel staging ingress — 2026-12-28

| Field | Current record |
|---|---|
| Decision | **APPROVED WITH RESTRICTIONS.** Use Cloudflare Quick Tunnel with mandatory email one-time PIN protection, Caddy as the local header normalizer, Local Admin BFF and Event Core in one Railway service/container. This is the selected synthetic-staging ingress implementation pattern; it does not approve production hosting or deployment. |
| Access policy | Every tunnel start must include one or more exact `--allowed-mail` values. Wildcard email domains are prohibited. The exact email allowlist is supplied at runtime through a secret/configuration surface and must never be committed to Git or written to logs. Empty/missing allowlist is a hard startup failure. Email PIN protects browser access; it is not an application identity or substitute for KEY OS employee authentication. |
| Cloudflare behavior | Current Quick Tunnel docs (updated 2026-12-21) confirm `--allowed-mail` sends a one-time PIN, requires `cloudflared` >= 2026.9.2, and supports browser-only authentication. Quick Tunnel hostname is temporary and changes on restart; there is no uptime guarantee, the in-flight request limit is 200 and SSE is unsupported. |
| Header trust chain | Cloudflare supplies `CF-Connecting-IP`; Caddy must remove any client-supplied `X-Forwarded-For` and replace it with exactly one value from `CF-Connecting-IP`. Local Admin still validates its immediate TCP peer as loopback Caddy and then applies PR #325's existing canonical single-IP parser. Missing, duplicate, malformed or chained values must fail closed. Never accept a client-provided XFF as source of truth. |
| Process/network topology | `cloudflared` → Caddy (loopback listener) → Local Admin (loopback only) → Event Core (loopback only). All four processes must share one isolated Railway service/container for this initial pattern so Local Admin's trusted peer and Event Core's signed BFF peer remain loopback. Railway's public domain must not expose the app directly; only the protected Quick Tunnel URL is an entry point. |
| Dynamic origin | Since Quick Tunnel hostname changes on each start, launcher must obtain the generated HTTPS origin before starting Local Admin and Event Core, then set `KEY_LOCAL_ADMIN_PUBLIC_ORIGIN`, `KEY_EVENT_CORE_ORIGIN` and Event Core allowed-origin configuration to the same exact origin. Do not use wildcard origins or stale hostnames. |
| Scope and cost | Synthetic data only. No Railway service, tunnel, domain, volume, project, database, paid resource or billable usage has been created/authorized by this decision. No account-specific plan/credit/port check has yet been performed. Do not activate a paid plan, payment method, paid resource or overage. |
| Implementation gate | **Source implementation and focused CI checks complete** in PRs #337/#338; broad baseline failures remain unchanged. Before any Railway deployment, confirm current canonical runtime readiness, exact allowed email address(es), Railway workspace tier/credit and outbound TCP/UDP 7844, and verify the no-billable cost hard stop. The Railway account integration must be connected or the owner must explicitly authorize the non-resource egress probe. If any condition fails or requires paid usage, stop without creating resources. |

Sources reviewed 2026-12-28:
- Cloudflare Quick Tunnel email PIN, `--allowed-mail`, version and limitations: https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/
- Cloudflare's protected Quick Tunnel security flow and local allowlist enforcement: https://blog.cloudflare.com/protected-quick-tunnels/
- Railway ingress incompatibility and Free/Trial limits: see the preceding Railway staging ingress compatibility record.

### MVP-06 Argon2id reference benchmark — PR #328

| Field | Current record |
|---|---|
| Item / state | PR #328 MERGED into `main` at `9bab584e5ca9d4abba9c63d0476e6cba3ffe47c8`, from reviewed PR head `0a26b7522f4e07ae8a6cd75e1faf9fe437db28d4`. Live `main` was verified at the same merge SHA. The harness is reference tooling only; no parameter is approved for deployment. |
| Candidate measured | `memoryCostKiB=65536` (64 MiB), `timeCost=3`, `parallelism=2`, `hashLength=32`, `saltLength=16`. These values are copied from the current first-slice runtime-config fixture and remain unapproved for deployment. |
| Runner / exact evidence | GitHub-hosted Ubuntu 22.04, x64, kernel `6.8.0-1077-azure`, Node 22.23.4 / 24.24.0 / 26.15.0. Benchmark output run `52171310227` on source benchmark head `25d142280860cbc4f8948e8db6330077cbf047d7`; final PR head run `52171443472` also completed SUCCESS on all three versions after the RC-only update. Eight sequential samples after two warmups; three batches at concurrency 1/2/4/8/10. Synthetic password and generated PHC only. |
| Node 22.23.4 | Hash p50/p95: 72.70 / 93.36 ms. Verify p50/p95: 71.35 / 76.91 ms. Concurrent verify batch p50 at concurrency 1/2/4/8/10: 71.05 / 102.25 / 244.18 / 495.58 / 636.74 ms; throughput: 14.07 / 19.56 / 16.38 / 16.14 / 15.71 ops/s. Peak RSS: 312 MiB. |
| Node 24.24.0 | Hash p50/p95: 80.98 / 97.05 ms. Verify p50/p95: 79.98 / 86.56 ms. Concurrent verify batch p50 at concurrency 1/2/4/8/10: 80.82 / 112.61 / 221.91 / 434.07 / 541.63 ms; throughput: 12.37 / 17.76 / 18.03 / 18.43 / 18.46 ops/s. Peak RSS: 308 MiB. |
| Node 26.15.0 | Hash p50/p95: 82.78 / 96.54 ms. Verify p50/p95: 80.32 / 84.94 ms. Concurrent verify batch p50 at concurrency 1/2/4/8/10: 80.98 / 119.11 / 239.38 / 470.27 / 589.24 ms; throughput: 12.35 / 16.79 / 16.71 / 17.01 / 16.97 ops/s. Peak RSS: 311.8 MiB. |
| Interpretation | On these shared CI runners, throughput plateaus around 16–19 ops/s as concurrency rises, while batch latency rises sharply at 8–10. This is a runner-specific reference observation only; small sample count, shared runner variability, unknown deployment CPU/memory limits and absent target-image testing prevent production conclusions. Peak RSS is not a production memory-sizing guarantee. |
| Next action | Keep all Argon2id values UNAPPROVED. Once hosting image, architecture, CPU/memory limits and service topology are owner-selected, repeat benchmark on that target/staging environment with representative concurrent login load, then obtain explicit owner approval. Do not change runtime defaults or production secrets/configuration based on CI-runner numbers. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |

### MVP-06 PR #316 operational-gate reconciliation — 2026-12-27

| Field | Current record |
|---|---|
| Current main | PR #316 is MERGED at `28d0817d2584187cbddd2883aa570976ec9f747c`. PR #323 subsequently merged the owner-approved BFF topology decision; current live `main` is `3d332b743ad3555e30082db9c03251e291c4b140` (2026-12-27). |
| Implemented gate | Event Core now owns bounded login-rate-limit cleanup: one immediate pass after listen, then every 60 minutes; overlapping runs are suppressed; errors are logged without database details; the unreferenced timer is stopped during shutdown. The existing configured prune batch size and PostgreSQL `FOR UPDATE SKIP LOCKED` behavior remain in force. |
| Focused evidence | The rate-limiter design record identifies scheduler unit tests and Event Core PostgreSQL 16 acceptance as passing on exact PR #316 head `8462a043f1b1ec2434c81eedf6c483fb19d5e1fd`, with Node 22.23.4/24/26 coverage; native Argon2id and opaque-session PostgreSQL checks also passed on those runtimes. This is focused evidence, not broad regression acceptance. |
| Broad regression | Exact test-level comparison is COMPLETE. PR #309 baseline run `52165894521` (tested head `e548f348a7ceff3b68db2b0d9770b56c9f505cf8`) versus PR #316 head run `52167114033` (head `8462a043f1b1ec2434c81eedf6c483fb19d5e1fd`): all 132 failed test identities are identical — 51 Local Admin unit/contract failures and 81 Event Core server unit/contract failures; zero new or resolved identities. Local Admin suite: 175 tests, 122 pass, 51 fail, 2 skipped on both. Event Core suite: baseline 896/815/81; PR #316 900/819/81; the four added scheduler tests pass (Node 22 job `161313364193`, test IDs 715–718). Intervening PR #313/#314 changes were documentation-only. **Classification: all 132 failures PRE-EXISTING; PR #316 introduced zero broad-suite regressions.** The Local Admin PostgreSQL job (`161313364049`) stops at step 1/6 (`npm test`) because the same 51 Local Admin unit tests fail; `run-postgres-acceptance.sh` is `set -eu`, so migration and PostgreSQL integration stages are never reached. Therefore this job is NOT evidence of a PostgreSQL acceptance failure; DB acceptance remains NOT_RUN for this run. Event Core failures span deferred attachment/scanning, calendar/showing, catalogue, marketing, custom-object/page-layout, feedback, workflow/outbox, booking/deal-document and Tochka finance contracts. Logs include tests referencing absent deferred migrations `057_calendar_event_properties.sql`, `058_crm_attachment_scanning_state.sql` and `074_calendar_event_command_idempotency.sql`, plus fixture/query-contract mismatches. Preserve all assertions; do not pull deferred features into MVP-06 merely to make broad CI green. Do not rerun unchanged workflows without a new code SHA or concrete transient-failure evidence. |
| Remaining operational gates | Cleanup scheduling is source-implemented and focused-tested. Production HMAC secret provisioning/rotation, production rate-limit thresholds, target-topology trusted-client-key derivation, monitoring/alerting, and operational ownership remain unapproved / NOT_RUN. |
| Next action | The topology choice is CLOSED by owner approval in PR #323: browser → trusted HTTPS edge → Local Admin BFF → private Event Core. Current-main source review confirms implementation is still loopback-only: Local Admin accepts only loopback Host/peer; the BFF requires a loopback Event Core upstream and forwards only Origin/cookie/CSRF; Event Core derives the login client key from the direct TCP peer and ignores forwarding headers. Do not weaken these guards. Before implementing the approved chain, obtain the remaining non-inferable inputs: edge provider and exact peer CIDRs, public hostname/HTTPS Origin, private BFF↔Event Core network boundary, and owner selection of BFF↔Event Core authentication (request-bound signature or mTLS), plus health/timeout/monitoring ownership. No client-address header may be trusted before immediate-peer validation and authenticated BFF propagation are implemented with negative tests. |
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

The owner-directed repository-wide inventory was previously active. The owner amendment on 2026-12-25 moved product work to Main-first development. The owner-requested G419 documentation context-load reduction is now completed by the documentation simplification merged in PR #404; it is historical evidence, not an active task. The older inventory checkpoint must not be resumed merely because its detailed continuation table remains in historical evidence.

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
- **FIELD-05 — OWNER APPROVED (2026-12-28):** developer phone/email remain visible in the existing catalogue detail projection to all active agents and managers as shared business contacts; they must not be used as global-search match predicates for any role. Name, legal name, website and description remain searchable. Global search stays source-only/not mounted; no route activation is authorized. PR #399 contains the source-only predicate hardening and regression test.
- **Free-text source finding:** active task list/detail returns `task.description` to agents under assignee OR current-lead-owner scope; the current UI does not render this field. Manager principals are rejected by the task repository. The active interaction POST accepts notes but returns only interaction/task IDs; no interaction GET route exists. Generic record and global-search repositories are not mounted by the current runtime.
- **Response-contract pass completed (source-only):** all 17 authenticated-workspace callers now have a consumed-response-field crosswalk in the existing route matrix. The BFF passes upstream JSON bodies through without field filtering; Event Core projections are the browser data boundary. The matrix records exact source SHAs and distinguishes fields consumed by UI from fields merely transferred.
- **Request-contract pass completed (source-only):** current UI mutation bodies are reconciled against Event Core route allowlists and repository normalizers for manual lead, interaction, assignment, task status, Buyer Matching, shortlist and all three catalogue kinds. The BFF validates JSON-object shape and size; Event Core remains authoritative for field names, types, enums, IDs, versions and state. No source-level UI/server payload mismatch was found in the inspected callers. Negative acceptance remains NOT_RUN.
- **RC-0.3 positive/negative acceptance crosswalk completed (source-only):** all 17 authenticated-workspace callers are mapped to positive behavior, negative role/record/parent/assignee/action/field/state cases, existing test sources and explicit authored-not-run gaps in `KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` §RC-0.3. No test or runtime acceptance is claimed.
- **Historical PR #209 candidate (as assessed 2026-12-14):** it proposed lead-read gates, task/Buyer Matching/catalogue response minimization and an Event Core-only contact gate. Its live status and current disposition are superseded by the 2026-12-27 revalidation below: PR #209 is CLOSED / UNMERGED, its lead list/detail gate is already in main, and its contact action name does not match the distinct D-05 contact visibility key. The remaining projection changes are donor evidence only; do not merge or cherry-pick its stale branch.

**Not closed:** FIELD-04 manager contact-detail decision; allowed content/retention rules for catalogue descriptions, requirement notes and interaction notes; dormant global-search response minimization before any future mounting; exhaustive negative acceptance. FIELD-05 developer contact visibility/searchability is owner-approved as recorded above; its source-only regression candidate is PR #399. Catalogue actor IDs are covered by the #209 candidate. Existing tests remain AUTHORED_NOT_RUN.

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



### MVP-06 protected staging launcher — post-merge CI reconciliation — 2026-12-28

| Field | Current record |
|---|---|
| Merged implementation | PR #337 and PR #338 are merged. PR #338 merge commit: `2f430c8010ba01b49228f0654b3162e674ef844e`. The staging launcher is source-prepared only; this does not mean Railway staging is deployed or operational. |
| Post-merge run | Main workflow run `52176745134` completed. The Node 22 Source Tree job `161344457901` confirms staging-specific gates PASS: Caddyfile validation, protected synthetic staging container build, pinned cloudflared email-allowlist flag, live Caddy header-normalization integration, and normalized source-tree integrity. The same job then fails in the broad Local Admin and Event Core unit/contract suites. Event Core PostgreSQL 16 acceptance passes on Node 22/24/26; native Argon2id and opaque-session resolver checks pass on Node 22/24/26. Local Admin PostgreSQL acceptance jobs remain failed on Node 22/24/26. |
| Exact broad baseline comparison | Compared failed-test identities from post-merge run `52176745134` against the documented pre-existing baseline run `52165894521`. Node 22 Source Tree: exactly 132 failing test identities in both runs; set equality confirmed, zero new and zero resolved identities. Local Admin PostgreSQL acceptance: exactly 51 failing test identities in both runs; set equality confirmed, zero new and zero resolved identities. This independently confirms the previously recorded broad failures remain unchanged for the compared Node 22 jobs; it is not a green broad L3 result. |
| Failure interpretation | The post-merge red status is caused by the same already-recorded broad-suite failure set, not by a newly observed failing test identity in the compared Node 22 jobs. Do not describe the Local Admin PostgreSQL job as proof of new PostgreSQL defects: its fail-closed runner exits when the inherited unit/contract gate fails, before downstream acceptance stages. Preserve all failures and assertions. |
| Deployment status | **BLOCKED / NOT DEPLOYED.** The code-level staging launcher and focused ingress tests pass, but no Railway workspace state, remaining credit, or outbound TCP/UDP 7844 reachability has been verified. No Railway service, database, tunnel, domain, volume or billable resource exists. |
| Next action | Owner must connect the Railway account integration, or explicitly provide the workspace tier and remaining credit and authorize a non-resource outbound TCP/UDP 7844 connectivity probe. Then verify exact email allowlist and no-billable boundary before any resource creation. If the account requires payment, upgrade, paid resources or billable overage, stop. Do not deploy or create resources before these checks. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |


### MVP-06 Railway account preflight — 2026-12-28
| Field | Current record |
|---|---|
| Read-only account verification | Railway integration connected. `whoami` succeeded; `list_workspaces` returned one personal workspace, `nivsuvorov-wq's Projects`, with **0 projects**. `get_bill` returned plan `trial`, current usage `$0`, projected bill `$0`, remaining trial credit `$5`, no invoices and no paid plan. |
| Limits not exposed by account API | The API does not distinguish Full Trial from Limited Trial and does not report whether outbound TCP/UDP 7844 is permitted. Both remain UNKNOWN. |
| Probe constraint | There is no existing Railway project/service/environment to execute a network probe in. A Railway sandbox or service would create a resource and may consume the remaining trial credit; that is outside the approved no-resource/no-billable boundary. Do not create a sandbox, service, database, tunnel, domain or volume solely to test egress without separate explicit cost-capped approval. A local/GitHub-hosted probe would not establish Railway egress and must not be represented as such. |
| State | **STAGING DEPLOYMENT BLOCKED.** No Railway resource, sandbox, service, database, tunnel, domain, volume or deployment exists. No billable usage incurred. Synthetic-data-only and email-PIN restrictions remain binding. |
| Next action | Obtain a verified no-resource method to test Railway outbound TCP/UDP 7844, or obtain separate explicit approval for a disposable probe environment with a hard spend cap and immediate teardown. Then verify exact email allowlist and isolated synthetic database before staging deployment. If trial subtype/port access cannot be confirmed without creating billable usage, leave staging blocked and continue local synthetic acceptance only. |



### MVP-06 current-main role/resource-scope and route-composition review — 2026-12-28

| Field | Current record |
|---|---|
| Reviewed main | `0ad50c1b504d273ca7e3051ed022b1235e1da54e`; PR #343 is documentation-only. Source review is bounded to active employee authentication/session, Event Core HTTP handlers, named-action policy, scoped repositories, Local Admin BFF allowlists and the Local Admin forwarding gate. |
| Source evidence | `authz.mjs` `6486d3cca9f0c1d27eb047de401598357eb6f98c`; `crm-http.mjs` `944ad765540666db923c9e782db577257e91d819`; `task-scope-repository.mjs` `c57806db0b867daf9cd6bde4a643ed537009da6d`; `crm-repository.mjs` `f3e7e1d079271ac1a1ab3bca16dd857d3426bb24`; `lead-scope-repository.mjs` `6dd86170be6b8c3a6b84e61c9884d82edfe05a9e`; Local Admin BFF `event-core-auth-proxy.mjs` `dd04fae80ec7b2e73261fef5295789412a911e77`; Local Admin `server.mjs` `e39f84d8a32a4d9af97291eaa36878d2d4b3dbd0`; Event Core `http-server.mjs` `6c74efab1cb998f8244f62a40351dfb89bd2e117`; session store `auth-session-store.mjs` `76e3b556330cd4d8aa7a8cbee612f7525aeb26a9`; mutation verifier `session-mutation-integrity.mjs` `5e4505fcf60cf5af3a488410e0ba8cc1b5b95928`; login composition `employee-login-runtime.mjs` `bbcfef4ed184317ea428c4394ea683225c0ed61b`; catalogue repository `real-estate-catalog-repository.mjs` `12da4a34821670ed2babbaedb555c8cdab687a4f`. Detailed addendum is in `docs/security/KEY_OS_IDENTITY_SESSION_TRUSTED_PRINCIPAL_CONTRACT_DRAFT_2026-10-31.md`. |
| Authentication result | Source confirms hash-only opaque session/CSRF storage, active employee and current role re-resolution, independent idle/absolute expiry, exact HTTPS Origin + JSON + session-bound CSRF on mutations, current-session logout revocation and cookie clearing, and loopback BFF/Event Core trust with signed client-address metadata in configured edge mode. Existing focused PR #300/#309 and later Event Core PostgreSQL evidence remain the execution record; this review did not rerun them. |
| Role/resource result | Twenty named actions are present; admin/operations receive no routine CRM action grants. Agent/manager lead reads require the role-mapped named action before repository access and retain independent SQL scope. Buyer Matching GET reuses lead-read action and repository scope. Task reads are agent-only with D-07 assignee OR current lead owner SQL scope; manager lead-relations responses contain no task summaries/contact PII. Manager activity read is action-gated and projects structured activity fields, not interaction notes. Contact detail remains agent assigned-lead scoped and Event-Core-only; generic contacts/search are not mounted. Contact identity review/merge/unmerge is manager-only. |
| Open privacy decisions | **TASK-FIELD-01 remains OPEN:** task free-text `title` is returned/rendered for the task assignee and current lead owner. **FIELD-05 remains OPEN:** catalogue developer phone/email are present in agent and manager projections. No visibility or policy change was made. |
| Lifecycle boundary | Mounted: password login, first-login password change, admin agent provisioning, admin temporary-password reissue, logout and session restore. Not mounted/accepted: activation/reset delivery and employee deactivation/offboarding. Repository-level revocation code does not make an employee deactivation action available. MFA remains deferred for every first-slice role. |
| BFF/route result | Active Local Admin forwarding gate and explicit BFF allowlist align with the reviewed first-slice auth/CRM surface. Contact detail is intentionally not forwarded; Local Admin proxy mode disables local-demo API fallback. No new role/record-scope bypass or active route mismatch was identified in this static review. |
| Acceptance status | **SOURCE REVIEW COMPLETE / DYNAMIC ACCEPTANCE NOT RUN BY THIS REVIEW.** No tests, Actions, HTTP runtime, browser or PostgreSQL were run. Existing broad L3 failures remain blockers and are not relabelled. No migration, production data, secret provisioning or deployment occurred. |
| Next action | Continue the remaining MVP-06 recovery and operational gates using approved non-production evidence only. Railway staging remains BLOCKED pending an actually supported, cost-capped 7844 egress check and verified isolated synthetic environment; do not create resources under the current no-billable boundary. Keep TASK-FIELD-01 and FIELD-05 open for owner decisions. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |


### MVP-06 continuation — current-main reconciliation and delivery priority — 2026-12-28

| Field | Current record |
|---|---|
| Main at this checkpoint | `e4ed34503440896a88a0753964331f09de869ced`. This checkpoint was superseded by the later PR #348 merge at `b175d61d41cabc159dd203defaac8b19e308d49c`, recorded in the current operational snapshot. |
| PR #344 | MERGED, documentation-only. It records the bounded static role/resource-scope and route-composition review. It does not constitute dynamic runtime, browser, PostgreSQL or full L3 acceptance. TASK-FIELD-01 and FIELD-05 remain OPEN; no owner policy was inferred. |
| PR #345 | OPEN, not merged; base `e4ed34503440896a88a0753964331f09de869ced`; exact current head `2fe93abf80d6e1fd39afe7e45993b3de6d48e030`. Scope: Event Core graceful shutdown and awaiting in-flight login-rate-limit cleanup before the shared PostgreSQL pool closes. Automatic workflow run `52179501003` is still PENDING and currently exposes zero jobs/check-runs; the preceding run for this PR was cancelled. No test pass is claimed, no manual dispatch/rerun was made, and merge is blocked until applicable exact-head checks and review evidence exist. |
| Product delivery priority | Do not treat further infrastructure hardening, documentation, CI cleanup or Railway staging preparation as user-facing MVP progress. Railway remains BLOCKED and untouched. The next product-value work is to establish one integrated, non-production vertical CRM acceptance run for the agreed first-agency roles and two synthetic agents: employee provisioning with temporary-password first login; manager lead creation/assignment; agent client follow-up, tasks and interactions; Buyer Matching requirements-to-shortlist; manager team/task visibility; and cross-agent access denial. Reuse existing focused test/runtime harnesses; do not start a new broad architecture audit or widen scope. |
| Acceptance boundary | A journey is accepted only when the complete UI → BFF/API → Event Core → repository/database → audit/event trail path is exercised on synthetic data, with positive and negative role/resource-scope assertions and no critical errors or data loss. Existing focused component passes do not substitute for this integrated run. Preserve inherited broad L3 failures; do not weaken tests. |
| Deferred owner decisions and release status | TASK-FIELD-01 and FIELD-05 remain OPEN; do not change task-title or developer-contact visibility without an owner decision. Recovery/backup/failover and deployment readiness remain separate gates. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |
| Next action | Continue the single active MVP-06 item by selecting the smallest missing integration/acceptance gap in the agreed vertical CRM journey and verifying it on the existing synthetic, disposable test path. In parallel, wait for the already-triggered exact-head PR #345 CI result without rerunning it. Do not create Railway resources, run production migrations, or access production data. |

### MVP-06 manager-created catalogue → Buyer Matching acceptance — 2026-12-28

| Field | Current record |
|---|---|
| Merge and source state | PR #348 was independently reviewed and squash-merged. Tested head: `0fccdfb5d37d82a08b92e3cf58f4511d9eddd459`; merge commit and verified `main`: `b175d61d41cabc159dd203defaac8b19e308d49c`. Changed paths: the existing Local Admin catalogue UI serializer and the existing Chromium/PostgreSQL acceptance harness; no new path, SQL migration or runtime configuration. |
| Root causes fixed | The browser test previously filled forms before the catalogue's asynchronous initial list load completed; the subsequent render discarded form values. The test now waits for each catalogue list load to settle. The shared UI serializer previously injected numeric/timestamp fields absent from developer/project forms, causing Event Core to reject the payload with HTTP 400 `invalid_catalog_fields`; it now normalizes only keys present in the form. |
| Exact-head integrated acceptance | Run #4179 Event Core PostgreSQL 16 acceptance PASS on Node 22.23.4, 24 and 26. Node 22 Chromium evidence: manager creates developer → project → property through the authenticated catalogue UI; PostgreSQL verifies hierarchy, manager author, price/area/rooms, source label and availability/price check timestamps; agent saves requirements, receives the same property's explainable suggestion, sees source/check time and explicit non-reservation wording, and persists the property to shortlist. Full browser acceptance also passes first-login, lead creation/assignment and cross-agent denial, contact identity review, manager workload, interaction/follow-up, lead lifecycle, reassignment, session restore and logout. |
| Focused checks | Local Admin auth proxy/UI run #2907 PASS; scoped Event Core read-route and lead-record URL/BFF/UI contracts run #299 PASS; focused Event Core/PostgreSQL 16/Local Admin run #322 PASS; opaque session resolver PostgreSQL tests and native Argon2id runtime PASS on Node 22/24/26. |
| Broad regression comparison | Source Tree failed-test identity set: 132 baseline / 132 current, exact set equality, zero new and zero disappeared. Local Admin PostgreSQL failed-test identity set: 51 baseline / 51 current, exact set equality, zero new and zero disappeared. Broad suites remain red; no test was weakened, skipped or relabelled. This is not full L3 or production acceptance. |
| Documentation snapshot boundary | Implementation Catalog feature status is reconciled to this merge. Source Manifest inventory counts remain a historical snapshot from 2026-12-27 at `7b9fbbbf31a71d86e5ca27f51e419d341eac7c0c`; PR #348 added/removed no paths, and no full repository inventory was performed in this update. |
| Next action | Add the missing repository-level manager-only negative tests for real-estate catalogue `create` and `update`: agent/admin/operations must be denied before database access. The existing HTTP suite already asserts agent create/update denial; this next test closes the independent repository enforcement evidence gap. No runtime permission change is proposed. PR #345 remains open against a stale base and untouched. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |


### MVP-06 Buyer Matching repository role-scope coverage — 2026-12-28

| Field | Current record |
|---|---|
| Merge and source/test state | PR #350 was independently reviewed and squash-merged. Tested head: `99350908200ab5034d5d5c6b6bfdd23e9113f100`; merge commit/source-test main: `d037d4a262dae0da42766f22493fbda5688f4421`. One existing test file changed; 41 lines added, no production source/schema/migration change. |
| New repository tests | `buyer-matching-repository.test.mjs` now tests assignment scope for all five operations: `get`, `save`, `addProperty`, `suggest`, `updateItem`. For a lead outside the agent's assignment scope, each operation returns no result, performs the trusted-principal lead-scope query, never reads/mutates buyer requirements, shortlist or property tables after denial, and rolls back. Unsupported `admin` and `operations` roles are rejected with 403 before acquiring a database connection for every operation. |
| Exact-head CI | Run #4182: both new tests pass on Node 22.23.4, 24 and 26. Event Core PostgreSQL 16 acceptance, native Argon2id runtime and opaque session resolver PostgreSQL tests pass on all three Node versions. |
| Broad regression comparison | Source Tree failed-test identities: 132 baseline / 132 current on Node 22/24/26, exact set equality, zero new and zero disappeared. Local Admin PostgreSQL failed-test identities: 51 baseline / 51 current on Node 22/24/26, exact set equality, zero new and zero disappeared. Broad suites remain red; no tests were weakened, skipped or relabelled. |
| Next action | Add the missing repository-level manager-only negative tests for real-estate catalogue `create` and `update`: agent/admin/operations must be denied before database access. The existing HTTP suite already asserts agent create/update denial; this next test closes the independent repository enforcement evidence gap. No runtime permission change is proposed. PR #345 remains open against a stale base and untouched. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |

### MVP-06 catalogue repository manager-only write-denial evidence — 2026-12-28

| Field | Current record |
|---|---|
| Merge and source/test state | PR #352 was independently reviewed and squash-merged into `main` at `46cd05a11c046d436f8e65a30dacf8514bd2023a` from exact tested head `9223c17b19730b39e2f650ae872a4a61f6692207`. One existing repository test file changed; 38 lines added, no runtime source, schema, migration or workflow changes. `main` was verified identical to the merge commit. |
| New repository test | `real-estate-catalog-repository.test.mjs` verifies `create` and `update` reject `agent`, `admin` and `operations` with 403 `forbidden` before any pool `connect` or `query` call. Manager happy-path and runtime permission implementation are unchanged. |
| Exact-head CI | Run #4184 completed. The added test passed on Node 22.23.4, 24 and 26. Event Core PostgreSQL 16 acceptance, native Argon2id runtime and opaque session resolver PostgreSQL tests passed on all three Node versions. |
| Broad regression comparison | Source Tree failed-test identities: 132 baseline / 132 current on Node 22/24/26, exact set equality, zero new or disappeared. Local Admin PostgreSQL failed-test identities: 51 baseline / 51 current on Node 22/24/26, exact set equality, zero new or disappeared. Broad suites remain red and visible; no test was weakened, skipped or relabelled. |
| Acceptance boundary | This closes the repository-level catalogue write-denial evidence gap. It is test-only authorization evidence, not a runtime permission change, full L3 regression, production acceptance or 10-agent pilot approval. |
| Next action | Begin the bounded MVP-06 L3 security/privacy boundary review of the current-main authentication/session, CSRF/origin, logout/revocation, employee lifecycle and role/resource-scope composition. Keep Release Control as the sole task-order authority. |


### MVP-06 L3 authentication, session and privacy boundary review — 2026-12-28

| Field | Current record |
|---|---|
| Review boundary | Static trace of current source/test `main` `46cd05a11c046d436f8e65a30dacf8514bd2023a`; documentation main at review start `e00ca2d10003cf0e8f355b61a02ec4a9c4ab5bc0`. No source files were changed and no new test run was started. Historical documents were not treated as proof where current source disagreed. |
| Current source evidence | Event Core: `employee-login-runtime.mjs` `bbcfef4ed184317ea428c4394ea683225c0ed61b`; `auth-session-store.mjs` `76e3b556330cd4d8aa7a8cbee612f7525aeb26a9`; `session-mutation-integrity.mjs` `5e4505fcf60cf5af3a488410e0ba8cc1b5b95928`; `employee-logout-http.mjs` `5c2f0d5791c5c05f6bb660aec2f49454cb7f913c`; `authz.mjs` `6486d3cca9f0c1d27eb047de401598357eb6f98c`; `http-server.mjs` `6c74efab1cb998f8244f62a40351dfb89bd2e117`; `server.mjs` `47800faccc9e3be8bc895ada2fce929435563dcc`; runtime config `first-slice-runtime-config.mjs` `9a4d33a2ffca1b7d0ab9609c15c11a8f9959e3e8`. Local Admin: BFF `event-core-auth-proxy.mjs` `dd04fae80ec7b2e73261fef5295789412a911e77`; server `server.mjs` `e39f84d8a32a4d9af97291eaa36878d2d4b3dbd0`; browser auth UI `auth-ui.js` `7d0347dc01922fbbc5b9955d52a8daa3ad2c32db`. |
| Source-confirmed protections | Session/CSRF tokens are stored as SHA-256 hashes; active user, revocation, idle and absolute expiry are checked server-side; the principal is re-resolved from active `key_users` on protected requests. Session cookie is host-only, Secure, HttpOnly, SameSite=Lax; readable CSRF cookie is Secure, host-only and SameSite=Strict. Mutations require exact configured HTTPS Origin, JSON content type and session-bound CSRF hash compared with `timingSafeEqual`. Logout is mounted through runtime → Event Core HTTP → Local Admin BFF → UI; it revokes only the current session, writes audit and clears both cookies. Browser reload restores the CSRF token from the readable cookie only after `/api/crm/me` validates the server session. |
| Trusted client boundary | Local Admin binds to loopback. Edge mode accepts one canonical forwarded IP only from configured proxy CIDRs; Event Core accepts the BFF-signed client-address assertion only from loopback, verifies HMAC-SHA256 bound to method/path/address and rejects timestamps older than 30 seconds. Partial or malformed assertions fail closed. This is source/test evidence, not proof of any production proxy topology. |
| Existing focused test inventory | Current tests include auth-session-store 13 cases (`85412b098bc4b3809c1669f367e6303544bff1da`), session-mutation-integrity 7 (`e6aa133e424d09e26c0635318eb4f95359fe0adc`), logout handler 4 (`91f0c1b04c5393891b16c5ea15c20d83c619cd50`), authz 15 (`6e80ad97a7dfdc5ffa6a30b0bf19fd123b7177d4`), login-runtime acceptance 2 (`eea7b30ade521a35a627b5f4fcb0f32adde7dea1`), Local Admin auth UI 4 (`b7ac61bf5490864eaab336b6f7d3c2d1617c7702`), BFF proxy 19 (`0740863f76376efd32da702d694b7ced409f6848`), proxy-mode integration 2 (`fb5e9f1cb81b3944be1f2d8e11194362814fc5fa`) and real-HTTP BFF integration 1 (`fd7566e8885d08c2ab28d3c6b5c850ed47308bdd`). |
| Execution evidence reused | PR #309 run `52165894521`: Chromium reload → CSRF rehydration → logout revocation/cookie clearing/protected-route denial and audit assertion are in the Event Core PostgreSQL acceptance path; Event Core PostgreSQL acceptance, opaque session resolver PostgreSQL tests and native Argon2id runtime passed on Node 22/24/26. PR #325 run `52170454348` Local Admin auth proxy/UI passed; run `52170454360` focused Event Core/PostgreSQL 16/Local Admin acceptance passed; run `52170454358` scoped-read and lead-record contracts passed. These focused results do not turn the broad red Source Tree/Local Admin suites green or establish full L3. |
| Employee lifecycle gap | `employee-credential-repository.mjs` contains activation/reset/deactivation operations and deactivation transactionally revokes sessions, outstanding activation tokens and first-login challenges. However, current runtime/HTTP/BFF/UI expose only login, logout, first-login password change, admin provisioning and temporary-password reissue. The named-action policy includes `auth.employee.provision` and `auth.employee.temporary_password.issue`, but not activation issue, password-reset issue or `auth.employee.deactivate`; corresponding authorization adapters therefore deny by default. `revokeAllSessions` also requires a dedicated callback that current runtime does not configure. No offboarding/reset/activation route is accepted or exposed. This is a safe fail-closed boundary, not a confirmed bypass. |
| Owner/privacy blockers | Do not add a deactivation action grant or route until the owner decides who may deactivate employees. `TASK-FIELD-01` and `FIELD-05` remain OPEN in the existing role/resource review; no task-title or developer contact visibility change was made. |
| Operational boundary | Runtime security parameters are required explicitly and have no source defaults, but production values, target-hardware Argon2id benchmarking, secret provisioning/rotation, actual TLS/proxy topology, monitoring, recovery and failover remain unverified. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |
| Acceptance boundary and next action | This is a bounded current-source security/privacy review plus reuse of prior exact-run evidence; it is not a full L3 regression or production security assessment. Obtain the owner decision on employee deactivation authority. Until then keep deactivation, activation-token and password-reset routes unmounted. |


### MVP-06 owner-approved employee deactivation and integrated offboarding acceptance — 2026-12-28

| Field | Current record |
|---|---|
| Owner decision | **APPROVED: only `admin` may deactivate an employee.** The Event Core handler and repository authorization adapter independently enforce the role; non-admin roles are denied before mutation integrity/rate limiting/database access. This decision does not authorize activation-token issuance, password-reset routes or employee-directory UI. |
| PR #355 implementation | MERGED at `8c6838644c8692b79f71a2b7ddf295a8fb484cc5` from tested head `a777751eea3b1605493c919680e955dab89166a8`. Adds admin-only deactivation action/route, Local Admin BFF allowlist, rate limiting, audit and transactional employee disablement with session, activation-token and first-login-challenge revocation. No schema/migration or UI change. |
| PR #356 integration evidence | MERGED at `af7f988828edd15a74df9b08cd70bf9dd3c79655` from exact tested head `3ca215308feaa6c321d496475748dca933dd5090`. Strict request contract accepts only a literal empty JSON object; arrays, null and scalar values fail closed. Existing synthetic Chromium/PostgreSQL flow now reauthenticates after temporary-password reissue, calls deactivation through authenticated Local Admin BFF, verifies HTTP 200, inactive user, no active session/token, one `auth.employee.deactivated` audit event and immediate HTTP 401 on a protected employee endpoint despite stale browser cookie. |
| Exact-head focused evidence | Source Tree run #4191 (`52285707872`): Event Core PostgreSQL 16 acceptance + Chromium PASS on Node 22.23.4, and Event Core PostgreSQL 16 PASS on Node 24 and 26. The log explicitly records `PASS: admin employee deactivation through Local Admin BFF → Event Core → PostgreSQL; session/token revocation, audit and immediate protected-route denial`. Local Admin auth UI run #2911 (`52285707854`) PASS. Native Argon2id and opaque session resolver PostgreSQL tests PASS on Node 22/24/26. |
| Broad regression comparison | Compared exact failed-test identities on PR #356 run #4191 against PR #355 baseline run #4188. Source Tree: Node 22 132/132; Node 24 161/161; Node 26 161/161. Local Admin PostgreSQL: Node 22 51/51; Node 24 54/54; Node 26 54/54. All six sets are identical (zero new, zero disappeared). Broad workflows remain red on inherited failures; Local Admin PostgreSQL acceptance is stopped by its inherited unit/contract gate and is not reported as passing. |
| Acceptance boundary | Employee deactivation is integrated and focused-accepted on synthetic disposable PostgreSQL/browser infrastructure. No production migration/deployment, real-client data, activation/reset route, employee-directory UI, full L3 pass or 10-agent pilot approval is claimed. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |
| Next action | Resume the ordered MVP-06 broad-regression triage: map the current failure identities to MVP-01–MVP-05 changed paths against baseline run #4188, fix only active-core regressions, and keep deferred-domain failures visible. Then proceed to recovery/operational gates and synthetic 10-agent pilot evidence. |


### MVP-06 synthetic ten-agent pilot acceptance — 2026-12-28

| Field | Current record |
|---|---|
| Merge and source/test state | PR #359 was independently reviewed and squash-merged into `main` at `190c2a60f19d8cdcf3eb6e04f21aec2406270720` from exact tested head `b472b1365db0a02326f0623fdbaceb136b1235d3`. One existing Chromium/PostgreSQL acceptance harness changed; no runtime source, schema, migration, workflow, secret or deployment change. |
| Synthetic pilot coverage | The existing integrated acceptance journey provisions eight additional disposable agent identities alongside its two existing agent identities, issues separate authenticated browser sessions, and creates a synthetic lead plus open task for each pilot agent. The manager workload API is reconciled against independent PostgreSQL counts; the manager UI renders the active roster and all ten pilot cards without task titles. Each pilot agent reads its own lead, receives 404 for the other nine pilot leads, and receives 403 for manager workload. |
| Exact-head CI | Source Tree run #4197 (`52288988035`) completed. The ten-agent Chromium/PostgreSQL scenario explicitly logged PASS on Node 22.23.4; Event Core PostgreSQL 16 acceptance passed on Node 22.23.4, 24 and 26. Native Argon2id runtime and opaque-session resolver PostgreSQL tests passed on all three versions. |
| Broad regression truth | Source Tree and Local Admin PostgreSQL broad jobs remain RED. Exact failed-test identity sets were compared against PR #355 baseline run #4188 on Node 22/24/26; all six comparisons are set-equal with zero new and zero disappeared identities. No test was weakened, skipped or relabelled. Local Admin PostgreSQL jobs stop at the inherited unit/contract gate; they are not reported as passing. |
| Failure classification | The largest Local Admin failure cluster is the legacy `crm-ui-request-sequence.test.mjs` source-contract suite. Its failures include source-boundary lookups that no longer match current UI module boundaries (for example, the active `loadCrmLeads` function exists, but one test searches for an obsolete following boundary). Separate failures cover deferred finance, marketing, showing/feedback, attachment, deal-document/lifecycle, workflow/outbox, configurable object/widget and bank-statement import contracts. The catalogue navigation suite also expects legacy identifiers. These inherited failures remain visible; a source-contract mismatch is not treated as proof of a runtime defect, and no assertion is removed or suppressed. |
| Acceptance boundary | This proves the synthetic ten-agent manager/agent workload and lead-scope journey on disposable local PostgreSQL/Chromium infrastructure. It does not prove Railway staging, operational recovery, production security configuration, full L3 green, or approval for a live pilot. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |
| Next action | Continue MVP-06 operational/recovery gates using code-only and read-only evidence until the Railway 7844 egress/cost blocker is resolved. Preserve the existing no-resource/no-billable boundary; do not create a sandbox, service, database, tunnel, domain or volume under the current approval. |


### MVP-06 recovery evidence and graceful shutdown integration — 2026-12-28

| Field | Current record |
|---|---|
| Graceful shutdown integration | PR #370 MERGED at `7bf1f6b243bfb73153532bd99878619aaec21e14`. Exact-head Source Tree run `52295435848` completed. The shutdown change is integrated; broad workflow status remains red on inherited failure sets and is not represented as a clean full regression. |
| Backup/restore acceptance | On the same exact-head run, Event Core PostgreSQL 16 acceptance on Node 22.23.4 completed with `PASS: disposable PostgreSQL logical backup/restore; schemas=8; tables=63; rows=625; sequences=8; archiveBytes=453924`, followed by `PostgreSQL acceptance: PASS`. The acceptance used a disposable synthetic PostgreSQL 16 container and a separate restore database. This is logical database backup/restore evidence only; it does not prove Railway volume recovery, infrastructure failover, PITR, off-site retention or production recovery objectives. |
| Browser interaction evidence | The same Node 22.23.4 acceptance completed the Chromium agent interaction + follow-up task scenario with atomic persistence and audit. The prior reported single-interaction failure was not reproduced in this exact-head run. |
| Focused runtime evidence | Event Core PostgreSQL 16 acceptance passed on Node 22.23.4, 24 and 26; opaque session resolver PostgreSQL tests and native Argon2id runtime passed on Node 22/24/26. |
| Broad regression comparison | Compared exact failed-test identities for the current PR #370 run against its recorded baseline jobs: Local Admin PostgreSQL Node 22/24/26 and Source Tree Node 26 had zero new and zero disappeared failures (45/45 each for Local Admin; 126/126 for Source Tree Node 26). Broad jobs remain RED on inherited unit/contract failures; this does not count as a full L3 pass. |
| Acceptance boundary | Local synthetic logical backup/restore is now evidenced. Railway staging, network egress TCP/UDP 7844, infrastructure recovery/failover, production configuration and live pilot remain unverified. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |
| Next action | Continue MVP-06 operational/recovery gates using code-only and read-only evidence until the Railway 7844 egress/cost blocker is resolved. Preserve the existing no-resource/no-billable boundary; do not create a sandbox, service, database, tunnel, domain or volume under the current approval. |


### MVP-06 code-only staging launcher, runtime policy and recovery runbook review — 2026-12-28

| Field | Current record |
|---|---|
| Staging launcher source review | Reviewed current-main `entrypoint.mjs`, `staging-runtime.mjs`, `staging-process-supervisor.mjs`, `Caddyfile` and their tests. Static config is validated before tunnel startup; exact email allowlist, one HTTPS Quick Tunnel origin, synthetic/private Railway DB, exact origin, loopback Event Core/Local Admin, matching BFF identity and auth-proxy readiness are enforced. PR #394 adds supervisor checks around TCP, Event Core `/ready` and Local Admin auth-proxy waits; if SIGTERM/SIGINT begins during startup, waits abort on the next bounded probe and the startup catch does not reclassify the expected shutdown or upgrade exit status. Caddy continues to replace X-Forwarded-For from Cloudflare's client-IP header and strip competing client-supplied forwarding headers. |
| External CLI compatibility | Cloudflare's current official Quick Tunnel documentation confirms `cloudflared tunnel --url ... --allowed-mail` and requires cloudflared 2026.9.2 or later; the pinned image version is 2026.9.2. The exact-email/no-wildcard project policy is stricter than the CLI capability. This confirms documented command compatibility, not a live tunnel test. |
| Test coverage boundary | `staging-runtime.test.mjs` covers allowlist/origin/config fail-closed behavior. `staging-process-supervisor.test.mjs` covers unexpected child exit, sibling termination, late registration, shared shutdown, SIGKILL escalation and expected child exit during graceful shutdown; the PR #394 regression passes on Node 22/24/26. Source Tree CI also validates Caddy syntax, protected synthetic container build, pinned cloudflared email flag, Caddy header normalization and reproducible archive on the Node 22 source-tree path. Still unverified: a real cloudflared handshake, full end-to-end entrypoint orchestration against a running tunnel, Railway egress and target-host Argon2 performance. No Railway container/tunnel was started. |
| Runtime security policy | Current `readFirstSliceRuntimeConfig` fails closed when required values are absent; enforces exact HTTPS origins, >=32-byte HMAC secret, bounded Argon2 parameters, bounded login rate policy, retention greater than window + block, and coherent idle/absolute session lifetimes. No production values were selected. Argon2 parameters still require benchmark/approval on the actual target host; source bounds and CI execution are not host performance evidence. |
| Login rate-limit cleanup | Current Event Core mounts a cleanup scheduler after listen. Source/tests establish one immediate bounded prune, hourly interval, no overlapping runs, sanitized failure notification/retry on the next interval, timer unref, and stop waiting for an in-flight prune before pool shutdown. The SQL prune uses `LIMIT pruneBatchSize` and `FOR UPDATE SKIP LOCKED`; the batch is capped at 10,000 by runtime validation. Production HMAC secret, thresholds, retention/batch values and trusted client-key derivation for the actual proxy topology remain unapproved. |
| Recovery runbook | Re-read `docs/infrastructure/DISASTER_RECOVERY_RUNBOOK_V1.md`: it remains a draft/non-executable scenario. No primary/standby/independent backup provider, WAL/PITR, file/object replication, DNS/control plane, recovery compute, on-call roster, approved RPO/RTO or provider-specific fencing/promotion steps exist. Proposed RPO ≤60 minutes and RTO ≤4 hours are not accepted SLOs. Do not execute its failover/restore/DNS/credential checklists. |
| Railway egress and cost boundary | TCP/UDP 7844 remains unverified from Railway. A local or GitHub-hosted probe cannot establish Railway egress. No-resource/no-billable probe method is not evidenced. No Railway project/service/database/tunnel/domain/volume was created and no credit was consumed. |
| Next action | PR #394 closes the startup-interruption gap. The next active first-slice regression is catalogue pagination/total: restore repository `listPage()`/`count()` with repeatable-read rows+count, expose `total` through Event Core, and add 50-row Local Admin pagination plus project filtering. Keep D-11 external availability observational only. Then resume remaining MVP-06 operational/recovery and broad L3 gates. Real cloudflared handshake, Railway egress, live container/tunnel and target-host Argon2 benchmark remain blocked until the cost-capped isolated staging boundary is explicitly resolved. Preserve the no-resource/no-billable boundary and do not execute the draft disaster-recovery runbook. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |


### MVP-06 staging launcher process supervision — PR #373 — 2026-12-28

| Field | Current record |
|---|---|
| Finding | Static review identified a startup/shutdown race: an already-running child could exit while `main()` was awaiting another component, initiate shutdown, and yet a later continuation could spawn another child after the shutdown snapshot. The previous shutdown also waited for `exit` rather than stdio-draining `close`, and repeated calls returned before sharing the in-flight shutdown operation. |
| Change | PR #373 squash-merged into `main` at `56fd10e1e74c4878351adef290a28e09f787ede7` (tested head `e38de85bb144518d50615ef297b3e6af265f8cf0`). New `staging-process-supervisor.mjs` owns child registration, startup guards, unexpected exit/error handling, one shared shutdown promise, exit-code escalation, SIGTERM drain via `close`, and bounded SIGKILL escalation. Entrypoint checks supervisor state after every awaited startup gate and refuses later child creation. cloudflared spawn errors now reject tunnel-origin wait immediately. |
| Focused tests | Four new process-supervisor tests passed on Node 22.23.4, 24 and 26: unexpected child exit shuts down siblings; late child registration is rejected/terminated; repeated shutdown calls share one promise and upgrade exit status; stuck child escalates to SIGKILL. A test-isolation issue was caught in the first CI run (the helper default wrote to global `process.exitCode`); the exit-code setter is now injected, and the final exact-head run confirms the new test file passes on all three versions. |
| Staging build/integration gates | Exact PR run `52296986245`: Caddyfile validation PASS; staging Docker image build PASS; pinned cloudflared `--allowed-mail` flag check PASS; Caddy header-normalization integration PASS; normalized release archive/source integrity checks PASS. Local Admin auth proxy/UI run `52296986227` PASS. |
| Runtime acceptance | Event Core PostgreSQL 16 acceptance PASS on Node 22.23.4, 24 and 26; opaque session resolver PostgreSQL tests PASS on all three; native Argon2id runtime PASS on all three. |
| Broad regression truth | Broad Local Admin unit/contract and PostgreSQL jobs remain RED on inherited failures. Exact failure identity sets were compared with the immediately preceding accepted baseline run `52295435848`: Local Admin PostgreSQL Node 22/24/26 and Source Tree Node 22/24/26 had zero new and zero disappeared failure identities. Source Tree baseline equality: 132/132 on Node 22 and 266/266 on Node 24/26. No assertion was removed, skipped or relabelled. Do not describe the broad CI as green or full L3 acceptance. |
| Post-merge verification | Main contains the three expected files; post-merge Source Tree run `52297292551` was queued/in progress at the time of this record. Confirm its completion and compare the final main result before treating post-merge verification as complete. |
| Next action | Continue code-only/read-only MVP-06 operational and recovery gates. Inspect the remaining launcher readiness/health semantics and container/runtime reproducibility without creating a Railway sandbox, service, database, tunnel, domain or volume. Preserve the no-resource/no-billable boundary. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |


### MVP-06 Event Core database/schema readiness gate — PR #374 — 2026-12-28

| Field | Current record |
|---|---|
| Finding | The staging launcher previously treated Event Core TCP acceptance plus Local Admin `/api/runtime` (`authProxyEnabled=true`) as ready. Event Core `GET /health` is intentionally liveness-only and returns `{ok:true}`; Local Admin `/api/runtime` reports BFF configuration only. Neither proved that the runtime PostgreSQL database was reachable or that its schema matched the active migration chain. |
| Change | PR #374 squash-merged into `main` at `6e33b6400b150955e9dcdb00f8ec35b7ac87f4ea`. Adds loopback-only Event Core `GET /ready`, while preserving `/health` as liveness. A read-only readiness handler loads the validated active 001–028 manifest and SHA-256 hashes of the checked-in SQL files, then compares every ordered row in `public.key_schema_migrations` (version, filename, checksum). Missing, partial, reordered or checksum-drifted history, and database query errors, return a generic 503. No migration is applied and no internal database error is returned. |
| Launcher behavior | The staging entrypoint waits for `/ready` before starting Local Admin or announcing protected staging readiness. PostgreSQL connection establishment is bounded at 5 seconds; readiness HTTP request timeout is 6 seconds and overall wait is 30 seconds. The readiness endpoint accepts loopback callers only. |
| Exact-head tests | PR run `52298818714`: migration-manifest hashing, full-ledger match, missing/reordered/renamed/checksum-drift rejection, invalid configuration and HTTP ready/not-ready/error-masking tests PASS on Node 24 and 26; Node 22 Event Core PostgreSQL acceptance PASS. Event Core PostgreSQL acceptance PASS on Node 22, 24 and 26. Event Core regression/build PASS. Protected staging container build PASS. |
| Broad regression truth | Compared against the immediately preceding accepted main baseline `52297292551`: Source Integrity failures 132/132 on Node 22 and 266/266 on Node 24/26; Local Admin PostgreSQL failures 51/51 on Node 22 and 52/52 on Node 24/26. Zero new and zero disappeared failure identities in all compared sets. Broad Local Admin unit/contract and Event Core unit/contract jobs remain RED on inherited failures; do not describe the broad CI as green or full L3 acceptance. |
| Database-role prerequisite | The migration runner creates `public.key_schema_migrations` but does not grant the runtime role SELECT. AP-01 §15.7 says the exact runtime privilege inventory is MISSING / NOT ACCEPTED and forbids speculative grant scripts. Therefore the new readiness probe intentionally fails closed until a narrow read-only SELECT grant is separately reviewed, approved and evidenced with the exact runtime credential. This PR adds no grant and does not weaken role separation. |
| Post-merge verification | Merge commit `6e33b6400b150955e9dcdb00f8ec35b7ac87f4ea` is confirmed on `main`; readiness module and launcher gate are present. Post-merge Source Tree run `52299283952` completed: Event Core PostgreSQL acceptance PASS on Node 22/24/26; Event Core build/regression PASS; native Argon2id and opaque session resolver tests PASS. Compared Local Admin PostgreSQL failure identities (51/52/52) and Source Integrity identities (132/133/133) against accepted baseline `52297292551`: zero new and zero disappeared identities on Node 22/24/26. Broad unit/contract jobs remain RED on inherited failures. Protected staging container build PASS. Post-merge verification is complete within these stated gates, not full L3 acceptance. |
| Safety | The readiness check is read-only. The launcher does not run migrations, bootstrap employees or create resources. The staging database must be separately prepared through the reviewed migration process. No Railway resource, tunnel, domain, volume, migration or billable action was performed. |
| Next action | Continue code-only review of container/runtime reproducibility. The staging Dockerfile currently uses mutable image tags and an APT install from live Debian repositories; pin base-image digests and remove or snapshot mutable package resolution without creating infrastructure. Preserve the no-resource/no-billable boundary. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |


### MVP-06 staging container reproducibility — PR #375 — 2026-12-28

| Field | Current record |
|---|---|
| Finding | The protected staging Dockerfile used version tags for Caddy, cloudflared and Node base images without immutable digests. It also ran `apt-get update` against live Debian repositories during every image build, allowing the same source revision to resolve different OS package inputs later. CI build logs provide exact resolved base-image digests for the accepted current image set. |
| Change | PR #375 squash-merged into `main` at `75b02bbfb224defe81b7f1052312781bd81bf0b3`. All four Dockerfile base-image references (Caddy, cloudflared, Node build stage, Node runtime stage) are pinned to the exact SHA-256 digests observed in the accepted CI image build. The same Caddy digest is used in validation/header-normalization CI steps. Live APT package resolution is removed: the Node runtime base already contains `libstdc++6`, and the pinned Caddy image supplies the CA bundle copied into the runtime image. Build-time assertions cover the CA bundle and libstdc++6; CI enforces four digest-pinned FROM lines and uses `docker build --pull`. |
| Evidence source | Prior protected container build job `161740612667` in run `52298818714`: Caddy digest `f6228111e5fafa1a5238258d0858e103f10599b8d1659a146e7726681a002bb9`; cloudflared `3d92367cab219a86f748128512f5c28b31cbf54faacececa0eff6a8c2085ed5f`; Node bookworm `7702d8aa4d5910871692af4480eb3ba86f23047a6417a44d857d06c95d060d3f`; Node bookworm-slim `5ec23b7c622b00547753bc6ffd78085dd868a68aeb41c8e0a1418f033e13d96d`. The same log confirms `libstdc++6` was already installed in the base image. |
| Validation | PR exact-head run `52299706032`: protected staging Caddyfile validation PASS; digest-pinned staging container build with `docker build --pull` PASS; pinned cloudflared email allowlist flag check PASS; Caddy header-normalization integration PASS; normalized release archive/source integrity PASS. Event Core PostgreSQL acceptance PASS on Node 22.23.4/24/26; native Argon2id and opaque session resolver PASS on all three. Byte-reproducible archive step was SKIPPED after inherited Local Admin/Event Core unit/contract failures, so archive reproducibility remains unverified. |
| Safety | No container was built locally, no Railway resource/tunnel/domain/volume was created, and no billable action was performed. This is a source/CI reproducibility improvement only. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |
| Broad regression truth | Compared exact failure identities against immediate pre-PR main baseline run `52299283952`: Local Admin PostgreSQL Node 22/24/26 = 51/52/52 in both runs; Source Tree Node 22/24/26 = 132/133/133 in both runs. Zero new and zero disappeared failure identities across all six comparisons. Broad Local Admin and Event Core unit/contract jobs remain RED on inherited failures; do not call the full CI green or full L3 acceptance. |
| Post-merge verification | Main push run `52300256016` is still in progress at the time of this update; all completed Event Core PostgreSQL acceptance (Node 24/26), native Argon2id (Node 22/24/26), opaque session resolver (Node 22/24/26) gates are PASS. The Node 22 Event Core PostgreSQL job remains in progress at checkout. Broad Local Admin unit/contract and PostgreSQL jobs remain RED; no new regression identity was found in the exact-head PR run. Close post-merge verification only after the remaining job completes or is explicitly classified as infrastructure-stalled. |

| Next action | PR #376 is merged and independently verifies archive rebuild/upload despite inherited test failures. Continue code-only launcher lifecycle review and the unresolved runtime-role SELECT approval prerequisite; retain no-resource/no-billable boundary. The exact post-merge run for PR #376 is pending, and PR #375 post-merge run `52300256016` has one Event Core Node 22 job still stalled at checkout despite exact-head acceptance having passed. Do not overstate post-merge CI completion. |


### MVP-06 independent archive reproducibility evidence — PR #376 — 2026-12-28

| Field | Current record |
|---|---|
| Finding | The committed-source byte-reproducible archive step and source artifact upload used GitHub Actions' default `success()` condition. Any preceding Local Admin/Event Core unit or contract failure skipped this independent reproducibility evidence, even though the archive operation does not depend on those tests. |
| Change | PR #376 squash-merged into `main` at `bc2d8ac37eca5c710992e87cc0b54aa0935cba27`. The archive rebuild now runs under `if: always() && !cancelled()`. Artifact upload runs only if the archive step succeeded, while preserving the job's failing result when required tests fail. |
| Exact-head evidence | PR run `52300458386`: byte-reproducible archive rebuild PASS and exact source artifact upload PASS on Node 22.23.4, 24 and 26, despite inherited Local Admin/Event Core unit/contract failures. Rebuilt archive SHA-256 was identical across all three Node versions: `344dabfd628c367c2c10bf56dfed6ef7266d740e7d10e75c5843d58c49430731`. Six broad regression comparisons against baseline `52299283952` (Local Admin PostgreSQL and Source Integrity on Node 22/24/26) showed zero new and zero disappeared failure identities. Event Core PostgreSQL acceptance PASS on Node 22/24/26; native Argon2id and opaque session resolver PASS on all three versions. |
| Post-merge verification | Main push run `52300771240` was pending at the time of this record; verify its archive and artifact gates. |
| Safety | Workflow-only change. No infrastructure, external services, or billable resources created. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. |
| Next action | Verify PR #376 post-merge run; resolve the PR #375 post-merge Node 22 checkout stall if it persists. Then continue the single MVP-06 queue: code-only launcher lifecycle review and explicit runtime-role read-only SELECT approval evidence. Keep Railway 7844 egress/cost blocker and no-resource/no-billable boundary unchanged. |


### AP-01 §15.7 runtime query inventory — first-slice Event Core (static, 2026-12-28)

| Field | Current record |
|---|---|
| Scope | Static scan of the active `server.mjs` composition: employee login/credentials/sessions, CRM first-slice repositories, manual lead ingress, login rate-limit cleanup, and the read-only migration readiness probe. Dormant/unwired repositories are not included in this candidate inventory. |
| Candidate table/verb inventory | `key_audit_events` INSERT/SELECT; `key_buyer_requirements` INSERT/SELECT/UPDATE; `key_buyer_shortlist_items` INSERT/SELECT/UPDATE; `key_calendar_event_properties` SELECT; `key_calendar_events` SELECT; `key_catalog_commands` INSERT/SELECT/UPDATE; `key_contact_identity_point_values` SELECT; `key_contact_identity_review_candidates` SELECT; `key_contact_identity_review_cases` SELECT/UPDATE; `key_contact_identity_roots` SELECT; `key_contact_merge_events` INSERT/SELECT; `key_contact_points` SELECT; `key_contacts` SELECT/UPDATE; `key_developers` SELECT; `key_interactions` INSERT/SELECT; `key_lead_assignment_commands` INSERT/SELECT; `key_lead_assignments` INSERT; `key_lead_status_commands` INSERT/SELECT; `key_leads` INSERT/SELECT/UPDATE; `key_login_rate_limit_buckets` DELETE/INSERT/SELECT; `key_projects` SELECT; `key_properties` SELECT; `key_property_history` INSERT; `key_sessions` INSERT/SELECT/UPDATE; `key_task_assignments` INSERT; `key_tasks` INSERT/SELECT/UPDATE; `key_user_activation_tokens` INSERT/SELECT/UPDATE; `key_user_auth_challenges` INSERT/SELECT/UPDATE; `key_user_credentials` INSERT/SELECT/UPDATE; `key_user_mfa` SELECT/UPDATE; `key_users` INSERT/SELECT/UPDATE; `public.key_schema_migrations` SELECT (PR #374 readiness probe). |
| Method and limitation | Static regex scan of SQL literals in the active runtime's repository modules; it identifies candidate relation-level verbs only. It is not a complete query/column inventory: dynamic SQL, column-specific UPDATE scope, sequence usage, function EXECUTE, default privileges, RLS interactions, and all transaction paths still require explicit review. No grant list can be safely derived from this scan alone. |
| Security finding | `server.mjs` constructs one Event Core pool from `DATABASE_URL`; no separate migration identity is established by the inspected runtime. AP-01 §15.7 still records role/grant inventory MISSING / NOT ACCEPTED. The runtime role's `SELECT` on `public.key_schema_migrations` is also not granted by the migration runner and remains an explicit readiness prerequisite. |
| Evidence | Active composition: `server.mjs` SHA `afff8d5f8c428a98d81355433bc9bf180688f7d2`; `first-slice-crm-runtime.mjs` SHA `104b8fe95cbe3d41fe1b614781674e4966131b4f`; migration readiness query: `migration-readiness.mjs` (read-only `SELECT version, filename, checksum_sha256 FROM public.key_schema_migrations`). Candidate relation scan covered 19 active runtime modules, including ingress, auth/session, CRM, catalogue, Buyer Matching and contact-identity repositories. |
| Authorization boundary | No roles, grants, SQL, migrations or credentials were changed. No database connection or privilege probe was executed. Do not add a blanket grant or speculative runtime-role grant script. The exact credential and final column/table/sequence/function privilege contract remain required before acceptance. |
| Next action | Complete the column-level and sequence/function query inventory for the active first-slice runtime, then present the narrow grant contract for explicit owner approval and execute positive/negative privilege probes only against an approved disposable PostgreSQL target with the exact runtime credential. Until then, keep `/ready` fail-closed and staging blocked. Preserve the Railway 7844 egress/cost and no-resource/no-billable boundaries. |

### AP-01 §15.7 runtime query/privilege inventory — column and function pass (2026-12-28)

**Status: PARTIAL STATIC INVENTORY / GRANT CONTRACT NOT READY.** This pass advances the active next action from relation/verb discovery to column-level query review. It does not authorize role creation, grants, credentials, database access or migration execution.

**Exact source scope reviewed**

Active server composition and readiness:
- `server.mjs` — `afff8d5f8c428a98d81355433bc9bf180688f7d2`
- `first-slice-crm-runtime.mjs` — `104b8fe95cbe3d41fe1b614781674e4966131b4f`
- `migration-readiness.mjs` — `aec5a1d8b00ac62fad1f3d8d46081986f765a6c6`

Active CRM/auth SQL modules:
- `crm-repository.mjs` — `f3e7e1d079271ac1a1ab3bca16dd857d3426bb24`
- `lead-assignment-repository.mjs` — `492b7193807b4f1678bc0f3a5b3f469e99438f8d`
- `lead-scope-repository.mjs` — `6dd86170be6b8c3a6b84e61c9884d82edfe05a9e`
- `task-scope-repository.mjs` — `c57806db0b867daf9cd6bde4a643ed537009da6d`
- `contact-scope-repository.mjs` — `16d95c680c2d41ca9fedbcb68c7ce08dca78d3a3`
- `manual-lead-repository.mjs` — `863fefc862b0a926919299962454628369f49088`
- `employee-directory-repository.mjs` — `303e55ab8b61b20105f445311fbae78fc2a9d358`
- `real-estate-catalog-repository.mjs` — `12da4a34821670ed2babbaedb555c8cdab687a4f`
- `buyer-matching-repository.mjs` — `f89dc516932243273c206c53c418688fcfb7299f`
- `contact-identity-review-repository.mjs` — `db52154c04acc508938b77caa585aefc0c903965`
- `employee-login-credential-reader.mjs` — `f1f4babfd0c1ddc4fffe512fc1a5e59563c8743e`
- `login-rate-limiter.mjs` — `fcb2120aef9c6cd8a2bcf5c2d384533669337967`
- `auth-session-store.mjs` — `76e3b556330cd4d8aa7a8cbee612f7525aeb26a9`
- `employee-first-login-repository.mjs` — `02258251f01d191280934cf51a1282778ca6cae5`
- `employee-credential-repository.mjs` — `c5f22fd25259bd148ac189d3f577a6f59ec0b4b0`

The runtime composes these repositories over one `DATABASE_URL` pool. The inventory is limited to modules imported by the active first-slice composition and auth/credential composition; source-present but dormant repositories are excluded.

**Column-level operation map (observed SQL, not yet a grant script)**

| Relation | Observed operations and referenced column groups |
|---|---|
| `key_users` | SELECT identity/authorization fields (`id, role, active`) and directory fields (`display_name, email`); INSERT `email, display_name, role, active`; UPDATE `active, updated_at`. |
| `key_user_credentials` | SELECT `user_id, username, username_normalized, password_hash, version, must_change_password, temporary_password_expires_at, activated_at`; INSERT `user_id, username, password_hash, provisioned_by, updated_by, idempotency_key, version, last_request_id`; UPDATE password/activation lifecycle fields including `password_hash, activated_at, password_changed_at, must_change_password, temporary_password_expires_at, updated_by, version, last_request_id`. |
| `key_user_activation_tokens` | SELECT token identity, purpose, expiry, consumption and revocation state; INSERT token hash, owner, purpose, creator, expiry and request identifiers; UPDATE `revoked_at, revoked_by, consumed_at, consumed_by, last_request_id`. |
| `key_user_auth_challenges` | SELECT challenge identity, user, purpose, token hash, credential version, expiry, failed-attempt and consumption state; INSERT challenge fields; UPDATE `failed_attempts, consumed_at, last_request_id`. |
| `key_user_mfa` | SELECT `user_id, state` through the credential reader only. No MFA write path is composed in the current first-slice runtime. |
| `key_sessions` | INSERT `user_id, token_hash, csrf_token_hash, expires_at, idle_expires_at`; SELECT session/user/CSRF state; UPDATE `last_seen_at, idle_expires_at, revoked_at`. |
| `key_login_rate_limit_buckets` | INSERT `bucket_hash, window_started_at, attempts, blocked_until, updated_at`; ON CONFLICT DO UPDATE `window_started_at, attempts, blocked_until, updated_at`; SELECT conflict-expression/RETURNING fields including `bucket_hash, window_started_at, attempts, blocked_until`; bounded DELETE selects/returns `bucket_hash`. |
| `key_leads` | SELECT lead identity, contact, request/source/channel, operational and qualification fields, assignment and lifecycle versions; INSERT manual-ingress fields; UPDATE `status, lifecycle_version, updated_at, responsible_user_id, assignment_version`. |
| `key_lead_status_commands`, `key_lead_assignment_commands` | SELECT/INSERT idempotency `actor_id, request_id, payload_hash, result`. |
| `key_lead_assignments`, `key_task_assignments` | INSERT assignment history: lead/task IDs, previous/new assignee, actor, request ID and reason where applicable. |
| `key_tasks` | SELECT task identity, lead/contact/interaction links, title, assignee/creator, due date, priority, status, timestamps and assignment version; INSERT task fields; UPDATE assignee/status, assignment version and updated timestamp. |
| `key_interactions` | SELECT interaction/task idempotency projection; INSERT contact/lead/actor, idempotency key, channel/direction, outcome/notes and occurrence timestamp. |
| `key_audit_events` | SELECT activity/audit projection fields; INSERT actor, event/entity identity, before/after JSON, request ID and occurrence timestamp. No UPDATE/DELETE issued by the active runtime SQL inventory. |
| `key_contacts` | SELECT contact identity/name/timestamps and merge state; UPDATE merge target, merge timestamp/actor, active merge event and updated timestamp. |
| `key_contact_identity_roots`, `key_contact_identity_point_values`, `key_contact_points` | SELECT root/contact identity, point kind/value, display-value arrays, primary/order metadata and timestamps. |
| `key_contact_identity_review_cases` | SELECT review identity, lead/provisional contact, status, summary and timestamps; UPDATE resolution status/actor/time/request/survivor/merge-event fields. |
| `key_contact_identity_review_candidates` | SELECT candidate contact, review-case link and matched kinds. |
| `key_contact_merge_events` | SELECT merge/unmerge event identity, actor, source/target, action, request/hash, reversal and review-case links; INSERT merge/unmerge event fields. |
| `key_catalog_commands` | INSERT/SELECT/UPDATE command idempotency, type, payload hash, entity ID, response snapshot and completion timestamp. |
| `key_developers`, `key_projects` | SELECT IDs and status for catalogue parent validation; catalogue list/detail queries also read displayed developer/project fields. |
| `key_properties` | SELECT matching/catalogue fields including project link, unit/building/section, rooms/area/floors, price/currency/finishing/layout, external availability/source/check time and update timestamp; catalogue create/update paths use dynamically assembled INSERT/UPDATE statements. |
| `key_property_history` | INSERT property/actor/event identity and before/after JSON. |
| `key_buyer_requirements` | SELECT/UPDATE requirement rows and their matching criteria/metadata. Some paths use `SELECT *`; the precise column set therefore remains schema-dependent until the query is narrowed or every current table column is reviewed. |
| `key_buyer_shortlist_items` | SELECT/INSERT/UPDATE shortlist identity, requirement/property links, status, position, note, creator/updater and timestamps. Some paths use `SELECT *`, `RETURNING *` and a dynamically assembled UPDATE; exact per-column grants are not yet derivable safely. |
| `key_calendar_events`, `key_calendar_event_properties` | Conditional SELECT-only held-showing/property evidence lookup. The code first checks `to_regclass('key_calendar_event_properties')`; these tables are not written by this active runtime path. |
| `public.key_schema_migrations` | Readiness-only SELECT of `version, filename, checksum_sha256`; this is the explicit missing runtime privilege identified in PR #374/AP-01. |

**PostgreSQL column-privilege interpretation**

Column-level SELECT is also required for columns read in WHERE/JOIN predicates, ON CONFLICT expressions and RETURNING clauses; INSERT/UPDATE privileges alone do not satisfy those reads. In particular, the rate-limit upsert reads existing bucket state and returns `blocked_until`. Queries using `SELECT *` or `RETURNING *` cannot be safely represented by a narrow selected-column grant without first resolving the wildcard.

**Sequence and function findings**

- No explicit `nextval`, `currval`, `setval` or `lastval` call was found in the reviewed active SQL modules. This does **not** establish that no implicit sequence privilege is needed: table defaults and migration DDL still need to be inspected relation-by-relation.
- No application-defined `CREATE FUNCTION`/`CREATE PROCEDURE` or explicit application-schema function invocation was found in this active module scan.
- Observed SQL function calls are PostgreSQL built-ins/catalog functions, including `pg_advisory_xact_lock`, `hashtextextended`, `gen_random_uuid`, `now`, `make_interval`, `transaction_timestamp`, `date_trunc`, `json_agg`, `json_build_object`, `jsonb_build_object`, `array_agg`, `cardinality`, `regexp_replace`, `btrim`, `nullif`, `coalesce`, `replace`, `lower`, `to_regclass` and `count`. Effective EXECUTE privileges and function schema/ownership still require verification against the actual PostgreSQL 16 target; do not assume from function names alone.
- Trigger functions, defaults, generated columns, foreign-key cascades and migration-owned objects are not fully represented by repository query text. They remain part of the schema-level privilege/dependency review.

**Blocking incompleteness before a narrow grant contract can be presented**

1. Resolve every `SELECT *`/`RETURNING *` and dynamically assembled SQL branch in Buyer Matching and catalogue repositories to an explicit column inventory, or deliberately retain table-level SELECT for those exact relations with a documented reason.
2. Trace all dynamic cursor/filter/projection branches and every SQL call in the active runtime; record columns used in SELECT lists, joins, predicates, ordering, INSERT/UPDATE targets, RETURNING clauses and conflict-update expressions.
3. Inspect active manifest migrations 001–028 for serial/identity/default expressions, sequence ownership, extension/function schemas, trigger functions, generated columns, foreign-key cascades and default privileges. Distinguish implicit default/trigger behavior from direct runtime function calls.
4. Verify the active runtime's complete module import graph and all query-bearing helper modules, including auth-session, credential provisioning/deactivation and any repository called indirectly. Reconcile this against the exact runtime composition SHA above.
5. Derive separate positive and negative probes for the runtime login role and migration role. Runtime must not inherit schema-owner rights; no CREATE/ALTER/DROP, role escalation, trigger disabling, protected-history UPDATE/DELETE/TRUNCATE or unrelated-schema access. Positive probes must cover every required read/write and sequence/function dependency.

**Disposition:** the table/verb inventory is refined and a first column-level map is recorded. It is not complete enough to author GRANT/REVOKE SQL. AP-01 §15.7 remains **MISSING / NOT ACCEPTED**; the exact runtime credential and a disposable PostgreSQL 16 target are not available/approved in this pass. Keep readiness fail-closed, staging blocked, and the Railway 7844 no-resource/no-billable boundary unchanged.

**Next action:** close items 1–4 above from static source and manifest evidence, then produce a reviewable least-privilege contract for owner approval. Do not execute grants or privilege probes until the target is an approved disposable PostgreSQL 16 instance and the exact runtime credential is supplied through the approved secret path.

### AP-01 §15.7 runtime query/DDL dependency reconciliation — active server and trigger closure (2026-12-28)

**Status: STATIC INVENTORY ADVANCED / OWNER REVIEW STILL REQUIRED.** This pass reconciles the first-slice inventory with the actual server.mjs import graph, resolves the two Buyer Matching wildcard tables against migrations 024/025, and traces active trigger dependencies. No role, credential, grant, migration, database or infrastructure was changed.

**Authoritative active composition**

server.mjs SHA afff8d5f8c428a98d81355433bc9bf180688f7d2 constructs exactly one PostgreSQL pool from DATABASE_URL and mounts:
- external lead ingress via repository.mjs and contact-identity intake;
- employee login, first-login password change, logout, provisioning and deactivation via the employee-auth/credential runtimes;
- first-slice CRM via first-slice-crm-runtime.mjs;
- hourly expired login-bucket cleanup;
- read-only migration readiness.
Voice transcription does not use this PostgreSQL pool. The mounted MFA handler is deliberately deferred and returns mfa_deferred; it does not initialize or write MFA state. Background-job workers, workflow orchestration, finance/deal modules and other source-present repositories are not imported by this active server composition and must not be silently added to this grant scope.

The first-slice CRM composition imports the lead, task, contact, CRM, assignment, manual-ingress, employee-directory, real-estate catalogue, Buyer Matching and contact-identity review repositories. The auth composition imports the credential reader, login rate limiter, session store and first-login repository. Provisioning/deactivation are separately mounted from the credential runtime. The migration-readiness handler is read-only.

**Resolved wildcard relations**

Migration 024 defines the complete current schema for both wildcard relations; migration 025 adds two columns to the requirement relation.

- key_buyer_requirements currently has 22 columns: id, lead_id, property_type, city, districts, budget_min, budget_max, rooms_min, rooms_max, area_min_sqm, area_max_sqm, payment_methods, mortgage_preferred, desired_move_in, notes, status, created_by, updated_by, created_at, updated_at, property_type_explicit, criterion_importance.
- key_buyer_shortlist_items currently has 10 columns: id, requirement_id, property_id, status, position, note, created_by, updated_by, created_at, updated_at.

The repository intentionally uses SELECT * and RETURNING * for reads, row-locking and result projection on these two relations. Requirement writes are dynamically assembled from the fixed REQUIREMENT_FIELDS allowlist (16 user-controlled fields), with lead_id, created_by, updated_by added on insert and updated_by, updated_at on update. Shortlist writes use the fixed status, position, note allowlist plus creator/updater metadata. Until the code is changed to explicit projections, the narrow and reviewable interim privilege option is table-level SELECT on only these two named relations, with INSERT/UPDATE grants restricted to the actual write columns. This is a proposed exception for owner review, not an authorization to grant it. It is not a reason to grant SELECT on every table in the schema.

**Catalogue dynamic SQL closure**

The catalogue repository's table names and column lists are selected only from the fixed SPECS map:
- key_developers: explicit projection id,name,legal_name,website,phone,email,description,status,created_by,updated_by,created_at,updated_at,version.
- key_projects: explicit projection id,developer_id,name,city,address,description,website,status,created_by,updated_by,created_at,updated_at,version.
- key_properties: explicit projection id,project_id,building,section,unit_number,rooms,area_sqm,floor,floors_total,price,currency,finishing,layout_url,description,external_availability,source_kind,source_label,source_note,availability_checked_at,price_checked_at,created_by,updated_by,created_at,updated_at,version.

Dynamic INSERT/UPDATE columns are derived from the corresponding fixed per-kind field allowlists after validation; they are not arbitrary caller-supplied SQL identifiers. Catalogue list filters additionally read key_projects.name, key_projects.city, key_developers.status, key_projects.status and key_properties.external_availability. Parent validation uses SELECT on the developer/project IDs and statuses. Property history and audit inserts are separate writes. These fixed projections allow a column-level candidate contract for catalogue relations; they do not justify broad schema SELECT.

**Active trigger and implicit database dependency map**

The manifest migrations show three bigserial columns across the full 001–028 schema:
- key_lead_events.id from migration 001;
- key_audit_events.id from migration 005;
- key_background_job_attempts.id from migration 021.

Only key_audit_events is written by the active first-slice server path and its active table-trigger functions. Therefore key_audit_events_id_seq is the only sequence currently evidenced as required by this active runtime scope. The other two sequences belong to source-present legacy/background-job tables not written by the mounted server composition; do not grant them to this runtime unless that composition changes. The active INSERT paths rely on the audit table's default-generated ID; the eventual contract must include the minimum required sequence privilege (candidate: USAGE, not UPDATE/SELECT by assumption) and prove it on PostgreSQL 16.

Relevant active trigger behavior from migrations 006, 014, 019, 023 and 028:
- key_audit_events: rejects UPDATE, DELETE and TRUNCATE; no cross-table SQL in the trigger function.
- key_user_credentials and key_user_activation_tokens: enforce immutable/monotonic credential and one-time-token transitions; audit triggers INSERT into key_audit_events.
- key_user_auth_challenges: enforces append-only/monotonic challenge transitions; audit trigger INSERTs into key_audit_events.
- key_property_history: rejects UPDATE, DELETE and TRUNCATE.
- key_catalog_commands: permits only the defined one-time completion transition; rejects DELETE and TRUNCATE.
- key_contact_identity_review_cases: transition guard reads key_contact_merge_events, key_contacts, key_contact_identity_roots and key_contact_identity_review_candidates.
- key_contact_merge_events: insert guard reads key_users, key_contact_identity_review_cases, key_contact_identity_review_candidates, key_contact_identity_roots, key_contacts and prior key_contact_merge_events; append-audit trigger INSERTs into key_audit_events; immutable-history triggers reject UPDATE/DELETE/TRUNCATE.
- key_contacts: merge-cycle and pointer-transition guards read key_contacts and key_contact_merge_events.

These trigger-side reads/writes are part of the effective runtime query graph even though they are not issued by JavaScript repository SQL. The listed PL/pgSQL functions are not declared SECURITY DEFINER; no SECURITY DEFINER, explicit GRANT/REVOKE, or ALTER DEFAULT PRIVILEGES statement was found in the reviewed canonical migrations. Do not assume trigger behavior proves the runtime role's effective rights: verify function execution, invoker semantics, relation privileges and protected-history denials on the approved PostgreSQL 16 target. Migration 018 MFA triggers are not in the active write path because the mounted MFA handler is deferred. Migration 021 background-job triggers are likewise outside the active server composition.

**Defaults, extension and built-in function scope**

Migration 001 installs pgcrypto; UUID defaults across the schema use gen_random_uuid(). Active server operations also invoke PostgreSQL built-ins such as pg_advisory_xact_lock and hashtextextended, and the readiness path uses to_regclass. No application-owned function is called directly from the reviewed JavaScript query text. The actual PostgreSQL 16 target must still confirm function resolution/schema and effective EXECUTE privileges, extension ownership, and the behavior of defaults under the runtime identity. Do not issue speculative grants on public functions or extension objects.

**Candidate least-privilege implications (not a grant script)**

1. Preserve the existing relation/column inventory, but add trigger-side dependencies above; trigger-internal INSERT into key_audit_events and SELECTs from contact-identity relations are mandatory parts of the path.
2. Keep table-level SELECT, if needed, confined to key_buyer_requirements and key_buyer_shortlist_items while wildcards remain. Use explicit column privileges for other relations wherever feasible.
3. Candidate sequence privilege is USAGE on public.key_audit_events_id_seq only. Validate whether any additional sequence is actually reached by an active route before including it.
4. Keep MFA writes, background-job queue writes, legacy lead-event writes and workflow/finance/deal permissions out of this runtime contract unless the active server composition is explicitly expanded.
5. The readiness prerequisite remains a separate read-only SELECT on public.key_schema_migrations(version, filename, checksum_sha256); it is not permission to read the entire migration ledger table or alter it.
6. Build a route-to-query matrix for the remaining active modules and enumerate all predicate/join/order/RETURNING columns, including helper queries and trigger internals. Then review each proposed privilege against a positive operation and a negative denial probe.

**Disposition:** the wildcard schemas and active server boundary are now reconciled; the active sequence candidate and trigger-side relation dependencies are identified. The full route/query-to-column matrix and exact PostgreSQL effective-privilege evidence are still incomplete. AP-01 §15.7 remains **MISSING / NOT ACCEPTED**. No GRANT/REVOKE SQL is authorized. /ready stays fail-closed; staging remains blocked; Railway 7844 egress/cost and no-resource/no-billable boundaries remain unchanged.

**Next action:** complete the route-to-query matrix for the active modules, review all column privileges including WHERE/JOIN/ORDER/RETURNING and trigger-internal access, then prepare a least-privilege contract for explicit owner approval. Only after approval and provision of an approved disposable PostgreSQL 16 target plus exact runtime credential may positive/negative probes run.

### AP-01 §15.7 active route-to-query matrix — module-level reconciliation (2026-12-28)

**Status: STATIC ROUTE/QUERY MATRIX RECORDED / COLUMN CONTRACT STILL UNDER REVIEW.** This pass follows the actual mounted server routes through their active repository/helper modules and records relation-level operations plus the important query-column groups. It does not create SQL grants or execute a database probe.

| Active route / subsystem | Active module path(s) | Relation operations and privilege-relevant details |
|---|---|---|
| External form lead ingress | server.mjs → repository.mjs → contact-identity-intake.mjs | key_leads SELECT by provider/submission_id and raw_metadata requestHash; INSERT lead attribution, contact and request fields. Contact intake uses advisory lock, SELECT key_contact_points joined to key_contact_identity_roots for normalized phone/email matches, INSERT key_contacts, key_contact_points, key_contact_identity_review_cases and key_contact_identity_review_candidates. |
| Employee login | employee-login-runtime.mjs → employee-login-credential-reader.mjs, employee-login-service.mjs, login-rate-limiter.mjs, auth-session-store.mjs | key_user_credentials and key_users SELECT for normalized username, password hash, credential version, first-login state, user role/active; key_user_mfa SELECT state only. key_login_rate_limit_buckets INSERT/ON CONFLICT UPDATE/SELECT conflict state and bounded DELETE/RETURNING bucket_hash. key_sessions INSERT, SELECT token/CSRF/expiry state, UPDATE last_seen_at/idle_expires_at/revoked_at; session events INSERT key_audit_events. |
| First-login password change | employee-login-runtime.mjs → employee-first-login-repository.mjs | key_user_auth_challenges SELECT/INSERT/UPDATE (failed_attempts, consumed_at, last_request_id); key_users and key_user_credentials SELECT under row locks; key_user_credentials UPDATE password_hash, must_change_password, temporary_password_expires_at, password_changed_at, updated_by, version, last_request_id; key_sessions UPDATE revocation; key_audit_events INSERT. |
| Employee provisioning / activation / reset / deactivation | server.mjs → employee-credential-runtime.mjs → employee-credential-repository.mjs | key_users SELECT/INSERT/UPDATE active; key_user_credentials SELECT/INSERT/UPDATE credential and provisioning lifecycle fields; key_user_activation_tokens SELECT/INSERT/UPDATE token lifecycle; key_user_auth_challenges UPDATE consumption; key_sessions UPDATE revocation; key_audit_events INSERT. Idempotency and token lookups require predicate columns as well as returned columns. |
| Employee logout and principal resolution | employee-login-runtime.mjs → auth-session-store.mjs and server.mjs principal resolver | key_sessions SELECT/UPDATE token_hash, user_id, csrf_token_hash, expires_at, idle_expires_at, revoked_at, last_seen_at; key_users SELECT id, role, active; key_audit_events INSERT for revocation/session events. |
| Lead lists, detail and manager workload | first-slice-crm-runtime.mjs → lead-scope-repository.mjs; crm-http.mjs → crm-repository.mjs | key_leads SELECT projection plus responsible_user_id, received_at/lead_id cursor, status/qualification/next-action fields; key_contact_identity_roots, key_contacts, key_contact_identity_point_values SELECT for contact projection. Manager workload also SELECT key_users (agent/manager identity, display_name/email) and key_tasks (assigned_to, status, due_at, lead_id). |
| Lead status transition | crm-repository.mjs | key_users SELECT id/role/active; key_leads SELECT lead_id/status/lifecycle_version/responsible_user_id and UPDATE status/lifecycle_version/updated_at; key_tasks SELECT id by lead/status to block close; key_lead_status_commands SELECT/INSERT actor_id/request_id/payload_hash/result; key_audit_events INSERT. |
| Interaction and next-task creation; activity timeline | crm-repository.mjs | key_leads SELECT lead/contact/assignee; key_interactions SELECT/INSERT interaction identity, actor, idempotency, channel/direction/outcome/notes/occurred_at; key_tasks SELECT/INSERT task fields and interaction link; key_contacts SELECT id; key_users SELECT id/active and directory display name; key_audit_events SELECT for idempotency/timeline and INSERT audit records. |
| Lead/task assignment and handoff | lead-assignment-repository.mjs | key_users SELECT id/role/active; key_leads SELECT/UPDATE responsible_user_id/assignment_version/updated_at; key_tasks SELECT/UPDATE assignee, due_at, priority, status, assignment_version; key_lead_assignment_commands and key_lead_assignments INSERT/SELECT idempotency and assignment history; key_task_assignments INSERT history; key_audit_events INSERT. |
| Task list and status transition | task-scope-repository.mjs | key_tasks SELECT task projection and predicate/cursor fields; key_leads SELECT lead link, responsible_user_id and scope predicates; key_tasks UPDATE status/assignment_version/updated_at with RETURNING projection; key_audit_events INSERT. |
| Contact detail and lead relation projections | contact-scope-repository.mjs; crm-repository.mjs | key_contact_identity_roots SELECT id/root_id; key_contacts SELECT id/name/created_at/updated_at and merge state; key_contact_identity_point_values SELECT contact_id/kind/display_values; key_leads SELECT lead_id/contact_id/responsible_user_id; key_tasks SELECT task summary fields where the role/scope allows. |
| Employee directory | employee-directory-repository.mjs | key_users SELECT manager identity/role/active and active agent id/display_name/email; EXISTS predicate is also a read dependency. |
| Developer/project/property catalogue | real-estate-catalog-repository.mjs | key_developers, key_projects, key_properties SELECT explicit SPECS projections and search/filter/order columns; INSERT/UPDATE only allowlisted per-kind fields plus actor/timestamp/version fields. key_catalog_commands INSERT/SELECT/UPDATE idempotency/completion; key_property_history INSERT; key_audit_events INSERT. Parent checks read developer/project id/status. |
| Buyer requirements and shortlist | buyer-matching-repository.mjs | key_leads SELECT scope/purchase type; key_buyer_requirements SELECT * / INSERT / UPDATE / RETURNING *; key_buyer_shortlist_items SELECT * / INSERT / UPDATE / RETURNING *; key_properties, key_projects, key_developers SELECT candidate and availability columns; key_audit_events INSERT. Full wildcard schemas and proposed exact-table SELECT exception are recorded in the preceding AP-01 addendum. |
| Contact identity review, merge and unmerge | contact-identity-review-repository.mjs plus migration 028 trigger functions | key_users SELECT id/role/active; key_contact_identity_review_cases SELECT/UPDATE transition fields; key_contact_identity_review_candidates SELECT candidate/contact/review-case fields; key_contact_identity_roots SELECT id/root_id; key_contacts SELECT/UPDATE merge pointer and identity fields; key_contact_points SELECT display values/kind/order; key_contact_merge_events SELECT/INSERT immutable event fields; key_audit_events INSERT. Trigger-side reads from these relations are recorded above. |
| Login rate-limit cleanup | login-rate-limit-cleanup-scheduler.mjs → login-rate-limiter.mjs | key_login_rate_limit_buckets bounded DELETE driven by updated_at/blocked_until and RETURNING bucket_hash. No other background queue table is used by this scheduler. |
| Migration readiness | migration-readiness.mjs | SELECT only version, filename, checksum_sha256 from public.key_schema_migrations, ordered by version. This exact column-level read is the outstanding PR #374 readiness prerequisite. |

**Conditional showing-evidence query is not part of current manifest schema**

Buyer Matching contains a conditional held-showing evidence lookup that first calls to_regclass('key_calendar_event_properties') and only then queries key_calendar_events/key_calendar_event_properties. Neither relation is created by the current canonical migration manifest 001–028 reviewed in this pass. On a database containing only that manifest, the path fails closed before querying the absent relations. Do not add these relations to the current runtime grant contract. If a later accepted migration introduces them, re-open this row against that migration and its exact schema before granting anything.

**Query-shape and SQL feature reconciliation**

- Dynamic SQL identifiers are constrained to fixed allowlists in the catalogue SPECS and Buyer Matching REQUIREMENT_FIELDS/shortlist field validators. The remaining dynamic SQL is limited to validated columns, predicates, cursor clauses and bounded values; no caller-provided identifier is interpolated directly.
- Required read privilege columns include not only SELECT projections but also WHERE, JOIN, EXISTS, ON CONFLICT, ORDER BY, row-locking and RETURNING references. UPDATE predicates and ON CONFLICT expressions can require SELECT on existing-row columns in addition to UPDATE on assigned columns.
- The active SQL uses transactions and row locks (FOR UPDATE/FOR SHARE, including scoped OF clauses), advisory transaction locks, bounded cursor/order predicates, and data-modifying CTEs. No explicit TRUNCATE, DDL, role management or sequence mutation is issued by the active JavaScript runtime.
- The active runtime writes audit events across multiple business/auth routes. The audit table's bigserial default means the sequence dependency identified in the preceding addendum must be included in the eventual positive probe. Trigger-side audit inserts must be tested separately from direct repository audit inserts.
- No current active route writes key_lead_events or key_background_jobs/key_background_job_attempts. Their sequences remain outside this runtime grant scope. The employee MFA handler is mounted only as a deferred 404 response and does not write key_user_mfa; the credential reader's left join reads m.state only.

**Remaining blockers to a reviewable grant contract**

1. Convert this route/relation matrix into an exact per-column privilege matrix, including all WHERE/JOIN/EXISTS/ORDER BY/ON CONFLICT/RETURNING fields and row-locking reads. Cross-check each row against the current migration DDL, not only repository SQL.
2. Keep the two Buyer Matching wildcard tables as explicit table-level SELECT exceptions only if the owner accepts that tradeoff; otherwise narrow the repository projections first, then regenerate the matrix.
3. Reconcile all active trigger functions and their invoker-side cross-table reads/writes against the same column matrix. Verify PostgreSQL's trigger/function privilege behavior on the approved target instead of inferring it from source.
4. Verify the exact sequence name/ownership and minimum USAGE behavior for the active audit default on PostgreSQL 16. Confirm extension/function resolution and effective EXECUTE without granting blanket function privileges.
5. Present a role separation contract for the migration identity and runtime identity, including negative probes for protected audit/history mutation, TRUNCATE, DDL, role escalation, trigger disabling and unrelated schema access.

**Disposition:** the active route-to-query relation map is now recorded and the conditional calendar-evidence path is excluded from the current 001–028 schema scope. This is not yet a complete per-column grant list or effective privilege proof. AP-01 §15.7 remains **MISSING / NOT ACCEPTED**; no GRANT/REVOKE SQL or privilege probes are authorized. Keep /ready fail-closed, staging blocked, and the Railway 7844 no-resource/no-billable boundary unchanged.

**Next action:** derive the exact per-column matrix from the active route/query sources and migrations, resolve any remaining dynamic/wildcard projections, and prepare the least-privilege contract for explicit owner approval. Do not provision a database or submit secrets; wait for explicit approval of the disposable PostgreSQL 16 target and runtime credential.

### AP-01 §15.7 candidate per-column privilege matrix — source/DDL reconciliation (2026-12-28)

**Status: REVIEWABLE CANDIDATE MATRIX / NOT APPROVED FOR EXECUTION.** The following is the conservative static privilege candidate for the active server composition recorded above. It distinguishes direct SQL projections, predicate/join/locking reads, writes, RETURNING requirements and trigger-side dependencies. It is not GRANT SQL and does not prove effective privileges on PostgreSQL 16.

| Relation | Candidate SELECT/read columns | Candidate write columns and operations |
|---|---|---|
| public.key_users | id, role, active, display_name, email (including WHERE/EXISTS/JOIN and RETURNING id) | INSERT email, display_name, role, active; UPDATE active, updated_at |
| public.key_user_credentials | user_id, username, username_normalized, password_hash, activated_at, password_changed_at, provisioned_by, updated_by, idempotency_key, version, last_request_id, must_change_password, temporary_password_expires_at | INSERT user_id, username, password_hash, provisioned_by, updated_by, idempotency_key, version, last_request_id; UPDATE password_hash, activated_at, password_changed_at, must_change_password, temporary_password_expires_at, updated_by, version, last_request_id |
| public.key_user_activation_tokens | id, user_id, purpose, token_hash, created_by, created_at, expires_at, consumed_at, consumed_by, revoked_at, revoked_by, request_id, last_request_id | INSERT user_id, purpose, token_hash, created_by, expires_at, request_id, last_request_id; UPDATE consumed_at, consumed_by, revoked_at, revoked_by, last_request_id |
| public.key_user_auth_challenges | id, user_id, purpose, token_hash, expires_at, consumed_at, failed_attempts, created_at, credential_version, last_request_id | INSERT user_id, purpose, token_hash, expires_at, credential_version, last_request_id; UPDATE failed_attempts, consumed_at, last_request_id |
| public.key_user_mfa | user_id, state only (credential-reader join); no active write path | NONE in the mounted first slice; MFA handler returns deferred response |
| public.key_sessions | id, user_id, token_hash, csrf_token_hash, created_at, expires_at, idle_expires_at, revoked_at, last_seen_at | INSERT user_id, token_hash, csrf_token_hash, expires_at, idle_expires_at; UPDATE last_seen_at, idle_expires_at, revoked_at |
| public.key_login_rate_limit_buckets | bucket_hash, window_started_at, attempts, blocked_until, updated_at (including ON CONFLICT expressions, pruning predicates and RETURNING) | INSERT bucket_hash, window_started_at, attempts, blocked_until, updated_at; ON CONFLICT UPDATE window_started_at, attempts, blocked_until, updated_at; bounded DELETE |
| public.key_leads | lead_id, contact_id, provider, submission_id, raw_metadata, external_lead_id, received_at, request_type, source, channel, utm_source, utm_medium, utm_campaign, utm_content, utm_term, yclid, landing_page, property, interest_type, interest, status, lifecycle_version, qualification_status, disqualification_reason, responsible_user_id, next_action, next_action_at, assignment_version | INSERT lead_id, contact_id, provider, submission_id, external_lead_id, received_at, request_type, source, channel, utm_source, utm_medium, utm_campaign, utm_content, utm_term, yclid, landing_page, property, interest_type, interest, status, raw_metadata, created_at, updated_at; UPDATE status, lifecycle_version, updated_at, responsible_user_id, assignment_version |
| public.key_lead_status_commands | actor_id, request_id, payload_hash, result | INSERT actor_id, request_id, payload_hash, result |
| public.key_lead_assignment_commands | actor_id, request_id, payload_hash, result | INSERT actor_id, request_id, payload_hash, result |
| public.key_lead_assignments | no active SELECT observed | INSERT lead_id, previous_assignee_id, new_assignee_id, actor_id, request_id, reason |
| public.key_task_assignments | no active SELECT observed | INSERT task_id, lead_id, previous_assignee_id, new_assignee_id, actor_id, request_id |
| public.key_tasks | id, contact_id, lead_id, interaction_id, title, description, assigned_to, created_by, due_at, priority, status, assignment_version, created_at, updated_at | INSERT contact_id, lead_id, interaction_id, title, description, assigned_to, created_by, due_at, priority; UPDATE assigned_to, status, assignment_version, updated_at |
| public.key_interactions | id, contact_id, lead_id, actor_id, idempotency_key, channel, direction, outcome, notes, occurred_at | INSERT contact_id, lead_id, actor_id, idempotency_key, channel, direction, outcome, notes, occurred_at |
| public.key_audit_events | id, actor_id, event_type, entity_type, entity_id, after_state, request_id, occurred_at (before_state is written but no active read was identified in the reviewed route set) | INSERT actor_id, event_type, entity_type, entity_id, before_state, after_state, request_id, occurred_at; no UPDATE/DELETE/TRUNCATE |
| public.key_contacts | id, name, phone, email, first_touch, last_paid_touch, created_at, updated_at, merged_into_contact_id, merged_at, merged_by, active_merge_event_id | INSERT name, phone, email, first_touch, last_paid_touch, created_at, updated_at; UPDATE merged_into_contact_id, merged_at, merged_by, active_merge_event_id, updated_at |
| public.key_contact_points | id, contact_id, kind, display_value, normalized_value, normalization_version, is_primary, created_at, updated_at | INSERT contact_id, kind, display_value, normalized_value, normalization_version, is_primary |
| public.key_contact_identity_roots (view) | id, root_id | NONE |
| public.key_contact_identity_point_values (view) | contact_id, kind, display_values | NONE |
| public.key_contact_identity_review_cases | id, lead_id, provisional_contact_id, status, match_summary, resolved_by, resolved_at, resolution_request_id, survivor_contact_id, merge_event_id, created_at | INSERT lead_id, provisional_contact_id, match_summary; UPDATE status, resolved_by, resolved_at, resolution_request_id, survivor_contact_id, merge_event_id |
| public.key_contact_identity_review_candidates | review_case_id, candidate_contact_id, matched_kinds, created_at | INSERT review_case_id, candidate_contact_id, matched_kinds |
| public.key_contact_merge_events | id, review_case_id, source_contact_id, target_contact_id, actor_id, action, request_id, request_hash, reverses_event_id, created_at | INSERT source_contact_id, target_contact_id, actor_id, action, request_id, request_hash, reverses_event_id, review_case_id; no UPDATE/DELETE/TRUNCATE |
| public.key_developers | id, name, legal_name, website, phone, email, description, status, created_by, updated_by, created_at, updated_at, version | INSERT/UPDATE only validated SPECS fields plus created_by/updated_by and version/update metadata |
| public.key_projects | id, developer_id, name, city, address, description, website, status, created_by, updated_by, created_at, updated_at, version | INSERT/UPDATE only validated SPECS fields plus created_by/updated_by and version/update metadata |
| public.key_properties | id, project_id, building, section, unit_number, rooms, area_sqm, floor, floors_total, price, currency, finishing, layout_url, description, external_availability, source_kind, source_label, source_note, availability_checked_at, price_checked_at, created_by, updated_by, created_at, updated_at, version | INSERT/UPDATE only validated SPECS fields plus created_by/updated_by and version/update metadata |
| public.key_property_history | no active SELECT observed | INSERT property_id, actor_id, event_type, before_state, after_state; no UPDATE/DELETE/TRUNCATE |
| public.key_catalog_commands | actor_id, request_id, command_type, payload_hash, entity_id, response_snapshot, completed_at | INSERT actor_id, request_id, command_type, payload_hash; UPDATE entity_id, response_snapshot, completed_at; no DELETE/TRUNCATE |
| public.key_buyer_requirements | table-level SELECT exception proposed because SELECT * / RETURNING * remain; current schema is 22 columns as enumerated above | INSERT allowlisted requirement fields plus lead_id, created_by, updated_by; UPDATE allowlisted requirement fields plus updated_by, updated_at |
| public.key_buyer_shortlist_items | table-level SELECT exception proposed because SELECT * / RETURNING * remain; current schema is 10 columns as enumerated above | INSERT requirement_id, property_id, position, note, created_by, updated_by; UPDATE status, position, note, updated_by, updated_at |
| public.key_schema_migrations | version, filename, checksum_sha256 only | NONE |

**Interpretation and exceptions**

1. This is a conservative candidate set, not a fully generated SQL grant script. SELECT columns include predicate, join, EXISTS, sort, ON CONFLICT, row-locking and RETURNING dependencies where identified. The final contract must still compare every exact query and trigger statement against the exact DDL version.
2. INSERT/UPDATE column grants are not interchangeable with SELECT. For example, INSERT ... RETURNING id requires the corresponding read privilege; UPDATE predicates and ON CONFLICT expressions can read old-row values. Keep those read columns in the candidate SELECT set.
3. key_contact_identity_roots and key_contact_identity_point_values are ordinary PostgreSQL views created without SECURITY INVOKER. Under PostgreSQL's default view security behavior, reads through these views use the view owner's underlying table privileges; the runtime needs SELECT on the views for its direct queries. This does not remove direct SELECT requirements on key_contacts/key_contact_points where repositories or trigger functions query those base tables themselves. Confirm view owner, options and actual PostgreSQL 16 behavior on the approved target.
4. Trigger functions in migrations 006, 014, 019, 023 and 028 run in the same DML transaction. They add direct audit INSERT and contact-identity cross-table reads to the effective path. The current source does not mark them SECURITY DEFINER. Exact trigger function invocation and relation privilege semantics still require controlled target verification; do not infer a grant solely from the JavaScript SQL.
5. The candidate for key_audit_events_id_seq is USAGE only, because the active INSERT paths rely on the bigserial default. No active runtime use of key_lead_events_id_seq or key_background_job_attempts_id_seq was found. Validate exact sequence ownership and privilege checks on PostgreSQL 16.
6. No explicit function EXECUTE grant candidate is included. Built-in function availability, pgcrypto/gen_random_uuid resolution, advisory-lock functions and trigger execution must be verified without blanket PUBLIC/schema grants.
7. No candidate rights are included for absent calendar relations, inactive background-job/workflow modules, finance/deal modules, or legacy lead-event writes. If the server composition changes, recalculate the scope.
8. The runtime also needs USAGE on schema public to resolve the named relations. PostgreSQL commonly grants this to PUBLIC by default, but the effective schema ACL must be inspected on the exact target; include only USAGE if it is absent. Do not grant CREATE on public.

**Required negative privilege assertions for the runtime role**

- No CREATE on database or schema; no CREATE/ALTER/DROP on tables, views, sequences, functions, types or extensions.
- No role creation, membership changes, SET ROLE escalation, ownership changes, or ability to disable/drop triggers.
- No UPDATE/DELETE/TRUNCATE on append-only audit, property history, contact merge history or immutable command/challenge history beyond explicitly validated state transitions.
- No access to unrelated schemas or tables; no sequence UPDATE/setval.
- No write path to MFA state, background-job queue, workflow/finance/deal tables or legacy lead-event ledger.
- Runtime must not own schema objects and must not be a superuser, database owner, schema owner or member of a privileged role.

**Required positive privilege assertions**

- Exercise every mounted route path and maintenance callback with the exact runtime identity: ingress/idempotency, login and rate limiting, session create/resolve/logout, first-login, provision/activate/reset/deactivate, lead/task/contact reads, status changes, interactions, assignment/handoff, catalogue CRUD, Buyer Matching CRUD/suggestions, contact identity review/merge/unmerge, audit timeline, and readiness ledger read.
- Exercise trigger-generated audit writes and contact-identity trigger validation, not only direct repository statements.
- Exercise audit sequence-backed inserts and every default-generated UUID path; verify the runtime can read exactly the three readiness ledger columns.
- Prove all negative assertions above using the same credential and database connection settings that the running service will use.

**Disposition:** this is the first reviewable per-column candidate, with two deliberately explicit table-level SELECT exceptions for Buyer Matching wildcards and one candidate sequence USAGE. It is not owner-approved and not empirically accepted. AP-01 §15.7 remains **MISSING / NOT ACCEPTED**. No SQL grants, role creation, secrets, database access or privilege probes are authorized by this document. Keep /ready fail-closed, staging blocked, and all no-resource/no-billable boundaries unchanged.

**Next action:** perform an independent source/DDL review of this candidate against the exact active module SHAs, then present the matrix to the owner for approval. Only after explicit approval and an approved disposable PostgreSQL 16 target with the exact runtime credential may a separate probe plan be executed.

### MVP-06 post-merge CI closure — PR #375 and PR #376 (2026-12-28)

**Status: POST-MERGE WORKFLOWS FINISHED; INDEPENDENT ACCEPTANCE GATES PASS; BROAD BASELINE FAILURES PERSIST.** This entry supersedes the pending verification note in the earlier PR #376 record without rewriting history.

**PR #375 — main push run 52300256016**
- All jobs completed. Event Core PostgreSQL 16 acceptance passed on Node 22.23.4, Node 24 and Node 26 (jobs 161745099707, 161745099343, 161745099353).
- Native Argon2id and opaque session resolver PostgreSQL tests passed on Node 22/24/26.
- Local Admin PostgreSQL acceptance remained failed on Node 22/24/26. Source Integrity/Local Admin/Event Core broad unit-contract jobs also remained failed.
- Protected staging Caddyfile validation, synthetic container build, pinned cloudflared email allowlist flag and Caddy header-normalization integration passed on Node 22. Those four steps were skipped on Node 24/26 because the preceding broad unit/contract step had failed. Normalized release archive/source-tree verification passed on all three.
- Post-merge baseline comparison against run 52299283952: Local Admin PostgreSQL failure identities remained 51 (Node 22), 52 (Node 24) and 52 (Node 26); Source Integrity failure identities remained 132 (Node 22), 266 (Node 24) and 266 (Node 26). Across all six comparisons, zero new and zero disappeared failure identities.

**PR #376 — main push run 52300771240**
- All jobs completed; the earlier empty-jobs observation was transient and is closed.
- Byte-reproducible archive rebuild and exact source artifact upload passed on Node 22.23.4, Node 24 and Node 26. The rebuilt archive SHA-256 remained identical across all three: 344dabfd628c367c2c10bf56dfed6ef7266d740e7d10e75c5843d58c49430731.
- Event Core PostgreSQL 16 acceptance, native Argon2id and opaque session resolver tests passed on Node 22/24/26.
- Local Admin PostgreSQL acceptance and broad unit/contract jobs remain failed. Caddyfile/container/cloudflared/header-normalization steps passed on Node 22 and were skipped on Node 24/26 due to the earlier broad test failures; normalized source-tree and reproducible archive gates passed on all three.
- Post-merge baseline comparison against run 52299283952: Local Admin PostgreSQL failure identities remained 51/52/52 and Source Integrity failure identities remained 132/266/266 on Node 22/24/26 respectively. Across all six comparisons, zero new and zero disappeared failure identities.

**Interpretation:** PRs #375/#376 introduced no newly identified broad-regression failures in these comparisons. This is not a green overall CI result: inherited Local Admin/Event Core unit-contract and Local Admin PostgreSQL failures remain. Event Core PostgreSQL acceptance and the independent archive reproducibility evidence are green. Do not mark the broad regression suite accepted or staging ready.

**Next action:** return to the active AP-01 §15.7 static privilege contract review recorded below. Continue the code-only launcher lifecycle review only if it yields a concrete defect; do not create infrastructure or run role probes without the explicit approval and disposable PostgreSQL 16 target already required. Preserve INTERNAL_PRODUCT / NOT_PRODUCTION_READY and Railway 7844 no-resource/no-billable boundaries.

### AP-01 §15.7 Buyer Matching wildcard privilege correction (2026-12-28)

**Correction to the candidate matrix above:** SELECT *, si.* and RETURNING * do **not** require a table-level SELECT grant if the runtime role receives SELECT on every currently referenced column individually. PostgreSQL expands the wildcard against the current row type and checks the resulting column privileges. Therefore the two Buyer Matching rows do not need table-level SELECT exceptions. Use explicit column-level SELECT grants for the exact current column sets below; do not grant table-level SELECT.

| Relation | Current DDL columns requiring SELECT because active code uses wildcard projection |
|---|---|
| public.key_buyer_requirements (22) | id, lead_id, property_type, city, districts, budget_min, budget_max, rooms_min, rooms_max, area_min_sqm, area_max_sqm, payment_methods, mortgage_preferred, desired_move_in, notes, status, created_by, updated_by, created_at, updated_at, property_type_explicit, criterion_importance |
| public.key_buyer_shortlist_items (10) | id, requirement_id, property_id, status, position, note, created_by, updated_by, created_at, updated_at |

**Active source evidence:** buyer-matching-repository.mjs at blob f89dc516932243273c206c53c418688fcfb7299f contains requirement SELECT * (read and row-lock), requirement RETURNING * (insert/update), shortlist SELECT *, shortlist si.* in the scoped update read, and shortlist RETURNING * (insert/update). The module is mounted by first-slice-crm-runtime.mjs blob 104b8fe95cbe3d41fe1b614781674e4966131b4f; the active server composition imports that runtime from server.mjs blob afff8d5f8c428a98d81355433bc9bf180688f7d2.

**DDL evidence:** migration 024 blob c6ac91a6ac0ca85110846e6faf9469545f0f96c5 creates the 20-column requirement table and 10-column shortlist table; migration 025 blob 4f374e1574bd84533d62a5744713ece39407598d adds property_type_explicit and criterion_importance, bringing requirements to 22 columns. The two exact lists above reconcile those migrations.

**Privilege consequence:** this preserves the existing repository/API response shape and does not require a code or UI change merely to avoid table-level SELECT. It still exposes every current column of these two tables to the runtime role, so this is not field minimization. Its security advantage is schema-drift containment: a future added column does not become readable automatically. A later API projection-minimization change can reduce the column set, but must be a separate contract-preserving vertical slice with focused repository/HTTP/UI tests.

**Disposition:** supersedes only the phrase “two deliberately explicit table-level SELECT exceptions” in the prior candidate-matrix entry. Replace it with “two exact per-column SELECT sets covering current wildcard-expanded columns; no table-level SELECT grant.” AP-01 §15.7 remains **MISSING / NOT ACCEPTED** pending independent review of the remaining relation/trigger/sequence/function entries and effective privilege evidence. No grants or probes are authorized.

### AP-01 §15.7 independent SELECT-column tightening — active auth, audit and contact paths (2026-12-28)

**Review result:** the first candidate SELECT lists above were deliberately conservative but included several columns that active SQL only writes or exposes through OLD/NEW trigger records. They are not needed as direct runtime SELECT privileges. The following narrowed sets supersede the corresponding SELECT lists in the candidate matrix. INSERT/UPDATE columns are unchanged.

| Relation | Narrowed active SELECT/read columns | Removed from the earlier candidate SELECT list |
|---|---|---|
| public.key_user_credentials | user_id, username, username_normalized, password_hash, activated_at, provisioned_by, idempotency_key, version, must_change_password, temporary_password_expires_at | password_changed_at, updated_by, last_request_id |
| public.key_user_activation_tokens | id, user_id, purpose, token_hash, expires_at, consumed_at, revoked_at | created_by, created_at, consumed_by, revoked_by, request_id, last_request_id |
| public.key_user_auth_challenges | id, user_id, purpose, token_hash, expires_at, consumed_at, failed_attempts, credential_version | created_at, last_request_id |
| public.key_sessions | id, user_id, token_hash, csrf_token_hash, expires_at, idle_expires_at, revoked_at, last_seen_at | created_at |
| public.key_audit_events | id, actor_id, event_type, entity_type, entity_id, after_state, occurred_at | request_id |
| public.key_leads | lead_id, contact_id, provider, submission_id, raw_metadata, received_at, request_type, source, channel, property, interest_type, interest, status, lifecycle_version, qualification_status, disqualification_reason, responsible_user_id, next_action, next_action_at, assignment_version | external_lead_id, utm_source, utm_medium, utm_campaign, utm_content, utm_term, yclid, landing_page (inserted, not selected by the active runtime) |
| public.key_contacts | id, name, merged_into_contact_id, active_merge_event_id | phone, email, first_touch, last_paid_touch, created_at, updated_at, merged_at, merged_by |
| public.key_contact_points | id, contact_id, kind, display_value, normalized_value, is_primary, created_at | normalization_version, updated_at |
| public.key_contact_identity_review_cases | id, lead_id, provisional_contact_id, status, match_summary, created_at | resolved_by, resolved_at, resolution_request_id, survivor_contact_id, merge_event_id |
| public.key_contact_identity_review_candidates | review_case_id, candidate_contact_id, matched_kinds | created_at |

**Evidence and reasoning**

- Auth repositories: employee-login-credential-reader.mjs blob f1f4babfd0c1ddc4fffe512fc1a5e59563c8743e; login-rate-limiter.mjs blob fcb2120aef9c6cd8a2bcf5c2d384533669337967; auth-session-store.mjs blob 76e3b556330cd4d8aa7a8cbee612f7525aeb26a9; employee-first-login-repository.mjs blob 02258251f01d191280934cf51a1282778ca6cae5; employee-credential-repository.mjs blob c5f22fd25259bd148ac189d3f577a6f59ec0b4b0. Their SELECT projections and predicates require the narrowed auth sets above. Password-change timestamps, audit actor metadata and challenge/token bookkeeping fields are written or inspected as trigger OLD/NEW values, not directly selected by these runtime queries.
- Lead/CRM repositories: repository.mjs blob 122339c864b6a6d74863073cc9274d85ab42f465; manual-lead-repository.mjs blob 863fefc862b0a926919299962454628369f49088; lead-scope-repository.mjs blob 6dd86170be6b8c3a6b84e61c9884d82edfe05a9e; crm-repository.mjs blob f3e7e1d079271ac1a1ab3bca16dd857d3426bb24; lead-assignment-repository.mjs blob 492b7193807b4f1678bc0f3a5b3f469e99438f8d. The ingress idempotency read uses provider, submission_id, raw_metadata and lead_id; external_lead_id is only inserted. Lead projections, scope predicates and lifecycle/assignment transitions account for the remaining listed columns.
- Contact repositories: contact-scope-repository.mjs blob 16d95c680c2d41ca9fedbcb68c7ce08dca78d3a3; contact-identity-intake.mjs blob a26649dbe6a8f3ac6f6c754f09b265bb2cfc8226; contact-identity-review-repository.mjs blob db52154c04acc508938b77caa585aefc0c903965. Active contact reads use contact id/name and merge pointers; point queries use kind/contact_id/display_value/normalized_value/is_primary/created_at/id; review queries read case identity/status/summary/creation fields and candidate linkage/match fields. The removed fields are insert/update payloads, defaults or trigger OLD/NEW values, not direct SELECT references.
- CRM activity timeline reads audit after_state but not request_id; audit request_id remains an INSERT field and is not included in the SELECT set.
- DDL cross-checks: migrations 001/005/013/014/019/022/028, including the additive columns and contact identity triggers, were checked against the exact active repository queries. The active contact identity trigger functions do perform cross-table SELECTs; those dependencies remain represented by the candidate sets for key_users, key_contacts, key_contact_merge_events, key_contact_identity_review_cases and key_contact_identity_review_candidates. Trigger tuple access via OLD/NEW is not treated as an independent SQL SELECT.

**Disposition:** this tightens the candidate SELECT surface without changing application code or response contracts. This remains a static source/DDL analysis, not a PostgreSQL privilege proof. AP-01 §15.7 remains **MISSING / NOT ACCEPTED** until the remaining catalogue/CRM read sets, trigger execution context, sequence/function privileges and the exact runtime-role negative/positive probes are reviewed and owner-approved. No GRANT/REVOKE SQL or probes are authorized.

### AP-01 §15.7 migration/runtime role separation and sequence/function inventory (2026-12-28)

**Static role contract**

| Identity | Required purpose and minimum boundary | Current source evidence / unresolved proof |
|---|---|---|
| Migration role | Dedicated DATABASE_MIGRATION_URL identity; distinct from the username in DATABASE_URL; PostgreSQL 16+; explicit non-production environment/database confirmation; no SUPERUSER, CREATEDB or CREATEROLE attributes; CREATE on the confirmed non-production database and CREATE on schema public for the migration runner. It may own/create schema objects as the migration identity, but must not be used by HTTP/API requests. | migration-runner.mjs blob 934a146f4726e4005822cea4f9901ae650a666a3 checks current_database/current_user, role attributes, server version, database CREATE and public schema CREATE; rejects identical runtime/migration usernames and unconfirmed or production-like database names. |
| Runtime role | Dedicated DATABASE_URL identity used only by Event Core HTTP/API and mounted maintenance callbacks; must not be a superuser, database owner, schema owner or privileged-role member; no database CREATE, schema CREATE, DDL, role management, ownership changes or sequence mutation. Grant only the reviewed table/column DML, readiness SELECT, schema USAGE and required sequence USAGE. | server.mjs blob afff8d5f8c428a98d81355433bc9bf180688f7d2 composes the runtime pool and migration runner. The migration runner only parses the runtime username to prove role-name separation; it does not connect as the runtime identity or verify runtime ACLs. The exact runtime role name and effective privileges remain MISSING / NOT ACCEPTED. |
| Bootstrap/privilege administrator | One-time external database owner/admin identity used to create/assign the two dedicated roles and apply the owner-approved grants. Never place this identity in either application URL. | No role creation, GRANT or REVOKE statements exist in canonical migrations 001–028. No bootstrap identity or approved grant manifest is recorded. |

**Migration-only DDL dependencies**

- Canonical migration 001 creates the pgcrypto extension. The migration runner requires CREATE on the confirmed database and CREATE on schema public, in addition to the non-elevated role checks above. This is a migration-role dependency, not a runtime-role permission.
- Canonical migrations create tables, indexes, views and trigger functions as the migration identity. The runtime role must not own these objects and must not inherit the migration role.
- The migration runner creates public.key_schema_migrations and does not grant runtime SELECT. The runtime readiness path needs SELECT only on version, filename and checksum_sha256, plus USAGE on schema public.
- The role checks in migration-runner.mjs validate the migration identity only. They are not evidence that DATABASE_URL is least-privileged.

**Trigger/function inventory**

- Static search across canonical migrations 001–028 found no SECURITY DEFINER declaration, no GRANT/REVOKE and no CREATE ROLE. Trigger functions therefore retain PostgreSQL's default SECURITY INVOKER behavior unless an object-level alteration exists outside the canonical source; inspect the actual target catalog before acceptance.
- Active trigger-bearing migrations are 006 (append-only audit guard), 014 (credential/token guards and audit append), 019 (auth-challenge guard and audit append), 023 (property-history/catalog-command guards) and 028 (contact identity review/merge guards, cycle/pointer validation and audit append).
- Cross-table reads in migration 028 are included in the narrowed candidate for key_users, key_contacts, key_contact_merge_events, key_contact_identity_review_cases and key_contact_identity_review_candidates. Trigger OLD/NEW tuple field access is not counted as a separate SQL SELECT grant. Audit trigger inserts require the same audit INSERT/sequence path as direct repository inserts.
- Active JavaScript calls built-in PostgreSQL functions for advisory locks, UUID generation, date/interval construction, JSON construction and to_regclass. No direct nextval/setval call or direct application call to a project-defined SQL function was found. Do not grant blanket EXECUTE or schema-wide function privileges; verify actual pg_proc ACLs and extension/function resolution on PostgreSQL 16.

**Sequence inventory**

| Sequence | Current source | Runtime disposition |
|---|---|---|
| public.key_audit_events_id_seq | Implicitly created by id BIGSERIAL in migration 005; active direct and trigger audit INSERTs omit id and use its default. | Candidate USAGE only; no UPDATE/setval. Exact name, owner and effective ACL still require target inspection. |
| public.key_lead_events_id_seq | Implicitly created by id BIGSERIAL in migration 001. No active mounted first-slice route writes key_lead_events. | Exclude from runtime grants. |
| public.key_background_job_attempts_id_seq | Implicitly created by id BIGSERIAL in migration 021. Background-job queue/worker modules are not mounted by the current first-slice server composition. | Exclude from runtime grants. |
| Deferred PR151 scheduler/calendar sequences | Located only under sql/deferred; not part of canonical manifest 001–028. | Exclude from current runtime grant scope. Reopen only when an accepted migration and mounted route introduce them. |

**Remaining acceptance evidence**

1. Owner must approve the exact runtime-role identity and the final narrowed per-column DML matrix. The role name must not be inferred from the migration role or a provider default.
2. On an explicitly approved disposable PostgreSQL 16 target, use the exact runtime credential to record current_user/session_user, pg_roles attributes and memberships, database/schema/object ownership, schema ACLs, table/column ACLs, sequence ACLs and function ACLs.
3. Prove positive route behavior, trigger-generated audit inserts, audit sequence use and readiness ledger read; prove denial of database/schema CREATE, DDL, TRUNCATE, protected-history UPDATE/DELETE, sequence UPDATE/setval, role escalation and unrelated schemas/tables.
4. Separately prove migration-role checks and that runtime cannot assume or inherit migration privileges. Preserve the existing fail-closed readiness behavior until all evidence is accepted.

**Disposition:** the static role split and implicit sequence inventory are now documented. No role, credential, grant, database or infrastructure action has been performed. AP-01 §15.7 remains **MISSING / NOT ACCEPTED**; /ready remains fail-closed, staging remains blocked, and INTERNAL_PRODUCT / NOT_PRODUCTION_READY remains unchanged.

### AP-01 §15.7 correction — migration runner is a separate command, not part of server.mjs (2026-12-28)

The role split above remains correct, but one composition sentence is corrected: server.mjs does **not** compose or invoke the migration runner. It creates the HTTP runtime pool directly from DATABASE_URL, mounts the readiness handler and starts the server. The migration runner is a separate command.

- server.mjs blob afff8d5f8c428a98d81355433bc9bf180688f7d2: creates new Pool({ connectionString: process.env.DATABASE_URL }), loads the expected migration checksums, creates the read-only readiness handler and mounts first-slice CRM/auth runtimes. It does not import migration-runner.mjs or read DATABASE_MIGRATION_URL.
- server/package.json blob d407ca49e56e169a0174d76f748d4348edbcf04f: start is node src/server.mjs; migrate is node src/migration-runner.mjs. Migration execution is a separately invoked package command.
- staging entrypoint.mjs blob 82300df87b19beda6897e0ac89f702226fc8c52b starts event-core and local-admin server processes; it does not invoke migrations itself.

Therefore: DATABASE_URL is the runtime connection used by the running HTTP server; DATABASE_MIGRATION_URL is consumed only when the separate migration command is explicitly run. migration-runner.mjs compares the migration connection username with the DATABASE_URL username but does not open a runtime-role connection or prove runtime ACLs. The runtime-role privilege evidence gap remains exactly as stated. Do not infer that staging startup applies migrations.

**Disposition:** supersedes the wording “server.mjs composes the runtime pool and migration runner” in the prior role-separation entry. No runtime, migration, database or infrastructure action was performed.

### AP-01 §15.7 static source/DDL review closure — owner approval is now the sole active gate (2026-12-28)

**Status: STATIC REVIEW COMPLETE / EFFECTIVE PRIVILEGES NOT ACCEPTED.** The active Event Core composition and canonical migration manifest 001–028 have been reconciled against the candidate per-column DML matrix. The following review items are closed at source level:

- Active runtime composition: server.mjs, employee login/credential runtimes, external/manual lead ingress, CRM lead/task/contact scope, CRM status/interaction/timeline/relations, lead assignment/handoff, employee directory, catalogue, Buyer Matching, contact identity review/merge/unmerge, login-rate-limit cleanup and migration readiness.
- Read/write columns: active SELECT projections, predicates, JOIN/EXISTS/ORDER BY/ON CONFLICT/row-locking/RETURNING dependencies, INSERT/UPDATE/DELETE paths and current wildcard-expanded Buyer Matching columns have been reconciled. The narrowed SELECT corrections above supersede the first conservative draft where stated.
- DDL: base and additive table definitions, including migrations 001–028, have been checked for the active relations. Deferred PR151 calendar/scheduler objects and inactive finance/deal/background-job modules remain outside the mounted first-slice grant scope.
- Triggers: canonical trigger-bearing migrations 006/014/019/023/028 were inspected. No SECURITY DEFINER, GRANT/REVOKE or CREATE ROLE appears in canonical SQL. Cross-table invoker-side dependencies are represented in the candidate; actual target catalog state still needs inspection.
- Sequences/functions: active audit sequence USAGE candidate identified; inactive lead-event/background-job sequences excluded. No active direct nextval/setval or application call to a project-defined SQL function found. Built-in and extension function ACLs remain subject to target verification.
- Migration/runtime separation: the migration command and HTTP runtime are separate; migration-runner validation is not runtime ACL proof. Runtime readiness still requires the narrow migration-ledger SELECT.

**No code change was warranted by this pass.** The review found no new concrete launcher-lifecycle defect and no source evidence that justifies speculative GRANT SQL. No tests were run for these documentation-only changes. No credentials were collected, no role or database was created, no migrations were applied and no infrastructure or billable resources were provisioned.

**Remaining owner-controlled gate**

1. Approve the exact runtime-role identity and the final candidate privilege matrix (including the current 22-column and 10-column Buyer Matching reads, narrowed auth/contact reads, write sets, audit sequence USAGE and readiness-ledger SELECT).
2. Approve an isolated disposable PostgreSQL 16 target and the use of its exact runtime credential for positive/negative privilege probes. Do not send passwords or connection URLs in chat; use an approved secret-handling channel.
3. Only after both approvals, prepare and execute the bounded probe against that target. Until then, runtime privilege status remains MISSING / NOT ACCEPTED, /ready remains fail-closed, staging remains blocked and no Railway 7844 resources may be created.

**Disposition:** the active static source/DDL review is closed. The next step is not another audit or speculative code change; it is the explicit owner decision and target authorization above. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.



### AP-01 §15.7 owner authorization — isolated runtime-role PostgreSQL 16 acceptance (2026-12-28)

**Owner decision:** approved preparation and execution of one bounded privilege-acceptance run against an isolated, disposable PostgreSQL 16 database. The approval excludes production/shared databases, real client data, production credentials, migrations/deployments against shared systems, and all paid Railway resources or credit consumption.

**Execution boundary and test identities**

- The only target is an ephemeral PostgreSQL 16.15 container created inside the GitHub Actions job and destroyed in its unconditional cleanup step.
- The guard identity is `keyos_test`; the migration identity is `keyos_migrator_acceptance`; the runtime identity is `keyos_runtime_acceptance`. All credentials are synthetic, job-local test values and are not repository secrets or deployment credentials.
- The migration role receives only the database/schema CREATE rights required by the existing guarded migration runner; it is not SUPERUSER, CREATEDB or CREATEROLE.
- The runtime role receives only `USAGE` on schema `public` and column-level `SELECT(version, filename, checksum_sha256)` on `public.key_schema_migrations`, solely to test the read-only `/ready` ledger query.
- The test must prove that the runtime role can read the complete ordered ledger and is denied ungranted ledger metadata, employee-table reads, schema/table creation, audit UPDATE/TRUNCATE, property-history DELETE, audit-sequence mutation and `SET ROLE` to the migration identity. It also checks role membership, object ownership and effective database/schema/table/column/sequence privileges.

**Acceptance limitation:** this is a narrow readiness-role proof, not acceptance of the full application runtime DML matrix. It does not grant the runtime role CRM/auth/catalogue write privileges and must not be used to claim that all Event Core routes can run under this identity. The full route-level least-privilege matrix remains a separate acceptance boundary. A test-only ledger grant does not authorize or imply a production GRANT.

**Implementation in progress:** a dedicated PostgreSQL 16 CI job is added to the existing source-tree workflow and invokes the guarded migration-runner harness with the isolated roles. Exact-head CI evidence is pending. No test has yet been claimed as passed. Staging remains blocked; production readiness remains false; no Railway resources or paid actions are authorized.

**Next action:** run and inspect the exact-head CI for the isolated runtime-role job; classify every new failure and preserve all unrelated baseline failures.

### PR #387 exact-head CI diagnosis — rollback fixture corrected (2026-12-28)

The first exact-head isolated runtime-role job (run `52309831957`, job `161777677758`) successfully created and connected to the disposable PostgreSQL 16.15 container, provisioned the two synthetic roles, and installed locked dependencies. The guarded acceptance then stopped before any runtime ACL probe with:

`Runner did not report the deliberately failing final migration.`

Root cause: migration 028 ends with an outer `COMMIT;`. The fixture had appended its intentional invalid SQL *after* that COMMIT. The canonical runner's outer-transaction parser correctly rejected the unmatched BEGIN/COMMIT pair before executing the migration, so the test was asserting the wrong failure path. This was a test-fixture defect, not evidence of an ACL failure or a migration-runner defect.

Correction: inject the intentional invalid statement immediately before the final outer COMMIT, preserving a matched transaction pair. The test now explicitly refuses to proceed if the final migration has no terminal COMMIT to anchor the injection. The disposable container cleanup completed successfully.

**Next action:** rerun the updated exact-head CI. The readiness-ledger grant and positive/negative runtime privilege probes have still not executed; no ACL acceptance is claimed. Preserve unrelated baseline failures and do not merge until the targeted job passes.

### AP-01 §15.7 isolated readiness-role acceptance — exact-head and post-merge evidence (2026-12-28)

**Status: NARROW READINESS-ROLE ACCEPTANCE PASSED; FULL APPLICATION ACL MATRIX NOT ACCEPTED.**

PR #387 (622c26dc172f79ce115b85c96bf90086de8583e5) merged. Exact-head PR workflow run 52310147098, job 161779201442, passed the dedicated Event Core runtime-role least-privilege acceptance (PostgreSQL 16) job. The same dedicated job passed again after merge in push run 52310654891, job 161780123805.

The passing disposable PostgreSQL 16.15 test exercised the guarded migration runner with separate synthetic migration/runtime identities, the readiness-only column grant, ordered ledger read, and the specified negative privilege probes. The container cleanup step completed. This is valid evidence only for the narrow /ready ledger read path and the tested denials; it is not evidence that the full Event Core application can operate under this runtime role.

**CI classification:** the workflow overall remains red. The Local Admin and Event Core broad unit/contract suites fail on extensive candidate-import/UI-contract assumptions (for example, tests require loaders such as loadCustomLeadValues, loadCrmSalesAnalytics, loadCrmDealDocumentItems, and loadObjectMetadata to exist in the mounted source). Local Admin PostgreSQL acceptance also remains red. These failures are outside the PR #387 change surface and recur in the post-merge run; they are not silently classified as passing. They require a separate source-to-test reconciliation workstream before release acceptance.

**Disposition:** PR #387's narrow test is integrated and its specific acceptance is passed. AP-01 §15.7 is not globally closed: the complete route-level runtime DML/DDL/sequence/function privilege matrix remains unaccepted. No production GRANT is authorized or implied. /ready remains fail-closed outside the tested isolated setup; staging remains blocked; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

**Next authorized work:** derive the full runtime grant matrix from the active Event Core routes, verify it against canonical migrations/triggers and the target PostgreSQL catalog, then extend the disposable PG16 acceptance to exercise every mounted route's required operations under the non-owner runtime role. Keep this isolated and synthetic; do not provision Railway or shared infrastructure. In parallel only where file ownership is independent, reconcile the stale candidate-import UI contract suites against the actual mounted source and classify each mismatch as stale test, missing implementation, or wrong test target. Do not bulk-delete tests or add broad grants to make suites green.

### AP-01 §15.7 trigger inventory correction — assignment history and final auth trigger bodies (2026-12-28)

**Finding:** the earlier trigger inventory listed migrations 006, 014, 019, 023 and 028 but omitted active migration 017. This is a source-inventory omission, not evidence of an application authorization bypass. The canonical migration filenames and current-main blobs were checked directly.

- Migration 017 `017_lead_assignment.sql` (blob `a2e5131b3fe36122dd5b0b802326d7fb7347417e`) creates `key_os_assignment_history_reject_mutation()` and attaches it to:
  - `key_lead_assignments`: rejects UPDATE, DELETE and TRUNCATE;
  - `key_task_assignments`: rejects UPDATE, DELETE and TRUNCATE;
  - `key_lead_assignment_commands`: rejects UPDATE and TRUNCATE; DELETE is not blocked by this trigger.
- The active assignment repository writes assignment-history rows and command receipts; it does not need UPDATE/DELETE/TRUNCATE on the append-only assignment-history relations. The command receipt path currently uses INSERT/SELECT and has no active DELETE call site. Do not mistake the command-receipt trigger for an append-only DELETE guard.
- Migration 027 `027_employee_temporary_password_first_login.sql` (blob `448cade5420a96f2ff92b1f6390e35e88760f40e`) uses `CREATE OR REPLACE FUNCTION` for `key_user_credentials_before_update`, `key_user_credentials_audit`, `key_user_auth_challenge_before_write` and `key_user_auth_challenge_audit`. It replaces the function bodies installed/attached by migrations 014 and 019; the triggers remain the existing trigger attachment points. Therefore privilege review must use the final 027 function bodies, not only the original trigger-creation migrations.
- The final 027 audit functions write `key_audit_events` on credential/challenge INSERT and UPDATE. Their access to NEW/OLD tuple fields is trigger-row access, not an independent SELECT grant. The direct audit INSERT and audit sequence dependency remain required positive-path checks.

**Required matrix correction:** add migration 017 to the active trigger-bearing inventory; add its history/command mutation denials to the negative probe list; mark migration 027 as a trigger-function replacement that supersedes 014/019 bodies. The earlier statement that the complete trigger-bearing set was 006/014/019/023/028 is superseded by this correction. The 006/014/019/023/028 trigger review remains valid within its inspected scope.

**Boundary:** this is static migration-source inspection only. No GRANT/REVOKE, role change, migration apply, SQL execution or additional database access was performed. The owner-approved PostgreSQL 16 acceptance remains limited to the readiness-ledger SELECT; full application runtime DML/trigger/sequence/function acceptance is still NOT ACCEPTED. Staging remains blocked and product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

**Next action:** reconcile all 001–028 manifest entries against trigger attachments and CREATE OR REPLACE FUNCTION statements, then fold the verified final function/trigger graph into the per-column contract and bounded positive/negative runtime acceptance. Keep the synthetic disposable PostgreSQL 16 boundary; no production/shared database, credentials, Railway resource or billable action.

### AP-01 §15.7 manifest trigger scope — active versus unmounted trigger-bearing migrations (2026-12-28)

A follow-up search of canonical SQL trigger definitions found additional trigger-bearing migrations that must be explicitly classified rather than mistaken for active runtime dependencies:

| Migration / current-main blob | Trigger-bearing objects | Current first-slice runtime disposition |
|---|---|---|
| 011 `011_crm_deals.sql` — `8271dd030ae3be4aa3e98e179db6f6474349e778` | `key_deals_audit_insert_trigger`, `key_deals_no_row_mutation`, `key_deals_no_truncate` | Deal repository/routes are not mounted by the current first-slice composition. Exclude deal table rights and its trigger path from the runtime contract until composition changes. |
| 012 `012_finance_core.sql` — `1c3f1400d9488fed445618213757f66e0c39b6b2` | Commission-basis, expense and movement validation/audit/immutability triggers | Finance repository/routes are not mounted. Exclude finance tables, trigger paths and their audit writes from the runtime contract. |
| 018 `018_employee_mfa_state.sql` — `b63643694741a25a273afb991f29873089c6a673` | `key_user_mfa_before_write_trigger`, `key_user_mfa_audit_trigger` | MFA is deferred and its HTTP handler returns the approved unavailable response; the active credential reader only SELECTs `user_id,state`. No MFA INSERT/UPDATE/DELETE or MFA-trigger audit path is part of current runtime acceptance. |
| 021 `021_background_job_queue.sql` — `40c14b10bcf8485a446b4300a7e36cec717b4990` | `key_background_jobs_updated_at_trg` | Background queue/worker is not composed by the active first-slice runtime. Exclude queue table writes and trigger path. |

The active trigger graph for the current composition therefore includes 006, 014, 017, 019, 023 and 028, with migration 027 replacing the final credential/challenge trigger function bodies installed by 014/019. Migrations 011, 012, 018 and 021 contain canonical triggers but are explicitly outside the active runtime write graph. No reviewed function in these four additional migrations is marked SECURITY DEFINER.

**Probe implication:** keep negative assertions for all unmounted deal, finance, MFA-write and background-job relations; do not grant them simply because their DDL and trigger functions exist in the manifest. Continue positive/negative testing of the active 017 assignment-history guards and 027 final auth-trigger behavior. If a later server composition mounts any deferred module, reopen its DDL, trigger, relation, sequence and function dependencies before granting.

**Boundary:** static migration/source classification only. No SQL grants, role changes, migration execution, database probe, runtime or deployment was performed. The only completed runtime-role database acceptance remains the readiness-ledger-only test. Full application runtime ACL acceptance remains NOT ACCEPTED; staging remains blocked; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

### AP-01 §15.7 foreign-key action and implicit-write review (2026-12-28)

The active-schema FK action pass checked current-main migrations 001, 003, 009, 013 and 020:

- Migration 003 uses ON DELETE RESTRICT for contact/actor/assignee references and ON DELETE SET NULL for optional lead links on interaction/task rows.
- Migration 009 uses composite lead/contact foreign keys with ON DELETE SET NULL (lead_id) for the nullable lead link, and ON DELETE RESTRICT for the interaction/contact relationship.
- Migration 013 uses ON DELETE RESTRICT for session-to-user references.
- Migration 020 uses ON DELETE RESTRICT for task/lead/contact history references.
- Migration 001 has required contact/lead references without an explicit cascading action.
- The only active-manifest ON DELETE CASCADE result found by the source search is in migration 021's background-job relation; that queue is not composed by the current first-slice runtime and is excluded from its positive privilege graph.

**Runtime implication:** no mounted first-slice command deletes leads, contacts, employees, interactions, tasks or sessions. Employee offboarding is a soft deactivation/update with session/token revocation. Therefore the FK SET NULL/RESTRICT actions are schema integrity constraints, not current runtime delete operations or justification for granting parent DELETE or dependent-table UPDATE. Keep those rights absent. If a future archive/delete command is introduced, it needs a separate owner-approved contract and transactional acceptance for its FK effects.

**Evidence blobs:** 001 6df653ed637988a958fd6bd32c424352bd6d041a; 003 33825e2a58b0bf981c07738594f48c396a1a7b11; 009 9486a7fd132aa46a8444619d1f8a1755661779a8; 013 1e429c1824527cfc8b37d3070dbee23553e560bb; 020 108b6a9093484faa57f4425def04396ae3b82da6.

**Boundary:** static DDL/source review only. No SQL execution, grant, role change, migration, database probe or deployment was performed. Full application runtime privilege acceptance remains NOT ACCEPTED; the separate readiness-ledger-only PostgreSQL 16 acceptance remains the only approved and passed runtime-role probe.

### AP-01 §15.7 canonical 001–028 trigger inventory cross-check completed (2026-12-28)

The current manifest blob `3f1e2c05e3c48c7d46ab555b1a3d6f1e05b604be` contains 28 ordered migrations (001–028). A repository code search for canonical `CREATE TRIGGER` definitions was cross-checked against those exact manifest filenames. It found ten trigger-bearing manifest migrations: 006, 011, 012, 014, 017, 018, 019, 021, 023 and 028. No other manifest migration appeared as a trigger-definition source in that search.

Classification is now explicit:
- Active first-slice trigger graph: 006, 014, 017, 019, 023 and 028.
- Canonical but unmounted/deferred write paths: 011 deals, 012 finance, 018 MFA writes, 021 background-job queue.
- Migration 027 contains CREATE OR REPLACE FUNCTION replacements for the final credential/challenge trigger bodies attached by 014/019; it is not an additional trigger-attachment migration.
- The other 18 manifest migrations contain no trigger-definition source in the repository search. Their DDL constraints/defaults remain in the relation/sequence review; this statement is not a claim that those migrations contain no security-relevant constraints.

**Inventory status:** the trigger-bearing migration source list and active/unmounted classification are complete for the 001–028 manifest search. The earlier omission of 017 is corrected. The remaining AP-01 work is not another trigger-name search: it is consolidating the corrected column/write contract, validating view ownership/security mode, sequence ownership and function resolution/default EXECUTE behavior, then preparing an owner-reviewable full-runtime acceptance plan. The only approved runtime-role probe to date remains the readiness-ledger-only PostgreSQL 16 acceptance; do not extend that authorization by inference.

No source SQL, grants, roles, migrations, tests, database state, credentials or infrastructure were changed by this inventory cross-check. Full application runtime privilege acceptance remains NOT ACCEPTED; staging remains blocked; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

### AP-01 §15.7 sequence, UUID-default and view-security source inventory (2026-12-28)

**Sequence inventory from canonical migrations**
- Migration 001 creates `key_lead_events.id BIGSERIAL`, producing `key_lead_events_id_seq`; no active first-slice route writes `key_lead_events`.
- Migration 005 creates `key_audit_events.id BIGSERIAL`, producing `key_audit_events_id_seq`; active auth, CRM and contact-identity audit paths insert into this table. This is the only sequence currently evidenced as required by the mounted first-slice runtime. Candidate minimum: USAGE only, with no SELECT/UPDATE.
- Migration 021 creates `key_background_job_attempts.id BIGSERIAL`, producing `key_background_job_attempts_id_seq`; the background queue/worker is not composed and remains excluded.
- Other reviewed active UUID-keyed relations use `DEFAULT gen_random_uuid()`; migration 001 installs pgcrypto. No active repository calls nextval/currval/setval directly.

**View inventory**
- Migration 028 creates `key_contact_identity_roots` and `key_contact_identity_point_values` as ordinary views. Neither definition specifies `security_invoker=true`; PostgreSQL's default view security therefore uses the view owner's privileges for underlying relations. The runtime still needs SELECT on the two view objects and direct SELECT on base tables that its repositories/triggers query independently.
- Expected view owner is the migration identity that applies migration 028, not the HTTP runtime identity. This is a deployment invariant to verify in the target catalog; source text alone does not establish actual ownership or reloptions.

**Function/extension boundary**
- No application-defined SQL function is called directly by active JavaScript query text. The active runtime uses PostgreSQL built-ins/catalog functions and UUID defaults; trigger functions are invoked by their attached triggers.
- The active trigger functions are not declared SECURITY DEFINER. Trigger execution uses the invoking statement's effective role for their internal relation access; their direct audit INSERT and contact-identity cross-table SELECT dependencies are included in the active query graph.
- Migration 001 installs pgcrypto. Do not add blanket EXECUTE grants. The PostgreSQL 16 probe must confirm resolution/EXECUTE for UUID defaults, advisory-lock and other built-in calls under the runtime role, and confirm the runtime can fire triggers without receiving unnecessary direct function EXECUTE privileges.
- No canonical SQL grant/revoke/default-privilege statements were found in the reviewed active migration sources. Effective `pg_default_acl`, function ACLs, view owners/options, sequence ownership and relation ACLs remain target-catalog facts and must be inspected rather than inferred.

**Required target-catalog assertions (not yet run for the full runtime role)**
1. `key_audit_events_id_seq` is owned by the audit ID column; runtime has USAGE and lacks SELECT/UPDATE; `nextval` through an actual audit INSERT succeeds.
2. Runtime cannot call `setval` or otherwise mutate the sequence.
3. `key_lead_events_id_seq` and `key_background_job_attempts_id_seq` are not granted to runtime.
4. Both identity views are owned by the migration/schema-owner identity, have no security-invoker reloption, and expose only the intended projection; runtime has SELECT on views but no implicit schema/object ownership.
5. The migration role owns schema objects; runtime owns none, is not a member of the migration role, and receives no inherited/default broad rights.
6. Triggered credential/challenge/catalogue/contact-merge operations succeed or fail according to the candidate column contract, including trigger-side audit and contact-identity reads.

**Disposition:** the static sequence/default/view inventory is recorded. Exact target ownership, effective function/default ACLs and the full runtime trigger path remain unverified. This does not expand the owner's completed authorization, which covered only the isolated readiness-ledger SELECT probe. No new database probe, grant, role change, migration, credential or infrastructure action was performed. Full application runtime ACL acceptance remains NOT ACCEPTED; staging remains blocked; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

### AP-01 §15.7 catalogue dynamic-column contract — SPECS expanded (2026-12-28)

The active catalogue repository's exact SPECS and query builders were re-read at blob `12da4a34821670ed2babbaedb555c8cdab687a4f`. The previous phrase “allowlisted SPECS fields” is now expanded to these concrete per-kind sets:

| Relation | Dynamic business fields accepted for INSERT/UPDATE | Additional write metadata | SELECT projection and predicate/search fields |
|---|---|---|---|
| `key_developers` | `name, legal_name, website, phone, email, description, status` | INSERT `created_by, updated_by`; UPDATE `updated_by, updated_at, version` | SELECT `id, name, legal_name, website, phone, email, description, status, created_by, updated_by, created_at, updated_at, version`; name search and status filter |
| `key_projects` | `developer_id, name, city, address, description, website, status` | INSERT `created_by, updated_by`; UPDATE `updated_by, updated_at, version` | SELECT `id, developer_id, name, city, address, description, website, status, created_by, updated_by, created_at, updated_at, version`; name/city search, developer/status predicates, and parent validation SELECT `key_developers(id,status)` |
| `key_properties` | `project_id, building, section, unit_number, rooms, area_sqm, floor, floors_total, price, currency, finishing, layout_url, description, external_availability, source_kind, source_label, source_note, availability_checked_at, price_checked_at` | INSERT `created_by, updated_by`; UPDATE `updated_by, updated_at, version` | SELECT `id, project_id, building, section, unit_number, rooms, area_sqm, floor, floors_total, price, currency, finishing, layout_url, description, external_availability, source_kind, source_label, source_note, availability_checked_at, price_checked_at, created_by, updated_by, created_at, updated_at, version`; unit/building/section search, project/name EXISTS, project and external-availability predicates, plus parent validation SELECT `key_projects(id,status)` |

The repository dynamically builds INSERT/UPDATE column identifiers only from these fixed SPECS allowlists. The catalogue command receipt is INSERT/SELECT/one-time UPDATE on `key_catalog_commands`; property create/update writes `key_property_history` and `key_audit_events`. No DELETE path is exposed. Migration 023 guards property history against UPDATE/DELETE/TRUNCATE and catalog command receipts against DELETE/TRUNCATE plus any second/incomplete completion UPDATE.

This closes the dynamic catalogue identifier enumeration for the active repository. It does not mean every business field should receive blanket table-level rights: the runtime contract must use column-level INSERT/UPDATE sets, retain only the SELECT fields above, and deny property-history mutation and catalog-command deletion/truncation.

**Boundary:** static source/DDL review only. No grants, runtime, SQL execution, PostgreSQL probe, migration or deployment was performed. Full application runtime privilege acceptance remains NOT ACCEPTED; owner approval of the complete grant matrix is still required before extending the existing readiness-only test authorization.

### AP-01 §15.7 Buyer Matching dynamic write and query-shape expansion (2026-12-28)

The active Buyer Matching repository was re-read at blob `f89dc516932243273c206c53c418688fcfb7299f`. Dynamic identifiers are bounded by fixed maps; no client-supplied SQL identifier is interpolated.

- Requirement INSERT/UPDATE business columns are limited to `property_type, city, districts, budget_min, budget_max, rooms_min, rooms_max, area_min_sqm, area_max_sqm, payment_methods, mortgage_preferred, desired_move_in, notes, status, property_type_explicit, criterion_importance`. INSERT additionally writes `lead_id, created_by, updated_by`; UPDATE additionally writes `updated_by, updated_at`.
- Requirement reads use `SELECT *` for ordinary read, row-locking update and suggestion paths, plus `RETURNING *` for insert/update. The 22-column SELECT set recorded in the wildcard correction remains exact and must be granted column-by-column, not table-level.
- Shortlist INSERT columns are `requirement_id, property_id, position, note, created_by, updated_by`; UPDATE columns are `status, position, note, updated_by, updated_at`. Reads use `SELECT *`, `si.*` and `RETURNING *` in row-locking/add/update paths. The 10-column SELECT set recorded in the wildcard correction remains exact and must be granted column-by-column.
- Buyer Matching suggestion queries read explicit property/project/developer projections and predicate columns, including project/developer status, property availability/check timestamp, room/area/price/currency/finishing/layout and stable ordering fields. These are already contained in the catalogue per-relation SELECT projections; no Buyer Matching catalogue writes were found.
- The optional held-showing lookup first calls `to_regclass('key_calendar_event_properties')`. Neither `key_calendar_event_properties` nor `key_calendar_events` exists in canonical migrations 001–028, so a clean current-manifest database takes the fail-closed absent-relation branch and does not issue the subsequent SELECT. Do not add calendar table grants to this contract. Re-open only if a future accepted manifest migration creates these relations and the server composition retains the branch.
- Requirement/shortlist writes append `key_audit_events` in the same transaction. The audit insert/sequence requirement remains covered by the active audit contract.

**Disposition:** the remaining Buyer Matching dynamic column identifiers and the wildcard-expanded SELECT sets are now explicit. No table-level SELECT exception is needed. This is static source/DDL evidence only; no role grant, SQL probe, migration, database or runtime was changed. Full application runtime ACL acceptance remains NOT ACCEPTED pending consolidated owner approval and a separately authorized disposable PostgreSQL 16 acceptance plan.

### AP-01 §15.7 contact identity write-set cross-check (2026-12-28)

The active contact intake and manager review repositories were checked against the narrowed SELECT matrix (source blobs: `contact-identity-intake.mjs` `a26649dbe6a8f3ac6f6c754f09b265bb2cfc8226`; `manual-lead-repository.mjs` `863fefc862b0a926919299962454628369f49088`; `contact-identity-review-repository.mjs` `db52154c04acc508938b77caa585aefc0c903965`).

Exact active writes:
- `key_contacts`: INSERT `name, phone, email, first_touch, last_paid_touch, created_at, updated_at` (phone/email are explicitly inserted as empty strings by the provisional-contact writer); UPDATE `merged_into_contact_id, merged_at, merged_by, active_merge_event_id, updated_at`.
- `key_contact_points`: INSERT `contact_id, kind, display_value, normalized_value, normalization_version, is_primary`; no active UPDATE/DELETE.
- `key_contact_identity_review_cases`: INSERT `lead_id, provisional_contact_id, match_summary`; UPDATE `status, resolved_by, resolved_at, resolution_request_id, survivor_contact_id, merge_event_id`.
- `key_contact_identity_review_candidates`: INSERT `review_case_id, candidate_contact_id, matched_kinds`; no active UPDATE/DELETE.
- `key_contact_merge_events`: INSERT `source_contact_id, target_contact_id, actor_id, action, request_id, request_hash, reverses_event_id, review_case_id`; no UPDATE/DELETE/TRUNCATE.
- The trigger-generated audit INSERT remains on `key_audit_events`; the active merge/unmerge commands also issue a direct audit INSERT in the same transaction.

This cross-check confirms the write columns already present in the candidate matrix. It does not justify DELETE on contacts/points/review candidates/merge history. The manager unmerge path is a new immutable reversal event plus pointer transition, not deletion of prior merge evidence.

**Boundary:** static source/DDL review only. No code, grant, role, SQL execution, database, test or deployment changed. Full runtime ACL acceptance remains NOT ACCEPTED pending consolidated owner approval and a separately authorized disposable PostgreSQL 16 acceptance.

### MVP-06 staging child-process environment isolation and Railway account preflight — 2026-12-28

**Code finding and disposition:** current staging runtime builder previously copied the entire parent environment into Event Core using an object spread, deleting only the staging email allowlist and Local Admin identity secret. That crossed the intended process boundary: Railway platform metadata and unrelated project secrets could be inherited by Event Core. PR #389 replaces the spread with an explicit allowlist for the mounted Event Core server: database/webhook/internal API configuration, the first-slice auth/rate-limit/session policy, the BFF identity secret, optional voice-provider configuration, and fixed loopback/NODE_ENV values. Staging-only classification/name/email controls, Local Admin-only values, Railway platform variables and unrelated project secrets are excluded.

Regression tests inject synthetic RAILWAY_API_TOKEN and unrelated-project-secret sentinels, assert neither reaches Event Core, and verify that required DB/webhook/internal-token values and optional voice configuration remain available. The test also retains the existing loopback, exact-origin, secret-match and synthetic-database assertions.

**Integration:** PR #389 (`fix(staging): isolate Event Core child process environment`) merged at `a7972ebcef46cc8d2147ad8615d1a95875d68c63`. PR #388 was closed unmerged as superseded after its base advanced during the merge attempt. No production or staging application code was deployed.

**Exact-head verification on PR #389:** Local Admin auth proxy/UI workflow `52312316664` passed. Source Tree workflow `52312316608` passed the staging runtime environment test on Node 22.23.4, 24 and 26; Caddy syntax validation, protected staging container build, pinned cloudflared `--allowed-mail` flag check and Caddy header-normalization integration passed on Node 22. Event Core PostgreSQL 16 acceptance passed on Node 22/24/26; isolated runtime-role least-privilege PostgreSQL 16 acceptance passed; opaque-session resolver PostgreSQL tests passed on Node 22/24/26; native Argon2id runtime checks passed on Node 22/24/26.

**Broad CI baseline:** the overall Source Tree and Local Admin PostgreSQL workflows remain red and were not relabelled. Exact failed-test identity comparison against the preceding post-merge baseline run `52310654891` found zero new and zero cleared identities on all three Node versions: Node 22 retained 51 Local Admin + 81 Event Core failures (132 total); Node 24 and 26 retained the same 266 combined test failure identities. The Local Admin PostgreSQL job stops at its first npm-test step on those same 51 inherited Local Admin failures; it does not reach PostgreSQL integration, so this is not classified as a new PostgreSQL failure. No tests were skipped, weakened or suppressed.

**Railway read-only account preflight:** authenticated workspace `nivsuvorov-wq's Projects` is on `trial`; `get_bill` reports $5 credit balance, $0 current usage, $0 projected bill and no paid-plan invoice. Workspace has zero projects; project listing is empty. No service, database, tunnel, domain, volume or deployment exists. The account read does not identify whether this is Full Trial or Limited Trial and does not establish outbound TCP/UDP 7844 availability. No egress probe was run because it would require a running resource and could consume trial credit. No paid or billable resources were created.

**Disposition / next action:** child-process environment isolation is integrated and focused-tested. Railway staging remains BLOCKED until outbound TCP/UDP 7844 and the no-billable boundary can be verified without creating an unapproved resource, or the owner explicitly approves a bounded disposable connectivity probe with its cost/credit impact understood. Continue code-only verification of the staging launcher and recovery runbooks; do not deploy, create resources, run migrations, bootstrap employees or use real data. Argon2id production values remain UNAPPROVED pending target-host benchmark and owner approval. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY; 10-agent pilot is not approved.

### MVP-06 staging launcher security hardening — post-merge evidence and recovery boundary (2026-12-28)

**PR #389:** merged at a7972ebcef46cc8d2147ad8615d1a95875d68c63. Replaced Event Core's parent-environment spread with an explicit allowlist. Synthetic tests prove Railway platform metadata, staging-only controls, Local Admin-only values and unrelated project secrets do not cross the process boundary; required DB/webhook/internal-token and first-slice runtime-policy values remain present.

**PR #390:** merged at 3884c15f57054b63ebd3a0e0cf0772449fa95bd8. D-12 voice transcription remains OPEN and unapproved: there is no Local Admin BFF/UI route, authentication/consent/privacy review is incomplete, and provider processing is not accepted. The staging allowlist therefore excludes OPENAI_API_KEY, VOICE_API_TOKEN, VOICE_TRUST_PROXY_AUTH and VOICE_TRANSCRIPTION_MODEL even if present in the parent environment. Regression assertions verify the values are not forwarded.

**Post-merge verification:** PR #389 push run 52312650932 and PR #390 push run 52313953633 completed. The staging environment allowlist regression passed on Node 22.23.4/24/26. Event Core PostgreSQL 16 acceptance passed on Node 22/24/26; runtime-role least-privilege acceptance passed; opaque-session PostgreSQL tests and native Argon2id runtime checks passed on Node 22/24/26. The PR #390 Local Admin auth proxy/UI exact-head workflow passed. PR #389/390 Caddy syntax, protected container build, pinned cloudflared flag and Caddy header-normalization checks passed on the corresponding Node 22 source-tree runs.

**Broad CI remains red but unchanged:** comparing exact-head and post-merge test identities for PR #390 produced zero new and zero cleared failures on Node 22/24/26. Node 22 retains 51 Local Admin + 81 Event Core failures (132); Node 24/26 retain the same 133 combined failure identities in the Source Tree suite. Local Admin PostgreSQL acceptance stops at its inherited Local Admin unit-test gate and does not reach PostgreSQL. These failures remain visible; no test was weakened, skipped or waived.

**Additional code-only review:** the Disaster Recovery Runbook remains a draft/non-executable scenario. The repository contains an opt-in logical PostgreSQL backup/restore harness guarded by RUN_BACKUP_RESTORE_ACCEPTANCE=1 and disposable-target safety checks. It was executed successfully once on PR #370 exact head `7bf1f6b243bfb73153532bd99878619aaec21e14`, run `52295435848`, Node 22.23.4 job `161728965791`; the log reports `schemas=8; tables=63; rows=625; sequences=8; archiveBytes=453924` and `PostgreSQL acceptance: PASS`. The current standard CI workflow does not set the opt-in flag by default. The harness keeps a custom-format pg_dump in memory, restores into a generated database in the same disposable PostgreSQL 16 container, and compares database metadata, schema object counts, table contents/digests, sequence state, extensions and large-object counts. It explicitly does not cover cluster globals, roles/ACLs, WAL/PITR, external files, provider failover, encryption/key custody or production recovery. It is not evidence of an offsite backup or a disaster-recovery drill.

**Next active code-only item:** continue reviewing the staging launcher and recovery controls for fail-closed behavior; the production-mode, process-environment and TLS connection-string corrections are integrated. Do not start a new workstream or provision Railway resources while the network/cost gate remains unresolved.

**Disposition unchanged:** Railway plan Trial, $5 credit, $0 usage, zero projects/resources; outbound TCP/UDP 7844 remains unverified. Do not create a service, database, tunnel, domain, volume or deployment, and do not consume trial credit to probe egress. Backup/restore/failover remains blocked until isolated synthetic staging is established. Argon2id production values remain unapproved pending target-host benchmark and owner approval. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY; no live 10-agent pilot is approved.

### AP-01 §15.7 owner authorization — full disposable PostgreSQL 16 runtime-role acceptance (2026-12-28)

**Owner approval received:** the owner explicitly authorized expansion from the readiness-ledger-only probe to the complete first-slice runtime privilege matrix, using only an isolated disposable PostgreSQL 16 database with synthetic records and job-local credentials.

**Authorized test boundary**
- A disposable PostgreSQL 16.15 instance in GitHub Actions only; database `keyos_test`.
- Synthetic `keyos_migrator_acceptance` and `keyos_runtime_acceptance` login roles, with no production credentials or user-supplied secrets.
- The migration identity applies the canonical 001–028 manifest. The test-only guard applies the candidate column grants only inside that disposable database.
- The runtime identity remains a non-superuser, non-owner, no-CREATEDB/CREATEROLE role with no migration-role membership, no schema/database CREATE, no broad table-level SELECT/INSERT/UPDATE, and no sequence mutation.
- Exercise auth/session/credential lifecycle, first-login, rate limiting, CRM HTTP lifecycle and assignment/handoff, catalogue CRUD, Buyer Matching, contact identity review/merge/unmerge, trigger-generated audit writes, and readiness-ledger reads under the runtime connection.
- Negative probes cover unmounted deals/finance/background-job/MFA writes, immutable assignment/property/contact-merge/audit history, audit sequence setval, migration-role escalation, and DDL.
- No production/shared database, production credential, Railway resource, domain, tunnel, volume, deployment, or billable infrastructure is authorized.

**Implementation:** PR #391 adds the dedicated runner `scripts/run-runtime-role-postgres16-acceptance.mjs`, an explicit test-only per-column grant map, and a separate CI job. The existing HTTP/PostgreSQL acceptance helper now accepts separate application, fixture and observer pools so setup/assertion privileges cannot inflate the tested runtime role. The earlier PR #387 readiness-only probe remains a separate narrower gate.

**Current status:** implementation is under CI validation in PR #391. No full-matrix pass is claimed yet. The candidate grants are acceptance fixtures only and are not production GRANT SQL. If a positive operation fails, narrow diagnosis to the exact query/column/trigger dependency; do not broaden table-level grants or relax negative assertions to force a pass.

**Release boundary unchanged:** staging remains BLOCKED; `/ready` remains fail-closed outside its tested isolated setup; product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Passing this test is a runtime-role privilege acceptance gate, not production-readiness approval.

### MVP-06 staging runtime mode and PostgreSQL TLS override corrections — 2026-12-28

**PR #392:** merged at cc38aebabe39de5b716cc8d64c2d829754c0b2d5. Both Event Core and Local Admin child environments now force NODE_ENV=production, regardless of a parent Railway environment value. Regression supplies NODE_ENV=development and verifies both child processes remain production.

**PR #393:** merged at ecab032c49fb0ffbea33a6fbb070c069efb03bc9. Staging now rejects any PostgreSQL connection-string SSL override parameter (ssl, sslmode, sslcert, sslkey, sslrootcert, sslpassword, sslnegotiation) before process launch. This preserves the explicit Pool TLS policy with rejectUnauthorized=true and prevents a URL parameter such as sslmode=no-verify or ssl=false from replacing it. The locked Event Core dependency is pg-connection-string 2.14.1. Upstream node-postgres documentation explicitly warns that SSL-related connection-string options replace the supplied ssl object: https://node-postgres.com/features/ssl.

**Exact-head and post-merge evidence:** PR #392 exact-head run 52314321231 and post-merge run 52314652824 completed; PR #393 exact-head run 52315000289 and post-merge run 52315309634 completed. Local Admin auth proxy/UI exact-head workflows passed for both PRs. Staging runtime environment, production NODE_ENV, voice exclusion and PostgreSQL SSL override regression tests passed on Node 22.23.4/24/26. Event Core PostgreSQL 16 acceptance passed on all three Node versions; isolated runtime-role least-privilege acceptance passed; opaque-session PostgreSQL tests and native Argon2id runtime checks passed on all three Node versions. Protected staging Caddy/container checks also passed on Node 22 source-tree runs.

**Baseline comparison:** for both PRs, post-merge broad Source Tree test failure identities exactly matched their exact-head runs, with zero new and zero cleared failures on Node 22/24/26. Node 22 retained 132 broad failures (51 Local Admin + 81 Event Core); Node 24/26 retained 133 each. Local Admin PostgreSQL acceptance still stops at the inherited Local Admin unit-test gate before reaching PostgreSQL. These failures remain open and visible; no test was weakened, skipped or suppressed.

**Disposition:** the staging launcher now uses an explicit minimal child environment, disables unapproved voice-provider configuration, forces production mode and rejects connection-string TLS overrides. These changes improve the code boundary only; they do not prove Railway connectivity or staging runtime behavior. The exact Railway egress path on TCP/UDP 7844 remains unverified, no resources were created, and staging remains blocked. Continue the single MVP-06 workstream with code-only review and existing focused CI; do not create more staging resources or run recovery exercises until the staging boundary is verified and the owner-approved cost boundary is clear.

### AP-01 §15.7 full runtime acceptance — immutable merge-event row-lock defect corrected (2026-12-28)

The first full-matrix PostgreSQL 16 runs have verified the exact 35-base-table column ACL inventory, migration-owned identity views, audit sequence USAGE-only, no runtime ownership/membership/DDL privileges, and successful runtime-role execution of:
- session lifecycle and audit;
- employee credential provisioning/reset/offboarding;
- temporary-password first login and one-time permanent-password activation;
- login rate limiting and bounded cleanup;
- real-estate catalogue create/update/history/audit;
- Buyer Matching requirement save, property suggestion, shortlist insert/read/update and audit.

**New runtime finding:** contact-identity merge failed at the idempotency lookup because `contact-identity-review-repository.mjs` used `SELECT ... FOR UPDATE` on append-only `key_contact_merge_events`. PostgreSQL requires UPDATE privilege for that row-lock clause, which is intentionally absent on immutable merge history. Granting UPDATE would violate the append-only privilege boundary and was rejected.

**Correction in PR #391:** removed row-lock clauses only from reads of immutable merge-event rows (merge idempotency lookup, unmerge idempotency lookup and original-event read). Concurrency serialization remains on the transaction-scoped actor/request advisory lock, the mutable review-case row (`FOR UPDATE`) and the source contact pointer row (`FOR UPDATE`). Added a repository regression asserting immutable event reads do not request UPDATE locks while mutable pointer rows remain serialized. No UPDATE/DELETE/TRUNCATE grant was added to merge history.

**Interim status at the time of this diagnosis:** the corrected full PostgreSQL 16 runtime-role acceptance was still running. This interim note is superseded by the completed PASS evidence in the following section.

### AP-01 §15.7 full first-slice runtime-role PostgreSQL 16 acceptance — PASS (2026-12-28)

**Verified head:** PR #391 commit `e6f162c48edf22ea26edb8caf78d2ec37a5019ba`. Dedicated job `Event Core full runtime-role PostgreSQL 16 acceptance` completed SUCCESS against a fresh disposable PostgreSQL 16.15 instance. This supersedes the earlier “running / NOT ACCEPTED” status for the bounded first-slice runtime matrix.

**Effective privilege result**
- 35 base-table relation column ACLs match the exact SELECT/INSERT/UPDATE allowlists; no broad table-level SELECT/INSERT/UPDATE.
- Both identity views are owned by `keyos_migrator_acceptance`, with default definer-view options (`reloptions = null`).
- `key_audit_events_id_seq`: USAGE true, SELECT false, UPDATE false. `key_lead_events_id_seq` and `key_background_job_attempts_id_seq`: USAGE false.
- Runtime role is login-capable, INHERIT, non-superuser, non-CREATEDB, non-CREATEROLE, non-BYPASSRLS, non-replication; it owns no database/schema/relation, has no role memberships, no database/schema CREATE, and is not a member of the migration role.
- All 14 negative probes pass: inactive deals/finance/background queue access, MFA writes, assignment/task/property/merge/audit history mutation, audit sequence setval, migration-role escalation, CREATE ROLE and public-schema DDL.
- No direct application-routine EXECUTE grants are added by the candidate grant map; the active trigger paths execute successfully under the non-owner runtime identity.

**Positive operation result**
- Session issue/hash-only storage/idle expiry/CSRF/rotation/logout/revoke-all/active-user/audit.
- Employee credential provisioning, immutable username, one-time activation/reset, hash-only tokens, session revocation and offboarding.
- Admin-issued temporary password, hash-only first-login challenge, no pre-activation session, one-time permanent-password change, replay/concurrency protection and audit minimization.
- Shared HMAC-keyed login rate limiting and bounded cleanup.
- Real-estate catalogue CRUD/history/audit.
- Buyer Matching requirement save, property suggestion, shortlist add/read/update and audit.
- Contact identity review, merge, unmerge and audit.
- Node HTTP CRM scopes, interaction/task lifecycle, lead status lifecycle, manager reassignment, open-task handoff, idempotent replay, former-owner revocation and audit.

**Two immutable-row locking defects corrected without privilege expansion**
1. Contact merge history no longer uses `SELECT FOR UPDATE`; transaction advisory request locks plus mutable review-case/contact row locks retain serialization.
2. Lead status command receipts no longer use `SELECT FOR UPDATE`; the existing actor/request advisory lock serializes idempotency, while the lead row remains locked for the lifecycle transition.

**SELECT matrix correction:** the interaction idempotency replay query filters `key_audit_events.request_id`. Add this column to the runtime SELECT allowlist; the earlier statement that it was not actively read is superseded. No table-level audit SELECT was granted.

**CI baseline comparison:** the broad Local Admin and Event Core unit/contract suites still contain inherited failures. Their exact failing test identities were compared against the immediately preceding baseline across Node 22/24/26; no new failing identities were introduced by PR #391. The Local Admin PostgreSQL acceptance failure set also matches baseline. Targeted Event Core PostgreSQL 16 (Node 22/24/26), readiness-ledger least-privilege, session resolver and native Argon2id jobs pass.

**Boundary remains unchanged:** this acceptance proves the bounded first-slice runtime privilege contract on a disposable PostgreSQL 16 instance only. It does not authorize staging or production deployment, production grants, real client data or paid infrastructure. Staging remains BLOCKED; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

### AP-01 §15.7 post-merge verification — PASS on main (2026-12-28)

PR #391 was merged by squash as main commit `b80ce4f54c53a69c6d0f56be431e0f5a200bba99`. The post-merge push workflow `52319599415` completed all jobs. The dedicated full runtime-role PostgreSQL 16 acceptance and the readiness-ledger least-privilege acceptance both completed SUCCESS on main; the full matrix therefore passed both before and after merge.

Post-merge targeted checks also passed:
- Event Core PostgreSQL 16 acceptance on Node 22.23.4, 24 and 26.
- Opaque session resolver unit/PostgreSQL checks on Node 22.23.4, 24 and 26.
- Native Argon2id runtime checks on Node 22.23.4, 24 and 26.
- CRM compatibility audit and lead-record focused contracts.

The overall source-tree CI run conclusion remains FAILURE only because inherited Local Admin and Event Core broad unit/contract suites and Local Admin PostgreSQL acceptance still fail. Exact failing test identities were compared between the immediately preceding baseline and the post-merge main run:

| Gate | Baseline failures | Post-merge failures | New | Resolved |
|---|---:|---:|---:|---:|
| Source/unit Node 22 | 132 | 132 | 0 | 0 |
| Source/unit Node 24 | 133 | 133 | 0 | 0 |
| Source/unit Node 26 | 133 | 133 | 0 | 0 |
| Local Admin PostgreSQL Node 22 | 51 | 51 | 0 | 0 |
| Local Admin PostgreSQL Node 24 | 52 | 52 | 0 | 0 |
| Local Admin PostgreSQL Node 26 | 52 | 52 | 0 | 0 |

No new failing identities were introduced by PR #391. These inherited failures remain visible and are not suppressed or weakened. The full first-slice runtime privilege gate is ACCEPTED; this does not change the separate staging/production boundary. Staging remains BLOCKED; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.


### AP-01 §15.7 PR #391 post-merge closure — 2026-12-28

**Merge:** PR #391 was merged by squash into `main` at `b80ce4f54c53a69c6d0f56be431e0f5a200bba99`, from the exact tested head `e6f162c48edf22ea26edb8caf78d2ec37a5019ba`. The current source/test main is this merge commit; the later Release Control synchronization is documentation-only.

**Post-merge verification:**
- Source Tree run `52319599415`: full runtime-role PostgreSQL 16 acceptance PASS (job `161810640148`); readiness-ledger least-privilege acceptance PASS (job `161810639919`).
- Event Core PostgreSQL 16 acceptance PASS on Node 22.23.4 (job `161810640404`, including Chromium), Node 24 (job `161810640269`) and Node 26 (job `161810640206`).
- Opaque session resolver PostgreSQL tests PASS on Node 22/24/26; native Argon2id runtime PASS on Node 22/24/26.
- First CRM cycle integration compatibility audit run `52319599377`, job `161810641527`: PASS.
- Every disposable PostgreSQL container completed its cleanup step successfully. No production/shared database, production credential, Railway resource or paid infrastructure was used.

**Post-merge broad CI disposition:** Source Tree unit/contract suites and Local Admin PostgreSQL acceptance remain red on inherited failures. Exact failure-identity comparison against the exact-head run shows zero new and zero cleared failures in all six Node/runtime groups: Source Tree Node 22 = 132, Node 24 = 133, Node 26 = 133; Local Admin PostgreSQL Node 22 = 51, Node 24 = 52, Node 26 = 52. The overall Source Tree workflow is therefore not green; these baseline failures remain visible and are not waived.

**Final AP-01 §15.7 disposition:** CLOSED / ACCEPTED for the bounded first-slice runtime privilege contract on disposable PostgreSQL 16. The runtime role has only the reviewed column-level SELECT/INSERT/UPDATE grants, bounded rate-limit DELETE, audit sequence USAGE, and no ownership, membership, DDL, role-creation, BYPASSRLS, replication or protected-history mutation privileges. No production GRANT or migration was added.

**Release boundary:** this post-merge acceptance does not authorize staging or production deployment, production grants, real client data or paid infrastructure. Staging remains BLOCKED; product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Resume the remaining MVP-06 operational/recovery and broad L3 gates under this Release Control; preserve the no-resource/no-billable boundary.


### MVP-06 staging startup interruption and graceful shutdown — PR #394 post-merge closure (2026-12-28)

**Merge:** PR #394 was merged by squash into `main` at `b5c9e31a0dd80365aed8d0e45c3bac8b1ec724bf`, from exact tested head `a245e2aa742c56e50e2ee227bd79d3c5f1f7a427`.

**Change:** startup readiness loops now check the process supervisor before and after each bounded TCP, Event Core `/ready` and Local Admin auth-proxy attempt. When SIGTERM/SIGINT has already initiated shutdown, the startup catch does not emit a second startup failure or upgrade a graceful zero exit to status 1. The supervisor regression verifies that a child exit caused by graceful shutdown is not classified as an unexpected crash.

**Exact-head and post-merge evidence:**
- PR #394 Local Admin auth proxy/UI run `52320640847`: PASS.
- Exact-head Source Tree run `52320640897`: the new graceful-shutdown regression passed on Node 22/24/26. Caddy syntax, protected synthetic container build, pinned cloudflared email flag, Caddy header-normalization integration and archive reproducibility passed on the Node 22 path. Event Core PostgreSQL 16 acceptance passed on Node 22/24/26; runtime-role full/least-privilege acceptance, opaque-session PostgreSQL tests and native Argon2id jobs passed.
- Post-merge Source Tree run `52321054094`: full runtime-role PostgreSQL 16 acceptance and readiness-ledger least-privilege acceptance passed; Event Core PostgreSQL 16 acceptance passed on Node 22/24/26; opaque-session and native Argon2id checks passed on Node 22/24/26.
- The post-merge Source Tree workflow remains red on inherited broad suites. Exact failure-identity comparison against the exact-head run found zero new and zero cleared failures in all six runtime groups: Source Tree Node 22 = 132, Node 24 = 133, Node 26 = 133; Local Admin PostgreSQL Node 22 = 51, Node 24 = 52, Node 26 = 52. The new graceful-shutdown regression itself passes on all three Node versions.

**Boundary:** this is code/test evidence only. No live Railway service, cloudflared tunnel, public domain, database, volume, production secret, real-client data or billable resource was used. Railway TCP/UDP 7844 egress remains unverified; backup/restore/failover and live 10-agent pilot remain blocked. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

### MVP-06 protected staging image artifact hygiene — merged and post-merge verified (2026-12-28)

PR #395 `build(staging): keep the protected image runtime-only and non-root` merged as `0537189c80e57c5c9cf91d7e5304b0dc29e4d084`.

- Added candidate-root `.dockerignore` to exclude tests, scripts, docs, evidence, local data stores, dotenv examples, caches and development artifacts from the staging image context.
- Added a CI image inspection after the existing synthetic Docker build: the container must run with a non-root UID, retain the required Local Admin/Event Core runtime sources, public UI, staging entrypoint/Caddyfile and migration manifest, and omit development/test directories.
- Both pre-merge and post-merge image build/content checks passed. Post-merge source-tree run `52321476209` completed all jobs; the image build, non-root/runtime-only inspection, Caddy validation/header normalization and archive checks passed.
- Full runtime-role and readiness-ledger PostgreSQL 16 acceptance passed again on main. Event Core PostgreSQL 16, session resolver and native Argon2id checks passed across Node 22/24/26.
- Broad Local Admin/Event Core unit and Local Admin PostgreSQL failure identities exactly match the preceding main baseline across Node 22/24/26; no new failures and no resolved failures. These inherited failures remain visible.

This closes the image-content/non-root code-only hardening item. It does not execute the real tunnel against Railway or establish staging. The remaining operational gate is still the outbound Cloudflare Tunnel 7844 egress/cost boundary and target-host deployment evidence. No Railway resource or billable action was created. Staging remains BLOCKED; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

### MVP-06 Railway egress/cost boundary — read-only account verification (2026-12-28)

Read-only Railway MCP snapshot:
- Authenticated personal workspace: `nivsuvorov-wq's Projects`.
- Plan: `trial`; projects: 0; resources/containers/volumes/object storage/VMs/agents: 0.
- Current bill: $0; projected bill: $0; remaining trial credit: $5.
- No hard usage or agent spend limit is configured (`limits.usage.hard = null`).
- No Railway project/service exists from which to collect network-flow logs or test a Cloudflare Tunnel handshake.

Public platform evidence:
- Railway employee response states outbound UDP is supported and outbound protocols are not generally restricted: https://station.railway.com/feedback/allow-outbound-udp-traffic-0f74101c
- Current Railway outbound networking documentation: https://docs.railway.com/networking/outbound-networking
- Railway network-flow logs can report protocol, direction, peer, port and dropped status, but only for an existing service: https://docs.railway.com/cli/logs

**Interpretation:** general outbound UDP support makes a protocol-level block less likely, but neither the employee response nor generic docs prove that a service in this workspace can complete the actual Cloudflare Tunnel connection to port 7844. A service-specific egress/network-flow check and real cloudflared handshake are still required. The staging launcher retains cloudflared's automatic protocol selection; no forced HTTP/2 change is justified by current evidence.

**Boundary:** this was read-only account inspection and public-doc review only. No project, service, volume, database, domain, tunnel, deployment or billable resource was created. Because the workspace has no hard spend limit, the $5 trial balance is not a guaranteed cost ceiling. Do not create a temporary Railway project/service or public Quick Tunnel without a separate explicit owner authorization that accepts this bounded resource test. Until then, keep staging BLOCKED and product INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

### MVP-06 trusted-edge and BFF client-key code review revalidated (2026-12-28)

Re-read current-main Local Admin edge resolver, Caddy configuration, BFF-to-Event-Core proxy signer, Event Core verifier and their focused tests. No additional code change was justified.

- Caddy replaces the forwarded-client header from the Cloudflare-provided client address and strips alternate/spoofable forwarding headers before proxying to Local Admin.
- Local Admin validates the immediate TCP peer against the configured trusted-proxy CIDR allowlist, requires one canonical client-address value, and validates Host plus exact HTTPS Origin against the configured public origin.
- BFF-to-Event-Core client identity is HMAC-signed over timestamp, method, path and normalized client address. Event Core accepts the assertion only from the loopback BFF peer, applies a 30-second timestamp window and timing-safe signature comparison, and rejects malformed/partial or untrusted remote assertions. Unsigned loopback fallback remains local-development-only.
- Staging configuration requires the BFF/Event Core identity secret and loopback Event Core URL; the application rate limiter uses the verified client key rather than trusting browser-supplied forwarding headers.
- Focused resolver/proxy tests and Caddy forwarding-contract checks pass in CI.

**Deployment-only inputs remain unresolved:** exact public hostname/origin, the deployed immediate proxy peer address/CIDR, secret provisioning/rotation, and the actual cloudflared tunnel handshake from a Railway container. These values cannot be inferred from source or CI. The approved code topology is ready for that bounded verification; no Railway resource or tunnel was created during this review.


### MVP-06 active-core regression triage — catalogue page contract (2026-12-28)

**Finding:** the existing `real-estate-catalog-repository.test.mjs` requires `listPage()` and `count()`, including identical parameterized filters and a repeatable-read snapshot for rows plus total. Current main exposes only `list()`; the two required repository methods are absent. The Event Core GET route returns `items/limit/offset` without `total`. The current Local Admin catalogue state has no `offset/limit/total/projectId`; it requests `limit=100` with no offset or project filter and has no page controls. This silently truncates catalogues larger than 100 and breaks the documented page contract. This is an active first-slice catalogue gap, not a deferred deal/showing/calendar property-picker feature.

**Authorized implementation slice:** one vertical PR restoring:
1. a shared parameterized filter builder for query, projectId, developerId, status and externalAvailability;
2. `listPage()` that reads page rows and `COUNT(*)` in one `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY` transaction, plus a compatible `count()` method;
3. Event Core response `{items,total,limit,offset}`;
4. Local Admin 50-row pagination with previous/next controls, total count, property project filter, and offset reset on filter changes while preserving request-sequence stale-response protection.

Do not change D-11: `external_availability` remains the latest external observation with source/time, never a reservation guarantee. Do not expand this slice into deferred showing/deal/calendar pickers or add any DELETE route. Keep the existing repository tests as acceptance criteria; do not delete or weaken them. No production migration, staging resource, Railway action, real-client data or billable action is authorized by this task.


### MVP-06 catalogue pagination/project filter — PR #396 closure (2026-12-28)

**Merge:** PR #396 `feat(catalog): add snapshot-consistent pagination and project filtering` merged by squash into `main` at `f5e13c2b6ef141655560f8f682cf2c9f84b746f4`, from exact tested head `bea929890b28495939a2897e1e06bd7f893d33a6`.

**Implementation:**
- Extracted one fixed-identifier/parameterized filter builder for query, projectId, developerId, status and externalAvailability. `list()`, standalone `count()` and `listPage()` now share exactly the same predicate builder.
- `listPage()` reads ordered rows and `COUNT(*)` inside one `BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY` transaction; rollback and client release are guaranteed on failure. Event Core returns `{items,total,limit,offset}`.
- Local Admin now uses 50-row pages with total count, previous/next controls, project filter for properties, and resets offset when search/filter/kind changes. The loader snapshots page/filter inputs and retains request-sequence ownership guards.
- D-11 unchanged: `external_availability` is still an external observation with source/time, never a booking/reservation guarantee. Existing action authorization and manager-only writes remain unchanged. No migration, schema, production grant or DELETE route was added.

**Exact-head focused evidence:** run `52324235948` PASS: Event Core unit/contracts, guarded PostgreSQL 16 + Chromium acceptance, Local Admin JavaScript syntax and focused BFF/UI tests. Run `52324235930` PASS: scoped Event Core read routes and lead-record URL/BFF/UI contracts. Run `52324235888` PASS: Local Admin auth proxy/UI tests. Runtime-role full and least-privilege PostgreSQL acceptance PASS; opaque-session tests and native Argon2id runtime PASS on Node 22/24/26; Event Core PostgreSQL 16 acceptance PASS on Node 24/26.

**Broad suite disposition:** compared exact failed-test identities with pre-PR main run `52321476209`. Source Tree Node 22: 132 → 130 failures; Node 24: 133 → 131; Node 26: 133 → 131. No new failure identities; the two catalogue page/list-count failures were cleared on all three versions. Local Admin PostgreSQL broad suite identities remained unchanged: Node 22 = 51, Node 24 = 52, Node 26 = 52. These inherited broad suites remain red and are not waived. The PR Source Tree Node 22 PostgreSQL/Chromium matrix had one inconsistent `agent interaction is recorded once` assertion failure; the exact-head focused acceptance run on the same SHA passed the equivalent Chromium interaction + follow-up task journey and the full PostgreSQL acceptance. Treat this as a transient test discrepancy, not as a fully green exact-head matrix.

**Post-merge:** Source Tree push run `52324813383` is still in progress at the time of this checkpoint. Record its final job outcomes before closing post-merge verification. No production/shared DB, Railway resource, public tunnel, paid resource or real-client data was used. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; staging remains BLOCKED.


### MVP-06 catalogue pagination — post-merge verification and broad L3 failure classification (2026-12-28)

**Post-merge Source Tree run `52324813383`:** completed. The following focused acceptance gates passed:
- Full runtime-role PostgreSQL 16 acceptance and readiness/runtime least-privilege acceptance.
- Event Core PostgreSQL 16 acceptance on Node 22.23.4, Node 24 and Node 26, including Chromium integrated journeys.
- Opaque session resolver unit/PostgreSQL tests and native Argon2id runtime on Node 22/24/26.
- Protected Caddy validation, synthetic staging image build, non-root/runtime-only image inspection, cloudflared pinned flag, Caddy header normalization and reproducible release archive.
- Local Admin JavaScript syntax and focused BFF/UI tests were green on exact-head PR runs `52324235888` and `52324235948`; scoped Event Core read routes and lead-record URL/BFF/UI contracts passed run `52324235930`.

**Post-merge broad failure comparison against pre-PR main run `52321476209`:**
- Source Tree Node 22: 132 → 130 failed identities; Node 24: 133 → 131; Node 26: 133 → 131. Zero new failure identities in all three groups. The two cleared identities are `catalog list and count share the exact parameterized filter predicates` and `catalogue page reads rows and total in one repeatable-read snapshot`.
- Local Admin PostgreSQL: Node 22 remains 51, Node 24 remains 52, Node 26 remains 52. Zero new and zero cleared failure identities in all three groups.
- Broad suites remain red. No test was skipped, deleted, weakened, hidden or waived. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

**Failure-domain classification from the exact post-merge Node 22 Source Tree log (130 identities):**
- 47 failures originate in `apps/local-admin/tests/crm-ui-request-sequence.test.mjs`. They span finance/analytics, deal-document and booking state, attachment/document workspaces, calendar/showing modal state, object metadata/relation/filter-tree workspaces, saved views, record-page/widget configuration and other advanced UI modules. Most assert loaders, state properties or handlers that are not part of the current mounted first-agency UI. Keep these visible; do not reintroduce dormant feature bundles solely to satisfy stale source-marker tests.
- Event Core failures cluster in explicitly deferred modules: workflow trigger/outbox/execution, Toчка statement registry/import, deal booking/assignment/commission/document register, attachments/scanning, calendar/showing/feedback, marketing campaign/spend, KPI/record-page/widget aggregation, object capability/field/relation metadata and global search.
- Four `crm-catalog-navigation.test.mjs` failures expect advanced catalogue URL/deep-link state and global-search browser-history restoration. Those behaviors are outside the approved pagination/project-filter slice; defer until the global-search/navigation surface is authorized and mounted. The new page/count/snapshot tests and HTTP/BFF/UI pagination tests all pass.
- No active first-slice acceptance journey failed post-merge. The one PR exact-head Node 22 `agent interaction is recorded once` discrepancy did not recur post-merge: Node 22/24/26 Event Core PostgreSQL/Chromium acceptance all passed.

**Scope decision:** keep Finance, deal/booking/commission, attachment/document storage, scanning, calendar/showing/feedback, marketing, workflow automation/outbox, global search, saved views and advanced record-page/widget/object metadata as deferred domains. Do not expand MVP-06 into these domains merely to turn the inherited broad suite green. The next code task must come from a demonstrable defect in an approved first-slice journey; otherwise continue owner/privacy and operational/recovery gates. `TASK-FIELD-01` and `FIELD-05` remain unresolved owner decisions. Railway staging remains BLOCKED by unverified service-specific tunnel egress and the absence of a hard no-billable cost boundary; no Railway resources or billable action were used.



### MVP-06 TASK-FIELD-01 and FIELD-05 — owner decisions — 2026-12-28

**TASK-FIELD-01 — APPROVED.** Free-text `task.title` must not be returned or rendered in agent-facing task list/detail, task-status mutation responses, or agent lead-relations task summaries. Replace it with fixed structured `task_type: follow_up` (“Последующее действие”). Preserve D-07 exactly (task assignee OR current owner of linked lead); this is field minimization only, with no row-scope change, manager task-summary grant, schema migration or change to persisted title/task creation input. Implementation candidate carries PR #398 source/test changes onto the current-main branch; exact-head CI remains required.

**FIELD-05 — APPROVED.** Developer phone/email are shared business contact fields and may remain visible in property/developer detail to all active agents and managers within the existing catalogue read scope. This is limited to developer business contacts; it does not authorize client personal-contact visibility or any other private fields. No access expansion or projection change is required because the current catalogue already returns these fields to both roles.

**FIELD-05 search boundary — NOT APPROVED.** Global search must not match developer records by phone or email, even if those values are omitted from results, because match/no-match is a record-existence side channel. The global-search repository/route remain dormant/unmounted. Any future activation must exclude developer phone/email from match predicates and include negative tests. The latest main change to global-search interaction behavior is retained by this branch; this decision does not activate global search.

**Separate governance boundary:** developer update audit JSON, catalogue replay snapshots and property history may retain phone/email. FIELD-05 authorizes catalogue detail display only; it does not decide audit-reader access, retention, archival or deletion. Preserve those stores pending a separate policy decision; do not purge or redact data.

**Product and infrastructure boundary:** these decisions do not authorize deployment, staging, paid resources or use of production/client data. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### TASK-FIELD-01 / FIELD-05 — exact-head CI diagnosis — 2026-12-28

**Current PR:** #400, exact reviewed head `3575cc1ccf7ec73ac6ad6a7a6b7462694a72b0a6`, based on current `main` `763b6922c32c90a869a14ff354b990f6307dc0d9` (0 commits behind). PR #398 was superseded and closed unmerged; do not use its stale branch for integration.

**TASK-FIELD-01 implementation:** the agent task list/detail and lead-relations summaries expose only `task_type: follow_up` (“Последующее действие”), not free-text `task.title`. Task status mutation reads/returns the structured type only. Persisted title and task creation input are unchanged; no schema migration. D-07 row visibility remains executor OR current linked-lead owner. The Chromium acceptance test now identifies the follow-up by opaque task ID rather than title and checks the title-free projection.

**Exact-head focused evidence on `3575cc1`:**
- Run `52331026790` — focused Event Core unit/contracts, guarded PostgreSQL 16 acceptance, Local Admin syntax and focused BFF/UI contracts: PASS.
- Run `52331026804` — first CRM cycle integration compatibility audit: PASS.
- Run `52331026878` — scoped Event Core read-route contracts and lead-record URL/BFF/UI contracts: PASS.
- The lead operational status slice and focused browser/first-cycle checks passed. D-07 scope and status lifecycle are unchanged.

**Broad CI baseline comparison:** exact workflow/job/runtime comparison against immediately preceding main SHA `763b6922c32c90a869a14ff354b990f6307dc0d9` (baseline Source Tree run `52329812486`) found zero new and zero cleared failure identities in all six comparable groups: Local Admin PostgreSQL 16 on Node 22/24/26 and Source Tree unit/contract suites on Node 22/24/26. The PR Source Tree run `52331026822` remains red on inherited Local Admin and Event Core broad unit/contract suites and Local Admin PostgreSQL acceptance. These failures remain visible; no test was skipped, deleted, weakened, hidden or waived. Do not describe the broad workflow as green.

**Remaining exact-head check:** Local Admin authentication UI run `52331026880` is still `pending` and currently has no jobs reported. It has not passed and must be checked again before merge. Do not rerun or manually dispatch Actions. Once it completes, inspect its exact-head result and merge only if it passes and no new privacy/task-specific failure appears. GitHub currently reports the PR as mergeable, but mergeability is not acceptance.

**FIELD-05 disposition:** developer phone/email display remains approved within the existing catalogue scope for active agents and managers; phone/email search matching remains not approved and global search remains dormant/unmounted. Audit/replay/history retention is unchanged and unresolved.

**Release boundary:** no deployment, staging resource, paid infrastructure, production database or real-client data used. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; staging remains BLOCKED.


### TASK-FIELD-01 / FIELD-05 — verified follow-up after exact-head comparison — 2026-12-28

This entry supersedes the earlier exact-head CI diagnosis immediately above where its head/run references differ.

- The privacy implementation was tested at head `3575cc1ccf7ec73ac6ad6a7a6b7462694a72b0a6`, based on `main` `763b6922c32c90a869a14ff354b990f6307dc0d9`. The branch had zero commits behind main.
- Focused run `52331026790` passed Event Core unit/contracts, guarded PostgreSQL 16 acceptance, Local Admin syntax and focused BFF/UI contracts. Compatibility audit `52331026804`, scoped read/lead-record contracts `52331026878`, and lead operational status slice `52331026790` passed.
- Broad Source Tree run `52331026822` failed in broad Local Admin/Event Core unit/contract suites and Local Admin PostgreSQL acceptance. Exact failed-identity comparison with baseline run `52329812486` on the same base SHA found zero new and zero cleared failures in all six matching job/runtime groups (Local Admin PostgreSQL and Source Tree, Node 22/24/26). These broad suites remain red and visible; no tests were weakened or waived.
- Local Admin authentication UI run `52331026880` remained pending with no jobs reported; it was not a pass. No merge was authorized on that intermediate head.
- A documentation-only RC synchronization commit was then added: `eeb7c5b7d800da7d72fa93c682d7da5ee923c049`. That changed the exact head, so all checks must be re-evaluated on the resulting latest PR head; previous-head checks are evidence for the implementation, not exact-head merge checks.
- On the new head, workflows have been queued: Source Tree `52331467024`, lead operational status `52331467038`, compatibility audit `52331467047`, lead-record contracts `52331467002`; Local Admin authentication UI `52331466979` is pending. None of these new-head workflows is yet a pass.
- PR #400 remains open and unmerged. Do not merge until the new exact-head checks complete, the auth UI workflow passes, and no new privacy/task-specific failures appear.

No deployment, staging resource, paid infrastructure, production database or real-client data was used. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; staging remains BLOCKED.


### TASK-FIELD-01 / FIELD-05 — current integration disposition — 2026-12-28

This entry supersedes the earlier PR #400 open-state and current-head references in the preceding diagnostic notes.

- PR #399 is MERGED at main SHA `763b6922c32c90a869a14ff354b990f6307dc0d9`; developer phone/email are excluded from developer global-search matching, with a focused negative source-contract test. FIELD-05 display approval remains limited to existing catalogue detail scope for active agents and managers. Audit/replay retention remains unresolved and unchanged.
- PR #401 is MERGED at `5573abeb56b0de90c0a27aa93f05294c311a8850`; the draft recovery runbook no longer claims MFA is enabled for first-slice roles. This advanced main after PR #400 was created.
- PR #400 was CLOSED / UNMERGED as superseded. PR #402 is the active candidate, based on main `5573abeb56b0de90c0a27aa93f05294c311a8850` with zero commits behind before this documentation-only synchronization. It carries the same TASK-FIELD-01 source/test changes and approved field decisions; the task browser acceptance locates the follow-up task by opaque task ID, not free-text title.
- Previous exact-head `3575cc1` focused evidence remains valid for the unchanged application/test files: operational acceptance, compatibility audit and lead-record contracts passed; broad Source Tree and Local Admin PostgreSQL failure identities matched the immediately preceding main baseline exactly on Node 22/24/26 (zero new, zero cleared identities in all six groups). This is prior-head evidence, not a pass claim for PR #402's current exact head.
- PR #402's initial exact-head workflows were started on `2ec555e9a117669ff5f47561885ae8fb233b352d`: Source Tree run `52332681988`, Local Admin auth/UI run `52332681991`, focused operational run `52332682075`, compatibility audit `52332682179`, and lead-record contracts `52332682019`. These are not yet all complete; exact-head status must be refreshed after this documentation commit. Do not merge until all relevant exact-head focused workflows complete, Local Admin auth/UI passes, and broad failures are compared against the current-main baseline.

**Release boundary:** no deployment, staging resource, paid infrastructure, production database or real-client data used. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; staging remains BLOCKED.


### TASK-FIELD-01 / FIELD-05 — merged implementation and post-merge verification — 2026-12-28

**Integration:** PR #402 was merged to `main` at `5e0a1eaed06b7bdc86540cec0e7de9bc51b697cf`. PR #400 and PR #398 were closed unmerged as superseded. PR #399 (developer search boundary) and PR #401 (recovery-runbook MFA wording) are merged. This entry supersedes all earlier notes in this file that describe PR #400 or PR #402 as open, pending, or unmerged.

**TASK-FIELD-01 now in main:** agent-facing task list/detail, task-status mutation responses and agent lead-relations task summaries expose fixed `task_type: follow_up` (“Последующее действие”) and do not return/render free-text `task.title`. Persisted title and task creation input are unchanged; no schema migration. D-07 remains unchanged: task executor OR current owner of linked lead. No manager task-summary visibility was added. The Chromium acceptance test identifies the task by opaque task ID, not title.

**FIELD-05 now in main:** developer phone/email remain visible as shared business contacts in property/developer detail to active agents and managers within the existing catalogue scope. Global-search developer matching excludes phone/email; the focused negative contract test is merged in PR #399. This does not authorize client personal-contact exposure. Audit JSON, replay snapshots and property history retention/access remain unresolved and unchanged.

**Exact PR-head evidence for PR #402 head `e0cd4a015b95cc7334fa6ceadaaf31fdd52b9b07`:**
- Local Admin authentication/UI run `52332808504`: PASS.
- First CRM cycle compatibility audit `52332808371`: PASS.
- Lead-record/scoped-read contracts `52332808626`: PASS.
- Focused Event Core, guarded PostgreSQL 16/Chromium and Local Admin BFF/UI acceptance `52332808366`: PASS.
- Source Tree run `52332808372`: FAIL on inherited broad suites. Exact failed-identity comparison against baseline run `52329812486` on main SHA `763b6922c32c90a869a14ff354b990f6307dc0d9` found zero new and zero cleared failures in all six comparable groups: Source Tree unit/contracts and Local Admin PostgreSQL acceptance on Node 22/24/26. Failures remain visible; no tests were weakened, skipped, hidden or waived.

**Post-merge verification on merge commit `5e0a1ea`:** compatibility audit `52333221990` PASS; Source Tree `52333222105` remains FAIL with the same six-group exact baseline identity comparison (0 new, 0 cleared). Do not describe the broad Source Tree workflow as green.

**Operational/recovery code-only review:** inspected the staging entrypoint, environment allowlist and synthetic-database guards, Caddy proxy identity handling, child-process shutdown supervisor, disposable PostgreSQL backup/restore guard and recovery runbook. No new fail-open defect was found in the inspected paths. No live network, tunnel, deployment or restore exercise was performed. PR #401 corrected the historical runbook checklist so it no longer claims MFA is enabled for first-slice roles. The runbook remains `DRAFT / NOT APPROVED / NOT EXERCISED`; proposed RPO/RTO remain unapproved.

**Remaining boundary:** staging and pilot remain BLOCKED pending the live egress/network verification and the separately required explicit approval for any Railway/paid-resource test. The general authorization to continue privacy and operational work is not financial consent. No Railway resource, deployment, paid infrastructure, production database or real-client data was used.

**Product status:** `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 protected Quick Tunnel Host routing — PR #366 post-merge record — 2026-12-28

- **Integration:** PR #366 merged by squash at `1da69c15c99cfad7ccd4d1e8d57a09d719d43b91` from exact tested head `0918d66d4680aba5ddbb09c168d5ae5ecb71eb4a`. PR #364's unique three-file correction was replayed onto current main before merge; no change was lost.
- **Correction and preserved boundary:** loopback-bound Caddy now accepts the generated public Quick Tunnel Host while proxying only to loopback Local Admin. Required `CF-Connecting-IP` validation, canonical `X-Forwarded-For` replacement and alternate client-IP header stripping remain intact. The integration test verifies Host preservation.
- **Evidence:** Source Tree run `52292176883` passed Caddy validation, live header-normalization integration and three Caddy source contracts; Local Admin auth proxy/UI run `52292176925` passed. Event Core PostgreSQL 16 acceptance, native Argon2id and opaque-session checks passed on Node 22/24/26. Broad Source Tree failed identities matched baseline run `52288988035` exactly (132/132, zero new/cleared); Local Admin PostgreSQL broad failures remain visible and are not represented as passing.
- **Boundary:** code/configuration only; no tunnel, Railway resource, deployment, paid usage, production exposure or real data. Egress/cost preflight remains unresolved; staging and live pilot remain BLOCKED.
- **Next action:** continue only non-billable operational/recovery readiness work; do not create or deploy staging resources without separate explicit cost-capped approval.


### Engineering documentation authority cleanup — 2026-12-28

- **Scope:** documentation/navigation only. The current application/source-test baseline remains `3fc536d787e9af3e1447a3760850f9d57e50469f`; the subsequent `main` diff through this closeout contains only documentation/navigation changes across 34 paths; no application source, test, SQL, workflow or runtime-configuration changes are present.
- **Startup/navigation reduced:** `docs/INDEX.md` is now 46 lines (was 122); it links only the core authorities and high-value specialist references. `AGENTS.md` remains 42 lines, Engineering Guide 62 lines, Developer Feedback Loop is now a 12-line historical pointer (was 65). Routine startup is Release Control snapshot + one active item; specialist material is on-demand.

- **False tooling instructions removed:** the former Developer Feedback Loop described `scripts/dev/test-fast.sh`, `.devcontainer/` and `.github/workflows/key-os-fast-feedback.yml` as live. The current main tree contains none of those paths. The file is now a 12-line historical pointer and explicitly forbids treating those commands/jobs as available or recreating them without a measured active-task bottleneck.
- **Stale source maps corrected:** Implementation Catalog last described source/test SHA `190c2a60f19d8cdcf3eb6e04f21aec2406270720`; current baseline is newer and the intervening source comparison contained 59 changed paths. Catalog is now explicitly `HISTORICAL / NOT CURRENT`, path orientation only. Source Manifest audited SHA `7b9fbbbf31a71d86e5ca27f51e419d341eac7c0c` is likewise explicitly dated/stale in navigation. Live source + exact-SHA tests and this Release Control govern current status.
- **Conflicting context removed:** README, AGENTS, Project State, Index and Passport no longer present stale catalog/manifest data as current. Serial-first execution and optional skill use remain consistent. Historical donor/Twenty/playbook research remains preserved but is not an active workflow.
- **Disposition:** no product/runtime files or tests changed; no test/CI gate was weakened; no historical evidence was deleted. The docs tree remains 286 files. Do not start a mass-delete/archive pass: the next useful documentation action is to refresh the Implementation Catalog only when a concrete active task needs an authoritative capability map, not as a standalone documentation project.
- **Next action unchanged:** continue the existing non-billable MVP-06 regression and recovery-readiness item. No paid egress probe, Railway resource, deployment or live pilot is authorized.


### Local Admin documentation drift correction — 2026-12-28

- Reconciled `apps/local-admin/README.md` against current `auth-ui.js`, Local Admin server/BFF route gates, auth UI contract tests and the Event Core Chromium acceptance journey. The former 2026-12-24 appendix incorrectly claimed that logout, employee provisioning/deactivation, CSRF-cookie rehydration and hard-reload session restore were absent; those capabilities and their focused acceptance evidence are now described accurately. MFA remains deferred and its enrollment/verification routes remain outside the BFF allowlist. Contacts UI/API remains a separate limitation.
- Corrected the stale statement that the implementation catalog is the current capability authority; Release Control + live source/exact-SHA acceptance are authoritative. Replaced unsupported claims that browser/PostgreSQL acceptance was absent with the actual disposable CI boundary. Historical 2022-10/23 artifacts and the legacy Local Admin migration runner remain explicitly non-executable historical material; Event Core migrations 001–028 are the current canonical path.
- Documentation-only: no application source, tests, SQL, workflow, runtime configuration or product scope changed. No deployment, network test, Railway resource or billable action. Current main before this RC note: `2081f76da20ac2ea38b6691939754abeaa57c791`.


### Security-document and staging-launcher reconciliation — 2026-12-28

- **Current-main security documents reconciled:** Native Field Data Classification now records TASK-FIELD-01 implementation in PR #402 and FIELD-05 implementation in PR #399, while preserving the audit/replay/property-history retention boundary. Employee Auth Implementation Status now supersedes the stale 2026-12-27 claim that admin deactivation is unavailable: the owner-approved admin-only Event Core/BFF route is mounted and its Chromium/PostgreSQL lifecycle acceptance is recorded in the existing evidence. UI/BFF/Event Core Caller Matrix now lists the active auth route allowlist and fixed task-type projection; MFA, public activation/reset delivery, contacts, global search and deferred CRM domains remain unmounted as specified.
- **Stale PR disposition:** PR #319 closed unmerged as superseded. Its 2026-12-27 TASK-FIELD-01-open snapshot is obsolete after PRs #399/#402; current policy/evidence is preserved in main security docs and this Release Control.
- **Local Admin README correction:** current-main logout, session/CSRF reload restoration, admin provisioning and deactivation are no longer described as absent. The document now distinguishes disposable Chromium/PostgreSQL CI acceptance from live deployment and marks the old Local Admin migration procedure non-executable; Event Core migrations 001–028 are the canonical migration path.
- **Code-only staging launcher review:** re-read entrypoint, process supervisor, staging runtime builder, Dockerfile, Caddyfile, and supervisor/ingress integration tests. No new fail-open defect was established. The review did not execute a network/tunnel, database, deployment or restore operation; Railway 7844 egress and hard no-billable cost boundary remain unresolved.
- **Disposition:** documentation and review only; no application source, tests, SQL, workflow, runtime config, infrastructure or product scope changed. No tests were rerun for documentation-only changes. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; staging and live 10-agent pilot remain BLOCKED.
- **Next action unchanged:** continue non-billable MVP-06 operational/recovery readiness work. Do not provision Railway resources or run a paid egress probe without separate explicit cost-capped approval.


### Documentation drift and recovery-harness review — 2026-12-28

- Updated the Local Admin README and three security references to distinguish current-main facts from dated snapshots. Corrected stale auth lifecycle claims and superseded the old TASK-FIELD-01/FIELD-05 pending status with the merged implementation and exact Release Control evidence. PR #319 closed unmerged as superseded; no unique current policy was lost.
- Reviewed the disposable PostgreSQL logical backup/restore harness and guard: explicit opt-in, dedicated isolated container, exact loopback `keyos_test` source, PostgreSQL 16 identity checks, generated restore database, in-memory custom archive, schema/table/row-digest/sequence/extension/large-object comparison, and forced cleanup. No new unsafe path was established in this static review. This remains a one-container logical round-trip, not off-site backup, roles/ACL, WAL/PITR, provider failover or disaster-recovery acceptance.
- Combined with the preceding entrypoint/supervisor/runtime/Docker/Caddy review, no new code defect was identified in the inspected MVP-06 operational paths. No code change or test run was justified by this review.
- **Current main before this RC note:** `d7c6aeced7cc682b97a31729024328c11f0a2ef0`. Documentation-only delta; application source/test baseline unchanged. No network/tunnel, database, restore, Railway resource, deployment, paid action or real-client data was used.
- **Next action unchanged:** non-billable operational/recovery readiness. Railway service-specific TCP/UDP 7844 egress and hard no-billable cost boundary remain the external blocker; do not provision resources without separate explicit cost-capped approval.

### Repository stabilization — bounded open-PR triage — 2026-12-28

**Verified base:** current main at 82daae769d6fb3fbf1ea0b68bd277c6c11079af0 (confirmed by the exact base SHA of current-main PR #358). No branch refs were deleted and no commit history was rewritten.

**Closed unmerged, with branches/history preserved:**
- **#213** — AP-01 calendar/attachment stack; explicitly deferred outside MVP-06 and 70 ahead / 479 behind current main.
- **#242** — stale documentation-only reconciliation; four documentation paths, 4 ahead / 223 behind.
- **#246** — contact-identity characterization; owner policy unresolved and not part of active MVP-06.
- **#262** — unrelated Tochka registry contract repair; not an approved first-agency MVP-06 slice.
- **#218** — stale stacked local-provisioning candidate; not independently mergeable.
- **#226** — partial password-policy branch stacked on an obsolete lead-status branch; incomplete as a vertical slice.
- **#215** — isolated interaction-history candidate on an obsolete base.
- **#216** — isolated reassignment UI candidate on an obsolete base.
- **#219** — obsolete monolithic integration candidate; 996 commits ahead / 244 behind and 165 changed paths, not a reviewable merge surface.
- **#223** — stale CI/PostgreSQL acceptance candidate; 6 commits ahead / 237 behind.

All closures are administrative dispositions only. The branches and commit histories remain available as donor material; no source files, commits or branches were deleted.

**Remaining open candidates:**
- **#358 — retain as the only current-main focused CRM UI contract candidate.** Head 193eecccd310ab05288ed43be9a1ebd42033a913, base 82daae769d6fb3fbf1ea0b68bd277c6c11079af0, 3 commits ahead / 0 behind at triage. Local Admin authentication/UI workflow passed. Broad Source Tree remains failed. The Local Admin PostgreSQL failure comparison against run 52324813383 showed 46 shared failed identities, 5 cleared and 0 new on Node 22; Node 24/26 aggregate failures remain. Node 22 Source Tree comparison showed 125 shared identities, 5 cleared and 2 additional catalogue-page test identities; those tests are outside #358's changed files, so they are not attributable to this PR, but the prior baseline is insufficient to call all broad failures unchanged. Do not merge until the two catalogue test failures and exact applicable baseline are reconciled, or a newer valid exact-base baseline establishes their status.
- **#320 — retain as the sole recovery-test candidate.** Its disposable PostgreSQL logical backup/restore test is relevant to MVP-06 recovery readiness, but the branch is 9 commits ahead / 35 behind current main. Do not merge until it is reconciled with current main and its exact-head acceptance is complete.

**Result:** open PR count reduced from 12 to 2. This was a bounded PR-hygiene pass, not a claim that the repository or release gates are complete. Do not repeat a repository-wide audit or mass-delete historical branches. Next: finish the evidence-based review of #358 and #320, then continue the existing non-billable MVP-06 recovery-readiness item. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY; no paid infrastructure, deployment, production access or real-client data was used.

### Repository stabilization — correction to PR base comparison and final open-PR disposition — 2026-12-28

**Correction:** the preceding bounded-triage note incorrectly treated PR #358's base SHA (82daae769d6fb3fbf1ea0b68bd277c6c11079af0) as current main. It was only that PR's historical base. The live main branch was fetched directly; current main before this correction is commit 0c15d6ec2ef02fc71a4f5d8bc3704db286f75aea, whose parent is b6fdbae7331c82e20fb14ed48fe8892dfe94b169. The prior 82daae... base is stale.

**Recomputed against the actual live main:**
- PR #358: 3 commits ahead / 117 behind; not a current-main candidate.
- PR #320: 9 commits ahead / 152 behind; not a current-main candidate.

Both PRs were closed unmerged. Their branches and full histories remain intact. #358's focused UI workflow had passed on its old head, but broad Source Tree remained failed and the baseline comparison was insufficient for merge. #320's disposable logical backup/restore harness remains a possible donor, but it has not been accepted as current recovery evidence. Neither branch was merged, rebased, deleted or rewritten.

**Final PR hygiene state:** all 12 PRs present at the start of this triage are now closed unmerged; the repository has zero open PRs. This does not mean all historical branches were deleted or all release gates are complete. Preserve branches as donor/history; do not mass-delete refs. Any future work must start from live main and create a fresh, bounded candidate only after the active Release Control task justifies it.

**Next action remains:** continue the existing non-billable MVP-06 recovery-readiness work from current main. Reuse historical backup/restore or UI-test code only after source-level re-review and exact-head acceptance. No paid infrastructure, deployment, production access or real-client data was used. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.


### MVP-06 recovery harness — remove Docker argv password exposure — 2026-12-28

**Integration:** PR #406 `test(recovery): keep backup password out of docker argv` merged by squash into `main` at `c9b6cc99e8ddb631d8c7f1a94029c98b6e4f7942`, from exact tested head `04cede626502bc5f15c4d252ee124a9092f4d58f`.

**Finding and correction:** the opt-in disposable PostgreSQL logical backup/restore harness previously passed the disposable database password to `docker exec` as an argv value (`PGPASSWORD=<secret>`). Process arguments can be observable to other processes running under the same host identity. The harness now places the value in the spawned Docker CLI process environment and passes only the variable name (`--env PGPASSWORD`) in argv. No database URL, password, archive, schema, production backup mechanism or runtime application path changed.

**Focused tests:** added `postgres-backup-restore-assertions.test.mjs` covering password-bearing and password-free Docker invocation construction. Both tests passed in exact-head Source Tree runs on Node 22.23.4, Node 24 and Node 26 (run `52339502665`; source-integrity/unit-test jobs). The Event Core runtime-role acceptance and Event Core PostgreSQL 16 acceptance jobs also passed across their configured Node runtimes.

**Broad-suite baseline comparison:** compared PR run `52339502665` against the immediately preceding main Source Tree run `52333222105`:
- Source Tree unit/contract failure signatures matched exactly on Node 22.23.4, Node 24 and Node 26. Node 22 retained 130 failed identities; Node 24/26 signature sets were byte-for-byte identical after removing timestamps/durations.
- Local Admin PostgreSQL broad acceptance failure signatures matched exactly on Node 22.23.4, Node 24 and Node 26 (51 assertions each). These are inherited failures; no new failure identity was introduced by PR #406.
- No tests were skipped, deleted, weakened, hidden or waived. Broad Source Tree and Local Admin PostgreSQL suites remain red and must not be described as green.

**Post-merge:** PR #406 is closed/merged; current main is `c9b6cc99e8ddb631d8c7f1a94029c98b6e4f7942`. No post-merge push workflow run was returned for this merge commit; acceptance evidence above is from the exact tested PR head. No manual rerun or dispatch was issued.

**Recovery boundary unchanged:** this is still a guarded, opt-in logical round-trip inside one disposable PostgreSQL 16 container. It does not provide independent/off-site backup, backup retention, encryption/key custody, roles/ACL restoration, WAL/PITR, external file/object recovery, provider failover, fencing, DNS cutover or measured RPO/RTO. Runbook remains `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`. Railway egress/cost boundary and independent recovery infrastructure remain external blockers; no billable resource, deployment, production database or real-client data was used.

**Next action:** continue only non-billable recovery-readiness work from current main. Do not provision staging/recovery infrastructure or consume trial credit without separate explicit cost-capped approval. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 recovery acceptance — execute logical backup/restore in CI — 2026-12-28

- **Integration:** PR #407 `test(recovery): run backup restore acceptance in CI` merged into `main` at `17eb0f7e33686574dbabd9f74d64afae8904910b`, from exact reviewed/tested head `f0e63cdd7170da624553d7df251d2bdc60f9728e`. One workflow-only line enables `RUN_BACKUP_RESTORE_ACCEPTANCE=1` for the existing Node 22.23.4 Event Core PostgreSQL 16 acceptance leg; Node 24/26 do not repeat the same expensive round-trip. No application source, DB schema, runtime behavior, credentials, deployment or infrastructure changed.
- **Exact-head evidence:** PR workflow run `52340433138`. Event Core PostgreSQL 16 acceptance passed on Node 22.23.4/24/26; runtime-role acceptance and opaque-session checks passed. The opt-in backup/restore path executed in the Node 22.23.4 guarded acceptance step and passed. Existing Source Tree and Local Admin PostgreSQL broad jobs remained failed.
- **Post-merge evidence:** push workflow run `52340971629` completed. The Event Core PostgreSQL 16 acceptance job on Node 22.23.4 passed, including the guarded backup/restore path; container teardown passed. Event Core PostgreSQL 16 on Node 24/26, full runtime-role acceptance and opaque-session checks passed. The same six broad jobs remain failed: Source Tree unit/contract/build on Node 22.23.4/24/26 and Local Admin PostgreSQL 16 on Node 22.23.4/24/26.
- **Failure comparison:** compared PR #407 run `52340433138` with the immediately preceding PR #406 exact-head run `52339502665` for matching workflow/job/runtime. Source Tree failure identities were identical after removing durations (Node 22: 130; Node 24: 131; Node 26: 131; zero new/cleared identities). Local Admin PostgreSQL failure assertions/errors also matched in the corresponding jobs; no new failure attributable to this one-line workflow change was identified. This is a comparison to the preceding exact-head run, not a separately established fresh-main baseline. Failures remain visible and are not waived.
- **Recovery boundary:** CI now continuously exercises the existing guarded logical round-trip inside one disposable PostgreSQL 16 container. This still does not establish off-site/independent backup, retention, encryption/key custody, roles/ACL restoration, WAL/PITR, external object/file recovery, provider failover or measured RPO/RTO. Runbook remains `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`.
- **Disposition and next action:** no further code change is justified by this PR. Continue the existing non-billable MVP-06 regression/recovery-readiness item from current `main`; keep independent storage and Railway TCP/UDP 7844 egress verification blocked pending separate explicit cost-capped owner approval. Do not provision resources, deploy or start the live 10-agent pilot. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 recovery harness — enable logical backup/restore acceptance in committed-source CI — 2026-12-28

**Integration:** PR #407 `test(recovery): run backup restore acceptance in CI` merged into `main` at `17eb0f7e33686574dbabd9f74d64afae8904910b`, from exact tested head `f0e63cdd7170da624553d7df251d2bdc60f9728e`. Base was `5836a05a891fc3f619232af58d62af8d5908cd1d`. One workflow line changed: `RUN_BACKUP_RESTORE_ACCEPTANCE=1` is set only on the Node 22.23.4 Event Core PostgreSQL acceptance leg, reusing the existing isolated PostgreSQL 16 container and destructive-test guard. No application source, schema, runtime behavior, credentials, deployment or paid infrastructure changed.

**Acceptance evidence:** exact-head PR workflow run `52340433138`; the Event Core PostgreSQL 16 acceptance leg on Node 22.23.4 (job `161882076050`) completed successfully, including the guarded PostgreSQL acceptance step and container teardown. The backup/restore assertion reported a successful logical round-trip (8 schemas, 63 tables, 625 rows, 8 sequences; archive 454,028 bytes). Event Core PostgreSQL 16 and runtime-role acceptance legs passed on the configured Node versions. The harness is now actually invoked by the normal committed-source CI path once per matrix, rather than remaining dormant behind an unset flag.

**Post-merge verification:** push workflow run `52340971629` for merge commit `17eb0f7e...` completed all 17 jobs. Six broad jobs remain failed: Source Tree unit/contract/build and Local Admin PostgreSQL acceptance on Node 22.23.4, 24 and 26. Compared exact failure identities against immediately preceding main baseline run `52333222105`:
- Source Tree Node 22: 132 baseline / 132 current; identical extracted failure identities, 0 new, 0 cleared.
- Source Tree Node 24 and 26: 192 / 192 each; identical extracted failure identities, 0 new, 0 cleared.
- Local Admin PostgreSQL Node 22: 53 / 53; Node 24 and 26: 83 / 83 each; identical extracted failure identities, 0 new, 0 cleared.
- The Event Core PostgreSQL 16 Node 22/24/26 legs and full runtime-role acceptance passed post-merge. The dedicated backup/restore invocation itself is in the Node 22 Event Core acceptance leg.

**Disposition:** PR #407 is merged and post-merge acceptance confirms no new broad-suite failure identity attributable to this one-line workflow change. Broad CI is still red and must not be described as green. No tests were skipped, deleted, weakened, hidden or waived. No rerun was issued.

**Recovery boundary unchanged:** this proves a guarded logical round-trip within one disposable PostgreSQL 16 CI container only. It does not establish independent/off-site backup, retention, encryption/key custody, roles/ACL restoration, WAL/PITR, external file/object recovery, provider failover, fencing, DNS cutover or measured RPO/RTO. Disaster Recovery Runbook remains `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`. Railway egress and independent recovery infrastructure remain external blockers; no billable resource, deployment, production database or real-client data was used.

**Next action:** continue the existing non-billable MVP-06 recovery-readiness work from this main. Do not provision staging/recovery infrastructure, run paid egress probes or consume trial credit without separate explicit cost-capped approval. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 recovery acceptance — run logical backup/restore in CI — 2026-12-28

**Integration:** PR #407, `test(recovery): run backup restore acceptance in CI`, merged to `main` at `17eb0f7e33686574dbabd9f74d64afae8904910b`. The workflow now sets `RUN_BACKUP_RESTORE_ACCEPTANCE=1` only for the Node 22.23.4 PostgreSQL 16 acceptance leg; Node 24/26 legs retain their existing acceptance behavior. No application runtime, schema, production backup mechanism or external infrastructure changed.

**Exact-head evidence:** PR workflow run `52340433138` completed. The guarded Event Core PostgreSQL 16 acceptance passed on Node 22.23.4, and the PR evidence recorded a successful disposable logical round-trip (8 schemas, 63 tables, 625 rows, 8 sequences; archive 454,028 bytes). Event Core PostgreSQL acceptance and runtime-role least-privilege jobs passed on the configured runtimes. Native Argon2id and opaque-session resolver jobs also passed.

**Post-merge evidence:** push workflow run `52340971629` completed with overall conclusion `failure`. The Event Core PostgreSQL 16 acceptance jobs passed on Node 22.23.4/24/26; full runtime-role acceptance and runtime-role least-privilege acceptance passed. The broad Source Tree and Local Admin PostgreSQL suites remain failed. Compared the exact failed-test identities from PR run `52340433138` with post-merge run `52340971629` on Node 22.23.4: Source Tree had 130 failed identities on both runs with identical test/error signatures; Local Admin PostgreSQL had 51 on both runs with identical signatures. No PR-only or post-merge-only failed identity was found in those comparisons. Representative inherited Source Tree failures concern absent legacy loader symbols (for example `loadCustomLeadValues`, `loadCrmSalesAnalytics`, `loadCrmKpi`, `loadCrmDealDocumentItems`). No failures were skipped, deleted, weakened, hidden or waived. Overall CI is not green.

**Disposition:** #407 is merged and no open PR remains. CI now executes the backup/restore assertion rather than leaving it opt-in but dormant. This proves only a guarded logical round-trip in one disposable PostgreSQL 16 container; it does not prove off-site/independent backup, retention, encryption/key custody, roles/ACL restoration, WAL/PITR, external file/object recovery, provider failover or measured RPO/RTO. Disaster Recovery Runbook remains `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`. No billable infrastructure, deployment, production/shared database, paid egress probe or real-client data was used.

**Next action unchanged:** continue only non-billable MVP-06 operational/recovery-readiness work from current `main`. Independent recovery storage and provider-specific TCP/UDP 7844 egress remain external blockers; do not provision resources, run paid probes or consume trial credit without separate explicit cost-capped approval. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; staging and live 10-agent pilot remain blocked.


### MVP-06 — canonical post-merge CI failure comparison correction — 2026-12-28

**Correction to overlapping #407 evidence notes above:** use the following exact matched-workflow/job/runtime comparison as the canonical broad-suite result. Post-merge push run `52340971629` was compared with the immediately preceding main push run `52333222105`, pairing each job by suite and Node runtime. Failure identities were extracted from the test runner's failed-test records (`not ok` / `✖`), not inferred from aggregate job conclusions.

| Suite / runtime | Baseline failed identities | Post-merge failed identities | New | Cleared |
|---|---:|---:|---:|---:|
| Source Tree / Node 22.23.4 | 130 | 130 | 0 | 0 |
| Source Tree / Node 24 | 131 | 131 | 0 | 0 |
| Source Tree / Node 26 | 131 | 131 | 0 | 0 |
| Local Admin PostgreSQL / Node 22.23.4 | 51 | 51 | 0 | 0 |
| Local Admin PostgreSQL / Node 24 | 52 | 52 | 0 | 0 |
| Local Admin PostgreSQL / Node 26 | 52 | 52 | 0 | 0 |

This resolves inconsistent aggregate counts in earlier overlapping notes; do not reuse the alternative 132/192 or 53/83 figures as failed-test identity counts for this comparison. The six broad jobs remain failed, with identical extracted identities to the exact preceding-main baseline. Event Core PostgreSQL acceptance (including the guarded backup/restore invocation on Node 22.23.4), runtime-role acceptance and opaque-session checks passed in the post-merge run. Overall CI remains red; no failure was waived, hidden, skipped, weakened or rerun.

**Disposition unchanged:** PR #407 is merged; no open PR remains. The workflow change is accepted. The next Release Control action remains non-billable MVP-06 recovery-readiness work. Do not create independent storage, run paid egress probes, provision Railway resources, deploy or start the live 10-agent pilot without separate explicit cost-capped owner approval. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 recovery runbook evidence reconciliation — 2026-12-28

- Updated `docs/infrastructure/DISASTER_RECOVERY_RUNBOOK_V1.md` to replace the stale claim that the standard CI workflow leaves backup/restore opt-in and dormant. It now records PR #407, exact-head run `52340433138`, post-merge run `52340971629`, and the verified logical round-trip result (8 schemas, 63 tables, 625 rows, 8 sequences; 454,028-byte archive).
- Corrected the source path to the candidate Event Core test harness and explicitly retained the scope boundary: one disposable PostgreSQL 16 container; no independent/off-site copy, retention, encryption/key custody, WAL/PITR, external object/file recovery, provider failover or measured RPO/RTO.
- Post-merge run `52340971629` completed all 17 jobs. Focused Event Core PostgreSQL 16 and runtime-role checks passed. Six broad Source Tree and Local Admin PostgreSQL jobs remain failed; comparison against the immediately preceding exact-head run found no new failure identity attributable to #407. Broad CI remains red.
- Runbook remains `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`. No provider, storage, deployment, paid egress probe or real-client data was used.
- **Next action:** continue the existing non-billable MVP-06 recovery-readiness item. Review the current runbook's operational gates and test only claims that can be validated locally/through existing CI without provisioning. Independent recovery storage and provider-specific TCP/UDP 7844 egress remain blocked pending separate explicit cost-capped owner approval. Do not start the live ten-agent pilot. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

### CI comparison integrity correction — 2026-12-28

- A manual diagnostic attempt in this conversation paired some job IDs across different suites/runtimes and included a self-comparison for Node 26. Those comparisons are invalid and must not be used as evidence. This was an analysis/procedure error, not evidence of a newly introduced product defect.
- The canonical #407 post-merge comparison already recorded above remains the accepted evidence: post-merge push run `52340971629` versus immediately preceding main push run `52333222105`, paired by suite and runtime, with the six exact rows and counts recorded in the canonical comparison section. Do not substitute the later malformed manual comparison.
- Updated `docs/development/KEY_OS_ENGINEERING_GUIDE.md` with a deterministic CI baseline-comparison contract: exact SHA/run provenance; one-to-one workflow/job/suite/runtime pairing; no self-comparison; completed-job and report-completeness checks; structured failure identity extraction; explicit new/persistent/cleared/unclassified sets; fail-closed behavior; diagnostic cache keys; and minimum comparator contract tests.
- **Implementation status:** procedure corrected; an automated comparator has NOT yet been implemented or executed. Do not claim the recurring failure is permanently fixed until a comparator exists and its contract tests pass in CI. The GitHub connector path used here did not provide a local shell/test runtime, so no local script execution is claimed.
- **Next action:** continue the existing non-billable MVP-06 recovery-readiness work. When an existing CI automation change is next in scope, implement the comparator as a narrowly scoped tested utility using the contract above; do not create a standalone workflow or duplicate CI pipeline without evidence it reduces diagnosis time. Keep exact-SHA evidence requirements in force.
- Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; no infrastructure, deployment, paid resource or live pilot authorization is implied.

### MVP-06 runbook provenance correction — 2026-12-28

- Corrected a stale PR reference in `docs/infrastructure/DISASTER_RECOVERY_RUNBOOK_V1.md`: the committed-source logical backup/restore CI exercise is PR #407, not PR #370. The exact merge SHA and run evidence remain as recorded in the runbook.
- No recovery capability or approval changed. The exercise remains one disposable PostgreSQL 16 container; independent backup, WAL/PITR, provider failover, RPO/RTO evidence and live pilot remain blocked.
- No billable resource, deployment, Actions rerun or production/shared database operation was performed.
- Next action remains non-billable MVP-06 recovery-readiness review; do not advance to infrastructure or failover exercises without the separately required cost-capped approval.


### MVP-06 release snapshot provenance correction — 2026-12-28

- Corrected the startup snapshot's stale PR #370 reference: the currently accepted logical backup/restore CI exercise is PR #407, merge `17eb0f7e33686574dbabd9f74d64afae8904910b`, exact-head run `52340433138`, post-merge run `52340971629`. The current Disaster Recovery Runbook already records this evidence; the PR #370 reference found by repository search belongs to an older historical file revision, not the current default-branch content.
- No recovery capability, acceptance scope or authorization changed. Independent backup, WAL/PITR, provider failover and approved/measured RPO/RTO remain absent. No billable resource, deployment, Actions rerun or production/shared database operation was performed.
- The documentation-only commit has no discovered push workflow run; do not infer CI pass from the absence of a run. Open PR count remains zero.

### Owner priority update — broad CI debt reconciliation — 2026-12-28

**Priority override from the owner conversation:** pause new product-scope implementation while the inherited broad CI failures are reconciled and their disposition is made evidence-based. Continue only CI diagnosis, failure classification, comparator reliability work, and fixes for confirmed defects in already-approved MVP journeys. Do not weaken, skip, delete, hide or waive failures merely to obtain a green workflow.

**Fresh evidence reconciliation (read-only):**
- Compared the earliest retained broad CI run available in this review, `52288988035`, with the latest retained post-merge run, `52340971629`.
- On Node 22.23.4 Source Tree, failed test identities decreased from 132 to 130. The two cleared identities are `catalogue page reads rows and total in one repeatable-read snapshot` and `catalog list and count share the exact parameterized filter predicates`. No new failed identity was found in the current set.
- On Node 22.23.4 Local Admin PostgreSQL acceptance, the same 51 failed identities remain. All 51 are an exact subset of the 130 Source Tree failed identities in that run (51 intersection, 0 unique Local Admin-only failures). The Local Admin PostgreSQL job therefore stops at its inherited Local Admin unit-test gate; it does not demonstrate 51 additional PostgreSQL-specific failures.
- Current Node 22 Source Tree failure set therefore contains 130 unique identities in that job: 51 Local Admin + 79 Event Core. Do not add the Local Admin PostgreSQL count of 51 to 130.
- Existing canonical exact-job/runtime evidence records Source Tree Node 24/26 at 131 identities each and Local Admin PostgreSQL Node 24/26 at 52 each. The corresponding Local Admin identities must be treated as overlapping with Source Tree, not additive. This review did not independently re-extract all Node 24/26 identities from the earliest retained run; do not claim a complete cross-runtime historical diff from this pass.
- Existing RC classification records 47 Local Admin failures in `apps/local-admin/tests/crm-ui-request-sequence.test.mjs` as checks for advanced/dormant UI surfaces not mounted in the approved first-agency slice, plus Event Core failures concentrated in deferred modules. Preserve that classification as a hypothesis requiring per-identity source/test validation before changing tests or product code.
- The previous claim that “six CI jobs” means six remaining failed tests is incorrect. Six is the number of failed jobs in the latest workflow; test identities are substantially more numerous.

**Next action:** build a reliable per-suite/per-runtime failure inventory from exact completed job logs, identify each identity's owning test file and implementation surface, and label it as (a) active MVP regression, (b) obsolete/stale contract test, (c) deferred feature contract, or (d) infrastructure/build failure. Then fix only confirmed active defects; for obsolete/deferred tests, propose a contract-aligned correction with evidence rather than silently deleting or weakening them. Implement the deterministic comparator only as part of this stabilization work, with tests for exact job pairing, cross-runtime overlap, self-comparison rejection, incomplete logs, and new/persistent/cleared identities. Keep the product at `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; no deployment, staging resources, paid probes, or production data.


### Owner-approved delivery strategy and stage gates — 2026-12-28

**Purpose:** deliver a reliable, usable first-agency KEY OS for 10 agents. Optimize for accepted user-facing capability and elapsed time, not code volume, number of PRs, green-looking dashboards or documentation output. Product status remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY` until the release gates below are evidenced.

**Ordered delivery stages (one governing sequence; not a parallel backlog):**

1. **Engineering stabilization — ACTIVE.** Complete the evidence-backed baseline inventory across Node 22/24/26 and relevant suites/jobs; identify exact test identities and owning files; remove ambiguity and duplicate counting; implement and contract-test the deterministic comparator; classify failures as active MVP regression, contract mismatch, stale/obsolete test, deferred feature, or infrastructure/build failure. Fix only confirmed defects in approved MVP journeys. Do not weaken, skip, delete, hide or waive failures to manufacture a green CI result.
2. **CRM core acceptance — BLOCKED until Stage 1 exit.** Verify the already-approved first-agency contracts for authentication/onboarding, roles and authorization, leads and lifecycle, tasks and D-07 scope, property catalogue and D-11 external availability, and manager workflows. Test complete vertical journeys through mounted UI, API/BFF, domain/Event Core, persistence and audit boundary. This stage is verification and correction of approved scope, not authorization to add features.
3. **Ten-agent integration and concurrency — after core acceptance.** Validate simultaneous use, ownership isolation, conflicting updates, retries/idempotency, session expiry, data integrity and manager oversight using synthetic/disposable test data. No production or real client data.
4. **Pilot/operational readiness — after integration.** Verify security/configuration, monitoring, recovery evidence, administrator procedures and operational limitations. The existing disposable logical backup/restore test is not independent DR. Independent storage, provider/network probes, staging or paid infrastructure remain separately gated by explicit cost-capped owner approval.
5. **Controlled internal pilot — only after all applicable gates pass.** Exercise the agreed ten-agent workflows in an approved non-production environment, close critical/high-severity blockers, and record exact-SHA evidence and owner-facing limitations before any release-status change.

**Stage transition rules:** a stage advances only when its explicit acceptance evidence is complete. Pending, skipped, inaccessible, incomplete or stale checks are unverified, never pass. A green subset does not override failed required checks. Deferred modules may remain outside MVP only when their scope and impact are evidenced and recorded; their tests are not silently removed or weakened. The goal is a complete usable first slice, not necessarily a green historical suite containing intentionally deferred surfaces.

**Completion invariants for the first-agency MVP:** no known critical authorization/privacy/data-integrity defect in approved journeys; all required user journeys pass their applicable exact-SHA L0–L3 checks; no unexplained failures in the required MVP acceptance set; concurrency and recovery claims are limited to what was actually tested; all pilot blockers have explicit dispositions. Product must not be called production-ready without separate production-readiness evidence and approval.

**Execution and reporting:** use the Engineering Guide's single execution loop and this Release Control's single active queue. One integrator owns the result; serial execution is default; parallelize only with actual independent capacity, stable contracts, disjoint ownership and isolated resources. Do not pause merely because required checks are still running: wait for completion, diagnose and continue. Avoid progress chatter. Report at meaningful milestones, blockers or owner-decision points with: (a) changes made, (b) checks and exact SHAs actually verified, (c) remaining/unverified issues, (d) autonomous decisions, and (e) one next action. Never attribute ChatGPT UI failures to CI without evidence; distinguish connector/tool errors, incomplete responses, CI failures and application defects.

**Metrics:** continue the existing next-three-vertical-slices baseline for lead time, first-pass acceptance, rework and cost per accepted slice; additionally capture CI queue/execution/feedback/diagnosis time, reruns and escaped defects when source data exists. Mark unavailable values unavailable; do not infer or fabricate them. Change one evidenced bottleneck at a time and retain process changes only when before/after evidence shows repeatable improvement without reduced assurance.

**Current position:** Stage 1 remains active. Its next action remains the per-suite/per-runtime failure inventory and source-backed classification already specified in the preceding owner priority update. This strategy does not supersede that action, authorize new product scope, or relax any existing cost, deployment, production-data, Actions-rerun, branch or history restrictions.


### Delivery strategy documentation record — 2026-12-28

- Recorded the owner-approved ordered delivery stages and stage-transition/exit rules in this Release Control (the sole active queue and status authority): commit `fc307483dabd53f7b8cd5a8a534360991fb7c99c`.
- Added the corresponding execution, acceptance and tool-reliability/reporting procedure to the canonical Engineering Guide: commit `ad94591ae6fd7cb9c93258f384dc467e352a1043`.
- The active stage remains engineering stabilization; the next action remains the exact per-suite/per-runtime failure inventory and source-backed classification. No product scope, release status, paid-resource permission or deployment authority changed.
- These were documentation-only updates. No test execution or CI pass is implied by these commits.


### Repeat-error prevention record — CI diagnosis — 2026-12-28

- Owner requested that every recurring problem record the actual method used, what caused the failure, the proven recovery method, and methods prohibited from reuse. The canonical Engineering Guide now contains the detailed incident-derived protocol in its Repeat-error prevention section (commit 7cb3b52e2b6253842a9d8b8a43919d7e842a2b97).
- Confirmed mistakes recorded: incorrect job/runtime/suite pairing including self-comparison; test titles misused as file paths; unvalidated cross-runtime TAP/location assumptions; bulk full-log retrieval before schema validation; and conclusions drawn from aggregate counts or incomplete parsing.
- Mandatory recovery: refresh live provenance; inspect one representative completed job; validate its metadata and exact failing step; establish each runtime's output schema independently; accept only explicit source locations or uniquely corroborated source matches; fail closed on missing/ambiguous/truncated/inconsistent evidence; compare exact identities only after completeness checks.
- Prohibited methods: positional/guessed job pairing, self-comparison, guessed file paths, cross-runtime format assumptions, count-only equivalence, parse-before-schema-validation, bulk full-log retrieval as first action, blind retries and claims based on partial evidence.
- **Implementation status:** this is a documented manual procedure, not an automated fix. Deterministic comparator remains NOT IMPLEMENTED / NOT VERIFIED. The prior Node 22 location observation is not proof of Node 24/26 compatibility or a complete inventory.
- No CI run, test pass, runtime defect, baseline equivalence or test-debt classification is claimed by this documentation update.


### Confirmed Local Admin request-sequence test failure cause — 2026-12-28

- Exact evidence: post-merge workflow run `52340971629`, Source integrity/unit tests/build job `161883921690` (Node 22.23.4), failed step `Local Admin unit and contract tests` (step 10). The adjacent Event Core server unit and contract tests also failed in this job, but this record covers only the Local Admin failure class sampled below.
- The TAP failure record for `custom lead-value loader ignores stale responses and invalidates pending work when inputs disappear` points to `apps/local-admin/tests/crm-ui-request-sequence.test.mjs:20` and reports `loadCustomLeadValues loader must exist` (`ERR_ASSERTION`). Adjacent cases in the same file report the same assertion shape for `loadCrmSalesAnalytics`, `loadCrmKpi`, `loadCrmDealDocumentItems`, `loadCrmAttachmentReviewQueue`, `loadCrmRecordAttachments`, `loadCrmDealDocumentItemDetail`, and `loadObjectMetadata`.
- Source inspection confirms the test helper reads `../public/app.js` and searches for literal declarations `async function <name>(...)`. The current `apps/local-admin/public/app.js` blob `d427c5d3aa472087cda25889a0d34dd7df47a5db` contains none of those declarations. Therefore this sampled failure is a **test/source contract mismatch**: static tests require advanced loader functions that are absent from the shipped Local Admin app source. It is not evidence that Node 22 itself or PostgreSQL caused this failure.
- This confirms the existing dormant/advanced-UI test-debt hypothesis for this test file, but does not yet establish that every test in the file is outside approved MVP scope. Do not delete, skip or weaken the tests. Next classify this file against the mounted first-agency UI contract; if the tested surfaces are deferred, correct the test inventory/ownership through an explicit reviewed change; if they are required MVP behavior, implement the missing loaders and their acceptance coverage.
- No code fix is claimed. No test rerun was performed. The job log endpoint returns a whole-job string; only the narrow TAP failure snippets were extracted and surfaced. Future diagnosis must follow the Engineering Guide's narrow-extraction rule (commit 9a431c3dfee233c9cdaeb35c4e231dc4a831cdb8).


### Local Admin failure attribution correction — 2026-12-28

- One exact representative sample was inspected under the repeat-error protocol: run `52340971629` (push for merge `17eb0f7e33686574dbabd9f74d64afae8904910b`), job `161883921690`, `Source integrity, unit tests and build (22.23.4)`, completed failure.
- Step evidence separates Local Admin unit/contract failure and Event Core server unit/contract failure from the passing Event Core regression/build step. The job is not one undifferentiated failure.
- The first TAP failures carry explicit file locations in `apps/local-admin/tests/crm-ui-request-sequence.test.mjs` and exact missing-source-marker assertions for `loadCustomLeadValues`, `loadCrmSalesAnalytics`, `loadCrmKpi`, `loadCrmDealDocumentItems`, and `loadCrmAttachmentReviewQueue`. This is a representative sample, not the complete 130-identity extraction.
- Corrected stale source attribution in `docs/development/KEY_OS_LOCAL_ADMIN_TEST_CONTRACT_RECONCILIATION_2026-12-26.md`: current `index.html` loads `auth-ui.js` and `app.js`; authenticated UI bootstrap is `keyos:authenticated` → `loadCrmWorkspace()` → `renderCrmWorkspace()` in `public/app.js`. It does not load `crm-ui.js`; `.app-shell` is initially hidden but revealed after successful auth. A `crm-ui.js` fetch returned 404. The older report's claims about `crm-ui.js` and `#crmWorkspace` are superseded.
- The five sampled missing helper names are static source-marker assertions, not proof by themselves of a broken active CRM journey. Their related custom-field/analytics/KPI/document-review surfaces are outside the currently approved first-slice acceptance set. Do not add those surfaces to satisfy the tests. Validate active first-slice behavior via the real authenticated app and focused browser/HTTP acceptance.
- Log endpoint returned the whole single-job log (3,658,516 characters / 35,359 lines); only targeted TAP records were inspected in memory. Do not repeat this retrieval for unchanged run/job/SHA. Node 24/26 and remaining identities remain unverified in this pass.
- No test was run locally, no CI was rerun, no gate was relaxed, and no new application defect was established. Stage 1 remains active; continue exact per-suite/runtime inventory and source-backed classification. Comparator remains NOT IMPLEMENTED / NOT VERIFIED.


### Stale UI source attribution prevention — 2026-12-28

- Added a second incident-derived guard to the canonical Engineering Guide (commit `7889ef0bb33c72fb95a360f528f58ada5faff97e`): verify current `index.html` script tags, referenced file existence, auth reveal/dispatch path, event listener and actual render root before classifying a UI as hidden/deferred. Historical architecture docs are hypotheses until checked against current source. Initially hidden is not equivalent to permanently unmounted; a missing function marker is not automatically a user-visible defect.
- The current Local Admin test reconciliation and this Release Control now supersede the stale `crm-ui.js` / `#crmWorkspace` description with the verified `auth-ui.js` → `keyos:authenticated` → `loadCrmWorkspace()` → `renderCrmWorkspace()` path in `public/app.js`.
- No application code, test, gate, deployment or CI run was changed or executed by this documentation correction.


### Repeat-error root cause — full-log retrieval against owner instruction — 2026-12-28

- **Owner instruction:** retrieve only the failure/error excerpt; do not download full CI logs when the complete log is unnecessary.
- **What happened:** the assistant again called `fetch_workflow_job_logs` for Source Tree Node 22 job `161883921690`. That endpoint returns the whole decoded job log. A subsequent attempt to parse it was interrupted; no error excerpt was recovered and no application cause was established.
- **Root cause:** the diagnostic workflow treated the available whole-log endpoint as the default next step and treated in-memory filtering as sufficient minimization. This optimized only what was displayed, not what was retrieved. The assistant also failed to enforce the existing owner instruction as a pre-call hard gate. This was an execution/decision-control failure, not ambiguity in the owner's request.
- **New evidence from the same exact workflow run:** run `52340971629`, head SHA `17eb0f7e33686574dbabd9f74d64afae8904910b`. The commit's check-runs endpoint returned structured metadata for all 17 jobs. Six failed jobs expose annotations: Source Tree Node 22/24/26 each report `annotations_count=3`; Local Admin PostgreSQL Node 22/24/26 each report `annotations_count=1`. Their check-run summaries/text fields are empty. This establishes that annotations exist, but not their contents.
- **Retrieval limitation:** attempting to fetch the advertised check-run annotations URLs through the connected GitHub fetch tool was rejected as an unsupported endpoint. No annotation body or test error was obtained. The three source-candidate artifacts listed for the run are candidate source archives, not evidence of test reports. Do not claim that they contain failure details.
- **Corrective control:** Engineering Guide now prohibits routine calls to `fetch_workflow_job_logs`; in-memory filtering after a whole-log download is explicitly not compliant. Required order is check-run/job metadata, annotations and test reports, then source search. If an indicated structured source cannot be retrieved, record the exact connector limitation and stop that branch; no automatic full-log fallback. Any exceptional full-log retrieval requires explicit approval for that retrieval.
- **Status:** no new application defect or root cause has been established from this incident. No tests were rerun, no code changed, no PR opened, and no CI pass is claimed. Next diagnostic action is to obtain annotation bodies through a supported narrow endpoint or another error-only report source; until then the six broad failures remain unclassified by this attempt.

### Owner decision — incremental CI debt management — 2026-12-28

**Decision:** exhaustive analysis of every historical CI failure is not a prerequisite for continued MVP development. Use an incremental model: establish and maintain a compact known-failure baseline, then investigate and fix failures as they appear or become relevant to changed code and release gates.

**Execution rules:**
- For each change, select L0/L1 and relevant L2 checks using the existing impact map. Compare only affected workflow/job/suite/runtime rows against the latest valid exact-SHA baseline.
- Extract only the exact new failure details required for diagnosis. Prefer check annotations and structured test reports; the Engineering Guide prohibition on routine full-job log retrieval remains binding.
- Fix new regressions and confirmed defects in approved MVP/security/data-integrity journeys immediately.
- Do not repeatedly investigate unchanged known failures unrelated to the current change. Reopen them when their owning code/contract changes, a new signature appears, they block an MVP acceptance gate, or a planned integration/release checkpoint requires them.
- Keep an evidence-backed ledger with exact provenance and confidence. Missing identity/path/source evidence stays unverified; do not invent it.
- Run broad regression at integration and release gates, including the complete applicable acceptance set before internal pilot. A baseline match never turns a failed job green.
- Never delete, skip, weaken, hide or waive tests to improve CI appearance.

**Why:** full historical triage before development creates a large serial dependency and repeatedly spends effort on unrelated inherited failures. Incremental triage shortens feedback loops while preserving detection of regressions, provided affected checks are selected correctly and broad gates remain in place.

**Supersession:** this decision narrows the earlier Owner priority update — broad CI debt reconciliation instruction to build a complete historical per-suite/per-runtime inventory before proceeding. The historical evidence remains valid; exhaustive inventory is no longer a prerequisite. The active queue is governed by this incremental decision and the operational snapshot above.

**Verification status:** documentation policy only. No application code or tests changed; no test run or CI pass is claimed by this update.

### MVP-06 recovery runbook current-auth evidence correction — 2026-12-28

- Source review of the canonical candidate files reconfirmed the current authentication/session chain: Event Core composes login, first-login password change, session resolution, mutation integrity and logout; opaque session/CSRF tokens are 32-byte random values with SHA-256 hashes persisted; active-user and idle/absolute expiry checks are enforced; mutations require exact HTTPS Origin, JSON content type and session-bound CSRF; logout revokes only the current session and clears both host-only cookies.
- Local Admin auth UI restores only after `GET /api/crm/me` confirms the session. It keeps CSRF in memory, reads the host-only synchronizer cookie after reload, and does not use localStorage/sessionStorage. The session cookie is Secure/HttpOnly/SameSite=Lax; the readable CSRF bootstrap cookie is Secure/SameSite=Strict.
- Reconfirmed the owner-approved admin-only employee deactivation path: Event Core HTTP + BFF route, active-admin check, session/CSRF verification, named `auth.employee.deactivate` action, rate limit, transactional disablement, session/token/challenge revocation and audit. Focused Chromium/PostgreSQL evidence is PR #355/#356 (merged `8c6838644c8692b79f71a2b7ddf295a8fb484cc5` and `af7f988828edd15a74df9b08cd70bf9dd3c79655`; exact run `52285707872`). Session restore/logout evidence is PR #309, run `52165894521`.
- Corrected a stale contradictory sentence in `docs/infrastructure/DISASTER_RECOVERY_RUNBOOK_V1.md` that still claimed logout, session restoration and employee offboarding were not wired. The replacement distinguishes the focused-accepted login/session/logout/deactivation paths from still-unmounted public activation/reset delivery and employee-directory UI.
- **Acceptance boundary:** this is source reconciliation against already-recorded focused tests, not a new runtime/browser/database test. No new test was run, no CI pass is claimed, and no production or DR capability is implied. The runbook remains `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`; independent backup/WAL/PITR/provider recovery/RPO/RTO remain absent.
- **Next action:** continue the remaining non-billable MVP-06 operational/recovery gate review from source and existing CI evidence. Keep staging, paid network probes, infrastructure creation and live ten-agent pilot blocked under the existing authorization boundary.


### Release Control baseline correction — 2026-12-28

The startup snapshot's application/source-test baseline was incorrectly left at `3fc536d787e9af3e1447a3760850f9d57e50469f`. A direct commit comparison shows `17eb0f7e33686574dbabd9f74d64afae8904910b` is 46 commits ahead and includes changes to the guarded backup/restore assertions and Source Tree CI workflow. A second comparison shows live `main` `3141cee6bef035c4a8ca081002ba0e346d90a299` is 30 commits ahead of `17eb0f7` with documentation-only file changes. The corrected source/test/workflow baseline is therefore `17eb0f7`; the live `main` SHA remains the authority for current documentation. No application or test files were changed by this correction; no tests or Actions were run.


### MVP-06 recovery runbook baseline reconciliation — 2026-12-28

- Corrected `docs/infrastructure/DISASTER_RECOVERY_RUNBOOK_V1.md` to use the verified application/source-test/workflow baseline `17eb0f7e33686574dbabd9f74d64afae8904910b` rather than the stale `3fc536d787e9af3e1447a3760850f9d57e50469f`. The runbook now states that subsequent commits through `672016bd6e9fc0e4291f7669e31fd449e9a3fd24` were documentation-only; it also restores the missing line break between operational gates 4 and 5.
- Re-read the updated runbook and verified the corrected baseline and gate separation. No application source, tests, CI workflow or recovery capability changed; no test or Actions run was performed.
- **Disposition unchanged:** runbook remains `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`. Independent backup/WAL/PITR, provider recovery/failover, approved RPO/RTO, named operational roster and isolated rehearsal remain absent. Paid egress and all billable infrastructure remain blocked.
- **Next action:** continue source-backed, non-billable operational-readiness review; do not infer recovery capability from the logical PostgreSQL round-trip test.


### MVP-06 staging boundary static review — 2026-12-28

- Reviewed the current-main staging composition and its focused tests: `Dockerfile.staging`, Caddy trusted-edge configuration, `deploy/staging/entrypoint.mjs`, `deploy/staging/staging-runtime.mjs`, and `tests/staging-runtime.test.mjs`.
- Source-backed controls confirmed: immutable image digests for Caddy/cloudflared/Node; non-root runtime; Caddy binds loopback and replaces forwarded client identity from `CF-Connecting-IP` while stripping competing proxy headers; exact email allowlist rejects wildcards/duplicates; tunnel origin must be one generated HTTPS `trycloudflare.com` origin; preflight requires synthetic classification and exact `keyos_staging` private Railway database; DB URL SSL overrides/disable are rejected; BFF identity secrets must match and be at least 32 bytes; service processes bind loopback; process environments are allowlisted so Railway metadata, unrelated secrets and unapproved voice-provider credentials do not cross boundaries. Focused tests assert these positive and negative cases, including no production DB, stale origins and SSL override rejection.
- **Finding:** no new source defect established by this static review. The tests were inspected, not executed; status remains `AUTHORED_NOT_RUN` for this review. No runtime, browser, network, database or tunnel test was performed. No staging service was provisioned and no credentials were read or changed.
- **Limit:** these controls do not establish that the image was built/deployed, tunnel/email PIN behavior works against the provider, Railway private networking/egress is available, or staging is operationally ready. Those remain blocked by the explicit no-billable-resource boundary and missing isolated environment.
- **Next action:** continue non-billable source/evidence review only where it can close a concrete MVP-06 gap. Do not treat static checks or authored tests as runtime acceptance; do not provision resources, deploy or start the pilot.


### MVP-06 Chromium acceptance evidence refresh — 2026-12-28

- Rechecked the exact current application/source-test/workflow baseline `17eb0f7e33686574dbabd9f74d64afae8904910b` against completed post-merge run `52340971629`.
- The workflow explicitly enables `RUN_CHROMIUM_ACCEPTANCE=1` on the Node 22.23.4 Event Core PostgreSQL 16 acceptance leg. Exact job `161883921365` completed SUCCESS; its isolated PostgreSQL startup, pinned Playwright install, Chromium install, guarded PostgreSQL acceptance and cleanup steps all completed SUCCESS. The acceptance function includes the agent interaction + follow-up task browser journey and its assertion that exactly one interaction is persisted. Thus that browser journey is accepted on this exact source baseline; the earlier isolated failure observation is not a current failing acceptance result.
- Node 24/26 Event Core PostgreSQL jobs do not enable the Chromium sub-suite; do not describe the browser journey as matrix-tested across all three runtimes. The broad Source Tree and Local Admin PostgreSQL jobs remain failed on the same run; overall CI is still red and those failures are not waived.
- Evidence refresh only. No source/test/workflow changed, no Actions rerun was triggered, no full job logs were retrieved, and no new runtime was provisioned.
- **Next action:** retain the current MVP-06 non-billable operational/recovery gate. The successful Chromium/backup acceptance does not supply independent backup storage, WAL/PITR, provider failover, approved/measured RPO/RTO, or live staging/ten-agent pilot evidence. Keep paid infrastructure and egress tests blocked pending separate explicit cost-capped approval.


### MVP-06 runtime-readiness ACL evidence reconciliation — 2026-12-28

- Reconciled the current Event Core README's `/ready` contract against the exact runtime-role PostgreSQL 16 acceptance implementation and completed evidence in run `52340971629`, job `161883921023`, source baseline `17eb0f7e33686574dbabd9f74d64afae8904910b`.
- The acceptance harness creates a distinct non-owner runtime role, grants the column-level SELECT/INSERT/UPDATE matrix (including read-only SELECT on `public.key_schema_migrations`), grants only bounded rate-limit DELETE and audit sequence USAGE, and checks prohibited schema/table/sequence capabilities. It then reads the complete migration ledger as the runtime role. The exact job completed SUCCESS. This is stronger evidence than the stale README wording that the runtime ACL inventory remained wholly missing.
- Corrected the Event Core README to state the actual boundary: the test-harness ACL contract is accepted on disposable PostgreSQL 16, but no staging/production runtime credential or target database exists and effective target grants remain UNKNOWN / NOT VERIFIED. `/ready` continues to fail closed against the actual configured credential; readiness does not apply migrations or grant permissions.
- No application source, SQL migration, role provisioning, target database or credentials were changed. No Actions rerun or new test was triggered; this was evidence/document reconciliation only. Overall CI remains red due unchanged broad Source Tree and Local Admin acceptance failures; this does not waive them.
- **Next action:** continue the non-billable MVP-06 gate against remaining exact target-environment gaps. Keep live staging, deployment, independent backup/WAL/PITR, provider failover and ten-agent pilot blocked until their required infrastructure approvals and evidence exist.


### Owner architecture direction — selective open-source donor adoption — 2026-12-28

- Adopted the owner-approved architecture strategy: **donor-first, architecture-controlled development**. KOS remains the sole owner of its product requirements, domain model, security boundaries, API/persistence contracts and release decisions. Twenty, NextCRM and specialist projects are reference implementations, not architectures to combine or inherit wholesale.
- Canonical operating rules are in `docs/development/KEY_OS_ENGINEERING_GUIDE.md` → **Donor-first, architecture-controlled development**: start from an evidenced KOS gap; inspect current KOS patterns first; research one primary donor and add another only for a distinct question; adopt the smallest useful unit; maintain one KOS implementation per capability; verify exact upstream provenance, license/notices, dependencies, security and compatibility before copying code; independently test security controls and full KOS journeys; stop if adaptation cost exceeds a bounded slice; do not make donor research a stage for every task.
- Default: borrow ideas, selectively reuse code only with verified license and technical fit, and never merge donor repositories/branches wholesale. Historical donor branches/PRs remain reference material unless a bounded active Release Control item authorizes adoption.
- This is a process/architecture clarification, not authorization to add features, import code, install dependencies, change security controls or widen MVP scope. No application source, tests, CI workflows, dependencies or donor branches were changed; no tests/Actions were run for this documentation decision.
- **Next action unchanged:** continue MVP-06 from live `main`, focusing on impact-selected verification and non-billable operational/recovery readiness. Donor research is used only if a concrete gap on that path warrants it.


### MVP-06 migration-runner acceptance and staging boundary reconciliation — 2026-12-28

- Corrected the Local Admin README's stale/ambiguous statement that the canonical Event Core migration runner remained unexecuted. The current active Event Core manifest is **001–029**. The guarded `npm run test:migrations:postgres` acceptance passed again in exact-head workflow run `52372149568`, job `161990841695`, on synchronized PR #413 head `e9c2527751b253471f6bdcf761b18b4871a89649`; the job's `Run isolated migration-runner unit tests` and `Run guarded migration and runtime-role privilege acceptance` steps both completed SUCCESS. The harness derives the final migration/version from the manifest (rather than assuming 023/025), injects a failure into migration 029 and verifies rollback of both DDL and ledger row, reapplies the final migration, verifies an idempotent second run, rejects checksum drift and unknown history, then verifies the complete 29-row readiness ledger and the restricted non-owner runtime role. The same run's Node 26 Source Integrity job also passed migration-runner sequence, readiness checksum and schema migration contract steps; broad suite failures are tracked separately. The complete `tests/migration-runner.test.mjs` suite was also executed locally from the same source artifact on Node 22.16.0: **13 passed, 0 failed**. A minimal local `pg` import stub was used only because the artifact has no installed dependencies; the unit suite uses fake clients and made no PostgreSQL connection.
- **Evidence boundary:** this does not establish that the standalone CLI was run against a staging/other target database, that any target migration ledger was reconciled, or that staging schema provisioning is approved. The staging launcher intentionally excludes migration credentials and never applies migrations. A future staging migration requires a separately authorized target verification, dedicated migration credential, exact manifest/ledger reconciliation and controlled procedure. The old Local Admin `db:migrate:internal` command remains prohibited.
- Documentation-only correction; no application source, tests, workflow, credentials, database or deployment changed. No tests/Actions were run for this documentation update. The cited acceptance is existing exact-SHA evidence on source baseline `17eb0f7e33686574dbabd9f74d64afae8904910b`; broad CI remains red as already recorded.
- **Next action unchanged:** continue MVP-06 non-billable operational/recovery readiness. No staging, deployment, independent backup, provider failover, paid egress probe or live ten-agent pilot is authorized by this reconciliation. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

### MVP-06 staging migration transport guard and Chromium acceptance reconciliation — 2026-12-28

- PR #408 merged to `main` at `42ec342e758a127750f08a96029a976c1b8a655f` (tested head `16bbbc90a2c2008085462c63eec4db6102c57feb`). The canonical Event Core migration CLI now fails closed unless `KEY_OS_MIGRATION_ENV` is explicitly one of `development`, `test`, or `staging`; staging rejects `PGSSL=disable`, `PGSSLMODE=disable`, non-PostgreSQL URLs and URL-level SSL overrides (`ssl`, `sslmode`, certificates, key, password and negotiation options) before opening a database connection. Local disposable development/test TLS opt-out remains available. This is a staging transport guard, not authorization or evidence of a staging migration.
- Exact-head focused run `52353243368`, job `161926053184`, completed SUCCESS. It passed Event Core unit/contract tests, guarded PostgreSQL 16 acceptance (including the agent interaction + follow-up browser journey), Local Admin syntax checks and focused BFF/UI contract tests. The isolated migration-runner unit test and runtime-role/migration PostgreSQL acceptance also passed in the preceding matrix run `52352544149`, job `161923641357`.
- The approved one-job diagnostic log for prior failing job `161923641928` identified a Chromium assertion failure: the browser journey completed its UI save and task-list refresh, but a follow-up SQL lookup filtered by lead, actor and outcome returned zero rows. The acceptance now captures the interaction ID returned by the POST endpoint and verifies the persisted row by that primary key, then independently asserts the lead, actor and outcome. This exact revised acceptance passed on the tested head. The evidence supports a test-correlation/timing correction; it does not establish a production defect or prove the prior row was absent from storage.
- Broad committed-source run `52353243335` remains FAILURE. Its six failed jobs and failed step names are the same six job/step combinations recorded on baseline run `52340971629` (Source integrity unit/build on Node 22/24/26; Local Admin PostgreSQL acceptance on Node 22/24/26). Exact test identities were not extracted or compared in this reconciliation; do not claim the underlying failure sets are identical or waive these failures. The focused changed-surface acceptance is green; broad CI remains red.
- No staging/production database was contacted, no migration was applied to a shared target, and no deployment, paid infrastructure, provider probe, independent backup or real-client data was used. The recovery runbook remains `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`; independent backup/WAL/PITR/provider recovery and measured RPO/RTO remain absent.
- **Next action unchanged:** continue the existing non-billable MVP-06 operational/recovery-readiness gate from `main`. Do not deploy, migrate a shared database, provision recovery infrastructure, run paid egress probes or start the live ten-agent pilot without the separately required explicit cost-capped approval. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

### MVP-06 recovery objective scope reconciliation — 2026-12-28

- Static cross-document review found that `INFRASTRUCTURE_DESIGN_V1.md` still defined RTO completion using Finance, deal operations and document access, while the current Disaster Recovery Runbook and accepted first-slice evidence explicitly exclude those unaccepted domains. The infrastructure document also presented RPO/RTO as generic objectives without consistently emphasizing that they are proposals, not approved SLOs.
- Corrected the infrastructure design: RPO ≤ 60 minutes and RTO ≤ 4 hours are explicitly proposed targets only; first-slice RPO evidence covers PostgreSQL business state and audit state, with files included only if later enabled and accepted; first-slice RTO ends only after login/session restoration, CRM read/write, access-control checks and audit-write verification pass. Finance, deal/contract, showing/feedback, calendar and files remain excluded until separately implemented and accepted. The Disaster Recovery Runbook remains the governing non-executable scenario/evidence boundary.
- Change is documentation-only in `docs/infrastructure/INFRASTRUCTURE_DESIGN_V1.md`, commit `052e768b1df714edbda94c824557b1f1684323c0`. No application source, tests, infrastructure, provider configuration, database, credentials or runtime were changed; no test/Actions run was required or claimed.
- **Next action unchanged:** continue MVP-06 non-billable operational/recovery-readiness review. Provider selection/provisioning, independent backup/WAL/PITR, monitoring/on-call, break-glass, approved RPO/RTO, restore/failover rehearsal and live ten-agent pilot remain blocked by missing evidence and required owner approvals. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

### MVP-06 recovery exercise schedule scope correction — 2026-12-28

- Static review found that Disaster Recovery Runbook §6 still proposed a quarterly failover exercise including Finance and files, despite the accepted first-slice recovery boundary explicitly excluding those domains. Its monthly restore schedule also implied selected-file restoration before an accepted file/object recovery domain exists.
- Corrected the schedule to make PostgreSQL business/audit state and accepted authentication/CRM workflows the current first-slice scope; files are conditional on later implementation and separate acceptance; Finance, deals, showings/feedback, calendar, documents and external integrations remain excluded. Every proposed cadence is explicitly conditional on the required infrastructure, independent recovery domain and executable procedure being provisioned/approved. The draft does not authorize creating resources, backups, alerts, tunnels or recovery jobs.
- Updated `docs/infrastructure/DISASTER_RECOVERY_RUNBOOK_V1.md` in documentation-only commit `50928117ee154cb0ed7d50fab90f6e10114e0a5d`. No application source, tests, CI, provider configuration, credentials, database or runtime changed; no test/Actions pass is claimed.
- **Next action unchanged:** continue non-billable MVP-06 source/evidence review. The runbook remains `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`; independent backup/WAL/PITR, monitoring/on-call, provider recovery, approved RPO/RTO and rehearsal remain absent. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 process termination and bounded staging shutdown source review — 2026-12-28

- Reviewed the current-main Event Core process composition and shutdown path: `apps/event-core/server/src/server.mjs`, `src/graceful-shutdown.mjs` and `tests/graceful-shutdown.test.mjs`. Event Core stops the hourly login-rate-limit cleanup scheduler, drains the HTTP listener, then closes the shared PostgreSQL pool; repeated SIGTERM/SIGINT calls share one shutdown promise. The focused tests cover ordering/idempotency, HTTP drain failure, an already-stopped listener, and background-stop failure while still draining and closing the pool.
- Reviewed the protected staging parent process: `apps/local-admin/deploy/staging/entrypoint.mjs`, `staging-process-supervisor.mjs` and `tests/staging-process-supervisor.test.mjs`. The supervisor owns all child processes, refuses late registration after shutdown, treats expected child exits as non-failures during shutdown, sends SIGTERM, waits up to 5 seconds, escalates remaining children to SIGKILL, and waits up to a further 1 second. Its tests explicitly cover SIGKILL escalation and shared shutdown across repeated signals.
- **Executed focused evidence:** exact source files in the Node 24 CI source artifact were hash-verified against current-main GitHub blobs, then tests were run locally on Node 22.16.0: Event Core `tests/graceful-shutdown.test.mjs` **4 passed, 0 failed**; Local Admin `tests/staging-process-supervisor.test.mjs` and `tests/staging-runtime.test.mjs` **9 passed, 0 failed**. These exercise shutdown ordering/idempotency, child termination escalation, shared shutdown, late registration rejection, exact-origin/environment guards and fail-closed synthetic-data checks. This is deterministic unit evidence, not deployed-host process termination or production availability.
- No application source, tests, workflow, provider configuration, credentials, database or runtime changed; no test/Actions run, deployment or staging process was initiated. Existing broad CI failures remain unchanged and are not waived.
- **Next action:** continue the existing non-billable MVP-06 review against remaining concrete operational contracts and recorded evidence. Keep independent backup/WAL/PITR, monitoring/alert delivery, on-call/break-glass, provider recovery, approved/measured RPO/RTO, rehearsal, staging and live ten-agent pilot blocked under the existing authorization boundary. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 local readiness endpoint boundary source review — 2026-12-28

- Reviewed the current-main Event Core HTTP routing, migration-readiness implementation, runtime configuration, staging environment composition and focused HTTP tests. `GET /health` is a liveness-only response. `GET /ready` rejects non-loopback socket peers with 404, returns 503 when no readiness handler is configured or its dependency check fails/throws, and returns only a generic `{ok:false}` body on failure. The injected check compares the complete ordered migration ledger (version, filename and SHA-256) against the committed manifest; it is read-only and never applies migrations. Protected staging explicitly binds Event Core to `127.0.0.1` and probes readiness through that loopback interface.
- **Executed focused evidence:** exact `http-server.mjs`, `migration-readiness.mjs` and associated test files were hash-verified against current-main GitHub blobs, then run locally on Node 22.16.0: `tests/http-server.test.mjs` **12 passed, 0 failed**; `tests/migration-readiness.test.mjs` **4 passed, 0 failed**. The migration-readiness test run used a minimal local `pg` import stub because the source artifact has no installed dependencies; no Pool was instantiated and no PostgreSQL connection was made. These tests cover loopback-only readiness, generic failure responses, complete ordered manifest/checksum comparison and bounded HTTP behavior. This does not verify a deployed runtime credential, target database, provider environment or live readiness.
- No application source, tests, workflow, provider configuration, credentials, database or runtime changed; no test/Actions run or deployment was initiated. Existing broad CI failures remain visible and are not waived.
- **Next action:** continue the existing non-billable MVP-06 operational review only against concrete remaining contracts. Independent backup/WAL/PITR, monitoring/alert delivery, on-call/break-glass, provider recovery, approved/measured RPO/RTO, rehearsal, staging and live ten-agent pilot remain blocked under the existing authorization boundary. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 authentication-session audit transaction source review — 2026-12-28

- Reviewed current-main `apps/event-core/server/src/auth-session-store.mjs` and its focused `tests/auth-session-store.test.mjs`. Session issuance, current-session revocation and session rotation use a shared PostgreSQL transaction wrapper; the corresponding audit append occurs through the same transaction client before COMMIT. Administrative revoke-all writes the revocation and audit rows in one SQL statement/transaction. The focused test for issuance explicitly injects an audit insert failure and asserts ROLLBACK with no COMMIT. Raw session and CSRF tokens are returned once and only their hashes are persisted; the test asserts they do not appear in SQL call values/audit state.
- **Finding:** no new source defect established in this bounded authentication-session audit path. Scope is limited to the inspected operations and authored unit-test assertions; this review did not execute tests or prove database durability, independent audit retention, privileged-owner tamper resistance, alerting or external audit export. Session resolution's sliding last-seen/idle-expiry update is operational session activity, not a separately appended audit event; do not describe every session touch as audited.
- No application source, tests, SQL, workflow, credentials, database or runtime changed; no test/Actions run or deployment was initiated. Existing broad CI failures remain visible and are not waived.
- **Next action:** continue the existing non-billable MVP-06 operational/recovery review against remaining concrete controls and evidence. Independent audit retention/export, independent backup/WAL/PITR, monitoring/alert delivery, on-call/break-glass, provider recovery, approved/measured RPO/RTO, rehearsal, staging and live ten-agent pilot remain unverified or blocked under the existing authorization boundary. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 audit-ledger mutation boundary and export/retention review — 2026-12-28

- Reviewed current-main `apps/event-core/server/sql/005_crm_audit_events.sql`, `006_audit_append_only.sql`, `AUDIT_APPEND_ONLY_HARDENING_REPORT.md` and `scripts/run-runtime-role-postgres16-acceptance.mjs`.
- Migration 006 installs database triggers rejecting row UPDATE/DELETE and statement TRUNCATE on `key_audit_events`. Its own SQL comments explicitly limit the guarantee: a table owner/superuser can alter or disable triggers. Migration 005 creates the ledger and indexes but does not provision application roles or production grants.
- The isolated PostgreSQL 16 acceptance harness provisions a distinct runtime role and defines column-scoped SELECT/INSERT grants for the audit ledger, USAGE-only access to its sequence, and negative probes for audit TRUNCATE, sequence mutation, role assumption and privilege escalation. Its ACL assertions check that the runtime role is non-superuser/non-owner, has no schema/database CREATE, and has no audit UPDATE/DELETE/TRUNCATE table privilege. Prior focused CI recorded this disposable acceptance as passing; it is not evidence about an actual staging/production credential or database because none was contacted.
- The current Event Core source tree contains no active audit export, external immutable sink, retention/rotation/deletion policy or alert-delivery integration for this ledger. The old hardening report likewise identifies monitoring, retention, backup coverage and restore tests as outstanding. This is a bounded tree/source finding, not a claim that no provider-level feature could ever be configured outside this repository.
- **Finding:** the first-slice ledger has meaningful application-level append-only and disposable runtime-role test controls, but external retention/export and monitoring are not implemented/verified in the current repository. Effective production grants, owner separation and actual storage durability remain UNKNOWN / NOT VERIFIED. Do not describe the audit ledger as immutable, independently retained or monitored.
- No application source, SQL, migration, credentials, database, runtime or provider configuration changed; no test/Actions run or deployment was initiated. Existing broad CI failures remain visible and are not waived.
- **Next action:** continue the existing non-billable MVP-06 operational review against concrete controls. Independent audit sink/retention, independent backup/WAL/PITR, monitoring/alert delivery, on-call/break-glass, provider recovery, approved/measured RPO/RTO, rehearsal, staging and live ten-agent pilot remain unverified or blocked under the existing authorization boundary. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 monitoring, incident response and operational ownership boundary review — 2026-12-28

- Re-read the current Disaster Recovery Runbook, Infrastructure Design, Railway staging readiness audit, staging entrypoint/Caddy configuration and D-03/D-04 trusted-principal contract at current main.
- The runbook explicitly requires independent monitoring/provider status before incident declaration, named incident commander/infrastructure operator/application verifier/communications owner, protected contact and credential registers, security-incident escalation, break-glass access/revocation procedures and evidence preservation. Its own current-main reconciliation says no operational roster or on-call coverage is established and break-glass remains an open decision. The proposed daily backup/lag/capacity/alert checks are explicitly NOT CONFIGURED and conditional on separately approved infrastructure.
- The infrastructure design describes independent monitoring, alert delivery and emergency access as future topology requirements; it does not identify a configured service, alert route, tested delivery path, thresholds or accountable responders. Repository search found no active monitoring/alert-delivery or incident-response integration for this first-slice runtime. No provider-level configuration was accessed, so external configuration is UNKNOWN rather than disproven.
- Staging entrypoint currently forwards child stdout/stderr to its own process streams (except cloudflared); startup and unexpected-child failures emit bounded diagnostic strings. This is not a configured centralized log-retention, redaction, alerting or incident-management system. The inspected configuration does not establish that production logs are retained independently, monitored or free of sensitive payloads.
- **Finding:** monitoring/alert delivery, on-call ownership, incident authority and break-glass procedures are NOT IMPLEMENTED / NOT VERIFIED in the repository evidence. The runbook is a draft and cannot safely be executed as an operational procedure. No evidence supports a monitored or staffed production service.
- No application source, tests, workflow, provider configuration, credentials, database or runtime changed; no test/Actions run, deployment, paid resource or external provider account was accessed.
- **Next action:** continue the existing non-billable MVP-06 source/evidence review against the remaining access-control and administrative recovery contracts. Keep provider setup, monitoring, break-glass credentials, independent backup/WAL/PITR, recovery rehearsal, staging and live ten-agent pilot blocked under the existing authorization boundary. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

### MVP-06 employee administration and administrative session-recovery contract review — 2026-12-28

- Revalidated the active employee-auth source composition, named-action map, Event Core HTTP dispatch, Local Admin BFF allowlist, credential repository, session store and focused tests against current main. The current first-slice action map has 21 actions; auth.employee.deactivate is admin-only. The earlier 20-action/“deactivation unavailable” statements in older snapshots are superseded by the owner-approved PR #355/#356 integration.
- **Confirmed available path:** admin-only agent provisioning and temporary-password reissue; employee-created permanent password on first login; admin-only API deactivation. Deactivation independently checks active admin/session, request integrity, named action and rate limit at HTTP level, then rechecks repository authorization under actor/target row locks. Its transaction disables the employee, revokes active sessions and outstanding activation/reset/first-login challenges, and appends the deactivation audit event. Authoritative active/role state is reloaded on each protected request.
- **Existing focused evidence reused:** PR #355 8c6838644c8692b79f71a2b7ddf295a8fb484cc5; PR #356 af7f988828edd15a74df9b08cd70bf9dd3c79655; exact run 52285707872. The recorded synthetic Chromium/PostgreSQL journey covers the BFF → Event Core → PostgreSQL path, deactivation audit, session/token revocation and immediate protected-route denial with a stale cookie. No tests were rerun in this static review.
- **Deliberately unavailable surface:** activation/reset delivery handlers are not mounted; no employee-directory management UI, reactivation route or role-change route exists. Provisioning/reissue is limited to agent accounts. The session store's separate revokeAllSessions method fails closed unless a dedicated policy callback is supplied; the active login runtime does not supply it, and no HTTP/BFF route exposes it. Deactivation and temporary-password reissue are the only currently mounted administrative revocation paths.
- **Open contract safeguard:** the deactivation repository currently permits an admin to target their own account and contains no last-active-admin invariant. The reviewed source/tests do not establish an owner decision for either case. Do not invent these rules or broaden employee-management UI/recovery flows until this policy boundary is decided. This is a bounded safeguard gap, not evidence of a role bypass; current deactivation remains API-only.
- Reconciled the D-05 supporting contract with the current-main action map and these boundaries in documentation-only commit 2af280d23abfd7db84e36bf67a7f8d0d384177bb. No application source, route, permission, migration, test, workflow, credentials, database, runtime or provider configuration changed. No tests/Actions/deployment/paid resource were initiated.
- **Next action:** continue the existing MVP-06 non-billable operational/recovery readiness work from source and already-recorded exact-run evidence. Preserve the existing gates for independent backup/WAL/PITR, external audit retention, monitoring/on-call, break-glass, provider recovery, approved/measured RPO/RTO, recovery rehearsal, staging and live ten-agent pilot. No production/shared DB, deployment, paid network probe or infrastructure provisioning is authorized.

### MVP-06 local first-manager bootstrap target guard — PR #409 — 2026-12-28

- **Finding corrected:** the one-time first-manager CLI previously relied on KEY_OS_BOOTSTRAP_ENV=local plus NODE_ENV not being production, while the actual DATABASE_URL host/database and connected PostgreSQL role were not independently checked. A mistaken environment flag or connection string could therefore direct this owner-operated bootstrap at a remote or production-like target.
- **Merged implementation:** PR #409 merged to main as 13bb331d2b97ef6e737f953db9c88bf617f55c02. The CLI now accepts only unset/development/test NODE_ENV with local opt-in; PostgreSQL URL using localhost/127.0.0.1/::1; a database name with an explicit dev/test/local token and no production/staging/live token; and no URL query/fragment overrides. Before writes it verifies current_database() matches the parsed target and rejects a superuser or role with CREATEDB/CREATEROLE. The confirmation phrase includes the exact database name. No schema, migration, runtime service, secret or live database was touched.
- **Focused evidence:** the dedicated first-manager target-guard step passed on Node 22.23.4, 24 and 26; local focused Node tests passed 5/5; script/module/test syntax checks passed. Event Core PostgreSQL 16 acceptance passed on Node 22.23.4/24/26; full runtime-role PostgreSQL 16 acceptance passed; opaque session resolver and native Argon2id checks passed across their configured Node matrix.
- **Broad regression truth:** six broad failure job/step combinations remain red. Their exact job/step set is identical to baseline run 52340971629: three Source Tree jobs fail the inherited Local Admin and Event Core unit/contract steps, and three Local Admin PostgreSQL acceptance jobs fail their inherited acceptance step. The dedicated new focused step is green on all three Node versions. This review did not use full workflow logs; exact per-test identity comparison for those broad steps is not available from the permitted metadata. Do not describe broad CI as green.
- **New MVP onboarding blocker identified:** the only committed first-account utility creates a role=manager account, while agent provisioning and temporary-password reissue require role=admin. No current admin bootstrap or role-change route exists. The native employee-auth decision record still marks “Who creates initial admin and employee accounts” OPEN. A first manager therefore cannot provision the ten agent accounts without an unapproved out-of-band admin creation path. Do not change the bootstrap role, add a self-registration path or insert an admin directly into a database without the owner's decision.
- **Owner decision required to close this blocker:** choose the initial privileged account bootstrap contract—whether the one-time owner-operated bootstrap creates the first admin (with subsequent managers provisioned through a separately approved path), or whether a manager is bootstrapped first and a distinct approved process creates the first admin. No assumption has been encoded.
- **Next action:** continue the existing non-billable MVP-06 operational/recovery source/evidence work while keeping ten-agent onboarding blocked on the initial-admin decision. Preserve all existing gates for independent backup/WAL/PITR, external audit retention, monitoring/on-call, break-glass, provider recovery, approved/measured RPO/RTO, recovery rehearsal, staging and live pilot. No production/shared DB, deployment, paid network probe or infrastructure provisioning is authorized.

### MVP-06 initial-admin decision cross-reference — 2026-12-28

- The open initial-administrator bootstrap question is now explicitly cross-referenced in the native employee-auth decision record and employee-auth implementation status document; documentation commit 5b8444a769fa66621fc060b39342cefa3bb23016. The owner decision remains OPEN and unchanged.
- Current main before this RC reconciliation: 5b8444a769fa66621fc060b39342cefa3bb23016. PR #409 is merged; open PR count: 0. No additional source or runtime change was made by this cross-reference.
- **Active owner blocker:** choose the initial privileged-account bootstrap contract. Until then, the current first-manager bootstrap does not provide an admin capable of provisioning the ten agents. Do not invent a role promotion or use direct database insertion.


### MVP-06 privileged employee-action audit attribution review — 2026-12-28

- Rechecked the active employee credential repository, SQL migrations 014/027, first-manager bootstrap, and the focused PostgreSQL lifecycle assertions at current main `99c023d6ff023d10c18ec1009b0b8a5fd2f1684e`.
- **Confirmed database-transaction audit coverage:** migration 014 records employee credential creation, activation/password change and activation/reset-token issuance/consumption/revocation through database triggers. Migration 027 extends credential audit classification to temporary-password issue/reissue and first-login password change, and records first-login challenge issue/consume/failure. The repository's credential writes and these trigger-generated audit rows share the same PostgreSQL transaction. Temporary-password reissue also records per-session revocation events in the same transaction. Employee deactivation explicitly appends its employee event in the same transaction as account disablement, session/token/challenge revocation. The disposable PostgreSQL lifecycle assertions verify the employee provision/activation/password-change/deactivation event set; first-manager acceptance verifies provisioned/activated events.
- **Bounded attribution gap:** the owner-operated first-manager bootstrap has no authenticated operator principal. The audit schema requires non-null `actor_id`; bootstrap currently attributes initial credential provision and activation to the newly created manager's own user ID. This proves an audit row exists, but it does not identify the human owner/operator who initiated bootstrap. Do not describe that actor attribution as independently verified. Correcting it requires an explicit audit actor contract (for example, a separately modeled system/owner-bootstrap actor) and likely a schema/acceptance change; do not silently weaken the audit FK or invent an operator identity.
- No missing audit write was established for the reviewed active credential lifecycle. This is source/migration/test inspection only; no tests, Actions, database, migration, bootstrap utility, credentials or runtime were executed or changed. It does not establish that migration 014/027 are applied to any live target.
- **Owner decisions remain the active blockers:** choose the initial privileged account bootstrap contract (first admin versus a separately approved admin-creation path), and decide how owner-operated bootstrap is represented as an audit actor. Until then, do not elevate the first manager, widen manager permissions, insert an admin out of band or alter audit actor semantics. Existing production/recovery gates remain unchanged; product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.



### MVP-06 first-administrator bootstrap — owner decision implemented in PR #410 — 2026-12-28

- **Owner decision (approved in this conversation):** the one-time owner-operated local bootstrap creates the first active `role=admin` account. That administrator provisions the ten agent accounts through the existing admin-only flow. Manager provisioning remains a separate future product path; this decision grants no new manager permissions and does not authorize role promotion, public self-registration or additional-admin creation.
- **Source implementation:** PR #410 was squash-merged to main as `4baa405a5a7e65d5c75ac0ba95fa4a272abe30bd` (current main at this reconciliation). Source implementation began at `31143882cd50d5f42092a2a8fc197c6c5a75401b`; the database-boundary restriction and negative PostgreSQL assertions were added in `75cc3f4a10acbea0ee73ef12fa93fdbe3d5bd563` and `f196f6d0845ab7e77df3865ed83bc3de7d681e72`. The old first-manager CLI/module/tests were renamed to first-admin. The bootstrap retains the local-only environment, loopback database, actual connected target identity, non-superuser/no-CREATEDB/no-CREATEROLE, hidden TTY password and exact database-name confirmation guards; it refuses if any manager/admin exists, active or inactive.
- **Owner decision boundary (corrected 2026-12-28):** the user explicitly approved only the owner-operated one-time bootstrap that creates the first account with `role=admin` (`2026-12-28 18:46:36Z`, “Согласен, делай”). This does **not** approve the separate audit attribution model `key_audit_events.actor_type='system.bootstrap'` with NULL `actor_id`. No user-authored approval for that audit actor representation was found. The audit actor model, its trusted provenance, and any implementation that emits it remain **OWNER DECISION PENDING**. Do not describe this decision gate as closed or infer approval from the first-admin bootstrap approval.
- **Acceptance changes:** manifest/runner sequence extended to 001–029; migration-runner unit/readiness tests, migration rollback harness, schema contract test and guarded PostgreSQL acceptance updated. The merged PR #410 disposable runtime-role ACL harness grants SELECT/INSERT on the new audit `actor_type` column. This is now recognized as a security weakness: direct runtime INSERT of a valid system actor pair bypasses credential-trigger provenance. PR #412 proposes removing that INSERT privilege and testing the actual bootstrap path through the restricted runtime role. The first-admin PostgreSQL assertions exercise the proposed system actor representation; they do not constitute owner approval.
- **Verification state:** PR #410 merged. Source-code head `ab0d6b6485313353acf2e74307d05f815f422dd4` includes migration 029's restricted actor/event constraint and negative PostgreSQL probes; only documentation/Release Control commits followed that code head before squash merge. On that code head, the first-admin/policy unit tests, migration-runner sequence tests, migration-readiness checksum tests and schema migration contract tests passed on Node 22, 24 and 26. Event Core PostgreSQL 16 acceptance passed on Node 24 and 26; Node 22 was cancelled by fail-fast after inherited failures in unrelated jobs. The full runtime-role PostgreSQL 16 acceptance passed, including the new actor_type SELECT/INSERT grants. Broad Source Tree jobs remained red on inherited Local Admin unit/PG and Event Core server unit/contract steps; the same job/step categories were red in baseline run 52340971629, but exact test identities were not available through permitted metadata. Do not claim broad CI green. No full logs were downloaded and no local test execution is claimed.
- No local/shared/production database, migration, bootstrap execution, real credential, deployment, paid resource or provider configuration was accessed. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.
- **Next action:** the first-admin creation decision and implementation gate are CLOSED. The separate `system.bootstrap` audit actor/provenance decision remains OPEN and blocks approval of that attribution model; PR #412 also remains blocked on exact-head PostgreSQL/source acceptance. Continue the existing MVP-06 non-billable operational/recovery evidence work from current main. Preserve inherited broad CI failures as visible baseline debt; do not label broad CI green. Independent backup/WAL/PITR, external audit retention, monitoring/on-call, break-glass, provider recovery, approved/measured RPO/RTO, recovery rehearsal, staging and live ten-agent pilot remain unverified or blocked under existing authorization limits.



### MVP-06 first-admin bootstrap final integration reconciliation — 2026-12-28

- GitHub confirms PR #410 is closed and merged; squash merge commit: `4baa405a5a7e65d5c75ac0ba95fa4a272abe30bd`.
- Follow-up documentation-only reconciliations: `d8833981b21925e638e4645a2cd531fbc4876bc2`, `b057049a02a0f25b4c139487fd78ebec251f2f2e`, `7013e9f4ea31cb8fd68f73843f3667cc42eaf1f0`, `d667aae164bbb875b9b3bd00ce8ff7403842626c`, `03b9adda71b689801fc77c473b7abbcf89cf45d2`. These reconciled the owner decision, auth status, source manifest and implementation catalog without changing application source.
- Current main before this RC-only update: `03b9adda71b689801fc77c473b7abbcf89cf45d2`; open PR count: 0.
- The owner decision and first-admin implementation are closed. Technical limitations remain as stated above: broad CI is not green; no live migration/bootstrap/deployment was performed; product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.



### MVP-06 sole-admin continuity and emergency recovery source review — 2026-12-28

- Reviewed current-main source at `b0ab48f1994acde9b07105fd18064288693afd7a`: first-admin bootstrap, credential repository, employee provisioning HTTP handler, Event Core HTTP dispatch, Local Admin auth-proxy allowlist, identity/session trusted-principal contract and Disaster Recovery Runbook.
- **Confirmed normal administration boundary:** the first-admin bootstrap creates one active admin and refuses if any manager/admin already exists. The mounted employee provisioning route accepts only `role=agent`; temporary-password reissue also targets only active agent accounts. Repository password-reset-token operations exist, but no password-reset HTTP handler or Local Admin BFF route is mounted. There is no self-service admin password-change/recovery route.
- **Confirmed account-lockout risk:** the repository deactivation transaction allows an admin actor to target their own account and contains no invariant preventing deactivation of the last active admin. Deactivation revokes that account's sessions and outstanding tokens/challenges. With one bootstrap-created admin and no additional-admin provisioning path, self-deactivation or loss/compromise of the sole admin credential can leave the agency without a supported administrative recovery path.
- **Break-glass is explicitly unresolved:** the identity/session contract lists account recovery and break-glass as an open decision; Disaster Recovery Runbook §119 states that break-glass access/revocation procedures are not defined or authorized. The runbook remains `DRAFT / NOT APPROVED / NOT EXECUTABLE / NOT EXERCISED`.
- **Bounded finding:** no code path was found that lets an unauthenticated owner recover the first admin through the supported product surface. Do not use direct SQL insertion, manager promotion, bootstrap bypass or an unreviewed production credential reset. No source, schema, test, workflow, credential, database or runtime was changed; no tests/Actions were run for this static review.
- **Owner policy blocker for safe ten-agent operation:** define (a) whether self-deactivation and deactivation of the last active admin are forbidden, (b) whether the agency must maintain at least two active admins, and (c) the owner-controlled break-glass recovery mechanism if all admin sessions/credentials are lost. Recommended baseline: deny self-deactivation and last-admin deactivation; establish a second admin through a separately authorized admin-provisioning action before the ten-agent pilot; keep total-lockout recovery in a distinct owner-operated, audited procedure with explicit two-person approval and exact target verification. Do not implement these policy changes without owner approval.
- **Next action:** continue the existing non-billable MVP-06 operational/recovery source review. Keep ten-agent pilot readiness blocked on an approved admin-continuity/break-glass contract, as well as the existing independent backup/WAL/PITR, monitoring/on-call, provider recovery, approved/measured RPO/RTO, rehearsal and staging gates. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

### MVP-06 bootstrap audit provenance correction and PR #412 — 2026-12-28

- **Decision correction:** the owner approved the one-time owner-operated bootstrap creating the first `role=admin` account (“Согласен, делай”, 2026-12-28 18:46:36Z). This does not approve the separate `actor_type=system.bootstrap` / `actor_id=NULL` audit representation. The audit actor model and trusted provenance remain **OWNER DECISION PENDING**. Corrected this distinction in this RC, `docs/architecture/KEY_OS_NATIVE_EMPLOYEE_AUTH_DECISION_2026-10-31.md`, and `docs/security/KEY_OS_EMPLOYEE_AUTH_IMPLEMENTATION_STATUS_2026-11-01.md`.
- **Security finding in merged PR #410:** migration 029 constrained the event/entity pair but the runtime-role grant matrix still allowed direct INSERT of `key_audit_events.actor_type`. That meant the runtime role could forge a syntactically valid `system.bootstrap` event without going through the credential trigger. PR #412 is a follow-up hardening proposal; it is not merged.
- **PR #412 changes under review:** `key_user_credentials_audit()` is changed to SECURITY DEFINER with a fixed search path (including `pg_temp` last); PUBLIC execution is revoked; runtime-role INSERT no longer includes `actor_type`; the full runtime-role acceptance invokes the actual first-admin bootstrap through the runtime role and probes that direct actor forgery is denied. A schema contract assertion checks the function execution context and revoke. These changes remain proposal code pending owner decision on the actor model.
- **Verification:** on PR #412 head `98c65767c6189a015ed7d8409e9373dc88608977`, Source Tree workflow `52367684155` had the runtime-role least-privilege job PASS, while Event Core PostgreSQL 16 acceptance on Node 22/24/26, Local Admin PostgreSQL 16 acceptance on Node 22/24/26, Local Admin/Event Core unit-contract steps, and the full runtime-role acceptance failed. The focused Local Admin workflow `52367684307` also failed at guarded PostgreSQL 16 acceptance. Permitted job-step metadata identifies failed steps but exposes no test identities or failure summaries; full logs were not fetched. Node 22/24 Argon2 runtime and opaque-session tests passed; the first CRM-cycle compatibility audit passed. Latest code changes after that run (including fixed-search-path hardening and schema assertions) require fresh CI on the current head.
- **Current PR state:** PR #412 remains open and unmerged. Do not merge until the actual bootstrap path and full runtime-role acceptance pass on the exact current head, focused schema/source tests pass, and the owner explicitly decides the audit actor/provenance model. PR #410 remains merged; no shared/live database, migration, bootstrap execution, production credential, deployment or paid infrastructure was touched.
- **Next action:** continue the existing non-billable MVP-06 operational/recovery evidence work while preserving PR #412's gates. Keep sole-admin continuity and break-glass policy owner-blocked; do not implement self-deactivation/last-admin rules or a recovery bypass without explicit owner approval. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

### PR #412 latest verification checkpoint — 2026-12-28

- Current PR #412 code head: `d49803827a38e2dcddf27765ba02e16d93e9edc0`. Follow-up hardening sets `pg_temp` last in the SECURITY DEFINER search path and adds schema assertions for that fixed path and PUBLIC EXECUTE revocation.
- Focused run `52368138931`: Event Core unit and contract tests passed; guarded PostgreSQL 16 acceptance failed. Local Admin checks were skipped by fail-fast. The failed-step metadata contains no failure identity or summary. Source Tree run `52368138963` was pending with no job records available at last inspection. Do not infer the PostgreSQL failure cause or claim a pass.
- PR #412 remains open/unmerged. Revalidate exact head, base ancestry and CI metadata before any merge decision. Owner decision for the `system.bootstrap` audit actor remains pending independently of CI.

### PR #412 current-head CI tracking — 2026-12-28

- Current PR #412 head is `de87df2479972e58b773c5e8e58109cc48277a50`; the latest code-only change corrects the schema-test regex escaping for the SECURITY DEFINER search-path and function-revoke assertions.
- Workflow `52368761224` (focused Event Core/PostgreSQL 16/Local Admin) is still in progress; the focused Event Core unit/contract step had not yet reported a failure at last inspection and Chromium installation was active. Workflow `52368761227` (committed source tree CI) remains pending with no job records yet. Compatibility audit `52368761196` passed.
- The preceding exact-head run `52368138931` failed at guarded PostgreSQL 16 acceptance after Event Core unit/contract tests passed. No failure identity was available from permitted metadata. The newer exact-head run must complete before changing the verification status. No rerun was manually initiated.

### PR #412 current-head CI result — 2026-12-28

- On exact head `de87df2479972e58b773c5e8e58109cc48277a50`, focused workflow `52368761224` completed **FAILURE** at `Run guarded PostgreSQL 16 acceptance`; the preceding focused Event Core unit/contract tests passed. Local Admin checks were skipped by fail-fast. No failure identity/summary was exposed by permitted metadata, and full logs remain prohibited without separate explicit approval.
- Committed Source Tree workflow `52368761227` is queued; compatibility audit `52368761196` passed. The PostgreSQL failure is not attributed to a specific test or cause. Do not rerun unchanged jobs or claim the PR is accepted.
- PR #412 remains open and unmerged. Continue only non-billable source/evidence work; keep the exact-head PostgreSQL acceptance and separate owner audit-actor decision as merge blockers.

### PR #412 runtime-role acceptance contract correction — 2026-12-28

- Source review found a deterministic mismatch in `run-runtime-role-postgres16-acceptance.mjs`: the ACL harness rejected **every** `SECURITY DEFINER` routine, while the proposed provenance boundary necessarily requires one narrowly scoped trigger function. This is a confirmed test-harness contradiction; it is a plausible explanation for the guarded PostgreSQL acceptance failure, but the CI failure itself did not expose a test identity, so causation remains unconfirmed.
- Updated the harness to permit exactly one SECURITY DEFINER routine, `key_user_credentials_audit()`, only when owned by the migration role, configured with `search_path=pg_catalog, pg_temp`, and attached to the `public.key_user_credentials` lifecycle trigger. The existing direct EXECUTE privilege check remains in force, as do the column-level runtime ACL checks and negative direct-actor forgery probe.
- Follow-up SQL hardening uses `TG_TABLE_SCHEMA` with identifier-quoted dynamic SQL for the role lookup and audit insert, so the definer function does not resolve application relations through an attacker-controlled search path. `pg_temp` is explicitly last. Schema tests assert the fixed search path and schema-scoped audit write.
- New code head `012b44493e0e5d6c189eefa1cf8de3a65f181677`; no workflow runs were returned for this head at the last query. Focused PostgreSQL acceptance, source/schema tests and full runtime-role acceptance remain **NOT VERIFIED** until CI reports on this exact head. Do not merge. Owner decision for the audit actor/provenance model remains independently pending.

### PR #412 additional provenance limitation — 2026-12-28

- Further source review found that the trigger currently classifies `system.bootstrap` using caller-supplied credential fields (`provisioned_by = user_id`, `updated_by = user_id`, and `last_request_id LIKE 'owner-bootstrap:%'`) plus the target user's `role='admin'`. These values are not, by themselves, proof that the approved owner-operated bootstrap procedure created the row; the runtime role has column-level INSERT rights on `key_users` and `key_user_credentials` and may be able to reproduce the same field pattern through direct SQL.
- Therefore the current SECURITY DEFINER trigger + removed `actor_type` INSERT privilege prevents direct forged audit-row insertion, but it does **not yet establish trusted provenance for the trigger-generated system actor**. Do not describe the actor as trigger-only or the provenance boundary as complete. PR #412 remains blocked even if its PostgreSQL acceptance passes.
- A trusted design must establish an unforgeable boundary between the owner-operated first-admin path and ordinary runtime credential writes (for example, a separately authorized bootstrap capability/entry point with database-enforced access separation). Do not implement a new privileged procedure, credential, role, or bypass without resolving the owner-approved actor model and reviewing the least-privilege implications.

### PR #412 latest CI observation — 2026-12-28

- Exact head `012b44493e0e5d6c189eefa1cf8de3a65f181677`: focused PostgreSQL workflow `52369446940` remains in progress (Chromium installation active; no failed step at last poll); committed Source Tree workflow `52369446826` is pending with no job records; compatibility audit `52369446840` passed. No final focused PostgreSQL/runtime-role acceptance result is available yet.
- PR #412 description now explicitly records the remaining spoofable caller-field provenance gap. The PR is open/unmerged and must remain blocked regardless of CI until a trusted database-enforced provenance boundary and owner decision exist.

### MVP-06 recovery runbook — first-admin bootstrap boundary clarification — 2026-12-28

- Re-reviewed the current-main Disaster Recovery Runbook against the merged first-admin bootstrap and the still-open PR #412 audit-actor proposal.
- **Documentation gap closed:** the runbook described the first-admin bootstrap as an owner-approved local procedure elsewhere in the release history, but did not explicitly prohibit treating it as a disaster-recovery/failover account-recreation step. Added a dedicated boundary section: the CLI is local loopback development/test only; it must not be used against staging, production, promoted standby or alternate recovery targets; incident responders must not bypass guards, create an out-of-band admin or promote an employee role. Recovery must restore and verify existing accepted PostgreSQL business/audit state and authentication/access-control behavior.
- The addendum explicitly separates the approved creation of the first role=admin account from the unapproved system.bootstrap / actor_id=NULL audit model and its trusted provenance. It does not claim that logical dump/restore CI proves independent backup recovery.
- No application source, tests, SQL, migration, workflow, credentials, database, runtime, provider configuration, bootstrap execution or recovery operation changed. No CI was run or rerun.
- **Next action:** continue the existing non-billable MVP-06 operational/recovery evidence review. PR #412 remains open and blocked by both the unresolved trusted-provenance/owner-decision boundary and exact-head PostgreSQL acceptance. Independent backup/WAL/PITR, external audit retention, monitoring/on-call, break-glass, provider recovery, approved/measured RPO/RTO, recovery rehearsal, staging and live ten-agent pilot remain unverified or blocked. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

### PR #412 CI result reconciliation — 2026-12-28

- Correcting the earlier in-progress observation: focused workflow `52369446940` on exact head `012b44493e0e5d6c189eefa1cf8de3a65f181677` completed **FAILURE** at `Run guarded PostgreSQL 16 acceptance`. The preceding Event Core unit/contract step passed; Local Admin checks were skipped by fail-fast. Permitted job-step metadata provides no failing test identity, assertion output or cause. No workflow artifacts were published. Full job logs were not fetched.
- Committed Source Tree workflow `52369446826` remained pending with no job records at last inspection; compatibility audit `52369446840` passed. The PostgreSQL failure is unresolved; do not infer a root cause from the harness review and do not rerun unchanged jobs.
- PR #412 remains open/unmerged at head `012b44493e0e5d6c189eefa1cf8de3a65f181677`. Independently of CI, source review confirms the current bootstrap uses the same restricted runtime DB role and caller-controlled credential fields, so the proposed `system.bootstrap` attribution still lacks a non-forgeable provenance boundary. The owner decision remains pending.

### PR #412 branch ancestry checkpoint — 2026-12-28

- Revalidated PR #412 against current main after the recovery-runbook and Release Control documentation commits. PR head remains `012b44493e0e5d6c189eefa1cf8de3a65f181677`; base SHA is `e83542fb5cb0e47b0b774e7f791719dfe80c9fe5`. The PR branch is now **17 commits ahead and 14 behind** main (`diverged`).
- Do not merge or use a merge-conflict resolution as a substitute for the unresolved owner/security/CI gates. Defer branch synchronization until the provenance design and acceptance path are resolved; any later sync must revalidate exact-head CI and must not trigger unapproved reruns.
- Current exact-head CI remains: focused PostgreSQL workflow `52369446940` failed at guarded acceptance with no test identity available; committed Source Tree workflow `52369446826` is pending; compatibility audit `52369446840` passed.

### TASK-FIELD-01 dormant lead-relations repository hardening — PR #413 — 2026-12-28 — CLOSED / MERGED

- **Scope and source finding:** the active /api/crm/leads/:id/relations route already emits fixed task_type: follow_up, omits free text, and returns no manager task summaries. The dormant lead-relations-scope-repository.mjs still selected t.title/t.description, returned manager summaries, and did not explicitly encode D-07. This was a latent reactivation hazard, not an active route exposure.
- **Implementation:** agent-only fixed task type and workflow metadata; no title/description selection; no manager task query or summary; explicit task executor OR current linked-lead owner predicate. No persisted title/input/schema, active route, permission grant or production configuration change.
- **Test correction:** the initial mock matched FROM key_tasks AS t although the implementation correctly used JOIN key_tasks AS t. Corrected the mock matcher. Focused test on the synchronized exact-head artifact: 2 passed, 0 failed.
- **Branch synchronization:** two-parent merge commit e9c2527751b253471f6bdcf761b18b4871a89649 (first parent main 7dc71d22b3fb3f8bbae5fc372756d6200aa1b1b0, second parent PR head be479b0dabb2ea58d8d20b851eb40e4df57645ff); fast-forward update, no force push/history rewrite. Comparison against current main showed only the two intended source/test files.
- **Exact-head workflow:** 52372149568 on e9c2527751b253471f6bdcf761b18b4871a89649 completed. Event Core PostgreSQL 16 acceptance passed on Node 22.23.4/24/26; full runtime-role PostgreSQL 16 and least-privilege acceptance passed; opaque-session and native Argon2id checks passed across Node 22/24/26. Local Admin PostgreSQL acceptance failed on Node 22/24/26; Source Tree failed at Local Admin unit/contract and Event Core server unit/contract steps on Node 22/24/26.
- **Baseline comparison:** immediately preceding baseline workflow 52332808372 had the same failing step identities across the same Node groups, including Local Admin PostgreSQL acceptance. Local Admin is outside this PR's source scope. Event Core failure-test identities were not available through permitted metadata; the changed-repository test and all Event Core PostgreSQL acceptance passed. Treat these broad failures as baseline-matched/unclassified CI debt, not as green. No full logs fetched and no manual reruns initiated.
- **Merge decision:** impact-selected checks passed, scope/security review found no expansion or active-path regression, and broad failures matched the established baseline step set. PR #413 was merged under delegated integration authority. Merge commit: cd3fdc092d4eeb892adabbf24a0cf01ca0187e68; main points to this commit before the current RC-only reconciliation. PR is closed/merged.
- This merge does not imply broad CI green or production readiness. PR #412 remains independently blocked by the unresolved trusted system.bootstrap audit provenance boundary and its own exact-head PostgreSQL acceptance. Continue the non-billable MVP-06 operational/recovery review; no owner-only decisions, paid infrastructure/network tests, staging deployment or live pilot are authorized.


### MVP-06 authentication-session lifetime, CSRF and logout boundary review — 2026-12-28

- Re-read current-main Event Core source: `auth-session-store.mjs`, `employee-login-runtime.mjs`, `employee-login-service.mjs`, `employee-login-http.mjs`, `employee-logout-http.mjs`, `session-mutation-integrity.mjs`, `first-slice-runtime-config.mjs`, and the HTTP dispatcher. Confirmed one canonical PostgreSQL session store is composed into the mounted login/logout runtime.
- **Session material and lifetime:** 32-byte random base64url opaque session/CSRF tokens; SHA-256 digests stored server-side; raw tokens returned once and not persisted/logged by the store. Session resolution hashes the cookie, rejects malformed/duplicate cookies before DB access, and requires active user, unrevoked session, unexpired absolute lifetime and unexpired idle lifetime. Activity slides idle expiry but clamps it to the fixed absolute expiry. Runtime configuration has no security-sensitive defaults; idle timeout is bounded 60 seconds–30 days, absolute lifetime 5 minutes–365 days, and idle must not exceed absolute. Actual environment values are UNKNOWN / NOT VERIFIED.
- **Mutation integrity:** non-GET mutation methods require an exact configured HTTPS Origin, JSON content type, a 43-character CSRF token and the authenticated session hash. The verifier loads the session-bound CSRF hash and compares it in constant time; missing/revoked state denies, and store failure fails closed with 503. Login separately requires exact HTTPS Origin and JSON, bounded body size, and a trusted client-key resolver.
- **Cookies and logout:** session cookie is host-only `__Host-key_os_session`, Secure, HttpOnly, SameSite=Lax, Path=/, with no Domain. CSRF restoration cookie is host-only, Secure, SameSite=Strict, intentionally readable by same-origin UI and bound to the server-side session hash. Logout requires the live-session CSRF verifier, revokes only the actor-owned current session, appends its audit event transactionally, and clears both cookies; absent/expired sessions are idempotently cleared. Session rotation inserts the replacement, revokes the old session and audits both events in one transaction.
- **Administrative boundary:** `revokeAllSessions` requires a separately injected authorization policy and fails closed if none is supplied or the policy throws. The active runtime does not inject that policy and no HTTP/BFF route exposes this operation; do not describe global admin session revocation as an available feature. Employee deactivation remains the currently mounted administrative path that revokes target sessions/tokens.
- **Focused evidence reused:** exact source/test blobs from current main: session store `76e3b556330cd4d8aa7a8cbee612f7525aeb26a9`; session mutation verifier `5e4505fcf60cf5af3a488410e0ba8cc1b5b95928`; logout handler `5c2f0d5791c5c05f6bb660aec2f49454cb7f913c`; tests `auth-session-store.test.mjs` `85412b098bc4b3809c1669f367e6303544bff1da`, `session-mutation-integrity.test.mjs` `e6aa133e424d09e26c0635318eb4f95359fe0adc`, `employee-logout-http.test.mjs` `91f0c1b04c5393891b16c5ea15c20d83c619cd50`. Executed these three focused files from the exact synchronized workflow source artifact locally on Node 22.16.0: **24 passed, 0 failed**.
- **Finding:** no defect found in the reviewed source-level session lifetime, CSRF, cookie or logout controls. This is source plus focused unit evidence only; it does not prove actual deployed HTTPS, proxy identity, browser behavior, production environment lifetime values, live database grants, or operational session revocation. No source/schema/workflow/config change, Actions rerun, database, credential, provider or runtime operation occurred.
- **Next action:** continue the bounded non-billable MVP-06 operations/recovery review. Preserve owner-only blockers for sole-admin continuity/break-glass and trusted `system.bootstrap` audit provenance; retain independent backup/WAL/PITR, monitoring/on-call, provider recovery, measured RPO/RTO, rehearsal and staging gates. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 login rate limiting and trusted client identity boundary review — 2026-12-28

- Re-read current-main Event Core `login-rate-limiter.mjs`, `first-slice-runtime-config.mjs`, `employee-login-runtime.mjs`, `server.mjs`, `login-rate-limit-cleanup-scheduler.mjs`, Local Admin `event-core-auth-proxy.mjs` and `server.mjs`, plus their focused tests and staging runtime guard.
- **Rate limiting:** PostgreSQL-backed fixed-window limiter atomically consumes three HMAC-SHA256 buckets per attempt: normalized username, trusted client address, and username/address pair. Bucket keys do not expose raw username or address; all three writes occur in one transaction, are sorted to reduce lock-order deadlocks, and database failure propagates so login fails closed rather than falling back to process-local state. Threshold/window/block/retention/batch settings are mandatory; retention must exceed window plus block. Expired unblocked rows are pruned in bounded `FOR UPDATE SKIP LOCKED` batches.
- **Cleanup lifecycle:** Event Core starts cleanup after listen and hourly thereafter. Scheduler prevents overlapping runs, sanitizes failure output, retries next interval, unrefs its timer and waits for an in-flight cleanup during graceful shutdown. No public cleanup endpoint exists.
- **Trusted address chain:** Local Admin loopback mode uses the direct loopback peer. Edge mode requires both public origin and trusted-proxy CIDRs, exact Host binding, a configured immediate peer within the allowlisted CIDR, and exactly one canonical X-Forwarded-For IP. The BFF signs the resolved client address with a shared secret (minimum 32 bytes), timestamp, HTTP method and exact request target. Event Core accepts that assertion only from a loopback BFF peer, validates timestamp freshness and HMAC in constant time, and rejects partial/unsigned external assertions. Staging launcher requires matching BFF/Event Core identity secrets and the mandatory login policy values; this is source configuration validation, not proof that secrets or proxy topology exist in a live environment.
- **Focused evidence:** current source blobs: limiter `fcb2120aef9c6cd8a2bcf5c2d384533669337967`; scheduler `1311d94ee97ad3c3bd9f5180c35656dd7755b3e6`; Local Admin proxy `e84ad684342e641cbb40c3868aa0365f46cac811`; Local Admin server `5fee7f402877fcf30b1d28d3c619bb1c6fbfa74f`. Executed limiter, scheduler, runtime-config and BFF proxy focused tests from the synchronized workflow source artifact locally on Node 22.16.0: **37 passed, 0 failed**. Exact-head Event Core PostgreSQL 16 acceptance passed on Node 22.23.4/24/26 in workflow `52372149568`; existing acceptance includes the PostgreSQL login-rate-limiter assertions.
- **Finding:** no source defect found in the reviewed rate-limit transaction, cleanup lifecycle or client-address trust chain. Fixed-window boundary bursts remain an inherent documented limitation; threshold selection/load testing must account for it. Production thresholds, HMAC secret provisioning/rotation, trusted edge CIDRs, public hostname/TLS termination, monitoring/alert delivery and target-host acceptance remain NOT APPROVED / NOT VERIFIED. No source/config/schema/workflow change, Actions rerun, provider, credential, database or live runtime operation occurred.
- **Next action:** continue the bounded non-billable MVP-06 operational/recovery review. Do not provision edge infrastructure or secrets, run paid network probes, deploy staging, or relax owner-only continuity/audit-provenance gates. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 password hashing, password policy and compromised-password lookup review — 2026-12-28

- Re-read current-main `argon2id-adapter.mjs`, `employee-password-policy.mjs`, `pwned-password-range-checker.mjs`, runtime configuration and their focused tests.
- **Password hashing:** concrete adapter fixes Argon2id version 19 and requires explicit memory/time/parallelism/hash/salt parameters; it does not inherit package defaults. It validates parameter relationships and PHC output before returning a hash. Verification rejects malformed/non-Argon2id encodings. Dummy Argon2id hash supports a comparable verification path for unknown/ineligible accounts. Native Argon2id runtime checks passed on Node 22/24/26 in exact-head workflow 52372149568. The code/config bounds are not a benchmark or approval of actual deployment values; no approved live Argon2 parameter set is present.
- **Password policy:** all first-slice roles require at least 12 Unicode code points; only explicit activation/password-reset/temporary-password/first-login-change purposes are accepted. Compromised-password checker is mandatory and any unavailable/malformed/error result fails closed. Passwords are not logged by this policy.
- **Compromised-password privacy:** range checker computes SHA-1 locally and sends only the first five hexadecimal characters to the public Pwned Passwords range endpoint; it does not send the raw password or full digest. Redirects are rejected, timeout and response size are bounded, malformed responses fail closed, and no retry/fallback to an unchecked password exists. This review used injected test fetchers only; no external request was made.
- **Focused evidence:** source blobs: Argon2id adapter `6508c93f39fffc02a66564c69a72c315f33173c7`, password policy `e8a255d011389384c3862ba4b7047a6a11b7bf92`, range checker `4811ee6e0d4dff386f0bad35b38193030f693297`; tests: password policy `84763559fa0d19331833cf2fef1b04be3dbb8684`, range checker `520c4ca5fc9f6d50774ff0b4cb17070ec9ae68c4`. Executed the focused password-policy and range-checker files from the synchronized source artifact locally on Node 22.16.0: **9 passed, 0 failed**. Argon2 native acceptance is recorded from CI, not claimed as a local execution.
- **Finding:** no source defect found in the reviewed password hashing adapter, 12-code-point policy or privacy-preserving range lookup. Actual Argon2 parameters, Pwned Passwords outbound reachability/availability, rate/timeout behavior on the target host, and operational response to checker outages remain NOT VERIFIED. Do not select deployment parameters or provision network egress without the existing approval gates.
- **Next action:** continue the bounded non-billable MVP-06 operational/recovery review. No source/config/schema change, Actions rerun, credential, database, provider, paid network probe or live runtime operation occurred. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 employee first-login challenge and temporary-password transition review — 2026-12-28

- Re-read current-main `employee-first-login-repository.mjs`, `employee-first-login-http.mjs`, login service composition, Local Admin BFF route handling and focused unit/HTTP/PostgreSQL acceptance evidence.
- **Challenge issuance:** only an active employee with `must_change_password=true`, an unexpired temporary credential and the exact expected credential version can receive a challenge. Issuance locks user/credential rows, supersedes prior unconsumed first-login challenges and stores only a SHA-256 hash of a random 32-byte token. The challenge expires after ten minutes and is bound to the credential version.
- **Challenge completion:** the temporary password itself never creates a normal session. The public same-origin HTTPS POST requires an exact allowlisted Origin, JSON content type, bounded body and exact body fields; challenge token is the sole authority. It is also rate-limited using a derived challenge key plus trusted client address. Completion rechecks user active/role/credential version under row locks, locks and validates the unconsumed/unexpired challenge and failed-attempt ceiling, then atomically writes the permanent Argon2id hash, clears the forced-change/temporary-expiry fields, increments credential version, consumes the challenge, revokes any sessions and appends the related audit events. The response is no-store and issues no session cookie; employee must subsequently perform normal password login.
- **Failure controls:** invalid/expired/stale-version/consumed challenges fail closed; password policy failure increments the challenge failure counter up to five; the independent shared login limiter also protects the endpoint. Public errors do not expose database details. No challenge or password material is placed in URL/query strings or logs by the reviewed handler.
- **Focused evidence:** repository `02258251f01d191280934cf51a1282778ca6cae5`; HTTP handler `bc5c9ece018bf17981fe6f31d2f67563440916d0`; repository tests `98f19e00e1875a3977f676666cc129762ff5cde5`; HTTP tests `0a8dd67381bf008323af9a8bf2fef146941a86f1`. Executed both focused test files from the synchronized source artifact locally on Node 22.16.0: **9 passed, 0 failed**. Exact-head Event Core PostgreSQL 16 acceptance and full runtime-role PostgreSQL 16 acceptance passed on the synchronized head in workflow `52372149568`; the committed-source acceptance invokes the first-login lifecycle assertions.
- **Finding:** no defect found in the reviewed first-login challenge/temporary-password transition. This is source plus focused unit and disposable-PostgreSQL CI evidence; it does not prove a live employee email/delivery channel, production runtime, real secrets, or target DB state. The first-login challenge is issued only after successful temporary-password login; the actual employee invitation/delivery process remains bounded by the existing provisioning contract.
- No source/schema/config/workflow change, external password-range request, credential, database, provider or live runtime operation occurred. **Next action:** continue the bounded non-billable MVP-06 operational/recovery review; keep production and ten-agent pilot gates unchanged. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 employee provisioning and temporary-credential handling review — 2026-12-28

- Re-read current-main `employee-credential-repository.mjs`, `employee-credential-authorization.mjs`, `employee-provision-http.mjs`, Local Admin BFF route allowlist and focused repository/HTTP tests.
- **Provisioning boundary:** the mounted HTTP contract accepts only role `agent`; action authorization requires an active `admin`; managers and other roles are denied before repository mutation. The repository itself supports several roles internally, but no current HTTP/BFF route permits an operator to provision another admin/manager/operations user. Do not treat the repository's broader internal type set as an approved admin-provisioning feature.
- **Temporary credential:** generated from 32 random bytes, hashed with the injected Argon2id adapter, marked `must_change_password=true`, and expires after 24 hours. Plaintext is returned once in the successful admin response with no-store/referrer protections; it is not persisted in the credential table or included in the audited credential update. The permanent password is created only through the separate first-login challenge flow. No secure email/notification delivery channel is composed here; an authorized admin must deliver the one-time value through an independently controlled channel. Do not claim automatic employee email delivery.
- **Idempotency and reissue:** provisioning is transactionally idempotent. A duplicate idempotency key with the same payload returns 409 without disclosing or recreating the original secret; explicit admin reissue is required. Reissue is limited to active agents, creates a new random temporary password/hash, advances credential version, resets the 24-hour expiry, revokes existing sessions and consumes outstanding first-login challenges. Reissue has its own admin action and shared rate-limit path.
- **Focused evidence:** repository `c5f22fd25259bd148ac189d3f577a6f59ec0b4b0`; authorization adapter `employee-credential-authorization.mjs`; tests repository `8b94861573c72d065b56f7f603cd0f6f4a511a6e` and HTTP `496e9c52e3e1036d16f82d584fda2196aad91479`. Executed both focused test files from the synchronized source artifact locally on Node 22.16.0: **14 passed, 0 failed**. The test set covers agent-only HTTP provisioning, manager denial, one-time secret handling, idempotency non-disclosure, admin-only reissue, session revocation and challenge invalidation.
- **Finding:** no defect found in the reviewed mounted provisioning/temporary-credential path. The operational process for securely communicating a one-time password is not implemented in the product and must be handled outside the application until an owner-approved delivery workflow exists. Sole-admin continuity and second-admin provisioning remain owner-blocked; this review does not authorize role expansion.
- No source/schema/config/workflow change, credential, email provider, database or live runtime operation occurred. **Next action:** continue the bounded non-billable MVP-06 operational/recovery review; preserve all owner-only and external-infrastructure gates. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 background worker, scheduler and deferred automation boundary review — 2026-12-28

- Revalidated current-main Event Core `package.json`, `src/background-worker.mjs`, `src/job-scheduler.mjs`, active `sql/migrations.manifest.json`, Runtime Configuration Contract, Background Job Queue Design and Workflow Runtime End-to-End Audit.
- **Process activation:** worker and scheduler are standalone source entrypoints, not part of the HTTP server composition. The package has no `start:worker` or `start:scheduler` scripts. Direct Node invocation is technically possible but is not an approved service/deployment/supervision contract. Neither process was started; do not start against shared or production databases as part of this review.
- **Worker registry:** current handler allowlist contains `system.noop.v1` and `calendar.meeting_reminder.v1`; attachment-scan recovery is a separate periodic routine. Neither `crm.workflow.trigger.dispatch.v1` nor `crm.workflow.execute.v1` is registered. Unknown job types are failed permanently. The worker source includes bounded concurrency, leases/heartbeats, retries/backoff and expired-lease recovery, but these primitives do not establish an operationally deployed worker.
- **Scheduler/outbox:** scheduler materializes due recurring schedules into queue jobs only. It does not invoke the transactional workflow outbox relay, dispatch trigger events, or execute workflow steps. The outbox repository's `enqueuePending()` has no active runtime dispatcher caller. Durable workflow execution/effect/wake repositories remain source-level foundations, not a functioning automation pipeline.
- **Deferred schema and product scope:** active Event Core manifest is migrations 001–029. Calendar event/attendee and reminder notification schema migrations 035/036 remain deferred; the reminder handler therefore is not a valid current-main end-to-end capability. Calendar routes/UI are not mounted. Generic workflow execution remains frozen and must not be made to appear functional with placeholder handlers. These are deferred capabilities, not a regression in the currently mounted first-slice CRM flow; do not add them to the ten-agent MVP without a separately scoped RC task and acceptance contract.
- **Operational gap:** no accepted worker/scheduler process supervision, health/readiness probe, metrics/alert delivery, deployment manifest or missed-job operational runbook is established. Worker/scheduler SIGTERM handling and bounded queue retry logic in source are not a substitute for service-level supervision or acceptance.
- **Disposition:** no new defect in the active first-slice HTTP/CRM runtime established by this bounded review. Background automation is `SOURCE PRESENT / NOT OPERATIONALLY DEPLOYED / NOT ACCEPTED`; generic workflow and calendar reminders are `NOT OPERATIONAL / DEFERRED`. No source/schema/package/workflow change, test/Actions run, database connection, process start, provider, deployment or paid infrastructure action occurred.
- **Next action:** retain worker/scheduler, calendar reminder delivery and generic workflow automation outside the current ten-agent MVP unless an existing RC dependency explicitly requires them. Continue the non-billable MVP-06 operational/recovery review; preserve independent backup/WAL/PITR, monitoring/on-call, provider recovery, owner-approved admin continuity and bootstrap-audit provenance, measured RPO/RTO, rehearsal and staging gates. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### PR #412 current-head, base-divergence and CI reconciliation — 2026-12-28

- Re-fetched PR #412: still OPEN / UNMERGED, exact head `012b44493e0e5d6c189eefa1cf8de3a65f181677`; GitHub currently reports `mergeable=false`. Compared against main `e78c370cd1e09123a0fa2cb027438541337ff37e`: branch is **17 commits ahead / 34 behind**, diverged from merge base `e83542fb5cb0e47b0b774e7f791719dfe80c9fe5`; the compare endpoint reports six source files in the PR delta (first-admin docs, runtime-role acceptance, migration 029, bootstrap implementation and bootstrap/schema tests). This is not a safe merge-ready branch. No automatic update/rebase or force push performed.
- Current-head focused workflow `52369446940`: Event Core unit/contract step passed; guarded PostgreSQL 16 acceptance failed. Committed Source Tree workflow `52369446826`: Event Core PostgreSQL 16 acceptance failed on Node 22.23.4/24/26; Local Admin PostgreSQL acceptance and Local Admin/Event Core unit-contract steps failed; the full Event Core runtime-role PostgreSQL 16 acceptance, runtime-role least-privilege migration acceptance, opaque-session tests and native Argon2id checks passed. Failure-step metadata does not expose exact test identities or a failure summary. No full logs fetched and no reruns initiated.
- The passing runtime-role acceptance is useful evidence but does not override the failed exact-head Event Core PostgreSQL acceptance. The trusted-provenance design gap remains: the trigger still infers `system.bootstrap` from caller-controlled credential fields. The separate owner decision for the audit actor model is still pending. Both the technical provenance boundary and exact-head PG acceptance remain merge blockers.
- **Disposition:** keep PR #412 open/unmerged. Reconciliation requires an explicitly reviewed branch update onto current main, followed by new exact-head unit, schema, Event Core PostgreSQL 16 and full runtime-role acceptance; no merge until those checks pass and the owner resolves the actor/provenance model. Preserve the current source implementation and do not invent a privileged bootstrap capability or broaden runtime grants. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

### MVP-06 catalogue, property-history and replay-snapshot data-retention boundary revalidation — 2026-12-28

- Re-read current-main source blobs: `real-estate-catalog-repository.mjs` `c36bb079685eea74b225909c766b2dd28308ddca`, `buyer-matching-repository.mjs` `f89dc516932243273c206c53c418688fcfb7299f`, `crm-repository.mjs` `cfa8e0bb6482da3232ed4d41cb566e998ea6966e`, and active migration `023_real_estate_catalog.sql` `d85a834704bb060cba9e57fa787198914e629091`. This is a bounded current-main data-path revalidation, not a new product or legal-retention policy.
- **Developer catalogue PII:** developer catalogue `phone` and `email` are included in the repository's returned row shape. On create/update, `key_catalog_commands.response_snapshot` stores the complete returned entity object for idempotent replay; manager-only update audit stores complete `before` and `after` objects in `key_audit_events`. These snapshots therefore retain business contact fields as well as other developer fields. Replays are actor/request-key scoped; this is not evidence of a public reader, but the persisted copies remain additional stores.
- **Property history:** create stores the complete returned property row in `key_property_history.after_state`; update stores complete before/after property rows for each emitted history event. The history table has append-only UPDATE/DELETE/TRUNCATE triggers. This protects integrity but prevents routine cleanup absent a separately designed privileged retention mechanism. Do not equate append-only with an approved indefinite retention period.
- **Audit minimization differences:** buyer-requirement audit explicitly removes free-text `notes`; shortlist audit records status/position and whether note changed, not the note itself; CRM interaction/task audit records identifiers and workflow metadata, not interaction notes, contact PII, task title or description. These narrower paths do not change the catalogue/property-history findings.
- **Disposition:** confirms the existing privacy classification finding with current source hashes; no new live reader or unauthorized exposure was established. No purge, redaction, export, retention schedule, schema/trigger change or data mutation is authorized. Preserve existing records pending owner-approved purpose, retention, access, archival/deletion and legal-hold policy. No tests, database, deployment, provider or external system were used.
- **Next action:** retain this as a data-governance gate for MVP-06; do not broaden catalogue/audit readers or remove append-only protections to solve retention. A future implementation needs an explicit owner-approved policy and a narrowly scoped, auditable retention mechanism that does not permit runtime actors to rewrite audit history. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

### Current-main contact identity implementation reconciliation — PR #252 merged (2026-12-28)

**This section supersedes the older G405/current-main correction statements and earlier pilot checkpoints that described contact identity as dormant, unintegrated, PR #219 draft-only, or Issue #33 open.** Those statements were accurate for earlier snapshots, not the current source.

- Verified source snapshot: `main` `372472ef0c34475a6485a86434b72860bceb7c5e`. PR #252 is CLOSED/MERGED at `7b9fbbbf31a71d86e5ca27f51e419d341eac7c0c`. Its exact tested application/test head was `3c4ac921a63b717bb62b0ca9497ab73434039222`; PR head `e5e60de05d134ffc5466dbb809386c00f77cb501` is three documentation-only commits ahead of that tested code. Current source snapshot is 311 commits ahead of the tested head and contains the merged implementation.
- **Both active intake writers:** provider `src/repository.mjs` (`122339c864b6a6d74863073cc9274d85ab42f465`) and manager manual `src/manual-lead-repository.mjs` (`863fefc862b0a926919299962454628369f49088`) import `contact-identity-intake.mjs` and share the same transaction-bound provisional-contact/collision-candidate path. Exact provider submission/manual request idempotency is checked before identity intake. Collisions never silently attach or automatically merge.
- **Active first-slice reads:** `lead-scope-repository.mjs` (`6dd86170be6b8c3a6b84e61c9884d82edfe05a9e`) and `contact-scope-repository.mjs` (`16d95c680c2d41ca9fedbcb68c7ce08dca78d3a3`) project identity values through `key_contact_identity_roots` and `key_contact_identity_point_values`; `first-slice-crm-runtime.mjs` (`104b8fe95cbe3d41fe1b614781674e4966131b4f`) composes the readers, both writers and review repository.
- **Review workflow is mounted end-to-end:** Event Core `crm-http.mjs` (`b9d6b7960410a7e87945aa5a1331ccbef3467c05`) exposes manager-only review/merge/unmerge routes guarded by `contact.identity.review.agency`; Local Admin BFF `event-core-auth-proxy.mjs` (`e84ad684342e641cbb40c3868aa0365f46cac811`) allowlists those methods/routes; Local Admin `public/app.js` (`d427c5d3aa472087cda25889a0d34dd7df47a5db`) provides the manager collision-review and merge-history workspace. Agents cannot enumerate candidate contacts. The manager selects the survivor; merge is non-destructive aliasing and unmerge is compensating, audited history.
- **Schema:** `028_contact_identity_review.sql` (`8e7628c6b523580ff1349654203c1d8be6a72961`) is in the active contiguous manifest 001–029. It adds contact points, review cases/candidates, alias/merge history and canonical views; backfills identifiers while preserving contact IDs and original lead relationships. Legacy contact columns and global indexes remain. New writers leave legacy phone/email columns blank. Dormant/deferred readers still using legacy columns remain outside the mounted first-slice runtime and must not be activated without adaptation and acceptance.
- **Owner decisions:** Issue #33 is CLOSED for the approved MVP scope. The 2026-12-27 owner-approved policy covers `ru-v1` / `email-v1` matching normalization, manager-only review access and PII boundary, explicit manager-selected survivor, non-destructive merge and compensating unmerge. These transforms are matching keys, not phone/email format validation. Contact-point verification, retention/legal erasure, provider-specific aliases, bulk consolidation and real-data cutover remain deferred.
- **Exact tested-head evidence:** workflow `52135741328` passed focused Event Core unit/contract tests, guarded PostgreSQL 16 acceptance and focused Local Admin BFF/UI tests; `52135741246` passed contact identity proof and contact identity PostgreSQL acceptance; `52135741289` passed scoped read-route and BFF/UI contracts; `52135741241` passed Local Admin auth proxy/UI tests. Chromium acceptance includes manager survivor selection, merge, original-FK preservation, unmerge, review-case reopening and PII-free append-only audit. Broad Source Tree workflow `52135741253` FAILED in broad Event Core/Local Admin unit-contract and Local Admin PostgreSQL lanes; no broad CI green claim is made.
- **Disposition:** contact identity collision handling and manager review/merge/unmerge are IMPLEMENTED ON MAIN / FOCUSED ACCEPTANCE PASS for synthetic disposable PostgreSQL 16 and browser data. No real-data preflight, live/shared database migration, legacy-index retirement, production deployment or real client PII use is authorized. The remaining contact identity gate is retention/legal-erasure policy and any future real-data cutover, not missing writer/read/API/BFF/UI implementation. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

### Contact identity post-merge hardening and current-main source/test parity — PR #391 (2026-12-28)

- Follow-up PR #391 is CLOSED/MERGED at `b80ce4f54c53a69c6d0f56be431e0f5a200bba99`, exact PR head `e6f162c48edf22ea26edb8caf78d2ec37a5019ba`. Its current-main contact review repository blob is `0eed0181c4a36297705056e808793a42b1872f55`; repository test blob `d131a5e4742af6c4bc667a34bd975d09c098699a`. Both blobs are identical at the PR #391 head and current main.
- The source hardening removes unnecessary `FOR UPDATE` locks from immutable merge-event idempotency/history reads while retaining serialization on mutable review-case and contact pointer rows. The updated repository tests explicitly assert this locking boundary. The merge/unmerge operations remain transactional and idempotent; unmerge still locks the review case to serialize competing reversals.
- PR #391 workflow `52319274016`: Event Core PostgreSQL 16 acceptance passed on Node 22.23.4, 24 and 26; full Event Core runtime-role PostgreSQL 16 acceptance passed; runtime-role least-privilege migration acceptance passed. The same workflow's broad Source Tree unit/contract matrix and Local Admin PostgreSQL acceptance failed. This is focused acceptance evidence, not broad CI green.
- The PR #391 head's relevant review repository and tests are byte-identical to current main. No additional unverified source delta exists for those two files after that tested merge. Other current-main changes to `crm-http.mjs` and browser harness include independent workload/catalogue/activity/ten-agent work; the mounted contact identity routes and UI remain present.
- **Disposition:** post-merge contact identity repository hardening has focused PostgreSQL 16 and runtime-role acceptance on the exact current source/test blobs. Broad Source Tree CI remains red. No production migration, real PII, index retirement or deployment is authorized.


### Deterministic CI failure identity reports and comparator — PR candidate, exact-head validation pending (2026-12-28)

- **Reason:** the committed source-tree workflow exposed job/step conclusions but did not preserve compact, structured failed-test identities. Full decoded Actions logs remain prohibited for ordinary diagnosis. Existing historical baseline entries remain historical evidence; they cannot be retroactively compared by the new schema.
- **Scope:** add a custom reporter alongside the existing Node test runner for only the two known broad unit/contract suites: Local Admin and Event Core server. The workflow retains the same node --test test files and concurrency settings; it does not introduce a competing runner or alter application runtime code. Each matrix job emits one compact JSONL artifact per suite for Node 22.23.4, 24 and 26, retained 30 days.
- **Report contents:** exact workflow name/file, event/ref, run ID/attempt, head SHA, job key/name, suite, matrix runtime label and actual process.version; failed-test identity from owning relative test file + nested test-name path digest; source location; sanitized error name/message/stack; final Node test counts. Passing test names and full runner logs are not uploaded. Missing metadata, incomplete event streams, missing final summary, cancelled tests, duplicate identities or count mismatch mark the report incomplete rather than zero failures.
- **Comparator:** exact metadata pairing only (workflow, event, ref, job, suite, runtime and actual Node version); rejects self-comparison, same SHA, non-later candidate run, cross-runtime pairing, missing/duplicate jobs and incomplete reports. Emits new/persistent/cleared identities per suite/runtime and cross-runtime intersection, union, partial overlap and runtime-only identities for both runs. Exit 0 = no new failures, 1 = new failures, 2 = incomplete/ambiguous/mismatched evidence. No array-index pairing or test-title-as-file inference.
- **Validation before PR:** local Node 22.16.0 comparator/reporter contract suite **9 passed, 0 failed**; actual node --test reporter smoke on a controlled nested failing fixture produced a complete, count-consistent report with nested identity and sanitized error fields. This is local tooling evidence only; Node 22.23.4/24/26 GitHub Actions validation is pending.
- **Branch:** ci/deterministic-failure-reports-20261228, based on main 6afcc1ab90685fe4760d77663c9944717a401f01. Current branch commit before the integrated tree commit: 6afcc1ab90685fe4760d77663c9944717a401f01. New tooling is under repository-root scripts/ci/, outside the candidate runtime build context. Workflow path filters include scripts/ci/**.
- **Disposition:** IMPLEMENTED IN PR CANDIDATE / NOT YET CI-ACCEPTED. Do not mark the baseline comparator verified until exact-head CI proves reporter completeness and artifact upload on all three runtimes. After merge, the first completed main push run with six reports becomes the first comparable baseline; compare only subsequent runs with the same workflow/event/ref and exact runtime. Pull-request runs may compare only against earlier runs with the same PR event/ref. PostgreSQL/browser/build lanes remain governed by their existing checks and are not represented by these two report suites.


### PR #414 initial structured-report capture and source/tested SHA correction — 2026-12-28

- Initial PR workflow run: 52378646703, source branch head dca770d22327ff51591cdf19ac4f166cfd809d5c. All six Local Admin/Event Core report artifacts were uploaded and complete. The CI tooling contract-test step passed on Node 22.23.4.
- First structured capture counts were identical on Node 22.23.4, 24 and 26: Local Admin **195 tests / 51 failed / 142 passed / 2 skipped**; Event Core server **941 tests / 79 failed / 862 passed**. Cross-runtime failure identities were identical within each suite (Local Admin intersection=union=51; Event Core intersection=union=79; runtime-only=0). This establishes same-run runtime consistency only; it does not establish historical persistence or newness because prior runs have no structured artifacts.
- **Metadata correction:** the first PR reporter stored GITHUB_SHA as headSha. For a pull_request run, GITHUB_SHA is the tested synthetic merge commit (fa34759aa132420e21e59cfca41a52f92b32f5e6), while the Actions run head/source branch commit is dca770d22327ff51591cdf19ac4f166cfd809d5c. The initial six artifacts therefore are preliminary and MUST NOT be used as a comparator baseline. The amended reporter records both source head SHA (CI_SOURCE_SHA) and tested SHA (CI_TESTED_SHA); the comparator requires both and prevents same-tested-SHA comparisons.
- Added a dedicated same-run report-validation job: download the six report artifacts, verify exact suite/runtime pairing, consistent run/job/ref/source/tested SHAs, final counts and cross-runtime overlap; upload a compact validation summary. It does not turn failing unit tests into a passing result. This job is not present in run 52378646703; it awaits the next exact-head run.
- **Disposition:** PR #414 remains OPEN / NOT MERGE-READY until the amended exact-head run completes, all six new-schema reports validate, the report-validation job succeeds, and the changed tooling contract tests pass. Historical broad unit-test failures remain baseline debt at step level; no new/persistent classification is claimed from the preliminary capture. No full CI logs were fetched.


### PR #414 structured baseline comparison and runner semantics — 2026-12-28

- Exact PR run 52379938434 tested merge SHA `dfb858c0b6f10e13942c70c04ab7c6a162781154` from source head `4520948bba4acc3587de52bb4164ffee7bcf355a`. All six suite/runtime reports were present and passed the dedicated report-set validator; the validation summary records exact workflow/event/ref/job/source SHA/tested SHA and final counts.
- The six reports agree across Node 22.23.4, 24.24.0 and 26.15.0: Local Admin 195 tests / 51 failed / 142 passed / 2 skipped; Event Core 941 tests / 79 failed / 862 passed. Failure identity intersection equals union for each suite (51 and 79 respectively); no runtime-only identities.
- Downloaded the six reports from the preceding same-PR event/ref run 52378646703 and compared exact identity sets against 52379938434, separately for every suite/runtime. All 51 Local Admin and all 79 Event Core failures persisted unchanged on each runtime; **0 new, 0 cleared** in all six pairs. This is now a valid exact suite/runtime historical baseline comparison, not a conclusion inferred from step names. The two runs tested different PR merge SHAs, with both source-head and tested SHA recorded in run 52379938434.
- Report-set validation job passed, and the reporter/comparator contract tests passed on Node 22.23.4. No full decoded Actions logs were fetched.
- **Runner/reporting correction:** run 52379938434 used direct Node test-runner invocations with the same test globs and concurrency as the package scripts (Local Admin default; Event Core `--test-concurrency=1`); its six reports and validation passed. The subsequent attempt to route reporter flags through `npm test -- ...` in run 52380553244 preserved the script's tests but did not produce any JSONL report artifacts; `upload-artifact` was configured `if-no-files-found: ignore`, so the dedicated validator correctly failed closed on the missing six-report set. Run 52380210271 was cancelled during a newer PR synchronization and is not acceptance evidence.
- The current workflow restores direct Node invocations with reporter flags placed before the file globs, exactly preserving each package's original test discovery and concurrency settings. The validation job also gates later steps on successful checkout/setup so a cancelled workflow cannot turn skipped setup into a misleading validation failure. These changes are on branch head `8ab72e91d11b012d255c2566436256645461740c`; the next exact-head Actions run must prove six reports, successful validator and changed-tool contract tests before merge.
- **Disposition:** structured reporter, exact-run validator and identity comparator are implemented; report completeness and historical failure identity baseline are demonstrated. PR #414 remains OPEN / NOT MERGE-READY until run 52380210271 completes on the corrected npm-script invocation, the six reports and validation job pass, and the exact-head changed-tool tests pass. The 51/79 failures remain baseline debt; no application source change is included in this PR.



### PR #414 final exact-head validation and merge — 2026-12-28

- **Disposition supersedes the earlier pending statements above:** PR #414 is **MERGED** at `da12a9ae24cdce8521f44d95c292eeaeec21944a`. The exact PR head was `a3b504ad285d9b39de80e5315646800b9b8bc268`; workflow run `52381042092` tested merge candidate `052eb82130ee0fbc8c5c2cdf5552b9771f285499`. The branch was current with main at review time (0 behind, 6 commits ahead), and the reviewed delta was limited to the workflow, this Release Control, and three `scripts/ci/` files.
- All six required JSONL artifacts were uploaded and the dedicated **Validate structured CI failure reports** job passed. The validator recorded exact workflow/event/ref/job/source/tested SHAs, all six suite/runtime pairs, final counts and cross-runtime identity overlap. Local Admin: 195 tests / 51 failed / 142 passed / 2 skipped. Event Core server: 941 tests / 79 failed / 862 passed. Node 22.23.4, 24.24.0 and 26.15.0 had identical failure identity sets within each suite.
- Compared all six exact suite/runtime reports against preceding same-PR event/ref workflow run `52379938434` (tested SHA `dfb858c0b6f10e13942c70c04ab7c6a162781154`). Each pair had identical failure identities: Local Admin 51/51 and Event Core 79/79; **0 new, 0 cleared** across all six pairs. The 51/79 failures are therefore verified persistent baseline debt for this workflow/ref, not new regressions introduced by PR #414.
- The reporter/comparator contract tests passed on Node 22.23.4. They were intentionally scoped to that one matrix runtime; on Node 24 and 26 the step was skipped by its matrix condition. Exact-head Event Core PostgreSQL 16 acceptance passed on Node 22.23.4, 24 and 26; full Event Core runtime-role PostgreSQL 16 acceptance and least-privilege acceptance passed; opaque-session PostgreSQL/unit checks and native Argon2id checks passed on all three runtimes.
- Local Admin PostgreSQL 16 acceptance failed on all three runtimes, matching the same failing step in baseline run `52379938434`. The broad Source Tree Local Admin and Event Core unit/contract steps also remained red on all runtimes, but their structured failed-test identities matched the baseline exactly. No full decoded Actions logs were fetched.
- **Scope/decision:** the PR adds compact failed-test identity reporting, strict report completeness validation and deterministic exact-metadata comparison without changing application runtime, schema, permissions, deployment or infrastructure. The merge does not mark the broad CI matrix green and does not waive the existing 51/79 failures. The new comparator can now be used only for future reports with matching workflow/event/ref/job/suite/runtime/Node-version metadata; historical runs without the new schema are not retroactively comparable.
- **Operational note:** the earlier attempted `npm test -- ...` reporter invocation produced no JSONL artifacts and correctly failed closed; the merged workflow uses direct `node --test` with the original package test globs/concurrency and reporter flags before the globs. The validation job also skips validation if checkout or setup-node did not succeed, preventing cancellation from becoming a misleading report-validation failure.


### Post-PR #414 mainline CI and PR #412 stale-branch revalidation — 2026-12-28

- Main at review: `c2387225b455b86523eb6c46b5b9c21d204b3ba1`. The post-merge push workflow `52382260576` tested merge commit `da12a9ae24cdce8521f44d95c292eeaeec21944a` and completed with overall **failure**. The structured failure-report validator passed; all six suite/runtime reports were present. Event Core PostgreSQL 16 acceptance passed on Node 22.23.4, 24 and 26; full Event Core runtime-role and least-privilege acceptance passed; opaque-session and native Argon2id checks passed. Local Admin PostgreSQL 16 acceptance failed on all three runtimes; Source Tree Local Admin and Event Core unit/contract steps failed on all three runtimes. This is a mainline confirmation that the report pipeline operates after merge, not a broad CI pass. Do not claim green CI.
- PR #412 revalidated against current main: still OPEN at head `012b44493e0e5d6c189eefa1cf8de3a65f181677`; compare is diverged, 17 commits ahead / 43 behind, six changed files. GitHub currently reports `mergeable=true`, but this is only a mechanical mergeability estimate; it does not resolve the owner-only audit actor/provenance decision or replace required acceptance. Exact-head checks remain failed for Source Tree unit/contract (Node 22/24/26), Local Admin PostgreSQL 16 (Node 22/24/26), Event Core PostgreSQL 16 (Node 22/24/26), and the focused acceptance workflow. Passing checks include canonical Event Core/contact/assignment proofs, full Event Core runtime-role acceptance, least-privilege acceptance, opaque-session tests and native Argon2id.
- No rebase, merge, rerun, source modification or database operation was performed on PR #412. Do not merge it. Before any future technical reconsideration, it needs an explicit ancestry reconciliation onto current main, a newly reviewed delta and fresh exact-head checks; separately, the owner must decide the audit actor/provenance contract. Do not invent a privileged bootstrap capability or infer approval from the first-admin bootstrap decision.
- **Next action:** continue the bounded, non-billable MVP-06 source/evidence review on current main. Preserve owner-only blockers for bootstrap audit provenance and sole-admin continuity/break-glass; preserve external infrastructure gates for independent backup/WAL/PITR, retention, monitoring/on-call, provider recovery, measured RPO/RTO, rehearsal and staging. No paid probe, deployment, production/shared DB access or provider provisioning is authorized. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


### MVP-06 credential and authentication error/log disclosure source review — 2026-12-28

- Revalidated current-main Event Core `server.mjs`, Local Admin `server.mjs`, `employee-credential-repository.mjs` and `employee-first-login-repository.mjs` at main `d0aef98bb4a98616deddcb1901760d9bd79596ad`.
- **Credential handling observed:** one-time tokens are generated from 32 random bytes, only SHA-256 digests are persisted, and raw tokens are returned only from the issuance operation. Temporary passwords are generated server-side and returned by the explicit provisioning/reissue result; permanent password material is hashed through the mandatory injected Argon2id function and explicit password policy. First-login challenges persist only token hashes and bind to credential version. No repository logging call was found in the reviewed credential lifecycle modules.
- **Process logging observed:** Event Core logs startup metadata and fixed generic rate-limit-cleanup/shutdown messages; Local Admin logs startup mode only. No raw password, temporary password, challenge/session token, cookie, authorization header, or request body is interpolated into those process log statements. Event Core startup validation prints missing environment-variable names, not values.
- **HTTP error surface observed:** Local Admin maps 5xx errors to the fixed `internal_error` response and only returns `error.message` for non-5xx status errors; the inspected server does not log the exception object or request body. This source review did not establish that every downstream 4xx message is free of sensitive caller data; that requires a route/error-contract test matrix before any broader claim. Provider/host log retention and redaction remain UNKNOWN because no provider configuration or deployed runtime was accessed.
- **Disposition:** no new credential disclosure or sensitive process-log defect established in these four current-main modules. This is source-only evidence, not proof of deployed log configuration or external observability. No source/schema/config/test/workflow change, runtime execution, credential use, database access or provider operation occurred.
- **Next action:** continue the bounded MVP-06 non-billable review. Preserve external gates for provider log redaction/retention, independent audit export/retention, backup/WAL/PITR, monitoring/on-call, provider recovery, measured RPO/RTO, rehearsal and staging. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.



### PR #412 adversarial provenance review — caller-forgeable credential markers (2026-12-28)

**Finding: CONFIRMED DESIGN BYPASS IN THE PROPOSED TRUST CLASSIFIER; PR #412 MUST REMAIN BLOCKED.**

The exact PR #412 diff and its own runtime-role acceptance grant map were reviewed at head `012b44493e0e5d6c189eefa1cf8de3a65f181677`.

- The disposable runtime-role harness grants INSERT on `public.key_users(email, display_name, role, active)`, including `role`.
- It grants INSERT on `public.key_user_credentials(user_id, username, password_hash, provisioned_by, updated_by, idempotency_key, version, last_request_id)`.
- Migration 029's SECURITY DEFINER trigger classifies a credential INSERT as `system.bootstrap` when `NEW.provisioned_by = NEW.user_id`, `NEW.last_request_id LIKE 'owner-bootstrap:%'`, and the referenced user has `role='admin'`. The activation branch similarly trusts caller-writable `provisioned_by`, `updated_by`, request-id prefix and password transition.
- Therefore a holder of the runtime database credential can bypass the owner-operated CLI and directly create an admin row plus credential row carrying those values. The trigger then writes a `system.bootstrap` audit event with `actor_id=NULL`, despite no trusted bootstrap invocation. This is not prevented by revoking direct INSERT of `actor_type` on `key_audit_events`.
- The new negative probe tests only a direct forged INSERT into `key_audit_events`; it does not attempt forged `key_users` + `key_user_credentials` writes under the runtime identity. The positive concurrent CLI test proves advisory-lock serialization among CLI invocations, not provenance against direct runtime SQL.

**Required disposition:** do not merge PR #412. The trigger's caller-controlled marker heuristic is not a trusted provenance boundary. Any correction must make the provenance capability unavailable to the runtime role (for example, a separately authorized owner-bootstrap-only path or a database-enforced capability whose creation/use is outside runtime grants); do not select or implement a privileged role/procedure, secret, bypass, or permission model without the owner's explicit decision. Add a negative acceptance case that attempts the forged credential-row sequence under the exact runtime role and proves it cannot create a `system.bootstrap` audit event.

This finding is based on static review of the PR diff and the exact harness grant map; the forged sequence was not executed against PostgreSQL. Existing exact-head PostgreSQL acceptance failures remain independently unresolved. No database, credentials, migrations, staging or infrastructure were accessed.

**Next action:** retain PR #412 as blocked, record the owner-only provenance decision, and require a revised design plus exact-head disposable PostgreSQL 16 acceptance including the forged credential-row negative probe. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.



### MVP-06 CRM HTTP 4xx error disclosure review — 2026-12-28

- Reviewed current-main Event Core `crm-http.mjs`, Local Admin `server.mjs`, real-estate catalogue repository, and CRM repository error construction and response mapping.
- Event Core CRM catch-all explicitly maps unknown/internal failures to `503 crm_temporarily_unavailable` and comments that SQL messages, connection details and resource existence must not leak. Authentication and authorization failures map to fixed codes. CRM validation responses that expose `error.message` are restricted to repository-generated fixed validation tokens (for example status/lifecycle conflict codes); arbitrary request values are not interpolated into those messages in the reviewed paths.
- Catalogue repository constructs 422/409 errors from fixed internal code strings; the HTTP layer returns those codes, not submitted field values or SQL diagnostics. The reviewed Local Admin BFF 5xx path returns fixed `internal_error`; non-5xx `error.message` is forwarded, so its safety depends on route/repository errors remaining fixed and non-sensitive. No evidence of caller-supplied values, SQL text, connection details, secrets or raw request bodies entering the reviewed 4xx messages was found.
- Frontend CRM surfaces display API error codes/messages through textContent or text nodes in the reviewed paths; no HTML interpretation was identified in this targeted pass. This was not an exhaustive audit of every UI sink or every repository error constructor.
- **Disposition:** no confirmed new 4xx error disclosure defect in the reviewed paths. Keep the scope-limited qualification: full route/error matrix, all downstream repositories, and deployed provider log/error handling remain unverified. No source, test, workflow, schema or runtime changes; no tests, database or deployment executed.
- **Next action:** continue bounded MVP-06 source/evidence review on current main. Preserve unresolved owner decisions for bootstrap audit provenance and sole-admin continuity/break-glass, and external infrastructure gates for backup/WAL/PITR, retention, monitoring/on-call, provider recovery, measured RPO/RTO, rehearsal and staging. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.



### MVP-06 sole-admin continuity — current-main deactivation transaction review — 2026-12-28

**Finding: CONFIRMED ADMIN LOCKOUT PATH; OWNER POLICY REQUIRED BEFORE PILOT.**

Current-main source was reviewed in `employee-deactivation-http.mjs`, `employee-credential-repository.mjs`, `employee-credential-authorization.mjs`, `authz.mjs`, Event Core `server.mjs`, and Local Admin BFF route allowlist.

- The mounted `POST /api/auth/employees/{employeeId}/deactivate` route requires an active admin principal, exact mutation integrity, the `auth.employee.deactivate` named action, and rate-limit approval. The named action is admin-only.
- The repository locks actor and target rows in one transaction, but the reviewed `deactivateEmployee()` path does not reject `actorId === userId`, does not count or preserve a last active admin, and does not require a second active admin before deactivation. It disables the target, revokes that user's sessions, outstanding activation/reset tokens and first-login challenges, and appends the deactivation audit event.
- The ordinary employee provisioning and temporary-password reissue path is restricted to `role='agent'`; no ordinary admin-provisioning or admin-promotion HTTP/BFF workflow was found in the reviewed active wiring.
- Consequently, an active administrator can currently submit their own account ID to the deactivation endpoint; source permits deactivating the sole active administrator. If that happens, the normal authenticated admin control path can be lost. This is a source-level reachable path; no live account or database was accessed and no request was executed.
- Separate `revokeAllSessions()` support exists as a session-store repository primitive with an injected fail-closed authorization policy, but it is not exposed as an independent HTTP/BFF/UI admin action in the current auth runtime. This does not mitigate the deactivation path; deactivation itself performs target-wide session revocation.

**Owner decision required (not implemented):**
1. Whether self-deactivation must be denied.
2. Whether deactivation of the last active administrator must be denied and how to define/count active administrators under concurrency.
3. How a second administrator is established before pilot, given current agent-only provisioning.
4. Whether and how a separately audited break-glass recovery process may restore admin access; no privileged direct-SQL or out-of-band promotion is authorized by this review.

Recommended safe baseline for owner consideration: deny self-deactivation and last-active-admin deactivation transactionally; establish a second administrator through a separately approved and audited path before pilot; define a distinct owner-operated recovery procedure. These are recommendations only, not owner-approved policy and not implemented.

**Disposition:** `PILOT BLOCKER / OWNER POLICY REQUIRED`. Do not treat the current deactivation endpoint as sufficient admin continuity. No source, schema, permission, test, workflow, runtime or infrastructure changes; no database or account access. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

**Next action:** retain this owner-policy gate; continue bounded non-billable review of the audit ledger's append-only controls, event producer coverage, retention/export boundaries and effective runtime database privilege evidence. Do not select or implement an admin recovery/privilege model without explicit owner approval.



### MVP-06 audit-ledger append-only and runtime-role boundary review — 2026-12-28

- Re-read current-main `server/sql/006_audit_append_only.sql`, the runtime-role PostgreSQL 16 acceptance harness, the migration-runner acceptance harness references, and the current-main audit hardening report.
- Migration 006 creates row-level BEFORE UPDATE/DELETE and statement-level BEFORE TRUNCATE triggers on `key_audit_events`. The trigger function raises SQLSTATE `55000`. Its own SQL comments explicitly limit the guarantee: a table owner/superuser can alter or disable the guard.
- The disposable runtime-role harness grants column-level INSERT on audit event fields needed by application repositories and USAGE on the audit sequence, but no table-level UPDATE/DELETE/TRUNCATE on the audit table. Its ACL inspection rejects unexpected table-level privileges; it explicitly probes TRUNCATE denial, sequence setval denial, role escalation and schema creation. It does not by itself establish the privileges of any deployed runtime credential.
- The migration-runner acceptance source includes negative privilege checks for audit UPDATE and TRUNCATE. The migration 006 SQL is static source evidence; the older hardening report's PostgreSQL acceptance status is historical and must not be used as current runtime evidence. Reused CI acceptance applies only to its disposable PostgreSQL 16 harness and exact tested workflow/SHA.
- **Integrity boundary:** append-only triggers plus restricted test-role ACLs protect against ordinary application-role row mutation in the tested harness. They do not prove absolute immutability, independent tamper evidence, authenticity of every INSERT, or protection after compromise of a table owner/superuser or runtime credential. The runtime role necessarily has audit INSERT capability; the special `system.bootstrap` actor provenance issue remains separately blocked in PR #412 and must not be conflated with row append-only enforcement.
- **Governance gaps remain:** no approved external audit sink/export, independent retention/rotation/deletion policy, alerting/monitoring for privileged schema/role changes, or verified restore of the audit ledger. No deployed database role membership, object ownership, inherited/default privileges or effective grants were inspected.
- **Disposition:** `APPEND_ONLY SOURCE GUARD PRESENT / DISPOSABLE ROLE ACL EVIDENCE PRESENT / DEPLOYED PRIVILEGE AND AUDIT GOVERNANCE UNKNOWN`. No new source defect established by this bounded review. No source, schema, role, grant, test, workflow, runtime or infrastructure change; no database or deployment accessed.
- **Next action:** retain the owner-only sole-admin continuity and bootstrap-provenance gates; continue with a source-level audit producer/actor attribution and payload-minimization review. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.



### MVP-06 audit producer payload minimization — current-main source trace — 2026-12-28

**Finding: AUDIT/REPLAY STORES RETAIN FREE TEXT AND CONTACT DATA; RETENTION/ACCESS POLICY IS NOT CLOSED.**

Current-main source review covered `crm-record-command-repository.mjs`, `real-estate-catalog-repository.mjs`, `crm-repository.mjs`, `lead-assignment-repository.mjs` and `contact-identity-review-repository.mjs`.

- `crm-repository.mjs` deliberately keeps interaction notes, task title and task description out of its interaction/task audit payloads; its comments and existing acceptance assertions support this minimization for that path.
- A separate manager-only `crm-record-command-repository.mjs::updateTaskDetails()` writes the prior task `title` and `description` into `key_audit_events.before_state`. The updated event stores changed-field names, not the new values. This means free-text task content can remain in the append-only audit ledger even though the agent-facing task projection suppresses `task.title` under TASK-FIELD-01. Do not equate projection minimization with deletion/minimization of historical audit content.
- The same repository's `updateContactDetails()` writes the prior contact name, phone and email values into audit `before_state`.
- `real-estate-catalog-repository.mjs` writes full developer/project/property `before` and `after` row objects to both `key_audit_events` and `key_property_history` for updates. Developer rows include phone, email and description. It also stores the full returned catalogue item in `key_catalog_commands.response_snapshot` for idempotent replay; developer snapshots therefore include the same business contact fields.
- The first-slice CRM interaction/task path has explicit allowlisting/minimization, but these adjacent manager/catalogue command paths have broader retained payloads. The review did not find an active audit export/read route that would make these rows broadly visible; absence of a read route does not settle retention, legal basis, internal access, backup copies or eventual export policy.
- **Disposition:** confirmed stored-data minimization/retention gap, not a confirmed cross-role read exposure. No claim that current agent views can read these audit/history/snapshot values. Existing FIELD-05 shared business-contact scope does not itself approve indefinite replication into audit, property history and command replay stores. TASK-FIELD-01 projection restrictions remain unchanged.
- **Owner/policy gate:** define which fields may be retained in audit/history/replay, access roles and purpose, retention duration, deletion/expiry or anonymization approach compatible with append-only evidence, and backup/restore treatment. Do not silently redact existing historical records or change audit payload contracts without the required owner/privacy decision.
- No source, schema, permission, test, workflow, runtime or infrastructure changes; no records or database were accessed. This is a source-only trace of write payload construction.
- **Next action:** retain as MVP-06 privacy/retention gate; reconcile with the native field classification and audit access/retention decisions before exposing any audit export or broad history UI. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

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

### Repository stabilization — mandatory prerequisite before Gate 0

**Status:** `ACTIVE / PARTIAL`. This is repository hygiene and evidence reconciliation, not a new product roadmap.

**Verified source snapshot**
- Tracked files: 911; `docs/`: 242; canonical `candidate/`: 561; Event Core: 467; Local Admin: 74.
- Event Core: 130 server source modules, 147 test files, 102 SQL files; active manifest contains 001–025.
- Branch refs: 229.
- PR records: 194 total — 15 open (all Draft), 133 merged, 46 closed without merge.

**Completed**
- Closed 10 explicitly superseded PRs after preserving their unique changes in surviving candidates: #185, #191, #193, #194, #195, #197, #198, #199, #200 and #203.
- Consolidated Buyer Matching follow-ups #191, #193, #194 and #195 into #192. PR #192 base is current main `bc3a40db8b4572a26bc199c6ab3586837301e5d8`; current head `3cf3d645c3740c1e82610371075d03fb690b0284`, 5 commits ahead / 0 behind, 8 changed files. Source/tests are authored, not run. PR #178 remains the merged Buyer Matching implementation; do not reimplement it.
- Carried the developer-owned inventory boundary correction and attachment-first AP-01 sequence into #204. Current head `87506b71938c937755855afff6ecc8d790c0f8f4`; 61 commits ahead / 0 behind its #202 base. The final candidate keeps active manifest 001–025 and AP-01 migrations 028/029/030/032/033/035 deferred.
- PR #188 is the single repository-cleanup candidate. It aligns README, AGENTS, docs index, Working Agreement, implementation catalog, source manifest and cleanup/branch inventories with this Release Control.
- PR #188 removes four exact-blob duplicates: duplicate ZIP, root object-capability registry copy, deferred migration 024 copy and deferred migration 062 copy. Canonical copies remain. These removals are candidate-only until #188 is reviewed and merged.
- The PR #188 candidate tree has 913 tracked files: 248 docs, 559 candidate, 465 Event Core, 74 Local Admin, 100 Event Core SQL, 29 archive and 13 ZIP files. This is distinct from the 911-file main source snapshot.
- `docs/DEVELOPMENT_CONTROL.md` is absent from current `main` and the #188 candidate; it was not a deletion in this PR. Release Control remains the sole active control.
- PR #189/#190 are supporting documentation descendants, not alternative controls. #189 head `679d9ee8c1aac5a7fe83eddeded904482714a39f` is 15 ahead / 7 behind the current #188 branch and remains mergeable clean; it must be refreshed after #188 is accepted. #190 head `ced70df97054dabf70219ecfe3280332a46e073d` is 12 ahead / 0 behind #189 and mergeable clean. Both remain Draft; their architecture/Gate A content is reference-only and subordinate to Release Control.
- All 15 open PRs have an explicit disposition and dependency in the cleanup inventory. #196 is a distinct event-level feedback candidate and remains blocked by an unresolved base conflict.

**Remaining**
1. PR #188 is a 16-path cleanup package at head `b6fffdcb265706498e7a09af10c0efe046ccd42a`: 72 commits ahead / 0 behind current main `bc3a40db8b4572a26bc199c6ab3586837301e5d8`. Its current diff is six supporting documents added, six control/entrypoint documents modified and four exact duplicate paths removed. The branch includes current main; no rebase is needed.
2. Keep #188 Draft/unmerged until owner review. Technical review is complete; merge only after the owner explicitly approves the four duplicate removals and documentation alignment.
3. PR #189 head `679d9ee8c1aac5a7fe83eddeded904482714a39f` is 15 ahead / 7 behind #188 and mergeable clean. PR #190 head `ced70df97054dabf70219ecfe3280332a46e073d` is 12 ahead / 0 behind #189 and mergeable clean. Both remain Draft, supporting evidence only; refresh #189 after #188 is accepted.
4. PR #192 is refreshed against current main: head `7a97a47cf0f2bd95205fcae2996f0a4ccf3717e4`, 4 commits ahead / 0 behind, 8 files. Keep Draft; tests and disposable PostgreSQL acceptance remain NOT RUN.
5. PR #196 remains `DIRTY`: head `22bb434f40483f7e3779d371de961d10d7413e92`, base #187 head `0a3f16b7266a18d26210c417904f5f60a8b25c63`, 12 commits ahead / 42 behind, merge base `5f0a11e7982396900639e705b3b7581c93ce03bf`. A static patch reconciliation attempt stopped without writing changes because of overlapping edits in `crm-calendar-event-repository.mjs`, `crm-repository.mjs`, Local Admin `public/app.js`, `KEY_OS_SHOWING_FEEDBACK_AND_NEXT_ACTION_CONTRACT` and `BUYER_FLOW_CALENDAR_INTEGRATION_STATIC_REVIEW`. Its distinct event-level behavior and `calendar-ui-contract.test.mjs` remain preserved; do not force-push or close it.
6. PRs #180–#187 and #201–#204 remain a dependent calendar/showing/attachment stack. #204 is the final AP-01 candidate and keeps all AP-01 migrations deferred; do not merge intermediate migration states independently.
7. Branch refs have not been deleted. The available GitHub connection has no branch-delete operation; 124 merged-PR-head refs are only technical deletion candidates pending exact live-SHA review, a supported deletion path and owner authorization.

**Repository stabilization exit criteria**
1. Every open PR has one explicit disposition, dependency and live base/head relationship; superseded PRs are closed and no duplicate candidate remains open.
2. README, AGENTS, docs index, Working Agreement, implementation catalog and source manifest all point to this Release Control and the same source baseline.
3. Cleanup and branch inventories reflect all 229 refs and 194 PR records; every retained unmerged branch has a reason.
4. Four exact duplicate removals are present only in the reviewed cleanup candidate; canonical source, nonduplicate archives, tests, spikes and workflows are preserved.
5. No tests, CI, database, migration, runtime or browser acceptance is claimed unless executed on the exact candidate SHA.

Gate 0 remains frozen until repository stabilization is accepted. After that, resume RC-0.3; do not restart a full repository audit.

### Gate 0

| Item | Status | Current truth / exit condition |
|---|---|---|
| RC-0.1 — source baseline | `RECORDED / REFRESH ON TRIGGER` | Historical baseline and source reconciliation are recorded. Do not repeat a repository-wide audit. Reopen only for a concrete main-source change, contradiction or failed acceptance. |
| RC-0.2 — evidence register | `PARTIAL / MAINTENANCE REQUIRED` | Supporting evidence exists in the authorization inventory and specialist artifacts. It is not yet a concise, fully reconciled row-level release register. Keep evidence linked to exact source refs and do not recreate completed audits. |
| **RC-0.3 — route, role and action contract** | **`BLOCKED BY REPOSITORY STABILIZATION`** | Authorization matrix and multiple UI → BFF → Event Core traces exist. Full canonical route/caller/role/record/field/action reconciliation is not closed. See §4. |
| RC-0.4 — owner/product decisions | `BLOCKED BY RC-0.3` | Reconcile existing owner decisions into one canonical decision state. Do not ask the owner to decide something already explicitly decided. |
| RC-0.5 — migration and runtime inventories | `NOT STARTED AS A GATE EXIT` | Read-only inventories only, after RC-0.3/0.4. No runner implementation or migration activation. |

**Gate 0 is not complete. RC-0.3 is paused until repository stabilization is accepted. No new feature development is authorized before Gate 0 exit.**

### Product and acceptance truth

- PR #178 Buyer Matching is merged. Do not reimplement it as a separate feature. Its remaining gaps are acceptance/evidence, not a duplicate implementation.
- PR #187 is open, Draft and unmerged. Its showing-feedback changes are parked, source-only and untested. They are not release acceptance or permission to continue that feature.
- PR #204 is open, Draft and unmerged. Migration preparation is parked; it does not authorize activation of deferred migrations.
- Other open Draft PRs are candidates, not accepted capabilities. No PR is considered delivered until its exact change is merged into `main` and its acceptance boundary is recorded.
- Test sources that were not executed remain `AUTHORED_NOT_RUN`. No test, runtime, browser, PostgreSQL, migration, deployment or CI pass may be inferred from source inspection.
- Current CRM protected surface remains unavailable for operational use pending the release/security gates. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 3. Single ordered backlog

Only the first open item is active. Later items are not parallel work queues.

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
- This file's archived pre-consolidation history — dated findings and corrections; historical findings must be checked against later superseding entries before reuse.
- Existing source and tests on `main`, plus clearly labelled unmerged PR diffs only where relevant.

### Remaining output

1. A canonical index of every in-scope Local Admin UI callsite and its BFF route.
2. For each route: method, query/body contract, Event Core handler, named action or read policy, repository scope, field projection and role-specific result.
3. Positive and negative cases: wrong role, wrong record/parent, wrong owner/assignee, unsupported action, forbidden field and invalid state.
4. Explicit reconciliation of BFF allowlists against Event Core validators and UI controls. A visible UI control is not permission; BFF blocking is not proof of complete product wiring.
5. Each row labelled with exact source path/ref and evidence status. Distinguish source-confirmed, authored-not-run and runtime-accepted.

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

**Immediate next action:** obtain owner review/approval for the completed PR #188 cleanup package. Do not merge by inference. After approval and merge, refresh #189/#190 against their current bases; keep feature work and RC-0.3 frozen until repository stabilization exit criteria are accepted.

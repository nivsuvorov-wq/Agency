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

**Current branch:** `main`  
**Main source-inventory baseline:** `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc` (later main commits in this stabilization pass are Release Control/documentation-only).  
**Main snapshot before this control refresh:** `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc`  
**Current cleanup candidate:** PR #188, branch `chore/repository-cleanup-governance-2026-12-14` (head is tracked in live PR metadata).

### Repository stabilization — mandatory prerequisite before Gate 0

**Status:** `ACTIVE / PARTIAL`. This is repository hygiene and evidence reconciliation, not a new product roadmap.

Verified source-inventory baseline:
- `main` at `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc`: 911 tracked blobs; 242 docs; canonical candidate tree 561; Event Core 467; Local Admin 74.
- Tracked files: 911; `docs/`: 242; canonical candidate tree: 561; Event Core: 467; Local Admin: 74.
- Branch refs: 229.
- Pull requests: 194 total — 15 open (all Draft), 133 merged, 46 closed without merge.

Completed reconciliation actions:
- Closed 10 PRs whose changes were explicitly superseded and preserved in a surviving candidate: #185, #191, #193, #194, #195, #197, #198, #199, #200 and #203.
- Consolidated Buyer Matching follow-ups #191–#195 into PR #192. Current head: `63bf9a0b07aba356d937ba1e5a439efe5de625f4`. The consolidated source/tests are authored, not run.
- Carried the developer-owned inventory boundary correction from #197 into PR #204. Its current source no longer updates `key_properties`, `key_property_history` or property lifecycle audit records. Current #204 head: `87506b71938c937755855afff6ecc8d790c0f8f4`.
- Carried the current AP-01 migration sequence reconciliation from #198 into #204. Active manifest remains 001–025; 028/029/030/032/033/035 remain deferred and unregistered.
- Confirmed four exact duplicate paths proposed for removal by cleanup PR #188: duplicate ZIP, duplicate root object-capability registry source, duplicate deferred migration 024 and duplicate deferred migration 062. They are identical by Git blob SHA to retained canonical files. The removals are still on the cleanup PR branch, not in `main`.

Completed reconciliation actions:
- Closed 10 explicitly superseded PRs after preserving their unique changes in surviving candidates: #185, #191, #193, #194, #195, #197, #198, #199, #200 and #203.
- Consolidated Buyer Matching follow-ups #191–#195 into PR #192 (head `63bf9a0b07aba356d937ba1e5a439efe5de625f4`); source/tests authored, not run.
- Carried the developer-owned inventory boundary correction and attachment-first AP-01 sequence into PR #204 (head `87506b71938c937755855afff6ecc8d790c0f8f4`); active manifest 001–025 remains unchanged and AP-01 candidates remain deferred.
- PR #188 is refreshed onto current main and remains OPEN / DRAFT / UNMERGED. Base: `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc`; current head: `ab01e09ead2f058f6ce815f033f77d773c468797`. GitHub currently reports mergeable=true and mergeable_state=unstable; this is not a CI or acceptance pass.
- PR #188 removes the competing `docs/DEVELOPMENT_CONTROL.md`, aligns README/AGENTS/docs index/Working Agreement, refreshes the implementation catalog and source manifest, and adds current cleanup/branch inventories.
- PR #188 proposes four exact-blob duplicate removals. Retained canonical paths and exact blob SHAs are recorded in the cleanup inventory. These deletions are still candidate-only, not in main.
- The candidate tree is 913 tracked blobs (248 docs, 559 candidate, 465 Event Core, 74 Local Admin, 29 archive, 36 spikes, 12 internal release artifacts, 100 Event Core SQL files). Main remains 911 tracked blobs (242 docs, 561 candidate, 467 Event Core, 74 Local Admin, 30 archive, 36 spikes, 12 internal release artifacts, 102 Event Core SQL files).
- PR inventory is reconciled: 194 PRs total, 15 open (all Draft), 133 merged, 46 closed without merge. Branch inventory: 229 refs. The 16 added refs since the prior 213-ref snapshot are all associated with PR heads; no new unassociated branch appeared.
- PR #189/#190 are retained as subordinate documentation evidence, not separate controls. PR #196 remains a distinct event-level feedback/next-task candidate and is DIRTY (12 commits ahead / 42 behind #187); preserve it for later reconciliation.
- Branch refs were not deleted. The available GitHub connection does not expose a branch-delete operation. Closed PRs do not imply branch deletion.

Remaining stabilization work:
- Review PR #188 as one coherent repository-cleanup candidate: confirm the four exact duplicate removals, entrypoint hierarchy, source inventory and PR/branch dispositions. No merge has been performed.
- Validate every retained open PR's dependency/base/head relationship against current live PR metadata before stabilization exit; refresh the inventory if any PR changes.
- Keep branch refs preserved until a supported deletion operation exists and the owner authorizes exact refs.
- Do not run tests/Actions as part of this documentation cleanup. Record all application acceptance as NOT_RUN/AUTHORED_NOT_RUN.

Repository stabilization exit criteria:
1. Every open PR has one explicit disposition and dependency in the cleanup inventory; current base/head SHAs are checked live before action. Ten explicitly superseded PRs are closed; no duplicate candidate remains open.
2. README, AGENTS, docs index, implementation catalog and source manifest point to this Release Control; source counts are separately pinned to `main` and the cleanup candidate.
3. Cleanup/branch inventories reflect all 229 refs and all 194 PR records; every retained unmerged branch has a reason and current relationship.
4. Four confirmed duplicate paths are removed only in the reviewed cleanup candidate; archives, tests, spikes, workflows and canonical `candidate/` source remain. Pending owner review and merge.
5. No tests, CI, database, migration or runtime acceptance is claimed unless actually executed on the exact candidate SHA.

Gate 0 work remains frozen until these criteria are met. After stabilization, resume RC-0.3; do not restart a full repository audit.

### Gate 0

| Item | Status | Current truth / exit condition |
|---|---|---|
| RC-0.1 — source baseline | `RECORDED / REFRESH ON TRIGGER` | Historical baseline and source reconciliation are recorded. Do not repeat a repository-wide audit. Reopen only for a concrete main-source change, contradiction or failed acceptance. |
| RC-0.2 — evidence register | `PARTIAL / MAINTENANCE REQUIRED` | Supporting evidence exists in the authorization inventory and specialist artifacts. It is not yet a concise, fully reconciled row-level release register. Keep evidence linked to exact source refs and do not recreate completed audits. |
| **RC-0.3 — route, role and action contract** | **`ACTIVE / PARTIAL`** | Authorization matrix and multiple UI → BFF → Event Core traces exist. Full canonical route/caller/role/record/field/action reconciliation is not closed. See §4. |
| RC-0.4 — owner/product decisions | `BLOCKED BY RC-0.3` | Reconcile existing owner decisions into one canonical decision state. Do not ask the owner to decide something already explicitly decided. |
| RC-0.5 — migration and runtime inventories | `NOT STARTED AS A GATE EXIT` | Read-only inventories only, after RC-0.3/0.4. No runner implementation or migration activation. |

**Gate 0 is not complete. No new feature development is authorized before Gate 0 exit.**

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

**Immediate next action:** finish the single coherent review of PR #188 against the criteria above. Do not merge it without owner approval. Do not start feature work or RC-0.3 until repository stabilization is accepted.

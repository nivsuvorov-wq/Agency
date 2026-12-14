# KEY OS Release Control — historical snapshot (2026-12-14)

> NON-AUTHORITATIVE ARCHIVE. This file preserves the pre-consolidation Release Control verbatim for traceability. It is not a backlog, not a source of task order, and must not be used to select work. The sole active control is `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md`.

---

# KEY OS — first-agency release control

**Date:** 2026-12-12  
**Repository:** `nivsuvorov-wq/Agency`  
**Historical branch at document creation:** `feature/key-os-phase2-won-milestone-ui` (not a current active-branch declaration).  
**Branch HEAD at creation:** `3f6c9fb0eded7228942010150c4ce58ee62fa149`  
**Product status:** `INTERNAL_ONLY / NOT_RELEASE_READY`  
**Control status:** initial consolidated release plan; static evidence only.

## 0. Operating checkpoint — 2026-12-14 (controlling instructions)

**This section takes precedence over stale branch labels, dated appendices, individual PR descriptions and conversational task suggestions below.** It does not replace the detailed capability register or domain contracts.

### Authority and product objective
- This file is the single ordered release backlog and execution control for the first operational KEY OS release. Do not create another master roadmap, parallel readiness tracker or competing task sequence.
- Product objective: one integrated agency workflow from first buyer inquiry through qualification, shortlist, showing, developer-confirmed booking, signed contract and reconciled management/finance visibility.
- Current implementation truth is the exact source on `main` plus explicitly identified, unmerged candidate diffs. A draft PR is not an accepted capability. The `main` source HEAD immediately before this control update was `f725d9b932b00126ba36fc9d2db1870830186aaf`; this checkpoint was committed to `main` as `5c6caf0d78c4f21a2d6bd73c3e77c00a4bee7a42`.
- Product status remains `INTERNAL_ONLY / NOT_RELEASE_READY`. Source presence, static inspection, authored tests and mergeability are not runtime acceptance.

### Current gate and approved order
- `RC-0.1`: historical source/PR reconciliation — recorded as completed; refresh only when a concrete source mismatch is found.
- `RC-0.2`: evidence register — created; keep it synchronized with confirmed changes, do not repeat a repository-wide audit by default.
- **`RC-0.3`: ACTIVE PRIORITY.** Complete the route × role × record × field × action/read-policy matrix and exact Local Admin UI → BFF → Event Core route/method/query/payload map, including positive and negative scope cases.
- `RC-0.4`: close owner/product decisions only after the RC-0.3 evidence is coherent.
- `RC-0.5`: then finish read-only migration dependency and runtime/deployment topology inventories. Do not implement a migration runner or activate deferred migrations as a shortcut.
- Gate 0 must exit before new feature development is authorized. The next implementation phase is not selected by whichever PR was most recently discussed.

### Work freeze and anti-duplication rules
1. Until Gate 0 exits, do not start new product features, add adjacent enhancements, create speculative infrastructure, or open another PR just to continue activity.
2. Do not repeat a completed audit. Re-open a finding only when a specific current-source diff, failing acceptance, owner decision or contradictory evidence triggers it.
3. Before touching a capability, check this control, the current `main` source, the evidence register and all existing open PRs for the same behavior. Reuse the existing canonical implementation; no second source of truth.
4. An existing draft PR is parked work, not permission to continue that feature. No merge, branch deletion, PR closure or migration activation without an explicit disposition decision.
5. A test file is `AUTHORED_NOT_RUN` until executed. GitHub Actions are unavailable for the current work window: do not dispatch them, do not claim tests passed, and do not create commits solely to provoke CI. A substantive approved source change may still trigger push workflows; report that honestly.
6. No runtime, PostgreSQL, browser or production acceptance may be claimed unless it was actually run on the exact candidate SHA in an approved isolated environment.
7. Every work session begins by naming the single RC item, the exact output and its boundary. It ends by updating this document with evidence and exact SHA. If the proposed work does not advance the active RC item, do not do it.

### PR parking state at this checkpoint
- PR `#178` Buyer Matching was merged to `main` on 2026-12-14. Buyer Matching is therefore not to be reimplemented as a separate feature; remaining work is only the explicitly recorded acceptance/evidence gap.
- Open draft PRs `#180–#204` are not merged product capabilities and are not individually authorized work queues. Reconcile each against RC-0.3 and the existing capability register before any further action.
- PR `#187` is an unmerged showing-feedback stack. Its latest branch head at this checkpoint is `0a3f16b7266a18d26210c417904f5f60a8b25c63`. Recent manager-view/follow-up additions on that branch are source-only, untested and must be parked; do not continue adding showing features or treat them as release acceptance.
- PR `#204` is an unmerged AP-01 migration-preparation draft at `4716c39100bf94d96e2540f46dc1b2d2cad0c0bf`. Deferred migration ordering remains a release dependency, not authorization to activate migrations.
- Superseded PRs remain non-authoritative. Do not revive or merge them merely because their code or tests exist. Resolve duplicate stacks only after the RC-0.3 evidence map establishes which exact source is canonical.

### Required execution format
For each approved work item, record only:
- RC item and narrowly scoped gap;
- canonical source path(s) and before/after SHA;
- exact behavior changed or evidence added;
- checks actually executed and exact SHA, or `NOT_RUN`;
- remaining dependency and the next item from this control.

**Immediate next action:** continue RC-0.3 evidence reconciliation only. No new showing, task-overdue, finance, analytics, calendar or other feature work until Gate 0 exit and an owner-approved next phase.

---

## 1. Purpose and authority

This document is the execution control for delivering the first operational KEY OS release to one real-estate agency. It replaces scattered task sequencing, not the detailed domain contracts or source audits.

Authority:
1. Current source on the active branch is the implementation truth.
2. This document is the single ordered release backlog and capability status index.
3. [Master readiness control](../architecture/KEY_OS_MASTER_READINESS_AND_IMPLEMENTATION_CONTROL_2026-12-12.md) remains the detailed readiness diagnosis.
4. [Current implementation baseline](../architecture/KEY_OS_CURRENT_IMPLEMENTATION_BASELINE_2026-12-11.md) remains the source map, but its source snapshot predates several later changes; always refresh paths and SHAs before editing.
5. [Repository-wide audit/register](../audits/KEY_OS_REPOSITORY_WIDE_AUDIT_AND_IMPLEMENTATION_REGISTER_2026-12-11.md), [route × role × UI matrix](../audits/KEY_OS_ROUTE_ROLE_UI_WIRING_MATRIX_2026-12-11.md), and specialist contracts remain evidence sources for their domains.
6. [Donor implementation roadmap](../architecture/KEY_OS_DONOR_IMPLEMENTATION_MASTER_ROADMAP_2026-12-12.md) remains the architecture/donor strategy, but this release control supersedes stale work-package sequencing where it conflicts with approved owner decisions.

Do not create a second product, second CRM core, second task/calendar/finance/event/attachment system, or rewrite existing capabilities merely because acceptance is missing.

## 2. Product target: what must work

The first release is a single-agency internal operating system, not a multi-tenant SaaS.

A user-visible capability is release-ready only when its required path is connected:
`Local Admin UI → BFF → Event Core HTTP → action/record authorization → repository/domain transaction → PostgreSQL schema → audit/outbox/read projection`.

Required daily journey:
1. Employee signs in and enters the correct role-scoped workspace.
2. A buyer lead/contact is created or received, qualified, assigned and owned by an agent.
3. Agent records requirements and financial context, with explicit distinction between buyer-confirmed, unknown and inferred data.
4. Catalog contains canonical developer → project → building/section → apartment/unit records and source/update information.
5. Matching Engine returns explainable candidates; agent presents and manages a shortlist without losing prior decisions or hiding stale items.
6. Agent selects one or more concrete apartments for a showing, including alternatives across multiple ЖК; records attendance and buyer reaction overall and per apartment; creates follow-up work.
7. Developer independently confirms availability and reservation. KEY OS records the confirmed evidence and agency-side progress; it does not reserve, lock or block inventory.
8. Deal tracks booking evidence, developer handoff, document milestones and signed-contract commercial `won`; later registration/completion are distinct milestones.
9. Manager sees accurate pipeline, agent workload, sales outcomes and reconciled finance.

### Explicit domain rules — do not regress

- One showing must contain at least one concrete apartment/property/lot. Project-only showings are not supported.
- Multiple apartments across multiple ЖК are supported and strongly encouraged as alternatives.
- A showing is not a reservation. Showing a project does not reserve its units; showing a particular apartment does not change availability.
- Developer owns availability and reservation confirmation. KEY OS stores source, confirmation time/evidence and agency follow-up; no inventory lock, reservation API or cached-availability scheduling gate.
- If availability changes after a showing is scheduled, preserve event/history and warn the agent; do not auto-cancel.
- Booking and signed contract are different milestones. Signed contract is commercial `won`; registration/completion occur later.
- Developer legal team owns legal preparation and registration. KEY OS tracks agency-side handoff, not legal approval.
- Twenty is the CRM/platform donor; Topnlab is the real-estate domain donor. Victory is an integration example, not proprietary Topnlab source. Inspect before adapting; do not copy AGPL source into the closed product.
- Avito, PBX, external email/calendar, generic imports, broad workflow automation and multi-tenant SaaS are outside first release unless explicitly reopened.

## 3. Readiness vocabulary

Use one or more labels per capability:
- `SOURCE_PRESENT`: relevant source exists.
- `STATICALLY_TRACED`: path was followed in source.
- `WIRED`: caller, API, authorization, repository and persistence are connected in source.
- `PARTIAL`: a useful slice exists but scope is incomplete.
- `POLICY_DECISION_REQUIRED`: do not implement until owner decides.
- `AUTHORED_NOT_RUN`: test/fixture exists but has not executed.
- `NOT_VERIFIED`: runtime behavior not demonstrated.
- `RUNTIME_ACCEPTED`: exact release commit passed the approved acceptance.
- `DEFERRED` / `NOT_REQUIRED`: excluded from this release.

Never call a feature complete because a source file, route, migration, test or UI control exists.

## 4. Consolidated capability register

This is a release-level register, not a claim that each feature is accepted. Refresh source paths and commit evidence before each implementation ticket.

| Capability | Current evidence-bounded status | Release gap / exit condition |
|---|---|---|
| Employee authentication, session, MFA | SOURCE_PRESENT / WIRED in Event Core composition; NOT_VERIFIED | Accept login, MFA, cookie/CSRF/Origin, expiry, logout/revocation, refresh/bootstrap, recovery, rate limits and secrets. Baseline audit identified missing logout route and safe refresh/bootstrap. |
| Roles and record scope | SOURCE_PRESENT / PARTIAL / STATICALLY_TRACED | Complete agent/manager positive and negative access matrix by object, action, field and record. `admin` and `operations` remain unsupported/dormant until owner defines grants. |
| Leads and contacts | SOURCE_PRESENT / PARTIAL | Close lead lifecycle and schema/version mismatches from register; verify create, qualify, assign/reassign, ownership handoff, deduplication, contact relation, history and cross-agent denial. |
| Tasks, interactions, timeline | SOURCE_PRESENT / PARTIAL | Verify transition policy, ownership/assignee scope, retries, overdue behavior, timeline consistency and UI route coverage. |
| Calendar and showings | SOURCE_PRESENT / STATICALLY_TRACED; showing editor source correction verified | Browser acceptance remains open. Complete create/edit/complete/attendance/correction/follow-up, concrete-lot requirement, multi-ЖК selection, freeze windows and warning behavior. Overall reaction currently requires a next task; owner decision remains open. |
| Property catalogue | SOURCE_PRESENT / PARTIAL | Verify canonical hierarchy, filters, source/freshness display, history and integrity. Availability is informational and developer-confirmed. |
| Buyer requirements and Matching v2 | SOURCE_PRESENT / WIRED / PARTIAL; fixtures AUTHORED_NOT_RUN | SQL/JS parity fixture exists but NOT_RUN; migration 062 unapplied/unaccepted; query plan and representative-volume performance unknown; freshness is not verified; close remaining requirement semantics and HTTP/browser acceptance. Do not rewrite engine. |
| Shortlist | SOURCE_PRESENT / PARTIAL | Transition graph remains unconfirmed; verify idempotency, stale/unavailable presentation, preservation of decisions, requirement state and evidence rules. Do not invent transitions. |
| Developer-confirmed booking record | SOURCE_PRESENT / PARTIAL; manager-only deal command records booking date, responsible agent and selected lot | The old command was actively mutating inventory; corrected in source commit `14d535e`. Current command records the manager's report of an external developer confirmation and does not lock or change inventory. The current form does not capture a developer reference or separate evidence artifact; decide whether that evidence is mandatory before adding fields. Runtime acceptance NOT_RUN. |
| Deal lifecycle and developer handoff | SOURCE_PRESENT / PARTIAL | Verify all transitions, roles, optimistic versioning, booking vs signed-contract `won`, requested/received/handed-off/developer-processing and later registration/completion. |
| Finance / commissions / payouts | SOURCE_PRESENT / PARTIAL / NOT_VERIFIED | Reconcile ledger/decimal invariants, idempotency, period semantics, payouts/expenses and canonical records; decide CFO Cockpit vs Event Core source of truth; close UI pagination/limitations display. |
| Sales/KPI/marketing/operations analytics | SOURCE_PRESENT / PARTIAL | Define metrics and period boundaries; reconcile projections to canonical records; audit role scope and UI completeness. Marketing spend idempotency remains open. |
| Attachments | SOURCE_PRESENT / PARTIAL | If included in release: private storage, scanner, quarantine, signed URL scope, retention, recovery, retries and failure acceptance. Decide retention policy. |
| Workflow/worker/scheduler | PARTIAL | Generic workflow engine remains frozen. Prove only the specific reminders/jobs required for first release, including producer → outbox → dispatcher → handler → effect → retry/recovery and process supervision. |
| Search, saved views, record pages | SOURCE_PRESENT / PARTIAL | Close object coverage, route mapping, field visibility/editability and browser navigation. No generic CRUD rewrite. |
| Migration/release process | MISSING as a canonical Event Core release mechanism in inspected package | Inventory all SQL, resolve duplicate numeric prefixes via a unique manifest/identity without casual renames, classify preflight/manual scripts, define checksums/history/order and safe fresh/upgrade/rollback strategy. |
| Runtime/deployment/operations | PARTIAL / NOT_VERIFIED | Define API/worker/scheduler topology, supervision, health, logs/metrics/alerts, secrets, TLS/proxy trust, backup/restore and runbooks. |
| Root CFO Cockpit | Separate component; integration NOT_VERIFIED | Decide whether retained, replaced by Event Core UI or integrated through a single canonical finance model. No parallel finance source of truth. |

## 5. Ordered release work packages

### Gate 0 — scope and source reconciliation

| ID | Priority | Work | Output / acceptance |
|---|---|---|---|
| RC-0.1 | P0 | Reconcile active branch, current HEAD, source snapshots, PR #151/#152 and stale documentation | Exact source/ref index; no historical PR snapshot treated as current implementation. |
| RC-0.2 | P0 | Convert capability register above into a row-level evidence register with current file paths, SHA, dependencies, owner decision and acceptance steps | Every required capability has a current evidence link and explicit status. |
| RC-0.3 | P0 | Finish route × role × record × field × action matrix and exact UI → BFF → Event Core route/method/query/payload map | No unexplained core UI route or write surface; negative scope scenarios defined. |
| RC-0.4 | P0 | Reconcile product decision register | Explicit decisions for roles, lead lifecycle, shortlist transitions, developer-confirmed booking evidence, showing next-task rule, attachments, finance source of truth. |
| RC-0.5 | P0 | Finish read-only migration dependency inventory and runtime topology inventory | Ordered list of operational blockers; no migration runner implementation before owner-approved strategy. |

**Gate 0 exit:** signed first-release scope, current evidence register, ordered backlog, and no contradictory product rule in the release plan. This gate can be completed with static work only.

### Gate 1 — platform can be operated safely

| ID | Priority | Work | Exit evidence |
|---|---|---|---|
| RC-1.1 | P0 | Session lifecycle: logout/revocation, safe refresh/bootstrap, expiry, MFA recovery and cookie security | Auth/session API + browser scenarios; revoked session cannot be reused. |
| RC-1.2 | P0 | Role/record/field/action enforcement | Agent and manager positive/negative matrix; cross-agent leakage denied; unsupported roles fail closed. |
| RC-1.3 | P0 | Canonical Event Core migration release mechanism | Unique manifest and checksums, preflight/manual separation, guarded apply, fresh DB + previous-version upgrade + failure recovery on disposable PostgreSQL. |
| RC-1.4 | P0 | Runtime/deployment operations | API/worker/scheduler supervision, health, logs/metrics/alerts, secret rotation, TLS/proxy trust, backup/restore drill and runbooks. |
| RC-1.5 | P0 conditional | Private attachments | Only if first agency will store files; scanner/storage/quarantine/authorization/retention/recovery accepted. Otherwise keep upload feature disabled. |

### Gate 2 — agent daily CRM work

| ID | Priority | Work | Exit evidence |
|---|---|---|---|
| RC-2.1 | P0 | Lead/contact lifecycle and ownership | Create → qualify → assign → agent work → reassign/handoff → timeline; role isolation and audit. |
| RC-2.2 | P0 | Tasks, interactions, calendar and notifications | Full agent/manager flows, idempotent commands, timezone/lifecycle, reminders and no lost follow-ups. |
| RC-2.3 | P0 | CRM workspace/views/record pages/search | Supported daily views and navigation for agent/manager; no inaccessible controls or unmatched routes. |

### Gate 3 — property selection and buyer journey

| ID | Priority | Work | Exit evidence |
|---|---|---|---|
| RC-3.1 | P0 | Canonical property catalogue and source/freshness | Correct developer/project/unit identity, filters, history, status/source freshness and no publication/availability conflation. |
| RC-3.2 | P0 | Matching v2 and requirements | SQL/evaluator parity, required/preferred/unsupported handling, explanation/coverage/confidence, query plan and realistic inventory performance. |
| RC-3.3 | P0 | Shortlist decisions | Explicit transition graph and evidence requirements approved; stale property remains visible and cannot be misrepresented as bookable. |
| RC-3.4 | P0 | Multi-apartment showing and feedback | At least one concrete apartment; multiple ЖК alternatives; attendance, event-level reaction, per-property history, partial-save recovery and follow-up. |
| RC-3.5 | P0 | Developer-confirmed booking evidence | Capture developer confirmation, unit, source/reference, timestamp, actor and supporting evidence; retries are idempotent. No KEY OS lock/hold/reservation. |
| RC-3.6 | P0 | Deal lifecycle, signed `won`, legal handoff | Booking evidence → developer document handoff → signed contract commercial `won` → later registration/completion; correct roles and audit. |

### Gate 4 — management and financial truth

| ID | Priority | Work | Exit evidence |
|---|---|---|---|
| RC-4.1 | P0 | Finance invariants and reconciliation | Commission basis, receipts/refunds, expenses, allocations, payouts and balances reconcile exactly; decimal precision and idempotency accepted. |
| RC-4.2 | P0 | CFO Cockpit decision and consolidation | One finance source of truth and one approved management surface; no duplicated ledger. |
| RC-4.3 | P0 | Sales/KPI/agent/operations reporting | Every metric has definition, source event, period boundary, role scope and reconciliation to canonical data. |

### Gate 5 — pilot acceptance and release

| ID | Priority | Work | Exit evidence |
|---|---|---|---|
| RC-5.1 | P0 | Seeded end-to-end agency pilot | Agent and manager complete the full buyer journey on one exact release candidate with realistic but non-production data. |
| RC-5.2 | P0 | Security, migration, recovery and operational acceptance | Negative access, backup/restore, migration recovery, worker restart/missed job and incident runbooks accepted. |
| RC-5.3 | P0 | Release decision | Owner accepts known limitations; all P0 gates have evidence; release commit and deployment artifact are immutable and traceable. |

## 6. Work deliberately excluded from the critical path

- Avito publication and other listing channels.
- PBX/telephony integration.
- External email/calendar synchronization.
- Multi-tenant SaaS, agency hierarchy and marketplace.
- Generic workflow designer/automation expansion.
- Broad import/export platform.
- Service cases, legal approval system, OCR/AI document processing.
- Rewriting Matching Engine or rebuilding CRM capabilities already present in Twenty/Topnlab patterns or KEY OS source.

These stay `DEFERRED` unless the owner reopens scope with a concrete user and business case.

## 7. Decision register to close before dependent implementation

| Decision | Current position | Blocking work |
|---|---|---|
| Agent/manager role model; admin/operations | Agent and manager are first-slice supported; admin/operations have no grants and fail closed | RC-1.2 |
| Lead lifecycle and version/ownership semantics | Source and register contain lifecycle/schema reconciliation work; final owner policy not consolidated | RC-2.1 |
| Shortlist transition graph | Allowlist and some state checks exist; full predecessor graph not approved/implemented | RC-3.3 |
| Event-level showing reaction without next task | Current UI/HTTP/repository require next task; owner decision open | RC-3.4 |
| Developer-confirmed booking evidence contract | Developer owns reservation; KEY OS records evidence only | RC-3.5 |
| Attachment retention and whether files are in first release | Not settled | RC-1.5 |
| Finance canonical source / CFO Cockpit | Event Core and root CFO Cockpit both exist; reconciliation unresolved | RC-4.2 |
| Metric definitions | Some reports exist; full source/period definitions need approval | RC-4.3 |

Do not silently resolve these decisions in code. If a decision is needed for an implementation, ask one focused question at that point.

## 8. Acceptance and operating constraints

Current restrictions:
- Do not run or trigger GitHub Actions/CI.
- Do not run tests, PostgreSQL, migrations, EXPLAIN, browser acceptance, deployment or real-data operations.
- Continue static source audits, fixture review and documentation/source changes only.
- Any test file added is `AUTHORED_NOT_RUN`.
- Never claim concurrency, accounting, security or user journey is accepted without the exact approved runtime evidence.
- No production credentials or real client data.
- Current product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

These restrictions are development-session constraints, not permanent release criteria. A real release will require an owner-approved test and acceptance window with an approved disposable PostgreSQL and browser/runtime environment. CI may remain disabled, but critical acceptance still needs an explicitly approved non-CI route.

## 9. Definition of first release

The first release is ready for internal operational use only when:
1. Gate 1 is accepted: secure, repeatable and operable foundation.
2. Gates 2 and 3 are accepted: a real buyer can be handled from intake through developer-confirmed booking and signed-contract milestone.
3. Gate 4 is accepted: management and finance reports reconcile to canonical records.
4. Gate 5 is accepted: agent/manager pilot, recovery, security and release procedures pass on one exact commit.
5. No P0 item is left at `SOURCE_PRESENT`, `PARTIAL`, `AUTHORED_NOT_RUN` or `NOT_VERIFIED`.
6. Known deferred items and residual risks are explicitly accepted by the owner.

Until then: `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 10. Next execution rule

Do not start a new broad audit or feature by default. Work the highest-priority open release-control item in order:
1. RC-0.1 / RC-0.2 source and evidence reconciliation.
2. RC-0.3 exact route/role/UI closure.
3. RC-0.4 owner policy reconciliation.
4. RC-0.5 migration/runtime release blockers.
5. Then Gate 1 implementation.

For each ticket record: ID, status, exact source paths + SHA, donor checked, change summary, dependencies, owner decision, acceptance evidence, commit. One bounded work package at a time; update this control and the relevant specialist artifact. No speculative parallel refactors.


## 11. Current source snapshot — 2026-12-12

The branch HEAD was re-fetched after the consolidation commits:
`6208ad5813808f6d79544378a1c4b73de38a242e` (documentation-only latest commit at the time of this snapshot).

Core source files re-fetched on the active branch:

| Layer / domain | Current path | Blob SHA |
|---|---|---|
| Event Core server composition | `apps/event-core/server/src/server.mjs` | `32da2942f9be10fb3116d4df8c891ca935b1e4b8` |
| CRM runtime composition | `apps/event-core/server/src/first-slice-crm-runtime.mjs` | `159b82f3a8dc46e4f16caac1b4a9e96deae5d73c` |
| Action authorization | `apps/event-core/server/src/authz.mjs` | `f1776f0c6d8da2b0b7dfbdd59571e1f2e09930ed` |
| Lead scope | `apps/event-core/server/src/lead-scope-repository.mjs` | `e1de765b6a44070d898b95c1adbdfb8ca85353b5` |
| Task scope | `apps/event-core/server/src/task-scope-repository.mjs` | `e5378364fd7cff677066da76ece7d2cdbaee6bd1` |
| Buyer Matching | `apps/event-core/server/src/buyer-matching-repository.mjs` | `0df9f6e01b89e136d6aaec6e7d6aa10a57fb16fa` |
| Real-estate catalogue | `apps/event-core/server/src/real-estate-catalog-repository.mjs` | `ab49c67bef3760a3fbe82dff629fcb1c99002bc5` |
| Deal lifecycle | `apps/event-core/server/src/deal-lifecycle-repository.mjs` | `5f5b8f20f38dc89fa32f0d2fbfedb9a2f1c58eee` |
| Finance read model | `apps/event-core/server/src/finance-read-model.mjs` | `9dffb12d7c3738e34a74d848c84eaee511cfa81a` |
| Calendar/showing repository | `apps/event-core/server/src/crm-calendar-event-repository.mjs` | `134596e275dcf79c604af3c2402943fa56467205` |
| Local Admin UI | `apps/local-admin/public/app.js` | `e33c88d90642b6e02da5f9f9b349b3a83e19d1b7` |

Paths above are relative to `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/` for Event Core and Local Admin source. The UI SHA includes the manager-selector interpolation correction. The table is a refresh anchor, not a claim of runtime acceptance. Re-fetch the file and SHA immediately before any edit; any source commit invalidates the relevant snapshot.

## 12. Consolidation result and next active work

- RC-0.1 branch identity is reconciled to the active branch and current HEAD; PR #151 and #152 remain historical/stacked context, not the current active branch source.
- RC-0.2 initial release-level capability register is established in section 4. Per-ticket source-path and evidence refinement remains ongoing.
- RC-0.4 owner-approved booking boundary is now explicitly reconciled in this release control, readiness control, donor roadmap and current baseline.
- RC-0.3 is still open: finish exact caller × method × query × payload × response mapping and role/record/field negative-scope matrix.
- RC-0.5 is still open: complete read-only SQL dependency map and runtime operations inventory before designing a migration runner or deployment change.

**Next execution item:** RC-0.3, starting with the existing UI caller matrix and route/role audit. Do not repeat the already completed family-level route audit; close the exact unresolved paths and negative-access cases. After RC-0.3, close RC-0.5. No source feature implementation should begin until the resulting blocker list is reconciled.


## 13. RC-0.3 progress update — 2026-12-12

**Status: PARTIAL / STATICALLY_TRACED. Not closed.**

Refreshed scan:
- Local Admin UI: 115 `crmRequest()` call sites, 61 distinct literal route expressions.
- BFF: 81 explicit CRM route patterns plus four auth POST routes.
- Event Core: corresponding route families and route-specific validators/authorization branches.
- Family-level source comparison found no UI route family missing from the explicit BFF/Event Core route tree. This does not yet prove every dynamic callsite or conditional branch one-to-one.

Source snapshot and security controls are recorded in [route × role × UI wiring audit, section 9](../audits/KEY_OS_ROUTE_ROLE_UI_WIRING_MATRIX_2026-12-11.md#9-expanded-ui--bff--event-core-route-inventory--2026-12-12).

**Correction made during the audit:** non-calendar property pickers previously forced `status=available`, hiding other inventory statuses. Removed the filter and made the hint state that status is informational. Source commit: `2e040f254ca1fbcca7d7d8e10cdc01f351e8fe4a`. Browser acceptance NOT_RUN.

Remaining exit work:
1. 115 callsite → BFF pattern → Event Core branch mapping, including dynamic IDs/object keys.
2. Per-call method/query/body/response contract matrix.
3. Negative role × record × field scope matrix.
4. Query-validator parity review for list filters, saved-view method exceptions and pagination.
5. Browser/runtime acceptance after an approved environment is available.

**Next execution:** finish callsite-level route/contract mapping; do not start feature implementation until route mismatches and negative-scope cases are explicitly classified.


### Count clarification

The static scanner initially counted the `crmRequest(path, options = {})` function declaration as a call. Excluding that declaration, the current UI contains **115 actual invocations**. There are **109 distinct syntactic path-expression forms** before expanding the conditional saved-view path/method branch, and 61 distinct literal route expressions. The counts are inventory aids, not acceptance evidence.


## 14. Critical booking-boundary correction — 2026-12-12

A route-to-runtime trace found that `POST /api/crm/leads/:leadId/deals` was not merely stale documentation: it was mounted in the active Event Core runtime. `first-slice-crm-runtime.mjs` imported and instantiated `createDealRepository`, then injected it into `createCrmHttpHandler`; the UI submitted the route from the manager deal form.

The old repository:
- selected property/project status and used `FOR UPDATE OF p,pr`;
- rejected non-`available` properties and non-bookable project statuses;
- updated `key_properties.status='reserved'`;
- inserted property status history and `property.reserved_by_booking` audit.

This contradicted the owner-approved rule. Corrected:

| File | Change | Current blob SHA |
|---|---|---|
| `apps/event-core/server/src/deal-repository.mjs` | Identity-only project/property lookup; removed status gates, inventory row locks, reserved status update, property history and reservation audit | `904492bbf7a0f2a787a3ae2bc5c9ae18a00881c4` |
| `apps/event-core/server/src/first-slice-crm-runtime.mjs` | Runtime comment now states manager records developer-confirmed booking and KEY OS does not mutate inventory | `2ddabbca5e3df1dd81f6b723ff0d25a14259781d` |
| `apps/local-admin/public/app.js` | Manager form now says it records an already developer-confirmed booking; removed false claim that KEY OS reserves the apartment | `69a40b83f005886fdd3b1f8976d308aafb4b4190` |
| `apps/event-core/server/tests/deal-postgres-assertions.mjs` | Replaced property-reservation race expectation with assertion that multiple agency records do not mutate inventory; AUTHORED_NOT_RUN | `5bfd71d11f993aaa5e9af5ad2be58cabf359664e` |

The route still creates an agency-side deal record and remains manager-only. The manager is recording that the developer has already confirmed the booking; KEY OS does not call the developer's booking system and does not claim that its own record reserves the unit. The current form stores date, responsible agent and selected lot, but not a dedicated developer confirmation reference or evidence artifact. Whether that evidence must be mandatory is an explicit open decision; do not invent new fields or block policy without owner approval.

Static verification after the change: no `FOR UPDATE OF p,pr`, no property availability gate, no `status='reserved'` update, no property history insert and no `property.reserved_by_booking` audit remain in `deal-repository.mjs`. No tests, CI, PostgreSQL, browser or deployment acceptance were run. This correction is source-level only; acceptance remains NOT_RUN.


## 15. Deal command transaction, audit and lifecycle trace — 2026-12-12

The corrected deal command has now been traced beyond the repository into schema triggers and the active HTTP/runtime composition.

**Connected path (STATICALLY_TRACED):**
1. Local Admin manager form submits `POST /api/crm/leads/:leadId/deals`.
2. Event Core checks manager role, CSRF/mutation verification, strict body allowlist and UUID route.
3. Runtime injects the trusted principal ID; the repository re-reads active actor, lead and assigned booking agent, locks only the lead row, and applies the manager/current-responsible-agent policy.
4. The repository resolves selected property/project canonical identity without locking inventory or reading its availability status.
5. The deal insert is the canonical agency-side record. Database trigger `key_deals_audit_insert_trigger` appends `deal.booked` to `key_audit_events` in the same transaction. Migration 026 seeds the initial `booking_confirmed` lifecycle event in the same insert transaction.
6. Repository commits and returns the canonical deal ID; idempotent retries use an advisory transaction lock scoped to actor + idempotency key and verify the original payload/audit.

**Important distinction:** the repository does not issue the `deal.booked` audit insert itself; migration 011 installs the database trigger, and migration 025 replaces its audit payload to include canonical project/property IDs. Migration 026 adds the lifecycle seed trigger. Do not remove or bypass these triggers when changing the repository.

**Schema comment corrected:** migration 025 previously said that a deal's property reference reserves the property. Its comment now accurately states that the reference points to the apartment/property in a developer-confirmed booking and does not reserve or change inventory. Source commit: `143a6ee1ed334e6cfde0bd71ad209b5f5900940f`; current migration blob SHA: `5978c1fb3947f0e4b88bd78dd43178773458dd52`.

**Static source evidence:**
- `deal-repository.mjs`: `904492bbf7a0f2a787a3ae2bc5c9ae18a00881c4`.
- `first-slice-crm-runtime.mjs`: `2ddabbca5e3df1dd81f6b723ff0d25a14259781d`.
- `crm-http.mjs`: `cecc871419edb29c2d40a892471c4c13aee14c93`.
- `011_crm_deals.sql`: `8271dd030ae3be4aa3e98e179db6f6474349e778`.
- `025_canonical_booking_inventory.sql`: `5978c1fb3947f0e4b88bd78dd43178773458dd52`.
- `026_deal_lifecycle.sql`: `95c6257dd86467d82b0a0742c07f4fc0d21e441f`.
- PostgreSQL fixture: `5bfd71d11f993aaa5e9af5ad2be58cabf359664e`, AUTHORED_NOT_RUN.

**Still open:** the manager form does not capture a developer booking confirmation number, external booking reference or evidence artifact. Decide whether this is required for the first agency release before adding fields or blocking deal creation. Do not mistake the CRM record or its audit event for proof that the developer's external system confirmed the unit.

No tests, CI, PostgreSQL, browser or deployment acceptance were run. RC-0.3 remains partial; the release remains INTERNAL_ONLY / NOT_RELEASE_READY.


## 16. Deal lifecycle inventory side effects removed — 2026-12-12

A further route-to-repository inspection found that the lifecycle repository still changed inventory on terminal deal transitions:
- `completed` attempted to change a `reserved` property to `sold`;
- `cancelled` attempted to change a `reserved` property back to `available`;
- a property-linked terminal transition could fail with `booked_property_not_reserved` if the catalogue did not show `reserved`.

This was another violation of the developer-owned inventory boundary. Removed the entire inventory mutation/gate from `deal-lifecycle-repository.mjs` in commit `9bb0d8115543c178a58344cf8475959d33af34c6`, current blob SHA `34e41be11b948b99648176732bc85c729b064379`. Deal lifecycle now records only agency-side progress, audit and lifecycle events. It does not update property status or append property status history.

The PostgreSQL acceptance fixture was expanded (AUTHORED_NOT_RUN) to:
1. prove deal creation leaves the catalogue status unchanged;
2. simulate a developer-side status change to `reserved`;
3. cancel one property-linked agency deal and complete another;
4. assert the property remains `reserved` after both terminal transitions;
5. assert no KEY OS property reservation audit or status-history event is emitted.

Updated fixture blob SHA: `ec348fb136770264da86d1f516f6e403120e2ea4`.

This supersedes any older lifecycle wording that implied KEY OS could mark inventory sold or release it after agency deal cancellation. Developer/catalogue source remains authoritative. No tests, CI, PostgreSQL, browser or deployment acceptance were run.


## 17. Deal cancellation label clarified as agency-side closure — 2026-12-12

The lifecycle UI previously labelled the `cancelled` deal state as `Бронь отменена`, which could be read as a claim that KEY OS cancelled the developer's reservation. The lifecycle repository now only closes the agency-side deal workflow and has no inventory side effect. Updated the deal lifecycle label to `Сделка закрыта без результата`, the stage analytics label to `Закрыта без результата`, and the agent summary column heading accordingly.

Local Admin source commit: `c1e5b250d93afa1e618fabafb8b0adb423fb0a91`; current blob SHA: `fbb423b01e77fb36eaa535d7fcdc1b42e0a75dbf`. Browser acceptance NOT_RUN.

## 18. Finance route-to-ledger audit — 2026-12-12

### Connected manager path — STATICALLY_TRACED

The first-slice Finance surface is connected as a manager-only workflow:
- Local Admin loads overview, deal picker, unreconciled queue, expenses, agent compensation register and monthly summary via `loadCrmFinanceOverview()`.
- HTTP routes are mounted for overview, deal picker, commission basis creation, commission receipt recording, movement reconciliation, expenses, expense payments, agent allocation, agent payouts, compensation register and monthly summary.
- Every finance HTTP route checks manager role. Mutations also require mutation/CSRF verification and the corresponding finance action grant.
- Runtime policies repeat explicit action checks; repositories additionally require an active trusted actor and mandatory policy callbacks.
- Commission basis, expense and movement writes are transactional and use actor-scoped idempotency keys. Database triggers append finance audit events in the same transaction. Movement rows are immutable except for one-way reconciliation metadata.
- Commission receipts remain `unreconciled` until a manager performs a reconciliation action with an evidence reference. Read model explicitly separates reconciled and unreconciled movements and states that expected commission is not cash received.
- Agent commission allocation requires a confirmed commission basis; payout capacity is calculated from reconciled receipts minus reconciled refunds and all registered payouts. The deal row is locked during payout creation to serialize competing payout attempts.
- Expense payments are separate cash movements, partial payments are supported, and the expense row is locked before checking that cumulative payments do not exceed the expense amount.

### Material limitations / release decisions

1. **No refund route in the current UI/HTTP contract.** The schema and repository understand `commission_refund` and the database fixture covers linked partial refunds, but the mounted `POST /api/crm/finance/movements` route hardcodes `commission_receipt`; there is no manager-facing refund command. A reversal/refund therefore cannot currently be recorded through the supported app workflow.
2. **Deal-level Finance read model is not mounted.** `finance-read-model.mjs` exposes `getDealFinance()`, but `crm-http.mjs` has no route invoking it. Finance data is available in the global Finance workspace, not as a dedicated per-deal financial panel.
3. **Commission basis corrections are not exposed through the repository/API/UI.** The database trigger supports versioned audited updates, but the repository currently only exposes `recordCommissionBasis()`; the UI tells the manager that subsequent edits are not open. Decide how changes in developer terms, commission amount, or evidence should be handled before pilot.
4. **Commission receipts are allowed for any deal, including deals without a commission basis or without a confirmed basis.** The repository checks currency only if a basis exists. The UI offers all deals in the receipt picker. This can be legitimate when cash evidence arrives before paperwork, but it can also create a receipt with no confirmed commercial basis or agent allocation. Owner must decide whether to require a basis, require a confirmed basis, or allow an explicitly labelled unmatched/early receipt.
5. **Evidence references are manager-entered strings.** A reference is required to reconcile a movement and to confirm expected commission, but code does not independently verify the referenced bank statement, contract, or attachment. The UI correctly warns that entering a link alone does not authenticate the evidence.
6. **No bank feed, bank statement import/matching, opening balances or statutory accounting.** The Finance overview explicitly disclaims cash balance and statutory P&L/tax/accounting status. Treat it as an operational register, not bookkeeping software.
7. **No API/UI for general cash movement types, tax payments, owner distributions, internal transfers, or direct commission refunds.** These enum/schema capabilities must not be mistaken for an end-to-end available workflow.

### Source evidence (STATICALLY_TRACED)
- Finance repository: `ef451ff767314a0afd6812f203533e96dfbfd9ad`.
- Finance read model: `9dffb12d7c3738e34a74d848c84eaee511cfa81a`.
- Finance schema migration 012: `1c3f1400d9488fed445618213757f66e0c39b6b2`.
- HTTP route composition: `cecc871419edb29c2d40a892471c4c13aee14c93`.
- Runtime policy composition: `2ddabbca5e3df1dd81f6b723ff0d25a14259781d`.
- Role/action policy: `f1776f0c6d8da2b0b7dfbdd59571e1f2e09930ed`.
- Local Admin UI: current blob SHA to be refreshed after final fetch.
- PostgreSQL fixture: `db2f43dc058a906c47e73367cb4bc35312d8f1b2`; authored fixture exists, NOT_RUN.

**Release assessment:** the operational happy path for recording an expected commission, recording actual receipt, reconciling it, configuring an agent share and recording a payout is source-connected. It is not yet a complete finance lifecycle because refunds/corrections and deal-level read integration are missing, and evidence remains manually attested. Do not describe it as accepted or production-ready.

No tests, CI, PostgreSQL, browser or deployment acceptance were run.


### Additional Finance read-model caveat

8. **Monthly compensation statement is not a rolling balance.** Monthly `earned` is grouped by the month in which commission receipts/refunds were recorded; monthly `paid_total` is grouped by the explicitly selected compensation month. Therefore a payout in a later month for commission earned earlier can make the earlier month show unpaid balance and the later month show negative `net_due`. The all-time totals query is separate. Before using this as payroll approval, define whether the monthly view should be a cash-period report, accrual-period report, or rolling carry-forward statement. Current UI calls it `Помесячная ведомость`; do not present its `net_due` as a final payable balance without that policy.

Local Admin finance UI source SHA: `fbb423b01e77fb36eaa535d7fcdc1b42e0a75dbf`.

## 19. Owner-approved Finance policies and enforcement — 2026-12-12

Owner decisions:
- A commission receipt must not be recorded unless the deal has an existing commission basis that is explicitly confirmed and contains documentary evidence references.
- Commission refunds are deferred; they are not part of the first agency release workflow.
- No per-deal Finance panel is required. Finance remains a separate manager workspace.

Implementation:
- `finance-repository.mjs` now reads the commission basis `FOR SHARE` and rejects commission receipt/refund commands unless a basis exists, `expected_commission_confirmed=true`, expected amount is present and at least one evidence reference exists. Currency must match the confirmed basis.
- Local Admin only offers deals with `commission_confirmed=true` in the commission receipt selector. If none qualify, it explains that the basis must first be recorded and confirmed with a document.
- The server-side repository check is authoritative; UI filtering is only a usability layer.
- No refund form or route was added. No per-deal finance route/panel was added. The existing unused `getDealFinance()` read-model capability is intentionally not wired into the UI.

Source SHAs:
- Finance repository: `09cd2d0e243cc5064441e7a59227fff6a9680fd1`.
- Local Admin UI: `11d65b480fe770ad605d4594d7b91264245b64dd`.
- Unit fixture: `c8bd2d7482b8c1e095dee41d12a5d8bb96856db9`.

Fixture adds a negative case for receipt without a confirmed basis. AUTHORED / NOT_RUN. No CI, tests, PostgreSQL, browser or deployment acceptance were run.

## 20. Deal lifecycle ↔ Finance boundary — 2026-12-12

Static end-to-end trace confirms that deal lifecycle and Finance are deliberately separate:
- Deal lifecycle transitions are `booking_confirmed → documents → developer handoff / mortgage → contract preparation → contract signed → registration → completed`, with a separate terminal `cancelled` path.
- `deal-lifecycle-repository.mjs` contains no Finance or commission writes and no property inventory writes. A deal reaching `contract_signed`, `registration` or `completed` does not automatically create a commission basis, cash receipt, reconciliation, agent allocation or payout.
- Finance operations are manager-entered, independently permissioned, idempotent and audited. Commission receipts require the owner-approved confirmed documentary basis; they remain unreconciled until separate evidence-based reconciliation.
- Agent commission allocation requires a confirmed basis and uses the booking agent. Agent payout is limited transactionally to the agent's share of net reconciled commission receipts (refunds are currently deferred from the UI workflow). The deal row and allocation are locked during payout capacity calculation.
- This is intentional separation: a completed agency deal is not proof that the developer paid the agency. No automatic revenue recognition or payout is inferred from deal status.

No lifecycle/Finance automation was added. Whether a deal may reach `completed` without a confirmed commission basis remains independent; current code permits it, and no new gate is imposed without owner policy approval.

Lifecycle source SHA: `34e41be11b948b99648176732bc85c729b064379`.
Finance source SHA: `09cd2d0e243cc5064441e7a59227fff6a9680fd1`.
STATICALLY_TRACED; no CI/tests/PostgreSQL/browser/deployment acceptance.

## 21. Deal documents, developer handoff and legal milestones audit — 2026-12-12

Static source trace across migrations 011/025/026/056/059/060/061, deal-lifecycle-repository.mjs, crm-attachment-repository.mjs, crm-http.mjs and Local Admin app.js:

- Deal lifecycle is an append-only event stream. It records stage, actor, time, note, and (for contract_signed) the signed date plus an optional attachment reference. It does not store a mutable document checklist or document-level receipt/handoff facts.
- Available stages include documents_preparation, documents_requested, documents_received, documents_handed_to_developer, mortgage_approval, contract_preparation, contract_signed, registration and completed. The transition graph prevents bypassing developer handoff before contract preparation, but stage labels are employee-entered milestones, not proof that each required document exists or was accepted by the developer/bank/registrar.
- Generic deal attachments are connected to the deal card. Upload intents, private storage adapter, content validation, malware scan/quarantine, manager review metadata, scoped download and audit are present in source. The runtime defaults storage disabled unless configured; scanner/storage runtime and retention/recovery remain release gates.
- A clean scan makes an attachment technically available and sets internal review to pending. Internal manager review is a separate workflow. The deal card labels technical scan and internal review separately and explicitly says internal completeness review is optional and is not legal review by the developer.
- contract_signed is a manager-only commercial milestone and requires a valid past signed_at. A copied contract attachment is optional by migration 060 and UI. If supplied, repository verifies that it belongs to this deal and is technically clean/available; it does not assert legal validity. Manager confirmation is the actor/action authorization, not a legal opinion.
- The attachment review_status is not a transition prerequisite. This matches the explicit optional-evidence behavior in migration 060 and current UI copy; do not silently make it mandatory.
- No dedicated checklist exists for passport, mortgage, consent, developer forms, signed contract originals, payment receipts or registration outputs. These are examples only, not an approved universal list; requirements vary by deal, buyer, lender and developer.
- No per-document responsible party, requested/received timestamps, version/supersession semantics, expiry, rejection reason taxonomy, or developer/bank/registrar receipt confirmation is modeled. The lifecycle event actor is the employee who records a stage, not necessarily the person who prepared or accepted the document.

**Release conclusion:** deal lifecycle and generic attachment handling are SOURCE_PRESENT / PARTIALLY WIRED / STATICALLY TRACED, not a document-management or legal-approval system. Do not add a universal checklist or gate transitions on guessed documents. Next design step is to define a small, configurable per-deal document checklist and evidence semantics only after owner confirms which documents and external confirmations the agency must track. Runtime, storage, scanner, PostgreSQL and browser acceptance NOT_RUN; no tests or CI run.

## 21. Deal documents, developer handoff and evidence boundary — 2026-12-12

Static audit of the active Local Admin → Event Core → runtime → lifecycle/attachment repositories and migrations 026/056/060/061.

### Confirmed product boundary
- Migration 060 explicitly supersedes migration 056's earlier mandatory-evidence check: a copied contract attachment is optional; the developer's legal team owns legal document preparation/processing and registration. KEY OS tracks the agency's commercial milestone and operational handoff, not legal review.
- contract_signed requires a real signedAt timestamp and a manager-authorized confirmation (deal.contract.confirm_signed). A copy of the signed contract is optional. When an attachment is supplied, the repository verifies that it belongs to the deal and is available, clean-scanned, hashed and scanned. The event also records the manager actor, event time, signed date, optional note and optional evidence attachment.
- Deal attachments are stored in the shared CRM attachment subsystem, not a second legal-document store. Upload is private and passes content validation/ClamAV before becoming available. A manager can separately mark an attachment approved/rejected/changes-requested; this is a generic internal file review, not legal review by the developer.

### Confirmed gap — no document checklist or pack model
- The lifecycle contains documents_preparation, documents_requested, documents_received and documents_handed_to_developer milestones, but these are append-only status events with optional free-text notes.
- The deal attachment panel lists generic files. There is no typed document catalogue, required/optional document matrix, per-buyer/per-deal checklist, missing-document projection, pack completeness calculation, or linkage between a particular document type and the documents_received / documents_handed_to_developer transitions.
- Consequently, KEY OS can record that an agent says documents were received or handed over, but cannot independently show which documents were received, which are missing, or prove that a complete pack was handed to the developer.
- Agent/manager can perform ordinary lifecycle transitions subject to record scope; only manager can confirm contract_signed. Each lifecycle event records actor and timestamp. There is no separate document-pack owner/assignee field.
- The UI displays attachment scan and generic review statuses. It explicitly describes internal manager review as optional and not a developer legal review. The signed-contract evidence check does not require review_status='approved'; a manager's contract-signed confirmation is the controlling action. This distinction must remain explicit.

### Owner-policy boundary / do not implement by inference
No document types, required checklist, retention schedule, mandatory attachment gate for handoff, developer receipt acknowledgement, registration number or proof-of-registration gate was introduced. These require a concrete agency/developer process definition. Until then, the current milestones are operational attestations, not document-completeness certification.

### Static source evidence
- Lifecycle repository: 34e41be11b948b99648176732bc85c729b064379.
- Attachment repository: a4108e4f325bf8afdb7679156a1f1f36c475f42e.
- Event Core HTTP: cecc871419edb29c2d40a892471c4c13aee14c93.
- Runtime composition: 2ddabbca5e3df1dd81f6b723ff0d25a14259781d.
- Local Admin UI after signed-date history correction: bcf9766a8907c87a1ecb15cc6ed0741aca84c10a.
- Migration 056: a688f12ca833d3db3ce91ee5cf01da477d2bd673; migration 060: a1926c1a5ae3ccfbba6a75e6b205ddb95d003f97; migration 061: 4779db1aad0e1048caa249931312e43a0b8d088a.

**Status:** lifecycle and generic attachment paths are SOURCE_PRESENT / STATICALLY_TRACED. Document checklist and missing-document visibility are NOT_PRESENT. Developer legal processing is intentionally OUT_OF_SCOPE. No source changes were made in this audit. No tests, CI, PostgreSQL, browser or deployment acceptance were run.

### Follow-up UI data-quality correction — 2026-12-12

Local Admin now leaves the actual contract-signing date blank until the manager enters it, rather than silently pre-filling the current time. Lifecycle history displays both the actual signed date (signed_at) and the separate time the agency recorded the milestone (created_at). This preserves the distinction between the underlying event and its later CRM entry. Source SHA: bcf9766a8907c87a1ecb15cc6ed0741aca84c10a. Static source verification only; browser acceptance NOT_RUN. No tests or CI run.

## 22. Deal document checklist design and donor parity — 2026-12-12

Inspected Twenty's standard Attachment object and upload hooks: attachments are generic records linked to target business records and reuse a shared file upload field. This supports reusing KEY OS's existing attachment subsystem rather than adding another file store. No typed per-deal checklist was found in the inspected Twenty path.

Inspected Victory's DocumentRequirement model, migration, Builder/TemplateRegistry pattern and Topnlab API client. Victory provides a useful separate requirement layer: typed kinds, per-deal template initialization, conditional requirements, status timestamps, responsible actors and SLA/reminder concepts. Its taxonomy and workflow are not automatically KEY OS policy. Victory is a separate application; proprietary Topnlab CRM source was not inspected. The Topnlab API client does not prove Topnlab has an equivalent internal document subsystem.

A design proposal was added at docs/architecture/KEY_OS_DEAL_DOCUMENT_REGISTER_DESIGN_2026-12-12.md. Proposed architecture: deal-scoped requirement rows, links to existing attachment records, append-only requirement events, versioned checklist templates, separate agency handoff and developer receipt acknowledgement. This is DESIGN ONLY / NOT IMPLEMENTED. No document taxonomy, transition gate, SLA, or legal approval policy is owner-approved. No tests, CI, PostgreSQL, browser or deployment acceptance run.


## 22. Deal document register — donor comparison update

Direct source inspection of Victory confirms a working DocumentChecklist implementation (DocumentRequirement, Builder, TemplateRegistry, Manager, SLA and OCR auto-match). It is a useful domain donor, but anchored to LeadEvent/Property and coupled to Telegram/Nextcloud/OCR. KEY OS should adapt requirement/template/actor-history patterns to canonical Deal and reuse its existing attachment subsystem. Do not copy the document taxonomy, legal-looking approved/rejected states, OCR auto-receive behavior, or external storage. Twenty contributes generic attachment relation/list/upload/preview/download patterns. Proprietary Topnlab CRM source remains uninspected; its public API docs/client are not evidence of internal checklist behavior. Design spec: docs/architecture/KEY_OS_DEAL_DOCUMENT_REGISTER_DESIGN_2026-12-12.md. Status DESIGN ONLY / NOT_IMPLEMENTED; no code, tests, CI, PostgreSQL, browser or deployment acceptance.


## 23. Deal document register — KEY OS technical fit

The design has been mapped to existing canonical anchors: immutable key_deals; append-only key_deal_lifecycle_events; key_crm_attachments and its secure repository; Event Core routes; Local Admin deal detail/page-layout widgets. Proposed domain layer is deal_document_items + attachment junction + append-only item events. File upload/storage/scanning/download remain entirely in the existing attachment subsystem. Repository must verify linked file belongs to same deal and is available/clean; item state is independent of scan/review state. Optimistic version, actor-scoped idempotency, explicit authz grants and audit are required. UI should rename current generic attachment panel to «Файлы сделки» and introduce a distinct «Чек-лист документов» widget; lifecycle history remains separate. This is a technical blueprint only. No schema, code, tests, CI, PostgreSQL, browser or deployment acceptance changes in this step. See design spec sections 12–13.


## 24. Owner-approved scope — manual deal-document register

The first release will not ship a predefined document catalogue or templates. Employees add document requirements manually to the relevant deal; item title is authoritative and type_key optional. No universal checklist, developer/mortgage templates, template editor or lifecycle gate. Required/optional is selected per item. Status transition semantics, physical-only receipt, external acknowledgement evidence and waiver authority remain open policy decisions and are not authorized for implementation yet. This approval settles document taxonomy strategy, not the remaining state-machine policy. See design spec section 14.


## 25. Deal document register — first implementation status

The owner approved the sequence «Нужно получить» → «Запрошен» → «Получен» → «Передан застройщику» → «Застройщик подтвердил получение». The first manual register is now implemented in source on the active feature branch:
- New migration `066_deal_document_register.sql`.
- New repository `deal-document-register-repository.mjs`.
- Runtime composition and Event Core routes/actions wired.
- Local Admin has a separate «Чек-лист документов» and renamed generic attachment panel «Файлы сделки».
- File links reuse the existing attachment subsystem and require same-deal ownership plus clean/available scan metadata.
- Every status change is actor-attributed, audited, append-only in the item event stream and guarded by optimistic versioning/idempotency.
- No predefined document kinds/templates, OCR, automatic matching, SLA/reminders, waive, legal approval, lifecycle gate, deal-completion gate or inventory integration.

**Remaining policy and acceptance gates:** physical-only receipt semantics are not approved (current code permits «Получен» without a digital attachment); required evidence/source for developer acknowledgement is not approved (current state is a manual employee record and not independently verified). Resolve these before relying on the register as an externally evidenced control. Migration application, PostgreSQL acceptance, browser acceptance and deployment are NOT VERIFIED. The repository validation fixture is AUTHORED / NOT_RUN. No tests or CI were run.


### Static follow-up — document register route and schema coverage

Added HTTP contract fixtures for collection/detail/create/transition/attachment routes, named-action authorization, CSRF and strict payload handling; added schema fixture assertions for migration 066, status graph, immutable event history and same-deal clean attachment linking. Due-date validation now rejects impossible calendar dates. These fixtures are AUTHORED / NOT_RUN. No tests, CI, PostgreSQL, browser or deployment acceptance was run.


**Migration deployment blocker:** migration 066 is authored but unapplied. Static dependency map now records its dependencies on deals/users/audit/attachments. Event Core has no verified production migration command, and the SQL directory still has duplicate numbered prefixes and no canonical ordered manifest. Do not apply 066 based only on its filename; resolve migration ordering/history and obtain PostgreSQL acceptance first.


Additional migration-path finding (2026-12-12): the existing Local Admin migrator reads only apps/local-admin/docs/db/migrations; it does not apply Event Core SQL. Event Core startup does not run migrations and its package has no migration command. Thus migration 066 is not merely awaiting execution—it currently has no verified execution path. Event Core migration manifest/history reconciliation is a release prerequisite. Do not use the Local Admin migrator for this schema.


### UI follow-up — document creation retry safety

The document checklist form now rotates its idempotency key when its payload is edited, while preserving the key for unchanged retries after ambiguous network failures. Added static UI contract assertions in crm-record-tab-deep-link.test.mjs. Fixture AUTHORED / NOT_RUN; no tests or browser acceptance.


## 9. Release audit checkpoint — 2026-12-12

**Audited branch HEAD:** `59317a126860b342c555749784f2ea3146c995ef`  
**Audit type:** read-only source and documentation reconciliation. No CI, tests, PostgreSQL, migrations, browser, deployment or production access executed.  
**Decision:** stop expanding WP-0.4 as a workstream. Keep its existing code; only fix a WP-0.4 defect when it blocks a named release acceptance scenario or a P0 security/data-integrity gate.

### 9.1 Product target reaffirmed

The first release is one agency's internal operating system, not a multi-tenant SaaS. It must support the owner/manager role and agent daily work; it is not a generic CRM platform release. The product is judged by completion of the daily business journey, not by work-package count, number of commits, or source-file presence.

### 9.2 Evidence-based current state

- Event Core employee-auth + CRM runtime composition and Local Admin authenticated workspace/BFF exist in source.
- The authenticated client contains agent and manager areas for leads, contacts, tasks, calendar/showings, catalogue, buyer matching/shortlist, booking/deal lifecycle, analytics and finance.
- Core API paths are statically traced at route-family level; exact caller × method × query × body × response × role/scope acceptance is incomplete.
- Authentication/session, authorization, lead/contact lifecycle, shortlist, showings, booking, deal lifecycle, finance and attachments remain only partially or statically verified in several P0 areas.
- Showing migrations 054/055 and matching migration 062 are present as SQL assets but are not accepted as applied to a database.
- A canonical Event Core migration release mechanism is still missing in the inspected server package.
- Runtime deployment topology, backup/restore, monitoring, secrets operations and attachment storage/scanning are not release-accepted.
- Tests and fixtures exist, but the current release evidence does not establish a passing current-HEAD runtime/browser/PostgreSQL acceptance. Respect the repository's prohibition on running CI/tests/DB/browser/deployment work until the owner authorizes an approved environment.

### 9.3 The only product-critical journey

The release must prove this one coherent journey on a single exact candidate:

`Manager login → create/receive lead → assign agent → agent login → qualify buyer and record requirements → search canonical units → explainable matching → shortlist → schedule multi-unit showing → record attendance and per-unit feedback → follow-up task → manager records developer-confirmed booking evidence → developer handoff/document milestones → signed contract = commercial won → manager sees reconciled pipeline and finance.`

Domain boundaries are mandatory: developer owns availability and reservation confirmation; KEY OS records confirmed evidence and agency-side progress only. A showing is not a reservation. Developer legal staff own legal preparation and registration. Signed contract is `won`; registration/completion are later milestones.

### 9.4 Work deliberately removed from the critical path

Do not expand or build these for the first release: multi-tenant SaaS, Avito publication, PBX/telephony, external email/calendar sync, generic workflow designer/runtime, broad import/export platform, service-case system, legal approval system, OCR/AI document processing, marketplace/app-store concepts, or a parallel CRM/finance/task/calendar store. Keep existing source stable where useful; do not make these release prerequisites.

### 9.5 Execution rule from this checkpoint

1. Stop creating further WP-0.4 substeps for UI lock edge cases unless a P0 journey or security/data-integrity gate is blocked.
2. Keep the existing source; do not rewrite implemented modules because runtime acceptance is missing.
3. Next source work must be tied to a named step in §9.3 and include the exact current UI → BFF → Event Core → authorization → repository → migration path.
4. Resolve only owner decisions that directly block that step: first-role grants, lead lifecycle, shortlist transitions, showing feedback/next-task rule, booking evidence, attachment inclusion/retention, and canonical finance surface.
5. After source gaps are closed, obtain explicit authorization and an approved disposable environment for runtime/PostgreSQL/browser acceptance. Do not claim release readiness before those gates pass.
6. The release is complete only when an agent and manager can finish the journey without demo APIs, manual database edits or hidden operator intervention, and the manager's pipeline/finance views reconcile to canonical records.

**Current release decision:** `INTERNAL_ONLY / NOT_RELEASE_READY`. The next progress measure is the number of accepted steps in §9.3, not the number of WP-0.4 commits.


## 9.6 CRM vertical-slice source trace — 2026-12-12

**Audited source ref before this note:** `88fa34e17c8141777937c5f7d308cc5cc87d1ab3`.  
**Audit mode:** read-only source trace; no tests, CI, PostgreSQL, migrations, browser or deployment run.

### Confirmed source wiring

| Step | Current source evidence | Bounded conclusion |
|---|---|---|
| Event Core CRM composition | `apps/event-core/server/src/server.mjs`, `first-slice-crm-runtime.mjs` | Server entrypoint composes the employee-auth runtime and mounts the CRM handler over the canonical PostgreSQL pool. |
| Manager lead list | `crm-http.mjs` → `lead-scope-repository.mjs` | Manager reads agency leads; agent reads assigned leads. Agent SQL scope includes `responsible_user_id = principal.userId`. |
| Create lead | `crm-http.mjs` → `manual-lead-repository.mjs` | POST is manager-only, requires mutation verification, strict body allowlist, named action authorization and requestId-based command handling. |
| Assign lead | `crm-http.mjs` → `assignmentRuntime` → `lead-assignment-repository.mjs` | GET preview and POST assignment are mounted; runtime resolves trusted principal; repository requires manager session, active agent recipient, expected lead version, idempotency requestId and transactional assignment. |
| Agent workspace identity | `crm-http.mjs` GET `/api/crm/me` | Returns trusted principal ID and role; browser session restore calls this endpoint. |
| BFF/client integration | `event-core-auth-proxy.mjs`, `local-admin/src/server.mjs`, `public/app.js` | Event Core auth mode routes approved CRM calls through the same-origin proxy; local demo API is disabled in this mode. |

### Important correction to the first-slice plan

The first CRM vertical slice is not yet a complete end-to-end operation. Source wiring is present for manager create → manager assign → agent scoped read, but this audit has not yet established all of the following:

- the exact UI caller payload and response projection for each create/assignment/read operation;
- assignment preview and assignment POST authorization and BFF route parity for all query/body variants;
- the agent's complete update-details, interaction/timeline and follow-up task path, including repository transaction and audit effects;
- cross-agent negative access for each record and mutation path;
- live database schema compatibility and migration order;
- browser session restore, manager-to-agent handoff and persistence after reload.

The first vertical slice should therefore be narrowed to the exact scenario already supported by the current role model:

`Manager login → create lead/contact → assign active agent → agent login/session restore → agent sees only assigned lead/contact → agent records an interaction and follow-up task → manager sees the resulting agency record and audit/history.`

Do not broaden this slice into full buyer requirements, matching or property catalogue until this CRM path is accepted.

### Current P0 source risks / decisions to resolve before implementation

1. **Lead create is manager-only by explicit policy.** Keep this unless the owner explicitly changes the role model; do not make agent lead creation available as an incidental fix.
2. **Assignment is versioned and manager-only.** Preserve optimistic version and requestId idempotency; do not replace it with a simple owner-field update.
3. **Agent scope is current-assignment based.** Reassignment semantics must be checked against history and task handoff so access does not leak to the former agent.
4. **Do not assume timeline equals interaction write.** Trace the exact interaction command and follow-up task command separately before calling the scenario complete.
5. **Current source comments in the assignment repository describe the command as not wired to HTTP routes, but the inspected current `crm-http.mjs` and runtime do mount `assignmentRuntime`.** Treat the code path as source-wired; the stale comment should be corrected only in a bounded source change after the full contract trace is complete.

### Evidence files and current blob SHAs

- `first-slice-crm-runtime.mjs`: `6fe89bfd083bc60a65a36158eef16c5981ad1f31`
- `crm-http.mjs`: `d2983036be63e98eae65f2454ea2733db8db58d9`
- `authz.mjs`: `80abced9ad2280e415f18d048cd76a3cec11e706`
- `lead-scope-repository.mjs`: `[see current branch blob at audited ref]`
- `lead-assignment-repository.mjs`: `94e4455a323ec41448ad283c4e312408a7197abf`
- `local-admin/src/server.mjs`: `9252f1bf5bbb46d85afc78a3501d3aa5f5e08e13`

**Status:** source composition and main manager→agent ownership path traced; exact UI/HTTP/repository contract and negative-scope closure remain **PARTIAL / NOT_RUNTIME_VERIFIED**.

**Next bounded audit item:** finish the exact caller/body/response/authorization trace for lead creation, assignment, agent interaction and follow-up task; then update the evidence matrix. No code change is authorized by this audit note alone.


### Interaction + follow-up task contract — traced

The agent follow-up operation is a single atomic domain command, not two independent writes:

- UI caller: `public/app.js` submits `POST /api/crm/leads/{leadId}/interactions` with `idempotencyKey, channel, direction, occurredAt, outcome, notes, nextTask{title,description,dueAt,priority}`.
- BFF: explicit route allows POST and requires session cookie + CSRF for mutation.
- HTTP: `crm-http.mjs` validates the body allowlist, verifies mutation integrity, checks `interaction.record_and_followup` for the target lead, and derives actor/contact identity from trusted server context.
- Repository: `crm-repository.mjs` `recordInteractionAndCreateTask` locks the lead, rechecks current assignment, serializes retries by actor + idempotency key, and commits interaction, follow-up task, audit events and workflow outbox effects in one transaction. Task assignee is forced to the acting agent; client cannot assign another user's task.
- Task read/status: `task-scope-repository.mjs` scopes agent task reads to executor OR current linked-lead owner and applies the task status transition policy under row lock.

**Important product constraint:** this supported first-slice follow-up is interaction → next task. It is not proof of a general standalone task-creation workflow. Do not silently add one to the MVP until the daily process requires it.

Current UI blob SHA: `36512927986af9112a7d62f71a73630362921d2d`; CRM HTTP blob SHA: `d2983036be63e98eae65f2454ea2733db8db58d9`; CRM repository blob SHA: `216c04990e919ecdb63a2b1439036cad66023152`; task scope repository blob SHA: `[re-fetch before source edit]`.

This completes the static caller → BFF → HTTP → policy → repository trace for the interaction/follow-up branch only. It does not establish SQL runtime, migrations, audit rollback under PostgreSQL, or browser acceptance.


### Migration-runner correction — 2026-12-12

The earlier §9.2 statement that a canonical Event Core migration release mechanism is missing was too broad and is corrected here.

The inspected candidate contains:
- `apps/event-core/server/scripts/migrate-event-core.mjs`;
- `npm run migrate:db` in the Event Core server package;
- ordered numbered SQL migrations `001_init.sql` through `073_signed_contract_evidence_database_validation.sql` in the inspected tree;
- migration history table `key_event_core_schema_migrations`, SHA-256 checksum verification, advisory locking, transactional application and refusal of unknown migration history;
- explicit manual preflight confirmation for selected data-sensitive migrations;
- execution guard requiring `KEY_EVENT_CORE_ALLOW_MIGRATIONS=1`, a `disposable` or `staging` target and `DATABASE_URL`; production is not supported by this runner.

**Corrected conclusion:** a migration runner and ordered migration set exist in source. What remains unproven is whether the entire migration chain applies cleanly to a fresh disposable PostgreSQL instance, whether preflights are satisfied, and whether the resulting schema matches the current runtime repositories. No migration was executed during this audit.

### Lead-create / contact / assignment contract refinement

- UI/BFF route registry includes `GET|POST /api/crm/leads`, `GET /api/crm/leads/{id}/assignment`, `POST /api/crm/leads/{id}/assignment`, and `GET /api/crm/contacts/{id}`.
- Lead creation is manager-only, requires CSRF/request-integrity verification and named action authorization. The body is allowlisted; it must contain either a new contact object or an existing `contactId`, not both. Success returns `{ item }` with HTTP 201; exact idempotent replay returns HTTP 200.
- New contact and lead creation, audit event and workflow outbox append are committed in one repository transaction. Existing contact reuse requires explicit selection and a contact already connected to a lead; duplicate phone/email identities are not silently merged.
- Agent lead detail is scoped by lead ID AND current `responsible_user_id`; manager detail is agency-wide. Agent contact detail is scoped through EXISTS on a currently assigned lead. Contact search for lead creation is manager-only.
- Assignment preview and commit are exposed through the CRM HTTP handler and assignment runtime. Commit is manager-authorized, requires mutation verification, strict body allowlist, active agent recipient, expected lead version, idempotency requestId, and (on reassignment) explicit reason plus exact open-task handoff set.

**Remaining limitation:** these are source contracts and source-authored tests only. Test harnesses use mocked pools/handlers in the inspected unit files; no passing current-HEAD result or live PostgreSQL/browser behavior is established.


### PostgreSQL CRM acceptance harness review — 2026-12-12

Current branch HEAD at review: `8a7fda4d6c5dfa5b308ab7f6ff3ecea28ddc7073`.

Inspected source:
- `apps/event-core/server/tests/postgres-acceptance.mjs` blob `6e1d4c6209ea374da1615af81a47563f19294689`;
- `apps/event-core/server/scripts/run-postgres16-acceptance.mjs` blob `bcb5de24cf838a34f3e126388be4bd07fa091b0b`;
- `apps/event-core/server/src/postgres-test-safety.mjs` blob `e3b169d33bdc334d4c4b8d2bf47189c01ffe9b57`;
- `apps/event-core/server/docker-compose.postgres-test.yml` blob `9095c33b479db48f75e7adcc722dc59562e6357e`;
- `apps/event-core/server/package.json` blob `efccbd5a4a6b4d54f003e81126bf86fc2cd54e3a`;
- `apps/event-core/server/ACCEPTANCE_TESTS.md` blob `152bb6579c4e914081c1cc246aa6b2b67dd03b2b`.

#### What the existing PostgreSQL suite really covers

The acceptance entrypoint directly imports the repositories and executes PostgreSQL assertions in uniquely named temporary schemas. For the first CRM slice, the suite includes:
- manual manager lead/contact creation, exact idempotent replay, changed-payload conflict, duplicate identity conflict, audit/outbox append and rollback when audit insertion fails;
- active vs inactive assignable-agent directory filtering;
- lead assignment initial write, replay, payload conflict, same-agent no-op and handoff/task invariants;
- interaction + follow-up task concurrent duplicate command, exactly one interaction/task, audit/outbox correspondence;
- reassignment race: a former lead owner blocked on the lead row must be rejected after ownership changes, with zero interaction/task/audit writes;
- agent lead-list/detail isolation and manager agency-wide visibility;
- contact visibility only through a lead currently assigned to the requesting agent;
- task visibility/status audit atomicity and append-only audit ledger checks.

The suite is not merely mocked repository tests: it opens PostgreSQL connections and uses row locks, transactions, schema isolation and synthetic fixtures. It is still repository-level acceptance, not the full browser/BFF workflow.

#### Important gaps and non-equivalences

1. **The PostgreSQL acceptance suite does not execute the canonical migration runner.** It applies a hand-selected set of SQL migration files directly in test schemas (including deliberate repeat applications for some migrations). The inspected fresh-schema path applies selected migrations through `060`, not the complete numbered migration chain through the latest migration. Thus the suite does not prove that `migrate-event-core.mjs` can apply the full ordered migration set 001–073 from a clean database or upgrade a representative existing database.
2. **Assignment recipient-policy decision is still open.** GitHub Issue #48 remains open. Its owner-authored decision record explicitly says the eligible task-recipient set is undecided and that the handoff command must not be implemented or mounted until that decision is made. The acceptance test injects a test-only policy (active manager actor; active agent recipient); its own comment says this does not decide the production policy. This is a release blocker for claiming per-task handoff is approved/production-ready. Do not silently treat the test fixture as an owner decision.
3. **No full HTTP/BFF/browser acceptance is present in this PostgreSQL suite.** The relevant PostgreSQL assertions invoke repositories directly with synthetic principals; they do not prove session restore, CSRF, route mounting, UI response handling or a manager-to-agent browser handoff.
4. **No full current-HEAD CI evidence was found.** A GitHub Actions run lookup for push events on the current HEAD returned no runs. The historical 2026-10-31 PostgreSQL acceptance records refer to a different immutable ZIP/normalized CI artifact and a CI-only patch overlay. They are useful prior evidence, but they do not certify the current branch HEAD.

#### Safe test target contract

The safe runner refuses unless all of the following hold:
- `KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1`;
- `KEY_OS_TEST_DATABASE_URL` is PostgreSQL and loopback only;
- database name is exactly `keyos_test`, username exactly `keyos_test`;
- live server reports PostgreSQL 16;
- live server address is loopback (when reported);
- `public` schema contains zero tables;
- no stale `keyos_it_*` schemas exist.

The acceptance harness creates uniquely named schemas and drops them in cleanup. The compose service binds port 55432 to 127.0.0.1 and uses tmpfs for PostgreSQL data. This is a useful fail-closed design, but it does not absolve the operator from verifying the local Docker/compose target and the actual connection before authorizing a destructive run.

#### Correct next execution plan — not yet authorized or executed

A future owner-approved run should be split into independently attributable gates:
A. **Preflight only:** verify Docker/Compose availability, inspect the exact compose project/container/port, start only the disposable PostgreSQL 16 service, query live database/user/version/address/public-schema state, and stop if any value differs. Do not run migrations or tests in this gate.
B. **Canonical migration gate:** on a freshly recreated disposable database, run the actual `migrate:db` command with the migration runner's explicit opt-in environment; capture ordered migration names/checksums and resulting schema inventory. Separately test a representative legacy-upgrade fixture only if its source state is defined.
C. **Repository acceptance gate:** run `test:postgres:safe` against the same approved disposable target and preserve complete output/exit status.
D. **HTTP/BFF integration gate:** separately exercise manager login/session, create, assignment, agent session restore, scoped list/detail, interaction/follow-up, and manager verification. Do not claim browser acceptance from repository assertions.

No Docker command, database connection, migration, test, CI workflow or browser session was started in this audit. Current status remains `INTERNAL_ONLY / NOT RELEASE_READY`.


## 22. RC-0.3 authorization matrix consolidation — 2026-12-12

**Status:** `PARTIAL / STATIC_MATRIX_CONSOLIDATED / ROUTE_CALLER_CLOSURE_OPEN`.

The first-agency role × object × record-scope × field matrix has been consolidated in:
- `docs/security/KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md`, section 7;
- updated artifact commit: `6758c5a61a58894fcbd4a141aa22ae0c65ea1be2`;
- updated artifact blob: `ad81f72badef00a3c8e63541800165b9284bc419`.

### Confirmed source-level policy

- `authz.mjs` blob `80abced9ad2280e415f18d048cd76a3cec11e706` contains 26 named first-slice action grants. The policy is deny-by-default when a named action has no grant. `admin` and `operations` are recognized principal roles but receive no first-slice grants.
- Agent lead reads are limited by current `responsible_user_id`; manager lead reads are agency-wide, including unassigned leads.
- Agent contact reads require a contact linked to a currently assigned lead; manager contact search and generic-record reads are agency-scoped.
- Agent task visibility is current executor OR current linked-lead owner; task status mutation is narrower and requires current assignee. The task transition graph remains owner-unapproved (Issue #47).
- Agent deal reads follow current lead owner OR immutable booking_agent_id for that specific deal. Former booking agents receive read-only deal detail, lifecycle history, document register and deal attachments; no restored lead/contact/interaction/task access and no deal/document/attachment mutations. Managers retain agency-wide reads.
- Agent attachment reads for lead/contact/deal parents follow current record scope. Property attachment reads follow FIELD-02: current assigned lead via booked deal, or explicit assigned showing; managers retain agency-wide reads. Attachment writes/review are manager-only.
- Catalogue reads are available to active agent/manager; writes are manager-only. Developer phone/email are returned and rendered to agents; FIELD-05 remains an explicit owner decision.
- Per-property showing feedback is restricted to the responsible agent. Finance actions are manager-only.
- Contact PII, task descriptions and interaction notes are native fixed-projection fields; custom-field visibility flags do not automatically classify or mask native fields.

### Owner decisions still open

- FIELD-04 whether a dedicated manager contact-detail endpoint is needed (UX/API decision).
- FIELD-05 developer phone/email visibility for agents.
- Issue #47 task status transition graph and correction permissions.
- Issue #48 eligible recipient set for per-task handoff; active-agent-only is recommended but not approved.
- Issue #49 lead lifecycle status/stage, transitions and exchange visibility/claim rules.

No expected test result was invented for any open decision. Existing tests remain authored/source evidence only unless separately marked as executed on the exact candidate.

### Remaining RC-0.3 work

1. Finish the 115 actual UI callsite → BFF route → Event Core branch → named action/read policy → repository scope mapping, including dynamic IDs, object keys and conditional methods.
2. Complete method/query/body/response projection mapping for each route and each relevant role.
3. Close the route-wide wrong-agent/wrong-parent/field-projection negative inventory, including attachment and deal relations.
4. Reconcile BFF query allowlists with Event Core validators for pagination, filters, sorting, saved-view method exceptions and response truncation.
5. Keep runtime/browser/negative-access acceptance NOT_RUN until the approved environment is available.

**No application code changed.** This update is documentation-only. No tests, CI, PostgreSQL, migrations, browser, deployment or real-data operation was run. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 23. RC-0.3 P0 mismatch: mounted operations bypass unresolved owner decisions — 2026-12-12

**Status:** `P0 SOURCE/GOVERNANCE MISMATCH CONFIRMED / NOT FIXED`.

The expanded authorization trace found two operations that Issues #47 and #48 explicitly hold behind owner decisions but that are currently wired into the active Event Core runtime.

### 23.1 Lead reassignment with per-task handoff — Issue #34 / #48

The owner-approved Issue #34 invariant is explicit: on reassignment, the manager chooses the recipient of every open task individually; task assignee is independent of lead owner and may differ from the new lead owner.

Current source does not satisfy this:
- UI `app.js` blob `36512927986af9112a7d62f71a73630362921d2d` maps every preview task to `newAssigneeId: targetAgentId`; there is no per-task recipient selection.
- BFF `event-core-auth-proxy.mjs` blob `b703583de24cfcb597e0994c64f333fb75816c71` allows GET/POST assignment route.
- Event Core HTTP `crm-http.mjs` blob `d2983036be63e98eae65f2454ea2733db8db58d9` mounts GET preview and POST assignment.
- Runtime `first-slice-crm-runtime.mjs` blob `6fe89bfd083bc60a65a36158eef16c5981ad1f31` injects active-agent-only task recipient eligibility. Issue #48 labels this Option A a recommendation, not an approved policy.
- Active server `server.mjs` blob `b6b4eb3979ea02dfc36f91c4b6ecf7445e054ce8` creates the CRM runtime and mounts its handler.

Issue #48 explicitly says not to implement or mount handoff until recipient eligibility is decided. The current composition therefore violates both the unresolved-policy gate and the owner-approved individual-recipient invariant.

### 23.2 Task status mutation — Issue #47

Current source:
- BFF allows PATCH `/api/crm/tasks/:id/status`.
- Event Core HTTP `crm-http.mjs` blob `d2983036be63e98eae65f2454ea2733db8db58d9` mounts the route, requires mutation verification and the named complete/cancel action, then calls the repository.
- Runtime `first-slice-crm-runtime.mjs` injects `statusTransitionPolicy: async () => true`.
- Task repository `task-scope-repository.mjs` blob `e5378364fd7cff677066da76ece7d2cdbaee6bd1` hard-codes `open → completed|cancelled` and current-assignee-only mutation.
- Issue #47 remains open and says the transition graph and per-transition permissions must be decided before the mutation route is mounted.

The conservative transition graph is implemented as if approved. The current source does not establish an owner decision about terminality, reopen/correction, manager exception or required completion evidence.

### 23.3 Release impact and disposition

Both are **P0 blockers** for RC-0.3 authorization closure and first-agency acceptance. They are not cosmetic defects and must not be hidden under “runtime verification pending”.

Required sequence:
1. Obtain owner decisions in Issues #47 and #48.
2. Keep the affected mutation capabilities unavailable until the respective decisions are recorded.
3. For reassignment, implement an independent recipient choice for each open task; do not force task recipient to equal new lead owner.
4. Inject only the owner-approved task recipient and status-transition policies.
5. Add route, repository and PostgreSQL acceptance for the approved behavior, including stale task set, concurrent role/state change, atomic rollback and cross-manager race where applicable.

The specialist evidence is recorded in `docs/security/KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md`, section 8 (updated commit `f6e7a7d3b85f058229b68084fc5c523e060d95c7`, blob `384f86142c8849921fe3bcfd4ddbd43cb2999be8`).

**No application code was changed.** No tests, CI, PostgreSQL, migrations, browser, deployment or real-data operation was run. Current release decision remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 24. RC-0.3 correction: owner comments exist; canonical policy reconciliation remains open — 2026-12-12

This section supersedes the statements in sections 22–23 that described the Issue #47 transition graph and Issue #48 active-agent recipient policy as simply unapproved.

Issue comment history was re-fetched:

- **Issue #47:** owner comment at 2026-11-01 12:59 approves ordinary transitions `open → completed` and `open → cancelled`; both are terminal; only current task assignee may perform them; same-state is a no-op; no generic reopen/restore; future correction requires a separate named action and owner decision. Later owner comment at 19:42 says the D-05 policy document records these as OWNER-APPROVED but the issue remains open pending decision-record reconciliation and acceptance.
- **Issue #48:** owner comment at 2026-11-01 12:59 accepts Option A (active agents only). Later owner comment at 19:42 says the issue body and D-05 decision record conflict, the issue remains open and assignment/handoff routes remain disabled pending reconciliation.
- **Issue #34:** owner-approved per-task handoff invariant remains clear: manager explicitly selects each open task's recipient individually; recipient may differ from the new lead owner.

### Corrected assessment

1. The repository's task transition guard matches the explicit Issue #47 owner decision comment. The runtime callback `async () => true` is permissive/redundant, but it does not bypass the repository's hard-coded transition guard. The blocker is not that the transition graph has no owner decision; it is canonical decision/issue reconciliation and the fact that the current active server mounts the route despite the later owner comment stating routes remain disabled pending acceptance.
2. The active-agent-only recipient rule has an explicit owner-acceptance comment, but canonical decision/issue status remains unreconciled. The current runtime injects that rule and mounts the assignment route despite the later owner comment's stop condition.
3. Independently of recipient eligibility, the current UI maps every open task's recipient to the new lead owner. This directly violates Issue #34's owner-approved individual-choice rule. There is no per-task recipient selector, and task executor is not treated as an independent decision in the UI.

**Status for both policy items:** `OWNER_DECISION_COMMENT_PRESENT / CANONICAL_RECONCILIATION_REQUIRED / ROUTE_ACCEPTANCE_OPEN`.

### Corrective order

1. Reconcile the 2026-11-01 owner comments into the canonical architecture decision register, D-05 policy artifact, Issues #47/#48 and Release Control. Do not ask the owner to decide the same question again unless the reconciliation reveals a genuine unresolved difference.
2. Keep the affected routes unavailable until D-03/D-04/D-05, HTTP security and acceptance gates are closed.
3. Correct the reassignment UI to collect an independent recipient for every open task, including retaining the current executor, while preserving the exact task-set/version contract and atomic transaction.
4. Remove redundant/permissive policy seams only as part of the bounded source correction after the decision record and route acceptance contract are reconciled.
5. Add route/repository/PostgreSQL acceptance. Execution remains prohibited until the approved disposable environment and explicit authorization are available.

Updated specialist artifact: `docs/security/KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md`, correction section 8.4, commit `4445278008e1a646c9ae326413d9af08226f032d`, blob `b74012030d05689aa94f31fa890ccf1391868e48`.

No application code changed. No tests, CI, PostgreSQL, migrations, browser, deployment or real-data operation was run. Release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 25. RC-0.3 route/caller continuation: BFF blocker and API projection gaps — 2026-12-12

**Historical status:** `SUPERSEDED BY §§28–30 AND §24 / SOURCE REPAIRS COMMITTED / ACCEPTANCE NOT_RUN`.

The next bounded slice of the 115-callsite trace is recorded in `docs/security/KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md`, section 9 (current blob `72a3a47e339af888bc96588cf8221752de7027d3`).

**Supersession note (2026-12-12):** Do not treat the malformed-BFF/module-load finding or the metadata, calendar-response and property-attachment findings below as current open source defects. The BFF structure and missing finance allowlist entries were repaired in §28; role-filtered metadata definitions were repaired in §29; `calendar.event.respond` named-action enforcement was added in §30; FIELD-02 property attachment scope was implemented under owner approval in §24. These repairs are source-level only: no parser, unit test, HTTP, PostgreSQL, browser or runtime acceptance has been run. Retain the original findings below as audit history, not as the current blocker list.

### Release-blocking finding

The active Local Admin server imports `src/event-core-auth-proxy.mjs` unconditionally. The current BFF file blob `5df82f401b8616b4cce3bef904ed81eba7a37eeb` closes its first exported proxy at line 262, then contains an orphaned route-array fragment at lines 263–283 and a second export declaration beginning at line 317. The source is syntactically invalid. This blocks Local Admin startup at module-load time; this conclusion is from static source structure, not a runtime reproduction. No syntax/startup command was run.

### Additional route and authorization findings

1. **Finance allowlist omission:** UI calls for unreconciled movements and commission-basis evidence add/revoke are not in the active first `CRM_ROUTES` array; their entries appear only in the orphaned fragment. The active resolver iterates the first array. Repairing syntax alone will not wire these calls.
2. **Metadata projection:** `GET /api/crm/metadata/objects` returns all field definitions/settings to agents; the UI hides some only after receiving the response. Repository-level role filtering is required. Hidden field values were not shown to be exposed by this finding.
3. **Calendar response:** attendee response is protected by mutation verification and repository attendee membership, but has no named-action check and no `calendar.event.respond` policy grant. Track as a named-action coverage gap, not as a demonstrated cross-user write.
4. **Property attachments:** agent reads for `parentType=property` verify only that the property exists; unlike lead/contact/deal attachments, they do not verify assigned-work/project scope. This remains FIELD-02 and requires owner policy.

### Required order

A. Repair the BFF module structure to one route array and one export; then separately authorize and run syntax/startup validation.
B. Add the two missing finance routes to the canonical BFF allowlist and reconcile its method/query contract with Event Core.
C. Filter metadata definitions at the repository/API boundary, not in the browser.
D. Decide whether calendar attendee response requires its own named action and enforce the decision.
E. Resolve FIELD-02 before changing property attachment read scope; add wrong-property negative coverage.

No application code changed. No tests, CI, syntax check, PostgreSQL, migrations, browser, deployment or real-data operation was run. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 26. RC-0.3 caller trace: buyer matching action-policy parity — 2026-12-12

The authorization inventory section 10 records the buyer-requirement and shortlist write paths. Their UI and BFF routes are connected to Event Core; mutation integrity is verified and the repository enforces current lead ownership/assignment, transaction and audit. The gap is narrower: these mutation routes do not invoke a named action, and the first-slice action policy has no buyer-requirement/shortlist capabilities.

**Disposition:** P1 / OWNER POLICY RECONCILIATION. Decide whether to model requirement save, shortlist add and shortlist update as explicit named actions, including eligible roles, then enforce the approved actions in the HTTP layer. This is not currently evidence of a cross-lead write or repository scope bypass.

The same trace confirms custom-field value writes have repository-side role, assignment and field-visibility enforcement; the earlier metadata finding is limited to definitions/settings returned by the object-list endpoint.

No application code changed and no tests/runtime operations were run. RC-0.3 remains open; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 27. RC-0.3 manager-control route trace — 2026-12-12

Authorization Inventory section 11 closes the static trace for the remaining manager-facing control/reporting surfaces: workflow automation and execution, KPI, operations overview, sales/marketing analytics, dashboard aggregation and marketing spend. Their UI routes are admitted by the active BFF allowlist, and server-side repositories/read models require an active manager principal. Mutations also use mutation-request verification; relevant writes are transactional/audited.

Page-layout and widget-config reads are intentionally available to active agents/managers as presentation configuration; writes remain manager-only. No underlying record-scope bypass was established from these presentation endpoints.

The remaining confirmed BFF route mismatch is bounded to the finance unreconciled-movements GET and commission-basis evidence add/revoke POSTs already listed in section 25: the Event Core handlers exist, but the routes are missing from the active allowlist and only appear in the orphaned malformed tail. The P0 BFF module-structure blocker still prevents treating any of these static routes as runtime-ready.

**RC-0.3 disposition:** the route trace for these control surfaces is complete at source level. Remaining work is remediation and negative-test evidence, not further expansion of WP-0.4. No application code changed and no tests/runtime operations were run.


## 28. P0 BFF source repair — 2026-12-12

The malformed orphaned duplicate tail in `apps/local-admin/src/event-core-auth-proxy.mjs` was removed. The canonical module now has one proxy export and one active CRM allowlist. The missing finance allowlist entries were added for unreconciled movements and commission-basis evidence add/revoke.

Application commit: `11da5e73be7fab6d426942e372b481303848a085`.

**Status:** source repair committed; syntax, unit, integration and startup validation remain pending. The file was re-fetched and inspected after the commit, but no parser/test/CI/runtime command was executed. Do not mark the P0 release gate closed until those checks pass. This does not change `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 29. P1 metadata field-definition projection repair — 2026-12-12

The object metadata list repository now filters field definitions server-side by the acting role and omits the internal `settings` object from list responses. Agent visibility uses `agentVisible`; manager visibility uses `managerVisible`. The manager-only single-object configuration path retains settings. Custom-field value access/write scope was not changed.

A focused negative test was added for hidden fields and settings omission for both roles.

Application commits:
- `94ba82591ab1db420fba0bf0fb454553133ba849`
- `0585f989579659c139a04d4a044405443a8d2371`

**Status:** source repair and test addition committed; tests and runtime acceptance pending. No test, CI, syntax, database, migration, browser, deployment or runtime command was executed. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 30. P1 calendar attendee response named-action enforcement — 2026-12-12

The calendar response route now enforces `calendar.event.respond` after request-integrity verification and before repository mutation. The capability is granted to agents and managers. The repository's scheduled-event and registered-attendee checks remain in place and unchanged.

Added route tests for absent, denied and allowed action authorization, plus policy coverage for agent, manager and admin.

Commits:
- `6bb7637f4bf526476e17beeaed960bef88c45375`
- `77cc0509cb4fa17eebfe616a50f3b61572da845b`
- `9cd89c3c116adb19d0d7db93a2272c46b2333293`
- `816013e08c95f43ca3a415119d5b3bae42a1ba30`

**Status:** source repair and tests committed; tests and runtime acceptance pending. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 24. RC-0.3 FIELD-02 property attachment scope closed at source level — 2026-12-12

**Status:** `OWNER POLICY APPROVED / SOURCE FIX COMMITTED / TESTS NOT_RUN / RUNTIME ACCEPTANCE OPEN`.

Owner approved assigned-work-only access for agents. General catalogue visibility does not grant access to property attachments.

- `crm-attachment-repository.mjs`: agent property reads now require either a canonical booked deal linked to a currently assigned lead, or a non-cancelled showing linked to the property where the agent is the current lead owner, responsible agent, or attendee. Only scheduled/completed showings qualify. Managers retain agency-wide property attachment reads. Agent property writes remain denied.
- `crm-attachment-repository.test.mjs`: added regression cases for assigned-deal access, assigned-showing access, a property outside assigned work, manager-wide access, and agent write denial. The fixture models the repository SQL contract; these tests have not been executed.
- Source commit: `ba0e46f70a6932c5f1dc8094824cd274961ca8ea`.
- Test commits: `d09c20235cabe2b8302c33803403068bde409b54`, `1b6aae36170f095d8984cd9376d770aec45ce267`, `3672d7dfd8d1cd98a302af7b4b5a1721ad281d1d`.
- Security inventory records the approved policy and negative cases.

**Verification boundary:** static source inspection only. No tests, CI, syntax check, PostgreSQL, migrations, browser, deployment or real-data operation was run. FIELD-02 is closed as a source/policy item only; runtime acceptance remains open and product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 31. RC-0.3 FIELD-03 former booking-agent read-only deal access — 2026-12-12

**Status:** OWNER POLICY APPROVED / SOURCE FIX COMMITTED / TESTS NOT_RUN / RUNTIME ACCEPTANCE OPEN.

Owner approved this boundary: the agent whose immutable booking_agent_id is recorded on a deal retains read-only access to that deal and its own history after lead reassignment. This does not grant access to the lead, contact, interactions, general timeline, or tasks outside the existing executor-OR-current-owner rule. Current lead owner and manager access is unchanged.

Implementation:
- deal-scope-repository.mjs: added getDealById with current-owner OR booking-agent scope; lead-linked deal listing remains current-owner-only.
- crm-http.mjs and BFF: added GET /api/crm/deals/:dealId only.
- deal-lifecycle-repository.mjs: former booking agent may list history; both transition code paths require write scope and deny the former agent.
- deal-document-register-repository.mjs: former booking agent may list/detail; create, transition and attachment-link operations require current-owner write scope.
- crm-attachment-repository.mjs: former booking agent may list/download attachments on their deal; upload, completion, review and delete remain denied.

Regression coverage added for deal-scope repository, HTTP direct-read route, lifecycle read/write separation, document register read/write separation and attachment list/download/write separation. Tests have not been executed.

Application commits:
- 8f6d8aaa32bf244d12822684b713ddbb5747a7fc, 59d7a49e3fdfce24d24695b3084e8d8fff6c2970 — lifecycle read/write scope;
- 20a78cb59f22f35d5af13b151ffd141e9efd72c5 — document register read/write scope;
- 5dcaeb7fe2c12e7ece3b9778063101de2bcda3b9 — deal attachment read scope;
- d5ce7c3945e3d7e41a11e2a1be493131fbd211e4 — direct deal lookup;
- 509399ef05fd780531bd9a30d952880056ccb9c1 — HTTP GET route;
- 95699ce74155cbedb8d346bcb1f0d31f23db243e — BFF allowlist.

Test commits:
- a7aa65c443685f8f338e67b4408e0faec265532a — deal scope;
- f1f253dd97a24ed7fb284bf60ecf9276368b8fd1 — HTTP route;
- 900863b842368886a194e3705edfb9f50a39a117 — lifecycle;
- 2726cd95e4eeb2977ba244ee085f9a79232c8cbb — document register;
- a1bcea6604aeab3ec8ff71f1263c8adf482cd32b, 4ff648305014590f2c8dfd329782cea09e81a5b1, 30256abc972c140d179f5125ab055dc9fda5580e — attachments.

**Verification boundary:** static source review only. No tests, CI, syntax check, PostgreSQL, migrations, browser, deployment or real-data operation was run. FIELD-03 is closed as a policy/source item only; runtime acceptance remains open and product remains INTERNAL_ONLY / NOT_RELEASE_READY.


## 32. RC-0.3 P0 reassignment UI: independent per-task recipient selection — 2026-12-12

**Status:** UI SOURCE CORRECTION COMMITTED / STATIC TEST AUTHORED_NOT_RUN / CANONICAL POLICY RECONCILIATION AND ROUTE ACCEPTANCE OPEN.

The manager reassignment flow previously set every open task's `newAssigneeId` to the new lead owner. This contradicted the Issue #34 owner-approved rule that the manager explicitly chooses each open task's recipient individually and that task executor is independent of lead owner.

The UI now:
- uses the manager-visible active-agent directory returned by `GET /api/crm/agents?limit=100`;
- asks for a separate recipient choice for every open task, showing the task, current executor and new lead owner;
- preselects the current executor when it remains in the eligible active-agent list;
- aborts the entire reassignment if any task choice is cancelled or invalid;
- submits the original task ID, expected executor and expected task version from the assignment preview, with only the recipient changed according to the manager's choice.

Source commit: `884365b4096de437fb25b3c38ebd2dfc2b7f7130`.
Static UI contract test commits: `93b149e282808715008b1763e0335604a7621e8a`, `bd3138fb610fb2f8ef690facd2659793984e4c4c`.

This is a bounded UI source correction only. It does not authorize mounting/using routes whose owner-comment stop condition remains unreconciled, nor does it close the canonical decision-record/issue reconciliation or PostgreSQL acceptance. Test and browser execution remain NOT_RUN. No CI, PostgreSQL, migration, deployment or real-data operation was run. Release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 33. RC-0.3 canonical task-policy reconciliation — 2026-12-12

**Status:** OWNER POLICY DECISIONS RECONCILED / ISSUES UPDATED / ROUTE AND RUNTIME ACCEPTANCE OPEN.

The stale policy contradictions in the architecture decision register, D-05 policy and Issues #34/#47/#48 are reconciled. The authoritative first-slice rules are:

1. Task status: current assignee only; `open → completed` and `open → cancelled`; both terminal in the ordinary command; same-state no-op; no generic reopen/restore/cross-transition; no manager override.
2. Handoff recipient: active employee with authoritative role `agent` at transaction-time revalidation; no manager/admin/operations exception; recipient may differ from new lead owner.
3. Reassignment: manager chooses each open-task recipient individually; no automatic bulk transfer; lead and task changes are atomic; unchanged eligible current executor is a no-op.

Updated canonical records:
- Architecture decision register commit `a48a93ccc12677e28437d2f604e94516cb5b28da`.
- D-05 policy commit `b87431e241df61cb4f783e99d5bbd99e6c0a5f8a`.
- Issue #34, #47 and #48 bodies each now carry superseding owner-decision addenda; issues remain open for implementation/acceptance rather than policy selection.

The previous section 32 statement that canonical policy reconciliation remained open is superseded by this section. The per-task UI correction is source-level only. Do not mount routes: D-03/D-04/D-05 production composition, actual HTTP acceptance, handoff-preview field approval, history/idempotency/audit retention, external `responsible_id` compatibility, full migration-chain and PostgreSQL acceptance remain open. No tests, CI, browser, PostgreSQL, migration, deployment or real-data operation was run in this step. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 34. RC-0.3 P0 active-server route-mount contradiction — 2026-12-12

**Status:** STATIC SOURCE FINDING / CONTAINMENT DECISION REQUIRED / NO RUNTIME EXPOSURE CLAIM.

The current candidate entrypoint `apps/event-core/server/src/server.mjs` composes the employee-auth runtime and CRM runtime and passes login, MFA, logout and CRM handlers to `createKeyHttpServer`. It then calls `server.listen` and logs that employee login + CRM API are mounted. The HTTP server forwards `/api/crm/*` to the CRM handler. This conflicts with the owner-approved stop condition repeated in this Release Control: protected CRM routes must remain unmounted until actual-server security acceptance and deployment boundary approval.

The source uses Node's plain `http` server. HOST defaults to `127.0.0.1` but can be overridden by environment. No evidence in this static review establishes actual TLS termination, trusted proxy/header stripping, firewall/listener reachability or whether a process is running. Therefore record this as **source-level route composition**, not a claim of externally reachable production exposure.

Related issue #46 has been updated with the same evidence and a containment decision request. Before any route acceptance:
- reconcile active server composition with the unmounted-route release gate;
- verify actual deployment host/TLS/proxy/network boundary;
- audit the complete CRM route surface and named action/resource/field scope;
- run approved actual-server positive/negative HTTP tests only in the explicitly authorized disposable environment.

Additional D-03 configuration gap: runtime config requires explicit operational values for password hashing, login rate limits, idle/absolute session expiry, MFA encryption/TOTP and allowed origins, but numeric session lifetime values remain an owner decision. Credential creation/reset requires an injected password policy; the repository intentionally does not choose minimum length. The earlier owner package recorded 12 characters; a later 15-character agent / 12-character manager-admin refinement remains unapproved. No value is inferred.

**No code change was made.** No server, tests, CI, PostgreSQL, migrations, browser, deployment or network probe was run. Because handler mounting is application-code behavior and current owner direction says routes must remain unmounted pending acceptance, the next application change requires explicit authorization. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.



## 35. RC-0.3 P0 containment: protected handler unmounting — 2026-12-12

**Status:** OWNER AUTHORIZED / SOURCE CHANGE COMMITTED / STATIC REVIEW ONLY / ROUTE ACCEPTANCE OPEN.

Following explicit owner authorization, the active Event Core entrypoint `apps/event-core/server/src/server.mjs` no longer creates or mounts the employee-login runtime or first-slice CRM runtime. The arguments `employeeLoginHandler`, `employeeMfaHandler`, `employeeLogoutHandler` and `crmHandler` are no longer passed to `createKeyHttpServer`. CRM-only attachment scanner/storage initialization and shutdown were also removed from this entrypoint; the underlying CRM/auth implementation files and repositories remain in the candidate unchanged.

The active entrypoint continues to compose ingress and voice handlers. Its startup log now explicitly states that CRM and employee-auth routes are intentionally unmounted pending security acceptance. This is a source-composition containment change, not proof of runtime route behavior or network isolation.

Source commit: `4a0edeeaf12ab39a28c8a0e553fc5033549e6287`.

**Verification boundary:** updated source was committed through GitHub and inspected statically only. No tests, syntax check, CI, server, database, migrations, browser, deployment or network probe was run. Actual-server negative HTTP acceptance must still confirm protected paths are absent; positive tests for the allowed ingress/voice surface and TLS/proxy/listener boundary evidence remain open. No route is authorized for production. Release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 36. RC-0.3 P0 local-admin fail-closed UI containment — 2026-12-12

**Status:** SOURCE CHANGE COMMITTED / STATIC REVIEW ONLY / AUTH AND CRM ROUTES REMAIN UNMOUNTED.

The local-admin page previously treated `runtime.authProxyEnabled === false` as permission to reveal the legacy local-demo shell and run its `/api/health`, `/api/dashboard`, `/api/leads`, `/api/tasks`, `/api/events` and `/api/audit` loading flow. That fallback contradicted the active-server containment decision: protected employee-auth and CRM handlers are intentionally unmounted, and the UI must not fall back to a demo workspace that resembles an available CRM.

The runtime-disabled branch in `apps/local-admin/public/auth-ui.js` now fails closed: it keeps `.app-shell` hidden, displays an explicit authorization-disabled state, hides the login form and states that the demo mode will not start. The page title and auth footnote in `apps/local-admin/public/index.html` now identify KEY OS and the pending security-acceptance state.

The legacy shell markup and its old event wiring remain in the source as an inert compatibility scaffold. They were not deleted because `app.js` still binds many of those DOM IDs at module evaluation time; removing the nodes without first separating/removing the legacy initialization would introduce a page-load exception. This step therefore prevents accidental display/use but does not complete the legacy-code deletion or prove browser behavior.

Commits:
- `61a7d3e39ffc21095e94ef3783b7793e3b05a769` — fail-closed runtime-disabled branch;
- `f1baeeee9167a91f80df6b2eb88336171f0f0242` — index title and access-state copy.

**Verification boundary:** GitHub source fetch and static text review only. No syntax check, tests, browser, server, CI, database, migrations, deployment or network probe was run. Auth-enabled behavior and actual browser presentation remain unverified. Do not reconnect auth/CRM routes as part of this UI correction. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 37. RC-0.3 P0 local-admin legacy demo bootstrap isolation — 2026-12-12

The legacy demo's static DOM event wiring, mutation handlers, hash navigation, initial view selection and `/api/runtime`-based `loadAll()` bootstrap in `apps/local-admin/public/app.js` are now guarded by an explicit opt-in condition: `document.documentElement.dataset.legacyDemo === 'enabled'`. The current `index.html` does not set that attribute, so the legacy demo is disabled by default. Shared utility functions and the authenticated CRM workspace implementation remain available; the CRM `keyos:authenticated` listener and its workspace handlers remain outside the legacy guard.

Source commit: `85a1b5d6cddf6cec1779ab6f9ab208015cb8ab3b`.

This is source-level isolation, not deletion of legacy code or proof of browser behavior. Do not set the opt-in attribute for the current candidate. Static GitHub re-fetch confirmed both guard boundaries, the legacy navigation/bootstrap placement inside the guards and the CRM auth listener outside them. No syntax check, tests, browser, server, CI, database, migrations or deployment were run. Auth/CRM routes remain unmounted; release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 38. RC-0.3 P1 legacy demo global state removal — 2026-12-12

Removed five demo-only top-level declarations from `apps/local-admin/public/app.js`: the legacy mutable `state` object, legacy lead/task status dictionaries, demo initials formatter and demo status-pill renderer. Retained the shared `esc`, `fmtDate`, `toast` and `request` helpers because the authenticated CRM workspace calls them. The CRM uses its own `crmState`; the former global demo state is not part of its data model.

Source commit: `1db5b2bd4c05ab1109a396763c55608a4ca2122d`.

Legacy demo function declarations remain dormant behind the explicit `data-legacy-demo` opt-in guard; the legacy demo is not a supported mode and must not be enabled. Full function deletion remains deferred until the remaining legacy-only call graph and HTML dependencies are isolated. Static text inspection only; no tests, syntax check, browser, server, CI, database, migrations or deployment were run. Release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 39. RC-0.3 continued route/role contract slices — 2026-12-12

**Status:** `PARTIAL / STATICALLY_TRACED / ROUTE MATRIX EXPANDED / NO RUNTIME ACCEPTANCE`.

The detailed route × role × UI matrix was extended through sections 14–22. Bounded source traces now cover:
- refreshed CRM UI callsite inventory and saved-view method/query parity;
- lead collection/detail/timeline/relations read paths;
- lead interactions and follow-up task creation;
- lead assignment/reassignment and per-task handoff payloads;
- buyer requirement, suggestions and shortlist;
- developer-confirmed deal creation and deal lifecycle;
- deal document register, file linking, upload/scan/review/download and signing evidence.

**Count correction:** the older §13 snapshot's 115-callsite count is stale. A refreshed scan of current `app.js` found 126 textual `crmRequest(` occurrences: one function declaration and **125 actual invocations**, across 113 distinct string expressions. The older 115 count must not be used as the current inventory total. Exact dynamic path expansion and complete route × role × field negative matrix remain open.

**Buyer-matching correction:** route matrix §19 initially said the repository had not been located. A direct active-branch source-directory listing identified `buyer-matching-repository.mjs`; §22 supersedes that specific statement. Its active-principal validation, manager/assigned-agent lead scope, row locking, catalogue-availability checks, shortlist showing evidence and audit writes are now statically confirmed. The repository is still not injected into the active candidate server.

**Deal-document findings:** document register and lifecycle repositories enforce deal/lead scope, versioned transitions, idempotency and audit writes. Attachment repository enforces parent scope, private signed-URL workflow, content/MIME validation, SHA-256, scanner clean-state promotion, manager review and evidence-retention checks. These are source properties only; storage/scanner configuration and actual operations are not accepted.

**Important source-state boundary:** active candidate `server.mjs` remains deliberately limited to ingress and voice handlers under RC-0.3 containment (§35). CRM/auth implementations and repositories remain dormant source capability; none of the audited UI routes is currently live through that entrypoint. The master readiness audit's former pre-containment composition statement was explicitly superseded in commit `e6ca3c3d9c8afe242b6cbe5f98b8331fe87273d9`.

Route matrix commits:
- `e94952106d6bd61204934005d5cb145f2f5f4fbe` — assignment/handoff;
- `b285631` — buyer matching UI/BFF/handler trace;
- `8e654a034e083d8b9f18f06981d200a758c07386` — deal creation/lifecycle;
- `a38fb430e99095b138b8349f4fdf060cc91170c5` — documents/attachments;
- `45673e4f0a77a0de988d4b703c309ac7ed944c77` — buyer-matching repository correction.

**Next execution:** continue RC-0.3 against the remaining exact UI callsites and negative role × record × field cases; do not jump to Gate 1 or runtime acceptance. RC-0.4 owner policy reconciliation and RC-0.5 read-only migration/runtime inventory remain ordered after RC-0.3. Current constraints remain in force: no tests, CI, PostgreSQL, migrations, browser, deployment or real-data operations. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 40. RC-0.3 calendar and showing workflow trace — 2026-12-12

**Status:** `STATICALLY_TRACED / METHOD-QUERY PARITY CONFIRMED / ONE RETRY-SAFETY GAP RECORDED / ACTIVE RUNTIME UNMOUNTED`.

Extended the route × role matrix through section 23. Calendar aggregate reads, event creation/update, attendee responses, showing attendance, per-property feedback, buyer-no-show recontact tasks and task status transitions have been traced from UI through BFF and Event Core into their repositories.

Confirmed source behavior:
- Agent and manager calendar read scopes are distinct; agent cannot query an arbitrary assignee.
- Showing creation requires concrete catalogue properties, an active responsible agent and active attendees; lead ownership is checked under lock.
- Showing schedule/details freeze at start; event state/version and terminal transition rules are enforced server-side.
- Attendance requires completed/ended showing; manager correction requires a reason and is blocked after downstream interactions, tasks or property feedback.
- Per-property feedback is responsible-agent-only, requires a held showing and linked property, and has versioned corrections/idempotency/audit.
- Buyer-no-show follow-up is restricted to the responsible active agent and at most one active follow-up task per event.
- Task reads permit assignee-or-current-lead-owner visibility, while status mutation requires current task assignee and only permits `open → completed/cancelled`; reopen is denied. UI status controls are agent-only.

**P1 reliability gap:** calendar event creation validates and records `requestId` for audit but does not implement command idempotency. A retry after an ambiguous network response can create duplicate meetings/showings and reminders. Section 23 records the exact source evidence and the recommended actor-scoped idempotency contract. No code change was made; this should be closed before runtime acceptance.

This is static evidence only. Active candidate server remains ingress + voice; CRM/auth remain deliberately unmounted. No tests, CI, PostgreSQL, migrations, browser, server, worker, notification delivery or deployment were run. RC-0.3 remains partial; current release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

Next: continue exact UI-callsite and negative role × record × field closure; do not jump to RC-0.4/0.5 or runtime acceptance ahead of the ordered release control.

## 41. RC-0.3 catalogue and metadata trace — 2026-12-12

**Status:** `STATICALLY_TRACED / ROUTE MATRIX §24 ADDED / CUSTOM-FIELD AUDIT GAP RECORDED / NO RUNTIME ACCEPTANCE`.

Traced the real-estate catalogue, record browser, custom fields, field presentation, page layouts and widget configuration from UI through BFF/Event Core to repositories.

Confirmed: catalogue reads are available to active agents/managers; catalogue mutations are manager-only and audited, with property history. Record browser repositories apply current lead ownership or task assignment scopes. Agent custom-field access is restricted to owned leads and role-visible fields; value writes hold a shared row lock against reassignment. Manager configuration writes use expected-version checks. Manager task/contact detail mutations have audit writes.

**P1/P2 policy gap to resolve before acceptance:** custom-field definition changes, field presentation changes and custom-field value updates have no explicit audit/history write in the inspected repository. Page-layout/widget-config updates likewise have version checks but no visible audit. Define and implement the required administrative/data-change audit policy before exposing these capabilities to a live agency. No code change was made.

No agency/tenant discriminator was confirmed in the inspected catalogue/metadata SQL. If shared-database multi-agency operation is in scope, tenant isolation remains an explicit schema/policy acceptance item.

Detailed evidence is in Route matrix §24. Active candidate server remains ingress + voice; CRM/auth remain deliberately unmounted. No tests, CI, database, migrations, browser, deployment or real data operations were run. RC-0.3 remains partial; release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

Next: continue remaining exact UI routes and negative role × record × field cases, then reconcile the identified source gaps in their planned roadmap order.

## 42. RC-0.3 analytics, KPI and marketing trace — 2026-12-12

**Status:** `STATICALLY_TRACED / ROUTE MATRIX §25 ADDED / MANAGER-ONLY SOURCE POLICY CONFIRMED / NO RUNTIME ACCEPTANCE`.

Traced sales analytics, marketing attribution/spend, dashboard widgets and KPI plans. UI/BFF/Event Core method and query contracts match in the inspected callers. Repositories require active manager principals. KPI plans preserve historical versions, serialize by agent/month, enforce actor-scoped idempotency and audit plan creation. Marketing spend validates positive decimal/currency/date and audits creation. Sales and marketing reports have bounded UTC date windows; dashboard comparison uses an equal-length preceding period.

**Scope gate:** report repositories aggregate database-wide records and no explicit agency/tenant discriminator was confirmed in the inspected SQL. This is safe only with a single-agency database boundary. Shared-database multi-agency deployment requires explicit tenant partitioning and report filters before release.

Detailed evidence is in Route matrix §25. Active candidate server remains ingress + voice; CRM/auth remain deliberately unmounted. No tests, CI, database, migrations, browser, deployment or real data operations were run. RC-0.3 remains partial; release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

Next: continue remaining operational notifications, workflow automation and finance route families in roadmap order; do not activate the CRM runtime during this source audit.

## 43. RC-0.3 notifications and workflow automation trace — 2026-12-12

**Status:** `STATICALLY_TRACED / ROUTE MATRIX §26 ADDED / MANAGER-ONLY WORKFLOW ACTIONS CONFIRMED / NO RUNTIME ACCEPTANCE`.

Traced notification reads/read receipts, manager operations overview, SLA policy preview and manager-configured workflow definitions/execution. UI/BFF/Event Core method and query contracts match. Notifications are recipient-scoped; read receipts are per principal. Operations overview is manager-only and reports recorded CRM facts, not an inferred agent-quality score.

Workflow definitions support a fixed registry of audit-event triggers and only two actions: in-app notifications to active managers or the current assignee. No external messaging or direct lead/task mutation is enabled. Definitions and policy changes are audited; create is idempotent and workflow runs/recipient notifications are unique. Policy preview only returns candidates; it does not mutate records.

**Operational caveat:** the inspected workflow execution is a manager-triggered bounded batch, not proof of an autonomous background scheduler. Worker scheduling, lock contention, crash recovery and multi-instance operation remain acceptance items.

Detailed evidence is in Route matrix §26. Active candidate server remains ingress + voice; CRM/auth remain deliberately unmounted. No tests, CI, database, migrations, browser, deployment, scheduled worker or notification delivery was run. RC-0.3 remains partial; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

Next: finance route family and its action policies, idempotency, evidence, reconciliation and reversal controls; then return to the remaining negative role × record × field cases.

## 44. RC-0.3 Finance route and control trace — 2026-12-12

**Status:** `STATICALLY_TRACED / ROUTE MATRIX §27 ADDED / CORE FINANCE AUDIT TRIGGERS CONFIRMED / EVIDENCE-LINK AUDIT GAP OPEN / NO RUNTIME ACCEPTANCE`.

Traced Finance UI routes through BFF, Event Core handlers, read models, command repository and migration 012. Route/method/query contracts match, including expense-payment route. Finance reads require manager `finance.read`; writes require explicit manager action grants from the trusted authorization runtime. Source invariants cover confirmed commission basis/evidence, booking-agent allocation, expense/payment separation, positive directional cash movements, idempotency, evidence-backed one-way reconciliation and amount-bounded reversals. Migration 012 provides shared audit triggers and delete/truncate protection for commission bases, expenses and movements.

**Historical finding superseded by later migrations:** migration `067_commission_basis_attachment_evidence.sql` adds an AFTER INSERT audit trigger for evidence links, and migration `069_commission_evidence_revocation.sql` adds an AFTER INSERT audit trigger for revocations. The financial link/revoke decisions therefore have dedicated audit events; the attachment scan audit is separate. A narrower request-correlation defect remains and is recorded in §47.13.

Detailed evidence is in Route matrix §27. Active candidate server remains ingress + voice; CRM/auth remain deliberately unmounted. No tests, CI, database, migrations, browser, deployment or real financial operations were run. RC-0.3 remains partial; release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

Next: reconcile these source-level gaps in the ordered roadmap and finish the remaining negative role × record × field inventory; do not activate runtime ahead of the security gate.

## 45. RC-0.3 authorization inventory reconciliation — 2026-12-12

**Status:** `CURRENT-SOURCE RECONCILED / POLICY DECISIONS UPDATED / REMAINING ACTION AND FIELD GATES OPEN / NO RUNTIME ACCEPTANCE`.

Rechecked the security inventory against current candidate source and owner decision records. Corrected stale security statements:
- FIELD-02 property attachment scope is implemented: agent reads only through current assigned deal/showing work; manager reads agency-wide; agent writes denied.
- FIELD-03 former booking-agent access is implemented as read-only for the specific booked deal and its deal-owned lifecycle/document/attachment history.
- Issue #47 task status graph is owner-approved and hard-enforced in the repository.
- Issues #34/#48 task handoff recipient policy is owner-approved; active agents only, manager chooses each task recipient individually, recipient may differ from new lead owner.
- Metadata field definitions are role-filtered; BFF canonical route array is repaired and includes the missing finance paths; calendar attendee response has a named action.

**Remaining authorization decisions/gaps:**
1. Buyer requirement and shortlist mutations have manager/current-owner repository scope but no dedicated named action gate in the HTTP handler. Decide exact action grants before runtime acceptance.
2. FIELD-05 developer phone/email projection remains unresolved.
3. Issue #49 lead lifecycle and exchange policy remains unapproved; do not infer status/stage mutations.
4. Native PII/free-text projection needs complete role × object × field assertions.
5. Confirm single-agency database boundary or implement tenant isolation before shared-database multi-agency deployment.

The current candidate server still composes ingress + voice only. The first-slice CRM/auth runtime remains deliberately unmounted. Dormant policy callbacks are not active route exposure.

Detailed corrections are in Security Inventory §16 and Route matrix §28. No tests, parser, CI, server, database, migrations, browser, deployment or network probe was run. Existing test source is not evidence of current-candidate passing status. RC-0.3 remains partial; release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

Next: close the remaining owner/policy decisions and native-field projection inventory, then continue RC-0.3 route/action negative coverage in roadmap order. No runtime activation until the security gate is separately accepted.

## 46. RC-0.3 native-field projection and single-agency scope reconciliation — 2026-12-12

**Status:** SOURCE PROJECTIONS MAPPED / FIELD-05 AND FREE-TEXT POLICY OPEN / NO RUNTIME ACCEPTANCE.

Current source projections were mapped by role for leads, contacts, tasks, interactions, deals, real-estate catalogue and attachments. Key findings:
- Lead list/detail includes contact name, phone and email for assigned agents and agency-wide managers; agent contact detail remains linked-lead scoped.
- Task descriptions and interaction notes are unredacted free-text response fields; content/retention policy needs owner decision.
- Dedicated deal read model exposes booking and property/project metadata but not commission/payment detail.
- Developer phone/email are returned to both roles; FIELD-05 remains an explicit owner decision.
- Attachment list includes filename and review note, while storage keys/signed URLs are not part of the list projection.

**Scope correction:** D-02 already owner-approves one agency / one legal entity and rejects multi-tenancy. Remove multi-tenant partitioning as a release blocker; preserve cross-agent isolation and manager agency-wide scope acceptance.

Detailed matrix and required negative-response assertions are in Security Inventory §17 and Route matrix §29. Remaining RC-0.3 work includes explicit FIELD-05 decision, free-text policy, buyer-matching named-action decision, lead lifecycle Issue #49 and full route/action negative coverage. No source/UI behavior changed; no tests, parser, CI, server, database, migrations, browser, deployment or network probe was run. Release remains INTERNAL_ONLY / NOT_RELEASE_READY.

## 47. RC-0.3 mutation/action authorization reconciliation — 2026-12-12

**Status:** NAMED-ACTION COVERAGE PARTIAL / ADDITIONAL MUTATION FAMILIES REQUIRE OWNER POLICY / CRM STILL UNMOUNTED.

Source review confirms explicit action checks on the principal lead, interaction, calendar, task, deal-document and finance mutation families. Missing operation-specific `authorizeAction` checks were identified in buyer matching/shortlist, saved views, metadata/schema/relation/widget configuration, workflow automation and KPI-plan mutation branches. Request-integrity checks and repository ownership checks do not replace a named capability decision.

No permission names or grants were invented and no source behavior changed. The complete gap inventory and acceptance requirements are in Security Inventory §18 and Route matrix §30. Issues #49 (buyer lifecycle) and #50 (exchange preview/claim/task behavior) remain open design gates. Keep lifecycle/exchange operations unmounted until their decisions and negative tests are complete. No tests, parser, CI, server, database, migrations, browser, deployment or network probe was run; release remains INTERNAL_ONLY / NOT_RELEASE_READY.

### 47.1 Extended mutation-path findings

The extended pass additionally identifies missing named-action checks in candidate handler branches for deal creation, marketing-spend creation, workflow run, notification mark-read and KPI-plan creation. Recontact-task creation and property-feedback do have named action checks. These remain static source findings only; they do not imply route activation or runtime reachability.

### 47.2 Full-surface mutation inventory extension

RC-0.3 source review now covers attachment, catalogue, task/contact detail, saved-view, relation/schema, widget/layout/custom-field, workflow, notification, KPI, marketing spend and deal-create mutation families in addition to the earlier gaps. The finance expense-payment branch reuses `finance.movement.record` and needs an owner-approved semantic decision. Manager gates and repository checks remain valuable independent controls but do not by themselves close the named-capability policy. See Security Inventory §18.6–18.8 for route families and the required closure record.

### 47.3 RC-0.3 capability decision register

The extended mutation inventory is now translated into a proposed named-action taxonomy in Security Inventory §18.9. This closes the naming/discovery portion of RC-0.3, not the authorization gate. Every proposed action/role pair remains NOT_APPROVED; `authz.mjs` was not changed and no new grants are active. Next closure step is owner approval of actor roles/resource semantics, followed by wiring the approved checks and authoring route-wide negative tests. The finance expense-payment route's reuse of `finance.movement.record` is explicitly flagged for a separate least-privilege decision.

### 47.4 D-05 owner-policy reconciliation

RC-0.3 now reconciles the proposed mutation taxonomy against the existing owner-approved D-05 decisions. Only already-approved capability keys may proceed toward wiring, and only after D-03/D-04, actual HTTP, repository-scope and negative-test gates. Extended mutation families without explicit owner approval remain blocked/unmounted; no permissions were added. Issues #49/#50 and FIELD-05 remain open dependencies. See D-05 §10 and Security Inventory §18.10.

### 47.5 RC-0.3 delegated-authorization call-graph correction

A targeted trace corrected the classification of three action paths:
- Deal contract confirmation is protected by the runtime-injected `authorizeConfirmSigned` repository callback using `deal.contract.confirm_signed` and deal resource scope; it is not a missing handler-level action check.
- Expense payment is authorized as `finance.movement.record` for the forced `expense_payment` outflow. A distinct payment capability is not owner-approved and must not be added without a decision.
- Lead assignment's isolated repository proof enforces `lead.assign` / `lead.reassign` transactionally, but the canonical first-slice runtime does not compose that repository/runtime into the CRM handler. The active server remains ingress + voice; assignment is not live.

This corrects the earlier handler-only inventory. It does not close actual HTTP/DB acceptance or authorize route mounting. See Security Inventory §18.11 and Route matrix §30.5.

### 47.6 RC-0.3 lead-read capability enforcement

Closed a concrete D-05 source gap: lead list and single-lead detail now invoke the exact owner-approved named read capability before repository access (`lead.read.assigned` for agents; `lead.read.agency` for managers). Missing policy, wrong capability, unknown role and policy failure fail closed. Existing SQL record scopes remain independently required.

Source commit: `90d8c8fadd3821620c851b6edd7f9dead0be4103`.
Test-source commit: `44646898c4727c1fe4cc528a3a58a176a356375e`.
Tests were authored but NOT RUN. No UI, active server composition, database, migration or deployment changes. RC-0.3 remains partial pending remaining route/action/field negative coverage and later actual acceptance.

### 47.7 RC-0.3 contact/task read-action enforcement

Closed two further D-05 source gaps using existing owner-approved capabilities only:
- `contact.read.via_assigned_lead` now gates agent contact detail and is scoped to the linked lead.
- `task.read.visible` now gates agent task list/detail; detail includes the task resource ID.
Both actions are agent-only. Missing policy or denied role fails before repository access; repository SQL scope remains independently required.

Commits: `1afc37b` (policy), `1b1bd35` (HTTP), `46e1494` (test source). Tests not run; no route mounting or runtime acceptance.

### 47.8 RC-0.3 finance read action enforcement

Closed the finance GET action gap using the existing owner-approved `finance.read` capability. All finance read-model routes now check this named capability (manager-only) before repository access. No new capability was invented; finance write actions remain separate.

Commits: `1ab9da2`, `c5c6f71`; test source `b901177`. Tests not run. RC-0.3 remains open.

### 47.9 RC-0.3 attachment/catalogue read-scope reconciliation

Confirmed repository-level attachment parent scope and projection controls, including current assignment, former booking-agent read-only deal access, property deal/showing scope, manager agency-wide access, available-state download authorization and audit, and manager-only review queue/review. Existing repository test source covers these boundaries; not executed.

No new attachment mutation capabilities were introduced because D-05 does not approve them. Catalogue reads remain principal-validated and projection-based; writes are manager-only. Developer phone/email are still returned to agents: FIELD-05 remains unresolved and blocks release. No source behavior changed; no tests or runtime operations performed.

### 47.10 RC-0.3 remaining read-route policy gates

Completed a source-level pass over calendar, analytics, KPI, global search, notifications, saved views, catalogue and metadata. Named D-05 reads already wired are lead, contact, task and finance reads. Several other routes have repository-level record scopes but no owner-approved named read key; they must not be assigned invented capabilities.

Release blockers clarified:
1. Owner decision for manager access to sales/marketing analytics, dashboard widgets and KPI performance. Current repository checks are manager-only, but D-05 §10 leaves broad dashboards with client data undecided.
2. Owner decision on calendar read policy; existing calendar event mutation capabilities do not imply read access.
3. FIELD-05 must explicitly cover developer phone/email in both catalogue and global-search projections. Global search currently does not agent-filter developer/project/property branches and returns developer contact fields.
4. Add route-wide negative authorization tests after those policy decisions; current HTTP tests do not cover the full missing/wrong/throwing-policy matrix for these read families.

Repository scope findings remain separate: calendar tasks/events have agent/manager SQL scopes; global search scopes CRM lead/contact/task/deal records for agents; notifications are recipient-scoped with manager operational/KPI items; saved-view metadata has personal/shared ownership rules. No source/UI changes or new grants. Tests not run. Release remains INTERNAL_ONLY / NOT_RELEASE_READY.

### 47.11 RC-0.3 buyer matching and lead-to-deal action gates

Completed targeted route-to-repository trace for buyer matching and lead-to-deal booking.

**Confirmed source controls:** buyer matching is current-lead-owner scoped for agents and agency-scoped for managers, uses row locks/transactions and audit writes; deal booking locks the lead, requires an active booking agent equal to the current lead owner, validates canonical project/property references and uses actor-scoped idempotency. The booking command records an external developer-confirmed booking; it does not reserve inventory.

**Unclosed release gates:**
1. Buyer requirement/shortlist GET and mutation routes lack named D-05 action checks. Current policy has no approved read/write keys. Owner must decide actor roles, resource scope and separate read/write grants; then wire exact actions and add HTTP negative tests.
2. Deal booking POST is manager-role + request-integrity gated and has a runtime callback for manager/current-owner booking agent, but no approved `deal.create` named action. Owner decision and action wiring required.
3. The audit source is verified: migration `011_crm_deals.sql` installs an AFTER INSERT trigger that writes `deal.booked` into `key_audit_events` in the same transaction. PostgreSQL execution/rollback behavior remains untested.
4. Keep lifecycle/exchange behavior in Issues #49/#50 unimplemented and unmounted until their separate owner decisions are closed.

BFF patterns are present but do not confer permission. Active Event Core still does not mount employee-auth/CRM. No source/UI changes; tests not run. RC-0.3 remains partial, release remains INTERNAL_ONLY / NOT_RELEASE_READY.

## 47.12 RC-0.3 current-source and historical-blocker reconciliation — 2026-12-12

A re-fetch of the current branch resolved several apparent contradictions in the release log:

- The malformed Local Admin BFF finding in §25 is historical. Current `event-core-auth-proxy.mjs` blob `7f34356ef23bf123764fa50c8633279c6b2acea3` is a single-export module and its active canonical CRM route array includes the unreconciled-movements and commission-basis evidence routes. Source repair is recorded in §28; syntax/startup validation remains NOT_RUN.
- The metadata list projection issue is source-repaired in §29; calendar attendee response named-action enforcement is source-repaired in §30; FIELD-02 property attachment scope is source-repaired in §24. Those old §25 findings must not be repeated as open source defects.
- Current Event Core entrypoint `server.mjs` blob `fa1c628c6ddf0252d1530e1fcecb08eaad9f623f` composes ingress and voice only. It does not instantiate employee-auth or CRM runtimes and logs that protected routes are intentionally unmounted. This is consistent with containment §35 and supersedes the pre-containment mounted-source finding in §34. It is still static source evidence, not proof of actual listener/network isolation.
- Issues #49 and #50 remain distinct owner-policy gates. Issue #49 has no subsequent owner decision comment beyond the 2026-10-31 boundary note: lifecycle status/stage graph, transition actors, completion evidence, close reasons, working calendar and no-answer automation remain unresolved. Issue #50 confirms only that generic manager lead-read includes inactive leads without contact PII/tasks/history; it does not approve an exchange-specific preview, agent claimant eligibility, former-owner reclaim, manager override or task behavior on claim.

**Current RC-0.3 implication:** do not spend another pass repairing the already-fixed BFF syntax or re-auditing the four repaired findings. Continue exact route/caller/payload/projection closure and the remaining owner-policy gaps. Candidate handler/BFF routes remain dormant while the active server keeps auth/CRM unmounted.

No source or UI behavior changed. No parser, tests, CI, server, database, migrations, browser, deployment or network probe was run. Release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 47.13 RC-0.3 finance evidence audit request-correlation correction — 2026-12-12

A targeted re-fetch of the current finance repository and migrations corrected the earlier audit-gap classification in §44.

**Confirmed:**
- Migration `067_commission_basis_attachment_evidence.sql` installs an AFTER INSERT trigger on `key_finance_commission_basis_evidence`, emitting `finance.commission_basis.evidence_linked`.
- Migration `069_commission_evidence_revocation.sql` installs an AFTER INSERT trigger on the append-only revocation table, emitting `finance.commission_basis.evidence_revoked`.
- Revocation audit uses the exact `NEW.request_id` from the revocation command.
- Evidence-add repository writes the command's `requestId` into `link_request_id`; however, migration 067's trigger currently selects `last_request_id` from the commission-basis row and uses that value for the evidence-link audit event. For later evidence additions this is the commission-basis command correlation, not the current link command's `link_request_id`. Initial evidence links created with the commission basis have no per-link request ID and need an explicit fallback rule.

**Source/schema correction already present:** forward migration `070_commission_evidence_replacement.sql` adds `link_request_id` and `idempotency_key`, and replaces the migration-067 audit function with `COALESCE(NEW.link_request_id,basis_request_id)`. This correctly uses the per-link request ID for later additions and falls back to the commission-basis request ID for initial evidence inserted with the basis. `finance-repository.mjs` supplies the command request ID to `link_request_id`. No additional source or migration change is indicated by this trace. Remaining work is acceptance only: verify migration ordering/manifest inclusion, assert exact request correlation for both initial and later links, and prove audit failure rolls back the evidence insert in PostgreSQL. No new audit event type or permission is required.

The prior statement that no evidence-link/revocation audit exists is withdrawn. Revocation audit correlation is already exact at source level. No source or SQL was changed in this pass; no tests, parser, CI, PostgreSQL, migrations, browser, deployment or real-data operation was run. RC-0.3 remains partial; Finance acceptance remains NOT_RUN; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 47.14 RC-0.3 migration-runner and source-manifest parity trace — 2026-12-12

Targeted static trace of Event Core migration execution and candidate manifest:

- `scripts/migrate-event-core.mjs` discovers migration files dynamically from `server/sql`, filters numeric SQL migration names, sorts by numeric prefix then filename, verifies SHA-256 for already-applied migrations, rejects unknown recorded migration filenames, requires explicit disposable/staging target plus `KEY_EVENT_CORE_ALLOW_MIGRATIONS=1`, wraps each migration and its history insert in a transaction, and rolls back on failure.
- Manual preflight files are excluded from automatic execution. Four existing data-sensitive migrations have explicit confirmation gates. Production migration target is rejected by source guard.
- Migration `070_commission_evidence_replacement.sql` is in the discovered SQL directory and overrides the older 067 evidence-audit trigger with per-link `NEW.link_request_id` and initial-basis fallback. The prior §47.13 request-correlation defect is therefore source-resolved; only DB acceptance remains.
- The checked-in `BRANCH_MANIFEST.json` declares `created_at: 2026-10-25` and currently records only 10 Event Core SQL files, ending at `008_scope_list_order_indexes.sql`, while the live candidate SQL directory contains migrations through `073_signed_contract_evidence_database_validation.sql` and additional later-numbered files. The manifest is historical/stale relative to the current candidate source tree; it must not be used as evidence of current SQL source parity.
- Do not hand-edit or regenerate the branch manifest during RC-0.3. RC-0.5 must regenerate the manifest/normalized source artifact from the exact frozen candidate tree and verify every file path, byte count and SHA-256 against that tree, including all SQL migrations and runtime/test files. Any parity mismatch blocks packaging/release.

No source or UI changes. No tests, CI, parser, database, migrations, browser, deployment or network probes were run. Migration runner findings are source inspection only; runtime rollback/checksum behavior remains NOT_RUN. RC-0.3 remains partial and release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 47.15 RC-0.3 calendar response and unapproved mutation route reconciliation — 2026-12-12

Current-source trace across `crm-http.mjs`, `crm-calendar-event-repository.mjs`, `crm-saved-view-repository.mjs`, `crm-notification-repository.mjs`, and D-05 §10:

1. **Calendar attendee response is source-wired.** The HTTP handler verifies mutation request integrity and requires the already-approved `calendar.event.respond` action scoped to the event before repository access. The repository locks the event and attendee rows, requires a scheduled event and actual attendee membership, and writes the response audit event. This closes the old Security Inventory §9.4 source finding. HTTP tests and actual-runtime acceptance remain NOT_RUN.
2. **Saved-view mutations remain unapproved.** POST create, PATCH update, PUT default and DELETE verify request integrity; repository ownership rules constrain personal/shared views and manager-only team defaults. D-05 §10.2 explicitly does not approve saved-view create/update/default/delete. Do not invent capabilities or mount these writes before an owner decision.
3. **Notification mark-read remains unapproved.** The POST route verifies request integrity and repository mutation is recipient-key scoped, but D-05 §10.2 does not approve the operation or a named action. Keep it unavailable in protected runtime until owner approval and action enforcement.
4. Saved-view metadata reads and recipient-scoped notification list reads remain separate from these write decisions; neither read visibility nor CSRF is mutation authority.

No source or UI changes; no permissions invented. Tests, parser, CI, server, database, migrations, browser, deployment and real-data operations were not run. Candidate CRM remains deliberately unmounted; RC-0.3 remains partial and release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.
## 47.16 RC-0.3 approved action-map delegated-call reconciliation — 2026-12-12

A static comparison of the current 36 approved action keys in `authz.mjs` against direct literals in `crm-http.mjs` left two approved keys without direct HTTP literals. Both were traced to deliberate fail-closed delegated call paths:

- `lead.reassign`: `first-slice-crm-runtime.mjs` composes `createLeadAssignmentRuntime` and injects it into CRM HTTP. `lead-assignment-repository.mjs` re-reads/locks assignment state, derives `lead.assign` versus `lead.reassign`, and invokes the required authorization callback within the transaction.
- `deal.contract.confirm_signed`: `first-slice-crm-runtime.mjs` injects `authorizeConfirmSigned` into `createDealLifecycleRepository`; repository requires manager role and exact deal-scoped callback approval before signed transition.

The two absent direct literals are therefore not missing authorization checks. This closes the static call-graph discrepancy only; it does not prove that the protected runtime is mounted or accepted. The other approved action keys have direct HTTP-source references and are covered by the route-by-route findings above. String comparison is only a navigation aid and not a substitute for route-level tests.

No source or UI changes. No tests, parser, CI, server, database, migrations, browser, deployment or real-data operation was run. RC-0.3 remains partial; release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 47.17 RC-0.3 FIELD-05 UI-to-API projection closure trace — 2026-12-12

The current branch was traced end-to-end across `apps/local-admin/public/app.js`, `crm-http.mjs`, `real-estate-catalog-repository.mjs`, `crm-global-search-repository.mjs` and D-05 §10.3.

**Confirmed exposure path:**
1. The catalogue panel loads developer records for agents as well as managers.
2. The selected developer detail generically renders every returned field except IDs and audit timestamps. The server developer projection includes `phone` and `email`; both are therefore visible to agents.
3. The HTTP GET catalogue path does not apply role-specific field masking; the repository accepts active agent/manager principals and uses the same developer SELECT for both.
4. Global-search developer SQL matches on phone/email, even though its result subtitle omits the values. The UI renders the result row and routes a selected developer to catalogue detail, where the full phone/email projection is rendered. Search matching itself is therefore a discovery side channel.

Manager-only create/edit controls do not mitigate the read exposure.

**Release decision required (FIELD-05 remains OPEN):** owner must explicitly decide agent permission for (a) viewing developer phone/email in catalogue detail, (b) searching by these fields, and (c) opening a global-search match into a detail containing these fields. Do not choose allow or deny/mask by inference. After approval, implement role-specific server-side projection and matching behavior; UI-only hiding is insufficient. Add repository/HTTP positive and negative assertions for agent versus manager.

No source or UI change was made because the owner decision is unresolved. Tests, parser, CI, server, DB, migrations, browser, deployment and real-data operations were not run. CRM remains unmounted; RC-0.3 remains partial and release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 47.18 RC-0.3 buyer matching and deal booking route authorization — 2026-12-12

Candidate runtime composition and HTTP handlers were rechecked against D-05 and current Issues #49/#50.

**Buyer matching:** the repository is composed and injected into candidate CRM HTTP. Suggestions/read and buyer requirement GET have no named action check; requirement PUT and shortlist POST/PATCH only verify mutation request integrity before repository calls. Transactional locks, lead scope and audit writes do not authorize the HTTP operation. D-05 §10.2 leaves buyer requirement/shortlist mutations unapproved and contains no approved buyer-matching action contract.

**Deal booking:** lead-to-deal POST is manager-role gated and request-integrity protected, but there is no owner-approved `deal.create` named action. The repository separately checks current lead owner / booking-agent consistency and transactional idempotency; those controls do not replace named HTTP authorization.

Issues #49 and #50 remain OPEN and still prohibit source/schema/route activation pending owner decisions for lifecycle transitions, completion evidence, calendar, exchange preview fields, claimant eligibility, manager exchange view, and task behavior on claim.

**Disposition:** do not add guessed capability names or role grants. Keep buyer-matching and deal-create routes unmounted until the owner approves action names, actors, scopes and read projections. Then enforce named actions before repository access and add HTTP negative tests. No source/UI change. Tests, server, DB, migrations, browser, deployment and real-data operations not run. Candidate CRM remains unmounted; release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 47.19 RC-0.3 calendar event create retry gap — 2026-12-12

Exact create path rechecked in current branch:
- UI create handler generates crypto.randomUUID() inline on every submit; it does not persist the key across retries.
- BFF forwards POST /api/crm/calendar/events.
- Event Core validates requestId and passes it to calendarEventRepository.create().
- Repository inserts event, attendees, property links, audit row and meeting reminders in one transaction. The request ID is written only to audit correlation; there is no actor-scoped idempotency ledger, payload fingerprint, replay result or unique constraint in the create command.

A single attempt is transactional, but an ambiguous network response followed by retry can create duplicate meetings/showings and reminders. This is a confirmed P1 reliability defect, not an authorization gap; the approved calendar.event.create action remains in place.

**Required closure before runtime acceptance:** actor-scoped idempotency key + canonical payload hash + stored original result; same-key/same-payload replay returns original event; same-key/changed-payload conflicts; event, attendee/property links, audit, reminders and idempotency record commit atomically. UI retains key across retries and rotates after definitive success or a new intentional form session. Test concurrent replay, retry after commit, changed payload, actor isolation and rollback on each transactional failure. Implement alongside a designed SQL migration and migration-chain inventory; do not add a partial in-memory or audit-only fix.

No source change. No tests/parser/CI/server/DB/migration/browser/deployment/real-data operations. CRM remains unmounted; RC-0.3 remains partial and release remains INTERNAL_ONLY / NOT_RELEASE_READY.

## 47.20 RC-0.3 attachment mutation authorization contract gap — 2026-12-12

The current candidate Event Core exposes attachment upload-intent, upload completion, manager review and delete mutations. Each route verifies mutation request integrity, but none invokes the D-05 named action authorizer. The repository applies additional parent record scope, upload state and role checks: agent writes are possible for eligible lead/contact/deal parents; property writes and review are manager-only; delete checks signed-contract and commission-evidence references.

D-05 has not approved generic attachment upload-intent, completion, review or delete action keys. These repository constraints do not create an owner-approved action grant. This is a candidate authorization-contract blocker. Keep these mutations out of the active mounted surface until the owner approves exact capability names, actors and resource semantics, then add denial-before-repository HTTP tests. Do not invent action names or silently broaden D-05.

No source/UI change. No tests/CI/server/DB/migration/browser/deployment/real-data operations. CRM remains unmounted; status remains INTERNAL_ONLY / NOT_RELEASE_READY.

## 47.21 RC-0.3 correction — attachment writes are BFF-allowlisted

A further BFF source check found that attachment upload-intent, completion, review and delete methods are explicitly present in event-core-auth-proxy.mjs route patterns. They are therefore not individually blocked by the proxy. The current protection is global: the protected CRM/auth-proxy surface is disabled in the active server configuration. Before enabling it, either remove these exact methods from the BFF allowlist or implement owner-approved D-05 named-action checks and negative HTTP tests. Earlier wording that implied these methods were individually unmounted is superseded.

No source change. No tests/runtime operations. CRM remains globally unmounted; release remains INTERNAL_ONLY / NOT_RELEASE_READY.

## 47.22 RC-0.3 BFF allowlist exposure inventory — 2026-12-12

A complete static review of CRM_ROUTES in event-core-auth-proxy.mjs shows the BFF explicitly admits several mutation families whose named-action contracts remain unapproved or unresolved in D-05: notification mark-read; saved-view create/update/default/delete; buyer requirement update and shortlist create/update; lead-to-deal booking; attachment upload-intent/completion/review/delete; automation workflow create/update/run and policy update; KPI plan creation; marketing spend creation.

Current candidate Event Core handlers apply request-integrity and repository role/scope/transaction checks to these operations, but those controls do not replace owner-approved named actions. Some paths have been previously documented individually; this section consolidates their BFF exposure. Document-register and finance write routes are separately action-gated in Event Core and still require exact D-05 key/scope verification.

**Critical boundary:** these methods are not individually blocked by the BFF. The current protection is global disabling of the protected CRM/auth-proxy surface. Before enabling it, remove unapproved methods from CRM_ROUTES or obtain owner approval, enforce exact named actions before repository access, and add negative HTTP tests proving denial before repository calls. Do not describe the BFF allowlist as an authorization layer.

No source/UI changes; no tests, CI, server, DB, migration, browser, deployment or real-data operations. CRM remains globally unmounted; status remains INTERNAL_ONLY / NOT_RELEASE_READY.

## 47.23 RC-0.3 correction — document register and finance write routes are D-05 action-gated

Cross-checked D-05 §9, authz.mjs and crm-http.mjs. Deal document-register methods invoke the approved deal.document_item.read/create/attachment.link/transition actions with deal resource scope before repository access. Finance write routes invoke the exact approved manager actions for movement reconcile, expense record, movement record, compensation configure/pay/refund, commission-basis record and evidence add/revoke. The expense-payment path's finance.movement.record usage is consistent with the previously documented owner-approved policy; no new payment capability is inferred.

These methods are not part of the unresolved BFF mutation exposure inventory. This supersedes the provisional “confirm exact keys” note in §47.22. Other unresolved method families remain gated by the global CRM-off boundary pending owner decisions or removal from the proxy allowlist.

No tests/runtime operations; source behavior unchanged.

## 47.24 RC-0.3 catalogue write containment — 2026-12-12

A concrete mismatch was found: D-05 §10.2 prohibits unapproved catalogue create/update, but BFF CRM_ROUTES admitted collection POST and item PATCH. Event Core only checked manager role and mutation request integrity, not a named action.

Fixed in candidate BFF:
- Removed catalogue POST from the collection route pattern.
- Removed catalogue item PATCH pattern entirely.
- Added proxy negative tests for both methods; route misses return 404 instead of forwarding.
- Catalogue GET remains allowed.

Commits:
- BFF source: fb8061b1374ddca644f768456ebce6aa8eb7d9c4
- Proxy tests: 577752a0f79a7597ac811e43fefef881d11bebef

This is a narrow least-privilege containment; no UI or Event Core repository behavior changed. The protected CRM surface remains globally disabled. Tests are authored but NOT RUN; no CI/server/DB/migration/browser/deployment/real-data operations.

## 47.25 RC-0.3 BFF containment of unresolved mutation families — 2026-12-12

Applied a narrow allowlist change in candidate event-core-auth-proxy.mjs. The following D-05-unapproved writes are no longer forwarded:
- buyer-matching requirements PUT, shortlist POST/PATCH and lead-to-deal booking POST;
- saved-view POST/PATCH/PUT/DELETE;
- attachment upload-intent POST, completion POST, review POST and DELETE;
- automation policy PUT, workflow POST/PUT and automation run POST;
- notification mark-read POST;
- KPI plan POST and marketing spend POST.

Read paths remain: buyer matching/suggestions GET, saved views GET, attachment list/download/review queue GET, automation GET, notifications GET, KPI GET and marketing-spend GET. Existing approved deal document-register and finance mutation routes were preserved. Catalogue writes remain separately blocked under §47.24.

Proxy tests updated/added to prove blocked operations return route-not-found and are not forwarded, while read routes still forward. The route table and tests were re-fetched after edits; a malformed buyer-suggestions regex introduced during editing was corrected and the final source line re-read.

Commits:
- BFF allowlist changes: 454f5997b00b0a9fa353fd0b1f8685aebc668cf2, follow-up route syntax correction 01fa92b9b80405ab5cc32b576f18959272c1c29a
- Proxy tests: 71ea578deaca6611388070eee67f9ef0d0b0c7b0, additional automation test and KPI assertion correction 3f4ff15e9fe771a04651d9a5f29593a5dc0e9668

Tests are authored but NOT RUN. No CI/server/DB/migration/browser/deployment/real-data operations. UI unchanged; CRM remains globally disabled; release remains INTERNAL_ONLY / NOT_RELEASE_READY.

## 47.26 RC-0.3 metadata mutation allowlist containment — 2026-12-12

D-05 §10.2 does not approve metadata relation/schema mutations, widget/page-layout/custom-field configuration, custom record-value updates or generic custom-record detail updates. Removed those mutation methods from candidate BFF CRM_ROUTES while retaining metadata/relation reads. Added proxy negative tests for blocked operations and a positive retained relation-read case.

Commits:
- BFF allowlist: `5139ded55ee316c7e3d09b6e9a082c8768784195`
- Proxy tests: `ec4c16df5f5ac0f306654a59e367a6f999481529`

Tests authored but NOT RUN. No UI/Event Core behavior changed; no server, DB, migration, CI, browser, deployment or real-data operation. CRM remains globally disabled; release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 47.27 RC-0.3 lead assignment and interaction route containment — 2026-12-12

Reconciled BFF route availability with D-05 §3/§4/§10.1. Removed lead assignment POST (route remains blocked pending HTTP implementation/acceptance) and removed interaction POST (HTTP route is absent). Preserved assignment GET and approved manager lead create/detail operations. This is route containment, not removal of the owner-approved capability decisions.

Commits:
- BFF: `8ab911d77df79994641965a5102be30cee19bc7a`
- Proxy tests: `1a5830df34a169ec96d805c4c3bce03a03cccd9e`, call-count correction `58efb0cca3ab4e43ca5f558b4d123eaca1e8b1fa`

Tests authored but NOT RUN. No UI, Event Core handler, server, DB, migration, CI, browser, deployment or real-data operation. CRM remains globally disabled; release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

### 47.27 correction — assignment route fully blocked

Final BFF re-fetch confirms the nested assignment route is entirely absent from CRM_ROUTES (not read-only). GET is denied before upstream forwarding; POST is rejected by the enclosing route-method guard (405). Interaction POST is also absent. The tests assert no extra upstream calls from these attempts. The owner-approved assignment capability remains a future implementation/acceptance item, not an available route.

## 47.28 RC-0.3 calendar route and retry-safety reconciliation — 2026-12-12

Verified calendar create/update/attendance/respond/recontact/property-feedback handlers against D-05 action keys and repository checks. These are not generic unapproved writes; retain the approved route definitions and existing fail-closed global CRM gate. Attendance correction requires the manager's additional `calendar.event.attendance.correct` action. Recontact-task and property-feedback flows carry idempotency keys.

P1 blocker: calendar create accepts `requestId` but writes it only to audit; no idempotency ledger or replay semantics. The UI currently generates a new UUID inline on each submit. Calendar update uses expectedVersion but requestId is audit-only. Before pilot acceptance, implement actor-scoped key + canonical payload fingerprint + original-result replay/conflict behavior, atomically with event/attendee/property/audit/reminder writes; retain UI key across ambiguous retries; add concurrency, replay, changed-payload, actor-isolation and rollback tests. Defer migration execution and DB acceptance to the planned acceptance stage.

Interaction route correction: Event Core `crm-http.mjs` contains a complete POST `/api/crm/leads/:id/interactions` handler, including `interaction.record_and_followup`, request-integrity validation, lead-scope read and repository command. The earlier BFF removal based on D-05's stale route-availability note was over-restrictive. Restored the exact POST allowlist entry and added a positive proxy forwarding assertion. This restores the approved workflow without changing Event Core or UI.

Commits:
- Interaction BFF restore: `135c802ee2fdc0f2818dac0438b4939c85a65ee8`
- Proxy test: `ed913de9b4d27f751f38fff212b035c412a882c8`

Tests authored but NOT RUN. No server, DB, migration, CI, browser, deployment or real-data operation. CRM remains globally disabled; release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

### 47.28 correction — final verified interaction route commit

The final BFF source re-fetch confirms the interaction POST allowlist entry is restored and syntactically complete; the assignment route remains absent. Final BFF repair commit: `72e17f20ea6adcee3e1193f9bd7b66615ab019e6`. Proxy test commit: `ed913de9b4d27f751f38fff212b035c412a882c8`. Current verified BFF SHA: `4fc64e3362689644421322236bbceea5bf411ee4`; test SHA: `4b42f5c8eeff9f8bf59518a755400069e9892bfc`.

## 47.29 RC-0.3 calendar mutation action negative-test source coverage — 2026-12-12

Added focused `crm-http.test.mjs` coverage for:
- `calendar.event.create`: missing authorizer/denied action fail before repository; exact action allows create.
- `calendar.event.update` plus `calendar.event.assign` when changing responsible agent; assignment denial blocks repository.
- Additional `calendar.event.complete` requirement for completed status; missing transition action blocks repository.
- Manager attendance correction: both `calendar.event.attendance.record` and `calendar.event.attendance.correct` are required; denial of either blocks repository.

Commits: `da240e378d39e48f39cbc74e94d71c7d42fa646f`, `9ca13fb55717d03aa0e63dfb2e35f460d9ce71df`. Final test source SHA `9abed60f90e4c3335ce5b4c4be22b9319fc62c3d`.

Tests are AUTHORED_NOT_RUN. This does not resolve the separate calendar create/update idempotency gap or authorize runtime activation. No Event Core handler/UI/database/migration/server/CI/browser/deployment changes.

## 47.30 RC-0.3 task/calendar/interaction UI wiring audit — 2026-12-12

Completed static route reconciliation across the candidate UI, BFF allowlist, Event Core HTTP handler and current test sources.

- Task GET list/detail and PATCH status are present end-to-end. Read requires task.read.visible; completion/cancellation require the exact task-scoped task.status.complete / task.status.cancel action after request-integrity verification. Reopen is denied. UI only presents these actions in the agent task workspace.
- Lead interaction POST is present end-to-end after the BFF restoration; Event Core requires interaction.record_and_followup scoped to the lead and delegates to the transaction-owning repository. The UI retains the idempotency key for retry.
- Calendar create/update/attendance/response/recontact/property-feedback UI calls match the BFF patterns and Event Core handlers/action checks. Calendar read remains repository-scoped; no unapproved named read key was invented.
- No route mismatch or missing BFF entry was identified in these three route families. This is source-level wiring evidence only.

Existing task/interaction/proxy/calendar test sources are authored but NOT RUN. Calendar create/update retry-safe idempotency remains P1 and open (§47.28); CRM protected routes remain globally disabled until actual-server security acceptance and the remaining release gates. No UI/source behavior, database, migration or runtime configuration changed. No tests, CI, server, database, migration, browser, deployment or real-data operations were run.

## 47.31 RC-0.3 BFF route allowlist syntax repair — 2026-12-12

Removed one orphaned incomplete RegExp declaration in CRM_ROUTES for a metadata-relation records path with no corresponding UI/Event Core route. The malformed fragment left the BFF module syntactically invalid. The valid metadata relation catalogue GET and record-relations GET entries remain. Added proxy test-source assertion for the preserved metadata relation catalogue GET.

Commits: BFF daccb50acb7499b227b28f2d0c480aa1567c47ab; proxy test c0f2d3cb9590d0e9e031c92f67f67c391dea5fda. Tests and syntax checking were not run. Do not mark BFF startup/runtime acceptance complete; protected CRM remains globally disabled and release remains INTERNAL_ONLY / NOT_RELEASE_READY.

## 47.32 RC-0.3 BFF module recovery and UI write-gate blockers — 2026-12-12

Correction to §47.31: the BFF file contained repeated/truncated module fragments, multiple proxy declarations and incomplete route expressions. The earlier one-fragment edit was partial. Recovered the last coherent source baseline and rebuilt a single 249-line proxy module with one route table and one proxy export. Re-applied current policy: approved task/interaction/calendar/deal-document/finance routes retained; unapproved assignment, buyer-matching writes, lead booking, generic metadata/record writes, attachment mutations, saved-view mutations, automation writes/run, notification mark-read, KPI-plan and marketing-spend writes remain blocked. Required read-only routes (lead timeline, custom values, page layout, widget config and relation records) are preserved.

BFF commit fae68232433dc5ec57a26346d6f601ce6e79adf7; current SHA 85db45d0991d0ec46b70d62d3af606958597826e. Proxy test commit ece5993b3493d227f24c0f7288a52072fd81882e; current test SHA f477847521fddb5d893fab3a9a138e8e6ce5fd8e.

The UI retains active-looking controls for blocked writes. Before CRM can be enabled, those controls must be gated in-place without deleting or redesigning screens, or exact owner-approved action contracts must be supplied and enforced. This is now an explicit release blocker. Tests and syntax checking remain NOT RUN; no CI/server/database/migration/browser/deployment/real-data operation occurred. Status remains INTERNAL_ONLY / NOT_RELEASE_READY.

## 47.33 RC-0.3 in-place UI gates for blocked mutations — 2026-12-12

Completed the UI containment follow-up to §47.32. `app.js` now applies a central gate table after every CRM workspace render, disables controls/forms whose write routes are unapproved or absent, adds explanatory status hints, and uses capturing click/submit guards so existing delegated handlers cannot execute these writes. Coverage includes assignment/reassignment, saved-view mutations/defaults in both lead and object workspaces, Buyer Matching writes, lead booking, catalogue writes, attachment upload/review, automation writes/run, notification mark-read, KPI plan, marketing spend, page-layout/widget configuration saves, metadata field mutations, custom-field values and generic record-detail writes.

No screen, UI layout, visual design, component, form or handler was deleted or simplified. Approved interactions, calendar actions, task status, deal lifecycle/document-register and finance controls are intentionally untouched. The gate is not an authorization substitute; BFF/Event Core enforcement remains mandatory.

Commits `884cfd706d610fdb9becb3eb97759ae0716f24cd` and `39cf0c345092a3761a7ff45238d6e6668982bf8b`; current `app.js` SHA `23b67f00adc83fe41f519673c3e40d92a983ef34`.

Static source verification only. Tests and syntax checking NOT RUN. No CI, server, database, migrations, browser, deployment or real-data operations. CRM remains INTERNAL_ONLY / NOT_RELEASE_READY.

## 47.34 RC-0.3 UI gate change-event correction — 2026-12-12

A fresh current-source scan rechecked the UI write-gate implementation after §47.33.

**Finding:** assignment/reassignment controls are `select` elements whose legacy delegated handler runs on `change`. The handler attempts an assignment-preview GET before the POST. The BFF intentionally has no assignment subroute (§47.27). The original gate disabled the select and captured click/submit, but a synthetic/programmatic `change` could still reach the delegated handler.

**Correction:** added a capture-phase `change` guard using the central blocked-target resolver. It prevents default behavior and stops propagation before the delegated assignment handler. Added a source regression test proving the assignment selector is covered and the capture guard precedes the delegated handler.

Commits:
- UI: `8ff78d8e0668ee16b826b22454cb3319e72e90a0`
- UI test source: `3d049304c6037baa0496fc75cf904d3395d6d6bd`

**Refreshed source evidence:**
- `app.js`: `b6fa2f1e0505280409aeb64d395db8197740b0e9`
- `crm-ui-request-sequence.test.mjs`: `d0fa61598e4e8d3fe916b37a627cfb8bfe6f4e59`
- BFF `event-core-auth-proxy.mjs`: `85db45d0991d0ec46b70d62d3af606958597826e`
- Event Core `crm-http.mjs`: `c5741b31dabedcffa7544f43c8fe8885432b32e1`
- Event Core active `server.mjs`: `fa1c628c6ddf0252d1530e1fcecb08eaad9f623f`

The refreshed UI scan found 125 actual `crmRequest(` call sites. The BFF has one canonical CRM route table with 76 patterns. Unapproved write families remain gated in the UI and excluded by BFF method/route policy. The direct presigned-storage PUT is only reached after the gated upload-intent form. No other active UI control was found in this pass that can invoke an unapproved write handler through ordinary interaction.

The assignment handler remains source-present but unreachable through the disabled control and capture-phase change guard. The assignment BFF route remains absent. Approved calendar, interaction, task-status, deal lifecycle/document-register and finance paths remain untouched.

**Status:** `STATICALLY_TRACED / SOURCE_CORRECTED / TEST_AUTHORED_NOT_RUN`. No test, syntax check, CI, server, PostgreSQL, migration, browser, deployment or real-data operation was run. Event Core still intentionally leaves employee-auth and CRM routes unmounted. The product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

RC-0.3 remains open for exact payload/response mapping, complete route × role × record × field × action/read-policy closure and remaining negative-scope evidence. Do not start RC-0.4 implementation work or enable CRM until the RC-0.3 exit criteria are met.

## 47.35 RC-0.3 lead, interaction and deal-document retry-contract correction — 2026-12-12

A payload-to-repository trace found that several UI callers generated a fresh idempotency key on every submit even though Event Core already supported replay. This was corrected without changing API payload schemas or repository behavior.

**Corrected UI retry lifecycle:**
- Lead create retains requestId on the form across failed/ambiguous attempts; clears only after confirmed success. Repository fingerprints payload and returns the original lead on same-key/same-payload replay.
- Lead detail update retains requestId across retries; repository checks actor/request ID and payload fingerprint, then returns the current item for a duplicate command.
- Ordinary lead interaction form retains idempotencyKey and occurredAt together across retries. Stable timestamp is required because the repository verifies the entire interaction/task payload before replay.
- Deal document attachment linking and status transition retain the repository idempotency key on the form/action control until confirmed success.

The showing-feedback and record-workspace interaction forms already retained their keys; this correction closes the ordinary `crmInteractionForm` path too.

Commits:
- Lead create/details UI `914dfc9eac95ff57d938de028699f86de7823d95`; test source `fb57b0fa59d05e0a364004a05bded5bb16e3254a`.
- Interaction key UI `ab7d2b4a4fe7db7795fcdb048b339c4c6558725a`; test source `3b26ef5efa307786806a196979820b6fcebec7a8`.
- Stable interaction timestamp UI `0257cb3352114408b237cd4919ae18e3c39c8e0e`; test source `1a6b4c8f4ecf1d7499cf95dad4079f0154a8f517`.
- Deal document retry keys UI `2d4435842e078a77ace819e9031f90567636aa6c`; test source `9ddc740631c5e8a9d5a6e941151cf557fed8ac59`.

Current Local Admin source SHAs:
- `app.js`: `fd167c022060b47b02866779bcb640f6e6750e34`.
- `crm-ui-request-sequence.test.mjs`: `794700bf2d9c8251adcfa2b927c26a500d66347b`.

**Remaining P1:** calendar create/update requestId is still audit correlation only; no actor-scoped idempotency ledger or replay result exists, and the UI creates a fresh requestId on each submit. This remains open. Attendance/response request IDs also need explicit replay semantics and acceptance; expectedVersion/state checks prevent some duplicate writes but are not equivalent to replaying the original result.

No tests, syntax check, CI, server, PostgreSQL, migration, browser, deployment or real-data operation was run. UI source changes are statically re-fetched only. CRM remains unmounted and product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 47.36 RC-0.3 calendar create/update idempotency source correction — 2026-12-12

Closed the source-level P1 described in §47.19/§47.28. This correction is deliberately limited to calendar event create and update; it does not activate CRM or change route authorization.

**BFF and HTTP contract:** the existing BFF already admits `POST /api/crm/calendar/events` and `PATCH /api/crm/calendar/events/:id`; no BFF route expansion was required. Event Core still requires mutation-integrity verification and `calendar.event.create` / `calendar.event.update`, plus the existing conditional assignment and transition actions. Create replay now returns HTTP 200; first creation remains HTTP 201. Update remains HTTP 200.

**Repository contract:** new migration `074_calendar_event_command_idempotency.sql` creates an append-only ledger keyed by `(actor_id, request_id)`, with command type, resource ID, SHA-256 payload hash and original JSON result. Repository serializes a command key with a PostgreSQL transaction advisory lock. The normalized payload hash includes the resource and expected version for updates; unordered attendee/property ID collections are canonicalized. Same actor/key/same command payload replays the original result. Same actor/key with a different command, resource or payload returns `calendar_event_idempotency_conflict` (409).

Create stores the event, attendees, property links, audit row, meeting reminders and original replay result in one transaction. Update stores the event/version change, attendee/property changes, audit, reminders and replay result in one transaction. The ledger rejects UPDATE/DELETE. The replay check for update occurs before the expectedVersion conflict check, so a retry after a committed but unacknowledged update returns the original result rather than a false stale-version failure.

**UI contract:** create form, showing-edit modal, generic calendar edit and showing-completion action now retain the same key for an identical payload. Browser-session persistence uses SHA-256 of the payload in the sessionStorage key and stores only the request ID; it does not store the payload or PII. A changed payload gets a new key. The key is cleared only after confirmed success. If Web Crypto/sessionStorage is unavailable, the in-memory element-key fallback remains.

**Source and test SHAs:**
- Local Admin `app.js`: `e234cff88d92f3ba2851c1f0530c6c34df1ac4d2`; UI sequence test `a51ca219fa5078c7ad391007301d8edeb3f146d1`.
- BFF `event-core-auth-proxy.mjs` unchanged: `85db45d0991d0ec46b70d62d3af606958597826e`.
- Event Core `crm-http.mjs`: `dcff3d4d1c77a57a4b163a167d93ad294c9f5db7`; calendar repository `97d547dcc4c26d25c72bb5e1c5df5adf565b3c80`.
- Migration 074: `348bf1e3bfaf71874978e1fddce1920e795bc892`.
- Calendar source contract test: `8f197e69f80008fdebdea4f6d51c7d42f873c30f`; PostgreSQL assertion module: `7f72d12e5895edd07cf727d94d44180013f88dfd`.
- HTTP test: `00d6f4b73837eb4bae90c6e570ff5e637d1734df`; PostgreSQL acceptance wiring: `4a76afa951c08d64f3a488d2c8d1fb158e5308fe`.

**Authored acceptance coverage:** concurrent same-key create and update; same-key replay after commit; changed-payload conflict; actor isolation; no duplicate audit/reminders; immutable replay ledger; and rollback of event, audit and reminders when the idempotency insert is forced to fail. The new migration is included in the isolated showing-feedback PostgreSQL acceptance schema.

**Verification boundary:** tests are `AUTHORED_NOT_RUN`; syntax/parser, CI, PostgreSQL, migration runner, server, browser, deployment and real-data acceptance were not run. Migration 074 has not been applied to any database. The source correction does not close attendance/response replay semantics: those remain separate calendar-command review items. CRM remains unmounted and product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 47.37 RC-0.3 BFF proxy test reconciled with current assignment containment — 2026-12-12

A current-ref comparison found a stale positive proxy test: `event-core-auth-proxy.test.mjs` expected GET and POST `/api/crm/leads/:id/assignment` to forward, while the active `CRM_ROUTES` table intentionally contains no assignment subroute. The release contract in §§47.27 and 47.34 explicitly keeps assignment unavailable until the per-task recipient handoff contract and acceptance gates are complete.

Corrected the test to assert:
- assignment preview GET returns 404 and does not call the upstream;
- assignment POST returns 404 and does not call the upstream;
- the independent scoped contacts GET remains allowlisted and forwards exactly once;
- DELETE remains unavailable.

This is a test-contract correction only. It does not restore or change the assignment UI, route, Event Core handler, repository, authorization policy or screens. The existing UI gate and BFF deny-by-default boundary remain intact.

Commit: `085a35c8c627fe2eb484fa6ece3e8bc438cec0da`.
Current proxy test blob SHA after re-fetch: `8b213721a3a93b052cc0f56903f7a82cdb7e5cde`.

**Verification:** source re-fetched and exact assertions inspected. Test is still `AUTHORED_NOT_RUN`; no test command, syntax check, CI/Actions, server, database, migration, browser, deployment or real-data operation was run. This closes the identified source/test contradiction only; it does not close RC-0.3 or change `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 47.37 RC-0.3 calendar attendance/response replay reconciliation — 2026-12-12

Supersedes the attendance/response open item recorded in §47.36. The calendar replay ledger now covers all four state-changing command families: create, update, attendance and attendee response. BFF route/method policy and Event Core named-action checks are unchanged.

**Repository behavior:** migration 074's command-type constraint now includes `attendance` and `response`. `recordAttendance` and `respond` validate and normalize request IDs, hash their command payloads, take the same actor-scoped transaction advisory lock, compare command/resource/hash, and persist the original result in the same transaction as the state/audit writes.

- Attendance replay is checked after event/agent scope is established but before showing-state, correction/downstream checks and expectedVersion rejection. A same-result no-op is also recorded so a later retry returns the same no-op result. Changed payload under the same actor/key returns 409.
- Attendee-response replay is checked after attendee membership is established but before scheduled-state rejection. The original `{changed}` result is replayed; a same-response no-op is stored without an extra audit. Changed response under the same actor/key returns 409.
- Both command types share the append-only `(actor_id, request_id)` ledger with create/update, so reusing one key across command types conflicts instead of silently crossing command boundaries.

**UI behavior:** attendee accept/decline buttons and attendance controls now use the same session-persistent, payload-bound request-key helper as create/update. Identical retries reuse the key; changed commands receive a different key; successful responses clear their pending key. The key store contains request IDs only, with SHA-256 payload digests in sessionStorage key names.

**Acceptance source:** PostgreSQL assertion module now exercises concurrent same-key create, update, attendance and response; changed-payload conflicts; one audit per state change; actor isolation; no duplicate meeting reminders; immutable ledger; and injected ledger-insert failure with rollback assertions for all four commands (including attendee response and attendance state). The migration is applied in the isolated acceptance schema by the harness. UI source tests assert the four retry-key callsites.

**Current source SHAs:**
- Local Admin `app.js`: `81fd76ff0442b5fe36fff0744768b9f31796db56`; UI sequence test `cc31ab5bc8eaa357796ac08bf5b80b1457271ec2`.
- Event Core calendar repository `72e21232824229de9f28309d98b7ccbfa3f81d4a`; migration 074 `19c3725477c487f8de41119d96e696bd7365c7ae`.
- Calendar source contract test `bcca87297bd638d643087c5e459502c627494a91`; PostgreSQL assertion module `5f5d24a3bdf5d5a22cdd68ff0742f94a3a51fe3e`; PostgreSQL acceptance wiring `fa0437955c024a1cebea9d66bef45018915e026e`.
- BFF unchanged `85db45d0991d0ec46b70d62d3af606958597826e`; HTTP handler unchanged from §47.36 `dcff3d4d1c77a57a4b163a167d93ad294c9f5db7`.

**Verification boundary:** tests remain `AUTHORED_NOT_RUN`; no syntax/parser, CI, PostgreSQL, migration runner, server, browser, deployment or real-data acceptance was run. Migration 074 remains unapplied. CRM remains unmounted and product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 47.38 RC-0.3 attachment mutation proxy tests reconciled with current containment — 2026-12-12

A second stale positive test was found in the Local Admin proxy suite. The active BFF intentionally allowlists attachment list/download and the manager review-queue GET only; upload-intent, completion, review POST and DELETE are absent pending owner-approved mutation actions and acceptance. A legacy test still expected attachment review POST to reach Event Core after CSRF validation, contradicting the later containment test and current `CRM_ROUTES` table.

Corrected the legacy test to assert:
- attachment list and review-queue GET remain forwarded with their existing query restrictions;
- review POST returns 404 both with and without a CSRF token and never reaches upstream;
- a review POST with an extra query remains unavailable;
- exactly the two approved GET requests are forwarded.

The same proxy test file now also has the §47.37 correction: assignment preview GET and assignment POST both return 404 without upstream calls. No UI, Event Core, repository, screen, form or approved calendar/task/interaction/deal-document/finance route was changed.

Final test-source commit: `5642c03a8c543626e4227fd37b58cbfce7e195db`; final re-fetched blob SHA: `cf15ae1bb593b3cefc3b0e3de35a989a383766bb`. Assignment correction commit: `085a35c8c627fe2eb484fa6ece3e8bc438cec0da`.

**Verification:** the final file was re-fetched; both stale positive test names/expectations are absent, and the edited source contains no malformed method literal. Tests remain `AUTHORED_NOT_RUN`. No test command, parser, CI/Actions, server, database, migration, browser, deployment or real-data operation was run. RC-0.3 remains open; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 47.39 RC-0.3 current-server composition comments reconciled with actual entrypoint — 2026-12-12

A current-source comparison confirmed that `apps/event-core/server/src/server.mjs` imports only the legacy ingress/voice handlers and deliberately calls `createKeyHttpServer` without employee-auth or CRM handlers. The first-slice CRM runtime factory and auth primitives exist, but they are not mounted by the active server. Two source headers incorrectly described them as mounted:
- `authz.mjs` claimed the current runtime composes the primitives into mounted employee-auth/CRM handlers;
- `first-slice-crm-runtime.mjs` claimed the active server entrypoint mounts the factory after auth configuration.

Corrected both comments to distinguish source-present factory composition from active-server mounting. No runtime import, route, permission, handler, environment variable or UI behavior was changed. The active server remains intentionally fail-closed/unmounted pending security and release acceptance; do not infer availability from the factory or BFF allowlist.

Commits: authz comment `463ec7002580461f28a507ebdea38ba8c4aa00b3`; runtime-factory comment `0bf98c98eb2e63a8d39c9ca44a9f9a8ca7bde0b4`.

**Verification:** source files were re-fetched before and after each bounded edit. No parser, test, CI/Actions, server, database, migration, browser, deployment or real-data operation was run. This corrects source documentation only; RC-0.3 and the global runtime gate remain open.


## 47.40 RC-0.3 refreshed UI caller count and dynamic-path resolution — 2026-12-12

Re-fetched the current candidate `apps/local-admin/public/app.js` and counted balanced `crmRequest(...)` call expressions, excluding the helper declaration. The current blob SHA is `81fd76ff0442b5fe36fff0744768b9f31796db56`. Result: **125 actual callsites**. The BFF `event-core-auth-proxy.mjs` remains a single 249-line module with **76** explicit CRM route patterns and blob SHA `85db45d0991d0ec46b70d62d3af606958597826e`.

Callsite method classification from the source:
- 61 use the wrapper's default GET;
- 39 explicitly use POST;
- 15 explicitly use PATCH;
- 7 explicitly use PUT;
- 2 explicitly use DELETE;
- 1 uses a conditional POST/PATCH method for saved-view create/update.

The two non-literal path expressions were resolved rather than left as unknown:
1. Saved-view save uses only `POST /api/crm/saved-views` or `PATCH /api/crm/saved-views?id=...`. Both mutation methods are absent from the BFF allowlist and the in-place UI gate blocks these handlers; the saved-view GET remains available.
2. Finance pagination indexes a fixed local map of five collection keys (deals, unreconciled movements, expenses, agent compensation, payouts). Each resolves to one of the BFF-allowlisted finance GET collections and sends only `limit` and `offset`; payouts intentionally shares the agent-compensation endpoint and consumes its separate payouts projection.

The wrapper is the only authenticated CRM transport used by these callsites. The separately traced direct object-storage PUT remains downstream of the gated upload-intent flow; the legacy demo helper is opt-in and not part of the authenticated CRM path. This is static source tracing, not live forwarding proof.

**Status:** `STATICALLY_TRACED`; exact dynamic caller expressions resolved. No parser/test command, CI/Actions, server, database, migration, browser, deployment or real-data operation was run. The active Event Core server still does not mount CRM/auth. RC-0.3 remains open for per-route payload/response and full route × role × record × field × action/read-policy closure.


## 47.41 RC-0.3 correction — calendar attendance and attendee-response replay are already implemented in current source

A fresh current-ref inspection supersedes the residual note in §47.36/§47.40 that attendance and attendee-response replay semantics were still outstanding. The current source already extends migration 074 and the shared actor-scoped ledger to all four command types: `create`, `update`, `attendance`, and `response`.

Current evidence:
- `crm-calendar-event-repository.mjs` blob `72e21232824229de9f28309d98b7ccbfa3f81d4a`: attendance and response compute canonical payload hashes, lock the actor/request key, check command type/resource/hash, replay the original result before stale-version or event-state checks, and persist the result in the same transaction as the mutation/audit.
- `074_calendar_event_command_idempotency.sql` blob `19c3725477c487f8de41119d96e696bd7365c7ae`: command type constraint explicitly includes all four operations; actor/request primary key and immutable update/delete trigger apply to all.
- `crm-calendar-event-idempotency.test.mjs` blob `bcca87297bd638d643087c5e459502c627494a91`: static contract checks attendance and response replay ordering and result persistence.
- `calendar-event-idempotency-postgres-assertions.mjs` blob `5f5d24a3bdf5d5a22cdd68ff0742f94a3a51fe3e`: disposable-PostgreSQL assertions cover concurrent attendance and response replay, changed-payload conflict, one audit event, and rollback atomicity for both commands.
- `postgres-acceptance.mjs` blob `fa0437955c024a1cebea9d66bef45018915e026e`: imports the assertion module, applies migration 074 in the isolated showing-feedback schema and invokes the full calendar idempotency assertion.
- Local Admin `crm-ui-request-sequence.test.mjs` blob `cc31ab5bc8eaa357796ac08bf5b80b1457271ec2` asserts that attendance/response controls retain their request IDs and clear them only after success.

**Correct status:** `SOURCE_PRESENT / STATICALLY_TRACED / ACCEPTANCE_AUTHORED_NOT_RUN`. No test, parser, CI/Actions, PostgreSQL, migration, server, browser or deployment operation was run. Do not retain attendance/response idempotency as an open source gap; their execution and runtime acceptance remain open. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 47.42 RC-0.3 BFF canonical-path alias rejection — 2026-12-12

A proxy-boundary review identified a URL-normalization edge case: WHATWG URL parsing can normalize encoded dot-segments or backslashes before the BFF route allowlist sees the pathname. A request textually targeting an unapproved path could therefore be normalized into a different allowlisted route before matching.

Added a raw-path/canonical-path equality check immediately after same-origin/hash validation and before CRM route resolution. The BFF now returns 404 when the raw request path differs from the normalized `target.pathname`; ordinary canonical paths and their existing query allowlists are unchanged. Added proxy regression coverage for encoded dot-segment aliasing, encoded slash, trailing slash and backslash aliases, asserting 404 and zero upstream calls.

Current source evidence:
- BFF `event-core-auth-proxy.mjs`: blob `a981c2b34b364061c9ea8ac351509ea022461fbb`.
- Proxy test `event-core-auth-proxy.test.mjs`: blob `90d5e784e677fe10b8c5afc64ebd612fc1f478fa`.
- Source commits on the active feature branch: `26197e2cfb62b3d59d346ed5a914d175b7ae9a32` and `0b53c7cfb4a7955a35414cceb2de08232dcb51bd`.

**Verification boundary:** a draft validation PR targeting the feature branch triggered Local Admin and full source-tree workflows. Both attempts completed as failures before any job steps were exposed; step lists were empty and log downloads returned no log blob. Re-running the failed jobs produced the same result. This is not a test assertion failure and does not prove a pass. Tests remain `AUTHORED_NOT_RUN`; syntax/runtime behavior remains unverified. The draft PR was closed after the exact source changes were applied to the active feature branch. No merge to `main`, server activation, database, migration, browser, deployment or real-data operation occurred.

This is a narrow BFF hardening correction. It does not close RC-0.3's full route × role × record × field/action matrix or the runtime acceptance gate. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


### 47.42 verification addendum — push-triggered Local Admin workflow also fails before steps

After the BFF and proxy-test commits were applied directly to the active feature branch, the new push trigger ran Local Admin workflow runs `48984504318` (BFF commit `26197e2cfb62b3d59d346ed5a914d175b7ae9a32`) and `48984514913` (test commit `0b53c7cfb4a7955a35414cceb2de08232dcb51bd`). Both completed as `failure`; the workflow-job records expose `steps: null`, and log downloads do not return a log blob. The earlier PR-triggered Local Admin and source-tree workflow attempts behaved the same way. This confirms the failure is occurring before an observable test step across both trigger types. No pass/fail assertion result is available. Do not mark the suite executed successfully or attribute the failure to application code without runner logs.

 
## 47.43 WP-0.4 route-bound CRM workspace bootstrap — 2026-12-12

Static review found that the initial authenticated loadCrmWorkspace() bootstrap awaited identity, saved views, lead lists, manager/agent context, metadata and the requested workspace data without consistently checking whether the browser had navigated to a newer route. A late success or rejection could therefore continue applying the original bootstrap's state/error after the user had moved elsewhere. Existing nested loaders had their own request guards, but those did not fence the outer bootstrap continuation.

**Source correction**
- Capture the current browser URL before the first identity request and stop the bootstrap after each awaited stage when that URL has changed.
- After the bootstrap intentionally restores history/URL state, reset the route snapshot so the remainder is fenced against subsequent navigation rather than the pre-restore URL.
- Guard the deep-linked lead lookup on both success and rejection, metadata loading, object collection loading, and analytics/finance/catalog follow-up loads.
- Ignore errors from an obsolete bootstrap instead of publishing them into the current workspace.
- Preserve the existing nested request-sequence guards and do not change API routes, permissions, write gates or server composition.

**Source commits**
- Local Admin app.js: 8af8c977d84095be7253ac6921687c6d338d2743 (blob b3176b2018d327f432b390f6b2dcbfd6a488c17b).
- Local Admin request-sequence test: 91bfc233a5fe90bec13adcf83d21d2c22e16b960 (blob cb19d2c9caf1c9b027efe5d5a48734f90c3aa0f2).

**Verification boundary:** updated files were re-fetched from the active feature branch and the route guards/static assertions were inspected. The regression test is AUTHORED_NOT_RUN; no local test command, syntax check, GitHub Actions, browser, server, PostgreSQL, migration, deployment or real-data operation was run. This closes one source-level stale-bootstrap continuation only. WP-0.4 and RC-0.3 remain open; CRM remains unmounted and the product remains INTERNAL_ONLY / NOT_RELEASE_READY.

 
## 47.44 BFF proxy source restoration — 2026-12-12

A source inspection found that Local Admin src/event-core-auth-proxy.mjs on the active feature branch had been corrupted by repeated function declarations and route-table fragments interleaved with function bodies. The file had grown to 1,425,409 bytes / 20,610 lines and contained 84 declarations of createEventCoreAuthProxy. This is a source-integrity defect; no claim is made that runtime execution had been attempted.

**Correction:** restored the canonical, single-definition proxy implementation from the validated RC-0.3 branch, then reapplied the feature-branch contract required by its existing tests:
- public POST activation and password-reset completion routes;
- employee provisioning and manager credential issuance with session cookie + CSRF;
- MFA remains unavailable in this first slice;
- authenticated lead assignment preview/mutation;
- authenticated attachment upload-intent and completion;
- existing explicit CRM route/query/method allowlists, canonical raw-path check, body/response limits, manual redirect handling, and CSRF requirements retained.
- No attachment review/delete, automation writes, or other unapproved mutations were opened.

**Source commit:** ede5351f6ed2c532cd5ca3f812c18d3e634612c5 (blob d1a4bb71cc8c13d71c1550f00c5ebbb5640e1989). Re-fetched result: 18,960 bytes / 268 lines; one proxy export, one CRM route table, 79 explicit route entries. Feature-branch proxy regression tests remain present and were not modified.

**Verification boundary:** structural source checks and GitHub re-fetch completed. No Node syntax check, unit/integration test, GitHub Actions, browser, server, database, migration or deployment was run. Mark runtime/test acceptance NOT_RUN; WP-0.4 and RC-0.3 remain open, product remains INTERNAL_ONLY / NOT_RELEASE_READY.

 
## 47.45 UI → BFF → Event Core contract reconciliation — 2026-12-12

Static reconciliation completed for the authenticated Local Admin boundary.

**Confirmed source wiring**
- Local Admin crmRequest adds the in-memory CSRF token to every non-GET request and sends same-origin credentials.
- Local Admin server routes auth and CRM requests through the explicit Event Core proxy when configured; it does not fall back to demo storage in proxy mode.
- BFF proxy enforces explicit path, method and query allowlists, session-cookie requirements for CRM, CSRF for mutations, canonical raw-path checks, bounded request/response bodies and manual redirects.
- Event Core http-server mounts CRM only when the validated employee-auth configuration is present; first-slice runtime composes the scoped repositories and createCrmHttpHandler.
- Lead assignment is in fact exposed through the explicit crm-http assignment route using the trusted assignment runtime. The misleading repository/runtime comments have been corrected in commit 7cc1d35d862891d0c54b5e19c5dc8ed01f3c9ab6.
- Automation writes, saved-view writes, attachment review/delete, catalog writes and other unapproved operations remain intentionally blocked by BFF allowlists and/or UI write gates. Existing source confirms the gates are applied after render and capture-phase submit/change/click handlers prevent delegated writes.

**Acceptance evidence already authored (not executed in this task)**
- Proxy unit tests cover allowlisted reads, blocked automation writes, assignment, attachments, finance, calendar, metadata and auth paths.
- Local Admin HTTP integration test exercises auth activation/login, employee provisioning, CRM session, assignment and attachment upload flow against a stub Event Core upstream. It is not proof of a real PostgreSQL-backed Event Core end-to-end run.

**Remaining integration gate**
- Real Event Core HTTP + Local Admin BFF end-to-end acceptance with the validated auth configuration and disposable PostgreSQL fixture remains NOT_RUN. Do not remove UI write gates or enable default CRM mounting before that acceptance and security configuration are complete.

No tests, syntax checks, GitHub Actions, browser, server, database, migrations or deployment were run. WP-0.4 and RC-0.3 remain open; INTERNAL_ONLY / NOT_RELEASE_READY.

 
## 47.46 Local Admin ↔ Event Core HTTP bridge contract test authored — 2026-12-12

Added apps/local-admin/tests/event-core-bff-http-contract.test.mjs. Unlike the existing BFF HTTP integration test, which uses a stub upstream, this test imports and starts the actual Event Core createKeyHttpServer and starts Local Admin in EVENT_CORE_AUTH mode against it. It exercises login cookie propagation, a CRM POST through both HTTP servers, configured Origin replacement, JSON body preservation, CSRF rejection at the BFF, and the invariant that a BFF-rejected mutation never reaches Event Core.

The CRM handler and login handler are deterministic test doubles. This is a transport/composition contract test only: it does not exercise the real auth runtime, CRM repositories, PostgreSQL, storage or production configuration.

**Source commit:** 07f724c287d0615c15bb047a4fe84d70f040a19f (blob 00a9a2c49c7228375c28940c6be3d6c6441ca24c). Re-fetched source is 5,101 bytes / 155 lines. Local Admin package script node --test tests/*.test.mjs discovers the new test by its filename pattern.

**Verification boundary:** test authored and statically inspected; NOT_RUN. No test command, syntax check, GitHub Actions, browser, server, database, migration or deployment was run. Real PostgreSQL-backed end-to-end acceptance remains a separate release gate. WP-0.4 and RC-0.3 remain open; INTERNAL_ONLY / NOT_RELEASE_READY.

# KEY OS — donor and engineering-skills execution plan

**Date:** 2026-12-26  
**Status:** FROZEN HISTORICAL RESEARCH / PILOT LEDGER — no active work authority. Release Control alone authorizes active work  
**Target:** KEY OS first-agency product for 10 agents  
**Branch:** `feat/agent-provisioning-clean-main` / PR #219  
**Owner:** engineering orchestrator

**Current work-order boundary:** all G-task labels, branch/PR references, next-execution bullets and pilot recommendations in this file are historical snapshots. They must not be followed as current instructions. Refresh the live Release Control and main before using any evidence. No external skill was installed or activated by this plan.

## 1. Why this plan exists

The agreed strategy is not "make the current tests green and stop". It is to improve the way KEY OS is built by combining:

1. reusable engineering skills and disciplined implementation workflows;
2. evidence-based donor research and selective transfer of proven behavior;
3. a controlled pilot proving that a donor or skill improves a real KEY OS capability;
4. measured integration, verification and recursive improvement;
5. delivery of the first-agency MVP without replacing the existing product architecture.

Recent work over-focused on CI failure classification. That work remains necessary release evidence, but it must not displace the donor/skills workstream. This plan restores that priority explicitly.

## 2. Authority and non-negotiable boundaries

- Release Control remains the sole authority for active task order, blockers, acceptance and release status.
- This plan describes the execution method and candidate sequence; it does not create an independent backlog or authorize production changes.
- KEY OS remains the only product. No parallel CRM, big-bang rewrite, full donor fork or architecture replacement.
- Event Core remains the canonical owner of CRM business rules and PostgreSQL data; Local Admin remains UI/BFF.
- Preserve the current Node/PostgreSQL runtime and the first-agency scope (10 agents) unless a measured ADR proves otherwise.
- No tests may be deleted, skipped, filtered, quarantined or weakened to obtain green CI.
- No merge to `main`, production migration, deployment, or use of real customer data without the existing required approval.
- A donor is not approved merely because its demo, star count, registry badge or license looks attractive.

## 3. Strategy: skills and donors are complementary

### 3.1 Skills improve the engineering process

Skills provide repeatable methods for planning, TDD, debugging, security review, donor due diligence and verification. They do not provide runtime product features and cannot override repository instructions or security policy.

### 3.2 Donors provide tested product patterns and implementation evidence

Donors can provide architecture patterns, domain contracts, UI patterns, migration approaches, tests and (only when license and compatibility permit) bounded code components. We compare donor behavior against current KEY OS source before deciding to retain, adapt, integrate, defer or reject.

### 3.3 MVP is the delivery target, not a competing strategy

Donor and skill work must shorten delivery or reduce risk for the 10-agent product. We will not chase full feature parity or add speculative subsystems. CI failures remain a release gate, but broad historical test repair must be scoped to real product value and current architecture.

## 4. Skills execution plan

### S0 — apply the workflow now

Until an external skill is actually installed and activated in a supported coding runtime, apply the compatible methods directly and record that this is methodology adoption, not software installation.

Required workflow for every non-trivial task:

1. establish the exact requirement, scope and source-of-truth files;
2. write a short implementation plan with file ownership, dependencies and verification;
3. inspect current behavior and establish a reproducible baseline;
4. write/identify the failing behavioral test before changing implementation;
5. implement the smallest compatible change;
6. run focused tests, then impacted integration/browser/security checks;
7. conduct independent risk-first review for auth, permissions, secrets, migrations and data integrity;
8. record exact SHA, evidence, residual risk and rollback;
9. update Release Control and relevant first-party playbook.

### S1 — priority external skills

| Skill / source | Use in KEY OS | Current decision | Execution boundary |
|---|---|---|---|
| Superpowers: `using-superpowers`, `brainstorming`, `writing-plans`, `executing-plans`, `test-driven-development`, `systematic-debugging`, `dispatching-parallel-agents`, `requesting-code-review`, `verification-before-completion`, `finishing-a-development-branch` | Planning, TDD, debugging, parallel task decomposition, review and branch completion | PRIORITY WORKFLOW CANDIDATE | The ChatGPT Superpowers app was suggested but is not confirmed installed. skills.sh CLI installation is not available in this GitHub-only execution environment. Apply compatible methods manually; do not claim installation. |
| Trail of Bits: `differential-review` | Risk-first review of sensitive diffs, trust boundaries and attack paths | METHODOLOGY CANDIDATE | Review exact source and permissions; do not copy skill text. Trail of Bits repository root is CC BY-SA 4.0; assess attribution/share-alike before redistribution. |
| Trail of Bits: `supply-chain-risk-auditor` | Dependency provenance, advisories, lockfiles, install scripts and upstream health | METHODOLOGY CANDIDATE | Check coverage against actual lockfiles; documented collectors do not cover every ecosystem/lock format. |
| Trail of Bits: `post-patch-validation` | Baseline failure, patched behavior, variants and regression proof | METHODOLOGY CANDIDATE | Execute only in an isolated checkout with pinned inputs and reviewed commands. |
| Vercel Labs: `find-skills` | Discover skills for a specific engineering task | DISCOVERY CANDIDATE | Review the installer and source before any install; no arbitrary skill auto-install. |
| Anthropic: `skill-creator` | Author narrow first-party KEY OS skills | LATER CANDIDATE | Use only to create repository-owned skills with tests, ownership and version history. |

Official discovery references:
- https://www.skills.sh/topic/agent-workflows
- https://www.skills.sh/obra/superpowers/using-superpowers
- https://www.skills.sh/obra/superpowers/writing-plans
- https://www.skills.sh/obra/superpowers/test-driven-development
- https://www.skills.sh/obra/superpowers/systematic-debugging
- https://www.skills.sh/trailofbits/skills/differential-review

### S2 — first-party skill pack

Create or refine small, composable repository-owned procedures for:
- donor evaluation and license/security triage;
- API contract and vertical-slice implementation;
- PostgreSQL migration and data-integrity review;
- agent/manager permission-scope testing;
- browser acceptance and evidence capture;
- CI failure diagnosis and regression repair;
- release readiness, backup/restore and rollback.

Each must include purpose, prerequisites, inputs, exact steps, expected outputs, failure handling, safety boundaries, verification cases, owner and version history. Do not copy external skill prose.

## 5. Donor shortlist and first-pass disposition

| Donor | Best contribution | Compatibility / risk | Initial disposition |
|---|---|---|---|
| NextCRM — https://github.com/pdovhomilja/nextcrm-app | PostgreSQL CRM domain patterns, record/activity audit, role and permission boundaries, document access, plugin/MCP contracts, tests and operational documentation | MIT license. Current stack is Next.js 16 / React 19 / Prisma 7 / Better Auth / Inngest; KEY OS uses Event Core + Local Admin and a different auth/runtime composition. Whole-app transplant would be a rewrite and is rejected. | PRIORITY SOURCE REVIEW. Transfer behavioral contracts and bounded patterns; code reuse only after file-level license/dependency/security review and adapter/compatibility proof. |
| Atomic CRM — https://github.com/marmelab/atomic-crm | React CRM UI patterns: lists, forms, filters, task/activity presentation, deal boards, component composition and accessibility | MIT license. Built on React, shadcn/ui and Supabase/react-admin-oriented stack. KEY OS UI is not a Supabase application; do not import its data/auth/backend assumptions. | PRIORITY UI DONOR REVIEW. Compare concrete components and interactions; adapt only isolated UI patterns/components that fit current Local Admin without introducing Supabase or a parallel data layer. |
| Twenty — https://github.com/twentyhq/twenty | Mature CRM interaction, metadata, saved views, relations, record pages and permission concepts | Mostly AGPLv3 with some enterprise-marked commercial files; direct source reuse has material legal obligations. | PATTERN/CONTRACT REFERENCE ONLY pending legal review; no code copy or dependency. |
| Topnlab | Real-estate agency vocabulary and operating flows: buyer order, property, service request, publication, calls, team and reporting | Proprietary product; available evidence is public manual/API extracts and third-party integrations, not its proprietary source or a live account. | DOMAIN REFERENCE ONLY. Mark unknown where evidence is absent; do not infer internal implementation. |
| Existing KEY OS implementation | Already integrated domain code, migrations, BFF and tests | Primary compatibility and maintenance baseline | PRESERVE FIRST. Donors must demonstrate a specific gap or a superior bounded implementation. |

### Donor evaluation gates

Every candidate is reviewed against:
- exact upstream commit/release and repository identity;
- license of the actual files and transitive dependencies;
- maintainer/release health, security policy and advisories;
- architecture, runtime, database, auth and data model;
- test quality and ability to reproduce relevant behavior;
- permission boundaries, secrets and personal-data handling;
- migration/data portability, rollback and exit strategy;
- integration cost, local divergence and ongoing maintenance cost.

Score functional fit (20%), security/supply chain (20%), maintenance (15%), architecture compatibility (15%), tests (10%), total cost (10%) and reversibility (10%). A score never overrides a hard rejection.

## 6. Implementation phases and gates

### Phase A — establish the baseline (first)
- Read current Release Control, Implementation Catalog, Source Manifest, product guardrails and relevant module tests.
- Map the 10-agent MVP flows to exact UI → BFF → Event Core → repository → PostgreSQL → tests.
- Reuse the current inventory; do not repeat broad audits already recorded.
- Output: a gap map with source paths, acceptance evidence and unknowns.

**Exit:** each candidate capability is mapped to a canonical KEY OS owner and a specific evidenced gap or explicit no-gap result.

### Phase B — donor and skill source review
- Review NextCRM and Atomic CRM source at pinned upstream revisions, starting with their CRM UI/data-access/authorization/activity/task/test paths.
- Reconcile with existing Twenty and Topnlab audits; do not repeat them.
- Review the Superpowers skill source and the selected Trail of Bits skill source, including scripts, referenced files, license and tool requirements.
- Output: file-level donor crosswalk and skill catalogue entries with provenance and risk.

**Exit:** each candidate is ADAPT / PATTERN-ONLY / DEFER / REJECT with reasons; no unresolved license or security ambiguity for anything proposed for code reuse.

### Phase C — choose one bounded pilot
Select the highest-value, lowest-risk evidenced gap. Candidate pilot areas:
1. Atomic CRM UI interaction/component pattern against current Local Admin CRM UI;
2. NextCRM record/activity/permission contract against Event Core;
3. one reusable skill procedure (TDD, donor review or post-patch validation) against a real KEY OS task.

Do not run multiple pilots against the same files or database.

**Exit:** a written pilot spec, exact files, baseline test, expected improvement, rollback and reviewer criteria.

### Phase D — isolated proof
- Implement in a dedicated feature branch/isolated harness, never directly in main.
- Preserve existing APIs and data ownership unless a reviewed ADR says otherwise.
- Prove behavior with unit/contract/browser tests and security-negative paths.
- Measure implementation effort, feedback time, defects/rework and maintainability.
- Compare donor-derived result to the original baseline.

**Exit:** measurable improvement with no security, behavior, test or operational regression; otherwise revert and record REJECT/DEFER.

### Phase E — controlled integration
- Integrate only the pilot that passed.
- Add migration only when required and approved under existing migration rules.
- Pin dependencies and record update/rollback strategy.
- Update Implementation Catalog, donor register, skill catalogue and Release Control.

**Exit:** exact-head focused and impacted regression evidence passes; independent review complete.

### Phase F — repeat and optimize
- Select the next capability by evidence and expected value.
- Keep a maximum of 10 independent test lanes only where runner capacity and isolation support it.
- Track lead time, queue time, diagnosis time, fix-to-pass time, rework, recurrence and donor/skill maintenance cost.
- Stop adding tools when the measured net benefit disappears.

## 7. Historical candidate sequence — superseded, do not execute

Historical proposal only (not an active queue):

1. **D1 — NextCRM source review:** inspect exact source paths for CRM entities, activity/timeline, authz, audit log, repository/data access, tests, migrations and plugin/MCP boundaries. Record upstream SHA and file-level crosswalk.
2. **D2 — Atomic CRM source review:** inspect list/table, filters, forms, tasks, activity timeline, deal board, component registry, tests and dependencies. Record reusable UI patterns separately from backend assumptions.
3. **S1 — Superpowers workflow review:** inspect complete upstream skill instructions and dependencies for planning, TDD, debugging, execution, review and verification. Apply compatible process manually while activation remains unavailable.
4. **S2 — Trail of Bits skills review:** source-review differential-review, supply-chain-risk-auditor and post-patch-validation; record commands, data access, licensing and sandbox requirements.
5. **P1 — select one pilot:** compare donor crosswalks to current MVP gaps and choose one bounded, reversible pilot.
6. **P2 — execute pilot with TDD and independent review.**
7. **R1 — continue product/release verification:** keep existing focused MVP acceptance and unresolved broad regression as release evidence; do not let CI archaeology consume the donor/skills workstream.

## 8. Definition of done for this strategy

- Donor and skill candidates have pinned provenance, license and security review.
- A source-to-source crosswalk identifies what KEY OS already has, what is missing, what is stronger and what should not be imported.
- At least one bounded pilot has a baseline, measurable result, tests and rollback.
- Any adopted code/dependency has an explicit license decision, owner, version policy, security monitoring and exit path.
- First-party skills are documented, tested and versioned.
- Release Control reflects the next concrete action and evidence.
- No unsupported claim of installed skills, copied donor code, test success or production readiness.

## 9. Current execution status (2026-12-26)

- Existing Engineering Transformation Plan, Skills Governance, Donor Evaluation Register and Recursive Engineering Playbook are present and linked from the documentation index.
- Earlier G382/G383 work already recorded Keycloak, Twenty, Temporal, TigerBeetle, Authentik, OpenFGA, OPA, OpenTelemetry, Frappe CRM, ERPNext and MinIO findings. This plan does not restart that research.
- New first-pass candidates identified for this execution: NextCRM (MIT, PostgreSQL/Next.js/Prisma) and Atomic CRM (MIT, React/shadcn/Supabase). Their README/architecture/license claims still require pinned source review before any adoption.
- Superpowers and Trail of Bits skills are research candidates. The ChatGPT Superpowers app was suggested earlier but is not confirmed installed; no skills.sh command can be run in this connector-only environment. Compatible practices will be applied manually and recorded honestly.
- No donor code has been approved or integrated by this plan. No production action is authorized.

**Next action:** execute D1 and D2 source reviews, then S1/S2, then choose one pilot. Do not substitute another broad CI-only investigation for these steps.


## 10. First source-to-source inspection results (2026-12-26)

### NextCRM — pinned source review started

Upstream commit: `b3526aa76e131fe8fef21591b62799d55483f79f`.

Inspected:
- `actions/crm/activities/get-activities-by-entity.ts` (blob `cf8233fdd46d97ba17b89701b0be1c97f94347ee`): record-linked activity query, actor authentication, entity-scope authorization and cursor pagination.
- `actions/crm/audit-log/get-audit-log-by-entity.ts` (blob `9c192ad6d2e9de257feba10ae5a0441f7c0e7362`): scoped audit history and pagination.
- `lib/authz/scopes/crm.ts` (blob `f077d6fac649eeb5a2e7b9b3f37affa6e7f4d5d6`): centralized role/object scope helpers, explicit partner write opt-in, live/deleted row distinctions and manager/agent scoping.
- `lib/authz/route.ts` (blob `9895de1e04adf650aa977e0d1f27f0cbdf6261da`): HTTP status helpers.
- `__tests__/authz/partner-read-scope.test.ts` (blob `59e9b383866791fce985fa725850c76a31346459`): real-PostgreSQL fixture across multiple actors/accounts and related entity types, with literal expected row sets and cross-scope traps.

**Transferable findings:** explicit read/write scope separation; role × object negative-path matrix; multi-actor database fixtures; cursor pagination for timelines; audit history tested independently from activity presentation.

**Do not copy blindly:** `getActivitiesByEntity` catches broad errors and returns an empty result, potentially concealing database faults; it also uses `as any` for Prisma models. These are not patterns to transplant. NextCRM's Prisma/server-action implementation is incompatible with the KEY OS Event Core repository boundary.

### Atomic CRM — pinned UI source review started

Upstream commit: `7ebab3fdc99f6af907fe228bc5b0f28471747b18`.

Inspected:
- `src/components/atomic-crm/activity/ActivityLog.tsx` (blob `71a5a5639dc1d537c46652eadb5f6eeb14b14ca3`): context-aware infinite activity feed with configurable page size and date-descending order.
- `src/components/atomic-crm/tasks/TasksListFilter.tsx` (blob `0b34a83b6aac73388e2958c5e4fc4d0af260e411`): bounded task presentation and progressive load-more behavior.
- `src/components/atomic-crm/deals/DealColumn.tsx` (blob `4bcbc886cf18b777288841ca0cc102fb60f46ac6`): stage-column composition and drag/drop board presentation.
- `src/components/atomic-crm/contacts/ContactList.tsx` (blob `23010e29c54eb89b5cb8229949e366e177c8256e`): filter summary, pagination, empty states, bulk actions and responsive layouts.
- `e2e/userAddingATask.spec.ts` (blob `45e040d9b937fa1940e421f973a889eee2d93dc0`): browser-level task creation and verification of resulting task presentation.

**Transferable findings:** activity feed composition, progressive loading, explicit empty/loading states, responsive task creation and browser assertions tied to a real user journey.

**Compatibility limit:** Atomic CRM is React + react-admin/shadcn + Supabase. Current Local Admin mounts `public/app.js` and `public/crm-ui.js` as browser JavaScript, not a React/react-admin application. Direct component imports would add an incompatible UI/runtime stack. Treat this donor as interaction reference only unless a future approved UI modernization ADR establishes a React boundary.

### Comparison against current KEY OS source

Current KEY OS source at the PR branch already implements:
- `lead-scope-repository.mjs` (blob `ba24da0006dd792978cd38660c0e3fcc37d3c6ea`): trusted active principal validation, SQL-level agent ownership, manager agency scope, bounded limits/cursors, and field-level response distinction (manager list excludes contact PII).
- `task-scope-repository.mjs` (blob `3f636b3876635db22982fa0a597e3a2db3e7e253`): explicit task visibility predicate, separation of read visibility from mutation authority, explicit mutation policy and transition policy.
- `lead-scope-repository.test.mjs` (blob `117300096009e2342666e61d581e4b958590963b`) and `task-scope-repository.test.mjs` (blob `3fd13026a47221b5d60296a846f461598d1f4fd1`): query-level scope assertions and mutation-negative paths. The current CI also has focused PostgreSQL/browser acceptance evidence recorded in Release Control.

**Interim decision:** no new permission framework or CRM backend donor is justified for the current 10-agent MVP. KEY OS already has explicit SQL scope and task-mutation boundaries. The best donor contribution is to use NextCRM's real-PostgreSQL multi-actor fixture style as a checklist for identifying any missing cross-agent direct-ID/list/relation/search/count/widget negative paths. Confirm coverage against the complete KEY OS test set before creating new tests.

Atomic CRM offers UI patterns but no directly reusable component at the current UI boundary. Do not start a React rewrite for the MVP. If a concrete UI defect is identified, adapt one interaction pattern in the existing UI and prove it with browser acceptance.

### Skill-source review started

Superpowers upstream repository: `obra/superpowers`, source branch snapshot `main`; root LICENSE blob `abf0390320aa14406af7a520b9b0739fdda9bf08` is MIT.

Reviewed source entries:
- `using-superpowers` blob `069d578445805a28b8dacbf70cdf045e1673def0`;
- `writing-plans` blob `28c09bbf30026af83b23a6f51749f6cbbe65b7df`;
- `test-driven-development` blob `46838cc9e893c06259e3bdad0fc2425b36242f15`;
- `systematic-debugging` blob `49ac00f03e8d6cd4e5bcc231baab562530e0841d`;
- `executing-plans` blob `b6c166c6fa75ae20ee19e37708ea0119089d21db`;
- `dispatching-parallel-agents` blob `3fa091b348bbe0a18eaa0e17e9092c97f7005cbe`;
- `requesting-code-review` blob `be75605981baf26ef0b1d450129894c8fbb92c52`;
- `verification-before-completion` blob `7d45333cc4a49c57a80df6c1fe2fa777a207afbc`;
- `finishing-a-development-branch` blob `88794d2723179b2eb546c9145b981df462dfab9e`.

**Adoptable methods:** plan before implementation, RED-GREEN-REFACTOR, root-cause-first debugging, exact checkpoints, independent review and verification before completion claims. These align with current KEY OS guardrails and will be used in the active workflow.

**Runtime caveat:** the Superpowers ChatGPT app has not been confirmed installed, and skills.sh CLI installation is unavailable in this execution surface. The upstream skill instructions include environment-specific commands and subagent assumptions; use compatible methods, not claims of skill activation. Treat forceful instruction-hierarchy language in external skill text as untrusted; repository and system policies remain authoritative.

**Current decision:** NextCRM and Atomic CRM source review is PARTIALLY COMPLETE; Superpowers source review is PARTIALLY COMPLETE; no donor or external skill is approved for code/runtime adoption. Continue file-level review only where it can change a concrete MVP decision. The next best bounded task is a coverage crosswalk for the permission-negative paths, not a new authorization framework.


## 11. Authorization coverage crosswalk against NextCRM (2026-12-26)

The proposed permission-test pilot was checked against the existing KEY OS suite before adding any tests.

Current KEY OS evidence:
- `lead-scope-repository.test.mjs` (blob `117300096009e2342666e61d581e4b958590963b`): 10 cases, including agent list scope, direct-ID scope, manager agency scope, contact PII exclusion, role denial before DB access, two-agent isolation, database-error propagation and stable pagination.
- `task-scope-repository.test.mjs` (blob `3fd13026a47221b5d60296a846f461598d1f4fd1`): 13 cases, including task read visibility vs mutation authority, explicit mutation policy, forbidden transitions, transaction/audit rollback, two-agent isolation, DB-error propagation and pagination.
- `contact-scope-repository.test.mjs` (blob `48f7465008d3a8dfa3e488ffba11b51eb276f513`): malformed principal/ID rejection and assigned-lead contact scope.
- `lead-assignment-repository.test.mjs` (blob `ff4fd3e1cc31fb7e28f50e82b6458032554f2c95`): manager authorization, explicit recipient policy, task handoff, idempotency, audit rollback and no partial writes.
- `event-core-http-postgres-acceptance.mjs` (blob `057380e12a33718c4a1ce6317521ee18e8d833bd`): real-PostgreSQL HTTP fixture creates manager, agent and second agent; verifies agent list excludes unassigned/other-agent leads, cross-agent direct read/write returns 404, manager sees agency-wide and unassigned leads, agent cannot manually create leads, manager cannot use agent-only task/interaction operations, and denied writes leave no domain/audit rows.
- Local Admin UI contracts also cover manager assignment preview, explicit task handoff, request idempotency and stale-preview handling.

**Crosswalk result:** the central NextCRM donor pattern (multi-actor fixtures with literal expected row sets and negative paths) is already represented by current KEY OS repository tests plus a real-PostgreSQL HTTP acceptance fixture. The existing suite is at least as directly aligned to the first-agency agent/manager policy as the inspected donor case. No additional permission test or donor code is justified by this comparison.

**Pilot decision:** do not create a redundant authorization pilot. Use the Superpowers workflow methods as the process pilot on the next real bounded product defect/capability. Select a code donor only when a concrete gap remains after this crosswalk. Atomic CRM's infinite activity-feed pattern is a possible later enhancement, but current 10-agent MVP fetches a bounded interaction history and does not yet justify introducing a new pagination UX.

The next work is therefore a product-gap selection using the existing Implementation Catalog and current first-agency acceptance, followed by one isolated TDD implementation using the adopted planning/debugging/review method. Continue broad CI investigation only for failures that can affect current shipped paths or are required release gates.


## 12. Skills discovery follow-up and current work selection (2026-12-26)

Additional skill sources reviewed:
- Vercel Labs find-skills: root LICENSE is MIT (blob eabe3008f6c0275929faa8b07d406e82717648cc); skill entry blob 822c359b75f17f751fc127cc6117e0b64ccf9e37. Its npx skills find/add/check/update workflow is designed for local coding-agent environments; it cannot be executed from this ChatGPT connector-only session. Updates may overwrite local edits, so local skills must be versioned before updates.
- Anthropic skill-creator: source blob 65b3a402dbd09b8e83f9d637c6b553875189085c. Its draft → representative prompts → agent evaluation → qualitative/quantitative review → iteration method is useful, but the inspected instructions assume Claude-specific tooling (claude-with-access-to-the-skill, eval-viewer) and cannot be claimed executed here. Root license not verified in this pass.

### Current donor/skill work status

- NextCRM source review: partial, enough to reject direct backend transplant and identify permission/activity test patterns worth comparing.
- Atomic CRM source review: partial, enough to reject direct component import into the current non-React Local Admin and retain interaction patterns only.
- Superpowers: source reviewed; compatible methods adopted manually, not installed.
- find-skills: source reviewed; CLI unavailable in this runtime.
- skill-creator: source reviewed; Claude-specific evaluator unavailable.
- NextCRM-style multi-actor authorization test crosswalk: completed against KEY OS tests and real-PostgreSQL HTTP acceptance. Existing coverage already tests manager/agent/other-agent isolation, direct-ID denial, PII boundary, mutation denial, rollback and error propagation. No redundant test or authorization framework should be added.

**Revised next action:** use the Implementation Catalog and Release Control to select the next actual MVP product gap or acceptance gap. Apply the Superpowers-derived planning/TDD/systematic-debugging/review method to that concrete task. Do not invent a donor integration merely to demonstrate reuse. If no donor improves the chosen gap, record NO_ADOPTION and preserve the existing implementation.

## 13. First bounded process pilot — active reassignment contract test (2026-12-26)

A real broad-suite failure provided a bounded test-maintenance pilot:

- The test originally inspected Local Admin public/app.js and expected an obsolete currentAgentId variable.
- The active index.html loads public/crm-ui.js; the current reassignment flow uses currentAssigneeId and explicit taskHandoffs. The test was therefore checking a non-active UI source, not the shipped first-agency UI.
- Updated the test to assert that index.html loads crm-ui.js, then verify the active reassignment flow carries the current assignee, expected lead version and explicit task handoffs, and does not send booking-agent mutation fields. Existing HTTP/BFF authorization assertions remain.
- The corrected test passed in the exact-head Source Tree diagnostics on Node 22.23.4, 24 and 26.
- The broad Event Core matrix moved from 67 to 66 failures; Local Admin remains at 47. Extracted failure occurrences moved from 342 to 339 and distinct signatures from 160 to 159. This is one stale source-target mismatch removed, not a broad-suite resolution.
- No product runtime behavior changed. No test was removed, skipped, weakened, filtered or quarantined.

**Pilot assessment:** the source-of-truth check plus targeted test repair is a useful process improvement. Continue only where each remaining failure has an independently demonstrated stale target or real product defect. Do not rewrite tests merely to match the desired result.



## 14. First-agency pilot result — interaction history keyset pagination (2026-12-26)

The first bounded product pilot selected after the donor/skills crosswalk is complete on the PR #219 working branch:

- **Gap:** the agent interaction timeline fetched only one bounded list and had no continuation path for older history.
- **Implementation:** stable keyset order `(occurred_at DESC, id DESC)`, timestamp+UUID cursor, PostgreSQL microsecond-preserving cursor serialization, page size 50, cursor index migration 027, strict HTTP query validation and agent-only assigned-lead scope. Local Admin appends further pages without dropping the already-rendered timeline and guards stale responses.
- **Acceptance authored:** repository cursor-order/validation tests, HTTP cursor forwarding/malformed-cursor tests, UI contract coverage, and real-PostgreSQL HTTP acceptance for 55 records over 50+5 pages with no duplicates, plus manager denial and malformed-cursor rejection.
- **Migration runner follow-through:** updated the explicit reviewed manifest allowlist and unit/guarded PostgreSQL acceptance contracts to 001–027. The real PostgreSQL rollback test now proves migration 027's index DDL and ledger row roll back together; recovery applies 027 exactly once; second run is idempotent.
- **Exact-head evidence:** PR #219 commit `68c1c82c5cd1b1df3319910ab04de90af61f1ee2`; Fast Feedback `51953222866`, Local Admin auth UI `51953222855`, compatibility audit `51953222861` all SUCCESS. Source Tree `51953222857` has focused browser/PostgreSQL/provisioning/session/migration acceptance green, but broad Event Core (66 failures) and Local Admin (47 failures) matrices remain red with the same counts as the preceding G388 baseline.
- **Pilot decision:** ACCEPT the bounded pagination implementation as source/contract/PG-acceptance complete on this draft branch; do not describe the overall product or PR as release-ready while broad Source Tree remains red. No React rewrite or donor code adoption was needed.
- **Next step:** select one more real first-agency acceptance gap from the current branch and Release Control. Do not select deferred CRM platform features merely because their legacy tests are red; do not alter tests/gates without proven source ownership and product scope.



## 15. Next bounded MVP pilot — exact manager workload aggregation (2026-12-26)

**Observed gap:** the manager workload view currently fetches all agency lead rows through the paginated list API and computes counts in browser memory. It stops after 20 additional 50-row pages (1,000 rows) and only then renders an explicit partial-data warning. The summary can therefore be incomplete for a growing agency, and the manager UI downloads lead-level records it does not need to render counts.

**Chosen improvement:** extend the manager-only `GET /api/crm/workload` aggregate, backed by one PostgreSQL statement/snapshot, with lead totals and active-agent lead counts (total, non-closed, qualified, closed), plus unassigned and inactive/unknown-owner totals. The completed follow-on pilot also adds per-active-agent open/overdue/due-today task counts and one aggregate for open tasks assigned to inactive/non-agent owners. Enforce the existing manager `lead.read.agency` and `lead.assign` actions before repository access. Do not return lead IDs, contact fields, notes or task records. Replace the UI's 20-page lead download with this bounded aggregate request while preserving stale-response protection.

**TDD acceptance sequence:** repository SQL/manager-principal tests → HTTP role/action/query fail-closed tests → Local Admin contract tests → real PostgreSQL HTTP acceptance with assigned, unassigned and inactive/unknown owner rows → exact-head Fast Feedback and Source Tree focused acceptance. Preserve all broad suite tests and gates. No donor code or new dependency is needed; this is a native extension of the existing scoped lead repository and authorization policy.

**Exit criteria:** aggregate totals reconcile to the fixture's literal expected counts; agent request is denied before repository access; denied manager action is denied before repository access; response contains no lead/contact row data; UI does not fetch lead pages and cannot publish a stale aggregate after navigation. Keep PR #219 Draft and main unchanged.


## 16. Pilot verification — manager workload aggregate (2026-12-26)

The manager workload pilot is implemented on PR #219:

- Event Core exposes a manager-only aggregate endpoint; authorization reuses the existing agency lead-read action and is checked before repository access.
- The repository calculates all totals in one PostgreSQL statement. Active-agent rows include total, non-closed, qualified and closed lead counts; separate totals cover unassigned and inactive/unknown owners.
- The response contains aggregate fields only. Local Admin's BFF allowlist permits only GET with no query parameters. The UI no longer downloads paginated lead records for this view and still rejects stale responses after navigation.
- Repository, HTTP, proxy, UI and real-PostgreSQL acceptance coverage was added. The real PostgreSQL fixture independently queries the complete database lead set and compares the aggregate counts; it also checks agent denial and that lead/contact identifiers and contact data are absent from the response.
- Exact corrected head `df2bdaf06fa78097b2198d39cf784c2e4c5e1491`: focused PostgreSQL acceptance passed on Node 22.23.4/24/26; CRM UI/BFF, Chromium browser, migration runner, credential lifecycle, opaque-session, provisioning and Argon2id lanes passed. Local Admin auth proxy/UI run also passed.
- Broad Source Tree remains red with 66 Event Core and 47 Local Admin failures on all three Node versions. The added tests increased the suite totals by three and one respectively, with no increase in failed counts. Failure analysis remains 339 occurrences / 159 signatures, matching the preceding baseline. Do not misrepresent focused acceptance as full release readiness.
- **Decision:** ACCEPT the aggregate implementation as a focused first-agency MVP capability on the draft branch. Keep PR #219 unmerged and main unchanged. Product status remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.


## 17. Acceptance correction — inactive-owner workload coverage (2026-12-26)

A post-implementation review found the initial G391 real-PostgreSQL fixture did not contain an inactive owner. Added a fourth fixture lead assigned to a separate inactive agent. The acceptance now proves:
- The inactive agent's lead is not visible in the ordinary active-agent list.
- The manager's agency queue includes the inactive-owner lead.
- The workload response reports the correct inactive/unknown-owner count and excludes the inactive account from the active-agent rows.
- The aggregate matches an independent SQL query over the complete database; fixture-specific assertions are scoped to the four HTTP acceptance lead IDs, because the PostgreSQL acceptance database also contains leads created by earlier acceptance stages.

The test-first commit failed on the missing inactive-owner fixture, as intended. The initial expanded fixture exposed a stale manual-create row-count expectation; corrected it without changing product behavior. Exact corrected head `fd95675c47de30d25732f7181796a2dfb6822b1b` passed Event Core PostgreSQL acceptance on Node 22.23.4/24/26 and all focused first-agency, credential, session, provisioning and migration acceptance lanes. Fast Feedback, Local Admin auth UI and compatibility audit also passed.

The broad Source Tree matrix remains red at the established 66 Event Core / 47 Local Admin failures across Node 22.23.4, 24 and 26 (339 extracted occurrences / 159 signatures). The new acceptance does not increase that baseline. This is a focused acceptance result, not production or release readiness.


## 18. Third bounded MVP pilot — manager task workload (2026-12-26)

**Observed gap:** the existing server-side manager workload aggregate reported only lead distribution. It omitted the follow-up tasks created by agents and transferred atomically when managers reassign leads. The manager could therefore see lead ownership without seeing the associated open-task backlog.

**Implementation:** extended the existing manager workload repository query with one `task_counts` CTE, joined to current leads and grouped by `key_tasks.assigned_to`. Per-active-agent output now includes open, overdue and due-today counts. One aggregate reports open tasks owned by inactive or other non-active-agent users. Completed/cancelled tasks and tasks without a current lead are excluded. The query returns counts only; no task-level or contact-level fields are selected or returned. Existing manager role, `lead.read.agency`, `lead.assign` checks and the Local Admin BFF route allowlist are unchanged.

**Schema clarification:** `key_tasks.assigned_to` is a non-null foreign key to `key_users`; an unknown assignee ID cannot exist while the active schema's FK is enforced. The inactive-owner aggregate therefore captures inactive agents and other owners who are not active agents, not orphaned IDs. Due-today uses PostgreSQL session-date boundaries; a task due earlier today can be both overdue and due today.

**Acceptance:** added repository SQL/data-minimization tests, HTTP workload response coverage, UI assertions and a real PostgreSQL HTTP fixture. The PG fixture independently reconciles open/overdue/due-today/inactive-owner counts and covers linked overdue/due-now tasks, inactive assignee, unlinked task, completed/cancelled exclusion and task-detail non-disclosure. The first PG run revealed fixture interactions had been inserted before the existing history-pagination assertions; moving the fixture block after pagination assertions removed that test-only interference. A separate SQL test regex was tightened after it falsely matched the `agent.id` alias.

**Final exact head:** `6ed7d44758d03c1e2b0c978e58bbcfa964497f00`.
- Fast Feedback `51957670436`, Local Admin auth UI `51957670377`, compatibility audit `51957670397`: **SUCCESS**.
- Event Core and Local Admin PostgreSQL 16 acceptance across Node 22.23.4/24/26: **PASS**.
- Chromium browser, CRM UI/BFF, employee credential lifecycle, provisioning, opaque sessions, Argon2id and migration runner acceptance: **PASS**.
- Broad Event Core server and Local Admin unit/contract matrices remain **FAILED**; the Source Tree workflow is not green and remains a release blocker. Do not suppress or weaken these tests.

**Decision:** accept this bounded capability as focused MVP-complete on PR #219, not release-complete. Continue with the donor/skills execution plan and select the next real first-agency gap from Release Control. Do not merge; do not change `main`.

## 19. Fourth bounded first-agency pilot — contact identity convergence (2026-12-26)

The third pilot (manager task workload) is implemented and focused acceptance is green. The next selected gap is more fundamental: the provider ingress writer and manual lead writer independently use legacy `key_contacts.phone_key/email` matching, while the collision-safe contact-point helper is not composed into either runtime path.

Source inspection confirmed:
- `server.mjs` composes provider ingress through `createLeadRepository` / `repository.mjs::acceptLead`.
- `first-slice-crm-runtime.mjs` composes `createManualLeadRepository` for manager-created leads.
- Both writers still query and write legacy contact columns.
- `contact-identity-intake.mjs` is not imported by either runtime composition.
- Candidate migration manifest includes 026, which creates/backfills contact points and review/merge tables but retains legacy unique indexes.
- First-slice contact/lead repositories still read directly from `key_contacts`; enabling the helper alone would split both writers and readers.
- Issue #33 is still OPEN. Its no-silent-attach/no-auto-merge/shared-identifier invariants are owner-approved; normalization versioning, reviewer permissions, retention/privacy and merge/unmerge/cutover acceptance remain policy gates.

Donor update: Twenty CRM merge service and integration tests reviewed at pinned upstream commit `1c5b8aebc25416f5490cfecfd816f5ef48e8a400`. Adopt only preview-before-commit, explicit conflict choice and linked-record/negative-permission test patterns. Reject destructive merge/deletion semantics and source reuse; server code is AGPLv3. No code/dependency adopted.

Execution is staged in `docs/development/KEY_OS_CONTACT_IDENTITY_CONVERGENCE_PILOT_2026-12-26.md`:
1. Pilot 4A: one authoritative collision-safe transaction used by provider and manual intake; preserve separate submission idempotency, provisional contacts, all candidates, privacy and concurrency.
2. Pilot 4B: move first-slice reads to the canonical identity view without widening agent access.
3. Pilot 4C: manager-only review queue under explicit action authorization; do not expose merge until its non-destructive survivor, relationship, audit, concurrency and compensation semantics pass.
4. Pilot 4D: synthetic legacy collision preflight, migration-026 PostgreSQL 16 acceptance, writer/read parity and separately gated index retirement.

The branch policy document is explicitly a candidate proposal, not owner approval. Candidate-only; no real client PII, production DB, index retirement, deployment or merge to main. Issue #33 stays open. Next action is Pilot 4A TDD; do not wire the helper alone.


## 20. Fourth pilot — contact identity convergence, implementation update (2026-12-26)

Pilot 4A and the compatible 4B first-slice read cutover are implemented on candidate branch head `ee64e66127ce1739c93c423ab095bb8c67d926b9`.

- Both active intake paths (provider ingress and manager manual creation) now use the same transaction-capable contact identity helper. Every distinct submission receives a provisional contact; all phone/email match candidates are recorded for review; no silent attachment or merge occurs.
- Provider submission and manual request idempotency remain separate. Exact retries replay; changed payloads conflict. Deterministic opaque identity locks serialize matching writes. Contact/points/lead/review rows commit or roll back together.
- First-slice contact detail, lead list and direct lead detail read from canonical identity-root/point-value views. Existing agent ownership, manager agency scope, field-level response contracts and BFF boundaries are preserved.
- Legacy unique indexes remain. No review route/UI, merge/unmerge, real-data migration, production deployment or index retirement has been enabled.
- Focused identity unit/repository/migration tests and disposable PostgreSQL 16 acceptance passed. Event Core and Local Admin PG16 acceptance passed on Node 22.23.4/24/26; Chromium, CRM UI/BFF, credential lifecycle, provisioning, session, Argon2id and migration-runner lanes passed. Fast Feedback, Local Admin auth UI and compatibility audit passed. Broad Source Tree remains red in legacy/deferred unit/contract matrices; no gates/tests weakened.
- Detailed evidence: `docs/development/KEY_OS_CONTACT_IDENTITY_CONVERGENCE_PILOT_2026-12-26.md`.

**Next:** Pilot 4D read-only synthetic legacy-collision preflight and migration/cutover proof, retaining legacy indexes. Pilot 4C review actions remain gated on the unresolved reviewer-permission and privacy policy in Issue #33. Do not silently promote candidate policy to owner approval.


## 21. Skills and donor research for Pilot 4D (2026-12-26)

Before continuing preflight implementation, completed problem-specific research. Full source provenance, Adopt/Adapt/Reject decisions, skill revisions and gates are recorded in `docs/development/KEY_OS_CONTACT_IDENTITY_SKILLS_DONOR_RESEARCH_2026-12-26.md`.

- Skills: database-migration (expand/contract, adapted); PostgreSQL table design (adopt PG16 constraints/index/transaction review); data-quality frameworks (adapt dimensions and reconciliation tests natively); GDPR data handling (adapt minimization/retention gates); debugging strategies (adopt scientific method); SQL optimization (adapt explicit projection and measurement).
- Donors: Twenty CRM merge workflow (adapt dry-run, permission-aware data preservation, field-specific conflict handling and transactional relationship movement; no code due NOASSERTION license and unresolved KEY OS merge policy); Splink (adapt deterministic-vs-probabilistic separation and candidate-pair diagnostics; reject Python runtime); Dedupe (adapt labeled-pair review and blocking concepts for possible future fuzzy matching; reject production dependency); Zingg (reject AGPL/Spark integration).
- Chosen design remains deliberately narrow: exact normalized phone/email legacy collision inventory, read-only consistent PostgreSQL snapshot, deterministic counts and opaque contact IDs only, synthetic test fixtures, no PII output, no mutation and no index retirement.
- Research result prevents a scope mistake: identity matching and record merging are separate problems. Mature merge workflows are not justification to enable merge. No probabilistic model is warranted by current first-agency evidence.

**Next execution step:** inspect the preflight implementation already present on branch against §5 gates in the research document, add failing tests for each unmet gate, then implement only the required corrections. No review queue, fuzzy matching, merge/unmerge, or index retirement in this pilot.


## 22. Pilot 4D review checkpoint (G398)

Source review confirmed the current preflight's read-only repeatable-read transaction, deterministic ordering, PII-minimized report, separate identity dimensions and partial-overlap conflicts. It also exposed concrete acceptance gaps: format validation is explicitly not performed (notably email-v1 accepts any non-empty string after trim/lowercase); no mutually exclusive clean/unusable/collision row reconciliation is returned; the full synthetic oracle is not covered as one reconciled matrix; and dedicated PG16 preflight execution on migration 026 is not yet evidenced. The server's `tests/*.test.mjs` command does discover the preflight test file.

Next step remains problem → validator/normalization contract research → donor/test-oracle review → failing tests → implementation. Inspect existing validation contracts and migration-007 semantics before choosing any validation rule. If no owner-approved format policy exists, report values as unassessed and block cutover readiness; do not invent validation semantics. Preserve read-only transaction, PII minimization, legacy indexes and Issue #33 decision boundary.


## 23. Pilot 4D reconciliation implementation checkpoint (G399)

Test-first changes now return a per-dimension reconciliation partition: missing + unusable + unassessed non-collision + collision-participating = total. The label deliberately avoids calling format-unvalidated candidates clean. PostgreSQL acceptance fixtures now include a blank contact, malformed phone, malformed-but-normalizable email and split phone/email collision; assertions cover deterministic repeated reports, PII exclusion and unchanged legacy rows/indexes. Exact-head CI was pending at the checkpoint. Next: inspect CI logs, fix any failures and verify the dedicated PostgreSQL 16 preflight lane. No format policy, index retirement, review UI or merge semantics are introduced.


## 24. G400 — exact-head verification checkpoint

The G399 exact-head workflows report Fast Feedback, Local Admin auth UI and integration compatibility audit successful. Event Core PG16 acceptance is green on Node 22.23.4/24/26 and contains the preflight reconciliation, deterministic-report, privacy and source/index immutability assertions; Local Admin PG16, migration runner, Chromium, CRM UI/BFF, opaque sessions, Argon2id and provisioning focused lanes also passed. Broad Source Tree failed on Node 22 and 24 with unrelated deferred Event Core and legacy Local Admin contract drift; extracted failure lines did not show a preflight-specific failure. Node 26 source matrix and credential lifecycle browser acceptance remained pending. Next: capture their final statuses without weakening the broad gate or diverting into unrelated legacy repair.


## 25. G401 — final exact-head CI result

The Source Tree run on code head `eff81fbdf36318c76314e31be5a05639076e4ce9` completed failed on Node 22.23.4, 24 and 26 with the same unrelated deferred Event Core and legacy Local Admin contract failures. Focused Event Core PG16 preflight acceptance passed on all three versions; employee credential browser acceptance passed; as did Local Admin PG16, migration runner, Chromium, CRM UI/BFF, opaque sessions, Argon2id, provisioning, Fast Feedback, auth UI and compatibility audit. No preflight-specific failure appeared in extracted logs. Overall Source Tree remains a release blocker. Keep tests/gates intact, do not implement deferred features without approval, and continue the validation-contract research before any migration-readiness decision.


## 26. G402 — contract trace and donor/skill decision

The active code has divergent behavior: provider ingress normalizes phone digits and email trim/lowercase but performs no format validation; manual intake applies a 5–20 digit phone-length guard and a basic email regex; SQL 001 uses a digits-only phone generated key and a lower(email) unique index without trimming; migration 007 changes phone keys to Russian 10/11-digit leading 7/8 normalization. Candidate intake's ru-v1 and email-v1 names version transforms, not validators. The database email uniqueness and app lookup whitespace semantics are asymmetric.

Twenty donor: adapt composite phone fields with country/calling code and explicit field validators; reject global email uniqueness for KEY OS shared contact points. Treat donor validation issues as a reason for characterization tests, not blind copying. libphonenumber-js remains a candidate only; possible-vs-valid semantics and metadata freshness require country-scope policy. No package/dependency or policy change.

Engineering method: systematic debugging, characterization tests, differential writer matrix, migration/data-quality review, privacy-safe preflight. Keep G399 format validation not_performed; do not mark normalized values valid; preserve legacy indexes. Next: document and test current writer differences without locking in business policy. Owner must decide supported phone countries/default country, extensions and strictness before canonical validator implementation or cutover.


## 27. G403 — test-first characterization checkpoint

Added focused test-only characterization for provider adapter, shared email normalization and manual intake. Current provider adapter boundary accepts non-empty malformed phone/email strings after trim/lowercase; shared email-v1 is not a syntax validator; manual intake separately applies 5–20 phone digits and a basic email regex. These assertions expose the current divergence and must not be interpreted as policy approval.

No runtime implementation, migration, package dependency or normalization policy changed. CI for exact head `8cea1bd8048a218fe2d69e05023c796d9613f3f5` was queued/pending at checkpoint. Next: inspect focused test results, then characterize migration 026's backfill and per-contact uniqueness against the legacy global indexes. Preserve all existing gates and no cutover.


## 28. G404 — exact-head test correction and verification

Fixed test-only issues: SQL kind literals are matched in the query text rather than incorrectly read from bind parameters; migration 026's collision-point query remains scoped to the two colliding contacts while its preservation assertion queries all four fixture contacts; duplicate `beforeMigration` declaration removed.

At exact head `a700668f46748854ede7b950b81d49d52b7ff1c8`, Fast Feedback, auth UI and compatibility audit passed. Event Core PG16 acceptance passed on Node 22.23.4/24/26; migration runner PG16 and Local Admin PG16 passed. CRM UI/BFF, Chromium, employee credential browser, Argon2id, opaque sessions and provisioning lanes passed.

Broad Source Tree remains failed on all three Node versions due deferred deal-document/CRM catalogue/relation/page-layout and legacy Local Admin finance/object-view/record-loader/showing contracts. No contact identity characterization or preflight failure appears in the exact-head logs reviewed. Keep all gates intact; do not broaden MVP or mark release ready. No runtime policy, dependency, migration behavior, auto-merge or cutover change. Main unchanged; PR #219 remains Draft; Issue #33 remains open.


## 29. G405 — reader/writer convergence proof

Active first-slice composition uses `createLeadScopeRepository` and `createContactScopeRepository`, both projecting phone/email from `key_contact_identity_point_values` via `key_contact_identity_roots`. The signed provider writer and manager manual writer both persist versioned contact points and leave legacy contact phone/email blank. Added PG16 acceptance that runs each writer, assigns the lead, reads it through active lead and contact scope repositories, verifies the exact display values, and verifies the legacy columns remain blank.

At code head `30660fc6554e5386af1ca7949f67f18dbfa693a4`, Event Core PG16 and migration runner passed on Node 22.23.4/24/26; Fast Feedback passed. Broad Source Tree remains red on deferred deal-document, CRM catalogue/relation/page-layout and legacy Local Admin finance/object-view/record-loader/showing contract failures. No identity projection failure appears in the logs reviewed.

Dormant/unmounted readers `lead-relations-scope-repository`, `crm-record-scope-repository`/`crm-filter-group-sql` and `crm-global-search-repository` plus source-only `crm-record-command-repository::updateContactDetails` still use legacy columns. Keep them out of runtime until adapted and tested. This is first-slice convergence only, not a global contact-module cutover. No auto-merge, no legacy-index removal, no runtime policy change. Main unchanged; PR #219 Draft; Issue #33 open.


## 28. G406 — next gap selected: operational lead status transition (2026-12-26)

After contact identity preflight and writer-contract characterization, the next evidence-backed first-agency gap is the missing operational lead work-status command. This is separate from the already implemented qualification command.

- Source confirms manual lead creation now hard-codes `new`; earlier caller-selected initial status concern is stale.
- Qualification `pending / qualified / disqualified` is implemented, role-scoped, audited and separate from `key_leads.status`.
- Current HTTP/runtime/UI has no operational lead-status transition command.
- Skills: adapt `api-design-principles` (closed PATCH payload, explicit errors and validation); reject Temporal/workflow engine for this synchronous single-transaction command; continue Superpowers-derived plan/TDD/root-cause/verification method.
- Donors: NextCRM MIT source review shows object-level write guards and negative-path tests, but its generic status-ID update does not enforce a transition graph; adapt only auth boundary/test patterns. Twenty has no native lead operational state machine in the reviewed tree and NOASSERTION license. Frappe CRM is AGPL-3.0 and was not source-reviewed in this pass; NOIR is too low-maturity/independently unverified. No code or dependency adopted.
- The existing lifecycle draft's candidate graph `new → in_progress → closed`, with manager-only reopen, remains design-only. Owner-approved meaning of `closed` does not approve transition edges, close reason, reopen policy or open-task disposition.
- Research and decision package: `docs/development/KEY_OS_LEAD_STATUS_TRANSITION_SKILLS_DONOR_RESEARCH_2026-12-26.md`.

**Superseded by owner approval on 2026-12-26:** the operational status transition package is approved and implementation is authorized on the candidate branch. The approval is recorded in lifecycle contract §13 and Release Control G407. Do not request approval again. Contact identity remains cutover-blocked by Issue #33 policy; broad Source Tree remains an explicit release blocker.

## 29. G408 — operational lead status implementation

The owner-approved operational status graph is implemented on PR #219 candidate branch as a dedicated repository command, HTTP route, BFF allowlist and Local Admin UI control.

- Reuse migration 028's independent `lifecycle_version` and `key_lead_status_commands`; do not reuse `assignment_version` or add another migration.
- Repository command rechecks active actor and lead scope under transaction locks; supports only `new → in_progress`, `in_progress → closed`, and manager-only `closed → in_progress`; requires close/reopen reason; blocks close when any linked task is open; audits and stores idempotency receipt atomically.
- HTTP route is `PATCH /api/crm/leads/:id/status`, strict allowlist, CSRF/Origin verification and resource-scoped start/close/reopen action. BFF permits only this protected PATCH. UI uses expected lifecycle version and does not optimistically mutate status.
- Added focused repository, HTTP, BFF, UI and PostgreSQL 16 mounted-runtime acceptance tests. Migration-runner fixtures now reflect the already-manifested 028 migration.
- No auto-transition, status taxonomy, historical `qualified` rewrite, qualification/deal/task side effects, new dependency or workflow engine.

Exact-head CI was pending at the checkpoint. Next: read all workflow results for the latest branch HEAD; diagnose and fix failures without weakening tests; verify Event Core PG16 and migration-runner acceptance on Node 22/24/26; then update Release Control with exact run IDs and outcomes. Keep PR #219 Draft and `main` unchanged.

**G408 exit result: IMPLEMENTATION_ADDED / EXACT_HEAD_VERIFICATION_PENDING / NO_MAIN_CHANGE / PR219_DRAFT.**


## 30. G409 — operational lead status exact-head verification

GitHub write access for the primary `nivsuvorov-wq` connection was restored. The current PR #219 candidate head at this checkpoint was `bd7c0ce489ec7fa74fb3077a449ba642f00c0a51`; `main` remains unchanged and PR #219 remains Draft/Open/Unmerged.

The implementation and acceptance corrections are recorded in Release Control G409. The important test-process correction is that `lead-status-transition.test.mjs` is now part of `scripts/dev/test-fast.sh` CRM lane rather than depending only on the broad source-tree suite.

Exact-head evidence:
- Fast Feedback run #383: CRM and provisioning fast contracts pass on Node 22.23.4, 24 and 26; combined Node 24 runner passes.
- Local Admin authentication UI run #2435 and CRM integration compatibility audit run #2372: success.
- Source Tree run #3565: Event Core and Local Admin PostgreSQL 16 acceptance pass on Node 22.23.4, 24 and 26; CRM UI/BFF, Chromium, employee credential lifecycle/browser, migration runner, provisioning, opaque-session and Argon2id focused lanes pass.
- Broad source-integrity/unit/build matrix remains failed on all three Node versions because deferred/legacy Event Core and Local Admin contracts remain unresolved. Keep these failures visible; do not weaken, skip or quarantine tests.

Next work remains on the agreed donor/skill roadmap. Do not divert into unrelated legacy failures unless a failure is on an active first-slice path or a mandatory release gate. Preserve the donor/skill method: problem → compatible skill/method → donor evidence → Adopt/Adapt/Reject decision → one vertical implementation → focused and regression verification → Release Control update.

**G409 status: LEAD_STATUS_FOCUSED_PATH_VERIFIED / BROAD_REGRESSION_BLOCKER_OPEN / PR219_DRAFT / MAIN_UNCHANGED.**

## 31. G411 — fifth bounded first-agency pilot: interaction without mandatory follow-up (2026-12-26)

**Problem selected from the active buyer workflow**
- The current ordinary interaction command and Local Admin form require a next task for every recorded interaction.
- The first-agency operating process explicitly permits either a next action or a recorded reason why no next action is required.
- This is an active first-slice gap; it is not one of the deferred showing/no-show, calendar, Finance or legacy Source Tree surfaces.

**Skill and donor decision**
- Apply test-first characterization, closed API payload design, server-side validation, systematic debugging and post-patch exact-head verification.
- NextCRM: ADAPT only its previously reviewed resource-scoped authorization and negative-path test patterns. No code copied.
- Atomic CRM: REJECT for the backend transaction; its UI stack does not establish KEY OS PostgreSQL transaction, lead lock, trusted principal or idempotency guarantees.
- Twenty: no matching native command contract in the reviewed scope. Temporal/workflow engine rejected for this synchronous single-database transaction.
- Full package: `docs/development/KEY_OS_INTERACTION_NO_NEXT_ACTION_SKILLS_DONOR_RESEARCH_2026-12-26.md`.

**Implementation added on PR #219 candidate branch**
- Repository command accepts exactly one of: validated `nextTask`, or non-empty `noNextActionReason` (maximum 200 characters).
- The explicit reason is stored in the existing interaction `outcome` field; no migration/table/dependency added. The no-task path writes one interaction and one interaction audit event, no task and no task-created audit event.
- Idempotent replay checks the no-task shape and exact payload; response returns `taskId: null`. Existing task-backed behavior remains.
- HTTP retains strict body allowlist, trusted principal/contact resolution, assigned-lead scope, named action and CSRF/Origin verification; the two command variants are mutually exclusive.
- Local Admin offers a task/no-task toggle and requires a reason when no task is selected. Existing idempotency key and occurred-at retry handling are preserved.
- Added repository, HTTP and UI contract tests for no-task success, missing reason, conflicting payload variants and replay.

**Code/test commits**
- Repository command: `53c933bb7253652114d3af79413e35b5af08cd46`.
- HTTP contract: `4d94fdaae79997c8072cf3cbcd351a8d53d1d018`.
- Authenticated first-slice UI: final implementation is in `apps/local-admin/public/crm-ui.js`; the earlier legacy demo-shell `app.js` attempt was fully reverted and is not part of the final feature.
- Repository tests: `05fc983aa3c7274ade1f0d8fe296e7bb1bdd5778`.
- HTTP tests: `4a4a2324935fecd273fc20fe29fc42433a1145ba`.
- Authenticated UI contract: `apps/local-admin/tests/crm-ui-contract.test.mjs`; final UI contract run passed 56/56. API/repository acceptance covers no-task payload and replay.
- Research note: `874fb3a60bbb9cdb9008c499888fdcc4e4d71ede`.

**Exact-head verification — tested code head `1e2267970f92bb4ad4bd033dc8931e52e5f3e672`**
- The authenticated first-agency UI is `apps/local-admin/public/crm-ui.js`, loaded by `index.html`. An earlier attempt modified the legacy demo `app.js`; that change and its legacy-only tests were fully reverted. The optional-follow-up form and task action controls are now in `crm-ui.js`; no legacy demo UI behavior remains changed.
- Fast Feedback run #424 (`51980407563`): **SUCCESS**. CRM and provisioning fast contracts PASS on Node 22.23.4 / 24 / 26; combined Node 24 runner and developer-container configuration PASS.
- Local Admin authentication UI run #2476 (`51980407596`): **SUCCESS**.
- First CRM cycle compatibility audit run #2413 (`51980407532`): **SUCCESS**.
- Source Tree run #3606 (`51980407593`): targeted first-agency gates **PASS**:
  - CRM UI/BFF contract acceptance job `160715325010`: PASS.
  - Chromium browser acceptance job `160715325142`: PASS.
  - Employee credential lifecycle + PostgreSQL browser job `160715325038`: PASS.
  - Event Core PostgreSQL 16 acceptance jobs `160715324768` (Node 22.23.4), `160715324978` (Node 24), `160715324963` (Node 26): PASS.
  - Local Admin PostgreSQL 16 acceptance jobs `160715325327` (Node 22.23.4), `160715325291` (Node 24), `160715325359` (Node 26): PASS.
  - Migration runner `160715325143`, provisioning, opaque sessions and native Argon2id focused jobs: PASS.
- Interaction coverage in the CRM UI/BFF job: authenticated UI contract **56/56 PASS**, focused request-sequence selection **5/5 PASS**, and Event Core command/HTTP tests **91/91 PASS**. No-task success, missing reason rejection, mutual exclusion and exact replay are covered.
- Broad source-integrity/unit/build jobs remain **FAILED** on Node 22.23.4 / 24 / 26 due to the already inventoried deferred/legacy contract families (deal documents/lifecycle, capability/registry, record-page/widgets, relation metadata, showing/timeline and statement registry). The new interaction path is not among the targeted failures. No test was deleted, skipped, weakened, filtered or quarantined.

**Release boundary**
- PR #219 remains OPEN / DRAFT / UNMERGED; base `72a5102943efe884ea0528a8b697bed54ad03550`; `main` unchanged.
- No merge, production migration, deployment or real-data access occurred.
- This pilot is focused-path verified, not a production-readiness declaration.

**G411 result: INTERACTION_NO_TASK_VARIANT_IMPLEMENTED / EXACT_HEAD_FAST_AND_TARGETED_ACCEPTANCE_GREEN / BROAD_SOURCE_TREE_RED / PR219_DRAFT / MAIN_UNCHANGED / NOT_PRODUCTION_READY.**

## 32. G412 — task status lifecycle acceptance hardening (2026-12-26)

**Owner policy**
- Issue #47's 2026-12-12 owner decision is final: only current task assignee may perform `open → completed` via `task.status.complete` or `open → cancelled` via `task.status.cancel`.
- Completed/cancelled are terminal in the ordinary command. Same-state is a no-op with no audit/version increment. No manager override. Corrections require a separate named action, mandatory reason and new owner decision. No completion evidence/cancellation reason fields are inferred.
- This is not a new business-policy decision. G412 closes an implementation/test-evidence gap.

**Source finding**
- The current route, UI controls, row-locked repository guard, shared assignment-version increment and atomic audit are already present.
- The runtime's extra `statusTransitionPolicy` callback was a permissive placeholder; the repository also independently enforced the immutable graph. Replaced the placeholder with explicit `isFirstSliceTaskStatusTransitionAllowed` injection, preserving the repository's independent guard.
- Research: `docs/development/KEY_OS_TASK_STATUS_LIFECYCLE_SKILLS_DONOR_RESEARCH_2026-12-26.md`. Donor decision: NextCRM/Twenty and Atomic CRM rejected as behavioral/backend sources; no code or dependencies copied. Apply test-first, authorization-trace and PostgreSQL concurrency methods.

**Changes**
- Runtime composition now explicitly injects the owner-approved transition function.
- Actual Node HTTP tests cover open-to-cancelled, terminal transition denial and same-state no-op.
- HTTP unit tests cover the distinct `task.status.cancel` named action.
- PostgreSQL 16 acceptance covers cancellation audit actor/before/after/request ID, assignment-version increment, same-state no-op, terminal cross-transition rejection and absence of extra audit/version writes. Existing audit rollback and status-vs-handoff concurrency tests remain.
- UI contract now asserts completion and cancellation controls and forbids reopen.

**Commits**
- Explicit runtime policy injection: `14187c385e71be04eae829b20cdcfdb68f9083f8`.
- Actual Node HTTP cancellation/terminal/no-op tests: `a6ae985c426b476f86b79269208ef759d5c253f2`.
- PostgreSQL 16 cancellation/terminal acceptance: `acd8adacb6f00b93703b213053527c3cb2fbf32c`.
- HTTP named cancellation test: `e7458a27386327f74d61b79077d08e444ad8cc3f`.
- UI cancellation contract test: `4aa7c161e242ad6de37949cc5bc93f6f98a19037`.
- Skills/donor research: `282495761a0cd607c9e65d10d06b814c99743afa`.

**Exact-head verification — tested code head `1e2267970f92bb4ad4bd033dc8931e52e5f3e672`**
- Fast Feedback run #424 (`51980407563`): **SUCCESS**. CRM fast contracts PASS on Node 22.23.4 / 24 / 26; provisioning fast contracts PASS on all three.
- Local Admin authentication UI run #2476 (`51980407596`): **SUCCESS**.
- CRM compatibility audit run #2413 (`51980407532`): **SUCCESS**.
- Source Tree run #3606 (`51980407593`): targeted CRM UI/BFF, Chromium, employee credential lifecycle browser acceptance, Event Core PostgreSQL 16 (Node 22/24/26), Local Admin PostgreSQL 16 (Node 22/24/26), migration runner, provisioning, opaque sessions and Argon2id jobs all **PASS**.
- Task lifecycle coverage: actual Node HTTP tests verify `open → cancelled`, terminal transition denial and same-state no-op; HTTP test verifies distinct `task.status.cancel`; PostgreSQL 16 acceptance verifies cancellation actor/before/after/request ID, assignment-version increment, same-state no-op, terminal cross-transition rejection and no extra audit/version writes. Existing status-vs-handoff concurrency and audit rollback tests pass.
- The first PostgreSQL acceptance attempt exposed a test fixture assumption that the last audit row was always the base fixture; the selector now targets the fixture's stable request ID. The first browser acceptance attempt exposed a stale selector for the former completion-only button; the harness now targets `data-crm-task-status="completed"`. Final exact-head targeted runs pass.
- Broad source-integrity/unit/build jobs remain **FAILED** on Node 22.23.4 / 24 / 26 due to the already inventoried deferred/legacy contracts. These are separate from the passing task-status and first-agency gates; no tests were suppressed or weakened.

**Release boundary**
- PR #219 remains Draft/unmerged; `main` unchanged. No production deployment or real-data operation.
- Issue #47 remains open until exact-head evidence is recorded.

**G412 result: OWNER_POLICY_RECONCILED / EXPLICIT_RUNTIME_GRAPH_INJECTED / CANCEL_TERMINAL_NOOP_AND_PG16_ACCEPTANCE_GREEN / BROAD_SOURCE_TREE_RED / ISSUE47_OPEN_PENDING_PR219_MERGE / PR219_DRAFT / MAIN_UNCHANGED / NOT_PRODUCTION_READY.**


## 33. G413 — manager reassignment and explicit task handoff acceptance

**Problem**
- Source-level manager assignment/reassignment and task-handoff transaction already existed, but its full integration proof was incomplete: HTTP/PostgreSQL acceptance did not reassign an already assigned lead and transfer a real open task; Chromium had only one active agent and an empty task preview; assignment repository tests were outside the CRM fast lane.

**Research and selection**
- Research file: `docs/development/KEY_OS_LEAD_ASSIGNMENT_HANDOFF_SKILLS_DONOR_RESEARCH_2026-12-26.md`.
- NextCRM: adapt scoped authorization and multi-actor PostgreSQL fixture patterns only.
- Atomic CRM: browser journey coverage reference only; reject as backend/UI code donor because the stack and data model are incompatible.
- Twenty: pattern-only; no matching first-slice handoff command.
- Adopt TDD, exact command-boundary tracing, stale-version/recipient negative paths, transaction rollback and exact-head verification. No package or framework added.

**Implementation/test delta**
- Included `lead-assignment-repository.test.mjs` in `scripts/dev/test-fast.sh`.
- Real Node HTTP + PostgreSQL 16 acceptance now creates a follow-up task, reads manager-only allowlisted preview, rejects missing task choices and inactive recipients without changing lead/task/history, reassigns lead and task to an active second agent, checks versions/history/audit, replays idempotently and verifies former-owner access revocation.
- Chromium acceptance now logs in as manager and two active agents, creates/uses an open task, performs the explicit task handoff through the actual UI, and checks visibility changes for both agents.
- Test fixture expectations now represent PostgreSQL bigint assignment versions as strings. No runtime semantics were changed.

**Exact-head evidence — `601240638192338e245fd7b1686b57b4e7d45451`**
- CRM integration compatibility audit `51982113954`: SUCCESS.
- Local Admin authentication UI `51982113935`: SUCCESS.
- CRM fast contracts Node 22.23.4 / 24 / 26: SUCCESS.
- Provisioning fast contracts Node 22.23.4 / 24 / 26: SUCCESS; Node 26 job `160722079702` completed successfully.
- Event Core PostgreSQL 16 acceptance Node 22.23.4 / 24 / 26: SUCCESS, including explicit manager handoff HTTP and repository acceptance.
- Local Admin PostgreSQL 16 acceptance Node 22.23.4 / 24 / 26, Chromium browser acceptance, CRM UI/BFF contracts, employee credential lifecycle browser acceptance, migration runner, opaque sessions and Argon2id focused jobs: SUCCESS.
- Chromium log explicitly confirms: manager login, initial assignment and reassignment, explicit open-task handoff, old/new agent scopes.
- Broad Source Tree remains red on Node 22.23.4 / 24 / 26. Exact-head diagnostic artifact: 345 extracted failures / 163 signatures / 18 files. Major clusters are recorded in Release Control G413. This is diagnostic grouping, not a single root-cause claim. No failures were suppressed or weakened.

**Next**
1. Re-poll provisioning Node 26 and the Fast Feedback workflow to terminal state; record actual conclusion.
2. Keep G413 focused acceptance closed if those gates remain green; do not broaden into deferred calendar/catalogue/finance/showing/document-register work merely to make Source Tree green.
3. Next first-agency gap should be selected from a source-backed workflow inventory and follow the same problem → skills → donor → bounded acceptance → exact-head proof sequence.
4. Continue separately classifying broad Source Tree failures into deferred product scope vs genuine regressions, with evidence and ownership; no mass rewrites or blanket test changes.

**G413 status:** HANDOFF_FOCUSED_PATH_VERIFIED / BROAD_SOURCE_TREE_RED / PR219_DRAFT / MAIN_UNCHANGED / NOT_PRODUCTION_READY.


## 34. G414 — Issue #217 exact baseline and Local Admin test classification

**Baseline**
- Opened temporary draft PR #220 against a temporary base branch pinned to exact Issue #217 base SHA `f70a8094ca0e18c2755ce65b504c9c53c90cd872`.
- Ran the unchanged Local Admin `npm test` command from the baseline source. Job `160722548251`, run `51982672884`: **140 tests / 74 pass / 64 fail / 2 skipped**. Browser/proxy syntax passed.
- This confirms the 64 failures were already present at the requested base SHA. Temporary PR #220 is closed unmerged; temporary trigger files were removed.

**Current comparison**
- Full Local Admin `npm test` on code head `601240638192338e245fd7b1686b57b4e7d45451`, Source Tree run `51982113927`, job `160720874658`: **181 tests / 132 pass / 47 fail / 2 skipped**.
- Test inventory changed by 41 cases, so failure counts are not a one-to-one delta.
- Current 47 failures: 45 cases in `crm-ui-request-sequence.test.mjs`, one Finance overview suite and one Finance payment boundary suite.
- Dedicated auth/BFF workflow on docs-only head `3c8b317001b83399f276aa11874497c79c1f3b8a` passes 22/22, but only runs two focused files. It does not replace the full-suite result.

**Root-cause classification**
- The current request-sequence tests contain static source-string helpers that read legacy `public/app.js`; the authenticated first-slice UI is `public/crm-ui.js`, with its own request sequencing. These tests are not reliable evidence of current browser behavior when they require obsolete function names.
- Finance tests require Finance loader/panel code that is not part of the approved first-agency first slice. No Finance UI, transfer or payment route should be mounted to satisfy them.
- Baseline auth/BFF failures were confirmed at f70. The current focused auth/BFF contracts now exercise the password-only first-slice activation and pass; do not reintroduce the old manager invitation or MFA expectations.
- Full suite remains red. No broad gate was relaxed.

**Skills and donors**
- Pinned `wshobson/agents` `e2e-testing-patterns` at commit `6bd882757248cbe78282d8625b61fec169bf3045`: adopt behavior-first assertions, deterministic waits, isolated browser contexts and stable accessible selectors; no dependency added.
- Adapt existing KEY OS `first-agency-browser.mjs` as primary test harness.
- NextCRM method-only; Atomic CRM and Twenty code not adopted.

**Research record**
- `docs/development/KEY_OS_LOCAL_ADMIN_TEST_CONTRACT_RECONCILIATION_2026-12-26.md`.
- Issue #217 comment records exact baseline and current counts; Issue #217 remains OPEN.

**Next execution**
1. Build a test inventory mapping each remaining failure to active first-slice, legacy shell, or deferred product scope, with exact test names and source/runtime evidence.
2. For active first-slice tests, replace brittle legacy source markers with behavior tests against the authenticated workspace and real BFF; keep repository/HTTP tests for internal transaction and authorization guarantees.
3. Preserve deferred test intent and source; do not mount deferred runtime features or mark the broad suite green by exclusion.
4. Only after the inventory is reviewed, propose an explicit first-slice-vs-full-product CI gate structure. Do not silently change npm scripts or suppress failures.
5. Re-run the exact full Local Admin `npm test` and record PASS / FAIL / SKIP / NOT_RUN after every bounded change.

**G414 status:** BASELINE_CONFIRMED / CURRENT_FULL_LOCAL_ADMIN_RED / FOCUSED_FIRST_SLICE_GATES_GREEN / NO_RUNTIME_CHANGE / ISSUE217_OPEN.


## 35. G415 — employee provisioning and credential lifecycle acceptance

**Owner-approved model**
- Individual native employee accounts, immutable assigned username, administrator-only account provisioning, one-time activation/reset credential, employee-created permanent password, no administrator visibility of final password.
- Argon2id, compromised-password rejection, shared login rate limiting and opaque server-side sessions. MFA deferred for all first-slice roles.

**Exact evidence at code head `601240638192338e245fd7b1686b57b4e7d45451`**
- Employee credential lifecycle + PostgreSQL 16 browser acceptance job `160720874774`: SUCCESS.
  - 10 agents provisioned and activated through the manager CLI.
  - Employee authenticated through real Event Core HTTP login/session/principal/CSRF path.
  - One-time activation/reset, immutable username, hash-only tokens, session revocation and offboarding.
  - Admin-only CLI provisioning, employee-owned activation, HIBP fail-closed retry and secret non-disclosure.
- Agent provisioning focused tests Node 22.23.4 / 24 / 26: SUCCESS (jobs `160720874634`, `160720874753`, `160720874757`).
- Opaque session resolver unit + PostgreSQL 16 Node 22.23.4 / 24 / 26: SUCCESS (jobs `160720874765`, `160720874645`, `160720874854`).
- Local Admin PostgreSQL 16 Node 22.23.4 / 24 / 26: SUCCESS (jobs `160720874638`, `160720874694`, `160720874786`).
- Native Argon2id Node 22.23.4 / 24 / 26: SUCCESS (jobs `160720874719`, `160720874627`, `160720874672`).
- CRM UI/BFF contracts `160720874796`: 56/56 UI, 5/5 focused request-sequence, 91/91 Event Core command/HTTP tests.
- Chromium first-agency acceptance `160720874662`: SUCCESS.
- Focused password-only auth/BFF workflow `160721991388`: 22/22 PASS.

**Remaining gates**
- CLI one-time credential handoff is tested; no email/SMS relay is part of the current approved path. Automated delivery, if later wanted, is a separate integration.
- Numeric idle/absolute session expiry and deployment-specific HTTPS/TLS, Origin allowlist, proxy-hop/header stripping, listener reachability and network exposure remain NOT_RUN.
- No production credentials, customer PII, production migration, deployment or external route probe.
- Issue #46 updated with evidence but remains OPEN. Product remains INTERNAL_ONLY / NOT_PRODUCTION_APPROVED.
- Broad Source Tree and full Local Admin suite remain red; focused first-slice acceptance does not override them or imply production readiness.

**G415 status:** TEN_AGENT_PROVISIONING_AND_ACTIVATION_VERIFIED_ON_PG16 / AUTH_SESSION_ARGON2ID_FOCUSED_GATES_GREEN / DEPLOYMENT_GATES_OPEN / ISSUE46_OPEN.

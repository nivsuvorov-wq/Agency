# PR #1–#151: First technical reconciliation checkpoint

**Date:** 2026-12-13  
**Repository:** `nivsuvorov-wq/Agency`  
**Status:** investigation checkpoint; no runtime code imported by this report.

> **HISTORICAL SNAPSHOT NOTICE (2026-12-24):** This is a bounded technical sample audit from 2026-12-13, not the current repository inventory or work order. Its statements that selected auth/CRM additions are absent from main and that PR #158 remains the active integration attempt predate the four-parent octopus merge `b6681b8cfafb1d1744c2ad120d2dc7727b3cf848`, which made the PR #151, PR #160 and PR #168 heads direct parents of main. PR metadata, parent ancestry and surviving file content remain distinct; this notice does not claim every path from those branches survived in the merge result. Use Release Control §3C and `REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` for current status. Preserve this document as historical evidence; do not treat its sampled comparisons as a complete PR/branch inventory.

## Findings confirmed against GitHub refs and file blobs

### 1. Some merged PRs are already in main

GitHub commit comparisons of selected merge commits against current `main` returned `behind` with zero commits ahead and zero changed files. This confirms ancestry for the following sampled baselines:
- PR #1 merge commit `0dac14c4abd794f3eb1e5c46546eb5c2908dbaed`
- PR #15 merge commit `1abf25e886166d8f3488c3d1429e907f30a13621`
- PR #36 merge commit `d53789706626eafaf34543928cdfb7ee46e4a618`
- PR #37 merge commit `ba107988725f665166e8e7e63a80a97eaff511e8`
- PR #38 merge commit `9d36001144f97771f4373fca348f73e789c5d70a`

These are sampled checks, not a complete audit of every PR #1–#130.

### 2. Candidate source tree exists in main, but later auth/CRM additions do not

The candidate directory is present in main. However, blob-level checks found the following paths absent from `main` but present in the PR #131 source branch:
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/argon2id-adapter.mjs`
- `.../src/employee-login-service.mjs`
- `.../src/employee-mfa-repository.mjs`
- `.../src/lead-assignment-repository.mjs`
- `.../sql/015_argon2_phc_parameter_order.sql`

This is direct evidence that PR #131 contains unique runtime and migration work not yet in main. The file paths above are abbreviated after the common candidate prefix; full paths are preserved in the PR.

### 3. PR #131 and #137 are cumulative, not separate independent imports

- PR #131 was merged into `integration/mvp-code-2026-12-13`, not main.
- PR #137 was also merged into that integration branch.
- PR #137's source branch adds/changes the CRM HTTP and repository layer on top of the auth runtime.
- The current main version of `server/src/crm-http.mjs` has blob SHA `5ae36d089097b4c8045bb601dd440ee024abd97f`; the PR #137 branch version has SHA `41432404e32621df678c9927246923891fa0e0c5`.
- PR #131 and #137 share several paths; they must be reconciled as one cumulative vertical slice to avoid reverting one another.

### 4. A draft integration PR has been opened for conflict analysis

[PR #158 — auth and first CRM runtime slice](https://github.com/nivsuvorov-wq/Agency/pull/158)

- Head: `feature/crm-interaction-http-vertical-slice` at `d511687dfaac44ac5a1a9ad89496722fa610e1b1`
- Base: `integration/pr-1-151-preservation-2026-12-13`
- 53 changed files; +5,209 / -64 according to GitHub's PR metadata.
- Draft; GitHub currently reports `mergeable=false`.
- It has **not** been merged. Its purpose is to keep the cumulative diff visible and allow conflict diagnosis without changing the original PRs or main.

The 53-file diff includes auth services, MFA, rate limiting, lead assignment, CRM HTTP/runtime wiring, SQL migrations, tests, security docs and a lockfile. It must not be copied wholesale until overlapping main changes are reconciled.

### 5. PR #145 and #151 represent a much larger cumulative donor branch

Comparing the PR #145 head branch with current main returned:
- 1,836 commits ahead / 37 behind;
- 229 changed paths (191 added, 38 modified).

Comparing the PR #151 head branch with current main returned:
- 2,530 commits ahead / 37 behind;
- 300 changed paths (259 added, 41 modified).

The PR #151 cumulative diff groups into:
- 255 candidate application paths;
- 24 architecture documents;
- 17 research documents;
- 2 CI workflow paths;
- 2 other documentation paths.

This confirms substantial unique work beyond the first CRM slice. It also confirms that PR #151 is not a small patch and should not be merged as one uncontrolled change. The original branch remains the source of truth for preserving this work.

## Integration decisions

1. Keep PR #158 as a draft conflict-analysis vehicle; do not merge it yet.
2. Resolve and import the auth + CRM vertical slice in small, dependency-ordered batches. Preserve main's current files unless the source diff is reviewed and deliberately reconciled.
3. Review SQL migrations and lockfile/package changes before runtime wiring.
4. Treat PR #145's 229-path cumulative candidate and PR #151's 300-path cumulative candidate as separate donor snapshots. Build a path/commit overlap map before choosing the final version.
5. Preserve every original PR and branch. Superseded implementation variants must remain traceable in the register.
6. No production-readiness claim follows from source presence or historical CI.

## Not yet established

- This checkpoint does not yet prove the disposition of every PR #1–#130.
- It does not yet explain the exact file-level conflicts reported for PR #158.
- It does not yet validate the complete PR #145/#151 codebase with current CI.
- It does not yet reconcile missing PR numbers #32–34, #45–50 and #128.


## CI evidence checked after opening draft PR #158

For source head `d511687dfaac44ac5a1a9ad89496722fa610e1b1`, the latest available pull-request workflow runs were:
- Source Tree CI run `49128083209`: **failure** across its reported jobs.
- First CRM cycle compatibility audit run `49128083213`: **failure**.

Older runs for the same head were successful (run IDs `48314258715` and `48314258691`), so the current failure is a regression or environment/source-state issue that must be diagnosed. The job log endpoint returned a missing-blob error during retrieval; the failure causes are therefore **not yet established**. Do not treat the older green runs as current acceptance.

PR #158 remains draft and unmerged. The failed latest checks are an additional merge blocker, independent of the current `mergeable=false` result.


## Second-pass CI and runtime review

### Checksums ruled out

The three package-lock hashes referenced by `KEY_OS_CANDIDATE_POSTGRES16_LOCKFILES_2026-11-01.sha256` were recomputed from the exact source-branch file contents. All three match:
- Event Core package lock: `90c9854a...`
- Event Core server package lock: `5eba221a...`
- Local Admin package lock: `636132af...`

Therefore a stale/mismatched lockfile checksum is **not** the explanation for the current Source Tree CI failure.

### CI workflow changes confirmed

The source branch:
- switches the candidate lockfile checksum check from the 2026-10-31 manifest to the 2026-11-01 manifest;
- adds a native Argon2id matrix job for Node 22.23.4, 24 and 26, installing with lifecycle scripts enabled before running `npm run test:argon2`.

The baseline server test job still uses `npm ci --ignore-scripts`; the native Argon2id job is explicitly separate and uses `npm ci` with scripts enabled. This separation needs to remain intact when the workflow is reconciled.

### Current retry result

The failed jobs in workflow runs `49128083209` (Source Tree CI) and `49128083213` (CRM compatibility audit) were re-run. Both retries completed and failed again. The connector could list failed jobs, but GitHub's job-log download returned `BlobNotFound` for the current attempt as well. The exact failing step is still unavailable; do not guess the root cause.

### Runtime/deployment gate

`first-slice-runtime-config.mjs` requires explicit Origin allow-list, Argon2id resource parameters, login rate-limit HMAC secret/policy, session timeouts and login body-size limit. Missing or malformed values prevent startup. No production secret/config set is present in this repository review, so this runtime must remain an integration candidate until deployment configuration and key-management ownership are explicitly established.

### Task status policy review

`first-slice-crm-runtime.mjs` injects a permissive callback (`statusTransitionPolicy: async () => true`). The repository itself also applies a hard-coded transition graph before consulting the callback, and its tests explicitly verify that a permissive callback cannot reopen or cross-transition terminal tasks. This is not currently a bypass in the inspected implementation, but the callback should be renamed/documented as an additional extension hook or removed if it has no business-policy purpose.

## Current decision

PR #158 remains unmerged. The three lockfile checksums are verified; CI remains red after retry; job logs are unavailable. Next investigation must reproduce the CI failures from the exact source tree or obtain usable GitHub job logs, then resolve the PR conflict against a fresh main-based integration branch. No source code has been added to main from PR #158.


## Integration branch alignment

The dedicated integration branch was safely fast-forwarded from its previous head `7f7ce39ba89464e57b15f337d65ddf5901765281` to current `main` `bb97ee4d7383fd8b8448a74f2f61eb247d71cc6e`. GitHub comparison confirmed the old integration head was an ancestor of main (6 commits ahead, 0 behind); no force update or history rewrite was used.

After this fast-forward, a fresh PR fetch reports PR #158 as `mergeable=true`. The PR remains Draft and unmerged. This resolves the branch-level mergeability blocker, but does **not** resolve the failed CI checks, runtime configuration gate, or the need for review of all 53 changed files.


## First runtime slice imported into main (2026-12-13)

**PR #163** — [integration: import first employee-auth and CRM runtime slice](https://github.com/nivsuvorov-wq/Agency/pull/163) — was squash-merged into `main`.

- Merge commit: `2ae9af9202454729c7fe17d299d456d93033dd69`.
- Source branch: `integration/crm-first-slice-clean-import-2026-12-13`.
- Imported exactly 53 paths: 35 added, 18 modified, 0 removed.
- The clean import branch was based on the then-current `main`; it contained 53 file-level commits. The merge to main is one atomic squash commit.
- Before import, all 18 modified paths were compared at merge-base, current main and donor branch. In every case current main matched the merge-base blob; no newer main edit was overwritten.
- The original PR #158 and source branch `feature/crm-interaction-http-vertical-slice` remain preserved and unmerged. PR #158 was not closed or modified by this import.
- GitHub Actions was not used as a gate because the monthly Actions quota is exhausted. No local Node or PostgreSQL test execution is claimed.

### Scope/operational restrictions after import

The imported code is in the repository's candidate Event Core tree. It is not a production deployment approval. The candidate runtime documentation explicitly states:
- manager/admin login fails closed until the MFA challenge and recovery lifecycle is wired end-to-end;
- Argon2id, session, rate-limit and MFA key-management values require explicit deployment policy;
- PostgreSQL 16 acceptance must be run against a disposable database before any production use;
- reverse-proxy client identity must not be inferred from untrusted forwarding headers.

**Disposition:** the first 53-file auth/CRM package is now preserved in `main` as an integrated candidate slice. Further work should continue with the next dependency group; CI quota exhaustion is recorded as a verification limitation, not an integration stop condition.


## Second runtime slice imported into main (2026-12-13)

**PR #164** — [integration: complete manager MFA and Local Admin CRM workflow](https://github.com/nivsuvorov-wq/Agency/pull/164) — was squash-merged into `main`.

- Merge commit: `c01d2d46c0339437d46e44a5a0efdb644898a3cd`.
- Clean source branch: `integration/manager-mfa-local-admin-slice-2026-12-13`, based directly on the then-current `main`.
- Exactly 51 changed paths: 21 added, 30 modified, 0 removed (the PR compare endpoint reports 51 files; a pre-PR intermediate compare was captured before the final runtime-config test update).
- Reconciles the unique functional changes from PRs #138–#144. The original PRs and cumulative donor branch remain preserved.
- No GitHub Actions workflow files were imported or executed. Monthly Actions quota remains exhausted.
- Static review found and corrected an attempt-limit mismatch: the MFA challenge SQL constraint permits 0–5 failures, while runtime configuration and repository constructor initially permitted up to 10. Both runtime and repository now cap at 5.
- No local Node or PostgreSQL test execution is claimed.

### New functionality now present in main

- Owner-operated local first-manager bootstrap CLI and transaction.
- One-time, short-lived MFA pre-authentication challenges; only SHA-256 token hashes are persisted.
- TOTP enrollment and manager/admin login challenge flow; full session issuance follows successful MFA verification.
- MFA HTTP routes and explicit encryption/TOTP/challenge configuration.
- Manager manual lead creation and active-agent directory API.
- Local Admin login/MFA UI, authenticated CRM workspace, loopback-only Event Core proxy, and task completion/cancellation controls.

### Remaining security/operational restrictions

- Migration 019 must be applied after migrations 001–018 on a disposable PostgreSQL 16 database; no migration acceptance run is claimed.
- The first-manager CLI is explicitly local-only and interactive. Do not run it against production or real customer data.
- MFA encryption-key custody/rotation, lost-device recovery and audited MFA reset are not production-grade workflows yet.
- Local Admin and Event Core remain internal-only candidates; do not expose them publicly or use real customer data.

**Disposition:** the manager/MFA/Local Admin package is now preserved in `main` as a second integrated candidate slice. This is not a production release approval.


## PR #145 and PR #146–#151 reconciliation checkpoint (2026-12-13)

### PR #145 — Twenty-inspired workspace foundation

Current GitHub metadata:
- PR #145 is open and Draft; base `feature/local-admin-task-status-actions`, head `feature/key-os-twenty-workspace-foundation`.
- PR #145 itself changes 160 paths (137 candidate application files and 23 documentation files).
- The cumulative head branch compared with current `main` is divergent: 1,836 commits ahead, 47 behind, with 229 changed paths (191 added, 38 modified, 0 removed).
- This is not a clean main-based integration candidate. It was not merged.

The 160-file PR introduces or expands multiple independent capability families:
- metadata-driven object fields/relations and custom-field values;
- saved views, nested filters, global search and record scopes;
- record pages, layout/widget configuration and relation navigation;
- background job queue and scheduler;
- attachments and storage;
- calendar events/reminders and notifications;
- real-estate catalogue, buyer matching and deal lifecycle;
- marketing spend/analytics, agent commission allocations and KPI plans;
- CRM workflow definitions, conditions, versions, activation, execution and trigger outbox;
- Local Admin workspace UI and supporting architecture/operating documents.

**Migration sequencing blocker:** the PR #145 file list contains duplicate migration version prefixes:
- `020_background_job_queue.sql` and `020_object_field_metadata.sql`;
- `021_custom_field_values.sql` and `021_job_scheduler.sql`;
- `022_crm_saved_views.sql` and `022_object_relation_metadata.sql`;
- `023_real_estate_catalog.sql` and `023_record_relations.sql`.

These collisions require an explicit migration registry/order and dependency review before any migration batch can be treated as safe. Do not infer a valid apply order from filenames alone.

**Disposition:** preserve PR #145 and its branch; do not merge wholesale. Its functionality belongs to staged later phases. First separate the existing workspace capabilities that are needed for the 10-person operating model from optional platform infrastructure, then renumber/sequence migrations and validate each vertical slice. Keep the independent-implementation boundary: no Twenty runtime dependency and no copying of AGPL-covered Twenty source.

### PRs #146–#150 — duplicate workflow-step persistence alternatives

All five PRs are draft/closed alternatives against the same Twenty workspace foundation. Each changes approximately six files around workflow execution steps, lease fencing, completion guards, tests and two architecture documents. Their implementations overlap heavily and their migration prefixes collide with PR #145's migration 044.

**Disposition:** retain all branches for provenance; do not merge all variants. If a concrete workflow use case is later approved, compare the variants and select one canonical implementation only. The project roadmap currently freezes further generic workflow-engine expansion.

### PR #151 — integrated workflow execution and provider reconciliation candidate

Current GitHub metadata:
- PR #151 remains open Draft, based on `feature/key-os-twenty-workspace-foundation`, not `main`.
- PR #151 itself currently changes 139 paths.
- Its cumulative branch compared with current `main` is divergent: 2,530 commits ahead, 47 behind, with 300 changed paths (259 added, 41 modified, 0 removed).
- It is not a clean main-based integration candidate and was not merged.

The PR contains a large set of additional migrations 045–060 and code for workflow step persistence, durable effects, provider registry snapshots, reconciliation evidence, key-management contracts, attachment scanning, showing follow-up, signed-contract evidence and calendar extensions.

The branch's own static workflow audit records important operational gaps:
- the background worker registers `system.noop.v1` and `calendar.meeting_reminder.v1`, but no `crm.workflow.execute.v1` handler;
- there is no concrete provider adapter or operational KMS signer/verifier integration;
- the action executor/reconciliation components are contracts and persistence, not a working external automation path;
- no runtime, PostgreSQL, browser or deployment acceptance is evidenced.

**Product disposition:** freeze the generic workflow/control-plane expansion. Preserve the PR and all research. The agency-facing showing/follow-up and signed-contract business slices may be candidates for later extraction, but only after the core agency workflow is stable and each slice has an owner, concrete operating need, bounded migration plan and acceptance evidence. Do not import PR #151 as one release unit.

### Current integration sequence

1. #163 — first auth/CRM foundation: merged to main.
2. #164 — manager bootstrap/MFA/Local Admin workflow: merged to main.
3. #145 — preserve; decompose later workspace capabilities into independently reviewed slices.
4. #146–#150 — preserve as duplicate alternatives; no merge.
5. #151 — preserve; freeze generic workflow engine expansion and defer product-aligned business slices.
6. Continue with the remaining direct-main candidates through separate review; PR #135's bounded exact-money source slice is already integrated through PR #165, while its CI workflow changes remain deferred.

**Release status remains NOT RELEASE READY.** CI quota is exhausted; no CI success or local PostgreSQL acceptance is claimed for the two merged slices or the deferred candidates.


## Finance exact-money safety slice imported (PR #165, 2026-12-13)

**PR #165** — [integration: enforce exact finance decimal inputs](https://github.com/nivsuvorov-wq/Agency/pull/165) — was squash-merged into `main`.

- Merge commit: `b8b3470f826c480e7f90895f6d3c64d6a225fc0c`.
- Clean branch based directly on the then-current `main`.
- Exactly 8 paths imported; no deletions.
- Source changes from PR #135 were limited to Finance repository decimal-string validation, its regression tests, a RUB-specific BigInt/kopeck primitive and tests, plus finance contract/migration documentation.
- The two CI workflow changes from PR #135 were deliberately not imported while Actions quota is exhausted. They remain preserved on the donor branch.
- No CI run or local test run is claimed.

### Important boundary

The candidate Finance repository now rejects JavaScript Number for monetary command inputs. The RUB primitive uses BigInt minor units and decimal-string boundaries. It is not yet wired into the CFO kernel, adapters, snapshot v1, view-model or UI; those still use the legacy numeric contract.

**Disposition:** the input precision hazard is reduced at the candidate repository boundary, but this is not a complete Finance migration and does not authorize connecting Finance read models to production or real money.


## PR #145 — Phase A extraction and supersession decision (2026-12-13)

**Decision: no source import from PR #145 is justified at this point.** Do not merge the donor branch wholesale and do not transplant its historical catalogue, buyer-matching, booking/deal-lifecycle or calendar implementations. The current Phase A readiness audit and the 2026-12-12 donor implementation master roadmap describe newer implementations in the project's working/source baseline and later donor branches. However, the exact ancestry of every referenced source slice into current `main` has not been proven by this review. The correct next step is a path-and-commit ancestry reconciliation followed by acceptance of the selected canonical implementation—not importing the older PR #145 snapshot or assuming that a SOURCE_PRESENT label means it is already in `main`.

### Current PR topology

- PR #145 remains open and Draft; its own diff changes 160 paths (137 candidate application paths and 23 documentation paths), with approximately 24.6k additions and 191 deletions.
- Head: `feature/key-os-twenty-workspace-foundation`; base: `feature/local-admin-task-status-actions`, not `main`.
- Compared with current `main`, the donor branch is divergent: 1,836 commits ahead / 62 behind at review time. It is not a safe merge base.
- All source changes are under `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/`; this is a historical candidate tree, not a clean main-based patch.

### Capability-by-capability disposition

| PR #145 capability | Current Phase A decision |
|---|---|
| Lead workspace, table/Kanban, task agenda, record panel, timeline | Current CRM workspace/tasks/timeline have since been extended. Preserve current code; verify route, scope and browser acceptance; do not transplant old UI. |
| Saved views, nested filters, global search, record navigation | Current donor implementation roadmap records these capabilities in the main source tree. Fix only measured UX/query/authorization gaps. |
| Developer/project/property catalogue | Canonical catalogue already exists in the current Phase A baseline. Preserve its schema and IDs; verify source/provenance and update workflow. Do not import historical migration 023. |
| Buyer requirements, matching and shortlist | Buyer Matching v2 is source-integrated across SQL ranking, Event Core, BFF and Local Admin; the readiness audit references migration 062 and SQL/JS parity fixtures. Do not rebuild. Run acceptance and resolve only measured gaps. |
| Canonical booking/inventory and deal lifecycle | Current canonical booking and append-only lifecycle are present; current roadmap identifies lifecycle migration 061. Preserve them; accept concurrency, rollback, idempotency and signed-contract/won milestone. |
| Calendar/showings | Existing calendar event remains the canonical showing surface. PR #151 source adds property links through migration 057 and timeline projection. Do not create a second showing aggregate or import old PR #145 calendar migration 035. |
| Finance and commission views/writes | Current Finance Core has its own source and audit gaps. Do not copy broad Finance additions from PR #145; reconcile one canonical ledger and accept exact money, receipts, allocations, payouts and reconciliation. |
| Sales/marketing analytics and KPI | Current read models and metric dictionary exist. Phase A keeps only validated manager metrics; defer advanced campaign/ROMI and configurable analytics. |
| Attachments/document UI | Preserve current attachment pipeline and manual per-deal document register (migration 066); no second file store or in-house legal workflow. |
| Generic metadata/custom-field builder, record layouts/widgets and relation engine | Some foundations already exist. Verify real use cases and access control; defer additional generic builder surface unless it blocks agency operations. |
| Background queue/scheduler/reminders | Keep only narrowly required, verifiable reminders. Generic scheduler expansion is not a sales requirement. |
| Workflow definitions, conditions, versions, activation, execution and trigger outbox | Freeze generic workflow engine expansion. Use explicit domain commands, tasks and calendar until repeated operating evidence justifies automation. |

### Historical migration collision

PR #145's candidate SQL contains duplicate numeric prefixes:
- `020_background_job_queue.sql` / `020_object_field_metadata.sql`;
- `021_custom_field_values.sql` / `021_job_scheduler.sql`;
- `022_crm_saved_views.sql` / `022_object_relation_metadata.sql`;
- `023_real_estate_catalog.sql` / `023_record_relations.sql`.

These files do not define a safe migration sequence. Later project source/audit material refers to Buyer Matching migration 062, calendar/property relation migration 057, deal lifecycle migration 061 and manual deal document register migration 066. Some of these are explicitly recorded as source changes on later donor branches, not as proven merges to `main`. Do not treat those version numbers as proof of deployment or main ancestry; do not rename or apply historical PR #145 migrations. First reconcile exact paths and commit ancestry, then build the authoritative manifest from the selected canonical branch and its dependency graph.

### First safe Phase A work package — acceptance, not reimplementation

1. Reconcile current `main` against the later source branches and identify the exact accepted migration set; then build one ordered manifest with unique IDs, checksums, dependencies and fresh-schema/upgrade paths.
2. Repair the disposable-PostgreSQL acceptance fixture without weakening constraints:
   - Buyer Matching v2 candidate: identify whether migration 062 and its matching repository are actually in `main`; then verify SQL/JS parity, lead visibility, inventory availability and shortlist idempotency.
   - Showings: compare the current calendar implementation with the later property-link slice (057); prove its ancestry before use, then verify attendance/outcome, linked interaction and follow-up; no duplicate showing entity.
   - Booking/deal: identify the canonical inventory-lock and lifecycle implementation (including the later 061 source slice, if selected); prove ancestry, then verify concurrent booking, cancellation/release, rollback and idempotent retry.
   - Deal documents: reconcile the later manual register source (066) against `main`; if selected, verify clean attachment linkage and role scope; no legal-review gate.
3. Reconcile Event Core → BFF → Local Admin route/method/body/response contracts and role × resource scope.
4. Run authorized disposable-PostgreSQL and browser acceptance only after the canonical source branch is fixed and a permitted runner/environment is available. Until then mark SOURCE_PRESENT / NOT_VERIFIED; no test success is claimed.
5. Update the Phase A readiness audit only from actual acceptance evidence.

**Phase boundary:** for an agency up to 10 people, Phase A needs the real sales cycle, safe access, basic manager visibility and minimum finance controls. It does not need a generic workflow designer, full marketing analytics, advanced custom-object builder, multi-team hierarchy, HRIS, BI warehouse or enterprise governance.

**Evidence limits:** this is a static GitHub source/document review. No tests, CI, PostgreSQL, browser, deployment or production migration were run. PR #145 and its branch remain preserved; no files or refs were deleted or rewritten.


## Third reconciliation checkpoint — PRs #166–#167 (2026-12-13)

### PR #166 — Argon2id decision record

**Disposition: merged into main as documentation-only checkpoint.**

- PR #166 preserves the original package comparison and acceptance gates.
- The record now distinguishes source integration from operational acceptance: `argon2@0.45.1` is pinned in the Event Core package/lockfile and the Argon2id adapter/login source is integrated.
- Native-addon tests, deployment-image compatibility and load benchmarks remain unverified.
- Production Argon2 parameters and deployment are not approved.
- No CI run or local test run is claimed.

### PR #167 — infrastructure and disaster-recovery baseline

**Disposition: merged into main as a four-file documentation-only import.**

- Imported the Infrastructure Design v1, Provider Selection Matrix, Disaster Recovery Runbook v1 and Railway staging-readiness audit.
- These remain design/review documents, not deployment approval.
- Railway remains a candidate provider, not an approved production provider.
- Proposed RPO/RTO targets are not proven; the disaster-recovery runbook has not been exercised.
- Source-level auth/CRM/MFA integrations do not establish runtime acceptance, deployment readiness or permission to use real customer data.
- No code, secrets, provider configuration or CI workflows were changed.

### Updated main baseline

PRs #163–#167 are now confirmed merged. The previously documented dispositions remain unchanged:
- #163–#164: candidate auth/CRM/MFA runtime slices, statically reviewed but not locally or CI tested.
- #165: bounded exact-money input hardening; the broader Finance migration remains incomplete.
- #166–#167: decision/infrastructure documentation only.

### Next reconciliation rule

Continue importing only bounded, independently reviewed packages based on the latest `main`. Do not merge cumulative donor branches (#145/#151) wholesale or treat preserved PRs as automatically accepted. Before each import, compare every changed path against the merge base and current `main`; record exact path counts, deletions, migration/dependency effects and verification limits. CI quota exhaustion remains a verification limitation, never a test-pass claim.

**Release status: NOT RELEASE READY.** No new CI, local test, PostgreSQL, browser, deployment or production-data acceptance is claimed by this checkpoint.


## Selective preservation of the PR #73 operating-process draft (2026-12-13)

PR #73 was reviewed as a documentation-only candidate. Its two paths have different dispositions:

- `docs/architecture/REPOSITORY_STATUS.md` already exists in `main`; the donor copy was not imported or used to overwrite the current main version.
- `docs/operations/AGENCY_OPERATING_PROCESS_ARCHITECTURE_DRAFT_2026-11-01.md` did not exist in `main`. Its source blob was fetched from the original PR branch and imported unchanged as one new file. The original PR and branch remain preserved.

The operating-process document is explicitly a **DRAFT**, not an approved regulation or business model. It provides a neutral customer journey, conditional supplier/property-owner flow, responsibility functions, exception handling and minimum management questions. It does not approve a segment, commission model, staffing plan, KPI targets, CRM schema or production permissions.

The new document is linked from `docs/INDEX.md`. This is a selective one-file preservation, not a merge of PR #73.

### Other reviewed documentation candidates

- PR #70's D-04 document already exists in `main` with a different blob and a stronger `OWNER-APPROVED CONTRACT / IMPLEMENTATION PENDING` status. The older donor draft was not imported over it.
- PR #26's high-performance agency strategy document already exists in `main` with a different blob. The donor copy was not imported over the current version.
- PR #43 contains a broad 27-path identity/CRM documentation and spike package. It remains unreviewed at file-level in this checkpoint; no wholesale import is authorized.

**Verification:** GitHub source blobs and current-main presence were inspected. No CI, local tests, PostgreSQL, browser, runtime or deployment validation was performed. The operating-process document remains planning material only.


## PR #43 — identity, CRM and assignment design package review (2026-12-13)

**Disposition: no wholesale merge; no donor file imported in this checkpoint.** The PR changes 27 paths. The original branch remains preserved. Review compared the donor copies with current `main` by exact path and blob SHA, and inspected the contents of the principal missing design/audit documents.

### Existing paths in main — donor copy not allowed to overwrite

The following paths already exist in `main` with different, later or more authoritative content/status. Keep current `main` versions:

- `docs/architecture/KEY_OS_CANONICAL_BACKEND_DECISION_REGISTER_DRAFT_v0.1.md` — main marks this historical and explicitly records superseding D-01 and identity/security decisions.
- `docs/architecture/KEY_OS_CANONICAL_DATA_MODEL_DRAFT_v0.1.md` — main has a distinct current draft; donor blob is not identical.
- `docs/architecture/KEY_OS_CRM_AUDIT_CANDIDATE_IMPORT_2026-10-31.md` — main has a distinct candidate-import record.
- `docs/architecture/KEY_OS_IDENTITY_AND_TENANT_BOUNDARY_DRAFT_v0.1.md` — main records partially owner-decided status; donor remains proposal/not owner-approved.
- `docs/architecture/KEY_OS_LEAD_ASSIGNMENT_COMMAND_CONTRACT_DRAFT_v0.1.md` — main copy exists; no donor overwrite.
- `docs/architecture/KEY_OS_TASK_STATUS_TRANSITION_POLICY_DRAFT_2026-10-31.md` — main is OWNER-APPROVED / IMPLEMENTATION PENDING; donor is only a policy draft.
- `docs/architecture/REPOSITORY_STATUS.md` — main is newer (2026-11-01) than donor (2026-10-31).
- `docs/audits/KEY_OS_CANONICAL_SOURCE_MAPPING_2026-10-31.md` — main copy exists; donor is not byte-identical.
- `docs/audits/KEY_OS_RUNTIME_BOUNDARY_AUDIT_2026-10-31.md` — main copy exists; donor is not byte-identical.
- `docs/operations/KEY_OS_BUYER_CRM_IMPLEMENTATION_GAP_REPORT_DRAFT_v0.1.md` — main contains version 0.2; donor not imported.
- `docs/operations/KEY_OS_BUYER_CRM_LIFECYCLE_CONTRACT_DRAFT_v0.1.md` — main copy exists; donor not imported.
- `docs/operations/KEY_OS_BUYER_OPERATING_PROCESS_DRAFT_v0.1.md` — main copy exists; donor not imported.
- `docs/security/KEY_OS_D05_MINIMUM_ACTION_PERMISSION_POLICY_DRAFT_2026-10-31.md` — main is OWNER-APPROVED FIRST-SLICE POLICY / IMPLEMENTATION PENDING; donor remains an unapproved draft.
- `docs/security/KEY_OS_IDENTITY_SESSION_TRUSTED_PRINCIPAL_CONTRACT_DRAFT_2026-10-31.md` — main records owner-approved D-03/D-04 decisions; donor is an unapproved proposal.
- `spikes/postgres-session-resolver/README.md` — main copy exists; donor not imported.

### Donor-only paths — preserve provenance, defer integration

These paths were present on the PR branch but absent from `main` at the checked paths:

- `docs/architecture/KEY_OS_ASSIGNMENT_CONCURRENCY_VERSIONING_DRAFT_2026-10-31.md`
- `docs/architecture/KEY_OS_ASSIGNMENT_HISTORY_IDEMPOTENCY_SCHEMA_DRAFT_2026-10-31.md`
- `docs/architecture/KEY_OS_CRM_FIRST_SLICE_RELEASE_GATE_REGISTER_2026-10-31.md`
- `docs/architecture/KEY_OS_INACTIVE_EXCHANGE_PREVIEW_AND_CLAIM_POLICY_DRAFT_2026-10-31.md`
- `docs/architecture/KEY_OS_TASK_RECIPIENT_ELIGIBILITY_DECISION_DRAFT_2026-10-31.md`
- `docs/architecture/KEY_OS_TASK_RECIPIENT_ELIGIBILITY_DRAFT_2026-10-31.md`
- `docs/audits/KEY_OS_EVENT_CORE_ASSIGNMENT_WRITE_INVENTORY_2026-10-31.md`
- `docs/audits/KEY_OS_IDENTITY_AUTHORIZATION_WIRING_AUDIT_2026-10-31.md`
- `docs/audits/KEY_OS_LEGACY_RESPONSIBLE_ID_EXTERNAL_CONSUMER_INVENTORY_WORKSHEET_2026-10-31.md`
- `docs/security/KEY_OS_IDENTITY_PROVIDER_EVALUATION_DRAFT_2026-10-31.md`

These are not automatically safe to import merely because their paths are absent. They include proposals explicitly marked not approved, historical source audits tied to an earlier candidate snapshot, and open policy questions. The assignment concurrency/idempotency and first-slice gate material may be useful for provenance, but must first be reconciled against the later assignment implementation, current decision register, PR #163–#167 and the Phase A readiness audit. The identity wiring audit is historical evidence, not proof of the current runtime boundary. The identity-provider evaluation is not a provider selection.

### Paths requiring a branch/path recheck

The GitHub contents lookup did not return a readable donor object for these listed paths in the selected donor ref; they are not classified as absent from the PR and must not be silently dropped:

- `docs/architecture/KEY_OS_ROLE_PERMISSION_RECORD_SCOPE_MATRIX_DRAFT_2026-10-31.md`
- `docs/architecture/KEY_OS_SOURCE_TO_CANONICAL_MAPPING_DRAFT_2026-10-31.md`
- `docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_DRAFT_v0.1.md`

Resolve the exact PR head ref/path before any decision about these files.

### Decision

PR #43 is an early design package, not an atomic feature. Its core policy decisions have since been clarified in current-main contracts and later implementation PRs. Do not merge the PR or import its entire donor tree. First reconcile the donor-only assignment artifacts against current assignment code and accepted D-07/D-05 policy; import only a clearly missing, still-valid artifact with its original DRAFT/INTERNAL_ONLY status and explicit supersession links.

**Verification limits:** this was a GitHub contents/path/blob review plus bounded reading of the key donor drafts. No code execution, local tests, CI, PostgreSQL, HTTP/browser, deployment or production acceptance was performed. Release remains INTERNAL_ONLY.


## Second-stage reconciliation checkpoint — PR #43 donor-only assignment artifacts vs PRs #163–#167 (2026-12-13)

**Disposition: selective preservation only; no donor branch merge; no old assignment design imported as current implementation.** PR #43 remains open/draft and unmerged. Its exact head is `38a7bb8bdb50c73d64946ab381664f8f309c5b7f` on `docs/identity-session-contract-d03-d04`; base was `main` at `1006e3015b433fd6f868e99bcf500dfba7429f9c`. The current `main` has moved materially since that snapshot.

### Source facts established on current main

- PR #163 integrated `lead-assignment-repository.mjs`, migration `017_lead_assignment.sql`, auth/session composition and the first manager assignment/handoff runtime seam. PR #164 extended manager MFA/bootstrap and CRM/Local Admin integration. These PRs are merged, but their source remains an internal candidate; no current CI/local/PostgreSQL acceptance is claimed here.
- Migration 017 adds `assignment_version` to leads and tasks, assignment-history tables (`key_lead_assignments`, `key_task_assignments`) and `key_lead_assignment_commands`. History rows reject update/delete/truncate. Command receipts are immutable and keyed by actor/request; payload hash and terminal result are stored.
- The current assignment repository uses trusted manager principal validation, named `lead.assign`/`lead.reassign` authorization callback, exact locked open-task set comparison, optimistic version checks, explicit per-task recipients, transactional history/audit and request replay protection. Same-agent assignment is a no-op without domain history/audit.
- The current task-status repository increments the same task `assignment_version` on status changes, so a status change after preview invalidates the stale task version. Its ordinary transition graph is `open → completed|cancelled`; a separately injected transition policy remains mandatory.
- The manager preview method is present in the assignment repository and returns a bounded one-lead open-task projection (task ID, assignee, due date, priority and version). The HTTP handler has an assignment endpoint in its factory, but the factory is not proof that the active server has mounted and accepted the protected route. Do not promote route/runtime status from source presence alone.
- The assignment schema is not identical to the older PR #43 schema proposal: the implemented command receipt does not use the proposed processing/completed lifecycle or command_type column; the implemented concurrency token is assignment-specific, not a generic database-enforced row_version trigger. The old proposal must not be copied over migration 017 or treated as the exact canonical schema.
- The task recipient policy is owner-approved as Option A (active agents only) by the final owner decision recorded in Issue #48 on 2026-12-12. The canonical `createFirstSliceCrmRuntime()` now explicitly injects that policy; the repository still requires the callback and revalidates authoritative active `agent` rows under UUID-sorted `FOR SHARE` locks. Issue #48 remains open for implementation/acceptance and compatibility evidence, not for the recipient-role decision. Older comments in the issue and earlier D-05 conflict notes are historical and superseded.
- The task transition callback is also mandatory; repository source alone does not close the active-server HTTP, Origin/CSRF, trusted-session lifecycle or route acceptance gates.

### Disposition of PR #43 donor-only artifacts

- `KEY_OS_ASSIGNMENT_CONCURRENCY_VERSIONING_DRAFT_2026-10-31.md`: historical technical proposal. Its statement that there is no manager assignment writer is superseded by PR #163. Preserve as donor provenance; do not import as a current spec. Its generic row-version/trigger proposal differs from the implemented `assignment_version` contract.
- `KEY_OS_ASSIGNMENT_HISTORY_IDEMPOTENCY_SCHEMA_DRAFT_2026-10-31.md`: historical schema proposal. History and idempotency primitives now exist through migration 017, but with a materially different receipt shape. Do not import as migration authority or overwrite current schema.
- `KEY_OS_EVENT_CORE_ASSIGNMENT_WRITE_INVENTORY_2026-10-31.md`: historical read-only source audit. Its “no assignment/reassignment writer/history” finding was accurate for its 2026-10-31 snapshot and is now superseded by PR #163. Do not import as a current audit.
- `KEY_OS_CRM_FIRST_SLICE_RELEASE_GATE_REGISTER_2026-10-31.md`: useful historical planning register, but its source/route gaps predate PRs #163–#164 and its release conclusions must be reconciled with current Phase A readiness evidence before any reuse. Not imported.
- `KEY_OS_TASK_RECIPIENT_ELIGIBILITY_DECISION_DRAFT_2026-10-31.md` and `KEY_OS_TASK_RECIPIENT_ELIGIBILITY_DRAFT_2026-10-31.md`: still useful provenance for options and acceptance cases, but not approved policy artifacts. Issue #48 and the D-05/decision-register wording remain inconsistent. Not imported; callback stays mandatory.
- `KEY_OS_IDENTITY_AUTHORIZATION_WIRING_AUDIT_2026-10-31.md`: historical audit of the earlier unmounted candidate. PRs #163–#164 materially changed auth/MFA/CRM source; this document must not be presented as a current wiring audit. Not imported.
- `KEY_OS_IDENTITY_PROVIDER_EVALUATION_DRAFT_2026-10-31.md`: superseded for the initial identity model by the owner decision for native KEY OS employee accounts and Event Core credentials/opaque sessions. No external IdP selection or procurement is implied. Not imported.
- `KEY_OS_LEGACY_RESPONSIBLE_ID_EXTERNAL_CONSUMER_INVENTORY_WORKSHEET_2026-10-31.md`: still valid and materially useful because the real-world BI/report/export/integration consumer check remains open. Imported unchanged as a collection template and linked from `docs/INDEX.md`. This does not claim the inventory is complete. Keep `responsible_id` unchanged; no dual-write, backfill, nulling, repurposing or drop.

### Correction to the earlier “three paths requiring recheck” note

The earlier checkpoint listed three guessed/incorrect path spellings. The exact PR #43 changed paths are:
- `docs/architecture/KEY_OS_ROLE_PERMISSION_RECORD_SCOPE_MATRIX_DRAFT_v0.1.md`
- `docs/architecture/KEY_OS_SOURCE_TO_CANONICAL_MAPPING_DRAFT_v0.1.md`
- `docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md`

All three were fetched from the exact PR head and compared with current `main`; each exists in both locations with a different blob SHA. Current-main versions remain authoritative; no donor overwrite or import.

### Verification and release boundary

This checkpoint is a static GitHub source/document comparison. It does not claim execution of migration 017, local tests, CI, PostgreSQL, HTTP/browser, deployment or production acceptance. The GitHub Actions monthly quota remains exhausted. PRs #163–#167 are merged, but KEY OS remains `INTERNAL_ONLY / NOT RELEASE READY`; no production route activation, real customer data use or production migration is authorized.


## Owner authorization update — active login, MFA and CRM handler mounting (2026-12-13)

**Decision:** the owner explicitly authorized mounting all employee login, MFA and CRM handlers in the active Event Core candidate before security acceptance is complete. This supersedes the 2026-12-12 instruction to keep those handlers unmounted. It does **not** authorize production exposure, real customer data, production migrations or a production release.

### Source changes committed to main

- `server.mjs` now reads the explicit first-slice runtime configuration, creates the employee-auth runtime over the canonical PostgreSQL pool, creates the first-slice CRM runtime over the same pool, and injects `handleLoginRequest`, `handleMfaRequest` and `handleCrmRequest` into `createKeyHttpServer()`.
- `resolveSocketClientKey` uses only the TCP peer address; forwarded headers remain untrusted.
- Startup fails closed if any required auth/security configuration is missing or malformed. No security-sensitive defaults were introduced.
- `crm-http.mjs` source comment and D-05/decision-register wording were corrected to match the current composition.
- The implementation remains a source integration. No runtime server was started and no local Node tests, PostgreSQL acceptance, CI, browser, deployment or network tests were run. GitHub Actions monthly quota remains exhausted.

### Outstanding policy and acceptance items

- At the time of this initial checkpoint, the login service still issued MFA enrollment/login pre-auth challenges to manager/admin accounts. This finding was superseded by the later 2026-12-13 MFA policy reconciliation and runtime follow-up recorded below: password login now issues a normal session for every role, and MFA services/configuration are deferred at runtime.
- MFA enrollment key custody/rotation and recovery/reset are deferred future scope, not first-slice startup or login prerequisites. Do not describe MFA as operational.
- Exact HTTPS Origin values, session idle/absolute lifetime values, rate-limit policy/secrets, trusted proxy/TLS topology, bootstrap/provisioning and migration sequence require environment-specific review.
- Actual HTTP positive/negative acceptance against a disposable PostgreSQL database remains outstanding. Source mounting is not runtime acceptance.
- Release remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

### Current source commit

- `66ed6b5` — mount login, MFA and CRM runtimes in Event Core.
- `41bbaa0` — align CRM handler source comment.
- `e4a9803` — reconcile D-05 route-mounting status.
- `4dbe17a` — record the owner authorization and remaining policy conflict.


## MFA policy reconciliation — 2026-12-13

**Owner policy confirmed:** MFA is optional/deferred for every role in the first slice, consistent with the explicit 2026-12-12 decision recorded in Issue #46. A valid password must issue the normal Event Core server-side session for `agent`, `manager`, `admin` and `operations`. Login must not issue MFA enrollment or TOTP pre-auth challenges, including when a legacy MFA state is `enabled`. MFA cryptographic/storage/enrollment modules are not login prerequisites.

### Source and test changes

- `employee-login-service.mjs` no longer branches by role or MFA state after successful password verification; all active roles proceed to the same session issuance and secure-cookie path.
- `employee-login-runtime.mjs` no longer injects the MFA challenge repository or challenge TTL into the password login service.
- `employee-login-service.test.mjs` now covers all four roles with both null and legacy `enabled` MFA states, asserting normal session issuance.
- Local Admin auth-proxy integration expectation now models HTTP 200 plus a CSRF token and verifies that password-only login does not perform an MFA enrollment round trip.
- The login handler documentation and first-slice runtime guide were updated to reflect the owner policy.


- `apps/local-admin/public/auth-ui.js` now accepts only HTTP 200 password-login success and fails closed on any unexpected challenge response; the client no longer automatically starts enrollment or TOTP verification. Local Admin documentation reflects the disabled MFA seam.

### Verification and remaining boundary

These are source and test updates only. Tests have **not** been executed, CI remains unavailable due to the exhausted monthly Actions quota, and no PostgreSQL/HTTP/deployment acceptance is claimed. MFA enrollment/recovery is deferred; do not describe MFA as operational or enforced. Release remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

### Commits

- `e37a56d` — remove mandatory MFA challenge from password login.
- `0a0c003` — remove challenge repository dependency from login service composition.
- `0e4d046` — test password-only sessions for every role.
- `4a8c69b` — clarify login handler mounting documentation.
- `f262a57` — update Local Admin auth-proxy test to expect password-only login.
- `f94be4c` — update first-slice runtime guide for deferred MFA.
- `00708a4` — reconcile architecture decision register with the owner-approved MFA policy.
- `ba036d3` — update repository status.


### Follow-up: remove MFA as a runtime prerequisite (2026-12-13)

The first implementation pass still initialized MFA storage and required encryption/TOTP environment variables even though password login no longer enforced MFA. That contradicted the owner decision to defer MFA modules. The runtime has now been narrowed further:

- `employee-login-runtime.mjs` no longer initializes MFA challenge repositories, TOTP services, encrypted-secret storage or MFA key providers. It exposes the reserved MFA route seam as a fail-closed `404 { error: 'mfa_deferred' }` response.
- `first-slice-runtime-config.mjs` no longer requires MFA encryption keys, issuer, TOTP parameters or MFA challenge/enrollment TTL settings for Event Core startup.
- Runtime/config tests now assert that MFA is deferred and no longer a startup dependency.
- The first-manager bootstrap output and current repository status no longer claim that manager login is blocked by MFA.

Additional commits: `b234816`, `b015cfc`, `81ad587`, `a577fe4`, `d4dfad6`, `3464fcb`, `b17319b`, `d29ea62`.

No test runner or CI was executed. This remains source-level implementation and test-specification work; runtime startup, HTTP, PostgreSQL, deployment and production acceptance are still unverified.


### Follow-up: Local Admin and repository-control synchronization (2026-12-13)

- `auth-ui.js` now accepts only HTTP 200 password-login success and rejects any unexpected challenge response; it no longer automatically starts enrollment or TOTP verification.
- Local Admin README, employee-auth implementation status, repository status, integration register and D-03 decision register were reconciled with the owner-approved all-role MFA deferral.
- The server-wiring test now asserts that the reserved MFA handler is injected from the runtime. The runtime acceptance specification already checks `404 { error: 'mfa_deferred' }`; runtime-config test inputs omit all MFA variables.
- The earlier 2026-12-13 checkpoint paragraph claiming manager/admin challenges were still active is now explicitly marked as a historical finding superseded by the later implementation.
- No tests were run. This is static source/document review only; CI, PostgreSQL, actual-server HTTP, browser, deployment and network acceptance remain unverified.

Commits for this follow-up:
- `189245b` — Local Admin rejects unexpected login challenge responses.
- `ec1bf37` — server-wiring test asserts the deferred MFA handler injection.
- `28d43fe`, `f3fa233`, `3378aaa` — auth status, repository status and integration register updates.
- `e7022f5`, `ddd5c40`, `c6e6f5d` — historical MFA finding, D-03 decision and duplicate status-header reconciliation.
- `2f20d45` — Local Admin authentication documentation.
- `2e120c8` — audit record of client/UI synchronization.


## 2026-12-13 — Event Core mounted HTTP/PostgreSQL acceptance harness authored

The internal candidate now has a dedicated end-to-end acceptance helper at
`candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/tests/event-core-http-postgres-acceptance.mjs`.
It is invoked by the existing guarded `tests/postgres-acceptance.mjs` harness, so it runs only through
`npm run test:postgres:safe` after the disposable PostgreSQL 16 target preflight.

The helper composes the real Node HTTP server, Argon2id login runtime, PostgreSQL session store,
first-slice CRM runtime and schema-scoped test pool. Its authored scenarios cover:
- invalid credentials and unauthenticated CRM access;
- password-only login and exact `__Host-key_os_session` cookie attributes;
- deferred MFA route response (`404 mfa_deferred`);
- agent-assigned versus manager agency-wide lead reads and agent record isolation;
- manager lead assignment, including missing-CSRF rejection and successful assignment;
- agent interaction + follow-up task creation and task completion;
- manager/agent role denials, hostile Origin, missing CSRF, non-owner writes and denied manual lead creation;
- unchanged domain/audit row counts after rejected writes;
- server-generated request IDs persisted into task-status audit events.

A source-level gap was found while adding the acceptance assertion: CRM HTTP requests did not receive a
server-generated `requestId`, causing task-status audit events to receive an empty request ID. The
HTTP server now injects a fresh server-generated UUID and the wiring test asserts that contract.
The stale authz module header and Event Core server README were updated to describe the internal CRM
mount accurately; historical audit statements remain historical and are superseded by this entry.

**Evidence boundary:** this acceptance suite is `AUTHORED / NOT_RUN`. No local Node tests, PostgreSQL
acceptance, actual HTTP run, browser run or CI job was executed for these changes. GitHub Actions
remains unavailable because the monthly quota was exhausted. The helper uses explicitly test-only,
low-cost Argon2id parameters and does not approve production password parameters. It is designed to
run only against the existing guarded disposable PostgreSQL 16 target. No production database,
deployment, secrets, provider configuration or production data were touched. Status remains
`INTERNAL_ONLY / NOT PRODUCTION APPROVED`.


## 2026-12-13 — PostgreSQL acceptance target guard hardened

Review of the acceptance entry points found that `npm run test:postgres` invoked
`tests/postgres-acceptance.mjs` directly. That file required explicit destructive-test opt-in
but did not independently verify the live database identity, server version, network address,
or schema cleanliness. The guarded runner existed, but the alternate script weakened the
guarantee and direct file invocation remained possible.

Changes:
- Added shared `assertLivePostgresTestTarget(client, options)` to
  `src/postgres-test-safety.mjs`.
- Both runner and harness now validate the exact disposable URL and verify the live database
  is `keyos_test`, current user is `keyos_test`, PostgreSQL major version is 16, and the
  actual TCP server address is loopback (null/Unix-socket address is rejected).
- The public schema guard now checks relations, routines, user-defined types and extensions,
  not just ordinary tables.
- Stale `keyos_it_*` schemas remain a hard refusal.
- The harness repeats the live guard internally, so direct invocation cannot bypass it.
- `test:postgres` and `test:postgres:safe` now route through the same guarded runner.
- Added unit cases for live identity/version, unknown server address, non-empty public schema
  and stale test schemas. README documents the unified guard.

The schema lifecycle was reviewed: acceptance creates UUID-derived schema names, applies
migrations with that schema first in `search_path`, and cleanup drops only schemas recorded
as created by the current process. The suite does not truncate/drop public tables or existing
schemas. If cleanup fails, the process exits non-zero; the next run refuses stale test schemas
until an operator inspects/recreates the disposable database.

**Evidence boundary:** changes and static review only; Node tests and PostgreSQL acceptance
were not executed. No database was contacted, no migration was applied, and no data was
changed. CI remains unavailable due to exhausted monthly Actions quota. Status remains
`AUTHORED / NOT_RUN` and `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.


### Guard compatibility correction — local Docker bridge

A static review of the documented Compose topology found that PostgreSQL inside Docker reports
its container interface address (typically RFC1918), not the host's loopback address, through
`inet_server_addr()`. A strict server-loopback-only check would therefore reject the project's
own documented local Compose setup.

The live guard now keeps the connection URL restricted to a loopback host and requires both
server-side TCP endpoint addresses (`inet_server_addr()` and `inet_client_addr()`) to be
loopback or RFC1918 private. Null/Unix-socket and public addresses are refused. Unit cases
cover the private Docker bridge path and public-address rejection. This is a compatibility
correction, not a relaxation to arbitrary remote hosts; no actual connection was made.


## Current-main PR #145/#151 integration correction — 2026-12-24

The older body sections describing PR #145 as not merged and PR #151 as open Draft are historical snapshots and are superseded by current GitHub metadata and the Repository Cleanup Inventory.

- **PR #145:** CLOSED / MERGED into its declared base branch `feature/local-admin-task-status-actions` at merge `6942d8a799cf8239c103b4f951b240ebb8510f81` (1,527 commits / 160 changed paths). It was not merged directly into main. Its branch/merge head was later carried into main through PR #170, which merged at `8e0378f2fd2e69969d521d8608109c8f33f4ebe2`. Current inventory §13.1G74 records 132 paths present exact/evolved and 28 migration/preflight files retained under `sql/deferred/pr151/`; do not describe PR #145 as still open or as a wholesale clean main import.
- **PR #151:** CLOSED / UNMERGED (717 commits / 141 changed paths), head `1fa2084685d6b5cb7eb2436139e1cf3542be9880`. Its head is a direct parent of the four-parent octopus merge `b6681b8cfafb1d1744c2ad120d2dc7727b3cf848` through PR #160. This ancestry does not mean all PR #151 paths or capabilities were retained.
- Current inventory §§13.1G74 and 13.1G83 are authoritative for PR #151 path dispositions and its 23 PR-branch research documents; §§13.1G80–G82 classify Compare API positions 691–717. Keep the 23 documents in reachable branch history; do not restore/delete them wholesale.
- Current main manifest is 001–025. Buyer Matching V1/V2 source and migrations 024/025 are in main; candidate migration 062 and the old Phase A sequence are not active. Attachment, calendar/showing, general workflow and deal-lifecycle capabilities must be read from the current Implementation Catalog; source presence does not mean they are mounted.
- Current repository/product status is PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Historical INTERNAL_ONLY labels in this 2026-12-13 reconciliation are not current status labels.
- Tests, Actions, PostgreSQL acceptance, browser/E2E, runtime and deployment remain NOT_RUN / NOT_ACCESSED unless a separate exact-SHA record proves otherwise.

This addendum corrects status and integration precedence only. It does not merge, close, delete or rewrite any PR/branch and does not change source, SQL, manifest, permissions or owner policy.

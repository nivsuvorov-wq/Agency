# KEY OS — MVP Integration Register

**Date:** 2026-12-13  
**Status:** INTEGRATION INVENTORY / NO CODE MERGED  
**Target:** establish one verified integration line from `main` for Phase A MVP.  
**Related:** `docs/strategy/KEY_OS_PRODUCT_STRATEGY_AND_PHASED_ROADMAP_2026-12-13.md`, `docs/audits/KEY_OS_PHASE_A_MVP_READINESS_AUDIT_2026-12-13.md`.

## 1. Integration objective

Preserve the work already performed, identify the authoritative implementation of each MVP capability, and integrate only changes that pass dependency, security, migration, and acceptance gates. A branch being mergeable in GitHub is not evidence that it is product-ready.

The integration target is a clean branch created from the current `main`: `integration/mvp-baseline-2026-12-13`. The current `main` and the previous documentation branch are preserved by backup refs:
- `backup/pre-integration-main-2026-12-13`
- `backup/pre-integration-docs-branch-2026-12-13`

These are same-repository Git references, not an independent off-platform backup. The repository is private. A local/off-platform archive still needs to be downloaded and stored separately by the owner.

## 2. Repository and PR inventory snapshot

Repository: `nivsuvorov-wq/Agency`; default branch: `main`; visibility: private.

The latest 100 PR records returned by the connected GitHub listing contained:
- 20 open PRs;
- 71 merged PRs;
- 9 closed but unmerged PRs;
- 26 draft PRs across open and closed states.

This is a bounded latest-100 snapshot, not a claim about the lifetime total of PRs.

## 3. Critical topology finding

The active docs continuation branch `docs/key-os-crm-permission-sales-contract-2026-12-13` is the head of PR #154, whose base is `feature/key-os-phase2-won-milestone-ui`, not `main`. PR #154 contains 115 commits and 11 changed files and is documentation-only by its description. Its base branch is itself far ahead of `main`.

A direct compare of `main` to `feature/key-os-phase2-won-milestone-ui` reports a divergent history (5,292 commits ahead, 28 behind; compare response file list capped at 300). The docs continuation branch compare reports 5,407 ahead and 28 behind. This is not a normal small documentation PR and must not be merged wholesale into `main`.

A separate linear feature stack exists:
- #131 auth/runtime foundation → #137 first-slice CRM runtime → #138 manager bootstrap → #139 MFA challenge flow → #140 Local Admin auth UI → #141 API bridge → #142 authenticated CRM workspace → #143 lead intake/assignment UI → #144 task actions → #145 Twenty-inspired workspace.
- #150 workflow persistence and #151 workflow execution branch from the #145 foundation; #152 developer handoff branches from #151.
- #154 docs branch also branches from the #145 UI line.

These PRs are not independent. Their base/head refs form a dependency chain. Do not merge a descendant before its required parent or retarget all PRs blindly to `main`.

## 4. Open PR disposition — first pass

| PR | Scope | Initial disposition |
|---|---|---|
| #154 | CRM permission/sales architecture docs | Do not merge as-is; extract only needed docs onto clean main-based documentation branch after review |
| #152 | Developer handoff milestones | Defer; not Phase A MVP |
| #151 | Durable workflow execution and provider reconciliation | Defer; advanced automation, outside MVP |
| #150 | Workflow step persistence | Defer; dependency on #145 and workflow scope |
| #145 | Twenty-inspired CRM workspace foundation | Review UI value and runtime dependency; not merge yet |
| #144–#142 | Local Admin task actions, assignment, workspace | Review as one vertical slice; do not merge until API/security and browser acceptance |
| #141–#140 | Local Admin API bridge and auth UI | Hold behind employee auth/runtime gates |
| #139–#138 | MFA challenge and first-manager bootstrap | Security-critical; require end-to-end auth acceptance before exposure |
| #137 | Mount first-slice auth and CRM runtime | BLOCKED pending route-by-route HTTP, Origin/CSRF, authorization and deployment-boundary acceptance |
| #136 | MVP reuse map documentation | Candidate for clean main-based docs integration after freshness check |
| #135 | Exact decimal RUB handling | Do not merge yet; latest recorded GitHub Actions jobs failed before runner allocation / no usable logs; isolated local checks are not full acceptance |
| #131 | Argon2id/auth primitives and non-mounted CRM composition | MERGED into internal integration branch after 15 successful CI jobs (Node 22/24/26, PostgreSQL 16, Argon2id). Not merged to main. Protected routes remain unmounted; migrations 015–018 are not production-applied; security/operational release gates remain open |
| #129 | Argon2id package-selection note | Documentation candidate; verify it matches implemented package and owner decision |
| #127 | Infrastructure design | Defer or extract only MVP deployment requirements; draft |
| #73 | Agency operating process architecture | Business/process document; reconcile against Phase A scope before integrating |
| #70 | D-04 trusted principal proposal | Superseded/needs reconciliation against owner-approved D-04 decisions; do not merge stale proposal |

PRs #134, #133, #132, #126, #125, #124, #123, #122, #121, #120, #119, #118, #117, #116, #115, #114, #113, #112, #111, #110, #109, #108, #107, #106, #105, #104, #103, #102, #101, #100, #99, #97, #96, #95, #94, #93, #92, #91, #90 and earlier listed merged PRs are already integrated into their recorded target histories; do not re-merge. Verify actual presence in current `main` before assuming every closed/merged PR's content is present.

Closed-unmerged PRs #153, #149, #148, #147, #146, #130, #98, #81 and #77 are not automatically discarded: compare their changes to merged successors and current `main`; recover only unique useful changes.

## 5. Evidence and release blockers

### Authentication and CRM
PR #131 body describes a non-mounted authentication and CRM composition foundation. It explicitly states that production Argon2 parameters, password policy, rate-limit thresholds/secrets, session lifetimes, MFA recovery/challenge continuation, activation/reset delivery, TLS/proxy configuration and production migration are not approved or complete.

PR #137 adds the runtime mounting vertical slice. It must not be exposed until the actual server is tested for login, session lifecycle, Origin/CSRF, role and resource scope, manager/agent restrictions, and fail-closed behavior. Issue #128 remains open and records the runtime/deployment and migration stop conditions.

### Finance
PR #135 introduces exact RUB arithmetic but explicitly says it is not wired into the legacy number-based CFO kernel/adapters/snapshot/UI. Latest recorded CI jobs for its head failed before runner allocation, with no usable steps/logs. Do not treat isolated local tests as repository acceptance. Integrate only after full CI executes and the staged migration is verified.

### Workflow and UI
PRs #145 and #150–#152 contain larger UI/workflow extensions. They are not MVP prerequisites until core lead → agent → client → showing → booking/deal → commission workflows are working reliably. Preserve their branches and defer implementation where possible.

## 6. Integration sequence

1. Preserve branch refs and confirm a separate owner-held archive exists outside GitHub.
2. Freeze the current `main` baseline and record its exact commit SHA.
3. Build a PR/branch dependency graph with per-PR changed files, merge base, tests and review status.
4. Reconcile already-merged work with the current source tree; identify duplicate and superseded PRs.
5. Create one clean integration branch from `main` and integrate in small, dependency-ordered batches.
6. Prefer the narrowest source-of-truth implementation. Do not create a second CRM, backend, database, or competing runtime.
7. For every batch: inspect diff, run relevant unit tests, PostgreSQL acceptance, security tests and workflow checks; record evidence and rollback point.
8. Keep protected routes and production migrations blocked until explicit route and deployment acceptance.
9. Only after integration acceptance, open a release candidate PR into `main`; do not deploy production as part of this integration.

## 7. Immediate next actions

- Obtain a local/off-platform repository archive because the repo is private and same-account backup branches do not protect against account lockout.
- Complete exact PR dependency inventory, including full pagination and per-PR changed files.
- Reconcile `main`'s current source tree with the November candidate tree and the December UI/workflow branches.
- Run a fresh CI baseline on the clean integration branch.
- Prioritize Phase A P0: one canonical Event Core, employee identity/session, scoped CRM lead/task interactions, manager assignment, property/project catalogue, deal/booking, finance exact money and commission ledger, minimum agent/manager workspace, backup/restore and security.

## 8. Integration progress and explicit non-claims

- PR #155 merged the two-file documentation-only integration register into `main` (merge commit `d8fab67cb5f791eb16cd8204c8bfac064ef84953`).
- PR #136 and the related main-only documentation updates were already merged by a parallel integration pass; they were synchronized into this integration branch via PR #156 (merge commit `0b20eaf319e299f385f5fbec2c57e44b183368ba`).
- PR #131 was retargeted to `integration/mvp-code-2026-12-13` and merged there (merge commit `897c22193676e0069c78fb6baf0ffb22313d8c58`). Its 15 existing CI jobs passed before merge. No post-merge push workflow run was returned by the GitHub connector.
- PR #137 was retargeted from the #131 feature branch to `integration/mvp-code-2026-12-13` and merged there (merge commit `32e5a4b263e458ec0d7b7577fe344e63940d7947`). Its current head had successful Event Core CI and integration compatibility audit. The integrated server now composes login + CRM handlers only when explicit security configuration validates. This is still an internal candidate: manager/admin browser login is blocked pending MFA challenge/recovery, TLS/proxy/deployment-boundary acceptance remains open, and no post-merge push workflow run was returned.
- The current `main` contains the documentation baseline; the auth/CRM foundation from #131 exists only on the integration branch.
- No production deployment or migration was performed. Protected CRM/login routes remain unmounted in the integrated #131 source.
- No external/off-platform archive was created. All recovery refs are in the same private GitHub repository/account.
- The product remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED` until release gates pass.


## Current integration checkpoint — CRM MVP vertical slice

The following stacked PRs have been retargeted to and merged into `integration/mvp-code-2026-12-13`, not `main`:

| PR | Integrated scope | Merge commit |
|---|---|---|
| #131 | Employee authentication foundation, Argon2id, session/MFA persistence primitives, non-mounted CRM composition | `897c22193676e0069c78fb6baf0ffb22313d8c58` |
| #137 | Event Core auth + CRM runtime composition and scoped CRM HTTP routes | `32e5a4b263e458ec0d7b7577fe344e63940d7947` |
| #138 | Owner-only local first-manager bootstrap | `71e9cb8d56eab58b1e83e4497d8ab157e82accaf` |
| #139 | Manager/admin TOTP enrollment and password-plus-TOTP login challenge | `a31de82a2850a685c7782f0cf7bbc6493db2c546` |
| #140 | Local Admin login and MFA enrollment UI, loopback auth bridge | `092594ec98635f1614766ad00d030e1f85aab723` |
| #141 | Strict allowlisted authenticated CRM API bridge | `cadd9524a5b403285765c77b86895a0c337e8727` |
| #142 | Authenticated Event Core-backed CRM workspace | `ecace9b070396974ae34f3feec100a296fcd1a38` |
| #143 | Manager lead intake, active-agent directory and initial assignment | `60a00aff699fc5379717b1949a31256a3c475932` |
| #144 | Agent task completion/cancellation controls | `5985d22c9572ca2a6c558b6758ef1074fa478165` |

### Integration boundaries still open

- PR #138 uses a local interactive CLI and is not a public bootstrap endpoint.
- PR #139 adds MFA enrollment and TOTP login challenge, but recovery codes, lost-device recovery, audited reset and production key custody/rotation are not implemented.
- PR #140–#144 keep Local Admin as a loopback BFF/client; Event Core/PostgreSQL remains authoritative.
- Session restoration/logout/revocation UX and contact identity review remain incomplete.
- PR #145 (Twenty-inspired workspace foundation) remains unmerged: 1,527 commits / 160 files, no current-head CI run returned. It requires a full cumulative diff/ancestry review before consideration.
- PRs #150–#152 remain deferred workflow infrastructure, outside Phase A MVP.
- PR #135 exact decimal money remains held until full CI executes with usable runner evidence and the staged integration into Finance kernel/adapters is reviewed.
- No production migration, VPS deployment, production credentials or real customer data were used.
- Pre-merge CI for PRs #138–#144 was successful on the reported heads. No post-merge push workflow run was returned for the combined integration branch; integrated stack acceptance is still required.


## Latest PR-history reconciliation and CI blocker

The full PR preservation register and first technical reconciliation are now included from the latest `main` sync:
- `docs/audits/KEY_OS_PR_001_151_PRESERVATION_INTEGRATION_REGISTER_2026-12-13.md`
- `docs/audits/KEY_OS_PR_1_151_FIRST_TECHNICAL_RECONCILIATION_2026-12-13.md`

The technical reconciliation records that the latest workflow attempts for PR #137's source head `d511687dfaac44ac5a1a9ad89496722fa610e1b1` failed (run IDs `49128083209` and `49128083213`), while older attempts on the same head passed. The log endpoint returned a missing-blob error, so the cause is not established. This is a current CI blocker, independent of GitHub's mergeable flag. Therefore, the earlier green PR evidence for #137 and the downstream #138–#144 is historical pre-merge evidence only; the cumulative integration branch must pass a fresh full CI run before it can be considered a release candidate.

The separate draft PR #158 is an attempt to integrate #131/#137 into a different branch `integration/pr-1-151-preservation-2026-12-13`; it is not the authoritative integration branch for this work. Do not merge #158 into this branch or into `main` without resolving its failed checks and comparing its cumulative patch against the already-integrated #131/#137 code.


## Cumulative integration CI checkpoint — PR #160

Draft validation PR: [#160](https://github.com/nivsuvorov-wq/Agency/pull/160), head `bbfb8075a814a79a1f00b7ab40eb7b9006402fb8`, base `main`.

- Scope: cumulative internal candidate with PRs #131 and #137–#144 plus integration documentation; 87 changed files at PR creation.
- Three workflows were triggered: committed-source CI, Local Admin auth proxy/UI tests, and first CRM-cycle compatibility audit.
- All three first attempts failed. Failed jobs returned empty step lists; fetching job logs returned GitHub Actions artifact storage `BlobNotFound` (HTTP 404).
- Failed jobs were rerun. They again failed with empty step lists and unavailable log blobs. No source-level failure cause can be established from the available evidence.
- PR #160 remains Draft, mergeable at GitHub's metadata level, and must not be merged into `main` while CI is red/unexplained.
- This is an infrastructure/evidence blocker until valid runner logs or a successful fresh run establish whether the cause is code or GitHub Actions storage/execution.
- The integration branch remains the working candidate; no production deployment or production migration was performed.
- Recovery ref: `backup/post-phaseA-integration-ci-checkpoint-2026-12-13`.


### Latest cumulative CI retry after documentation sync

PR #160 head advanced to `5083e01c28f572f9ae93096e91716525ba74e9ee` after syncing the latest main documentation. New workflow runs again failed:
- Source Tree CI: `49128774093`
- Local Admin auth proxy/UI: `49128774107`
- CRM compatibility audit: `49128774418`

The Source Tree CI run exposes 15 failed jobs with `steps: null`; the previous retry had the same condition. This is still not diagnosable as a code failure because the job step/log artifacts are absent. PR #160 remains Draft and must not be merged to main. Do not retry repeatedly until GitHub Actions returns valid job steps/logs or an alternate reproducible test environment is available.

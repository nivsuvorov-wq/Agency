# KEY OS — MVP Integration Register

**Date:** 2026-12-13  
**Status:** INTEGRATION INVENTORY / NO CODE MERGED  
**Target:** establish one verified integration line from `main` for Phase A MVP.  
**Related:** `docs/strategy/KEY_OS_PRODUCT_STRATEGY_AND_PHASED_ROADMAP_2026-12-13.md`, `docs/audits/KEY_OS_PHASE_A_MVP_READINESS_AUDIT_2026-12-13.md`.

> **HISTORICAL SNAPSHOT NOTICE (2026-12-24):** The initial `private` visibility and `NO CODE MERGED` status below describe the 2026-12-13 snapshot only. The repository is now public, and PR #160 subsequently merged the integration line into `main`. Section 9 and the later acceptance follow-ups supersede the original integration state. This register remains supporting historical evidence; current work order is Release Control §3C.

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
| #131 | Argon2id/auth primitives and non-mounted CRM composition | Candidate foundation, but keep draft/hold until current-head CI and security acceptance are verified; migrations 015–018 are not production-applied |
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

## 8. Explicit non-claims

At this snapshot:
- no feature PR has been merged into `main` by this integration effort;
- no production deployment or migration was performed;
- no new application code was changed;
- CI was inspected via existing workflow records, not rerun here;
- the two backup branches are in the same private repository and are not an independent backup;
- the product remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED` until release gates pass.


## 9. Superseding mainline source update — 2026-12-13

This register's inventory and "no code merged" statements are a snapshot from before the subsequent owner-authorized changes and must not be read as the current `main` state for employee auth/CRM composition.

- The active Event Core candidate now source-mounts employee login, the reserved disabled MFA route seam and first-slice CRM handler in `server.mjs` under explicit owner authorization dated 2026-12-13.
- MFA is deferred for every role. Valid password login issues the normal session for all active roles; no MFA enrollment or challenge is required. The MFA route seam returns `404 { error: 'mfa_deferred' }` and MFA modules/configuration are not startup prerequisites.
- This supersedes the older register rows that treat PR #137 as wholly blocked on source mounting, but it does not close actual-server HTTP, Origin/CSRF, PostgreSQL, network/TLS/proxy or production acceptance gates.
- The code and test expectations were updated on `main`; no tests or CI were run for this update. No database migration or deployment was performed. Release remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.


## Event Core HTTP acceptance follow-up — 2026-12-13

- Added `tests/event-core-http-postgres-acceptance.mjs` and wired it into the guarded PostgreSQL acceptance harness.
- Scope: actual Node HTTP server + real employee-auth runtime + CRM runtime + disposable-schema PostgreSQL; login/session cookie, deferred MFA, role/record scopes, lead assignment, interaction/task mutations, Origin/CSRF denials and audit request IDs.
- The HTTP server now injects server-generated UUID request IDs into CRM handler requests; task-status audit no longer receives an empty request ID from the active HTTP composition.
- **Status: AUTHORED / NOT_RUN.** The new helper and existing PostgreSQL harness have not been executed. CI is unavailable due to exhausted monthly Actions quota. Do not infer runtime acceptance or production readiness from source integration.
- Production remains blocked; no migrations or deployments were applied to a production environment.


## PostgreSQL acceptance isolation follow-up — 2026-12-13

- Closed the alternate-entry-point gap: `test:postgres` and `test:postgres:safe` now use the same guarded runner; the acceptance harness also verifies its live target when invoked directly.
- Live guard checks exact `keyos_test` database and user, PostgreSQL 16, loopback URL plus loopback/RFC1918-private TCP server and client addresses (supports local Docker bridge; rejects null and public addresses), no relations/routines/types/extensions in `public`, and no stale `keyos_it_*` schemas.
- Cleanup was statically reviewed: only current-run generated schemas are dropped; failure is non-zero and stale schemas block the next run.
- Added unit tests for the live guard. **AUTHORED / NOT RUN** — no local tests or PostgreSQL command executed; no database contacted or changed.


## Current-main source and integration-state precedence — 2026-12-24

This is a current-state correction to the historical integration snapshot above; it does not rewrite the 2026-12-13 record.

- Repository visibility is now `PUBLIC`; product status is `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. The repeated `private` and `INTERNAL_ONLY / NOT PRODUCTION APPROVED` labels in §§1–2 and §8 describe the original snapshot, not present status.
- The initial `NO CODE MERGED` state and the PR #137 “source mounting blocked” wording are superseded by subsequent mainline integration. PR #160 and PR #168 were merged to `main`; the current source catalog and manifest are the present source-of-truth references.
- Current Event Core `src/server.mjs` blob `92da6c7c5535bd75a90c0d3ae30365bcc936d84a` imports and composes `createEmployeeLoginRuntime` and `createFirstSliceCrmRuntime`, passes login/MFA/CRM handlers to `createKeyHttpServer`, and starts the server with those handlers mounted. MFA remains deferred for all first-slice roles. Do not copy older branch-era route matrices that say the active entrypoint mounts ingress/voice only.
- Current main contains the first-slice employee login/CRM source composition, catalogue and Buyer Matching source paths. This is source-level composition only; it is not proof of HTTP/browser/PostgreSQL acceptance, deployment, production configuration or permission to process real client data.
- The current migration manifest is 001–025; its presence and runner source do not prove any migration was applied. PostgreSQL acceptance, Node tests, browser/E2E, Actions, runtime and deployment remain NOT_RUN / NOT_ACCESSED as recorded in the current Source Manifest.
- PR/branch inventory counts and dependency topology in §§2–5 are bounded historical snapshots. They must not be used as current lifetime counts or as a current merge instruction. The active work order is the Release Control §3C inventory; do not resume the old integration sequence or merge any branch from this register.

**Disposition:** KEEP this register as historical integration provenance with this current-main precedence note. Do not bulk-rewrite dated PR tables or old decisions. No source, SQL, manifest, config, route, permission, migration, test, PR, branch, ref or data was changed; no test, Actions, runtime, browser, database, migration or deployment was executed.

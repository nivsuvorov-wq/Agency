## 2026-12-25 — G255 D-05 lead-read authorization implemented on main

- Added fail-closed role-specific `lead.read.agency` (manager) and `lead.read.assigned` (agent) checks before lead collection and detail repository access in `crm-http.mjs` (commit `66e6aae4b2564fe62f6740de35f2c509735629b7`).
- Added focused positive and negative authorization tests proving missing/denied/throwing policy prevents repository access (`crm-http.test.mjs`, commit `50f9e6d4a81af2b36d3d5bd703442ec271c117de`).
- Tests are authored but not executed; Gate A, runtime and browser acceptance remain NOT RUN. PR #213's corresponding D-05 hunk is now redundant and must be reconciled before any integration.

## 2026-12-25 — G250 test-fixture corrections and owner prerequisites

- Corrected two manual-intake PostgreSQL fixtures to pass `requestType='purchase'` and remove unsupported `property`, `interestType`, and `status` fields (test-only commit `f238be1480589d7c6c3572c4c5f1d609fb904371`).
- Corrected catalogue property-query test fixtures to use `externalAvailability` instead of `status` (test-only commit `3621a3d7330d53f635b8f899aa367306e732937b`). No tests or PostgreSQL acceptance were run after either correction.
- Consolidated owner, DB operator, CI, and browser prerequisites for D-05/D-06/D-07/D-09/D-10/D-11 and A-06–A-49. Gate A remains NOT EXECUTED / RELEASE BLOCKED.

## 2026-12-25 — G251 catalogue UI test/source mismatch confirmation

- Confirmed `catalog-ui-request-sequence.test.mjs` is not valid evidence of stale-response suppression: it searches for an obsolete `renderRealEstateCatalogPanel` function and `requestSequence` guard absent from current `public/app.js`.
- The catalogue loader has no request ownership/invalidation guard; stale asynchronous responses can overwrite newer catalogue state. A-48 remains NOT RUN with an open source gap.
- A-45 manager reassignment UI remains only in Draft PR #216; A-46 Buyer Matching has no dedicated complete browser test; A-47 still requires separate Agent A/B browser contexts and copied-URL/direct-API isolation evidence.
# Changelog

## 2026-12-25 — G253 SYNC-07 synchronization exit review

- Completed the final Release Control exit review. SYNC-00–SYNC-07 are DONE_MAP; this means coherent source/document/provenance mapping, not Gate A acceptance or production readiness.
- Reused the complete G252 census: 243 branch refs / 206 PRs / 3 open / 139 merged / 64 closed-unmerged. The only open PRs remain #213/#215/#216; all remain Draft, unmerged and diverged. Current comparison at the G253 source snapshot `72e5ef21f75249964b3e4886cd75f3002c5bab97`: #213 70/100, #215 1/100 and #216 8/100 ahead/behind.
- Corrected the Implementation Catalog and Acceptance Matrix so catalogue tests, HTTP/BFF coverage and the catalogue UI source/test mismatch are described accurately. Refreshed the Source Manifest next-work pointer to this Release Control exit state.
- All Gate A A-01–A-49 remain NOT RUN. Product status remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No branch/PR mutation, tests, Actions, PostgreSQL, migrations, runtime, browser or deployment occurred.

> **Current status (2026-12-25):** repository visibility is `PUBLIC`; product status is `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Public visibility does not grant production approval or authorize real client data. Current inventory snapshot: 918 tracked files / 253 docs; see the current source manifest and Release Control for authoritative counts and work status.

## 2026-12-25 — G249 Gate A catalogue and browser workflow mapping

- Mapped A-29–A-34 to current-main catalogue API, repository, migration 023, Local Admin BFF, UI, unit tests and PostgreSQL assertion source. All rows remain NOT RUN.
- Confirmed catalogue role gates (`catalog.read` / manager-only `catalog.manage`), source/freshness timestamps, append-only property history, exact decimal price handling and external-availability semantics. No live database acceptance.
- Identified missing catalogue UI request-sequence guard and stale `catalog-ui-request-sequence.test.mjs` source markers; candidate CI fails this test. BFF catalogue integration test uses a stub upstream, not real Event Core.
- Mapped A-45–A-48: manager intake/initial assignment is source-present, reassignment UI remains PR #216 only; Buyer Matching UI is source-present but lacks a dedicated UI contract test and remains blocked by D-11; agent isolation tests use stale URL-state markers; browser automation suite is absent.
- Gate A source/test mapping A-01–A-49 is complete, but all current-main acceptance rows remain NOT RUN. No tests, Actions, PostgreSQL, runtime, browser or deployment acceptance were executed.

## 2026-12-25 — G246 exact candidate CI evidence reconciliation

- Read existing GitHub Actions results for exact PR heads; no workflow was triggered or rerun. #213: 6/17 success, #215: 7/17 success, #216: 6/16 success.
- All three candidate heads fail the Local Admin auth/UI suite with 64 failures; no exact-base main run exists, so baseline attribution remains unresolved.
- All three fail Event Core PostgreSQL acceptance at the manual-lead fixture (`invalid_unsupported_fields`): fixture sends unsupported `property`, `interestType`, `status` and omits required `requestType='purchase'`. Repository source blob is identical across main and candidate heads.
- All three fail source integrity on `apps/event-core/server/package-lock.json`; the file blob is identical across main and candidates, so the checksum mismatch is shared with the main baseline. Main itself has no check run.
- Narrow Argon2id and opaque session resolver checks pass on all three candidates. PR #213's separate legacy spike proof fails on missing `i.calendar_event_id`; #215's equivalent proof passes.
- Gate A current-main acceptance remains NOT RUN. Candidate CI results are not release approval. D-11 Buyer Matching schema mismatch and D-05 lead-read authorizer gap remain open.

## 2026-12-25 — G244 canonical documentation synchronization

- Refreshed Implementation Catalog against live main `2fdd42a017f9dd58f8716b27562a4fc76b220fd0`; application-source baseline remains `f70a8094ca0e18c2755ce65b504c9c53c90cd872`. The 14 commits between that source baseline and current main change only two documentation paths.
- Reconciled current open Draft PRs: #213 (AP-01), #215 (agent interaction history), and #216 (manager reassignment UI). All remain OPEN/DRAFT/UNMERGED and unaccepted; at G244 comparison snapshot main f0b11980be3f1adf957733d3583a662ae609eac4, comparisons were #213 70 ahead / 25 behind / 58 paths, #215 1 ahead / 25 behind / 8 paths, and #216 8 ahead / 25 behind / 2 paths. GitHub reported mergeable=false for all three.
- Refreshed donor PR dispositions: #180–#209 in the reviewed AP-01/CRM/Buyer Matching stream are CLOSED / UNMERGED where individually checked; provenance branches remain preserved.
- Updated Source Manifest, Acceptance Matrix and docs/INDEX.md to reflect live PR status, the D-11 Buyer Matching property-state/schema mismatch, the lead-read named-action gap, and outstanding reassignment/interaction-history acceptance.
- Buyer Matching current-main repository and PostgreSQL assertion fixture refer to `key_properties.status`, while active migration 023 defines `external_availability` only. D-11 remains OPEN; no code or migration change was made.
- Current recursive tree remains 918 blobs / 253 docs, `truncated=false`. No tests, GitHub Actions, PostgreSQL, SQL execution, runtime, browser, deployment or production data were used. All acceptance remains NOT RUN.

## 2026-12-24 — Repository inventory and status reconciliation

- Reconciled the Source Manifest and Implementation Catalog snapshot references to the verified current-main tree `2d22d148842ffa9f86fa688593b2339d0bc7a018` (918 tracked files / 253 docs); the interval from the prior snapshot contained documentation/changelog changes only, with no application-source, SQL, workflow or runtime configuration changes.
- Continued the repository-wide §3C inventory through checkpoints G135–G141: archive provenance, internal release snapshots and checksums, isolated spike clusters, seven active workflow definitions, package/configuration surfaces, governance documents and public repository metadata.
- Reconciled the candidate workspace README with current main: Event Core is the canonical CRM backend/API/persistence owner; Local Admin is UI/BFF-only; source-level composition is not production readiness.
- Reconciled current public repository visibility with the internal-product / not-production-ready boundary.
- Confirmed that the repository root currently has no `LICENSE` or `SECURITY.md`. No license grant or vulnerability-reporting contact/channel is inferred. These require explicit owner/legal/security decisions before adding claims or terms.
- Confirmed the complete `.github/` directory listing contains only `pull_request_template.md` and `workflows/`; the `ISSUE_TEMPLATE/` directory is absent. The workflows directory contains exactly seven YAML files.
- No tests, GitHub Actions, package installation, runtime, database, migrations or deployment were run as part of this documentation inventory.


## 2026-12-25 — current-main inventory and PR #213 reconciliation

- Refreshed the current source inventory to 918 tracked files / 253 docs; candidate, Event Core, Local Admin, source, test, SQL, archive and spike counts remain consistent with the complete recursive tree.
- Reconciled the existing PR #213 candidate against current main at tree level. Its 57 reviewed candidate-only paths are retained; main-only/control-document versions are preserved. The candidate is now 42 commits ahead / 0 behind current main and remains Draft/unmerged.
- AP-01 migrations remain deferred and unregistered. No tests, GitHub Actions, PostgreSQL, SQL execution, runtime, browser, production data or deployment were used.

## Historical notes from earlier repository snapshots

The following entries preserve the original change notes. They describe earlier work and are not an assertion that those items remain unreleased or that the repository is private/internal-only today.

- Establish private repository foundation and working conventions.
- Add repository map, security defaults and source-package provenance notes.
- Preserve KEY OS release boundary as INTERNAL_ONLY.
- Harden Event Core voice provider responses with streamed size limits, cancellation, timeout/configuration guards and bounded process-local limiting.
- Remove forced test-process exit so Event Core/server tests must shut down naturally.
- Add MVP readiness and code-health audit; preserve the INTERNAL_ONLY release boundary.
- Reconcile candidate snapshot documentation with the current Event Core / Local Admin ownership boundary and later PostgreSQL 16 CI evidence.
- Align candidate package and lockfile Node engine declarations at `>=22`; refresh and verify the lockfile integrity manifest.
- Audit the main tree and add a source/wiring catalog plus machine-readable manifest for the 2026-12-14 snapshot.
- Refresh root README, repository index, agent instructions, Local Admin README/manifest and technical status; mark pre-integration source baselines as historical.
- Record the BFF catalogue routing gap and distinguish mounted source from modules that are present but not runtime-wired.
- Record the 905-file intermediate inventory and the 15 automatic checks that failed before runner/steps started; no code-test result was inferred.

## 2026-12-25 — current-main checkpoint recovery (G231)

- Reconciled the current-main inventory snapshot and synchronized the existing PR #213 candidate against the five documentation-only main commits accumulated after G230.
- PR #213 now compares 46 ahead / 0 behind / 57 changed paths and remains Draft/unmerged. No tests, Actions, PostgreSQL, SQL, runtime or deployment acceptance.

## 2026-12-25 — SYNC-07 preparation / G252

- Corrected the manual-intake PostgreSQL acceptance fixture to match the current `createLead` contract (`requestType='purchase'`; removed unsupported legacy fields).
- Corrected three catalogue property-query test fixtures to use `externalAvailability` rather than the unrelated `status` filter.
- Reconciled the Gate A matrix, Implementation Catalog and Release Control with the exact source/test evidence. The catalogue UI request-sequence test remains mismatched with the current renderer and stale-response ownership is still an open UI defect.
- Refreshed the 243-ref / 206-PR census and current open-PR comparisons. All three open candidates remain Draft, diverged and unmerged. No branches or PRs were deleted, rebased or merged.
- No tests, Actions, PostgreSQL, migrations, runtime, browser or deployment acceptance were run. Gate A remains PREPARED / NOT EXECUTED / RELEASE BLOCKED.

## 2026-12-25 — G256 bounded source remediation

- Wired Event Core logout through the canonical auth runtime and Local Admin BFF. Added a host-only, session-bound CSRF bootstrap cookie so the UI can safely restore the request token after reload only after `/api/crm/me` confirms the server-side session. Logout revokes the current session and clears both cookies.
- Ported the manager lead-reassignment UI from PR #216 into main without merging the PR. The flow requires a reason and explicit recipient for each open task, carries expected versions/idempotency and refreshes on stale conflicts.
- Added catalogue request-sequence ownership and invalidation; replaced the stale catalogue UI test with source-aligned assertions. Strengthened D-05 tests to assert named-action authorization occurs before lead repository access.
- Updated Release Control, Implementation Catalog, Acceptance Matrix, branch/cleanup inventories and source evidence to G256. PR #216 remains Draft as donor provenance; no PR or branch was merged or deleted.
- Focused tests are authored but NOT RUN. Gate A A-01–A-49 remains NOT RUN. No Actions, PostgreSQL, SQL execution, migrations, runtime, browser, deployment or production data were used. D-09/D-10/D-11/A-28 and package-lock checksum reconciliation remain outside scope.


## 2026-12-25 — G257 current-main UI reconciliation

- Reconciled post-G256 Local Admin source changes: logout is rendered in both lead and catalogue workspace headers and delegated by `auth-ui.js`; session restore remains gated by `/api/crm/me`.
- Removed dependence on a hidden topbar logout control in proxy mode. The auth UI remains password-only; MFA/TOTP and employee credential activation/reset remain deferred and unexposed.
- Updated Release Control, Implementation Catalog, Acceptance Matrix and Repository Status with current-main source blobs. Focused UI contract test remains NOT RUN; Gate A A-01–A-49 remains NOT RUN. No runtime, browser, Actions, PostgreSQL or deployment acceptance was performed.


## 2026-12-25 — G258 repository and PR reconciliation

- Reconciled current repository HEAD, branch count and live open-PR comparisons in Release Control and branch/cleanup inventories.
- Recorded 243 branch refs (242 non-main); PR #213/#215/#216 remain OPEN/DRAFT/UNMERGED with current comparison counts 70/199/58, 1/199/8 and 8/199/2 respectively.
- Clarified that the 15-commit G257→G258 delta is documentation-only; the application-source baseline remains unchanged. Updated the machine-readable Source Manifest accordingly.
- No source code, tests, SQL/migrations, packages or workflows changed. Tests and Gate A remain NOT RUN; no CI/runtime/browser/DB acceptance is claimed.

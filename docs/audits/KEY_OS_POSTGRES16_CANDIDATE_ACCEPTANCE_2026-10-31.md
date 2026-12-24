# KEY OS PostgreSQL 16 Candidate Acceptance Record

**Status:** INTERNAL_ONLY  
**Record date:** 2026-10-31  
**Candidate source:** `KEY_OS_POSTGRES16_VERTICAL_SLICE_PREP_2026-10-26 (1).zip`  
**Workflow:** [KEY OS candidate CI run #43](https://github.com/nivsuvorov-wq/Agency/actions/runs/41145537251)  
**Workflow commit:** `3490ae7d88ae49ceadaac060e3b055a0ee7275cc`

## Immutable input

- GitHub repository: `nivsuvorov-wq/Agency`
- Source ZIP Git blob: `c24b953bbc8c392d728ba245eef530bf668fdab4`
- Source ZIP SHA-256: `1bfa83f56df22e3a88212ee39cfd5b9496a520590c94234e3b1e9dbadedd0dbc`
- Candidate root: `KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25`
- Archive contains 231 entries.

## CI acceptance result

All three jobs in run #19 completed successfully:

| Job | Result |
|---|---|
| Static tests, Event Core regression tests and build | PASS |
| Local Admin PostgreSQL 16 acceptance | PASS |
| Event Core PostgreSQL 16 acceptance | PASS |

The PostgreSQL databases were ephemeral CI-only instances with synthetic fixtures. No production credentials or customer data were used.

## Normalized candidate artifact

GitHub Actions artifact: `KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED-43`  
Artifact ID: `13019424801`  
Retention expiry: 2026-11-13

The artifact is an envelope ZIP containing the normalized candidate ZIP and its SHA-256 sidecar.

- Envelope SHA-256: `86b252299d439f33eb51b768308bbe79346d00ee54f9181683f00328a086f3e5`
- Normalized candidate ZIP SHA-256: `79bd3bc5adf16a82e15a3ba052272c2fe30e8db3d0d5197da7d1196c4958585b`

## Acceptance harness corrections applied to the extracted candidate

1. PostgreSQL preflight obtains a canonical host value using `host(inet_server_addr())`. The existing strict loopback allow-list remains active.
2. The two PostgreSQL fixtures pass separate, explicitly typed parameters for `responsible_id` (`text`) and `responsible_user_id` (`uuid`).
3. The schema-scoped test pool exposes `query(text, values)`, checks out a connection with the requested schema search path, and releases it in a `finally` block.

These are test-harness corrections. They do not change production application behavior or relax database safety checks.

## Provenance and limitations

- The source ZIP committed to `main` remains unchanged. The workflow now uses the PR event as its single automatic trigger (plus manual dispatch), avoids duplicate push/PR executions, and does not cancel an in-progress acceptance run when a new commit arrives. Node is pinned to 22.23.4; checkout/setup-node/upload-artifact actions are pinned to full commit SHAs.
- The normalized ZIP is built by the CI workflow from the immutable source ZIP plus the reviewed patch stored under `ci/patches/`, exact package manifest pins, and three committed npm lockfiles under `ci/lockfiles/`.
- The current acceptance result therefore proves the exact normalized candidate artifact, not a separately versioned canonical source release.
- The CI runner and temporary databases are disposable. No deployment, production migration, production data access, or release action occurred.
- Passing this workflow is not production approval.

## Next gates

1. Promote the normalized archive to a versioned canonical source artifact, with the patch incorporated into source files rather than retained as a CI overlay.
2. Re-run acceptance from that canonical artifact and verify its checksum independently.
3. Audit schema/migration safety, authorization boundaries, tenant isolation, audit integrity, event replay and operational recovery on a clean checkout.
4. Keep `INTERNAL_ONLY` until all release gates are independently accepted.


## Dependency reproducibility update — run #43

- Three lockfiles were generated using Node v22.23.4 / npm 10.9.9, reviewed, committed under `ci/lockfiles/`, and are copied into the extracted candidate by `ci/scripts/prepare-candidate-dependencies.sh`.
- Direct versions are pinned: TypeScript 5.6.3 and pg 8.16.3 in both server packages.
- All three app package roots now install via `npm ci`; the CI no longer resolves transitive dependencies afresh on every run.
- The normalized artifact now contains 234 candidate entries, including all three lockfiles.
- The workflow uses `cancel-in-progress: false`, so a later branch update does not cancel an already-running acceptance job.
- Remaining reproducibility hardening: pin `postgres:16-alpine` to an immutable image digest and decide whether to pin the full Node patch line in a checked-in toolchain file.


## Current-main evidence precedence — 2026-12-24 (G155)

This acceptance record documents a historical CI run against the named 2026-10-31 candidate commit. Its PASS evidence applies only to that exact historical workflow/commit and must not be generalized to current main, current migration manifest 001–025, or production readiness. Current main has a migration runner, but its PostgreSQL acceptance harness has a known stale assertion set relative to the 25-entry manifest and has NOT been executed. Applied database migration state is UNKNOWN / NOT VERIFIED. The `INTERNAL_ONLY` label is historical; repository PUBLIC / product INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Use Release Control §3C for any future acceptance authorization. No database or current test was run by this notice.
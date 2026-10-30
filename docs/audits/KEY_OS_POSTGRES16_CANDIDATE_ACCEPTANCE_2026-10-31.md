# KEY OS PostgreSQL 16 Candidate Acceptance Record

**Status:** INTERNAL_ONLY  
**Record date:** 2026-10-31  
**Candidate source:** `KEY_OS_POSTGRES16_VERTICAL_SLICE_PREP_2026-10-26 (1).zip`  
**Workflow:** [KEY OS candidate CI run #24](https://github.com/nivsuvorov-wq/Agency/actions/runs/41143625007)  
**Workflow commit:** `5bd6b13aeb1b0431ccea47ce6f4d81a111ec9fea`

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

GitHub Actions artifact: `KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED-24`  
Artifact ID: `13019773067`  
Retention expiry: 2026-11-13

The artifact is an envelope ZIP containing the normalized candidate ZIP and its SHA-256 sidecar.

- Envelope SHA-256: `5dd36a86945c51a6cd47985ce291f2e7036c9a34e0fda48e1133d13f569b268d`
- Normalized candidate ZIP SHA-256: `ee71d322c88984903987f1e9e1e234b09038042679756be68efe45d3d42fb594`

## Acceptance harness corrections applied to the extracted candidate

1. PostgreSQL preflight obtains a canonical host value using `host(inet_server_addr())`. The existing strict loopback allow-list remains active.
2. The two PostgreSQL fixtures pass separate, explicitly typed parameters for `responsible_id` (`text`) and `responsible_user_id` (`uuid`).
3. The schema-scoped test pool exposes `query(text, values)`, checks out a connection with the requested schema search path, and releases it in a `finally` block.

These are test-harness corrections. They do not change production application behavior or relax database safety checks.

## Provenance and limitations

- The source ZIP committed to `main` remains unchanged. The workflow no longer runs once on `push` and again on `pull_request`; the PR event is the single automatic trigger, avoiding duplicate test executions.
- The normalized ZIP is built by the CI workflow from the immutable source ZIP plus the reviewed patch stored under `ci/patches/`.
- The current acceptance result therefore proves the exact normalized candidate artifact, not a separately versioned canonical source release.
- The CI runner and temporary databases are disposable. No deployment, production migration, production data access, or release action occurred.
- Passing this workflow is not production approval.

## Next gates

1. Promote the normalized archive to a versioned canonical source artifact, with the patch incorporated into source files rather than retained as a CI overlay.
2. Re-run acceptance from that canonical artifact and verify its checksum independently.
3. Audit schema/migration safety, authorization boundaries, tenant isolation, audit integrity, event replay and operational recovery on a clean checkout.
4. Keep `INTERNAL_ONLY` until all release gates are independently accepted.

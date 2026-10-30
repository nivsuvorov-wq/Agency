# KEY OS PostgreSQL 16 Candidate Acceptance Record

**Status:** INTERNAL_ONLY  
**Record date:** 2026-10-31  
**Candidate source:** `KEY_OS_POSTGRES16_VERTICAL_SLICE_PREP_2026-10-26 (1).zip`  
**Workflow:** [KEY OS candidate CI run #26](https://github.com/nivsuvorov-wq/Agency/actions/runs/41143759495)  
**Workflow commit:** `1aa72b18950df26b26059ddef5d808bc84a76658`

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

GitHub Actions artifact: `KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED-26`  
Artifact ID: `13020382756`  
Retention expiry: 2026-11-13

The artifact is an envelope ZIP containing the normalized candidate ZIP and its SHA-256 sidecar.

- Envelope SHA-256: `865ebad5f19ebcaeb16f9322cf126b5be7e4689ad9b3f53cf02de78e1f9c88c4`
- Normalized candidate ZIP SHA-256: `937575414f36df0f53d39b8d1951fb90cdc5bb7a9b7ad8bfd8e6896405d84486`

## Acceptance harness corrections applied to the extracted candidate

1. PostgreSQL preflight obtains a canonical host value using `host(inet_server_addr())`. The existing strict loopback allow-list remains active.
2. The two PostgreSQL fixtures pass separate, explicitly typed parameters for `responsible_id` (`text`) and `responsible_user_id` (`uuid`).
3. The schema-scoped test pool exposes `query(text, values)`, checks out a connection with the requested schema search path, and releases it in a `finally` block.

These are test-harness corrections. They do not change production application behavior or relax database safety checks.

## Provenance and limitations

- The source ZIP committed to `main` remains unchanged. The workflow now uses the PR event as its single automatic trigger (plus manual dispatch), avoiding duplicate push/PR executions. Audit-document-only changes do not trigger the code-test workflow.
- The normalized ZIP is built by the CI workflow from the immutable source ZIP plus the reviewed patch stored under `ci/patches/`.
- The current acceptance result therefore proves the exact normalized candidate artifact, not a separately versioned canonical source release.
- The CI runner and temporary databases are disposable. No deployment, production migration, production data access, or release action occurred.
- Passing this workflow is not production approval.

## Next gates

1. Promote the normalized archive to a versioned canonical source artifact, with the patch incorporated into source files rather than retained as a CI overlay.
2. Re-run acceptance from that canonical artifact and verify its checksum independently.
3. Audit schema/migration safety, authorization boundaries, tenant isolation, audit integrity, event replay and operational recovery on a clean checkout.
4. Keep `INTERNAL_ONLY` until all release gates are independently accepted.

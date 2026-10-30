# KEY OS normalized candidate import — 2026-10-31

## Provenance
- Status: INTERNAL_ONLY
- Original source archive: `archive/audit-packages/KEY_OS_POSTGRES16_VERTICAL_SLICE_PREP_2026-10-26.zip`
- Original source archive SHA-256: `1bfa83f56df22e3a88212ee39cfd5b9496a520590c94234e3b1e9dbadedd0dbc`
- Original archive Git blob: `c24b953bbc8c392d728ba245eef530bf668fdab4`
- Reviewed acceptance patch (historical bootstrap): `archive/ci-bootstrap/patches/event-core-postgres-acceptance.patch`, Git blob `f135535a4c1466ea490c5c743c9a7d045b5ac055`
- Normalized archive SHA-256: `bb143bc686bb1726f29c56d681d67708a9fdd0712c82af142b1badb69b759fc9`
- Direct dependency pins: TypeScript `5.6.3`; pg `8.16.3`
- npm lockfile checksums: `releases/internal/KEY_OS_CANDIDATE_POSTGRES16_LOCKFILES_2026-10-31.sha256`
- Voice proxy bind guard: loopback-only when `VOICE_TRUST_PROXY_AUTH=true`
- Archive packaging: sorted file paths, fixed 1980-01-01 timestamps, `zip -D -X`; same-run byte reproducibility check passed
- Refresh acceptance run: [GitHub Actions run #3](https://github.com/nivsuvorov-wq/Agency/actions/runs/41146804586)
- Committed-source acceptance after hardening: [run #21](https://github.com/nivsuvorov-wq/Agency/actions/runs/41147133107)
- Source content baseline before refresh: `4440bb0d5358a16874816714e4f1eed3a3b2dc3b`

## Materialized files
- Candidate source tree: `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/`
- Reproducible internal archive: `releases/internal/KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED_2026-10-31.zip`
- SHA-256 sidecar: `releases/internal/KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED_2026-10-31.sha256`
- Dependency lockfile checksum manifest: `releases/internal/KEY_OS_CANDIDATE_POSTGRES16_LOCKFILES_2026-10-31.sha256`

## Acceptance scope
Local Admin unit/contract tests, Event Core regression tests and build, Local Admin PostgreSQL 16 migration/repository acceptance, and Event Core PostgreSQL 16 acceptance run against disposable databases with synthetic fixtures. The candidate source is tested directly; no patch overlay is used.

## Safety boundary
No production database, credentials, real client PII, deployment, or production migration is used or authorized. Status remains INTERNAL_ONLY.

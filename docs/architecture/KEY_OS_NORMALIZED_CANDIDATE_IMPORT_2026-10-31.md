# KEY OS normalized candidate import — 2026-10-31

## Provenance
- Status: INTERNAL_ONLY
- Original source archive: KEY_OS_POSTGRES16_VERTICAL_SLICE_PREP_2026-10-26 (1).zip
- Original source archive SHA-256: 1bfa83f56df22e3a88212ee39cfd5b9496a520590c94234e3b1e9dbadedd0dbc
- Original archive Git blob: c24b953bbc8c392d728ba245eef530bf668fdab4
- Reviewed acceptance patch Git blob: f135535a4c1466ea490c5c743c9a7d045b5ac055
- Normalized archive SHA-256: aae9944b63fe318a8b2714e8cf1e4b96fb8d27a98e31a991166a5cbe72e857d4
- Direct dependency pins: TypeScript 5.6.3; pg 8.16.3
- npm lockfile checksums: releases/internal/KEY_OS_CANDIDATE_POSTGRES16_LOCKFILES_2026-10-31.sha256
- Voice proxy bind guard: loopback-only when VOICE_TRUST_PROXY_AUTH=true
- GitHub Actions run: 41146615740 (run #2)
- Source commit before refresh: 480b832cbf700153816373157e59e67607adf362

## Materialized files
- Candidate source tree: candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/
- Reproducible internal archive: releases/internal/KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED_2026-10-31.zip
- SHA-256 sidecar: releases/internal/KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED_2026-10-31.sha256
- Dependency lockfile checksum manifest: releases/internal/KEY_OS_CANDIDATE_POSTGRES16_LOCKFILES_2026-10-31.sha256

## Acceptance scope
Local Admin unit/contract tests, Event Core regression tests and build, Local Admin PostgreSQL 16 migration/repository acceptance, and Event Core PostgreSQL 16 acceptance run against disposable databases with synthetic fixtures. The candidate source is tested directly; no patch overlay is used.

## Safety boundary
No production database, credentials, real client PII, deployment, or production migration is used or authorized. Status remains INTERNAL_ONLY.

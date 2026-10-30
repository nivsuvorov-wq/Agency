# KEY OS normalized candidate import — 2026-10-31

## Provenance
- Status: INTERNAL_ONLY
- Original source archive: KEY_OS_POSTGRES16_VERTICAL_SLICE_PREP_2026-10-26 (1).zip
- Original source archive SHA-256: 1bfa83f56df22e3a88212ee39cfd5b9496a520590c94234e3b1e9dbadedd0dbc
- Original archive Git blob: c24b953bbc8c392d728ba245eef530bf668fdab4
- Reviewed acceptance patch Git blob: f135535a4c1466ea490c5c743c9a7d045b5ac055
- Normalized archive SHA-256: e5603d21c3fbf76d75b0b5c5439e7811c92186ff98b03de96e51c67eb1f0e09a
- GitHub Actions run: 41144485800 (run #3)
- Source import commit before this workflow: a8ccee05f7a382d404f4ea8201deaf0c23cbbc87

## Materialized files
- Candidate source tree: candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/
- Reproducible internal archive: releases/internal/KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED_2026-10-31.zip
- SHA-256 sidecar: releases/internal/KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED_2026-10-31.sha256

## Acceptance scope
The workflow runs Local Admin unit/contract tests, Event Core regression tests and build, then both guarded PostgreSQL 16 acceptance suites against disposable databases with synthetic fixtures. The patch corrections are applied to the extracted source before tests and before the source tree/archive are committed.

## Safety boundary
This import does not approve production use. No production database, credentials, real client PII, deployment, or production migration is used or authorized. Status remains INTERNAL_ONLY.

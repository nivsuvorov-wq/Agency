# KEY OS relational-integrity candidate import — 2026-10-31

## Status
- Release status: INTERNAL_ONLY
- Branch: `fix/event-core-relational-integrity-2026-10-31`
- Source baseline: existing candidate tree plus Event Core migration 009, identifier-only preflight and PostgreSQL acceptance cases
- Previous normalized archive remains unchanged: `KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED_2026-10-31.zip`
- New versioned archive: `releases/internal/KEY_OS_CANDIDATE_RELATIONAL_INTEGRITY_2026-10-31.zip`
- New archive SHA-256: `61e3bb1cf7ec91be525f89370e9c4054c93dff3f8d138bc9ebcfc4c3d4f9d88c`
- Checksum manifest: `releases/internal/KEY_OS_CANDIDATE_RELATIONAL_INTEGRITY_2026-10-31.sha256`
- Lockfile checksums unchanged; no dependency pins changed

## Included changes
- `sql/009_relational_integrity_preflight.sql`: read-only mismatch report containing issue codes and UUID identifiers only; no contact PII.
- `sql/009_relational_integrity_constraints.sql`: fail-closed, transaction-wrapped composite foreign keys for interaction→lead/contact and task→lead/contact and task→interaction/contact.
- PostgreSQL acceptance tests for direct-SQL rejection of cross-contact relationships, identifier-only preflight, migration rollback, safe lead deletion, and interaction deletion restriction.
- The migration intentionally does not decide whether task.lead_id must equal interaction.lead_id. That domain rule remains OPEN.

## Verification
- Temporary branch-scoped archive generation succeeded and created a new versioned artifact; the prior archive was not overwritten.
- [Committed-source root CI run #57 — SUCCESS, 3/3 jobs](https://github.com/nivsuvorov-wq/Agency/actions/runs/41180474993): source/archive parity, reproducible ZIP, unit/build, Event Core PostgreSQL 16 acceptance (including migration 009 negative tests), and Local Admin PostgreSQL 16 acceptance.
- No production database, credentials, client PII, production migration or deployment used.

## Limitations
- This does not select Event Core as the canonical backend.
- It does not add tenant scope, trusted sessions, HTTP route wiring, production DB role separation, or a full authorization policy.
- No production use is authorized.

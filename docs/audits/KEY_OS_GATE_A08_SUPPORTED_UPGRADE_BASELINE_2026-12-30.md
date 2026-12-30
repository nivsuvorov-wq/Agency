# Gate A-08 — supported pre-current Event Core schema baseline

**Status: BASELINE IDENTIFIED / ACCEPTANCE PENDING.** This record defines one narrow, repository-supported upgrade boundary for Gate A-08. It does not claim that any shared, staging or production database has this schema, and it does not authorize applying migrations to such a database.

## 1. Exact pre-current baseline

- The supported pre-current schema state for this acceptance is the Event Core active migration manifest at commit `7d549894a68468ba19db8590fb39f6f749b3f136`, the merge base of PR #468.
- At that commit, `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/migrations.manifest.json` had Git blob `bb8332d687c7b3e2a1844af78468cf6ecd016efa` and contained the complete ordered sequence **001–032**.
- PR #468 merged as `43c9058098738beec40dc5cc8ab4f54115eda039`. Comparing the PR merge commit with its base shows the schema change was exactly: add `033_minimized_security_audit_events.sql` and append it to the manifest. No migration SQL from 001–032 changed in that PR.
- The current active manifest is the contiguous sequence **001–033**. Therefore the bounded upgrade under test is **the complete previous 001–032 schema → migration 033**, not an inferred arbitrary legacy database version.

## 2. Why this is a supported fixture

The baseline is not a hand-written schema or a guessed migration ledger. It is the exact prior main-branch migration manifest, identified by commit and blob, and its migration SQL is the same ordered 001–032 chain retained by current main.

The existing legacy fixture in `tests/postgres-acceptance.mjs` that creates only a minimal `key_contacts` table for migration 002 remains a separate narrow forward-migration test. It is not the Gate A-08 baseline and must not be described as a full upgrade path.

## 3. Disposable PostgreSQL 16 acceptance

The guarded `npm run test:migrations:postgres` harness is extended to:

1. Verify the isolated disposable `keyos_test` target, separate migration/runtime roles and non-owner runtime privileges using the existing safety guards.
2. Reconstruct the exact pre-current state by applying the immutable 001–032 sequence from an empty disposable database. It injects a deliberate failure into a temporary copy of migration 033, so the canonical runner stops with 32 committed ledger rows and rolls back all migration-033 DDL.
3. Insert one synthetic contact row into the 001–032 schema before the upgrade.
4. Apply the unmodified current migration 033 with the canonical runner.
5. Verify the complete ordered 001–033 ledger, migration-033 audit function/ACL contract, existing runtime least-privilege checks, and exact preservation of the synthetic pre-upgrade row including its `created_at` timestamp.
6. Verify a second runner invocation is idempotent and existing checksum/history refusal probes still work.

The harness's pre-current state is reconstructed from the pinned prior manifest rather than restored from a production backup. It proves this specific manifest-to-manifest upgrade path only. It does not prove that any unknown or manually modified database can be adopted.

## 4. Acceptance boundary

- **Pending:** exact-head and post-merge guarded PostgreSQL 16 workflow evidence for the updated harness.
- A-08 must remain BLOCKED until both runs complete successfully and the structured reports confirm the intended stage.
- A successful result accepts only the 001–032 → 001–033 upgrade path in a disposable PostgreSQL 16 environment.
- No shared/live/staging database is inspected or changed. No target migration ledger is inferred from source files. No provider, deployment, paid infrastructure or external side effect is authorized.
- Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

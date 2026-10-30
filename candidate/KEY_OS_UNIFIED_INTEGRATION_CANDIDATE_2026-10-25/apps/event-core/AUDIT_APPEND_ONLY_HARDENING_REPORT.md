# KEY OS V46.8 — Append-only audit ledger hardening

Date: 2026-10-21  
Status: INTERNAL_ONLY / candidate-only; not a production approval.

## Change

Added `server/sql/006_audit_append_only.sql`, applied after `005_crm_audit_events.sql`. It creates a trigger function that raises SQLSTATE `55000` and triggers that reject `UPDATE`, `DELETE`, and `TRUNCATE` on `key_audit_events`. The migration is idempotent for the function and trigger names within the target schema.

Added a PostgreSQL acceptance assertion that attempts all three mutation types and verifies the existing audit row is preserved. Added a static schema test for the migration contract. Updated migration-order and authorization-register documentation.

## Verification performed

- `cd server && npm test`: PASS, 50/50 tests (run after adding migration/static contract test and with serial test concurrency).
- `npm run build`: PASS; component and release integrity PASS. Release artifact SHA-256: `32b1567e8da1e4f3a28f21c10c8ad976dbe596c6490569fc2fd8f9ee61df2802`.
- Full root `npm test`: not confirmed. Multiple attempts timed out in different portions of the pre-existing chained root script; the last observed attempt stalled before reaching the server test command. Individual scripts and the server test suite can pass, but root-suite stability remains an open issue. `--test-concurrency=1` was added to the root and server test commands as a stability experiment, not proof of resolution.
- PostgreSQL acceptance: NOT RUN. Docker/Podman/PostgreSQL CLI tools are unavailable in this environment. The new migration and trigger behavior are therefore not validated against a live PostgreSQL server yet.
- No production or external database was contacted.

## Security limits

The triggers protect against ordinary SQL `UPDATE`, `DELETE`, and `TRUNCATE` operations. A database owner/superuser can alter/disable triggers or modify schema objects. Production still needs a least-privilege application role, controlled migration-owner credentials, audit monitoring, retention/deletion rules, backup coverage, and restore tests. Do not describe this as absolutely immutable storage.

## Acceptance criteria for next gate

1. Run `001`, `003`, `004` after preflight, `005`, and `006` on a disposable PostgreSQL 16 database.
2. Confirm successful audit append and rejection of update/delete/truncate with SQLSTATE `55000`.
3. Confirm task status rolls back if audit insertion fails.
4. Confirm application role grants do not permit audit row mutation and cannot disable triggers.
5. Re-run the complete root suite to a clean exit code 0 and diagnose the intermittent timeout if it recurs.

## Release decision

Keep `INTERNAL_ONLY`. CRM routes remain unmounted; real host session integration, approved task/contact policies, CSRF/Origin enforcement, PostgreSQL acceptance, role grants, privacy review, and backup/recovery checks remain release blockers. V45.9 rollback baseline remains untouched.

# KEY OS — migration history and authentication preflight

**Status:** `INTERNAL_ONLY / DESIGN + STATIC TESTS`; not production-approved.

## Migration checksums

The internal migration runner stores a SHA-256 checksum of each SQL file in `key_os_schema_migrations.checksum_sha256` in the same transaction as the schema change and history row. On subsequent runs it verifies the checked-in SQL against the recorded checksum before skipping the migration.

- A checksum mismatch is a hard failure. Do not edit a migration that has been applied; add a new numbered migration.
- A legacy history row with a NULL checksum is a hard failure. The runner intentionally does not calculate a checksum from today's file and pretend it represents the SQL that was historically applied.
- For a disposable test database, the simplest safe recovery is to recreate the database and run the current draft migrations from an empty state.
- For any non-disposable database, stop and perform a separately reviewed schema/history reconciliation. This runner is not approved for production or shared environments.

## Authentication migration preflight

Migration 002 now checks whether any `users.status = 'active'` row lacks `password_hash` before adding the active-user constraint. If such rows exist, the migration fails with a count and an actionable hint. It does not silently deactivate accounts and does not write placeholder hashes.

The required operational sequence is not yet implemented: an approved account enrollment/password-reset flow must provision credentials before this migration is attempted on a non-empty schema. Do not manually write passwords or fabricate hashes to bypass the preflight.

## Verification boundary

Static tests verify the runner's fail-closed contract and migration SQL structure. They do not prove that PostgreSQL executes these migrations successfully. The live acceptance suite must test fresh install, repeat execution, changed-file detection, legacy NULL-checksum refusal, and active-user preflight against a disposable PostgreSQL 16 database.

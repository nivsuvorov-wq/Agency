# KEY OS — PostgreSQL credentials/session schema checkpoint

**Status:** `SCHEMA_DRAFT / INTERNAL_ONLY`  
**Branch:** isolated diagnostic copy `KEY_OS_AUTH_SCHEMA_2026-10-23`  
**Production connection:** none. HTTP runtime unchanged.

## Implemented in this checkpoint

- Added additive migration `002_auth_credentials_sessions_draft.sql`; migration 001 is unchanged.
- Added `users.password_hash` and `users.password_changed_at`.
- Added DB constraint requiring a non-null password hash for active users and a bounded non-empty hash string when present.
- Added `auth_sessions` with user FK, unique SHA-256 token digest, session-bound CSRF digest, idle/absolute expiration, revocation metadata, integrity constraints and indexes.
- Added static migration contract tests and updated the opt-in PostgreSQL integration fixtures to satisfy the new active-account schema constraint using an explicitly test-only placeholder hash.
- Updated authentication architecture and acceptance checklist.

## Verification

- Static source-contract tests are included; they validate the intended SQL shape, not PostgreSQL behavior.
- Real migration acceptance remains blocked until a disposable PostgreSQL endpoint is available. `psql`, Docker and Podman are not available in this execution environment.
- No login/logout/session service, password-hashing service, HTTP middleware, CSRF handling, or production wiring was added.

## Security and release gates

- Do not run this migration against production.
- Do not interpret the placeholder test hash as a valid credential hash.
- Before runtime integration, implement approved password hashing, opaque token generation/digesting, session lifecycle/revocation, trusted AuthContext, CSRF protection, rate limiting, and HTTP fail-closed behavior.
- `INTERNAL_ONLY` remains mandatory until real PostgreSQL tests, HTTP/browser security tests, review, and an explicit owner release decision.

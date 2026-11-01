# Employee authentication implementation status — 2026-11-01

**Status:** INTERNAL_ONLY / NOT PRODUCTION APPROVED. Event Core remains the sole canonical backend; Local Admin is client-only.

## Owner-approved model

- Native employee accounts; immutable assigned username is the login identity; work email is optional metadata.
- Administrator provisions an account; employee sets their own password through one-time activation. No public self-registration, shared accounts or default passwords.
- Argon2id is the selected algorithm; concrete parameters must be benchmarked on deployment hardware.
- Managers/admins require MFA before real CRM data; agent MFA is deferred in the first slice.
- Deactivation revokes all sessions.
- Principal is `server-session`; cookie is `__Host-key_os_session` with Secure, HttpOnly, Path=/, SameSite=Lax and no Domain. Mutations require exact Origin, session-bound CSRF and JSON content-type validation.

## Merged implementation

**PR #124 — session persistence**
- Migration 013 and `src/auth-session-store.mjs` add hash-only opaque sessions and CSRF tokens.
- Idle and absolute expiry are required configuration; no default values are selected.
- Issue, resolve, CSRF lookup, rotate, logout and policy-gated revoke-all commands write security events to the shared audit ledger.

**PR #125 — employee credentials**
- Migration 014 and `src/employee-credential-repository.mjs` add immutable usernames, optional email, admin-provisioned accounts and one-time activation/reset tokens.
- Only token hashes are stored. Employees set their own credentials; password reset and offboarding revoke sessions.
- Hashing and password policy are injected and mandatory; only Argon2id PHC-formatted hashes are accepted.

Current main merge commit: `6e1fc43697a61374532ff393b6dfcf9f80afd1d0`.

## Verification limits

PR #125 passed 12/12 CI jobs across Node 22.23.4, 24 and 26, including PostgreSQL 16 acceptance and the compatibility audit.

The PostgreSQL tests use a test hasher that returns a PHC-shaped string. They do not verify a real Argon2 implementation, password verification, or deployment-hardware parameters. The Argon2 package is not yet selected or wired.

## Remaining blockers

1. Select/pin a maintained Argon2id Node package and benchmark parameters on the actual deployment host.
2. Resolve the password length conflict: the earlier 12-character recommendation versus the later 15-character recommendation for agents without MFA. The correction is not owner-approved.
3. Implement login/password verification, abuse controls and operational rate limits.
4. Implement TOTP MFA and recovery for managers/admins.
5. Select a secure activation/reset delivery mechanism; no email provider, outbox or UI exists.
6. Set numeric session lifetimes and actual Origin/TLS/proxy deployment values.
7. Compose session resolution, CSRF/Origin and named D-05 policies into the active Event Core server; test protected routes through real HTTP.

No CRM/Finance routes are mounted. Migrations 013/014 are not production-applied. No real employee passwords, client PII, bank data or production secrets were used. Managers/admins must not access real CRM data until MFA is implemented and enforced.

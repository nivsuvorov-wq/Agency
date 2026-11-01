# Employee authentication implementation status — 2026-11-01

**Status:** INTERNAL_ONLY / NOT PRODUCTION APPROVED. Event Core remains the sole canonical backend; Local Admin is client-only.

## Owner-approved model

- Native employee accounts; immutable assigned username is the login identity; work email is optional metadata.
- Administrator provisions an account; employee sets their own password through one-time activation. No public self-registration, shared accounts or default passwords.
- Argon2id is the selected algorithm; concrete production parameters must be benchmarked on the target deployment runtime.
- Managers/admins require MFA before access to real CRM data; agent MFA is deferred in the first slice.
- Deactivation revokes all sessions.
- Principal is `server-session`; cookie is `__Host-key_os_session` with Secure, HttpOnly, Path=/, SameSite=Lax and no Domain. Browser mutations require exact Origin, session-bound CSRF and JSON content-type validation.
- Event Core owns credentials, session persistence, authentication and authorization. No external SSO/IdP is required for the first slice.

## Merged implementation

**PR #124 — session persistence**
- Migration 013 and `src/auth-session-store.mjs` add hash-only opaque sessions and CSRF tokens.
- Idle and absolute expiry are required configuration; numeric values remain unapproved.
- Issue, resolve, CSRF lookup, rotate, logout and policy-gated revoke-all commands write security events to the shared audit ledger.

**PR #125 — employee credentials**
- Migration 014 and `src/employee-credential-repository.mjs` add immutable usernames, optional email, admin-provisioned accounts and one-time activation/reset tokens.
- Only token hashes are stored. Employees set their own credentials; password reset and offboarding revoke sessions.
- Hashing and password policy are injected and mandatory; only Argon2id PHC hashes are accepted.

## Draft implementation

**PR #131 — consolidated authentication slice (includes the former PR #130 login service)**
- Adds canonical read-only credential lookup and service-layer composition of credential verification, a mandatory shared rate limiter and Event Core session issuance.
- Unknown/inactive/unactivated accounts receive dummy-hash verification and generic credential failure.
- Dependency outages and malformed stored PHC hashes fail closed; raw session token is delivered only through the secure cookie, not JSON.
- Manager/admin credentials cannot receive a full session until an MFA flow exists.
- CI run #410 passed all 12 jobs across Node 22.23.4, 24 and 26, including PostgreSQL 16 acceptance.

**PR #131 — Argon2id, login service and security boundaries**
- Pins `argon2@0.45.1`, commits the npm-generated lockfile, and adds an explicit-parameter Argon2id PHC v=19 adapter plus per-process random dummy-hash generation.
- Native hash/verify tests passed on Ubuntu 22.04 with Node 22.23.4, 24 and 26.
- Migration 015 accepts both historical `m,t,p` and node-argon2's emitted `m,p,t` PHC parameter order without rewriting migration 014.
- Migration 016 and `createPostgresLoginRateLimiter()` add atomic, shared PostgreSQL fixed-window throttling across HMAC-keyed username, trusted-client and username/client buckets. Raw usernames and client addresses are not stored. Thresholds, HMAC secret and cleanup schedule remain required configuration and are not set.
- `createSessionMutationVerifier()` enforces exact HTTPS Origin allowlist, JSON content type and session-bound CSRF with constant-time hash comparison.
- `createEmployeeLoginHttpHandler()` provides a framework-neutral POST login handler with Origin, JSON, body-size and trusted-client-key contracts. It is not mounted by active `server.mjs`.
- `createEmployeeLoginRuntime()` now composes the Argon2id adapter, canonical credential reader, PostgreSQL rate limiter, canonical session store, trusted principal resolver, Origin/CSRF verifier and login handler over one exact PostgreSQL pool. All operational parameters remain mandatory; it does not start a server or mount routes.
- `http-server.mjs` now has an explicit `employeeLoginHandler` injection seam with a required bounded login-body limit and server-generated request ID. The active `server.mjs` does not inject it, so the live candidate still returns 404 for `/api/auth/login`.
- Runtime composition tests verify that nested policy objects cannot replace the canonical pool, session/principal resolution and CSRF checks use that pool, and hostile-Origin login requests are rejected.
- Consolidated CI run #429 passed all 15 jobs across Node 22.23.4 / 24 / 26, including PostgreSQL 16 acceptance, actual Node HTTP tests and native Argon2id/runtime acceptance. Compatibility audit #84 passed.

## Remaining blockers before route mounting

1. **MFA:** implement manager/admin TOTP enrollment, challenge, recovery codes, secure secret-at-rest protection and enforcement. No full manager/admin session is issued by the current login service.
2. **Password policy:** reconcile the earlier 12-character recommendation with the later 15-character agent recommendation; enforce maximum length and common/compromised-password rejection using an approved source.
3. **Argon2 production parameters:** benchmark memory cost, time cost and parallelism on the actual Railway image/architecture; current native acceptance values are low-cost test-only parameters.
4. **Rate-limit policy:** approve window, attempts and block duration; provision/rotate the HMAC secret; define trusted client-key derivation and a scheduled cleanup owner.
5. **Session policy:** approve numeric idle and absolute expiry values, rotation/revocation behavior and recovery.
6. **Origin/TLS/proxy:** supply exact allowed production HTTPS origins and document the real TLS termination/proxy path. Never trust untrusted forwarding or identity headers.
7. **Activation/reset delivery:** select a secure one-time token delivery mechanism and UI; no provider or outbox is configured.
8. **Runtime composition:** `createEmployeeLoginRuntime()` now composes Argon2, credential lookup, PostgreSQL rate limiter, session store, principal resolver, login handler and mutation verifier over one pool, but is not mounted in the server. Remaining work is approved configuration and D-05 action/resource policy composition.
9. **HTTP acceptance:** test the actual Node HTTP server with synthetic employees and disposable PostgreSQL for positive/negative login, MFA, session, Origin, CSRF, action and resource authorization. Prove rejected requests cause zero domain/audit writes.
10. **Operations:** add rate-limit cleanup scheduling, monitoring, secret recovery/rotation, backup/restore and rollback evidence.

## Verification limits

- PR #131 remains Draft; it consolidates the previously separate PR #130 login service. PR #130 has been closed as superseded after the consolidated CI passed.
- The active Event Core `server.mjs` has not been changed to mount login or protected CRM/Finance routes.
- No numeric production Argon2 parameters, rate-limit thresholds, HMAC secrets, allowed origins or session lifetimes are configured.
- Railway has not been deployed or load-tested. Ubuntu 22.04 CI proves native addon compatibility on that runner, not Railway image/libc compatibility or production latency.
- Migrations 013–016 are not production-applied.
- No real employee passwords, client PII, bank data or production secrets were used.

**Release disposition:** no login, activation, CRM or Finance routes are exposed. KEY OS remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

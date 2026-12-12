# Employee authentication implementation status — 2026-11-01

**Status:** INTERNAL_ONLY / NOT PRODUCTION APPROVED. Event Core remains the sole canonical backend; Local Admin is client-only.

## Owner-approved model

- Native employee accounts; immutable assigned username is the login identity; work email is optional metadata.
- Administrator provisions an account; employee sets their own password through one-time activation. No public self-registration, shared accounts or default passwords.
- Argon2id is the selected algorithm; concrete production parameters must be benchmarked on the target deployment runtime.
- MFA is deferred for all roles in the first slice; successful password authentication issues the normal server-side session.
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
- Manager/admin credentials now receive a normal password-authenticated session under the owner-approved first-slice policy; MFA is deferred.
- CI run #410 passed all 12 jobs across Node 22.23.4, 24 and 26, including PostgreSQL 16 acceptance.

**PR #131 — Argon2id, login service and security boundaries**
- Pins `argon2@0.45.1`, commits the npm-generated lockfile, and adds an explicit-parameter Argon2id PHC v=19 adapter plus per-process random dummy-hash generation.
- Native hash/verify tests passed on Ubuntu 22.04 with Node 22.23.4, 24 and 26.
- Migration 015 accepts both historical `m,t,p` and node-argon2's emitted `m,p,t` PHC parameter order without rewriting migration 014.
- Migration 016 and `createPostgresLoginRateLimiter()` add atomic, shared PostgreSQL fixed-window throttling across HMAC-keyed username, trusted-client and username/client buckets. Raw usernames and client addresses are not stored. Thresholds, HMAC secret and cleanup schedule remain required configuration and are not set.
- `createSessionMutationVerifier()` enforces exact HTTPS Origin allowlist, JSON content type and session-bound CSRF with constant-time hash comparison.
- `createEmployeeLoginHttpHandler()` provides a framework-neutral POST login handler with Origin, JSON, body-size and trusted-client-key contracts. It is mounted by the active `server.mjs` only when `KEY_OS_AUTH_ENABLED=true` and the complete validated environment configuration is supplied.
- `createEmployeeLoginRuntime()` now composes the Argon2id adapter, canonical credential reader, PostgreSQL rate limiter, canonical session store, trusted principal resolver, Origin/CSRF verifier and login handler over one exact PostgreSQL pool. All operational parameters remain mandatory; the factory itself does not start a server or mount routes. The active server now composes it conditionally.
- `http-server.mjs` now has an explicit `employeeLoginHandler` injection seam with a required bounded login-body limit and server-generated request ID. The active `server.mjs` now injects the login handler only after explicit auth opt-in and complete configuration; otherwise `/api/auth/login` remains 404.

**Conditional server composition added on 2026-12-12**
- `src/employee-auth-config.mjs` reads `KEY_OS_AUTH_ENABLED`; unset/`false` keeps auth and CRM unmounted. Any other value except `true` is rejected.
- When enabled, all values are required with no silent defaults: `ARGON2_MEMORY_COST_KIB`, `ARGON2_TIME_COST`, `ARGON2_PARALLELISM`, `ARGON2_HASH_LENGTH`, `ARGON2_SALT_LENGTH`, `LOGIN_RATE_LIMIT_HMAC_SECRET`, `LOGIN_RATE_LIMIT_WINDOW_SECONDS`, `LOGIN_RATE_LIMIT_MAX_ATTEMPTS`, `LOGIN_RATE_LIMIT_BLOCK_SECONDS`, `LOGIN_RATE_LIMIT_RETENTION_SECONDS`, `LOGIN_RATE_LIMIT_PRUNE_BATCH_SIZE`, `AUTH_SESSION_IDLE_TIMEOUT_SECONDS`, `AUTH_SESSION_ABSOLUTE_LIFETIME_SECONDS`, `AUTH_ALLOWED_ORIGINS`, and `AUTH_LOGIN_MAX_BODY_BYTES`.
- Origin values must be exact HTTPS origins (no path/query); the HMAC secret must contain at least 32 UTF-8 bytes; rate-limit retention must exceed window plus block; idle session expiry cannot exceed absolute expiry.
- Trusted client identity is derived only from Node's socket `remoteAddress`; no `X-Forwarded-For` or other request header is trusted. Behind a reverse proxy this intentionally identifies the proxy peer unless a separately reviewed trusted-proxy resolver is introduced.
- `server.mjs` conditionally creates the login runtime and first-slice CRM runtime over the same canonical PostgreSQL pool, then injects login, logout and CRM handlers into `createKeyHttpServer`. MFA is not mounted or allowlisted by the Local Admin BFF; its MFA routes are deliberately rejected while deferred. The config unit test passed locally (4/4) against the exact committed source/test blob SHAs; `node --check` also passed for the exact config and server source blobs. The server-wiring assertions and broader Event Core test suites remain authored but not run.
- This is source-level route composition, not authorization or production acceptance. Keep `KEY_OS_AUTH_ENABLED` unset/false until the remaining gates below are closed.
- Runtime composition tests verify that nested policy objects cannot replace the canonical pool, session/principal resolution and CSRF checks use that pool, and hostile-Origin login requests are rejected.
- `createFirstSliceActionAuthorizer()` snapshots the owner-approved D-05 named capability map and denies unknown roles/actions. It is a role-capability check only; SQL repositories still enforce record ownership and transition invariants.
- `createFirstSliceCrmRuntime()` composes agent/manager lead reads, agent scoped task/contact reads, and agent-assignee task completion/cancellation over the same canonical pool and auth runtime. The task status path requires Origin/CSRF, named D-05 action authorization, assignee-only SQL under row lock, the approved `open -> completed|cancelled` graph, shared task-version increment and atomic audit write.
- Actual Node HTTP acceptance exercises the composed CRM handler: agent task completion commits task + audit; manager task status and failed CSRF are denied before domain writes. Manager task/contact access remains denied.
- The CRM factory is now injected by active `server.mjs` only alongside the opt-in employee-auth runtime. With auth disabled (the default), all CRM routes continue to return 404.
- `lead-assignment-repository.mjs` + migration `017_lead_assignment.sql` now implement manager initial assignment/reassignment, exact open-task handoff map, monotonic lead/task versions, append-only histories, audit, idempotency receipts and scoped handoff preview. `createLeadAssignmentRuntime()` derives the principal from the trusted auth runtime and delegates `lead.assign` / `lead.reassign` to the named D-05 policy. Repository entrypoints require an active `manager` principal with `authMethod='server-session'` and a 64-character SHA-256 session hash; missing or weaker principals fail before database access.
- Assignment and preview remain contained at the HTTP/BFF boundary. The runtime task-recipient policy currently allows active agents only; manager selection per open task is the owner-approved rule from Issue #48. The handoff-preview field allowlist and explicit route exposure remain release-gated. Managers and admins receive normal password-authenticated sessions under the owner-approved first-slice policy.
- Consolidated CI run #439 passed all 15 jobs across Node 22.23.4 / 24 / 26, including PostgreSQL 16, actual Node HTTP CRM tests and native Argon2id/runtime acceptance. Compatibility audit #90 passed.

## Deferred MFA cryptographic primitive (not wired)

- Added `src/totp.mjs` implementing RFC 6238 generation and verification with explicit algorithm, digit count, period and accepted clock window. Tests cover RFC SHA-1/SHA-256/SHA-512 vectors, malformed codes and parameter bounds.
- Verification returns the matched time counter so a future server-side MFA service can atomically reject replay. The primitive itself does not persist counters and therefore does not provide replay protection.
- No enrollment/challenge routes, secret encoding, encryption-at-rest/key rotation, recovery codes, MFA state schema, rate limiting or manager/admin enforcement flow are implemented by this primitive. It is not imported by the login runtime; MFA is deferred and does not gate password-authenticated sessions.

## Deferred MFA persistence candidate (not wired or production-applied)

- Added migration `018_employee_mfa_state.sql`: one employee row, explicit `pending -> enabled` lifecycle, encrypted AES-256-GCM envelope only, enrollment expiry, monotonically increasing accepted TOTP counter, versioned writes, self-attribution and append-only audit events. Enabled state cannot be silently disabled, deleted, have its secret replaced, or accept a non-increasing counter.
- Added `employee-mfa-repository.mjs`: self-enrollment only, injected key provider and authorization policies, encrypted secret persistence, enrollment confirmation, protected secret-envelope read for the same employee, and atomic compare-and-set TOTP counter consumption. The repository does not generate or verify a TOTP code itself; caller must decrypt, verify with `verifyTotp()`, then consume the returned counter. A replay race is resolved by the SQL predicate `last_accepted_counter < matchedCounter`.
- Added unit tests for self-enrollment, policy denial, envelope-only storage, enablement, secret access scope and replay rejection. Added PostgreSQL acceptance assertions for migration constraints, encrypted storage, counter monotonicity and audit.
- This is still a storage/cryptographic primitive only. No enrollment/challenge HTTP routes, recovery codes, MFA reset/disable, enrollment-delivery UX, or challenge-specific abuse controls exist. These are deliberately deferred and are not part of the first-slice login contract.
- Migration 018 has not been applied to a production or user database. No real secrets or accounts were used.

## Remaining blockers before enabling the opt-in runtime for agency use

1. **Password policy operations:** the 12-Unicode-code-point minimum is implemented. Complete the common/compromised-password checker selection and enforce the approved maximum length without truncation.
2. **Argon2 production parameters:** benchmark memory cost, time cost and parallelism on the actual Railway image/architecture; current native acceptance values are low-cost test-only parameters.
4. **Rate-limit policy:** approve window, attempts and block duration; provision/rotate the HMAC secret; define trusted client-key derivation and a scheduled cleanup owner.
5. **Session policy:** approve numeric idle and absolute expiry values, rotation/revocation behavior and recovery.
6. **Origin/TLS/proxy:** supply exact allowed production HTTPS origins and document the real TLS termination/proxy path. Never trust untrusted forwarding or identity headers.
7. **Activation/reset delivery:** select a secure one-time token delivery mechanism and UI; no provider or outbox is configured.
8. **Runtime composition and release scope:** active `server.mjs` now conditionally composes employee auth and first-slice CRM over the canonical pool when `KEY_OS_AUTH_ENABLED=true`; configuration is fail-closed and all security parameters are explicit. Default remains disabled. Remaining work includes activation/reset delivery, production parameter approval/benchmarking, handoff-preview field approval, protected manager route exposure and actual disposable-PostgreSQL HTTP acceptance.
9. **HTTP acceptance:** test the actual Node HTTP server with synthetic employees and disposable PostgreSQL for positive/negative login, session, Origin, CSRF, action and resource authorization. Prove rejected requests cause zero domain/audit writes.
10. **Operations:** add rate-limit cleanup scheduling, monitoring, secret recovery/rotation, backup/restore and rollback evidence.

## Verification limits

- PR #131 remains Draft; it consolidates employee login, first-slice CRM composition, and an isolated MFA persistence candidate. The earlier CI run #439 (before the MFA additions) passed 15/15 jobs; subsequent runs have failed at job setup with `steps: null` / `logs_url: null`, including retry. The current head's full test result is not yet verified. PR #130 was closed as superseded after the earlier consolidated CI passed.
- The active Event Core `server.mjs` now contains conditional login/CRM composition. It remains disabled unless `KEY_OS_AUTH_ENABLED=true` and every required parameter is supplied; this source change is not runtime acceptance.
- No numeric production Argon2 parameters, rate-limit thresholds, HMAC secrets, allowed origins or session lifetimes are configured. MFA is deferred for all roles in the first slice; isolated MFA primitives/schema are not login prerequisites.
- Railway has not been deployed or load-tested. Ubuntu 22.04 CI proves native addon compatibility on that runner, not Railway image/libc compatibility or production latency.
- Migrations 013–016 are not production-applied.
- No real employee passwords, client PII, bank data or production secrets were used.

**Release disposition:** login and CRM routes are conditionally mountable but must remain disabled until configuration, migration, activation/reset delivery, route authorization and actual-server acceptance gates are closed. Activation routes are not implemented; Finance remains separately gated. KEY OS remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.


**Password-screening update — 2026-12-12**
- The local-only first-manager bootstrap no longer contains an unconditional checker placeholder. It now uses `createPwnedPasswordRangeChecker` through the existing 12-code-point password policy.
- The checker uses the Pwned Passwords k-anonymity range protocol: only the first five SHA-1 hex characters are sent; raw password/full digest stay local. Redirects, malformed/oversized responses and network/HTTP/timeout failures reject the password.
- Isolated checker tests passed 4/4; this is not full bootstrap, Argon2 or PostgreSQL acceptance. The external provider dependency needs owner review before production.
- This does not yet configure employee activation/reset delivery or admin-issued token routes; those remain release blockers.

**Public activation/reset handler update — 2026-12-12**
- Added framework-neutral `POST /api/auth/activate` and `POST /api/auth/password-reset` completion handlers over the existing one-time-token repository operations.
- Strict HTTPS Origin allowlist, JSON-only exact `{ token, password }` body, bounded body size, generic invalid/expired-link response, no-store/no-referrer/nosniff headers.
- A rate-limit dependency is mandatory and runs before token consumption. Six focused tests passed in an isolated Node test directory; this is not full repository or live-server acceptance.
- The handler is not mounted. A distributed rate limiter and owner-approved secure email delivery/recipient policy are still missing. Token-issuance endpoints and end-to-end account activation/reset are therefore not yet available.


**Manager-issued credential links — 2026-12-12**
- Added manager/admin-only activation and password-reset link issuance handler. It resolves the trusted principal, checks session-bound CSRF/Origin integrity and named action permissions, and requires a host-supplied rate limiter.
- Added a vendor-neutral email delivery adapter with server-side recipient lookup. The one-time token is placed in the URL fragment and is never returned to the browser. If delivery fails, the exact issued token is revoked.
- Added optional Event Core HTTP dispatch for credential issue/completion handlers; active server composition still does not mount them.
- Focused tests were authored but not executed. No provider, provider credentials, distributed issuance rate limiter, frontend fragment handling, or end-to-end live route has been configured. Account activation/reset remains unavailable until those dependencies are integrated and verified.


**Password-only UI and BFF alignment — 2026-12-12**
- Removed TOTP enrollment/verification and MFA API calls from the existing auth UI. Login now follows direct password authentication.
- Added activation/reset form handling: token is read from the URL fragment, removed from browser history immediately, kept only in page memory, and posted in the JSON body.
- Local Admin BFF now allowlists activation/reset completion and manager/admin issuance. Issuance requires session cookie + CSRF; public completion does not require an existing session.
- Removed dormant MFA route dispatch from Event Core HTTP server. MFA remains deferred.
- These are source changes only. Browser acceptance and focused BFF tests have not run. Runtime still does not mount lifecycle handlers; provider, distributed issuance/completion rate limits and credential runtime composition remain outstanding.


**Credential completion runtime composition — 2026-12-12**
- Event Core now composes the credential repository over the canonical PostgreSQL pool when auth is explicitly enabled, using the same Argon2id parameters and the Pwned Passwords range checker.
- Repository authorization maps to the canonical action policy. Public activation/reset handlers are mounted only with auth opt-in and use the existing PostgreSQL limiter with token-hash subject + trusted socket peer.
- Added required `AUTH_CREDENTIAL_COMPLETION_MAX_BODY_BYTES` and `AUTH_CREDENTIAL_TOKEN_TTL_SECONDS` settings.
- Manager issuance is still not mounted because no email provider or delivery configuration has been selected; no end-to-end account activation/reset is yet available. Full tests and browser acceptance remain outstanding.


**Manager activation/reset issuance and UI — 2026-12-12**
- Event Core conditionally composes the manager credential issuance handler only when `AUTH_CREDENTIAL_MAIL_RELAY_URL`, `AUTH_CREDENTIAL_MAIL_RELAY_TOKEN`, and `AUTH_PUBLIC_APP_ORIGIN` are all configured. Partial configuration fails closed.
- Added a provider-neutral HTTPS mail relay adapter (bearer-authenticated JSON `{to, subject, text}`, redirect rejection, no-store, 8-second timeout). No provider/vendor has been selected or configured.
- The credential repository resolves the target employee email inside the issuance transaction; raw token is passed only to server-side delivery, while only its digest is stored. The link token is in the URL fragment. Delivery failure triggers token revocation attempt.
- Manager CRM now has an employee access panel for existing active agents, with activation/reset action chosen by `activated_at`. Both use the CSRF-protected BFF.
- Corrected the synthetic subject used by the shared PostgreSQL limiter: completion/issuance now pass its username format validation.
- Tests were added/updated but not executed. No real email, browser, live DB, migration, Actions or deploy acceptance. Real email remains blocked on owner-provided relay endpoint, secret and app origin.

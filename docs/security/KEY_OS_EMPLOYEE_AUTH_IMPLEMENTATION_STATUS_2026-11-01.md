# Employee authentication implementation status — 2026-11-01

**Current repository/product status (2026-12-30; current-main source and focused acceptance evidence reconciled through PR #474):** Repository visibility is PUBLIC; product status remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. The active Event Core composition mounts employee password login, first-login temporary-password change, admin-only agent provisioning/reissue, logout, protected CRM handlers, the admin-only agent directory and transactional employee deactivation. Local Admin restores sessions through the CSRF bootstrap cookie and authenticated `GET /api/crm/me`; the admin directory is available only in the authenticated admin panel. MFA remains explicitly deferred for every role. Repository-level activation/reset primitives exist, but activation/reset delivery routes remain unmounted. Self-deactivation and last-active-admin offboarding protections are implemented and covered by disposable PostgreSQL concurrency acceptance. Production configuration, recovery and release acceptance remain incomplete. Earlier implementation sections below are historical snapshots; the dated addenda at the end are authoritative for current source status.

**Historical status as of 2026-11-01:** INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Event Core remains the sole canonical backend; Local Admin is client-only.## Owner-approved model

- Native employee accounts; immutable assigned username is the login identity; work email is optional metadata.
- Administrator provisions an account; employee sets their own password through one-time activation. No public self-registration, shared accounts or default passwords.
- Argon2id is the selected algorithm; concrete production parameters must be benchmarked on the target deployment runtime.
- **Superseded by owner decision 2026-12-12:** MFA is deferred for every role in the first slice; a valid password may issue the normal session for agent, manager, admin and operations.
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
- `createFirstSliceActionAuthorizer()` snapshots the owner-approved D-05 named capability map and denies unknown roles/actions. It is a role-capability check only; SQL repositories still enforce record ownership and transition invariants.
- `createFirstSliceCrmRuntime()` composes agent/manager lead reads, agent scoped task/contact reads, and agent-assignee task completion/cancellation over the same canonical pool and auth runtime. The task status path requires Origin/CSRF, named D-05 action authorization, assignee-only SQL under row lock, the approved `open -> completed|cancelled` graph, shared task-version increment and atomic audit write.
- Actual Node HTTP acceptance exercises the composed CRM handler: agent task completion commits task + audit; manager task status and failed CSRF are denied before domain writes. Manager task/contact access remains denied.
- The CRM factory is an injection candidate only. Active `server.mjs` still does not inject `crmHandler`; all CRM routes continue to return 404 in the active runtime.
- `lead-assignment-repository.mjs` + migration `017_lead_assignment.sql` now implement manager initial assignment/reassignment, exact open-task handoff map, monotonic lead/task versions, append-only histories, audit, idempotency receipts and scoped handoff preview. `createLeadAssignmentRuntime()` derives the principal from the trusted auth runtime and delegates `lead.assign` / `lead.reassign` to the named D-05 policy. Repository entrypoints require an active `manager` principal with `authMethod='server-session'` and a 64-character SHA-256 session hash; missing or weaker principals fail before database access.
- Assignment and preview are not exposed through HTTP. The task-recipient policy is mandatory injected configuration; Issue #48 remains open, and no production recipient rule is selected. The handoff-preview field allowlist also remains a technical proposal awaiting owner review. Managers cannot yet obtain full login sessions because MFA is not implemented.
- Consolidated CI run #439 passed all 15 jobs across Node 22.23.4 / 24 / 26, including PostgreSQL 16, actual Node HTTP CRM tests and native Argon2id/runtime acceptance. Compatibility audit #90 passed.

## Isolated MFA cryptographic primitive (not wired)

- Added `src/totp.mjs` implementing RFC 6238 generation and verification with explicit algorithm, digit count, period and accepted clock window. Tests cover RFC SHA-1/SHA-256/SHA-512 vectors, malformed codes and parameter bounds.
- Verification returns the matched time counter so a future server-side MFA service can atomically reject replay. The primitive itself does not persist counters and therefore does not provide replay protection.
- No enrollment/challenge routes, secret encoding, encryption-at-rest/key rotation, recovery codes, MFA state schema, rate limiting or manager/admin enforcement flow are implemented by this primitive. It is not imported by the login runtime; managers/admins remain denied full sessions.

## MFA persistence candidate (not wired or production-applied)

- Added migration `018_employee_mfa_state.sql`: one employee row, explicit `pending -> enabled` lifecycle, encrypted AES-256-GCM envelope only, enrollment expiry, monotonically increasing accepted TOTP counter, versioned writes, self-attribution and append-only audit events. Enabled state cannot be silently disabled, deleted, have its secret replaced, or accept a non-increasing counter.
- Added `employee-mfa-repository.mjs`: self-enrollment only, injected key provider and authorization policies, encrypted secret persistence, enrollment confirmation, protected secret-envelope read for the same employee, and atomic compare-and-set TOTP counter consumption. The repository does not generate or verify a TOTP code itself; caller must decrypt, verify with `verifyTotp()`, then consume the returned counter. A replay race is resolved by the SQL predicate `last_accepted_counter < matchedCounter`.
- Added unit tests for self-enrollment, policy denial, envelope-only storage, enablement, secret access scope and replay rejection. Added PostgreSQL acceptance assertions for migration constraints, encrypted storage, counter monotonicity and audit.
- This is still a storage/cryptographic primitive only. No enrollment/challenge HTTP routes, login MFA challenge/session continuation, manager/admin full-session issuance, recovery codes, MFA reset/disable, enrollment-delivery UX, or challenge-specific abuse controls exist. Managers/admins continue to receive `additional_verification_required` and no full session.
- Migration 018 has not been applied to a production or user database. No real secrets or accounts were used.

## Remaining blockers before route mounting

1. **MFA:** complete recovery-code issuance/storage/one-time consumption and recovery policy; implement enrollment and challenge HTTP/session-continuation flows; connect `employee-mfa-repository` + `mfa-secret-envelope` + `totp` to login. Add challenge rate limiting and positive/negative PostgreSQL HTTP tests. No full manager/admin session is issued by the current login service.
2. **Password policy:** reconcile the earlier 12-character recommendation with the later 15-character agent recommendation; enforce maximum length and common/compromised-password rejection using an approved source.
3. **Argon2 production parameters:** benchmark memory cost, time cost and parallelism on the actual Railway image/architecture; current native acceptance values are low-cost test-only parameters.
4. **Rate-limit policy:** approve window, attempts and block duration; provision/rotate the HMAC secret; define trusted client-key derivation and a scheduled cleanup owner.
5. **Session policy:** approve numeric idle and absolute expiry values, rotation/revocation behavior and recovery.
6. **Origin/TLS/proxy:** supply exact allowed production HTTPS origins and document the real TLS termination/proxy path. Never trust untrusted forwarding or identity headers.
7. **Activation/reset delivery:** select a secure one-time token delivery mechanism and UI; no provider or outbox is configured.
8. **Runtime composition:** employee auth, first-slice CRM read/task-status handler and manager assignment repository are composed over the canonical pool. None is injected into active `server.mjs`. Remaining work includes MFA, activation/reset delivery, approved deployment parameters, recipient eligibility decision, handoff-preview field approval, protected manager HTTP routes and actual disposable-PostgreSQL HTTP acceptance.
9. **HTTP acceptance:** test the actual Node HTTP server with synthetic employees and disposable PostgreSQL for positive/negative login, MFA, session, Origin, CSRF, action and resource authorization. Prove rejected requests cause zero domain/audit writes.
10. **Operations:** add rate-limit cleanup scheduling, monitoring, secret recovery/rotation, backup/restore and rollback evidence.

## Verification limits

- PR #131 remains Draft; it consolidates employee login, first-slice CRM composition, and an isolated MFA persistence candidate. The earlier CI run #439 (before the MFA additions) passed 15/15 jobs; subsequent runs have failed at job setup with `steps: null` / `logs_url: null`, including retry. The current head's full test result is not yet verified. PR #130 was closed as superseded after the earlier consolidated CI passed.
- The active Event Core `server.mjs` has not been changed to mount login or protected CRM/Finance routes.
- No numeric production Argon2 parameters, rate-limit thresholds, HMAC secrets, allowed origins or session lifetimes are configured.
- Railway has not been deployed or load-tested. Ubuntu 22.04 CI proves native addon compatibility on that runner, not Railway image/libc compatibility or production latency.
- Migrations 013–016 are not production-applied.
- No real employee passwords, client PII, bank data or production secrets were used.

**Release disposition:** no login, activation, CRM or Finance routes are exposed. KEY OS remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.


## Superseding owner policy and implementation update — 2026-12-13

The 2026-12-12 owner decision supersedes earlier mandatory-MFA statements in this historical status report: **MFA is deferred for every role in the first slice**. A valid password issues a normal server-side session for agent, manager, admin and operations. Login does not issue MFA enrollment or TOTP challenges, including when a legacy MFA state is enabled. MFA cryptographic/storage/enrollment/recovery modules remain deferred and are not login prerequisites.

The 2026-12-13 source update removes the manager/admin challenge branch from `employee-login-service.mjs`, removes challenge dependencies from password-login composition, and updates unit/integration expectations. No tests were run for this update; CI, PostgreSQL, actual-server HTTP and deployment acceptance remain outstanding. Historical statements above about mandatory MFA describe earlier design states and are superseded by this section.


## Current owner policy and runtime disposition — 2026-12-13 (supersedes historical status above)

- MFA is deferred for every role. Password login does not branch on role or legacy MFA state and issues the normal server-side session after successful password verification.
- `employee-login-runtime.mjs` does not initialize MFA repositories, TOTP services, challenge storage or key providers. MFA configuration is not required for Event Core startup.
- The reserved `/api/auth/mfa/*` seam returns `404 { error: 'mfa_deferred' }` in this first-slice release. MFA enrollment, challenge, recovery and reset are not available features and must not be described as operational.
- `first-slice-runtime-config.mjs` requires the password-login, rate-limit, session and Origin settings only; there are no MFA encryption/TOTP/challenge environment requirements. The config tests use a valid environment without MFA variables.
- Login and CRM handlers are source-mounted in the internal Event Core candidate under the owner's 2026-12-13 authorization. Source mounting is not runtime or production acceptance. The release remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.
- The 2026-12-13 changes are source/test-specification updates only. Tests were not executed; CI quota is exhausted. No actual-server HTTP, PostgreSQL, deployment or network acceptance is claimed.


## Current PR and runtime reconciliation — 2026-12-24

The historical statement above that PR #131 remains Draft is superseded. PR #131 is CLOSED / MERGED into `integration/mvp-code-2026-12-13` through merge commit `897c22193676e0069c78fb6baf0ffb22313d8c58`; that integration branch is the head of PR #160 and entered current main through octopus merge `b6681b8cfafb1d1744c2ad120d2dc7727b3cf848`.

Current main's `server.mjs` composes the employee login runtime and mounts password login, the reserved MFA handler and CRM routes. The MFA handler returns `404 mfa_deferred` for every role under the owner decision. The runtime requires explicit Argon2 parameters, HMAC/rate-limit policy, session lifetimes, HTTPS Origin allowlist and login body limit. `.env.example` contains local-only sample values; production values remain unapproved. Migration 015/016 and the PostgreSQL acceptance assertions are present in source/manifest but have not been applied or run in this audit. No test, Actions, runtime, browser, database or deployment was executed.


## Current-main credential lifecycle wiring correction — 2026-12-24

The owner-approved identity model still requires administrator-provisioned accounts and employee-set passwords through one-time activation. Current main does **not** expose that lifecycle:

- `employee-credential-runtime.mjs`, `employee-provision-http.mjs`, `employee-credential-issue-http.mjs`, `employee-credential-public-http.mjs`, the credential repository and email-relay adapters are source-present with tests, but none is imported/composed by active `server.mjs`.
- Active `http-server.mjs` receives only login, reserved-MFA and CRM handlers; it has no employee provision, activation, reset or credential-issue dispatch.
- Local Admin BFF auth allowlist exposes `POST /api/auth/login` only. Current UI has no manager/admin employee-access panel and no activation/reset UI.
- The public completion handler requires a mandatory rate-limit dependency; the credential issue handler requires an explicitly configured email relay. No mail relay endpoint/token/public origin is provisioned in the current runtime; no credential email delivery has been accepted.
- Migration 014 and credential tables are source/manifest-present, but migrations have not been applied or PostgreSQL-accepted. The first-manager bootstrap script is local-only and was not executed.
- Consequently, current app workflows do not support account provisioning, one-time activation, password reset, credential delivery, deactivation or offboarding. These are not delivered capabilities despite the underlying modules/tests.
- No tests, Actions, runtime, browser, PostgreSQL, migration or email relay were run. Keep the owner-approved native-account policy, but mark its lifecycle implementation **PARTIAL SOURCE / NOT MOUNTED / NOT ACCEPTED**.

## Current-main L3 authentication verification — 2026-12-27

**Source baseline:** `main` at `30bb1964a1f648e5c727e60b56cf6aca2c80c146`. This addendum supersedes the older current-status statements above, including the 2026-12-24 claim that provisioning, logout and session restoration were not wired.

### Active composition

- Event Core `server.mjs` composes the employee-login runtime and mounts `POST /api/auth/login`, `POST /api/auth/first-login/change`, admin-only `POST /api/auth/employees`, temporary-password reissue, and `POST /api/auth/logout`; protected CRM handlers use the same trusted principal/session runtime.
- The login service performs Argon2id verification, dummy-hash work for unknown/inactive/unactivated credentials, generic authentication failures and a mandatory shared rate limiter. A temporary password receives only a short-lived first-login challenge, never a normal session.
- The first-login challenge is one-time, time-limited, attempt-limited and bound to the employee credential version. The employee chooses the permanent password; the admin-issued temporary password is not retained as the permanent credential.
- Session storage retains hashes of opaque session and CSRF tokens, enforces configured idle and absolute expiry, checks the active authoritative employee record, and records security audit events. Cookies are host-only: session cookie is Secure/HttpOnly/SameSite=Lax; CSRF bootstrap cookie is Secure/SameSite=Strict and intentionally readable by the same-origin UI.
- Browser mutations require exact configured HTTPS Origin, JSON content type and a session-bound CSRF token. The Local Admin BFF uses an explicit auth/CRM route allowlist and forwards the cookies without persisting credentials or CSRF material.
- On reload, `auth-ui.js` reads the CSRF bootstrap cookie and calls authenticated `GET /api/crm/me`; it restores in-memory UI auth state only after the server confirms the session. Logout validates CSRF for a live session, revokes only the current session, and clears both cookies idempotently.

### Lifecycle boundary and explicit deferrals

- Active product provisioning is limited to agent accounts and administrator-issued temporary passwords. This matches the approved first-login model.
- Repository-level one-time activation/password-reset operations and employee deactivation are implemented and covered by PostgreSQL lifecycle acceptance. However, public activation/reset delivery handlers are not mounted in the active Event Core server/BFF route allowlists.
- `deactivateEmployee()` atomically disables the employee, revokes sessions and outstanding activation/reset tokens, and audits the operation; PostgreSQL acceptance exercises this path. There is no active HTTP/BFF deactivation route, and `auth.employee.deactivate` is not present in the first-slice named-action policy. Therefore application-level offboarding is NOT AVAILABLE. Do not grant the action or mount a route without an owner-approved product decision.
- MFA remains explicitly deferred for all first-slice roles; valid password login may issue a normal session for agent, manager, admin and operations. Reserved MFA endpoints return 404 by policy. Do not add a role exception.
- No production credentials, secret values, mail relay, deployment, production migration or production database were configured or exercised by this review. Product remains NOT_PRODUCTION_READY.

### Exact-head evidence

- PR #300 reviewed application/test head `637d2ca5647566a3a4e8436353180d382091c8aa`, GitHub run `52165233027`.
- Opaque session resolver unit + PostgreSQL 16 acceptance passed on Node 22, 24 and 26.
- Native Argon2id runtime passed on Node 22, 24 and 26.
- Event Core PostgreSQL 16 acceptance passed on Node 22, 24 and 26.
- The six inherited auth-specific unit failures (malformed credential actor, three stale lifecycle SQL fixtures, logout Set-Cookie assertion, and HTTP task-status request body) were cleared. Broad Event Core unit failures reduced from 139 to 132 relative to the preceding baseline, with no new failing test IDs; unrelated/deferred-domain failures remain. Local Admin unit/contract and PostgreSQL acceptance remain red and are not represented as passed.
- PR #300 was merged normally; GitHub confirmed `merged: true`, merge commit `30bb1964a1f648e5c727e60b56cf6aca2c80c146`, and the live `main` ref resolves to that SHA.

## Superseding post-merge auth/session and runtime-configuration evidence — 2026-12-27

**Current main:** `380b5a6d7bd2bf724d7bc5351c5c574f61b27160`. This addendum supersedes earlier current-main evidence above.

- **PR #297 — runtime configuration bounds:** merged at `b0b7b083011b0ea95a7d5542bbd43b41e691b137`, reviewed head `859d4417c79a6a6b1f56dde2a3fe26599bc38b24`, run `52164684006`. The active runtime parser bounds Argon2id memory/time/parallelism and hash/salt lengths, enforces memory cost ≥ 8 × parallelism, bounds login rate-limit window/attempts/block/retention, requires retention > window + block, and constrains session idle/absolute lifetimes. Runtime config tests, Event Core PostgreSQL acceptance, opaque session PostgreSQL tests and native Argon2id runtime passed on Node 22/24/26. These are safety bounds only; production values remain unapproved and target-runtime benchmarking remains required.
- **PR #300 — credential actor validation:** merged at `30bb1964a1f648e5c727e60b56cf6aca2c80c146`. Credential authorization now rejects malformed/noncanonical UUID actor IDs before invoking the host action authorizer. Credential lifecycle SQL fixtures and actual HTTP contract expectations were reconciled without weakening assertions.
- **PR #309 — browser session restoration/logout acceptance:** merged at `380b5a6d7bd2bf724d7bc5351c5c574f61b27160`, reviewed head `e548f348a7ceff3b68db2b0d9770b56c9f505cf8`, run `52165894521`. Chromium verified authenticated manager session restoration after page reload, hidden login form, visible protected CRM workspace, CSRF token rehydration from the host-only synchronizer cookie, logout, clearing of both host-only cookies, protected `GET /api/crm/me` returning 401, PostgreSQL session revocation and exactly one logout audit event. Node 22 logs record the session-restore/logout PASS marker followed by `PostgreSQL acceptance: PASS`. Event Core PostgreSQL/Chromium acceptance passed on Node 22/24/26; opaque session PostgreSQL and native Argon2id runtime passed on Node 22/24/26.
- **Broad regression:** run `52165894521` remains red with 132 Event Core server unit/contract failures, 51 Local Admin unit/contract failures and 51 Local Admin PostgreSQL acceptance failures, matching the preceding main baseline. New auth/HTTP tests passed; the focused Event Core PostgreSQL/Chromium, opaque-session and native Argon2id checks passed. This is not a full repository regression or production acceptance.
- **Lifecycle and policy boundary:** administrator-issued temporary password followed by employee-created permanent password is mounted and accepted. Public activation/reset delivery and employee deactivation/offboarding remain unavailable at the application HTTP/BFF boundary; `auth.employee.deactivate` remains absent from the first-slice action policy. MFA remains deferred for every first-slice role. D-07 task visibility and D-08 assigned-lead contact visibility remain repository-scoped invariants; no additional blanket named-action grant, manager task/contact access, contact list/search or new BFF route was merged.
- **Release disposition:** `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Production Origin/TLS/proxy/trusted-client configuration, rate-limit cleanup schedule/ownership, production Argon2/session/rate-limit values, target-runtime benchmark, backup/restore/failover and 10-agent pilot evidence remain open. No production secrets, database, migrations, deployment or live client data were used.


## Superseding current-main employee lifecycle status — 2026-12-28

This section supersedes the 2026-12-27 statement that employee deactivation/offboarding was unavailable at the HTTP/BFF boundary.

- **Active first-login/provisioning:** admin-only agent provisioning issues a temporary password; the employee creates the permanent password on first login. The temporary password is shown once to the administrator UI. Public activation/reset delivery remains unmounted; temporary-password reissue is the supported recovery path.
- **Employee deactivation:** owner-approved admin-only deactivation is mounted through Event Core HTTP and the Local Admin BFF. PR #355/#356 merge evidence is recorded in the Implementation Catalog and active Release Control. Chromium/PostgreSQL acceptance verifies employee deactivation, session/token revocation, audit evidence and immediate protected-route denial with a stale cookie. This is not a general employee-directory/offboarding workflow or a production deployment.
- **Session lifecycle:** reload restoration and CSRF rehydration, logout, both-cookie clearing, server-side session revocation and protected-route denial have Chromium/PostgreSQL acceptance. Local Admin does not persist credentials or session tokens.
- **MFA:** remains deferred for all first-slice roles; MFA enrollment/verification is not exposed through the Local Admin BFF. Do not infer MFA enablement from reserved source modules.
- **Deployment boundary:** production Argon2/session/rate-limit values, production secrets, mail relay, provider topology, backup/restore/failover and deployment remain separate gates. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

## Owner-approved first administrator bootstrap; audit actor proposal pending — 2026-12-28

The owner decided that the one-time owner-operated local bootstrap creates the first `role=admin` account. It is not a manager bootstrap or a role-promotion path.

- The CLI remains local-only, interactive, hidden-password-entry, and bound to the exact loopback development/test database after checking actual connected database identity and a non-superuser/non-CREATEDB/non-CREATEROLE role.
- It refuses if any manager/admin exists, including inactive accounts. It creates one active admin and a permanent Argon2id credential in one transaction. No public registration, manager promotion or additional-admin path is introduced.
- The initial admin provisions the ten agent accounts through the existing admin-only agent provisioning/temporary-password flow. Manager provisioning remains separate and is not implied by this decision.
- The owner approved only the one-time owner-operated bootstrap that creates the first `role=admin` account. The separate `actor_type=system.bootstrap` / `actor_id=NULL` audit representation was not explicitly approved; its owner decision and trusted-provenance contract remain **PENDING**.
- Migration 029 currently proposes `key_audit_events.actor_type`; its CHECK limits the non-human actor to `entity_type=employee_credential` and `auth.employee.provisioned`/`auth.employee.activated`. It is not a `key_users` row or login principal. Do not treat the migration or its acceptance assertions as owner authorization.
- The credential insert/activation and their audit rows are intended to remain in one transaction. PostgreSQL acceptance of the proposed system actor does not close the owner decision.
- No migration was applied to any live database, no real credential was created, and no deployment or production access occurred. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.



## Current-main sole-admin continuity boundary — 2026-12-28

- PR #410 provides the first administrator through the guarded one-time local bootstrap. The mounted employee provisioning endpoint creates only agents; temporary-password reissue also accepts only active agents. Repository password-reset functions are not exposed through active Event Core HTTP or Local Admin BFF routes, so they do not provide admin credential recovery.
- The deactivation repository currently permits an admin to target their own account and does not enforce a last-active-admin invariant. Deactivation revokes sessions and outstanding credentials/challenges. With one bootstrap-created admin and no additional-admin provisioning path, this creates a potential agency-wide administrative lockout.
- The identity/session contract and Disaster Recovery Runbook leave account recovery and break-glass open; no supported owner recovery procedure exists. Do not bypass this with direct SQL, manager promotion or a second bootstrap run.
- Self-deactivation/last-admin protection, minimum active-admin count and owner-operated break-glass recovery require an explicit owner policy decision before source changes. This static review did not run tests, Actions, migrations, database operations or credential flows.


### Owner-approved security audit event minimization — APPROVED POLICY / IMPLEMENTATION COVERAGE TO VERIFY — 2026-12-30

The owner approved an immutable, minimized audit-ledger record for security events, with operational logs retained separately for diagnostics. This policy applies to authentication failures and rate-limit/security outcomes as well as existing session lifecycle events; it does not authorize broad request logging or a new general-purpose audit reader.

- **Permitted semantic fields:** event type; event timestamp; authenticated actor/principal ID when available; affected subject ID when applicable and already known from trusted context; bounded reason/result code; and an existing server-generated request ID when available.
- **Unauthenticated events:** do not persist the attempted username, email, phone, password, token, or any other submitted identity/payload. Actor and subject IDs remain absent unless independently established by trusted server context. Event type, timestamp, reason code and bounded request ID are sufficient.
- **Rate-limit events:** record only the bounded event/reason and trusted actor ID when authenticated; do not persist raw username, client address, IP, User-Agent, request body or limiter key.
- **Prohibited audit payload:** phone, email, login/username, credentials, tokens, secrets, IP/User-Agent, descriptions, arbitrary/free text, request/response bodies, or other PII. No new fields may be added merely because they are technically available.
- Audit rows remain append-only/immutable under the existing database boundary. Operational logs may carry separately redacted diagnostic detail under their own retention/access policy; they are not a substitute for the ledger.
- This approval does **not** settle the separate policy for privileged reads, exports, bulk access or audit-ledger reads. Those remain governed by existing scope and require a distinct decision before expansion.
- **Implementation status:** policy approved; do not claim complete runtime coverage yet. Next source-only action is to map existing emitted security events and identify missing failure/rate-limit ledger writes, then implement only the approved bounded event contract with negative privacy tests. No migration, live database, production credential, deployment, paid resource or provider probe is authorized by this decision.


### Minimized anonymous security-event audit implementation — PR #468 MERGED / ACCEPTED — 2026-12-30

Following the owner's approval, source changes add an append-only, database-owned security-event write path for two generic outcomes: `auth.login.failed / invalid_credentials` and `auth.login.rate_limited / rate_limit_exceeded`. Both are recorded with `actor_type=system.security`, NULL actor/subject identity, `entity_type=security_event`, a generated opaque event UUID, empty `before_state`, one allowlisted `after_state.reasonCode`, the server-generated request ID and database timestamp. The existing Stage 4 minimizer retains only the reason code.

The login service writes these events for generic credential failures (including unknown/inactive users and rejected first-login challenges) and rate-limit denials. It does not send the attempted username, email, phone, password, client key, IP, User-Agent or request body to the audit writer. Invalid request shapes and infrastructure failures are not mislabeled as failed credentials. If the required audit append fails, login returns the existing generic 503 response rather than silently dropping the event.

The database function accepts only the two exact event/reason pairs, is SECURITY DEFINER with a schema-pinned search path, and is revoked from PUBLIC. Runtime-role acceptance explicitly grants and verifies only its EXECUTE permission and checks direct actor forgery is denied. A production role grant, deployment or live database change is not authorized by this source-only work. CI/PG16 acceptance remains pending; do not mark runtime coverage complete until it passes.


#### Exact-head and post-merge evidence

- PR #468 merged by squash as `43c9058098738beec40dc5cc8ab4f54115eda039` from exact reviewed head `1e6da73845e7fff69f56532b6d21d9ab68bba0c4`.
- PostgreSQL 16 acceptance passed on Node 22.23.4, 24 and 26, including the HTTP failed-login path and the exact minimized row envelope. Full runtime-role acceptance passed; runtime direct-forgery was denied and only the dedicated function EXECUTE path was granted in disposable acceptance. Migration-runner acceptance passed rollback of 033 while preserving migration 032, final install, ACL assertions and idempotent second run.
- New unit/static tests cover exact allowlisted event/reason pairs, missing or arbitrary event values, bounded request IDs, invalid input rejection, failed credential verification, rate-limit denial and audit-store failure. No tests were removed, skipped or weakened.
- Source-tree exact-head run `52740234342` and focused workflow `52740234329` passed applicable PostgreSQL/Chromium acceptance. First CRM-cycle integration workflow `52740234354` and scoped read-route/lead-record workflow `52740234529` passed. Native Argon2id and opaque-session checks passed on Node 22.23.4/24/26.
- Structured baseline comparison: **0 new failures across all six suite/runtime pairs**. Event Core 71 persistent / 8 cleared against baseline 79; Local Admin 46 persistent / 2 cleared against baseline 48. Broad source-tree suites remain baseline-red; this is not a full-suite green claim.
- Post-merge main source-tree run `52740633583` on `43c9058098738beec40dc5cc8ab4f54115eda039` repeated the PostgreSQL 16 matrix on Node 22.23.4/24/26, full runtime-role and migration least-privilege acceptance, opaque-session and native Argon2id checks successfully. Post-merge structured comparison again found 0 new failures across all six suite/runtime pairs (Local Admin 46 persistent / 2 cleared; Event Core 71 persistent / 8 cleared). First CRM-cycle integration workflow `52740635879` passed.
- This remains source-level acceptance only. No live database, production role grant, real employee credentials, paid resource, deployment or provider-backed probe was used. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.



## Superseding current-main sole-admin continuity status — 2026-12-30

This section supersedes the stale 2026-12-28 paragraph above that described self-deactivation and last-admin protection as missing.

- Current main source `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/employee-credential-repository.mjs` rejects `actorId === userId` with 403 before opening a database transaction.
- When the target is an active admin, the repository locks actor/target user rows in deterministic order, obtains a transaction-scoped advisory lock `key-os:admin-deactivation-invariant`, counts active admins, and rejects deactivation when the count is one or less. This serializes competing admin-offboarding attempts.
- Unit coverage in `tests/employee-credential-repository.test.mjs` verifies self-deactivation is denied before DB access and verifies the row-lock → advisory-lock → active-admin-count order.
- Disposable PostgreSQL coverage in `tests/employee-credential-postgres-assertions.mjs` concurrently attempts mutual admin deactivation and asserts exactly one request commits, one active admin remains, and the surviving admin cannot deactivate themselves.
- Exact-head PR #471 Event Core PostgreSQL 16 acceptance and post-merge main run `52750501010` both passed the relevant Event Core PostgreSQL/runtime-role acceptance jobs on the tested Node matrix. The post-merge source/test checkpoint is merge commit `e62e5cb5fcd30f3b5f02cafed02c22ebe35e539e`; subsequent changes to main were documentation-only.
- **Disposition:** self-deactivation and last-active-admin protection are implemented and covered by unit + disposable PostgreSQL concurrency acceptance. No owner decision or source change is currently required for these two invariants. This does not create an additional-admin provisioning path or a break-glass recovery process; admin recovery, offsite backup and operational continuity remain separate release blockers. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


## Owner-approved admin employee directory — MERGED — 2026-12-30

- Owner approved a minimal admin-only employee directory for agent accounts and integration in Local Admin.
- `GET /api/auth/employees` is a read-only Event Core endpoint behind the Local Admin BFF. It requires an active `server-session` admin principal and the explicit `auth.employee.directory.read` named capability.
- The repository returns only `id`, `username`, `displayName`, `active` and `activatedAt` for `role='agent'` accounts, including inactive accounts. It does not project email, phone, password material, activation tokens, sessions or audit payloads.
- Local Admin displays the directory only in the authenticated admin panel, supports explicit refresh, and exposes deactivation through the existing CSRF-protected atomic offboarding endpoint. The table is cleared when the authenticated panel is hidden.
- No reactivation, role changes, employee deletion, manager/admin listing, new credentials route, schema migration or database privilege expansion is included.
- The repository-owned donor-reuse skill was applied: NextCRM MIT at pinned commit `b3526aa76e131fe8fef21591b62799d55483f79f`, exact admin users page and row-actions files inspected; disposition `ADAPT_PATTERN` only. Its Next.js/Prisma actions are not imported.
- PR #473 merged by squash as `ca34cc7800017c5bfe3e1b005c54cb0aec3d271d` from exact reviewed head `08aa76edfe6207df5547ea20079005bf9f7d367d`. Exact-head focused Event Core/PostgreSQL 16/Chromium/Local Admin acceptance run `52756899557`, Local Admin auth UI run `52756899695`, and scoped route contracts run `52756899598` passed. The source-tree broad-suite comparator run `52756899573` found zero new failure identities across all six suite/runtime pairs; inherited failures remain 71 Event Core and 46 Local Admin, with 8 and 2 cleared respectively. Post-merge main run `52757360706` passed Event Core PostgreSQL 16 and runtime-role least-privilege acceptance; structured comparison confirmed zero new failure identities across all six suite/runtime pairs. Broad inherited suites remain baseline-red; product remains not production-ready. No production/live database, real employee data, deployment or paid infrastructure used. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

## One-time temporary-password display hygiene — PR #474 MERGED / ACCEPTED — 2026-12-30

- Admin-issued/reissued temporary passwords remain memory-only in the Local Admin UI and are not written to localStorage or sessionStorage.
- The UI now validates the server-provided expiry and refuses to render a malformed/expired credential or a credential response received while the tab is inactive.
- A bounded timer clears the displayed value and expiry text at the server-provided expiry; a `visibilitychange` to hidden clears the displayed value immediately. Existing explicit clear, next issue/reissue and logout paths continue to use the same clearing function.
- Clipboard content is not erased by this UI control; this is display-surface hygiene, not a guarantee of erasure from clipboard managers, browser process memory or screenshots.
- PR #474 merged by squash as `8091a74c563a35e3d67072b0d6c4e6c00655be43` from head `73b7333dcc8bec7e53ba605bb6412535db3287c5`. Focused Local Admin auth proxy/UI workflow `52763428507` passed. Exact-head broad comparator `52763428562` validated structured reports and found zero new failure identities across all six suite/runtime pairs (Local Admin 46 persistent / 2 cleared vs baseline 48; Event Core 71 persistent / 8 cleared vs baseline 79). Post-merge main run `52763835996` passed PostgreSQL 16 acceptance, runtime-role least-privilege, opaque-session and native Argon2id jobs; its structured comparison again found zero new failure identities with the same baseline counts.
- Broad source-tree unit/contract jobs remain baseline-red; this PR does not close Gate A A-03/A-04 or establish production readiness. No API, credential semantics, schema, DB privilege, migration, provider or deployment change was made.


## Current-main L3 authentication, session and employee-lifecycle reconciliation — 2026-12-30

**Reviewed source baseline:** main application merge `3b788c3ed077ad9c33ce78b226dee4c3da67751d` (PR #481) plus Release Control reconciliation commit `328c524579d1c2a215ec3998ec1db03f29bba437`. This bounded review supersedes older route/lifecycle statements above where they conflict. It is a static source/wiring review with reuse of existing exact-SHA acceptance; it is not production security approval or a complete L3 release gate.

### Verified authentication and session path

- Event Core `server.mjs` composes one canonical employee-login runtime over the Event Core PostgreSQL pool and mounts password login, first-login password change, logout, protected CRM, admin agent provisioning/reissue, admin deactivation and admin employee-directory handlers. Local Admin is a client/BFF and forwards only explicit auth/CRM paths and methods.
- Password login applies shared PostgreSQL rate limiting before credential lookup, uses a dummy Argon2id verification for unknown/inactive/unactivated/malformed identities, returns generic credential failure, and writes only the approved minimized security-event envelope for failed credentials/rate-limit denial. Rate-limit dependency or required audit-write failure fails closed with 503.
- Temporary-password login produces a short-lived first-login challenge, never a normal session. Challenge persistence is SHA-256 hash-only, single-use, bounded to ten minutes and five failed attempts, and bound to the credential version. Permanent-password replacement, challenge consumption, credential-version change and existing-session revocation are transactional.
- Session and CSRF values are independently generated 32-byte opaque tokens; only SHA-256 hashes are persisted. The session cookie is host-only `__Host-key_os_session`, Secure, HttpOnly, Path=/, SameSite=Lax. The synchronizer cookie is host-only `__Host-key_os_csrf`, Secure, Path=/, SameSite=Strict and intentionally readable by same-origin UI code. The raw CSRF value is held in page memory and sent in `x-csrf-token`; it is not stored in localStorage/sessionStorage.
- Every protected request resolves the opaque session server-side, enforces revocation plus idle and absolute expiry, and reloads the authoritative active user/role. Idle expiry slides only up to the absolute expiry. Browser-supplied identity/role/permission fields do not construct the principal.
- Every mutation requires exact configured HTTPS Origin, JSON content type and a session-bound CSRF hash comparison using constant-time equality. Local Admin replaces the browser Origin with its configured Event Core Origin and does not persist or trust browser identity headers.
- Logout is mounted. A live session requires the same mutation-integrity proof, revokes only the authenticated current session and clears both cookies; missing/expired sessions are handled idempotently at the cookie boundary. Session rotation remains a tested repository primitive without an HTTP/BFF/UI caller. The `revokeAllSessions` primitive remains disabled in the active runtime (no authorization callback) and has no mounted route.

### Role, employee lifecycle and privacy boundary

- The current named-action map contains 22 explicit capabilities. CRM record scope remains separately enforced in repository SQL; admin and operations receive no routine CRM capability grants. Agent/manager permissions remain role-specific.
- Employee administration is deliberately limited to the approved admin-only agent workflow: provisioning, temporary-password issue/reissue, deactivation and directory read. Deactivation rejects self-deactivation and protects the last active administrator; the transaction disables the target and revokes sessions, outstanding activation tokens and first-login challenges. Deactivation does not provide an additional-admin or break-glass recovery path.
- `GET /api/auth/employees` requires an active admin server-session principal and `auth.employee.directory.read`. The repository independently checks the principal envelope and selects only agent rows; the response allowlist is exactly `id`, `username`, `displayName`, `active`, `activatedAt`, including inactive agents. No email, phone, credential material, token, session or audit projection is returned. The Local Admin panel clears directory rows when hidden.
- Public activation-token delivery and password-reset delivery/routes remain unmounted. Temporary-password reissue is the supported first-slice recovery path for agent accounts. Reactivation, role changes, employee deletion and admin/manager directory listing remain unavailable.
- MFA remains explicitly deferred for every first-slice role. The reserved route returns the non-enumerating `mfa_deferred` response; no MFA enrollment or verification flow is active.
- The minimized immutable audit policy remains separate from operational diagnostics. The approved login failure/rate-limit event writer records only event/reason, opaque request ID and database timestamp with no submitted identity, credentials, IP, User-Agent or request body.

### Exact evidence reused

- PR #309 browser acceptance run `52165894521`: authenticated session restoration, CSRF rehydration, logout, both-cookie clearing, revoked-session denial and one logout audit event passed.
- PR #471 post-merge run `52750501010`: Event Core PostgreSQL/runtime-role acceptance for self-deactivation and last-active-admin concurrency protection passed.
- PR #473 exact-head runs `52756899557` (Event Core/PG16/Chromium/Local Admin), `52756899598` (scoped route contracts), `52756899695` (Local Admin auth proxy/UI), and post-merge `52757360706`: admin directory and deactivation path acceptance passed.
- PR #474 post-merge run `52763835996`: PostgreSQL 16, runtime-role least privilege, opaque-session and native Argon2id checks passed.
- PR #481 exact-head run `52791809444`: Event Core and Local Admin PG16 matrices on Node 22.23.4/24/26, full runtime-role HTTP acceptance, opaque-session and native Argon2id checks passed; focused Chromium run `52791809284` passed.
- Current-main post-merge run `52792450779`: Event Core runtime-role least-privilege/full HTTP acceptance, Event Core and Local Admin PG16 matrices on Node 22.23.4/24/26, opaque-session and native Argon2id checks passed; structured failure-report validation passed. Compatibility audit `52792450734` passed.
- Broad source-tree unit/contract jobs remain baseline-red: Event Core 71 and Local Admin 46 persistent failures across Node 22/24/26. The complete structured comparison against pinned baseline `52527629421` found zero new failure identities in all six suite/runtime pairs. This does not turn failed jobs green or close Gate A A-03/A-04.

### Remaining L3 and release blockers

- No production Origin/TLS/proxy/trusted-client configuration, production secrets, approved Argon2/session/rate-limit values or target-topology benchmark.
- No supported admin recovery/break-glass procedure or additional-admin provisioning path.
- Session rotation and administrator revoke-all are not mounted product flows.
- MFA, public activation/reset delivery and general password-reset workflow remain deferred/unmounted.
- Shared runtime database identity remains a separate trust-boundary limitation; per-user database identity/signed principal context is not implemented.
- Independent/offsite backup, WAL/PITR, tested recovery compute/failover/fencing, approved RPO/RTO, monitoring/on-call ownership and real 10-agent pilot remain blocked.

**Disposition:** the bounded source/wiring reconciliation found no new authentication, session, employee-lifecycle or role/route mismatch requiring an immediate source change. Existing focused acceptance is reused as listed; this review itself did not execute tests, Actions, migrations, database operations or browser flows. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; Gate A A-03/A-04 remain FAIL.

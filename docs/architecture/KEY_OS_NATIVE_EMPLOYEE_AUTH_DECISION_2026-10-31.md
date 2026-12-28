# KEY OS — native employee authentication decision and implementation boundary

**Date:** 2026-10-31  
**Status:** OWNER-DECIDED MODEL / LOGIN+CRM SOURCE MOUNTED; PROVISIONING, ACTIVATION, RESET, LOGOUT AND SESSION RESTORE NOT WIRED / PUBLIC — INTERNAL_PRODUCT / NOT_PRODUCTION_READY  
**Decision:** Native KEY OS employee accounts; individual login + password; Event Core owns credentials and server-side sessions.

## 1. Confirmed owner input

The agency currently uses separate logins and passwords for employees. The initial KEY OS model therefore uses individual native employee accounts rather than depending on an external corporate SSO/identity provider.

This is a decision about the authentication model, not permission to expose login endpoints or process real credentials.

## 2. Canonical ownership

- Event Core is the only employee identity, credential-verification and session authority.
- Local Admin is a client/interface and must not maintain a parallel password/session store.
- Every employee has a distinct account. Shared team credentials are not supported.
- The account's active status and role are read from the authoritative Event Core store, never accepted from browser payloads, query parameters or headers.
- A deactivated employee must lose access on the next protected request; session revocation must also be supported.

## 3. Decisions still open

| Question | Status | Why it matters |
|---|---|---|
| Login identifier: email or assigned username | OPEN | Determines unique account key, normalization and recovery workflow |
| Who creates initial admin and employee accounts | OPEN | Prevents public self-registration and orphaned privileged accounts |
| Password enrollment/change/reset process | OPEN | Determines secure first access and offboarding recovery |
| MFA requirement and rollout | OPEN | Risk control for employee accounts and privileged actions |
| Idle and absolute session lifetime | OPEN | Balances protection and practical work sessions |
| Login throttling / temporary lockout policy | OPEN | Prevents brute force without enabling account-denial attacks |
| Cookie domain, TLS termination and CSRF origin allowlist | OPEN | Depends on actual deployment topology |
| Secret storage, backup and incident response | OPEN | Required operational controls |

Do not silently choose defaults for these policy questions or infer the login identifier from the word “login”.

## 4. Required technical design

1. Store a versioned password verifier only; never plaintext or reversible passwords.
2. Use a maintained password-hashing implementation (Argon2id is the first candidate); benchmark parameters on the target host before selection. Do not write custom password cryptography.
3. Generate high-entropy opaque session tokens with a cryptographic random generator; store only a one-way digest in PostgreSQL.
4. Validate session revocation, expiry and current employee active status server-side on protected requests.
5. Rotate sessions after authentication and security-sensitive changes; revoke current/all sessions on logout, password reset, suspension and compromise.
6. Use HttpOnly, Secure and SameSite cookie controls over HTTPS, plus explicit Origin/CSRF protection for browser mutations.
7. Return generic login failures; apply bounded IP and account-identifier throttling after the identifier policy is selected.
8. Never log passwords, password verifiers, session cookies, raw tokens or reset/invitation secrets.
9. Do not add public self-registration. Account provisioning must be a separately authorized operation.
10. Keep the current fail-closed rule: no trusted principal, no CRM access.

## 5. Existing proof and its limits

The repository contains an isolated PostgreSQL opaque-session resolver proof under `spikes/postgres-session-resolver/`. It proves lookup of a random opaque cookie against a stored SHA-256 digest and active user record.

It explicitly does not implement login, password verification, session issuance/rotation, logout, CSRF, rate limiting, recovery, MFA or production HTTP wiring. The existing Event Core `authz.mjs` is a trusted-principal adapter, not a complete authentication system.

The Local Admin email+password design is reference material only. Its multi-organization schema and runtime are not the canonical Event Core model and must not be copied wholesale.

## 6. Implementation sequence and gates

1. Close login identifier, account provisioning and recovery policy.
2. Select and benchmark a maintained password-hash library; pin exact dependency and lockfile.
3. Design additive Event Core migrations for employee credentials and sessions; test only against disposable PostgreSQL 16.
4. Implement credential verification, login/logout/me, session rotation/revocation and cookie policy as isolated services.
5. Add CSRF/Origin and rate-limit controls; test abuse, outages and generic error behavior.
6. Wire trusted principal into the Event Core HTTP boundary only after D-04 principal and D-05 permission policy are approved.
7. Exercise actual HTTP requests and negative cross-user/resource-scope cases.
8. Regenerate the normalized candidate archive and checksum only after source review and passing canonical CI.

**Release boundary:** no production migration, real employee password, protected CRM route, deployment or removal of `INTERNAL_ONLY` is authorized by this decision.

## 7. Acceptance criteria

- Two employees authenticate only with their own credentials; shared credentials are impossible by design.
- Plaintext passwords and raw session tokens are absent from database, logs and audit payloads.
- Invalid, expired, revoked or disabled-user sessions fail closed.
- Password reset, suspension and offboarding revoke access predictably.
- Cross-user requests cannot forge identity or role.
- Login failures do not reveal whether an account exists.
- Rate limits, CSRF/Origin checks, session expiry and recovery are covered by automated tests.
- All security tests run against synthetic accounts and disposable PostgreSQL; no production data is used.


## Current-main lifecycle status — 2026-12-24

The native-account model remains owner-decided, but the approved provisioning/activation flow is not mounted. Credential repository/runtime, manager provision/issue handlers, public activation/reset handler and email-relay adapters are source-present with tests; active Event Core `server.mjs` / `http-server.mjs` do not compose or dispatch them, and Local Admin BFF/UI has no employee-management or activation/reset route. The migration 014 schema is in the active manifest but has not been applied or PostgreSQL-accepted. Logout and session restore are also not wired. This decision authorizes the model, not an operational account lifecycle or production credential handling. No tests, mail relay, migration, bootstrap or deployment were executed.

## Current-main initial administrator bootstrap gap — 2026-12-28

The question in §3, “Who creates initial admin and employee accounts,” remains OPEN. Current main has a one-time owner-operated bootstrap that creates a **manager** account, not an admin. The active employee provisioning and temporary-password reissue actions require an **admin** principal, and the mounted provisioning route creates agent accounts only. No initial-admin bootstrap or role-change route is present.

PR #409 (merged as 13bb331d2b97ef6e737f953db9c88bf617f55c02) hardens the existing local first-manager bootstrap target; it does not change the created role or resolve this open question. As a result, a freshly bootstrapped manager cannot provision the ten agent accounts without an unapproved out-of-band admin creation path.

Do not silently promote the manager, broaden the manager action policy, add public self-registration or insert an admin directly into a database. The owner must choose the initial privileged-account bootstrap contract before ten-agent onboarding can be completed.

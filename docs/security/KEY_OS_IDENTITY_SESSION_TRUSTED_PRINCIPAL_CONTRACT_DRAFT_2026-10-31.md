# KEY OS — identity, session and trusted-principal contract (D-03 / D-04)

**Status:** OWNER-APPROVED D-03/D-04 DECISIONS / LOGIN+FIRST-LOGIN+AGENT PROVISION+LOGOUT+SESSION RESTORE+CRM SOURCE MOUNTED / HASH-ONLY OPAQUE SESSION + CSRF/ORIGIN / BOUNDED L3 SOURCE REVIEW COMPLETE / DYNAMIC ACCEPTANCE PENDING / PUBLIC — INTERNAL_PRODUCT / NOT_PRODUCTION_READY  
**Date:** 2026-10-31  
**Scope:** one agency, one legal entity; Event Core is the sole CRM backend/API/persistence owner (D-01). Local Admin is a client only.  
**Purpose:** define a provider-neutral security contract that can be implemented and tested without prematurely selecting an identity vendor.

> Historical proposal text below preserves the 2026-10-31 starting point. D-03/D-04 are now owner-approved and the active source boundary is recorded in the 2026-12-28 current-main addendum at the end. D-05 remains a separate authorization matrix; no production use is authorized.

## 1. Executive decision boundary

D-03 (identity/session authority) and D-04 (trusted principal) were OPEN when this proposal was drafted. Owner approval is recorded in section 12; current implementation and remaining boundaries are superseded by the dated addendum at the end.

**Proposed invariant:** every protected Event Core CRM request resolves one active KEY OS employee from one server-side session authority. The identity provider, if any, proves authentication; KEY OS remains authoritative for the employee record, active/suspended state, application role, and application permissions.

No UI, browser payload, URL parameter, inbound identity header, or Local Admin client state may assert the acting user, role, permission, or resource ownership.

## 2. Verified current implementation boundary — historical snapshot (2026-10-31; superseded by current-main addendum)

The inspected candidate source currently provides:
- `authz.mjs`: fail-closed principal construction requiring injected trusted session resolution and authoritative user lookup; it rejects unknown/inactive users and separates invalid credentials (401) from dependency failure (503).
- `crm-http.mjs`: framework-neutral protected-handler factory; it requires a principal resolver and scoped repositories, and accepts a mutation-verification dependency.
- `key_users`: employee records with UUID, email, display name, one role and active flag.
- PR #36: an isolated opaque-session resolver proof with hash-only token storage, expiry/revocation and inactive-user checks.

The candidate does **not** yet provide a complete production login/session lifecycle or active CRM route wiring. The source does not establish a selected identity provider, account enrollment/recovery, secure browser cookie integration, CSRF/Origin enforcement, production secret management, or an end-to-end protected route boundary.

These are source observations, not production behavior claims.

## 3. Proposed authority model

Keep three concepts separate:

1. **Authentication authority** — verifies the human's authentication. Prefer an existing corporate identity provider if one is already operated and meets the acceptance requirements below. Otherwise evaluate a managed provider or a deliberately scoped native account system.
2. **KEY OS employee authority** — `key_users` (or a reviewed successor) determines whether the employee exists, is active, and which application role is assigned. IdP group/role claims must not silently grant CRM permissions.
3. **KEY OS session authority** — issues, stores, validates, rotates and revokes application sessions. All Event Core protected routes consume this same authority. Do not create separate Local Admin sessions that can independently authorize CRM writes.

The identity provider is an adapter behind a stable KEY OS interface. Replacing the provider must not require rewriting CRM repositories or changing the trusted-principal contract.

### 3.1 Account identity mapping

For OIDC, bind an external identity by the immutable pair `(issuer, subject)`, not by email address or display name.

- Email is a contact/login attribute, not a durable identity key.
- Do not auto-link an external identity to an existing employee solely because email strings match.
- Account linking, unlinking and provider-subject changes require an authenticated, audited administrative process.
- Only invited/provisioned employees may enter KEY OS; no public self-registration.
- Deactivation in KEY OS must deny access even if the external IdP account remains active.
- Offboarding must revoke all KEY OS sessions. IdP deactivation is an additional control, not a substitute for local revocation.

The current `key_users.email` uniqueness constraint and existing UUID IDs must be reviewed against this mapping before any schema migration. This proposal does not change the schema.

## 4. Provider selection framework (no provider selected)

A current research shortlist and protocol-source review is maintained in `docs/security/KEY_OS_IDENTITY_PROVIDER_EVALUATION_DRAFT_2026-10-31.md`. That document is research only and does not select a provider.

Evaluate these options in order:

| Option | When it is appropriate | Main risks / checks |
|---|---|---|
| Existing corporate IdP via OIDC/SSO | The agency already administers employee accounts and can enforce MFA, offboarding and recovery | OIDC support, issuer stability, subject stability, tenant restrictions, admin controls, availability, data location, contractual terms and account lifecycle |
| Managed identity provider | No suitable corporate IdP exists and an external service is acceptable | Vendor lock-in, hosting/data location, availability, pricing at actual scale, MFA/recovery, exportability, incident support and legal/privacy review |
| Native KEY OS accounts | No suitable external authority is available or external identity hosting is unacceptable | Password storage, MFA, reset/recovery, brute-force defense, credential support burden, breach response and lifecycle ownership |

**Selection gate:** compare actual products only after confirming the agency's existing account system and operating constraints. Do not select a vendor based on brand familiarity or a demo. Record the selected issuer, tenant/directory restriction, account provisioning model, MFA requirements, recovery owner, data location, contractual basis, availability dependency and exit/export plan.

If OIDC is selected, use Authorization Code Flow with PKCE. Validate signature and permitted algorithm, exact issuer, audience/client ID, expiry, nonce, state, redirect URI and the provider's current signing keys. Reject tokens from unapproved issuers/tenants. Do not accept an ID token as a general API bearer credential. Do not trust unsigned or browser-supplied claims.

If native accounts are selected, password hashing, reset, MFA, throttling and recovery require a separate security design and review before implementation. Never store plaintext or reversibly encrypted passwords.

## 5. Server-side application session

Regardless of authentication provider, the browser receives only a random opaque application-session secret. The server stores only a cryptographic hash of that secret.

### 5.1 Session record — conceptual fields

This is a logical contract, not an approved SQL migration:

- session ID (internal UUID);
- token hash (unique; never raw token);
- KEY OS user ID;
- created timestamp;
- last-seen timestamp;
- idle expiry and absolute expiry;
- revoked timestamp and revocation reason;
- authentication method and assurance level;
- optional external identity reference (issuer + subject), without copying provider access/refresh tokens into the session row;
- session family / rotation lineage if token rotation is implemented.

A session must be bound to exactly one KEY OS user. A revoked, expired, malformed, unknown or user-mismatched session is invalid. An unavailable session store or user store is a dependency failure, not an invalid-credential response.

### 5.2 Token and cookie handling

- Generate session secrets with a cryptographically secure random generator (at least 256 bits of entropy).
- Store a one-way hash of the token; compare safely and never log raw tokens.
- Deliver the browser session only in a host-only cookie with `Secure`, `HttpOnly`, and an explicitly chosen `SameSite` policy (proposed default: `Lax` for a conventional top-level OIDC callback).
- Use `Path=/`; do not set a broad parent-domain cookie unless a documented cross-subdomain requirement exists.
- Never store session secrets, access tokens or refresh tokens in localStorage, sessionStorage, URLs, analytics, logs or client-readable application state.
- Rotate the session identifier after successful authentication and after privilege/account-security changes. Invalidate the prior identifier.
- Enforce configurable idle and absolute expiry. Exact durations are operational/security decisions and must be set before release, not guessed here.
- Revoke sessions on logout, account suspension/deactivation, password/MFA reset where applicable, external identity unlinking, and material role/permission changes.
- Provide an administrative revoke-all-sessions action with an audit event.

### 5.3 CSRF, Origin and browser boundary

For every state-changing browser request:
- require an allowed `Origin` (and validate `Referer` as a defense-in-depth fallback where appropriate);
- require a session-bound CSRF token in a non-cookie request header or equivalent synchronizer-token design;
- reject cross-origin mutation requests by default;
- use restrictive CORS; never use wildcard origins with credentials;
- require JSON content type for JSON mutations and reject unexpected content types;
- do not treat `SameSite` cookies alone as the CSRF control.

The allowed-origin list must be explicit per environment. Do not derive trust from the `Host` header supplied by the request. A reverse proxy may be trusted only when network reachability is restricted and inbound identity/forwarding headers are stripped and recreated by that proxy. The current voice proxy header is a separate service boundary and must not be reused as browser CRM authentication.

## 6. Trusted principal contract (D-04)

After session validation and authoritative employee lookup, Event Core constructs an immutable principal. Proposed shape:

```js
{
  userId: "<KEY OS UUID>",
  role: "agent | manager | admin | operations",
  active: true,
  authMethod: "server-session",
  assurance: "<verified authentication assurance>",
  sessionIdHash: "<hash/reference only>"
}
```

Rules:
- `userId` comes from the KEY OS employee record, never from a client field or an unverified IdP claim.
- `role` comes from the KEY OS authoritative employee record. The principal intentionally does not carry a mutable/client-supplied `permissions` array: each action is evaluated through the server-side permission policy (`hasPermission` in the current candidate). Missing policy denies the action. IdP groups may inform provisioning only through an explicit reviewed mapping; they do not directly authorize CRM actions.
- `active` must be checked on every protected request or through a separately justified, tightly bounded revocation mechanism.
- No raw session token, password, provider access token, refresh token, email, phone, or full identity claims are copied into the principal.
- The principal is immutable for the request lifetime.
- Resource authorization remains repository/database scoped. A valid principal does not imply access to every lead, contact, task, interaction or audit record.
- Missing resolver, malformed principal, unknown role or missing permission policy fails closed.
- Distinguish invalid/expired/revoked session (401), authenticated but disallowed action/resource (403), and identity/session/database dependency outage (503). Do not leak whether a protected resource exists.

The existing `authz.mjs` already approximates this contract: it resolves an active KEY OS user, freezes a principal, stores only `sessionIdHash`, and evaluates permissions separately through an injected server-side policy. Its current `authMethod: 'host-session'` is a candidate implementation label; `server-session` is the proposed provider-neutral contract name. The candidate does not currently provide the proposed `assurance` field, and that gap must be resolved in the security review without copying raw IdP claims or tokens into the principal.

## 7. Authorization separation (D-05 remains open)

Authentication answers **who is making the request**. Authorization answers **what that employee may do to this resource**. Do not collapse them.

- Agent/manager lead visibility remains as already owner-decided and implemented in the relevant repository acceptance paths.
- The principal's role is an input to an explicit action policy, not a blanket permission.
- All reads and writes must apply resource predicates in the repository/transaction, not filter only after loading records into application memory.
- Contact, task and activity visibility must preserve their separately approved scope rules.
- Manager task handoff is a narrow operation; it must not create general task or contact access.
- Admin and operations privileges remain denied unless a specific action is explicitly added to the D-05 matrix and covered by positive and negative tests.
- Client-supplied `userId`, `role`, `assignedTo`, `ownerId`, `permissions` and organization fields are ignored for authority decisions.

This document does not complete or approve D-05.

## 8. Required security and acceptance tests

Tests must use synthetic users and a disposable database. Required cases:

### Authentication and account mapping
1. Valid approved issuer/subject maps to exactly one provisioned active KEY OS user.
2. Unknown issuer, unapproved tenant, invalid signature, wrong audience, expired token, wrong nonce/state or replayed authorization response is rejected.
3. Same email from a different issuer/subject does not auto-link accounts.
4. Changed email for the same immutable external subject does not create a second employee.
5. Suspended/deactivated KEY OS user is denied even when IdP authentication succeeds.
6. No public self-registration or unapproved account provisioning path exists.

### Session lifecycle
7. Raw session token is never persisted or logged; database contains only a token hash.
8. Missing, malformed, expired, revoked and unknown sessions return 401.
9. Session-store or user-store outage returns 503, not 401.
10. Logout revokes the current session; reuse is denied.
11. Administrative revoke-all and account suspension invalidate every active session on the next protected request.
12. Rotation invalidates the old token and accepts only the new token.
13. Idle and absolute expiry are enforced independently.
14. Authentication or role change rotates/revokes sessions according to the approved policy.

### Browser and request integrity
15. Missing/invalid Origin, disallowed Origin, missing/invalid CSRF token and cross-origin mutation are rejected.
16. Safe read requests do not mutate state; mutation endpoints reject unsupported content types.
17. Cookies are Secure, HttpOnly, host-only and have the approved SameSite setting in production configuration.
18. Wildcard credentialed CORS is impossible; identity headers supplied directly by a client are ignored.
19. Session tokens and provider tokens do not appear in application logs, audit payloads, URLs or browser storage.

### Principal and resource authorization
20. Principal user ID is derived from the resolved session and KEY OS user row, not request headers/body.
21. Client-supplied role/permission/assignee cannot elevate access.
22. Unknown roles and absent permission policies fail closed.
23. Two-agent/two-lead tests continue to deny cross-agent lead, contact, task and activity access except for the explicit owner-approved visibility rules.
24. Manager-wide lead read does not imply unrestricted contact/task/audit access.
25. Authentication dependency outage is not converted into a successful anonymous or fallback principal.

Tests must run in CI before protected routes are mounted. A unit test of the resolver alone is not sufficient; include HTTP-level tests through the actual Event Core server and repository-level SQL scope tests.

## 9. Operational controls and unresolved values

Before release, specify and test:
- selected IdP/provider and approved issuer/tenant;
- employee invitation, provisioning, deactivation and offboarding owner;
- MFA requirement and acceptable assurance for each role/action;
- session idle and absolute lifetime;
- reauthentication requirements for sensitive actions (role changes, exports, merges, user management, audit export);
- account recovery and break-glass procedure;
- rate limits and alerting for login, callback, reset and session abuse;
- key rotation, signing-key/JWKS cache behavior and provider outage behavior;
- data location, subprocessors, contract/privacy review and identity data retention;
- secure deployment topology, TLS termination, proxy trust and origin configuration;
- session-store backup, recovery, availability and revocation behavior during failover.

Do not set numeric timeouts or MFA exceptions without a threat/operations review.

## 10. Implementation sequence and stop conditions

1. Inventory the agency's actual employee identity/account system and hosting/data constraints.
2. Compare only eligible providers against section 4; record a decision for D-03.
3. Finalize D-04 principal and session lifecycle; review the conceptual session schema and migration.
4. Complete the D-05 action permission matrix needed by the first CRM vertical slice.
5. Implement the provider adapter and session service behind Event Core only.
6. Add HTTP-level CSRF/Origin/session tests and database resource-scope tests.
7. Mount protected CRM routes only after all preceding acceptance cases pass.
8. Connect Local Admin as an API client; verify it cannot write CRM data through a local repository path.

**Stop conditions:** no provider/tenant trust established; no secure session storage; no revocation path; no CSRF/Origin protection; no authoritative employee lookup; any client-controlled identity/role accepted; any cross-agent data leak; any test bypasses the actual server boundary. Keep release `INTERNAL_ONLY`.

## 11. Decision status

- D-03 identity/session authority: **OPEN**. This document defines the evaluation and interface, not the selected provider.
- D-04 trusted principal: **PROPOSED CONTRACT**. Requires security review and owner approval before implementation.
- D-05 action permissions: **PARTIALLY DECIDED / OPEN**. Not completed by this document.
- D-01 Event Core as sole CRM backend: owner-approved; Local Admin remains client-only.
- Production authentication, CRM route wiring and deployment: **NOT APPROVED**.


## 12. Owner decisions applied — superseding prior proposal status (2026-11-01)

The owner accepted the D-03/D-04 recommendation package. This section is authoritative where earlier sections describe provider, identifier, MFA, cookie, CSRF or proxy choices as undecided.

### D-03
- Native KEY OS employee accounts; no external SSO dependency for the first slice.
- Separately assigned immutable username is the canonical login. Verified work email is optional contact/recovery metadata, not the identity key.
- Administrator provisions the account; employee completes one-time activation and sets their own password. No public self-registration, shared accounts, default passwords or administrator-visible final passwords.
- Use Argon2id password hashing. Benchmark parameters on deployment hardware. Recommended minimum passphrase length: 12 characters; block common/compromised passwords. Maximum length and concrete library parameters require implementation validation.
- MFA mandatory for managers/admins before real CRM data; agents deferred for the first slice.
- Admin-triggered one-time reset/activation; administrator cannot view or set the employee's final password.
- Deactivation/offboarding revokes all sessions. Login abuse controls are required; exact thresholds remain deployment configuration.
- Both idle and absolute session expiry are mandatory. Numeric durations remain open pending actual workday, threat and hosting review.

### D-04
- Canonical `authMethod` is `server-session`; `host-session` is adapter wording only.
- Omit assurance metadata in the first slice.
- Cookie: `__Host-key_os_session`, `Secure`, `HttpOnly`, `Path=/`, `SameSite=Lax`, no `Domain`; HTTPS required.
- Mutations require exact configured Origin allowlist, session-bound synchronizer CSRF token and JSON content-type validation. SameSite is defense-in-depth; no wildcard credentialed CORS.
- No implicit proxy trust and no proxy-supplied identity. Actual TLS termination, proxy hops, header stripping and direct-listener reachability must be documented/tested before protected routes.

### Still open
Numeric idle/absolute session durations; exact allowed Origin values; actual TLS/proxy topology; operational rate-limit thresholds/alert routing; concrete Argon2id parameters after hardware benchmark; production secret management, monitoring, backup/recovery and remaining release gates.

No CRM route mounting, production migration, deployment or real client data is authorized. Release remains INTERNAL_ONLY / NOT PRODUCTION APPROVED.

## Current-main and owner-decision reconciliation — 2026-12-24

This addendum supersedes conflicting status statements in the historical proposal above.

- **D-03 is no longer open for first-slice identity choice:** owner-approved first-slice model is native KEY OS employee accounts; no external SSO/IdP dependency. Immutable assigned username is the login identity; work email is optional contact/recovery metadata. Accounts are administrator-provisioned and employees set passwords through one-time activation. No public self-registration, shared/default passwords or administrator-visible final passwords. Argon2id is selected; concrete parameters still require target-host benchmarking.
- **D-04 contract decisions are owner-approved:** principal uses `server-session`, omits assurance metadata in the first slice, and derives identity/role/active state from the authoritative KEY OS employee record and server-side session. Cookie and Origin/CSRF requirements remain as specified in §12. Actual Origin values and TLS/proxy topology remain environment gates.
- **MFA policy is superseded:** MFA is deferred for every role in the first slice. Password login issues the normal server-side session for agent, manager, admin and operations. The reserved MFA route returns `404 mfa_deferred`; enrollment, challenge and recovery are not available first-slice capabilities. The earlier §12 text requiring MFA for managers/admins is historical and superseded by the 2026-12-12 owner decision recorded in the employee-auth status and D-05 policy documents.
- Current main composes employee login and CRM handlers in the internal Event Core candidate. This is source-level wiring only. It does not prove process startup, browser HTTP boundary, PostgreSQL acceptance, security certification or production readiness.
- D-05 is governed by the current minimum action-permission policy and subsequent owner-accepted additions, not completed by this identity/session contract. No blanket role access is implied.

Remaining operational/security gates include numeric idle/absolute session lifetimes, exact production Origin allowlist, TLS/proxy trust and header stripping, Argon2id target parameters, rate-limit thresholds/alerting, production secret provisioning/rotation, monitoring, backup/recovery, incident response and actual HTTP/security acceptance. Do not select an IdP, change policy, execute tests/migrations or expose production data based on this historical proposal. Current product status: `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


## Current-main security wiring reconciliation — 2026-12-24

**Current-main baseline before this documentation batch:** `7c42ee58ca308a209697faf8ed64772cd9f53f5f`. This is a static source/wiring review only; it is not runtime or production acceptance.

- Event Core `server.mjs` composes `createEmployeeLoginRuntime()` and `createFirstSliceCrmRuntime()`, then injects login, reserved-MFA and CRM handlers into `createKeyHttpServer()`. Password login and CRM are source-mounted. MFA is deferred for every role and the reserved route returns `404 mfa_deferred`.
- The session store issues opaque `__Host-key_os_session` cookies (`Secure; HttpOnly; Path=/; SameSite=Lax`, no Domain), stores SHA-256 hashes for the session and CSRF tokens, resolves sessions server-side, and checks active users/roles through the authoritative user table. The principal is frozen and contains server-derived user ID, role, active state, `authMethod: server-session` and session hash. Mutation verification independently requires an exact configured HTTPS Origin, JSON content type and the session-bound CSRF hash.
- **Logout is not wired in current main.** `employee-logout-http.mjs` and its unit test exist, and the session store exposes `revokeCurrentSession()`, but `employee-login-runtime.mjs` does not construct/return a logout handler; `server.mjs` does not import or pass one; `http-server.mjs` has no logout-handler parameter/dispatch; Local Admin `AUTH_ROUTES` contains only `POST /api/auth/login`; Local Admin `server.mjs` does not allow `/api/auth/logout`; and `auth-ui.js` has no sign-out action. Treat the logout module as isolated source, not a connected user flow.
- **Session restore/CSRF rehydration is not implemented in current main.** `auth-ui.js` stores the CSRF token only in its module variable and exposes it through `KEYOS_AUTH.getCsrfToken()`; `app.js` reads that in-memory value. No `__Host-key_os_csrf` cookie or `document.cookie` restore path exists in these current files. A hard reload loses the in-memory token; no authenticated bootstrap endpoint restores it.
- `rotateSession()` and `revokeCurrentSession()` exist as session-store methods but are not exposed through the current HTTP surface. `revokeAllSessions()` requires an injected authorization callback; current runtime configuration does not provide that callback. Do not claim account-offboarding/session-revocation workflows are wired.
- Production Origin values, TLS termination/proxy topology and header stripping, target-hardware Argon2id parameters, numeric session lifetimes, HMAC/rate-limit operations, production secret provisioning/rotation, monitoring and recovery remain unapproved/unverified.

No tests, GitHub Actions, package installation, server, browser, PostgreSQL, migration, S3, ClamAV or deployment were run. All tests remain authored/not-run unless separately proven otherwise. Product status remains `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

This correction supersedes any implication in the historical proposal that logout/revocation or browser CSRF restoration is currently wired. The owner-approved D-03/D-04 decisions remain in force; this is a source-composition correction, not a policy change. Keep the earlier MFA-mandatory text only as historical provenance; the later owner decision defers MFA for every first-slice role.


### Additional current-main lifecycle gap — 2026-12-24

The owner-approved administrator-provisioned/employee-activation model is not yet a connected application workflow. Credential repository/runtime, manager provision/issue handlers, public activation/reset handler and email-relay adapters are source-present with tests, but active `server.mjs` / `http-server.mjs` do not compose or dispatch them; Local Admin BFF/UI has no employee panel or credential endpoints; no relay is provisioned. Migration 014 is present in the active manifest but unapplied/unaccepted. Do not mark provisioning, activation, reset, delivery, deactivation or offboarding complete. The native identity decision remains approved; implementation is PARTIAL SOURCE / NOT MOUNTED / NOT ACCEPTED.


### G256 — current-main logout and session restoration source wiring (2026-12-25)

This addendum supersedes the earlier current-main statements in this document that logout/revocation and browser CSRF restoration were not wired.

- Event Core `employee-login-runtime.mjs` now composes `createEmployeeLogoutHttpHandler`; `server.mjs` injects it into `createKeyHttpServer`; `http-server.mjs` dispatches bounded JSON `POST /api/auth/logout`.
- Local Admin BFF explicitly allowlists POST logout and requires the `x-csrf-token` header for a live-session mutation. The BFF preserves both upstream Set-Cookie values.
- Login issues the HttpOnly `__Host-key_os_session` cookie and a host-only `__Host-key_os_csrf` bootstrap cookie (`Secure; Path=/; SameSite=Strict`, no Domain, intentionally not HttpOnly). The raw CSRF token is still validated against the server-side session-bound hash and is sent in the non-cookie `x-csrf-token` request header.
- After reload, auth UI reads the CSRF bootstrap cookie, calls authenticated `GET /api/crm/me`, and restores the token in memory only if the server confirms the session and supported role. No localStorage/sessionStorage is used.
- Logout verifies exact Origin/session-bound CSRF for a live session, revokes only the current session, and clears both cookies; absent/expired sessions are cleared idempotently.
- Focused tests are authored but NOT RUN. A-12/A-44/A-49 remain Gate A NOT RUN pending exact-SHA HTTP/browser evidence. This is source wiring, not runtime acceptance.

The separate 2026-12-24 employee-provisioning/activation gap remains unchanged: provisioning, activation, reset, delivery, deactivation and offboarding are still not mounted/accepted. MFA remains deferred for every first-slice role.

## Current-main L3 authentication boundary reconciliation — 2026-12-27

**Current source:** `main` at `30bb1964a1f648e5c727e60b56cf6aca2c80c146`. This addendum supersedes the earlier 2026-10-31 and 2026-12-24 source-status claims in this document.

### Verified active request path

- Event Core is the authentication, session, employee and CRM authority. Active `server.mjs` composes the employee-login runtime and mounts password login, first-login temporary-password change, administrator-only agent provisioning/reissue, logout and protected CRM handlers.
- Local Admin remains a client/BFF, not an identity authority. Its explicit allowlist forwards the supported auth and CRM routes, passes cookies/CSRF headers without storing them, and does not trust browser-supplied identity headers.
- Session restoration is active: the UI reads the host-only CSRF bootstrap cookie, calls authenticated `GET /api/crm/me`, and restores only in-memory presentation state after server confirmation.
- The trusted principal is reconstructed from the opaque server session plus the authoritative active employee row and role. No browser header, local storage value or request-body actor field can select the principal.
- Session and CSRF tokens are stored as hashes; idle and absolute expiry are enforced. Session cookie is host-only, Secure, HttpOnly and SameSite=Lax. CSRF bootstrap cookie is host-only, Secure and SameSite=Strict; the CSRF token is checked against the active server session.
- Mutations require exact HTTPS Origin, JSON content type and session-bound CSRF. Logout revokes only the current session and clears both cookies; password change/reissue and repository offboarding revoke applicable sessions as designed.

### Current lifecycle boundary

- The approved first-slice account workflow is administrator-created agent account → one-time temporary password → employee creates their own permanent password → normal login. The temporary password is never used to create a normal session.
- MFA remains explicitly deferred for every first-slice role by owner decision; do not introduce a role exception.
- Repository-level activation/reset and employee deactivation operations exist. PostgreSQL acceptance covers one-time token use, password-reset session revocation and atomic deactivation/token/session revocation. These are not all mounted product workflows: activation/reset delivery handlers are not in the active route/BFF allowlists.
- Employee deactivation is NOT an available product action: there is no active HTTP/BFF deactivation route and `auth.employee.deactivate` is absent from the first-slice action policy. Do not enable either without an owner-approved product decision. Until then, offboarding remains a release/pilot gate.
- No production configuration, migration, production database, deployment, mail relay, backup/restore or failover was exercised. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

### Exact-head evidence

- PR #300 head `637d2ca5647566a3a4e8436353180d382091c8aa`, GitHub run `52165233027`: opaque session resolver unit + PostgreSQL 16 acceptance PASS on Node 22/24/26; native Argon2id runtime PASS on Node 22/24/26; Event Core PostgreSQL 16 acceptance PASS on Node 22/24/26.
- The six inherited auth-specific unit failures were cleared without weakening assertions. Broad Event Core unit failures reduced from 139 to 132 against the preceding baseline, with no new failing test IDs. Remaining broad Local Admin/Event Core failures are not full regression acceptance.
- PR #300 merged normally; GitHub confirmed `merged: true`, merge commit `30bb1964a1f648e5c727e60b56cf6aca2c80c146`, and `main` resolves to that exact SHA.

### Next L3 boundary

Continue the role/resource-scope and route-composition review across Event Core HTTP handlers, named-action policy, scoped repositories and Local Admin BFF allowlists. Reuse the D-05/D-07 task visibility correction and the agent task-description minimization change; verify there are no other unused PII/free-text projections or role/route mismatches. Keep offboarding unexposed until separately approved.



## Current-main L3 role/resource-scope and route-composition review — 2026-12-28

**Reviewed main:** `0ad50c1b504d273ca7e3051ed022b1235e1da54e` (the only later commit from the previously recorded main was the documentation-only Railway account preflight). This is a bounded static source review, not runtime, browser, PostgreSQL or production acceptance.

### Authentication and request integrity

- Revalidated the active Event Core path: `employee-login-runtime.mjs` composes password login, first-login password change, logout, principal resolution, session mutation verification and the first-slice action authorizer; `http-server.mjs` dispatches those handlers and the CRM handler.
- Session and CSRF secrets are 32-byte random opaque values; only SHA-256 hashes are persisted. The session cookie is host-only, Secure, HttpOnly, Path=/, SameSite=Lax; the CSRF bootstrap cookie is host-only, Secure, Path=/, SameSite=Strict and intentionally readable by the same-origin UI. The UI restores only in-memory CSRF state after the server confirms the session through `GET /api/crm/me`.
- Each protected request resolves the session and re-reads the active employee row and current role. Unknown/inactive users and unknown roles fail closed. Browser-supplied actor, role or permission values do not construct the principal.
- Mutations require an exact configured HTTPS Origin, JSON content type and session-bound CSRF hash. Session idle and absolute expiry are independently enforced. Logout revokes only the current session and clears both cookies.
- Trusted edge mode remains fail-closed: Local Admin binds to loopback, validates the configured edge peer and one canonical forwarded client address, then signs the BFF-to-Event-Core client identity. Event Core accepts that assertion only from its loopback BFF peer. No production edge values or secrets are configured by this review.

### Role, action and record-scope crosswalk

- The current first-slice action policy contains 20 explicit capabilities. Admin and operations are recognized principal roles but receive no routine CRM action grants.
- Lead collection/detail reads require `lead.read.assigned` for agents or `lead.read.agency` for managers before repository access; repository SQL independently enforces assigned-lead versus agency-wide scope.
- Buyer Matching GET reuses the same owner-approved lead-read action and retains its independent purchase-lead repository scope. Buyer Matching mutations keep their separate named actions and transactional repository checks.
- Task list/detail remains agent-only. SQL requires task assignee OR current owner of the linked lead. Manager lead-relations responses contain no task summaries; contact name/phone/email are null for managers. Task `title` is still projected and rendered to the task assignee and current lead owner; **TASK-FIELD-01 remains OPEN for owner decision**. No field visibility was changed.
- Manager activity read is restricted to the agency-scoped lead and named `lead.activity.read.agency` action. Its projection is structured (event type/title, channel, direction, outcome, task status, time and actor display name); interaction free-text notes are not selected.
- Contact detail is agent-only and independently scoped to a currently assigned lead. It is not in the Local Admin BFF allowlist; generic contacts list/search is not mounted. Manager contact PII remains unavailable outside the manager-only contact-identity collision-review workflow.
- Contact identity review/merge/unmerge is manager-only under `contact.identity.review.agency`; transactional repository rules preserve source records and audit history.
- Catalogue read is agent/manager; management is manager-only. Developer phone/email remain present in catalogue projections for both roles; **FIELD-05 remains an owner policy decision**. This review did not mask or expand those fields.
- No generic global-search, notification, calendar, finance, deal or employee-deactivation route was inferred from dormant repositories or historical matrices.

### BFF and route-composition reconciliation

- The active Local Admin BFF allowlist was compared with the Local Admin server's forwarding gate and Event Core HTTP dispatch. The mounted auth and CRM routes align for the first-slice surface reviewed. Contact detail is intentionally Event-Core-only and is not forwarded by Local Admin; no generic contacts collection route is exposed.
- With the Event Core proxy enabled, Local Admin's local-demo API is disabled rather than used as a fallback. The BFF forwards only explicit paths/methods/query keys, passes cookies and CSRF without persisting them, and does not forward browser identity headers.
- No new role/record-scope bypass or active BFF/Event Core route mismatch was identified in the reviewed source. This is a source finding only; it is not a claim that every route has passed current exact-head HTTP/browser/SQL negative acceptance.

### Lifecycle and acceptance boundary

- Available mounted employee actions remain login, first-login password change, admin agent provisioning, admin temporary-password reissue and logout/session restore.
- Activation/reset delivery handlers and employee deactivation/offboarding are not mounted in the HTTP/BFF product surface. Repository-level deactivation/revocation code does not make offboarding an available product action. Do not add or expose it without the separately required owner decision.
- MFA remains deferred for every first-slice role.
- Existing focused evidence remains as recorded in Release Control (including PR #300 auth/session PostgreSQL and runtime checks, PR #309 Chromium session-restore/logout acceptance, and the later Event Core PostgreSQL checks). No tests or workflows were rerun for this static review; broad L3 regression remains failed on its documented baseline set.

**Disposition:** bounded source review COMPLETE; dynamic/security acceptance NOT RUN by this review. Keep TASK-FIELD-01 and FIELD-05 open. Continue the remaining MVP-06 recovery and operational gates only with approved non-production evidence. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


## Current-main lifecycle correction after PRs #471–#474 — 2026-12-30

This addendum supersedes conflicting lifecycle/employee-offboarding statements in the 2026-12-28 static snapshot above. The earlier section remains historical evidence and must not be used as current route status.

- Current Event Core `server.mjs` composes `createEmployeeLoginRuntime()` and mounts login, first-login password change, logout, protected CRM, admin provisioning/reissue, admin deactivation and the admin-only agent directory through `createKeyHttpServer()`. Local Admin BFF forwards the explicit corresponding auth/CRM allowlist.
- Session restore is active: Local Admin reads the host-only `__Host-key_os_csrf` cookie into page memory and confirms the HttpOnly `__Host-key_os_session` with `GET /api/crm/me`. Server-side resolution validates opaque-token hash, revocation, absolute/idle expiry and active-user state; idle expiry slides only within the absolute lifetime.
- Logout is mounted and requires exact Origin plus session-bound CSRF for a live session. It revokes only the authenticated current session and clears both session and CSRF cookies. Expired/missing sessions are handled idempotently at the cookie boundary.
- First-login password transition is mounted and does not issue a normal session. Challenge hash/version/expiry checks, password replacement, challenge consumption and revocation of existing sessions are atomic. Admin deactivation likewise revokes sessions and outstanding challenges through the protected transactional offboarding path.
- Session rotation remains a tested atomic repository primitive only. No HTTP/BFF/UI renewal route invokes it; users reauthenticate after the bounded absolute lifetime. Do not describe rotation as an active user flow.
- PR #474 adds display-surface clearing for admin-issued/reissued one-time temporary passwords on expiry and tab hide; it does not erase clipboard contents or browser process memory.
- Existing lifecycle test inventory: session store 13 tests, login service 16, first-login repository 5, logout HTTP 4 and actual HTTP-server auth dispatch 13. Post-merge main run `52763835996` passed PostgreSQL 16 acceptance, runtime-role least-privilege, opaque-session tests and native Argon2id on Node 22.23.4/24/26. Structured baseline comparison found zero new failure identities across all six suite/runtime pairs; broad inherited suites remain baseline-red as Release Control records.

**Disposition:** the mounted first-slice lifecycle and current offboarding surface pass this bounded source/wiring/test review. This does not constitute production security approval, deployment acceptance or full-suite green. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


## Current-main lifecycle and trusted-principal status correction — 2026-12-30

This addendum supersedes the older current-main statements above that describe logout/session restoration, employee provisioning, deactivation or the admin directory as unmounted. It records source/wiring status only; it does not change owner-approved policy or convert the draft into production approval.

- Event Core currently mounts password login, first-login password change, logout, CRM, admin-only agent provisioning/temporary-password reissue, admin-only employee deactivation and admin-only agent directory read. Local Admin BFF forwards these routes through explicit path/method allowlists.
- The principal is reconstructed per request from the opaque server session and the authoritative active employee row/current role. Session and CSRF tokens are hash-only in PostgreSQL; idle and absolute expiry are enforced. Mutations require exact HTTPS Origin, JSON content type and session-bound CSRF. Logout revokes only the current session and clears both host-only cookies.
- The temporary-password first-login challenge is one-time, hash-only, expiry- and credential-version-bound. The employee creates the permanent password; the temporary password never creates a normal session. First-login change and admin deactivation revoke affected sessions transactionally.
- Admin deactivation is mounted and owner-approved. It denies self-deactivation and protects the last active admin. The admin directory is mounted and returns only the approved five-field projection for agent accounts, including inactive accounts. Neither workflow adds reactivation, role changes, deletion or a break-glass account recovery path.
- MFA remains deferred for every first-slice role. Public activation/reset delivery remains unmounted. The tested session-rotation primitive and policy-gated revoke-all primitive are not exposed through HTTP/BFF/UI.
- The current action policy has 22 explicit named capabilities; CRM record/resource scope remains independently enforced by repositories. Admin and operations have no routine CRM grants.
- Current-main post-merge evidence: run `52792450779` passed Event Core runtime-role least-privilege/full HTTP acceptance, Event Core and Local Admin PostgreSQL 16 matrices on Node 22.23.4/24/26, opaque-session and native Argon2id checks. Compatibility audit `52792450734` passed. Broad unit/contract suites remain baseline-red (Event Core 71, Local Admin 46); structured comparison against baseline `52527629421` found zero new failure identities across all six suite/runtime pairs.
- Remaining deployment/release gaps include production Origin/TLS/proxy/trusted-client configuration and secrets, approved production Argon2/session/rate-limit values, admin recovery/break-glass, independent backup/restore/failover and operational ownership. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

This reconciliation was a static source review reusing the cited acceptance evidence. It did not run tests, Actions, browser, PostgreSQL, migrations or deployment.

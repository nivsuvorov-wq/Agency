# KEY OS — D-04 trusted principal and HTTP boundary proposal

**Date:** 2026-11-01  
**Status:** OWNER-APPROVED CONTRACT / LOGIN+CRM SOURCE MOUNTED; LOGOUT+SESSION RESTORE NOT WIRED / RUNTIME ACCEPTANCE PENDING  
**Release boundary:** `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`  
**Scope:** Minimum trusted identity and HTTP security contract required before protected CRM routes can be mounted.

> This document turns inspected source facts into a reviewable proposal. It does not silently decide owner-controlled security policy, authorize route wiring, or approve production use. Items marked **OWNER DECISION REQUIRED** remain open until explicitly accepted.

## 1. Purpose and non-goals

D-04 defines how an authenticated employee becomes a trusted server-side principal and how that principal is protected at the HTTP boundary. It is deliberately narrower than the full D-03 credential/session lifecycle and D-05 action/resource permission matrix.

In scope:
- canonical principal semantics and provenance;
- server-side identity and role authority;
- request authentication failure semantics;
- cookie/session transport boundary;
- browser mutation request-integrity controls (Origin/CSRF);
- trusted proxy assumptions;
- ordering requirements before repository access;
- HTTP-level acceptance evidence.

Out of scope:
- login identifier, password policy, password hashing and enrollment/reset;
- MFA policy and recovery;
- exact session idle/absolute lifetime and revoke-all UX;
- first-slice action permissions and task transition graph (D-05);
- assignment/handoff, task recipient eligibility and contact identity migration;
- production deployment, secrets, domain/cookie values, or infrastructure procurement.

## 2. Verified source baseline (candidate source, not production runtime)

The following were inspected in the committed candidate tree:

1. `authz.mjs` exposes `createPrincipalResolver({ resolveSession, loadUser })`. It requires a session resolver and authoritative user lookup; validates a UUID user ID and a hash-shaped session identifier; rejects inactive users and unknown roles; freezes the principal; does not read browser identity headers itself.
2. The current principal shape is `{ userId, role, active, authMethod: 'host-session', sessionIdHash }`. The proposed neutral semantic value `server-session` is not implemented.
3. The current principal does not contain client-provided permissions. `hasPermission` denies when a permission policy is absent. Resource authorization requires a server-side checker and fails closed.
4. `crm-http.mjs` accepts an injected `resolvePrincipal`, `verifyMutationRequest` and `authorizeAction`. After merged PR #71, task status PATCH requires both the independent request-integrity guard and a named action authorizer for complete/cancel; generic PATCH rejects reopen. The handler remains unmounted. Merged PR #84 aligns the order with this proposal: request-integrity rejection occurs before invoking action authorization. Neither callback is wired to a production policy or actual Origin/CSRF implementation.
5. `task-scope-repository.mjs` now requires an injected transition policy and evaluates it after locking the task row inside the transaction. Missing, throwing or denying policy fails closed before update/audit. The acceptance callback is synthetic; no owner-approved transition graph or role grants are wired.
6. The active `http-server.mjs` currently handles health, form webhook, internal ingress and voice routes. It does not mount CRM HTTP handling, parse a CRM employee session cookie, or apply CRM Origin/CSRF middleware.
7. An isolated resolver proof exists under `spikes/postgres-session-resolver/`: it parses one opaque base64url cookie, hashes the token with SHA-256, and checks the session row is unrevoked/unexpired and the linked KEY user active. Its user loader reads role/active from `key_users`. This proof is not part of the candidate server composition and does not implement login/password verification, session issuance/rotation, idle expiry/last-seen, logout/revoke-all, cookie-setting, CSRF/Origin, rate limits, recovery/MFA or production wiring. The spike's cookie name and single absolute `expires_at` field are not approved product/deployment choices.
8. Existing unit/CI tests cover forged identity headers, invalid sessions, inactive users, dependency outages, role denial, independent request-integrity/action gates and task-transition rollback. Merged PR #87 adds an actual loopback HTTP negative test: lead-read and task-status mutation paths return generic 404 and are not forwarded to ingress; the static server-wiring guard also keeps CRM handlers unmounted. This proves route absence only. It does not establish a real browser cookie, actual Origin/CSRF, reverse-proxy behavior or a protected mounted-HTTP boundary. PR #87 CI #41308139223 passed all 12 jobs.

These findings describe repository code only. They do not establish deployed behavior.

## 3. Proposed canonical trusted principal

The application should construct one immutable principal after resolving a valid server-side session and loading the current employee record from the authoritative KEY OS user store.

Proposed minimum shape:

```js
{
  userId: '<authoritative KEY OS UUID>',
  role: 'agent' | 'manager' | 'admin' | 'operations',
  active: true,
  authMethod: 'server-session',
  sessionIdHash: '<non-secret session identifier hash>'
}
```

Requirements:
- `userId` comes only from the validated server-side session record and must match the authoritative user record.
- `role` and `active` come from the authoritative user store, never from browser fields, URL, body, headers or stale session claims.
- `sessionIdHash` is a non-secret correlation/revocation reference; raw cookie/session secret must never enter the principal, repository calls, URLs, logs or audit metadata.
- Principal is immutable and is created per protected request after successful resolution.
- No permissions array, team list, lead owner, assignee or client-supplied scope is copied into the principal.
- Every action permission and resource scope is evaluated server-side by D-05 policy and scoped repositories.

**OWNER DECISION REQUIRED — auth method label:** approve the proposed canonical value `server-session`, treating `host-session` as adapter wording only, or explicitly retain another single semantic value. Do not allow multiple spellings to drift across the codebase.

**OWNER DECISION REQUIRED — assurance metadata:** decide whether the first CRM slice contains any action requiring step-up authentication. Recommendation for the first slice is to omit an `assurance` field unless a concrete step-up use case and a verified mapping are approved. Never synthesize assurance from a role, raw claim or client request.

## 4. Authentication and authority semantics

For every protected request:

1. Resolve the opaque session from the server-controlled session store using the configured transport.
2. Reject absent, malformed, expired, revoked or otherwise invalid sessions as generic 401.
3. Load the user by the session's authoritative user ID from the canonical user store.
4. Reject missing, mismatched, inactive or unsupported-role users as generic 401.
5. Construct the principal from that authoritative record.
6. Evaluate the named D-05 action permission and SQL/resource scope separately.
7. Do not query or mutate CRM repositories if authentication or required authorization fails.

Dependency behavior:
- Invalid/revoked session or inactive/unknown employee: 401, generic body.
- Session store or authoritative user-store outage: 503, generic body; never misreport an outage as bad credentials.
- Authenticated but action/resource denied: 403, or a non-enumerating 404 where the resource contract requires concealment.
- Never expose SQL errors, session-store details, token material, user existence details or credential state in the response.

Freshness:
- Session revocation must be effective on the next protected request that resolves the session.
- Employee deactivation and role changes must be effective on the next protected request that reloads the authoritative user record.
- Do not cache positive authorization across requests unless an explicit bounded invalidation design is reviewed and accepted.

## 5. Session transport and cookie boundary

D-03 has approved native KEY OS employee accounts and Event Core ownership of credential verification and opaque server-side sessions. It has not yet approved the complete credential/session lifecycle or the browser transport details.

The first browser CRM implementation is expected to use an opaque, server-managed session cookie; the browser must not receive a reusable bearer token in localStorage, sessionStorage, URL parameters or JavaScript-readable persistent storage.

The following values are deliberately not invented here:
- cookie name and path;
- host-only versus domain cookie scope;
- `Secure`, `HttpOnly` and `SameSite` settings;
- session-cookie versus persistent-cookie behavior;
- exact idle and absolute expiry;
- rotation and revoke-all behavior;
- allowed public origin(s) and TLS termination topology.

**OWNER / IMPLEMENTATION DECISIONS REQUIRED:** approve these values together with D-03 credential lifecycle and the actual hosting topology before implementation. Secure-cookie requirements assume HTTPS in the real deployment; local test exceptions must be isolated to disposable test environments and must not weaken production defaults.

## 6. Browser mutation integrity: Origin and CSRF

Cookie authentication is ambient browser authority. Every state-changing CRM request must therefore pass request-integrity validation before any repository write.

Proposed minimum:
- configure an explicit exact allowlist of trusted browser origins from deployment configuration;
- compare the parsed request `Origin` against that allowlist; no substring, suffix, wildcard or reflected-origin matching;
- reject absent, `null`, malformed, opaque or non-allowlisted Origin values for browser mutations;
- require the expected JSON content type for JSON mutation routes;
- use a session-bound CSRF token for state-changing browser requests; compare it to server-side session state using a constant-time comparison;
- use `SameSite` cookie policy as defense-in-depth, not as the sole CSRF control;
- optionally inspect `Sec-Fetch-Site` as an additional signal, never as a replacement for Origin and CSRF validation;
- do not enable permissive credentialed CORS; no wildcard origins;
- perform these checks before body-driven mutation logic and before repository access;
- return a generic 403 and make zero domain/audit writes when validation fails.

**OWNER DECISION REQUIRED:** approve the proposed session-bound CSRF-token design or choose another documented, tested design. Exact trusted origins and cookie attributes must be supplied by the real deployment owner; they cannot be guessed from repository context.

## 7. Reverse proxy and network trust

The application must not infer identity from `X-User-Id`, `X-Role`, `X-Permissions`, `X-Forwarded-User` or similar headers. These are untrusted input unless a separately reviewed proxy-authentication architecture is explicitly approved; the initial native-session model does not require proxy-supplied identity.

If TLS terminates at a reverse proxy:
- define the exact trusted proxy hop(s) and network boundary;
- ensure the proxy strips inbound client-supplied forwarding/authentication headers and sets its own canonical forwarding metadata;
- ensure the Event Core listener is not publicly reachable around that proxy;
- trust forwarded scheme/host only from the configured proxy source;
- verify HTTPS externally and secure cookie behavior end-to-end.

Do not enable proxy trust from a generic environment boolean alone. A loopback bind check is not proof that a proxy strips headers or that the listener is inaccessible externally.

**OWNER / OPERATIONS DECISION REQUIRED:** document the actual topology and accountable operator before selecting proxy trust settings. If the app terminates TLS directly, record and test that topology instead.

## 8. Required HTTP middleware order

For a protected CRM route, the intended order is:

1. Route and method allowlist.
2. Request size and content-type validation.
3. Session extraction and server-side session validation.
4. Authoritative employee lookup and immutable principal construction.
5. For mutations: exact Origin and CSRF validation.
6. Named D-05 action permission check.
7. SQL-backed resource/ownership scope check.
8. Transactional repository command with locked revalidation of mutable ownership/state.
9. Atomic audit write with the domain mutation.
10. Generic response mapping and PII-safe operational logging.

No repository method may be invoked before the required authentication, request-integrity, action and resource checks. Repository commands must still enforce critical invariants transactionally; HTTP checks alone cannot close race conditions.

## 9. Required HTTP-level acceptance

Use synthetic employees and disposable PostgreSQL 16. Exercise the actual Node HTTP server, not only handler mocks.

Authentication:
- no cookie, malformed cookie, unknown session, expired session and revoked session → generic 401;
- inactive employee and role changed to a non-supported value → generic 401;
- session-store and user-store outage → generic 503;
- browser-supplied identity/role/permission headers do not alter the principal;
- raw session secret is absent from logs, URLs, responses and database fields.

Mutation request integrity:
- valid configured Origin + valid session-bound CSRF token → passes this gate;
- absent, `null`, malformed, hostile, suffix-lookalike or unconfigured Origin → 403;
- absent, malformed, wrong-session or replayed-invalid CSRF token → 403;
- rejected requests cause zero interaction/task/status/assignment/audit writes;
- credentialed CORS never reflects an untrusted origin.

Authority freshness:
- revoked session denied on the next request;
- deactivated employee denied on the next request;
- changed role is read from the authoritative store on the next request;
- dependency failure is distinguishable from invalid credentials without exposing details.

Boundary:
- direct client identity headers are ignored;
- spoofed forwarded headers cannot create a trusted identity or spoof secure origin;
- only the documented proxy path can reach the app when proxy termination is used;
- health and webhook routes retain their separately scoped behavior;
- protected CRM route remains absent until D-04, D-05 and all release gates are formally closed.

Concurrency and data:
- reassignment/deactivation concurrent with mutation cannot bypass locked repository revalidation;
- cross-agent resource tests prove list, detail, search and direct-ID scopes;
- failed auth/CSRF/permission paths do not leak resource existence or PII.

## 10. Decisions still required before implementation

| Item | Proposed default | Status |
|---|---|---|
| Canonical `authMethod` | `server-session`; adapter-specific `host-session` not exposed | OWNER DECISION REQUIRED |
| Assurance field | Omit for first slice unless a step-up use case is approved | OWNER DECISION REQUIRED |
| Principal permissions | Never include; evaluate named server-side policy per action | Existing safe baseline; preserve |
| Identity and role authority | Session user ID + authoritative user lookup per request | Existing safe baseline; preserve |
| Session revocation/deactivation | Effective on next protected request | Required behavior; verify in implementation |
| Browser session transport | Opaque HttpOnly server-managed cookie | Proposed; exact attributes open |
| CSRF | Exact Origin allowlist + session-bound token + SameSite defense-in-depth | PROPOSED; owner approval required |
| CORS | No wildcard; credentialed CORS only for explicitly approved origins if needed | Proposed restriction |
| Proxy trust | No identity headers; trust only a documented proxy/network boundary | Required; topology open |
| Error mapping | 401 invalid; 403 denied; 503 dependency outage | Existing baseline; preserve |

## 11. Stop conditions

Do not mount protected CRM routes, enable task status mutation, expose contact/lead writes, add assignment/handoff routes, run production migrations or promote release while any of the following is true:
- D-04 owner decisions above remain unresolved;
- D-05 action/resource matrix and task transition graph are incomplete;
- native credential/session lifecycle is incomplete;
- the actual HTTP server lacks cookie/session and Origin/CSRF enforcement;
- reverse proxy/TLS topology is undocumented;
- actual-server negative authorization and no-write tests are missing;
- repository ownership and transaction invariants are not independently enforced;
- pilot operations, backup/restore, monitoring, incident and rollback gates are incomplete.

**Current disposition:** this is a reviewable contract proposal only. It does not authorize implementation of a browser session, route mounting, deployment or production use. Release remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.


## 12. Owner decisions applied — 2026-11-01

The owner accepted the recommendations in this contract. This section supersedes earlier OWNER DECISION REQUIRED labels for the items below.

| Item | Approved decision | Remaining implementation gate |
|---|---|---|
| Canonical `authMethod` | `server-session`; `host-session` is adapter wording only | Update principal construction and tests |
| Assurance metadata | Omit in the first slice | Do not synthesize/copy claims |
| Session cookie | `__Host-key_os_session`, `Secure`, `HttpOnly`, `Path=/`, `SameSite=Lax`, no `Domain` | HTTPS; isolate test-only exceptions |
| CSRF / Origin | Exact configured Origin allowlist + session-bound synchronizer CSRF token + JSON content-type validation | Actual allowed origins are environment configuration; no wildcard credentialed CORS |
| Proxy trust | No implicit proxy trust; no proxy-supplied identity | Document and test real TLS termination, proxy hops, header stripping and listener reachability |
| Session expiry | Idle and absolute expiry both required | Numeric durations remain open pending workday, threat and hosting review |

D-03 decisions applied:
- Native KEY OS employee accounts; no external SSO dependency for the first slice.
- Separately assigned immutable username is the canonical login; verified work email is optional contact/recovery metadata, not the identity key.
- Admin-created account with one-time activation; employee sets own password. No public self-registration, shared/default passwords or administrator-visible final passwords.
- Argon2id password hashing; benchmark parameters on deployment hardware. Recommended minimum passphrase length 12; block common/compromised passwords. Validate maximum length and concrete library parameters before enabling real accounts.
- MFA mandatory for managers/admins before real CRM data; agents deferred in the first slice.
- Admin-triggered one-time reset/activation; admin cannot view or set the employee's final password.
- Offboarding/deactivation revokes all sessions. Abuse controls are required; exact thresholds remain deployment configuration.

Actual allowed Origin values and TLS/proxy topology are not established by repository evidence and must be supplied/verified in the target environment. This approval does not mount routes or change release status: remain INTERNAL_ONLY / NOT PRODUCTION APPROVED.

## Current-main reconciliation — 2026-12-24

This document remains an owner-approved security contract/proposal with implementation and acceptance gates; its dated source baseline and historical decisions are not current implementation evidence. Current main now composes employee login and mounts CRM handlers in the internal Event Core candidate. The employee authentication status record and current implementation catalog are the source for current source/wiring facts. Mounting routes does not establish a verified deployment boundary or production acceptance.

Superseding first-slice owner policy: MFA is deferred for every role. Password login issues the normal server-side session for agent, manager, admin and operations; the reserved MFA route returns `404 mfa_deferred`. The older MFA-mandatory-for-managers/admins statement in §12 is historical and superseded. Do not reintroduce it as a current gate or copy its historical route-unmounted claim into current status.

Still unresolved before any external exposure: exact production Origin values; TLS termination and trusted-proxy topology; inbound header stripping and listener reachability; approved numeric session lifetimes; concrete Argon2id parameters benchmarked on target hardware; rate-limit thresholds and operational response; secret provisioning/rotation; monitoring, backup/restore and incident response; and actual HTTP/security acceptance. This reconciliation authorizes no runtime, test, database, deployment or production activity. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

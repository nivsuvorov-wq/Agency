# KEY OS — identity and authorization wiring audit

**Status:** SOURCE AUDIT / READ-ONLY / INTERNAL_ONLY  
**Date:** 2026-10-31  
**Base:** PR #43 branch candidate archive, compared with the D-03/D-04 design drafts  
**Purpose:** identify exactly what the current candidate proves, what remains an interface proposal, and which gaps prevent protected CRM route activation.

## 1. Executive result

The candidate contains useful fail-closed authentication and resource-scope primitives, but it is not a complete authentication or authorization boundary. The opaque-session resolver is an isolated spike; the CRM handler factory is not mounted in the active server. The current code does not yet demonstrate a complete login/session lifecycle, browser CSRF/Origin defense, or an executable D-05 role-action policy across every mutation.

**No production readiness claim follows from unit tests of these primitives.** Keep CRM routes unmounted and release INTERNAL_ONLY until the HTTP, policy, session-lifecycle and database acceptance gates below are closed.

## 2. Inspected source

- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/authz.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-http.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/tests/authz.test.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/tests/crm-http.test.mjs`
- `spikes/postgres-session-resolver/README.md`
- D-03/D-04 contract and D-05 role/permission matrix on this branch.

This is a bounded source review of the listed files, not a deployment, production configuration, penetration test, or full repository re-audit.

## 3. Verified candidate behavior

### 3.1 Principal resolution

`authz.mjs`:
- requires injected `resolveSession` and authoritative `loadUser` dependencies;
- rejects malformed session user IDs and session-hash references;
- loads the KEY OS user by the session's user ID and checks exact ID match, active status and known role;
- distinguishes invalid credentials (401) from resolver/user-store dependency failure (503);
- returns a frozen principal with user ID, authoritative role, active flag, `authMethod: 'host-session'` and session hash;
- does not copy browser identity headers, raw cookies/tokens, email, or a client-supplied permissions array into the principal;
- evaluates permissions through a separate injected role-to-permission map; missing policy denies;
- exposes a separate object-access checker that must return explicit true and fails closed on missing checker or dependency error.

The unit tests cover forged identity headers, inactive/unknown/mismatched users, malformed sessions, invalid credentials, dependency outages, missing permission policy and object-access denial.

### 3.2 HTTP handler boundary

`crm-http.mjs` is a framework-neutral handler factory. Its source comment explicitly says it is not wired into `server.mjs`; a host must supply the trusted resolver and repositories.

The handler:
- applies manager-wide versus agent-assigned lead read repository methods based on the principal role;
- delegates task and contact reads to scoped repositories;
- accepts a task-status PATCH only when an injected `verifyMutationRequest` returns true;
- passes the principal to the task repository, which is responsible for scoped mutation;
- does not import or call `hasPermission` / `requirePermission`, accept a permission-policy dependency, or name an action permission for task-status mutation.

The task repository adds an important independent safeguard: status mutation is disabled unless constructed with an explicit policy, and the only supported policy is `task_assignee`. Under that policy, SQL requires `assigned_to = actor`; read visibility through current lead ownership does not grant status mutation. The repository unit tests cover missing policy, assignee-only SQL scope and audit rollback. However, the handler does not prove which policy the injected repository was constructed with, and the policy is not represented as a named D-05 permission at the HTTP boundary.

**Interpretation:** `verifyMutationRequest` may protect request integrity (e.g. CSRF), but its name/signature do not prove an RBAC check. The repository-level `task_assignee` guard is real and must be preserved; it does not close the broader D-05 policy-wiring gap. Do not count the mutation verifier as permission enforcement without a separately specified and tested contract.

The handler exposes no assignment/reassignment route, manager handoff-preview route, interaction-creation route, user-administration route, export route or audit-reader route. A separate review of `crm-repository.mjs` found a further pre-route blocker: `recordInteractionAndCreateTask` verifies that the actor is active and that the lead/contact pair exists, but does not verify that the lead is currently assigned to that actor. It accepts `actorId` as a command field and enforces self-only follow-up assignment, but the caller must derive actor ID from the trusted principal. Before exposing an agent interaction command, add a transactional lead-owner predicate/lock and a race test against reassignment. This is a candidate source gap; the handler is currently unmounted. The task status allowlist is technical input validation; it is not an approved task-transition policy. The candidate accepts transitions from any allowed status to any other allowed status (including reopening completed/cancelled tasks); this is an implementation behavior, not an owner-approved rule. Track the transition graph, per-transition capability and concurrency with handoff in [Issue #47](https://github.com/nivsuvorov-wq/Agency/issues/47). The inspected task repository has only agent-scoped list/detail reads; it has no narrow manager query for the minimal open tasks of one lead. A future manager handoff preview must be a dedicated `lead.reassign`-scoped read, not general manager task access. The task repository also has no approved status-transition graph; reopening/cancellation rules remain open. The inspected repository accepts `open`, `completed` or `cancelled` but does not encode a transition graph or role-specific reopening/cancellation rules. AUTH-10 remains open.

## 4. Contract mismatches and open points

1. **Authentication method label:** the design contract uses `server-session`; the candidate principal emits `host-session`. The code label describes the current injected host adapter, while the contract label describes the intended provider-neutral application session. Select one canonical semantic value and define any adapter-specific metadata separately. Do not silently claim they are equivalent.
2. **Assurance metadata:** the proposed principal includes `assurance`; the current principal does not. No verified source currently establishes an assurance level. Do not invent a value or copy untrusted/raw IdP claims. Either define a verified normalized assurance contract from the selected authentication authority or remove the field from the minimum principal until it is needed and supported.
3. **Permission representation:** the candidate's no-permissions-array approach is safer than a mutable permission list copied into a principal. Keep role/employee identity in the principal and resolve each action through a server-side policy; document this explicitly in the D-04 decision register.
4. **Permission-policy wiring:** the primitive `hasPermission` exists, but the inspected HTTP factory does not wire a policy into mutation handlers. A pure helper and its unit tests do not prove route enforcement. The task repository's explicit `task_assignee` mutation guard is an implemented narrow control, but its configuration is not surfaced or verified by the HTTP handler.
5. **Session lifecycle:** the spike does not implement login, session issuance, rotation, idle timeout/last-seen enforcement, logout/revocation endpoints, cleanup/retention, cookie-setting, CSRF/Origin middleware, rate limits, recovery or MFA.
6. **Browser boundary:** the current handler accepts an abstract request object. The inspected files do not prove host-only Secure/HttpOnly cookie settings, trusted proxy header stripping, explicit allowed origins, CSRF-token validation, restrictive credentialed CORS or deployment TLS.
7. **Role/action scope:** D-05 is incomplete. Manager-wide lead read is owner-decided, but it must not imply contact details, task-wide read, task mutation, exports, user management or system administration.

## 5. Required closure sequence

| Gate | Evidence required | Stop condition |
|---|---|---|
| D-03 authority | Confirm the agency's actual employee identity system and hosting/data constraints; select one authority only after comparison | No provider/authority or accountable lifecycle owner |
| Session lifecycle | Issuance, secure cookie, rotation, expiry, logout, revoke-all, offboarding and recovery design plus tests | Any raw token exposure, missing revocation, or incomplete lifecycle |
| Browser request integrity | Actual HTTP integration tests for Origin, CSRF, content type, CORS and proxy trust | Any untrusted identity header or cross-origin mutation accepted |
| D-04 principal | Canonical auth-method value; authoritative user/role source; verified session state; assurance decision; immutable request principal | Client-controlled identity/role or invented assurance |
| D-05 action policy | Explicit action matrix and policy implementation; positive and negative route tests for every mounted mutation; verify repository policy wiring at HTTP boundary | Any mutation relies on role name, UI hiding or ambiguous verifier semantics |
| Resource scope | SQL acceptance for list/detail/search/count and each linked resource; non-enumerating denial | Cross-agent lead/contact/task/history disclosure |
| Route activation | Actual active-server wiring reviewed; end-to-end tests through the real host | Handler factory or resolver tests presented as production route proof |

## 6. Minimal first-slice policy surface

Do not complete every role/action in one pass. For the first agent/manager CRM slice, define only:
- agent: read currently assigned leads; read contact through an assigned lead; read tasks as task executor OR current lead owner; task mutation only after its own transition capability is approved;
- manager: read all agency leads, including unassigned; later invoke only the dedicated assignment/handoff command once identity and action policy are accepted. Its preview must expose only allowlisted fields for open tasks of the one lead being reassigned;
- admin/operations: no CRM client-data access by default.

Keep search, exports, contact merge, audit read/export, user administration and system settings outside the first slice unless a specific use case and permission are approved.

This is a least-privilege implementation recommendation, not an expansion of owner-approved policy.

## 7. Decision boundary

- D-01 backend ownership: OWNER-DECIDED (Event Core only).
- D-02 one agency / one legal entity: OWNER-DECIDED.
- D-03 identity/session authority: OPEN.
- D-04 trusted principal: PROPOSED; canonical auth-method label and assurance treatment need reconciliation.
- D-05 action permissions: PARTIALLY DECIDED; no complete executable action policy is demonstrated by the inspected HTTP handler.
- D-06 assignment lifecycle: owner-approved business behavior; implementation remains gated.
- D-07 task assignee/visibility/per-task handoff: OWNER-DECIDED; eligible recipient role set and mutation policy remain open.

No application source, SQL migration, schema, active route, production configuration or data was changed by this audit.


## Current-main reconciliation — 2026-12-24

This 2026-10-31 PR43 candidate audit is historical. Main now composes the Event Core employee-login/session runtime and mounts the CRM HTTP handler through server.mjs; first-slice-crm-runtime.mjs wires CRM, lead assignment, catalogue and Buyer Matching repositories. The statements above that the CRM handler is unmounted and no login/session lifecycle exists describe the inspected 2026-10-31 snapshot, not current main.

Current main still does not provide the full employee account lifecycle UI/API, MFA is owner-deferred, and calendar/showing, deal lifecycle, Finance, attachments and generic workflow routes are not mounted. The current authorization/action matrix and source manifest are authoritative. No production acceptance is implied; tests/Actions/browser/PostgreSQL remain NOT_RUN for this inventory. Current product label: PUBLIC repository / INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

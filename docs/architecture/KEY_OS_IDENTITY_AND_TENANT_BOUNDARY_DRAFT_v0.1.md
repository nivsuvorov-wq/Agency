# KEY OS — identity and agency access boundary contract

**Version:** Draft v0.1  
**Date:** 2026-10-31  
**Status:** PROPOSAL / NOT OWNER-APPROVED / INTERNAL_ONLY  
**Related:** `KEY_OS_CANONICAL_DATA_MODEL_DRAFT_v0.1.md`, `KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md`, `KEY_OS_CANONICAL_SOURCE_MAPPING_2026-10-31.md`.

This is a technical proposal for review. The owner has already decided (2026-10-31) that KEY OS serves one agency through one legal entity, not a multi-tenant SaaS. This draft does not select an identity provider, authorize production schema changes, or enable protected routes.

## 1. Security objective

Every protected request must resolve to exactly one trusted employee principal before accessing agency business data. Resource-level access is then checked against the approved role/permission and ownership policy.

The security boundary is server-side. Browser-supplied identity, role, assignee and permission fields are data to validate, never proof of authority.

## 2. Proposed trusted principal

A successful authentication/session resolution should produce an immutable principal with at least:

| Field | Meaning | Source |
|---|---|---|
| `userId` | Global human account ID | Authoritative user store |


| `role` | Role within the agency | Authoritative employee account / role store |
| `sessionIdHash` | Non-secret session reference | Verified server-side session |
| `authMethod` | KEY OS authentication boundary (`server-session`) | Verified server-side session context |
| `active` | Principal is currently valid | Revalidated user account state |

Do not accept any of these fields from JSON body, query string, localStorage, unsigned cookies or arbitrary headers.

**Permission-model clarification:** the principal does not carry a client-provided or blindly copied `permissions` array. The current Event Core candidate evaluates each action through `hasPermission(principal, permission, permissionPolicy)`; the policy is injected server-side and absence of a policy denies the action. Keep authorization as a per-action server-side decision unless a separate reviewed contract introduces a versioned effective-permission snapshot. IdP groups/claims do not directly grant CRM capabilities.

The candidate currently labels `authMethod` as `host-session`. The provider-neutral contract should describe the KEY OS authentication boundary as `server-session`; the upstream IdP/protocol and verified assurance are separate authentication context, not a browser-controlled principal field. This is a proposed naming clarification, not a claim that the current source has been changed.

## 3. Proposed request trust chain

1. **Transport boundary:** TLS at the public edge; backend reachable only through approved ingress.
2. **Session extraction:** read an opaque cookie or approved bearer credential. Do not accept a user ID as a substitute for authentication.
3. **Session validation:** hash the presented opaque token and locate its server-side session; verify not revoked, idle expiry, absolute expiry and user state.
4. **Employee authorization:** load the employee's active role and permissions from the authoritative store; deny access if the account is disabled or the role is unknown.
5. **Principal creation:** build and freeze the principal from server-side records.
6. **Request protection:** for cookie-authenticated mutations, verify CSRF token and exact Origin/Host policy. Reject missing/invalid mutation protection.
7. **Permission evaluation:** check action permission and resource-level access.
8. **Repository query:** include actor and resource-scope predicates in SQL. Never load broad rows and filter only in UI or JavaScript.
9. **Atomic mutation:** domain write, audit event and any assignment/history event commit in one transaction.
10. **Response:** return minimal fields; inaccessible resources should not disclose existence or versions.

## 4. Session lifecycle requirements

If native opaque sessions are selected:

- Generate cryptographically random tokens with sufficient entropy.
- Persist only a one-way digest (the current draft uses 32-byte SHA-256 digests); never persist raw session or CSRF tokens.
- Bind session to the employee user; load current role and permissions server-side on protected requests.
- Verify idle and absolute expiry server-side.
- Rotate session after authentication and privilege/context changes.
- Revoke on logout, password reset, account suspension/deactivation and security events.
- Provide revoke-all-sessions capability for account compromise and offboarding.
- Do not silently refresh an expired or revoked session.
- Update last-seen metadata safely under concurrent requests.
- Keep session identifiers out of logs and analytics.
- Use secure cookie flags (HttpOnly, Secure, SameSite) and explicit CSRF/Origin protection for browser mutations.

The current Local Admin `auth_sessions` migration is only a schema draft. There is no active login/session resolver, credential lifecycle or revocation service in the inspected runtime.

## 5. Single-agency and employee account boundary

- Each employee has one active agency account in the current model; multiple legal entities and organization switching are out of scope.
- Business tables do not require `organization_id` solely for hypothetical tenant isolation.
- Assignment targets must be active employees permitted by the task/lead assignment policy.
- User status and current role/permissions are rechecked on protected operations; cached permissions must not outlive revocation.

## 6. Authorization model

Prefer permission checks over scattered role-name comparisons.

Example permission names (proposal only):
- `lead.read.assigned`, `lead.read.organization`
- `lead.create`, `lead.update.assigned`, `lead.assign`, `lead.reassign`
- `contact.read.assigned`, `contact.search.organization`, `contact.merge`, `contact.export`
- `activity.create`, `activity.read.assigned`
- `task.create`, `task.read.assigned`, `task.update.assigned`, `task.reassign`
- `audit.read.organization`, `audit.export`
- `user.invite`, `user.suspend`, `user.role.change`
- `integration.configure`, `integration.ingest`, `integration.replay`

Rules:
- Unknown permission denies.
- Unknown role denies.
- Resource access is evaluated in SQL or through a trusted repository access checker.
- Agent scope is assigned leads and only related records.
- Manager agency-wide lead scope is owner-approved; admin access to CRM records remains deny-by-default until each action/resource permission is explicitly approved. No tenant/organization selector exists in the single-agency model.
- Viewer/operations remain denied until their permission sets are defined.
- Client-side visibility never grants access.

## 7. Database privilege boundary

Application-level predicates are mandatory. Additional database controls should include:

- Separate migration/schema-owner role from runtime application role.
- Runtime role does not own business or audit tables.
- Runtime role has only required SELECT/INSERT/UPDATE privileges; audit rows are append-only to the runtime role.
- Runtime role cannot ALTER/DROP tables, disable triggers or truncate audit tables.
- No production superuser credentials in application environment.
- Optional PostgreSQL RLS may add defense in depth, but does not replace application scope checks.
- Migration role access is restricted, logged and not available to normal API processes.

A trigger alone is not full audit immutability if the application connection owns the table or can alter/disable the trigger.

## 8. Audit contract

Every sensitive mutation should append an audit event in the same transaction as the business write.

Minimum envelope:
- organization ID;
- actor user ID (or an explicit system/service identity);
- action/event type;
- entity type and ID;
- timestamp;
- request/correlation ID;
- allowlisted before/after diff or safe details;
- source (UI, integration, background job) where useful.

Do not include passwords, session tokens, raw provider payloads, audio, full notes or duplicate phone/email values by default. External delivery attempts and human activities are separate records, not substitutes for audit events.

## 9. Service identities and external webhooks

External integrations do not impersonate a human agent.

- Resolve provider credentials to the configured agency integration and a narrow set of event types on the server.
- Never derive actor, ownership or permissions from a provider payload.
- Use a dedicated service identity or integration principal.
- Make idempotency keys provider/source scoped.
- Audit configuration changes and privileged replay operations.
- Redact secrets and payload PII from logs.

## 10. Voice transcription boundary

The current Event Core voice handler can accept an `x-authenticated-user` header when `VOICE_TRUST_PROXY_AUTH=true`. The maintained candidate now invokes `assertSafeVoiceProxyBinding()` before `server.listen()`: when proxy trust is enabled, `HOST` must be `127.0.0.1`, `::1` or `localhost`; wildcard, private and public bind values fail startup. Unit tests cover the loopback-only rule.

This is a narrow same-host boundary, not proof that the proxy itself is trusted. Before enabling proxy trust:
- the same-host proxy must strip inbound `x-authenticated-user` and inject it only after session validation;
- remote/container proxies require a separately reviewed source-IP/network allowlist and are not supported by this guard;
- add CSRF/Origin protection for browser-triggered calls;
- rate-limit by verified principal and add global abuse controls;
- approve consent, external provider processing, retention and user disclosure for audio.

Until those controls are implemented and tested, keep `VOICE_TRUST_PROXY_AUTH=false`.

## 11. Error and observability contract

Suggested status mapping:
- 401: missing/invalid/expired/revoked authentication;
- 403: authenticated principal lacks permission;
- 404: resource not found or intentionally hidden because it is outside the principal's scope;
- 409: optimistic concurrency or idempotency conflict;
- 422: validly authenticated request with invalid business input;
- 429: rate limit;
- 503: temporary persistence/auth provider outage.

Do not return SQL errors, stack traces, provider payloads, session details or resource versions or ownership details. Log request ID, route, action, outcome and latency with allowlisted identifiers; redact contact PII and secrets.

## 12. Required acceptance matrix

| Scenario | Expected result |
|---|---|
| Missing, malformed, expired or revoked session | 401; no business query |
| Disabled employee account | 401/403; no business data |
| Organization suspended | Deny all protected access |
| Forged user/role/assignee/permission fields | No change to principal |
| Client attempts to select an arbitrary organization/scope | Ignore or deny; scope is not client-selectable |
| Agent A reads Agent B lead/contact/task by list and direct ID | No data returned; no existence leak |
| Agent attempts reassignment | 403; no state or audit change |
| Manager reassigns to inactive or policy-ineligible employee | 403/422; no state change |
| Cross-user lead/task access | Deny unless explicitly allowed by approved resource policy |
| Audit insert fails during mutation | Entire domain transaction rolls back |
| Runtime DB role updates/deletes/truncates audit | Database denies |
| Forged proxy identity header from untrusted source | Deny |
| CSRF or invalid Origin on cookie-auth mutation | Deny; no state change |
| Duplicate webhook delivery | Idempotent within provider/source scope |
| Concurrent interaction/task retry | One logical result; one audit event |

## 13. Current implementation status

- Local Admin active server: loopback + Local JSON demo; no runtime auth.
- Local Admin PostgreSQL repository and organization/auth migrations: draft-only; repository constructor expects trusted actor/organization context.
- Event Core auth primitives and CRM handler factory: fail-closed but disconnected from running server.
- Event Core CRM SQL: single-agency, no organization/membership scope. This matches the owner decision; remaining control is employee/resource authorization.
- Event Core audit trigger: protects against accidental row mutation but lacks production role separation.
- Voice proxy-header trust: startup now fails closed unless the service binds to loopback when proxy trust is enabled; remote/container proxy allowlisting, trusted session integration, header stripping verification, CSRF/Origin, rate limits and privacy/consent remain open.

**Release remains INTERNAL_ONLY.** This draft must be reviewed and approved before implementing a canonical session adapter or mounting protected CRM routes.

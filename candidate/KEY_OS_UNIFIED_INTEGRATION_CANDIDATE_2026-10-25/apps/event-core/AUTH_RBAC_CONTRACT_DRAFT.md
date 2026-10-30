# KEY OS — Authentication and RBAC Contract (Draft)

**Status: DRAFT / NOT APPROVED / INTERNAL_ONLY.** This is an architecture proposal, not a claim that authentication exists. It must be reconciled with the actual host application's session system before implementation. No CRM HTTP routes are enabled by this document.

## 1. Security invariants

1. Deny by default: a request has no permissions unless a trusted server-side session resolves to an active `key_users` record and every required policy check passes.
2. The browser must never choose `actorId`, role, team, ownership, or permission. Those values are derived server-side from the authenticated principal and authoritative records.
3. The server does not trust identity headers supplied directly by a browser. If a reverse proxy supplies identity headers, the service must be private-network-only, the proxy must strip incoming copies, and only the proxy may inject verified values.
4. Every mutation validates object access and field-level permissions in the server, not only in the UI.
5. Return generic 401/403/404 responses without PII; do not reveal whether an inaccessible contact exists.
6. Session expiration, disabled user, malformed principal, unknown role, missing permission, and unavailable authorization service all fail closed.
7. No public CRM route until authentication, CSRF protections for cookie sessions, TLS, rate limits, audit events and role/ownership tests are implemented.

## 2. Principal contract

Trusted request context after authentication:

```js
{
  userId: "<key_users.id UUID>",
  role: "agent | manager | admin | operations",
  active: true,
  authMethod: "host-session",
  sessionIdHash: "<non-reversible identifier for audit correlation>"
}
```

`role` and `active` must be loaded from the server-side user record or verified claims with a defined synchronization policy; never accept them from request JSON. Prefer a stable `userId` foreign key over email or display name. Do not log cookies, bearer tokens, raw session IDs, or PII.

## 3. Proposed permissions matrix — needs owner approval

| Capability | Agent | Manager | Admin | Operations |
|---|---|---|---|---|
| Read assigned contacts | Yes | Yes, team scope | Yes, if operationally required | No by default |
| Read unassigned contacts | No | Team scope only | Yes, with audit | No by default |
| Create interaction on accessible contact | Yes | Yes | Yes, with audit | No |
| Create next task | Yes, assigned to self or permitted teammate | Yes, team scope | Yes, with audit | No |
| Reassign tasks | No, except own task if approved | Team scope | Yes | No |
| Change role/activate user | No | No | Yes, with audit | No |
| Export contact PII | No by default | No by default | Explicit separate permission | No |
| View aggregate operational metrics without PII | Own metrics | Team metrics | Organization metrics | Limited operational metrics |
| Manage integration configuration/secrets | No | No | No by default | Separate scoped permission, secret values never read back |

This matrix is intentionally conservative. Team boundaries, admin visibility, reassignment rules, export permissions and the Operations role's exact remit are unresolved business decisions. A UI label is not an authorization policy.

## 4. First CRM command policy

For `recordInteractionAndCreateTask`:
- authenticated principal must resolve to an active `key_users` row;
- `actorId` is set from the principal, not the body;
- contact must exist and be visible to the principal under the approved ownership/team policy;
- optional lead must belong to that contact and also be visible;
- assignee must be active and the principal must have permission to assign to them;
- channel, direction, priority, due date and text limits are validated server-side;
- interaction and next task commit atomically;
- idempotency key is scoped to the authenticated actor and operation;
- every successful mutation records an audit event with actor, object IDs, operation, timestamp and request correlation ID, but not raw PII or notes by default.

## 5. Required route and middleware order

1. Enforce TLS at ingress and request/body limits.
2. Resolve trusted session/token; reject unauthenticated requests.
3. Enforce CSRF for cookie-based browser sessions; validate Origin where applicable.
4. Load active user from the authoritative user store.
5. Apply rate limits.
6. Parse and validate request body.
7. Authorize capability and object scope.
8. Execute transactional repository command.
9. Write redacted audit record in a reliable transaction/outbox strategy.
10. Return a minimal response with correlation ID; never return notes or contact PII unnecessarily.

## 6. Required tests before routes can be enabled

- no credentials -> 401;
- invalid/expired/revoked session -> 401;
- disabled user -> denied;
- forged `actorId`, role, owner/team in body -> ignored and cannot escalate;
- unknown role / missing permission -> denied;
- agent reading or mutating another agent's contact -> denied;
- manager crossing team boundary -> denied;
- inactive assignee -> denied;
- CSRF failure on cookie-authenticated mutation -> denied;
- unauthorized requests create no DB rows;
- inaccessible object does not leak existence or PII;
- audit records exist for allowed and denied sensitive operations, without secrets/notes;
- auth service/database unavailable -> fail closed;
- repeated mutation with same idempotency key returns same result;
- interaction + task either both commit or neither commits.

## 7. Decisions required before implementation

1. What is the real host application/session provider and how does it establish a trusted identity?
2. Are agents isolated by assignment, team, office, or some combination?
3. Can managers see every contact in their team and can they reassign tasks?
4. What may administrators access, and who can export personal data?
5. What exactly is the Operations role permitted to do?
6. What is the authoritative source for user activation and team membership?
7. What is the retention/deletion policy for interaction notes and audit events?

Until these are answered and tested, the CRM repository stays internal-only and must not be exposed over HTTP.

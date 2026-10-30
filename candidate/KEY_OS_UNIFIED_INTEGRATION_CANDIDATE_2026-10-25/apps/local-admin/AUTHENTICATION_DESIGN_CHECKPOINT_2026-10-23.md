# KEY OS — Authentication design checkpoint

**Status:** `INTERNAL_ONLY`  
**Decision:** own email + password accounts with server-side sessions.  
**Scope of this checkpoint:** design documents and acceptance criteria only; no authentication code wired into the HTTP runtime.

## Added documents

- `docs/security/AUTHENTICATION_ARCHITECTURE_DRAFT.md` — target flow, password hashing, opaque server-side sessions, cookie policy, account lifecycle, CSRF, rate limits, trusted AuthContext, RBAC, audit and implementation order.
- `docs/security/AUTHENTICATION_ACCEPTANCE_CHECKLIST.md` — testable release gates across credentials, sessions, CSRF, authorization, PostgreSQL, operations and security review.
- `docs/security/AUTHENTICATION_THREAT_MODEL.md` — threats, controls and required evidence.

## Important existing limitations

- `src/server.mjs` still uses `LocalJsonRepository` and exposes demo API endpoints without authentication; it is loopback-only and intended for synthetic data.
- The PostgreSQL repository and schema remain drafts, not wired into the HTTP runtime.
- No live PostgreSQL/browser security acceptance has been performed in this checkpoint.
- Session lifetime values in the architecture are proposals, not owner-approved policy.
- Role permissions beyond the explicitly recorded preliminary lead-access rules remain open decisions.

## Gate

Do not connect auth to production or use real client data. The next implementation phase requires approval of timeout and account-recovery rules, then a new migration, password/session services, deny-by-default middleware, full authorization integration and real database/browser tests. `INTERNAL_ONLY` remains mandatory until all acceptance gates pass and the owner explicitly approves a release.

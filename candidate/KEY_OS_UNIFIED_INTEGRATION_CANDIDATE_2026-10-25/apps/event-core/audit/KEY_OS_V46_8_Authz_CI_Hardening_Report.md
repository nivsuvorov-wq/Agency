# KEY OS V46.8 — AuthZ primitives and CI hardening

**Status:** INTERNAL_ONLY. Not deployed. CRM routes remain disabled.

## What changed

1. Added `server/src/authz.mjs` with injected trusted-session resolution and authoritative user lookup. The module does not parse client-supplied identity headers, fails closed on session/user-store errors, rejects inactive users and unknown roles, freezes the principal, and exposes a trusted actor ID.
2. Added a deny-by-default permission helper. Permissions are only granted when an explicit policy is injected; no business role matrix was silently promoted from draft to approved policy.
3. Added five unit tests covering trusted principal construction, malformed/missing sessions, inactive/unknown/mismatched users, auth-store failure, default-deny authorization, and trusted actor ID validation.
4. Added `.github/workflows/key-os-candidate-ci.yml` with separate unit/build and disposable PostgreSQL acceptance jobs.
5. Updated `server/README.md` to document the limits and the new gates.

## Verification in this environment

- `cd server && npm test`: **21/21 passed**.
- Root `npm test`: **passed**, including candidate integrity, static analysis, runtime smoke, regressions, and the 21 server tests.
- Root `npm run build`: **passed**; component integrity and release integrity passed.
- Build output SHA256: `32b1567e8da1e4f3a28f21c10c8ad976dbe596c6490569fc2fd8f9ee61df2802`.
- PostgreSQL integration suite: **NOT RUN**. Docker and the Node `pg` dependency are not available in this execution environment. CI is configured to run it, but until that workflow executes successfully, PostgreSQL locking, migration behavior, rollback, and concurrent idempotency remain unverified.

## Deliberately not done

- No CRM HTTP route was added or enabled.
- No session provider or proxy trust configuration was invented.
- No RBAC policy was treated as approved. Team boundaries, contact visibility, task reassignment, export permissions, Operations scope, and audit/retention policy remain open decisions.
- No production deployment or production data access occurred.

## Acceptance criteria for next gate

1. Identify and document the actual host session/authentication mechanism.
2. Approve ownership/team scope and the role-permission matrix.
3. Connect the trusted session adapter and user lookup to the real server-side source of truth.
4. Add CSRF, rate limits, object-level authorization, audit/outbox and denied-request tests.
5. Obtain a green run of the disposable PostgreSQL acceptance workflow.
6. Keep `INTERNAL_ONLY` until security review and production QA are explicitly complete.

# KEY OS — employee account lifecycle integration gap

**Date:** 2026-12-11  
**Status:** repository/service primitives exist; authenticated HTTP and UI lifecycle are not composed  
**Current repository/product status (2026-12-24):** `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. The original `INTERNAL_ONLY` release label describes the 2026-12-11 snapshot and is historical.

## Executive finding

The current branch can authenticate an already provisioned employee and enforce manager/admin MFA before issuing a full session. It does not yet provide the complete employee lifecycle required to operate a real agency team from the product UI.

This is not a reason to create a second identity store. Event Core remains the only employee identity and credential owner.

## Owner-approved requirements

D-03 in `docs/architecture/REPOSITORY_STATUS.md` §11.11 records the owner-approved first-slice policy:

- native KEY OS employee accounts with immutable assigned usernames;
- administrator provisioning and one-time employee activation;
- Argon2id password hashing, benchmarked on deployment hardware;
- minimum passphrase length 12 and a common/compromised-password block;
- administrator-triggered password reset without the administrator seeing the final password;
- offboarding revokes all sessions;
- manager/admin MFA is mandatory before real CRM data; agents are deferred in the first slice.

## Current source evidence

### Present

- `employee-credential-repository.mjs` implements `provisionEmployee`, one-time activation token issue/complete, password-reset token issue/complete, and `deactivateEmployee`. The repository accepts explicit authorization policies and an injected password policy/hasher.
- `employee-login-runtime.mjs` composes credential lookup, Argon2id verification, login rate limiting, opaque sessions and manager/admin TOTP MFA.
- `employee-mfa-repository.mjs` supports TOTP enrollment, verification, counter replay protection and state lookup.
- `first-manager-bootstrap.mjs` is a local-only, one-time first-manager utility. It is not a team provisioning interface.

### Missing from the mounted product path

- Event Core `server.mjs` does not compose `employee-credential-repository.mjs` into an employee credential runtime or mount an employee lifecycle HTTP handler.
- There are no mounted admin-only endpoints for provisioning, issuing activation/reset tokens or deactivating an employee.
- There are no anonymous one-time-token endpoints for employee activation and password reset in the HTTP server.
- Local Admin's authenticated workspace has an agent directory read path, but no employee provisioning, activation, reset or offboarding UI.
- The runtime has no production password-policy implementation that enforces the approved common/compromised-password block. Repository tests inject a simple minimum-length predicate only.
- No activation/reset token delivery provider or operator handoff runbook is implemented.
- MFA is TOTP-only. The current MFA repository/HTTP handler has no recovery-code flow or admin-controlled MFA reset/re-enrollment operation.

## Required implementation sequence

1. Compose an Event Core employee-credential runtime over the canonical pool, using the existing repository. Keep credential writes out of Local Admin.
2. Implement an explicit HTTP contract:
   - admin-only provision employee;
   - admin-only issue one-time activation token;
   - anonymous activation by valid one-time token;
   - admin-only issue one-time password-reset token;
   - anonymous password reset by valid one-time token;
   - admin-only deactivate employee, atomically revoking outstanding tokens and sessions.
3. Enforce exact Origin, JSON content type, request-size limits, rate limiting, idempotency, and shared audit on all relevant mutations. Return one-time tokens only in the intended response and never log them.
4. Implement a password policy that satisfies the owner-approved minimum length and common/compromised-password block. Do not silently substitute a length-only check. Select and document the breach-check mechanism and its external-data/privacy behavior before wiring it.
5. Define how activation/reset tokens reach employees. If delivered out-of-band by an administrator, document expiry, single-use, secure handoff and audit requirements; otherwise select and approve a delivery provider.
6. Decide the MFA recovery policy for managers/admins (e.g. admin-controlled reset with strong audit and session revocation versus one-time recovery codes). Do not invent a recovery bypass.
7. Add positive/negative PostgreSQL tests, then browser acceptance for provision → activation → login → MFA → reset → logout/offboarding.

## Security and scope constraints

- Only Event Core may mutate employee identity or credentials.
- Administrator provisioning is the approved first-slice policy; do not grant manager or agent provisioning by role-name inference.
- Never expose password hashes, final passwords, raw session tokens, raw activation/reset tokens in logs, or credential material in generic CRM notes.
- A password reset must not let an administrator choose or observe the employee's final password.
- Deactivation must revoke active sessions and outstanding one-time tokens.
- No real employee accounts or production credentials may be created while the release remains `INTERNAL_ONLY`.

## Open decisions that block the final implementation

The high-level D-03 policy is approved, but the following implementation details are not yet selected:
- exact local or external mechanism for the common/compromised-password block;
- activation/reset token delivery and operator handoff;
- manager/admin MFA recovery/reset method;
- whether a second active admin or owner approval is required to deactivate the last active admin.

No employee lifecycle code, migration, production account or secret was changed as part of this audit.


## Current-main reconciliation — 2026-12-24

Main now composes employee login and opaque-session handling, but it still does not compose employee-credential-repository.mjs into a full employee lifecycle HTTP/UI. Provisioning, activation/reset delivery, deactivation/offboarding and session revocation workflows are not available as a complete Local Admin lifecycle. The source and unit tests are not equivalent to a mounted operator workflow.

The original statement that manager/admin MFA is mandatory before real CRM data reflects an earlier policy proposal; MFA is currently DEFERRED BY OWNER and must not be enabled implicitly. The current release remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No employee accounts, secrets, database or production data were changed; tests/Actions/browser acceptance remain NOT_RUN.

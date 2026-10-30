# KEY OS V46.8 — Task Visibility Policy Candidates

Date: 2026-10-21  
Status: **IMPLEMENTED AS CONFIGURABLE CANDIDATES / NOT APPROVED / INTERNAL_ONLY**

## Purpose

The prior task repository implicitly applied lead-owner visibility while the authorization decision register records that task-assignee visibility may be intended. That mismatch must not be hidden in SQL implementation details. This change requires the application to select an allowlisted policy explicitly when constructing the repository.

## Implemented candidates

| Policy key | Visibility predicate | Tasks without a linked lead |
|---|---|---|
| `lead_owner` | Linked lead's `responsible_user_id` equals the authenticated agent | Excluded |
| `task_assignee` | Task's `assigned_to` equals the authenticated agent; a linked lead is still required | Excluded |
| `lead_owner_and_assignee` | Both linked lead owner and task assignee equal the authenticated agent | Excluded |

No candidate is designated as the approved business policy. The current test fixtures explicitly select `lead_owner` only to preserve the existing candidate's behavior during regression tests; this is not product-owner approval.

## Fail-closed behavior

- `createTaskScopeRepository(pool)` without `visibilityPolicy` throws `explicit_task_visibility_policy_required`.
- Unknown policy names are rejected at construction.
- The same selected SQL predicate is used for list, direct read, row-locked status mutation, and update query.
- Every candidate retains the linked-lead join. Tasks without leads remain excluded pending a separate ownership decision.
- All agent IDs continue to come from the trusted principal, not request fields.
- Status mutation and audit insertion remain in one transaction.
- HTTP task-status `PATCH` now fails closed unless the host injects a `verifyMutationRequest` guard and it returns exactly `true`; missing, false, or throwing guards reject the mutation before repository access. This is a security contract, not a completed host-specific CSRF implementation.

## Verification

- Server tests: **49/49 PASS** (`node --test --test-force-exit server/tests/*.test.mjs`).
- Root `npm test`: **PASS**, completed with exit code 0 (includes all 49 server tests).
- `npm run build`: **PASS**; component and release integrity passed.
- Release artifact SHA-256: `32b1567e8da1e4f3a28f21c10c8ad976dbe596c6490569fc2fd8f9ee61df2802`.
- PostgreSQL acceptance: **NOT RUN against a live database**. Docker, Podman, `psql`, and `pg_isready` are not installed in this environment. SQL behavior, migrations, locking, and rollback therefore remain unverified on a real PostgreSQL instance.

## Remaining gates

1. Product owner selects and documents one task visibility policy.
2. Confirm whether task assignment may differ from lead ownership and who can reassign tasks.
3. Keep CRM routes unmounted until trusted host sessions, CSRF/origin controls, and permission policy are verified.
4. Implement and test the host-specific CSRF token + Origin guard for the actual session mechanism; the injected fail-closed contract is in place, but the real guard is not.
5. Run disposable PostgreSQL acceptance in CI or another controlled environment.
6. Complete audit ledger permissions/retention, backup/recovery, privacy, and production QA.

No changes were made to stable rollback baseline V45.9. Production remains prohibited.

# KEY OS — authorization hardening checkpoint

**Status:** `INTERNAL_ONLY`. Isolated working copy only. Not production-ready.

## Implemented in the unconnected PostgreSQL repository draft

- Active organization, user, and membership checks remain inside the transaction boundary.
- Agent lead lists, direct lead lookups, and lead updates are restricted to records assigned to the actor; update SQL includes the assignment predicate.
- Agent task lists and direct task reads are restricted through the related assigned lead.
- Agent event lists show only events linked to assigned leads; unlinked events are not exposed.
- Agent dashboard aggregates only visible leads/tasks/events and omits audit details.
- Audit-log reads are restricted to admin/manager.
- Lead reassignment is admin/manager-only. Agent lead creation and task mutations remain denied until explicitly approved.
- `viewer` fails closed because its permission scope is not approved.
- Added a role/authorization decision and acceptance document at `docs/security/ROLE_AUTHORIZATION_DRAFT.md`.

## Verification performed

- `npm test`: 34 tests total, 33 passed, 0 failed, 1 skipped (real PostgreSQL suite is gated because no isolated PostgreSQL endpoint is available).
- `node --check`: 9/9 selected source/test files passed.
- Test coverage includes SQL assignment filters, agent audit denial, safe dashboard aggregation, direct lead access, role-based denial of unapproved mutations, transaction rollback contracts, and migration-runner contracts.

These are contract tests with a fake pool, not proof of actual PostgreSQL semantics. No PostgreSQL migration or concurrency acceptance has run against a real server.

## Important remaining blockers

1. HTTP runtime is still connected to the Local JSON adapter, not this PostgreSQL repository.
2. Authentication and secure sessions are absent; trusted actor and organization context cannot yet be obtained from verified identity.
3. HTTP error mapping for authorization denials is not integrated.
4. Permissions for viewer, agent lead creation, task creation/update/assignment, event ingestion, exports, notes/history, and deletion need explicit approval.
5. Real PostgreSQL integration, cross-organization IDOR tests, concurrency tests, migration repeatability, browser QA, and security review remain pending.

Do not use real client data or expose the local server to a network. This checkpoint does not authorize production use.

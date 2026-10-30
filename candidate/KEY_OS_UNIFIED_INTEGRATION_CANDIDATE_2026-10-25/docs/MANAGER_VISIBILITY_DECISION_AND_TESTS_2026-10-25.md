# Manager visibility decision and regression coverage — 2026-10-25

## Owner-approved policy

The company manager/supervisor can read all leads within their active organization, regardless of assignment. This includes unassigned leads and leads assigned to any agent in that organization.

The policy is tenant-scoped: the manager must not read leads belonging to another organization. Agent visibility remains restricted to leads assigned to the authenticated agent. The role alone does not grant system-settings, secret-management, or user-administration privileges.

## Implementation evidence

The isolated Local Admin `PostgresRepository` already applies `organization_id` filtering to manager/admin list and direct-read queries. Agent list/direct-read paths add the authenticated actor's assignee predicate. This update records the owner decision in the unified contract and adds regression tests to make the existing query behavior explicit.

Tests added:

- Manager lead list includes all leads in the active organization and has no assignee predicate.
- Manager direct lead lookup is organization-scoped and has no assignee predicate.
- Admin lead list remains organization-scoped.
- Existing agent list and direct-read tests continue to require the authenticated assignee predicate.

## Verification

- Local Admin: 58 passed, 0 failed, 2 skipped (PostgreSQL-dependent; not accepted as passing).
- Event Core: 62 passed, 0 failed, 0 skipped.
- Event Core build: PASS; release integrity PASS; SHA-256 `fd7a6697be93565d1e57853b274ba38f6cb8a737e46a54fe1405f60fa31183e9`.
- Live PostgreSQL 16 acceptance: NOT RUN.
- Browser-level role-isolation acceptance: NOT RUN.
- Shared runtime/routes: NOT enabled.
- Real client data / production database: NOT used.

## Release decision

`INTERNAL_ONLY` remains mandatory. This decision closes only the manager visibility policy question. It does not approve the remaining permission matrix, trusted host session integration, canonical schema, data retention, or live database acceptance.

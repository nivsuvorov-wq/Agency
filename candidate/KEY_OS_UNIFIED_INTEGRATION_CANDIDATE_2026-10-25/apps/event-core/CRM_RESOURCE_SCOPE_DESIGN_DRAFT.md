# KEY OS — CRM resource-scope policy (decision draft)

**Status: DRAFT / NOT APPROVED.** This document is a decision aid, not an active authorization policy. Do not wire CRM endpoints until the business owner approves a matrix and edge-case rules.

## 1. Current technical facts

- The current server exposes health, a legacy internal leads route that returns `410`, verified form webhooks, and voice transcription. It does not expose CRM CRUD routes.
- `key_contacts` has no owner/team assignment column.
- `key_leads.responsible_id` is currently `text`, not a foreign key to `key_users`.
- `key_users`, `key_interactions`, and `key_tasks` are introduced by the CRM vertical-slice migration. Interactions record the actor; tasks record assignee and creator.
- The object-level helper is fail-closed but requires an application-supplied authoritative checker. It does not itself decide business ownership or team visibility.

## 2. Recommended baseline to discuss

This is a conservative proposal only:

- **Agent:** access only to explicitly assigned leads/contacts and tasks assigned to them; no implicit access based on knowing a UUID or URL.
- **Manager:** access only to records assigned to members of an explicitly defined managed team, plus own records. Team membership must be stored and checked server-side; role `manager` alone must not grant global visibility.
- **Operations:** no blanket access to client content. Grant only specific operational actions and fields required by the role; sensitive notes and exports remain restricted unless explicitly approved.
- **Admin:** administrative capabilities are not synonymous with routine access to all client notes. Any broad data access should be explicitly permissioned, logged, and reviewed.
- **Unassigned or conflicting records:** deny by default and route to an authorized manager/operations workflow; never silently make records public to all agents.
- **Exports, bulk search, reporting, and direct object reads:** apply the same scope rules as individual records and add audit events where appropriate.

## 3. Decisions needed before implementation

1. Are contacts shared across agents when multiple leads relate to the same person, or is contact visibility derived from any assigned lead?
2. Can managers see all records in a branch, only direct reports, or only a named team?
3. What minimum contact fields may operations staff see? Are interaction notes visible?
4. Who may reassign leads/tasks, merge duplicate contacts, delete/archive records, and export data?
5. What happens when an agent leaves, is disabled, or transfers teams?
6. Should administrators be able to read notes, or only manage users/configuration?
7. Which actions require an audit record, and who can review those records?

## 4. Required data-model work after approval

- Add authoritative team membership and team assignment data if manager scope is team-based.
- Replace free-text lead responsibility with a validated user reference through a safe forward migration and a preflight report for invalid legacy values.
- Define how a contact becomes visible when it has multiple leads, multiple agents, or no active owner.
- Add repository methods that combine the resource query and scope predicate in the same SQL query/transaction. Do not fetch a record first and authorize using client-supplied owner fields.
- Add negative tests for cross-agent reads, edits, reassignment, task listing, search, reporting, and export.

## 5. Acceptance criteria

- No CRM route is enabled without trusted session resolution, active-user lookup, explicit permission policy, and resource-scope enforcement.
- Unknown roles, missing policy, missing ownership/team data, checker/database failures, and ambiguous ownership deny access.
- IDs and ownership/team attributes in request bodies cannot elevate permissions.
- List/search/count/export endpoints cannot leak records that a direct read would deny.
- CI demonstrates unit tests, full regression, build, and real PostgreSQL acceptance against a disposable database.
- Security/privacy review and backup/recovery rehearsal are documented before production data is used.

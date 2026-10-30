# KEY OS — role and assignment policy decisions

**Status:** `PARTIALLY_APPROVED / INTERNAL_ONLY`. Only the assignment-target role rule below is approved. Other items remain proposals or decisions required.

## Existing fail-closed draft behavior

The disconnected PostgreSQL repository draft currently allows organization-wide lead/task/event reads for admin and manager; agent reads are restricted to assigned leads and related records; audit reads are admin/manager only; viewer is denied; lead reassignment is admin/manager only; agent lead creation and task mutations are denied pending approval. These checks are not active in the Local JSON HTTP runtime because the PostgreSQL repository is not wired into it and trusted sessions do not exist.

## Required policy decisions

| Question | Conservative proposal for review | Status |
|---|---|---|
| Who may be assigned a lead? | Active `agent` membership only; allow admin/manager as creators and reassignment actors, not as assignees unless explicitly needed | **Approved by user 2026-10-23** |
| Who is responsible for a task? | Tasks inherit operational responsibility from the assigned lead; the current schema has no separate task-assignee field. Lead assignment must target an active `agent` in the same organization. A separate task assignee requires a deliberate schema/product decision. | **Approved as current model by user 2026-10-23** |
| Can an agent create a lead? | Deny until the business workflow confirms that lead creation belongs to KEY/marketing or the agent | Not approved |
| Can an agent create/update tasks? | Permit status changes on tasks tied to assigned leads only; require explicit rules for creating tasks and changing due dates | Not approved |
| What can `viewer` see? | Deny all access until a narrow read-only scope is defined | Existing draft is fail-closed; production policy not approved |
| Who may ingest external events? | Dedicated integration identity/service account rather than a human role, once identity model exists | Not approved |
| Can manager/admin see all leads in an organization? | Yes, within their active organization; never across organizations | Proposed; must be confirmed |

## Invariants that must not be weakened

1. Organization and actor identity come only from verified server-side identity/session context.
2. Every object lookup and mutation is scoped to the active organization in SQL.
3. Agent access to leads/tasks/events is constrained in SQL, not filtered only in the UI.
4. An unapproved permission fails closed.
5. Assignment validation checks both active membership and the approved role.
6. Authorization denial must not reveal the existence or version of another user's inaccessible records.

## Implemented in the disconnected PostgreSQL adapter draft

- Lead creation and reassignment validate the target user's active membership, active user, active organization, and `agent` role before writing.
- Active `manager` and `admin` memberships are rejected as assignment targets; those roles may still act as assignment operators where authorized.
- Tasks continue to be associated with a lead, not assigned independently. Agent visibility for tasks is inherited through the assigned lead in SQL.
- Contract tests cover an active-agent assignment, inactive assignee rejection, manager/admin assignee rejection, and rejection during reassignment.

These controls remain inactive in the Local JSON HTTP runtime until trusted identity/session integration and explicit runtime authorization are completed.

## Release gate

Do not wire `PostgresRepository` into HTTP runtime until policy decisions are approved, encoded in the service/repository, and covered by positive and negative tests. This file is a decision register, not an authorization implementation.

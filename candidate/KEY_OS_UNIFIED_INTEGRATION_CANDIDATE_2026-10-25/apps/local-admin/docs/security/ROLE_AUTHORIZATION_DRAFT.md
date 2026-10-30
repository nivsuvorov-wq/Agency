# KEY OS — server-side role authorization draft

**Status:** internal security hardening; policy enforcement exists only in the unconnected PostgreSQL repository draft. Not production-approved. `INTERNAL_ONLY`.

## Trusted context requirement

The repository accepts `organizationId` and `actorUserId` only as constructor inputs. Before any shared deployment, these values must be derived from a verified server-side session and selected active membership, never from request JSON, query parameters, or client-controlled headers. The current HTTP application still uses the local JSON adapter and has no authentication/session layer; therefore these repository controls do not protect the currently running local prototype from multiple users and do not authorize deployment.

## Enforced draft rules

| Capability | Admin | Manager | Agent | Viewer |
|---|---|---|---|---|
| Read organization-wide leads | Allow | Allow | Deny | Deny by default |
| Read assigned leads | Allow | Allow | Allow | Deny by default |
| Read tasks tied to assigned leads | Allow | Allow | Allow | Deny by default |
| Read events tied to assigned leads | Allow | Allow | Allow | Deny by default |
| Read organization audit log | Allow | Allow | Deny | Deny |
| Update status of assigned lead | Allow | Allow | Allow, assignment predicate required in SQL | Deny |
| Reassign a lead | Allow | Allow | Deny | Deny |
| Create leads | Allow | Allow | Deny until explicitly approved | Deny |
| Create/update tasks | Allow | Allow | Deny until task permissions are decided | Deny |
| Ingest external events through user repository context | Allow in this draft only | Allow in this draft only | Deny | Deny |

`viewer` is deliberately fail-closed because its exact read permissions have not been approved. Task mutation permissions and lead-creation permissions for agents remain business decisions; this draft does not silently grant them.

## Query-level restrictions

- Agent lead lists are filtered by `assigned_to_user_id = actorUserId` in SQL.
- Agent task lists and direct task reads are restricted through the related lead assignment.
- Agent event lists include only events linked to assigned leads; unlinked events are hidden.
- Agent dashboard aggregates only assigned leads and related tasks/events and returns no audit detail.
- Agent lead updates include the assignment predicate in the SQL update itself. Failed updates do not disclose another lead's version.
- Reassignment and unapproved mutations fail closed in the repository transaction.
- Organization and active membership checks occur inside a transaction before data operations.

## Not implemented / acceptance blockers

1. Authentication, secure session lifecycle, login/logout, password or identity-provider policy, session rotation/revocation, and CSRF strategy.
2. Trusted construction of the repository from verified session identity and organization membership.
3. HTTP middleware mapping `role_not_authorized:*` to stable non-sensitive 403 responses.
4. Full endpoint/object authorization against the currently active HTTP adapter. The current Local JSON runtime is not protected by this draft.
5. Business decisions for viewer, agent lead creation, task assignment/mutation, event administration, export, notes/history, and deletion.
6. Real PostgreSQL integration tests for cross-user/cross-organization access, concurrent assignment changes, and transaction behavior.
7. Browser tests and security review.

## Release rule

Do not connect this adapter to the HTTP runtime or use real client data until identity/session integration, endpoint-level authorization, real PostgreSQL acceptance, and explicit release review are complete.

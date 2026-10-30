# KEY OS — Resource scope implementation status

**Status: INTERNAL_ONLY / no CRM routes enabled.**

## Implemented in this candidate
- Read-only preflight query for legacy `key_leads.responsible_id` values.
- Non-destructive forward migration adding nullable `responsible_user_id`, FK, index, and backfilling only UUIDs that match an existing user. Original `responsible_id` remains unchanged.
- Query-level `createLeadScopeRepository`: agents can only query leads whose `responsible_user_id` equals the actor ID. List reads are bounded and use a cursor. Single reads constrain both resource ID and actor ID in SQL.
- Unit tests for SQL scope predicates, unapproved role denial, malformed parameters, and database failures.
- PostgreSQL acceptance scenario for matching UUID mapping and preservation of unresolved legacy values.

## Explicitly not implemented
- No HTTP CRM CRUD routes.
- No manager team hierarchy, operations permissions, or administrator data access.
- No contact-level ownership rule, task list scope, bulk search, export, or reporting endpoints.
- No automated conversion of legacy names/emails to user IDs.
- No real PostgreSQL result has been claimed unless CI logs show a successful run.

## Gate before enabling routes
1. Review preflight counts against a non-production copy and manually reconcile unresolved assignments.
2. Approve the resource-scope policy for contacts, leads, tasks, team visibility, reassignment, merge/archive, exports, and leavers.
3. Run the complete unit/regression/build pipeline and real PostgreSQL acceptance in CI.
4. Add negative route-level tests once a trusted host session provider is selected and wired.
5. Keep production blocked until privacy/security review and backup/recovery rehearsal are documented.

## Test-runner caveat

In this environment the Node test runner printed a complete passing TAP summary but did not terminate reliably when invoked as part of the root npm test chain. The scripts now use Node's `--test-force-exit` so CI does not hang after completed assertions. This is a containment measure, not proof that all test-owned handles are closed; investigate and remove the underlying handle leak before treating test-process lifecycle as fully clean.

## Task scope slice — 2026-10-21
- Added `server/src/task-scope-repository.mjs` with bounded list, single-record read, and status update methods.
- Every query joins `key_tasks` to `key_leads` and enforces `responsible_user_id = trusted principal userId` in SQL.
- Only active `agent` principals are accepted; unsupported roles fail closed.
- Tasks without a lead are intentionally excluded. Their ownership cannot be safely inferred until contact/team visibility policy is approved.
- Added unit tests for list/get/update SQL scope, invalid inputs, unsupported roles, and DB failure behavior.
- No HTTP routes are wired. This is a repository-level control, not a complete deployed authorization boundary.

## Contact detail scope — 2026-10-21
- Added `src/contact-scope-repository.mjs` and an unmounted HTTP detail route.
- Contact detail is returned only when the agent has at least one explicitly assigned lead for that contact; list/search remains disabled and attribution/raw metadata are omitted.
- Important unresolved policy: a contact shared by leads assigned to different agents is visible to each of those agents. This behavior is not owner-approved.

## Authorization decision register — 2026-10-21
- Added `AUTHORIZATION_DECISION_REGISTER_V46_8.md` to make unresolved access policy explicit.
- Critical conflict flagged: current task repository grants scope through lead ownership, while the draft resource-scope policy recommends agent visibility for tasks assigned to that agent. Do not mount task routes until this discrepancy is decided and implemented consistently.
- No permission is considered approved merely because it is present in the technical candidate.

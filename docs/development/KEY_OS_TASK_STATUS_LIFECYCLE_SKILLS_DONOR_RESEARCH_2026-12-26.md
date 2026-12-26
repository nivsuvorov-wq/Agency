# KEY OS — task status lifecycle acceptance: skills and donor research

**Date:** 2026-12-26  
**Scope:** first-agency task status command; candidate branch / PR #219  
**Related:** owner-approved Issue #47, Issue #34, D-05, task assignment versioning  
**Disposition:** ACCEPT owner policy; ADAPT implementation/test seams; no donor code or dependency adopted

## 1. Verified policy and concrete gap

Issue #47 contains the final owner decision (2026-12-12), superseding the earlier proposal questions:

| From | To | Actor | Rule |
|---|---|---|---|
| open | completed | Current task assignee | Allow via `task.status.complete` |
| open | cancelled | Current task assignee | Allow via `task.status.cancel` |
| completed/cancelled | different state | Any actor | Deny in ordinary command |
| any | same state | Current authorized actor | No-op; no version/audit increment |

No manager override. Corrections require a separate named action, mandatory reason, append-only audit and a new owner decision. No completion evidence or cancellation reason field is inferred. A real status transition increments the shared task `assignment_version` used by lead handoff.

The current candidate already has the route, named action checks, row-locked repository guard, atomic audit and UI buttons. The remaining gap is verification clarity: the runtime injected a permissive `statusTransitionPolicy: async () => true` even though the repository also hard-coded the owner graph; acceptance covered the complete path but did not exercise the cancelled path and terminal denial through both actual Node HTTP and PostgreSQL 16. The UI contract test asserted completion but not cancellation.

This is not authorization to create a reopen/restore action, manager override, completion evidence or cancellation reason field.

## 2. Source trace

- `src/task-scope-repository.mjs`: assignee-only SQL predicate, task row `FOR UPDATE`, immutable first-slice graph, assignment-version increment, same-state early no-op, atomic `task.status_changed` audit and rollback.
- `src/authz.mjs`: named `task.status.complete` and `task.status.cancel` agent actions.
- `src/crm-http.mjs`: strict one-field body, blocks generic `open`, validates CSRF/Origin before action permission, passes exact task resource and delegates to scoped repository.
- `src/first-slice-crm-runtime.mjs`: composes task repository and CRM handler over the canonical pool. Before this change, the additional transition-policy callback was a permissive placeholder; the repository hard-coded graph still denied forbidden transitions.
- `src/server.mjs`: mounts the first-slice CRM handler in the internal candidate Event Core server.
- `apps/local-admin/public/app.js`: only open tasks expose completed/cancelled controls; the UI sends the exact status endpoint and does not expose reopen.
- Existing tests cover owner graph, row lock, assignee scope, audit rollback, status-vs-handoff races and complete HTTP path. G412 adds cancellation/terminal coverage at runtime and PostgreSQL layers.

## 3. Skill / engineering method

- **TDD / acceptance-first:** extend the smallest existing tests at repository, HTTP, actual Node server, UI contract and PostgreSQL 16 layers. Test cancellation, terminal denial, same-state no-op and audit/version invariants before changing the runtime seam.
- **Authorization tracing:** independently verify trusted principal, active agent, exact task assignee, named action and CSRF/Origin. Read visibility (executor OR current lead owner) must never imply mutation.
- **Concurrency reasoning:** status changes lock the task row and increment the same assignment version as handoff. Preserve the existing lead-first/task-second handoff lock order; do not introduce a task-first path in reassignment.
- **Systematic debugging:** classify only exact test failures on this path. Keep unrelated deferred Source Tree failures visible.

No external coding-skill package is claimed installed or executed; these methods are applied directly in the repository's existing Node test and PostgreSQL acceptance structure.

## 4. Donor review

- **NextCRM / Twenty CRM:** generic task status conventions do not override the owner-approved KEY OS terminal graph, assignee-only mutation scope or shared handoff version. REJECT as a behavioral source; no code copied.
- **Atomic CRM:** frontend-only task action patterns do not establish trusted-principal, row-lock, PostgreSQL audit or handoff race guarantees. REJECT as a backend donor.
- **Temporal / workflow engine:** REJECT. The status command is a synchronous transaction over one PostgreSQL row and one audit append; no asynchronous workflow is needed.
- **Native KEY OS source:** ADAPT the existing repository's hard-coded graph as the explicit runtime-injected policy, retaining the independent repository guard. No new dependency or table.

## 5. Bounded changes

1. Inject `isFirstSliceTaskStatusTransitionAllowed` explicitly from the first-slice runtime rather than a permissive callback. The repository continues to enforce the graph independently under row lock.
2. Add actual Node HTTP acceptance for open-to-cancelled, terminal-state denial and same-state no-op; preserve manager and bad-CSRF negative cases.
3. Add HTTP unit coverage proving cancellation uses the distinct `task.status.cancel` action.
4. Extend PostgreSQL 16 acceptance to prove open-to-cancelled, audit actor/before/after/request ID, assignment-version increment, same-state no-op, terminal cross-transition rejection and no extra audit/version writes.
5. Extend UI contract assertions to cover cancellation and absence of reopen.
6. Re-run exact-head CRM fast tests, Local Admin UI, compatibility audit and Source Tree. Do not claim acceptance until the exact run is complete.

## 6. Explicit non-goals

- No manager override or task reassignment policy change.
- No reopen/restore route, no generic task PATCH and no direct SQL bypass.
- No completion evidence, cancellation reason, new enum, migration or schema change.
- No task notifications, SLA automation, calendar integration or workflow engine.
- No test suppression or weakening.
- No production deployment or real customer data.

**Decision:** complete acceptance of the already owner-approved terminal task lifecycle. Keep Issue #47 open until exact-head targeted, PostgreSQL 16 and actual-server/browser evidence is recorded.

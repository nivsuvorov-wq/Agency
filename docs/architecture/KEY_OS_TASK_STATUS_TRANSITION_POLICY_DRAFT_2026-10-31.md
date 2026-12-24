# KEY OS — task status transition policy

**Status:** OWNER-APPROVED TRANSITION POLICY / IMPLEMENTATION PENDING / INTERNAL_ONLY  
**Date:** 2026-10-31  
**Related:** D-07, Issue #47, Issue #34, Issue #46

## 1. Purpose and boundary

Define which task-status changes are legitimate business actions, who may perform them, and how they interact with manager-driven per-task handoff during lead reassignment.

This policy is separate from:
- task visibility (executor OR current lead owner);
- task-recipient eligibility during handoff;
- CSRF/request integrity;
- technical validation that a status string belongs to the enum.

No status mutation route may be mounted based on this draft.

## 2. Verified implementation behavior (candidate source review)

The inspected candidate schema allows exactly:
- `open`
- `completed`
- `cancelled`

The task repository:
- requires the narrow `task_assignee` mutation policy;
- updates status and writes audit in one transaction;
- treats same-state requests as no-ops;
- accepts any allowed enum value from any prior state.

Therefore, the candidate technically accepts `completed → open`, `completed → cancelled`, `cancelled → open` and `cancelled → completed` for a currently authorized assignee. This is source behavior, not evidence that these transitions are operationally legitimate or owner-approved.

The HTTP handler does not demonstrate explicit D-05 action-capability enforcement for the status mutation. Its request-integrity verifier must not be treated as RBAC.

## 3. Policy options

| Option | State graph | Advantages | Risks / unresolved cost |
|---|---|---|---|
| A. Terminal completion/cancellation | `open → completed`; `open → cancelled`; no ordinary transition out of terminal states | Simple to explain, audit and test; prevents silent reopening | Corrections require a separate audited command; may be too rigid for accidental completion |
| B. Explicit reopen/restore actions | Same as A, plus separate `task.reopen` / `task.restore` commands with mandatory reason | Corrections are explicit and auditable | More capabilities, UI and workflow complexity; define who may invoke |
| C. General status editing | Any enum-to-enum transition | Minimal UI constraints | Weak business semantics, hard-to-audit corrections, accidental reopen/cancel risk; not recommended |

## 4. Recommended first-slice boundary (not owner-approved)

Recommend Option A for the ordinary status command:
- only current task executor may complete or cancel an open task;
- no manager override merely because the manager can read agency leads or preview handoff;
- completed and cancelled are terminal in the ordinary command;
- any correction is a separate future command with a mandatory reason, explicit capability and append-only audit;
- a same-state request is a no-op and creates no duplicate audit event.

This is a recommendation only. It does not authorize implementation. The owner must decide whether completion/cancellation are terminal and whether any separate reopen/restore capability is needed.

## 5. Decision questions

1. Is `cancelled` terminal, or may it be restored?
2. Is `completed` terminal, or may it be reopened for correction?
3. If correction is allowed, which role/capability may do it: current executor, manager, or a separately appointed reviewer?
4. Is a non-empty reason mandatory for every correction? Which reason codes are allowed?
5. Is completion evidence required (for example, a recorded outcome or linked interaction)? Do not require a field until the real operating process is defined.
6. Can a task be cancelled after its lead is reassigned? Task executor and lead owner may differ; the actor must still satisfy the task-specific action policy.
7. What happens when status changes concurrently with lead handoff? The handoff preview is advisory; the transaction must lock and compare the exact open-task set and versions. If a task is completed/cancelled after preview, the entire stale handoff conflicts and must be retried with a fresh preview.

## 6. Proposed transition matrix for owner review

| From | To | Ordinary executor command | Separate correction command | Notes |
|---|---|---|---|---|
| open | completed | Proposed allow | n/a | Completion evidence requirements OPEN |
| open | cancelled | Proposed allow | n/a | Cancellation reason requirement OPEN |
| completed | open | Deny | OPEN | Never via generic PATCH |
| cancelled | open | Deny | OPEN | Never via generic PATCH |
| completed | cancelled | Deny | OPEN | Distinct business meaning |
| cancelled | completed | Deny | OPEN | Distinct business meaning |
| any | same state | No-op | No-op | No duplicate audit/history |

All entries marked Proposed/OPEN remain unapproved.

## 7. Authorization requirements

- Authentication and active employee state come from the trusted server principal and authoritative user row.
- The action permission is evaluated server-side for the exact task and transition.
- The initial recommendation is a dedicated `task.complete` and `task.cancel` capability for the current executor, not an unqualified `task.update`.
- Any reopen/restore action has a distinct capability and cannot be inferred from `task.read`, `lead.read`, `lead.reassign`, role name or UI visibility.
- Request integrity (Origin/CSRF) is an independent check, not a substitute for authorization.
- Resource scope is enforced in SQL/transaction using the current executor; lead ownership only grants visibility, not mutation.

## 8. Transaction and audit requirements

- Lock and re-read the task row before validating the transition.
- Compare expected `row_version`; stale command conflicts without writes.
- Validate transition against the locked previous state, not only the request payload.
- Append audit event with actor, task ID, previous/new status, reason code where required, timestamp and request ID; do not include contact PII, notes or arbitrary payload snapshots.
- Update status and audit atomically; audit failure rolls back status.
- Same-state no-op does not increment version or append audit.
- A concurrent handoff must lock lead then task rows in the documented global lock order. Do not introduce a task-first path that can deadlock against handoff.
- PostgreSQL 16 tests must cover all allowed/forbidden transitions, stale versions, audit failure rollback, and race with handoff.

## 9. Acceptance criteria

- A complete owner-approved transition matrix exists.
- Every allowed transition has a named D-05 capability and positive/negative route tests.
- Forbidden transitions cannot mutate via direct API or SQL command path.
- Terminal-state correction, if allowed, is a separate command with reason and audit.
- Task visibility does not grant mutation.
- Manager handoff preview/command does not grant status mutation.
- Handoff only transfers tasks that remain open under lock; stale task set/version causes whole-command conflict.
- No PII is added to audit payloads or error messages.
- Rollback tests prove status and audit remain atomic.

## 10. Dependencies and stop conditions

- Issue #46: D-03/D-04/D-05 identity and authorization.
- Issue #34: lead assignment and per-task atomic handoff.
- Issue #47: owner decision and acceptance tracking.
- D-07: task assignee, visibility and handoff.

**Stop:** do not mount task-status mutation, create correction routes, or migrate task status constraints until the transition graph, actor authority, required evidence and concurrency behavior are approved and tested.

No application source, SQL, migration, route, production configuration or data was changed by this draft.


## 11. Owner decision applied — Option A approved (2026-11-01)

The owner explicitly approved the conservative terminal-state policy. This section supersedes the earlier “not owner-approved” status and open transition questions.

| From | To | Ordinary command | Actor | Decision |
|---|---|---|---|---|
| `open` | `completed` | `task.status.complete` | Current task assignee only | ALLOW |
| `open` | `cancelled` | `task.status.cancel` | Current task assignee only | ALLOW |
| `completed` | `open` | Ordinary status command | Any | DENY |
| `cancelled` | `open` | Ordinary status command | Any | DENY |
| `completed` | `cancelled` | Ordinary status command | Any | DENY |
| `cancelled` | `completed` | Ordinary status command | Any | DENY |
| Any | Same state | Same-state command | Current authorized actor | NO-OP; no version/audit increment |

No manager override. Manager lead-read and handoff preview do not grant task mutation. No generic PATCH may reopen/restore/cross-transition a terminal task. A future correction requires a separate named capability, mandatory reason, append-only audit and new owner decision. No completion evidence or cancellation reason field is added by inference; those requirements remain open until the operating process defines them. Every real status transition must also increment the shared task version used by handoff concurrency checks.

Implementation remains open: named action policy, locked repository transition enforcement, version increment, PostgreSQL acceptance for all allowed/forbidden transitions and handoff races, and actual HTTP positive/negative tests. Keep status mutation routes unmounted until D-03/D-04/D-05 acceptance and all release gates pass.

## Current-main implementation status — 2026-12-24

The transition policy itself is owner-approved. Current main contains task-status command source in CRM repository/HTTP and selected audit writes; task routes are part of the first-slice CRM surface. This is source presence, not acceptance: unit/HTTP/PostgreSQL/browser tests remain NOT_RUN under the current freeze, and no runtime security acceptance is claimed. The conservative terminal-state rules in this policy remain the intended business policy; do not infer a generic override, reopening path, completion evidence field or cancellation reason requirement. Manager task visibility does not grant task mutation. Repository PUBLIC; product INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

## Current-main implementation status — 2026-12-24

The transition policy itself is owner-approved. Current main contains task-status command source in CRM repository/HTTP and selected audit writes; task routes are part of the first-slice CRM surface. This is source presence, not acceptance: unit/HTTP/PostgreSQL/browser tests remain NOT_RUN under the current freeze, and no runtime security acceptance is claimed. The conservative terminal-state rules in this policy remain the intended business policy; do not infer a generic override, reopening path, completion evidence field or cancellation reason requirement. Manager task visibility does not grant task mutation. Repository PUBLIC; product INTERNAL_PRODUCT / NOT_PRODUCTION_READY.
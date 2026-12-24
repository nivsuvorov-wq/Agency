# KEY OS — task recipient eligibility decision draft

**Status:** DECISION DRAFT / NOT OWNER-APPROVED / INTERNAL_ONLY  
**Date:** 2026-10-31  
**Decision tracker:** [Issue #48](https://github.com/nivsuvorov-wq/Agency/issues/48)  
**Related:** D-07, Issues #34, #46, #47

## 1. Owner-approved invariants

- Task assignee is independent from current lead owner.
- Task read visibility is task assignee OR current responsible agent of linked lead.
- During lead reassignment, manager individually chooses recipient for every currently open task.
- No automatic bulk transfer.
- Lead reassignment and all selected task-recipient changes are atomic.
- Manager's task access is limited to open tasks linked to the one lead being reassigned.
- Task visibility does not grant task mutation or general lead/contact access.

The eligible recipient role set is not owner-approved.

## 2. Options

| Option | Rule | Benefit | Cost / risk |
|---|---|---|---|
| A — active agents only | Recipient is active and authoritative role is `agent` at transaction time | Matches current buyer-follow-up role; excludes admin/operations/manager by default; simple acceptance | Manager cannot receive a task; future support roles need a separate decision |
| B — any active employee | Any active `key_users` row | Flexible | Active account does not prove job competence/authority; implicitly grants tasks to admin/operations and manager without a defined workflow |
| C — explicit capability | Active user plus server-side `task.receive` capability | Extensible across approved job families | Requires capability provisioning, admin lifecycle and more D-05 implementation before first slice |

## 3. Recommendation (not approved)

Recommend Option A for the first slice, provided the real operating model confirms that client follow-up tasks are executed only by agents.

This is a conservative recommendation, not a business decision or current code behavior. Do not implement it until the owner chooses an option.

## 4. Proposed transaction rules

If Option A is approved:
1. Derive manager actor from the trusted principal; require `lead.reassign`.
2. Lock the lead row first and verify the current assignment/version.
3. Lock all currently open tasks linked to the lead in deterministic task-ID order.
4. Require the submitted task-recipient map to match the exact locked open-task set: no missing, extra, duplicate or unrelated task IDs.
5. Lock all distinct recipient user rows in deterministic UUID order.
6. Revalidate each recipient as active with authoritative role `agent` inside the transaction. A foreign key alone is insufficient.
7. Recipient may differ from the new lead owner; the two ownership dimensions are intentionally independent.
8. If a current task assignee remains eligible and is selected again, do not create a redundant task-assignment history row. A real lead reassignment may still commit.
9. If any selected recipient is inactive, not an agent, missing, or changes role/state before commit, reject the whole command without partial writes.
10. If an existing assignee is disabled/ineligible, manager must explicitly select an eligible replacement; no silent transfer.
11. Preserve task status and all activity/task/note/audit history. Handoff does not complete, cancel, reopen or otherwise change task status.
12. If the lead is already assigned to the selected agent, the owner-approved same-agent no-op applies to the whole command: no history, audit or task redistribution.

Use the canonical global lock order proposed in `KEY_OS_ASSIGNMENT_HISTORY_IDEMPOTENCY_SCHEMA_DRAFT_2026-10-31.md`: actor user row → command receipt/idempotency key → lead row → task rows sorted by task UUID → distinct recipient user rows sorted by user UUID. “Lead-first” describes the order among domain records after actor authorization and idempotency acquisition; it is not permission to omit or reorder the actor/receipt locks. Before implementation, inventory every command that can touch these rows and prove it follows a compatible order. In particular, no task mutation may lock a task and then wait for the lead. **Additional deadlock gate:** this actor-first/recipient-last order assumes actor and recipient role sets do not overlap. Option A has manager actors and agent recipients, so they are disjoint. Option B or C may allow one manager to be the other's recipient; two concurrent cross-manager handoffs could then deadlock (each locks itself before trying to lock the other). If B/C is selected, the user-row lock protocol must be redesigned and proven with a two-manager cross-recipient race test before implementation.

## 5. Preview field boundary

The preview is a manager-only `lead.reassign` operation scoped to one lead, not a general task query.

Candidate allowlist for owner/security review:
- task ID;
- current assignee identifier (plus display label only if required);
- status (must be `open`);
- due date;
- priority.

Exclude free-text title/description, contact details, notes, interaction history and unrelated task data until their PII exposure is reviewed. This is intentionally conservative; if the fields are insufficient for managers to identify tasks, define a safe structured task category/label rather than exposing arbitrary free text by default.

Preview is advisory only. The commit must re-read and lock the exact open-task set and compare expected versions. Any changed membership/status/version causes a full conflict; do not partially transfer the remaining tasks.

## 6. Acceptance matrix

- Active agent recipient succeeds.
- Manager/admin/operations/inactive user recipient is rejected under Option A.
- Recipient role or active state changed concurrently -> whole transaction rolls back.
- Recipient may differ from new lead owner.
- Existing eligible assignee can be retained for an individual task without redundant task history.
- Missing/extra/duplicate/unrelated task map rejected.
- Task completed/cancelled after preview -> whole handoff conflicts.
- Same-agent lead assignment is a no-op with no task changes.
- Audit/history failure -> no lead or task mutation.
- Two managers racing on the same lead -> one winner.
- Preview cannot list unrelated tasks or return title/description/PII.
- PostgreSQL 16 tests use synthetic data and verify lock ordering, stale versions and rollback.

## 7. Stop conditions

Do not implement the recipient allowlist, manager preview route, handoff command, schema migration or production data operation until:
- owner selects A/B/C or another explicit policy;
- D-03/D-04 trusted session and D-05 capability wiring are accepted;
- exact preview fields are accepted;
- migration/history/idempotency/lock order and rollback are reviewed;
- Issue #45 external consumer compatibility remains satisfied (legacy `responsible_id` unchanged);
- all acceptance tests pass.

No source, SQL, schema, migration, active route, production configuration or data is changed by this draft.


## Current-main implementation boundary — 2026-12-24

Current main has migration 017 assignment history/version/command receipts and source-wired manager assignment preview/command in Event Core HTTP and Local Admin BFF. This does not close Issue #48: the eligible recipient role set and the exact preview/claim policy remain unresolved in owner decision records. Do not treat the proposal's active-agent-only option as approved. Preserve per-task explicit selection and atomicity invariants; no automatic bulk transfer. Legacy `responsible_id` remains unchanged pending Issue #45 external consumer verification. Runtime/PostgreSQL/browser acceptance remains NOT_RUN. Repository PUBLIC; product INTERNAL_PRODUCT / NOT_PRODUCTION_READY.
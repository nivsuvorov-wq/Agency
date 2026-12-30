# KEY OS — lead assignment spike design

**Status:** INTERNAL_ONLY / technical proof / not approved for runtime wiring.  
**Related:** Issue #34; gates #45, #46, #47 and #48.

## 1. Owner-decided behavior implemented by this proof

- New inbound leads are unassigned.
- A manager assigns an unassigned lead to an active agent.
- A reassignment requires a non-blank reason.
- Initial assignment reason is optional.
- Assigning to the current agent is a no-op: no lead history, task history, or audit event.
- A real reassignment requires an explicit recipient for every open task, individually.
- No task is silently transferred in bulk.
- Lead owner and task executor remain independent.
- The lead, selected task changes, histories, audit events and idempotency receipt commit atomically.
- Legacy `responsible_id` is not read or modified.

## 2. Command boundary

The repository exposes `assignLead(principal, command)`.

Trusted context:
- `principal.userId` is supplied by the host's trusted server-side session resolver.
- The database user row is re-read and locked; it must still be active and have role `manager`.
- `principal.role` and `principal.active` must also identify an active manager.
- An injected `authorize({ client, actor, action })` policy must return literal `true` for `lead.assign` or `lead.reassign`. Missing policy or any other return value denies.

Command:
- `leadId`
- `targetAgentId`
- `expectedCurrentAssigneeId` (null only for initial assignment)
- `expectedLeadVersion`
- `requestId`
- optional `reason`
- on reassignment only, `taskHandoffs[]`, each with `taskId`, `expectedAssigneeId`, `expectedVersion` and `newAssigneeId`.

The client cannot supply an actor ID, role or permission. The repository never trusts a submitted current assignee; it compares it with the locked database row.

## 3. Transaction and lock order

1. Begin one transaction.
2. Acquire a transaction-scoped advisory lock for the trusted actor + request ID.
3. Lock the actor, lead target agent and every proposed task recipient in one UUID-sorted query using `FOR SHARE`.
4. Revalidate actor active state/manager role, target active-agent status, injected action permission and (for each task recipient) the injected recipient policy.
5. Check the immutable idempotency receipt. Exact normalized payload replay returns the stored result; same key with a different payload conflicts.
6. Lock the lead row `FOR UPDATE`; compare current assignee and assignment version.
7. For a real reassignment, lock every open task for that lead in UUID order. Require an exact one-to-one match with the submitted task map and compare every expected executor/version.
8. Update the lead owner/version; append lead assignment history.
9. Update only tasks whose selected recipient differs from the current executor; append task assignment history and a task audit event for each actual change.
10. Append the lead audit event and immutable command receipt.
11. Commit once. Any failure rolls back every state, history and audit write.

### Why user rows use SHARE locks

A task-status transaction can lock a task and then insert an audit row whose foreign key takes a user-row KEY SHARE lock. If assignment held a conflicting user FOR UPDATE lock and then waited for that task, the two transactions could deadlock. SHARE locks block concurrent role/active-state updates but are compatible with the FK KEY SHARE lock. A PostgreSQL acceptance test holds a KEY SHARE lock on the manager row and proves the assignment command can proceed.

All actor/recipient user rows are acquired in one sorted order. This also avoids actor/recipient inversion if a future approved recipient policy permits managers.

## 4. Manager handoff preview proof

The spike also exposes a read-only `previewLeadReassignment(principal, leadId)` repository method. It requires the manager principal and the injected `lead.reassign` permission, locks/revalidates the manager row and reads one lead's current owner/version plus its open tasks.

Proposed minimum task field allowlist in this proof:
- task ID;
- current executor user ID;
- due date;
- priority;
- task assignment version.

It deliberately omits task title/description, notes, contact details, lead raw request and full history. This is a conservative technical proposal, not a final owner-approved UI field policy. No HTTP route or UI is added.

## 5. Concurrency and idempotency

- Lead assignment version is checked and incremented under a lead row lock.
- Task assignment versions are checked and incremented under task row locks.
- The exact open-task set is re-read under lock; missing, extra, stale or foreign task IDs reject the entire command.
- Competing managers assigning/reassigning the same lead with the same expected state cannot both win.
- Idempotency is scoped by trusted actor + request ID and hashes the complete normalized command, including sorted per-task choices and expected versions.
- Same payload replay returns the stored result; changed payload under the same key conflicts.
- No-op requests also receive a command receipt but no business-history/audit row.
- The proof retains receipts indefinitely. Production retention/cleanup is not decided; the schema permits deleting operational receipts while preventing updates/truncation.

## 6. Database invariants

- Assignment history rows are append-only through update/delete/truncate triggers.
- A lead reassignment history row cannot be inserted without a distinct prior/new assignee and non-blank reason.
- A task assignment history row must represent an actual executor change.
- Command payload hashes must be 64 lowercase hexadecimal characters.
- History and receipt rows reference authoritative users and leads/tasks.
- The command only writes `responsible_user_id`; the legacy `responsible_id` column is left byte-for-byte untouched.

## 7. Remaining integration blockers

This proof is deliberately not wired into the CRM runtime.

- **D-03/D-04/D-05 / Issue #46:** accepted session authority, complete trusted-principal contract and explicit action permission wiring are not yet closed.
- **Issue #48:** task-recipient eligibility is unresolved. The proof requires an injected policy and does not select active-agents-only as an owner decision.
- **Issue #34:** the repository-level handoff preview now exists in the spike with a conservative field allowlist; it still needs owner review and a protected HTTP route for the specific lead.
- **Issue #47:** task status transitions remain unresolved. Every future task mutation must participate in the shared version/lock contract.
- **Interaction/follow-up integration:** the current CRM writer must lock and revalidate lead ownership in the same transaction before creating a task. Otherwise a request begun by the former owner could create a task after reassignment commits.
- **Issue #45:** external BI/report/export consumers of legacy `responsible_id` remain unverified. This proof does not change the field.
- **Issues #49/#50:** buyer lifecycle, exchange claim and related task behavior are separate and remain gated.

No production migration, route, UI, identity provider, real client data or deployment is included.

## Current-main precedence — 2026-12-24 (G161)

The statement above that this spike has no protected HTTP route is scoped to this isolated package and its original review date. Current main separately mounts the manager assignment preview/command route backed by migration 017 and Local Admin BFF allowlisting. The isolated spike's callbacks and recipient eligibility policy are not thereby promoted to canonical authorization decisions; Issue #48 remains open and task-transition policy remains gated. The package remains KEEP / historical proof, not a runtime dependency or release acceptance.

## Supersession note — inbound provider assignment — 2026-12-30

This historical spike's statement that every new inbound lead is initially unassigned is superseded for signed provider-webhook intake by the owner-approved round-robin implementation merged in PR #479. Whether manager-created/manual intake is included remains OPEN pending explicit owner scope. This spike is not the release authority; see Release Control MVP-06.

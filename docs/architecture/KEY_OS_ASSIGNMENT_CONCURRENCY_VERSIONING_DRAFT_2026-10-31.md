# KEY OS — assignment concurrency and versioning design

**Status:** TECHNICAL PROPOSAL / NOT APPROVED FOR MIGRATION / INTERNAL_ONLY  
**Date:** 2026-10-31  
**Scope:** Event Core CRM only; one agency, one legal entity. D-01 backend ownership is owner-approved.

## 1. Why this document exists

The manager reassignment contract requires optimistic concurrency for:
- the lead's expected current assignee;
- the exact set of open tasks shown to the manager;
- each task's expected current executor and state/version.

The inspected Event Core schema has `updated_at` on leads and tasks, but no monotonic row-version column. A timestamp is a weak concurrency token: timestamp precision and transaction timestamp semantics can make two distinct updates difficult to distinguish reliably, and not every writer is guaranteed to update it consistently.

Do not implement a multi-record reassignment by trusting a client-provided timestamp or by checking only the current assignee.

## 2. Verified source facts

- `key_leads` has `updated_at timestamptz NOT NULL DEFAULT now()`, but no version column in `001_init.sql`.
- `key_tasks` has `updated_at timestamptz NOT NULL DEFAULT now()`, but no version column in `003_crm_interactions_tasks.sql`.
- Existing task status mutation updates `updated_at = now()` and writes audit in one transaction.
- Existing task read visibility is executor OR current lead owner; standalone tasks are excluded from the first-slice agent policy.
- The manager handoff contract requires a complete open-task set, expected current executor and version for every task, and all-or-nothing behavior.
- There is no manager assignment/reassignment command or assignment-history relation in the inspected candidate.

These are repository observations, not production behavior.

## 3. Proposed concurrency tokens

Add a monotonic `row_version bigint NOT NULL DEFAULT 1` to both `key_leads` and `key_tasks`.

### Version semantics

1. Every successful UPDATE of a lead increments its `row_version` exactly once.
2. Every successful UPDATE of a task increments its `row_version` exactly once.
3. Inserts start at version 1.
4. A no-op command does not issue an UPDATE and does not increment the version.
5. Application code must not be allowed to set an arbitrary lower or higher version.
6. Use a database BEFORE UPDATE trigger (or an equivalently complete database-enforced mechanism) so all writers, not just the new command, advance the version. If trigger enforcement is rejected, every writer must be inventoried and covered by direct SQL acceptance; an application-only convention is insufficient.
7. The version is a concurrency token, not a business timestamp and not an audit substitute.

A dedicated assignment-only version is an alternative, but it would not detect a task status change that removes the task from the open set after manager review. The general row version is therefore the safer default.

## 4. Command protocol

### Manager preview

The server returns a bounded handoff preview containing:
- lead ID, current assignee ID and lead row version;
- the exact open task IDs for that lead;
- for each task: current executor ID, status, and task row version;
- only the minimum task fields required for a human to select recipients.

The client must not infer the open-task set by filtering a broad client-side cache.

### Reassignment command

The command includes:
- lead ID;
- target lead owner;
- expected current lead owner (including explicit null where applicable);
- expected lead row version;
- complete map of every currently open task ID to selected recipient;
- expected current executor and row version for every task;
- mandatory reassignment reason;
- idempotency/request key.

The server does not trust any actor, role, permission or effective current state supplied by the client.

### Transaction

1. Begin transaction and acquire the command idempotency lock/receipt.
2. Lock the actor user row; revalidate active status, manager role and explicit capability.
3. Lock the lead row.
4. Compare current owner and `row_version` with expected values. Conflict if either differs.
5. Read and lock the complete current open-task set for the lead in deterministic task-ID order.
6. Compare exact task IDs, current executor IDs, statuses and row versions with the command. Any missing, extra, duplicate, closed, reassigned or changed task conflicts.
7. Validate every selected recipient against the approved eligibility policy. Until that policy is decided, the command stays disabled; active agents only remains a proposal.
8. Validate mandatory reassignment reason before the first mutation.
9. Update the lead and each task whose selected recipient differs from its current executor.
10. Append lead history, task history for actual executor changes, and allowlisted audit events using the same transaction.
11. Persist the terminal idempotency result in the same transaction.
12. Commit once.

Any stale version, changed open-task set, ineligible recipient, history/audit/idempotency failure or SQL error rolls back every change.

## 5. Lock order and deadlock control

Use one lock order across all code paths:
1. command receipt/idempotency key;
2. actor user row;
3. lead row;
4. task rows sorted by task UUID;
5. distinct target user rows sorted by user UUID.

If the chosen user-row order is changed, all commands touching the same resources must adopt the same order. Keep the lock set minimal and do not lock unrelated contact/private-history rows.

## 6. Idempotency and stale retries

- Same actor + command type + request key + same normalized full payload returns the original committed result.
- Same key with changed lead, target, reason, expected versions, task set or task-recipient map returns conflict and performs no writes.
- A retry after a later reassignment returns the original command result; it never replays the old transition.
- A transaction rollback leaves no successful command receipt.
- Retention and restore semantics remain an explicit open requirement; do not expire keys while legitimate clients/operators may retry.

## 7. Required PostgreSQL acceptance

Use a disposable PostgreSQL 16 database and synthetic records only.

1. Inserted lead/task versions start at 1.
2. Every UPDATE advances the relevant version exactly once.
3. A no-op assignment does not advance lead or task versions.
4. Concurrent lead reassignment: one winner; stale loser conflicts.
5. Concurrent task completion after preview changes the task version/open set; reassignment conflicts without partial writes.
6. Concurrent task reassignment after preview changes version/executor; reassignment conflicts.
7. A changed lead version conflicts even if the assignee happens to be unchanged.
8. Missing/extra/duplicate task IDs conflict.
9. Any task history/audit/idempotency write failure rolls back lead, all task changes and command receipt.
10. Exact replay returns original result after a subsequent reassignment.
11. Changed payload under same key conflicts.
12. Direct SQL UPDATE paths also advance row versions.

## 8. Decision boundary

**Recommendation:** use database-enforced monotonic `row_version` on leads and tasks. This is a technical proposal, not an owner-approved schema decision.

Before implementation:
- complete the source inventory of every Event Core writer to `key_leads` and `key_tasks`;
- choose trigger versus fully enumerated writer updates;
- define command receipt schema/retention;
- approve task-recipient eligibility;
- close D-03/D-04 identity and D-05 action permissions.

No schema migration, source code change, production data migration, route activation or deployment is authorized by this draft.
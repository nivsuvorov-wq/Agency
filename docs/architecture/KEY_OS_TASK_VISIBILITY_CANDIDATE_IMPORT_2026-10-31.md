# KEY OS task visibility candidate import — 2026-10-31

## Status
- Release status: INTERNAL_ONLY
- Branch: `fix/task-visibility-owner-rule-2026-10-31`
- Base: current main after relational-integrity and single-agency documentation merges
- Previous versioned archives remain preserved; this candidate uses a new versioned ZIP and SHA-256 manifest.

## Owner-approved rule implemented in candidate source
An agent can read a lead-linked task when either:
1. the agent is the task's current executor (`key_tasks.assigned_to`); or
2. the agent is the current responsible agent of the linked lead (`key_leads.responsible_user_id`).

The SQL always joins the task to its linked lead. Standalone tasks remain excluded. A task's visibility does not grant access to the linked lead, contact, other leads or private history.

## Scope of this change
- Replaces the unselected task-read policy enum with the single owner-approved executor OR current lead owner predicate.
- Applies the same read predicate to task list and direct-ID detail reads.
- Keeps read visibility separate from mutation permissions. Task status mutation requires an explicit separate policy; the candidate only allowlists an explicit assignee-only policy and does not infer write permission from lead-owner read access.
- Extends PostgreSQL 16 acceptance to two agents and a shared contact with separate leads, tasks assigned to different agents, unrelated-agent denial, no cross-lead expansion, and standalone-task exclusion.
- Extends unit tests for list/detail predicate parity, pagination, role denial, mutation-policy fail-closed behavior and audit rollback.

## Deliberately not included
- Manager general task visibility. The manager's narrowly scoped handoff view is a separate command/workflow and remains unimplemented.
- Lead reassignment and atomic per-task handoff; tracked separately in issue #34 and specified in the merged lead-assignment command contract.
- Final task status mutation permission matrix.
- CRM HTTP route wiring, identity provider selection or canonical backend selection.

## Verification
The active source-tree CI verifies:
- this versioned ZIP's SHA-256 and archive integrity;
- exact byte parity between committed candidate source and ZIP contents;
- dependency lockfile checksums;
- Event Core and Local Admin unit/build and disposable PostgreSQL 16 acceptance.

The ZIP SHA-256 is recorded in `KEY_OS_CANDIDATE_TASK_VISIBILITY_2026-10-31.sha256`. No production data, production migrations, deployment or live CRM routes are used.

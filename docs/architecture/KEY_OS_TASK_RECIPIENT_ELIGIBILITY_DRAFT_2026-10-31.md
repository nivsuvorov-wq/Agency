# KEY OS — task reassignment recipient eligibility

**Status:** POLICY PROPOSAL / NOT OWNER-APPROVED / INTERNAL_ONLY  
**Date:** 2026-10-31  
**Scope:** manager-driven per-task handoff during lead reassignment; Event Core is the sole CRM write owner under D-01.

## 1. Owner-approved boundary

The owner has decided:
- each task has an independent executor, distinct from the current lead owner;
- a task is visible to its executor OR the current owner of its linked lead;
- on a true lead reassignment, the manager explicitly chooses the recipient of every open task individually;
- no silent bulk transfer to the new lead owner;
- lead reassignment and all task handoffs are one atomic operation;
- task read visibility does not grant lead/contact/private-history access.

The owner has **not** decided which employee roles may receive a task reassignment. This document does not convert a proposal into an approved policy.

## 2. Options

| Option | Rule | Advantages | Risks / cost |
|---|---|---|---|
| A. Active agents only | New recipient must be active and have role `agent` | Small, understandable initial policy; aligns task work with lead-handling role; avoids implicit manager/operations task queues | Some legitimate specialist tasks may need a different role later; requires a separate delegation policy for exceptions |
| B. Any active employee with explicit `task.receive` capability | Role is not decisive; an explicit capability grants receipt | Extensible and separates job title from permission | Requires complete D-05 capability lifecycle, admin grant/revoke process and more extensive tests before first release |
| C. Active agent plus explicitly named specialist roles | Agents and a finite allowlist (e.g. operations) | Supports operational work while keeping scope bounded | Role allowlist can become brittle; operational users may see task content without corresponding lead context; requires explicit privacy and visibility design |
| D. Any active employee | Any active user can be selected | Simplest UI validation | Over-broad authority; can route client work to a role without approved responsibility or capacity; not recommended |

## 3. Recommended interim policy

**Recommend Option A for the first CRM slice, subject to owner approval:** the recipient must be an active `key_users` row whose authoritative role is `agent`.

Rationale:
- initial lead assignment already targets active agents;
- the current agent read-scope implementation is intentionally narrow;
- a manager can still choose a different active agent for each open task, or keep an already eligible executor;
- managers and operations do not gain task execution rights merely because of their role names;
- a future specialist delegation model can be added through explicit D-05 capability and visibility decisions rather than an informal exception.

This is a recommendation only. Do not wire the policy into a protected route until approved.

## 4. Edge cases the policy must settle

1. **Current executor remains selected:** allowed only if still active and eligible; no task update/history event if unchanged.
2. **Current executor is inactive:** the task remains open and visible only through approved manager handoff context; manager must choose another eligible active agent before reassignment commits.
3. **Target becomes inactive during review:** lock/revalidate target user inside the transaction; reject the entire command.
4. **Target role changes during review:** lock/revalidate authoritative role/capability inside the transaction; reject the entire command.
5. **No eligible recipient:** do not silently keep an ineligible assignment or auto-select the lead's new owner; abort and escalate to an authorized administrator under a separately approved process.
6. **Completed/cancelled task:** not part of the open-task handoff set; preserve existing executor and history.
7. **Standalone task:** excluded from the first-slice agent task policy; it is not part of a lead reassignment handoff.
8. **Task owner and lead owner differ:** preserve that distinction; do not infer that the new lead owner should receive the task.
9. **Manager's own user row:** manager is not eligible under Option A unless a future explicit capability permits it.
10. **Operations/admin:** no implicit eligibility; no role-name exception.

## 5. Enforcement and acceptance

Eligibility must be enforced by Event Core inside the same transaction as the lead/task changes:
- derive actor from the trusted server principal;
- validate manager capability separately from recipient eligibility;
- lock every distinct target user row in stable user-ID order;
- recheck active status and authoritative role/capability under lock;
- reject the entire command if any one recipient fails;
- never rely on a client-side employee dropdown as the security boundary.

Acceptance using synthetic PostgreSQL records:
- active agent accepted;
- inactive agent rejected;
- manager rejected under Option A;
- admin and operations rejected under Option A;
- role changed between preview and commit rejected;
- target deactivated between preview and commit rejected;
- same current active agent selected causes no task update/history;
- inactive current executor cannot be selected as a new recipient;
- one invalid recipient in a multi-task handoff rolls back every lead/task/history/audit change;
- no eligible recipient causes a conflict/escalation, not a guessed fallback.

## 6. Decision status

- D-01 Event Core backend ownership: OWNER-DECIDED.
- D-07 independent task assignee, task visibility and per-task manager handoff: OWNER-DECIDED.
- Eligible recipient role set: OPEN.
- Option A active agents only: RECOMMENDED, NOT APPROVED.
- D-05 action permissions: PARTIALLY DECIDED.
- Release remains `INTERNAL_ONLY`.

No migration, source change, route activation, production data migration or deployment is authorized by this proposal.

## Related lifecycle boundary

Task status transition permissions and the allowed state graph are tracked separately in [Issue #47](https://github.com/nivsuvorov-wq/Agency/issues/47). Recipient eligibility does not grant status mutation rights. The lead handoff must preserve task status and only change the executor for the exact open-task set.


## Current-main implementation boundary — 2026-12-24

Current main includes migration 017 and source-wired lead assignment/selected task-recipient handoff through Event Core HTTP and Local Admin BFF. This does not resolve the recipient-role policy: eligible role set remains OPEN, and the recommended active-agent-only option is NOT APPROVED. Keep this document as a policy proposal, not an implementation authorization. Preserve atomic explicit per-task selection; no silent bulk transfer. Issue #45 legacy `responsible_id` compatibility remains OPEN. Runtime, PostgreSQL, browser and production security acceptance remain NOT_RUN. Repository PUBLIC; product INTERNAL_PRODUCT / NOT_PRODUCTION_READY.
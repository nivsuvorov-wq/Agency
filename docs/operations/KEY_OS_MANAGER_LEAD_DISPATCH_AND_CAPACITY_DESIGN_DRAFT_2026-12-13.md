# KEY OS — диспетчерская руководителя, распределение лидов и загрузка агентов

**Версия:** 0.1  
**Дата:** 2026-12-13  
**Статус:** DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR RUNTIME  
**Package:** WP-0.4bx

## 1. Purpose

Define one manager workspace for intake, first-response control, manual assignment, reassignment, inactive-lead routing and transparent agent workload. Reuse existing canonical leads, tasks, activities, assignment history and SLA policy/read models. Do not create a second queue/worker, second task register or automatic lead distributor.

The goal is not to maximize assignments per agent. It is to make the manager's next action obvious while preserving deliberate human choice and the complete history of every request.

## 2. Authoritative operating rules (do not regress)

The following rules are already recorded as owner-confirmed in the buyer operating process and lifecycle/assignment contracts:

1. Every new lead enters a shared manager-owned unassigned queue.
2. The manager manually selects one active agent for each initial assignment.
3. Each lead has one current responsible agent. A contact may have multiple distinct leads handled by different agents.
4. Reassignment is manager-only, requires a reason, uses optimistic lead/task versions and idempotency, and preserves append-only assignment/audit history.
5. The manager must explicitly choose the recipient of each open task during reassignment. No silent bulk transfer and no silently orphaned task.
6. First contact attempt target is within 5 minutes after the request is registered in CRM during configured working hours. Out-of-hours requests are handled at the beginning of the next working period. Exact working calendar is not yet configured/approved.
7. Three unanswered outbound phone calls on three distinct local calendar days move the lead out of active handling into the inactive exchange.
8. **Superseding owner decision:** the inactive-exchange queue is manager-only. Agents do not browse or self-claim exchange leads. The manager manually assigns an exchange lead to a selected active agent.
9. Manager chooses task recipients individually. Task executor visibility does not grant unrestricted lead/contact access.
10. No automatic distribution, capacity algorithm, AI scoring or agent self-claim is permitted in the first operating slice.

Older draft text suggesting agent self-claim or first-agent-claim-wins is superseded by the manager-only decision recorded in the lifecycle and assignment contracts. This document does not reopen that decision.

## 3. Existing capability baseline — avoid duplicate systems

Static source/document review found:
- Event Core candidate contains a manager-only assignment/reassignment repository with trusted manager principal, named action authorization, eligible-recipient policy seam, lead/task optimistic versions, idempotency receipt, append-only lead/task assignment rows and audit writes.
- Reassignment preview returns current owner/version and open tasks with each task's assignee, due date, priority and version.
- Local Admin manager control was previously wired for initial assignment and reassignment; reassignment requires reason, preview and explicit per-task handoff.
- Existing manager-configurable SLA policies cover first outbound response, lead inactivity after outbound interaction and overdue open tasks. The manager preview is request-driven; it does not establish a background scheduler or proactive notification worker.
- Existing sales analytics expose funnel, agent activity and first-response measures, but they are not a complete dispatch command or workload-capacity policy.
- Existing operating process defines the manager's unassigned queue, 5-minute response target, three-distinct-days no-answer rule and basic management counters.

These are candidate source/document facts, not proof of active production runtime. Exact API route mounting, data scope, browser behavior and production readiness remain separate gates.

## 4. One manager dispatch workspace

The workspace is a composed read model over canonical records, not a new operational entity. Recommended panels:

### 4.1 New / unassigned intake

Fields, subject to existing manager read scope:
- lead/request ID and safe contact display;
- source and campaign identifiers where known;
- received/CRM registration timestamp;
- age in working time and current first-response SLA state;
- request summary and property need;
- duplicate/review warning if an existing canonical review case exists;
- available assignment action.

Default order: oldest registered request first. SLA-breached and near-due filters may be available, but visual sorting never assigns a lead automatically. The precise tie-break order is an owner decision.

### 4.2 First-response control

Show:
- due within SLA;
- breached first-response target;
- first outbound attempt timestamp/outcome if present;
- out-of-hours / next-working-period state;
- missing or invalid event evidence.

Use the existing SLA policy and preview semantics. Do not create a second timer, scheduler, SLA policy table or notification service. Until working hours, holidays, timezone and the precise qualifying first-attempt event are configured, show the limitation explicitly; do not silently calculate a false breach.

### 4.3 Active workload by agent

For each active agent show factual, unweighted counts:
- current active assigned leads;
- leads by journey stage;
- open tasks due today and overdue;
- active leads without a next action;
- paused leads with a due review/follow-up;
- first-response breaches and current response cohort summary.

Counts are operational snapshots, not a performance score or workload equivalence. A lead in presentation/decision may require different effort from a new lead. Do not infer agent availability, quality, skill, conversion probability or fair capacity from raw counts.

No composite capacity score, automatic maximum-lead threshold or automatic balancing in v0.1. A manager may use the facts to choose a recipient, but the system must not recommend a supposedly optimal agent without an approved and validated policy.

### 4.4 Inactive exchange

Manager-only list of leads whose three-distinct-days rule has been satisfied. Show the minimal manager-authorized context needed to decide the next owner, including the no-answer activity dates and prior assignment history. No agent self-claim action or agent exchange browser is permitted.

A manager manually assigns the lead to a selected active agent through the same canonical assignment command. This is a new assignment/handoff event; do not erase previous ownership or activities. The lead must not be automatically closed merely because it remains in exchange.

### 4.5 Reassignment review

Use the existing preview → explicit confirmation path:
1. Fetch current lead owner/version and complete open-task set.
2. Manager selects new active agent.
3. Manager enters mandatory reassignment reason.
4. Manager explicitly chooses the recipient for every open task.
5. Submit the complete task map with expected versions and idempotency key.
6. On success refresh the workspace; on conflict reload current owner/task state and ask manager to review again.

Do not infer that the new lead owner should automatically receive every task. Do not hide open tasks or silently leave them assigned to the previous agent.

## 5. Priority and queue semantics

Priority is a manager attention aid, not a lead quality score.

Recommended filters:
- first-response SLA breached;
- SLA due soon;
- oldest unassigned;
- no next action;
- overdue next task;
- paused review due;
- inactive exchange awaiting manager routing;
- source/campaign;
- current owner;
- journey stage and qualification state.

Use actual SLA state and timestamps. Do not derive urgency from lead source, budget, property price, UTM or an AI score. A lead with a high budget is not automatically more deserving of service.

Default queue ordering can be oldest-first, while the manager may explicitly filter for breaches. Final priority ordering and “due soon” window need owner confirmation.

## 6. SLA calculation and evidence

Keep three distinct clocks:
1. CRM receipt/registration time — when the lead became available to the agency;
2. first outbound contact attempt — actual recorded activity, not task creation or message draft;
3. buyer response / two-way contact — a separate event and not the same as the first attempt.

The current owner rule is a 5-minute first-attempt target during working hours. Out-of-hours requests are processed at the beginning of the next working period. Exact working schedule, holidays and timezone are open configuration. The first-attempt qualifying channels/outcomes must follow the existing approved SLA policy; do not broaden them by assumption.

Display SLA status as one of:
- `within_target`;
- `due_soon` (only after the window is owner-approved);
- `breached`;
- `not_due_out_of_hours`;
- `not_applicable`;
- `unknown_policy_or_evidence`.

A missing timestamp or unavailable work calendar is not zero elapsed time and not a false green status. Late-entered activity must use actual occurrence time and preserve recorded-at time separately if supported by the canonical activity model.

The 3-day no-answer rule is separate from first-response SLA. Only qualifying unanswered outbound phone activities on three distinct local dates count. Multiple calls on one date count once. The configured agency timezone must be explicit; do not hardcode a timezone into a report.

## 7. Agent capacity and fairness

The first version is descriptive, not prescriptive.

Show counts with clear definitions and as-of time. Distinguish:
- current assigned lead inventory;
- newly received leads during a period;
- first-response workload;
- active follow-up workload;
- open task workload;
- stage distribution;
- paused/nurture workload;
- exchange assignments.

Do not compare raw completed-deal counts without cohort maturity and assignment-at-event history. Current owner is not historical owner. Reassignment must not rewrite earlier ownership or attribute all prior lead work to the latest agent.

Potential future capacity inputs (availability schedule, leave, part-time schedule, role/skills, lead complexity, response history) are not currently approved. Do not collect or use them until owner policy, privacy scope and data source are defined.

## 8. Assignment rules and safeguards

- Only manager can assign/reassign or route an exchange lead.
- Recipient must pass the existing injected active-agent eligibility policy; do not infer eligible status from a display list alone.
- Initial assignment reason may remain optional under current owner rule; reassignment reason is mandatory.
- Assignment and current owner update are atomic with audit/history.
- Use expected lead/task versions; stale preview returns conflict.
- Idempotency replay with same payload returns original result; same key with changed task-recipient map conflicts.
- Open-task handoff is per-task explicit.
- Same-agent reassignment is a no-op without duplicate history/audit.
- Manager workspace does not grant broader manager task visibility or contact scope beyond existing named actions and scoped endpoints.
- Exchange lead routing does not reveal other agents' unrelated leads, contact records or private notes.
- No agent self-claim endpoint, no agent exchange queue, no hidden automatic round-robin.

## 9. Metrics for management

Initial dashboard measures:
- inbound leads received by cohort/source;
- unassigned inventory and age;
- first-response SLA within-target / breached / unknown;
- median and percentile time to first attempt only when event definitions and work calendar are consistent;
- assignment delay (CRM receipt to assignment);
- active inventory and stage distribution by current owner;
- open/overdue tasks and leads without next action;
- exchange entries, manager reassignments and reactivation outcomes;
- reassignment count/reasons;
- lead qualification and deal outcomes only under the separate WP-0.4bw semantics.

Every metric states period, cohort/event date, as-of cutoff, denominator, timezone and missing-data limitation. Do not conflate assignment delay with first-response delay. Do not treat lead count as revenue or agent productivity on its own.

## 10. Exceptions and recovery

- Duplicate provider delivery: one canonical lead; show source event/idempotency state, do not create a second queue item.
- Failed source integration: visible failure/retry state in the integration path; do not fabricate a lead or mark it assigned.
- Assignment conflict: reload latest owner and task preview; no partial handoff.
- Agent becomes inactive between preview and command: recipient eligibility policy rejects; manager selects another active agent.
- No active eligible agent: retain lead in manager queue and expose exception; do not auto-assign to an inactive user.
- Missing first-response policy/calendar: mark SLA unknown; manager still sees receipt age.
- No next action: show as an operational exception; do not create a synthetic task without manager/agent intent.
- Exchange lead not yet routed: keep it in manager-only exchange; do not auto-close or expose to agents.
- Reassignment with tasks: all open task recipients must be explicitly resolved; transaction fails atomically if any expected version changed.

## 11. Acceptance scenarios (future tests; NOT RUN)

1. New inbound lead appears exactly once in manager unassigned queue, ordered by CRM registration time.
2. Duplicate provider delivery does not create a duplicate lead/queue item.
3. Manager can assign one selected active agent; agent cannot assign.
4. Assignment updates current owner and appends history/audit atomically.
5. Initial assignment leaves journey stage unchanged.
6. First-response SLA uses configured working calendar and actual outbound activity time.
7. Out-of-hours lead is not falsely marked breached before next working period.
8. Missing calendar or evidence yields unknown, not zero/green.
9. SLA preview identifies the underlying lead/task and remains request-driven; no hidden scheduler is assumed.
10. Three unanswered calls on three distinct local dates enter inactive exchange; multiple calls same day count once.
11. Inactive exchange is visible to manager only; agent self-claim is denied/not exposed.
12. Manager routes an exchange lead to a selected active agent using the canonical assignment path.
13. Inactive exchange does not auto-close the lead.
14. Agent workload counts reconcile to canonical active assignments/tasks at the same as-of cutoff.
15. Workload panel does not expose unrelated leads or private activity to other agents.
16. Workload counts are not converted into a hidden capacity score or automatic recommendation.
17. Reassignment requires a reason and explicit recipient for each open task.
18. Stale lead/task version fails atomically and refreshes preview.
19. Idempotent retry does not duplicate assignment history/audit.
20. Same-agent reassignment is a no-op.
21. Current owner changes do not rewrite historical assignment attribution.
22. No-next-action and overdue-task alerts link only to records the manager is authorized to open.
23. Queue metrics distinguish receipt, assignment and first-response timestamps.
24. Candidate source presence is not treated as production runtime availability.

## 12. Owner decisions still required

1. Exact agency working hours, weekdays, holidays and timezone for the 5-minute SLA.
2. Exact activity channel/outcome that satisfies “first contact attempt”.
3. Queue tie-break and due-soon window.
4. Whether to display workload only or later introduce explicit agent availability/leave/skills.
5. Whether manager exchange preview may show full lead detail or a field-allowlisted summary; agent preview remains prohibited.
6. Final named action/API route and manager read scope for the composed dispatch workspace.
7. Which agent roles/statuses qualify as active recipients and how deactivation races are handled.
8. Metric definitions and cohort windows for median/percentile response reporting.

## 13. Implementation gates and non-goals

This package is design-only. Do not create a new queue table, worker, scheduler, SLA engine, task ledger, notification service, round-robin allocator, AI score, workload threshold or agent self-claim path. Reuse canonical lead/task/activity/assignment/SLA sources after exact route and scope verification.

No source, schema, migration, API, UI, tests, action policy or runtime integration was changed. No tests, GitHub Actions, PostgreSQL, browser, server, migration or deployment were run. Product remains PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. This is a design draft, not runtime authorization.


## Superseding owner decision — automatic round-robin for new inbound leads — 2026-12-30

The owner approved automatic deterministic round-robin assignment of each newly accepted inbound lead among active agent accounts, with manager-controlled manual reassignment. This decision supersedes the manual-only and “no automatic distribution” statements in §§1–2, 8, 11 and 13 of this 2026-12-13 draft. The document remains supporting design, not the release authority; the current normative decision and implementation gates are in the Release Control.

- Eligible recipients: active users with role agent only; no manager/admin/inactive recipients.
- Allocation must be serialized and durable. One successful new lead assignment consumes one turn; provider replay/idempotent retry never consumes another turn or changes an existing assignment.
- Manager reassignment uses the existing protected assignment path and does not change the round-robin position.
- If no eligible active agent exists, leave the lead unassigned for manager handling.
- Equal turn-taking only; no workload, value, source, property, personal-data or performance weighting.
- This decision does not approve first-task creation, notifications, SLA/escalation, working-hours calendar, consent mapping, provider-specific public ingress or deployment. Those remain separate decisions/gates.

The prior manual-assignment acceptance scenario in §11 must be replaced for new inbound leads by: “a newly accepted lead is assigned exactly once to the next active agent in round-robin order; replay does not advance the turn; manager reassignment remains available and does not alter the allocator position; no eligible active agent leaves the lead unassigned.” Existing manager manual assignment remains valid for manager-created leads and explicit exceptions.


## Implementation status — Option A round-robin — MERGED / TASK AND NOTIFICATION SLICES DEFERRED — 2026-12-30

- The owner-approved Option A assignment slice is implemented by PR #479, squash merge `1e25cfb73952530d5a1d50e90dabac4ed5e6b71f`.
- New signed-provider leads are assigned atomically to active agent-role accounts in deterministic equal-turn order. Concurrent intake is serialized; replay does not consume another turn; no eligible agent leaves the lead unassigned; manager reassignment preserves the existing protected command and does not move the cursor.
- Focused and post-merge PostgreSQL 16 acceptance passed on Node 22/24/26, including runtime-role least privilege and 10-agent sequential/concurrent distribution. Broad source-tree suites remain baseline-red with zero new failure identities; see Release Control.
- This implementation does not authorize or implement task-on-assignment, due-time policy, notifications, SLA/escalation, business-hours calendars, consent/purpose mapping, public provider ingress, staging, deployment or live pilot. Those remain separate owner decisions. OPS-01 remains $0 and product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.


## Implementation status — manager-created manual lead intake — MERGED — 2026-12-30

- PR #481, squash merge `3b788c3ed077ad9c33ce78b226dee4c3da67751d`, extends the same durable round-robin allocator to manager-created manual leads. There is one shared cursor across signed-provider and manager-created intake.
- Manual creation defaults to automatic assignment to the next active agent. A manager may select an active agent explicitly at creation; this requires both `lead.create` and `lead.assign`, writes employee-attributed assignment history/audit, and does not advance the cursor.
- Exact replay preserves the original lead and assignment; changed payload/assignee under the same request ID conflicts. If no active agent exists, the lead remains unassigned in the manager queue. Subsequent manager reassignment remains protected and does not affect the cursor.
- Exact-head Event Core/Local Admin PG16 and runtime-role acceptance passed on Node 22.23.4/24/26; focused browser and HTTP acceptance passed. Broad suites remain baseline-red with 0 new failure identities against pinned baseline; see Release Control.
- No task, notification, SLA, due-time, calendar, consent, public ingress, staging, deployment, live pilot or paid infrastructure behavior is added or authorized.

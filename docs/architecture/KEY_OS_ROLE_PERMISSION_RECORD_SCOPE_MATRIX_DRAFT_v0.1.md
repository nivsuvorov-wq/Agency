# KEY OS — Role, permission and record-scope matrix (decision draft v0.1)

**Status: DRAFT / NOT APPROVED / INTERNAL_ONLY.** This document describes a proposed policy and a reviewable implementation boundary. It does not grant permissions, change runtime behavior, or authorize CRM route wiring.

Date: 2026-10-31

## 1. Purpose and non-negotiable rules

KEY OS serves one agency and one legal entity. This is not a multi-tenant or SaaS design.

Authorization is evaluated in three separate layers:

1. **Role capability:** may this role perform this type of action?
2. **Record scope:** may this principal access this specific lead/contact/task?
3. **Action and field scope:** may this principal read or change these fields and perform this transition?

All three checks must pass. A role name alone never grants access to all CRM data.

Security invariants:
- Deny by default when the role, policy, ownership, assignment, or team relationship is missing or ambiguous.
- Actor ID, role, assignee, owner, team, and permission are derived from trusted server-side records, never from browser request fields.
- Apply the same record scope to direct reads, lists, search, counts, dashboards, exports, mutations, and background jobs.
- Do not reveal whether an inaccessible record exists; return a non-enumerating response.
- Sensitive access and all ownership/assignment changes are auditable.
- No CRM routes are mounted and no production data is permitted until the release gates in this document and the authorization decision register are closed.

## 2. Proposed role boundaries

| Role | Intended responsibility | Proposed data boundary | Explicitly not implied |
|---|---|---|---|
| Agent | Own buyer journey and client communication | Leads assigned to that agent; contacts only under the approved contact-sharing rule; tasks under the approved task-visibility rule | Other agents' leads, unassigned queue, team-wide data, exports, user administration |
| Manager | Distribute new enquiries, supervise agents, resolve operational exceptions | Own records plus records of explicitly managed team members; unassigned triage queue only through a dedicated permission and scoped query | Agency-wide access merely because role is manager; access outside managed team |
| Admin | Maintain user accounts, roles, access configuration and system settings | User/configuration records required for administration; client CRM data only through a separate explicit, audited permission | Automatic access to contact details, conversation notes, exports, or all CRM records |
| Operations | Perform specifically defined administrative/transaction support | Minimum fields and records needed for approved operational tasks; access should be action-specific and time-bounded where practical | Blanket contact access, private notes, sales conversations, or exports |

**Recommendation for discussion:** keep admin and operations out of routine client-data scope. Give managers no broader access until team membership and the management workflow exist. The first usable CRM permission set should be limited to agents working explicitly assigned leads, plus a separately designed manager triage/assignment workflow.

## 3. Capability matrix — proposed, not approved

Legend: **Proposed** = candidate policy for owner review; **Denied by default** = no implementation permission; **Separate decision** = requires a specific use case and approval.

| Capability | Agent | Manager | Admin | Operations |
|---|---|---|---|---|
| Read own assigned lead | Proposed: yes | Proposed: yes | Denied by default | Denied by default |
| Read another agent's lead | Denied | Proposed: managed team only | Separate audited permission | Denied |
| Read unassigned lead queue | Denied | Proposed: dedicated triage permission | Denied by default | Separate decision |
| Assign an unassigned lead | Denied | Proposed: yes, within managed team | Denied by default | Separate decision |
| Reassign an assigned lead | Denied | Proposed: yes, with reason and audit | Denied by default | Denied |
| Read contact details | Proposed: only through an accessible lead | Proposed: through managed-team lead | Separate audited permission | Minimum fields only after use case approval |
| Read interaction history/notes | Proposed: accessible lead/contact only | Proposed: managed-team scope; sensitive-note policy still needed | Denied by default | Denied by default |
| Create interaction | Proposed: accessible lead/contact | Proposed: managed-team scope | Separate decision | Denied by default |
| Create task | Proposed: own lead; assignee policy unresolved | Proposed: managed-team scope | Separate decision | Separate decision |
| Assign task to another employee | Denied by default | Proposed: managed-team scope | Denied by default | Denied by default |
| Change task status | Proposed: visible task only; transition graph unresolved | Proposed: managed-team scope | Denied by default | Separate decision |
| Merge/archive/delete records | Denied | Separate decision with reason and audit | Denied by default | Denied |
| View aggregate metrics without PII | Own metrics | Managed-team metrics | Agency aggregate | Limited operational metrics |
| Export client data | Denied | Denied by default | Separate explicit permission, approval and audit | Denied |
| Manage users and roles | No | No | Proposed: yes, audited | No |
| Configure integrations/secrets | No | No | No by default; separate technical permission | Separate scoped permission; secret values never readable |

No row marked “Proposed” is an active permission. This matrix must be approved before it is converted into an executable policy.

## 4. Record scope rules and edge cases

### 4.1 Leads

Candidate baseline:
- One lead has one current responsible agent.
- Agent read access is scoped in SQL by the trusted actor ID matching the lead's current responsible user.
- Reassignment is a manager-only command in the managed-team boundary, not an editable field on a generic lead update.
- Assignment history must retain previous owner, new owner, actor, timestamp, and reason. Reassignment must not erase activities or require the client to repeat information.
- Unassigned leads belong in a separate manager triage queue. They must not leak into agent lists.
- The first successful authorized assignment must be atomic to prevent two managers assigning the same lead concurrently.
- Disabled-agent/offboarding records must remain visible to an authorized manager for controlled transfer; they must not be silently reassigned.

Current implementation evidence: lead list and single-record reads are SQL-scoped to `responsible_user_id = principal.userId`. There is no manager/team repository or triage queue in the candidate.

### 4.2 Contacts and duplicate identity

Current implementation behavior:
- A contact is readable by an agent if at least one lead for that contact is assigned to that agent.
- Therefore, if the same contact has separate leads assigned to two agents, both agents can read the shared contact record.
- Contact listing/search is not implemented in the scoped repository.

Decision required: does a contact become shared across all agents who have any assigned lead for that person, or does the agency require one primary contact owner with controlled collaboration?

Recommended safe interim rule: do not add contact search/list, contact-level edits, merge, export, or unrestricted direct reads. Keep contact reads reachable only through an authorized lead until the owner chooses the sharing model. Test duplicate and multi-lead cases explicitly.

### 4.3 Tasks

Three existing candidate predicates are available:
- `lead_owner`: visible when the linked lead belongs to the agent.
- `task_assignee`: visible when the task is assigned to the agent; a linked lead is still required.
- `lead_owner_and_assignee`: both the linked lead owner and task assignee must be the agent.

No task predicate is approved. Existing test fixtures select `lead_owner` only for regression continuity; that is not a product decision.

Decision required:
- Can a task be delegated to another agent while the lead remains with its responsible agent?
- If yes, should the assignee see task details only, or also the full lead/contact context?
- Who may reassign, cancel, reopen, or complete a task?
- Are tasks without a lead supported? They are currently excluded from agent scope.

Recommendation: keep tasks linked to a lead in the first CRM slice. Do not permit cross-agent task assignment until the delegated-task visibility and context policy is defined. Do not silently pick a predicate at runtime.

### 4.4 Manager team boundary

A manager must not receive agency-wide access just because `role = manager`.

Before manager access exists, define:
- how a manager is assigned to a team;
- whether teams are flat or hierarchical;
- whether managers can access only direct reports or nested teams;
- how temporary coverage and absence are handled;
- how transfers/offboarding affect historical records;
- whether managers can read all notes or only operationally necessary fields.

If team scope is approved, add an explicit authoritative team membership model and SQL-scoped repositories. Do not rely on a client-supplied team ID or a UI filter.

### 4.5 Admin and operations

Admin permissions should cover account lifecycle and system configuration, not automatically client conversations. Any exceptional CRM access must be a distinct capability, justified, logged, and periodically reviewed.

Operations is not a generic “support can see everything” role. Before granting access, write down the actual tasks (for example, document coordination or transaction status updates), required fields, permitted actions, and prohibited sensitive fields. No access is granted until that job is defined.

## 5. Data and audit requirements

Before implementing manager or delegated-task access:
- authoritative team membership (only if the approved management model needs it);
- assignment history with actor, prior/current assignee, reason and timestamp;
- explicit triage/claim semantics for unassigned leads;
- task assignment history if task delegation is allowed;
- field-level policy for notes, contact details, financial/document data and exports;
- offboarding and transfer workflow.

Audit requirements for sensitive commands:
- record actor, operation, entity, before/after identifiers or minimal state, timestamp, request correlation ID, and reason where required;
- never store raw session tokens, passwords, or unnecessary PII/notes in audit payloads;
- audit insert and business mutation must be atomic or use a reliable outbox;
- application runtime role should append, not update/delete audit records;
- define privileged database access, retention, backup and audit review.

## 6. Acceptance test matrix

The following must be executable tests before any CRM route is mounted:

| Scenario | Expected result |
|---|---|
| Agent requests own assigned lead | Allow |
| Agent requests another agent's lead by guessed UUID | Deny; no existence disclosure |
| Agent lists leads | Only their assigned leads |
| Agent requests an unassigned lead | Deny |
| Manager requests lead outside managed team | Deny |
| Manager assigns an unassigned lead inside managed team | Allow only with approved capability; write assignment history and audit atomically |
| Two managers race to assign one lead | Exactly one assignment succeeds |
| Reassignment without reason (if reason required) | Deny |
| Contact has leads assigned to two agents | Match the explicitly approved contact-sharing policy |
| Agent requests task assigned to another agent | Match approved task policy; no implicit access |
| Task without lead | Deny until a separate ownership policy is approved |
| Browser supplies actor/role/owner/team/assignee fields | Ignore or reject; never elevate |
| Admin manages a user account | Allow only approved admin capability; no automatic CRM read access |
| Admin requests client notes | Deny unless separate audited capability is approved |
| Operations requests a field outside the approved minimum | Deny |
| Search/count/export attempts to bypass record scope | Deny or return only scoped records |
| User is disabled during an active session | Subsequent request denied |
| Assignment or task audit insert fails | Business mutation rolls back |
| Team membership store is unavailable | Manager access denied; no global fallback |

All tests must run against both unit-level policy checks and disposable PostgreSQL acceptance. Route-level tests must use the actual trusted session adapter once one is selected.

## 7. Owner decisions still required

| Decision ID | Question | Recommended safe interim behavior |
|---|---|---|
| AUTH-02 | Are contacts shared across agents through any assigned lead, or is there one primary owner? | Keep access only through assigned leads; no contact list/search |
| AUTH-03 | Which task visibility predicate is correct? | No production task route; keep policy explicit |
| AUTH-04 | Can agents assign tasks to teammates? | Self-assignment only if task creation is enabled; otherwise no cross-agent assignment |
| AUTH-05 | Are standalone tasks without leads needed? | Deny/exclude |
| AUTH-06 | What is the manager's team boundary? | No manager CRM access until authoritative team membership exists |
| AUTH-07 | Does admin need exceptional access to client data? | No CRM data access by default |
| AUTH-08 | What exact work does operations perform? | No client-data access until minimum fields/actions are specified |
| AUTH-09 | Who may search, count, report, and export? | Same record scope as direct reads; exports denied |
| AUTH-10 | What are valid task status transitions and who may perform them? | Keep current allowlist only as technical validation, not approved lifecycle policy |
| AUTH-13 | What happens to leads/tasks when an agent is disabled or transferred? | Block silent reassignment; require audited manager workflow |

These are business-policy decisions. The document does not mark any of them approved.

## 8. Implementation sequence after approval

1. Approve contact-sharing and task-visibility rules for the initial agent slice.
2. Define manager/team structure and triage workflow before implementing manager access.
3. Define operations job and admin data-access boundary before granting those roles.
4. Add only the minimum schema required by approved rules; provide read-only preflight and safe forward migration.
5. Implement SQL-scoped repositories and transactional audited commands.
6. Add negative tests for IDOR, list/search/count/export, assignment races, disabled users and audit rollback.
7. Integrate trusted authentication, CSRF/Origin protection and route-level tests.
8. Complete privacy/security, retention, backup/recovery and operational acceptance.

Do not implement all roles in one release. Start with the smallest approved agent workflow, then manager assignment/triage, then any narrowly defined support roles.

## 9. Source references in the repository

- `AUTHORIZATION_DECISION_REGISTER_V46_8.md`
- `AUTH_RBAC_CONTRACT_DRAFT.md`
- `CRM_RESOURCE_SCOPE_DESIGN_DRAFT.md`
- `CRM_RESOURCE_SCOPE_IMPLEMENTATION_STATUS.md`
- `CONTACT_SCOPE_IMPLEMENTATION_REPORT.md`
- `TASK_RESOURCE_SCOPE_IMPLEMENTATION_REPORT.md`
- `server/src/authz.mjs`
- `server/src/lead-scope-repository.mjs`
- `server/src/contact-scope-repository.mjs`
- `server/src/task-scope-repository.mjs`

## 10. Release status

Remain `INTERNAL_ONLY`. This draft changes no code, database schema, runtime permission, migration, or release status. Do not mount CRM routes or use production personal data based on this document.

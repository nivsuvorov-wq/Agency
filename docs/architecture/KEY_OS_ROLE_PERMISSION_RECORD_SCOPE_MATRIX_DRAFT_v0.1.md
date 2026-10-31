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
- Deny by default when the role, policy, ownership, assignment, or resource ownership/assignment relationship is missing or ambiguous.
- Actor ID, role, assignee, owner, and permission are derived from trusted server-side records, never from browser request fields.
- Apply the same record scope to direct reads, lists, search, counts, dashboards, exports, mutations, and background jobs.
- Do not reveal whether an inaccessible record exists; return a non-enumerating response.
- Sensitive access and all ownership/assignment changes are auditable.
- No CRM routes are mounted and no production data is permitted until the release gates in this document and the authorization decision register are closed.

## 2. Proposed role boundaries

| Role | Intended responsibility | Proposed data boundary | Explicitly not implied |
|---|---|---|---|
| Agent | Own buyer journey and client communication | Leads assigned to that agent; contacts only under the approved contact-sharing rule; tasks under the approved task-visibility rule | Other agents' leads, unassigned queue, exports, user administration |
| Manager | Distribute new enquiries, supervise agents, resolve operational exceptions | Owner-decided: read all leads in the one agency, including unassigned leads; manually assign new enquiries and control reassignment | User administration, system settings, unrestricted export/deletion or access to secrets merely because role is manager |
| Admin | Maintain user accounts, roles, access configuration and system settings | User/configuration records required for administration; client CRM data only through a separate explicit, audited permission | Automatic access to contact details, conversation notes, exports, or all CRM records |
| Operations | Perform specifically defined administrative/transaction support | Minimum fields and records needed for approved operational tasks; access should be action-specific and time-bounded where practical | Blanket contact access, private notes, sales conversations, or exports |

**Owner-decided baseline:** agents read only their assigned leads; manager reads all leads in the one agency, including unassigned leads, and manually distributes new enquiries. This is not a team-scoped model. Keep admin and operations out of routine client-data scope until their actual responsibilities and minimum permissions are defined. Other manager powers remain least-privilege and require separate decisions.

## 3. Capability matrix — proposed, not approved

Legend: **Proposed** = candidate policy for owner review; **Denied by default** = no implementation permission; **Separate decision** = requires a specific use case and approval.

| Capability | Agent | Manager | Admin | Operations |
|---|---|---|---|---|
| Read own assigned lead | Proposed: yes | Proposed: yes | Denied by default | Denied by default |
| Read another agent's lead | Denied | Owner-decided: yes, any lead in the agency | Denied by default | Denied |
| Read unassigned intake queue | Denied | Owner-decided: yes, agency-wide lead visibility includes unassigned leads | Denied by default | Separate decision |
| Read inactive-exchange preview before claim | Proposed: minimum preview only; exact fields OPEN | Owner-decided agency-wide lead read; field policy still applies | Denied by default | Denied by default |
| Assign an unassigned lead | Denied | Owner-decided: yes, manager manually assigns to an active agent | Denied by default | Separate decision |
| Reassign an assigned lead | Denied | Owner-decided: manager-only; preserve history and audit | Denied by default | Denied |
| Read contact details | If at least one linked lead is assigned to the agent; no cross-lead private history inheritance | Denied by default; manager lead read does not grant contact detail access | Separate audited permission | Minimum fields only after use case approval |
| Read interaction history/notes | Accessible assigned lead only; sensitive-note policy unresolved | Separate explicit decision; lead-wide read does not grant interaction/task/private-note access | Denied by default | Denied by default |
| Create interaction | Proposed: accessible lead/contact | Separate decision; not implied by read access | Separate decision | Denied by default |
| Change lead stage/status | Proposed: assigned lead, within approved transition graph | Separate explicit permission; not implied by agency-wide read | Separate decision | Denied by default |
| Create task | On an accessible lead, subject to separate create-task capability; task assignee may differ from lead owner | Separate capability; not implied by lead read | Separate decision | Separate decision |
| Assign task to another employee | Explicit task-delegation capability; permitted recipient must be an eligible active employee | Scoped handoff capability: manager may view and choose recipients for open tasks linked to the lead being reassigned; no general task access implied | Denied by default | Denied by default |
| Change task status | Visible task only, subject to separately approved transition capability | Separate capability; not implied by lead read | Denied by default | Separate decision |
| Merge/archive/delete records | Denied | Separate decision with reason and audit | Denied by default | Denied |
| View aggregate metrics without PII | Own metrics | Agency metrics without PII | Agency aggregate | Limited operational metrics |
| Export client data | Denied | Denied by default | Separate explicit permission, approval and audit | Denied |
| Manage users and roles | No | No | Proposed: yes, audited | No |
| Configure integrations/secrets | No | No | No by default; separate technical permission | Separate scoped permission; secret values never readable |

Rows marked “Proposed” still require explicit capability design. The owner-decided lead/contact/task scope rules are not proof that every action is authorized or that production route enforcement exists; implement and test before enabling.

## 4. Record scope rules and edge cases

### 4.1 Leads

Candidate baseline:
- One lead has one current responsible agent.
- Agent read access is scoped in SQL by the trusted actor ID matching the lead's current responsible user.
- Reassignment is a manager-only command, not an editable field on a generic lead update.
- Assignment history must retain previous owner, new owner, actor, timestamp, and reason. Reassignment must not erase activities or require the client to repeat information.
- Unassigned leads belong in a separate manager triage queue. They must not leak into agent lists.
- The first successful authorized assignment must be atomic to prevent two managers assigning the same lead concurrently.
- Disabled-agent/offboarding records must remain visible to an authorized manager for controlled transfer; they must not be silently reassigned.

Current implementation evidence in `main` (2026-10-31): PR #37 implements SQL-scoped agent lead list/detail reads and manager lead list/detail reads across the agency, including unassigned leads. Main CI run #41208718954 passed 4/4 jobs. This is read scope only: no manager triage UI, assignment command, inactive-exchange preview or claim command is implemented. Agent exchange preview must be a separate narrowly scoped capability, not a relaxation of assigned-lead scope.

### 4.2 Contacts and duplicate identity

Current implementation behavior:
- A contact is readable by an agent if at least one lead for that contact is assigned to that agent.
- Therefore, if the same contact has separate leads assigned to two agents, both agents can read the shared contact record.
- Contact listing/search is not implemented in the scoped repository.

**OWNER-DECIDED (2026-10-31):** the contact is a shared canonical identity linked to multiple leads. An agent may read the contact record when at least one lead linked to that contact is currently assigned to that agent. Access is not inherited across another agent's leads, interactions or tasks. Manager-wide lead read does not grant contact-detail access; manager contact access remains separately denied by default unless a distinct permission is approved.

Test status: merged PR #35 includes PostgreSQL 16 acceptance with one contact linked to two leads assigned to different agents; each agent can read the shared contact through their own lead, while cross-agent lead/history access remains denied. Main CI run #41208718954 passed.

Approved access rule: keep contact reads reachable only through at least one authorized assigned lead. Do not add unrestricted contact search/list, contact-level edits, merge or export as a side effect of shared identity. Manager agency-wide lead reads must not expose contact details. The current acceptance covers direct-ID lead isolation and the shared-contact path; alternate-route isolation must still be checked whenever additional contact endpoints or search routes are introduced.

### 4.3 Tasks

**Merged implementation (PR #35):** task visibility is `lead_owner OR task_assignee`, with mandatory linked-lead join. Same predicate is used for list and direct-ID detail. PostgreSQL 16 acceptance covers executor-only, lead-owner-only, unrelated agent, shared contact, and standalone-task exclusion. Main CI #41208718954 passed.

Still open:
- Who may cancel, reopen, or complete a task, and which transitions are allowed?
- Standalone tasks remain excluded from the first-slice agent task policy.
- Exact atomic command/transaction and audit implementation for per-task handoff during lead reassignment (contract exists; runtime command does not).

Owner-approved: tasks may be delegated to another agent. The assignee sees the task; the current lead owner also sees it. Task visibility alone does not grant full lead/contact access. On lead reassignment, the manager chooses the recipient of each open task individually; no automatic bulk transfer. Manager has only a narrowly scoped handoff capability to view and select recipients for open tasks linked to the lead currently being reassigned; this does not grant general task read or unrelated task access. Keep tasks linked to a lead in the first CRM slice.

### 4.4 Manager agency-wide lead scope

The owner-approved rule is that the manager can read all leads within the one agency, regardless of assignment. This includes unassigned leads and leads assigned to any agent. The manager manually assigns new enquiries from the common queue; reassignment is also manager-controlled and must preserve history.

This does not automatically grant permission to create interactions, change lead stage/status, create or reassign tasks, export/delete client data, read every sensitive note, manage user accounts, configure secrets or change system settings. Those are separate capabilities and remain denied until explicitly defined.

No team hierarchy or team-membership table is required for the current single-agency workflow. If a future business process introduces teams, that is a separate scope decision.

### 4.5 Admin and operations

Admin permissions should cover account lifecycle and system configuration, not automatically client conversations. Any exceptional CRM access must be a distinct capability, justified, logged, and periodically reviewed.

Operations is not a generic “support can see everything” role. Before granting access, write down the actual tasks (for example, document coordination or transaction status updates), required fields, permitted actions, and prohibited sensitive fields. No access is granted until that job is defined.

## 5. Data and audit requirements

Before implementing manager triage/assignment commands or the approved task workflow:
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
| Agent requests an unassigned intake lead | Deny |
| Eligible agent requests inactive-exchange preview before claim | Allow only the approved minimum preview fields; until approved/implemented, deny |
| Agent requests contact details or full history through an exchange lead before successful claim | Deny; any separate contact read through another assigned lead follows the owner-approved contact rule |
| Manager requests any lead in the agency, including another agent's or unassigned lead | Allow; merged PR #37 implements lead read scope, not assignment UI/commands |
| Manager assigns an unassigned lead to an active agent | Allow only after the separate assignment command, history schema and audit transaction are implemented; merged PR #37 provides read scope only |
| Two managers race to assign one lead | Exactly one assignment succeeds |
| Reassignment without reason | Deny; reason is mandatory |
| Contact has leads assigned to two agents | Each agent can read the shared contact through their own assigned lead; neither gains the other's lead/history |
| Agent requests task assigned to another agent | Allow if requester is the task assignee OR current responsible agent of the linked lead; otherwise deny |
| Task without lead | Deny until a separate ownership policy is approved |
| Browser supplies actor/role/owner/team/assignee fields | Ignore or reject; never elevate |
| Admin manages a user account | Allow only approved admin capability; no automatic CRM read access |
| Admin requests client notes | Deny unless separate audited capability is approved |
| Operations requests a field outside the approved minimum | Deny |
| Search/count/export attempts to bypass record scope | Deny or return only scoped records |
| User is disabled during an active session | Subsequent request denied |
| Assignment or task audit insert fails | Business mutation rolls back |
| Trusted session/user store is unavailable | Protected manager request denied; no fallback identity |

All tests must run against both unit-level policy checks and disposable PostgreSQL acceptance. Route-level tests must use the actual trusted session adapter once one is selected.

## 7. Owner decisions still required

**Owner-decided policy rows (2026-10-31):** D-02 single-agency/no teams; agent assigned-lead scope and manager agency-wide lead reads (including unassigned leads); shared contact visibility through at least one assigned lead without cross-lead private-history access; task visibility executor OR current lead owner; standalone tasks excluded from first-slice agent task policy; manager chooses every open-task recipient individually during lead reassignment; reassignment reason mandatory; initial assignment reason optional; same-agent assignment is a no-op; duplicate phone/email warns for manual review and merge is manual only.

**Implementation status is separate:** merged PR #35 implements task read scope; merged PR #37 implements manager lead reads; merged PR #38 implements interaction + next task + audit atomicity. These do not complete the D-05 action matrix, manager assignment/handoff commands, task mutation policy, or production HTTP authentication/authorization.

**Resolved decision AUTH-03 (2026-10-31):** task read visibility is owner-approved as task executor OR current responsible agent of the linked lead. Merged PR #35 implements the same predicate for list and detail reads, with a mandatory linked-lead join; standalone tasks are excluded. PostgreSQL acceptance covers executor, lead owner, unrelated agent and standalone-task cases. This does not grant task mutation, manager-wide task access, or production route permission.

| Decision ID | Question | Recommended safe interim behavior |
|---|---|---|
| AUTH-02 | Contact sharing across agents | RESOLVED by owner: shared contact is readable when at least one linked lead is assigned to the agent; no private-history inheritance or unrestricted contact list/search |
| AUTH-14 | What exact lead preview is visible to eligible agents before claiming an inactive-exchange lead? | No contact PII, private notes or full history before successful claim; minimum preview fields require approval |
| AUTH-04 | Can agents assign tasks to teammates? | Self-assignment only if task creation is enabled; otherwise no cross-agent assignment |
| AUTH-05 | Are standalone tasks without leads needed in first-slice agent task policy? | RESOLVED: excluded from first-slice agent task policy |
| AUTH-06 | Does the agency need teams in the current scope? | RESOLVED by D-02: no team/membership or multi-tenant model in the one-agency scope |
| AUTH-07 | Does admin need exceptional access to client data? | No CRM data access by default |
| AUTH-08 | What exact work does operations perform? | No client-data access until minimum fields/actions are specified |
| AUTH-09 | Who may search, count, report, and export? | Same record scope as direct reads; exports denied |
| AUTH-10 | What are valid task status transitions and who may perform them? | Keep current allowlist only as technical validation, not approved lifecycle policy |
| AUTH-13 | What happens to leads/tasks when an agent is disabled or transferred? | Block silent reassignment; require audited manager workflow |

Only the items explicitly labelled RESOLVED above are owner-decided. AUTH-14 exchange-preview fields, AUTH-04 task-recipient eligibility/delegation authority, AUTH-07 exceptional admin CRM access, AUTH-08 operations duties, AUTH-09 search/report/export scope, AUTH-10 task status transitions and AUTH-13 offboarding/transfer behavior remain OPEN. The recommended safe interim behaviors are proposals, not permissions.

## 8. Implementation sequence after approval

1. Preserve the owner-approved contact-sharing and task-visibility rules; verify them with SQL/repository and negative cross-agent acceptance as routes are added.
2. Manager agency-wide lead list/detail is already implemented in merged PR #37; implement the separate manager triage/assignment command and history/audit transaction; do not introduce team membership.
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


## 11. Owner decisions applied (2026-10-31)

- **Contact model:** one shared contact identity may link to multiple leads. An agent's contact read is allowed if at least one linked lead is assigned to that agent; no access to other agents' leads or their private records follows from that contact link. Manager lead-read scope does not grant contact details.
- **Multiple agents:** permitted for one client across distinct leads/deals; there is no single contact-level responsible agent.
- **Task predicate:** task visible to its assignee OR the current responsible agent of the linked lead. This replaces the earlier unresolved predicate alternatives.
- **Task reassignment:** manager selects the recipient separately for every open task when the lead is reassigned. No automatic bulk transfer. The task remains visible under the approved predicate; manager must resolve recipient explicitly.
- **Assignment reason:** mandatory for reassignment, optional for initial assignment.
- **Same-agent request:** no-op, without new history/audit rows.
- **Duplicate identity:** normalized phone/email collision warns for manual review; merge is manual only, never automatic.

Still open: exact manager task actions, permitted task-recipient set, the detailed task handoff UI/transaction, contact merge workflow and exchange preview fields. Do not infer permissions from this matrix until implemented and tested.

The named first-slice capability proposal, source gaps and route-level acceptance matrix are maintained separately in [`KEY_OS_D05_MINIMUM_ACTION_PERMISSION_POLICY_DRAFT_2026-10-31.md`](../security/KEY_OS_D05_MINIMUM_ACTION_PERMISSION_POLICY_DRAFT_2026-10-31.md). That draft is not an approval of its proposed rows.

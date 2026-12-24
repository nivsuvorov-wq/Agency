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
| Read another agent's lead | Denied | Owner-decided: yes, any lead in the agency | Separate audited permission | Denied |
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

Rows marked “Proposed” still require explicit capability design. Owner-decided business scope is not itself proof that runtime permission enforcement exists; implement and test before enabling.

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
| Manager requests any lead in the agency, including another agent's or unassigned lead | Allow; candidate PR #29 implements read scope, not assignment UI/commands |
| Manager assigns an unassigned lead to an active agent | Allow only after the separate assignment command, history schema and audit transaction are implemented; PR #29 does not provide this |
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

**Resolved decision AUTH-03 (2026-10-31):** task read visibility is owner-approved as task executor OR current responsible agent of the linked lead. Merged PR #35 implements the same predicate for list and detail reads, with a mandatory linked-lead join; standalone tasks are excluded. PostgreSQL acceptance covers executor, lead owner, unrelated agent and standalone-task cases. This does not grant task mutation, manager-wide task access, or production route permission.

| Decision ID | Question | Recommended safe interim behavior |
|---|---|---|
| AUTH-02 | Are contacts shared across agents through any assigned lead, or is there one primary owner? | Keep access only through assigned leads; no contact list/search |
| AUTH-14 | What exact lead preview is visible to eligible agents before claiming an inactive-exchange lead? | No contact PII, private notes or full history before successful claim; minimum preview fields require approval |
| AUTH-04 | Can agents assign tasks to teammates? | Self-assignment only if task creation is enabled; otherwise no cross-agent assignment |
| AUTH-05 | Are standalone tasks without leads needed? | Deny/exclude |
| AUTH-06 | Does the agency need teams in addition to the owner-decided manager-wide lead visibility? | No team model in the initial single-agency scope; manager lead reads are agency-wide |
| AUTH-07 | Does admin need exceptional access to client data? | No CRM data access by default |
| AUTH-08 | What exact work does operations perform? | No client-data access until minimum fields/actions are specified |
| AUTH-09 | Who may search, count, report, and export? | Same record scope as direct reads; exports denied |
| AUTH-10 | What are valid task status transitions and who may perform them? | Keep current allowlist only as technical validation, not approved lifecycle policy |
| AUTH-13 | What happens to leads/tasks when an agent is disabled or transferred? | Block silent reassignment; require audited manager workflow |

These are business-policy decisions. The document does not mark any of them approved.

## 8. Implementation sequence after approval

1. Approve contact-sharing and task-visibility rules for the initial agent slice.
2. Implement the owner-decided manager agency-wide lead view and manual triage/assignment workflow; do not introduce team membership.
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


## 8. Owner decisions applied (2026-10-31)

- **Contact model:** one shared contact identity may link to multiple leads. An agent's contact read is allowed if at least one linked lead is assigned to that agent; no access to other agents' leads or their private records follows from that contact link. Manager lead-read scope does not grant contact details.
- **Multiple agents:** permitted for one client across distinct leads/deals; there is no single contact-level responsible agent.
- **Task predicate:** task visible to its assignee OR the current responsible agent of the linked lead. This replaces the earlier unresolved predicate alternatives.
- **Task reassignment:** manager selects the recipient separately for every open task when the lead is reassigned. No automatic bulk transfer. The task remains visible under the approved predicate; manager must resolve recipient explicitly.
- **Assignment reason:** mandatory for reassignment, optional for initial assignment.
- **Same-agent request:** no-op, without new history/audit rows.
- **Duplicate identity:** normalized phone/email collision warns for manual review; merge is manual only, never automatic.

Still open: exact manager task actions, permitted task-recipient set, the detailed task handoff UI/transaction, contact merge workflow and exchange preview fields. Do not infer permissions from this matrix until implemented and tested.


## 11. Owner-approved first-slice policy reconciliation (2026-11-01)

This dated addendum is authoritative where earlier draft rows use generic “Proposed” labels. The broader matrix remains a draft for capabilities not explicitly listed here.

### Explicit D-05 read capabilities
- Agent: `lead.read.assigned` — leads currently assigned to that agent only.
- Manager: `lead.read.agency` — all leads in the agency, including unassigned leads.

### Separate approved visibility invariants
- Contact: agent may read a shared contact only if at least one linked lead is currently assigned to that agent (D-08). Manager lead-read does not grant contact-detail access.
- Task: visible to current task assignee OR current owner of the linked lead (D-07). Visibility does not grant mutation, manager-wide task access or unrelated lead/contact history.

### Owner-approved first-slice actions
- Manager-only `lead.assign` and `lead.reassign` under the approved assignment contract. Reassignment reason is mandatory; every open task gets an individually selected recipient in the same atomic transaction.
- Handoff recipient must be an active KEY OS user with authoritative role `agent`, revalidated inside the transaction. No manager/admin/operations recipient exception.
- Agent-only `interaction.record_and_followup` on a currently assigned lead; follow-up task assigned to the actor only; current lead ownership must be revalidated inside the same transaction.
- `task.status.complete` / `task.status.cancel`: current task assignee only, from `open`; `completed` and `cancelled` terminal for ordinary commands; same-state is no-op. Corrections require a separate future audited action and a new owner decision.

### Not granted
Admin/operations CRM access, manager task status changes, generic task update/reopen, cross-agent task delegation, broad search/count/export, stage changes, contact merge and client-data deletion remain denied/not in the first slice.

### Enforcement status
These are approved policy decisions, not proof of complete runtime enforcement. D-03/D-04 session lifecycle and actual HTTP boundary, D-05 policy wiring, transaction-level scope, PostgreSQL acceptance and actual-server tests remain required. CRM routes stay unmounted and release remains INTERNAL_ONLY / NOT PRODUCTION APPROVED.

## Current-main status reconciliation — 2026-12-24

This file remains a historical decision draft and does not grant permissions. Its opening statement that no CRM routes are mounted describes the 2026-10-31 snapshot and is superseded as a statement of current source wiring: current main mounts password login and the first-slice CRM handler in Event Core and exposes a bounded CRM route family through Local Admin BFF.

That source wiring does not make this entire draft matrix approved. The controlling policy is the owner-approved first-slice D-05 action policy plus later owner decisions recorded in Release Control and specialist security records. Only explicitly named actions and their documented resource/field scopes are granted. The broader Admin/Operations role model, unrestricted export/deletion, broad search/count, user administration, contact merge, and any unlisted manager/agent capability remain denied, open or deferred according to their individual decision records.

Current-main source presence is not runtime acceptance. Login/CRM routes are source-mounted, but tests and HTTP/browser/PostgreSQL/deployment acceptance remain unexecuted under the active gate. Do not use this draft's old route-unmounted statement as current, and do not use its proposed role descriptions as authorization grants. Static reconciliation only; no permission, route, repository, test, database or deployment change was made.


## Current-main product-status precedence — 2026-12-24

The `INTERNAL_ONLY` label in historical §10 and earlier draft rows records the status at those snapshots. It is superseded as a current status label by `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Repository visibility is public; product use and production release remain restricted. The §Current-main status reconciliation above remains controlling for source wiring and the owner-approved first-slice D-05 boundary. No broader role grant, export, deletion, route or policy is created by this status correction.


## Current-main contact route versus policy-matrix boundary — 2026-12-24

The generic-record manager/agent scope in this draft is a policy model for a future generic-record API, not evidence that such routes are mounted in current main.

- Current Event Core exposes only direct `GET /api/crm/contacts/:id`, with active-agent validation and SQL scope requiring an assigned lead. It returns minimized contact fields.
- Contact list/search and `/api/crm/contacts/:id/leads` return no current route; generic `/api/crm/records` list/detail routes are not mounted.
- Local Admin BFF and app have no contact/generic-record route or dedicated contact workspace. The manager's agency-wide generic-record scope must not be interpreted as manager access to contact PII.
- The direct route does not explicitly invoke the named `contact.read.via_assigned_lead` action. The repository-level role and SQL scope remain in place; named D-05 action consistency remains open.

No role grant, field projection, route, permission or policy is changed by this correction.

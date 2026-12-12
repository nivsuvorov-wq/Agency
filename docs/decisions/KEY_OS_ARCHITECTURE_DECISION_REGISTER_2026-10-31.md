# KEY OS — architecture decision register

**Date:** 2026-10-31  
**Status:** OPEN / DRAFT / INTERNAL_ONLY  
**Purpose:** keep architectural proposals separate from owner-approved decisions.  
**Rule:** no item below is considered approved until the owner explicitly approves it. This register does not authorize production migrations or deployment.

## 1. Decision summary

| ID | Decision | Current state | Recommended direction for review | Blocks |
|---|---|---|---|---|
| D-01 | Canonical backend/domain-write owner | OWNER-DECIDED | Event Core is the sole CRM backend/API and persistence owner; Local Admin is client-only | All CRM integration |
| D-02 | Business/organization boundary | OWNER-DECIDED | One agency, one legal entity; no multi-tenant or organization/membership layer | Scope/schema |
| D-03 | Identity/session authority | OWNER-DECIDED MODEL + CREDENTIAL IMPLEMENTATION GATES OPEN | Native individual KEY OS accounts; immutable assigned username; Event Core owns credential verification and opaque server-side sessions; no external SSO. Password enrollment/reset, Argon2id deployment parameters, MFA enforcement, abuse thresholds and session lifetime values require implementation/operational acceptance. | Protected API |
| D-04 | Trusted principal contract | OWNER-DECIDED CONTRACT / IMPLEMENTATION GATES OPEN | `server-session`; immutable server-created principal; no assurance field in first slice; `__Host-key_os_session` Secure/HttpOnly/Path=/SameSite=Lax; exact Origin allowlist + session-bound CSRF + JSON content type; no implicit proxy trust. Actual origin/TLS/proxy topology and HTTP acceptance remain open. | Every protected request |
| D-05 | Role and permission matrix | FIRST-SLICE POLICY PARTIALLY OWNER-DECIDED / FULL MATRIX OPEN | Agent assigned-lead read; manager agency-lead read; agent assigned-lead interaction/follow-up; current-assignee open→complete/cancel; manager lead assignment/reassignment with active-agent-only per-task recipients. Other routes, linked-resource grants, admin/operations, analytics and lifecycle actions remain gated. | RBAC |
| D-06 | Lead assignment lifecycle | OWNER-DECIDED BUSINESS POLICY / IMPLEMENTATION GATES OPEN | Manager assigns/reassigns; initial reason optional, reassignment reason mandatory; same-agent no-op; exact open-task set with explicit per-task recipients; atomic current state/history/audit | Lead routing |
| D-07 | Task assignee, visibility and reassignment handoff | OWNER-DECIDED POLICY / IMPLEMENTATION GATES OPEN | Independent assignee; visibility executor OR current lead owner; manager explicitly chooses each open-task recipient; eligible recipient is active agent only; handoff is atomic | Task schema/API |
| D-08 | Contact identity and deduplication | PARTIALLY OWNER-DECIDED | Shared contact across leads/agents; normalized phone/email collision warns for manual review; merge manual only, never automatic | Contacts/PII |
| D-09 | Activity, external events and audit | OPEN | Three separate contracts with different retention and permissions | History/integrations |
| D-10 | Audit immutability and retention | OPEN | Separate DB owner/migration role; app role append-only; allowlisted payloads and tested backup/retention | Sensitive writes |
| D-11 | Developer/development/property catalog | OPEN | Canonical reference entities with source and verification timestamp; avoid free-text property identifiers | Property domain |
| D-12 | Voice transcription boundary | OPEN | Service token or explicitly trusted private proxy; no proxy-header trust until network/CSRF guard is proven | Voice feature |
| D-13 | External provider credential mapping | OPEN | Each provider credential maps server-side to this agency and allowed event types | Ingress |

## 2. Detailed decision records

### D-01 — Canonical backend and domain-write owner

**Owner decision — approved 2026-10-31:** Event Core is the sole canonical CRM backend, API and persistence owner. All CRM domain writes (contacts, leads, assignments, activities/interactions, tasks and audit records) must pass through Event Core. Local Admin remains a client/interface and may call the Event Core API; it must not maintain an independent CRM write path or competing source of truth.

**Implementation boundaries**
- Port the required trusted identity/session, authorization and protected CRM route capabilities into Event Core before exposing protected CRM operations.
- Local Admin's local JSON and draft PostgreSQL repository are not canonical CRM persistence. Its organization/membership model remains outside the approved single-agency scope.
- Reuse useful Local Admin interaction/concurrency patterns only by explicit adaptation into Event Core; do not run dual writes or merge schemas wholesale.
- One API contract, one persistence owner, one migration history and one audit writer.
- Event Core is selected as the architectural owner, **not declared production-ready**. CRM routes remain unwired and release status remains INTERNAL_ONLY.

**Acceptance**
All CRM writes have one Event Core path; Local Admin cannot independently mutate canonical CRM data; protected operations derive identity and permissions from a trusted server-side principal; no parallel write paths.

### D-02 — Business/organization boundary

**Owner decision — approved:** KEY OS is for one real estate agency operating through one legal entity. It is not a SaaS product for multiple independent agencies or a platform for multiple legal entities.

Do not design or implement multi-tenancy, organization switching, cross-organization memberships, mandatory organizations/memberships tables, or organization_id on every business table merely for a hypothetical future SaaS scenario.

Internal security remains mandatory: server authentication, employee roles, agent/manager resource scope, audit, PII protection, transactional mutations and concurrency control.

**Acceptance**
- No mandatory organizations, memberships or organization_id in the canonical model.
- PostgreSQL acceptance proves agent A cannot read or mutate agent B's assigned leads.
- Manager can read all leads within this one agency; no external-company data model exists.
- Shared legal entity does not grant every employee unrestricted client-data access.

### D-03 / D-04 — Identity provider, session authority and principal

**D-03 owner decision — approved 2026-10-31:** Use native KEY OS employee accounts. Every employee receives an individual login and password. Event Core is the sole authority for credential verification and server-side session lifecycle. Do not make initial access dependent on Google/Microsoft/another external SSO or managed identity provider. Do not create separate authentication stores in Event Core and Local Admin.

**Owner decisions recorded 2026-11-01 (Issue #46):** use an immutable assigned username; administrator-created individual account with one-time activation and employee-set password; Event Core is the only credential/session authority; Argon2id password hashing; block common/compromised passwords; MFA mandatory for managers/admins and deferred for agents in the first slice; administrator-triggered one-time activation/reset without administrator access to the final password; deactivation revokes all sessions. The accepted package originally recorded a 12-character minimum for all accounts. The project owner later approved a role-specific refinement on 2026-12-12: 15 Unicode code points for agents and 12 for managers/admins. The common/compromised-password block remains mandatory for every role. Hash parameters require deployment-hardware benchmarking. Numeric idle/absolute session lifetimes and operational abuse thresholds remain open.

**D-04 owner decision recorded 2026-11-01 (Issue #46):** canonical `authMethod: 'server-session'`; omit assurance metadata in the first slice; use `__Host-key_os_session` with Secure, HttpOnly, Path=/, SameSite=Lax and no Domain; browser mutations require exact configured Origin allowlist, session-bound synchronizer CSRF token and JSON content-type validation; no implicit proxy trust or proxy-supplied identity. Actual allowed Origin values, TLS termination, proxy hops/header stripping, listener reachability and actual-server HTTP acceptance remain implementation/deployment gates. D-04 is therefore **OWNER-DECIDED CONTRACT / IMPLEMENTATION OPEN**, not wholly OPEN.

**Minimum principal**
- `user_id`
- effective role/permissions derived from authoritative employee account records
- session identifier/hash and verified session state
- authentication method and relevant assurance metadata

The session must be revalidated for revocation, idle/absolute expiry and active user status. Client-supplied user IDs or roles are never authority.

**Acceptance**
Forged user/role headers and payload fields do not change the principal. Revoked session or inactive user is denied on the next protected request.

### D-05 — Roles and permissions

**Owner-approved first-slice policy decisions (Issue #46, 2026-11-01):**
- `lead.read.assigned`: agent, only currently assigned leads.
- `lead.read.agency`: manager, all leads in this single agency, including unassigned leads.
- `interaction.record_and_followup`: agent only, for a lead currently assigned to the trusted actor; follow-up task assigned to that actor only, with ownership revalidated inside the write transaction.
- `task.status.complete` / `task.status.cancel`: current task assignee only, from `open`; `completed` and `cancelled` are terminal for the ordinary command. Same-state is a no-op. Correction requires a separate future named action, reason and audit.
- Lead assignment/reassignment is manager-only under D-06. Reassignment requires explicit recipient selection for every open task and an atomic transaction. Per-task recipients are active agents only, revalidated from the authoritative user row inside the transaction (Issue #48).
- Task visibility and shared-contact business rules remain D-07/D-08 resource-scope invariants, not blanket access to linked leads, contacts, tasks or history.
- `admin` and `operations` receive no CRM client-data access in the first slice by virtue of role alone.

This does **not** close the full route × method × role × action/read-policy × repository-predicate × field-projection matrix. Buyer lifecycle/exchange, broad analytics/KPI/reporting, manager exchange preview, and other unapproved mutations remain gated.

**Current mismatch**
- Event Core: agent, manager, admin, operations.
- Local Admin: admin, manager, agent, viewer.
- The Local Admin draft models agent assignments through memberships; the target single-agency model uses active agent users. Broader manager/admin permissions remain incomplete.

**Recommendation**
Define permissions by action, then map role templates to them. Do not infer permissions from role names. Keep viewer denied until an explicit read scope exists. Define whether operations is a human role, service role or separate permission set.

**Minimum action groups**
- leads: list/read/create/update/status/assign/reassign/archive/export
- contacts: read/search/merge/export/erase
- activities: create/read/edit/delete
- tasks: create/read/update/complete/reassign
- users: invite/activate/suspend/remove/change role
- audit: read/export
- integrations: configure/ingest/replay
- properties: read/manage/verify
- system: manage secrets, migrations, backup and runtime configuration

**Acceptance**
A role-action matrix with positive and negative tests for each action and agent/resource scope.

### D-06 — Lead assignment lifecycle

**Recommendation**
Store current assignee on the lead for fast authorization and a separate immutable assignment history:
- lead, previous assignee, new assignee;
- actor user ID, timestamp, reason/source;
- request/idempotency ID.

Assignment target must be an active agent user. Unassigned leads are visible to the manager for triage and hidden from agents.

**Acceptance**
Reassignment and audit/history commit atomically; stale concurrent reassignment produces a conflict, not lost history.

### D-07 — Task assignee, visibility and reassignment handoff

**OWNER-DECIDED (2026-10-31)**
- A task has an independent assignee; it may differ from the current responsible agent of the linked lead.
- Task visibility is `task assignee OR current responsible agent of linked lead`.
- Task visibility alone does not grant unrestricted lead/contact context or access to other leads/history.
- During lead reassignment, the manager explicitly chooses the recipient of every open task individually. No automatic bulk transfer is permitted.
- Manager receives a narrow handoff capability to view and select recipients for open tasks linked to the lead being reassigned; this is not general task access.

**Additional owner decision applied — 2026-11-01 (Issue #48):** only an active KEY OS employee whose authoritative role is `agent` may receive a handed-off task. Manager/admin/operations recipients are not eligible in the first slice. Eligibility must be revalidated against the authoritative user row inside the handoff transaction. Selecting the current eligible executor again leaves that task unchanged; no redundant task assignment history is written. The recipient may differ from the new lead owner.

**Implementation still open:** canonical runtime integration, route/HTTP acceptance, shared lock/version contract, exact task-set validation, assignment history/idempotency/audit retention, D-03/D-04/D-05 acceptance and external legacy-field compatibility. The isolated proof and source implementation do not authorize route mounting or production use.

**Acceptance**
- SQL predicate grants task read to assignee OR current lead owner and denies everyone else.
- A per-task reassignment handoff is fully atomic, audited and has no silent bulk-transfer behavior.

### D-08 — Contact identity and deduplication

**OWNER-DECIDED (2026-10-31)**
- Contact is a shared identity record and may link to multiple leads/deals handled by different agents.
- An agent reads contact details only if at least one linked lead is assigned to that agent. This does not grant access to other agents' leads, activities or tasks. Manager-wide lead read does not grant contact details.
- A matching normalized phone/email creates a warning and manual-review candidate. Contacts merge only through an explicit manual, audited operation; never automatically.

**Implementation still open**
- Phone/email normalization, review queue/state, safe manual merge/split procedure, conflict resolution and correction/deletion workflow.
- The current Event Core unique indexes reject collisions and do not yet implement the warning/manual-review workflow; do not change constraints until the safe data model and tests are designed.

### D-09 / D-10 — Activities, external events and audit

**Recommendation**
Keep three distinct records:
- Activity: what a human did with a client (call, meeting, message, note).
- External event ledger: what an integration delivered/processed, with idempotency and retries.
- Audit event: who changed a sensitive business/security record, what changed and when.

Audit payloads should be allowlisted, not full-row snapshots by default. Sensitive contact details, voice audio and full notes should not be copied into audit.

**Immutability**
A trigger is an accidental-mutation guard, not full immutability. The application DB role must not own the audit table and must not have UPDATE/DELETE/TRUNCATE. Migration/owner role must be separate and audited. Retention, backup and restore tests are required.

### D-11 — Developer/development/property catalog

**Recommendation**
Represent developers, residential developments and properties as normalized entities with source, verification time, status and price/offer history. Leads should reference canonical property IDs, not use free-text values such as `K15` as the long-term key. Catalog data belongs to the one agency; preserve source provenance and verification time.

### D-12 — Voice transcription

**Observed risk**
When `VOICE_TRUST_PROXY_AUTH=true`, Event Core accepts `x-authenticated-user`. The server allows HOST override and has no startup guard/source-IP allowlist proving that only a trusted proxy can reach it.

**Recommendation**
Keep proxy trust disabled until the server is private, inbound identity headers are stripped and recreated by a trusted proxy, and CSRF/Origin rules are tested. A service-token-only path is preferable for server-to-server calls. Separately approve consent, external processing, retention and disclosure for audio.

### D-13 — External provider ownership

**Recommendation**
Provider credentials and provider IDs must resolve server-side to this agency and allowed event types. A webhook payload must never choose the owning agency or an employee. Idempotency keys must be scoped to provider/credential.

## 3. Minimum decisions required before implementation

Before implementing or enabling the first shared backend vertical slice, close D-01 and D-03 through D-06 implementation/acceptance gates, and complete the implementation details of owner-decided D-07 and D-08 rules. D-09 and D-10 must be specified enough to make transaction and audit semantics testable. D-11 through D-13 can remain separate modules, but their ownership boundaries must be clear before those features are enabled.

## 4. Safe work that can continue without architecture approval

- Expand synthetic PostgreSQL acceptance to two-agent resource isolation within the single agency.
- Create source-to-canonical mapping and collision reports; do not migrate real data.
- Define API contracts, error codes and test fixtures without wiring protected routes.
- Add static checks for secrets, migrations and runtime configuration.
- Keep the current candidates and releases immutable; changes stay on feature branches.

## 5. Explicitly not approved

- Any future multi-agency/SaaS model (excluded from current scope).
- Numeric session idle/absolute lifetimes and abuse thresholds until operationally set.
- Any additional `admin`/`operations` CRM data permissions or unreviewed route/action grants.
- Buyer lifecycle transitions, inactive-exchange preview/claim/manager override and related automation (Issues #49/#50 remain open).
- Production migration, deployment, real PII or public exposure.

## 6. Decision reconciliation — 2026-12-12

This addendum reconciles the original 2026-10-31 register with the explicit owner approvals recorded in Issue #46 and its 2026-11-01 comments, plus the later policy decisions in Issues #47 and #48. It supersedes conflicting earlier wording in this file.

| Area | Decision status | What is actually closed | What remains open |
|---|---|---|---|
| D-03 | OWNER-DECIDED MODEL + PASSWORD MINIMUMS | Native employee accounts, immutable assigned username, Event Core credential/session authority, admin-created one-time activation/reset, Argon2id, agent minimum 15 code points, manager/admin minimum 12, manager/admin MFA, agents deferred, deactivation revokes sessions | Compromised-password checker selection, deployment hash parameters, activation/reset delivery, numeric idle/absolute lifetimes, abuse thresholds and operational ownership |
| D-04 | OWNER-DECIDED CONTRACT | `server-session`; no assurance field; secure host-only cookie; exact Origin + session-bound CSRF + JSON mutation contract; no implicit proxy trust | Actual Origin values, TLS/proxy/listener topology, complete HTTP integration and acceptance |
| D-05 | PARTIALLY OWNER-DECIDED | Two lead read actions; agent assigned-lead interaction/follow-up; assignee-only open→complete/cancel; manager assignment/reassignment business action boundary | Full route/action and field matrix, actual policy wiring/HTTP tests, admin/operations permissions, unresolved feature actions |
| D-06 | OWNER-DECIDED BUSINESS POLICY | Manager assignment/reassignment, mandatory reason for reassignment, explicit per-open-task recipient selection, atomic handoff | Canonical implementation/compatibility/HTTP acceptance and external legacy `responsible_id` consumer gate |
| D-07 | OWNER-DECIDED POLICY | Independent task assignee; task visibility executor OR current lead owner; active agents only as handoff recipients; no automatic bulk transfer | Canonical runtime/route acceptance and audit/history/idempotency evidence |
| Task lifecycle | OWNER-DECIDED POLICY | Current assignee may transition `open`→`completed` or `open`→`cancelled`; terminal states immutable in ordinary command; same-state no-op | Actual-server route acceptance; any correction action requires a new decision |
| Buyer lifecycle/exchange | OPEN | Existing operating invariants only; no lifecycle mutation/claim permission implied | Issues #49/#50: state graph, working calendar, pre-claim preview, claimant eligibility, former-owner reclaim, task behavior and manager exchange view |

**Release boundary:** all protected CRM and employee-auth routes remain intentionally unmounted in the active Event Core server. This decision reconciliation does not authorize route mounting, production migration, deployment or use of real client data. Release remains `INTERNAL_ONLY / NOT RELEASE_READY` until D-03/D-04/D-05 implementation, actual-server acceptance and the remaining first-agency release gates are complete.

## 7. D-03 password minimum refinement — owner approval 2026-12-12

The project owner explicitly approved the role-specific minimum passphrase lengths in this conversation. This supersedes the earlier 12-character minimum for all accounts recorded in Issue #46:

- **Agent:** minimum 15 Unicode code points; MFA remains deferred in the first slice.
- **Manager and admin:** minimum 12 Unicode code points; MFA remains mandatory before real CRM data.
- Passwords are stored only as Argon2id hashes. Administrators cannot view or set the employee's final password.
- Activation and password reset use single-use, expiring tokens; credential changes revoke active sessions.

The common/compromised-password block remains mandatory for every role. Its concrete checker/provider, privacy behavior and operational availability are still an implementation gate; a missing or failing checker must reject the password. This approval does not select a breach-check provider or authorize HTTP route mounting, employee provisioning with real identities, migration or deployment.

**Implementation status:** role-aware policy module and credential-repository role context are source-present on the feature branch. Runtime composition, checker selection, credential HTTP endpoints, UI lifecycle and acceptance tests remain open. Do not mark D-03 implementation complete.

# KEY OS — architecture decision register

**Date:** 2026-10-31  
**Status:** OWNER DECISION RECORDED / REMAINING DECISIONS OPEN / INTERNAL_ONLY  
**Purpose:** keep architectural proposals separate from owner-approved decisions.  
**Rule:** no item below is considered approved until the owner explicitly approves it. This register does not authorize production migrations or deployment.

## 1. Decision summary

| ID | Decision | Current state | Recommended direction for review | Blocks |
|---|---|---|---|---|
| D-01 | Canonical backend/domain-write owner | OWNER-DECIDED | Event Core is the sole CRM backend/API and persistence owner; Local Admin is a client only and must not write CRM data independently | All integration |
| D-02 | Business/organization boundary | OWNER-DECIDED | One agency, one legal entity; no multi-tenant or organization/membership layer | Scope/schema |
| D-03 | Identity/session authority | OPEN | One server-side session authority resolves an active user | Protected API |
| D-04 | Trusted principal contract | PROPOSED | Immutable KEY OS user + authoritative role/active state + validated server-session reference; action permissions resolved by server-side D-05 policy, not copied into principal; assurance only when verified | Every protected request |
| D-05 | Role and permission matrix | PARTIALLY DECIDED | Agent sees assigned leads; manager sees all agency leads; remaining action permissions stay open | RBAC |
| D-06 | Lead assignment lifecycle | PARTIALLY OWNER-DECIDED | Manager assigns/reassigns; initial reason optional, reassignment reason mandatory; same-agent no-op; atomic current state/history/audit | Lead routing |
| D-07 | Task assignee, visibility and reassignment handoff | OWNER-DECIDED | Independent task assignee; task visible to assignee OR current lead owner; manager chooses each open task recipient during lead reassignment | Task schema/API |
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

**Status:** D-03 OPEN; D-04 PROPOSED CONTRACT. See `docs/security/KEY_OS_IDENTITY_SESSION_TRUSTED_PRINCIPAL_CONTRACT_DRAFT_2026-10-31.md`.

**Provider options**
1. Existing corporate identity provider via OIDC/SSO, if already operated and it meets the documented acceptance criteria.
2. Managed identity provider, if no suitable corporate provider exists and hosting, data-location, contract and operating risks are acceptable.
3. Native KEY OS accounts only if external identity is unsuitable; this requires a separate credential, MFA, recovery and abuse-prevention design.

No provider is selected. The provider-neutral contract is safe design work, not approval of a vendor, credentials, hosting or production deployment.

**Proposed authority separation**
- Authentication provider proves the human's authentication.
- KEY OS employee records remain authoritative for employee existence, active/suspended state and application role.
- One Event Core session authority issues, validates, rotates and revokes application sessions for all clients.
- Local Admin is a client and must not maintain a separate session or CRM authorization authority.

**Proposed minimum principal**
- KEY OS `user_id`, resolved from the server-side session and authoritative employee row;
- current KEY OS role and verified active state;
- authentication method/assurance metadata;
- opaque session reference/hash only, never the raw token;
- action permissions evaluated for each action through the explicit server-side D-05 policy; do not copy a mutable/client-supplied `permissions` array or blindly trust IdP groups/claims. The current candidate `hasPermission` primitive follows this separation and denies when policy is absent.
- `authMethod` must have one canonical semantic value. The draft uses `server-session`, while the inspected candidate emits `host-session`; document whether the latter is adapter metadata or change the contract before route wiring.
- `assurance` is not currently supplied by the candidate. Do not invent it; define a normalized, verified mapping from the selected authentication authority or remove it from the minimum principal until required.

OIDC identity mapping uses immutable `(issuer, subject)`, not email. No automatic account linking by matching email. Browser sessions use opaque random secrets, hash-only server storage, secure HttpOnly cookies, revocation and expiry. State-changing requests require explicit Origin and session-bound CSRF checks. Exact timeouts and MFA policy remain open.

**Source audit (2026-10-31)**
The read-only audit `docs/audits/KEY_OS_IDENTITY_AUTHORIZATION_WIRING_AUDIT_2026-10-31.md` confirms that the candidate principal resolver is fail-closed at the injected resolver/user-store boundary, but the opaque-session spike is not a complete login/session lifecycle. The framework-neutral CRM handler is not mounted in the active server. The task repository has a narrow fail-closed `task_assignee` mutation policy and tests, but the HTTP handler has no explicit D-05 permission-policy dependency or `requirePermission` call and does not verify the repository's configured policy. Its `verifyMutationRequest` callback must not be treated as RBAC without a separate contract and tests. The task status allowlist also does not define an approved transition graph. The task repository exposes no narrow manager query for an allowlisted open-task handoff preview on one lead, and the handler has no such route. Do not grant general manager task-list/detail access to fill this gap. These are implementation gaps, not authorization to wire routes.

**Acceptance**
- Forged identity/role headers and payload fields never change the principal.
- Unknown issuer/tenant, invalid OIDC response, expired/revoked session and inactive KEY OS user are denied.
- Session-store/user-store outage is distinguishable from invalid credentials.
- Session token is never persisted or logged in raw form.
- CSRF/Origin checks protect every browser mutation.
- Principal does not grant unrestricted resource access; repository-level scope tests remain mandatory.
- The actual Event Core HTTP server, not only an isolated resolver unit, is covered before protected routes are mounted.

### D-05 — Roles and permissions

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
A role-action matrix with positive and negative tests for each action and agent/resource scope. The source audit found a `hasPermission` primitive but no demonstrated HTTP-factory wiring of that policy for task-status mutation. The task repository's `task_assignee` SQL guard is a useful narrow control, but the handler does not assert its configuration. Every mounted mutation must name and enforce its action permission, separately from CSRF/request-integrity verification. Task status transitions (including reopen/cancel rules) require their own approved state machine.

### D-06 — Lead assignment lifecycle

**OWNER-DECIDED (2026-10-31)**

- New inbound leads remain unassigned until a manager explicitly assigns an active agent.
- Manager may assign an unassigned lead and reassign an assigned lead; agents cannot assign or reassign leads.
- Initial assignment reason is optional. Reassignment reason is mandatory and must be non-blank after server-side normalization.
- Assigning a lead to its current agent is a no-op: return the current state without new assignment-history/audit rows or task redistribution.
- A real reassignment preserves all historical activities, tasks, notes and audit history.
- During a real reassignment, the manager explicitly selects a recipient for every open task individually. Silent bulk transfer is prohibited; this handoff is also governed by D-07.
- Lead owner and all selected open-task executor changes must commit atomically. Partial handoff is prohibited.
- Current lead owner and task executor remain distinct concepts. Task visibility is executor OR current lead owner.

**Required implementation contract**

Store the current responsible agent on the lead for scoped authorization and append a separate immutable assignment history containing:
- lead ID, previous assignee and new assignee;
- trusted actor user ID and server/database timestamp;
- optional initial-assignment reason or mandatory reassignment reason;
- request/correlation ID, with idempotency receipt semantics defined separately.

The command must derive actor and role from the trusted server principal, recheck actor and target active/role state inside the write transaction, compare expected current assignee/version, lock affected records in deterministic order, and atomically update lead, selected open tasks, histories and allowlisted audit events. Same-agent no-op and stale/concurrent commands must not create partial writes.

**Implementation still open**

- D-03 identity/session authority and D-04 trusted-principal acceptance.
- Complete D-05 action permissions and actual protected HTTP route enforcement.
- Eligible task-recipient role set; active-agents-only is a proposal, not an owner-approved policy.
- Exact idempotency key/fingerprint and receipt-retention contract.
- Audit schema/append-only database grants/retention and legacy `responsible_id` external-consumer compatibility.
- Migration, rollback, concurrency, failure-injection and PostgreSQL acceptance; no production migration is authorized.

**Acceptance**

- Initial assignment to an active agent succeeds with an optional reason.
- Reassignment without a non-blank reason is rejected before writes.
- Same-agent assignment returns a no-op and creates no history/audit/task changes.
- Reassignment requires an explicit recipient choice for each exact open task; no silent bulk transfer.
- Stale lead/task versions, changed open-task set, inactive/ineligible recipients or any write/history/audit failure roll back the complete command.
- Concurrent commands have one winner; retries follow the separately approved idempotency contract.
- Existing activity, task, note and audit history remains intact.

### D-07 — Task assignee, visibility and reassignment handoff

**OWNER-DECIDED (2026-10-31)**
- A task has an independent assignee; it may differ from the current responsible agent of the linked lead.
- Task visibility is `task assignee OR current responsible agent of linked lead`.
- Task visibility alone does not grant unrestricted lead/contact context or access to other leads/history.
- During lead reassignment, the manager explicitly chooses the recipient of every open task individually. No automatic bulk transfer is permitted.
- Manager receives a narrow handoff capability to view and select recipients for open tasks linked to the lead being reassigned; this is not general task access.

**Implementation still open**
- Eligible task-recipient set and behavior when manager chooses the current assignee again; options A/B/C and conservative active-agent-only recommendation are documented in [`KEY_OS_TASK_RECIPIENT_ELIGIBILITY_DECISION_DRAFT_2026-10-31.md`](../architecture/KEY_OS_TASK_RECIPIENT_ELIGIBILITY_DECISION_DRAFT_2026-10-31.md) and tracked in [Issue #48](https://github.com/nivsuvorov-wq/Agency/issues/48). This remains OPEN / NOT OWNER-APPROVED.
- Atomic command/transaction combining lead reassignment with every open-task recipient choice; partial handoff must roll back.
- Task status transition graph and per-transition action permissions; tracked in [Issue #47](https://github.com/nivsuvorov-wq/Agency/issues/47) and specified in the [task status transition policy draft](../architecture/KEY_OS_TASK_STATUS_TRANSITION_POLICY_DRAFT_2026-10-31.md). Current code accepts terminal-state reversals, but this is not an approved policy. Do not mount status mutation until resolved.
- Audit payload and behavior during exchange claim.

**Acceptance**
- SQL predicate grants task read to assignee OR current lead owner and denies everyone else.
- A per-task reassignment handoff is fully atomic, audited and has no silent bulk-transfer behavior.

### Inactive exchange claim policy — OPEN

Pre-claim preview fields, claimant eligibility, former-owner reclaim, manager override and open-task behavior on exchange claim are tracked in [Issue #50](https://github.com/nivsuvorov-wq/Agency/issues/50) and [`KEY_OS_INACTIVE_EXCHANGE_PREVIEW_AND_CLAIM_POLICY_DRAFT_2026-10-31.md`](../architecture/KEY_OS_INACTIVE_EXCHANGE_PREVIEW_AND_CLAIM_POLICY_DRAFT_2026-10-31.md). Metadata-only preview and retaining current task assignees are conservative recommendations, not owner-approved. Do not equate “eligible agent” with every active employee or reuse the manager handoff workflow by assumption.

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

**Observed boundary (candidate source review, 2026-10-31)**
When `VOICE_TRUST_PROXY_AUTH=true`, Event Core accepts `x-authenticated-user`. The maintained candidate includes a startup guard that permits proxy-trusted mode only on loopback bind addresses. This narrows the supported topology to a same-host proxy; it does not protect against another local process connecting to loopback, prove that the proxy strips inbound copies of the header, or replace CSRF/Origin controls.

**Recommendation**
Keep proxy trust disabled until the host session and CSRF/Origin boundary is implemented and verified, and the proxy is proven to strip and recreate the identity header after authentication. Remote/container proxy topologies require a separate reviewed network/source-IP trust design. A service-token-only path is preferable for server-to-server calls. Separately approve consent, external processing, retention and disclosure for audio.

### D-13 — External provider ownership

**Recommendation**
Provider credentials and provider IDs must resolve server-side to this agency and allowed event types. The agency context is fixed by server-side configuration; a webhook payload must never choose the agency or an employee. Idempotency keys must be scoped to provider/credential.

## 3. Minimum decisions required before implementation

D-01 is owner-decided. Before protected CRM routes or new CRM write commands are enabled:
- close D-03 identity/session authority and D-04 trusted-principal contract;
- complete the required D-05 action permissions and executable positive/negative tests;
- define implementation details for owner-decided D-06 through D-08, including the legacy assignee-field invariant and atomic task handoff;
- specify D-09/D-10 transaction, audit-reader, DB-grant, retention and recovery semantics sufficiently for acceptance tests;
- keep D-11 through D-13 separately bounded before those features are enabled.
## 4. Safe work that can continue without architecture approval

- Expand synthetic PostgreSQL acceptance to two-agent resource isolation within the single agency.
- Create source-to-canonical mapping and collision reports; do not migrate real data.
- Define API contracts, error codes and test fixtures without wiring protected routes.
- Add static checks for secrets, migrations and runtime configuration.
- Keep the current candidates and releases immutable; changes stay on feature branches.

## 5. Explicitly not approved

- Any alternative or parallel CRM backend/domain-write owner alongside Event Core.
- Any future multi-agency/SaaS model (excluded from current scope).
- Identity provider selection, provider credentials, MFA exceptions and exact session timeout values.
- Full role/permission matrix.
- Any task-recipient eligibility policy or reassignment implementation beyond the owner-approved independent assignee and per-task handoff rules.
- Contact merge policy.
- Production migration, deployment, real PII or public exposure.

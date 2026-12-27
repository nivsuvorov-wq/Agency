# KEY OS — architecture decision register

**Date:** 2026-10-31  
**Status:** MIXED — owner-approved, partially decided and open items coexist; see the state of each decision row. Repository visibility: `PUBLIC`; product status: `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.  
**Purpose:** keep architectural proposals separate from owner-approved decisions.  
**Rule:** approval is recorded per decision ID and may be superseded only by a later explicit owner decision. The document-level MIXED status must not downgrade an individually OWNER-DECIDED / OWNER-APPROVED item or upgrade an OPEN item. This register does not authorize tests, Actions, production migrations or deployment.

## 1. Decision summary

| ID | Decision | Current state | Recommended direction for review | Blocks |
|---|---|---|---|---|
| D-01 | Canonical backend/domain-write owner | OWNER-DECIDED | Event Core is the sole CRM backend/API and persistence owner; Local Admin is client-only | All CRM integration |
| D-02 | Business/organization boundary | OWNER-DECIDED | One agency, one legal entity; no multi-tenant or organization/membership layer | Scope/schema |
| D-03 | Identity/session authority | OWNER-DECIDED (2026-10-31) | Native KEY OS employee accounts: each employee has an individual login and password; Event Core owns credential verification and opaque server-side sessions. No external SSO/managed IdP dependency in the initial model. Login identifier and credential lifecycle details remain open. | Protected API |
| D-04 | Trusted principal contract | OWNER-APPROVED (2026-11-01); runtime/environment acceptance pending | user + effective role/permissions + verified session state; no organization/membership context | Every protected request |
| D-05 | Role and permission matrix | FIRST-SLICE ACTION POLICY OWNER-APPROVED (2026-11-01); broader matrix remains open | Agent sees assigned leads; manager sees all agency leads; remaining action permissions stay open | RBAC |
| D-06 | Lead assignment lifecycle | PARTIALLY OWNER-DECIDED | Manager assigns/reassigns; initial reason optional, reassignment reason mandatory; same-agent no-op; atomic current state/history/audit | Lead routing |
| D-07 | Task assignee, visibility and reassignment handoff | OWNER-DECIDED | Independent task assignee; task visible to assignee OR current lead owner; manager chooses each open task recipient during lead reassignment | Task schema/API |
| D-08 | Contact identity and deduplication | PARTIALLY OWNER-DECIDED | Shared contact across leads/agents; normalized phone/email collision warns for manual review; merge manual only, never automatic | Contacts/PII |
| D-09 | Activity, external events and audit | PARTIALLY OWNER-DECIDED (2026-12-27) | Manager read-only lead activity projection approved; external-event and broader activity/audit retention contracts remain open | History/integrations |
| D-10 | Audit immutability and retention | OPEN | Separate DB owner/migration role; app role append-only; allowlisted payloads and tested backup/retention | Sensitive writes |
| D-11 | Developer/development/property catalog | CLOSED — OWNER DECISION 2026-12-27 (MVP-04) | Use `external_availability` only as an externally sourced observation; matching requires last-known `available` plus check timestamp; expose source/time; no internal property lifecycle or booking guarantee | Buyer Matching / catalogue |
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
- Event Core is selected as the architectural owner, **not declared production-ready**. CRM routes remain source-mounted in the internal candidate; product status remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Public repository visibility does not authorize production use.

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

**Still open:** password enrollment/reset details; invitation/bootstrap ownership; session idle/absolute lifetimes; rate-limit and lockout thresholds; production secret and email-delivery services. The canonical login identifier was subsequently decided as an immutable assigned username. MFA was explicitly deferred for every role in the first slice by the owner on 2026-12-12; no MFA enrollment or challenge is required for password login. Do not silently infer operational values from this decision.

**D-04 policy contract was OWNER-APPROVED on 2026-11-01.** The feature modules are integrated and the active Event Core entrypoint now mounts employee login, MFA and CRM handlers under the owner's explicit 2026-12-13 authorization, superseding the 2026-12-12 source-containment instruction for the internal candidate. Runtime startup, HTTP/PostgreSQL acceptance, deployment boundary and production approval remain pending. The 2026-12-12 owner policy is controlling: MFA is deferred for every role in the first slice. A valid password issues the normal server-side session for agent, manager, admin and operations; no MFA enrollment or challenge is required, including for accounts with a legacy MFA state. MFA cryptographic/storage/enrollment modules are deferred and are not login prerequisites. The password login service and corresponding tests were reconciled on 2026-12-13.

**Minimum principal**
- `user_id`
- effective role/permissions derived from authoritative employee account records
- session identifier/hash and verified session state
- authentication method and relevant assurance metadata

The session must be revalidated for revocation, idle/absolute expiry and active user status. Client-supplied user IDs or roles are never authority.

**Acceptance**
Forged user/role headers and payload fields do not change the principal. Revoked session or inactive user is denied on the next protected request.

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

**Implementation still open**
- Eligible task recipients: active KEY OS agents only — OWNER-APPROVED 2026-12-12 (Issue #48). Current executor may be retained if still eligible; no manager/admin/operations exception. Issue #48 remains open for implementation and acceptance, not policy selection.
- Atomic command/transaction combining lead reassignment with every open-task recipient choice; partial handoff must roll back. Candidate source implementation is present through migration 017 and the assignment repository; source/runtime acceptance and release gates remain open.
- Audit payload, task transition permissions and behavior during exchange claim.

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

### D-09A — Manager read-only lead activity projection

**Owner decision — APPROVED 2026-12-27 for MVP-05.**

Authorize the manager-only, read-only action `lead.activity.read.agency` for activity associated with leads in the single agency. This decision covers only the following allowlisted audit event families: `lead.assigned`, `lead.reassigned`, `task.reassigned`, `interaction.recorded`, `task.created`, and `task.status_changed`.

The response may expose event type/title and timestamp, actor display name, interaction channel/direction/outcome, and task status. It must exclude free-text notes, contact personal data, task titles/descriptions, and raw audit before/after JSON. No mutation, general audit browsing, export, or broader activity access is granted.

Authorization must be checked before repository access. The repository must independently enforce manager identity, target-lead scope, and the same event/field allowlist. Agent, administrator, unknown-role, missing-policy and policy-error paths deny by default. The former unapproved `interaction.read.agency` label is superseded; no compatibility alias is permitted.

This is a bounded read projection over existing records. It does not decide activity/external-event retention, external provider semantics, audit retention, backup/restore, or broader audit access. Those parts of D-09 and D-10 remain OPEN.

### D-11 — Developer/development/property catalog

**Owner decision — APPROVED FOR MVP-04 (2026-12-27)**
Represent developers, developments and properties as normalized entities with canonical IDs and source provenance. For Buyer Matching, `key_properties.external_availability` is exclusively an externally sourced observation (`available`, `unavailable`, `unknown`), not an agency lifecycle state. Only properties whose latest recorded observation is `available` and has `availability_checked_at` may enter suggestions or be added/advanced in the shortlist. Expose `source_label` (falling back to `source_kind`) and `availability_checked_at` in shortlist and suggestion UI. Do not add a separate internal property lifecycle field or transition graph in MVP-04. Do not infer a freshness TTL: show the observation timestamp. This is not a reservation, booking, inventory lock or guarantee of availability. Internal lifecycle semantics are deferred beyond MVP-04.

### D-12 — Voice transcription

**Observed risk**
When `VOICE_TRUST_PROXY_AUTH=true`, Event Core accepts `x-authenticated-user`. The server allows HOST override and has no startup guard/source-IP allowlist proving that only a trusted proxy can reach it.

**Recommendation**
Keep proxy trust disabled until the server is private, inbound identity headers are stripped and recreated by a trusted proxy, and CSRF/Origin rules are tested. A service-token-only path is preferable for server-to-server calls. Separately approve consent, external processing, retention and disclosure for audio.

### D-13 — External provider ownership

**Recommendation**
Provider credentials and provider IDs must resolve server-side to this agency and allowed event types. A webhook payload must never choose the owning agency or an employee. Idempotency keys must be scoped to provider/credential.

## 3. Minimum decisions required before implementation

Before implementing the first shared backend vertical slice, close D-01 and D-03 through D-06, and define the implementation details of the owner-decided D-07 and D-08 rules. D-09 and D-10 must be specified enough to make transaction and audit semantics testable. D-11 through D-13 can remain separate modules, but their ownership boundaries must be clear before those features are enabled.

## 4. Work boundaries

- Source-to-canonical mapping and documentation reconciliation may proceed only when selected by the active Release Control item.
- API contracts, error codes and synthetic test fixtures may be documented without activating protected routes.
- Test execution, PostgreSQL acceptance, static checks that execute code, CI/Actions, runtime, browser, migration and deployment work are prohibited until separately and explicitly authorized by the owner and selected in Release Control.
- Keep unmerged candidates immutable unless a bounded review/rebase/merge action is explicitly authorized.

## 5. Explicitly not approved / still open

- Any future multi-agency/SaaS model (excluded from current scope).
- Remaining identity/login identifier and credential-lifecycle details not covered by the owner-decided native employee-account model.
- The broader role/permission matrix beyond the owner-approved first-slice D-05 policy.
- Contact merge policy and remaining contact visibility/projection decisions (including FIELD-04 where not explicitly resolved elsewhere).
- Open decisions D-09 through D-13 and any other row explicitly marked OPEN or PARTIALLY OWNER-DECIDED.
- Production migration, deployment or use of real client PII without separate explicit owner authorization. Public repository visibility does not authorize production exposure or use.

**Already owner-decided and must not be re-proposed as open:** D-01 canonical Event Core backend / Local Admin client boundary; D-02 single-agency boundary; D-03 native employee accounts and Event Core-owned sessions (with listed details still open); D-04 trusted principal contract (runtime acceptance pending); D-05 first-slice action policy (broader matrix remains open); D-07 independent task assignee and visibility/handoff model. Newer owner-approved details in Release Control and specialist policy evidence supersede stale wording in older rows.


## Current-main decision-state reconciliation — 2026-12-24

This register remains the authority for the status of individual owner decisions, but its historical summary and technical descriptions must be read with later Release Control and specialist current-main addenda. The document-level MIXED status is not a current capability or release status.

- Repository visibility is PUBLIC; product status remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Public visibility does not authorize real customer data, production deployment or release.
- D-01/D-02 remain owner-decided: Event Core is the sole CRM backend/persistence owner; Local Admin is client-only; one agency/one legal entity, no multi-tenant layer.
- D-03 remains native employee accounts with Event Core-owned opaque sessions. First-slice MFA is deferred for every role. Current login, logout, session restoration and host-only CSRF rehydration are now source-mounted through Event Core and Local Admin. Focused tests are authored but not executed; Gate A/runtime/browser acceptance remains NOT RUN. Employee provisioning, activation/reset, email delivery, admin revoke-all and complete offboarding remain unmounted/open because D-03 invitation/bootstrap and credential-lifecycle details are not yet decided. Older statements about missing logout/session restore are superseded by Release Control G256.
- D-04 trusted principal policy is owner-approved, but runtime/deployment acceptance remains outstanding.
- D-05 first-slice action policy is owner-approved only for explicitly named capabilities and scopes. The broader role/action matrix remains open. Route mounting, BFF allowlisting or repository presence does not itself grant permission; source-level scope and response projection must be separately evidenced.
- D-07 task visibility/assignee and reassignment rules remain owner-decided as recorded in the later first-slice policy. No broader manager task mutation or generic delegation is implied.
- Later owner decisions in the active Release Control and specialist security documents supersede older OPEN/PROPOSED labels for the exact decision they cover, but do not close adjacent decisions by implication. In particular, buyer-only first-release scope, catalogue and Buyer Matching permissions, attachment/data retention, developer-contact visibility and workflow/finance policies retain their individually recorded states.
- This register does not supersede Release Control as the sole active work order and does not authorize tests, Actions, runtime, database, migrations or deployment.

Static documentation reconciliation only. No owner decision was created, expanded or inferred by this addendum.


### D-12 — current-main voice transcription implementation status (2026-12-24)

D-12 remains **OPEN**. The current source implements a bounded Event Core HTTP endpoint, but the security, product and privacy decision is not closed.

- `server.mjs` mounts `POST /api/voice/transcribe`; `http-server.mjs` authenticates before reading a bounded raw audio body (20 MiB max).
- `getVoicePrincipal()` accepts a static `VOICE_API_TOKEN` bearer or, only when `VOICE_TRUST_PROXY_AUTH=true`, an `X-Authenticated-User` header. The latter requires a loopback Event Core bind; this does not itself authenticate the proxy or strip spoofed inbound headers. A same-host proxy must validate the existing KEY OS session, strip caller-supplied identity headers and inject the authenticated identity. Remote/container proxying requires a separate source/network allowlist review.
- The service-token path has no application-level source-IP allowlist. It must remain server-to-server on a trusted private network; never expose the token in browser code.
- Audio is transmitted to OpenAI Audio Transcriptions. The handler returns transcript/model metadata and does not persist or log the audio/transcript. No provider request was made in this review; `.env.example` contains only a placeholder for `OPENAI_API_KEY`.
- Rate limiting is in-memory per principal (default 12/minute), not a distributed quota. Provider timeout is 45 seconds; provider response is bounded at 64 KiB.
- Current Local Admin BFF/server has no voice route and current app.js has no `KEYVoiceCloudConfig`; no current browser/device workflow is mounted.
- Consent, purpose, lawful basis, provider processing terms, retention/deletion, disclosure, CSRF/Origin/session integration and browser/device acceptance remain open.

**Current disposition:** HTTP HANDLER SOURCE-MOUNTED / OPTIONAL SERVER-TO-SERVER PATH / NO LOCAL ADMIN UI / AUTHENTICATION AND PRIVACY GATES OPEN / NOT ACCEPTED. Keep `VOICE_TRUST_PROXY_AUTH=false` until the same-host session/CSRF boundary is implemented and verified. Do not close D-12 or enable production transcription by inference. No source, secret, route, provider, test, Actions, runtime, browser or deployment was changed or executed.

## D-14 — Engineering delivery and verification system

**OWNER-APPROVED (2026-12-26):** Optimize development throughput by shortening the full detection-to-verified-result loop while preserving security, correctness and complete regression coverage. Use tiered verification (L0 static preflight, L1 focused tests, L2 affected integration acceptance, L3 full regression), dependency-aware test impact selection with fail-safe expansion for unknown/critical changes, safe parallel execution of isolated test lanes (target ceiling 10 when resources and isolation permit), automated CI failure classification/diagnostics, exact-SHA evidence, and measured delivery metrics.

**Implementation constraints**
- Reuse existing developer feedback scripts and GitHub Actions workflows; do not create duplicate runners/analyzers or a second backlog.
- Parallel tests require isolated database/schema, fixtures, identities, ports, temporary paths and cleanup. Concurrency never overrides data safety.
- Keep all test coverage and release gates. No deleting, skipping, weakening, filtering or quarantining tests to improve status.
- Distinguish product, test, infrastructure and contract failures before editing. Failure clusters are triage evidence, not proof of a shared root cause.
- Preserve full regression and Node compatibility gates. A focused pass is not release acceptance.
- Measure actual queue, execution, diagnosis, repair and rerun times before asserting speed improvements or adopting hard SLOs.
- Product implementation continues alongside process improvements; no production deployment or main mutation is authorized by this decision.

**Acceptance**
The developer feedback loop is documented and referenced by repository instructions; existing tooling is inventoried; gaps are tracked only in the single Release Control; tier selection fails safe; parallel integration tests are isolated; failure reports are actionable; exact-SHA evidence and baseline metrics are available. D-14 approval establishes the process policy, not completion of its implementation or attainment of its target timings.

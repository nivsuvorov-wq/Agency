# KEY OS — architecture decision register

**Date:** 2026-10-31  
**Status:** OPEN / DRAFT / INTERNAL_ONLY  
**Purpose:** keep architectural proposals separate from owner-approved decisions.  
**Rule:** no item below is considered approved until the owner explicitly approves it. This register does not authorize production migrations or deployment.

## 1. Decision summary

| ID | Decision | Current state | Recommended direction for review | Blocks |
|---|---|---|---|---|
| D-01 | Canonical backend/domain-write owner | OPEN | One shared backend/API owns all business writes; UIs remain separate clients | All integration |
| D-02 | Business/organization boundary | OWNER-DECIDED | One agency, one legal entity; no multi-tenant or organization/membership layer | Scope/schema |
| D-03 | Identity/session authority | OPEN | One server-side session authority resolves an active user | Protected API |
| D-04 | Trusted principal contract | OPEN | user + effective role/permissions + verified session state; no organization/membership context | Every protected request |
| D-05 | Role and permission matrix | PARTIALLY DECIDED | Agent sees assigned leads; manager sees all agency leads; remaining action permissions stay open | RBAC |
| D-06 | Lead assignment lifecycle | OPEN | Current assignee plus immutable assignment history and actor/reason | Lead routing |
| D-07 | Task responsibility | OPEN | Choose either inherited lead responsibility or independent task assignee; do not support both implicitly | Task schema/API |
| D-08 | Contact identity and dedupe | OPEN | Normalize phone/email within the single agency; review conflicts instead of automatic merge | Contacts/PII |
| D-09 | Activity, external events and audit | OPEN | Three separate contracts with different retention and permissions | History/integrations |
| D-10 | Audit immutability and retention | OPEN | Separate DB owner/migration role; app role append-only; allowlisted payloads and tested backup/retention | Sensitive writes |
| D-11 | Developer/development/property catalog | OPEN | Canonical reference entities with source and verification timestamp; avoid free-text property identifiers | Property domain |
| D-12 | Voice transcription boundary | OPEN | Service token or explicitly trusted private proxy; no proxy-header trust until network/CSRF guard is proven | Voice feature |
| D-13 | External provider credential mapping | OPEN | Each provider credential maps server-side to this agency and allowed event types | Ingress |

## 2. Detailed decision records

### D-01 — Canonical backend and domain-write owner

**Observed**
- Event Core has contact/attribution/interaction-rich CRM tables and an ingress server, but CRM routes are not wired into the active server.
- Local Admin has an organization/membership-oriented PostgreSQL draft and repository tests, but its active server still uses Local JSON and has no runtime authentication. That multi-organization draft is outside the approved target scope.
- Both candidates define overlapping leads/tasks/audit concepts.

**Options**
1. Make Event Core server the canonical backend and port the required auth/domain capabilities into it.
2. Adapt Local Admin PostgreSQL draft to the single-agency model and port contact/attribution/activity domain into it.
3. Create a separately named shared API/domain service and have both UIs become clients.

**Recommendation**
One backend owns all domain writes and authorization. Keep Event Core and Local Admin as separate UI/workspace clients. Event Core is currently the richer CRM domain source; Local Admin contains useful transaction/concurrency patterns but its organization/membership model is outside the approved scope. Neither current runtime is production-ready.

**Acceptance**
One API contract, one persistence owner, one migration history, one audit writer. No parallel write paths.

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

**Options**
1. Native KEY accounts with server-side opaque sessions.
2. Existing company identity provider/SSO.
3. A managed identity provider.

**Recommendation**
Select one authority; do not build parallel local logins in each app. Regardless of provider, the API must resolve a trusted server-side principal.

**Minimum principal**
- `user_id`
- effective role/permissions derived from authoritative user/account records
- session identifier/hash and session state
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

### D-07 — Task responsibility

**Conflicting candidates**
- Local Admin policy text says task responsibility follows the assigned lead, while its draft schema includes an assignee column that its repository does not map.
- Event Core stores a separate task assignee and has three selectable visibility policies.

**Options**
1. Tasks inherit the lead's current assignee. Simpler and aligned with the existing Local Admin decision.
2. Tasks have an independent assignee. Supports specialist work but requires explicit transfer, visibility and notification rules.
3. Hybrid: independent assignee only for selected task types. More complex; defer unless a real workflow requires it.

**Recommendation**
Start with option 1 for the first vertical slice. Add independent task assignment only after a demonstrated business need and explicit policy. This is a proposal, not an approved decision.

**Acceptance**
One canonical rule in schema, service, SQL predicates, UI and tests. No policy enum with no selected default.

### D-08 — Contact identity and deduplication

**Recommendation**
Normalize phone/email into explicit identity keys within the single agency. When phone and email resolve to different contacts, create a reviewable conflict; do not auto-merge. Keep conflict metadata minimal and avoid copying raw PII into lead metadata.

**Open points**
- Can one person share a phone/email with family members?
- Can a contact belong to multiple active buyer leads?
- Who may merge/split contacts and what history must be preserved?
- What is the correction/deletion workflow?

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

Before implementing the first shared backend vertical slice, resolve D-01 through D-08. D-09 and D-10 must be specified enough to make the transaction and audit semantics testable. D-11 through D-13 can remain separate modules, but their ownership boundaries must be clear before those features are enabled.

## 4. Safe work that can continue without architecture approval

- Expand synthetic PostgreSQL acceptance to two-agent resource isolation within the single agency.
- Create source-to-canonical mapping and collision reports; do not migrate real data.
- Define API contracts, error codes and test fixtures without wiring protected routes.
- Add static checks for secrets, migrations and runtime configuration.
- Keep the current candidates and releases immutable; changes stay on feature branches.

## 5. Explicitly not approved

- Canonical backend selection.
- Any future multi-agency/SaaS model (excluded from current scope).
- Identity provider and credential policy.
- Full role/permission matrix.
- Independent task assignment.
- Contact merge policy.
- Production migration, deployment, real PII or public exposure.

# KEY OS — architecture decision register

**Date:** 2026-10-31  
**Status:** OPEN / DRAFT / INTERNAL_ONLY  
**Purpose:** keep architectural proposals separate from owner-approved decisions.  
**Rule:** no item below is considered approved until the owner explicitly approves it. This register does not authorize production migrations or deployment.

## 1. Decision summary

| ID | Decision | Current state | Recommended direction for review | Blocks |
|---|---|---|---|---|
| D-01 | Canonical backend/domain-write owner | OPEN | One shared backend/API owns all business writes; UIs remain separate clients | All integration |
| D-02 | Tenant/workspace model | OPEN | Explicit organization scope from the first shared schema, even if KEY starts with one organization | Schema, identity, access |
| D-03 | Identity/session authority | OPEN | One server-side session authority; session resolves an active membership and organization context | Protected API |
| D-04 | Principal contract | OPEN | user + membership + organization + permission set + session state | Every protected request |
| D-05 | Role and permission matrix | OPEN | Permission-based actions; agent assigned scope; manager/admin organization scope; operations and viewer explicitly defined | RBAC |
| D-06 | Lead assignment lifecycle | OPEN | Current assignee plus immutable assignment history and actor/reason | Lead routing |
| D-07 | Task responsibility | OPEN | Choose either inherited lead responsibility or independent task assignee; do not support both implicitly | Task schema/API |
| D-08 | Contact identity and dedupe | OPEN | Tenant-scoped normalized keys; conflict review instead of automatic merge | Contacts/PII |
| D-09 | Activity, external events and audit | OPEN | Three separate contracts with different retention and permissions | History/integrations |
| D-10 | Audit immutability and retention | OPEN | Separate DB owner/migration role; app role append-only; allowlisted payloads and tested backup/retention | Sensitive writes |
| D-11 | Developer/development/property catalog | OPEN | Canonical reference entities with source and verification timestamp; avoid free-text property identifiers | Property domain |
| D-12 | Voice transcription boundary | OPEN | Service token or explicitly trusted private proxy; no proxy-header trust until network/CSRF guard is proven | Voice feature |
| D-13 | External provider-to-organization mapping | OPEN | Each provider credential maps server-side to exactly one organization and allowed event types | Ingress |

## 2. Detailed decision records

### D-01 — Canonical backend and domain-write owner

**Observed**
- Event Core has contact/attribution/interaction-rich CRM tables and an ingress server, but no tenant model and no wired CRM routes.
- Local Admin has a tenant-aware PostgreSQL draft and repository tests, but its active server still uses Local JSON and has no runtime authentication.
- Both candidates define overlapping leads/tasks/audit concepts.

**Options**
1. Make Event Core server the canonical backend and port tenant/auth/domain capabilities into it.
2. Make Local Admin PostgreSQL draft the canonical backend and port contact/attribution/activity domain into it.
3. Create a separately named shared API/domain service and have both UIs become clients.

**Recommendation**
One backend owns all domain writes and authorization. Keep Event Core and Local Admin as separate UI/workspace clients. The Local Admin PostgreSQL draft is a useful security/schema starting point; Event Core is the richer CRM domain source. Neither current runtime is production-ready.

**Acceptance**
One API contract, one persistence owner, one migration history, one audit writer. No parallel write paths.

### D-02 — Tenant/workspace model

**Question**
Is KEY initially one legal organization/workspace, or must the product support multiple organizations/workspaces (for example, future franchise/partner/team separation)?

**Recommendation**
Regardless of initial count, every tenant-owned row in the shared backend should carry an explicit organization scope. This is a technical recommendation, not approval of a multi-tenant commercial model.

**Acceptance**
Two-organization PostgreSQL tests prove cross-tenant reads, writes, foreign keys, events and audit are isolated.

### D-03 / D-04 — Identity provider, session authority and principal

**Options**
1. Native KEY accounts with server-side opaque sessions.
2. Existing company identity provider/SSO.
3. A managed identity provider with KEY-managed organization memberships.

**Recommendation**
Select one authority; do not build parallel local logins in each app. Regardless of provider, the API must resolve a trusted server-side principal.

**Minimum principal**
- `user_id`
- `organization_id`
- `membership_id`
- role/permissions derived from the active membership
- session identifier/hash and session state
- authentication method and relevant assurance metadata

The session must be revalidated for revocation, idle/absolute expiry, user status, membership status and organization status. An organization selector from the client is only a request to switch context; the server must validate membership before issuing/accepting that context.

**Acceptance**
Forged user/role/org headers and payload fields do not change the principal. Revoked session, inactive user, suspended organization or removed membership is denied on the next protected request.

### D-05 — Roles and permissions

**Current mismatch**
- Event Core: agent, manager, admin, operations.
- Local Admin: admin, manager, agent, viewer.
- The existing Local Admin decision register approves assignment targets as active agent memberships, but broader manager/admin permissions remain incomplete.

**Recommendation**
Define permissions by action, then map role templates to them. Do not infer permissions from role names. Keep viewer denied until an explicit read scope exists. Define whether operations is a human role, service role or separate permission set.

**Minimum action groups**
- leads: list/read/create/update/status/assign/reassign/archive/export
- contacts: read/search/merge/export/erase
- activities: create/read/edit/delete
- tasks: create/read/update/complete/reassign
- users/memberships: invite/activate/suspend/remove/change role
- audit: read/export
- integrations: configure/ingest/replay
- properties: read/manage/verify
- system: manage secrets, migrations, backup and runtime configuration

**Acceptance**
A role-action matrix with positive and negative tests for each action and organization scope.

### D-06 — Lead assignment lifecycle

**Recommendation**
Store current assignee on the lead for fast authorization and a separate immutable assignment history:
- organization, lead, previous assignee, new assignee;
- actor membership, timestamp, reason/source;
- request/idempotency ID.

Assignment target must be an active agent membership in the same organization. Unassigned leads belong to manager/admin triage; agents do not see them.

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
Normalize phone/email into explicit identity keys within the chosen organization scope. When phone and email resolve to different contacts, create a reviewable conflict; do not auto-merge. Keep conflict metadata minimal and avoid copying raw PII into lead metadata.

**Open points**
- Can one person share a phone/email with family members?
- Can a contact belong to multiple leads and multiple organizations?
- Who may merge/split contacts and what history must be preserved?
- What is the correction/deletion workflow?

### D-09 / D-10 — Activities, external events and audit

**Recommendation**
Keep three distinct records:
- Activity: what a human did with a client (call, meeting, message, note).
- External event ledger: what an integration delivered/processed, with idempotency and retries.
- Audit event: who changed a sensitive business/security record, what changed, when and in which organization.

Audit payloads should be allowlisted, not full-row snapshots by default. Sensitive contact details, voice audio and full notes should not be copied into audit.

**Immutability**
A trigger is an accidental-mutation guard, not full immutability. The application DB role must not own the audit table and must not have UPDATE/DELETE/TRUNCATE. Migration/owner role must be separate and audited. Retention, backup and restore tests are required.

### D-11 — Developer/development/property catalog

**Recommendation**
Represent developers, residential developments and properties as normalized entities with source, verification time, status and price/offer history. Leads should reference canonical property IDs, not use free-text values such as `K15` as the long-term key. Decide whether market-wide reference data is global or organization-owned.

### D-12 — Voice transcription

**Observed risk**
When `VOICE_TRUST_PROXY_AUTH=true`, Event Core accepts `x-authenticated-user`. The server allows HOST override and has no startup guard/source-IP allowlist proving that only a trusted proxy can reach it.

**Recommendation**
Keep proxy trust disabled until the server is private, inbound identity headers are stripped and recreated by a trusted proxy, and CSRF/Origin rules are tested. A service-token-only path is preferable for server-to-server calls. Separately approve consent, external processing, retention and disclosure for audio.

### D-13 — External provider ownership

**Recommendation**
Provider credentials and provider IDs must resolve server-side to an organization and allowed event types. A webhook payload must never choose its tenant. Idempotency keys must be scoped to that organization/provider.

## 3. Minimum decisions required before implementation

Before implementing the first shared backend vertical slice, resolve D-01 through D-08. D-09 and D-10 must be specified enough to make the transaction and audit semantics testable. D-11 through D-13 can remain separate modules, but their ownership boundaries must be clear before those features are enabled.

## 4. Safe work that can continue without architecture approval

- Expand synthetic PostgreSQL acceptance to two organizations and cross-tenant negative tests on the chosen canonical path.
- Create source-to-canonical mapping and collision reports; do not migrate real data.
- Define API contracts, error codes and test fixtures without wiring protected routes.
- Add static checks for secrets, migrations and runtime configuration.
- Keep the current candidates and releases immutable; changes stay on feature branches.

## 5. Explicitly not approved

- Canonical backend selection.
- Commercial multi-tenant model.
- Identity provider and credential policy.
- Full role/permission matrix.
- Independent task assignment.
- Contact merge policy.
- Production migration, deployment, real PII or public exposure.

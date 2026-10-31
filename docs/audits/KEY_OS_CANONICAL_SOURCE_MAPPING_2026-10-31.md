# KEY OS — source-to-canonical mapping and security gap audit

**Date:** 2026-10-31  
**Status:** STATIC REVIEW / DRAFT / INTERNAL_ONLY  
**Reviewed source:** committed candidate tree in `main` after PR #10 security hardening  
**Source baseline commit:** `8e1ad7f454a231f975e0c423bc1f1e18e0dbd730`  
**Normalized archive SHA-256:** `e60e5b74dafb59719410e235a4e5fcd115b45adbbd049f99a6713ab3e8279414`  
**CI evidence:** main acceptance [run #35](https://github.com/nivsuvorov-wq/Agency/actions/runs/41148246827); security PR acceptance [run #33](https://github.com/nivsuvorov-wq/Agency/actions/runs/41148142639).

This document records observed source facts and recommendations. It does not approve a canonical schema, role policy, identity provider, multi-tenant commercial model, production migration, or deployment. The review is static and is not a penetration test, privacy/legal opinion, or proof of deployed-runtime behavior.

## 1. Executive conclusion

The source package is now reproducible and its selected PostgreSQL 16 acceptance paths pass. The next blocker is not build quality: it is **domain ownership and trusted identity**.

There are two application candidates with different persistence and security boundaries:

- Event Core has the richer CRM model (contact identity, attribution, interactions, tasks, audit events), but its SQL schema has no organization/membership boundary and its CRM HTTP factory is not wired into the running server.
- Local Admin has an organization/membership-aware PostgreSQL draft and two-organization repository tests, but its active HTTP server still constructs Local JSON storage and has no authentication middleware. Its PostgreSQL adapter and auth migrations are draft-only.

Therefore, the two schemas must not be merged by table copying. The next safe step is to approve one backend/domain-write owner and one identity/session contract, then produce a field-level migration specification. Keep `INTERNAL_ONLY`.

## 2. Source-to-canonical mapping

The canonical entities below refer to the proposal in `docs/architecture/KEY_OS_CANONICAL_DATA_MODEL_DRAFT_v0.1.md`. They remain draft entities until explicitly approved.

| Canonical concept | Event Core candidate | Local Admin candidate | Mapping / unresolved issue |
|---|---|---|---|
| Organization | No organization table or `organization_id` in CRM SQL | `organizations` in draft migration 001 | Event Core records cannot be safely assigned to tenants without an explicit ownership/backfill rule |
| User | `key_users`: global role, active flag | `users`: global identity/status | Likely one global user identity; do not duplicate user rows per organization |
| Membership | No membership entity | `organization_memberships`: org + user + role + status | Canonical authorization should be membership-scoped; Event Core role must not be copied as global authority |
| Session | No session persistence/resolver in active Event Core runtime | `auth_sessions` draft: user-bound token/CSRF hashes, expiry and revocation | Session draft does not bind an active membership or organization; the server-side principal must resolve that context |
| Contact | `key_contacts`: name, phone, email, first/last touch, normalized phone key | Lead table embeds name/phone/email; no matching contact aggregate | Split Local Admin lead contact fields into canonical contacts only with explicit dedupe/collision review |
| Lead | `key_leads`: contact FK, provider IDs, received time, UTM, property, interest, qualification, status, responsible user | `leads`: org, contact fields inline, source/status, assignee, creator/updater, version | Preserve Event Core attribution and contact relation; add organization scope; define one status lifecycle and one assignment owner |
| Assignment history | Current `responsible_user_id` only | Current `assigned_to_user_id` only | Neither candidate preserves reassignment history; canonical `lead_assignments` or immutable assignment events are required |
| Activity / interaction | `key_interactions`: actor, contact/lead, channel, direction, outcome, notes, occurred time | No equivalent business-activity aggregate | Retain as canonical activity; do not confuse it with technical audit or external delivery events |
| Task | `key_tasks`: interaction required, lead optional, separate assignee and creator | `tasks`: lead-linked, due/status/version; draft SQL has `assigned_to_user_id`, but service/repository mapping does not use it | Conflict: Event Core permits independent task assignment; Local Admin policy says tasks inherit lead responsibility. Decide before migration |
| External event / delivery ledger | `key_lead_events` plus provider/submission uniqueness on `key_leads` | `external_event_ledger`: provider/event idempotency, delivery count and processing status | Keep integration delivery ledger separate from business activity and audit history |
| Audit | `key_audit_events`: actor, event/entity, before/after JSON, request ID, occurred time; append-only trigger | `audit_log`: organization, actor, action, entity, request ID, details, created time | Unify event envelope, tenant/actor context, retention and read permissions; Local Admin draft has no DB-level append-only guard |
| Development / property | `key_leads.property` is a text value (default `K15`) | No equivalent catalog in current draft | Move to a distinct developer/development/property domain; avoid free-text as a canonical foreign key |

### 2.1 Important field and lifecycle mismatches

1. **Lead status:** Event Core and Local Admin use different status vocabularies and lifecycle assumptions. Define canonical state transitions, not just a string translation.
2. **Task status:** Local Admin uses `open / in_progress / done / cancelled`; Event Core uses `open / completed / cancelled`. Define the mapping and whether completion is reversible.
3. **Task responsibility:** Local Admin's decision register says task responsibility follows the lead, but its draft SQL contains `tasks.assigned_to_user_id`. Its Postgres adapter does not currently map/use that column. Event Core has an independent `assigned_to` field and configurable visibility policies. This is a schema/code/policy contradiction.
4. **Roles:** Event Core uses `agent / manager / admin / operations`; Local Admin uses `admin / manager / agent / viewer`. Neither list is a canonical permission model.
5. **Contact uniqueness:** Event Core phone/email unique indexes are global. A tenant-aware canonical model needs an explicit uniqueness scope and merge policy; do not assume global uniqueness.
6. **Assignment:** both candidates store only current assignee. Historical changes, transfer reason, actor and timestamp are not represented as a first-class history.
7. **Audit:** Local Admin records only post-update values for lead updates; Event Core's interaction+task command does not append an audit event. Audit coverage is therefore not equivalent across candidate paths.

## 3. Security and data-integrity findings

Severity is an engineering prioritization for this draft, not a statement that a public deployment has been observed.

### P0 — release blockers

**P0-1. No single active runtime / source of truth**

- Local Admin active server creates `LocalJsonRepository` directly in `apps/local-admin/src/server.mjs`.
- Event Core browser client remains localStorage-oriented; the separate server handles form ingress and voice.
- Event Core CRM HTTP handler and scoped repositories are not wired into `server.mjs`.
- Result: form-ingress PostgreSQL data, Local Admin JSON data and browser localStorage are not one shared operational dataset.

**P0-2. No end-to-end trusted principal**

- Local Admin active HTTP runtime has no session middleware.
- Local Admin `auth_sessions` is a design migration only; no login/session resolver, credential enrollment/reset or revocation runtime is wired.
- Event Core `authz.mjs` requires injected `resolveSession` and `loadUser`; the CRM route factory is not mounted.
- The Event Core principal shape currently has user ID and global role, but no organization ID or membership ID.
- Result: there is no shared, proven identity boundary for the two clients.

**P0-3. Event Core CRM schema is not tenant-scoped**

- Event Core SQL has no `organizations`, `organization_memberships` or `organization_id` on contacts, leads, users, interactions, tasks or audit events.
- Its agent assignment filters provide actor/resource scoping within one schema; they do not provide cross-organization isolation.
- Phone/email uniqueness and external lead idempotency are global in this schema.
- Result: Event Core cannot be treated as a tenant-safe shared backend as-is.

### P1 — must be closed before the first integrated pilot

**P1-1. Audit coverage and immutability differ**

- Event Core migration 006 blocks UPDATE/DELETE/TRUNCATE on `key_audit_events`, but the migration explicitly notes that table owners/superusers can disable triggers; production role grants and operational controls are absent.
- Local Admin `audit_log` draft has no append-only trigger or privilege separation.
- Event Core `recordInteractionAndCreateTask()` writes interaction and task in one transaction but does not append an audit event.
- Local Admin `KeyOsService.updateLead()` records only resulting status/assignee; it does not preserve the before-state needed to prove reassignment history.
- Define an audit contract, minimum before/after allowlist, application DB role, separate migration owner, read policy and retention before declaring audit immutable.

**P1-2. Conditional voice proxy-auth spoofing risk — partially hardened, not closed**

- `getVoicePrincipal()` accepts `x-authenticated-user` whenever `VOICE_TRUST_PROXY_AUTH=true`.
- The maintained candidate calls `assertSafeVoiceProxyBinding()` before `server.listen()`: when proxy trust is enabled, only `127.0.0.1`, `::1` or `localhost` are accepted; wildcard, private and public bind addresses fail startup.
- Unit tests cover loopback acceptance and wildcard/private/public rejection.
- Residual boundary: this supports a same-host proxy only. A local process can still connect to loopback; the proxy must strip inbound copies and inject the header only after session validation. Remote/container proxies require a separately reviewed source-IP/network allowlist and are not supported by this guard. CSRF/Origin, consent and privacy controls remain open.
- Keep `VOICE_TRUST_PROXY_AUTH=false` until the host session and CSRF boundary is implemented and verified.

**P1-3. Duplicate PII in contact-conflict metadata**

- Event Core `createLeadRepository()` stores both existing and submitted name/phone/email values inside `key_leads.raw_metadata.contactConflicts`.
- This duplicates contact PII outside the contact record and increases the number of places requiring access, retention and deletion controls.
- Prefer a conflict record containing field names, conflict state and references to the canonical contact/submission; avoid copying raw values unless an approved workflow requires them.

**P1-4. Session is not bound to membership context**

- Local Admin `auth_sessions` references only `users(id)`; it does not persist the selected active organization/membership.
- A user may have multiple memberships/roles. The principal must bind a request to an active membership and selected organization, and revalidate user, membership and organization status on protected operations.
- The active organization must not be accepted from an untrusted request field.

**P1-5. Assignment and task ownership policies are not unified**

- No assignment history exists.
- Task schema, service code, repository mapping and decision register disagree about independent task assignee versus inherited lead responsibility.
- Do not implement reassignment or task visibility in a shared API until the policy is resolved and negative cross-agent tests exist.

**P1-6. Contact matching is not organization-aware**

- Event Core contact lookup uses normalized phone/email and global unique indexes.
- The conflict handler correctly refuses an automatic merge when phone and email resolve to different contacts, but its identity namespace is not tenant-scoped.
- Canonical matching must define per-organization uniqueness, normalization, manual conflict resolution and privacy-safe audit.

### P2 — required for reliable operations

- External provider identity is configured in Event Core as a provider secret map; there is no canonical provider-to-organization mapping.
- Event Core `key_lead_events.actor_id` is free text with a default system actor, not a verified user/service membership identity.
- Voice transcription sends audio to an external provider. The code does not persist audio/transcript, but product consent, purpose, legal basis, provider processing, retention and user disclosure remain open.
- Migration history/checksum protection exists in the Local Admin draft migrator, but the migrations themselves remain design artifacts and must be reviewed against the canonical model before adoption.
- Error responses are generally sanitized in the Event Core CRM handler and ingress path; this does not compensate for the missing runtime wiring/authentication boundary.

## 4. Data protection and audit invariants for the canonical design

1. Tenant-owned business rows carry `organization_id NOT NULL`.
2. Cross-tenant foreign keys include `organization_id` in the FK.
3. The server principal contains `user_id`, `organization_id`, `membership_id`, role/permissions, session identity and active state.
4. Every protected read/write revalidates active user + active membership + active organization and includes organization scope in SQL.
5. Assignment targets must be active agent memberships in the same organization; every reassignment records previous/new assignee, actor, time and reason.
6. Task ownership is explicit and consistent with the approved lead-assignment policy.
7. Activities, external delivery events and audit events are separate concepts.
8. Audit writes are atomic with domain writes; application role cannot UPDATE/DELETE/TRUNCATE audit rows; migration owner is separate; backups/retention are defined.
9. Audit payloads use allowlisted fields and do not duplicate phone/email/notes/audio by default.
10. Contact matching and uniqueness are tenant-scoped unless a separate global identity model is explicitly approved.
11. Client-provided user, role, organization, membership or assignee fields are never proof of authority.
12. Browser localStorage and local JSON are not sources of truth for real client PII.

## 5. Recommended source mapping approach

1. Treat Local Admin's organization/membership model as a **candidate security foundation**, not as an approved or active backend.
2. Preserve Event Core's richer contact, attribution and interaction domain; map it into canonical entities rather than copying its tables unchanged.
3. Keep external delivery/idempotency ledger separate from user activity and audit.
4. Create explicit mapping and collision reports before any data movement: phone/email collisions, duplicate contacts, status conversion, unassigned leads, invalid assignees, missing actors and orphan tasks.
5. Build the first vertical slice only after backend owner, tenant model, identity/session and task/assignment policy are approved.

This recommendation is not an architecture approval. The source-to-canonical mapping must be reviewed before implementation.

## 6. Current automated test evidence and remaining gaps

The Local Admin PostgreSQL integration suite uses two synthetic organizations with admin, manager and agent principals. Main's original suite verified organization-scoped lead lists, same-organization event idempotency, foreign-organization assignee rejection, active membership, optimistic concurrency and audit rollback.

The proposed candidate branch / PR #13 (`test/tenant-isolation-acceptance-2026-10-31`) extends that suite. PostgreSQL 16 refresh runs #15, #17 and #18 verify:
- direct-ID `getLead` isolation across organizations;
- direct-ID `getTask` isolation across organizations;
- organization-scoped task, audit and external-event collection reads;
- rejection of a task linked to a lead from another organization;
- idempotency isolation when two organizations receive the same provider/event key;
- rejection when a user from organization B is presented as the actor for organization A;
- manager visibility across leads inside the active organization;
- agent visibility limited to assigned leads, tasks and events;
- denial of agent direct-ID read/update of another agent's lead and direct-ID read of another agent's task;
- denial of organization-wide audit reads to agents, while manager audit reads remain organization-scoped.

The role and tenant tests passed against disposable PostgreSQL 16 in [refresh run #17](https://github.com/nivsuvorov-wq/Agency/actions/runs/41149598894) and repeat run [#18](https://github.com/nivsuvorov-wq/Agency/actions/runs/41149608951). The candidate branch is not merged into main yet.

A follow-up branch, `test/pagination-scope-acceptance-2026-10-31`, adds the CI support harness `ci/key-os-pagination-scope-acceptance.test.mjs`. It reuses a manager-issued lead cursor in two agent contexts and a second organization; results must remain constrained by each repository's organization and agent-assignment predicates. The harness is deliberately outside the candidate source tree so the preserved normalized candidate ZIP remains an exact source snapshot. The root CI runs this test after Local Admin's disposable PostgreSQL migration/repository acceptance. This is cursor-context regression coverage, not proof of an authenticated HTTP pagination route; the cursor is a position marker, not an authorization credential. Its payload is base64-encoded rather than signed, so a client can alter pagination position, but row visibility must remain enforced by SQL scope.

Still **not proven**:
- complete viewer/operations role matrix and every permission combination;
- search/filter IDOR resistance (no integrated search path has been accepted);
- tenant isolation through active HTTP routes and a trusted session principal;
- Event Core tenant isolation (its CRM SQL remains without organization scope).

The cursor regression harness passed in [committed-source CI run #52](https://github.com/nivsuvorov-wq/Agency/actions/runs/41180004689), with all three jobs successful: source integrity/unit/build, Local Admin PostgreSQL 16 acceptance (including the new cursor test), and Event Core PostgreSQL 16 acceptance. The run verifies only the repository-level cursor/tenant predicates against disposable synthetic data. These are remaining test/architecture gaps, not evidence of a confirmed exploit. The PostgreSQL repository is not wired into the active Local Admin HTTP server, and the candidate still has no end-to-end trusted identity/tenant runtime. Do not describe these tests as full tenant-isolation acceptance.

## 6. Acceptance gates for the first shared synthetic-data vertical slice

- Two organizations, at least two agents per organization, one manager/admin per organization and synthetic contacts/leads.
- Trusted session -> active membership -> selected organization principal; inactive/revoked user or membership denied immediately.
- Agent A cannot list/read/update agent B's lead, contact, tasks, activities or audit by list, search, cursor or direct ID.
- A user cannot switch organization by changing body/query/header/cursor.
- Manager/admin can read and reassign only inside their organization; assignee must be an active agent membership in that organization.
- Reassignment history and audit commit atomically with the lead change; audit failure rolls back the domain write.
- Interaction + next task + audit are one transaction and idempotent under concurrent retries.
- External webhook idempotency is scoped to the provider's organization mapping.
- App DB role cannot mutate audit rows; separate owner/migration role is tested.
- Error responses do not reveal inaccessible resource existence, SQL details or PII.
- All tests run against disposable PostgreSQL 16; no real PII, production secrets or production database.

## 7. Open decisions — do not infer approval

The companion document `docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md` records the owner decisions required before schema consolidation. Until then, all canonical mapping and security contracts remain draft.

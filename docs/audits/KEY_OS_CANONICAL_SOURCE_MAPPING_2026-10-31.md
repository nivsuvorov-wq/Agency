# KEY OS — source-to-canonical mapping and security gap audit

**Date:** 2026-10-31  
**Status:** STATIC REVIEW / DRAFT / INTERNAL_ONLY  
**Reviewed source:** committed candidate tree in `main`; voice-proxy hardening ported from security branch  
**Source baseline commit:** `61bf5757b53bf3f67fba32986515f386806b1dbb`  
**Normalized archive SHA-256:** `bb143bc686bb1726f29c56d681d67708a9fdd0712c82af142b1badb69b759fc9`  
**CI evidence:** refresh run [#3](https://github.com/nivsuvorov-wq/Agency/actions/runs/41146804586); committed-source acceptance [#21](https://github.com/nivsuvorov-wq/Agency/actions/runs/41147133107).

This document records observed source facts and recommendations. The owner has approved Event Core as the sole CRM backend/API/persistence owner (D-01) and one agency/one legal entity (D-02). This does not approve a complete canonical schema, identity provider, full role policy, production migration or deployment. The review is static and is not a penetration test, privacy/legal opinion, or proof of deployed-runtime behavior.

## 1. Executive conclusion

The source package is reproducible and selected PostgreSQL 16 acceptance paths pass. **Domain ownership and business boundary are decided; trusted identity and protected runtime wiring are the next blockers.**

There are two application candidates with different persistence and security boundaries:

- Event Core has the richer CRM model (contact identity, attribution, interactions, tasks, audit events), but its CRM HTTP factory is not wired into the running server.
- Local Admin has a local JSON active server and a separate PostgreSQL/authentication draft. That draft contains multi-organization constructs which are outside the approved single-agency scope.

Therefore, the two schemas must not be merged by table copying. **Event Core is the approved sole CRM backend and write owner.** Local Admin remains a client only; its independent CRM write path is out of scope. Next: close identity/session and trusted-principal contracts, complete the necessary action permissions, then implement the Event Core protected API. Keep `INTERNAL_ONLY`.

## 2. Source-to-canonical mapping

The canonical entities below refer to the proposal in `docs/architecture/KEY_OS_CANONICAL_DATA_MODEL_DRAFT_v0.1.md`. They remain draft entities until explicitly approved.

| Canonical concept | Event Core candidate | Local Admin candidate | Mapping / unresolved issue |
|---|---|---|---|
| Agency/legal entity | One agency / one legal entity; no organization table is required | Local Admin draft contains organizations | Do not port the Local Admin multi-organization model into the approved canonical scope |
| User | `key_users`: global role, active flag | `users`: global identity/status | One KEY OS employee identity; define lifecycle and action permissions |
| Membership | No membership entity | `organization_memberships` in draft only | Membership/organization layer is not part of the canonical single-agency model |
| Session | No complete production session lifecycle; PR #36 is an isolated opaque-session proof | Local Admin auth/session migrations are drafts, not active runtime | Implement one provider-neutral Event Core session authority using the D-03/D-04 contract |
| Contact | `key_contacts`: name, phone, email, first/last touch, normalized phone key | Lead table embeds name/phone/email; no matching contact aggregate | Preserve shared contact identity; define collision review, manual merge/split and privacy-safe audit |
| Lead | `key_leads`: contact FK, provider IDs, received time, UTM, property, interest, qualification, status, responsible user | `leads`: contact fields inline, source/status, assignee, creator/updater, version; draft has organization fields | Preserve Event Core attribution and contact relation; define canonical status lifecycle and assignment history; do not add organization scope |
| Assignment history | Current `responsible_user_id` only | Current `assigned_to_user_id` only | Neither candidate preserves reassignment history; immutable assignment events/history are required |
| Activity / interaction | `key_interactions`: actor, contact/lead, channel, direction, outcome, notes, occurred time | No equivalent business-activity aggregate | Retain as canonical activity; do not confuse it with technical audit or external delivery events |
| Task | `key_tasks`: interaction required, lead optional, separate assignee and creator | `tasks`: lead-linked, due/status/version; draft SQL has `assigned_to_user_id`, but service/repository mapping does not use it | Owner-approved independent task assignee and per-task handoff rules apply; atomic handoff implementation remains open |
| External event / delivery ledger | `key_lead_events` plus provider/submission uniqueness on `key_leads` | `external_event_ledger` draft | Keep integration delivery ledger separate from business activity and audit history |
| Audit | `key_audit_events`: actor, event/entity, before/after JSON, request ID, occurred time; append-only trigger | `audit_log` draft | Unify event envelope, actor context, retention and read permissions; Local Admin draft has no DB-level append-only guard |
| Development / property | `key_leads.property` is a text value (default `K15`) | No equivalent catalog in current draft | Move to a distinct developer/development/property domain; avoid free-text as a canonical foreign key |

### 2.1 Important field and lifecycle mismatches

1. **Lead status:** Event Core and Local Admin use different status vocabularies and lifecycle assumptions. Define canonical state transitions, not just a string translation.
2. **Task status:** Local Admin uses `open / in_progress / done / cancelled`; Event Core uses `open / completed / cancelled`. Define the mapping and whether completion is reversible.
3. **Task responsibility:** the owner-approved rule is an independent task assignee, which may differ from the current lead owner. Task visibility is executor OR current lead owner; during lead reassignment the manager chooses every open task recipient individually. Local Admin's older inherited-assignee policy is not canonical and must not be ported.
4. **Roles:** Event Core uses `agent / manager / admin / operations`; Local Admin uses `admin / manager / agent / viewer`. Neither list is a complete action-permission model.
5. **Contact uniqueness:** Event Core phone/email unique indexes are global within the one-agency database. The remaining gap is the owner-approved warning/manual-review flow, normalization and audited manual merge; no tenant uniqueness scope is required.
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
- Result: there is no production-proven identity boundary for the client and API.

**P0-3. Identity and resource authorization are not yet end-to-end**

- The approved product is one agency and one legal entity; tenant isolation is not a requirement.
- Event Core CRM HTTP routes are not wired into the active server and its principal resolver still requires a host session resolver and authoritative user lookup.
- Repository-level agent/manager scope must be exercised through the actual HTTP server before protected routes are mounted.
- Result: Event Core remains an internal candidate until trusted identity, action permissions and route-level resource authorization are complete.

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

**P1-4. Session lifecycle and browser protections are incomplete**

- The Event Core production login/session lifecycle is not implemented; PR #36 proves only an isolated opaque-session resolver path.
- Secure cookie delivery, session rotation/logout lifecycle, idle/absolute expiry configuration, CSRF/Origin checks and actual HTTP-server integration remain open.
- The provider-neutral contract is documented in `docs/security/KEY_OS_IDENTITY_SESSION_TRUSTED_PRINCIPAL_CONTRACT_DRAFT_2026-10-31.md`; provider selection remains open.

**P1-5. Assignment and task ownership policies are not unified**

- No assignment history exists.
- The owner-approved independent task-assignee and per-task handoff rules are documented, but the complete atomic reassignment command and eligible recipient policy remain open.
- Preserve the merged task visibility predicate and add negative cross-agent tests to every new protected route.

**P1-6. Contact collision handling is incomplete**

- Event Core contact lookup uses normalized phone/email and global unique indexes within the one-agency database.
- The remaining requirement is the owner-approved warning/manual-review workflow, normalization, explicit manual merge/split, conflict resolution and privacy-safe audit.
- Do not weaken the current unique constraints until the review-state model and rollback-safe tests are designed.

### P2 — required for reliable operations

- External provider credentials are configured in Event Core as a provider secret map; define a canonical provider/credential-to-agency and allowed-event-type mapping. The agency is fixed by server-side configuration, never chosen by webhook payload.
- Event Core `key_lead_events.actor_id` is free text with a default system actor, not a verified user/service identity.
- Voice transcription sends audio to an external provider. The code does not persist audio/transcript, but product consent, purpose, legal basis, provider processing, retention and user disclosure remain open.
- Migration history/checksum protection exists in the Local Admin draft migrator, but the migrations themselves remain design artifacts and must be reviewed against the canonical model before adoption.
- Error responses are generally sanitized in the Event Core CRM handler and ingress path; this does not compensate for the missing runtime wiring/authentication boundary.

## 4. Data protection and audit invariants for the canonical design

1. The canonical product serves one agency and one legal entity; no `organization_id`, organization membership or tenant-switching layer is required.
2. Every protected request resolves an active KEY OS employee through the one Event Core server-side session authority.
3. The trusted principal is derived from the validated session and authoritative `key_users` row; client-supplied user, role, permission or assignee fields never establish authority.
4. Role templates do not imply blanket permissions. Every action is explicitly authorized, and resource scope is enforced in repository/database queries.
5. Agent and manager lead visibility follows the owner-approved single-agency policy; task and contact visibility preserve their separately approved constraints.
6. Lead assignment targets must be eligible active agent users; reassignment records previous/new assignee, actor, time and reason atomically with audit/history.
7. Task assignee is independent of lead responsibility; task visibility is executor OR current lead owner. During lead reassignment, the manager chooses each open task recipient individually.
8. Activities, external delivery events and audit events are separate concepts.
9. Audit writes are atomic with domain writes; the application DB role cannot UPDATE/DELETE/TRUNCATE audit rows; migration owner is separate; backups and retention are defined.
10. Audit payloads use allowlisted fields and do not duplicate phone/email/notes/audio by default.
11. Contact matching uses the one-agency identity namespace; phone/email collision warns for manual review, and merge is explicit, manual and audited.
12. Browser localStorage and local JSON are not sources of truth for real client PII.

## 5. Approved backend ownership and source mapping approach

1. **Event Core owns canonical CRM writes and persistence.** Its current PostgreSQL CRM schema is the starting domain foundation, subject to reviewed migrations and lifecycle/identity decisions.
2. Local Admin remains a client/interface. It must not write contacts, leads, tasks, interactions or audit independently. Any Local Admin workflow must call the Event Core API.
3. Do not port Local Admin organizations, memberships or organization-scoped constraints into the canonical single-agency model. Reuse transaction/concurrency patterns only after adapting and testing them in Event Core.
4. Keep external delivery/idempotency ledger separate from user activity and audit.
5. Before any real data movement, produce explicit mapping/collision reports: phone/email collisions, duplicate contacts, status conversion, unassigned leads, invalid assignees, missing actors and orphan tasks.
6. Build protected vertical slices only after D-03/D-04 and required D-05 permissions are resolved.

This mapping is a technical working draft, not approval of a complete canonical schema or data migration.

## 6. Acceptance gates for the first shared synthetic-data vertical slice

- One synthetic agency dataset with at least two agents, one manager and synthetic contacts/leads/tasks.
- Trusted session resolves the active KEY OS user; inactive, expired or revoked sessions are denied immediately.
- Agent A cannot list/read/update agent B's lead, contact, tasks, activities or audit by list, search, cursor or direct ID, except the separately approved shared-contact visibility rule.
- A shared contact linked to leads owned by two agents does not expose the other agent's lead, activities or tasks.
- Manager can read all agency leads, but manager-wide lead read does not imply unrestricted contact details, tasks or audit access.
- Lead reassignment history and audit commit atomically with the lead change; audit failure rolls back the domain write.
- Interaction + next task + audit are one transaction and idempotent under concurrent retries.
- Task read is granted to executor OR current lead owner only; task visibility alone does not grant inherited lead/contact/private-history access.
- Per-task task handoff is atomic with lead reassignment; stale task-set/version conflicts require manager review; no silent bulk transfer.
- External webhook idempotency is scoped to the configured provider credential and event identity; webhook payload cannot select agency or employee.
- App DB role cannot mutate audit rows; separate owner/migration role is tested.
- Error responses do not reveal inaccessible resource existence, SQL details or PII.
- All tests run against disposable PostgreSQL 16; no real PII, production secrets or production database.

## 7. Open decisions — do not infer approval

D-01 (Event Core as sole CRM backend/write owner) and D-02 (single agency/single legal entity) are owner-approved. D-03/D-04 identity/session and trusted principal, D-05 action permissions, and detailed implementation contracts for D-06 through D-10 remain open or partially decided as recorded in `docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md`. Canonical mapping remains a draft where those details are unresolved.

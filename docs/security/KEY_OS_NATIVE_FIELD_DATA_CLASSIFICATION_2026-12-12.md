# KEY OS — native CRM field and data classification

**Date:** 2026-12-12  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Status:** STATIC CLASSIFICATION BASELINE — owner policy decisions and response-field enforcement remain open.  
**Scope:** first-agency CRM release; native fields and attachment metadata only. Custom-field visibility is a separate existing control.

## 1. Purpose and rule

Record what native data is returned by the current repositories, how record scope is enforced, and which data needs an explicit field-level policy. A record-level authorization result is not, by itself, proof that every field on that record should be exposed.

This document does not grant additional roles or change existing policy. It does not treat the role identifiers `admin` and `operations` as permissions.

## 2. Source snapshots inspected

- `apps/event-core/server/src/lead-scope-repository.mjs` — blob `e1de765b6a44070d898b95c1adbdfb8ca85353b5`.
- `apps/event-core/server/src/contact-scope-repository.mjs` — blob `afc622fb0a35cbbc02749211cd8da26c1f103d37`.
- `apps/event-core/server/src/crm-record-scope-repository.mjs` — blob `bcd037ac2b6915a36d04e1e9b8421dfa35e9fe83`.
- `apps/event-core/server/src/crm-record-command-repository.mjs` — blob `5bf5f9875f0cd3a22d93a7260743c9e3a9fa39b5`.
- `apps/event-core/server/src/deal-scope-repository.mjs` — blob `d984ec804c1503c0dd27197b88c30cea1c27698c`.
- `apps/event-core/server/src/crm-attachment-repository.mjs` — blob `a4108e4f325bf8afdb7679156a1f1f36c475f42e`.
- `apps/event-core/server/src/real-estate-catalog-repository.mjs` — blob `ab49c67bef3760a3fbe82dff629fcb1c99002bc5`.

## 3. Native field classification and current scope

| Object / fields | Classification | Current source behavior | Audit assessment |
|---|---|---|---|
| Contact: `name`, `phone`, `email` | Direct personal/contact data | Agents: lead list/detail returns contact fields only for currently assigned leads; dedicated contact detail is agent-only and assigned-lead scoped. Managers: lead list/detail omits contact ID/name/phone/email; contact collection/search is disabled and the BFF does not expose the dedicated detail route. The generic-record repository has a manager projection but is not mounted. | Current manager lead visibility does not imply contact PII visibility. No field-level masking hook is active; keep the manager boundary explicit until an owner decision. |
| Lead: source, channel, property, interest, status, qualification, next action, timestamps, responsible user, assignment version | Agency business/confidential operational data | Agent list/detail SQL predicates on current `responsible_user_id`; manager list/detail is agency-wide. | Record scope is present. Native projection is fixed and does not apply custom-field visibility flags. |
| Lead: joined contact name, phone, email | Direct personal/contact data | Returned in assigned-lead list/detail for agents. Manager list/detail uses a separate projection and omits contact ID/name/phone/email. | Explicitly classify as contact PII; manager agency-wide lead scope does not grant these fields. |
| Task: title, description, due date, priority, status, assignee, creator, linked IDs | Internal operational data; description may contain free text | Active `GET /api/crm/tasks` list/detail is agent-only. Repository scope is task assignee OR current responsible agent of the linked lead. The response currently includes `description`; manager principals are rejected by the task repository. | Description is returned to authorized agents although the current UI does not render it. This is a concrete minimization candidate; no separate field visibility rule exists. |
| Interaction: channel, direction, outcome, notes, actor and timestamps | Internal customer-interaction history; notes are free text | Active UI exposes only `POST /api/crm/leads/:id/interactions` to an agent with `interaction.record_and_followup` and assigned-lead scope. The command accepts notes but returns only interaction/task IDs; no interaction GET route is mounted. The generic-record notes projection and global-search repository are dormant. | Notes are stored but are not returned by the active interaction command. Do not expose them through a future read/search route without an explicit field policy and minimal projection. |
| Deal: booking date, project/property refs, booking agent ID, linked lead | Confidential sales/transaction data | Agent scope follows current lead assignment; manager scope is agency-wide. Deal relation additionally returns booking-agent display name and property/project identifiers. | Historical booking agent access after reassignment remains a policy decision. |
| Property catalogue: developer phone/email, project address, property price/layout/status and descriptions | Business/catalogue data; developer contact details are business contact data | Agent and manager can read catalogue; manager-only create/update. | Confirm which developer contact fields are intended for all agents; no separate field projection was observed in the catalogue repository. |
| Attachment metadata: filename, media type, size, state, review status, reviewer, review note, uploader, timestamps | Potentially confidential evidence metadata; filenames/notes can contain personal or legal details | Agent/manager can list attachments for authorized lead/contact/deal parents. Agent projection includes review status and actionable review note but omits reviewer ID, review timestamp, uploader ID and internal verification timestamp; manager retains the extended projection. Review queue and review mutations are manager-only. | Property-parent reads currently have no agent-specific project/deal scope predicate; property sharing policy remains open. |

## 4. Confirmed implementation controls

- Custom fields use `agentVisible` and `managerVisible` checks in lead and generic-record query paths.
- Native fields do not use those custom-field visibility flags; their visibility is currently determined by the fixed repository projection plus record scope.
- Contact details are selected in the lead repository only after the lead assignment predicate is applied.
- `crm-record-scope-repository.mjs` contains generic record projections for contacts, tasks (including description) and interactions (including notes), but it is not instantiated by `first-slice-crm-runtime.mjs`; current `crm-http.mjs` has no `/api/crm/records` route. These are dormant source capabilities, not active API exposure. Do not count their projections as live UI data.
- Active lead list/detail projections return contact PII only to agents for currently assigned leads. Manager lead list/detail omits contact ID/name/phone/email; the dedicated contact detail handler is agent-only, and contact collection/search is disabled. The generic-record manager projection is dormant.
- Attachment read authorization checks parent type and parent ID. For `property`, it verifies that the property exists but does not add a project assignment or agency partition predicate. Agent writes are denied; manager writes are permitted.
- Attachment list responses are role-specific: agents receive the fields used by the deal UI, including `review_status` and `review_note`, but not `reviewed_by`, `reviewed_at`, `uploaded_by` or `verified_at`; managers retain the extended metadata projection.

## 5. Policy decisions and current dispositions

| ID | Decision | Current safe behavior / gap | Required owner answer |
|---|---|---|---|
| FIELD-01 | Attachment review feedback projection | RESOLVED IN SOURCE. The deal panel renders `review_note` and `review_status` to authorized deal users; agent repository projection now omits reviewer ID, reviewer timestamp, uploader ID and verification timestamp. | Keep the note/status visible as actionable feedback; retain reviewer/uploader identifiers in manager projection only. Regression test authored, NOT_RUN. |
| FIELD-02 | Should agents see attachments linked to any property? | Current property-parent read checks property existence only; it is not restricted to the agent's assigned lead/deal/project. | Choose: all active catalogue-property files are shared collateral, or restrict to properties/projects connected to the agent's work. |
| FIELD-03 | Should the historical booking agent retain deal/attachment read access after lead reassignment? | Current deal scope follows current lead owner; booking agent is stored and displayed but does not independently grant access. | Choose: current owner only, current owner + booking agent, or manager-only historical access. |
| FIELD-04 | Should managers have contact-detail access? | Current manager lead projections omit contact PII. The only contact-detail handler is agent-only and assigned-lead scoped; it is not exposed by the Local Admin BFF. | Decide whether managers should receive any contact projection. If approved, specify exact manager action, record scope and minimal fields before implementing a route. |
| FIELD-05 | Developer phone/email visibility and searchability | **OWNER APPROVED (2026-12-28):** shared business contacts remain visible in the existing catalogue detail projection to all active agents and managers; phone/email are excluded from global-search matching for every role. | No further owner decision. Keep global search unmounted; preserve the approved catalogue-only visibility boundary. |

## 6. Implementation recommendations after decisions

1. Keep the manager review queue manager-only. Keep the manager's review note/status visible to authorized deal users; agent response omits internal reviewer/uploader/verification identifiers, while manager projection remains unchanged.
2. If FIELD-02 is restricted, add the approved project/property relationship predicate inside `authorizeParent` and cover direct list/download paths, not only UI filtering.
3. If FIELD-03 grants historical booking-agent access, encode it as an explicit repository predicate and test reassignment before/after; do not broaden access based only on a client-supplied booking agent ID.
4. FIELD-04 is an owner policy decision: managers currently have no contact-detail path in the first slice. If approved, define a manager-scoped read action, record scope and minimal projection before implementation.
5. If FIELD-05 is restricted, separate public developer contact data from internal/private fields in repository projections and metadata.

## 7. Verification status

Static source review only. No tests were run. No CI, PostgreSQL, migration, browser, deployment or runtime authorization acceptance was performed. This classification is not a security certification.


### UI evidence for FIELD-01

Local Admin `app.js` blob `8ca61339c6191f00d9f8b06a0220d2b6efcf5f20`, `renderCrmDealAttachmentsPanel` (around lines 765–772), renders `item.review_note` in the deal attachment panel. The separate manager review panel (around lines 2240+) captures the note. This is direct UI evidence that the note is intended to communicate the manager's requested changes/decision to users who can access the deal. The agent API projection now omits reviewer identity and timestamp, as well as uploader and internal verification identifiers; the manager projection remains extended.


### Attachment projection hardening — 2026-12-12

Updated `crm-attachment-repository.mjs` blob `5804a083739d8691b0a0efe1fa964d850577adc9`: agent list projection retains the fields used by the deal panel, including review status/note, while excluding `reviewed_by`, `reviewed_at`, `uploaded_by` and `verified_at`. Manager projection is unchanged. Added `crm-attachment-repository.test.mjs` with role-specific projection, parent-scope SQL and unsupported-role assertions. Test source blob `2cca03298309549c3960145e4de8d14a20e514ed` is authored but NOT_RUN.

### Contact and property catalogue projection audit — 2026-12-12

Static source trace for the current contact and catalogue response contracts:

- Generic contact records use a fixed native projection: `id,name,phone,email,created_at,updated_at`. Agent list/detail queries require an `EXISTS` link to a lead currently assigned to that agent. Manager list/detail queries use the active-manager predicate and are agency-wide.
- `GET /api/crm/contacts/:id/leads` returns the contact's associated leads with agent current-assignment scope or active-manager agency scope. The repository currently caps this relation list at 100 rows and returns an array without a continuation signal; the widget displays at most its configured number (default 10). Treat the widget as a bounded summary, not a complete lead-history export.
- The generic contact detail route `GET /api/crm/records/contacts/:id` supports manager agency scope, while the separate legacy contact detail route remains agent-assignment scoped. A dedicated manager-specific contact endpoint is still an owner UX/API decision, not an authorization bypass.
- The real-estate catalogue accepts active agent/manager principals for reads and manager-only writes. Developer projection includes `phone` and `email`; the UI's generic detail renderer displays all non-null returned fields to both roles. This confirms the unresolved FIELD-05 visibility question is an actual UI exposure, not merely an unused API field. Do not mask or expose more until the owner confirms the business-contact sharing policy.
- Project projection includes address/website/description; property projection includes lot identity, project reference/name, price, layout URL, status and descriptive fields. The property picker uses the same catalogue projection, labels status as reference information, and does not mutate or reserve developer inventory.
- Catalogue page reads use a read-only REPEATABLE READ transaction for items and total; the Local Admin BFF permits the catalogue GET query keys `q,limit,offset,projectId,status`, and Event Core validates the same set and bounds.

A source defect was discovered while auditing: `listPage()` in `real-estate-catalog-repository.mjs` had been truncated after the SQL `LIMIT`, and the beginning of the old `count()` method had been spliced into it. Restored the bounded items query, same-snapshot count query, COMMIT/ROLLBACK/release handling, and standalone `count()` method. Existing catalogue repository tests cover the snapshot transaction and list/count filter parity; tests remain NOT_RUN.

Added contact-scope regression tests to `crm-record-scope-filter-groups.test.mjs` for agent assigned-lead scope, the fixed native projection, and active-manager scope. Authored, NOT_RUN.

**Open policy decisions unchanged:** developer phone/email visibility for all agents; whether a dedicated manager contact-detail route is needed. No access-policy change was made. No CI, test runner, PostgreSQL, browser, migration or deployment acceptance was performed.

**Status:** `SOURCE_REPAIRED / STATIC_CONTRACT_AUDIT_COMPLETE_FOR_CONTACT_AND_CATALOG_READS / TESTS_AUTHORED_NOT_RUN / RUNTIME_NOT_VERIFIED / BROWSER_ACCEPTANCE_NOT_RUN`.


## 8. Current owner-policy and source corrections — 2026-12-12

The initial table in §5 is a historical decision snapshot. The following superseding source/policy closures are recorded in the current release control:

| ID | Current disposition | Evidence / remaining boundary |
|---|---|---|
| FIELD-01 attachment review feedback | **RESOLVED** | Agent projection keeps actionable `review_status`/`review_note` and omits reviewer/uploader/internal verification identifiers; manager projection remains extended. Regression test authored, NOT_RUN. |
| FIELD-02 property attachment read scope | **OWNER APPROVED / SOURCE FIXED** | Agents may read property attachments only through a canonical booked deal linked to a currently assigned lead, or a non-cancelled scheduled/completed showing linked to the property where they are current lead owner, responsible agent or attendee. Managers retain agency-wide read; agent property writes remain denied. Tests authored, NOT_RUN. Release Control §24. |
| FIELD-03 historical booking-agent deal access | **OWNER APPROVED / SOURCE FIXED** | Immutable booking agent retains read-only access to that deal, its lifecycle/document register and its own deal attachments after lead reassignment; no lead/contact/task/interactions access is implied and all writes remain current-owner/manager only. Tests authored, NOT_RUN. Release Control §31. |
| FIELD-04 manager contact detail | **OPEN / CURRENT FIRST-SLICE AGENT-ONLY** | Manager lead list/detail projections omit contact ID/name/phone/email. The only current contact detail handler is agent-only, requires a currently assigned lead, and is not exposed by the Local Admin BFF. Whether managers should receive contact detail is an owner policy decision; do not infer agency-wide contact visibility from manager lead visibility. |
| FIELD-05 developer phone/email | **OPEN OWNER DECISION** | The catalogue response includes developer `phone`/`email` for agent and manager reads. The global-search repository uses those fields in its matching predicate but returns only `kind,id,lead_id,title,subtitle,sort_at`; it does not return the phone/email values. No global-search UI callsite was verified in the current `public/app.js` snapshot. |
| Attachment deletion by non-uploader | **OPEN OWNER DECISION** | Parent-scope authorization permits an in-scope agent to request deletion even when another employee uploaded the attachment. No change until owner decides uploader-only vs parent-scope policy. |
| Free-text fields | **OPEN / NARROWED TO ACTIVE SURFACE** | Active task list/detail returns `task.description` to agents, although the current UI does not render it. Active interaction POST accepts `notes` but returns only IDs; no interaction read route exists. Generic record task/interaction projections and global search are not mounted; global search source would include interaction notes in a result subtitle if later mounted. Owner guidance is still needed for allowed content/retention. |

Property catalogue visibility does not grant property attachment access. Deal visibility after reassignment is current owner plus immutable former booking agent for that deal only. The active Event Core server composes the CRM handler in the INTERNAL_ONLY candidate; generic-record and global-search repositories remain unmounted. All regression tests remain NOT_RUN.

## 9. Current-main source recheck — 2026-12-14

This section supersedes earlier source hashes and historical “CRM unmounted” wording above. Current main is `5942cbbdbd8544e19a1263db88944985de4cf303`; the application-source snapshot inspected is `3d6d360215804f553adcf8559eb8f2dd3d80764e` (intervening commits are documentation-only).

| Component | Current blob SHA |
|---|---|
| Local Admin `public/app.js` | `298a0d52cc6342d36a2831484ccddfcc1c1b5ec0` |
| Event Core `real-estate-catalog-repository.mjs` | `c38551a3b3eca2f28321aec28105c1ce346ba8d3` |
| Event Core `crm-http.mjs` | `78342539c6dfb989189b54251260a24f052ea433` |
| Event Core `task-scope-repository.mjs` | `3f636b3876635db22982fa0a597e3a2db3e7e253` |
| Event Core `crm-record-scope-repository.mjs` | `57f86f852aa42dd39b68b944ef2eeba18640583e` (not mounted) |
| Event Core `crm-repository.mjs` | `39028217b20dcda1c09f322b386bb96c74c72fc1` |
| Event Core `crm-global-search-repository.mjs` | `e89ac9f93da2914f8497a7380ef292329ca30a11` |
| Event Core `authz.mjs` | `aa21ef6fa2ebbee713ee80c201786bc16d7a2b72` |
| Event Core `contact-scope-repository.mjs` | `f38cd2706bc135202a717a52a73814ac5be762f8` |
| Local Admin BFF | `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da` |

Current source confirms:
- Agent and manager can read the shared developer/project/property catalogue through `catalog.read`.
- Manager-only create/update is owner-approved by D-05 §17; no delete or external reservation authority exists.
- The developer catalogue projection includes `phone` and `email`; `GET /api/crm/catalog/developers` is gated by `catalog.read`, and the repository accepts active agent/manager principals. The catalogue UI renders every non-null returned field in the selected-record detail for both roles.
- The global-search repository includes developer `phone` and `email` in its SQL match predicate, but its result projection is limited to `kind,id,lead_id,title,subtitle,sort_at`; those contact values are not returned by the search result. The current `public/app.js` snapshot contains the catalogue UI but no verified global-search callsite. Therefore search matching is evidenced; search-to-catalog navigation is not.
- The active task repository returns `description` in both task list and detail responses. Its principal validator accepts only active agents; the SQL scope is task assignee OR current responsible agent of the linked lead. The current Local Admin UI does not read or render `task.description`, so the field is not needed by the observed first-slice caller.
- The active interaction command accepts free-text `notes` and optional next-task description, but the repository response contains only `interactionId` and `taskId`; there is no active interaction GET route. `crm-record-scope-repository.mjs` and `crm-global-search-repository.mjs` are not mounted by `first-slice-crm-runtime.mjs`, and `crm-http.mjs` does not recognize `/api/crm/records` or `/api/crm/search`. The dormant global-search SQL does include interaction notes in its subtitle projection; do not mount it before minimizing that response and resolving free-text policy.
- **FIELD-04 correction:** manager lead list/detail projections omit contact ID/name/phone/email. The current UI tells managers that contact details are available to the responsible agent. The only Event Core `GET /api/crm/contacts/{id}` route is agent-only and requires a currently assigned lead; the Local Admin BFF does not allowlist it. Contact collection/search is disabled. Manager contact visibility remains an owner decision, not a proven agency-wide read.
- Project and property catalogue fields are likewise rendered from the returned projection. Availability remains a sourced observation and does not create an inventory lock or reservation.
- Event Core's current `server.mjs` composes and injects the CRM handler. This is source mounting in the INTERNAL_ONLY candidate, not runtime or production acceptance.

**FIELD-05 remains OPEN and unchanged.** Developer phone/email are business contact data. The current catalogue endpoint returns them to both roles and the catalogue detail UI renders them. The global-search repository also matches against them but does not include them in its returned result fields; no current UI callsite proving search-to-catalog navigation was found in the inspected `public/app.js`. The owner still needs to decide whether all agents may see the catalogue contact fields and whether search matching on those fields is permitted. Do not mask, expand, or otherwise alter the projection until that policy is decided. This is a known source-level visibility exposure awaiting a decision, not a confirmed authorization breach.

**Free-text minimization finding:** task descriptions are returned by the active agent-only task read API but are not consumed by the current UI. PR #209 contains a source/test candidate to remove this unused field from list/detail responses. Interaction notes are accepted on the agent command but are not returned; generic-record and global-search read paths remain unmounted. Tests are authored, NOT_RUN; no field was masked in `main` during this classification update.

No test, server, database, browser, migration, CI, deployment or production operation was run in this recheck. Tests remain NOT_RUN; product remains INTERNAL_ONLY / NOT RELEASE READY.



## Current-main status and field-policy reconciliation — 2026-12-24

The source hashes in §9 were re-fetched from the current candidate tree and remain unchanged: `crm-http.mjs` `78342539c6dfb989189b54251260a24f052ea433`; `authz.mjs` `aa21ef6fa2ebbee713ee80c201786bc16d7a2b72`; `task-scope-repository.mjs` `3f636b3876635db22982fa0a597e3a2db3e7e253`; `real-estate-catalog-repository.mjs` `c38551a3b3eca2f28321aec28105c1ce346ba8d3`; `contact-scope-repository.mjs` `f38cd2706bc135202a717a52a73814ac5be762f8`; `first-slice-crm-runtime.mjs` `c86e4663618bb48519ed4fb0397c5236093d2d3e`.

The §9 source findings remain controlling where unchanged: FIELD-05 developer phone/email visibility remains an open owner decision; task descriptions are returned by the agent-scoped API but are not consumed by the current UI; interaction notes are accepted on POST but not returned and no interaction read route is mounted; generic record/global-search routes remain unmounted; manager lead projections omit contact PII; contact detail remains agent-only and assigned-lead scoped. No field masking, visibility expansion or content policy is inferred.

The old `INTERNAL_ONLY / NOT RELEASE READY` label in the historical §9 footer is superseded by the current product status: `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Public repository visibility does not authorize production use or real client data. Tests remain NOT_RUN; no runtime, browser, database, migration or deployment acceptance is claimed. This addendum changes status precedence only; it does not change any field policy or permission.


## Current-main audit and idempotency data-flow review — 2026-12-24

Static source recheck adds the following persistence distinction to the field classification. This does not change any visibility or retention policy.

| Command / record | Data persisted in audit or replay state | Minimization observation |
|---|---|---|
| Interaction + next task | `crm-repository.mjs` audit events store contact/lead/task IDs, channel and direction. The source comment explicitly excludes interaction notes, contact PII, task title and task description from audit JSON. | **MINIMIZED AUDIT SNAPSHOT** — the underlying interaction/task tables still retain the submitted notes/description; no retention policy is selected. |
| Manual lead creation | `manual-lead-repository.mjs` audit stores contact ID, request type, source and initial status, not phone/email values. | **LINKABLE IDENTIFIER** — contact ID remains personal-data-linked even though direct contact fields are omitted. |
| Task status | `task-scope-repository.mjs` audit stores prior/new status and assignment version. | **NARROW AUDIT SNAPSHOT** — no task description or free text in this event. |
| Lead/task assignment | `lead-assignment-repository.mjs` audit stores assignee IDs and assignment versions. | **IDENTITY-LINKED METADATA** — user IDs remain linkable; no display names or contact data in the inspected audit values. |
| Buyer requirements | `buyer-matching-repository.mjs` audit view removes `notes` before storing before/after JSON, but retains structured requirement values such as budget/room/payment/mortgage/move-in criteria. | **PARTIAL MINIMIZATION** — free-text notes are excluded from audit; structured buyer preference data remains and needs the same purpose/access/retention controls as the underlying requirement. |
| Developer catalogue update | `real-estate-catalog-repository.mjs` writes full `before` and `after` row objects to `key_audit_events`. The developer projection includes `phone`, `email` and `description`; those values therefore enter audit JSON on developer updates. | **RETENTION / ACCESS POLICY REQUIRED** — FIELD-05 visibility is still unresolved, and the audit ledger has no reader route or approved retention duration. Do not infer that a hidden UI field is absent from stored audit data. |
| Catalogue command replay | The same repository writes full create/update response objects to `key_catalog_commands.response_snapshot`; for developer records this includes the returned phone/email fields. | **REPLAY SNAPSHOT CONTAINS BUSINESS CONTACT DATA** — no expiry/cleanup procedure is evidenced in migration 023 or the repository. |
| Property history | Migration 023 creates append-only `key_property_history`; create stores the full returned property row and update stores full before/after property rows. | **APPEND-ONLY HISTORY** — contains property/source/availability/price details; no retention/archival policy is defined. |

Relevant source identities re-fetched: `crm-repository.mjs` `39028217b20dcda1c09f322b386bb96c74c72fc1`; `manual-lead-repository.mjs` `b5538af87fc2a8c50d901fa1c3fca3f4de2ce596`; `task-scope-repository.mjs` `3f636b3876635db22982fa0a597e3a2db3e7e253`; `lead-assignment-repository.mjs` `cacab263dd9ba89d8081f885ced565c4d26e40ba`; `buyer-matching-repository.mjs` `63d9734e6426b49d8131ddfd9b7d17aa407f9376`; `real-estate-catalog-repository.mjs` `c38551a3b3eca2f28321aec28105c1ce346ba8d3`; `crm-workflow-trigger-outbox-repository.mjs` `99930b4e1f3cd7eb40df3a050e259b7bd08bc04c`; migration 023 `d85a834704bb060cba9e57fa787198914e629091`; migrations 005/006 `710f24bd2c2d03ebefea3d344e746d7ff7f4e053` / `2140691a150d1cf635019782c18d7f0c6d8afdef`.

**Disposition:** retain the current narrow CRM audit snapshots; keep FIELD-05 and free-text content policy open. Treat developer catalogue update audit JSON, catalogue replay snapshots and property history as additional data stores subject to access, retention, archival and deletion policy. Do not purge, redact or alter them without owner policy and schema/command review. No data or code was changed.


## Current-main contact-detail exposure and UI boundary — 2026-12-24

Current contact data exposure is narrower than a general contact workspace:

- Event Core direct `GET /api/crm/contacts/:id` returns `id,name,phone,email,created_at,updated_at` only when the principal is an active agent and at least one lead for that contact is assigned to that agent. SQL scope is enforced in `contact-scope-repository.mjs`.
- No contact list/search or contact-leads widget route is mounted. Local Admin BFF does not proxy the direct detail route; current UI shows contact fields within the agent's lead detail and withholds them in manager views.
- No manager contact-detail endpoint exists. The direct Event Core route does not explicitly invoke the named `contact.read.via_assigned_lead` action; retain this as a D-05 action-wiring gap, not as evidence of absent repository scope.
- Do not infer a general contact export, directory or manager browsing capability from the repository projection. The existing field minimization remains controlling.

This is source/UI exposure evidence only; no role, permission, field projection or route was changed.

## Current-main dormant generic relation source — PII and activation boundary (2026-12-24, G134)

The active first-slice runtime does not compose generic record or relation repositories, and current CRM HTTP/BFF do not expose generic record, contact-leads or relation routes. Their schema dependencies `022_object_relation_metadata.sql` and `023_record_relations.sql` remain under `sql/deferred/pr151/`, outside active manifest 001–025. These sources are not current data exposure.

However, activation would require a new field-policy review: dormant `crm-record-scope-repository.mjs` includes contact name/phone/email in an active-manager-wide projection; `lead-relations-scope-repository.mjs` and `record-relation-repository.mjs` also return contact phone/email for manager principals. This is broader than the current owner-approved manager lead projection, which omits contact PII. Agent visibility must continue to be checked independently on both relation endpoints. Dormant relation add/remove also lacks an append-only audit event in the inspected repository; created-link metadata alone does not retain removals.

Do not treat these as live leaks or as approved manager access. Keep them SOURCE_ONLY / NOT_COMPOSED / NOT_ROUTED. Before exposure require explicit owner approval for manager contact PII, exact source/target scope, relation mutation action, immutable audit/retention, schema migration ordering and response minimization. No data, code or policy was changed.

## Current-main contact relationship and linked-record projection classification — 2026-12-24 (G134)

| Data path | Fields / scope | Current status | Classification / handling |
|---|---|---|---|
| Agent contact detail | `id,name,phone,email,created_at,updated_at`; active agent with at least one currently assigned lead | Event Core-only route; not BFF/UI standalone | Direct contact PII; narrow assigned-lead scope. Attribution and raw metadata excluded. |
| Shared contact | Same contact linked to leads assigned to different agents | Source-authored PostgreSQL acceptance: each assigned agent can read contact; unrelated agent cannot; each lead remains separately scoped | Shared identity by current EXISTS rule; do not infer cross-lead visibility from shared contact visibility. |
| Manager lead list/detail | Lead fields and assignment metadata; no contact ID/name/phone/email | Composed and routed | Preserve minimized projection; agency-wide lead read does not grant contact data. |
| Agent task read | Task fields include `contact_id` and `lead_id`; no contact name/phone/email | Composed and routed; task assignee OR current lead owner | Stable linkable identifier / personal-data-linked metadata, not anonymous. Task visibility does not grant linked lead/contact detail. |
| Lead relations repository | Manager branch can return contact name/phone/email, interaction notes, task descriptions and deal metadata | Source-only; not composed/routed | Dormant overbroad projection. Do not mount before explicit manager/field policy and minimization. |
| Generic record scope | Manager contact list/detail projection and related contact name/phone/email; task descriptions and interaction notes | Source-only; not composed/routed | Dormant overbroad projection. Related-field queries must receive the same field/record policy as direct reads. |

The direct Event Core contact-detail route still lacks the named `contact.read.via_assigned_lead` action gate; repository SQL role/assignment scope exists. Record this as action-map consistency gap, not as absent row scope. The Local Admin BFF does not expose the route.

**Policy boundary:** no manager contact detail/search, interaction-note or task-description visibility is inferred from manager agency-wide lead access. Generic record and lead-relations source modules remain dormant; their manager projections are not approved. No source, field mask, permission or data was changed. Test specifications were not run; database migration application state remains unknown.

## Current-main global-search field and scope classification — 2026-12-24 (G137)

The global-search repository is not mounted or reachable through current HTTP/BFF/UI, but its source projection must be classified before any future activation:

| Search branch | Agent source predicate | Manager source predicate | Returned fields / privacy issue |
|---|---|---|---|
| Lead | Current responsible agent | Unfiltered agency-wide | Title may contain contact name or phone; manager would receive contact PII despite minimized manager lead projection. |
| Contact | Any lead for contact assigned to agent | Unfiltered agency-wide | Title contains name/phone; subtitle contains phone/email. Manager contact PII exposure. |
| Task | Task assignee OR current linked-lead owner | Unfiltered agency-wide | Result includes task title and contact name in subtitle; manager task read is not an active first-slice grant. |
| Interaction | Current linked-lead owner | Unfiltered agency-wide | Subtitle includes free-text notes; query also searches notes. Manager private-history exposure and unresolved free-text retention/visibility. |
| Deal | Current linked-lead owner | Unfiltered agency-wide | Title may contain contact name. Deal route is not part of current first-slice surface. |
| Developer | No assignment filter | No assignment filter | **OWNER APPROVED:** phone/email remain visible only through the existing catalogue detail projection and are not search predicates. Name/legal name/website/description may match. Global search remains unmounted. |
| Project/property | No assignment filter | No assignment filter | Catalogue-style result fields; not a current search route or UI capability. |

**Current exposure:** none through the first-slice runtime because the repository is not composed, `/api/crm/search` is not recognized by Event Core HTTP, BFF has no allowlist pattern and Local Admin has no authenticated caller. Do not describe the dormant SQL as a current privacy breach; classify it as a pre-activation blocker.

**Required before activation:** named read action, approved per-role/per-object scope, result-field minimization, no free-text note projection absent explicit policy, plus route/BFF/UI and negative-test parity. FIELD-05 is resolved for the current catalogue surface; the dormant developer search branch is hardened by PR #399 to exclude phone/email, but global search itself remains unapproved for activation. No route or permission changed.

## Current-main task title projection finding — 2026-12-27 (G138)

| Surface | Current projection / scope | Status | Classification |
|---|---|---|---|
| Agent task list/detail | Task ID, lead/contact IDs, assignee, status, due/priority metadata and free-text `title`; D-07 scope is task assignee OR current linked-lead owner | Routed through Event Core and Local Admin BFF; UI renders title | The title is free text and may contain personal/contact information. D-05 §4 excludes it from the candidate allowlist pending explicit privacy approval. |
| Agent lead relations | Related task title/status/due metadata for the current lead scope | BFF route is allowlisted; UI renders title | A current lead owner can see the title of a task assigned to another agent. D-07 permits the row scope; it does not itself approve the free-text field. |
| Manager lead relations | No task summaries after PR #293 | Current-main projection is minimized | No manager task-title visibility is inferred from agency-wide lead access. |
| Task description | Removed from active agent task list/detail projection by PR #299 | Not returned in the current task read projection | The description-removal change does not approve the remaining title field. |

**Policy mismatch:** D-05 §4 states that free-text task title/description are excluded until PII exposure is reviewed and approved. The current task repository still selects and returns `title`; the BFF forwards the response without a field mask; the UI displays it in task cards and lead-relation cards. The value is visible to the task assignee and current lead owner under D-07. No owner decision approving this field/scope was found.

**Required owner decision:** either approve only the `task.title` field for the existing D-07 scope, or require its removal/replacement with a non-free-text task label in the API and UI. Until decided, do not widen the field projection or add new task readers. No source, field mask, permission or data was changed for this finding.



## FIELD-05 — developer business-contact visibility and search boundary — owner decision 2026-12-28

**Owner decision: APPROVED.** Developer phone and email are shared business contact fields. They may be displayed in real-estate property/developer detail to all active agents and managers within the existing catalogue read scope. This approval is limited to developer business contacts; it does not extend to client personal contacts or other private fields.

**Searchability: NOT APPROVED.** Global search must not match developer records by phone or email. Even when the values are omitted from the result, matching creates a record-existence side channel. The generic global-search repository and route remain dormant/unmounted. Before any future activation, remove developer phone/email from match predicates and add negative tests proving that these values cannot discover records.

**Current implementation disposition:** the active catalogue projection already returns developer phone/email to active agent and manager principals, and the property detail UI displays non-null returned fields. This is now owner-approved within the existing scope; no access expansion or code change is required for display.

**Not covered by this decision:** developer update audit JSON, catalogue replay snapshots and property history may retain phone/email. This decision does not authorize new readers or settle retention, archival or deletion. Preserve the existing stores pending separate data-governance review; do not purge or redact data on the basis of FIELD-05.

## TASK-FIELD-01 — agent task title minimization — owner decision 2026-12-28

Free-text `task.title` must not be returned or rendered in agent-facing task list/detail, task-status mutation responses, or agent lead-relations task summaries. Replace it with fixed `task_type: follow_up` (“Последующее действие”). Preserve D-07 exactly (task assignee OR current owner of linked lead). Persisted title and task creation input remain unchanged; no schema migration or row-scope change. Manager task-summary visibility is not authorized.


## Superseding current-main implementation status — TASK-FIELD-01 / FIELD-05 — 2026-12-28

This section supersedes the earlier G138 finding and the two owner-decision sections above where they describe implementation as pending. The decisions remain unchanged; their implementation status has advanced.

- **TASK-FIELD-01 — IMPLEMENTED:** PR #402 is merged to main at `5e0a1eaed06b7bdc86540cec0e7de9bc51b697cf`. Agent-facing task list/detail, task-status mutation responses and agent lead-relations task summaries expose only fixed `task_type: follow_up` (“Последующее действие”), not free-text `task.title`. Persisted title and task creation input remain unchanged; no schema migration. D-07 remains exactly task executor OR current owner of linked lead. No manager task-summary visibility was added.
- **FIELD-05 — IMPLEMENTED:** PR #399 is merged. Developer phone/email remain visible only in the already-approved catalogue detail scope for active agents/managers. Global search is dormant/unmounted, and its developer matching excludes phone/email. This does not authorize client contact exposure or broader developer-field access.
- **Unchanged data-governance boundary:** developer audit JSON, replay snapshots and property history may retain phone/email. This owner decision does not approve additional readers, retention duration, archival or deletion. Preserve existing stores pending separate policy; do not purge/redact.
- **Evidence boundary:** see the active Release Control entries for exact PR/CI evidence. These merges do not make dormant global search active, do not change D-07, and do not imply production readiness.


## Current-main runtime ACL and payload-boundary correction — 2026-12-29

Rechecked against main `108c341cb043d76abf1218426d2e6a0e73b6c22a`, including runtime-role acceptance harness `1e547a6e7cb3d0dfe8628f15847b2c69f6acb404` and active catalogue repository `c36bb079685eea74b225909c766b2dd28308ddca`.

- **Correction to prior ACL description:** the current disposable runtime-role harness grants column-level SELECT on `key_audit_events.after_state` (not `before_state`), and on `key_catalog_commands.response_snapshot`. It does **not** grant runtime SELECT on `key_property_history`; that table is absent from the SELECT grant map. The harness grants INSERT on property-history before/after columns, and the active catalogue repository writes both states there. This is a synthetic acceptance ACL, not evidence of effective deployed grants.
- The harness grants runtime SELECT on the full `response_snapshot` JSON column because the active repository's idempotent replay path reads it by `(actor_id, request_id)`. The replay snapshot is the full create/update response object. It is not exposed as a general application reader.
- The active manager lead-activity projection reads a bounded subset of audit events and uses `after_state` only for task status. It does not expose raw audit JSON. However, the current harness SELECT grant on the JSON column itself is not row- or event-type-scoped; a holder of the runtime database credential can query any row's permitted `after_state` directly.
- Catalogue writes currently persist full property before/after rows in property history, full before/after catalogue records in audit JSON, and full response snapshots for idempotent replay. Developer records include business phone/email and description; property records include source notes/descriptions and commercial details. The current repository does not show a retention/expiry path for these records.
- **No deployed ACL conclusion:** this is a code/harness grant inventory only. Effective grants, role memberships, database owners and runtime credential scope in any live/shared environment remain unknown and were not inspected.

**Owner decision remains required before changing payloads, retention, append-only guarantees or access.** The decision must distinguish: (1) audit evidence, (2) property history, and (3) idempotency replay snapshots; state purpose, allowed readers, retention duration, and any archival/anonymization/deletion rule. Recommended implementation direction for owner consideration: minimize audit/history JSON at write time to explicit allowlisted business/workflow fields; keep direct runtime access to raw history out of the application role unless a mounted path proves it necessary; keep command replay data separate from audit retention and give it an explicitly approved bounded idempotency window. Do not apply this recommendation until approved.


## Stage 4 — audit/history minimization and replay retention — owner decision and PR implementation — 2026-12-29

**Owner decision: APPROVED.** This section supersedes the earlier requirement for a pending owner decision in the Stage 4 ACL correction above.

- **Audit evidence:** retain event identity/type, actor, timestamp and allowlisted identifiers/workflow state only. Do not retain phone numbers, email addresses, descriptions, source notes/labels, free-text reasons or arbitrary text in audit JSON. Required lead close/reopen reason input is represented in audit by the boolean `reasonProvided`, not by the supplied text.
- **Property history:** retain only price, currency, external availability, source kind, availability/price verification timestamps and version. Exclude descriptions, source labels/notes, contacts and arbitrary text.
- **Idempotency:** keep full catalogue response snapshots for 24 hours; then redact the snapshot and retain a technical tombstone for 90 additional days. Expired retries within that tombstone horizon return a deterministic conflict and never re-execute the original command. The tombstone is deleted after its approved retention horizon.
- **Access:** runtime must not SELECT raw audit JSON, property-history rows or catalogue command rows. It receives only the minimized runtime audit projection and fixed-purpose catalogue replay/prune functions required by mounted application paths. The manager activity route remains a bounded subset; no general audit/history reader or export is approved.
- **Archive/backup boundary:** active-database pruning does not imply deletion from pre-existing backups or archives. Backup retention/deletion remains a separate approved operational procedure; no backup lifecycle was changed by PR #425.
- **Implementation:** PR #425 adds migration `030_stage4_audit_history_replay_retention.sql`, allowlist write triggers, a one-time existing-payload minimization, the minimized audit projection, SECURITY DEFINER replay functions with fixed search paths, retention pruning, and PostgreSQL/runtime-role acceptance. The PR remains unmerged at this checkpoint.
- **Verification:** on PR head `cf818b4c8318d72a3a5e76131d4f4ec82dd8cb65`, PostgreSQL 16 acceptance passed on Node 22.23.4/24/26; runtime-role least-privilege and focused Chromium acceptance passed. Broad unit/contract failures remain 48 Local Admin and 79 Event Core; direct comparison of all six runtime-specific failure-identity sets with baseline workflow `52398267151` found 0 new and 0 cleared identities. See the active Release Control entry for run IDs and the event/ref metadata caveat.
- **No deployed-state inference:** the acceptance harness verifies a disposable PostgreSQL privilege model. It does not establish effective grants in any live/shared database. No live database, production/staging environment, real user data, paid resource or deployment was accessed or changed.


### Stage 4 — PR #425 merged and post-merge validated — 2026-12-29

The owner-approved audit/history/replay policy is **IMPLEMENTED IN MAIN** at squash merge `b323aee1b2d0891795459e6d55caa437da8920f2`. Migration 030 is committed but has not been applied to any live/shared database.

- Audit JSON is minimized to allowlisted identifiers and workflow state; property history is limited to approved commercial/source/verification fields; raw audit JSON, property history and command rows are not directly readable by runtime. Runtime uses the minimized audit projection and fixed-purpose catalogue replay/prune functions.
- Catalogue snapshots expire after 24 hours; tombstones remain for 90 additional days. Expired retries within that horizon return a deterministic conflict. Free-text lead close/reopen reasons are excluded; only the boolean `reasonProvided` marker is retained.
- Exact post-merge commit CI: PostgreSQL 16 acceptance passed on Node 22.23.4/24/26, runtime-role least-privilege passed, Local Admin PostgreSQL acceptance passed on all three runtimes, and opaque-session/native Argon2id checks passed. First CRM cycle compatibility audit passed.
- Broad suites remain baseline-red (Local Admin 48/200; Event Core 79/944). All six post-merge failure-identity sets match baseline workflow `52398267151` with exact metadata equality and 0 new / 0 cleared identities. Source Tree's overall failure conclusion is therefore the known baseline, not a new Stage 4 regression. See Release Control for workflow IDs.
- This is source and disposable-CI evidence only. No live/shared database or deployment was accessed; backup/archive deletion remains a separate retention procedure. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


## Post-Stage-4 runtime audit-view ACL recheck — 2026-12-29

This addendum supersedes the audit-ACL statements in “Current-main runtime ACL and payload-boundary correction” above. It does not change the approved Stage 4 payload or retention policy.

- The current disposable runtime-role grant map for `key_audit_events` includes only `id`, `actor_id`, `actor_type`, `event_type`, `entity_type`, `entity_id`, `request_id` and `occurred_at`; it excludes both `before_state` and `after_state` from the base table. The acceptance script explicitly denies runtime SELECT on both raw JSON columns.
- Runtime receives SELECT on `key_audit_event_runtime_projection`, a `security_barrier` view exposing the minimized `after_state` produced by the Stage 4 allowlist trigger, plus event/actor/entity identifiers, event type, request ID, timestamp and a derived `changed_fields_label`. Runtime cannot SELECT raw property-history JSON or `key_catalog_commands.response_snapshot`; catalogue replay/prune access is through the fixed-purpose `key_catalog_command_begin`, `key_catalog_command_complete` and `key_catalog_command_prune` functions.
- The view is not row- or event-type-scoped at the database layer: a holder of the runtime credential can read every row's minimized `after_state` through the view. Mounted first-slice `crm-repository` paths use the view for replay-audit counts and a scalar task-status projection; they do not return the JSON column in HTTP responses. `timeline-scope-repository`, workflow/outbox, notification, and lead-details command consumers are not composed by `first-slice-crm-runtime`; some dormant modules still depend on `after_state` fields.
- **Residual access boundary:** application repositories enforce actor/lead scope, but the runtime database credential itself can query the complete minimized audit view. Narrowing that database-level boundary requires a consumer-by-consumer contract for mounted and dormant modules; do not remove `after_state`, add a new view/function, or change grants without owner approval and corresponding disposable PostgreSQL acceptance.
- **Evidence boundary:** this is source and disposable PostgreSQL 16 acceptance evidence only. It does not establish effective grants, role memberships, ownership or credential scope in any live/shared database. No live database, production/staging environment, real user data, paid resource or deployment was accessed or changed.


## Owner-approved narrowing of runtime audit access — 2026-12-29

**Owner decision: APPROVED — option 2.** Remove direct runtime `SELECT` on `key_audit_event_runtime_projection`; retain only fixed-purpose database functions with bounded outputs for the two mounted CRM consumers.

- `key_crm_interaction_replay_audit_counts(actor_id, request_id, interaction_id, task_id)` returns only the two integer audit-presence counts required to validate an interaction/task idempotent replay. It does not return event rows or JSON state and constrains all four identifiers in the query.
- `key_crm_lead_activity_events(manager_id, lead_id, limit)` requires an active manager and an existing lead, enforces a 1–100 result limit, and returns only the manager UI projection: event ID/type, interaction channel/direction/outcome, scalar task status, timestamp and actor display name. It does not return entity IDs, actor IDs, `after_state`, arbitrary JSON, notes or contact data.
- Both routines are `SECURITY DEFINER`, owned by the migration role in the disposable acceptance harness, use a fixed `pg_catalog, public, pg_temp` search path, and revoke default `PUBLIC` execution. Runtime receives only explicit `EXECUTE` on these two signatures. Runtime receives no `SELECT` on the broad audit view; raw audit JSON remains unavailable.
- Dormant consumers (`timeline-scope`, workflow/outbox, notification and lead-details command modules) are not wired into the first-slice runtime and receive no function or view access. Do not grant them access as part of this change.
- **Caller-identity limitation:** the function checks that the supplied manager ID belongs to an active manager, but the shared runtime database role cannot cryptographically bind that parameter to the authenticated HTTP session. A holder of runtime DB credentials could request the bounded UI projection for a known lead ID by supplying an active manager ID. HTTP session/action authorization remains the application boundary; this migration reduces the database-readable payload but does not create per-user database identities. Eliminating that residual would require a separately designed per-user DB role or signed principal-context mechanism.
- **Verified in PR #463, merged as `cc008c204a06f3e573c6f32bb533334a2fd635a4`:** exact-head disposable PostgreSQL 16 acceptance passed on Node 22.23.4/24/26, including positive replay counts, wrong actor/manager behavior, invalid activity limits, manager activity output allowlist, migration ownership/search path/EXECUTE ACL, explicit revocation of a pre-existing runtime view grant, direct view/raw JSON denial, migration rollback and full runtime-role least privilege. Focused HTTP/unit contracts passed. The broad Event Core unit suite retained 74 pinned baseline failures with zero new identities and five cleared; it is not reported as fully green. These results do not establish effective grants in any live/shared environment.

Implementation is tracked in the active Release Control under “MVP-06 — scoped audit database access”. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

# KEY OS — CRM permission and sales-workflow integration contract

**Status:** STATIC AUDIT / ARCHITECTURE DRAFT / OWNER REVIEW REQUIRED / INTERNAL_ONLY.  
**Date:** 2026-12-13.  
**Repository:** `nivsuvorov-wq/Agency`.  
**Source baseline:** active continuation branch `feature/key-os-phase2-won-milestone-ui`. PR #151 and PR #152 are historical stacked development checkpoints; their snapshots must not be substituted for the current branch. The current branch HEAD was not pinned in this document.  
**Purpose:** preserve the current route, action-permission and record-scope findings before any write-route expansion. This document changes no runtime permission and authorizes no code, schema, migration, test, CI or deployment action.

## 1. Executive conclusion

KEY OS already has substantial Event Core implementations for the agency sales path. The current critical gaps are primarily integration and authorization-contract gaps, not a reason to create new CRM domains.

The architecture has four independent gates:

1. **Trusted principal:** active employee and role derived from server-owned authentication/session state.
2. **Named action capability:** the role may attempt this class of operation.
3. **Record and field scope:** the principal may access this exact lead, task, showing, deal, attachment or catalogue record.
4. **Transport boundary:** Local Admin BFF explicitly permits the exact HTTP method/path and mutation integrity checks pass.

All applicable gates must pass. A UI control, a BFF route, a role check or a repository function alone is not sufficient proof of an authorized end-to-end capability.

**Critical correction to earlier branch-specific summaries:** the active branch already includes BFF routes for attendance, showing feedback, deal lifecycle and developer document-register operations. Do not repeat the older claim that all of these are missing. Conversely, buyer-matching writes, shortlist writes, catalogue writes, booking creation, attachment review and attachment deletion still have BFF gaps in the current static snapshot.

## 2. Non-negotiable authorization invariants

- Event Core remains the only CRM domain/API/persistence owner. Local Admin is the authenticated client/BFF, not a second business-rule or write owner.
- Role capability and resource scope remain separate. A manager role does not automatically grant all CRM data access.
- The owner-approved manager capability `lead.read.agency` means agency-wide **lead** visibility, including unassigned leads. It does not imply contact-detail access, general task access, private interaction history, lead timeline, showing feedback, unrestricted export or attachment access.
- Agent lead access remains limited to leads currently assigned to that agent.
- Task visibility remains the approved `task assignee OR current responsible agent of the linked lead` rule. Visibility does not imply mutation or unrestricted linked-record access. Manager-wide task access is not granted by manager lead visibility.
- Contact access follows the separately approved shared-contact rule: an agent can read the shared contact when at least one linked lead is assigned to that agent; this does not expose other agents' leads or histories.
- Admin and operations remain denied from routine CRM access unless a separate capability and resource scope are explicitly approved.
- Missing, unknown or ambiguous policy fails closed.
- The browser never supplies authoritative actor ID, role, owner, assignee or permission.
- Sensitive writes retain request-integrity protection, transaction-level scope validation, idempotency where defined, optimistic concurrency where defined, and append-only audit.
- Do not widen BFF allowlists to compensate for a missing Event Core permission contract. Do not move business authorization into BFF.

## 3. Source-level authorization model

### 3.1 Trusted principal and named actions

Source: `apps/event-core/server/src/authz.mjs`.

The first-slice policy explicitly includes:
- lead read assigned / agency;
- manager lead create, create-from-existing-contact, details update, assign and reassign;
- agent interaction + follow-up;
- calendar create/update/complete/cancel and manager assignment;
- attendance record for agent/manager and attendance correction for manager;
- agent no-show recontact task;
- agent task complete/cancel;
- manager signed-contract confirmation;
- manager finance actions.

The policy does **not** currently enumerate named actions for Buyer Matching, shortlist mutation, catalogue mutation, attachment upload/review/delete or every document-register command. Several of those Event Core handlers instead combine request-integrity verification with repository role/resource checks.

This is a policy-consistency gap to resolve explicitly. It is not, by itself, evidence of an externally reachable authorization bypass: Event Core's actual network exposure and production topology are not established by this static audit.

### 3.2 Repository-level scope observed

| Domain | Source-level rule observed | Boundary / caveat |
|---|---|---|
| Leads | Agent: currently assigned lead; manager: agency-wide lead read | Manager lead read is not a blanket CRM read permission |
| Assignment | Manager command; active-agent recipient validation; expected versions, request idempotency and audit | Reassignment reason and task handoff rules remain part of the command contract |
| Buyer requirements / shortlist | Active agent or manager; SQL lead scope: agent's assigned lead, manager agency scope | Mutations exist in Event Core; BFF does not currently pass the write methods |
| Catalogue | Agent/manager reads; manager-only create/update/archive commands | BFF currently exposes reads only |
| Calendar / attendance | Agent scope tied to lead/event participation and responsible agent; manager has agency-level calendar authority; correction is manager-only with reason | Correction is blocked after downstream interactions, active event tasks or property feedback exist |
| Property feedback | Responsible agent only; showing must be completed, held and past its end time; property must be linked to the event | Feedback history is versioned; correction requires a reason. Manager read is not implemented |
| Lead timeline | Agent-only repository; SQL filters to the agent's currently assigned lead | Manager timeline read is not implemented and is not implied by `lead.read.agency` |
| Booking creation | Manager-only; booking agent must equal the lead's current responsible agent | Booking is recorded after developer confirmation; KEY OS does not reserve inventory on the developer's behalf |
| Deal lifecycle | Agent: deal whose lead is currently assigned to them; manager: agency deals | `contract_signed` requires manager action authorization and `signedAt`; evidence attachment is optional if supplied |
| Attachments | Parent scope: manager or assigned agent for read; write path requires manager; review is manager-only | Current UI intent to offer agent uploads conflicts with repository manager-only write gate |
| Tasks | Existing approved assignee/lead-owner visibility predicate | Does not grant manager-wide task access or generic task editing |

### 3.3 Showing integrity rules to preserve

- The calendar event is the canonical showing record; do not create a second showing registry.
- Event completion and attendance are separate facts. `completed` does not mean `held`.
- Attendance values are `held`, `buyer_no_show`, `other_not_held`.
- Manager attendance correction requires a reason and is rejected after dependent interaction, active event task or property feedback has been recorded.
- Buyer-no-show recontact is an event-linked task in the existing task aggregate, owned by the event-time responsible agent. Do not create a fake interaction or a second task system.
- Property feedback is recorded per shown property, with version history and correction reason.
- Existing appointment-date analytics and lead-received cohort analytics have different denominators; do not merge them into one funnel.

## 4. Current Event Core → BFF route coverage

The following is a static comparison of `crm-http.mjs` and `event-core-auth-proxy.mjs` on the active branch. “BFF missing” means the Local Admin proxy allowlist does not currently forward that method/path. It does not mean the Event Core repository is absent.

| Capability | Event Core source | BFF allowlist | Status |
|---|---|---|---|
| Lead create/read/details/assignment/timeline | Present | Main GET/POST/PATCH paths present | Partial; timeline repository is agent-only |
| Buyer requirement read | GET present | GET present | Available at source level |
| Buyer requirement save | PUT present with mutation integrity + repository scope | PUT absent | **BFF write gap** |
| Buyer matching suggestions | GET present | GET present | Available at source level |
| Shortlist add/update | POST/PATCH present with mutation integrity + repository scope | POST/PATCH absent | **BFF write gap** |
| Catalogue read | GET present | GET present | Available at source level |
| Catalogue create/update | POST/PATCH present; manager role enforced in handler/repository | POST/PATCH absent | **BFF write gap** |
| Calendar create/update/respond | POST/PATCH/response present | Present | Source-level route coverage |
| Attendance record/correct | POST present; named actions and repository checks | POST present | Source-level route coverage |
| Property feedback read/write | GET/POST present; agent-only responsible-agent scope | GET/POST present | Source-level route coverage; manager read absent by design/current policy |
| No-show recontact task | POST present | POST present | Source-level route coverage |
| Booking creation | `POST /api/crm/leads/:leadId/deals` present; manager-only; booking agent must be current lead owner | POST path absent | **BFF write gap** |
| Deal lifecycle read/write | GET/POST present | GET/POST present | Source-level route coverage |
| Deal document register | Items GET/POST, transitions POST and attachment-link POST present | Present | Source-level route coverage |
| Attachment list/upload intent/complete/download | GET/POST routes present | Present | Repository write currently manager-only; agent upload UI is inconsistent |
| Attachment review | Manager-only POST present | POST absent | **BFF gap** |
| Attachment delete | Manager-only delete command present, retention guards for signed-contract and commission evidence | DELETE absent | **BFF gap** |
| Saved views | Event Core CRUD/default commands exist | Current BFF exposes GET only | **BFF write gap** |
| Task status | PATCH status present | PATCH status present | Source-level route coverage |

Route coverage is not end-to-end acceptance. The active branch's UI payloads, CSRF/Origin behavior, permissions, refresh behavior and database constraints still require acceptance after the owner-authorized test window.

## 5. Decisions already approved versus decisions still open

### 5.1 Preserve existing approved rules

- Single agency / single legal entity; no multi-tenant SaaS scope.
- Event Core is canonical CRM backend and persistence owner.
- Agent reads currently assigned leads; manager reads agency leads, including unassigned leads.
- Manager manually assigns/reassigns leads; target must be an active agent.
- Task visibility is assignee OR current linked-lead owner; manager task access is separate.
- Agent interaction + follow-up is an atomic command on an assigned lead; the follow-up task is assigned to the actor.
- Task completion/cancellation is limited to the current task assignee and the approved open → terminal transition.
- Manager confirms developer-reported contract signing as the commercial `won` milestone; a retained contract attachment is optional, not a legal review prerequisite.
- Developer legal team owns legal document preparation and registration; KEY OS records agency-side handoff and progress.

### 5.2 Owner decisions required before expanding permissions

1. **Manager timeline:** whether managers may read the agency-wide lead timeline, which event types/notes are visible, and whether private interaction notes need field-level restriction. Do not infer this from agency-wide lead read.
2. **Manager showing feedback:** whether managers may read property feedback across the agency. If approved, keep correction/write rights separate; current feedback repository is agent-only.
3. **Buyer Matching and catalogue action policy:** either add explicit named actions and role mappings or formally document role+scope enforcement as the approved equivalent. Do not add BFF writes until this is settled.
4. **Attachment upload:** decide whether agents may upload to their own lead/deal records. Current repository write path is manager-only even though the UI/route surface suggests agent upload. Any agent grant must be scoped to the parent record, limited to allowed file classes and audited.
5. **Attachment review/delete:** decide if manager-only review/delete is the intended policy, define who can delete non-evidence files, and preserve retention guards for signed-contract and commission evidence.
6. **Saved-view writes:** preserve personal ownership and manager-only shared/team defaults; align the BFF methods with the existing repository rules rather than inventing new policy.

These are decision items, not implicit approvals. The draft matrix `KEY_OS_ROLE_PERMISSION_RECORD_SCOPE_MATRIX_DRAFT_v0.1.md` and the owner-approved first-slice addendum remain authoritative for previously decided capabilities.

## 6. Ordered implementation backlog

No code change is authorized by this document. Once the relevant policy decisions and test window are approved, work in this order:

### WP-AUTH-CRM-01 — lock the route/action/scope matrix
- For every UI mutation, record exact UI call, BFF path+method, Event Core handler, named action, repository scope, payload validation, request-integrity check, idempotency/version rule and audit event.
- Mark each operation as: already wired, BFF gap, action-policy gap, repository-scope gap, UI mismatch or policy decision required.
- Add positive and negative test cases before changing allowlists.

**Exit:** no unexplained write path and no route opened solely because a UI control exists.

### WP-CRM-02 — restore the complete buyer-to-property journey
- Buyer requirement save (PUT).
- Shortlist add/update (POST/PATCH).
- Catalogue create/update (POST/PATCH), manager-only.
- Booking create (POST on lead), manager-only and tied to the current lead owner.
- Keep existing canonical buyer requirement, shortlist, catalogue, property and deal records. No duplicate entities.

**Exit:** an authorized agent can maintain requirements and shortlist for their own lead; manager can maintain catalogue and record developer-confirmed booking for the responsible agent; all operations have audit, idempotency/concurrency and negative scope tests.

### WP-CRM-03 — reconcile attachment permissions and transport
- Resolve agent-vs-manager upload policy.
- Add BFF review/delete methods only after approval.
- Keep content validation, malware scan, private storage, clean-state gate, scoped download and retention protections.
- Never expose quarantined content or allow deleting evidence required by a signed deal or commission basis.

**Exit:** UI, BFF, Event Core and repository enforce one consistent upload/review/delete contract.

### WP-CRM-04 — management visibility without permission creep
- Decide manager timeline and feedback read scope explicitly.
- If approved, implement read-only agency scope first; keep correction/write permissions separate.
- Do not grant contact details, tasks, private notes, exports or arbitrary record mutation by implication.

**Exit:** manager dashboard and record pages show only explicitly approved information, with no cross-agent data leakage.

### WP-CRM-05 — end-to-end acceptance
- Agent: own lead → qualification/requirements → suggestions/shortlist → showing → attendance/feedback → follow-up.
- Manager: agency lead queue → assign/reassign → catalogue management → developer-confirmed booking → lifecycle/handoff → signed-contract `won`.
- Verify idempotent retry, stale version conflict, forbidden cross-agent access, partial UI save failure and audit continuity.
- Only after owner approval: unit tests, PostgreSQL acceptance and browser/runtime tests on the exact active commit.

## 7. Explicit non-goals and architecture guardrails

- No second CRM, buyer-order entity, showing registry, task store, calendar, interaction history, attachment store or finance ledger.
- No universal workflow engine expansion as a substitute for missing direct commands.
- No manager blanket access based only on the role name.
- No generic task create endpoint where the canonical task model requires an interaction or event link.
- No booking or property reservation without developer confirmation; KEY OS records the confirmed fact.
- No legal case-management system, legal approval platform, e-signature or AI/OCR review in this work package.
- No finance scope expansion here; Finance remains a separate manager-permissioned domain.
- No runtime, database, migration, Actions/CI, tests, browser or deployment until the separately documented owner authorization window.

## 8. Evidence and limitations

Static source paths reviewed on the active branch:

- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/authz.mjs`
- `.../crm-http.mjs`
- `.../first-slice-crm-runtime.mjs`
- `.../lead-assignment-repository.mjs`
- `.../buyer-matching-repository.mjs`
- `.../real-estate-catalog-repository.mjs`
- `.../crm-calendar-event-repository.mjs`
- `.../crm-showing-feedback-repository.mjs`
- `.../timeline-scope-repository.mjs`
- `.../deal-repository.mjs`
- `.../deal-lifecycle-repository.mjs`
- `.../crm-attachment-repository.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/src/event-core-auth-proxy.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/public/app.js`

This is a source-level static audit. It does not establish that the CRM runtime is currently mounted, that migrations are applied, that private storage/scanner services are provisioned, that the BFF is reachable in production, or that browser/API/database behavior passes. No tests, Actions/CI, migrations, runtime, browser, database or deployment were executed for this document.

**Release status remains:** `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 9. WP-CRM-02 deep audit — Buyer Matching

**Status:** source present / UI writes intentionally gated / BFF write routes missing / policy and command-integrity decisions required.

### 9.1 Canonical model and user journey

- One `key_buyer_requirements` profile belongs to one existing lead; it is not a second buyer/client entity.
- `key_buyer_shortlist_items` reference canonical `key_properties` IDs. The unique constraint is one row per requirement/property pair; removal is a status, not a hard delete.
- Requirement fields: property type and explicit-confirmation flag, city, text districts, budget range, rooms range, area range, payment methods, mortgage preference, desired move-in date, criterion importance, status and notes.
- Requirement statuses: `active`, `paused`, `closed`.
- Shortlist statuses: `proposed`, `presented`, `interested`, `rejected`, `removed`.
- UI separates buyer-stated criteria from verified facts. Budget is a search range, not proof of affordability or a rejection threshold. Notes explicitly discourage storing passport, bank-account, bank-document or excessive debt information.
- The existing calendar showing and per-property feedback remain the evidence sources for whether an object was actually presented and how the buyer reacted.

### 9.2 Current UI behavior

Source: `apps/local-admin/public/app.js`.

- The Buyer Matching tab loads the requirement/shortlist and a bounded suggestions list.
- The form prepares `PUT /api/crm/leads/:leadId/buyer-matching`, `POST /api/crm/leads/:leadId/shortlist` and `PATCH /api/crm/leads/:leadId/shortlist/:itemId` payloads.
- Each submit currently generates a new random `requestId`.
- These controls are deliberately disabled by `CRM_UNAPPROVED_WRITE_GATES`. The form controls receive disabled/ARIA state and an explanatory message; capture-phase submit/click handlers also stop the interaction. This is an intentional product/security gate, not a broken button.
- Do not remove the gate as part of BFF wiring alone.

### 9.3 Current Event Core command behavior

Source: `buyer-matching-repository.mjs`, `crm-http.mjs`, migrations `024_buyer_matching.sql` and `062_buyer_matching_v2_requirement_metadata.sql`.

**Scope**
- Repository accepts active `agent` and `manager` principals.
- SQL locks the lead and permits an agent only when `responsible_user_id = principal.userId`.
- The current manager branch permits Buyer Matching reads and writes for any agency lead.
- That manager-wide Buyer Matching scope is broader than the separately owner-approved `lead.read.agency` capability. Manager lead visibility must not silently imply buyer-requirement/shortlist read or write. Explicitly decide manager Buyer Matching scope before enabling it.
- Buyer Matching routes enforce mutation-request integrity for writes and repository scope, but do not currently invoke a dedicated named action in `KEY_OS_FIRST_SLICE_ACTION_POLICY`.

**Requirement save**
- Event Core supports GET and PUT.
- Validation allowlists fields, bounds text and arrays, validates numeric ranges, status, importance values and date format.
- Save locks the lead and requirement row, then inserts or updates the single profile and appends an audit event.
- `requestId` is copied into audit metadata; it is not used as a command-idempotency key or replay record.
- No `expectedVersion` / optimistic-concurrency check exists in this command. Concurrent edits serialize under row lock, but last writer may overwrite a newer form state.
- Migration 024 defines timestamps but no version column; migration 062 adds explicit property-type confirmation and criterion-importance metadata.

**Shortlist add**
- Event Core supports POST.
- The requirement must exist and be active; the selected property must currently be available.
- The unique requirement/property key prevents duplicate rows. Repeating an add for an already active item returns the existing item; adding a previously removed item reactivates that row.
- This is state-level duplicate prevention, not full request-idempotency: a repeated request ID with a different payload is not detected as key reuse.

**Shortlist update**
- Event Core supports PATCH.
- Updating to `presented` requires a completed, held showing linked to the exact lead and property.
- Updating to `interested` requires the property to remain available, its project to be active/completed and its developer to be active.
- `presented` and `interested` require an active buyer requirement.
- Other status changes are accepted from the current status; no explicit transition graph is enforced.
- The row is locked, but there is no `expectedVersion` check. `requestId` is audit metadata only; replay/conflicting-payload detection is absent.

### 9.4 Matching v2 semantics and limitations

- The bounded suggestion query considers currently available properties under active/completed projects and active developers, excludes items already in the active shortlist and caps the requested result count at 50.
- Searchable/evaluated inventory attributes are city, budget, rooms and area.
- Districts are text-only and reported as unknown/unverified; property type (unless explicitly confirmed), payment methods, mortgage preference and desired move-in date are not yet comparable against canonical inventory attributes.
- The UI explains required vs preferred vs informational criteria, match/mismatch/unknown/unsupported, coverage and data-confidence. Preference score is not purchase probability, affordability, mortgage approval or a predicted conversion rate.
- Completeness/coverage does not prove inventory freshness. The current model does not expose a reliable last-verified timestamp for every catalogue fact.
- SQL owns canonical ordering before the top-N limit; do not reorder the returned page in the browser.
- Keep this deterministic, explainable matching model. Do not introduce ML ranking or financial eligibility scoring in this integration task.

### 9.5 Buyer Matching decisions and implementation gaps

Before writes are enabled, decide:
1. Whether managers may read and edit requirements/shortlists across all agency leads, or whether manager access is read-only / separately permissioned.
2. The named actions for requirement read/write and shortlist add/update, or an explicitly approved role+scope contract equivalent to the named-action layer.
3. Whether requirement save and shortlist update require `expectedVersion` and stale-write conflict behavior.
4. The command idempotency contract: stable request ID across retries, payload-hash comparison, and exact replay result. A new random ID per retry is not enough.
5. The allowed shortlist transition graph, including whether `removed` can be reactivated only through add, whether rejected can be reopened, and whether `interested` must be revalidated when the item is already interested.
6. Whether inventory freshness is a release requirement and which source/verification timestamp is authoritative.

Then:
- Add BFF `PUT` for buyer requirement save and `POST/PATCH` for shortlist only after the above decisions.
- Keep the existing UI gate until the BFF, Event Core action policy, repository semantics and negative scope tests agree.
- Add tests for cross-agent lead access, manager scope, inactive principals, malformed fields/ranges, duplicate add, removed-item reactivation, stale versions, idempotency replay/key reuse, presented-without-held-showing, interested-after-inventory-change and every approved transition.
- Verify partial UI failures do not show a false all-saved state; if multiple writes are introduced later, each item must expose its own save result.

**Do not create:** another buyer record, shortlist table, property inventory, matching engine or separate showing-feedback store.


## 10. WP-CRM-02 / WP-CRM-03 deep audit — Catalogue and confirmed booking

### 10.1 Catalogue: current source contract

Sources: `real-estate-catalog-repository.mjs`, `crm-http.mjs`, migration `023_real_estate_catalog.sql`, Local Admin `app.js`.

- Canonical hierarchy is developer → project → property. Existing deals retain display snapshots while canonical nullable project/property references are stored separately.
- Agent and manager can read catalogue records. Repository create/update is manager-only.
- Event Core supports catalogue POST and PATCH, validates field allowlists and references, writes audit events, and writes property history for creation and price/status/details changes.
- Local Admin has create/edit forms, but `CRM_UNAPPROVED_WRITE_GATES` intentionally disables them pending approval of catalogue permissions.
- BFF currently allows catalogue GET only. POST/PATCH are missing.
- Event Core catalogue handlers check manager role and mutation-request integrity, then repository manager scope. They do not invoke a dedicated named catalogue action in the first-slice action policy.
- UI sends a fresh random `requestId`; repository stores it in audit metadata only. It is not command idempotency. Create retries are not replayed as the same result; update has no `expectedVersion` and row locking alone does not prevent stale-form last-write-wins behavior.
- Updates accept allowed statuses but do not enforce a status transition graph.

### 10.2 Catalogue status authority — unresolved consistency boundary

The property status enum includes `available`, `reserved`, `sold` and `off_market`. The catalogue PATCH command can change status directly.

The confirmed-booking command deliberately does **not** lock, reserve or change the property status. It resolves canonical property/project identity only; availability remains owned by the developer and is informational in KEY OS. The deal lifecycle also explicitly does not mutate property status/history.

Therefore:
- Do not claim that booking automatically changes catalogue availability.
- Do not introduce a property-status write from the deal lifecycle as a shortcut.
- Before enabling catalogue status edits, decide how a manager records developer-sourced availability updates, including source/evidence and last-verified time. Current catalogue schema/history records actor and before/after state but no structured provider/source or verification timestamp.
- Decide whether manual manager changes to `reserved`/`sold` are permitted and what authoritative developer confirmation they require.
- Keep publication/channel status separate from inventory availability.

### 10.3 Booking creation: existing Event Core contract

Sources: `deal-repository.mjs`, `crm-http.mjs`, `first-slice-crm-runtime.mjs`, `authz.mjs`, migration `011_crm_deals.sql`, migration `025_canonical_booking_inventory.sql`.

- The UI builds `POST /api/crm/leads/:leadId/deals` from the selected lead and canonical property picker. It keeps a stable idempotency key on the form across a retry and clears it only after success.
- Event Core handler accepts manager principals only and checks mutation-request integrity. Actor ID is derived from the trusted principal, not the body.
- Runtime-injected `authorizeCreateDeal` additionally requires the booking agent to equal the lead's current responsible agent. The repository independently verifies the actor is active and the booking agent is an active agent.
- Repository locks the lead, serializes the idempotency key, returns the original deal for an identical replay, and rejects key reuse with a changed payload.
- Contact identity is derived from the locked lead; the caller cannot supply a different contact.
- If a canonical property ID is supplied, the repository verifies that the property exists and derives project/property display snapshots. It deliberately does not require the cached property status to be available, lock inventory or update inventory status; the developer remains the reservation authority.
- Migration 011 adds a database trigger that writes the `deal.booked` audit event in the same transaction. The deal row is immutable after creation.
- Migration 025 adds canonical project/property foreign keys, including a composite constraint ensuring the property belongs to the selected project.
- `deal.create` / `deal.booking.record` is not present in the current named-action policy. The UI explicitly gates booking creation until the named action and route acceptance are approved.
- BFF currently has no `POST /api/crm/leads/:leadId/deals` allowlist entry. The UI remains gated and the route cannot be reached through the current proxy contract.

### 10.4 Booking and lifecycle boundaries

- Booking is a developer-confirmed fact recorded by a manager; it is not an internal KEY OS reservation command.
- The immutable booking row and append-only deal lifecycle are separate: booking identity is stable; progress is represented by lifecycle events.
- Lifecycle writes are idempotent, sequence-checked and serialized. Agent writes require current lead ownership; booking-agent read access alone is not write access. Managers have agency deal scope.
- `contract_signed` requires manager authorization through the named `deal.contract.confirm_signed` action and a valid `signedAt`; a clean retained attachment is optional if supplied.
- Developer legal teams own legal preparation and registration. KEY OS records requested/received/handoff and developer-reported milestones; it is not a legal review or registration platform.
- Lifecycle changes do not update property status. Do not merge the booking, `won`, registration and completion milestones.

### 10.5 Required decisions and implementation sequence

Before opening catalogue writes:
1. Approve manager catalogue create/update permissions, including explicit named actions or a documented equivalent role+scope contract.
2. Decide source/evidence and verification-time requirements for inventory status and price updates.
3. Decide whether status changes need an explicit transition graph and whether `reserved`/`sold` can be edited directly.
4. Add request idempotency and stale-write/version behavior for create/update where retries or concurrent edits can create duplicate or lost history.
5. Add BFF POST/PATCH only after the Event Core policy and repository contract are aligned; keep UI gates until then.

Before opening booking creation:
1. Approve a dedicated manager booking-record action (or explicitly approve the existing manager role + injected domain policy as the complete action contract).
2. Preserve active-agent/current-lead-owner validation, trusted actor derivation, immutable booking record, exact idempotency replay and DB-trigger audit.
3. Add the BFF POST route only after policy approval and exact UI payload validation.
4. Keep inventory status outside booking/lifecycle writes; record only the developer-confirmed booking fact.
5. Test duplicate retry, changed-payload key reuse, inactive booking agent, stale lead owner, mismatched property/project, two leads referring to the same property and audit atomicity.

The UI gates for catalogue create/update and booking create remain in place until the complete contracts are approved and accepted.


## 11. WP-CRM-03 deep audit — attachment permissions and transport

### 11.1 Current repository scope

Source: `crm-attachment-repository.mjs`.

- Read access is checked against the parent record, not merely attachment ID.
- Agents can read attachments linked to a lead they currently own; contact access requires at least one linked lead currently owned by the agent; deal access allows current lead owner or immutable booking agent for reads; property access is derived from an owned deal or a relevant showing relationship.
- Managers can read attachments for agency parent records within the repository's manager scope.
- `authorizeParent(..., write=true)` currently denies non-manager writes. This applies to upload-intent creation and deletion, including attachments on a lead/deal an agent otherwise may read.
- Review queue and review decisions are manager-only. Rejection and “changes requested” require a non-empty note.
- Delete is manager-only through the parent write check, is blocked while scanning, and is blocked for attachments referenced as signed-contract or commission-basis evidence. Metadata tombstone/audit is committed before object deletion; failed storage cleanup is reported as pending.
- Download requires the attachment to be in the clean `available` state and repeats parent-scope authorization.

### 11.2 Named-action and BFF gaps

Event Core HTTP requires named actions for:
- `attachment.upload`;
- `attachment.upload.complete`;
- `attachment.review`;
- `attachment.delete`.

These actions are **not currently present** in `KEY_OS_FIRST_SLICE_ACTION_POLICY`. The named-action helper therefore fails closed. Repository manager checks are an additional restriction, not a substitute for the missing capability policy.

The current BFF allowlist:
- permits attachment list, upload-intent, completion, download and review-queue read methods;
- does **not** permit review POST or attachment DELETE;
- does not make an upload operational merely because upload-intent/complete are present: Event Core's named-action check still denies the operation until approved policy exists.

The UI contains deal-page upload controls and manager review controls, but `CRM_UNAPPROVED_WRITE_GATES` disables upload and review interactions. The visible agent upload affordance is inconsistent with the repository's manager-only write scope. Do not remove the gate until the intended agent/manager policy is decided and the full path agrees.

### 11.3 Required decisions

1. Decide whether agents may upload files to their own lead/deal records, or whether all uploads remain manager-only.
2. If agent upload is approved, scope it to the same parent-record rules as reads; do not grant upload through contact/property linkage broader than the intended lead/deal scope.
3. Define allowed file classes, purpose, retention and whether property-level attachments are needed in V1.
4. Approve explicit role mappings for upload, upload completion, review and delete as separate actions. Do not treat “manager” as a single blanket document permission.
5. Keep review optional and operational; it is not legal approval and does not gate `contract_signed`.
6. Add BFF review POST and DELETE only after the Event Core named actions and repository rules are approved.
7. Preserve private storage, content validation, malware scanning, clean-state availability, scoped downloads and evidence-retention guards. Production storage/scanner provisioning and end-to-end acceptance remain separate release gates.

**Exit condition:** agent/manager UI, BFF allowlist, named actions, parent scope, repository write checks, audit, retention and storage/scanner lifecycle all express the same approved contract. Until then, attachment write/review remains gated and INTERNAL_ONLY.


## 12. Manager data-projection audit — high-priority policy mismatches

This section reconciles the owner-approved D-05/D-07/D-08 policy with the current source projection. These are not new grants. They are discrepancies to resolve before release.

### 12.1 Manager lead list/detail returns contact PII

Owner-approved rule: `lead.read.agency` grants manager visibility of all agency leads, including unassigned leads, but does **not** grant linked contact-detail access. Contact detail remains a separate permission. The approved manager contact search for creating a lead is a narrow `lead.create_from_existing_contact` use case, not a general contact read grant.

Current source discrepancy:
- `lead-scope-repository.mjs` builds the shared lead-list projection with `contact_name`, `contact_phone` and `contact_email` for both roles.
- `getLeadForManager` also returns contact name, phone and email.
- The manager lead list route is authorized by `lead.read.agency`; the projection is not reduced to the approved field scope.
- The separate manager contact search route is gated by `lead.create_from_existing_contact` and is a distinct, narrowly scoped path.

**Classification:** manager lead record-scope is correct, but manager field projection exceeds the owner-approved contact scope. Phone/email exposure is a policy mismatch; whether contact name is allowed as a minimal lead label needs an explicit field-level decision.

**Required action:** keep this as a release-blocking field-projection gap. Before release, make manager lead list/detail return only the approved lead fields and explicitly approved contact label fields. Do not solve it by adding general manager contact permission. Preserve the narrow contact search exception only for the approved lead-creation purpose.

### 12.2 Manager operations overview exposes a broad task queue

Owner-approved D-07 rule: a task is visible to its assignee or the current responsible agent of its linked lead. Manager has only a narrow handoff capability to inspect and choose recipients for open tasks linked to the specific lead being reassigned. This does not grant manager-wide task list/detail access.

Current source discrepancy:
- `crm-operations-repository.mjs` validates only that the principal is an active manager.
- It returns aggregate team workload, but also returns individual open tasks due/overdue within the next 24 hours.
- The detailed task projection includes task ID, title, description, status, priority, due/created timestamps, assignee identity/name, lead ID/status and contact name.
- `GET /api/crm/operations/overview` in `crm-http.mjs` checks the repository and calls `getManagerOverview`, but does not check a named action.
- The Local Admin BFF explicitly permits this GET route and the manager UI renders the task details as an operational queue.

**Classification:** aggregate workload signals are distinct from direct task read. The individual task list is a manager-wide task-read surface and exceeds the current D-07 permission. The manager-role check alone is not the approved handoff scope.

**Required action / owner decision:**
- Safe default: keep aggregate counts/workload only and remove task-level descriptions, contact labels and direct task identifiers from the manager overview until a specific capability is approved.
- Alternative, only if explicitly approved: define a narrowly scoped `operations.task_queue.read` capability with exact due-window, task-state, linked-lead, field projection and audit rules. This must not grant generic task detail, task mutation or access to unrelated lead/contact history.
- Keep the existing per-lead handoff preview as a separate capability; do not reuse it as general queue permission.

### 12.3 Operations signal accuracy

The current `untouched_48h_leads` query counts leads older than 48 elapsed hours when no outbound interaction exists for that lead, but does not require the interaction timestamp to be on/after that lead's `received_at`. It also uses elapsed wall-clock hours rather than the organization's working calendar/SLA.

Required correction before using this as an operational SLA signal:
- scope outbound interaction evidence to `occurred_at >= lead.received_at`;
- calculate elapsed time against an approved working-hours calendar and configurable first-response SLA;
- distinguish “no outbound event after lead receipt” from “no response within SLA”;
- avoid presenting the metric as agent quality or performance until its denominator and business calendar are approved.

### 12.4 Confirmed manager visibility boundaries

| Data surface | Manager access in approved policy | Current source observation |
|---|---|---|
| Agency lead list/detail | Yes, including unassigned leads; field allowlist still applies | Current projection includes contact name, phone and email; phone/email exceed approved scope |
| Contact direct detail | No by default | Direct contact detail route is agent-only through assigned lead |
| Contact search for new lead creation | Narrow action-specific exception | Manager-only search with `lead.create_from_existing_contact` |
| Task list/detail | No general manager access | Task repository is agent-only; operations overview separately leaks a broad task queue |
| Task handoff preview | Only open tasks linked to the lead being reassigned | Keep scoped to the atomic manager reassignment workflow |
| Lead timeline / interaction notes | No general manager access | Timeline repository is agent-only |
| Showing feedback | No manager read grant currently approved | Feedback repository is responsible-agent-only |
| Calendar / attendance | Existing manager calendar and attendance actions, with repository scope | Attendance correction manager-only and reasoned; does not grant feedback/timeline access |
| Aggregate team workload | Manager operational overview is present in UI/source | Aggregate view is manager-only; task-level detail within it needs a separate policy decision |

Do not widen any of these surfaces based on the manager role alone. Any approved change must be reflected in the named action policy, SQL field projection, BFF route, UI and positive/negative acceptance matrix.


### 12.5 Priority override — security projection before new write routes

The findings in §§12.1–12.3 take precedence over enabling new Buyer Matching, catalogue, booking or attachment writes.

**WP-AUTH-CRM-00 — reconcile existing manager read projections first**
1. Remove contact phone/email from manager lead list/detail projections unless a distinct owner-approved field capability is granted. Decide explicitly whether a minimal contact display name is allowed.
2. Until an explicit task-queue permission is approved, make the manager operations overview aggregate-only: workload counts and due/overdue totals without task IDs, titles, descriptions, contact labels or direct task details.
3. If the owner later approves a limited task queue, add a dedicated named action and exact row/field scope; do not grant general manager task read.
4. Add positive and negative API/SQL acceptance cases proving manager lead visibility does not expose contact PII, manager operations does not expose unapproved task fields, and agents cannot cross-read other agents' records.
5. Correct the 48-hour signal's interaction lower bound and define working-time SLA before relabeling it as a response-SLA measure.

**Exit:** current read surfaces comply with D-05/D-07/D-08 before any additional write permission is enabled.

After WP-AUTH-CRM-00 is accepted, proceed with WP-AUTH-CRM-01 (complete route/action/scope matrix), then Buyer Matching/catalogue/booking and attachment integration in the sequence above. This is a priority correction to §6, not an authorization to change code now.


**UI implementation surface for WP-AUTH-CRM-00 (static mapping):**
- `apps/local-admin/public/app.js` currently consumes `contact_phone` and `contact_email` in global lead search text, lead cards, phone/email table columns and the selected-lead detail panel. A server-side field projection correction must be paired with role-aware UI behavior; UI hiding alone is not a security control.
- The same file's manager operations panel renders the individual task queue using task title, contact name, assignee and due time. Remove/replace that detailed queue if the safe aggregate-only policy is retained.
- Keep the existing manager contact search used specifically by `lead.create_from_existing_contact`; do not turn it into a general contact browser.


## 13. WP-AUTH-CRM-00 — file-by-file implementation plan

**Status:** implementation plan only; source code remains unchanged.  
**Priority:** blocking prerequisite before enabling Buyer Matching, catalogue, booking or attachment writes.  
**Target:** reconcile the existing manager read projection with D-05/D-07 while preserving the approved agent experience and narrow manager handoff/contact-creation exceptions.

### 13.1 Scope and invariants

1. Manager lead visibility remains agency-wide, including unassigned leads. This is record visibility, not permission to read linked contact details.
2. Agent lead visibility remains limited to leads currently assigned to that agent.
3. Manager lead list/detail must not return contact phone or email. Until the owner explicitly approves contact_name as a minimal lead label, the safe implementation omits all contact fields from the manager lead projection.
4. Manager operations overview remains available as aggregate workload/signals only. It must not return individual task rows or fields that identify or describe a task, linked lead, contact or task assignee.
5. The manager contact-search exception remains available only through lead.create_from_existing_contact for the lead-creation flow. It is not a general contact lookup or a substitute for contact detail permission.
6. Manager task handoff remains limited to open tasks linked to the exact lead being reassigned. Do not reuse the handoff preview as a team-wide task queue.
7. UI behavior is adapted to the server projection, but server/repository enforcement is authoritative. Hiding fields in the browser is not a security control.
8. Do not add a new manager task-queue capability unless the owner explicitly approves a separate policy.

### 13.2 File-by-file change plan

| File | Planned change | Guardrail |
|---|---|---|
| apps/event-core/server/src/lead-scope-repository.mjs | Split manager and agent SELECT projections in the shared list-query builder. Agent list/detail retain their currently approved contact fields. Manager list/detail omit contact_phone and contact_email; default safe projection also omits contact_name and contact_id until field-level approval. | Keep role validation and row predicates unchanged: agent by responsible_user_id; manager agency-wide. |
| Same repository | Make manager query capabilities consistent with the approved projection: manager must not filter or sort by hidden contact name unless owner explicitly approves it as a label. Keep contact_name filter/sort available to agents if already part of their approved experience. | Do not allow hidden fields to remain queryable as a side channel. Review custom-field projection separately; preserve existing managerVisible checks. |
| apps/event-core/server/src/crm-http.mjs | Keep GET list/detail routes bound to lead.read.agency for managers and lead.read.assigned for agents. Confirm response serialization does not rehydrate contact fields from another repository. Keep contact-search route separately guarded by lead.create_from_existing_contact. | No broad contact permission and no role-based fallback that bypasses repository projection. |
| apps/local-admin/src/event-core-auth-proxy.mjs | No new route is required for this work package. Retain the existing explicit GET allowlist for lead list/detail and operations overview. Verify no proxy mapping injects or reconstructs contact data. | BFF allowlisting is transport permission only; it does not grant data scope. Do not widen the allowlist. |
| apps/event-core/server/src/crm-operations-repository.mjs | Remove the manager-wide individual task query. Return only the existing aggregate workload rows and aggregate signals. Target response shape: { generatedAt, workload, signals }; remove tasks. | Preserve aggregate counts only. Do not return task IDs, titles, descriptions, contact names, lead IDs/statuses, or per-task timestamps. |
| apps/event-core/server/src/crm-http.mjs | Keep GET /api/crm/operations/overview as a manager aggregate endpoint; verify non-manager rejection and that the response contains no task collection. | No generic task-read action and no new manager task-list permission. |
| apps/local-admin/public/app.js | Make lead search/rendering role-aware. Manager search must not include phone/email and must not rely on hidden contact fields. Remove manager phone/email columns and hide phone/email in the manager lead detail panel. Use a neutral fallback label where no approved contact label exists. Agent rendering retains its current contact experience. | Do not treat UI omission as the access control; it must match the server projection. |
| Same UI file | Replace the manager operations “Очередь внимания” task table with an aggregate-only explanation/summary. Render workload counts and aggregate overdue/due signals only; do not expect or render overview.tasks. | Do not synthesize task rows from other endpoints. Do not fetch manager task list/detail to repopulate the panel. |
| Acceptance tests for the affected repositories/routes/UI | Add positive and negative cases listed in §13.4. | Test design only in this plan; execution remains blocked by the repository working agreement until separately authorized. |

### 13.3 Projection and metric details

**Lead list/detail**
- Agent projection: preserve contact_name, contact_phone, contact_email as currently required by the assigned-agent workflow.
- Manager projection, safe default: no contact name, phone, email or contact ID. If the owner approves a minimal contact display name later, add only that field to the manager allowlist and document the reason; do not infer phone/email access from that approval.
- Review manager query filters/sorts as well as returned columns. A hidden contact field must not remain a manager filter/sort dimension unless the owner explicitly approves that capability.
- The manager's lead-creation contact search remains a distinct action-scoped exception and must not be used to enrich existing lead list/detail responses.

**Operations overview**
- Retain the existing aggregate workload dimensions: active agent label/identity and counts of assigned leads, open tasks, overdue tasks and tasks due in the next 24 hours.
- Retain aggregate signal counts for overdue tasks, tasks due in 24 hours and unassigned leads.
- Keep the current untouched_48h_leads signal out of SLA/performance interpretation until its evidence window and working-hours denominator are corrected. At minimum, outbound interactions must be constrained to occurred_at >= lead.received_at; elapsed wall-clock time must not be described as a working-hours SLA.
- Do not expose per-task records in the aggregate response. If the owner later approves a limited queue, that is a separate work package requiring a dedicated named action, exact task row/field scope, audit policy and negative acceptance cases.

### 13.4 Acceptance matrix

| Actor / request | Expected result | Must not happen |
|---|---|---|
| Manager GET agency lead list | All agency leads, including unassigned, with only approved lead fields | No contact phone/email; no contact ID; no unapproved contact-name field |
| Manager GET one agency lead | Same approved manager field projection as list | No contact phone/email or linked contact-detail expansion |
| Agent GET assigned lead list/detail | Only currently assigned leads; existing approved agent contact fields remain | No cross-agent lead access |
| Agent GET another agent's lead | Denied/not found according to the existing scoped route contract | No record or contact data leakage |
| Manager contact search during lead creation | Allowed only when lead.create_from_existing_contact authorizes the action | No general contact directory/detail access |
| Manager GET operations overview | Aggregate workload and aggregate signals only | No tasks array or individual task/lead/contact fields |
| Agent GET manager operations overview | Denied | No aggregate manager endpoint access |
| Manager handoff preview for a lead | Only open tasks linked to that exact lead, for the approved reassignment flow | No unrelated task queue or other lead's tasks |
| Manager lead filtering/sorting | Only fields approved for manager projection | No hidden contact-name filtering/sorting side channel unless separately approved |
| Manager UI | Lead list/detail and operations panel render without contact PII or individual task details | No browser-side fetch to another endpoint to reconstruct restricted data |

### 13.5 Owner decision required before implementation

**Contact display name:** current policy clearly excludes linked contact-detail access, and phone/email are not permitted through lead.read.agency. Whether a person's name may be shown as a minimal lead label is not established by the available approval. The safe implementation default is to omit it from manager list/detail and use a neutral label based on the lead's own interest/property fields. If the owner wants the name retained, record that as an explicit field-level exception before changing the projection.

No owner decision is needed to remove phone/email or to make the manager operations overview aggregate-only; those are corrections to the existing approved boundary.

### 13.6 Execution sequence and exit gate

1. Confirm this plan and the contact-name default/exception with the owner.
2. Implement repository-level field projection and manager filter/sort restrictions.
3. Update the manager UI to consume the restricted projection; preserve agent rendering.
4. Remove the individual task query and task response from the operations repository; update the manager panel to aggregate-only.
5. Add repository/HTTP/BFF/UI positive and negative acceptance coverage.
6. Separately, after authorization, run the approved validation suite and review the resulting evidence. Until then, do not claim the work package is implemented or accepted.

**WP-AUTH-CRM-00 exit:** manager lead list/detail and operations overview satisfy D-05/D-07 at the server boundary; agent access remains scoped; narrow contact-search and lead-specific handoff exceptions remain intact; acceptance evidence covers both allowed and denied cases. Only then proceed to WP-AUTH-CRM-01 route/action/scope matrix.

**Execution restriction:** this section is a plan only. No application source, tests, permissions, database schema, migrations, runtime, CI or deployment are changed or authorized by this document.


## 14. WP-AUTH-CRM-01 — CRM route / action / scope matrix (audit baseline)

**Status:** source-audited baseline and gap register; not an authorization change.  
**Source baseline:** active branch \`feature/key-os-phase2-won-milestone-ui\`, candidate \`KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25\`.  
**Audit layers:** Event Core HTTP handler → named-action policy → repository record/field/transition scope → Local Admin BFF route/method/query allowlist → UI gate. All five layers must agree before a capability is considered available.

### 14.1 Authorization model

| Layer | Question answered | What it does not grant |
|---|---|---|
| Trusted principal | Is the caller authenticated, active and represented by a server-resolved principal? | No business capability or record access by itself. |
| Named action | May this role attempt this business operation? | No access to every record or field of that type. |
| Record / field / transition scope | Which records, fields and state transitions are permitted for this actor? | No permission to call an unexposed HTTP route. |
| BFF allowlist | May this browser-facing application call this exact path, method and query shape? | No Event Core authorization and no data entitlement. |
| UI gate | Is the operation currently exposed in the user experience? | No security boundary; server must independently deny unauthorized requests. |

The current first-slice policy is a role allowlist, not a complete permission catalogue. Resource-scoped authorization calls are made separately by handlers and repositories. An action absent from the policy must be treated as denied unless another explicitly documented authorization mechanism is present.

### 14.2 Route family matrix

The table below is the consolidated route-family inventory. It records current source behavior at family level; repository-specific scope still needs to be checked for every operation and is not inferred from the role column alone.

| Domain / route family | Event Core methods found | Named action / role boundary found | Record scope / notable contract | BFF state |
|---|---|---|---|---|
| Identity: \`GET /api/crm/me\` | GET | Authenticated principal | Current principal profile | Allowlisted |
| Agent directory: \`GET /api/crm/agents\` | GET | Manager + \`lead.assign\` | Assignable active agents only | Allowlisted |
| Leads collection: \`GET /api/crm/leads\` | GET | \`lead.read.agency\` manager / \`lead.read.assigned\` agent | Manager agency-wide; agent currently assigned leads. Field projection is WP-AUTH-CRM-00 finding. | Allowlisted |
| Lead creation: \`POST /api/crm/leads\` | POST | Manager role + mutation integrity; action policy contains \`lead.create\` | Existing/new contact validation; manager create flow | Allowlisted; UI gate must be checked independently |
| Lead detail: \`GET /api/crm/leads/:id\` | GET | \`lead.read.agency\` / \`lead.read.assigned\` | Manager agency scope; agent assigned scope. Contact projection must comply with D-05. | Allowlisted |
| Lead details update: \`PATCH /api/crm/leads/:id/details\` | PATCH | Manager + \`lead.update.details\` + mutation integrity | Explicit allowlist of business detail fields; expectedVersion required | Allowlisted |
| Lead assignment: \`GET/POST /api/crm/leads/:id/assignment\` | GET, POST | \`lead.assign\` / \`lead.reassign\` manager actions | Assignment preview and reassignment must remain tied to target lead; handoff is not a general task-list grant | Allowlisted |
| Lead timeline: \`GET /api/crm/leads/:id/timeline\` | GET | No explicit named action visible in route branch | Repository timeline scope; approved manager-wide timeline read is not granted | Allowlisted; scope/policy mismatch risk |
| Lead interactions: \`POST /api/crm/leads/:id/interactions\` | POST | \`interaction.record_and_followup\` agent | Assigned lead check repeated by repository; actor-bound interaction and next task; idempotency key | Allowlisted |
| Lead relations: \`GET /api/crm/leads/:id/relations\` | GET | No explicit named action visible in route branch | Relation repository must independently enforce parent/related-record scope | Allowlisted |
| Buyer Matching: requirement and shortlist | GET requirement, GET suggestions; PUT requirement, POST shortlist, PATCH shortlist item exist in Event Core | No matching named actions in first-slice policy | Agent/manager repository scope differs; manager-wide scope needs explicit owner approval. Version/idempotency limitations are documented in §9. | Read routes allowlisted; write routes intentionally absent and UI gated |
| Contact search: \`GET /api/crm/contacts?q=...\` | GET | Manager + \`lead.create_from_existing_contact\` | Narrow lead-creation exception only; not general contact browsing | Allowlisted |
| Contact detail: \`GET /api/crm/contacts/:id\` | GET | Agent + \`contact.read.via_assigned_lead\` with lead resource context | Contact reachable only through assigned lead | No direct detail route in BFF inventory |
| Contact-linked leads: \`GET /api/crm/contacts/:id/leads\` | GET | No explicit named action visible in route branch | Must inherit contact/lead parent scope from repository | Allowlisted |
| Generic records: \`GET /api/crm/records/:object\`, \`:id\`, columns, relations | GET | No per-object named action visible in HTTP route branch | Dynamic repository owns object, row, field, custom-field, related-column and relation scope. Must be audited per object key, not treated as blanket CRM read. | Allowlisted |
| Generic task/contact details: \`PATCH /api/crm/records/(tasks\|contacts)/:id/details\` | PATCH | Mutation integrity; no named action visible in route branch | Repository must enforce role and record scope. | Not present in BFF allowlist |
| Task list/detail: \`GET /api/crm/tasks\`, \`:id\` | GET | Agent + \`task.read.visible\` | Assigned/visible task only | Allowlisted |
| Task status: \`PATCH /api/crm/tasks/:id/status\` | PATCH | Agent + \`task.status.complete\` or \`task.status.cancel\`; reopen explicitly denied | Assigned task; only complete/cancel transitions | Allowlisted |
| Catalogue: \`GET/POST /api/crm/catalog/{developers,projects,properties}\`, \`PATCH .../:id\` | GET, POST, PATCH | Writes currently manager-role + mutation integrity; no dedicated catalogue named action visible | Repository manager scope, audit/history; availability remains externally sourced and does not become reserved by deal creation | GET allowlisted; POST/PATCH not allowlisted |
| Booking creation: \`POST /api/crm/leads/:id/deals\` | POST | Manager role + mutation integrity + injected \`authorizeCreateDeal\`; \`deal.create\` action absent from first-slice policy | Booking agent must match lead responsible agent; repository validates canonical lead/contact/property identity and idempotency. No inventory reservation. | Not allowlisted; UI gated |
| Deal detail: \`GET /api/crm/deals/:id\` | GET | No explicit named action visible in route branch | Deal repository scope; manager/agent scope must be validated against deal and lead relationship | Allowlisted |
| Deal lifecycle: \`GET/POST /api/crm/deals/:id/lifecycle\` | GET, POST | Lifecycle transition actions and manager-only signed-contract confirmation | Current lead owner for agent writes; manager agency scope; append-only events and transition sequence | Allowlisted |
| Deal document register: \`GET/POST /api/crm/deals/:id/document-items\`, detail GET, transitions POST, attachment link POST | GET, POST | \`deal.document_item.read/create/transition/attachment.link\` | Deal-scoped document item; action policy includes agent and manager; repository must enforce deal scope and state | Allowlisted |
| Attachments: list, upload intent, complete, download, review, delete | GET, POST, DELETE | HTTP calls \`attachment.upload\`, \`attachment.upload.complete\`, \`attachment.review\`, \`attachment.delete\`; these are absent from first-slice action policy | Parent-record scope; manager-only writes in repository; clean scan required for download; evidence retention restrictions | Partial allowlist: list, upload-intent, complete, review-queue, download; review POST and DELETE absent |
| Calendar: \`GET /api/crm/calendar\` | GET | No explicit named action visible | Calendar repository scope; agent cannot use arbitrary assigneeId; manager calendar visibility does not grant task/timeline/feedback access | Allowlisted |
| Calendar event create/update/assign | POST events; PATCH event | \`calendar.event.create/update/assign\` | Event resource scope; manager-only assignment action; repository checks event and lead linkage | Allowlisted |
| Calendar event completion/cancellation | PATCH event | \`calendar.event.complete/cancel\` | Explicit transition action | Allowlisted |
| Attendance | POST attendance | \`calendar.event.attendance.record\`; manager additionally requires \`calendar.event.attendance.correct\` | Event-scoped; manager correction privilege is explicit | Allowlisted |
| Event response and recontact | POST response; POST recontact-task | \`calendar.event.respond\`; \`calendar.event.recontact_task.create\` agent | Event scope; recontact task is agent-only | Allowlisted |
| Showing feedback | GET event property-feedback; POST lead/event/property feedback | No manager read grant identified; POST calls \`interaction.record_and_followup\` | Must remain event + lead + property scoped; no inferred manager feedback access from calendar access | Allowlisted |
| Global search: \`GET /api/crm/search\` | GET | No explicit named action visible | Search repository must apply role-specific entity and field projection; potential aggregate cross-domain disclosure | Allowlisted |
| Saved views | GET collection/detail/defaults | No explicit named action visible | Principal/personal/team visibility and object scope in repository | Allowlisted |
| Metadata: objects, fields, layouts, widgets, relations, record values | GET and selected metadata writes | No single CRM named action visible in route branch | Metadata visibility and mutation permissions must be separated; custom field visibility must not leak hidden record data | Read routes allowlisted; metadata writes generally absent |
| Operations overview | GET | No explicit named action visible | Manager-only repository check; current detailed task projection conflicts with D-07; WP-AUTH-CRM-00 reduces to aggregates | Allowlisted |
| KPI agents/plans/performance | GET; plans POST | No explicit named action visible in route branches inspected | Repository role/agency/period scope must be independently specified; do not assume KPI access from manager role alone | GET routes allowlisted; POST plans absent |
| Sales/marketing analytics and widgets | GET | No explicit named action visible | Aggregate-only outputs still require agency, period, metric and field scope | Allowlisted |
| Notifications | GET | No explicit named action visible | Principal-specific notification scope | Allowlisted |
| Automation workflows/policies/preview/notifications/run | GET and selected POST | No explicit named action visible in inspected route branches | Workflow ownership, preview vs execution, trigger scope and side effects require separate action matrix | GET policies/preview/workflows/notifications allowlisted; run route absent |
| Finance read models | GET balances, journal, history, expenses, compensation, deals, CFO snapshot, overview, etc. | \`finance.read\` manager | Finance read model authorizer; manager only. Deal finance read also requires finance.read. | Many read routes allowlisted |
| Finance writes | POST expenses/payments, allocations/payouts, commission basis/evidence, movements/transfers/accounts, reconciliation | Dedicated \`finance.*\` actions for record/reconcile/pay/configure/evidence | Repository authorizers and transaction integrity; bank adapter/import is separate from KEY OS payment execution | Many write routes allowlisted |
| Marketing campaigns, UTM, spend, expense allocations | GET/POST | No dedicated marketing action visible in inspected route branches | Must define who can create/change spend and campaign attribution; finance expense allocation must not be conflated with campaign edit | Most listed routes allowlisted |
| Unknown/unmatched CRM routes | Any | No implicit grant | Fail closed at route resolver/BFF; no wildcard route | Not allowlisted unless explicitly listed |

### 14.3 First-slice action policy inventory

The current \`KEY_OS_FIRST_SLICE_ACTION_POLICY\` explicitly includes:

- Lead: \`lead.read.assigned\`, \`lead.read.agency\`, \`lead.create\`, \`lead.create_from_existing_contact\`, \`lead.update.details\`, \`lead.assign\`, \`lead.reassign\`.
- Contact/task: \`contact.read.via_assigned_lead\`, \`task.read.visible\`, \`task.status.complete\`, \`task.status.cancel\`.
- Interaction/calendar: \`interaction.record_and_followup\`, \`calendar.event.create/update/complete/cancel/assign/attendance.record/attendance.correct/respond/recontact_task.create\`.
- Deal documents and lifecycle: \`deal.contract.confirm_signed\`, \`deal.document_item.read/create/transition/attachment.link\`.
- Finance: \`finance.read\`, \`finance.commission_basis.record/evidence.add/evidence.revoke\`, \`finance.agent_compensation.configure/pay/refund\`, \`finance.expense.record\`, \`finance.movement.record/reconcile\`.
- Employee administration: \`auth.employee.provision\`, \`auth.employee.deactivate\`, \`auth.employee.activation.issue\`, \`auth.employee.password_reset.issue\`.

Important omissions from this policy despite Event Core route/repository behavior:
- \`deal.create\` / booking record action.
- \`attachment.upload\`, \`attachment.upload.complete\`, \`attachment.review\`, \`attachment.delete\`.
- Catalogue create/update actions.
- Buyer Matching requirement and shortlist write actions.
- Dedicated manager task-queue action (must remain absent unless separately approved).
- Explicit read actions for operations, KPI, analytics, notifications, automation, global search, saved views, metadata, generic records, calendar read and showing feedback read.

An omission is not permission to add the action automatically. For each gap, decide whether the route should remain unavailable, be guarded by an existing narrowly scoped action, or receive a new owner-approved action with exact record and field scope.

### 14.4 Confirmed BFF / Event Core asymmetries

1. Event Core implements Buyer Matching write handlers, catalogue create/update, lead booking creation, attachment review/delete, finance/marketing writes and other operations that are not all exposed by the BFF. This is intentional fail-closed behavior unless a later acceptance decision says otherwise.
2. BFF permits attachment upload-intent and completion routes, but Event Core named-action policy currently has no matching attachment actions. The repository also enforces manager-only upload writes. A BFF route being present does not make the feature authorized or usable.
3. BFF permits \`GET /api/crm/operations/overview\`; the current response contains task-level details beyond the approved manager task scope. Route exposure must be paired with a safe aggregate-only response.
4. Generic records, metadata, relations, global search and saved views are broad dynamic surfaces. Their scope cannot be certified from the HTTP route alone; every object key, field projection, relation expansion, filter/sort dimension and saved-view replay must be checked at repository level.
5. The route-level \`isCrmPath\` guard identifies protected CRM namespaces, but does not replace per-route method checks, named actions, or repository scope.
6. A route may have role checks without a named action, or a named action without an explicit resource context. Both patterns must be recorded as separate review findings, not treated as equivalent.
7. BFF query allowlists differ by route and are part of the public API contract. Any query parameter not explicitly permitted must remain rejected.

### 14.5 Gap severity and required follow-up

| Priority | Gap / audit item | Required decision or evidence |
|---|---|---|
| P0 | WP-AUTH-CRM-00 manager lead PII and task-level operations projection | Resolve before enabling new writes; see §13. |
| P0 | Dynamic generic records and metadata surfaces | Enumerate allowed object keys, field visibility, relation expansion, filter/sort fields and per-role record predicates. |
| P1 | Missing named actions for booking, attachments, catalogue and Buyer Matching writes | Owner decision for each action; keep all writes gated until approved. |
| P1 | Read routes with no explicit named action: timeline, relations, generic records, calendar, global search, KPI, analytics, notifications, automation, saved views | Decide if read actions are required; document repository scope and response projection. |
| P1 | Finance and marketing write/read matrix | Verify every route has exact action, role, resource, amount/period/entity bounds, idempotency and audit behavior. |
| P1 | Calendar and showing feedback | Confirm manager/agent event scope, feedback visibility and interaction write boundaries separately. |
| P2 | BFF vs Event Core method/query drift | Produce an automated or static route parity report after authorization to run the approved validation workflow. |
| P2 | UI gates and disabled affordances | Map each control to its route and action; no UI control may be treated as server permission. |

### 14.6 Acceptance criteria for WP-AUTH-CRM-01

- Every Event Core CRM route/method is listed, including routes intentionally unavailable through BFF.
- Every route has an explicit principal role, named action or documented alternative authorization mechanism, resource context, repository scope and field projection.
- Every BFF route has a matching Event Core handler and a deliberate UI exposure state.
- Every Event Core handler reachable only internally is marked as such and remains protected by the same server authorization contract.
- Generic records, metadata, search, relations and saved views are covered by object/field-level matrices, not blanket statements.
- Positive and negative cases cover agent, manager and inactive/unknown roles; same-agency and cross-agency records; assigned and unassigned leads; task assignee vs linked-lead owner; record state and field restrictions.
- No new action is added and no route is enabled merely to make the matrix appear complete.
- WP-AUTH-CRM-00 is completed and accepted before write-route enablement.
- Release remains INTERNAL_ONLY / NOT_RELEASE_READY until separately authorized end-to-end acceptance.

**Current result:** this section is an audit baseline and gap register. It does not claim that every repository has been exhaustively audited, does not certify the current implementation as compliant, and does not approve any permission expansion. The next audit pass must inspect each repository's SQL predicates, returned columns, transaction checks and state transitions, then close the dynamic-record and route/action gaps above.

**Execution restriction:** no source code, tests, permissions, database schema, migrations, runtime, CI or deployment are changed or authorized by this section.


## 15. Dynamic Records & Metadata — server-side scope audit findings

**Status:** static source audit of the active candidate branch; findings require owner/security review.  
**Priority:** P0 security boundary. Do not treat generic record routes as compliant until this section is resolved.  
**Files inspected:**
- \`apps/event-core/server/src/crm-record-scope-repository.mjs\`
- \`apps/event-core/server/src/crm-filter-group-sql.mjs\`
- \`apps/event-core/server/src/record-relation-repository.mjs\`
- \`apps/event-core/server/src/object-field-metadata-repository.mjs\`
- \`apps/event-core/server/src/object-relation-metadata-repository.mjs\`
- \`apps/event-core/server/src/crm-saved-view-repository.mjs\`
- \`apps/event-core/server/src/record-page-widget-registry.mjs\`
- \`apps/event-core/server/src/record-page-layout-repository.mjs\`
- \`apps/event-core/server/src/crm-http.mjs\`
- \`apps/local-admin/src/event-core-auth-proxy.mjs\`

### 15.1 P0 finding: manager generic record scope is role-wide, not resource-scoped

In \`crm-record-scope-repository.mjs\`, the generic \`OBJECTS\` descriptors for contacts, tasks, interactions and deals define manager scope as an active-manager existence check. That check does not bind the row to an approved record-level capability or a resource scope. The same manager predicate is used by generic \`list()\` and \`get()\`.

The generic native projections include:
- contacts: name, phone, email;
- tasks: title, description, assignee, creator, lead/contact IDs and due/status fields;
- interactions: actor, direction, outcome, notes and timestamps;
- deals: booking, property/project references and booking agent.

This creates a direct policy conflict:
- contacts: manager agency-wide lead read does not grant contact-detail/PII access (D-05);
- tasks: D-07 does not grant a manager-wide task list or task detail;
- interactions: no general manager timeline/interaction read is approved;
- deals: manager deal read must be specified as its own capability and resource scope; it must not be inferred from manager role alone.

The risk is not limited to returned columns. The generic list exposes native fields as filter, sort and group dimensions, and the query engine also supports custom and related fields. Hidden-field restrictions must apply to all these dimensions, not only visible columns.

**Safe default pending owner decisions:** manager generic list/detail for contacts, tasks and interactions must fail closed until explicit narrow manager capabilities and projections are defined. Manager deal generic read must also remain closed unless the existing deal-read approval is explicitly confirmed and encoded as a dedicated deal scope. Do not use a blanket active-manager predicate as a substitute.

### 15.2 P0 finding: related-field expansion and relation traversal repeat the broad manager predicate

Two additional repositories repeat the same pattern:

1. \`crm-record-scope-repository.mjs\` related-field expression builder: for manager, related record visibility is an active-manager check rather than the target object's approved resource scope.
2. \`crm-filter-group-sql.mjs\` relation predicates: manager related-record visibility is likewise an active-manager check.
3. \`record-relation-repository.mjs\`: manager \`assertVisible()\`, \`list()\` and \`listForRecord()\` accept any row of the configured object type when the caller is an active manager. The returned related projections include native contact PII and task fields.

Consequences:
- A manager who can open an otherwise permitted record may traverse a relation to a contact, task or interaction that is not independently permitted.
- Related columns, nested relation filters, related sorting and grouping can expose hidden values or reveal their presence through result counts/order/group buckets.
- Relation links must not grant access to either endpoint. Both source and target must independently pass the exact resource and field policy for that actor.

**Required invariant:** relation traversal is an intersection of (a) permission to read the source record, (b) permission to read the target record, and (c) permission to read the specific target fields used. Metadata relation existence or manager role is not a data entitlement.

### 15.3 Custom-field visibility: useful control, incomplete policy boundary

The current generic record query applies \`agentVisible\` / \`managerVisible\` to custom-field column selection, flat and nested filters, sorting, grouping and metadata column discovery. This is a useful existing control.

The object-field metadata repository also filters field metadata by role and custom-field values by visibility settings. However:
- \`getRecordValues()\` and bulk \`getRecordsValues()\` allow a manager to access any existing record for the configured object before applying field visibility. The row check is existence-only for manager.
- \`updateRecordValues()\` similarly permits a manager to write custom values to any existing record of the configured object, subject to field visibility. That is broader than an approved action/resource matrix unless manager custom-field administration is explicitly intended to be agency-wide for each object.
- Agents are limited to lead custom-field values, and their record check uses lead assignment; preserve this narrower behavior.
- Field visibility is not equivalent to record visibility. A field marked managerVisible must not make an otherwise forbidden contact/task/interaction record readable.

**Required invariant:** authorize the parent record first with the same resource scope as its canonical API, then apply field-level visibility. For writes, additionally require a named action and an explicit field write allowlist; read visibility must not imply write permission.

### 15.4 Metadata and layout surfaces

- \`object-field-metadata-repository.mjs\`: object/field listing is role-filtered; object detail and field creation/presentation updates are manager-only. Custom-field values have the broader row-scope behavior described above.
- \`object-relation-metadata-repository.mjs\`: relation metadata list/create/deactivate are manager-only. This is configuration authority, not permission to read linked records.
- \`record-page-layout-repository.mjs\`: active agent/manager may read the layout; manager alone may upsert it with expectedVersion. Widget keys, object support, roles, instance IDs and config keys are validated. Layout role declarations control presentation only; they do not authorize widget data fetches.
- \`record-page-widget-registry.mjs\`: registry includes linked-contact, linked-lead, contact-leads, relations, custom fields and lifecycle widgets. A widget's role/object declaration is not a substitute for repository-level checks on every underlying data request.
- Metadata field catalog and relation catalog may safely describe schema only to the extent they do not include record values, secrets or internal-only settings. Preserve the current omission of field settings from ordinary role-filtered object list responses.

### 15.5 Saved views: visibility is not data authorization

The saved-view repository correctly separates personal ownership from shared views and restricts shared view creation/update and team defaults to managers. However, a saved view stores a query definition; it does not carry an authorization grant.

At execution, \`crm-http.mjs\` loads the saved definition and passes its filters, sorts, custom columns, related columns and groupBy into \`crm-record-scope-repository.list()\`. This is the correct place to reapply current-principal scope, but the generic manager scope and native field allowlists remain too broad as described above.

Additional requirements:
- Revalidate every saved definition against the current actor's object, native-field and custom-field capabilities at execution time.
- Shared view visibility must never cause a field or row to become visible to an agent or manager who otherwise lacks access.
- Reject or safely omit fields that have become inactive or hidden since the view was saved; do not silently bypass current field visibility.
- Personal/shared view CRUD and defaults remain configuration preferences, not record permissions.
- Saved view definitions must not leak hidden values through filter counts, grouping labels, sort order, calendar event type inclusion or related-field predicates.

### 15.6 Route and BFF exposure

The active Local Admin BFF explicitly permits GET for:
- \`/api/crm/records/:object/columns\`
- \`/api/crm/records/:object\`
- \`/api/crm/records/:object/:id\`
- \`/api/crm/records/:object/:id/relations\`
- metadata object/page-widget/record-value reads
- relation metadata reads and relation-record reads
- saved-view reads.

BFF does not expose generic record PATCH, metadata field/relation writes, relation POST/DELETE or saved-view writes in the inspected route allowlist. Keep those routes unavailable through BFF until their action and resource policies are approved. Event Core handlers still need their own authorization even when a route is currently absent from BFF.

The generic read routes are therefore not merely dormant server code: they are explicitly exposed through the Local Admin proxy. The broad manager repository predicates are reachable via the intended application transport.

### 15.7 Required remediation work packages

| Priority | Work item | Required outcome |
|---|---|---|
| P0 | WP-AUTH-DYNAMIC-01: generic record manager scope | Replace role-wide manager existence predicate with object-specific approved scope. Fail closed for contacts/tasks/interactions until explicit grants are approved. Decide deal read separately. |
| P0 | WP-AUTH-DYNAMIC-02: relations and related fields | Apply independent source/target record scope and field projection to relation lists, related columns, nested filters, sorts and grouping. |
| P0 | WP-AUTH-DYNAMIC-03: custom field values | Apply parent-record authorization to single/bulk reads and writes before field visibility; add named write action and field allowlist for mutations. |
| P1 | WP-AUTH-DYNAMIC-04: saved view replay | Revalidate stored definitions against current role/object/field/relation capabilities at execution time; prove no side-channel leakage. |
| P1 | WP-AUTH-DYNAMIC-05: record page widgets | Trace each widget to exact endpoint/repository and prove the same record/field authorization; role layout is presentation only. |
| P1 | WP-AUTH-DYNAMIC-06: generic record commands | Keep manager-only task/contact detail PATCH out of BFF; decide exact action and parent scope before any exposure. |
| P2 | WP-AUTH-DYNAMIC-07: metadata administration | Complete object/field/relation configuration action matrix and verify audit/version/activation semantics. |

### 15.8 Acceptance matrix

| Scenario | Expected result |
|---|---|
| Manager generic contact list/detail | Denied by default until explicit contact capability; never returns phone/email through lead-read permission |
| Manager generic task list/detail | Denied unless a separate task capability is approved; no manager-wide queue |
| Manager generic interaction list/detail | Denied unless a separate timeline/interaction capability is approved |
| Manager generic deal list/detail | Only the explicitly approved deal read scope and field projection; no role-only fallback |
| Agent generic contact | Only contacts reachable through at least one currently assigned lead, with the approved contact projection |
| Agent generic task | Only tasks assigned to the agent or linked to a currently assigned lead, per D-07 |
| Agent generic interaction/deal | Only records linked to currently assigned leads |
| Related record traversal | Source and target must each pass their own resource scope; target fields must pass field visibility |
| Related filter/sort/group | Must not reveal forbidden target values, record existence, counts or ordering |
| Manager custom-field read | Parent record must first pass its explicit manager read capability; then managerVisible applies |
| Manager custom-field write | Explicit named action, parent record scope and writable-field allowlist required |
| Agent custom-field read/write | Preserve lead-only assignment scope and agentVisible/writable-field restrictions |
| Shared saved view opened by agent | Only rows and fields independently authorized for that agent |
| Saved view after field deactivation/visibility change | Hidden/inactive fields do not leak through output, filters, sorts, groups or relations |
| Record page widget | Widget config/layout never grants data access; underlying endpoint repeats all checks |
| Direct Event Core request bypassing BFF | Same deny-by-default authorization as the proxied request |

### 15.9 Exit criteria

This audit is not closed until:
1. Each object has an explicit per-role read/write/action/scope/field matrix.
2. Generic list, detail, related traversal, nested filters, sorts and groupBy use the same policy.
3. Custom-field single/bulk reads and writes authorize the parent record before applying field visibility.
4. Saved-view replay and record-page widgets cannot widen access.
5. The BFF and direct Event Core routes have matching deliberate exposure states.
6. Negative tests prove denial for manager contact PII, manager-wide tasks, manager interactions/timeline and cross-scope related records.
7. Positive tests prove the intended agent contact/task/interaction/deal workflows remain available.

**Current conclusion:** the generic manager scope and relation scope are confirmed source-level policy mismatches, not merely missing documentation. Treat the exposed generic manager reads as P0 and keep all related capabilities under review. No source fix, test execution, permission change, BFF change or route enablement is performed by this document.


## 16. Resource Authorization Layer — target architecture

**Status:** architecture proposal derived from the source audit; not an implementation approval.  
**Purpose:** establish one consistent authorization contract inside Event Core for canonical CRM routes, generic records, relations, custom fields, saved views and record-page widgets.  
**Non-goal:** create a new service, replace the CRM repositories, change the owner-approved D-05/D-07/D-08 policy, or turn the KEY OS financial subsystem into a bank/payment system.

### 16.1 Architectural placement

Implement as an internal Event Core module boundary, not a network service:

- **Route/action gate:** validates trusted principal and named action before dispatch.
- **Resource policy registry:** maps a resource type + action to allowed principal roles, record-scope rule and field projection.
- **Repository scope adapter:** compiles the approved policy into the SQL predicate/projection used by the actual query.
- **Field policy:** separately controls returned fields and fields usable in filters, sorts, groups, relation traversal and custom-field operations.
- **Audit context:** carries actor, action, resource identity and request/correlation metadata to existing audit writers.

The authorization layer must not fetch a record, authorize it in a separate query, then perform an unrestricted read or write. The final data query (or write transaction) must contain the same scope predicate, or hold the necessary row lock while checking and mutating. This avoids time-of-check/time-of-use gaps.

### 16.2 Canonical request context

The route constructs a server-owned immutable context. Client input must never set or override its identity, role, agency membership, action, scope, field visibility or trusted actor.

Conceptual shape:

\`\`\`js
{
  principal: { userId, role, active, authMethod },
  action: "contact.read.via_assigned_lead",
  resource: { type: "contact", id: "..." },
  operation: "read",
  requestedFields: ["name"],
  source: "canonical_route | generic_record | relation | widget",
  requestId: "..."
}
\`\`\`

Rules:
- \`principal\` comes only from the trusted session resolver and authoritative active-user lookup.
- \`action\` is a server constant selected by the route, never a request parameter.
- \`resource.type\` comes from a server-owned object registry, never from an arbitrary SQL table name.
- \`resource.id\` is validated and then scoped against database state.
- \`requestedFields\` is intersected with a server-owned field policy; it cannot expand it.
- \`source\` is diagnostic metadata only and never changes authorization.
- Unknown roles, resource types, actions, fields, missing context or policy lookup failures deny by default.

### 16.3 Policy registry — separate action, row scope and field projection

Do not encode authorization as \`if manager then true\`. Each resource/action policy must declare all three independent dimensions:

| Resource | Action | Agent scope | Manager scope | Default projection |
|---|---|---|---|---|
| Lead | \`lead.read.assigned\` | Current responsible agent | Deny | Approved lead fields; contact detail not implied |
| Lead | \`lead.read.agency\` | Deny | All agency leads incl. unassigned | No contact phone/email; display name only if separately approved |
| Contact | \`contact.read.via_assigned_lead\` | Contact reachable through current assigned lead | Deny | Approved contact fields for assigned-lead workflow |
| Task | \`task.read.visible\` | Assignee OR current responsible agent of linked lead | Deny general queue; narrow handoff inspection only | Exact D-07 task projection |
| Interaction/timeline | explicit action required | Current assigned lead scope | Deny until approved | No general manager timeline projection |
| Deal | explicit deal-read action | Booking/current lead scope per approved policy | Explicit manager scope only if approved | Deal fields only; no inferred contact access |
| Project/property | catalogue read action | Approved catalogue scope | Approved catalogue scope | Canonical catalogue projection |
| Custom field value | parent resource read action | Parent record scope | Parent record scope only when separately approved | Active field + role visibility |
| Relation | parent and target read actions | Both endpoint scopes | Both endpoint scopes | Target projection after independent authorization |

This table is a conservative default. It does not silently grant any currently absent named action. Existing owner-approved named actions remain authoritative until explicitly revised.

The registry should distinguish:
- \`actionPolicy\`: whether this principal may perform this class of operation;
- \`recordScope\`: which rows are accessible;
- \`fieldPolicy\`: which fields may be returned or queried;
- \`writePolicy\`: which fields and state transitions may be changed.

A permission to read a resource does not imply permission to update it. A permission to read a parent does not imply permission to read every child or relation.

### 16.4 SQL enforcement contract

Repository adapters receive a validated policy decision descriptor and produce parameterized SQL fragments from server-owned templates only.

Required properties:
1. Object/table/column identifiers come exclusively from static descriptors. Never interpolate client-provided identifiers.
2. Principal ID and resource IDs are bound parameters.
3. Row scope is part of the actual SELECT/UPDATE/DELETE statement.
4. For writes, authorization and mutation occur in one transaction with suitable row locks and invariant checks.
5. For list queries, count query, page query, aggregate query and group query use the same row-scope predicate.
6. No repository may replace a missing scope with an active-role existence check.
7. Unsupported role/resource/action combinations fail closed before SQL execution.
8. Database errors fail closed; infrastructure failure remains distinguishable from a policy denial (503 versus 403/404 as appropriate).

Avoid a universal SQL generator that obscures domain rules. Prefer explicit resource adapters (lead, contact, task, interaction, deal, catalogue) implementing one narrow interface. The layer centralizes policy selection and invariants; repositories retain domain-specific SQL and transactions.

### 16.5 Field policy is wider than SELECT projection

Each field descriptor must declare independent capabilities:

- \`readable\`: may appear in returned rows/details;
- \`filterable\`: may be used in filters;
- \`sortable\`: may influence ordering;
- \`groupable\`: may appear in group buckets/labels;
- \`relationReadable\`: may be exposed through relation expansion;
- \`writable\`: may be mutated by a specific named action;
- \`customVisibility\`: role-specific \`agentVisible\` / \`managerVisible\`, where applicable.

The server must validate the field against the current actor and operation before building SQL. A field hidden from projection must also be rejected from filter/sort/group/relation expressions unless the owner explicitly approves a non-disclosing use. Do not rely on UI column hiding.

For sensitive fields (phone, email, notes, descriptions, financial evidence), default all capabilities to false unless a named workflow explicitly needs them.

### 16.6 Relations are two-resource authorization

A relation read requires:
1. authorization to read the source record;
2. authorization to read the target record;
3. authorization to read the requested target fields;
4. an active relation definition connecting the exact source and target object types.

A relation definition is schema metadata, not an access grant. A manager's permission to read a lead does not permit traversing to contact PII, task details or interaction notes. The same rule applies to related columns, nested relation filters, related sorting and grouping.

For relation writes, require a dedicated named action plus authorization of both endpoints in the same transaction. Do not allow arbitrary relation creation/deletion because the caller can see the relation metadata.

### 16.7 Custom fields

Custom field reads:
- authorize parent record with its resource policy;
- verify active object and active field metadata;
- apply current role visibility;
- return only authorized values.

Custom field writes:
- require a dedicated named action;
- authorize the parent record under write scope;
- validate every field against a server-owned writable-field policy;
- preserve transaction/locking behavior and audit metadata;
- reject stale or hidden fields rather than silently accepting them.

The \`managerVisible\` flag is presentation/data-field visibility after parent authorization, not a manager-wide record grant. Configuration authority to edit metadata must remain distinct from permission to read or change values.

### 16.8 Saved views and widgets

Saved views are untrusted query preferences when replayed:
- reload the saved definition;
- revalidate object, native fields, custom fields, relation keys, filter operators, sort and group dimensions against the current principal;
- execute with current record scope and field policy;
- never trust the creator's role or the fact that a view is shared;
- return no hidden values, hidden-field counts, labels, sort-order signals or relation-existence signals.

Widgets are presentation configuration only. Each widget data request must call the same resource/action policy and repository scope as the canonical route. A widget's \`allowedRoles\`, layout placement or instance config cannot grant data access.

### 16.9 API contract and error behavior

The route sequence should be:

1. resolve trusted principal;
2. match exact route and HTTP method;
3. select a server-owned named action;
4. validate request shape and field/operator allowlists;
5. resolve resource descriptor;
6. enforce policy through the repository query/transaction;
7. return the approved projection;
8. write audit event for mutations and sensitive reads where policy requires it.

No generic fallback action. No "manager can read all" fallback. Unknown route/object/field/relation fails closed.

Use 403 for a known action denied by policy; use 404 where the existing API deliberately avoids disclosing whether a scoped record exists. Do not expose SQL, policy internals, hidden field names or relation target existence in errors. Preserve 503 for unavailable authorization dependencies.

### 16.10 Migration sequence

| Step | Work package | Deliverable | Dependency |
|---|---|---|---|
| 1 | WP-AUTH-DYNAMIC-01 | Object/action/role scope registry and explicit manager-deny defaults | Owner confirms resource policy |
| 2 | WP-AUTH-DYNAMIC-02 | Repository adapters apply row scope to list/detail/count/group | Step 1 |
| 3 | WP-AUTH-DYNAMIC-03 | Field policy shared by projection/filter/sort/group/custom fields | Steps 1–2 |
| 4 | WP-AUTH-DYNAMIC-04 | Relation source + target scope and field projection | Steps 1–3 |
| 5 | WP-AUTH-DYNAMIC-05 | Saved-view replay validation | Steps 2–4 |
| 6 | WP-AUTH-DYNAMIC-06 | Widget data-source parity | Steps 1–5 |
| 7 | WP-AUTH-DYNAMIC-07 | Named write actions and transactional write scope | Owner approval + all relevant steps |
| 8 | WP-AUTH-CRM-00 | Manager lead PII projection and aggregate-only operations overview | Must be completed before write-route enablement |
| 9 | Certification | Positive/negative authorization matrix and independent review | All above |

Do not perform a broad-bang refactor. Migrate one resource at a time, starting with the highest-risk manager generic reads (contacts, tasks, interactions), while keeping the generic BFF routes disabled or fail-closed for unsupported combinations.

### 16.11 Required test design (not executed)

For every resource/action pair, test both role and record boundary:
- permitted actor + permitted record + permitted field → success;
- permitted actor + foreign record → denied;
- role allowed for another resource but not this one → denied;
- valid record + hidden field projection → field omitted;
- hidden field in filter/sort/group → rejected without side-channel;
- source readable + target forbidden relation → denied/no target metadata leak;
- saved view created by manager replayed by agent → only agent-authorized rows/fields;
- field visibility revoked after save → subsequent replay cannot use it;
- parent reassignment between authorization and mutation → transaction preserves intended scope;
- malformed/unknown object/action/field/relation → fail closed;
- authorization store unavailable → 503, no fallback access;
- direct Event Core request and BFF request → identical authorization outcome.

Tests must include count, pagination, aggregate and group results, not only returned row JSON. Test that hidden fields cannot influence result totals, sort order, bucket labels or relation presence.

### 16.12 Open owner decisions — must not be guessed

1. May manager see a contact display name as a minimal label in the agency lead list, while phone/email remain hidden?
2. Is there any approved manager task queue capability beyond D-07 handoff inspection? If yes, define exact purpose, due window, fields, audit and lead scope.
3. Is there an approved manager interaction/timeline read use case? If yes, define exact scope and field projection.
4. What exact deal read scope is approved for managers: agency-wide booked deals, lead-linked deals only, or a narrower pipeline view?
5. Which custom objects, if any, are intended for manager-wide visibility? Every object requires explicit policy.
6. Are sensitive reads (contact PII, attachments, financial evidence) required to emit separate access audit events?

Until decisions are recorded, use the deny-by-default behavior in §16.3. Do not infer approvals from current UI, manager role, metadata configuration or BFF exposure.

### 16.13 Exit criteria

The Resource Authorization Layer is ready for implementation review only when:
- policy registry is mapped to owner-approved D-05/D-07/D-08 and the CRM route/action matrix;
- every supported object has explicit read/write/action/scope/field definitions;
- generic and canonical APIs share the same repository policy;
- no role-only manager predicate remains in a record-bearing query;
- relation and custom-field access cannot widen parent scope;
- saved views and widgets cannot replay or present broader access;
- BFF and direct Event Core requests have matching deliberate exposure;
- positive and negative tests cover list/detail/count/filter/sort/group/relation/custom-field/widget/saved-view/write paths.

**Implementation boundary:** this section is a design contract only. No source code, schema, migration, UI, route allowlist, permission policy or runtime behavior is changed. No tests or CI are run. Project remains \`INTERNAL_ONLY / NOT_RELEASE_READY\`.


## 17. WP-AUTH-DYNAMIC-01 — Object / Action Policy Registry

**Status:** target policy inventory and owner-decision register. This section distinguishes existing named role capabilities from resource scope and from capabilities that are not approved. It does not grant new access.  
**Source baseline:** active candidate \`authz.mjs\` currently recognizes \`agent\`, \`manager\`, \`admin\`, \`operations\`; \`KEY_OS_FIRST_SLICE_ACTION_POLICY\` is the current named role-capability map. \`requireResourceAccess()\` is an injected checker primitive, not a complete object/field policy registry.  
**Design decision:** the registry is server-owned, versioned and fail-closed. It is not populated from UI roles, saved views, metadata, user-supplied permissions or client payloads.

### 17.1 Authorization dimensions

Every operation must resolve all dimensions below; a role match alone is insufficient.

| Dimension | Question | Source of truth |
|---|---|---|
| Principal | Who is acting, and is the account active? | Trusted server session + authoritative user record |
| Named action | Is this role allowed to attempt this operation? | Owner-approved action policy |
| Object | Which canonical resource type is addressed? | Static server object registry |
| Record scope | Which exact records may this actor access? | Repository SQL predicate / transaction invariant |
| Field projection | Which fields may be returned? | Server-owned field policy |
| Query capability | Which fields/operators may be filtered, sorted, grouped or expanded? | Server-owned query policy |
| State transition | Is this transition allowed from the current state? | Domain transition policy checked under lock |
| Mutation integrity | Is the request protected against CSRF/replay/tampering? | Host mutation verifier |
| Exposure | Is this method/path deliberately exposed to the client? | BFF route/method allowlist and Event Core route |
| Audit | What actor/action/resource/evidence must be recorded? | Domain audit policy |

All required dimensions must pass. A missing dimension is not "not applicable"; it is a deny until explicitly documented as not required for that operation.

### 17.2 Role semantics

| Role | Intended responsibility | Default authorization posture |
|---|---|---|
| \`agent\` | Own assigned leads, assigned/lead-linked work, own sales workflow | Narrow assigned-record scope; no agency-wide data |
| \`manager\` | Agency lead oversight, assignment and approved management/finance actions | Explicit manager actions only; no automatic contact/task/timeline/deal-wide access |
| \`admin\` | Employee identity provisioning/deactivation administration | Auth administration only; no automatic CRM, finance or sales access |
| \`operations\` | Reserved operational role | No business-data capability until an owner-approved operational responsibility is defined |
| unknown/inactive | None | Deny |

Role labels describe organizational responsibility; they are not hierarchical inheritance. In particular, \`admin\` does not implicitly inherit manager or agent capabilities, and \`operations\` does not implicitly inherit manager read access.

### 17.3 Existing named role capabilities — source baseline

The following entries are present in \`KEY_OS_FIRST_SLICE_ACTION_POLICY\` in the inspected active branch. "Present" means the role-capability map contains the entry; it does not certify that the route is exposed, the repository scope is correct, the feature is enabled, or production authentication is mounted.

| Named action | Agent | Manager | Admin | Operations | Additional mandatory scope |
|---|:---:|:---:|:---:|:---:|---|
| \`lead.read.assigned\` | ✓ | — | — | — | Current responsible agent |
| \`lead.read.agency\` | — | ✓ | — | — | Leads in same agency, incl. unassigned; D-05 field projection |
| \`contact.read.via_assigned_lead\` | ✓ | — | — | — | Contact reachable through current assigned lead |
| \`task.read.visible\` | ✓ | — | — | — | Assignee OR current responsible agent of linked lead; D-07 |
| \`lead.create\` | — | ✓ | — | — | Contact and agency rules |
| \`lead.create_from_existing_contact\` | — | ✓ | — | — | Narrow lead-creation lookup only; not general contact browsing |
| \`lead.update.details\` | — | ✓ | — | — | Approved mutable lead fields |
| \`lead.assign\` | — | ✓ | — | — | Same-agency eligible active agent; assignment invariants |
| \`lead.reassign\` | — | ✓ | — | — | Same-agency eligible active agent; handoff rules |
| \`interaction.record_and_followup\` | ✓ | — | — | — | Current assigned lead and interaction transaction |
| \`calendar.event.create/update/complete/cancel\` | ✓ | ✓ | — | — | Calendar repository scope and state graph |
| \`calendar.event.assign\` | — | ✓ | — | — | Manager assignment scope |
| \`calendar.event.attendance.record\` | ✓ | ✓ | — | — | Event participation/ownership rules |
| \`calendar.event.attendance.correct\` | — | ✓ | — | — | Correction scope and audit |
| \`calendar.event.respond\` | ✓ | ✓ | — | — | Recipient/participant scope |
| \`calendar.event.recontact_task.create\` | ✓ | — | — | — | Agent's permitted lead scope |
| \`task.status.complete/cancel\` | ✓ | — | — | — | Task row scope, transition graph, transaction |
| \`deal.contract.confirm_signed\` | — | ✓ | — | — | Manager deal scope, signedAt and audit |
| \`deal.document_item.read/create/transition/attachment.link\` | ✓ | ✓ | — | — | Deal-document repository scope, state and attachment checks |
| \`finance.read\` | — | ✓ | — | — | Finance read-model policy and agency/account scope |
| \`finance.commission_basis.record\` | — | ✓ | — | — | Deal/agent/period scope, evidence and audit |
| \`finance.commission_basis.evidence.add/revoke\` | — | ✓ | — | — | Parent commission-basis scope and evidence lifecycle |
| \`finance.agent_compensation.configure/pay/refund\` | — | ✓ | — | — | Agent, period, amount, account and transaction invariants |
| \`finance.expense.record\` | — | ✓ | — | — | Agency expense/account/period scope |
| \`finance.movement.record/reconcile\` | — | ✓ | — | — | Registered account, movement, reconciliation and idempotency |
| \`auth.employee.provision\` | — | ✓ | ✓ | — | Identity-administration policy; role-specific constraints |
| \`auth.employee.deactivate\` | — | — | ✓ | — | Identity-administration policy and last-admin safeguards |
| \`auth.employee.activation.issue/password_reset.issue\` | — | ✓ | ✓ | — | Identity-administration policy, expiry and audit |

The action map intentionally contains no general manager contact read, manager task queue read, manager timeline read, manager generic deal read, generic catalogue write, Buyer Matching write, attachment upload/review/delete, marketing write or operations-wide task read action. Do not add these by inference.

### 17.4 Object registry — canonical resource inventory

The object registry is a static server-owned catalog. It maps public object keys to canonical repositories, immutable primary-key definitions, supported actions, fields, relation endpoints and audit behavior. Public object keys are not SQL identifiers.

| Object family | Canonical resource | Agent default | Manager default | Admin / Operations default |
|---|---|---|---|---|
| Sales intake | Lead | Assigned leads | Agency leads under D-05 | Deny |
| People | Contact | Via current assigned lead | Deny direct detail; narrow lead-creation lookup only | Deny |
| Work management | Task | Assignee OR current lead owner | Deny general queue; D-07 handoff exception only | Deny |
| Activity | Interaction / timeline | Assigned lead workflow | Deny general read | Deny |
| Sales pipeline | Deal / booking | Explicit booking-agent/current-lead scope | Explicit approved deal capability only; currently not granted by generic role | Deny |
| Deal evidence | Deal document item | Existing named document actions + parent deal scope | Existing named document actions + parent deal scope | Deny |
| Files | Attachment | Parent scope; upload currently blocked by action/repository mismatch | Parent scope; manager review/delete/upload actions not approved in named map | Deny |
| Property inventory | Project / property | Catalogue read only where route policy allows | Catalogue read; writes require separate approved action | Deny |
| Buyer qualification | Buyer matching / shortlist | Read only where assigned-lead scope permits | Read only only after explicit scope approval; no generic manager expansion | Deny |
| Calendar | Calendar event / attendance | Participant/assigned scope | Approved calendar manager scope | Deny |
| Analytics | Sales analytics / KPI | Own-agent metrics only where explicit action exists | Approved agency aggregate only where explicit action exists | Deny |
| Operations | Operations overview / queue | Deny manager overview | Aggregate-only after WP-AUTH-CRM-00; no task details | Deny |
| Finance | Account, movement, expense, compensation, commission basis, evidence | Deny | Existing finance named actions + finance repository's independent account/deal/agent/period scope | Deny |
| Marketing | Campaign, spend, attribution, analytics | Deny unless a separate agent action is approved | Deny until explicit marketing action and data scope are approved | Deny |
| Automation | Workflow definition, run, rule, execution | Deny | Deny until explicit action, target scope and execution guard are approved | Deny |
| Notifications | Notification / delivery | Recipient-only read/acknowledge if separately approved | No agency-wide read by role alone | Deny |
| Metadata | Object/field/relation metadata | Role-filtered schema metadata only | Schema administration only under explicit config actions | Deny |
| Saved views | Personal/shared view | Own personal views; shared definitions revalidated at execution | Own/shared management under explicit configuration policy | Deny |
| Record layout/widgets | Layout and widget config | Read presentation config; data fetched under target object scope | Configure only with explicit config action; widget data scope unchanged | Deny |
| Generic/custom object | Custom record/value | Deny until object-specific policy exists | Deny until object-specific policy exists | Deny |
| Identity | Employee/session | Self identity only | Provision/activation/reset actions as mapped | Admin provision/deactivate actions as mapped |

This table defines safe defaults, not a declaration that all listed canonical routes are currently mounted or operational. Existing route and BFF allowlists remain independent gates.

### 17.5 Action namespace and required policy entries

Action names are stable, server-owned identifiers with the format:

\`<domain>.<resource>.<verb_or_capability>\`

Examples:
- \`lead.read.assigned\`
- \`lead.read.agency\`
- \`task.status.complete\`
- \`deal.contract.confirm_signed\`
- \`finance.movement.reconcile\`

Do not create a broad \`crm.read\`, \`manager.read.all\`, \`records.write\` or \`metadata.admin\` wildcard. A wildcard would erase the distinction between record types and undermine the object scope registry.

For each proposed action, the policy entry must declare:
- stable action ID and human-readable purpose;
- permitted roles;
- object type(s);
- operation (read/create/update/delete/transition/execute/configure);
- row-scope policy identifier;
- field projection / writable field-set identifier;
- allowed query dimensions and operators, if list/search;
- required mutation-integrity level;
- transaction and state-transition policy, if mutation;
- audit event and evidence requirements;
- BFF route/method exposure status;
- owner, approval date and policy version;
- negative and positive acceptance cases.

The action registry is not a substitute for domain-specific invariants. E.g. \`deal.contract.confirm_signed\` must still check the deal's current state and valid signed timestamp; \`finance.movement.reconcile\` must still reconcile the correct movement/account pair under transaction.

### 17.6 Resource scope policy identifiers

Use explicit, reusable scope identifiers only where semantics are identical. Initial catalog:

| Scope ID | Definition | Allowed use |
|---|---|---|
| \`scope.lead.assigned_current\` | Lead currently assigned to principal | Agent lead reads and lead-linked workflows |
| \`scope.lead.agency\` | All leads in principal's agency, including unassigned | Manager lead read under D-05 |
| \`scope.contact.via_assigned_lead\` | Contact has at least one currently assigned lead for principal | Agent contact workflow only |
| \`scope.task.visible_agent\` | Task assigned to principal OR linked lead currently assigned to principal | Agent task visibility under D-07 |
| \`scope.task.handoff_recipient\` | Open tasks linked to the exact lead being reassigned, limited to selecting eligible recipients | Narrow manager handoff only |
| \`scope.interaction.assigned_lead\` | Interaction linked to a currently assigned lead | Agent timeline/interaction |
| \`scope.deal.booking_agent_or_lead\` | Deal access via exact approved booking-agent/current-lead relationship | Agent deal workflow only after action approval |
| \`scope.deal.manager_approved\` | Manager deal visibility defined by an explicit owner-approved deal rule | Not active until owner decision |
| \`scope.catalogue.agency\` | Canonical project/property catalogue available to agency | Read only under catalogue route policy |
| \`scope.finance.account_agency\` | Registered accounts and financial records assigned to the agency and authorized finance context | Manager finance actions only |
| \`scope.finance.deal_agent_period\` | Commission basis and compensation constrained by deal, agent and accounting period | Manager finance workflow |
| \`scope.calendar.participant_or_manager\` | Actor's participant/assigned scope or explicit manager calendar authority | Calendar routes only |
| \`scope.parent_record\` | Child/evidence record inherits only the exact authorized parent scope | Attachments, document items, custom values |
| \`scope.deny\` | No rows | Unsupported/undecided resource/action combinations |

A scope ID is not a SQL string. The repository maps it to a reviewed, parameterized predicate. Do not allow metadata to choose arbitrary scope IDs or SQL fragments.

### 17.7 Field policy and query capability catalog

Fields must be described independently from record scopes. Initial classifications:

| Field class | Examples | Default read | Default filter/sort/group | Default write |
|---|---|---|---|---|
| Public operational | status, created_at, received_at | By object scope | Only when approved for that object/action | Only explicit mutable fields |
| Contact PII | phone, email, personal identifiers | Agent assigned-lead workflow only | Same or stricter than read; never manager lead-list query | Dedicated contact/lead action only |
| Contact label | display name | Agent workflow; manager lead list pending owner decision | No manager filtering/sorting until approved | Dedicated action only |
| Task content | title, description, due_at, assignee | Agent D-07 scope | Agent only unless narrow manager action explicitly approved | Task-specific action and transition |
| Interaction content | notes, direction, outcome | Agent assigned-lead workflow | Same or stricter than read | Interaction action only |
| Deal commercial | booked_at, project/property refs, booking agent | Exact deal scope | Exact deal scope; no inferred access | Immutable or dedicated lifecycle action |
| Finance sensitive | amounts, balances, bank references, compensation, evidence | Manager finance action + account/deal/period scope | Restricted; no unrestricted aggregation | Dedicated finance action only |
| Document evidence | file metadata, signed evidence, commission basis | Parent + document action + scan state | Not generally filterable/groupable | Dedicated upload/review/link/revoke action |
| Custom field | user-defined value | Parent scope AND role visibility | Only if field capability allows | Explicit writable field allowlist |
| System/security | session hashes, internal IDs, auth settings, scanner internals | Never in ordinary CRM projection | Never | Dedicated security administration only |

For any field not explicitly declared, all read/filter/sort/group/relation/write capabilities are false. Sensitive field projection does not become safe merely because the user can read the parent record.

### 17.8 Cross-domain policy boundaries

- **Finance:** bank statement ingestion, account balances, expenses, movement reconciliation, commissions and compensation remain inside the finance domain. CRM permissions do not authorize bank operations. Financial operations continue through the bank/finance integration; KEY OS stores and controls its business records and reconciliation state. Finance actions require manager capability plus independent account/period/deal/agent scope. No finance read is granted to agents by generic CRM visibility.
- **Marketing:** campaign/spend/attribution visibility and write access require separate owner-approved actions and exact agency/campaign scope. Manager role alone is insufficient.
- **Automation:** a workflow definition's visibility does not authorize its execution. Execution requires a named action, target-record scope, allowed trigger, idempotency/replay control and audit.
- **Notifications:** recipient ownership is the default boundary. Manager role does not create agency-wide access to message content.
- **Attachments and documents:** parent-record scope, scan state, evidence class and lifecycle policy all apply. Storage access URLs are not authorization tokens beyond their constrained expiry and operation.
- **Metadata:** schema configuration authority does not imply record-value access. Metadata must never contain a hidden data projection or bypass repository authorization.
- **Custom objects:** unsupported until object-specific read/write/scope/field/audit policy is registered. No generic "manager can read custom objects" fallback.

### 17.9 Policy decision contract

The internal decision result should be immutable and descriptive, without embedding SQL:

\`\`\`js
{
  effect: "allow" | "deny",
  action: "task.read.visible",
  resourceType: "task",
  scopeId: "scope.task.visible_agent",
  projectionId: "projection.task.agent_visible",
  queryPolicyId: "query.task.agent_visible",
  writePolicyId: null,
  policyVersion: "2026-12-13.1",
  reasonCode: "role_and_scope_match"
}
\`\`\`

Only server-owned policy code may construct this result. A caller cannot submit a decision object. Repositories must reject unknown policy IDs and map recognized IDs to static SQL/projection definitions.

Distinguish policy denial from dependency failure:
- deny / unsupported policy → 403 or scoped 404 according to endpoint disclosure contract;
- authorization dependency unavailable → 503;
- invalid query shape → 400;
- no matching scoped row → 404 or empty list according to established route contract.

Do not return policy internals, hidden field names, SQL fragments or foreign-record existence in client errors.

### 17.10 Owner decisions still open

These are intentionally unresolved; the registry must not guess:
1. Manager contact display name in agency lead list — allow minimal label or omit entirely?
2. Manager task queue — is any narrow queue approved beyond exact-lead handoff inspection?
3. Manager timeline/interaction read — any explicit operational use case and field projection?
4. Manager deal read — agency-wide booked deals, lead-linked deals, or no manager read?
5. Catalogue status editing — may managers record reserved/sold status, and what developer source/evidence/verified timestamp is mandatory?
6. Buyer Matching manager access — read scope and whether any shortlist mutation is ever manager-approved?
7. Custom objects — which object keys are real product requirements, and who owns their policy?
8. Sensitive read audit — which PII, attachment and finance reads require a separate access audit event?
9. Marketing and automation — which roles may inspect, configure, approve and execute?
10. Operations role — what concrete operational responsibility justifies any data access?

### 17.11 Implementation acceptance and sequencing

Before coding:
- owner approves the resource/action/field decisions above;
- map every currently implemented route/method to one action and one object scope;
- map every generic object key to a canonical repository and explicit policy;
- confirm no route or BFF allowlist is widened by registry creation;
- preserve existing first-slice named action map as the baseline, not a source of implied grants.

Implementation order:
1. Add static registry types/validation and unit fixtures without changing route behavior.
2. Register the already-approved lead, contact, task and calendar capabilities.
3. Add explicit deny entries for unsupported manager generic objects and all unsupported roles.
4. Adapt generic records/relation/custom-field repositories to consume reviewed policy IDs.
5. Register finance actions only through finance repository-specific policy adapters; do not route finance through generic CRM SQL.
6. Add deal, catalogue, Buyer Matching, attachment, marketing, automation and notification policies only after the relevant owner decisions.
7. Compare every BFF route/method with Event Core action and repository scope; no automatic exposure.
8. Run the required positive/negative test suite only after the project execution gate is lifted.

**Exit criterion:** every supported resource/action has a named role grant, record scope, field/query policy, write/transition rule, audit requirement and route exposure state. Unsupported combinations deny. The matrix must be reviewable by a product/security owner before any implementation changes.

**Boundary:** this is a documentation and policy-design artifact only. No source code, permission map, SQL, schema, BFF route, UI or runtime behavior is modified. No tests/CI/database/runtime/deployment are run. Project remains \`INTERNAL_ONLY / NOT_RELEASE_READY\`.


## 18. WP-AUTH-DYNAMIC-02 — Repository Policy Adapters

**Status:** target integration contract and source-backed adapter gap analysis. No adapter implementation is approved or changed by this document.  
**Purpose:** connect the WP-AUTH-DYNAMIC-01 server-owned Object/Action Policy Registry to existing domain repositories without replacing their domain SQL, transaction rules or invariants with a generic query engine.  
**Source baseline:** active candidate repository files inspected on \`feature/key-os-phase2-won-milestone-ui\`, including \`crm-record-scope-repository.mjs\`, \`crm-filter-group-sql.mjs\`, \`record-relation-repository.mjs\`, \`lead-scope-repository.mjs\`, \`contact-scope-repository.mjs\`, \`task-scope-repository.mjs\`, \`deal-repository.mjs\`, \`real-estate-catalog-repository.mjs\`, \`buyer-matching-repository.mjs\`, \`crm-attachment-repository.mjs\`, and \`finance-read-model.mjs\`.

### 18.1 Architecture decision: policy adapter, not universal repository

Use a small internal Event Core boundary with five cooperating pieces:

1. **Policy resolver** — resolves trusted principal + server-selected action + canonical resource + operation into an immutable policy decision. It does not execute SQL and does not trust a client-supplied policy ID.
2. **Domain policy adapter** — translates a reviewed policy decision into domain-specific, static SQL predicates, projection allowlists and transaction guards. One adapter per bounded domain or repository family.
3. **Repository** — owns SQL, joins, row locks, optimistic concurrency, idempotency, domain validation, state transitions and atomic audit.
4. **Route/action boundary** — chooses the action from the matched server route/method and independently applies mutation integrity and BFF exposure.
5. **Audit context** — passes trusted actor, action, resource and request correlation to the repository; the repository emits the domain event in the same transaction as the mutation when required.

The adapter must not:
- accept arbitrary SQL, table names, column names, scope expressions or role strings from a request;
- turn a policy decision into a client-controlled query fragment;
- replace domain-specific SQL with a reflection-driven ORM or generic authorization query builder;
- perform an authorization SELECT and then allow an unrestricted second query (TOCTOU);
- infer permission from UI visibility, metadata visibility, route existence or repository constructor presence;
- silently broaden scope when a resource/action adapter is missing.

### 18.2 Internal contracts

Target interfaces are conceptual contracts, not current exported functions:

\`\`\`js
const decision = await policyResolver.resolve({
  principal: trustedPrincipal,
  action: routeAction,
  resource: { type: "task", id },
  operation: "read"
});
const scope = taskPolicyAdapter.forRead(decision);
return taskRepository.getById(trustedPrincipal, id, { policy: scope });
\`\`\`

Required properties:
- Principal is the immutable principal resolved by the server; never reconstruct it from body/query/header role fields.
- Route action is a constant selected by the route handler. Callers cannot choose a more privileged action.
- Resource type and object key are canonical allowlisted values.
- The resolver returns an immutable decision with policy version, action, scope/projection/query/write policy IDs and denial reason code for internal audit/diagnostics.
- Adapters accept only decisions whose action/resource/operation match the adapter method.
- Repository methods fail closed if a required policy context is absent, malformed, stale, unsupported or mismatched.
- No repository should accept a raw \`scopeSql\`, SQL fragment or arbitrary list of columns from the policy resolver.
- Database errors and authorization dependency failures remain distinguishable from ordinary deny decisions.

### 18.3 Adapter boundaries and ownership

| Adapter | Repositories / surfaces | What the adapter owns | What remains repository-owned |
|---|---|---|---|
| \`LeadPolicyAdapter\` | lead scope, lead assignment, lead search | Agent assigned vs manager agency scope; manager-safe projection; approved query fields | Lead joins, assignment version, handoff transaction, audit |
| \`ContactPolicyAdapter\` | contact scope/search, lead-creation contact lookup | Agent via-assigned-lead; narrow manager create-from-contact exception; no general manager contact detail | Contact matching, duplicate detection, link integrity |
| \`TaskPolicyAdapter\` | task scope/status, operations overview | Agent task visibility; narrow manager handoff; manager queue deny | Task row lock, transition graph, version check, audit |
| \`ActivityPolicyAdapter\` | interactions, timeline, showing feedback | Assigned-lead visibility; manager read deny unless explicitly approved | Activity creation, append-only timeline, feedback lifecycle |
| \`DealPolicyAdapter\` | booking, deal lifecycle, deal documents | Agent booking/current-lead scope; manager actions only when explicitly granted | Booking idempotency, booking-agent validation, lifecycle sequence, signed-state invariants |
| \`CataloguePolicyAdapter\` | developers/projects/properties | Explicit catalogue read/write action and agency scope | Canonical identity, field normalization, status provenance, history |
| \`BuyerMatchingPolicyAdapter\` | buyer requirements and shortlist | Exact lead scope and named requirement/shortlist actions | Matching evaluation, row locks, shortlist transition constraints, concurrency |
| \`AttachmentPolicyAdapter\` | attachment list/upload/download/review/delete | Parent resource scope plus operation and evidence class | Storage, scanning, clean-state, immutable evidence and retention |
| \`DynamicRecordPolicyAdapter\` | generic records, custom fields, relations | Object-specific scope/projection/query/write capabilities | Static object SQL descriptors, query compilation, transactional writes |
| \`FinancePolicyAdapter\` | finance read model and finance write repositories | Explicit finance action + agency/account/deal/agent/period scope | Financial arithmetic, account reconciliation, transfer pairing, idempotency, evidence and audit |
| \`CalendarPolicyAdapter\` | events, attendance, showing actions | Participant/assigned/manager action scope | Calendar state machine, attendance corrections and event audit |
| \`MetadataPolicyAdapter\` | object/field/relation metadata, layouts/widgets, saved views | Configuration actions and role-visible schema descriptors | Metadata versioning, schema integrity and safe replay |

These are logical boundaries; implementation may share small pure helpers. Do not create a service per row or introduce network calls between adapters.

### 18.4 Source-backed integration findings

#### A. Generic records — highest-priority adapter

Current \`crm-record-scope-repository.mjs\` defines static object descriptors for contacts, tasks, interactions and deals, but each descriptor has a broad \`managerScope\` that checks only that the principal is an active manager. The list query selects manager scope instead of the assigned-record scope. The same broad role test is reused in related-field sort/filter branches.

Current query capabilities expose native fields, custom fields and relation fields to columns, filters, sorts and group-by. Field metadata visibility is checked for custom fields, but it does not repair the missing parent record scope. Manager related-field branches also use active-manager existence checks rather than target-object scope.

**Required adapter behavior:**
- resolve object-specific scope before building the query;
- for contacts/tasks/interactions/deals, manager default is deny unless an explicit approved action/scope is registered;
- never use a generic manager scope as a substitute for object authorization;
- authorize native projection and query capabilities independently;
- apply the exact same row predicate to list, get, count, grouping, aggregate, sort subqueries and pagination;
- for related fields, authorize source row, target row and target field independently;
- for custom values, authorize parent row first, then field visibility/capability;
- never expose a field through filter/sort/group when it is not readable and explicitly queryable for the actor.

#### B. Relations

Current \`record-relation-repository.mjs\` validates that both source and target records are visible on relation creation. However, manager visibility is currently an active-manager existence check for every configured object. Relation reads separately authorize the lookup record and related rows, but use the same broad manager shortcut and return projections that can include contact PII and task content.

**Required adapter behavior:**
- relation metadata visibility does not grant record visibility;
- source record and target record must each pass their own object policy;
- related projection fields must pass target object's field policy;
- relation traversal must use the exact same target scope as direct object reads;
- create/delete relation actions require a named action and both endpoint scopes in the same transaction;
- relation metadata configuration authority remains separate from data access.

#### C. Leads and contacts

Current lead repository has separate agent and manager methods, but manager list and detail projections include contact name, phone and email. This is already identified as a D-05 mismatch in WP-AUTH-CRM-00.

**Required adapter behavior:**
- agent lead adapter retains approved assigned-lead contact workflow;
- manager lead adapter returns agency lead projection without phone/email and, until owner decision, without contact display name;
- manager contact lookup is available only through \`lead.create_from_existing_contact\` for the create flow;
- the narrow lookup must not be reusable as a generic contact search/detail endpoint;
- manager lead filters/sorts/grouping cannot use hidden contact fields.

#### D. Tasks and operations

Current task repository enforces agent task visibility with SQL and checks status changes under row lock; transition policy is separately injected. The operations overview surface currently requires the WP-AUTH-CRM-00 aggregate-only correction.

**Required adapter behavior:**
- preserve agent scope: assigned to actor OR linked lead currently owned by actor, per D-07;
- manager may inspect only open tasks linked to the exact lead being reassigned, solely to select an eligible handoff recipient;
- no manager agency-wide task list/detail until a dedicated action and field projection are approved;
- task transition action and repository row scope remain separate gates;
- transition policy is checked against the locked current row, and update uses version/concurrency protection;
- aggregate workload signals must not carry task IDs, titles, descriptions, contact labels or individual due records.

#### E. Catalogue and Buyer Matching

Current catalogue repository validates agent/manager roles, allows catalogue reads and manager-only create/update, but those role checks are not equivalent to explicit named actions. Current Buyer Matching repository's lead lock permits manager access to any lead in the agency and agent access to assigned leads; the manager-wide rule is broader than an approved Buyer Matching scope. The UI/BFF write gates remain closed as recorded in sections 9–10.

**Required adapter behavior:**
- catalogue read uses explicit \`catalogue.read\` capability and agency catalogue scope;
- catalogue create/update requires separate named actions and manager scope, plus source/evidence policy for availability status;
- Buyer Matching manager access remains deny until owner approves a precise read scope;
- Buyer Matching writes remain deny until named actions, request idempotency and optimistic concurrency are designed;
- adapter does not alter match ranking, property availability ownership or booking lifecycle.

#### F. Attachments

Current attachment repository checks parent resource scope, scan state and evidence class, but parent authorization contains broad manager access to lead/contact/deal/property. Upload intent and deletion writes are manager-only at repository level; the named action inventory and BFF/UI gates are not aligned.

**Required adapter behavior:**
- inherit exact parent scope, not role-wide parent existence;
- distinguish list/read, upload-intent, upload-complete, download, review, link-to-deal and delete actions;
- signed-contract and commission-basis evidence remain protected from deletion;
- clean scan state and private storage remain mandatory for downloads;
- action registry and BFF allowlist must be aligned before enabling any upload/review/delete path.

#### G. Finance

Current \`finance-read-model.mjs\` requires injected \`authorizeReadFinance\` and \`authorizeReadDealFinance\` policies and executes reads inside a repeatable-read snapshot. This is a useful domain-specific boundary and should be retained, not replaced by generic CRM record policy. The read model includes agency-wide snapshots and financial details, so the injected policy must constrain the exact purpose, actor, date range, account and deal scope.

**Required adapter behavior:**
- finance adapter bridges named finance actions to finance-specific injected policies;
- finance repository continues to own account/currency/reconciliation/commission/evidence semantics;
- CRM lead/deal read permission never grants finance data access;
- KEY OS is not a bank or independent payment processor: bank execution remains with the bank/provider; KEY OS finance is management, operational recordkeeping, integration and reconciliation;
- do not expose balances, movements, compensation, bank references or commission evidence through generic CRM records or generic relation traversal.

### 18.5 Policy-to-SQL compilation contract

Adapters must not return arbitrary SQL text. Each repository owns a finite map of recognized policy IDs to static predicate builders. A predicate builder accepts a validated immutable context and returns a parameterized predicate plus bound values in a repository-local type.

Illustrative shape (not an implementation commitment):

\`\`\`js
const scope = taskPolicyAdapter.resolveReadScope(decision);
const result = await db.query(sqlBuiltFromStaticTaskDescriptor, [
  principal.userId, taskId
]);
\`\`\`

Required invariants:
- static table/column identifiers only;
- bound user/resource/filter values only;
- no client-supplied SQL identifiers;
- no policy-selected table or arbitrary join;
- policy ID must be in the repository's static allowlist;
- scope predicate must be in the same SQL statement as the data access;
- count, group, sort subquery and page queries must apply equivalent scope;
- write scope must be rechecked in the mutation transaction after locking the target row;
- a failed/unknown adapter returns deny; it never falls back to role-only scope.

### 18.6 Field and query adapters

A repository must resolve a field capability before it accepts a field in any of these positions:
- SELECT projection;
- WHERE filter or nested filter;
- ORDER BY or related-field sort;
- GROUP BY, aggregate or count dimension;
- relation traversal or widget expansion;
- custom field read/write;
- saved-view replay.

The adapter returns a canonical field key from a server-owned map, not a SQL expression. The repository translates that key to a trusted expression. A field's capabilities are independent booleans: \`readable\`, \`filterable\`, \`sortable\`, \`groupable\`, \`relationReadable\`, \`writable\`. All default false. A hidden field cannot leak through empty/not-empty tests, result counts, sort order, group labels, relation cardinality or saved-view behavior.

For custom fields:
1. authorize parent object and row;
2. resolve active custom field metadata for the exact object;
3. apply role/actor field visibility;
4. check the specific operation capability;
5. query/update only the authorized record and field;
6. include the same checks in bulk reads and saved-view execution.

### 18.7 Transaction and consistency rules

- Read: scope is embedded in the actual query; if several queries form a page/snapshot, all use the same policy decision/version and same scope.
- Write: begin transaction; lock the authoritative parent/target row; revalidate actor, action, scope and current state; apply domain validation; update with version/concurrency predicate; write audit in the same transaction; commit.
- Cross-resource mutation: authorize every endpoint/parent inside the same transaction before insert/update/delete.
- Idempotent command: key is stable across retries and bound to actor + command + canonical payload; exact replay returns the prior result; changed payload under same key conflicts.
- Optimistic concurrency: mutable configuration and editable records must use expected version or an explicit documented last-write-wins decision. Row locking alone does not prevent stale-form overwrite.
- Policy version: a decision created before a long-running transaction must not silently authorize a materially changed policy; policy version is captured and checked at the operation boundary.
- Audit: record trusted actor, named action, resource, outcome and request correlation; never log raw session secrets or sensitive file contents.

### 18.8 Composition and failure behavior

The application composition root selects the resolver and domain adapters and injects them into repositories/handlers. A repository must not instantiate a permissive default policy internally.

| Condition | Required result |
|---|---|
| Missing resolver/adapter | Deny; fail closed |
| Unknown object/action/scope/field | Deny |
| Principal inactive/invalid | Deny |
| Role allowed but row scope fails | Deny / scoped not-found per route contract |
| Field readable but filter/sort not approved | Reject query; no fallback |
| Source visible, target relation not visible | Omit/deny related result according to endpoint contract; never leak target |
| Authorization service/policy dependency unavailable | 503; no permissive fallback |
| Mutation integrity fails | Reject before action authorization and repository mutation |
| BFF route/method absent | Not exposed, regardless of internal repository capability |

Do not create a new network authorization service. The resolver and adapters are in-process modules inside Event Core, with repository-local SQL enforcement.

### 18.9 Migration sequence

1. Freeze baseline: keep current first-slice policy map and record exact existing repository scopes; do not widen any role.
2. Define types and contracts: static object/action/scope/projection/query/write policy identifiers, decision validation and immutable request context. No route changes.
3. Add characterization fixtures: author positive/negative policy and SQL-scope cases from the documented owner decisions. Do not execute while project execution gate is closed.
4. Lead/contact/task adapters: implement manager-safe lead projection first (WP-AUTH-CRM-00), then agent task/lead scope and narrow manager handoff. Preserve contact-create exception.
5. Dynamic-record adapter: replace broad manager fallback; separate object policy, row scope, field/query capabilities; fix related-field and custom-field parent scope.
6. Relation adapter: enforce source + target + field authorization; align relation reads with direct object scope.
7. Domain adapters: calendar, deal, catalogue, Buyer Matching, attachment, finance, marketing, automation and notification only after owner-approved action/scope contracts.
8. Route/BFF parity: compare every method/path/action/repository scope; leave unapproved routes disabled.
9. Observability and audit: add policy-version/action/resource outcome correlation without logging secrets or unnecessary PII.
10. Enablement gate: only after code review, owner sign-off, required positive/negative tests and the project's separate execution authorization.

### 18.10 Acceptance matrix (authored, NOT RUN)

| Scenario | Expected result |
|---|---|
| Agent reads own assigned lead | Allow approved projection |
| Agent reads another agent's lead | Deny |
| Manager reads agency lead | Allow D-05 safe projection only |
| Manager generic contact detail | Deny |
| Manager contact lookup for lead creation | Allow only exact named action and narrow lookup projection |
| Agent reads task assigned to self | Allow |
| Agent reads task linked to own lead | Allow |
| Agent reads unrelated task | Deny |
| Manager opens agency-wide task queue | Deny |
| Manager inspects open task for exact reassigned lead handoff | Allow only approved minimal fields |
| Manager generic dynamic contacts/tasks/interactions/deals list | Deny absent explicit object policy |
| Manager filters/sorts by hidden phone/email | Reject |
| Agent relation to visible lead but hidden contact target | No contact projection |
| Custom value read without parent-row scope | Deny |
| Saved view contains now-hidden field | Reject/revalidate under current policy |
| Finance action with CRM-only permission | Deny |
| Finance manager action without account/deal/period scope | Deny |
| Unknown action/scope/object/field | Deny |
| Missing adapter or policy dependency failure | Fail closed; dependency failure reported as unavailable |
| BFF method not allowlisted | Not exposed |

### 18.11 Dependencies and exit criteria

Required predecessor work:
- WP-AUTH-CRM-00 manager PII and aggregate-only operations projection;
- WP-AUTH-DYNAMIC-01 Object/Action Policy Registry;
- owner decisions in sections 17.10 and 18.4 where behavior is not yet approved.

Exit criteria:
- every repository entry point has an explicit adapter contract and no role-only fallback;
- every query path applies the same authorized row scope, including count/group/sort/relation/custom-field/saved-view/widget paths;
- source and target relation scopes are independently enforced;
- field capabilities cover projection and all query side channels;
- domain-specific transactions, idempotency, concurrency and audit remain repository-owned;
- finance remains a distinct domain and does not become bank execution inside KEY OS;
- route/BFF/UI exposure remains closed until named actions and scope are approved;
- all positive/negative acceptance cases are authored and later executed only after the project execution gate is lifted.

**Boundary:** this is a documentation-only architecture and integration plan. No production source, schema, migration, BFF route, UI or permission behavior is modified. No tests, CI, runtime, browser, database, migrations or deployment are run. Project remains \`INTERNAL_ONLY / NOT_RELEASE_READY\`.


## 19. WP-AUTH-DYNAMIC-03 — Query & Field Authorization

**Status:** source-backed query/field security contract and implementation sequence. Documentation only; no source behavior changed.  
**Purpose:** ensure that a principal cannot learn a field or record through any query capability when direct projection is not authorized. Authorization applies to *how* a field is used, not only whether its value is returned in a visible column.  
**Source baseline:** active candidate branch files inspected: \`crm-record-scope-repository.mjs\`, \`crm-filter-group-sql.mjs\`, \`record-relation-repository.mjs\`, \`object-field-metadata-repository.mjs\`, and \`crm-saved-view-repository.mjs\`.

### 19.1 Core rule

A field is not simply "visible" or "hidden". Each actor/resource/field tuple has independent capabilities:

- \`readable\`: may return the field value;
- \`filterable\`: may use it in a predicate;
- \`sortable\`: may influence row order;
- \`groupable\`: may influence buckets and aggregate counts;
- \`aggregatable\`: may use it in count/distinct/min/max/sum/average operations where the data type permits;
- \`relationReadable\`: may traverse a relation and read the target field;
- \`searchable\`: may use it in global or object search;
- \`writable\`: may create/update the field through an independently authorized mutation.

Every capability defaults to false. A role label or metadata visibility flag is not a capability grant. A capability is granted only by the server-owned Object/Action Policy Registry for the exact resource, action, principal class, field and operation.

**Non-interference requirement:** if an actor is not authorized to read a field, that field must not influence any observable response for that actor—not values, result membership, counts, ordering, group labels, empty/not-empty state, relation cardinality, error differences or saved-view output.

### 19.2 Source-backed findings

#### A. Native fields and shared capabilities

In \`crm-record-scope-repository.mjs\`:
- \`CRM_RECORD_QUERY_CAPABILITIES\` is generated from a shared object field list and grants the same columns/filters/sorts/groupBy field sets to both supported roles.
- Native contact fields include \`name\`, \`phone\`, \`email\`; task fields include \`title\`, \`description\`, \`status\`, \`priority\`, \`due_at\`; deal fields include booking/project/property/booking-agent attributes.
- \`listAvailableColumns\` marks native columns sortable, groupable and filterable. This is not actor/action-specific field authorization.
- The generic manager scope for contacts/tasks/interactions/deals remains the active-manager existence check documented in sections 15 and 18.
- Related sort branches use a manager-active check instead of the target object's approved row scope.

#### B. Filter compiler and related-field predicates

In \`crm-filter-group-sql.mjs\`:
- The compiler validates fields against a supplied field map and binds values, which is a useful SQL-injection boundary.
- However, its context accepts a role string and uses a manager-active check in related-object predicates instead of target-object authorization.
- Custom-field visibility checks \`agentVisible\` / \`managerVisible\`, but do not themselves prove the parent record is within the actor's row scope.
- A related-field filter can affect whether a source record appears even if the target field must not be visible to the actor.

Therefore safe identifier mapping and parameter binding are necessary but insufficient: the compiler must receive an already validated field capability and a target-object row-scope policy.

#### C. Saved views

In \`crm-saved-view-repository.mjs\`:
- Saved-view definitions have static object-level columns, filters, sorts, groupBy and extension capabilities.
- Contact saved-view configuration includes phone and email in column/sort/filter sets; task and deal views have their own static lists.
- Custom and related field extensions are enabled in the configuration.
- Definition-time validation does not replace execution-time authorization. A view can outlive a role change, field policy change, record reassignment, relation change or metadata change.

Every execution must therefore revalidate the saved definition under the current actor, current row scope, current field capabilities and current target relation scope. A saved view is a query preference, never an authorization grant.

#### D. Metadata and custom fields

In \`object-field-metadata-repository.mjs\` and generic record value paths:
- Role-visible metadata controls presentation, but is not a substitute for parent record authorization.
- Custom field values can be read in single and bulk paths; every record in the batch must pass the same object row policy before values are returned.
- Field visibility must be checked after parent record scope, and field operation capability must be checked separately.
- Metadata configuration permission does not imply access to records or values.

### 19.3 Canonical field-policy decision

The authorization layer resolves a canonical descriptor from a server-owned registry:

\`\`\`js
{
  object: "contacts",
  field: "phone",
  capabilities: {
    readable: false,
    filterable: false,
    sortable: false,
    groupable: false,
    aggregatable: false,
    relationReadable: false,
    searchable: false,
    writable: false
  }
}
\`\`\`

This is an illustrative deny descriptor, not a literal role policy for all actors. Actual capabilities are defined per approved action and actor scope. The client never supplies the capability map, SQL expression, table, join or policy ID.

The repository maps canonical field keys to static SQL expressions. A field key unknown to the exact object/action is rejected. The compiler must not silently drop an invalid field or replace it with a default.

### 19.4 Capability matrix by query operation

| Query operation | Required capability | Additional authorization |
|---|---|---|
| Select/column | \`readable\` | Row scope for every returned record |
| Filter \`eq\` / \`contains\` | \`filterable\` | Operator and value type allowed for field |
| Filter \`empty\` / \`not_empty\` | \`filterable\` | Must not reveal hidden-field presence |
| Sort | \`sortable\` | Same row scope; stable tie-breaker |
| Group-by | \`groupable\` | Group labels and counts must be authorized |
| Aggregate | \`aggregatable\` | Function/type allowlist and scoped input rows |
| Relation projection | \`relationReadable\` + target \`readable\` | Source and target row scope independently |
| Relation filter/sort/group | Target \`filterable\` / \`sortable\` / \`groupable\` | No target cardinality or existence side channel |
| Global search | \`searchable\` | Search result record scope and field projection |
| Custom-field read | \`readable\` | Parent row scope first, then current field visibility |
| Custom-field write | \`writable\` | Named write action, parent scope, validation and transaction |
| Saved-view replay | Each capability required by stored operation | Revalidate current actor and all referenced resources |

### 19.5 Operator and type policy

Field capability alone does not authorize every operator. The registry must define allowed operators by field type and action.

Safe baseline:
- text: exact equality and bounded contains only when explicitly granted;
- phone/email: exact matching only when explicitly granted; no generic contains or global search by default;
- dates: approved comparison operators and bounded ranges;
- numbers/currency: typed comparisons; currency values never mixed across currencies without explicit normalized semantics;
- enum/status: allowlisted equality/in-list operations;
- long text/notes: no filter/sort/group/search by default;
- identifiers, actor IDs and internal references: no user-visible filtering/sorting unless a named workflow requires it;
- empty/not-empty: treated as a data disclosure operation and denied unless explicitly granted.

No implicit coercion from arbitrary JSON to text should be used to bypass type restrictions. Values are normalized and validated before binding. Wildcards, maximum value length, list length, date range, nesting depth and query cost are bounded per field/operator.

### 19.6 Row scope must survive every query shape

The same object row-scope predicate must constrain:
- initial page selection;
- total count and cursor/offset pagination;
- next-page existence and has-more indicators;
- grouped result rows and group counts;
- aggregate and distinct queries;
- sort subqueries and relation-value subqueries;
- nested AND/OR filter branches;
- custom field existence predicates;
- relation EXISTS/NOT EXISTS predicates;
- widget data requests and record-page expansions;
- exports and bulk reads if introduced;
- saved-view execution and global search.

A query is not safe if its visible page is scoped but its count, group totals, sort key, relation subquery or export query is broader. The query compiler should produce one validated query plan consumed by all repository query paths, while each repository retains control over static SQL and domain joins.

### 19.7 Relation non-interference

A relation is a two-resource authorization problem:
1. authorize source object and source row;
2. authorize relation metadata for the exact operation;
3. authorize target object and target row;
4. authorize target field and operation;
5. only then return or use the related value.

If target access is denied, the endpoint must not disclose whether the target exists, its count, labels, sort position or matching status. The API must use a consistent response contract for denied and absent related records, subject to existing not-found/forbidden semantics.

For inverse relations, source/target roles reverse, but both object policies still apply. Relation metadata visibility or configuration rights never imply data access. Related filter/sort/group paths must call the same target policy as direct target reads; they cannot maintain their own role-specific shortcut.

### 19.8 Saved-view and widget replay

At every execution (not only save time):
- validate the saved view's object and view type;
- validate every selected column using \`readable\`;
- validate each filter and operator using \`filterable\`;
- validate each sort using \`sortable\`;
- validate grouping and aggregates using their separate capabilities;
- revalidate custom fields against current active metadata and parent scope;
- revalidate relation key, target object, target row and target field;
- reapply current record scope to page, count, grouping and relation subqueries;
- reject or require user repair if any stored element is no longer authorized.

Do not silently remove a forbidden filter or sort: doing so changes the meaning of the view and can return a broader result set. Do not silently substitute another field. Return a stable \`saved_view_requires_repair\` class error without naming sensitive field values. Widgets must request their data through the same secured repository path; a widget registry entry is not a bypass.

### 19.9 Query plan and compiler boundary

Recommended in-process sequence:
1. Resolve trusted principal and server-selected named action.
2. Resolve canonical object and record scope.
3. Normalize request shape and enforce complexity limits.
4. Resolve every referenced field and operation capability.
5. Resolve custom metadata and relation target policy.
6. Build a typed query plan containing canonical field keys, validated operators, normalized values, scope IDs and policy version.
7. Repository compiles the plan using static SQL maps and bound parameters.
8. Apply scope to every query branch and execute within the appropriate snapshot/transaction.
9. Project only authorized fields and return no hidden-field diagnostics.
10. Audit the action/resource/policy version without recording sensitive query values unnecessarily.

The query plan is an internal typed value, not client JSON and not SQL. It must be immutable after validation. It cannot contain raw SQL or client-selected identifiers.

### 19.10 Side-channel and abuse controls

- Reject unauthorized field references before database execution; do not reveal whether the field exists.
- Keep error classes stable for unknown, hidden and non-queryable fields.
- Bound page size, offset/cursor depth, filter count, nested group depth, sort count, relation expansion count, custom columns and value lengths.
- Add statement timeout / query budget appropriate to the existing runtime; do not introduce unbounded recursive relation expansion.
- Avoid expensive unindexed contains queries on PII and notes.
- Prevent inference via counts, group totals, ordering, null checks, duplicate detection and relation existence.
- Apply rate limits and audit to sensitive search capabilities where the owner approves them.
- Do not log raw phone/email/search terms or sensitive notes in authorization diagnostics.
- Ensure timing differences do not become an obvious existence oracle where practical; do not promise constant-time database queries.

### 19.11 Acceptance matrix (authored, NOT RUN)

| Scenario | Expected result |
|---|---|
| Agent reads an authorized lead phone under assigned-lead policy | Allow only approved lead/contact projection |
| Manager lead list requests contact phone/email | Omit/deny per approved safe projection |
| Manager filters by hidden phone/email | Reject before query |
| Manager sorts by hidden contact name/phone | Reject before query |
| Manager groups by hidden contact field | Reject; no group labels/counts |
| Manager uses empty/not-empty on hidden field | Reject; no presence oracle |
| Manager uses related contact field through relation filter | Deny unless target row and field capabilities explicitly allow |
| Actor reads source but not target record | No target value, existence or count disclosure |
| Actor can read field but cannot sort it | Projection allowed; sort rejected |
| Actor can filter but cannot read field | Only if explicit policy approves this unusual case; otherwise default deny |
| Saved view references field no longer authorized | Stable repair error; no silent filter removal |
| Saved view references reassigned lead | Current row scope is reapplied |
| Widget requests related data | Same policy as direct repository access |
| Custom field value bulk read includes out-of-scope record | Out-of-scope record omitted/denied; no value returned |
| Hidden field used in aggregate/distinct | Reject |
| Unknown/hidden field names | Indistinguishable safe validation failure |
| Nested OR branch references unauthorized field | Reject entire query; do not ignore branch |

### 19.12 Implementation work packages and order

**WP-AUTH-DYNAMIC-03A — Capability schema and registry**
- Define field capability types and operator/type allowlists.
- Separate policy descriptors from UI metadata.
- Add role/action/object/field registry entries only for owner-approved capabilities.
- Default all unspecified capabilities to false.

**WP-AUTH-DYNAMIC-03B — Query normalization and typed plan**
- Normalize flat and nested filters, columns, sorts, grouping, aggregate and relation references.
- Reject unauthorized fields/operators before SQL execution.
- Preserve current bounded complexity limits or tighten them; do not widen them without query-cost review.

**WP-AUTH-DYNAMIC-03C — Compiler integration**
- Remove role-based target shortcuts from related-field filter/sort branches.
- Inject validated target scope and field capability into relation query compilation.
- Ensure row scope applies to count/group/sort/page and every subquery.
- Keep SQL identifiers static and values bound.

**WP-AUTH-DYNAMIC-03D — Custom fields and metadata**
- Parent-row scope before custom value lookup, including bulk paths.
- Field capability checked after metadata visibility.
- Metadata presentation settings cannot grant query or write rights.

**WP-AUTH-DYNAMIC-03E — Saved views, widgets and search**
- Revalidate current actor policy at every execution.
- Reject invalidated saved definitions rather than broadening them.
- Route widgets and search through secured query plans.

**WP-AUTH-DYNAMIC-03F — Non-interference verification**
- Author paired tests where one actor can see a field and another cannot.
- Verify identical safe response behavior for absent vs hidden records/fields.
- Cover filters, counts, groups, sorts, relation paths, custom fields, bulk values, saved views and widgets.
- Do not execute tests until project execution gate is explicitly lifted.

### 19.13 Priority and exit criteria

Priority order:
1. Manager contact PII query paths (phone/email/name) and generic manager object scope.
2. Manager related-field filter/sort/group bypass.
3. Custom-field parent scope in single and bulk reads.
4. Saved-view replay and widget expansion.
5. Aggregate/count/distinct/global search and any export surfaces.

Exit criteria:
- every field capability is explicit, action-scoped and defaults deny;
- query compiler receives typed authorized field references, not role strings as authorization;
- all query branches apply current row scope;
- relation operations independently authorize source, target and target field;
- hidden fields cannot influence counts, grouping, sorting, empty checks or search;
- saved views/widgets revalidate at execution and never broaden when a field becomes forbidden;
- custom field reads and writes enforce parent row scope first;
- positive/negative non-interference cases are authored and later executed under the separate project gate.

**Boundary:** documentation-only. No production source, schema, migration, BFF route, UI or permission behavior changed. No tests, CI, runtime, browser, database, migrations or deployment were run. Project remains \`INTERNAL_ONLY / NOT_RELEASE_READY\`.


## 20. WP-AUTH-DYNAMIC-04 — API Contract & Route Enforcement

**Status:** source-backed route/BFF contract audit and implementation plan. Documentation only.  
**Purpose:** make the HTTP surface a closed, auditable projection of approved named actions and repository policy. A route is not authorized merely because it falls under \`/api/crm\`, exists in Event Core, is forwarded by the BFF, or has a UI control.

### 20.1 Route authorization invariant

Every externally reachable route/method must have one explicit contract row containing:

1. canonical route template and HTTP method;
2. authentication requirement and trusted principal source;
3. named action (or explicit public/auth-only classification);
4. resource type and resource identifier derivation;
5. row-scope adapter and field/query projection;
6. request schema, query allowlist and mutation-integrity requirement;
7. repository method and transaction/idempotency guarantees;
8. response schema and information classification;
9. BFF exposure decision;
10. UI exposure decision and owner approval reference.

Unknown path, method, action, resource type, role, query parameter or body property fails closed. Namespace membership is routing hygiene only; it is not an authorization decision.

### 20.2 Source-backed HTTP structure

Inspected active branch:
- \`apps/event-core/server/src/crm-http.mjs\`
- \`apps/local-admin/src/event-core-auth-proxy.mjs\`
- \`apps/event-core/server/src/authz.mjs\`
- UI route call sites and existing \`CRM_UNAPPROVED_WRITE_GATES\` from prior audit.

Findings:
- \`crm-http.mjs\` first uses a broad \`isCrmPath\` prefix/namespace predicate, then resolves the principal and dispatches through explicit path/method branches. The namespace predicate must never be treated as the route allowlist.
- Many branches correctly reject unsupported methods and validate query/body keys. This is a useful baseline, but the rules are distributed across a large handler.
- Named-action checks are present on selected flows (e.g. deal document items, recontact task, showing feedback, attachments, selected lead operations). Other branches rely on role checks or repository checks and do not consistently call a named action.
- \`authz.mjs\` explicitly documents named action authorization as separate from repository record/field scope. Its current \`KEY_OS_FIRST_SLICE_ACTION_POLICY\` is a narrow first-slice list; it does not contain all route actions currently referenced or implied by the HTTP handler.
- The active auth module comments that the active server entrypoint intentionally does not mount employee-auth or CRM handlers pending security/release acceptance gates. Source presence is not evidence that the route is live or deployable.
- BFF \`CRM_ROUTES\` is a separate explicit route/method/query allowlist. Its matching is path-template based and rejects methods not listed. It also checks raw path canonicalization before forwarding, bounds request/response sizes, and applies mutation protection for non-GET requests. These controls do not replace Event Core authorization.
- BFF and Event Core route inventories are not identical. A route can exist in Event Core but be intentionally unreachable through the BFF, or be forwarded by the BFF while Event Core denies it at a later gate.

### 20.3 Confirmed BFF / Event Core asymmetries

The following are source-level contract discrepancies, not approval to enable anything:

| Surface | BFF allowlist | Event Core handler | Contract disposition |
|---|---|---|---|
| Catalogue collection | GET only | GET, POST | Keep writes closed at BFF until named action, owner approval and repository policy are complete |
| Catalogue item | No item PATCH route in inspected BFF list | PATCH | Keep unreachable; add only after explicit status-evidence policy |
| Attachment upload intent | POST allowed | POST requires \`attachment.upload\` | BFF exposure does not make it functional; action missing from current first-slice policy and repository write scope is manager-only |
| Attachment upload completion | POST allowed | POST requires \`attachment.upload.complete\` | Same; explicit action missing from current policy |
| Attachment review | Review queue GET allowed; review POST absent | Review POST exists and checks \`attachment.review\` | Do not expose until action policy and manager-only repository scope are reconciled |
| Attachment delete | DELETE absent | DELETE exists and checks \`attachment.delete\` | Keep BFF closed; add only after action/policy approval |
| Generic record list/detail/columns/relations | GET allowed | GET implemented | Reachable read surface; must inherit WP-AUTH-DYNAMIC-01..03 policy, not role-only manager checks |
| Generic record details PATCH | Absent | PATCH task/contact details exists | Keep closed pending named action, field allowlist and repository row scope |
| Saved views | GET only | GET, POST, PATCH, PUT defaults, DELETE | Writes remain unreachable; reads must revalidate query capabilities at execution |
| Metadata relation records | GET allowed | GET, POST, DELETE | Keep relation writes unreachable pending metadata action and both endpoint record scopes |
| Metadata object fields/relations | GET routes allowed | Manager-only metadata write branches exist | BFF keeps configuration writes closed; configuration authority does not imply record access |
| Buyer Matching | GET and suggestions GET | GET plus PUT, shortlist POST/PATCH | Writes intentionally not exposed; retain UI gate and no route expansion |
| Lead booking | No lead-deals POST in BFF list | Event Core POST deal creation exists | Keep closed until \`deal.create\`/booking action is approved and mapped |
| Deal lifecycle | GET/POST exposed | GET/POST implemented; transition checks include specific contract-sign action | Validate each transition action separately; route-level POST is not blanket permission for every transition |
| Operations overview | GET exposed | GET handler returns manager overview | WP-AUTH-CRM-00 aggregate-only correction must precede any manager overview enablement |
| Finance / analytics / KPI / marketing | Several read and write routes explicitly listed | Broad handler surface | Every operation needs domain-specific action and repository scope; \`finance.read\` is not a general write permission |

The BFF must be treated as a second independent gate. A missing BFF route is an intentional deny, not an invitation to add it for parity.

### 20.4 Route families and authorization contracts

The route inventory is grouped by domain. This is a contract baseline; each concrete route and method must be expanded into a machine-reviewable matrix during implementation.

| Route family | Read contract | Mutation contract | Key enforcement |
|---|---|---|---|
| Identity \`/me\`, agents | Authenticated principal; narrow directory fields | Provisioning/deactivation through auth subsystem only | Trusted session + authoritative user; no browser role claim |
| Leads | Agent assigned scope; manager agency scope with D-05 projection | Lead create/update/assign/reassign named actions | SQL scope, field projection, mutation integrity |
| Contacts | Agent through assigned lead; manager only narrow lead-creation lookup exception | Contact changes require explicit action and parent scope | No general manager contact browsing |
| Tasks | Assignee/current lead owner per D-07 | Completion/cancel/handoff exact capability | No manager-wide task list/detail |
| Timeline/interactions | Only approved assigned-lead scope | Interaction record action | No manager timeline read by implication |
| Dynamic records | Object-specific scope and WP-AUTH-DYNAMIC-03 field policy | Explicit command actions only | No generic role-wide manager access |
| Relations | Source + relation + target row + target field | Relation metadata writes separate from data relation writes | Both endpoint scopes |
| Metadata/custom fields | Presentation metadata separate from values | Configuration action separate from record-value write | Parent record scope first |
| Saved views/widgets/search | Revalidate every referenced field and record | Saved view owner/manager CRUD is not data permission | Same query policy as direct request |
| Buyer Matching/shortlist | Explicitly approved lead scope and target inventory fields | Dedicated matching/shortlist action | No inferred write permission |
| Catalogue | Agent/manager read only as approved | Manager catalogue command action plus provenance/evidence rules | No automatic property state change from booking |
| Booking/deal lifecycle | Deal scope distinct from lead read | Deal create and each lifecycle transition separately authorized | Idempotency, state transition and audit |
| Attachments | Parent scope + clean-state download | Upload, completion, review, delete separate actions | Private storage, scan state and evidence retention |
| Calendar/attendance/feedback | Calendar scope is not feedback/timeline scope | Each event/attendance/feedback command separate | Exact event/lead/property relationship |
| Finance | Manager read model under \`finance.read\` | Separate commission/expense/movement/compensation actions | KEY OS finance is not bank/payment execution |
| Marketing/automation/KPI/operations | Explicit domain-specific read actions | Separate configuration and mutation actions | No generic manager permission |
| Unknown route | Deny | Deny | 404/405/403 according to safe route contract |

### 20.5 Named action coverage and route-level gaps

Current first-slice policy has a limited explicit inventory. Route references and role/repository checks outside that inventory must be reconciled before activation.

Required action naming convention:
- \`<domain>.<resource>.<verb>\` for a single command;
- distinct read actions for sensitive domains and projections;
- separate actions for lifecycle transitions with different authority;
- action resource descriptor must be derived server-side from validated path/body, never trusted from client-supplied owner/team claims.

Minimum action families to resolve:
- dynamic records: \`record.<object>.read\`, plus operation-specific field policy; avoid one broad \`record.read.all\`;
- relations: \`relation.read\`, \`relation.link\`, \`relation.unlink\`, plus both endpoint scopes;
- metadata: \`metadata.read\`, \`metadata.field.configure\`, \`metadata.relation.configure\`, \`metadata.layout.configure\`;
- saved views: \`saved_view.read\`, \`saved_view.create\`, \`saved_view.update\`, \`saved_view.delete\`, \`saved_view.defaults.configure\`;
- attachments: \`attachment.upload\`, \`attachment.upload.complete\`, \`attachment.review\`, \`attachment.delete\`;
- catalogue: \`catalog.read\`, \`catalog.create\`, \`catalog.update\` (status provenance and evidence constraints remain separate);
- booking: \`deal.create\` (or owner-approved equivalent) distinct from \`deal.document_item.*\` and lifecycle transitions;
- operations/KPI/analytics/notifications/automation/marketing: explicit read/configure/command actions per data sensitivity and domain;
- Buyer Matching: separate \`buyer_matching.update\`, \`shortlist.add\`, \`shortlist.update\`;
- finance: keep existing per-command actions; do not infer them from \`finance.read\`.

Names above are proposed contract identifiers, not additions to the live policy. Owner approval is required before any action is added.

### 20.6 Method, request and response contract

For every route:
- enumerate allowed methods exactly; no method fallback;
- define accepted query keys per method and reject duplicate/unknown keys;
- define strict body schemas with unknown-key rejection, size limits and type-specific validation;
- require mutation-integrity verification before resource mutation;
- require stable idempotency keys for retryable commands and bind key reuse to the exact normalized payload and actor/resource;
- define optimistic concurrency/version preconditions for mutable configuration/state where stale updates would overwrite work;
- validate resource IDs and derive resource type/ID from the canonical route;
- return only approved projection fields; never return repository rows wholesale;
- set no-store for sensitive CRM responses and do not expose stack traces, SQL, tokens, raw session identifiers or internal policy details;
- make 404/403 behavior consistent with the relevant resource existence policy;
- treat HEAD/OPTIONS/TRACE and method-override headers explicitly; unsupported methods are denied, not implicitly forwarded.

### 20.7 BFF allowlist contract

BFF route table is a security boundary and must remain explicit:
- exact canonical path template;
- exact method set;
- exact query parameter allowlist per method;
- request/response byte caps;
- timeout;
- raw path canonicalization and encoded path rejection;
- origin/host restriction;
- mutation CSRF/integrity enforcement;
- no generic wildcard route and no automatic mirroring of Event Core routes.

A route is eligible for BFF exposure only after its Event Core action and repository policies are approved and its negative tests are authored. Event Core may deliberately contain internal routes not exposed by BFF. Parity means reviewed correspondence, not equal route counts.

### 20.8 Route inventory completion process

Implementation must generate a complete inventory from both route sources and reconcile:
1. parse every Event Core path/method branch, including regex routes and method multiplexing;
2. parse every BFF \`CRM_ROUTES\` entry and method/query set;
3. normalize parameter names to canonical route templates;
4. compare the sets in both directions;
5. attach action, resource, adapter, projection, mutation-integrity and owner decision;
6. classify each difference as intentional deny, approved exposure, missing contract or accidental mismatch;
7. cross-check every UI \`crmRequest\` call against the BFF route table;
8. verify no route is reachable through alternate path normalization, encoded separators, duplicate query keys or method override;
9. mark routes not mounted by the active server entrypoint as source-defined but not live.

This is a static inventory task. It does not authorize running the application, browser, server, integration tests or database.

### 20.9 Acceptance matrix (authored, NOT RUN)

| Scenario | Expected result |
|---|---|
| Unknown CRM path under namespace | Deny; no generic dispatch |
| Known path with unlisted method | 405/deny; no mutation |
| BFF path absent from allowlist | Reject before forwarding |
| Event Core write exists but BFF method absent | Remains unreachable from UI/BFF |
| BFF permits attachment completion but Event Core action absent | Event Core denies; route remains disabled pending policy |
| BFF permits generic record GET | Repository enforces object row and field/query scope |
| BFF permits operations overview | Only aggregate-safe projection after WP-AUTH-CRM-00 |
| Duplicate or unknown query parameter | Reject before repository call |
| Unknown body property | Reject before mutation |
| Invalid/ambiguous resource ID | Reject before action or repository |
| Client supplies owner/role/resource scope fields | Ignore/reject; derive trusted actor and resource server-side |
| Mutation integrity absent/invalid | Reject before mutation |
| Named action missing or policy dependency fails | Deny; no role-only fallback |
| Repository scope dependency fails | Fail closed; do not return unscoped result |
| Route exists in UI but not BFF | UI must not claim action is available; preserve explicit gate |
| Route exists in source but server entrypoint does not mount it | Mark not live; do not claim operational availability |
| Encoded path/dot-segment/backslash alias | Reject before forwarding |
| HEAD/OPTIONS/method override attempts | Explicitly deny unless separately designed and approved |
| Sensitive response | No-store; only approved response projection |

### 20.10 Implementation work packages

**WP-AUTH-DYNAMIC-04A — Static route inventory**
- Extract canonical Event Core route/method inventory.
- Extract BFF path/method/query allowlist.
- Extract UI API call inventory.
- Generate three-way parity report and classify every delta.

**WP-AUTH-DYNAMIC-04B — Route contract registry**
- Define typed route descriptors with action, resource resolver, adapter, request/response schema and BFF exposure.
- Keep route dispatch explicit; do not introduce a wildcard router.
- Reject any route lacking a descriptor.

**WP-AUTH-DYNAMIC-04C — Named action coverage**
- Resolve owner-approved actions for all sensitive reads and writes.
- Remove role-only route authorization where a named action is required.
- Preserve repository row/field scope as an independent gate.

**WP-AUTH-DYNAMIC-04D — BFF synchronization**
- Add/remove BFF methods only after action/scope approval.
- Keep intentionally closed routes closed.
- Add exact query/method contract and canonicalization cases.

**WP-AUTH-DYNAMIC-04E — UI contract alignment**
- Compare UI controls and \`crmRequest\` call sites to enabled routes.
- Disabled/unapproved actions must be visibly unavailable and must not send requests.
- UI visibility is not authorization.

**WP-AUTH-DYNAMIC-04F — Verification and release gate**
- Author route matrix tests for actor/action/resource/field/method/query/body/CSRF failures.
- Verify mounted server composition separately from source route presence.
- Execute only after the project execution gate is explicitly lifted.

### 20.11 Priority and exit criteria

Priority:
1. Keep all currently unapproved writes closed at BFF and UI.
2. Complete route inventory and classify every Event Core/BFF/UI delta.
3. Add missing named action contracts for sensitive read and write surfaces.
4. Align generic records, metadata, relations, saved views and widgets with WP-AUTH-DYNAMIC-03.
5. Reconcile finance, marketing, automation, KPI and analytics by domain.
6. Verify server mount status and release readiness independently.

Exit criteria:
- every route/method has a unique reviewed contract;
- every route has explicit principal, named action, resource resolver, repository adapter and field projection;
- every BFF method/query is intentionally approved and maps to an Event Core contract;
- every UI API call maps to an enabled BFF route or is intentionally disabled;
- all intentional route deltas are documented;
- no generic role-only or namespace-only authorization path remains;
- tests are authored for positive and negative cases, then run only after separate project authorization.

**Boundary:** documentation-only. No production source, schema, migration, BFF route, UI or permission behavior changed. No tests, CI, runtime, browser, database, migrations or deployment were run. The active server entrypoint's mount status remains a separate release gate. Project remains \`INTERNAL_ONLY / NOT_RELEASE_READY\`.


## 21. WP-AUTH-DYNAMIC-05 — UI Capability & Workflow Contract

**Status:** source-backed UI capability audit and target contract. Documentation only; no UI or server behavior changed.  
**Purpose:** make every visible navigation item, tab, widget, field, button and workflow action consistent with the server-owned authorization contract, without treating UI visibility as a security boundary.

### 21.1 Governing principles

1. **Server owns authorization.** The server derives the principal, named action, resource scope and field capabilities. The browser never grants itself access by hiding/showing controls.
2. **UI owns affordance and clarity.** The UI may hide, disable or explain an action based on a server capability response, but every request is independently authorized by Event Core and repository policy.
3. **No role-only inference.** \`role === 'manager'\` or \`role === 'agent'\` is not sufficient evidence that a specific command or data projection is allowed.
4. **No optimistic authority.** A visible control is not proof of permission; a hidden control is not protection against direct requests.
5. **No silent degradation.** If capability data is unavailable, stale, malformed or for a different principal/session, sensitive controls fail closed and the UI explains that permissions could not be verified.
6. **State comes from authoritative responses.** UI state transitions follow successful server responses or refreshed authoritative reads, not local assumptions.
7. **Workflow invariants are server-side.** Client validation improves usability but cannot enforce ownership, status transitions, evidence requirements, concurrency, idempotency or financial/business rules.

### 21.2 Source-backed UI baseline

Inspected active branch \`apps/local-admin/public/app.js\` and BFF \`apps/local-admin/src/event-core-auth-proxy.mjs\`; server action inventory and route findings are recorded in sections 17–20.

Observed patterns:
- UI contains scattered role checks, including manager-only catalogue forms, standard contact/task edit forms, deal booking form, custom-field forms, page-layout editing, shared saved-view controls, automation and workflow panels.
- Lead record tabs are selected through a client role check; the agent and manager tab arrays differ. This is presentation logic, not server permission.
- Widget source enablement includes role checks (e.g. custom-field values are enabled only for manager) and role is part of the client widget cache key. Neither is a replacement for repository scope or field capability.
- The generic object browser derives visible/filter/sort/group choices from a columns response, but has fallback field lists when that response is empty. A fallback list can create an affordance for a field that the server does not authorize.
- Generic record UI can render standard edit forms for manager contacts/tasks, create interactions for agents, and create deals for managers. These controls are not all mapped to currently enabled BFF methods and named actions.
- The operations panel renders task-level queue details (\`title\`, contact name, assignee, due time) as well as workload aggregates. This is inconsistent with D-07 and WP-AUTH-CRM-00 until the server projection is reduced to approved aggregates.
- Calendar UI computes some action affordances from role, responsible-agent identity, attendance and event state. Those are useful hints but the server must independently enforce the exact event/lead relationship and named action.
- Lifecycle UI derives possible next statuses locally and gives manager a special \`contract_signed\` option. Server transition policy remains authoritative; UI must render only server-approved transitions and still handle denial/conflict.
- Attachment upload/review controls exist in UI but are intentionally gated; BFF and Event Core action/repository gaps are documented in sections 11 and 20.
- \`CRM_UNAPPROVED_WRITE_GATES\` blocks selected unapproved writes at the UI boundary. This gate is a temporary safety measure, not the long-term permission architecture.
- Some screens load multiple independent sources and retain partial results on error. The UI must distinguish partial availability from a complete, verified capability set.

### 21.3 Capability response contract

Introduce a read-only capability projection (exact route and named action remain subject to WP-AUTH-DYNAMIC-04 approval). It is a UI hint and contract discovery mechanism, not a bearer grant.

Conceptual response:

\`\`\`json
{
  "principal": {
    "userId": "server-derived",
    "role": "agent",
    "sessionVersion": "opaque-version"
  },
  "policyVersion": "opaque-policy-version",
  "resources": {
    "leads": {
      "list": true,
      "read": true,
      "create": false,
      "update": false,
      "assign": false,
      "fields": {
        "contact_phone": {
          "readable": true,
          "filterable": false,
          "sortable": false,
          "groupable": false
        }
      }
    }
  },
  "workflows": {
    "deal.contract.confirm_signed": {
      "available": false,
      "reasonCode": "not_authorized"
    }
  }
}
\`\`\`

This example is illustrative only; it is not a proposed grant to all agents or a final response schema.

Contract requirements:
- server derives principal and role; ignore client-supplied principal/role;
- return only capabilities relevant to the authenticated user and current application surface;
- include policy/session version or equivalent freshness marker;
- no resource IDs, PII, record counts or sensitive denial details in the capability response;
- distinguish navigation visibility, record projection, query capabilities and command capabilities;
- use stable reason codes such as \`not_authorized\`, \`not_available\`, \`requires_refresh\`, \`policy_unavailable\`; do not leak policy internals;
- response is \`no-store\`; do not persist across logout, account switch or session change;
- capability response failure means deny sensitive affordances, not fall back to role-based defaults;
- capabilities are reloaded after session refresh, account switch, policy-version change and relevant authorization errors.

### 21.4 UI capability model

The UI should consume a normalized capability object with separate dimensions:

| Dimension | Examples | UI behavior |
|---|---|---|
| Navigation | \`leads.open\`, \`catalog.open\`, \`finance.open\` | Show only approved workspaces |
| Resource read | \`lead.read.assigned\`, \`lead.read.agency\` | Load only the approved list/detail surface |
| Field projection | \`contact.phone.read\` | Render only fields present in authorized response |
| Query | filter/sort/group/search capability per field | Offer only server-provided query operations |
| Command | \`lead.assign\`, \`deal.create\`, \`attachment.review\` | Show enabled action or explanatory disabled state |
| Workflow transition | \`deal.contract.confirm_signed\` | Offer only server-approved transition |
| Configuration | layout, metadata, saved-view defaults | Separate configuration authority from record data access |

The UI must not build its own authorization policy from role names. A local role may still be used for cosmetic labels or layout preferences, never as the decisive permission source.

### 21.5 Navigation and workspace matrix

| Workspace / surface | Agent | Manager | Contract notes |
|---|---|---|---|
| Leads | Assigned leads | Agency leads including unassigned | D-05 projection; manager no contact phone/email; display name remains owner decision |
| Lead details | Assigned lead details | Agency lead details with approved projection | Tabs/actions are capability-driven |
| Contacts | Only through authorized assigned lead | No general contact browsing | Narrow contact lookup for lead creation is a separate command flow |
| Tasks | Assignee/current lead owner per D-07 | No general task list/detail | Manager handoff recipient lookup only for exact reassignment workflow |
| Timeline/interactions | Approved assigned-lead scope | No general read absent owner grant | Calendar rights do not imply timeline access |
| Buyer Matching | Approved matching view for authorized lead | Only if separately approved | Manager-wide matching scope is not inferred |
| Catalogue | Approved read surface | Approved read/configuration surfaces only | Writes require catalogue actions and source evidence policy |
| Deals | Explicit deal scope | Explicit manager deal scope | Lead access does not automatically grant deal access |
| Attachments | Parent scope and clean download; upload currently gated | Parent scope; review/upload actions only after approval | Evidence lifecycle and storage state apply |
| Calendar | Own/authorized events | Approved agency calendar | Feedback and attendance actions remain separate |
| Finance | No general finance workspace unless explicit grant | Manager read model and separate command actions | No bank/payment execution in KEY OS |
| Analytics/KPI | Only approved personal/team projections | Approved management projection | Agent identity and activity metrics require explicit read policy |
| Operations | No manager-wide operations queue | Aggregate-only approved overview after WP-AUTH-CRM-00 | No task-level queue details under current D-07 |
| Automation/configuration | No access absent explicit grant | Manager only where named actions approved | Role alone does not grant every workflow mutation |

This matrix is the safe default and must be reconciled with owner-approved decisions before any navigation or route is enabled.

### 21.6 Control states and error behavior

Every action control has one of four explicit states:
- **Available:** capability is current and the action can be attempted; server still rechecks.
- **Unavailable:** action is not granted; hide or show disabled with a safe explanation.
- **Pending:** request is in flight; prevent accidental duplicate submission while preserving retry semantics.
- **Needs refresh:** session/policy version changed or server returned a permission/conflict signal; refresh capability and relevant resource before retry.

Error handling:
- 401/session expiry: stop mutations, clear user-specific capability/cache state, require re-authentication.
- 403/not authorized: do not retry automatically; refresh capabilities and show a neutral message.
- 404/not found: follow resource existence privacy semantics; do not reveal hidden related record.
- 409/version or state conflict: reload the authoritative record and explain that it changed; never silently overwrite.
- 422/validation: preserve user input, show field-level errors where safe.
- 429/rate limit: preserve state and honor retry guidance; no rapid retry loop.
- 5xx/policy dependency failure: fail closed for sensitive commands and show service unavailable; do not fall back to role-only access.
- Partial multi-source load: mark the affected panel incomplete; do not display a misleading empty state as if it were verified empty.

### 21.7 Workflow state and transition contract

The browser must not independently own canonical business state. For every workflow, define:

| Workflow | Authoritative state | Command contract | UI response |
|---|---|---|---|
| Lead assignment | Lead owner + assignment history | Assign/reassign named action, scoped manager and valid target | Refresh lead and affected queues after success |
| Task lifecycle | Task status/version and actor scope | Complete/cancel/handoff separate commands | Reflect only server response; conflict triggers reload |
| Calendar/showing | Event status, attendance, responsible agent, linked lead/property | Create/update/complete/cancel/attendance/feedback distinct actions | Render actions only for valid state; server rechecks |
| Buyer Matching shortlist | Requirement version + shortlist item state | Update/add/change separate commands, stable idempotency and concurrency | Refresh matching result and item after success |
| Catalogue availability | Developer-sourced status + evidence/provenance | Explicit catalogue update command, never inferred from deal booking | Show source and verification timestamp when approved |
| Booking/deal lifecycle | Immutable booking + append-only lifecycle events | Deal create and each transition separately authorized | Refresh deal, timeline and linked summaries |
| Contract signed | Manager-confirmed signedAt and approved evidence policy | Dedicated \`deal.contract.confirm_signed\` action | No local status flip before server confirms |
| Attachment evidence | Parent scope, scan state, review state, retention flags | Upload intent/completion/review/delete separate actions | Display scan/review status; download only clean available file |
| Finance | KEY OS management ledger/read model | Separate finance commands and idempotent bank-facing references | Show recorded state; never imply a bank transfer occurred unless bank integration confirms it |

### 21.8 UI workflow state machine

Every command follows the same client lifecycle:

\`\`\`text
idle
  -> validating
  -> submitting
  -> confirmed (authoritative server response)
  -> refresh related projections
  -> idle

submitting
  -> rejected (403/422)
  -> conflict (409; reload current state)
  -> unavailable (5xx/policy dependency)
  -> retryable (network/429, same idempotency key and payload)
\`\`\`

Requirements:
- create one stable request/idempotency key per logical command and reuse it for a retry of the same normalized payload;
- do not reuse a key after changing the payload;
- disable duplicate submit while pending, but do not rely on disabled button for server idempotency;
- preserve entered data after validation, permission or transient failures;
- on success, replace local state with the authoritative response or perform a scoped refresh;
- refresh all dependent panels/queues only after server confirms;
- do not optimistically mark a deal booked, contract signed, attachment approved, task completed or payment paid before confirmation;
- audit correlation IDs may be shown for support, but not raw policy internals.

### 21.9 UI/server mismatch register

| Current source-backed pattern | Risk | Required disposition |
|---|---|---|
| Scattered role checks in render functions | UI policy drifts from named actions | Replace decisive checks with normalized capabilities |
| Fallback generic column/filter/sort/group lists | UI can offer fields absent from current authorized metadata | No fallback to permissive fields; safe empty state |
| Manager contact/task standard edit forms | UI affordance exceeds BFF/action/repository policy | Remove/disable until exact actions and row scope approved |
| Manager catalogue create/edit forms | BFF currently read-only; Event Core actions incomplete | Keep gated; provenance policy before status write |
| Manager deal-create form | Event Core route exists but BFF route/action policy missing | Keep gated until \`deal.create\` contract and route approval |
| Agent interaction create form | Must remain exact assigned-lead scope and named action | Keep only when capability and parent lead scope permit |
| Manager task-level operations queue | D-07 violation / WP-AUTH-CRM-00 | Aggregate-only server projection and UI |
| Client-derived lifecycle choices | May diverge from server transition graph | Server returns allowed transitions or UI maps policy response; server rechecks |
| Client role-gated custom-field widget | UI role is not parent record scope | Capability + parent scope + field policy on every data request |
| Attachment upload/review controls | UI/BFF/Event Core/repository mismatch | Keep disabled until all gates aligned |
| Manager automation and KPI panels | Role-only display may imply broad permission | Separate read/configure/run actions and field projection |
| Partial Promise/allSettled data loading | Could present partial data as complete | Explicit partial state and per-panel capability/load status |

### 21.10 Acceptance matrix (authored, NOT RUN)

| Scenario | Expected result |
|---|---|
| Capability endpoint unavailable | Sensitive controls fail closed; no role fallback |
| User changes account/session | Clear old capabilities, data caches and pending UI state |
| Agent opens manager-only URL/workspace | No sensitive data request; server still denies direct request |
| Manager opens contacts workspace | No general contact browsing; only approved lead-creation lookup |
| Manager opens lead list | No contact phone/email; name omitted until owner decision |
| UI receives no column metadata | No permissive fallback columns/filters/sorts/groups |
| Field readable but not filterable | Display field; filter control absent and API rejects filter |
| Action visible then policy revoked | Server denies; UI refreshes capability and does not retry blindly |
| BFF route absent | UI action is not rendered as available; direct request rejected at BFF |
| Server action missing | Fail closed even if BFF and UI accidentally expose control |
| Task assignee/lead owner changes | Cached task visibility is revalidated; stale task details removed |
| Lead reassigned while open | Prior agent loses access after authoritative refresh; no stale cache reuse |
| Contract-sign action attempted by agent | Server denies; no local lifecycle state change |
| Manager confirms contract signed | UI changes only after valid server response and refresh |
| Attachment scan pending/quarantined | Download control unavailable |
| Upload action gated | No request sent from UI; explanation says feature is not enabled |
| 409 on task/deal update | Reload authoritative record and show conflict; no last-write-wins overwrite |
| Retry after timeout | Same logical command uses same idempotency key and exact payload |
| Partial analytics response | Mark partial/unavailable, not zero or complete |
| Operations endpoint returns task rows | UI does not render them under D-07; contract violation surfaced |
| Widget relation expansion | Same target row/field policy as direct access |
| Logout/session expiry | Clear capability and record caches, stop pending commands |

### 21.11 Implementation work packages

**WP-AUTH-DYNAMIC-05A — Capability schema**
- Define typed capability response and policy/session version.
- Separate navigation, record, field, query, command and workflow capabilities.
- Do not expose internal policy implementation or sensitive denial details.

**WP-AUTH-DYNAMIC-05B — Capability bootstrap and cache lifecycle**
- Load capabilities after trusted session establishment.
- Bind cache to user/session/policy version.
- Clear on logout, account switch, 401 and version change.
- Fail closed when unavailable.

**WP-AUTH-DYNAMIC-05C — Navigation, tabs, fields and widgets**
- Replace decisive role checks with capability projection.
- Remove permissive fallback field lists.
- Apply field projection from server response; do not infer hidden fields from metadata alone.
- Show explicit partial/unavailable states.

**WP-AUTH-DYNAMIC-05D — Command controls and workflow transitions**
- Map each form/button to one named action and route contract.
- Keep unapproved actions gated.
- Use authoritative server transition responses; preserve input on errors.
- Ensure idempotent retries and conflict refresh.

**WP-AUTH-DYNAMIC-05E — Cross-panel consistency**
- Define which panels refresh after each command.
- Clear stale related-record caches after reassignment, lifecycle, attachment review or policy change.
- Avoid claiming success from optimistic local mutation.

**WP-AUTH-DYNAMIC-05F — Adversarial UI verification**
- Test deep links, stale capabilities, role/session switch, policy revocation, direct API attempts, partial failures, retries and conflicts.
- Verify that UI affordances and BFF routes align while Event Core remains final authority.
- Tests are authored only until the separate project execution gate is lifted.

### 21.12 Priority and exit criteria

Priority:
1. Preserve all existing unapproved write gates.
2. Remove UI affordances that exceed current BFF/action/repository policy (catalogue, contact/task edits, deal create, attachment upload/review).
3. Make operations overview aggregate-only in both server response and UI.
4. Eliminate permissive fallback fields and role-only widget/query decisions.
5. Introduce capability bootstrap and safe cache invalidation.
6. Align workflow commands and transition/error handling.
7. Verify navigation, tabs, fields, widgets, commands and direct-request denial.

Exit criteria:
- every visible action maps to one reviewed route/action/resource/adapter contract;
- every field/control is driven by current capability and authorized projection;
- capability failure never grants access or falls back to role checks;
- all commands are independently authorized server-side;
- all workflow state changes follow authoritative server responses;
- stale capability and record caches are invalidated on actor/scope changes;
- all mismatches in section 21.9 are resolved or explicitly accepted by the owner;
- positive/negative UI and API tests are authored and later executed only after separate project authorization.

**Boundary:** documentation-only. No UI source, server source, schema, migration, BFF route, permission or workflow behavior changed. No tests, CI, runtime, browser, database, migrations or deployment were run. Project remains \`INTERNAL_ONLY / NOT_RELEASE_READY\`.


## 22. WP-AUTH-DYNAMIC-06 — Unified Workflow & Domain State Consistency

**Status:** source-backed workflow architecture contract; owner decisions preserved; documentation only.  
**Purpose:** define how lead, task, calendar/showing, booking/deal and downstream management/finance views relate without creating a universal status field, duplicate transaction entities or an agency-owned property reservation system.

### 22.1 Core domain boundary

KEY OS coordinates agency work. It does not become the developer's inventory, reservation, legal-document authority or bank/payment processor.

| Domain object | What it represents | Authoritative owner | KEY OS responsibility |
|---|---|---|---|
| Contact | Canonical person identity | Event Core CRM identity | Shared identity; access remains lead-scoped |
| Lead | One agency workstream/enquiry | Event Core CRM | Assignment, pipeline, interactions and next actions |
| Task | A specific employee obligation | Event Core CRM | Assignee, due date, status, completion/cancellation and audit |
| Calendar event / showing | Scheduled interaction or visit | Event Core calendar domain; external attendance facts remain evidence-backed | Scheduling, attendance and feedback where approved |
| Booking / deal | One confirmed developer booking | Developer confirmation is external evidence; Event Core stores canonical CRM identity | Record immutable booking identity and actor/booking-agent attribution |
| Project / property | Developer inventory reference | Developer / approved catalogue source | Reference and display only; no reservation authority |
| Finance record | Commission basis, receipts, deductions and payouts | Finance domain; actual cash movement is bank-owned | Management read model, reconciliation and evidence references |

A single customer may have multiple leads; a lead may produce zero or multiple deals; each distinct confirmed booking receives its own deal ID. The contact referenced by a deal must be the same contact linked to its originating lead. Booking agent is a historical snapshot and is not rewritten when lead ownership later changes.

### 22.2 No universal lifecycle

Do not introduce a single \`status\` field or universal state machine across all domains. Each entity has its own lifecycle, command vocabulary, actor authority, evidence and terminal semantics.

The workflow is a graph of related entities and explicit events:

\`Lead → Interaction → Task / Calendar event → Showing evidence → Confirmed booking → Immutable Deal identity → Finance references\`

This is a conceptual relationship, not a mandatory linear funnel. A lead can have multiple interactions, tasks, calendar events, showings and deals. A showing does not automatically imply a booking; a booking does not imply commission receipt; a deal record does not imply that developer inventory has been reserved.

### 22.3 Entity-specific state contracts

#### Lead

- Lead remains the pre-booking pipeline/workstream entity.
- Assignment is mutable only through the separately authorized assignment/reassignment command and its atomic task-handoff rules.
- A reassignment changes current responsibility; it does not rewrite historical interaction actors or a deal's immutable booking agent.
- Lead stage vocabulary and allowed transition graph must be taken from the canonical approved CRM pipeline contract. Do not invent a second stage enum in this integration layer.
- Stage changes require a named command, current record scope, expected version, audit and server-approved transition.
- A lead can remain open after one deal if another booking/workstream is still legitimate; do not auto-close it merely because a deal was created.

#### Task

The owner-approved first-slice task graph is explicit:

| From | To | Rule |
|---|---|---|
| \`open\` | \`completed\` | Current assignee only; explicit complete action |
| \`open\` | \`cancelled\` | Current assignee only; explicit cancel action |
| \`completed\` | \`open\` | Denied by ordinary command |
| \`cancelled\` | \`open\` | Denied by ordinary command |
| \`completed\` | \`cancelled\` | Denied |
| \`cancelled\` | \`completed\` | Denied |
| Any | Same state | No-op; no duplicate audit |

- Visibility (assignee OR current responsible agent of linked lead) does not grant mutation.
- Manager lead-read or handoff-preview access does not grant task status mutation.
- Status update, version increment and audit append are one transaction.
- Task status change increments the shared assignment version so a stale lead-handoff preview conflicts.
- Reopen/restore is not part of the ordinary state graph. Any future correction is a separate, reason-bearing, explicitly authorized command and requires a separate owner decision.

#### Calendar event and showing

- Scheduling, rescheduling, completion, cancellation, attendance recording/correction and showing feedback are distinct commands, not interchangeable status edits.
- A calendar event must retain its linked lead and responsible actor context; a client-provided lead/actor/owner cannot override server-resolved relationships.
- Attendance is an evidence-backed fact. It must not be inferred merely from event completion, a calendar timestamp or a UI click.
- Showing feedback is a separate domain record/event linked to the relevant showing and lead. It must not be silently folded into task completion or deal creation.
- A showing can be rescheduled or cancelled without changing the lead's pipeline stage automatically.
- The exact showing feedback vocabulary, required evidence and role matrix remain subject to the existing owner-approved calendar/showing contracts. This section does not widen those permissions.

#### Booking and deal

- A deal is created only after confirmed booking; pre-booking pipeline remains a lead.
- One confirmed booking creates one canonical deal ID; one lead can produce multiple deals.
- Deal requires originating lead, same contact as that lead, immutable booking-agent snapshot, booked timestamp and trusted recorder identity.
- Actor (recorder) and booking agent (beneficiary) are separate identities. Any on-behalf recording requires explicit permission; it is not inferred from manager role.
- Confirmed deal is immutable in the first slice. No ordinary cancellation, reopen, delete or generic update command is authorized.
- Booking correction/cancellation is a separate future workflow requiring owner-approved event semantics, evidence, compensation implications, permission and append-only correction history. Until then, do not implement it.
- KEY OS records the developer's confirmed booking; it does not reserve, lock, release or change property inventory state. Inventory status remains developer-owned and informational in KEY OS.

#### Finance

- Deal identity is the CRM anchor; Finance references \`key_deals.id\` and does not create a second deal register.
- Expected commission, confirmed commission basis, actual receipt, partial receipt, refund, direct deduction, accrual and payout are distinct facts.
- Booking is not cash receipt; deal creation must never create a receipt, accrual or payout implicitly.
- Actual money movement remains bank-owned. KEY OS stores imported/reconciled facts and management projections, not payment execution.
- Corrections to financial facts use separately approved reversal/correction records; do not overwrite immutable bank-originated movements.

### 22.4 Commands, not generic status patches

Every state change is an explicit domain command with a server-selected action and canonical resource. Generic PATCH of a status or lifecycle field is prohibited.

Minimum command envelope (conceptual; exact transport schema is a WP-AUTH-DYNAMIC-04 implementation contract):

\`\`\`json
{
  "commandId": "stable-client-generated-idempotency-key",
  "expectedVersion": 12,
  "resourceId": "canonical-resource-id",
  "payload": {},
  "reasonCode": null,
  "evidenceRefs": []
}
\`\`\`

Server context, never caller payload, supplies:
- authenticated principal and active employee state;
- named action and policy version;
- canonical resource type and ID resolved from route;
- current owner/assignee and linked-record identities;
- server timestamp and request correlation ID.

For each command, the server must:
1. validate strict input and request integrity;
2. resolve trusted actor and named action;
3. load and lock the canonical resource and any dependent rows in the documented global lock order;
4. verify row/field scope and expected version;
5. validate the exact from-state → to-state transition;
6. validate required evidence and linked-entity invariants;
7. apply the state change and append audit/event records atomically;
8. commit and return the authoritative resource projection, new version and event/correlation identifiers;
9. let the UI refresh affected projections only after the committed response.

A failed authorization, validation, evidence check, stale version or audit append must produce no partial domain mutation. A stale command returns a conflict with enough safe metadata for the UI to refresh; it must not silently overwrite the newer state.

### 22.5 Idempotency, concurrency and event consistency

- Retryable commands require a stable idempotency key scoped to actor + command type + canonical resource (or a documented command scope).
- The normalized payload is fingerprinted. Same key + same payload returns the original canonical result; same key + changed payload returns a conflict.
- Idempotency record, domain mutation and audit/event append commit atomically. A committed mutation without its required audit/event is invalid.
- Idempotency retention and replay response policy must be documented per command family; do not invent a universal expiry that could permit duplicate booking or money facts.
- Mutable resources use monotonically increasing versions. Every command compares the expected version under transaction/row lock.
- Multi-row commands define one global lock order. Lead reassignment and task status mutation must share the documented lead → task lock order; stale handoff preview conflicts as a whole.
- No UI optimistic mutation may be presented as committed success. Pending state is visibly distinct from confirmed state.
- Event delivery to projections/integrations must use a transactional outbox or equivalent durable handoff if asynchronous consumers are introduced. Do not publish an external event before the database transaction commits.
- Consumers must be idempotent by stable event ID; retries and out-of-order delivery must not regress a projection.
- If the current implementation has no outbox, do not claim reliable asynchronous delivery. First-slice synchronous read-after-write may refresh from the committed command response/database; future async integration requires a separate design and operational ownership.

### 22.6 Canonical event vocabulary and audit separation

The following are proposed event families, not a claim that every event type is currently implemented:

| Event family | Examples | Required invariant |
|---|---|---|
| Lead | \`lead.created\`, \`lead.assigned\`, \`lead.reassigned\`, \`lead.stage_changed\` | Actor, lead ID, prior/new assignment or stage, version |
| Interaction | \`interaction.recorded\` | Actor, lead/contact link, event time; no arbitrary PII snapshot in audit |
| Task | \`task.created\`, \`task.status_changed\`, \`task.reassigned\` | Task ID, assignee, prior/new status, version |
| Calendar | \`calendar.created\`, \`calendar.rescheduled\`, \`calendar.cancelled\` | Event ID, linked lead, actor, old/new time/state |
| Attendance | \`attendance.recorded\`, \`attendance.corrected\` | Evidence reference, actor, event ID, reason for correction |
| Showing | \`showing.feedback_recorded\` | Showing/event ID, linked lead, structured feedback, actor |
| Booking | \`deal.booked\` | Deal ID, lead/contact, immutable booking agent, booked time, trusted recorder |
| Finance | \`commission_basis.confirmed\`, \`cash.received\`, \`cash.refunded\`, \`payout.recorded\` | Source evidence/bank reference, amount/currency, period and immutable movement identity |

Distinguish:
- **Domain event:** a business fact or accepted command outcome.
- **Audit event:** who performed what action, on which resource, when, under which request/policy context.
- **Projection:** a rebuildable read model for a screen, dashboard, saved view or report.
- **External evidence:** developer confirmation, signed document, attendance proof or bank-originated transaction reference.

Do not use a dashboard projection as a source of truth. Do not store full client PII, free-text notes, document contents, secrets or payment credentials in generic audit snapshots. Store stable references and minimal before/after fields required for accountability.

### 22.7 Cross-entity invariants

1. A deal's contact must equal the contact on its originating lead.
2. A deal's booking agent is an immutable historical snapshot; current lead owner may differ.
3. Task visibility and task mutation remain separate; task assignee OR current lead owner is a read predicate, not a write predicate.
4. A task linked to a lead/contact/interaction must preserve relational consistency; independent foreign keys are not enough where cross-entity mismatch is possible. Enforce composite relationship constraints or transaction-level checks at persistence boundary.
5. A calendar/showing event linked to a lead cannot be rebound to another lead by an ordinary client update.
6. Attendance and showing feedback require their own event/evidence; they do not automatically change lead stage or create a deal.
7. Deal creation never mutates developer property inventory.
8. Deal creation never creates Finance cash/commission facts.
9. Finance records reference canonical deal identity; they do not duplicate CRM identity.
10. Lead reassignment after booking does not rewrite the deal's booking agent or historical audit.
11. Corrections are append-only, reason-bearing and separately authorized; do not rewrite history silently.
12. A projection must be rebuildable from canonical records/events and must not grant access beyond current actor/resource/field policy.

### 22.8 Projection refresh and dependency map

After a committed command, refresh only affected projections, but invalidate all dependent caches that could now be stale.

| Command family | Projections to refresh/invalidate |
|---|---|
| Lead create/update/stage | Lead list/detail, pipeline counts, assigned-work queues, related contact summary, lead-linked tasks/calendar |
| Lead assignment/reassignment | Lead list/detail for old/new owners, manager aggregates, task assignment/visibility, calendar ownership, saved views/widgets and cached search results |
| Interaction + follow-up task | Lead timeline, interaction list, task list/counts, next-action summary, manager aggregate counters |
| Task status | Task row/list/counts, due/overdue aggregates, lead next-action summary, handoff preview/version |
| Calendar schedule/reschedule/cancel | Calendar views, lead activity summary, participant workload and reminders |
| Attendance/showing feedback | Event detail, lead timeline/summary, showing outcome widgets; do not mutate deal or inventory |
| Deal booking | Deal register/detail, originating lead's booking summary, booking-agent performance projections, Finance linkage/read models |
| Finance import/reconciliation | Finance register, commission/cash reconciliation, period and agent payout projections; never mutate CRM booking identity |
| Permission/policy change | Capability cache, field/query cache, saved-view/widget output, all protected panel data |

A projection refresh failure after a successful command must be reported as **command succeeded, view refresh pending** with correlation ID and retry path. It must not invite the user to repeat the original mutation. The server command result remains canonical.

### 22.9 Conflict, partial failure and recovery behavior

| Failure | Required behavior |
|---|---|
| Stale expected version | 409/conflict; no write; refresh canonical record and require user review |
| Duplicate same idempotency key + same payload | Return original result; do not create second event/deal |
| Duplicate key + different payload | Conflict; no mutation |
| Authorization/policy dependency unavailable | Fail closed; no mutation |
| Evidence missing/invalid | Reject command with actionable field-level error; preserve draft |
| Audit/outbox write failure | Roll back domain mutation in same transaction |
| External provider timeout before confirmed outcome | Mark pending/unknown; reconcile by provider reference before retry; never assume failure or success |
| Projection/cache refresh failure after commit | Keep committed state; show refresh pending and retry refresh only |
| Partial read across independent panels | Label partial data; do not display aggregate as complete or infer missing rows as zero |
| Concurrent lead handoff and task mutation | Shared lock order/version checks; one command conflicts/retries; no partial transfer |

For external developer and bank integrations, timeout can leave the external outcome unknown. A retry must first query/reconcile by stable external reference or idempotency key; blindly resubmitting may create duplicate bookings or money movement.

### 22.10 Owner decisions and explicit non-decisions

Already approved and must be preserved:
- one canonical deal ID per confirmed booking;
- one lead may produce multiple deals;
- deal contact must match originating lead contact;
- immutable booking-agent snapshot, separate from trusted recorder;
- one primary booking agent in the first slice;
- deal cancellation/lifecycle transitions are not approved;
- task ordinary transition graph is terminal after completion/cancellation;
- actual money movement is bank-owned; KEY OS finance is management/read-model and reconciliation.

Not approved by this work package:
- new lead stage names or transition graph;
- showing feedback enum, mandatory evidence or role permissions beyond existing contracts;
- deal cancellation/reopen/correction command;
- booking-agent correction or multi-agent booking allocation;
- automatic lead closure after booking;
- inventory reservation/status writes;
- external provider event delivery guarantees without outbox/operational design;
- any new finance write or payment execution path.

### 22.11 Work packages and dependencies

**WP-AUTH-DYNAMIC-06A — Domain lifecycle inventory**
- Inventory canonical entities, status columns, commands, route handlers, repository writes and owner-approved transition policies.
- Separate current implementation from approved business policy and proposed future behavior.
- Do not add a second pipeline or deal model.

**WP-AUTH-DYNAMIC-06B — Cross-entity relational integrity**
- Reconcile lead/contact/task/interaction/calendar/deal foreign keys and composite relationships.
- Identify direct-SQL integrity gaps and repository-only assumptions.
- Propose forward-only constraints only after migration safety review; no migration is authorized here.

**WP-AUTH-DYNAMIC-06C — Command and event registry**
- Map each route to named command, action capability, canonical resource, expected version, idempotency and audit event.
- Explicitly mark read-only, mutation, external-evidence and deferred commands.
- No generic status PATCH.

**WP-AUTH-DYNAMIC-06D — Transaction and concurrency contract**
- Document row locks, global lock order, version checks, idempotency scope and audit/outbox atomicity.
- Preserve task-handoff/task-status race safety.
- Define external unknown-outcome reconciliation before enabling provider writes.

**WP-AUTH-DYNAMIC-06E — Projection dependency registry**
- Map each command to screens, counters, widgets, saved views and caches requiring refresh/invalidation.
- Keep projections rebuildable and authorization-filtered.
- Distinguish committed command success from delayed projection refresh.

**WP-AUTH-DYNAMIC-06F — End-to-end workflow verification**
- Author synthetic journey cases from lead creation through interaction, task, calendar/showing, confirmed booking and finance read model.
- Cover negative transitions, duplicate requests, stale versions, reassignment, cross-contact integrity, audit rollback and partial projection failures.
- Acceptance tests remain NOT RUN until the execution gate is explicitly lifted.

### 22.12 Acceptance matrix (authored, NOT RUN)

| Scenario | Expected result |
|---|---|
| One lead produces two distinct confirmed bookings | Two deal IDs, same originating lead/contact, independent immutable booking-agent snapshots |
| Deal contact differs from lead contact | Reject at persistence boundary |
| Lead reassigned after booking | Current lead owner changes; historical deal booking agent does not |
| Deal creation request retried identically | Same deal returned; no duplicate audit/domain event |
| Same idempotency key with changed payload | Conflict; no second deal |
| Task completed then ordinary reopen attempted | Deny; no mutation/audit |
| Manager can read lead but is not task assignee | Cannot complete/cancel task |
| Stale task-handoff preview after status change | Whole handoff conflicts; fresh preview required |
| Showing marked attended without attendance evidence | Reject or remain unverified according to approved attendance contract |
| Showing feedback recorded | Feedback projection updates; no implicit deal or inventory mutation |
| Deal booked | CRM deal created; developer inventory unchanged; no Finance receipt/accrual created |
| Finance receipt imported | Finance read model updates; deal identity remains unchanged |
| Audit/outbox append fails | Domain transaction rolls back |
| Projection refresh fails after command commit | Show committed success + refresh pending; do not repeat mutation |
| External booking/bank request times out | Unknown outcome reconciliation before any retry |
| User changes role/session while screen open | Capability and protected projections invalidated; no stale command authority |

### 22.13 Priority and exit criteria

Priority:
1. Preserve immutable confirmed-deal semantics and developer-owned inventory boundary.
2. Preserve task terminal transition policy and lead-handoff concurrency.
3. Close cross-entity contact/lead/task/interaction integrity gaps at persistence boundary.
4. Build a canonical command/event registry from existing routes and repositories; do not invent new routes.
5. Define projection invalidation for each already-approved command.
6. Resolve owner decisions before any lifecycle expansion.
7. Author end-to-end synthetic acceptance coverage; execute only after explicit gate release.

Exit criteria:
- every mutable entity has an explicit, reviewed lifecycle contract;
- every state transition is a named command with actor, scope, version and evidence rules;
- confirmed deal identity remains immutable and separate from developer inventory and Finance cash facts;
- cross-entity relationships are enforced beyond happy-path repository assumptions;
- idempotency, concurrency, audit and projection refresh behavior are deterministic;
- every UI panel can distinguish committed facts, pending external outcomes and rebuildable projections;
- no unapproved command, state or permission is introduced;
- all acceptance cases are authored and explicitly marked NOT RUN until authorized.

**Boundary:** documentation-only. No application source, UI, BFF route, permission, schema, migration or production data changed. No tests, CI/Actions, runtime, browser, server, database, migrations or deployment were run. Project remains \`INTERNAL_ONLY / NOT_RELEASE_READY\`.


## 23. WP-AUTH-DYNAMIC-07 — End-to-End Source Trace & Readiness Matrix

**Status:** static source trace against \`feature/key-os-phase2-won-milestone-ui\`; not runtime acceptance.  
**Purpose:** distinguish source presence, composition, HTTP reachability, UI usage and release proof for the complete agency sales journey. This section supersedes older roadmap statements where the current source was subsequently changed; it does not claim that any route is deployed or operationally accepted.

### 23.1 Source baseline and confidence rules

Reviewed source on the active source branch:
- \`candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/server.mjs\`
- \`first-slice-crm-runtime.mjs\`
- \`crm-http.mjs\`
- \`crm-repository.mjs\`
- \`task-scope-repository.mjs\`
- \`crm-calendar-event-repository.mjs\`
- \`crm-showing-feedback-repository.mjs\`
- \`deal-repository.mjs\`
- \`finance-read-model.mjs\`
- Local Admin \`public/app.js\`
- \`KEY_OS_DONOR_IMPLEMENTATION_MASTER_ROADMAP_2026-12-12.md\` and canonical source/integrity audits.

Readiness labels:
- **SOURCE_PRESENT** — implementation exists in the candidate source tree.
- **COMPOSED** — first-slice runtime constructs/injects the repository.
- **ROUTE_PRESENT** — CRM handler has a concrete HTTP branch.
- **UI_PRESENT** — Local Admin has a corresponding screen or command call.
- **GATED** — configuration, policy, provider, owner decision or release gate prevents treating it as available.
- **NOT_PROVEN** — no permitted end-to-end runtime/browser/PostgreSQL evidence in this audit.
- **GAP** — required product behavior or route/projection is missing or incomplete.

None of these labels means deployed, production-ready or accepted.

### 23.2 End-to-end matrix

| Journey step | Source / domain command | Runtime / HTTP | UI | Current assessment |
|---|---|---|---|---|
| Lead intake | Event Core signed form ingress writes the reference PostgreSQL ingress schema; canonical CRM lead repository and separate provider delivery ledger exist | Ingress endpoint exists; CRM route supports lead operations; no proven provider-to-canonical-CRM synchronization | CRM lead workspace and manual lead flows exist | **PARTIAL / GATED:** actual form provider and signature/retry contract must be confirmed; ingress README explicitly says it does not push into an external/final CRM. Do not equate ingress persistence with canonical CRM intake. |
| Lead assignment / reassignment | Scoped lead assignment repository and assignment runtime; atomic open-task recipient selection and assignment history contract | Manager command route is composed and guarded | Manager assignment UI exists | **SOURCE_PRESENT / COMPOSED / ROUTE_PRESENT / UI_PRESENT; NOT_PROVEN:** no live session, browser or PostgreSQL acceptance in this audit. |
| Interaction + follow-up task | \`recordInteractionAndCreateTask\` locks/revalidates lead, verifies lead/contact and optional completed held showing, creates interaction + actor-owned task, appends separate audit events and workflow-outbox occurrences in one transaction; idempotent retry checks prior result | Repository injected into CRM handler; mutation requires trusted principal, action policy and mutation integrity | Interaction/follow-up UI command exists | **STRONG SOURCE SLICE / NOT_PROVEN:** atomicity and source guards are present; do not infer deployed reliability. |
| Task lifecycle | Scoped task repository enforces assignee-only \`open → completed/cancelled\`, terminal ordinary transitions, same-state no-op, shared assignment version and transactional audit | Task routes and named action checks exist in CRM handler | Table/Kanban/calendar views and completion/cancellation actions exist | **SOURCE_PRESENT / COMPOSED / ROUTE_PRESENT / UI_PRESENT; NOT_PROVEN:** actual integrated runtime/DB acceptance is still a release gate. |
| Calendar / showing scheduling | Calendar event repository creates/updates showing under transaction and lead lock; canonical property references, audit and idempotent reminder jobs | Calendar event repository and showing routes are composed in first-slice runtime | Calendar workspace, create/edit showing forms and property picker exist | **SOURCE_PRESENT / COMPOSED / ROUTE_PRESENT / UI_PRESENT; POLICY GAP:** linked properties are checked for existence, not shortlist membership or current availability. Product must decide whether non-shortlisted properties may be shown. |
| Attendance | Calendar repository records held / buyer-no-show / other-not-held after scheduled end; agent responsible for event, manager can record/correct; correction reason and downstream dependency guards apply | Attendance route is composed and guarded | Attendance controls exist in calendar flow | **SOURCE_PRESENT; NOT_PROVEN:** evidence semantics and manager correction behavior require owner-approved policy and integrated acceptance; a completed calendar event alone is not proof of attendance. |
| Showing overall outcome + next task | Interaction command validates completed, held, ended showing and responsible agent; interaction and follow-up task are atomic | CRM interaction command route | Showing outcome / follow-up UI | **SOURCE_PRESENT / ROUTE_PRESENT / UI_PRESENT; NOT_PROVEN:** one command is atomic for the event summary and its next task. |
| Per-property showing feedback | Append-only feedback versions; requires completed, held, ended showing, matching lead, responsible agent and linked property; corrections reasoned, idempotent and audited/outboxed | Feedback read/write repositories composed; dedicated route | Per-property feedback panel and buyer shortlist latest/history projections exist | **SOURCE_PRESENT / COMPOSED / ROUTE_PRESENT / UI_PRESENT; NOT_PROVEN:** read scope is less restrictive than write scope; UI must not infer write eligibility from successful read. Multi-property feedback writes are independent/resumable, not one all-properties transaction. |
| Confirmed booking → deal | \`createDeal\` derives contact from locked lead, checks active actor/booking agent and injected authorization, uses actor-scoped idempotency, inserts immutable canonical deal and audit trigger | Manager-only \`POST /api/crm/leads/:leadId/deals\`; route verifies mutation integrity; manager booking agent must equal current responsible agent | Manager booking UI explicitly describes recording an already developer-confirmed booking | **SOURCE_PRESENT / COMPOSED / ROUTE_PRESENT / UI_PRESENT; NOT_PROVEN:** source-level path exists; concurrent PostgreSQL/browser acceptance remains open. |
| Developer inventory | Current \`deal-repository.mjs\` resolves property/project identity only; it does not lock property/project rows, check availability/bookability, mutate status or write reservation history | Deal command is composed through first-slice runtime | Booking UI says availability is confirmed with developer and is not reserved in KEY OS | **BOUNDARY RESTORED:** this supersedes roadmap §6Z.19's earlier description of inventory reservation. The later §6Z.45 records removal of that regression in commit \`14d535e74dab530fdb7ecc110995eca3f2eccac9\`; current fetched source confirms identity-only resolution. The property availability state remains external/informational. |
| Deal lifecycle / signed contract | Deal lifecycle repository and document-register repository exist; owner-approved signed-confirmation behavior is a separate bounded command | Composed in first-slice runtime; route families exist | Deal process and document sections exist | **PARTIAL / NOT_PROVEN:** confirmed deal identity is immutable; document register and signed milestone are not proof that the full legal contract lifecycle, external evidence verification or all corrections are complete. No deal cancellation/reopen command is approved. |
| Finance facts | Finance repository supports commission basis, receipts, expenses, cash movements, reconciliation, agent allocation/payout and statement import adapters | Several finance write/read route families are present in CRM handler and runtime; each requires explicit finance action policy | CFO workspace and registers exist | **PARTIAL / GATED / NOT_PROVEN:** operational finance routes exist in source; bank import/provider account configuration, evidence verification, correction/refund route/UI and full operational acceptance remain gaps. Actual money movement is bank-owned. |
| Deal-linked finance read model | Finance read-model methods exist for operational overview, deal financial history and other read projections | **GAP:** roadmap confirms deal finance read model is not mounted as a route; no complete deal drill-down contract is proven | CFO UI has finance registers, but CRM deal-to-finance drill-down is not proven end-to-end | **NOT COMPLETE:** do not label booking → deal → financial history a finished integrated journey. |
| Cross-panel projections | Multiple read repositories, dashboard/widget aggregations, saved views and buyer shortlist projections exist | No single verified command-to-projection invalidation registry across all journey steps | Panels refresh selectively after their own commands | **PARTIAL:** WP-AUTH-DYNAMIC-06's dependency registry is still required; refresh of every dependent panel/cache is not proven. |

### 23.3 Critical correction: property inventory ownership

The current active source and later roadmap correction agree:
- booking records an already developer-confirmed fact;
- property/project IDs are resolved for canonical reference only;
- no inventory lock, availability gate, \`available → reserved\` update or reservation history is performed by KEY OS;
- the earlier roadmap §6Z.19 text describing such mutation is superseded by §6Z.45 and must not be used as the current implementation description.

This is not a request to add a new property reservation service. The current boundary is intentionally the opposite: the developer owns inventory and confirmation. A future integration may import a developer confirmation reference/evidence artifact, but no provider or evidence contract is approved here.

### 23.4 Cross-step gaps that block a truthful "working system" claim

**P0 — runtime/release boundary**
1. \`server.mjs\` mounts employee auth and first-slice CRM only when a complete opt-in employee-auth configuration is present. With the flag/config absent, CRM and employee-auth handlers are not mounted. Source composition is not proof of the configured deployment.
2. The actual ingress provider and its production-to-canonical-CRM synchronization contract remain unconfirmed. Signed webhook ingestion into a reference store is not an end-to-end lead intake pipeline.
3. No integrated browser, real session, disposable PostgreSQL or provider acceptance is claimed by this static audit.

**P1 — business workflow completeness**
1. Showing may reference a property that is no longer available or bookable; current showing creation checks existence only. UI must disclose availability is external and may change; a future revalidation/read-only warning needs owner policy.
2. No canonical developer confirmation evidence/reference contract is required by current deal creation. Decide whether a provider confirmation ID, attachment, or structured confirmation record is mandatory before widening booking access.
3. Deal finance read model is not mounted as a route, so the deal record cannot yet prove the complete financial drill-down from the CRM surface.
4. Finance release gaps remain: refund/reversal HTTP/UI, commission-basis correction, independent evidence verification, and bank account/opening-balance/import operational acceptance.
5. Showing feedback read access can return a projection outside the write-eligible state; UI must explain read-only/history state and not present an enabled feedback command unless server capability confirms eligibility.
6. Cross-panel invalidation is fragmented; a committed command can leave other panels stale unless the dependency registry is completed.
7. Lead provider intake, manager assignment, agent follow-up and booking are not proven in one shared live identity/session and tenant boundary.

### 23.5 What is reusable now vs what must not be rebuilt

**Preserve and integrate; do not rewrite without a demonstrated defect:**
- canonical lead/contact/interactions/tasks;
- lead assignment and task handoff/version contract;
- atomic interaction + follow-up command;
- calendar/showing/attendance/per-property feedback;
- canonical immutable deal identity and idempotent booking command;
- Finance domain records and bank statement adapter boundary;
- existing CRM workspace, record browser, calendar and CFO panels.

**Do not create:**
- a second generic Activity entity;
- a second task/status engine;
- a second deal/booking register;
- a KEY OS property reservation engine;
- a parallel CFO application or bank payment processor;
- a universal workflow engine to compensate for missing route/projection wiring.

**Build only the proven integration gaps:**
- provider-to-canonical-lead intake adapter and reconciliation;
- explicit developer confirmation evidence contract, if owner approves;
- deal-linked finance read endpoint and CRM drill-down;
- one command-to-projection invalidation registry;
- consistent capability response and error/pending UI states;
- runtime/browser/PostgreSQL acceptance after explicit gate release.

### 23.6 Minimal integrated release slice

The smallest coherent first agency slice is:

1. Receive a lead through a verified provider adapter (or create one through an authorized manager flow).
2. Manager assigns/reassigns lead and resolves open-task handoff atomically.
3. Responsible agent records an interaction and next task in one idempotent command.
4. Agent/manager schedules a showing with canonical property references; availability is explicitly confirmed externally.
5. Attendance and showing feedback are recorded under their distinct rules.
6. Manager records a developer-confirmed booking, preserving responsible booking-agent snapshot and immutable deal ID.
7. Finance records/reconciles the commission and actual cash facts under explicit Finance permissions and bank evidence.
8. CRM deal view links to the permitted deal-finance read model; CFO views update without duplicating deal identity.
9. All related screens show committed, pending and stale states accurately; audit and event history remain consistent.

A step is not considered complete merely because its repository or UI exists. For release it must have: trusted identity, named route/action, resource/field scope, transaction and idempotency behavior, audit, projection refresh, UI handling, and authorized acceptance evidence.

### 23.7 Priority work packages

**WP-AUTH-DYNAMIC-07A — Provider intake to canonical lead**
- Identify actual provider, signature scheme, stable submission key and retry semantics.
- Trace ingress record → canonical contact/lead creation → dedupe → attribution → manager queue.
- Define reconciliation/dead-letter behavior and prevent duplicate canonical leads.
- No provider write or production integration until selected and authorized.

**WP-AUTH-DYNAMIC-07B — Showing/property freshness boundary**
- Define whether showing may include a non-shortlisted property.
- Define UI warning and stale availability behavior without treating KEY OS as inventory authority.
- Decide whether developer availability snapshot timestamp/source is useful; no reservation write.

**WP-AUTH-DYNAMIC-07C — Booking confirmation evidence**
- Owner decides minimum confirmation reference/evidence, required actor and correction process.
- Keep immutable deal ID and booking-agent snapshot.
- No cancellation/reopen or inventory mutation.

**WP-AUTH-DYNAMIC-07D — Deal → Finance drill-down**
- Expose existing deal-linked Finance read-model methods through a scoped named GET route.
- Ensure lead/deal scope and finance permissions are independently checked.
- Add CRM link to CFO detail; do not duplicate finance facts in deal table.

**WP-AUTH-DYNAMIC-07E — Projection dependency registry**
- Implement the command-to-panel/widget/saved-view/cache map from WP-AUTH-DYNAMIC-06.
- Define committed-success/refresh-pending behavior and correlation IDs.

**WP-AUTH-DYNAMIC-07F — Integrated acceptance plan**
- One synthetic identity and dataset through all steps.
- Include duplicate intake, reassignment race, task conflict, showing property stale state, attendance correction, feedback idempotency, duplicate booking, finance receipt/reconciliation and projection refresh failure.
- Author only until explicit runtime/DB/browser gate release.

### 23.8 Acceptance status

| Evidence | Status |
|---|---|
| Static source inspection | COMPLETED for listed source paths |
| Route/repository composition trace | PARTIAL; source composition and handler branches inspected |
| UI call-site and visible workflow trace | PARTIAL; Local Admin source inspected |
| Provider-to-CRM intake acceptance | NOT PROVEN |
| Authenticated browser journey | NOT RUN |
| Disposable PostgreSQL end-to-end journey | NOT RUN |
| Concurrent booking/duplicate command acceptance | AUTHORED / NOT RUN |
| Finance drill-down acceptance | GAP / NOT RUN |
| Projection invalidation acceptance | NOT AUTHORED / NOT RUN |
| Production deployment or live provider | NOT AUTHORIZED / NOT CLAIMED |

### 23.9 Exit criteria

- The actual lead provider and canonical CRM intake path are proven.
- Each journey step has one canonical entity and one named command.
- Showing, attendance, feedback and booking are separate facts with separate evidence/permissions.
- Deal creation stores an already confirmed booking without mutating developer inventory.
- Deal-linked Finance read model is reachable through a scoped route and linked from CRM.
- Finance facts reconcile with bank-originated evidence and never imply that expected commission is cash.
- All dependent projections refresh or explicitly report pending refresh.
- The whole journey passes authorized synthetic browser and PostgreSQL acceptance.
- No unresolved owner decision is silently converted into code or a permission grant.

**Boundary:** static source/documentation audit only. No application source, route, schema, migration, permission or production data changed. No tests, CI/Actions, runtime, browser, server, database, migrations or deployment were run. Project remains \`INTERNAL_ONLY / NOT_RELEASE_READY\`.


## 24. WP-AUTH-DYNAMIC-07A — Provider Intake → Canonical CRM Lead Contract

**Status:** source audit and implementation contract; provider not selected; no integration enabled.  
**Purpose:** close the gap between the existing signed-form ingress reference store and the canonical CRM lead/assignment workflow without introducing a second CRM or assuming an unknown provider contract.

### 24.1 Current source trace

Inspected on \`feature/key-os-phase2-won-milestone-ui\`:
- \`server/src/server.mjs\`
- \`server/src/http-server.mjs\`
- \`server/src/adapter.mjs\`
- \`server/src/repository.mjs\`
- \`server/sql/001_init.sql\`
- \`server/README.md\`
- \`server/tests/adapter.test.mjs\`
- \`server/tests/repository.test.mjs\`

Current composition:
1. \`server.mjs\` always constructs the signed-form ingress repository/handler from \`createLeadRepository(pool)\`.
2. Employee auth + CRM runtime are separately opt-in and mounted only when complete employee-auth configuration is present.
3. \`POST /webhooks/forms/:provider\` passes exact raw request body and headers to the ingress adapter.
4. Adapter resolves provider identity from route, validates HMAC-SHA256, parses/normalizes a narrow lead payload and calls \`repository.acceptLead\`.
5. \`createLeadRepository\` writes to the reference schema defined in \`sql/001_init.sql\`, with contact and lead tables and unique \`(provider, submission_id)\`.
6. The ingress README explicitly says this is a scaffold, the actual provider is unknown, and it does not push records into an external/final CRM.

**Critical distinction:** the ingress \`key_contacts/key_leads\` reference-store schema and repository are not proven to be the canonical CRM repositories used by the first-slice CRM runtime. There is no source-backed provider-ingress → canonical CRM lead/contact command → manager assignment queue synchronization path in the inspected composition. Do not mark the provider intake journey complete.

### 24.2 What already exists and should be reused

| Capability | Current source evidence | Assessment |
|---|---|---|
| Raw-body HMAC | SHA-256 HMAC over exact raw body; hex validation and timing-safe comparison | Present |
| Provider namespace | Route-selected provider, not payload-controlled provider | Present |
| Narrow normalization | Contact channels, UTM, landing URL, property/interest, timestamps | Present |
| Stable submission identity | provider + submission ID | Present |
| Duplicate serialization | transaction-scoped advisory lock + unique DB constraint | Present |
| Contact matching | normalized phone and lowercased email exact-match | Present |
| Contact identity collision | different phone/email matches fail with non-retryable 409 | Present |
| Attribution | first-touch preserved; last-paid-touch updated only when paid attribution exists | Present |
| PII-safe responses/logging | raw payload and contact details are not returned/logged by ingress handler | Present in inspected paths |
| Canonical CRM synchronization | no adapter/command found in current server composition | **GAP** |
| Manager queue / assignment | reference schema has legacy \`responsible_id\`; no automatic assignment/queue command | **GAP** |
| Provider-specific verification | provider, signature format, event envelope, retry semantics unknown | **GATED** |
| Runtime availability | auth + CRM mounts only with full opt-in configuration | **GATED / NOT PROVEN** |

### 24.3 Important correctness gaps in the current ingress scaffold

1. **Duplicate payload equivalence is not checked.** Repository returns the existing lead when \`(provider, submission_id)\` already exists, before comparing normalized payload/fingerprint. A replay with a reused submission ID but materially changed content is reported as an ordinary duplicate. Required: persist a keyed or cryptographic payload fingerprint over a documented canonical normalized envelope; same identity + same fingerprint is duplicate, same identity + different fingerprint is a non-retryable conflict and review event. Do not store raw PII payload just to compare it.
2. **Contact conflicts are partly hidden in metadata.** If phone and email resolve to different existing contacts, repository raises a conflict. But differing non-empty submitted name/phone/email values against one matched contact are recorded in \`raw_metadata.contactConflicts\` while the lead is still accepted; no explicit review queue or conflict resolution state is wired. Required: separate identity-resolution outcome and a review workflow; never silently merge or overwrite a non-empty canonical identity.
3. **Reference store has no canonical assignment semantics.** Its \`responsible_id\` is a text field defaulting to empty, not the current CRM trusted-user assignment contract. It cannot itself power manager queue or agent visibility.
4. **No canonical CRM transaction.** A webhook accepted into reference tables is not a CRM lead. A sync must map to canonical Contact/Lead commands and their audit, event, authorization and projection rules.
5. **No durable sync delivery ledger/outbox to canonical CRM.** The current repository transaction writes reference contact/lead rows only. A crash after ingress commit but before a future external sync would otherwise strand the lead. Required: durable intake state/outbox in the same transaction, retryable consumer, dedupe at canonical boundary and dead-letter/reconciliation.
6. **No provider replay window/timestamp validation.** HMAC protects body integrity but a captured valid body/signature can be replayed. Submission idempotency limits duplicate writes but does not prove freshness. Verify provider timestamp/nonce support and enforce a bounded skew/replay policy when supported; do not invent provider headers.
7. **Provider identity is not yet a provider adapter.** Current normalizer accepts a generic set of aliases and assumes one HMAC scheme. Actual provider field mapping, signature canonicalization, timestamp, retry, deletion/consent events and rate limits must be verified before selecting this contract.
8. **Attribution semantics need owner approval.** \`hasPaidAttribution\` is true if any UTM or yclid field exists; this is not proof of paid traffic. Paid channel classification must be based on approved source/medium rules or trusted provider campaign metadata, not mere non-empty UTM.
9. **Contact key normalization needs review.** Current phone normalization strips punctuation and a leading 7/8 for 11-digit numbers, but does not fully canonicalize country codes or validate number plans. Email matching lowercases but does not define alias/plus-address behavior. Keep exact-match conservative; no automatic fuzzy matching or merges.
10. **Lead provenance/time.** Adapter currently replaces provider-supplied received time with server clock, which is correct for trusted ingestion time, but the schema should preserve separate provider event time if the provider supplies one and the contract needs it. Never trust a client-supplied ingestion timestamp.
11. **No explicit consent/legal-basis record contract.** Consent, privacy notice version, source of consent and lawful basis/retention are release requirements before real client data is accepted. Do not add consent assumptions from generic form fields.
12. **No evidence of queue ordering/operational monitoring.** A manager queue requires canonical CRM assignment/priority/received-time ordering, backlog visibility, retry/dead-letter counts and alert ownership; reference table existence is insufficient.

### 24.4 Target intake pipeline

\`Provider → Provider-specific verifier/mapper → Durable Intake Receipt → Contact Identity Resolution → Canonical CRM Lead Command → Audit/Event → Manager Unassigned Queue → Authorized Assignment\`

Boundaries:
- The ingress edge authenticates the provider, enforces size/content-type/rate/replay controls, validates the provider envelope and produces a normalized, minimized intake receipt.
- Intake receipt is not a CRM lead and is not visible as a canonical CRM record until canonicalization succeeds.
- Contact resolution reuses exact approved identifiers only. Ambiguous or conflicting identity enters a restricted review queue; no silent merge.
- Canonical lead creation uses the existing CRM Contact/Lead domain command and policy adapter, with server-generated IDs, trusted system-integration principal, explicit \`lead.create_from_provider\` action, provenance and audit.
- If the system integration principal is not approved by policy, the command fails closed and the receipt remains pending/reviewable; never impersonate a manager or agent.
- Unassigned lead is created with an explicit unassigned state in the canonical model. Assignment is a separate manager command under existing authorization and handoff rules.
- No auto-assignment is introduced in this work package. Routing rules, working hours, round-robin and capacity balancing require a separate owner-approved policy.
- Provider retry must return stable acknowledgement semantics. The provider should receive success only after durable intake receipt/outbox commit; canonical CRM sync may complete asynchronously and remain visible as pending.

### 24.5 Required durable records and command boundaries

Proposed logical records (not approved physical schema or migration):
- \`provider_intake_receipt\`: provider, provider submission ID, received timestamp, provider event timestamp if trusted, normalized payload fingerprint, status, retry count, last safe error code, correlation ID.
- \`provider_intake_outbox\`: durable pending canonicalization event keyed by receipt ID, lease/attempt metadata, next retry time.
- \`provider_identity_review\`: restricted conflict reason, candidate canonical contact IDs, reviewer/status, resolution audit; avoid duplicating PII.
- \`provider_delivery_attempt\`: outcome, safe error code, duration and correlation ID; no raw payload or secret.
- Canonical CRM Lead/Contact records remain the only customer-workflow entities.

Required commands:
1. \`intake.accept_provider_submission\` — provider authentication and durable receipt; idempotent on provider + submission ID + fingerprint.
2. \`intake.resolve_contact_identity\` — exact match or restricted review; no merge.
3. \`lead.create_from_provider\` — canonical CRM command; system integration principal + named action + lead policy + audit.
4. \`intake.mark_canonicalized\` — atomic outbox/receipt state update after canonical lead ID is durably known.
5. \`intake.mark_review_required\` — terminal/non-retryable identity or policy issue with review record.
6. \`intake.retry_delivery\` — service-owned retry with bounded exponential backoff and stable correlation; operator replay must not bypass idempotency.
7. \`lead.assign\` — existing manager-only assignment command, not part of provider intake transaction.

### 24.6 Idempotency and recovery contract

- Primary external identity: \`(provider_id, provider_submission_id)\`.
- Persist a normalized-envelope fingerprint. Same identity + same fingerprint → return original receipt/result; same identity + different fingerprint → conflict and review, never overwrite.
- Canonical CRM lead creation has its own idempotency key derived from immutable intake receipt ID, not from mutable contact details.
- One receipt may map to at most one canonical lead ID. Enforce unique constraints at canonicalization ledger boundary.
- Outbox delivery is at-least-once; canonical command is idempotent. Do not promise exactly-once transport.
- Worker claims rows with bounded leases/locking; expired leases are recoverable after process crash.
- Transient DB/network/service errors retry with bounded exponential backoff + jitter; permanent schema, identity, authorization or invalid-payload errors move to review/dead-letter with alert.
- Provider receives 2xx only after durable receipt and outbox commit. If receipt commit fails, return retryable 5xx. Once accepted durably, later CRM sync failure must not cause provider to create a second submission; internal worker retries.
- Operator replay requires explicit permission, reason, original receipt reference and immutable audit. Never edit original provider submission identity or fingerprint.
- Reconciliation reports: accepted receipts without canonical lead, canonical leads without receipt mapping, duplicate/conflict rates, oldest pending age, retries/dead-letter, provider delivery health.

### 24.7 Security, privacy and operational contract

- Provider secret per provider, secret-manager storage, rotation and overlap procedure; never log or expose it.
- Exact raw-body signature verification; compare signatures in constant time; enforce content type, maximum bytes, method/path allowlist and provider ID allowlist.
- Verify provider timestamp/replay nonce only according to actual provider documentation. If provider has no replay metadata, document residual risk and rely on strict idempotency plus rate/monitoring controls.
- Rate-limit by provider and trusted network boundary; do not trust arbitrary forwarded IP headers.
- Redacted structured logs: provider ID, receipt ID, safe outcome/error, latency and correlation ID only. No raw body, name, phone, email, notes, signature, token or full URL query.
- Normalize and minimize fields. Landing URL query allowlist is preferable to blacklist; strip fragments and all unknown query parameters.
- Consent/legal-basis, privacy notice version, purpose, retention/deletion and data-subject request handling are release blockers before production client data.
- Encrypt data at rest/in transit; restrict intake/review table access; define retention for failed receipts and payload fingerprints.
- Monitoring/alerts have named operational owner and actionable thresholds; health endpoint must distinguish liveness from database/provider/outbox readiness.

### 24.8 Manager queue and assignment boundary

The unassigned queue must be a projection over canonical CRM leads only:
- server-scoped by manager authorization and organizational scope;
- contains only approved manager-visible fields; no contact PII unless explicitly owner-approved;
- deterministic ordering by received time + canonical lead ID, with a matching compound cursor;
- separate counts for unassigned, pending canonicalization, review-required and stale intake; never blend intake receipts with canonical leads;
- assignment invokes existing manager assignment command, rechecks scope/version, and performs open-task handoff atomically;
- after assignment, agent sees only the approved lead projection and assigned task scope;
- provider payload cannot set employee ID, owner, role, lead stage, qualification, booking agent or trusted actor.

### 24.9 Owner decisions required before implementation

1. Actual provider(s): exact name, account/workspace, webhook docs, event types and staging environment.
2. Provider signature: exact header, canonical bytes, timestamp/nonce, key rotation and retry schedule.
3. Final canonical CRM contract: confirm first-slice \`key_contacts/key_leads\` are the intended canonical records or formally designate the existing ingress schema as temporary staging only. Current source evidence supports staging-only.
4. Contact matching: approved phone normalization country context; email policy; conflict review roles and SLA; whether name-only submissions are rejected.
5. Attribution: paid source/medium mapping, yclid semantics, first-touch/last-paid-touch overwrite policy.
6. Lead intake defaults: property/project taxonomy, lead source/channel enum, qualification default and consent fields.
7. Unassigned queue: manager-visible fields, ordering, SLA, routing/assignment owner and working-hour policy.
8. Privacy: consent/legal basis, notice version, retention/deletion, data location and provider processor terms.
9. Operations: retry limits, dead-letter owner, alert channels, reconciliation cadence and manual replay permission.
10. System principal: approve a non-human integration identity and narrowly scoped \`lead.create_from_provider\` permission.

No implementation may guess these values.

### 24.10 Work packages

**07A-1 — Provider discovery and staging contract**
- Identify actual provider and inspect its official webhook documentation.
- Capture exact signature, timestamp, retry, event and stable ID contract.
- Confirm staging form/account and non-production credentials process; no secrets in repository.

**07A-2 — Canonical CRM adapter**
- Map normalized receipt to existing canonical Contact/Lead command and field policy.
- Introduce system principal and explicit named action only after owner approval.
- Ensure no second Contact/Lead identity model is created.

**07A-3 — Durable receipt/outbox and idempotency**
- Add receipt fingerprint, outbox, lease/retry and canonical lead mapping under a reviewed schema change.
- Make same-payload replay idempotent and changed-payload replay a conflict.
- Keep receipt + outbox atomic; canonicalization idempotent.

**07A-4 — Identity review and attribution**
- Replace hidden metadata-only conflicts with explicit restricted review state.
- Confirm normalization and paid attribution semantics.
- Preserve first touch and approved last-paid-touch rules.

**07A-5 — Manager queue and assignment**
- Expose canonical unassigned leads through existing scoped CRM query.
- Keep intake pending/review states separate from manager's actionable lead queue.
- Reuse existing assignment and task-handoff command; no auto-assignment.

**07A-6 — Operational/privacy readiness**
- Provider secret rotation, rate/replay controls, redacted logs, alerts, retention, deletion and recovery.
- Reconcile pending receipts, duplicates and dead letters.

**07A-7 — Authorized end-to-end acceptance**
- Synthetic staging submission → signed webhook → durable receipt → canonical contact/lead → manager queue → assignment → agent scoped read.
- Cover same-payload replay, changed-payload replay, concurrent delivery, identity collision, provider timeout, outbox crash/recovery, policy denial, deletion/consent and PII log scan.
- Author tests now; execute only after explicit gate release.

### 24.11 Acceptance matrix (authored, NOT RUN)

| Scenario | Expected result |
|---|---|
| Valid provider signature and valid envelope | Durable intake receipt + outbox; stable receipt ID returned |
| Invalid signature | 401; no receipt or CRM write |
| Unknown provider | Deny; no fallback secret |
| Same provider/submission/fingerprint replay | Original receipt/result; no duplicate lead |
| Same provider/submission but changed normalized payload | Non-retryable conflict + restricted review; original receipt unchanged |
| Phone and email resolve to different contacts | Review required; no merge and no canonical lead |
| Existing contact has conflicting non-empty identity fields | Explicit review; no silent metadata-only acceptance or overwrite |
| Canonical CRM unavailable after receipt commit | Receipt remains pending; provider does not need to resubmit; worker retries |
| Worker crashes after canonical lead commit before receipt acknowledgement | Retry returns same canonical lead via receipt idempotency |
| Integration principal lacks \`lead.create_from_provider\` | Fail closed; receipt moves to review/blocked, no impersonation |
| Provider sends employee/owner/role fields | Ignore/reject; trusted actor and assignment remain server-owned |
| Intake accepted but not canonicalized | Not shown as an actionable CRM lead; pending intake metric visible to authorized operations |
| Canonical lead created | Appears in manager unassigned queue under scoped projection |
| Manager assigns lead | Existing assignment/handoff command applies; agent sees authorized scope |
| Provider timestamp outside approved replay window | Reject or quarantine per verified provider contract |
| PII in application logs/errors | No PII; test scan passes |
| Provider deletion/consent withdrawal event | Process only through approved privacy command and retention policy |

### 24.12 Exit criteria

- Provider and exact signature/envelope/retry contract are verified against official documentation and staging.
- Intake receipts are durably idempotent with changed-payload conflict detection.
- Canonical CRM contact/lead creation uses the existing domain model, system principal and named action.
- Contact conflicts enter explicit review; no silent merge or overwrite.
- Durable outbox/retry/reconciliation prevents stranded accepted submissions.
- Manager queue contains canonical unassigned leads only and uses existing assignment semantics.
- Attribution, consent, retention, deletion and operational ownership are approved.
- Synthetic end-to-end staging acceptance passes after explicit release of the runtime/DB/browser gate.

**Boundary:** source inspection and documentation only. No provider selected, credentials requested, source code, schema, migration, route or permission changed. No tests, CI/Actions, runtime, browser, server, database, migrations or deployment were run. Project remains \`INTERNAL_ONLY / NOT_RELEASE_READY\`.


### 24.13 Provider discovery result — repository-wide source inventory

Repository-wide read-only search and source inspection completed for provider names, webhook routes, form submission contracts, environment configuration and marketing channel references.

**Result: no actual external form provider is selected or evidenced.**

Evidence and interpretation:
- \`MARKETING_ANALYTICS_INTEGRATION_SPEC.md\` is an app-side attribution contract. It explicitly states that Yandex Metrica, the external form provider, backend and CRM API are not connected. Its \`source: "yandex"\`, \`utm_source: "yandex"\` and example \`formService: "provider-name"\` are synthetic/example values, not a provider selection.
- \`server/README.md\` explicitly says the actual form provider is unknown, the production CRM is unidentified, and the PostgreSQL reference store does not push into an external CRM.
- \`server/.env.example\` uses generic \`FORM_PROVIDER_ID=external-form\` and placeholder secret. \`server.mjs\` accepts a single configured provider ID/secret. This is a generic configuration seam, not a named vendor adapter or evidence that credentials exist.
- \`POST /webhooks/forms/:provider\` is a generic route. It authenticates exact raw-body HMAC according to the scaffold's own contract; it does not prove compatibility with any particular vendor's signature format.
- The legacy CFO channel selector includes labels such as Yandex Search, Yandex RSYA, Telegram Bot and VK lead forms. These are marketing channel labels only; no corresponding provider account, webhook, token, API client or delivery mapping was found in the inspected source. Do not infer integrations from these labels.
- Local Admin's \`external_event_ledger\` and \`/api/events/ingest\` belong to a separate local JSON prototype. The canonical architecture decision assigns CRM backend/API/persistence ownership to Event Core; Local Admin is client-only. The local ledger is not the Event Core provider intake ledger and must not become a second CRM writer.
- The canonical source mapping and repository status documents independently confirm that the Event Core ingress reference store, Local Admin JSON and browser localStorage are not one shared operational dataset; no canonical provider-to-CRM synchronization is proven.
- Repository search for Tilda, Yandex Forms and named form provider configuration did not establish a selected provider. Absence of a repository hit is not proof that no external account exists; it means no evidence is present in this codebase.

**Decision:** keep provider selection OPEN / OWNER INPUT REQUIRED. Do not build Tilda, Yandex Forms, VK, Telegram or any other vendor-specific adapter until the owner identifies the actual production form/source and supplies its official webhook/API contract. Do not request or store production credentials in this documentation phase.

#### Provider-neutral work that can proceed without vendor selection

- Keep the generic ingress boundary and canonical normalized envelope.
- Define provider registry as server-side configuration mapping provider ID → verifier implementation → field mapper → allowed event types; fail closed for unknown IDs.
- Prepare the durable receipt/outbox and canonical CRM command contracts independently of vendor-specific code.
- Keep marketing channel/source classification separate from transport provider identity.
- Add a provider onboarding checklist requiring official docs, account ownership, stable event ID, signature algorithm/canonical bytes, timestamp/replay semantics, retry policy, deletion/consent events, staging access and data-processing/privacy review.
- Do not expose a generic unsigned manual HTTP ingestion endpoint. Authorized manual lead creation remains a separate CRM command.

#### Evidence classification

| Evidence | What it proves | What it does not prove |
|---|---|---|
| Generic HMAC webhook scaffold | A provider-neutral ingress pattern exists in candidate source | Any vendor can call it unchanged |
| Generic \`external-form\` env placeholder | A configuration seam exists | A real provider is configured |
| Yandex UTM/click ID fields | Attribution payload can preserve Yandex campaign metadata | Yandex Forms or Direct Lead Forms webhook exists |
| Legacy CFO channel labels | Historical channel taxonomy exists | API/webhook integrations or live traffic |
| Local Admin event ledger | Local prototype can record generic events | Canonical Event Core intake or CRM sync |
| Canonical Event Core ownership decision | One CRM persistence/API owner is selected | CRM routes or provider sync are production-ready |

**Exit criterion for provider selection:** one named owner-approved source, official documentation/version, verified account ownership, staging endpoint/event sample, signature and retry specification, stable submission identity, consent/privacy terms, and an explicit mapping to the canonical lead contract. Until then, WP-07A-1 remains blocked on external information while provider-neutral design can continue.


## 25. WP-AUTH-DYNAMIC-07D — Deal → Finance Read-Only Drill-Down: Source Reconciliation

**Status:** source path is already present end-to-end through Event Core and Local Admin BFF; CRM deal-page presentation is incomplete. This section supersedes earlier section 23/PR wording that said the deal-finance endpoint itself was absent or unmounted. No new backend endpoint is required for the first UI integration slice.

### 25.1 Corrected current source trace

Inspected on \`feature/key-os-phase2-won-milestone-ui\`:
- \`server/src/finance-read-model.mjs\`
- \`server/src/first-slice-crm-runtime.mjs\`
- \`server/src/crm-http.mjs\`
- \`apps/local-admin/src/event-core-auth-proxy.mjs\`
- \`apps/local-admin/public/app.js\`
- finance read-model tests and finance route/BFF contract references.

Confirmed path:
1. \`createFinanceReadModel(pool, { authorizeReadFinance, authorizeReadDealFinance })\` exposes \`getDealFinance({ actorId, dealId })\`.
2. Runtime constructs the read model and injects explicit read policies. Both overview and deal-finance policy currently require manager role and \`finance.read\`.
3. Event Core exposes \`GET /api/crm/finance/deals/:dealId\`. Handler checks GET-only, \`requireFinanceRead()\`, rejects query parameters, validates UUID, calls \`getDealFinance\` and returns \`{ item }\`.
4. Local Admin BFF has an exact UUID-constrained GET route for \`/api/crm/finance/deals/:id\`, with no query parameters.
5. The manager Finance workspace calls this endpoint through \`loadCrmDealFinanceEvidence\`, selected from the Finance workspace deal dropdown.
6. The read-model response already includes:
   - canonical deal identity (deal, lead, contact, booking agent, booked timestamp);
   - commission basis and current evidence-validity result;
   - commission evidence attachments and revocation history;
   - deal-linked expenses;
   - cash movements directly linked to the deal or linked through its expenses.

**Correction:** the route and BFF forwarding are not missing. The endpoint is not absent/unmounted. The remaining gap is the presentation and navigation contract: the current browser UI loads the full response from the Finance workspace's manual deal selector, but the selected-deal panel primarily renders commission evidence and a short basis-validity statement. It does not render the complete deal financial history (basis details, deal expenses, linked receipts/payments/reconciliation state) as a coherent read-only timeline/table, and no CRM deal-page drill-down is wired to it.

### 25.2 Existing query and consistency behavior

- \`getDealFinance\` runs in a read-only \`REPEATABLE READ\` transaction.
- It verifies the actor exists and is active before reading deal data.
- It reads the canonical \`key_deals\` row, then invokes \`authorizeReadDealFinance\` with actor and deal identity.
- Commission basis is selected by canonical \`deal_id\`; evidence is joined to CRM attachments and revocation records.
- Expenses are selected by \`key_finance_expenses.deal_id\`.
- Movements include either direct \`movement.deal_id\` references or movements whose \`expense_id\` belongs to the deal.
- The response is a read model only. It does not mutate finance records or move money.
- The read model does not create a second deal identity or financial ledger.

### 25.3 Current integration gap

| Layer | Current state | Remaining gap |
|---|---|---|
| Finance domain tables | Present | None for this narrow read |
| Deal finance read model | Present | UI does not render all returned collections |
| Runtime composition | Present | Existing policy is manager + \`finance.read\`; confirm final role/action decision |
| Event Core route | Present | No new route required for current manager slice |
| Local Admin BFF | Exact GET allowlist present | No new BFF route required |
| Finance workspace | Loads one selected deal by UUID | Manual navigation; evidence-centric rendering |
| CRM deal page | Canonical deal and lifecycle/document surfaces exist | No visible finance section linked by the same deal ID |
| Cross-panel refresh | Finance workspace refreshes selected deal after evidence mutation | CRM deal view must invalidate/refetch when returning from finance writes; avoid stale duplicate state |
| Agent access | Not granted by current read policy | Keep hidden/denied unless owner explicitly approves a separate scoped agent finance projection |

### 25.4 Target user experience — reuse, do not rebuild

Inside the existing canonical CRM deal detail page, add a read-only **Финансы по сделке** section:
- Link by immutable \`deal.id\`; never by lead ID, contact ID, property ID or display label.
- Fetch the existing \`GET /api/crm/finance/deals/:dealId\` endpoint via the current BFF.
- Display commission basis (expected amount, currency, type, confirmation/evidence status and relevant contractual dates).
- Display evidence rows with current availability/scan status and revocation history; do not make evidence mutations available from the CRM page unless reusing the existing manager-only commands and confirmations.
- Display deal-linked expenses and actual movement facts, including date, type, direction, amount, currency and reconciliation status.
- Distinguish expected commission, recorded commission basis, cash receipt, expense/obligation and actual payout. Never sum different currencies.
- Clearly label unreconciled movements as pending, not verified bank cash. Expected commission is not cash received.
- Show empty, loading, forbidden, unavailable and stale states distinctly. Do not convert request failure into zero totals.
- Keep writes in the existing Finance workspace. The deal page is read-only for this slice.
- Preserve deep links and the selected canonical deal ID when navigating between CRM and Finance if the existing router supports it; otherwise use an explicit return-to-deal action.
- Reuse the same response and rendering components; do not create a second finance data store or another endpoint.

### 25.5 Authorization and data contract

- Event Core remains the only authorization authority. Client-side manager checks only hide controls; they do not grant access.
- Preserve the existing route \`requireFinanceRead()\` and read-model policy check. Both currently require manager role plus \`finance.read\`.
- Do not silently grant agents finance data because they own the deal or were the booking agent.
- If the owner later approves agent visibility, define a separate minimal projection/action and explicit row/field policy. Do not reuse the manager response wholesale.
- The CRM deal page must not fetch the endpoint until the server-provided capability projection indicates the action is available; server still rechecks.
- The deal UUID must come from the trusted canonical deal record already loaded by CRM. Never accept arbitrary client-supplied contact/lead IDs as substitutes.
- Preserve generic error behavior and do not expose SQL, raw evidence storage paths, bank secrets or provider credentials.
- Consider existence-oracle behavior for inaccessible deal IDs if future policies become narrower than current manager-wide Finance read; keep not-found/forbidden behavior consistent with the approved policy.

### 25.6 Implementation work packages

**07D-1 — UI read-only deal section**
- Add the Finance section to the existing CRM deal detail view.
- Call the existing BFF route with canonical deal ID.
- Render basis, evidence, expenses and movements as separate semantic groups.
- Do not add a new Event Core route, schema, migration, ledger or mutation.

**07D-2 — Shared rendering and refresh**
- Reuse the Finance workspace's existing response model and evidence-status rules.
- Add request sequencing/cancellation guard so changing deals cannot render stale prior results.
- Refetch after returning from Finance mutations; distinguish committed write from failed refresh.
- Avoid duplicating mutable client-side financial records.

**07D-3 — Capability and permission confirmation**
- Confirm manager \`finance.read\` includes deal drill-down in the owner-approved matrix.
- Keep agent access denied unless separately approved.
- Ensure UI visibility, BFF forwarding and Event Core policy are consistent.

**07D-4 — Authorized acceptance**
- Manager with \`finance.read\` can open a deal's finance section.
- Agent without approved finance capability is denied server-side even if the UI is manipulated.
- Unknown/inactive principal and dependency failure fail closed.
- Invalid UUID, missing deal and query parameters receive safe errors.
- Commission basis/evidence, revocation, direct expenses, expense-linked movements and direct deal movements appear once and are linked to the correct immutable deal.
- Unreconciled cash remains pending; expected commission is not represented as received.
- Currency totals remain separate.
- Empty datasets display an explicit empty state; failed requests never display zero.
- Rapidly switching deals cannot display stale data for the newly selected deal.
- Finance mutation refresh does not submit the mutation twice.
- CRM deal page and Finance workspace show consistent read-only facts from the same endpoint.

### 25.7 Acceptance status and correction

| Item | Status |
|---|---|
| Read-model method source | PRESENT |
| Runtime composition and injected policy | PRESENT |
| Event Core GET route | PRESENT |
| Local Admin BFF allowlist | PRESENT |
| Finance workspace endpoint call | PRESENT |
| Complete deal history rendering | PARTIAL / GAP |
| CRM deal-page navigation/drill-down | GAP |
| Agent finance policy | NOT APPROVED |
| Browser journey / runtime acceptance | NOT RUN |
| PostgreSQL acceptance in this audit | NOT RUN |

Earlier section 23's statement that the deal-finance route was absent is superseded by this current-branch source trace. The endpoint exists and is already forwarded; the missing work is primarily a CRM deal-page UI integration and complete rendering, not backend construction.

**Boundary:** static source inspection and documentation only. No source, route, BFF allowlist, UI, schema, migration, permission or finance record changed. No tests, Actions/CI, runtime, browser, server, database, migrations or deployment were run. Project remains \`INTERNAL_ONLY / NOT_RELEASE_READY\`.


## 26. WP-AUTH-DYNAMIC-07E — Command → Projection Refresh & Cross-Panel Consistency

**Status:** static source audit and bounded integration contract. Existing UI request sequencing is substantial; post-command dependency refresh remains fragmented. No generic event engine or second cache service is required.

### 26.1 Four separate consistency concerns

Do not conflate these mechanisms:

1. **Request sequencing / response ownership** — prevents an older asynchronous response from overwriting newer state.
2. **Workspace invalidation** — prevents hidden or abandoned reads from committing after navigation.
3. **Post-command projection refresh** — reloads read models affected by a successfully committed command.
4. **Cross-panel consistency** — ensures active and later-opened panels do not continue to show pre-command facts.

Current Local Admin has extensive implementation for (1) and (2), but there is no single owner for (3) and (4).

### 26.2 Current source mechanisms

Inspected on \`feature/key-os-phase2-won-milestone-ui\`:
- Local Admin \`public/app.js\` (CRM workspace state, loaders, widget cache, navigation invalidation, command handlers);
- Event Core \`crm-repository.mjs\`, \`task-scope-repository.mjs\`, \`crm-calendar-event-repository.mjs\`, \`crm-showing-feedback-repository.mjs\`, \`deal-repository.mjs\`, \`finance-repository.mjs\`, \`finance-read-model.mjs\`;
- \`crm-workflow-trigger-outbox-repository.mjs\`, \`background-job-repository.mjs\`;
- roadmap WP-0.4 request-sequencing and refresh work packages.

**Existing protections worth preserving:**
- Per-loader monotonically increasing request sequences and request-context ownership checks for lead list, calendar, timeline, relations, buyer matching, object lists/details, attachments, deal documents, metadata, catalogue, analytics, finance, KPI, operations, notifications and workflow configuration.
- \`invalidateCrmWorkspaceReadRequests(nextSection)\` invalidates selected in-flight reads when leaving records, objects, catalogue or finance workspaces.
- \`loadCrmLeads\` snapshots saved-view ID, grouping, offset and workspace before committing.
- Calendar and catalogue loaders snapshot their query context and ignore stale results.
- Finance overview resets prior projections before requests, validates each independent response group, records partial errors and owns its request generation.
- \`loadCrmDealFinanceEvidence\` is the single sequenced deal-evidence read path; it owns selected deal and finance workspace.
- \`refreshCrmFinanceAfterMutation\` deliberately separates committed write success from later read failure, preserves idempotency keys and warns the user not to resubmit a saved operation if refresh fails.
- Document/attachment list and detail loaders have per-record/per-item request ownership and clear prior-record projections on selection changes.
- Record-page widgets use a 10-second in-memory cache with a \`clear(context)\` method and manual forced refresh. No call to \`keyOsWidgetDataSources.clear\` was found in the inspected UI; therefore cache invalidation after domain mutations is not centrally wired.

These are valuable local guarantees, not a global freshness contract. A sequence guard only controls which response may commit; it does not cause a stale projection to be reloaded.

### 26.3 Existing mutation refresh behavior is domain-specific

| Command / mutation family | Current observed refresh behavior | Cross-panel gap |
|---|---|---|
| Lead create/update/assignment | Local handlers refresh selected lead/list in individual flows | Timeline, tasks/handoff, operations and analytics refresh ownership is not centralized |
| Interaction + follow-up task | Command atomically creates interaction + task + audit/outbox; UI has local refresh flows | Task list, calendar, lead timeline, operations and KPI can be refreshed by different paths |
| Task status | Existing task handlers refresh the local task surface/calendar selectively | Operations/KPI and other task views do not share one dependency contract |
| Calendar/showing create/update/attendance | Several handlers explicitly reload calendar and sometimes notifications | Lead timeline, tasks and operations are not consistently invalidated by one command map |
| Showing feedback | Repository writes audit + workflow outbox transactionally; UI reloads calendar in the local flow | Buyer-matching/lead detail surfaces need explicit dependency decision and refresh ownership |
| Buyer requirements/shortlist | UI explicitly reloads buyer-matching read model after each write | Related record widgets or other active views have no shared invalidation signal |
| Deal booking | Canonical immutable deal command and audit path exist; UI refresh is local to booking flow | Deal list, lead timeline, Finance deal picker, analytics/KPI and CRM deal detail need one declared dependency set |
| Finance writes | Ten finance mutations use single-writer guard and post-commit \`refreshCrmFinanceAfterMutation\` | Refresh is intentionally skipped when Finance workspace is hidden; other dependent surfaces need dirty-on-return behavior |
| Deal document/attachment writes | Explicitly reload document list/detail and attachment list in the local flow | Good local pattern, but not a shared cross-panel registry |
| Catalogue changes | Catalogue loader has query/request sequencing | Buyer suggestions, property pickers and record widgets need explicit freshness rules |
| Metadata/layout/widget changes | Dedicated metadata/layout reload and save sequencing | Dependent record-browser views and cached widgets need targeted invalidation |

The matrix is a source-derived dependency hypothesis. Exact dependency edges must be confirmed against each read-model SQL and command's committed side effects before implementation; do not blindly refresh every panel after every write.

### 26.4 Audit vs workflow outbox vs projection invalidation

The project already has a \`key_workflow_trigger_outbox\` adapter:
- \`crm-workflow-trigger-outbox-repository.mjs\` derives a versioned workflow occurrence from a persisted canonical audit row;
- it requires the same PostgreSQL transaction client as the domain mutation/audit insert;
- it validates event fingerprint and source identity, uses unique source event semantics and can enqueue pending occurrences into the existing background-job repository transactionally.

This outbox is a **workflow automation delivery boundary**, not a UI cache invalidation bus and not a universal domain change log.

Important limitations:
- Only commands that explicitly append an occurrence have an outbox record. The CRM interaction+task and showing-feedback paths do; task status, calendar changes, deal booking and Finance mutations must not be assumed to have equivalent outbox coverage merely because they write audit rows or background jobs.
- Calendar reminder jobs in \`background-job-repository.mjs\` are scheduled work, not projection invalidation events.
- The roadmap explicitly records that the current background worker does not register \`crm.workflow.execute.v1\`; generic workflow execution is not operationally proven. Do not make UI freshness depend on the workflow engine or expand that engine to solve this problem.
- Audit rows are immutable history, but no universal consumer currently turns every domain audit into a projection refresh notification.

Therefore, do not rename or repurpose workflow outbox as a generic projection bus. Keep workflow automation and UI freshness as separate concerns.

### 26.5 Target: small command-to-projection dependency registry

Introduce one small, typed dependency contract in the Local Admin integration layer; no new service, table, queue or universal event engine.

Logical shape:
- command key (known server route/command family);
- canonical resource identity (leadId, taskId, eventId, dealId, propertyId, objectKey/recordId as applicable);
- affected projection keys;
- active-panel refresh function;
- inactive-panel dirty marker;
- freshness/refresh failure state.

The registry is a dependency map, not an authorization source. Event Core remains the only authorization authority. Client role checks only control presentation.

Recommended behavior:
1. A mutation handler awaits the server command.
2. Only after confirmed command success does it call the registry with the typed command key and canonical resource IDs.
3. Registry increments the affected projection generations immediately, so in-flight pre-mutation responses cannot overwrite post-mutation state.
4. If an affected projection is currently visible and its context matches, reload it through its existing loader (preserving query, saved view, date range, pagination policy and selected record where safe).
5. If hidden, mark it dirty; on next activation, reload before presenting it as fresh.
6. If a reload fails after a committed write, retain the successful command result, show a stale/unavailable indicator and a retry-refresh action. Never show “write failed” and never resubmit the mutation.
7. Refresh only projections whose dependency is proven. Avoid a full workspace reload and avoid refreshing unrelated panels.
8. Keep each loader's current sequence/context guard. The registry orchestrates loaders; it does not replace their ownership checks.
9. Widget cache invalidation must be keyed by affected object/record context; use existing \`clear(context)\` or forced loader refresh rather than adding a second cache.
10. On session/user change, clear all client projection caches/dirty markers and increment all outstanding request generations.

Proposed projection keys (reusing existing loaders/state):
- \`crm.lead.list\`, \`crm.lead.detail\`, \`crm.lead.timeline\`, \`crm.lead.relations\`;
- \`crm.task.list\`, \`crm.task.detail\`, \`crm.calendar\`;
- \`crm.buyer_matching\`, \`crm.property.catalogue\`, \`crm.property.pickers\`;
- \`crm.deal.list\`, \`crm.deal.detail\`, \`crm.deal.documents\`, \`crm.deal.attachments\`;
- \`finance.overview\`, \`finance.deal_detail\`, \`finance.movements\`, \`finance.expenses\`, \`finance.compensation\`;
- \`analytics.sales\`, \`analytics.kpi\`, \`operations.overview\`, \`notifications.inbox\`;
- \`crm.record.widgets\`, \`crm.object.metadata\`, \`crm.saved_views\`.

### 26.6 Initial dependency matrix — proposed, pending per-query confirmation

| Successful command | Candidate projections to invalidate |
|---|---|
| \`lead.create/update\` | lead list, lead detail, lead timeline, operations, sales analytics, KPI |
| \`lead.assign/reassign\` | lead list/detail/timeline, task list and handoff views, calendar if assignment affects event responsibility, operations, notifications, KPI |
| \`interaction.record_and_task.create\` | lead timeline/detail, task list/detail, calendar if event-linked, operations, sales analytics, KPI, notifications where generated |
| \`task.status.transition\` | task list/detail, calendar, operations, KPI |
| \`calendar_event.create/update\` | calendar, linked lead timeline/detail, task projections only if task linkage changed, notifications/reminders where applicable |
| \`showing.attendance.record/correct\` | calendar, linked lead timeline/detail, notifications, downstream feedback controls |
| \`showing.feedback.record/correct\` | calendar/showing detail, linked lead timeline, buyer-matching history only if its read model consumes feedback |
| \`buyer_requirement.save\` | buyer-matching requirements and suggestions |
| \`shortlist.add/update\` | buyer-matching shortlist/history, linked deal/lead widgets only where those sources consume shortlist |
| \`deal.book\` | lead detail/timeline, deal list/detail, Finance deal picker/deal read model, sales analytics, KPI, operations |
| \`finance.*\` | finance overview and only affected finance sublists; deal-finance detail for the same deal; CRM deal finance section if open; compensation/KPI only for commands that affect their read models |
| \`deal.document.* / attachment.*\` | deal document list/detail, deal attachments, finance evidence detail if commission evidence changed |
| \`catalogue.*\` | catalogue, property pickers, buyer suggestions only where the relevant query depends on changed property/project fields |
| \`metadata.* / layout.*\` | metadata, object list/detail, saved views and affected record widgets |

This is a candidate dependency contract, not authorization or product-policy approval. Before implementation, trace each named read model to determine whether it actually consumes the mutated table/field and whether the mutation changes its membership, ordering, count or aggregate.

### 26.7 Freshness state contract

Each projection should distinguish:
- **fresh** — last successful read completed after the latest known relevant command;
- **refreshing** — a newer read is in flight;
- **stale** — a relevant command committed after the last successful read, or refresh failed;
- **unavailable** — no valid projection has loaded for the current context;
- **partial** — independent projection groups loaded with explicit failures.

Rules:
- Never represent stale data as fresh merely because the previous array is non-empty.
- Never translate a failed read into a valid zero/empty result.
- Keep committed mutation status separate from projection refresh status.
- A hidden dirty projection must refresh before it is represented as current when reopened.
- A late pre-command response must not clear the dirty marker or become current.
- Refresh failures do not rotate or clear mutation idempotency keys.
- Use server timestamps/version/cursor only where the existing API provides them; do not invent a global revision counter without a real transactional source.
- For multi-panel screens, freshness is per projection, not one global page boolean.

### 26.8 Implementation work packages

**07E-1 — Read-model dependency trace**
- For each candidate edge, inspect the repository query and identify the tables/fields that determine rows, totals, sorting, grouping and derived aggregates.
- Mark proven, conditional or not-dependent edges.
- Do not use a blanket “refresh all” strategy.

**07E-2 — Registry and typed command outcomes**
- Add a small UI integration module/map that maps successful command families and canonical resource IDs to projection keys.
- Keep it deterministic and explicit; no generic workflow engine or runtime expression language.
- Preserve existing route and response contracts unless a concrete missing resource ID prevents safe invalidation.

**07E-3 — Refresh orchestration**
- Reuse existing loaders and request sequences.
- Invalidate affected in-flight reads before triggering fresh reads.
- Reload visible projections; mark hidden ones dirty.
- Keep list filters, saved views, selected record, pagination and date range where safe; reset pagination only when membership/order semantics require it.

**07E-4 — Widget and record-page cache**
- Wire the existing widget cache \`clear(context)\` into proven mutation dependencies.
- Ensure selected record/object/role context is part of cache identity and clear all user-scoped data on session change.
- Do not add a second cache or arbitrary long TTL.

**07E-5 — Stale/partial UI states**
- Add per-projection stale/unavailable/partial indicators and retry-refresh actions.
- Preserve successful write confirmation if refresh fails.
- Avoid false empty states and avoid duplicate command submissions.

**07E-6 — End-to-end acceptance**
- Cover command → active projection refresh, command → hidden dirty marker → refresh on activation, out-of-order pre/post-command responses, refresh failure after committed write, rapid navigation, role/session switch, finance write and same-deal drill-down, lead reassignment/task handoff, showing feedback and booking.
- Execute only after the project runtime/browser/PostgreSQL gate is explicitly released.

### 26.9 Acceptance matrix (authored, NOT RUN)

| Scenario | Expected result |
|---|---|
| Relevant command commits while its projection is visible | Projection generation invalidated and existing loader refetches once |
| Relevant command commits while projection is hidden | Projection marked dirty and fetched on activation |
| Unrelated command commits | No unnecessary projection reload |
| Pre-command GET resolves after command success | Old response ignored; projection remains stale until post-command read succeeds |
| Post-command GET fails | Write remains successful; projection marked stale/unavailable; retry refresh only |
| User rapidly changes record/workspace | Existing sequence and context guards prevent cross-record data leakage |
| Finance write succeeds but refresh fails | Success preserved; explicit refresh warning; no mutation resubmission |
| Deal booking commits | Deal/lead/Finance/analytics dependencies update according to verified read-model edges |
| Lead reassignment commits | Current owner/task handoff projections update; previous agent does not retain stale actionable view |
| User/session changes | All user-scoped projection state and cache invalidated |
| Widget data source affected by mutation | Existing widget cache is cleared or forced read is used |
| Workflow outbox delivery is delayed/disabled | UI projection freshness remains correct; no dependency on generic workflow runner |
| Partial dashboard load | Successful sections remain usable; failed sections show unavailable, not zero |
| No matching dependency edge | No global reload or unrelated data churn |

### 26.10 Exit criteria and scope boundary

WP-07E is complete only when:
- every supported command family has a reviewed, query-backed dependency map;
- active and inactive projections share one invalidation/refresh owner;
- existing request sequencing remains intact;
- widget cache invalidation is connected to proven dependencies;
- write success and refresh success remain separate;
- stale/partial/unavailable states are visible and recoverable;
- targeted source-contract tests are authored and then run only after gate release;
- browser and PostgreSQL acceptance verify the critical cross-panel journeys after explicit authorization.

**Do not build:** a second event store, universal workflow engine, generic pub/sub service, global cache daemon, new audit log, or a full workspace reload after every mutation. The existing Event Core audit/outbox, domain repositories and Local Admin loaders remain the sources to reuse.

**Boundary:** static source inspection and documentation only. No production source, schema, migration, route, permission or UI changed. No tests, GitHub Actions/CI, runtime, browser, server, database, migrations or deployment were run. Project remains \`INTERNAL_ONLY / NOT_RELEASE_READY\`.


## 27. WP-AUTH-DYNAMIC-07E-1 — Query-Backed Projection Dependency Audit

**Status:** source SQL traced for the critical lead/task/calendar/deal/finance journeys. This section narrows the candidate matrix in §26.6. It is still a static source audit; no runtime behavior or live deployment is inferred.

### 27.1 Source set

Inspected on \`feature/key-os-phase2-won-milestone-ui\`:
- \`lead-scope-repository.mjs\`, \`lead-assignment-repository.mjs\`, \`lead-details-command-repository.mjs\`;
- \`crm-repository.mjs\`, \`task-scope-repository.mjs\`, \`timeline-scope-repository.mjs\`;
- \`crm-calendar-repository.mjs\`, \`crm-calendar-event-repository.mjs\`, \`crm-showing-feedback-repository.mjs\`;
- \`buyer-matching-repository.mjs\`, \`real-estate-catalog-repository.mjs\`;
- \`deal-repository.mjs\`, \`deal-scope-repository.mjs\`;
- \`crm-operations-repository.mjs\`, \`crm-sales-analytics-repository.mjs\`, \`agent-kpi-repository.mjs\`;
- \`finance-repository.mjs\`, \`finance-read-model.mjs\`.

The map below is based on actual FROM/JOIN/aggregate predicates and not merely on names of routes or screens.

### 27.2 Confirmed query dependencies

| Projection / repository method | Source tables and material dependencies |
|---|---|
| Lead list/detail — \`lead-scope-repository\` | \`key_leads\` + \`key_contacts\`; list filters/order/count/grouping use lead fields and contact identity; configured custom lead columns additionally read object/field metadata and custom field values. |
| Lead timeline — \`timeline-scope-repository.listLeadTimeline\` | \`key_interactions\`, \`key_audit_events\`, \`key_tasks\`, \`key_calendar_events\`, \`key_calendar_event_properties\`, \`key_properties\`, \`key_projects\`, \`key_users\`; current responsible-lead scope is applied. It does not currently union \`key_deals\` or showing-feedback rows. |
| Task list/detail — \`task-scope-repository\` | \`key_tasks\` joined to \`key_leads\`; selected fields include status, assignment, due date, priority, lead/contact IDs and task metadata. |
| Combined CRM calendar — \`crm-calendar-repository.listCalendarTasks\` | UNION of \`key_tasks\`, \`key_interactions\`, and \`key_deals\`, joined to \`key_leads\`, \`key_contacts\`, \`key_users\`; all three branches affect the calendar projection. |
| Showing calendar — \`crm-calendar-event-repository.list\` | \`key_calendar_events\` joined to \`key_leads\`, \`key_contacts\`, \`key_users\`; nested attendee projection reads \`key_calendar_event_attendees\`; property projection reads \`key_calendar_event_properties\`, \`key_properties\`, \`key_projects\`. |
| Showing feedback list | \`key_calendar_events\`, \`key_interactions\`, \`key_calendar_event_properties\`, \`key_properties\`, \`key_projects\`, \`key_calendar_event_property_feedback\`. |
| Buyer Matching read/suggestions | \`key_leads\`, \`key_buyer_requirements\`, \`key_buyer_shortlist_items\`, \`key_properties\`, \`key_projects\`, \`key_developers\`, \`key_calendar_event_property_feedback\`, \`key_calendar_events\`, \`key_calendar_event_properties\`. Feedback history and property availability/attributes participate in matching output. |
| Deal list — \`finance-read-model.listDeals\` / deal scope | \`key_deals\`, \`key_leads\`, \`key_contacts\`, \`key_users\`, plus commission basis/allocation/evidence/attachment/revocation state for financial columns. |
| Deal finance drill-down — \`getDealFinance\` | \`key_deals\`, \`key_finance_commission_bases\`, \`key_finance_commission_basis_evidence\`, \`key_crm_attachments\`, \`key_finance_commission_basis_evidence_revocations\`, \`key_finance_expenses\`, \`key_finance_movements\`. |
| Manager operations overview | Workload query aggregates \`key_leads.responsible_user_id\` and \`key_tasks.assigned_to/status/due_at\`; task queue reads \`key_tasks\`, \`key_leads\`, \`key_users\`, \`key_contacts\`; signal query counts overdue tasks, due tasks, unassigned leads and untouched leads using \`key_interactions\`. |
| Sales analytics — \`getSalesAnalytics\` | Lead cohort by \`key_leads.received_at\`; deal funnel/stages by \`key_deals\` + \`key_deal_lifecycle_events\`; response/interaction activity by \`key_interactions\`; task activity by \`key_tasks\`; showing summary and agent activity by \`key_calendar_events\` plus showing-linked \`key_tasks\`. |
| Agent KPI — \`getPerformance\` | Plans/targets from \`key_agent_kpi_plans\` + \`key_agent_kpi_plan_targets\`; actuals from \`key_leads\`, \`key_interactions\`, \`key_deals\`, \`key_deal_lifecycle_events\`, \`key_tasks\`. |
| Finance overview | \`key_finance_movements\`, \`key_finance_expenses\`, \`key_finance_commission_bases\`, evidence validity through \`key_finance_commission_basis_evidence\`, \`key_crm_attachments\`, and evidence revocations. |
| Finance compensation | Commission allocations, deals, users, commission bases/evidence, movements and payout reconciliation; expense payment totals also feed expense list via movement aggregation. |
| Finance account balances/journal | Accounts and movements for balances; journal combines movements, expenses, commission basis and marketing spend source rows. |

### 27.3 Query-backed dependency matrix

Legend:
- **P** — proven direct read dependency from inspected SQL;
- **C** — conditional dependency (only if the command changes the exact joined/aggregated fact, selected date range, or current actor's scope);
- **—** — no dependency found in the inspected query; do not invalidate on the basis of this audit alone.

| Command / changed fact | Lead list/detail | Lead timeline | Task list | Combined calendar | Showing calendar | Buyer Matching | Deal list/detail | Operations | Sales analytics | Agent KPI | Finance |
|---|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|:---:|
| Lead create / intake | P | — | — | — | — | C | — | P | P | P | — |
| Lead detail field update | P | P* | — | — | — | C | — | — | — | — | — |
| Lead assignment / reassignment | P | P | C | C | C | — | — | P | C | P | — |
| Interaction + follow-up task | — | P | P | P | — | — | — | P | P | P | — |
| Task status transition | — | P | P | P | — | — | — | P | P | P | — |
| Calendar/showing create/update | — | P | C | — | P | C | — | — | P | — | — |
| Showing attendance record/correction | — | P | — | — | P | C | — | — | P | — | — |
| Showing property feedback | — | — | — | — | P | P | — | — | — | — | — |
| Buyer requirement / shortlist write | — | — | — | — | — | P | — | — | — | — | — |
| Confirmed booking → deal | — | — | — | P | — | — | P | — | P | P | C |
| Commission basis / allocation / evidence / revocation | — | — | — | — | — | — | P | — | — | — | P |
| Deal-linked expense create/update | — | — | — | — | — | — | P | — | — | — | P |
| Finance movement / reconciliation | — | — | — | — | — | — | P | — | — | C | P |
| Property/project catalogue update | — | — | — | — | C | P | C | — | — | — | — |

\* Timeline's SQL includes lead detail audit events (such as \`lead.details_updated\`), not arbitrary changes to every lead column. A detail update must invalidate timeline only if it emits one of the timeline-supported audit event types and the timeline query can display it.

**Important scope qualifications:**
- Lead assignment changes the lead list's responsible owner and the manager workload aggregates. Reassignment can also change open task assignees through the same transaction. The agent's calendar visibility is affected because task/interaction/deal calendar branches join the lead and apply current lead ownership; exact manager calendar behavior depends on its optional assignee filter.
- Lead assignment changes the KPI lead-received grouping because \`getPerformance\` groups \`key_leads\` by current \`responsible_user_id\`; it does not change the received-at cohort itself.
- Lead intake changes the sales-analytics cohort denominator and KPI leads-received actuals. It affects Buyer Matching only when the lead's active requirement/read surface is created or becomes visible.
- Interaction + task changes timeline, task list, combined calendar, operations workload/signals, sales analytics and KPI because those queries read the inserted rows. The first-response/untouched-lead values change only when the interaction is an eligible outbound response after lead receipt.
- Task status changes task/calendar/operations and the completed-task aggregates in sales analytics/KPI. A status audit row also appears in lead timeline.
- Showing creation/update changes the showing calendar, lead timeline and showing analytics; the combined CRM calendar does not query \`key_calendar_events\` (it reads task, interaction and deal events), so do not refresh it merely because a showing event changed.
- Attendance changes showing calendar, timeline event fields and showing analytics. Feedback changes the feedback list and Buyer Matching history/suggestions; the timeline SQL does not read feedback rows.
- Deal booking changes the combined CRM calendar, deal list, sales analytics and KPI. It does not currently appear in the inspected lead timeline SQL. Finance drill-down becomes available for the new immutable deal identity, but the deal has no commission/expense/movement facts merely by being booked.
- Commission/evidence changes affect deal financial columns, commission validity, finance overview, compensation and the same deal's Finance drill-down. Evidence revocation can change confirmation eligibility even though no deal/expense/movement row changes.
- Expense writes affect finance overview, expense list, journal and the same deal's drill-down when deal-linked. They do not affect cash account balances until a movement is recorded.
- Movement writes affect finance overview, movement list, journal and account balances; commission receipt/payout and expense payment types also affect their respective compensation/expense projections. KPI is not driven by finance movement tables in the inspected \`getPerformance\` query.
- Catalogue changes affect Buyer Matching because property/project/developer attributes participate in candidate scoring and detail. They affect showing/property pickers and deal references only when those projections display the changed catalogue fields.

### 27.4 Key corrections to §26.6 candidate edges

1. **Remove** the proposed unconditional \`deal.book → lead timeline\` edge: current \`timeline-scope-repository\` query does not include \`key_deals\`.
2. **Remove** the proposed \`showing.feedback → lead timeline\` edge: current timeline query does not read feedback rows.
3. **Remove** the proposed \`showing.* → combined CRM calendar\` edge: the combined calendar query is a UNION of task, interaction and deal rows, not showing-event rows. The separate showing calendar is the direct dependency.
4. **Add** the explicit \`showing feedback → Buyer Matching\` dependency: matching reads feedback history.
5. **Add** \`lead assignment → Agent KPI\`: KPI lead actuals group current lead rows by \`responsible_user_id\`.
6. **Split** finance invalidation by write type. Expenses, commission basis/evidence, movements, reconciliations and account updates do not share identical dependent projections.
7. **Do not refresh account balances on expense-only writes**; balances are derived from account opening balances and movement rows.
8. **Do not refresh finance on deal booking solely because a deal exists**; the Finance deal picker/list may need the new deal, while deal-finance history remains empty until finance facts are recorded.

### 27.5 Safe orchestration rules derived from query structure

- A command registry entry must specify the changed fact, not only the endpoint name. For example, \`finance.movement.record\` carries movement type, dealId, expenseId, accountRef and agentId so only affected projections are invalidated.
- Use resource IDs to scope detail invalidation (\`leadId\`, \`eventId\`, \`dealId\`, \`expenseId\`, \`propertyId\`); list/aggregate projections still need refresh when row membership, ordering, counts or totals can change.
- A list refresh must preserve its filter/saved view only if the saved view remains authorized and its query semantics are still valid. Existing WP-AUTH-DYNAMIC-03 replay rules continue to apply.
- Current actor's visibility can change after lead reassignment. Clear or reload both previous and new assignee scoped projections; do not merely refresh the manager's selected lead detail.
- For a multi-write transaction (lead reassignment + task handoffs; interaction + task; finance transfer pair), emit one post-commit invalidation batch only after the whole transaction is confirmed committed.
- No invalidation should be emitted for rejected commands, rolled-back transactions, or idempotent no-op commands unless the response proves a previously committed resource was not yet reflected in a projection.
- Time-windowed analytics/KPI are conditional: invalidate only if the changed record's effective timestamp falls within the currently selected report window or if a current-state predicate (such as open overdue tasks) can change independently of that window.
- Projection reads remain authoritative. Client invalidation only asks the existing read model to reload; it must not calculate or patch server aggregates locally.

### 27.6 Remaining source questions before implementation

- Inspect the exact Event Core/UI route wiring for every repository above and confirm which UI loaders correspond to each read method.
- Confirm whether the CRM deal page currently loads deal detail and Finance drill-down independently, and identify its selected-deal state owner.
- Confirm whether lead detail updates always emit \`lead.details_updated\` with the exact \`entity_type/entity_id\` and timeline-supported audit shape.
- Confirm all finance command HTTP response shapes expose enough canonical resource IDs for scoped invalidation; do not infer IDs from labels or list position.
- Confirm the selected report period and report refresh policy for sales analytics/KPI; avoid reloading expensive analytics for mutations outside the selected cohort unless current-state aggregates are affected.
- Confirm Buyer Matching cache/read behavior after catalogue changes and feedback corrections.
- Confirm that session/role change clears all projection and widget cache state, including hidden dirty markers.

### 27.7 WP-07E-1 exit status

**Completed for the critical SQL paths**: lead list/detail, assignment, task list, lead timeline, both calendar projections, showing feedback, Buyer Matching, deal finance, operations, sales analytics, agent KPI and Finance read models have query-backed source dependencies documented.

**Not complete for implementation**: exact route-to-loader wiring, all finance response identifiers, report-window conditional refresh, and browser/PostgreSQL acceptance remain open. No source changes or tests were made.

Next bounded step: WP-07E-2 — define the minimal typed command dependency registry using this corrected matrix, after route-to-loader wiring is checked. No event engine, table, queue or server projection service is proposed.


## 28. WP-AUTH-DYNAMIC-07E-2 — Route → Repository → Read Model → UI Loader Wiring

**Status:** critical route-to-loader paths inspected. The architecture dependency registry must not assume every Event Core route is reachable through Local Admin BFF. Several UI command calls currently have no matching BFF allowlist entry.

### 28.1 Runtime composition

\`first-slice-crm-runtime.mjs\` constructs and injects the core repositories into \`createCrmHttpHandler\`, including:
- CRM/lead, task, timeline and assignment runtime;
- combined calendar and calendar-event repositories;
- Buyer Matching and showing feedback;
- deal command and deal scope;
- Finance repository and Finance read model;
- sales analytics, KPI and operations.

This confirms source composition, not default server mounting, production deployment or acceptance. Existing server opt-in/release gates from §23 remain in force.

### 28.2 Critical read path map

| UI loader / state owner | Local Admin request | Event Core route → repository/read model | Refresh owner currently observed |
|---|---|---|---|
| \`loadCrmLeads\` / lead workspace | \`GET /api/crm/leads\` | \`crm-http\` → \`leadRepository.listAllLeadsForManager/listAssignedLeads\` | Lead workspace loader; saved-view/filter state preserved |
| Lead record detail | \`GET /api/crm/leads/:id\` | \`crm-http\` → lead detail/scope repository | Record selection loader |
| \`loadCrmTimeline\` | \`GET /api/crm/leads/:id/timeline\` | \`crm-http\` → \`timelineRepository.listLeadTimeline\` | Timeline tab loader |
| \`loadCrmCalendar\` | \`GET /api/crm/calendar\` | \`crm-http\` → \`calendarRepository.listCalendarTasks\` + \`calendarEventRepository.list\` | Calendar loader; cursor/date/assignee context |
| Task object workspace | \`GET /api/crm/records/tasks\` and/or \`GET /api/crm/tasks\` | \`crm-http\` → generic record scope / \`taskRepository\` | Record-object loader |
| \`loadBuyerMatching\` | \`GET /api/crm/leads/:id/buyer-matching\`, \`GET .../suggestions\` | \`crm-http\` → \`buyerMatchingRepository.get/suggest\` | Buyer Matching tab loader |
| Deal object workspace | \`GET /api/crm/records/deals\` | \`crm-http\` → \`crmRecordScopeRepository\` | Record-object loader |
| \`loadCrmSalesAnalytics\` | \`GET /api/crm/analytics/widgets\` | \`crm-http\` → \`widgetAggregationRepository\` → sales analytics repository | Analytics loader (not the direct \`/analytics/sales\` route) |
| \`loadCrmKpi\` | \`GET /api/crm/kpi/agents\`, \`/plans\`, \`/performance\` | \`crm-http\` → \`agentKpiRepository\` | KPI loader; month + analytics tab context |
| \`loadCrmOperations\` | \`GET /api/crm/operations/overview\` | \`crm-http\` → \`operationsRepository.getManagerOverview\` | Operations loader |
| \`loadCrmFinanceOverview\` | balances, overview, deals, unreconciled, movements/history, expenses, compensation, summary | \`crm-http\` → \`financeReadModel\` methods | Finance workspace loader; eight independent read groups with partial errors |
| \`loadCrmDealFinanceEvidence\` | \`GET /api/crm/finance/deals/:id\` | \`crm-http\` → \`financeReadModel.getDealFinance\` | Selected deal + Finance workspace request sequence |

**Important naming correction:** the UI function \`loadCrmSalesAnalytics\` calls \`/api/crm/analytics/widgets\`, not \`/api/crm/analytics/sales\`. The latter route exists separately. Refresh dependencies must follow the actual endpoint used by the active UI and its widget aggregation composition.

### 28.3 Critical command path map

| UI command | Event Core route/repository | UI refresh after success | BFF allowlist finding |
|---|---|---|---|
| Manual lead create | \`POST /api/crm/leads\` → \`manualLeadRepository.createLead\` | Lead workspace flow reloads list/detail | Route/method is allowed |
| Lead assignment | \`POST /api/crm/leads/:id/assignment\` → assignment runtime | Local assignment handlers; refresh is not a common cross-panel batch | Route/method is allowed |
| Interaction + next task | \`POST /api/crm/leads/:id/interactions\` → atomic interaction/task command | One UI path reloads interaction object records; another local flow may refresh related record state | Route/method is allowed |
| Task completion/cancel | \`PATCH /api/crm/tasks/:id/status\` → task scope repository | Task object records; not all operations/KPI/calendar panels are refreshed | Route/method is allowed |
| Showing create/update/attendance | \`POST /api/crm/calendar/events\`, \`PATCH /api/crm/calendar/events/:id\`, \`POST .../attendance\` → calendar event repository | Calendar reload; attendance flow also reloads notifications | Routes/methods are allowed |
| Per-property feedback | \`POST /api/crm/leads/:leadId/calendar-events/:eventId/properties/:propertyId/feedback\` → showing feedback repository | Current handler reloads calendar | Route/method is allowed |
| Buyer requirement save | \`PUT /api/crm/leads/:id/buyer-matching\` → \`buyerMatchingRepository.save\` | Buyer Matching reload | **No matching BFF PUT entry** |
| Shortlist add/update | \`POST /api/crm/leads/:id/shortlist\`, \`PATCH .../shortlist/:itemId\` → Buyer Matching repository | Buyer Matching reload | **No matching BFF POST/PATCH entries** |
| Confirmed booking → deal | \`POST /api/crm/leads/:id/deals\` → \`dealCommandRepository.createDeal\` | Deal object list reload only; no lead/analytics/KPI/Finance invalidation | **No matching BFF POST entry** |
| Finance commission evidence add/revoke | \`POST /api/crm/finance/commission-basis-evidence/add\` and \`/revoke\` → Finance repository | Finance refresh helper | **No matching BFF entries** |
| Finance account/transfer/basis/movement/reconcile/expense/payment/allocations/payouts | Corresponding POST routes → Finance repository | \`refreshCrmFinanceAfterMutation\` if Finance workspace is visible | Most listed write routes have BFF entries; verify exact route per action before treating as reachable |
| Deal lifecycle | \`POST /api/crm/deals/:id/lifecycle\` → lifecycle repository | Reloads deal detail + lifecycle widget source | Route/method is allowed |

The BFF findings are static allowlist comparison against \`CRM_ROUTES\` in \`event-core-auth-proxy.mjs\`. They do not prove a request was attempted in a running application. They do establish that the inspected BFF allowlist has no matching route/method entry for those UI calls.

### 28.4 Critical integration blockers

**P0 — booking command is not wired end-to-end through the current BFF allowlist.**
- Event Core contains the manager-only \`POST /api/crm/leads/:id/deals\` branch and injected deal command repository.
- Local Admin UI submits this exact POST.
- The current BFF \`CRM_ROUTES\` list does not contain this route.
- Consequently source presence in Event Core + UI does not establish a callable integrated booking flow through the current BFF.
- Do not mark \`deal.book\` as a working command or depend on its post-command invalidation until the BFF route is explicitly reviewed, authorized and added under its own release gate.

**P0 — Buyer Matching write UI is not wired through the current BFF allowlist.**
- Event Core implements PUT buyer requirement and POST/PATCH shortlist writes.
- UI submits all three methods.
- BFF currently exposes GET and suggestions GET only.
- Read-side refresh code after a write does not fix a write that cannot traverse the BFF. Keep the write dependency map documented but gated.

**Correction from WP-07E-3 source recheck — Finance evidence add/revoke is BFF-allowed.**
- The current BFF allowlist explicitly contains `POST /api/crm/finance/commission-basis-evidence/add` and `/revoke` (the grouped `(add|revoke)` route at the inspected allowlist entries).
- Event Core has matching POST branches and UI handlers.
- Therefore these commands are not blocked by a missing BFF route. Their named-action/permission and end-to-end acceptance gates remain separate.

**P1 — Current command refresh is narrower than its read-model dependency graph.**
- Booking refreshes the deal object list only; it does not refresh the lead record, sales analytics, KPI or Finance deal picker.
- Task status refreshes the task object list; other dependent projections are not centrally refreshed.
- Interaction + task path reloads the interactions object surface; it does not establish a shared post-commit refresh batch for lead timeline, task list, combined calendar, operations, analytics and KPI.
- Showing feedback handler reloads calendar; Buyer Matching history/suggestions are not refreshed in the same handler.
- Lead assignment handlers do not consistently refresh manager workload, analytics/KPI and old/new assignee task/calendar projections.
- Finance helper reloads Finance only when that workspace is visible; no universal dirty-on-return mechanism was verified.

### 28.5 Minimal implementation boundary for WP-07E-2

Do not implement the projection registry by blindly wrapping every \`crmRequest\` call. Use a typed post-success command integration point only after the actual BFF route/method is authorized and reachable.

Required command outcome envelope (client-side, not a new server response contract unless necessary):
- stable command key;
- confirmed success vs duplicate/no-op;
- canonical resource IDs already returned by the response or known from the submitted resource path;
- affected fact type (e.g. task status, assignment owner, showing attendance, expense payment, commission evidence revocation);
- request/context identity needed to avoid invalidating another selected record.

For commands with missing BFF route:
- keep command family in the registry specification as \`blocked_by_route_gate\`;
- do not simulate success, optimistic patch, or emit a success invalidation event;
- route allowlist and named action policy must be approved independently under WP-AUTH-DYNAMIC-04 before enablement.

For reachable commands:
- one invalidation batch after confirmed HTTP success;
- preserve existing request sequence guards;
- visible projection reloads via existing loader;
- hidden projection marked dirty and refreshed on activation;
- no global workspace reload;
- post-commit refresh failure never resubmits mutation.

### 28.6 Route-to-loader acceptance matrix (authored, NOT RUN)

| Scenario | Expected result |
|---|---|
| Event Core route exists but BFF method absent | UI command remains blocked; no success or invalidation assumed |
| BFF and Event Core route/method are present | Command can proceed to authorization and repository |
| Booking route is enabled after approval | Deal list, lead context, combined calendar, analytics/KPI and Finance deal picker update according to §27 dependencies |
| Buyer Matching writes are enabled after approval | Buyer requirements/shortlist and suggestions reload; no unrelated panel refresh |
| Finance evidence add/revoke is enabled after approval | Finance overview, deal financial columns and selected deal drill-down refresh |
| Task status succeeds | Task list/detail, combined calendar, operations, analytics/KPI and timeline update where query dependencies apply |
| Interaction + task succeeds | Timeline, task list, combined calendar, operations, analytics/KPI update from existing loaders |
| Showing feedback succeeds | Showing calendar and Buyer Matching read model refresh; timeline is not refreshed solely for feedback |
| Finance write succeeds while Finance hidden | Finance projection dirty marker persists and refreshes on next activation |
| Refresh fails after command success | Command remains committed; stale state + retry refresh; no mutation replay |

### 28.7 WP-07E-2 exit status

**Completed:** critical Event Core route → repository → UI loader paths inspected; runtime injection points confirmed; exact BFF route/method mismatches identified; current post-success refresh behavior compared with query-backed dependencies.

**Not complete:** the booking, Buyer Matching write and Finance evidence add/revoke command paths remain blocked by missing BFF allowlist entries in the inspected source. This document does not approve or implement those route changes. A full endpoint inventory and permission approval remain under WP-AUTH-DYNAMIC-04.

Next bounded step: WP-07E-3 — author the minimal deterministic registry contract and map only currently reachable commands; keep route-gated commands explicitly disabled until the separate route/action gate is resolved.

**Boundary:** documentation only. No source, BFF route allowlist, permission policy, schema, UI or runtime changed. No tests, CI, server, browser, database, migrations or deployment were run. Project remains \`INTERNAL_ONLY / NOT_RELEASE_READY\`.


## 29. WP-AUTH-DYNAMIC-07E-3 — Minimal Typed Projection Dependency Registry

**Status:** architecture contract completed for the currently BFF-reachable command families. This is a small client-side orchestration contract, not a new server, event bus, database table, workflow engine or universal cache.

### 29.1 Recheck correction to §28

A targeted re-read of the current BFF \`CRM_ROUTES\` entries found that §28 incorrectly classified Finance commission-basis evidence add/revoke as missing:
- \`POST /api/crm/finance/commission-basis-evidence/add\` and \`/revoke\` are explicitly allowed by the grouped BFF route pattern.
- Matching Event Core branches and Local Admin UI handlers are present.
- They are therefore **BFF-reachable by route/method**, subject to principal/action policy, mutation integrity and release gates.
- Booking \`POST /api/crm/leads/:id/deals\` remains absent from BFF.
- Buyer Matching \`PUT /api/crm/leads/:id/buyer-matching\`, shortlist \`POST\` and shortlist \`PATCH\` remain absent from BFF.

This correction supersedes the Finance-evidence blocker statement in §28.4 and the corresponding summary in §28.7. No route was added or changed.

### 29.2 Registry design principles

1. Register only commands with an observed UI handler, Event Core branch and BFF route/method.
2. Trigger invalidation only after the mutation request resolves successfully and the response has passed the caller's success checks.
3. Do not treat HTTP success alone as proof that a domain fact changed: duplicate/no-op responses may require no invalidation unless response semantics or an explicit stale result says otherwise.
4. Use canonical IDs from the response where present; otherwise use the exact resource ID in the submitted route. Never infer IDs from labels or currently selected UI rows.
5. Refresh projections through existing loaders. Do not patch aggregate totals locally.
6. Visible affected projections reload; hidden affected projections become dirty and reload when activated.
7. Keep request-sequence, selected-resource and workspace guards already implemented in the loaders.
8. A refresh failure changes freshness state only; it must never replay the write.
9. Clear dirty state and widget cache on authenticated principal/session change.
10. Do not introduce global page reload, new event table, second task/deal lifecycle or dependency on workflow outbox.

### 29.3 Stable projection keys

| Projection key | Existing owner / loader | Resource scope |
|---|---|---|
| \`crm.leads.list\` | \`loadCrmLeads\` | list/filter/saved-view context |
| \`crm.lead.detail\` | lead record selection loader | \`leadId\` |
| \`crm.lead.timeline\` | \`loadCrmTimeline\` | \`leadId\` |
| \`crm.tasks.list\` | task object-record loader / \`loadCrmTasks\` where active | current task query |
| \`crm.calendar.combined\` | \`loadCrmCalendar\` | date range + assignee filter |
| \`crm.calendar.showings\` | calendar event projection within \`loadCrmCalendar\` | date range + assignee filter |
| \`crm.buyer-matching\` | \`loadBuyerMatching\` | \`leadId\` |
| \`crm.deals.list\` | deal object-record loader | deal query |
| \`crm.operations.overview\` | \`loadCrmOperations\` | manager workspace |
| \`crm.analytics.sales\` | \`loadCrmSalesAnalytics\` | report range/compare |
| \`crm.kpi\` | \`loadCrmKpi\` | period month |
| \`finance.overview\` | \`loadCrmFinanceOverview\` | finance date range |
| \`finance.deal.detail\` | \`loadCrmDealFinanceEvidence\` | \`dealId\` |
| \`crm.widgets.record-page\` | record-page widget registry/cache | object + record + widget |

Keys identify existing projections, not new APIs.

### 29.4 Command dependency registry — reachable commands

| Stable command key | Route/method currently allowed by BFF | Changed fact | Projections to invalidate |
|---|---|---|---|
| \`lead.create.manual\` | \`POST /api/crm/leads\` | new canonical lead/contact linkage | leads list; operations overview; sales analytics; KPI; optionally lead detail if response supplies lead ID |
| \`lead.assign\` | \`POST /api/crm/leads/:leadId/assignment\` | current responsible agent; atomic task handoffs | leads list; lead detail; tasks list; combined calendar; operations overview; sales analytics; KPI; record-page widgets for lead/task |
| \`lead.interaction.create-with-task\` | \`POST /api/crm/leads/:leadId/interactions\` | interaction + follow-up task in one command | lead timeline; tasks list; combined calendar; operations overview; sales analytics; KPI; lead/task widgets |
| \`task.status.transition\` | \`PATCH /api/crm/tasks/:taskId/status\` | task terminal status | tasks list; combined calendar; operations overview; sales analytics; KPI; lead timeline when the task belongs to the currently selected lead; task/lead widgets |
| \`showing.create\` | \`POST /api/crm/calendar/events\` | showing/calendar event and linked properties | showing calendar; lead timeline; sales analytics; record-page widgets |
| \`showing.update\` | \`PATCH /api/crm/calendar/events/:eventId\` | event schedule/status/attendees/linked properties | showing calendar; lead timeline; sales analytics; widgets for event/lead |
| \`showing.attendance.record\` | \`POST /api/crm/calendar/events/:eventId/attendance\` | attendance evidence/status | showing calendar; lead timeline; sales analytics; event/lead widgets |
| \`showing.feedback.record\` | \`POST /api/crm/leads/:leadId/calendar-events/:eventId/properties/:propertyId/feedback\` | append-only property feedback version | showing calendar/property feedback surface; Buyer Matching for lead; widgets for lead/property. Do not invalidate lead timeline solely for feedback. |
| \`finance.account.open\` | \`POST /api/crm/finance/accounts\` | account/opening-balance fact | Finance overview/balances; journal |
| \`finance.transfer.record\` | \`POST /api/crm/finance/transfers\` | paired internal movements | Finance overview/balances; movement history; journal |
| \`finance.commission-basis.record\` | \`POST /api/crm/finance/commission-bases\` | commission basis/version | Finance overview; compensation; deal financial columns; deal drill-down if selected; journal |
| \`finance.commission-evidence.add\` | \`POST /api/crm/finance/commission-basis-evidence/add\` | supporting evidence added | Finance overview; compensation/evidence validity; deal financial columns; selected deal drill-down; journal |
| \`finance.commission-evidence.revoke\` | \`POST /api/crm/finance/commission-basis-evidence/revoke\` | evidence validity revoked | Same projections as evidence add |
| \`finance.movement.record\` | \`POST /api/crm/finance/movements\` | actual cash movement recorded, initially unreconciled | Finance overview; movement history; unreconciled queue; balances/journal only where movement/account semantics include it; compensation/deal drill-down if linked |
| \`finance.movement.reconcile\` | \`POST /api/crm/finance/movements/reconcile\` | reconciliation state/evidence | Finance overview; movement history; unreconciled queue; balances/journal; compensation/deal drill-down when linked |
| \`finance.expense.record\` | \`POST /api/crm/finance/expenses\` | expense fact, not cash movement | Finance overview; expenses; journal; deal drill-down if linked. **Do not refresh account balances solely for expense creation.** |
| \`finance.expense.payment.record\` | \`POST /api/crm/finance/expenses/:expenseId/payments\` | payment movement linked to expense | Finance overview; expenses/payment status; movement history; unreconciled queue; balances/journal; deal drill-down if linked |
| \`finance.compensation.allocate\` | \`POST /api/crm/finance/agent-compensation/allocations\` | agent allocation fact | Finance overview; compensation; payout/reconciliation projections; deal drill-down when linked |
| \`finance.compensation.payout\` | \`POST /api/crm/finance/agent-compensation/payouts\` | payout movement/reconciliation fact | Finance overview; compensation/payouts; movement history; unreconciled queue; balances/journal |

**Conditional dependencies:** sales analytics and KPI should refresh only if the affected fact can change the selected report period/current-state metric. The loaders can still be marked dirty without eagerly reloading when the report period is unrelated.

### 29.5 Route-gated commands — no active registry dispatch

| Command key | Missing BFF method | Status |
|---|---|---|
| \`deal.book.create\` | \`POST /api/crm/leads/:leadId/deals\` | \`blocked_by_route_gate\` |
| \`buyer.requirement.save\` | \`PUT /api/crm/leads/:leadId/buyer-matching\` | \`blocked_by_route_gate\` |
| \`buyer.shortlist.add\` | \`POST /api/crm/leads/:leadId/shortlist\` | \`blocked_by_route_gate\` |
| \`buyer.shortlist.update\` | \`PATCH /api/crm/leads/:leadId/shortlist/:itemId\` | \`blocked_by_route_gate\` |

These commands must not emit a successful command event or optimistic invalidation until the BFF route and named action are independently approved and implemented. The presence of UI code is not an authorization grant.

### 29.6 Minimal registry entry shape

A registry entry is static, typed configuration, conceptually:

| Field | Contract |
|---|---|
| \`commandKey\` | Stable allowlisted identifier |
| \`routePattern\` | Exact known route family, not arbitrary client URL |
| \`method\` | Exact HTTP method |
| \`reachability\` | \`reachable\` or \`blocked_by_route_gate\` |
| \`resourceIdSource\` | Response field or route resource ID |
| \`successPredicate\` | Caller-validated successful committed result |
| \`noOpPredicate\` | Duplicate/no-op semantics where known |
| \`changedFacts\` | Domain facts actually changed |
| \`projectionKeys\` | Static set of dependent projection keys |
| \`scopeResolver\` | Derives only canonical IDs from response/route |
| \`refreshPolicy\` | Visible reload / hidden dirty / conditional report refresh |

The registry must not accept client-supplied SQL, table names, arbitrary projection names, arbitrary loader callbacks or a client-supplied list of invalidation targets. The caller selects a stable command key; the registry owns its effects.

### 29.7 Execution algorithm

1. UI submits existing command through \`crmRequest\`.
2. Existing server-side auth, named action, mutation integrity and repository transaction execute unchanged.
3. On rejected request: do not invalidate.
4. On confirmed successful response: resolve canonical resource IDs and classify committed/duplicate/no-op result.
5. Registry resolves changed facts to static projection keys.
6. Increment generation/mark dirty for every affected key and resource scope.
7. If a matching projection is visible and its query context is still current, call its existing loader.
8. If hidden, leave dirty marker; activation triggers loader and clears marker only after successful current-context response.
9. If refresh fails, retain dirty/stale state and offer read retry; never replay the mutation.
10. On session/principal change, clear all dirty markers, request sequences and widget cache before loading the new principal's projections.

### 29.8 Idempotency and stale-response rules

- An HTTP 200 duplicate response is not automatically a new changed fact. Use explicit response semantics if present; if absent, conservative refresh is allowed only as a read refresh, never a second write.
- No-op assignment must not produce unnecessary analytics/KPI recomputation unless server result reports changed assignee/task handoff.
- Assignment invalidates both prior and new assignee scoped projections. Old assignee ID must come from trusted response or pre-command server-owned state; do not reconstruct it from an untrusted UI label.
- A task transition must use task ID and, when available, canonical lead ID from the task response; never invalidate a currently selected unrelated lead timeline.
- Showing feedback is scoped by lead, event and property IDs.
- Finance dependency keys distinguish expense creation from expense payment and movement reconciliation.
- Existing request sequence guards remain authoritative for whether a response may update the currently selected workspace/resource.

### 29.9 Acceptance matrix (authored, NOT RUN)

| Test scenario | Expected behavior |
|---|---|
| Mutation rejected by BFF/Event Core | No success toast, no invalidation |
| Mutation succeeds with canonical ID | Only static dependent projection keys invalidated |
| Hidden projection affected | Mark dirty; refresh on activation |
| Visible projection affected | Reuse existing loader with current query context |
| User changes selected lead while refresh in flight | Existing sequence guard discards stale response |
| Duplicate/no-op command | No second write; conservative read refresh only if required |
| Lead reassigned | Old/new assignee task/calendar projections and aggregate projections updated |
| Task completed | Task/calendar/operations and applicable analytics/KPI/timeline refreshed |
| Showing feedback saved | Feedback and Buyer Matching refreshed; timeline not refreshed solely due feedback |
| Expense recorded without payment | Expenses/overview/journal updated; account balance not invalidated solely by expense |
| Expense payment/movement recorded | Cash/movement/balance/journal projections refreshed according to linked account semantics |
| Finance mutation succeeds, read refresh fails | Mutation remains committed; dirty state retained; retry is read-only |
| Session/principal changes | All old principal projection state/cache cleared |

### 29.10 WP-07E-3 exit status

**Completed:** minimal registry contract, stable projection keys, reachable command mapping, route-gated command list, success/no-op semantics, scoped invalidation rules and acceptance matrix authored.

**Still not implemented:** no registry code, loader wiring, UI dirty-state store, cache clearing or route allowlist change has been made. WP-07E-3 is a design deliverable only.

Next step: WP-07E-4 — reconcile exact mutation response envelopes and resource ID availability against each repository command, then reduce the registry to only dependencies that can be resolved without guessing.

**Boundary:** documentation only. No production source, schema, BFF route, permission, UI or runtime changed. No tests, CI, server, browser, database, migrations or deployment were run. Project remains \`INTERNAL_ONLY / NOT_RELEASE_READY\`.


## 30. WP-AUTH-DYNAMIC-07E-4 — Mutation Response Envelope & Canonical ID Audit

**Status:** response envelopes inspected in Event Core route handlers and command repositories. The registry must distinguish IDs returned by the command from IDs known only through the request route/body. No production response contract is changed here.

### 30.1 Evidence rules

- **Returned ID:** emitted by the repository command result and included in the route response.
- **Route ID:** exact UUID from the path whose route handler passes it to the repository.
- **Request-context ID:** validated command input copied from the submitted body; useful for a dependent reference only when the route/repository binds it to the committed mutation.
- **Not returned:** cannot be reconstructed from a UI label, selected row, inferred parent, or assumed relation.
- **Duplicate:** command replay returned from idempotency storage; it is not a new domain fact. A read refresh may be conservative, but no second write or new audit occurrence is allowed.
- **No-op:** explicit no-op result or repository same-state return; do not emit a changed-fact event.

### 30.2 CRM command envelopes

| Command | HTTP response envelope | Canonical IDs available | Duplicate/no-op evidence | Registry consequence |
|---|---|---|---|---|
| Manual lead create | \`{ item: { duplicate, leadId, contactId } }\` | \`leadId\`, \`contactId\` returned | \`duplicate\` explicit | On new lead: targeted lead detail + lead list/aggregates; duplicate is read-refresh only |
| Lead assignment/reassignment | \`{ item: { duplicate, noOp, leadId, previousAssigneeId, assigneeId, leadVersion, changedTaskIds } }\` | lead ID, previous/new assignee IDs and exact changed task IDs returned | Both \`duplicate\` and \`noOp\` explicit; idempotent retry returns stored result with duplicate true | Exact old/new owner invalidation is safe only when \`noOp=false\` and \`duplicate=false\`; task list/calendar scope for both assignees can be marked dirty |
| Assignment preview | \`{ item: { leadId, currentAssigneeId, leadVersion, tasks[] }\` | lead, current owner, task IDs and task assignee/version | Read only | Preview is not command result; do not emit invalidation |
| Interaction + follow-up task | \`{ item: { duplicate, interactionId, taskId } }\` | interaction/task IDs returned; lead ID is exact route ID; optional calendarEventId is request context | \`duplicate\` explicit; retry returns same two IDs | Invalidate lead timeline by route lead ID, task list and combined calendar; include event-related projections only when the committed request included calendarEventId |
| Task status transition | \`{ item: task row }\` with \`id, contact_id, lead_id, status, assignment_version, updated_at\` | task ID, lead ID returned | Same-state repository branch returns existing row without a \`noOp\` field; missing/stale task can return 404 | Do not assume every 200 means a changed fact. Compare returned status/version with pre-command snapshot or add explicit \`changed\`/ \`noOp\` response semantics in a later implementation contract. On confirmed change, invalidate task, lead timeline, combined calendar and aggregates |
| Showing create | \`{ item: calendar-event row + properties[] }\` | event \`id\`, \`lead_id\`, contact, responsible agent, property refs | Duplicate replay adds \`duplicate:true\` to stored item | Use event ID + lead ID + property IDs from returned row; duplicate means no new event |
| Showing update | \`{ item: updated calendar-event row + properties[] }\` | event ID from route and returned row; lead ID, responsible agent, properties returned | Duplicate replay adds \`duplicate:true\`; no explicit no-op flag for same-value patch | Refresh showing calendar and lead timeline only when returned state/version changed; no-op semantics need pre/post version or explicit response flag |
| Attendance record/correction | \`{ item: calendar-event row }\` | event ID from route/row; lead ID is available in selected event context but the route returns \`SELECT *\` row, including event columns | Exact same attendance result returns stored row with \`duplicate:true\`; idempotent replay also duplicate true | Compare returned version/attendanceResult to pre-command snapshot; no invalidation for same-state duplicate |
| Per-property feedback | \`{ item: { id, eventId, propertyId, version, reaction, duplicate } }\` | feedback ID, event ID, property ID returned; lead ID exact route ID | \`duplicate\` explicit; append-only correction increments version | Invalidate feedback by event/property and Buyer Matching by route lead ID only for new version; no lead-timeline invalidation |

**Task status caution:** \`task-scope-repository.updateAssignedTaskStatus\` returns the current row on same-state request, with no explicit \`noOp\` flag. It returns the updated row on a real transition. The existing HTTP wrapper returns both as \`{item}\` and status 200. The UI registry cannot reliably infer a changed fact from status code alone. Preserve a pre-command \`assignment_version\` snapshot if already available, or make a narrowly scoped response-contract enhancement during implementation; do not introduce a new status lifecycle.

**Showing update caution:** the update repository returns a full updated row but does not expose a distinct no-op marker. Version comparison is the reliable signal when the pre-command version is already in the caller's authorized state. Do not fetch arbitrary records only to guess whether an update was a no-op.

### 30.3 Finance command envelopes

| Finance command | Repository result fields | Relationship IDs | Registry consequence |
|---|---|---|---|
| Commission basis create | \`{ duplicate, commissionBasisId, dealId }\` | Deal ID returned | Target Finance overview, compensation, deal list financial columns and selected deal drill-down |
| Commission evidence add | \`{ duplicate, commissionBasisId, attachmentId }\` | Basis and attachment IDs returned; deal ID **not** returned | Finance overview/compensation can be invalidated. Deal-specific detail requires an authoritative basis→deal mapping from existing loaded read data; do not infer from attachment or selected deal |
| Commission evidence revoke | \`{ duplicate, commissionBasisId, attachmentId }\` | Same as add; deal ID **not** returned | Same rule; do not target a deal drill-down without known canonical mapping |
| Agent compensation allocation | \`{ duplicate, allocationId }\` | No deal ID returned in command result | Finance overview/compensation/payout projections; deal drill-down only if an authoritative loaded allocation context proves the deal association |
| Expense create | \`{ duplicate, expenseId }\` | Optional \`dealId\` is validated request context, but not echoed by result | Expense/overview/journal. Deal drill-down only when the submitted validated body contains dealId and the command success is confirmed. No cash-balance invalidation |
| Account create | \`{ duplicate, accountId, accountRef }\` | Account ID/ref returned | Account balances, Finance overview and journal |
| Internal transfer | \`{ duplicate, transferGroupId, outflowMovementId, inflowMovementId }\` | Both movement IDs and transfer group returned | Movement history, balances and journal |
| Movement create | \`{ duplicate, movementId }\` | Optional deal/expense/agent references are accepted as command context, but not echoed in result | Finance overview, movement history, unreconciled list, balances/journal; linked drill-down only with authoritative submitted relation context |
| Movement reconciliation | \`{ duplicate, movementId }\` | Movement ID returned; relation IDs are not echoed | Finance overview, movement history, unreconciled list, balances/journal; linked deal/expense/compensation projection only if relation was resolved before command from authoritative read context |
| Expense payment | \`{ item: { duplicate, movementId } }\` | Expense ID is exact route ID; movement ID returned | Expense/payment status, movement history, unreconciled, balances/journal; linked deal detail requires existing expense→deal association from authoritative read data |

Finance command route wrappers generally return \`{ item }\` with 200 for duplicate and 201 for new records (reconciliation returns 200 in both cases). Never use status code alone to classify duplicate/no-op; use the repository's explicit \`duplicate\` field.

### 30.4 Response-contract gaps and safe fallbacks

1. **Task status lacks explicit \`duplicate\`/\`noOp\`/ \`changed\` result.** Same-state transition returns existing row, real transition returns updated row. A stable version snapshot is required to distinguish them; a future additive \`changed\` boolean is preferable if caller state is not guaranteed.
2. **Showing update lacks explicit no-op marker.** Compare returned \`version\` with pre-command version; otherwise use conservative read refresh without claiming a domain change.
3. **Finance evidence add/revoke omit dealId.** Repository knows the commission basis row and its deal association internally, but response returns only basis/attachment IDs. Do not make a per-deal drill-down refresh depend on UI selection. Either:
   - use an already-authorized in-memory map from the current Finance read projection keyed by commissionBasisId; or
   - in a future additive response change return the canonical \`dealId\` alongside existing IDs after policy approval.
4. **Allocation result omits dealId.** Do not infer deal linkage from allocation ID; use a read projection's authoritative relation or a future additive response field.
5. **Movement result omits optional dealId/expenseId/agentId.** Command input contains validated relation fields; caller may retain those exact values only within the same request context. For retry/duplicate replay, the stored result itself does not restore them; use the idempotency command context, not a selected UI row.
6. **Lead assignment preview is not a mutation.** Its \`currentAssigneeId\` is useful to form expected concurrency input, but only the committed assignment result's \`previousAssigneeId\` and \`assigneeId\` may drive old/new scope invalidation.
7. **Interaction response omits leadId/contactId/calendarEventId.** Lead ID comes from the exact route; calendarEventId from the validated submitted command; contact ID is intentionally not required by the projection registry. Do not add PII to the response just for invalidation.
8. **Feedback response omits leadId.** Lead ID is the exact validated route parameter; event/property IDs are echoed by the command result.

### 30.5 Revised command outcome contract

The registry caller should normalize a successful mutation into an internal outcome object without altering public API payloads:

| Internal field | Source |
|---|---|
| \`commandKey\` | Static UI command handler mapping |
| \`httpStatus\` | Response wrapper |
| \`result\` | Exact parsed \`item\` or direct result envelope |
| \`resourceIds\` | Only returned IDs + exact route IDs + same-request validated relation context |
| \`changed\` | Explicit \`noOp/duplicate/changed\`, or pre/post version comparison where available |
| \`retryClass\` | \`new\`, \`duplicate\`, \`no_op\`, \`unknown_change\` |
| \`requestContext\` | Immutable local snapshot of submitted route/body fields; never mutable current selection |
| \`projectionKeys\` | Static registry mapping, not caller-supplied |

Rules:
- \`new\`: commit succeeded and command reports a changed fact; emit targeted invalidation.
- \`duplicate\`: prior commit returned; no new fact event. A read-only refresh may be scheduled if caller state is stale.
- \`no_op\`: no changed fact; no invalidation except explicitly stale read repair.
- \`unknown_change\`: commit succeeded but response cannot distinguish no-op. Do not invent a changed fact. Use conservative read refresh for the affected resource only, or require a pre/post version comparison.
- A 2xx response with malformed/missing required canonical ID is not a registry success. Preserve mutation result display but mark dependent projection stale/unresolved and log a safe diagnostic; never invent an ID.

### 30.6 Finalized registry dispatch rules by command family

| Command family | Resource resolution | Change detection | Safe dispatch |
|---|---|---|---|
| Lead create | returned leadId/contactId | duplicate flag | New: lead list/detail + operations/analytics/KPI; duplicate: read-only list refresh if needed |
| Lead assignment | returned leadId, previousAssigneeId, assigneeId, changedTaskIds | duplicate + noOp | New only: old/new owner scoped lead/task/calendar + manager operations + analytics/KPI |
| Interaction + task | route leadId + returned interactionId/taskId + same-request calendarEventId | duplicate flag | New only: lead timeline, task list, combined calendar, operations/analytics/KPI |
| Task status | returned task row ID/leadId/version + pre-command version | version comparison | Changed only: task, timeline, combined calendar, operations/analytics/KPI; otherwise no-op |
| Showing create/update/attendance | returned event ID/lead ID; update/attendance route event ID | duplicate flag/version comparison | Showing calendar + lead timeline + sales analytics; widgets for exact event/lead |
| Showing feedback | route leadId + returned eventId/propertyId/version | duplicate flag | New version: feedback + Buyer Matching; not timeline |
| Finance basis | returned commissionBasisId/dealId | duplicate flag | New: Finance overview/compensation + deal list + deal drill-down |
| Finance evidence add/revoke | returned commissionBasisId/attachmentId; optional authoritative loaded basis→deal mapping | duplicate flag | Finance overview/compensation; deal detail only when canonical deal mapping is available |
| Expense | returned expenseId + same-request validated dealId when supplied | duplicate flag | Expenses/overview/journal; linked deal drill-down only with request-context dealId |
| Account/transfer/movement/reconcile/payment | returned account/movement/transfer IDs + exact route/body relation context | duplicate flag | Finance projections; related deal/expense/agent only with authoritative relation context |

### 30.7 WP-07E-4 exit status

**Completed:** exact response wrappers and repository result identifiers inspected for assignment, interaction+task, task status, showing create/update/attendance/feedback, deal creation, and Finance basis/evidence/allocation/expense/account/transfer/movement/reconciliation/payment commands. Duplicate/no-op behavior and missing relationship identifiers recorded.

**Open implementation choices (bounded):**
- Add explicit \`changed\`/ \`noOp\` metadata to task status result or guarantee a pre-command version snapshot in UI.
- Decide whether Finance evidence add/revoke response should add \`dealId\`, or rely on already-loaded authorized basis mapping.
- Decide whether compensation allocation and movement responses need additive linked IDs for direct drill-down invalidation.
These are response ergonomics, not reasons to build another read model or ledger.

Next step: WP-07E-5 — consolidate 07E-1..4 into a final implementation-ready dependency matrix and acceptance checklist, preserving unresolved IDs as explicit gates. Then close WP-07E design and proceed to integrated WP-07F acceptance planning.

**Boundary:** documentation only. No public response schema, repository, BFF, UI, permissions or database changed. No tests, CI, runtime, browser, database, migrations or deployment were run. Project remains \`INTERNAL_ONLY / NOT_RELEASE_READY\`.


## 31. WP-AUTH-DYNAMIC-07E-5 — Final Projection Dependency Matrix & Implementation Readiness

**Status:** architecture design consolidated. Sections 26–30 remain the detailed evidence trail. This section is the single implementation handoff for the first integrated CRM/Finance UI refresh slice. No implementation or runtime acceptance is claimed.

### 31.1 Contract boundary

The registry is a small client-side orchestration map in the existing Local Admin CRM workspace. It is not:
- a domain event bus, server outbox consumer, second workflow engine or polling service;
- a replacement for existing loader request-sequence guards;
- a cache of authoritative domain state;
- a mechanism for optimistic mutation of server-owned aggregates;
- an authorization layer or a way to make currently blocked BFF routes callable.

The command handler remains responsible for submit, mutation integrity, idempotency key, trusted route/body context, and rendering the command result. The registry only determines which existing read projections become dirty after a confirmed command result.

### 31.2 Canonical projection keys

| Key | Existing read path / loader family | Authoritative source |
|---|---|---|
| \`crm.leads.list\` | \`loadCrmLeads\` | leads + contacts, current assignment |
| \`crm.lead.detail\` | lead detail loader | canonical lead/contact and permitted detail fields |
| \`crm.lead.timeline\` | \`loadCrmTimeline\` | interactions, audit events, tasks, calendar events and linked references |
| \`crm.tasks.list\` | task/object list loader | tasks joined to leads |
| \`crm.calendar.combined\` | \`loadCrmCalendar\` combined view | tasks + interactions + deals |
| \`crm.calendar.showings\` | showing calendar loader | calendar events + attendees + event-property links |
| \`crm.showing.feedback\` | showing feedback loader | event/property feedback history |
| \`crm.buyer-matching\` | Buyer Matching loader | requirements, shortlist, properties, feedback, events |
| \`crm.deals.list\` | deal/object list loader | deals + lifecycle + permitted finance summary joins |
| \`crm.operations.overview\` | \`loadCrmOperations\` | manager aggregate workload and signals |
| \`crm.analytics.sales\` | \`loadCrmSalesAnalytics\` | lead cohorts, interactions, tasks, showings, deals |
| \`crm.kpi\` | \`loadCrmKpi\` | plans/targets and agent-owned lead/task/deal actuals |
| \`finance.overview\` | Finance overview/CFO loaders | expenses, commission facts, movements, evidence and reconciliation |
| \`finance.expenses\` | expense list/read loader | expenses and linked payment facts |
| \`finance.movements\` | movement/journal/account loaders | movements, accounts and reconciliation |
| \`finance.compensation\` | compensation/allocation/payout loaders | allocations, deals, bases/evidence, payouts |
| \`finance.deal.detail\` | existing deal-finance GET read model | one canonical deal and its linked commission/expense/movement facts |
| \`crm.widgets.record-page\` | record-page widget registry | existing widget query sources/cache |

A projection key is a stable client contract, not a server table name. A key can fan out to more than one existing loader where a workspace already composes them; no new query implementation is implied.

### 31.3 Final command → changed fact → projection matrix

| Command | Reachability status | Canonical outcome context | Changed fact | Dirty projections |
|---|---|---|---|---|
| \`lead.create.manual\` | BFF/Event Core/UI source present; release-gated | returned leadId/contactId; duplicate | new lead/contact association and cohort membership | leads.list, lead.detail, operations.overview, analytics.sales, kpi |
| \`lead.assign\` | BFF/Event Core/UI source present; release-gated | returned leadId, previousAssigneeId, assigneeId, changedTaskIds, duplicate/noOp | current lead owner and explicit task handoffs | leads.list, lead.detail, tasks.list, calendar.combined, operations.overview, analytics.sales, kpi; old/new owner scoped views |
| \`lead.interaction.create-with-task\` | BFF/Event Core/UI source present; release-gated | route leadId, returned interactionId/taskId, same-request calendarEventId, duplicate | interaction and next task atomically | lead.timeline, tasks.list, calendar.combined, operations.overview, analytics.sales, kpi; showing calendar only if command linked an existing showing and its displayed fields are affected |
| \`task.status.transition\` | BFF/Event Core/UI source present; release-gated | returned taskId/leadId/status/assignment_version; pre-command version snapshot | task status and assignment version | tasks.list, lead.timeline, calendar.combined, operations.overview, analytics.sales, kpi |
| \`showing.create\` | BFF/Event Core/UI source present; release-gated | returned eventId/leadId/property refs; duplicate | scheduled showing + property links | calendar.showings, lead.timeline, analytics.sales, widgets |
| \`showing.update\` | BFF/Event Core/UI source present; release-gated | route eventId + returned event row/version | schedule, attendees or linked properties | calendar.showings, lead.timeline, analytics.sales, widgets; Buyer Matching only if a field actually consumed by its query changes |
| \`showing.attendance.record\` | BFF/Event Core/UI source present; release-gated | route/returned eventId, leadId, returned attendance/version | attendance state/correction | calendar.showings, lead.timeline, analytics.sales, widgets |
| \`showing.feedback.record\` | BFF/Event Core/UI source present; release-gated | route leadId + returned eventId/propertyId/version; duplicate | append-only property feedback version | showing.feedback, buyer-matching, widgets; never lead.timeline |
| \`deal.book.create\` | Event Core/UI source exists; BFF POST absent in inspected allowlist | route leadId + returned dealId; booking-agent snapshot | immutable confirmed-booking deal | deals.list, calendar.combined, analytics.sales, kpi; finance.deal.detail becomes selectable/empty but no finance fact is created by booking |
| \`finance.commission-basis.record\` | BFF/Event Core/UI source present; release-gated | returned commissionBasisId/dealId; duplicate | expected commission basis/version | finance.overview, finance.compensation, deals.list, finance.deal.detail for returned dealId |
| \`finance.commission-evidence.add\` | BFF/Event Core/UI source present; release-gated | returned commissionBasisId/attachmentId; dealId absent | evidence attached to commission basis | finance.overview, finance.compensation; finance.deal.detail only if an authorized loaded basis→deal mapping exists |
| \`finance.commission-evidence.revoke\` | BFF/Event Core/UI source present; release-gated | returned commissionBasisId/attachmentId; dealId absent | evidence validity/revocation | finance.overview, finance.compensation; finance.deal.detail only if authorized basis→deal mapping exists |
| \`finance.compensation.allocate\` | Event Core command exists; UI/BFF reachability must be confirmed before registration | returned allocationId; dealId absent | agent allocation fact | finance.compensation, finance.overview; deal detail only with authoritative loaded relation |
| \`finance.expense.record\` | Event Core command exists; exact UI/BFF route coverage must be checked before registration | returned expenseId + immutable same-request dealId if supplied | expense fact | finance.expenses, finance.overview, journal; finance.deal.detail only when submitted dealId is present and bound by the successful command |
| \`finance.account.open\` | BFF/Event Core/UI source present; release-gated | returned accountId/accountRef; duplicate | account/opening-balance fact | finance.movements, finance.overview, journal |
| \`finance.transfer.record\` | BFF/Event Core/UI source present; release-gated | returned transferGroupId + both movement IDs | paired internal transfer movements | finance.movements, finance.overview, journal |
| \`finance.movement.record\` | BFF/Event Core/UI source present; release-gated | returned movementId + same-request deal/expense/agent refs when supplied | actual cash movement | finance.movements, finance.overview, journal; compensation/deal/expense projections only for validated linked relation |
| \`finance.movement.reconcile\` | BFF/Event Core/UI source present; release-gated | returned movementId + same-request reconciliation context | reconciliation status | finance.movements, finance.overview, journal; related deal/expense/compensation only with authoritative relation context |
| \`finance.expense.payment.record\` | Route family and UI handler require exact route confirmation before registration | route expenseId + returned movementId | expense payment and movement | finance.expenses, finance.movements, finance.overview, journal; deal detail if expense→deal mapping is authoritative |
| Buyer Matching requirement/shortlist writes | Event Core/UI source exists; BFF PUT/POST/PATCH absent | route leadId and returned item IDs must be confirmed | requirement/shortlist state | buyer-matching, lead.detail, widgets; not register until BFF route is explicitly enabled |

**Registration rule:** a row marked “BFF/Event Core/UI source present” is not automatically enabled. The exact route/method must exist in the active BFF allowlist, Event Core branch, and current UI handler, and must pass named-action/permission gates. Rows explicitly marked absent or “must be confirmed” stay outside the executable registry.

### 31.4 Resource resolution precedence

Resolve identifiers in this order; never replace a missing canonical ID with a selected UI row:

1. **Returned canonical ID:** exact ID from the successful \`item\` envelope.
2. **Exact route resource ID:** validated UUID from the path that was used for this request.
3. **Same-request immutable context:** copy of validated request fields captured before submit, including linked resource IDs. This context is scoped to this request only and is not a substitute for server authorization.
4. **Existing authorized projection mapping:** only a currently loaded server-returned relation with matching canonical key/version and current actor capability.
5. **Unresolved:** mark the dependent projection stale/unresolved and do not invent a relation or query another record outside the user's current scope.

Never use current selection after awaiting the mutation; selection may have changed while the request was in flight. Capture route IDs, body relation IDs, idempotency key and pre-command version in an immutable command context before submit.

### 31.5 Outcome normalization and invalidation algorithm

1. Capture immutable command context before sending the request.
2. Submit exactly one existing command through the existing handler.
3. If HTTP rejects, validation fails, permission denies, or transaction rolls back: do not invalidate.
4. Parse the exact response envelope; verify required IDs and expected types.
5. Classify outcome:
   - \`new\`: explicit duplicate=false and noOp=false, or a confirmed version/state change.
   - \`duplicate\`: explicit duplicate=true.
   - \`no_op\`: explicit noOp=true or confirmed unchanged state/version.
   - \`unknown_change\`: successful response without sufficient change evidence.
6. For \`new\`, resolve affected canonical resource IDs and apply only static registry projection keys.
7. For \`duplicate\`/\`no_op\`, do not create a changed-fact event. A read-only refresh may be requested if the visible projection is known stale.
8. For \`unknown_change\`, conservatively refresh the exact resource projection only; do not invalidate broad analytics/KPI or claim a domain change.
9. Increment projection generation before starting loaders. Existing request-sequence guards prevent older responses from overwriting the fresh generation.
10. If projection is visible, invoke its existing loader with current authorized filters. If hidden, set dirty and refresh on activation.
11. If refresh fails after a committed command, preserve the successful command result and show “saved; view may be stale”. Retry only the read. Never resubmit the write.
12. On logout, principal/tenant change or role/capability refresh, clear dirty flags, generations, widget cache and in-flight ownership context.

### 31.6 Invalidation precision requirements

- Lead reassignment invalidates both previous and new assignee scoped projections and manager aggregates; task handoffs are limited to returned \`changedTaskIds\`.
- Interaction + task invalidates the linked lead timeline and task/combined-calendar projections as one batch after the transaction commits.
- Task status affects task and combined calendar, but does not automatically alter lead ownership or showing calendar.
- Showing changes affect the dedicated showing calendar; they do not automatically affect the combined task/interaction/deal calendar.
- Feedback affects Buyer Matching because that query consumes feedback history; it does not affect the lead timeline.
- Booking affects deal list, combined calendar, sales analytics and KPI; it does not create finance facts and does not change lead timeline.
- Commission basis/evidence changes affect expected commission and evidence validity, not actual cash balance.
- Expense creation affects expense and journal projections, not account cash balances until a movement/payment is recorded.
- Movement/reconciliation changes affect cash, journal and reconciliation projections; commission payout/receipt and expense payment update their respective linked summaries.
- Analytics/KPI refresh may be skipped when the active report window and current query predicates prove the changed fact cannot affect the displayed period. If this cannot be proven from current filters, refresh.
- Server remains authoritative for all counts, totals, grouping, ordering, membership and permission filtering. Client does not patch aggregate values.

### 31.7 Implementation acceptance checklist

**Command registration**
- [ ] Every registered command has a real UI handler, exact BFF route/method and Event Core branch.
- [ ] Every command has explicit named action, role/permission and resource scope.
- [ ] Route-gated Booking and Buyer Matching writes remain disabled until BFF coverage and policy are approved.
- [ ] Finance allocation/expense/payment routes are verified individually before registration; do not infer coverage from repository methods.

**Outcome and identifiers**
- [ ] Every success envelope is parsed by its actual shape, not a generic guessed \`data\` wrapper.
- [ ] Canonical IDs are validated and retained from response/route/request context.
- [ ] Duplicate replay does not emit a second changed-fact invalidation.
- [ ] Task same-state transition is distinguished through pre/post \`assignment_version\` or additive explicit result metadata.
- [ ] Showing update/attendance no-op behavior is distinguished through version/state comparison.
- [ ] Missing Finance deal relations never fall back to current selected row.
- [ ] Old/new assignment scope is derived from committed result, not preview or stale UI state.

**Refresh behavior**
- [ ] All invalidations occur only after command commit.
- [ ] Visible projections reload through existing loaders and request guards.
- [ ] Hidden projections are marked dirty and reload on activation.
- [ ] Previous and new owner scoped projections refresh after reassignment.
- [ ] Widgets use their existing \`clear(context)\` contract after relevant source changes.
- [ ] Session/principal change clears all local projection state.
- [ ] A stale response cannot overwrite a newer generation.
- [ ] A failed refresh never causes write resubmission.
- [ ] Empty, forbidden, partial, stale, loading and refresh-error states remain distinguishable.

**Non-interference and security**
- [ ] Existing D-05 contact PII and D-07 manager aggregate-only constraints remain enforced.
- [ ] Hidden fields cannot affect list membership, counts, filters, sorting, grouping, search or widgets.
- [ ] No client-provided projection names, SQL fragments, table names or arbitrary loader callbacks.
- [ ] Registry does not bypass BFF allowlist, Event Core named actions, repository row scope or field capabilities.
- [ ] Logs and diagnostics contain IDs/status codes only, not contact PII, notes, tokens or financial evidence contents.

**Integrated journey**
- [ ] Provider ingress source remains an explicit gate until an actual provider and contract are selected.
- [ ] Lead intake → assignment → interaction/task → showing → attendance/feedback → confirmed booking is exercised with one authorized identity and canonical records.
- [ ] Booking is developer-confirmed evidence; KEY OS does not reserve inventory.
- [ ] Finance basis/evidence/expense/movement/reconciliation paths are exercised with bank evidence boundary intact.
- [ ] Deal drill-down uses existing GET endpoint and immutable deal ID; no duplicate endpoint/ledger.
- [ ] CRM/CFO projections reconcile to authoritative read models after each committed command.

All checkboxes above are **NOT RUN** until the project owner explicitly releases the implementation and acceptance gates.

### 31.8 Known blockers before implementation

**P0 / route and release gates**
1. Active server entrypoint remains opt-in; production runtime mount/session acceptance is unproven.
2. No integrated browser + real session + disposable PostgreSQL acceptance.
3. Provider-to-canonical-CRM lead synchronization remains unproven; provider is not selected.
4. Booking POST and Buyer Matching write methods absent from inspected BFF allowlist.

**P1 / contract and UX gates**
1. Task status no-op/changed signal needs version snapshot or additive result field.
2. Finance evidence add/revoke, allocation and movement responses omit some linked deal/expense/agent IDs; use authoritative context or approve additive fields.
3. Showing update no-op signal needs version comparison or additive metadata.
4. Finance allocation, expense and expense-payment exact BFF/UI route wiring requires command-by-command confirmation.
5. CRM deal page currently lacks full Finance drill-down presentation despite existing endpoint.
6. Widget cache invalidation and route-to-loader refresh ownership require implementation-level verification.
7. Owner decisions from sections 16, 22 and 23 remain open; no policy is silently inferred.

### 31.9 WP-07E exit

**Design exit:** achieved. The dependency model, command response semantics, resource resolution, outcome classes, projection keys, refresh algorithm and acceptance criteria are consolidated.

**Implementation exit:** not achieved. No code has been changed and no acceptance has been run.

Next: WP-07F — integrated end-to-end acceptance plan. It will define test fixtures, actor/role matrix, canonical journey, failure/retry/concurrency scenarios, finance reconciliation cases, evidence artifacts and explicit release gates. Author the plan only; do not run tests, browser, runtime, database, migrations or deployment before owner authorization.

**Boundary:** documentation only. No production source, API, BFF route, UI, permissions, schema or migrations changed. No tests, CI, runtime, browser, database or deployment were run. Project remains \`INTERNAL_ONLY / NOT_RELEASE_READY\`.


## 32. WP-AUTH-DYNAMIC-07F — Integrated End-to-End Acceptance Plan

**Status:** acceptance plan authored; NOT RUN. This is a controlled verification blueprint for the minimal integrated KEY OS slice. It does not authorize implementation, test execution, environment startup, provider connection, data migration or release.

### 32.1 Purpose and exit definition

Prove that the existing CRM, workflow, deal and Finance domains work together through one authorized identity boundary and canonical records, with accurate projections and no duplicated lifecycle/ledger.

Acceptance must establish all of the following:
1. One canonical lead identity persists from intake/manual creation through assignment, interaction, task, showing, confirmed booking and deal.
2. Trusted actor, role, named action, row scope and field capabilities are enforced on every command and read.
3. Each domain command commits atomically with its required audit/outbox facts and idempotent retry behavior.
4. Deal creation follows confirmed developer booking evidence and preserves the responsible booking-agent snapshot.
5. Finance records expected commission and actual cash facts separately; bank movement is not simulated by KEY OS.
6. Existing read projections refresh correctly after committed commands; duplicate/no-op/rejected commands do not create false domain changes.
7. Unauthorized or hidden data cannot affect returned values, counts, filters, sorting, grouping, relation cardinality, widgets or exports.
8. Operational screens clearly distinguish fresh, refreshing, stale, unavailable and partial data.

A green individual repository test is insufficient. Acceptance is an end-to-end evidence bundle across API, database transaction, BFF, UI, actor/session and read-model behavior.

### 32.2 Environment and data safety

**Permitted only after separate owner authorization:**
- disposable, isolated PostgreSQL instance with synthetic data;
- local Event Core and Local Admin runtime;
- browser automation or manual browser session against the disposable environment;
- synthetic credentials and test-only signing secrets;
- provider sandbox only after provider selection and official contract approval.

**Prohibited in this plan until separately approved:**
- production database, production credentials, live provider webhooks, real customer PII, real financial evidence or real bank actions;
- production migrations or schema changes;
- real account transfers, payments, refunds or commission payouts;
- deployment, release, feature-flag activation in production or permission expansion.

Environment evidence must record commit SHA, schema version, configuration flags, service versions, test actor IDs, fixture manifest hash, run ID and timestamps. Secrets, tokens, contact PII and financial evidence contents must never appear in logs or artifacts.

### 32.3 Canonical synthetic fixture set

Use deterministic UUIDs and a fixture manifest; no random data at runtime.

| Fixture | Required state | Purpose |
|---|---|---|
| Manager M1 | active manager, explicit approved CRM/Finance permissions | intake, assignment, confirmed booking, Finance management |
| Agent A1 | active agent | owns lead and performs interaction/task/showing |
| Agent A2 | active agent | reassignment and cross-agent denial checks |
| Manager M2 | active manager with same permission class | tenant/actor isolation and ownership checks |
| Lead L1 / Contact C1 | canonical lead, consent/legal-basis fixture, attribution metadata | primary journey |
| Lead L2 / Contact C2 | separate lead/contact | isolation and dedupe collision cases |
| Task T1 | open, assigned to A1, linked to L1 | task transition and handoff |
| Property P1 / Project PR1 | canonical catalogue references; availability explicitly external fixture | showing and booking reference only |
| Property P2 / Project PR2 | second property linked to same showing | per-property feedback and Buyer Matching |
| Showing S1 | scheduled, responsible agent A1, linked to L1 and P1/P2 | attendance, feedback and timeline |
| Deal D1 | absent before booking | immutable deal creation |
| Finance basis FB1 | absent before basis recording | expected commission |
| Evidence attachment E1 | synthetic reviewed attachment | commission basis evidence |
| Expense EX1 | synthetic deal-linked expense | expense and payment relation |
| Account AC1/AC2 | synthetic accounts, distinct currencies for currency safety cases | balances and transfer |
| Movement MV1 | synthetic imported/recorded movement | reconciliation and cash projections |
| Buyer requirement BR1 | valid requirement for L1 | feedback-driven Buyer Matching |
| Saved view SV1 | authorized saved-view definition | runtime policy replay and projection refresh |

Fixtures must include a hidden contact field/value and at least one forbidden relation target to exercise non-interference. Include a second organization/tenant only if tenancy is an actual source-backed boundary; do not invent tenant semantics.

### 32.4 Actor and authorization matrix

| Operation | Manager M1 | Agent A1 (owner) | Agent A2 (non-owner) | Manager M2 |
|---|---|---|---|---|
| Read manager aggregate operations | permitted by approved policy | deny or approved own-only projection | deny or approved own-only projection | permitted only within own authorized scope |
| Read lead L1 | approved manager projection, no contact PII | own permitted projection | deny | deny unless independently scoped |
| Assign/reassign L1 | explicit assignment action | deny unless separately approved | deny | only if policy grants scope |
| Record interaction + next task | only approved manager action/scope | permitted for owned lead | deny | only if scoped |
| Transition T1 | no implied manager authority | permitted as assignee | deny | no implied authority |
| Schedule/update showing S1 | approved role/action/scope | permitted for responsible agent where policy says | deny | explicit policy only |
| Record attendance/feedback | approved correction/manager policy only | permitted for responsible agent | deny | no implicit override |
| Create confirmed booking D1 | explicit booking action; booking agent snapshot must remain A1 | no permission implied | deny | explicit policy only |
| Read deal finance | explicit \`finance.read\` + deal finance policy | deny unless separate projection approved | deny | explicit finance policy and scope |
| Write Finance facts | named Finance action and manager policy | deny unless separately approved | deny | explicit policy and scope |
| Read/write dynamic records | per-object/per-field action and row scope | own scope only where approved | deny outside scope | no broad manager bypass |

This matrix is a test baseline, not a grant of permissions. Any cell without an owner-approved policy is expected deny. A role label alone never grants access.

### 32.5 Canonical happy-path journey

**J-01 — Lead intake to canonical CRM**
1. Create L1 through authorized manual manager flow, or through provider adapter only after provider gate is cleared.
2. Assert one canonical lead and contact; stable source/submission identity; correct attribution; no duplicate lead on exact retry.
3. Assert manager unassigned queue/list and aggregate counts update.
4. Assert no PII leaks into audit/outbox/log artifacts.

Expected evidence: request/response pair, canonical row IDs, audit records, idempotency replay record, read projection before/after, safe logs.

**J-02 — Assignment and handoff**
1. M1 assigns L1 to A1 using expected lead version and expected current owner.
2. Include T1 handoff where fixture contract permits it.
3. Assert lead owner and task assignee change atomically; returned previous/new owner and changed task IDs match committed rows.
4. Assert stale expected version returns conflict and changes nothing.
5. Retry same idempotency key and same payload; assert duplicate=true and no second audit/domain change.
6. A2 must not read L1/T1 merely because assignment was attempted.

Expected evidence: transaction rows, assignment history, task version, audit, duplicate replay and old/new owner projection refresh.

**J-03 — Interaction and follow-up**
1. A1 records interaction on L1 and creates next task in one command.
2. Assert interaction and task reference the same canonical lead/contact and task references interaction.
3. Assert both audit events and required outbox occurrences commit atomically.
4. Force a controlled rollback before commit; assert neither interaction nor task nor corresponding audit/outbox facts persist.
5. Retry same idempotency key/payload; assert exact prior IDs and no duplicate records.
6. Reuse key with changed payload; assert conflict and no mutation.

Expected evidence: DB transaction snapshots, command envelope, audit/outbox rows, timeline/task/combined-calendar projections.

**J-04 — Showing, attendance and feedback**
1. A1 schedules S1 with canonical L1/P1/P2 references.
2. Assert showing calendar and timeline show the event; combined CRM calendar must not gain a showing-only row.
3. Verify availability is explicitly represented as externally confirmed or unknown; KEY OS must not reserve/change inventory.
4. Record attendance after the permitted time window; verify early/unauthorized attempt denied.
5. Record per-property feedback for P1 and P2; assert append-only versions and correction reason requirements.
6. Verify Buyer Matching consumes feedback history; lead timeline does not falsely show feedback as an interaction.
7. Verify A2 cannot record feedback unless owner-approved policy explicitly grants it.

Expected evidence: event/property links, attendance state/version, feedback history, Buyer Matching before/after, denial logs.

**J-05 — Confirmed booking and deal**
1. Use a developer-confirmed booking fixture/reference under the owner-approved evidence policy.
2. M1 creates D1 from L1.
3. Assert deal contact is derived from canonical lead contact; booking-agent snapshot is A1; recorder is M1; immutable deal ID is generated once.
4. Assert repeated idempotent command returns the same deal ID and does not create another deal.
5. Assert no property inventory lock, reservation, availability mutation, cancel/reopen or delete command occurs.
6. Assert deal list, combined calendar, sales analytics and KPI reflect D1; lead timeline does not gain a deal row unless a separately approved audit projection explicitly represents the booking event.

Expected evidence: canonical deal row, booking evidence reference, actor/snapshot fields, audit, idempotency replay and dependent projections.

**J-06 — Finance basis, evidence, expense and actual cash**
1. M1 records commission basis FB1 linked to D1, with currency and expected amount.
2. Attach E1 and verify evidence validity/revocation state separately from expected commission.
3. Record EX1 linked to D1; assert expense affects expense/overview/journal but not cash balance before payment movement.
4. Record actual commission receipt as movement; assert account balance and movement history change, expected commission remains distinct.
5. Reconcile MV1 against synthetic bank statement evidence; assert reconciliation status and journal update.
6. Record expense payment as movement; assert expense payment state and cash balance update once.
7. Verify internal transfer produces paired outflow/inflow movements in the same currency and amount, with common transfer group; reject cross-currency transfer unless an explicit FX domain contract exists.
8. Verify deal finance drill-down uses existing GET endpoint and canonical D1; no duplicate backend endpoint or second ledger.

Expected evidence: finance domain rows, bank statement import/match records, account balances, journal, basis/evidence history, deal drill-down response and CFO projections.

### 32.6 Negative, authorization and non-interference suite

**AUTH-01 — Role/owner boundary**
- Agent A2 attempts to read, edit, assign, transition or record feedback for A1-owned resources.
- Manager M2 attempts cross-scope access.
- Every unapproved operation denies without leaking resource existence, PII or hidden fields.

**AUTH-02 — Field/query non-interference**
- Hidden contact fields are requested directly, filtered, sorted, grouped, searched, aggregated, included in saved views and relation projections.
- Assert they neither appear nor alter counts, membership, ordering, group labels, empty/not-empty state, relation cardinality, widgets or error distinctions.
- Repeat through generic record endpoints and native domain endpoints.

**AUTH-03 — Route and action mismatch**
- Call Event Core route with missing/incorrect named action.
- Call BFF route absent from allowlist.
- Use wrong HTTP method, duplicate query parameter, unexpected body key, malformed UUID and mutation-integrity failure.
- Assert deny/400/405/404 behavior according to route contract; no side effects.

**AUTH-04 — Saved views and metadata**
- Save a view while authorized, then revoke field/row access and replay it.
- Assert runtime policy revalidation rejects forbidden fields/filters/sorts/relations; no silent filter stripping.
- Custom-field parent row scope must apply before field visibility.

**AUTH-05 — PII and operational logs**
- Verify contact name/phone/email and notes do not appear in prohibited manager aggregate, audit payloads, logs, outbox payloads, errors or diagnostic artifacts.
- Confirm only approved projections return allowed data.

### 32.7 Idempotency, concurrency and recovery suite

| Scenario | Expected invariant |
|---|---|
| Exact duplicate command | same canonical result IDs; no second domain mutation/audit occurrence |
| Same idempotency key, changed payload | conflict; no mutation |
| Two concurrent lead assignments with same expected version | one succeeds; stale contender conflicts |
| Assignment races task status/handoff | shared assignment version prevents stale handoff |
| Two concurrent booking commands | one immutable deal identity; duplicate/replay behavior deterministic |
| Concurrent finance movement/reconciliation | no lost update, double-count or duplicate cash movement |
| Projection read returns late | older generation cannot overwrite newer response |
| Browser selection changes during command | invalidation uses captured immutable command context, not current selection |
| Read refresh fails after committed write | write remains successful; only read is retried |
| Session/principal changes during pending read | prior principal's response is discarded and cache cleared |
| Partial per-property feedback write | successful property versions remain visible; retry resumes idempotently without duplicate feedback |
| Outbox delivery retries | workflow occurrence deduped; UI refresh does not depend on delivery completion |

Concurrency acceptance must use controlled barriers, not timing sleeps. Record transaction isolation, lock order, conflict response, final row state and audit count.

### 32.8 Projection freshness and consistency suite

For each command in section 31:
1. Capture authoritative read projection before mutation.
2. Execute command and record canonical response.
3. Assert only the dependency-matrix keys become dirty.
4. Assert active screen reloads using existing loader and request-sequence guard.
5. Assert hidden screen remains dirty and refreshes on activation.
6. Assert unrelated projection does not falsely change.
7. Assert duplicate/no-op does not increment changed-fact generation.
8. Assert aggregates are recomputed by server, not patched in client.
9. Assert stale/partial/forbidden/unavailable states are distinguishable.
10. Assert widgets invalidate only relevant context and never show stale cached private data after principal change.

Minimum projection assertions:
- lead assignment: old/new owner lead/task/calendar scopes, operations, analytics/KPI;
- interaction+task: timeline, task list, combined calendar, operations/analytics/KPI;
- showing: showing calendar and timeline, not combined calendar;
- feedback: feedback and Buyer Matching, not timeline;
- booking: deal list, combined calendar, analytics/KPI, not lead timeline or cash balance;
- commission basis/evidence: finance overview/compensation and linked deal drill-down only with authoritative mapping;
- expense: expense/overview/journal, not account balance until movement;
- movement/reconciliation/payment: movements, balances, journal and linked finance summaries.

### 32.9 Finance reconciliation invariants

- Expected commission, basis evidence validity, accrued/confirmed commission, actual receipt, refund/reversal, expense and payout remain distinct facts.
- Account balance equals opening balance plus signed posted movements for the account and currency; pending/unreconciled movements are clearly identified according to the approved read-model rule.
- Every movement has one currency; no implicit FX conversion.
- Internal transfer has paired equal-value movements with opposite direction, same currency and transfer group.
- Expense creation alone never changes cash.
- Expense payment changes cash exactly once and links to the intended expense.
- Commission receipt changes actual cash and reconciliation state; it does not rewrite expected commission basis.
- Revoked evidence cannot remain valid in current commission evidence projection.
- Reconciliation does not create a second movement when matching an existing imported bank row.
- Bank statement source identity and row identity are idempotent; duplicate import cannot double-count cash.
- KEY OS does not initiate a bank transfer or payout; external bank remains execution authority.

### 32.10 Required evidence bundle

Each acceptance run must produce:
1. Run manifest: run ID, timestamp, commit SHA, schema version, environment, config/feature flags and fixture manifest hash.
2. Actor/permission matrix and effective capability snapshot (no secrets).
3. API request/response transcripts with PII redacted.
4. Database before/after snapshots for canonical rows and audit/outbox rows.
5. Idempotency and concurrency outcome report.
6. BFF route/method reachability inventory from the tested build.
7. Projection before/after snapshots and refresh-generation trace.
8. Browser screenshots or deterministic UI state captures for loading/fresh/stale/partial/forbidden/empty cases.
9. Finance reconciliation worksheet with currency, opening balance, movements and computed closing balance.
10. Negative test report for authorization and field/query non-interference.
11. Defect list with severity, owner, reproduction and affected command/projection.
12. Signed owner decision record for every previously open policy/evidence decision.

Artifacts must be synthetic and sanitized. Screenshots cannot be treated as proof of server-side authorization without corresponding API/DB evidence.

### 32.11 Release gates and stop conditions

**Gate G0 — Owner decisions**
- Named provider and official integration contract, or formally approve manual-only intake for first release.
- Approve remaining manager/agent read and write policies, sensitive-read audit, showing property freshness, booking evidence minimum, Finance correction/refund semantics and bank evidence rules.
- Approve exact command route list and capability matrix.

**Gate G1 — Implementation readiness**
- Sections 16–22 decisions resolved or explicitly excluded.
- Route/BFF/UI parity verified for every command in the first slice.
- Response identifiers/no-op semantics sufficient for registry.
- No P0 source/runtime wiring gap remains for the chosen journey.

**Gate G2 — Isolated environment**
- Disposable PostgreSQL, synthetic actors/fixtures and local runtime approved.
- Schema/migration plan reviewed separately.
- No production credentials/data.

**Gate G3 — Domain and security acceptance**
- All J-01..J-06 applicable journeys pass.
- AUTH-01..05 pass.
- Idempotency/concurrency/recovery suite passes.
- No unresolved critical/high authorization, data-integrity or financial reconciliation defect.

**Gate G4 — Projection acceptance**
- Section 31 matrix implemented and each command refresh assertion passes.
- No stale cross-principal data or incorrect aggregate state.
- Read refresh failure never replays mutation.

**Gate G5 — Owner release**
- Evidence bundle reviewed and signed.
- Remaining risks accepted explicitly.
- Deployment/production enablement approved separately; this plan does not authorize it.

Stop immediately if real customer data, live bank movement, production credentials, unapproved provider calls, cross-tenant access, unexplained duplicate money movement, PII leakage or unauthorized mutation is observed. Preserve sanitized evidence, disable the isolated run, and do not retry writes until state is reconciled.

### 32.12 Open owner decisions carried forward

This plan intentionally does not decide:
- provider/vendor and its signing/retry/submission identity contract;
- consent/legal-basis and attribution policy;
- exact manager contact display-name permission and manager task projection;
- interaction/timeline sensitive read scope and audit policy;
- deal manager read scope and developer booking evidence minimum;
- custom object role/scope defaults;
- showing property availability/freshness policy;
- Finance basis correction, evidence revocation, refund/reversal and payout authority;
- whether additive \`dealId\` fields should be returned by Finance evidence/allocation/movement commands;
- whether task status response gains explicit \`changed\`/\`noOp\` metadata.

Any unresolved decision defaults to deny, unavailable or explicitly external/informational behavior; no broad role inheritance is assumed.

### 32.13 WP-07F exit status

**Plan authored:** yes. Fixture design, actor matrix, happy-path journeys, negative security cases, idempotency/concurrency/recovery, projection freshness, finance reconciliation, evidence artifacts and release gates are specified.

**Acceptance executed:** no. Tests, browser, runtime, database, migrations, CI and deployment remain prohibited until the owner explicitly releases the relevant gates.

**Project readiness:** \`INTERNAL_ONLY / NOT_RELEASE_READY\`. The architecture and acceptance plan are prepared; this does not establish a working or release-ready product.

**Boundary:** documentation only. No production source, schema, API, BFF route, UI, permissions or migration changed.


## 33. WP-08 — Implementation Readiness & Critical Path (2026-12-13)

### 33.1 Audit scope and evidence boundary

Audited source ref: `feature/key-os-phase2-won-milestone-ui`, exact tree commit `2f2be7a853ecb578b268503ea2ea36012f9ce915`.

Read-only evidence:
- recursive Git tree: 851 tracked blobs, `truncated=false`;
- Event Core entrypoint, auth configuration, runtime composition, CRM HTTP handler, repositories and migration runner;
- Local Admin server, BFF allowlist, browser client and package manifest;
- current implementation baseline, repository-wide audit and user-scenario readiness audit.

No tests, build, GitHub Actions/CI, browser, runtime, database, migration, provider call or deployment was executed. This section is a static readiness assessment, not an acceptance result. The source branch was not modified.

### 33.2 Current implementation facts — source present vs operationally proven

| Layer | Exact source evidence | Static status | Not yet proven |
|---|---|---|---|
| Event Core composition | `server.mjs` imports employee auth and `createFirstSliceCrmRuntime`; when auth config exists, it constructs both and passes CRM handler to `createKeyHttpServer` | COMPOSED / CONDITIONAL | Actual environment flag/config, successful startup, session and route acceptance |
| Auth activation | `employee-auth-config.mjs`: absent/false `KEY_OS_AUTH_ENABLED` returns null; true requires explicit Argon2, rate-limit, session and HTTPS-origin settings | FAIL-CLOSED CONFIG GATE | No environment values were inspected; default path leaves CRM/auth unmounted |
| Local Admin integration | `src/server.mjs` enables Event Core proxy only when both `KEY_EVENT_CORE_URL` and `KEY_EVENT_CORE_ORIGIN` exist; in proxy mode it disables local demo API | COMPOSED / CONFIG-DEPENDENT | Actual proxy target, origin/session/CSRF interoperability and browser journey |
| CRM workspace | Authenticated workspace and role-aware screens exist in `public/app.js`; authenticated event loads CRM workspace | SOURCE_PRESENT | Browser/device usability and complete request/response behavior |
| CRM domain | Lead, contact, task, interaction, calendar/showing, catalogue, Buyer Matching, deal and Finance repositories are composed by `first-slice-crm-runtime.mjs` | SOURCE_PRESENT / PARTIAL BY DOMAIN | Full role × resource × field policy and transactional acceptance |
| Finance drill-down | Existing Finance read model, Event Core GET route and BFF route exist | SOURCE_PRESENT | Complete CRM deal-page presentation and full finance reconciliation acceptance |
| Bank integration | Tochka statement adapter/import pipeline is composed; transport/account dependencies are injected | SOURCE_PRESENT / CONFIG-DEPENDENT | Actual bank account mapping, transport, statement import, reconciliation and operational controls |
| Projection refresh | Existing request sequence guards and domain-specific refresh handlers exist; §31 defines the target registry | PARTIAL / CONTRACT_ONLY | The unified typed command-to-projection registry is not implemented |
| External lead provider | Generic signed-form ingress scaffold exists | CONTRACT / PROVIDER UNKNOWN | Vendor, signature contract, stable event identity and ingress-to-canonical-CRM synchronization |

Important stale-document findings:
- `authz.mjs` header still says the active server does not mount auth/CRM handlers. This is contradicted by the current `server.mjs` conditional composition; treat the comment as stale, not as the runtime truth.
- Local Admin `manifest.json` still describes local JSON as active and says no auth/session runtime, while the current `src/server.mjs` and authenticated client contain the Event Core proxy mode. The manifest needs a documentation refresh before it is used as an environment/runbook source.
- Older readiness prose that says booking reserves inventory is superseded by the current `deal-repository.mjs` contract: KEY OS records developer-confirmed booking and resolves canonical property/project identity; it does not reserve, lock or mutate developer inventory.

### 33.3 Confirmed client-to-server blockers

The current Local Admin BFF route table is narrower than the UI and Event Core handler.

| User action | Event Core | Local Admin BFF | UI call site | Readiness |
|---|---|---|---|---|
| Read buyer requirement | GET present | GET present | Present | Route-reachable in source |
| Read matching suggestions | GET present | GET present | Present | Route-reachable in source |
| Save buyer requirement | PUT present | PUT absent | Present | BLOCKED in authenticated proxy mode |
| Add shortlist item | POST present | POST absent | Present | BLOCKED in authenticated proxy mode |
| Update shortlist item | PATCH present | PATCH absent | Present | BLOCKED in authenticated proxy mode |
| Create deal from lead booking | POST present | POST absent | Present | BLOCKED in authenticated proxy mode |
| Add/revoke commission evidence | Event Core branches present | POST routes present | Present | Do not reclassify as a BFF gap; named-action and acceptance gates remain |
| Deal → Finance read-only | GET present | GET present | Finance workspace present | CRM deal-page drill-down/history presentation remains incomplete |

Exact missing BFF methods:
- `PUT /api/crm/leads/:leadId/buyer-matching`
- `POST /api/crm/leads/:leadId/shortlist`
- `PATCH /api/crm/leads/:leadId/shortlist/:itemId`
- `POST /api/crm/leads/:leadId/deals`

These are not invitations to broaden the proxy. Each route must be added as an exact UUID-constrained path and method only after the Event Core branch, named action, body validation, mutation integrity and repository scope have been checked. The existing Event Core command must remain the only write path.

### 33.4 Database and migration readiness correction

The Event Core package contains a guarded `migrate:db` command backed by `scripts/migrate-event-core.mjs`. This corrects any older statement that no Event Core migration runner exists at all.

Static properties of the current runner:
- only accepts `KEY_EVENT_CORE_ALLOW_MIGRATIONS=1`;
- only accepts target `disposable` or `staging`; production is explicitly unsupported;
- uses a PostgreSQL advisory lock and a migration history table with SHA-256 checksums;
- refuses implicit adoption of existing `key_*` domain tables without migration history;
- sorts numbered migrations by numeric prefix and then filename;
- excludes preflight files from automatic execution;
- requires explicit confirmation for preflights 002, 004, 007 and 009;
- applies each migration and its history row transactionally.

Current tree inventory contains 90 Event Core SQL files: 85 numbered executable migrations, four numbered preflight scripts and one additional SQL file. Numbered executable migrations reach prefix 079. Several migration prefixes are shared by distinct files (including 020, 021, 022, 023, 030 and 061); the runner's filename tie-break is deterministic, but the exact dependency order must remain part of the migration acceptance review.

Still unknown:
- which migrations, if any, have been applied to a permitted database;
- current schema version and checksum history;
- whether all four preflight reports have been reviewed and findings resolved;
- whether empty-database bootstrap and upgrade-from-previous-version acceptance pass on the current exact commit;
- backup/restore and forward-recovery evidence.

Therefore the correct status is: GUARDED MIGRATOR SOURCE_PRESENT; DATABASE STATE NOT VERIFIED; PRODUCTION MIGRATION PATH NOT AUTHORIZED. Do not run it during this audit.

### 33.5 Minimal first usable vertical slice

Use existing domain owners and commands. Do not create a parallel CRM, task engine, deal register, inventory reservation system, finance ledger or workflow engine.

Recommended first slice:
1. Employee login/MFA and trusted session through Event Core.
2. Manager creates a lead manually (provider intake remains optional until a real provider is selected).
3. Manager assigns/reassigns the lead; existing task handoff semantics remain authoritative.
4. Agent opens the assigned lead and records an interaction with the next task atomically.
5. Agent records buyer requirement and shortlist using existing Buyer Matching commands.
6. Agent schedules a showing, records attendance and property-specific feedback.
7. Manager records a developer-confirmed booking as an immutable CRM deal; external developer remains inventory authority.
8. Manager views existing deal-linked Finance read model; actual receipts, expenses and bank reconciliation remain separate finance facts.
9. Existing screens refresh through their current loaders until the typed projection registry is implemented and accepted.

A manual-only lead intake path is sufficient for the first internal acceptance slice if the owner has not selected a form provider. Do not block core CRM acceptance on an unselected provider, and do not claim provider-to-canonical-CRM synchronization.

### 33.6 Prioritized implementation critical path

| Priority | Work package | Required work | Exit evidence |
|---|---|---|---|
| P0-1 | Runtime configuration and topology | Prepare explicit non-production Event Core auth configuration; configure Local Admin Event Core proxy pair; verify no local JSON demo mode is used for CRM acceptance | Reviewed config manifest (no secrets), startup and route-topology evidence when execution is authorized |
| P0-2 | BFF route closure | Add only the four exact methods in §33.3 after action/body/scope review | UI → BFF → Event Core static parity and proxy contract acceptance |
| P0-3 | Authorization and data scope | Resolve manager/agent read/write matrix, sensitive-read audit, lead/contact/task/deal/Buyer Matching scopes and deny-by-default behavior | Complete route × method × action × role × resource × field matrix; negative isolation evidence |
| P0-4 | Schema readiness | Review all migration ordering and checksums; run the four read-only preflights on an approved non-production copy; resolve collisions manually; use guarded migrator only in an authorized disposable/staging database | Schema manifest, preflight reports, applied migration history/checksums and PostgreSQL acceptance evidence |
| P0-5 | Core browser acceptance | Exercise login, lead create/assign, interaction+task, Buyer Matching, showing, booking and deal read in synthetic manager/agent accounts | J-01..J-06 evidence on one exact commit and one canonical Event Core database |
| P1-1 | Projection registry implementation | Implement §31's small typed registry using existing loaders/sequence guards; no new service/table/event bus | Command-specific dirty/refresh assertions; hidden screens refresh on activation; no write replay on read failure |
| P1-2 | Deal finance UI | Add read-only CRM deal-page drill-down and render basis/evidence/expenses/movements from existing endpoint | Correct expected-vs-actual cash distinction, permission and stale/error states |
| P1-3 | Finance and attachment acceptance | Verify decimal/ledger/reconciliation invariants, evidence lifecycle, S3/scanner fail-closed behavior and recovery | Synthetic finance reconciliation and private-attachment isolation evidence |
| P1-4 | Operations readiness | Establish deployment topology, secrets, monitoring, alerts, retention, backup/restore and incident procedures | Reviewed operational runbook and recovery drill |
| P2 | Deferred platform breadth | Generic workflow execution, Capability Registry v2 rollout, broad analytics expansion, donor parity and additional integrations | Only schedule when a concrete agency workflow requires them |

### 33.7 Dependencies and sequencing

```text
Owner decisions / scope freeze
        |
        v
Non-production configuration + exact BFF route closure
        |
        v
Authorization/resource-scope review
        |
        v
Migration preflight + disposable schema acceptance
        |
        v
Authenticated manager/agent browser journey
        |
        +------> Projection registry implementation/acceptance
        |
        +------> Deal → Finance UI drill-down
        |
        v
Finance, attachment and operational recovery acceptance
        |
        v
Separate owner release decision (not implied by this plan)
```

The migration/preflight branch and BFF/authorization branch can be prepared in parallel, but the integrated browser journey requires both. Do not begin workflow-engine expansion or capability-registry v2 rollout ahead of the first accepted sales journey.

### 33.8 Owner decisions that can block only their dependent slice

- Provider/vendor and official signing/retry/submission-ID contract; alternatively approve manual-only intake for the first internal slice.
- Manager/agent read permissions for contact display, task queues, timeline/interactions, deals, custom objects and sensitive reads.
- Showing policy when a linked property's availability is stale or no longer confirmed.
- Minimum evidence/reference required to record developer-confirmed booking.
- Finance correction/reversal/refund/payout authority and bank statement evidence rules.
- Non-production auth origins, Argon2 parameters, rate-limit thresholds, session lifetimes and storage/scanner configuration.

Do not turn these open decisions into invented defaults. Unapproved access remains denied; unconfirmed inventory remains external/informational; bank movement remains bank-owned.

### 33.9 WP-08 exit status

**Static readiness audit:** completed for the exact source ref stated in §33.1.

**Critical conclusion:** KEY OS has substantial source-level domain and UI implementation. The immediate work is integration closure and acceptance, not another broad architecture build. The four BFF write gaps, conditional runtime configuration, unresolved authorization decisions and unverified database state prevent claiming a working integrated sales journey.

**Implementation authorized:** no. This audit does not override the existing project restrictions on source changes, CI, runtime, browser, database, migrations or deployment.

**Next execution gate:** once the owner releases the relevant restrictions, implement P0-1 through P0-4 in the bounded order above, then run P0-5 on synthetic data. Keep `INTERNAL_ONLY / NOT_RELEASE_READY` until the separate owner release gate passes.

**Boundary:** documentation-only audit. No source, schema, route, permission, UI, database, migration, runtime, CI or deployment change was made.


## 33. WP-08 — Implementation Readiness & Critical Path (static source reconciliation)

**Status:** source reconciliation completed; implementation readiness is **BLOCKED / NOT RELEASE READY**. This section is a planning artifact only. It does not authorize source edits, configuration changes, migration execution, runtime startup, browser QA, CI or deployment.

### 33.1 Scope and evidence boundary

This pass reconciles the active source branch `feature/key-os-phase2-won-milestone-ui` against the integrated contracts in sections 16–32. It reads source and manifests only. No tests were executed and no environment was started.

Primary inspected evidence:
- Event Core `apps/event-core/server/src/server.mjs`, `http-server.mjs`, `authz.mjs`, `first-slice-crm-runtime.mjs`, `crm-http.mjs`, and `scripts/migrate-event-core.mjs`.
- Local Admin `apps/local-admin/manifest.json`, `src/server.mjs`, `src/event-core-auth-proxy.mjs`, `src/repositories/local-json-repository.mjs`, `src/repositories/postgres-repository.mjs`, and the CRM UI/BFF call sites.
- Existing route, repository, authorization, workflow and migration contracts recorded in earlier sections.

Labels:
- **PRESENT** — source implementation exists.
- **COMPOSED** — runtime factory constructs/injects it.
- **CONDITIONALLY MOUNTED** — route/runtime is mounted only with required configuration.
- **BFF GAP** — browser-facing proxy does not expose the corresponding route/method.
- **OWNER INPUT** — required policy/provider decision is not evidenced.
- **NOT ACCEPTANCE-PROVEN** — static source does not establish operational correctness.

### 33.2 Runtime and persistence topology — corrected statement

There are two Local Admin operating modes in source:
1. Without both `KEY_EVENT_CORE_URL` and `KEY_EVENT_CORE_ORIGIN`, Local Admin creates `LocalJsonRepository` and `KeyOsService`; this is the local synthetic/demo runtime.
2. With both variables, Local Admin creates the Event Core auth proxy and does not instantiate the local JSON service for the application API path.

Therefore, it is inaccurate to say Local Admin can never proxy Event Core. The integration path exists. However, the local JSON fallback remains active when proxy configuration is absent, and the proxy path is only useful when Event Core's protected CRM/auth handlers are actually mounted and reachable.

Event Core source:
- Requires `DATABASE_URL`, `FORM_WEBHOOK_SECRET` and `INTERNAL_API_TOKEN` to start.
- Constructs the PostgreSQL pool and ingress handler.
- Reads employee-auth configuration.
- Constructs employee login/credential runtime, attachment storage/scanner and first-slice CRM runtime only when the complete auth configuration is accepted.
- Passes CRM/auth handlers into the HTTP server as nullable handlers. With auth configuration absent, employee-auth and CRM handlers remain unmounted.
- The auth module explicitly documents that source presence is not active route availability.

**Readiness conclusion:** the canonical topology is architecturally present but operationally conditional. A valid isolated configuration, real session resolver, database schema, storage/scanner configuration, and BFF-to-Event-Core connectivity must be proven in a later authorized environment. Do not use the local JSON fallback as evidence of canonical CRM persistence.

### 33.3 Critical-path readiness matrix

| Capability | Source state | Integration/readiness state | Priority |
|---|---|---|---|
| Event Core canonical CRM repositories | PRESENT / COMPOSED in first-slice factory | Protected handlers conditionally mounted; DB acceptance absent | P0 |
| Trusted employee authentication/session | PRESENT | Configuration and operational parameters required; not acceptance-proven | P0 |
| Local Admin → Event Core proxy | PRESENT | Requires paired URL/origin configuration and mounted Event Core handlers | P0 |
| Local Admin local JSON fallback | PRESENT | Synthetic/local-only; not canonical CRM persistence | Exclude from release evidence |
| Manual lead creation and assignment | PRESENT in Event Core and UI paths | Verify exact BFF route parity and protected runtime in isolated acceptance | P0 |
| Provider webhook → canonical CRM lead | PARTIAL / OWNER INPUT | Generic ingress scaffold does not prove a named provider or canonical CRM synchronization | P1; manual intake fallback requires owner approval |
| Interaction + follow-up task | PRESENT / COMPOSED | Cross-panel refresh and runtime transaction acceptance remain | P0 |
| Task lifecycle | PRESENT | Role/scope and concurrency acceptance remain | P0 |
| Showing calendar / attendance / feedback | PRESENT | BFF/UI path and property freshness policy require closure; availability remains external | P0 for chosen journey |
| Buyer Matching writes | Event Core/UI source present | PUT/POST/PATCH absent from inspected BFF allowlist | P1 unless required by first journey |
| Developer-confirmed booking → deal | Event Core route/repository present | POST lead-to-deal absent from inspected BFF allowlist | P0 |
| Deal lifecycle / signed-contract evidence | PARTIAL | Separate policy/evidence gates remain | P1; not required to prove first booking |
| Finance basis/evidence/expense/movement | PRESENT in domain source | Route-specific authorization and reconciliation acceptance remain | P0 for minimal financial visibility |
| Deal → Finance read-only drilldown | PRESENT in Event Core and BFF | CRM deal-page drilldown UI is incomplete | P1 after first finance facts |
| Bank statement import | Adapter/pipeline source present | Bank account configuration, sample statement and reconciliation acceptance absent | P1 |
| Projection dependency registry | CONTRACT ONLY | No shared runtime registry implemented | P1 after critical commands are reachable |
| Cross-panel refresh | Existing per-loader refreshes | Incomplete dependency coverage; stale/dirty behavior not unified | P1 |
| Production deployment | NOT AUTHORIZED | Explicitly outside current project gate | Excluded |

### 33.4 P0 blockers — ordered by dependency

**P0-1 — Establish one canonical runtime path.**
- Select and document the isolated Event Core deployment topology.
- Configure Local Admin proxy mode with both required Event Core URL/origin values.
- Supply all Event Core required runtime configuration without using production secrets.
- Verify that the auth configuration is complete and that employee-auth and CRM handlers mount together.
- Confirm that every browser CRM request traverses the BFF and reaches Event Core; local JSON must not silently become the apparent source of truth.
- This is a future isolated-environment acceptance task, not permission to start services now.

**P0-2 — Close the booking BFF gap.**
- Event Core has the manager booking command and repository; inspected Local Admin BFF route inventory does not expose `POST /api/crm/leads/:leadId/deals`.
- Additive route work must preserve existing mutation-integrity checks, trusted principal, named action, route/body validation, idempotency and canonical response envelope.
- Do not create a second deal endpoint, booking register or inventory reservation subsystem.
- This route is mandatory for the minimal lead-to-confirmed-booking journey.

**P0-3 — Prove protected lead-to-showing command path.**
- Verify BFF parity and exact method/route for manual lead creation, assignment, interaction+task, task transition, showing create/update, attendance and feedback.
- Reconcile any remaining route mismatch before UI work.
- Preserve owner-approved role, row and field scopes; do not broaden permissions to make UI buttons work.
- Confirm the property reference remains informational and availability is confirmed externally.

**P0-4 — Isolated database/schema acceptance plan.**
- Event Core has its own migration runner and migration history keyed by filename with SHA-256 checksums; it sorts numeric prefixes deterministically and uses filename as tie-breaker. Preflight scripts are excluded from automatic execution and require explicit manual acknowledgement for designated migrations.
- The source tree contains numbered migrations through the current sequence plus same-prefix filenames; the runner's ordering is deterministic, and the full filename is the history key. This is not by itself proof of a migration defect, but migration ordering/history must be reviewed as a single immutable release artifact before an authorized disposable-DB run.
- Never combine Local Admin draft migrations/repository with Event Core's canonical migration history. Event Core is the selected canonical CRM persistence owner.
- No migration is to be executed under the current restriction.

**P0-5 — Finance minimal evidence path.**
- Confirm role/action and BFF reachability for the exact minimal facts needed: commission basis, evidence, expense and actual receipt/payment movement.
- Keep expected commission separate from actual cash; do not treat expense creation as cash movement.
- Bank remains the authority for transfers and payouts.
- Do not infer deal/expense/account linkage from current UI selection when the command response does not return the canonical ID.

### 33.5 Minimal implementation sequence after explicit gate release

| Order | Work package | Deliverable | Exit condition |
|---:|---|---|---|
| 0 | Owner decisions | Named provider or approved manual-only intake; booking evidence minimum; final permission matrix; Finance correction/reversal authority; showing freshness policy | No unresolved decision blocks the selected first journey |
| 1 | Runtime composition | Local Admin proxy ↔ Event Core protected runtime in isolated configuration | One canonical API/persistence path; local JSON not used for acceptance |
| 2 | BFF parity | Booking POST and any confirmed first-journey route gaps | UI route inventory matches Event Core method/action contract |
| 3 | CRM core journey | Lead → assignment → interaction/task → showing → attendance/feedback → confirmed booking/deal | One synthetic journey passes with correct actor/resource scope and immutable deal ID |
| 4 | Finance slice | Basis/evidence/expense/receipt and reconciliation read models | Expected vs actual cash is distinct and reconciles by account/currency |
| 5 | Projection refresh | Implement section 31 typed dependency registry using existing loaders | Each committed command refreshes exact active projections and marks hidden ones dirty |
| 6 | Deal finance UI | Existing read-only deal-finance endpoint rendered from canonical deal ID | Full permitted basis/evidence/expense/movement history is visible without new backend endpoint |
| 7 | Acceptance and release gates | Execute WP-07F in disposable environment after approval | Evidence bundle complete; G0–G5 reviewed independently |

This ordering deliberately defers provider integration, advanced Buyer Matching writes, signed-contract lifecycle expansion, analytics polish, and production deployment until the minimal canonical journey is stable.

### 33.6 Scope explicitly not required for the first working slice

Do not block the first usable internal slice on:
- a named external lead provider, if the owner approves manager-entered manual intake as the temporary first-release boundary;
- automated developer inventory availability/reservation;
- multi-tenant or multi-agency architecture;
- a second generic activity/timeline engine;
- a new finance ledger, payment processor or bank transfer execution;
- a second workflow/outbox/event bus;
- a universal dashboard redesign;
- full Buyer Matching mutation workflow, unless owner declares it mandatory for the chosen first journey;
- production deployment.

### 33.7 Readiness verdict and next gate

**Source readiness:** substantial domain and UI source exists. Event Core composition and Local Admin proxy path exist, but protected runtime availability is configuration-dependent. At least one mandatory user journey is blocked at the BFF boundary (booking POST). Finance and projection layers are partially integrated, not end-to-end accepted.

**Implementation readiness:** NOT READY for production; suitable for a bounded implementation plan after owner decisions and explicit release of the source-edit gate. The first implementation tranche should be runtime composition + booking BFF parity + verification of first-journey route parity. Do not start with the projection registry or dashboard polish.

**Acceptance:** NOT RUN. No tests, CI, browser, runtime, database, migration, seed, provider call or deployment was performed in this audit.

**Boundary:** documentation-only. No production source, schema, API, BFF route, UI, permissions, environment configuration or migration changed. `main` remains untouched.


## 34. WP-08A — First Implementation Tranche: Exact File-Level Change Plan

**Status:** static call-site and route audit complete; implementation NOT AUTHORIZED. This package narrows the first future source tranche to the confirmed-booking BFF gap and the runtime path that must carry it. No source was changed.

### 34.1 Confirmed existing booking path

The source path is more complete than a simple missing-feature description:
- Local Admin UI already renders a manager-only form to record a developer-confirmed booking in `public/app.js` (`data-record-create-deal`).
- Its submit handler already sends `POST /api/crm/leads/:leadId/deals` with an idempotency key, booking-agent snapshot, confirmation timestamp and optional canonical property/project IDs.
- The UI clears the picker, reports success and reloads the deal object list after a successful response.
- A UI write gate currently disables this form with a message that booking creation is blocked pending named-action and route acceptance.
- Event Core `crm-http.mjs` already implements the POST branch, validates the route ID/body, verifies mutation integrity, derives actor ID from the trusted principal, and returns `{ item: result }` with 201 for new creation or 200 for duplicate.
- The runtime factory constructs and injects `dealCommandRepository`; the repository owns idempotency and the invariant that the booking agent matches the lead's current responsible agent.
- The BFF `CRM_ROUTES` allowlist does not currently contain the POST route. Therefore the browser request is rejected before reaching Event Core in proxy mode.

### 34.2 Exact future source touchpoints

| File | Existing responsibility | Minimal future change |
|---|---|---|
| `apps/local-admin/src/event-core-auth-proxy.mjs` | Explicit BFF route/method/query allowlist | Add exact UUID-constrained lead-deals POST route with empty query allowlist; do not broaden the lead namespace |
| `apps/event-core/server/src/crm-http.mjs` | Event Core booking POST branch | Add the owner-approved named-action authorization check before repository invocation; preserve manager role, mutation-integrity check, body allowlist, trusted actor and duplicate response |
| `apps/event-core/server/src/authz.mjs` | Owner-approved named action registry | Add only the exact booking action identifier after owner approval; do not invent/assume its name or inherit another deal permission |
| `apps/local-admin/public/app.js` | Booking form, submit handler and unapproved-write gate | Remove the booking gate only after BFF, named action and acceptance are complete; then replace local deal-list-only refresh with section 31 dependency invalidation for deal list, combined calendar, analytics and KPI as applicable |
| `apps/event-core/server/src/first-slice-crm-runtime.mjs` | Constructs deal repository and injects it into CRM handler | Reuse existing composition; no second booking service or repository |
| `apps/event-core/server/src/deal-repository.mjs` | Canonical immutable deal creation, idempotency and booking-agent invariant | No feature expansion expected in this tranche; change only if isolated acceptance exposes a concrete defect |

### 34.3 Authorization gap requiring owner decision

The inspected Event Core POST branch currently checks `principal.role === 'manager'` and `verifyMutationRequest`, while the repository separately verifies the booking-domain invariant. It does not call the route's named-action authorization callback in this branch.

This is not solved by adding the BFF route. Before enabling the UI gate, the owner must approve:
- the exact named action identifier for recording developer-confirmed booking;
- the role grant (currently the business rule is manager-only);
- the required evidence/reference for developer confirmation, if any;
- the allowed booking-agent relationship and any correction policy.

The implementation must then enforce the same approved action at Event Core. BFF reachability is transport permission only and must not grant domain authority.

### 34.4 First-tranche acceptance assertions

When the source-edit and isolated-test gates are explicitly released:
1. BFF allows only POST on the exact UUID lead-deals path; unsupported methods/query parameters fail closed.
2. Missing/invalid session, non-manager actor, missing named action, failed CSRF/mutation integrity, invalid body and inaccessible lead all fail without mutation.
3. Booking agent is derived/validated against the current responsible agent; contact identity comes from the canonical lead.
4. New booking creates one immutable deal ID and one audit occurrence.
5. Exact retry returns the same canonical deal and does not create a second deal/audit event.
6. Reused idempotency key with changed payload conflicts.
7. No inventory reservation or property status mutation occurs.
8. Successful response refreshes deal list, combined calendar, analytics and KPI according to the confirmed query dependencies; lead timeline and cash balances are not falsely invalidated.
9. Read refresh failure does not resubmit the booking command.
10. The booking UI gate remains closed until all assertions pass.

### 34.5 Deferred route gaps

Buyer Matching writes remain a separate owner-approved package:
- `PUT /api/crm/leads/:leadId/buyer-matching`
- `POST /api/crm/leads/:leadId/shortlist`
- `PATCH /api/crm/leads/:leadId/shortlist/:itemId`

Do not add these to the BFF as collateral work for booking. Confirm whether the selected first working slice requires them. If manual lead → showing → confirmed booking can be accepted without Buyer Matching mutation, keep this package deferred.

### 34.6 WP-08A exit status

**Static audit:** complete. UI form and submit handler exist; UI write gate blocks it; Event Core command/repository exist; BFF POST allowlist entry is absent; Event Core named-action check is a separate gap requiring owner approval.

**Implementation:** not started and not authorized.

**Next prerequisite:** owner decision on booking named action and confirmation evidence, followed by explicit release of the source-edit gate. After that, the bounded first code change is the exact BFF route plus Event Core named-action enforcement, not a rewrite of the booking flow.

**Boundary:** documentation only. No source, policy, UI gate, BFF route, environment configuration, test, CI, runtime, browser, database, migration or deployment changed.


## 35. WP-08B — Owner Decision Package for the First Internal Release

**Status:** decision proposals prepared; **owner approval pending**. The options below are recommendations for the smallest safe internal slice. They are not active permissions, policy grants, or source changes.

### 35.1 Decision register

| ID | Decision area | Recommended first-release default | Approval status |
|---|---|---|---|
| D-08B-01 | Booking command authority | Manager-only; explicit named action `deal.booking.record_confirmed` (proposed identifier only) | PENDING |
| D-08B-02 | Booking confirmation evidence | Require a non-empty developer confirmation reference or attachment evidence before recording; retain who confirmed and when | PENDING |
| D-08B-03 | Booking corrections | No ordinary delete/cancel/reopen; correction is a separate audited manager command with reason and immutable original deal identity | PENDING |
| D-08B-04 | Booking agent | Snapshot current lead responsible agent at command time; reject mismatch; no arbitrary agent selection | Existing domain invariant; confirm as release rule |
| D-08B-05 | Property availability | KEY OS stores canonical property reference and last-known context only; availability is externally confirmed and never reserved or changed by KEY OS | ALIGNED WITH EXISTING CONTRACT |
| D-08B-06 | Showing freshness | Warn when property availability is stale/unknown; allow scheduling only under explicit owner policy; never imply the unit is reserved | PENDING |
| D-08B-07 | Finance visibility | Manager with `finance.read` may view permitted finance read models; agent receives no deal-finance access in first slice | Existing source policy baseline; acceptance pending |
| D-08B-08 | Finance write authority | Separate named actions for basis, evidence, expense, movement and reconciliation; no blanket `finance.write` | PENDING |
| D-08B-09 | Cash movement | KEY OS records/imports/reconciles evidence; bank executes transfers, receipts and payouts | ALIGNED WITH EXISTING CONTRACT |
| D-08B-10 | Expense and payout correction | Append-only reversal/correction with reason and evidence; never silently overwrite historical financial facts | PENDING |
| D-08B-11 | Temporary lead intake | Permit manager-entered manual leads as the first-slice intake only if owner accepts provider integration deferral | PENDING |
| D-08B-12 | External provider | No Tilda/Yandex/VK/Telegram adapter until a named provider, account owner and official integration contract are supplied | OWNER INPUT REQUIRED |

### 35.2 Booking permission contract

Proposed command identity:
- Domain command: record an already developer-confirmed booking.
- Proposed named action: `deal.booking.record_confirmed` (must be approved before use).
- Role: manager only in first slice.
- Trusted actor: Event Core principal; never accepted from request body.
- Resource: canonical lead ID; deal ID generated by server and immutable.
- Booking agent: must equal the lead's current responsible agent at transaction time.
- Contact: derived from canonical lead, not client-supplied.
- Idempotency: stable key; exact retry returns the original deal; changed payload with reused key conflicts.
- Evidence: confirmation reference and/or attachment with uploader, timestamp and verification status. Evidence must not be inferred from free-text project/property labels.
- Audit: actor, command, lead, resulting deal, booking-agent snapshot, confirmation reference/evidence reference and timestamp.

The current source UI payload contains `idempotencyKey`, `bookingAgentId`, `bookedAt`, `projectRef`, `propertyRef`, `projectId`, `propertyId`. It does **not** contain a dedicated developer confirmation reference or evidence ID. This is a genuine contract decision and potential implementation gap, not something the BFF should guess.

### 35.3 Showing and property freshness policy

Recommended minimum:
1. Property identity comes from the canonical catalogue when available.
2. A showing may reference a property only if the property record is visible and valid under current policy.
3. Availability is an external fact with a freshness timestamp/source; absence of a recent check means **unknown**, not available.
4. A stale/unknown availability state is visibly disclosed to the agent and manager.
5. The showing command does not lock inventory, change developer status, or guarantee that the property remains bookable.
6. If the owner chooses to block scheduling on stale/unknown availability, the UI must require a fresh external confirmation first; if the owner chooses warning-only, the warning must remain visible through booking preparation.
7. Feedback is tied to the showing/property pair and does not itself imply availability or booking.

Owner must choose **block** or **warn-only** for stale/unknown availability. No default is silently activated.

### 35.4 Finance authority and evidence matrix

| Operation | Proposed authority | Required evidence / invariant |
|---|---|---|
| Read finance overview/deal history | Manager with `finance.read` | Row and field policy; no agent access in first slice |
| Record commission basis | Explicit `finance.commission_basis.record` | Deal, rate/amount, currency, basis period and source |
| Add/revoke commission evidence | Separate add/revoke actions | Attachment/reference, uploader, verification/revocation reason |
| Record expense | Explicit `finance.expense.record` | Amount, currency, category, beneficiary/vendor, source document |
| Record actual movement | Explicit `finance.movement.record` | Bank statement/transaction reference, account, date, amount and currency |
| Reconcile movement | Explicit `finance.movement.reconcile` | Matched source row, reconciliation actor/time, mismatch reason |
| Allocate compensation | Explicit allocation action | Approved calculation basis, recipient and period |
| Record payout | Explicit payout-evidence action | Bank execution reference; KEY OS does not execute transfer |
| Correct/reverse | Separate correction/reversal action | Original fact reference, reason, actor, timestamp; append-only history |

The action identifiers above are proposed contract names, not claims about current policy entries. Every write must be independently authorized at Event Core and checked at repository/resource scope. The UI must not infer authority from role labels.

### 35.5 Owner decisions required before first source edit

The first code tranche remains blocked until these are answered:
- **Booking action:** approve/reject the proposed `deal.booking.record_confirmed` identifier and manager-only scope.
- **Booking evidence:** choose reference-only, attachment-only, or either; define what constitutes developer confirmation and who can correct it.
- **Showing freshness:** choose block or warn-only when availability is stale/unknown.
- **Finance writes:** approve the per-operation authority matrix and identify who may verify/revoke evidence and reconcile cash movements.
- **Correction model:** approve append-only reversal/correction with reason for booking and financial facts.
- **Lead intake:** approve manager manual entry as temporary first-release intake, or require a named provider before the first release.

No decision should be inferred from a UI control, existing route, current role check, or earlier assistant recommendation.

### 35.6 Release sequence after decisions

1. Record approved decisions in the decision register with approver and date.
2. Update the action policy registry and Event Core route checks for only the approved commands.
3. Add the exact booking BFF route; preserve narrow path/method/query allowlist.
4. Extend booking evidence request/response only as approved; preserve idempotency and immutable deal identity.
5. Implement the selected showing freshness behavior without inventory mutation.
6. Verify finance action scopes and append-only correction paths.
7. Run WP-07F only in an explicitly authorized disposable environment.
8. Keep production deployment as a separate approval gate.

### 35.7 Exit status

**WP-08B:** decision package authored; owner approval not received. No permission is granted by this document.

**Implementation:** blocked pending owner decisions and explicit source-edit gate release.

**Boundary:** documentation-only. No action policy, role grant, route, UI gate, source, schema, finance authority, environment configuration or migration changed. No tests, CI, runtime, browser, database, provider calls or deployment were performed.


## 36. WP-08C — First-Release Implementation Specification

**Status:** source-grounded implementation specification; no source edits authorized or performed. This section distinguishes current candidate-source behavior from required changes and proposed contracts. Owner decisions in §35 remain pending.

### 36.1 Source baseline and scope

The inspected source lives under:

`candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/`

This is the candidate integration tree, not evidence that production is deployed or that every route is active in a configured environment.

Confirmed touchpoints:
- `apps/local-admin/src/event-core-auth-proxy.mjs` — exact BFF route/method/query allowlist.
- `apps/local-admin/public/app.js` — manager booking form, submit workflow and `CRM_UNAPPROVED_WRITE_GATES`.
- `apps/event-core/server/src/crm-http.mjs` — authenticated CRM HTTP routes, mutation protection and named-action helper.
- `apps/event-core/server/src/authz.mjs` plus the host auth runtime — action policy registry/evaluation.
- `apps/event-core/server/src/first-slice-crm-runtime.mjs` — repository composition and domain policy injection.
- `apps/event-core/server/src/deal-repository.mjs` — transactional canonical deal creation, lead lock, booking-agent invariant and idempotency.
- `apps/event-core/server/src/finance-read-model.mjs` and finance repositories — read-only deal finance plus separately authorized finance facts.

The first release is not a rewrite. Preserve existing lead/task/deal lifecycles, existing finance read models, attachment infrastructure, audit/outbox, and projection loaders. Do not introduce a second event engine, second ledger, new task engine, or inventory reservation subsystem.

### 36.2 Booking route — current contract versus target

**Existing browser intent**
- Manager-only booking form is rendered in the Deals workspace.
- Form submits same-origin `POST /api/crm/leads/:leadId/deals`.
- Current payload includes `idempotencyKey`, `bookingAgentId`, `bookedAt`, optional `projectRef`, `propertyRef`, `projectId`, `propertyId`.
- The UI clears the picker and refreshes the deal list only after success.
- `CRM_UNAPPROVED_WRITE_GATES` disables `[data-record-create-deal]` pending named-action and route acceptance.

**Current Event Core behavior**
- Route validates lead UUID, manager role, empty query, mutation protection and a strict body allowlist.
- Trusted `actorId` is derived from `principal.userId`.
- Response is `{ item: result }`; new booking returns 201, exact duplicate returns 200.
- Runtime-injected repository checks booking agent against the lead's current responsible agent; repository locks the lead and enforces idempotency.
- Critical gap: this booking branch does not currently call the local `authorizeNamedAction` helper before `createDeal`.
- Critical BFF gap: `CRM_ROUTES` has no exact `POST /api/crm/leads/{UUID}/deals` entry. Do not add a broad lead namespace or wildcard write permission.

**Target BFF rule (after owner approval)**
- Exact path: `^/api/crm/leads/{UUID}/deals$` using the existing UUID pattern.
- Method: `POST` only for this write route.
- Query allowlist: empty.
- No sibling path or other method is implicitly enabled.
- Preserve the existing request body and CSRF/origin protection.

**Target Event Core order**
1. Resolve trusted principal.
2. Match exact lead/deals route and validate UUID.
3. Require manager role as the first-release business boundary.
4. Require configured `verifyMutationRequest` and successful mutation verification.
5. Validate strict request body and reject unknown keys.
6. Call `authorizeNamedAction(<owner-approved-action>, {resourceType:'lead', resourceId:leadId})`; deny if missing, false, or unavailable.
7. Invoke the existing `dealCommandRepository.createDeal` with trusted actor ID and validated command.
8. Return existing response shape and status semantics.
9. Refresh dependent projections after the committed write; a read refresh failure must never replay the write.

The action identifier `deal.booking.record_confirmed` is only a proposal from §35. It must not be added to the registry or used in route code until explicitly approved.

### 36.3 Booking request and response contract

**Current request schema**
```json
{
  "idempotencyKey": "opaque-client-generated-key",
  "bookingAgentId": "UUID",
  "bookedAt": "ISO-8601 timestamp",
  "projectRef": "optional legacy text",
  "propertyRef": "optional legacy text",
  "projectId": "optional canonical project UUID",
  "propertyId": "optional canonical property UUID"
}
```

Rules:
- `leadId` comes from the route.
- `actorId`, actor role and audit actor come from the trusted server principal, never the body.
- Contact identity comes from the locked canonical lead, never the browser.
- `bookingAgentId` is an asserted snapshot; repository must continue to verify it equals the lead's responsible agent at transaction time.
- Unknown fields are rejected; do not accept caller-supplied contact, deal ID, actor ID, status, inventory state or commission facts.
- Identical idempotency retry returns the original deal; same key with changed payload conflicts.
- New deal identity is immutable and unique per confirmed booking.

**Evidence extension — unresolved contract**
The current request does not contain a dedicated developer confirmation reference or evidence attachment ID. After owner choice, add exactly the approved evidence representation, for example a bounded `developerConfirmationReference` string and/or an existing attachment reference. Do not finalize a field name, require a new table, or accept arbitrary external URLs until the evidence policy is approved. Evidence metadata must preserve source, recorded-by actor and timestamp; verification/revocation is a distinct audited action.

**Response contract**
- New: HTTP 201, `{ "item": { ...canonical deal fields..., "duplicate": false } }`.
- Exact duplicate: HTTP 200, same canonical deal identity, `duplicate: true`.
- Invalid UUID/body/query: 400.
- Unauthenticated/unauthorized/missing named action/mutation protection failure: 401/403 as applicable.
- Missing runtime repository: 404.
- Reused idempotency key with changed payload: conflict response from existing domain error mapping.
- Do not leak internal stack traces, SQL, auth policy internals or evidence storage paths.

### 36.4 File-level change plan

| File | Required change after approval | Explicit non-change |
|---|---|---|
| `apps/local-admin/src/event-core-auth-proxy.mjs` | Add one exact UUID-constrained POST route with empty query allowlist | No broad lead write namespace |
| `apps/event-core/server/src/crm-http.mjs` | Add approved named-action check to existing booking branch; preserve manager, CSRF, body allowlist and response | No second booking handler |
| `apps/event-core/server/src/authz.mjs` / host policy source | Register only the exact owner-approved action and manager grant | Do not activate proposed ID before approval |
| `apps/local-admin/public/app.js` | Add approved confirmation evidence input; retain idempotency; unlock booking form only after route/auth/acceptance gates pass; refresh dependent views | Do not remove gate early or infer developer confirmation from a selected property |
| `apps/event-core/server/src/first-slice-crm-runtime.mjs` | Reuse existing repository and inject only approved policy/evidence dependencies | No new runtime composition layer |
| `apps/event-core/server/src/deal-repository.mjs` | Reuse existing transaction, lock, booking-agent and idempotency invariants; extend only if approved evidence persistence requires it | No inventory reservation or status mutation |
| Finance read/write modules | Reuse existing read model and named finance operations; close only proven authorization/acceptance gaps | No bank payment processor, no duplicate ledger |

### 36.5 Showing and catalogue contract

No showing freshness behavior is to be implemented until the owner selects **block** or **warn-only** for stale/unknown availability.

Whichever option is selected:
- unknown availability is not treated as available;
- a freshness timestamp and source must be visible where the catalogue provides them;
- a showing is an appointment/evidence record, not a reservation;
- booking requires fresh external developer confirmation;
- KEY OS must not mutate developer inventory, reserve a unit, or promise that it remains available.

The implementation should reuse the existing catalogue and showing-feedback routes/repositories. No new inventory state machine is permitted in this tranche.

### 36.6 Finance contract and source alignment

The inspected first-slice runtime already injects explicit finance callbacks for:
- `finance.read` (overview and deal finance read model);
- `finance.commission_basis.record`;
- `finance.expense.record`;
- `finance.movement.record`;
- `finance.movement.reconcile`;
- `finance.agent_compensation.configure`;
- `finance.agent_compensation.pay`;
- `finance.agent_compensation.refund`;
- commission evidence revocation.

This is source-level authorization wiring, not proof that every role grant is approved, every UI write path is safe, or reconciliation acceptance has passed. Keep the manager role boundary and per-operation action checks. Do not replace them with a generic `finance.write`.

For the first release:
- finance reads remain read-model operations;
- basis, evidence, expense, movement, reconciliation and payout evidence remain distinct facts;
- bank statement imports and bank-executed transfers remain external/bank-owned;
- a KEY OS movement record is not a payment instruction;
- corrections/reversals must preserve the original fact and audit reason;
- agent finance visibility remains denied until separately approved and tested.

### 36.7 Database and migration plan

No schema change is justified merely to add the booking BFF route and named-action enforcement. First reuse the existing deal, audit, idempotency and attachment records.

If approved booking evidence cannot be represented by existing attachment/evidence records, prepare a separate migration proposal with:
- exact table/column/index and ownership;
- immutable reference semantics and uniqueness constraints;
- retention and access policy;
- transaction boundary with deal creation;
- backfill/default behavior for historical deals;
- rollback and forward-repair procedure.

No migration is authorized or executed in WP-08C. Do not add schema speculatively.

### 36.8 Acceptance test matrix — planned, not run

| Area | Positive assertion | Negative/recovery assertion |
|---|---|---|
| BFF | Exact UUID POST reaches Event Core in proxy mode | Wrong method, extra query, malformed UUID and neighboring paths rejected |
| Authentication | Active manager with approved action may proceed | Anonymous, inactive, agent, missing action and policy service failure denied |
| Mutation integrity | Valid same-origin/CSRF mutation accepted | Missing/invalid origin or CSRF rejected |
| Payload | Strict approved evidence/body shape accepted | Unknown fields, client actor/contact/deal IDs and invalid timestamps rejected |
| Domain invariant | Booking agent equals current responsible agent | Stale or unrelated booking agent rejected |
| Identity | Contact derived from canonical lead; new immutable deal ID | Caller cannot substitute contact or deal identity |
| Idempotency | Exact retry returns same deal ID | Same key with changed payload conflicts; no duplicate audit/deal |
| Evidence | Required developer confirmation evidence linked and auditable | Missing, unverifiable or revoked evidence cannot satisfy confirmation |
| Inventory | Canonical property reference retained | No reserve/release/status/history mutation in developer inventory |
| Finance | Manager read model and individually authorized facts reconcile | Agent or unauthorized action denied; payout is not executed by KEY OS |
| Projections | Deal list, calendar, sales analytics and KPI refresh per dependency registry | Read refresh failure does not replay the committed command |
| Runtime | Acceptance runs against isolated configured Event Core/PostgreSQL composition | Local JSON/demo mode is not counted as canonical acceptance |

WP-07F remains the integrated acceptance baseline. These assertions extend it for the first implementation tranche; they are test specifications, not test results.

### 36.9 Execution order and stop conditions

1. Obtain owner approvals for §35 booking action, evidence, showing freshness, finance authority and correction model.
2. Explicitly authorize source editing for the first tranche.
3. Implement exact BFF route and Event Core named-action check.
4. Implement approved evidence field/storage using existing infrastructure where possible.
5. Preserve UI gate until route, auth, domain and projection acceptance pass.
6. Implement only the owner-selected showing freshness behavior.
7. Run tests only after explicit test-environment authorization; use disposable isolated configuration and database.
8. Reconcile finance evidence and bank statement facts; keep all real transfers external.
9. Release only after WP-07F and release gates are explicitly approved.

Stop immediately if implementation requires a new deal lifecycle, second event bus, inventory mutation, generic finance permission, unapproved provider adapter, or production database access.

### 36.10 Exit status

**WP-08C:** source-grounded technical specification prepared. Booking BFF route is absent; Event Core booking branch lacks named-action enforcement; UI form exists but remains gated; finance already has per-operation runtime authorization wiring that still requires acceptance.

**Owner decisions:** pending. **Source-edit gate:** closed. **Tests/CI/runtime/browser/PostgreSQL/migrations/deploy:** not run. **Production readiness:** not established.

**Boundary:** documentation-only; no candidate source, schema, action registry, route, UI gate, database or environment changed.


## 37. WP-08D — First-Release Operational Readiness Blueprint

**Status:** operational blueprint prepared; not a release approval. Owner decisions in §35 and source-edit gate in §36 remain pending. No runtime, deployment or production readiness is asserted.

### 37.1 Release objective and product boundary

The first internal release must support one coherent operating loop:

**Lead intake → lead ownership → contact and follow-up → task/calendar/showing → externally confirmed booking → canonical deal → read-only deal finance evidence → manager oversight.**

The release is a working internal agency operating system, not:
- a banking/payment system;
- a developer inventory or apartment-reservation system;
- a generic workflow builder or universal state machine;
- a multi-agency SaaS platform;
- a replacement for the external provider, bank, developer CRM or accounting source of truth.

The system of record for each fact must remain explicit. KEY OS owns internal CRM facts and audit history. Developers own their inventory and booking confirmation. Banks own executed money movement. External lead providers own their delivery records until accepted into canonical CRM.

### 37.2 First-release capability tiers

| Capability | First-release disposition | Release condition |
|---|---|---|
| Manager lead intake and ownership | IN SCOPE | Canonical Event Core path, authorization and duplicate handling accepted |
| Agent lead work and follow-up | IN SCOPE | Per-object scope and PII field policy pass |
| Tasks and manager oversight | IN SCOPE | Individual task data hidden from aggregate manager overview where policy requires |
| Calendar and showing workflow | IN SCOPE, constrained | Showing lifecycle and stale-availability policy approved |
| Booking-to-deal creation | IN SCOPE, gated | BFF route, named action, evidence and idempotency acceptance pass |
| Deal finance drill-down | IN SCOPE, manager read-only | Deal-level scope and reconciliation evidence accepted |
| Finance write operations | LIMITED | Only individually approved actions and roles; bank remains executor |
| Buyer Matching writes | DEFERRED | BFF route parity and owner scope decision first |
| External form/provider adapters | DEFERRED | Named provider, account owner and official integration contract |
| Developer inventory synchronization/reservation | OUT OF SCOPE | Never implemented as KEY OS reservation authority in this release |
| Agent deal-finance access | OUT OF SCOPE | Requires separate explicit owner approval and tests |
| Multi-agency tenancy, public self-service, payment execution | OUT OF SCOPE | Separate product and security design |

A capability being present in a UI or source tree does not mean it is enabled for release.

### 37.3 Runtime topology — canonical acceptance path

Two Local Admin modes must remain clearly distinguished:

1. **Local/demo mode:** no paired `KEY_EVENT_CORE_URL` and `KEY_EVENT_CORE_ORIGIN`; Local JSON repository and local service provide synthetic/local behavior.
2. **Event Core proxy mode:** both variables are configured; Local Admin proxies protected application API calls to Event Core.

Only the second path can be the canonical acceptance target for the first release. The exact deployed topology must include:
- Local Admin/BFF configured for the intended Event Core origin;
- Event Core protected auth and CRM handlers actually mounted;
- complete employee-auth configuration;
- isolated PostgreSQL database with reviewed migrations;
- attachment storage and scanning configuration if evidence attachments are enabled;
- secrets supplied through deployment configuration, never committed to the repository;
- explicit health/readiness checks that distinguish process liveness from database/auth/storage readiness.

A successful Local JSON demo is useful for UI exploration but is not evidence that the canonical protected application path works.

### 37.4 Environment separation

Maintain at least three logically separate environments:

| Environment | Purpose | Data policy |
|---|---|---|
| Local development | UI and isolated code work | Synthetic data only |
| Disposable acceptance/staging | End-to-end auth, DB, attachment, integration and recovery acceptance | Synthetic or explicitly sanitized data; isolated credentials |
| Production | Real agency operations after release approval | Least privilege, backups, audit retention and monitored access |

No production credentials, customer exports, bank statements or real identity documents may be copied into local development or disposable acceptance without an explicit approved data-handling procedure.

### 37.5 First-day data and master-data checklist

Before the first real operational day, an authorized owner must confirm:
- employee identities, active/inactive state and role assignments;
- manager-to-agent responsibility relationships;
- canonical lead/contact deduplication rules;
- lead source taxonomy and manual intake conventions;
- project/property catalogue ownership and freshness semantics;
- task types, due-date rules, working-hours calendar and escalation policy;
- showing feedback vocabulary and required fields;
- commission basis definitions and currency conventions;
- expense categories and evidence requirements;
- bank account identifiers as references only, never credentials;
- audit retention, attachment retention and access policy.

Do not seed production with guessed staff, sample commissions, fabricated property availability, or demo customer data. Initial imports need a source file, owner, mapping, duplicate policy, row counts, exception report and explicit sign-off.

### 37.6 Data migration and cutover

No bulk import or cutover is approved by this blueprint. If existing Local JSON or other records must be migrated:
1. Inventory source datasets, ownership, schema/version and data quality.
2. Map each source entity to one canonical target; do not create parallel CRM/deal/finance records.
3. Define stable external IDs and deterministic deduplication keys.
4. Define conflict precedence and exception handling before import.
5. Produce dry-run counts: read, create, update, skip, conflict, invalid.
6. Preserve original source references and import batch identity for traceability.
7. Reconcile totals and sampled records with a named business owner.
8. Freeze or journal source writes during final cutover; define delta capture if needed.
9. Take a verified pre-cutover backup and test restore in the isolated environment.
10. Switch the canonical application path only after sign-off; retain a documented rollback route.

Do not dual-write independently to Local JSON and Event Core as a permanent synchronization strategy. If a temporary transition is unavoidable, it requires one declared write authority, a bounded reconciliation period and a retirement date.

### 37.7 Security and privacy release gate

Release requires evidence for:
- authentication configuration and session lifecycle;
- server-side route/action/resource authorization;
- manager/agent per-object scope and field-level PII restrictions;
- denial of unauthorized relation traversal, filtering, sorting, grouping and exports;
- server-side replay of policy on saved views and custom metadata;
- mutation origin/CSRF checks, idempotency and optimistic concurrency;
- audit/outbox atomicity and trusted actor attribution;
- attachment access, scanning, download authorization and retention;
- secret handling and production credential isolation;
- security-negative tests for every high-risk command and read path.

UI role checks and hidden buttons are not security controls. Any unresolved P0 authorization issue blocks real customer data.

### 37.8 Observability and support minimum

Before real use, operations must be able to answer:
- Is Local Admin reaching the intended Event Core?
- Are auth, database and attachment dependencies ready?
- Which command failed, for which correlation/idempotency key and resource?
- Did the domain transaction commit, or did only a subsequent read refresh fail?
- Is an outbox item delayed or permanently failing?
- Which projections are stale and when were they last refreshed?
- Are there repeated authorization denials or suspicious access patterns?
- Is database/storage capacity or backup age outside limits?

Minimum operational artifacts:
- structured logs with correlation ID, request ID, actor ID and resource ID where safe;
- no raw credentials, session tokens, unnecessary PII or document contents in logs;
- readiness/liveness distinction;
- actionable error categories and operator runbook;
- alert ownership and escalation contact;
- backup completion and restore-test evidence;
- documented incident and data-correction procedure.

A failed projection refresh must be observable and repairable without replaying the committed domain command.

### 37.9 Release gates and sign-off evidence

| Gate | Required evidence | Blocks release when |
|---|---|---|
| G0 — Owner policy | Approved §35 decisions, approver/date recorded | Any permission, evidence or lifecycle choice remains ambiguous |
| G1 — Runtime | Canonical proxy path, protected handlers mounted, auth/DB/storage ready | Acceptance is only Local JSON/demo |
| G2 — Data | Reviewed schema/migrations, seed/import reconciliation, backup and restore evidence | Unknown data ownership, unreviewed migration or untested restore |
| G3 — Security | WP-07F negative tests and route/resource/field policy evidence | Any P0 authorization or PII leak |
| G4 — Core journey | Lead-to-showing-to-booking-to-deal accepted, idempotency/concurrency pass | Booking BFF/action/evidence gap remains |
| G5 — Finance | Deal finance drill-down and permitted finance facts reconcile to source evidence | Expected/actual facts conflated or bank execution implied by KEY OS |
| G6 — Operations | Logs, readiness, alerts, support and recovery runbooks verified | No owner for incidents or data repair |
| G7 — Pilot | Named pilot users, limited scope, rollback owner and exit criteria | Unbounded rollout or no rollback decision |

All gates require named approver, evidence location, date and explicit pass/fail. A checklist marked complete without test evidence is not a passed gate.

### 37.10 Pilot and rollback model

Recommended pilot sequence:
1. Internal staff accounts and synthetic data.
2. End-to-end acceptance in isolated staging.
3. Limited manager-only pilot with a small, approved set of real users and records.
4. Daily reconciliation of lead counts, deal creation, finance evidence and failed commands.
5. Expand only after an agreed observation window with no unresolved critical defects.

Rollback must distinguish:
- **application rollback:** restore prior compatible application version/configuration;
- **data repair:** append audited corrections or restore from a verified backup under an approved procedure;
- **command recovery:** inspect idempotency/audit/outbox state before any retry;
- **external systems:** do not attempt to reverse developer inventory or bank transactions from KEY OS.

Never treat a database restore as a routine undo for committed business actions. Prefer audited compensating records where the domain contract requires history preservation. Define the point after which rollback becomes forward-fix only.

### 37.11 Release dashboard — minimum management view

The first release dashboard should show only metrics with defined sources and owners:
- new leads by source and period;
- unassigned/overdue leads with working-hours-aware aging;
- follow-up task completion and overdue workload;
- showings scheduled/completed and feedback captured;
- confirmed bookings and canonical deals created;
- conversion by cohort with explicit numerator/denominator and date window;
- expected commission versus evidence-backed accrued/received amounts;
- expenses and bank-evidenced movements, separately classified;
- stale projections, failed commands and outbox backlog.

Do not show invented conversion rates, inferred availability, or a single blended "revenue" number combining expected commission, accrual, bank receipt and payout.

### 37.12 Exit status and next execution package

**WP-08D:** operational blueprint documented. It defines release scope, canonical runtime, environment separation, data/cutover controls, security, observability, gates and pilot/rollback. It does not establish that any gate has passed.

**Still blocking:** owner decisions (§35), source-edit authorization (§36), canonical runtime proof, isolated acceptance environment and WP-07F execution.

**Next package WP-08E:** a concise release evidence register and acceptance workbook: every gate mapped to exact test/evidence, owner, execution environment, result and defect reference. This should be prepared before source changes so implementation and acceptance remain traceable.

**Boundary:** documentation-only. No source, schema, action policy, route, UI gate, database, credentials, environment, migration, import, test, CI, deployment or production data changed or accessed.


## 38. WP-08E — Release Evidence Register and Acceptance Workbook

**Status:** evidence register and acceptance specifications prepared; all execution results remain **NOT RUN**. This section does not approve release, grant permissions, authorize source edits, or claim that any test has passed.

### 38.1 Evidence rules and status vocabulary

Every release assertion must have a stable evidence ID and an attributable artifact. The following statuses are the only permitted values:

- `NOT RUN` — test/evidence has not been produced.
- `BLOCKED` — cannot run because a prerequisite, owner decision, environment or implementation is missing.
- `PASS` — expected result observed and evidence reviewed by the designated approver.
- `FAIL` — expected result not observed; defect must be recorded.
- `WAIVED` — explicitly accepted residual risk, with named approver, rationale, scope, expiry and compensating control. P0 security/privacy and data-integrity failures are not waivable for real-data release.

A test run is not a pass merely because a command exited zero. The artifact must show environment identity, build/commit, test case, timestamp, actor/runner, inputs or fixture ID, actual result, expected result and reviewer. Redact secrets and unnecessary personal data.

### 38.2 Evidence record schema

Each executed case must produce a record with these fields:

| Field | Requirement |
|---|---|
| Evidence ID | Stable ID from this register |
| Gate | G0–G7 |
| Requirement / assertion | Exact behavior being verified |
| Source/build | Repository, branch, commit SHA and build identifier |
| Environment | Local, disposable acceptance/staging or production; production only where separately approved |
| Data fixture | Synthetic fixture ID or approved sanitized dataset reference |
| Preconditions | Required owner decision, configuration and seeded state |
| Execution | Test command or documented manual procedure and runner |
| Expected result | Deterministic acceptance criterion |
| Actual result | Observed outcome, not paraphrased expectation |
| Status | NOT RUN / BLOCKED / PASS / FAIL / WAIVED |
| Artifact | CI run, test report, redacted request/response, audit trace, screenshot or reconciliation report |
| Defect | Issue/PR reference for every FAIL |
| Reviewer | Named technical/business approver and review date |
| Notes | Limits, deviations, waiver expiry or follow-up |

Evidence must be immutable or versioned. Re-running a test creates a new run record; it must not overwrite a prior failure.

### 38.3 Gate register — current state

| Gate | Evidence group | Required approver role | Execution environment | Current status |
|---|---|---|---|---|
| G0 Owner policy | EV-G0-01..06 | Product/business owner | Document review | BLOCKED — decisions pending |
| G1 Runtime | EV-G1-01..07 | Technical owner / operations | Disposable acceptance | BLOCKED — canonical runtime not proven |
| G2 Data | EV-G2-01..08 | Data owner / technical owner | Disposable acceptance | BLOCKED — schema/import/restore evidence absent |
| G3 Security | EV-G3-01..12 | Security owner / product owner | Disposable acceptance | BLOCKED — acceptance not run |
| G4 Core journey | EV-G4-01..12 | CRM process owner / QA | Disposable acceptance | BLOCKED — booking route/action gap and policy decisions |
| G5 Finance | EV-G5-01..10 | Finance owner / technical owner | Disposable acceptance | BLOCKED — reconciliation acceptance absent |
| G6 Operations | EV-G6-01..08 | Operations owner | Disposable acceptance | BLOCKED — operational controls not evidenced |
| G7 Pilot | EV-G7-01..07 | Product owner / pilot owner | Approved limited pilot | BLOCKED — prior gates not passed |

Role labels are placeholders for accountable functions, not assumed named individuals. Each must be assigned before execution. No gate may be marked PASS by the person who produced the evidence alone where independent review is required.

### 38.4 G0 — Owner policy evidence

| Evidence ID | Acceptance assertion | Required artifact |
|---|---|---|
| EV-G0-01 | Booking named action identifier and manager-only scope explicitly approved | Signed/recorded decision with exact action ID, role and approver |
| EV-G0-02 | Developer booking confirmation evidence type and verification owner defined | Decision record specifying reference/attachment rules, source and verifier |
| EV-G0-03 | Showing stale/unknown availability behavior selected | Explicit block or warn-only decision |
| EV-G0-04 | Finance per-operation read/write roles approved | Action-to-role matrix, including evidence revoke and reconciliation |
| EV-G0-05 | Append-only correction/reversal model approved | Decision covering original fact, reason, actor and audit history |
| EV-G0-06 | Manual intake or named external provider selected | Decision naming intake boundary, provider owner and official contract if applicable |

**Pass rule:** all six decisions are explicit, internally consistent, attributable to the owner and reflected in the policy register. Silence or prior assistant recommendations do not count as approval.

### 38.5 G1 — Canonical runtime evidence

| Evidence ID | Acceptance assertion | Required artifact |
|---|---|---|
| EV-G1-01 | Local Admin is configured in paired Event Core proxy mode | Redacted configuration manifest showing both required origin settings |
| EV-G1-02 | Proxy forwards only the intended protected API routes | Route inventory and positive/negative route tests |
| EV-G1-03 | Event Core auth and CRM handlers are actually mounted | Startup/readiness evidence from the configured acceptance instance |
| EV-G1-04 | Employee authentication configuration is complete | Redacted configuration validation; no secrets in artifact |
| EV-G1-05 | Database connection and schema readiness are verified | Health/readiness result and migration inventory |
| EV-G1-06 | Attachment storage/scanner is ready if evidence attachments are enabled | Upload, scan, quarantine and authorized retrieval test report |
| EV-G1-07 | Demo/local JSON mode is not used as canonical acceptance proof | Environment manifest and test-run metadata |

**Pass rule:** a fresh authenticated session traverses Local Admin → Event Core → isolated PostgreSQL and, where enabled, attachment storage. The evidence identifies the exact commit and environment. Process liveness alone is insufficient.

### 38.6 G2 — Data integrity and recovery evidence

| Evidence ID | Acceptance assertion | Required artifact |
|---|---|---|
| EV-G2-01 | Migration inventory is deterministic and reviewed | Ordered migration list, checksums and review sign-off |
| EV-G2-02 | Migrations apply cleanly to a fresh disposable database | Migration run log and resulting schema version |
| EV-G2-03 | Existing supported upgrade path is verified | Upgrade run log from the approved prior schema fixture |
| EV-G2-04 | Seed/import mapping is deterministic and deduplication rules hold | Dry-run report with source counts and create/update/skip/conflict/invalid totals |
| EV-G2-05 | Canonical lead/contact/deal identity is preserved | Referential-integrity report and sampled record reconciliation |
| EV-G2-06 | Audit/outbox facts are consistent with committed mutations | Transaction-level test report and audit/outbox samples |
| EV-G2-07 | Backup completes and restore succeeds in isolation | Backup identifier, restore log and integrity checks |
| EV-G2-08 | Cutover/rollback procedure is rehearsed | Timed rehearsal report, decision points and verified recovery outcome |

**Pass rule:** no unexplained count delta, orphaned canonical reference, checksum ambiguity, missing audit record or unverified backup. No production migration/import is implied by these tests.

### 38.7 G3 — Security and privacy evidence

| Evidence ID | Acceptance assertion | Required artifact |
|---|---|---|
| EV-G3-01 | Anonymous and inactive users cannot access protected CRM/finance routes | Negative API test report |
| EV-G3-02 | Agent cannot read another agent's lead/contact/task data | Cross-owner resource-scope denial report |
| EV-G3-03 | Manager aggregate overview does not leak individual task data contrary to policy | Response-field assertion report |
| EV-G3-04 | Contact PII is filtered by server-side role and field policy | Field-level positive/negative response matrix |
| EV-G3-05 | Relations cannot bypass parent-resource scope | Relation traversal and nested projection denial report |
| EV-G3-06 | Filters/sorts/groups/exports cannot reveal unauthorized fields or rows | Query-shape and export negative tests |
| EV-G3-07 | Saved views/custom metadata re-evaluate current policy at read time | Policy-change replay test |
| EV-G3-08 | UI capability hiding is not relied on as authorization | Direct API invocation with hidden/disabled UI action |
| EV-G3-09 | Named action is required for every protected write | Missing-action and wrong-action denial tests |
| EV-G3-10 | Mutation origin/CSRF and idempotency protections work | Invalid/missing token, origin and retry test report |
| EV-G3-11 | Attachments enforce authorization, scanning and retention | Cross-user download, malicious fixture quarantine and retention tests |
| EV-G3-12 | Logs and errors do not disclose secrets or unnecessary PII | Redacted log/error review and automated secret scan artifact |

**Pass rule:** every P0 security/privacy assertion passes. A UI-only restriction, unverified policy callback or local role label cannot satisfy this gate.

### 38.8 G4 — CRM core journey evidence

| Evidence ID | Acceptance assertion | Required artifact |
|---|---|---|
| EV-G4-01 | Lead intake creates one canonical lead and preserves provider/manual source provenance | Intake API and canonical record trace |
| EV-G4-02 | Duplicate intake follows deterministic deduplication policy | Duplicate/replay report with no unintended second lead |
| EV-G4-03 | Assignment updates responsible agent and dependent KPI/task projections | Command response and projection comparison |
| EV-G4-04 | Task lifecycle rejects invalid terminal-state transitions | State-transition test matrix |
| EV-G4-05 | Calendar/showing commands preserve distinct appointment and feedback facts | Command and read-model assertions |
| EV-G4-06 | Stale/unknown property availability follows the owner-selected policy | Positive/negative freshness test report |
| EV-G4-07 | Booking POST traverses the exact BFF allowlist route | Proxy request/response trace and neighboring-route denials |
| EV-G4-08 | Booking Event Core branch checks approved named action | Authorized, missing-action and wrong-action tests |
| EV-G4-09 | Booking evidence is required and auditable under approved policy | Evidence link, actor, timestamp and verification test |
| EV-G4-10 | Deal contact and booking-agent snapshot derive from canonical lead invariants | Domain repository test report |
| EV-G4-11 | Idempotent retry returns same deal; changed payload conflicts | Repeated command report and database uniqueness evidence |
| EV-G4-12 | No inventory mutation occurs; dependent projections refresh without write replay | Before/after inventory comparison and projection refresh trace |

**Pass rule:** the full journey succeeds in proxy mode with synthetic fixtures and all negative cases pass. Booking remains gated until EV-G4-07 through EV-G4-12 pass.

### 38.9 G5 — Finance evidence and reconciliation

| Evidence ID | Acceptance assertion | Required artifact |
|---|---|---|
| EV-G5-01 | Deal finance drill-down is restricted to approved manager scope | Authorized and unauthorized read test |
| EV-G5-02 | Expected commission is distinct from accrued/received amounts | Read-model fixture and field-level assertion |
| EV-G5-03 | Commission basis references deal, period, amount/rate and source | Command/audit/read-back trace |
| EV-G5-04 | Evidence add/revoke retains history and reason | Evidence lifecycle audit trace |
| EV-G5-05 | Expense requires approved fields and supporting evidence | Valid/invalid expense command report |
| EV-G5-06 | Movement records require external bank/source reference | Valid/invalid movement command report |
| EV-G5-07 | Reconciliation matches or explicitly records mismatch | Reconciliation report with unmatched and matched samples |
| EV-G5-08 | Compensation/payout facts are separately classified | Calculation-to-payout evidence report |
| EV-G5-09 | No KEY OS command executes or initiates a bank transfer | Route inventory and negative integration test |
| EV-G5-10 | Unauthorized finance roles/actions and agent finance reads are denied | Role/action matrix test report |

**Pass rule:** every displayed financial figure has a defined semantic class and traceable source. Expected commission, basis, evidence, accrual, bank receipt, expense, movement and payout must not be collapsed into one ambiguous balance.

### 38.10 G6 — Operational readiness evidence

| Evidence ID | Acceptance assertion | Required artifact |
|---|---|---|
| EV-G6-01 | Logs carry safe correlation/request/resource context | Redacted structured log sample |
| EV-G6-02 | Logs/errors exclude tokens, credentials and unnecessary PII | Automated scan and manual review |
| EV-G6-03 | Readiness distinguishes app liveness from auth/DB/storage readiness | Health-check test report |
| EV-G6-04 | Failed command and failed post-commit projection refresh are distinguishable | Fault-injection trace; no command replay |
| EV-G6-05 | Outbox backlog/failure and stale projections are observable | Alert/dashboard demonstration |
| EV-G6-06 | Backup age, capacity and dependency failures have alert ownership | Alert routing and runbook test |
| EV-G6-07 | Support can diagnose and correct a seeded failure using runbooks | Tabletop or controlled recovery exercise |
| EV-G6-08 | Incident, access revocation and data-correction ownership is assigned | Approved operations roster and escalation procedure |

**Pass rule:** an operator who did not implement the feature can identify the failure, determine whether the write committed, and follow the documented recovery path without unsafe replay.

### 38.11 G7 — Pilot authorization evidence

| Evidence ID | Acceptance assertion | Required artifact |
|---|---|---|
| EV-G7-01 | All prior mandatory gates have approved PASS evidence | Gate summary signed by approvers |
| EV-G7-02 | Pilot scope, users, roles and data boundary are explicit | Approved pilot charter |
| EV-G7-03 | Pilot data is limited to authorized records and users | Access review and data-scope report |
| EV-G7-04 | Rollback owner, triggers and forward-fix boundary are defined | Approved rollback decision record |
| EV-G7-05 | Daily reconciliation owner and observation window are assigned | Pilot operating schedule |
| EV-G7-06 | Critical incident response and escalation are rehearsed | Tabletop report and contact path |
| EV-G7-07 | Expansion/stop criteria are measurable and approved | Pilot exit decision matrix |

**Pass rule:** pilot is explicitly authorized by the product owner after technical, security, data, finance and operations sign-offs. Passing staging tests alone does not authorize production use.

### 38.12 Defect severity and release blocking

| Severity | Definition | Release handling |
|---|---|---|
| P0 Critical | Unauthorized data access, PII exposure, money/data integrity corruption, duplicate deal/movement, untrusted actor, unsafe inventory mutation | Immediate release block; no waiver for real-data release |
| P1 High | Core journey broken, idempotency/concurrency failure, missing audit/outbox, unrecoverable projection or attachment failure | Release block until fixed and retested |
| P2 Medium | Non-critical workflow defect with safe documented workaround | Owner decision; waiver must be scoped and time-limited |
| P3 Low | Cosmetic/usability issue with no material workflow/security impact | May be deferred with owner and target date |

Every FAIL must link to a defect with reproduction steps, expected/actual behavior, affected build/environment, severity, owner, fix commit and retest evidence. Closing a defect does not automatically change the evidence status; the case must be rerun.

### 38.13 Workbook execution order and dependencies

1. Complete EV-G0 owner decisions first.
2. Establish isolated canonical proxy-mode environment for EV-G1.
3. Review schema/migration/import plan before EV-G2 execution.
4. Run EV-G3 security negatives before any real customer data.
5. Execute EV-G4 CRM journey with synthetic records.
6. Reconcile EV-G5 finance facts against synthetic bank-statement fixtures.
7. Run EV-G6 operational fault/recovery exercises.
8. Authorize EV-G7 pilot only after all mandatory gates have independent PASS review.

Where an implementation prerequisite is absent, mark the case BLOCKED and reference the exact blocker. Do not mark it FAIL merely because it was not yet implemented; do not mark it PASS based on static source inspection alone.

### 38.14 Initial register snapshot

At authoring time:
- All EV-G0..EV-G7 cases: **NOT RUN**.
- Gate roll-up: G0–G7 **BLOCKED** pending decisions, runtime, implementation and/or evidence.
- No named individual owners assigned.
- No acceptance environment identified or verified.
- No test artifact, CI run, database result, migration result, restore result or pilot authorization exists in this work package.

This snapshot is a documentation baseline, not a claim about external environments.

### 38.15 Exit status

**WP-08E:** release evidence register prepared with 70 evidence cases across eight gates, standardized evidence schema, status vocabulary, defect severity and execution dependencies.

**Next step:** WP-08F — convert the evidence register into a dependency-aware implementation and verification backlog, preserving evidence IDs through source changes and acceptance. Do not execute tests or change source until the owner decisions and explicit gates are released.

**Boundary:** documentation-only. No source, schema, action policy, route, UI gate, database, credentials, environment, migration, import, test, CI, deployment or production data changed or accessed.


## 39. WP-08F — Dependency-Aware First-Release Implementation and Verification Backlog

**Status:** implementation backlog prepared from WP-08A–WP-08E and the prior static source reconciliation. All work items are PLANNED; source changes and acceptance execution are NOT AUTHORIZED. This backlog does not create owner approval or change release scope.

### 39.1 Planning conventions

Work item status:
- `PLANNED` — defined, not started.
- `BLOCKED — OWNER` — requires an explicit owner decision.
- `BLOCKED — PREREQUISITE` — depends on an earlier work item or environment.
- `READY FOR IMPLEMENTATION` — prerequisites and source-edit authorization have been explicitly released.
- `IMPLEMENTED — NOT ACCEPTED` — source change exists but linked evidence has not passed.
- `ACCEPTED` — linked EV cases passed and were independently reviewed.

Priority:
- **P0:** required to protect data, authority, integrity or the first release's core journey.
- **P1:** required for a coherent, supportable first release.
- **P2:** intentionally deferred or only required if the approved first-release scope includes it.

Work is not considered done when code compiles or a route exists. Each item must satisfy its exit criteria and linked evidence IDs. Estimates are intentionally omitted until source-edit authorization, team capacity and acceptance environment are known.

### 39.2 Dependency map

The critical path is:

`F-00 Owner decisions → F-01 Canonical runtime → F-02 Data baseline → F-03 Security policy enforcement → F-04 CRM route parity and booking authorization → F-05 Booking evidence contract → F-06 UI enablement and projection refresh → F-07 CRM end-to-end acceptance → F-08 Finance acceptance → F-09 Operations readiness → F-10 Pilot authorization`

Cross-cutting:
- F-11 acceptance harness and evidence capture supports F-02 through F-10.
- F-12 data migration/cutover is required only if an approved existing dataset must be imported.
- F-13 individually approved finance write operations are optional for a first read-only finance slice; they must not block read-only deal-finance acceptance unless owner scope requires them.
- F-14 Buyer Matching write routes and F-15 external provider adapters remain deferred unless an explicit scope decision pulls them into the first release.

No implementation item may bypass F-00 owner decisions or the explicit source-edit gate.

### 39.3 Work-item backlog

| ID | Priority | Work item and disposition | Source touchpoints / deliverable | Dependencies | EV evidence |
|---|---|---|---|---|---|
| F-00 | P0 | Close owner policy decisions. **Decision work; no code.** Approve booking action/role, confirmation evidence, correction rules, booking-agent snapshot, showing freshness behavior, finance role/action matrix, manual intake boundary and provider deferral. | §35 decision register with approver, date and exact approved values. | None | EV-G0-01..06 |
| F-01 | P0 | Establish canonical acceptance runtime. **Configuration/infrastructure work; no new application runtime.** Prove Local Admin proxy mode, mounted protected Event Core handlers, employee auth, isolated DB and optional attachment scanner. | Existing Local Admin/Event Core composition; environment manifest, redacted config validation and readiness probes. | F-00 for approved operating boundary; explicit environment authorization | EV-G1-01..07 |
| F-02 | P0 | Establish data/schema and recovery baseline. **Existing migration/data path; no speculative schema.** Inventory migrations, validate fresh/upgrade path, seed only synthetic fixtures, test backup/restore. | Existing Event Core migration runner and schema; migration inventory, fixture manifest, backup/restore evidence. | F-01 | EV-G2-01..03, EV-G2-07 |
| F-03 | P0 | Enforce resource and field authorization consistently. **Confirmed remediation work from §§14–23.** Apply parent resource scope before relation/custom-field reads; ensure lead/contact/task/interaction/deal scope; close manager PII and individual-task projection leaks; reapply policy to saved views, metadata, filters, sorts, groups and exports. | Existing Resource Authorization Layer, policy registry/adapters, query/field authorization, route and projection paths identified in §§16–23. Exact source-file mapping must be frozen from the implementation checkout before edits; do not introduce a parallel policy engine. | F-00, F-01; isolated fixture support from F-11 | EV-G3-01..08, EV-G3-12 |
| F-04 | P0 | Close exact booking BFF route gap. **Minimal source change.** Add only the UUID-constrained POST lead-deals route and empty query allowlist. | `apps/local-admin/src/event-core-auth-proxy.mjs`; exact route only, no broad lead namespace. | F-00, F-01, explicit source-edit gate | EV-G4-07 |
| F-05 | P0 | Enforce approved booking named action in Event Core. **Minimal source change.** Add the exact owner-approved action to registry and require it before repository invocation; preserve manager role, mutation integrity, strict body allowlist, trusted actor and duplicate response. | `apps/event-core/server/src/crm-http.mjs`, `apps/event-core/server/src/authz.mjs`. Proposed `deal.booking.record_confirmed` is inactive until owner approval. | F-00, F-01, F-04 | EV-G3-09..10, EV-G4-08 |
| F-06 | P0 | Finalize booking confirmation evidence contract. **Contract decision plus bounded implementation if required.** Determine whether a developer reference, attachment ID or both are mandatory; validate evidence server-side and retain verifier/source/audit linkage. Do not infer proof from free-text property/project labels. | Existing booking request/repository and supported attachment/evidence path; likely touchpoints `crm-http.mjs`, booking repository and existing evidence storage. Schema change only if an approved requirement cannot be represented. | F-00, F-01, F-05 | EV-G0-02, EV-G4-09, EV-G3-11 |
| F-07 | P0 | Preserve booking domain invariants and idempotency. **Reuse existing repository; change only for a proven defect.** Verify canonical lead contact, responsible-agent snapshot, immutable deal ID, exact retry and changed-payload conflict. | `apps/event-core/server/src/deal-repository.mjs`, existing `first-slice-crm-runtime.mjs` composition. | F-01, F-05, F-06 | EV-G4-10..11, EV-G2-05..06 |
| F-08 | P0 | Enable booking UI only after server acceptance; implement dependency-based refresh. **Existing UI gate remains closed until then.** On accepted booking, refresh deal list, combined calendar, analytics and KPI as defined in §31; do not falsely invalidate lead timeline/cash balances. Read failure must not replay the write. | `apps/local-admin/public/app.js`; reuse existing loader guards and typed projection dependency map from §§29–31. | F-04..F-07 and successful booking acceptance | EV-G4-12; EV-G6-04..05 |
| F-09 | P0 | Run integrated CRM journey and negative acceptance. **Acceptance-only after implementation.** Exercise lead intake/ownership, follow-up, task/calendar/showing, freshness policy, confirmed booking and canonical deal with synthetic data. | Existing CRM commands/read models and WP-07F journey plan; no second lifecycle or event engine. | F-01..F-08, F-11 | EV-G4-01..12 and applicable EV-G3 cases |
| F-10 | P0 | Accept manager read-only deal-finance drill-down. **Mostly existing backend; UI and acceptance completion.** Verify deal-scoped authorization and semantic separation of expected commission, basis, evidence, accrual, receipt, expense, movement and payout. | `apps/event-core/server/src/finance-read-model.mjs`, `first-slice-crm-runtime.mjs`, `crm-http.mjs`, Local Admin finance workspace and deal-page UI. Reuse existing GET route; no second ledger or payment service. | F-00, F-01, F-02, F-09 | EV-G5-01..02, EV-G5-10 |
| F-11 | P0 | Build/prepare isolated acceptance fixtures and evidence capture. **Test infrastructure, not production behavior.** Provide synthetic actors, cross-owner records, lead/deal/finance fixtures, bank-statement fixture, attachment test files and reproducible evidence metadata. | Existing test harnesses and repository conventions; fixture ownership and exact test paths to be identified before implementation. | F-00; can be prepared in parallel with F-01 after authorization | Supports EV-G1..G6; all evidence records per §38.2 |
| F-12 | P1 | Complete finance operation-by-operation acceptance only where individually approved. **Conditional scope.** Test basis, evidence add/revoke, expense, movement and reconciliation as separate commands/actions; ensure bank remains executor and corrections are append-only. | Existing finance authorization callbacks and repositories; no blanket `finance.write`. | F-00, F-01, F-02; F-10 for read context | EV-G5-03..09, EV-G3-09..10 |
| F-13 | P1 | Complete operational observability and recovery runbooks. **Reuse existing logging/health/outbox mechanisms; fill demonstrated gaps.** Distinguish committed write from failed projection refresh, monitor outbox/projection freshness, backup age, auth denials and dependency readiness. | Existing Event Core/Local Admin health, logging and outbox paths; add only missing instrumentation and runbooks. | F-01, F-02, F-08, F-11 | EV-G6-01..08 |
| F-14 | P1 | Rehearse data import/cutover if the owner chooses to migrate existing operational data. **Conditional; no import by default.** Map canonical IDs, deduplicate, dry-run, reconcile, freeze/journal source writes and rehearse rollback. | Existing import/migration facilities only after source inventory; no permanent Local JSON/Event Core dual-write. | F-00, F-01, F-02, named data owner | EV-G2-04..08 |
| F-15 | P0 | Complete final security regression and release evidence review. **Acceptance/sign-off, not a feature.** Re-run all mandatory negative tests against the exact release candidate and review evidence/defects. | EV register, CI/test artifacts, security review and defect register. | F-02..F-14 as applicable | All EV-G3; re-run failed/changed EV-G2/G4/G5 cases |
| F-16 | P0 | Authorize and operate bounded pilot. **Owner authorization.** Name pilot users, records, observation window, reconciliation owner, rollback triggers and exit/stop criteria. | Approved pilot charter, access review, support rota, rollback/runbook references. | F-00..F-15; mandatory gates PASS | EV-G7-01..07 |
| F-17 | P2 | Buyer Matching write-route parity. **Deferred.** Add only if the owner confirms the first-release journey requires these writes. | Exact routes from §34.5: buyer-matching, shortlist create and shortlist item patch; exact BFF allowlist plus named action/resource tests. | Separate scope decision, policy and source-edit approval | Extend EV-G3/G4 register before implementation |
| F-18 | P2 | External provider adapter. **Deferred.** Select provider and obtain official contract, account owner, authentication/signature, retry and delivery semantics before adapter work. | Provider-specific adapter behind provider-neutral intake contract; no guessed Tilda/Yandex/VK/Telegram integration. | F-00 provider decision and official vendor contract | Extend EV-G4 and EV-G1 evidence before implementation |

### 39.4 Source change order — smallest safe tranche

After owner decisions and explicit source-edit authorization, the first bounded code tranche should be:

1. F-04 exact BFF booking route.
2. F-05 Event Core named-action enforcement and exact approved action registry entry.
3. F-06 approved evidence contract, with schema/storage changes only if demonstrated necessary.
4. F-07 repository invariants and idempotency fixes only if tests reveal a defect.
5. F-08 UI gate and projection invalidation only after server-side route/action/evidence acceptance.

This order deliberately does not start with a UI change. The server-side command boundary must be correct before a user can invoke it.

The broader F-03 authorization remediation is a separate P0 security workstream and must be completed before any real customer data is exposed. It may proceed in parallel with isolated runtime and fixture preparation only after its exact file map and review owner are established.

### 39.5 Existing capability vs actual gap

| Area | Source-grounded position | Backlog treatment |
|---|---|---|
| Booking form and submit handler | Present; currently gated | Preserve; enable only in F-08 |
| Event Core booking command/repository | Present with validation, trusted actor, idempotency and agent invariant | Verify; minimal fix only if evidence shows defect |
| Booking BFF POST route | Missing | F-04 |
| Booking named-action check | Missing in Event Core booking branch | F-05 |
| Dedicated developer confirmation evidence in request | Not present in current payload | F-06 owner decision and contract |
| Deal finance GET/read model | Present | F-10 acceptance and UI completion |
| Finance operation authorization callbacks | Present in runtime composition; does not prove grants or accepted end-to-end behavior | F-12 conditional acceptance |
| Projection loader guards | Present in UI | Reuse in F-08; no second refresh engine |
| Unified command-to-projection invalidation | Not verified as complete | F-08 implement minimal typed dependency map from §§29–31 |
| Canonical proxy runtime | Supported by source/configuration, not proven active in acceptance | F-01 |
| Resource/field authorization | Audited gaps and inconsistencies documented in §§14–23 | F-03 |
| Provider adapter | No selected provider integration proven | F-18 deferred |
| Buyer Matching writes | BFF route parity incomplete | F-17 deferred |

### 39.6 Requirement-to-work-item traceability

| Evidence group | Primary work items |
|---|---|
| EV-G0-01..06 | F-00 |
| EV-G1-01..07 | F-01, F-11 |
| EV-G2-01..03 | F-02 |
| EV-G2-04..06 | F-02, F-07, F-14 |
| EV-G2-07..08 | F-02, F-14 |
| EV-G3-01..08 | F-03, F-11, F-15 |
| EV-G3-09..10 | F-05, F-12, F-15 |
| EV-G3-11..12 | F-03, F-06, F-13, F-15 |
| EV-G4-01..06 | F-03, F-09, F-11 |
| EV-G4-07..09 | F-04, F-05, F-06 |
| EV-G4-10..12 | F-07, F-08, F-09 |
| EV-G5-01..02 | F-10 |
| EV-G5-03..10 | F-10, F-12 |
| EV-G6-01..08 | F-08, F-11, F-13 |
| EV-G7-01..07 | F-16 |

This mapping is intentionally many-to-many: a work item may satisfy multiple assertions, and one assertion may require several work items. The EV ID remains stable when code changes or tests are rerun.

### 39.7 Definition of done for every implementation item

A work item may move to `IMPLEMENTED — NOT ACCEPTED` only when:
- its approved scope and source files are recorded;
- change is limited to the agreed responsibility;
- no second CRM, task/deal lifecycle, event bus, ledger or authorization engine is introduced;
- code review identifies security and data-integrity implications;
- unit/integration evidence is attached where authorized;
- affected EV IDs are linked to exact test cases;
- migration/configuration impact is explicitly declared, including "none";
- rollback or compensating correction path is documented.

It may move to `ACCEPTED` only after all mandatory linked EV cases pass on the exact candidate commit and independent reviewers approve the artifacts. A source change, green build or open PR is not acceptance.

### 39.8 Current backlog state and next execution boundary

At authoring time:
- F-00: **BLOCKED — OWNER**.
- F-01: **BLOCKED — PREREQUISITE / ENVIRONMENT AUTHORIZATION**.
- F-02..F-10: **BLOCKED — upstream decisions/runtime/source-edit gate**.
- F-11: **PLANNED**, can be prepared only in an authorized isolated test branch/environment.
- F-12 and F-14: **CONDITIONAL** on owner scope.
- F-13: **PLANNED**, implementation depends on runtime/observability inspection.
- F-15 and F-16: **BLOCKED** until evidence exists and prior gates pass.
- F-17 and F-18: **DEFERRED**.

No source edits, test runs, CI, runtime, browser, database, migrations, imports, credentials or deployment were performed for WP-08F.

**WP-08F exit:** the first-release implementation backlog is dependency-aware, source-grounded, explicitly separates existing capabilities from gaps and decisions, and maps the 70 EV cases to implementation/acceptance work.

**Next sensible package:** WP-08G — implementation authorization and execution packet: define the exact first source tranche, branch/commit boundary, review checklist and stop conditions, while leaving execution locked until the owner explicitly approves the named decisions and source-edit gate.

**Boundary:** documentation-only. No application source, schema, action policy, route, UI gate, database, environment, migration, import, test, CI, deployment or production data changed or accessed.


## 40. WP-08G — First Source Tranche Authorization and Execution Packet

**Status:** execution packet documented; **source-edit authorization remains CLOSED**. This section defines the exact scope, branch boundary, commit sequence, review requirements and stop conditions for a future first implementation tranche. It is not itself an authorization to edit source, create an implementation branch, run tests, or change any policy.

### 40.1 Purpose and strict scope

The first source tranche is limited to making the already-existing manager booking command reachable through the canonical protected path and enforcing the owner-approved named action at the Event Core boundary.

In scope, only after both authorization gates below are satisfied:
1. Add one exact UUID-constrained BFF route: `POST /api/crm/leads/:leadId/deals`.
2. Enforce one exact owner-approved named action in the Event Core booking branch before repository invocation.
3. Register that exact action only after the owner approves its literal identifier and role grant.
4. Add the minimum booking confirmation evidence contract only if the owner approves it and existing evidence facilities can support it.
5. Preserve existing repository/domain behavior; fix it only if a concrete acceptance failure demonstrates a defect.

Explicitly out of scope:
- opening the UI booking gate;
- broadening the CRM route namespace or adding Buyer Matching routes;
- changing lead/task/calendar/deal lifecycle;
- adding another CRM, repository, event bus, ledger or authorization engine;
- changing finance permissions or finance write behavior;
- inventory reservation/status mutation;
- provider adapters;
- schema/migrations unless a separately approved evidence requirement proves them unavoidable;
- production configuration, data, deployment or cutover.

### 40.2 Two independent authorization gates

**Gate A — Owner policy approval (G0).** Before implementation, the owner must record:
- exact named action string for developer-confirmed booking;
- exact allowed role(s), currently proposed manager-only;
- required developer confirmation evidence type and validation rule;
- booking-agent snapshot rule and correction policy;
- any required showing/property freshness behavior affecting booking eligibility.

The proposed identifier `deal.booking.record_confirmed` is a suggestion only. It must not be added to code or treated as active until explicitly approved.

**Gate B — Source-edit authorization.** Separately, an authorized project owner must explicitly approve:
- the repository and exact implementation base branch;
- the bounded file list in §40.3;
- whether evidence contract changes are included or excluded;
- permitted test commands and isolated environment;
- reviewer/approver roles;
- explicit exclusions: no main changes, no merge, no deployment, no production data, no migrations unless separately approved.

Approval of the architecture document, this package, a draft PR, or a conversational "continue" is not equivalent to this explicit source-edit gate.

### 40.3 Exact first-tranche file allowlist

| File | Allowed change | Prohibited expansion |
|---|---|---|
| `apps/local-admin/src/event-core-auth-proxy.mjs` | Add one exact POST route constrained to UUID lead ID and empty query allowlist; add focused route tests only if an existing test location is identified | No wildcard CRM route, no extra methods, no Buyer Matching routes |
| `apps/event-core/server/src/crm-http.mjs` | Invoke approved named-action authorization before the existing booking repository call; preserve trusted principal, role check, mutation integrity and response semantics | No generalized rewrite of CRM authorization or command handling |
| `apps/event-core/server/src/authz.mjs` | Register the one literal owner-approved booking action and exact role grant | No guessed identifier, blanket deal permission or broad role grants |
| Existing focused test files | Add BFF allowlist and Event Core booking authorization tests in the repository's existing test conventions | No new test framework or CI workflow without separate approval |

Conditional evidence files — not in the default allowlist:
- booking request validation and repository file only if existing command contract cannot enforce approved evidence;
- existing attachment/evidence storage code only if approved evidence must use that facility and a source-grounded gap is found;
- schema/migration files only after an explicit schema decision and separate migration authorization.

`apps/local-admin/public/app.js` is explicitly excluded from the first source tranche. The existing booking gate remains closed until server-side acceptance passes. `first-slice-crm-runtime.mjs` and `deal-repository.mjs` are read/reuse touchpoints, not planned edits.

### 40.4 Branch and PR boundary

When Gate A and Gate B are explicitly approved:
- Create a dedicated implementation branch from the then-current approved base `feature/key-os-phase2-won-milestone-ui`, after confirming its exact HEAD and clean diff.
- Suggested branch name: `feature/key-os-booking-authz-first-slice`.
- Do not branch from the documentation branch and do not retarget PR #154.
- Open a separate implementation PR targeting `feature/key-os-phase2-won-milestone-ui`; keep it Draft until required review and acceptance evidence is attached.
- Preserve PR #154 as the architecture/contract record. It remains separate from source implementation.
- Do not merge automatically. Any merge, promotion to another branch or release action requires its own explicit approval.

If the approved base branch has moved, inspect the delta and revalidate the file allowlist before writing. Do not silently rebase, cherry-pick or merge.

### 40.5 Commit sequence and change isolation

Recommended sequence:
1. **C1 — BFF route allowlist:** exact path/method/UUID/query contract and focused positive/negative route tests.
2. **C2 — Event Core action enforcement:** exact approved action check before repository invocation; missing/wrong action must fail closed.
3. **C3 — Action registry:** exact approved identifier and role grant, kept in the same reviewable change as enforcement if repository conventions require atomicity.
4. **C4 — Evidence contract (conditional):** server-side validation and audit linkage for the approved developer confirmation evidence; separate commit to expose its scope.
5. **C5 — Regression hardening:** only fixes directly required by failed acceptance cases, each linked to an EV ID and defect.

Every commit must:
- have one responsibility and a descriptive message;
- avoid unrelated formatting/refactors;
- state affected EV IDs;
- state schema/config impact explicitly, including "none";
- include focused tests when permitted;
- be reviewable independently where dependencies allow.

Do not change the UI gate in any of these commits.

### 40.6 Mandatory code-review checklist

**BFF boundary**
- [ ] Exact UUID-constrained POST route only.
- [ ] Empty query allowlist; unexpected query parameters rejected.
- [ ] Unsupported methods and neighboring paths fail closed.
- [ ] Session/principal is forwarded through the established protected proxy path.
- [ ] No user-controlled actor, role or permission is trusted.

**Event Core boundary**
- [ ] Exact approved named action is checked server-side before repository invocation.
- [ ] Missing, malformed or wrong action is denied with no mutation.
- [ ] Manager role and all other owner-approved constraints remain enforced.
- [ ] Mutation integrity/CSRF verification remains mandatory.
- [ ] Body allowlist and UUID validation remain strict.
- [ ] Actor identity comes only from trusted authenticated principal.
- [ ] Error responses do not leak PII, tokens or internal authorization details.

**Domain and integrity**
- [ ] Lead contact is canonical and cannot be substituted by request body.
- [ ] Booking agent matches the approved lead-responsible snapshot rule.
- [ ] Deal ID is generated by server and immutable.
- [ ] Exact idempotent retry returns the original deal.
- [ ] Reused key with changed payload conflicts.
- [ ] Audit/outbox behavior remains atomic with committed mutation.
- [ ] No property inventory reservation/status mutation occurs.
- [ ] Correction behavior follows the approved append-only/audited policy.

**Change hygiene**
- [ ] Only allowlisted files changed, unless conditional evidence scope was separately approved.
- [ ] No accidental UI gate removal.
- [ ] No schema/migration/config/dependency changes without explicit approval.
- [ ] No unrelated CRM/finance behavior changed.
- [ ] Tests and evidence are tied to the exact commit SHA.

### 40.7 Required verification sequence

After source-edit and test authorization, use the isolated disposable acceptance environment only:

1. Static diff and route inventory review.
2. BFF exact-route positive and negative tests.
3. Event Core named-action positive, missing-action and wrong-action tests.
4. Authenticated manager success path.
5. Anonymous, invalid-session and non-manager denial.
6. Mutation-integrity failure and invalid-body denial.
7. Canonical lead/contact and booking-agent invariant.
8. Idempotent exact retry and changed-payload conflict.
9. Audit/outbox and no-inventory-mutation assertions.
10. Confirm UI gate remains closed.
11. Record all artifacts against EV-G3-09..10 and EV-G4-07..12 as applicable.
12. Independent code/security/business review of evidence.

Do not run the full suite, CI, browser, runtime, database, migrations or deployment unless the explicit authorization packet names the permitted commands and environment. A test failure is recorded as FAIL with a defect; a missing prerequisite is BLOCKED. Neither may be silently relabeled PASS.

### 40.8 Stop conditions

Stop implementation immediately and return to owner review if:
- exact action identifier or role grant is ambiguous;
- confirmation evidence requirements cannot be represented without unapproved schema/storage changes;
- the approved base branch differs materially from the audited source baseline;
- the route requires a broader namespace or additional permission than approved;
- actor identity or resource scope cannot be derived from trusted server context;
- the repository invariant conflicts with the approved business rule;
- a test reveals duplicate deal, unauthorized access, missing audit/outbox, inventory mutation or financial side effect;
- any change requires touching excluded UI, finance, lifecycle or production configuration;
- source diff exceeds the approved file allowlist.

P0 security, privacy or data-integrity findings block the tranche. Do not solve them with a waiver or by hiding the UI control.

### 40.9 Handoff and authorization record

Before the first source write, the implementation PR description must include:
- owner decision references for G0;
- explicit source-edit authorization reference and approver;
- approved base branch and observed base SHA;
- exact file allowlist;
- test commands and isolated environment authorization;
- assigned implementation/review/acceptance roles;
- explicit non-goals and stop conditions;
- linked EV IDs and expected evidence artifacts.

The handoff is not complete until these fields are filled with real approvals. Blank fields are blockers, not implied consent.

### 40.10 Current execution state

At authoring time:
- Gate A: **BLOCKED — OWNER DECISIONS PENDING**.
- Gate B: **CLOSED — NO EXPLICIT SOURCE-EDIT AUTHORIZATION**.
- Implementation branch: **NOT CREATED**.
- Implementation PR: **NOT CREATED**.
- Source files changed: **NONE**.
- Tests/CI/runtime/database/migrations/deployment: **NOT RUN / NOT PERFORMED**.
- UI booking gate: **MUST REMAIN CLOSED**.
- PR #154: architecture documentation only, Draft, open and unmerged.

**WP-08G exit:** the first source tranche has an exact file allowlist, branch/PR boundary, commit sequence, review checklist, verification order, stop conditions and explicit dual-approval gate.

**Next safe action:** obtain and record G0 owner decisions and the separate source-edit authorization. Once both exist, re-fetch the approved base and source files, compare them to this packet, then implement only C1–C3 as the first bounded tranche. C4 remains conditional.

**Boundary:** documentation-only. No implementation branch was created; no application source, schema, policy, route, UI gate, database, environment, migration, import, test, CI, deployment or production data was changed or accessed.


## 41. WP-08H — Owner Decision Amendments: Booking Confirmation and Agent Finance

**Decision status:** owner-confirmed in the project conversation on 2026-12-13. This section supersedes conflicting proposals in §§35, 36 and 40. It records product policy only; it does not authorize source edits, tests, schema changes, migrations or release.

### 41.1 Booking confirmation — no mandatory external evidence

The owner explicitly rejects a mandatory developer confirmation URL, document, attachment or evidence reference for recording a booking.

Approved first-release rule:
- The booking command may be recorded without a developer confirmation document, URL or attachment.
- The system records the authenticated staff actor and server-side operation timestamp in the canonical deal/audit trail.
- The booking remains a KEY OS record of a reported/confirmed business event; it does not reserve, lock or mutate developer inventory.
- Do not add a mandatory evidence field, attachment workflow, evidence-storage dependency or schema migration for this purpose.
- Existing idempotency, trusted actor, authorization, audit/outbox, canonical lead/contact and booking-agent invariants remain mandatory.

This supersedes the proposed evidence requirement in §35 D-08B-02, the conditional evidence contract in §§36 and 40, and any implementation note that treats a developer document/reference as a booking prerequisite.

### 41.2 Agent finance is included in the first release

The owner explicitly includes agent finance in the first-release scope. It is not deferred as a later phase.

First-release finance scope must support the relevant agent-compensation lifecycle using existing finance domain concepts and per-operation authorization:
- viewing an agent's own compensation/finance information within the approved resource scope;
- manager review of agent compensation and related finance evidence;
- configuring compensation where the role is explicitly granted;
- recording payment/payout operations where the role is explicitly granted;
- recording refund/correction operations through the existing audited domain commands;
- reconciling recorded movements against bank-originated evidence.

Authorization rules:
- No blanket `finance.write` grant.
- Keep operation-specific actions separate (including the existing runtime action concepts for compensation configure, pay and refund).
- Agents may access only their own permitted compensation records and associated fields; no cross-agent visibility by default.
- Managers receive only the manager-scoped finance access explicitly granted by policy.
- Finance read access, compensation configuration, payment recording, refund recording and reconciliation are distinct capabilities.
- Server-side resource and field authorization is required; UI role checks are not authorization.
- Actual transfer of money remains bank-owned. KEY OS records, imports and reconciles evidence; it is not a bank or payment processor.
- Expected commission, accrued compensation, recorded payout, bank movement and refund remain distinct facts and must not be conflated.

Implementation impact:
- Reclassify the agent-finance work item(s) in §39 from deferred/conditional to first-release required, subject to the same security and acceptance gates.
- Update the first-release scope and release evidence matrix to include agent self-scope, manager oversight, operation-specific permissions, compensation configuration, payment, refund and reconciliation.
- Reuse existing finance repositories, read models, command handlers and authorization callbacks wherever possible. Do not introduce a second ledger, compensation engine or generic finance permission.
- Any missing route, field scope, command or projection is a separately evidenced implementation gap; do not assume that existing runtime callback wiring proves the end-to-end capability.

### 41.3 Confirmed first-release policy baseline

The following baseline is confirmed by the owner:
- Booking recording: manager-only.
- Named action: `deal.booking.record_confirmed`.
- Developer confirmation document/link: not required.
- Booking-agent snapshot: current lead responsible at booking time; correction remains separately audited.
- Showing freshness: warn-only, not an automatic booking block.
- Agent finance: included in first release with own-record scope and per-operation permissions.
- Bank: executes actual money transfers; KEY OS records/reconciles.
- Lead intake: manager manual intake is an acceptable temporary first-release boundary.
- Provider adapters: deferred until a provider and its official integration contract are selected.
- Developer inventory: external; KEY OS does not reserve or change availability.
- Buyer Matching write-route parity: deferred unless separately brought into the approved release scope.

### 41.4 Authorization state after this decision

- Gate A / product-policy decisions covered by this section: **OWNER-CONFIRMED**, subject to recording the exact approval reference in the project decision log.
- Gate B / source-edit authorization: **NOT GRANTED by this section**. The owner has confirmed product rules but has not explicitly specified the implementation branch/base SHA, exact source file allowlist (including any finance files), permitted test commands/environment and reviewer roles.
- No implementation branch created; no application source changed; no tests, CI, runtime, database, migrations or deployment performed.
- Existing UI booking gate remains closed until server-side authorization and acceptance pass.
- PR #154 remains a documentation-only Draft PR.

**WP-08H exit:** the booking-evidence requirement is removed; agent finance is promoted into first-release scope; permission boundaries and bank execution boundary are explicit. Source-edit authorization remains a separate gate.


## 42. WP-08I — Backlog and Evidence Traceability Delta After Owner Decisions

**Purpose:** make the owner decisions in §41 executable in the backlog and acceptance register. This section is authoritative where earlier sections still describe developer evidence as mandatory or agent-finance operations as conditional/deferred.

### 42.1 Superseded planning statements

The following earlier planning statements are superseded:
- §35 D-08B-02 and §35.2: no mandatory developer URL, document, attachment or evidence ID is required to record a booking.
- §25.3–25.4 and §36.6: agent finance is not globally denied/deferred; first-release access is scoped to the agent's own permitted records, with manager oversight.
- §36.7 and §40.1/§40.2/§40.5: no booking evidence schema, attachment workflow or evidence-contract implementation is required for developer confirmation.
- §38 EV-G5-10: replace blanket denial of agent finance reads with positive own-scope and negative cross-agent assertions.
- §39.2, §39.3, §39.5 and §39.8: F-12 agent-finance work is mandatory first-release scope, not optional/conditional finance-write scope.

### 42.2 Authoritative work-item delta

| Work item | Updated first-release disposition | Required outcome |
|---|---|---|
| F-00 | **OWNER DECISIONS CONFIRMED** | Record the approved booking action/manager-only role, no-document booking rule, booking-agent snapshot, warn-only freshness, agent-finance inclusion, own-record scope, per-operation permissions, bank boundary, manual intake and provider deferral. |
| F-06 | **P0 — NO-EVIDENCE BOOKING CONTRACT** | Ensure the booking request does not require developer URL/document/attachment/evidence ID; preserve trusted actor, server timestamp, idempotency, audit/outbox and domain invariants. No schema or attachment work for this purpose. |
| F-07 | **P0 — BOOKING INVARIANTS** | Validate canonical lead/contact, booking-agent snapshot, immutable deal ID and idempotent retry; no dependency on developer evidence. |
| F-10 | **P0 — DEAL FINANCE AND AGENT SELF-SCOPE READ ACCEPTANCE** | Accept manager-scoped deal finance read and agent-scoped own compensation/finance read surfaces. Verify field/resource boundaries and empty/forbidden/stale behavior. |
| F-12 | **P0 — REQUIRED AGENT FINANCE ACCEPTANCE** | Implement/accept first-release agent finance capabilities: own compensation visibility; manager oversight; individually authorized compensation configuration, payment/payout recording, refund/correction and reconciliation. Each operation has a distinct server-side permission. |
| F-15 | **P0 — FINAL SECURITY REGRESSION** | Include own-agent positive tests, cross-agent negative tests, manager scope, unauthorized operation denials and audit/reconciliation evidence before release. |

F-12 dependencies are F-00, F-01, F-02, F-03, F-10 and F-11. It is not conditional on a later scope decision. Missing routes, projections or field/resource checks must be logged as concrete gaps and assigned before pilot authorization.

### 42.3 Finance acceptance assertions

The existing EV-G5 cases remain the evidence identifiers; update their expected outcomes as follows:
- EV-G5-01..02: retain manager deal-finance read-model and deal-page drill-down acceptance.
- EV-G5-03..09: retain operation-by-operation finance acceptance and explicitly include agent compensation configuration, payment/payout, refund/correction and reconciliation where the corresponding action is granted.
- EV-G5-10: replace blanket agent denial with:
  1. an agent can read only their own approved compensation/finance records and permitted fields;
  2. an agent cannot read another agent's records through direct routes, relations, filters, sorts, groups, exports, saved views or metadata-driven access;
  3. a manager can access only the manager-scoped finance data/actions explicitly granted;
  4. compensation configure, payout/payment, refund/correction and reconciliation are independently authorized;
  5. missing, wrong or revoked action fails closed;
  6. no KEY OS command initiates or executes a bank transfer.
- Keep expected commission, basis, accrual, payout record, bank movement, receipt and refund semantically separate.
- Keep the evidence status NOT RUN until the authorized isolated acceptance environment produces artifacts.

### 42.4 Booking acceptance delta

Booking acceptance must verify:
- no developer confirmation URL/document/attachment/evidence ID is required;
- actor identity comes from the authenticated principal, not the request body;
- operation timestamp is server-generated;
- canonical lead/contact and booking-agent snapshot invariants remain enforced;
- idempotency and audit/outbox guarantees remain intact;
- KEY OS does not reserve or mutate developer inventory.

The absence of an external confirmation attachment is not a failed acceptance case.

### 42.5 Release critical path delta

The first-release path is now:
1. F-00 owner decisions recorded.
2. F-01 canonical runtime and F-02 data/recovery baseline.
3. F-03 resource/field authorization remediation.
4. F-04/F-05 booking BFF and named-action enforcement.
5. F-06/F-07 booking contract and domain invariant acceptance, with no external evidence prerequisite.
6. F-08 booking UI/projection refresh only after server acceptance.
7. F-09 integrated CRM journey.
8. F-10 manager deal-finance and agent self-scope read acceptance.
9. F-12 mandatory agent finance operation acceptance.
10. F-13 observability/runbooks, F-15 security regression, then F-16 pilot authorization.

F-14 data migration remains conditional on a separately approved import need. F-17 Buyer Matching writes and F-18 provider adapter remain deferred.

### 42.6 Authorization boundary

- Gate A / G0 owner product decisions: **CONFIRMED** by the owner's explicit corrections and acceptance of the remaining policy baseline.
- Gate B / source-edit authorization: **NOT GRANTED**. The first booking tranche file list does not automatically authorize finance source changes. A separate bounded source-edit packet must identify the exact finance files/routes/actions and permitted isolated tests before any finance implementation.
- No implementation branch created; no application source changed; no tests, CI, runtime, browser, database, migrations or deployment performed.
- PR #154 remains documentation-only, Draft, open and unmerged.

**WP-08I exit:** the backlog and finance evidence expectations now reflect the owner's first-release scope. The booking evidence requirement is removed, agent finance is mandatory, and source-edit authorization remains a separate explicit gate.


## 43. WP-08J — Agent Finance First-Release Technical Contract

**Purpose:** translate the owner-confirmed inclusion of agent finance into a bounded, testable first-release contract. This section supplements §§25, 36, 38, 39, 41 and 42. Where earlier sections defer agent finance or deny all agent reads, this section and §41–42 control.

**Status:** architecture/specification only. This section does not claim that every route, screen, projection or command is currently wired. Exact source reachability must be established before implementation. No source-edit authorization is granted here.

### 43.1 First-release user outcomes

An authenticated agent must be able to:
- open a personal finance workspace without seeing another agent's financial data;
- understand their own expected commission, approved/accrued compensation, recorded payouts, refunds/corrections and reconciliation state as distinct categories;
- open a finance item and see its permitted basis/evidence and status, subject to field-level policy;
- distinguish an expected amount from an approved/accrued amount and from money actually transferred by the bank;
- see a clear empty state where no record exists and a clear pending/unreconciled state where bank evidence has not yet been matched.

An authorized manager/finance operator must be able to:
- review agent compensation within their manager resource scope;
- configure compensation only when the corresponding operation-specific action is granted;
- record payout/payment facts only when the corresponding action is granted;
- record refund/correction facts through the audited domain command and correction policy;
- reconcile recorded movements with bank-originated evidence under a separate permission.

These are product outcomes, not a claim that the current UI already provides them.

### 43.2 Canonical finance facts and presentation

Do not collapse the following into a single "agent balance" or editable amount:
1. **Expected commission** — forecast derived from deal/commission assumptions; not an entitlement or cash.
2. **Commission basis** — the approved calculation basis and its effective/versioned terms.
3. **Accrued/approved compensation** — a recognized payable amount under the business rules.
4. **Recorded payout** — KEY OS record that a payout instruction/operation was recorded; not proof that the bank executed it.
5. **Bank movement** — imported or recorded bank-originated debit/credit evidence.
6. **Receipt/reconciliation** — evidence that the bank movement was matched to the intended payout/obligation.
7. **Refund/reversal/correction** — a distinct compensating fact linked to the original record; do not overwrite or delete historical facts.
8. **Outstanding/unmatched amount** — a derived read-model result with an explicit as-of time and source status.

The UI must label each amount by its semantic category and status. A bank transfer must never be shown as completed solely because a KEY OS payout command succeeded. If bank confirmation is absent, show the payout as recorded/pending reconciliation, not paid.

No aggregate may sum incompatible states without an explicit definition. If a dashboard displays "available", "earned", "paid" or "due", its formula, included statuses, currency, as-of timestamp and source records must be documented and tested.

### 43.3 Authorization matrix

| Capability | Agent | Manager | Finance operator |
|---|---|---|---|
| Read own permitted finance records | Allow, own resource only | Only manager-scoped records | Only explicitly scoped records |
| Read another agent's records | Deny | Only within manager scope | Only within explicitly granted scope |
| Read deal finance | No blanket grant; only separately approved fields/resources | Existing manager finance-read boundary | Only if separately granted |
| Configure compensation | Deny by default | Only with exact configure action and scope | Only with exact configure action and scope |
| Record payout/payment | Deny by default | Only with exact pay action and scope | Only with exact pay action and scope |
| Record refund/correction | Deny by default | Only with exact refund/correction action and scope | Only with exact refund/correction action and scope |
| Reconcile bank movement | Deny by default | Only with exact reconcile action and scope | Only with exact reconcile action and scope |
| Export finance data | Deny unless a separately scoped export capability is approved | Same | Same |

Role labels alone do not authorize any row. Every operation must be checked server-side against the authenticated principal, named action, target resource, relationship/scope and field policy. Agent self-scope is not inferred from a client-supplied agentId. The server derives the agent identity from the trusted principal and canonical staff relationship.

The matrix is a first-release default. If the business wants agents to initiate a correction or payout request, that is a separate workflow (request/approval), not a direct grant to execute finance mutations.

### 43.4 Operation-specific action contract

Reuse and verify the existing action concepts already identified in the finance runtime:
- `finance.read`;
- `finance.agent_compensation.configure`;
- `finance.agent_compensation.pay`;
- `finance.agent_compensation.refund`;
- `finance.movement.reconcile`;
- and the existing commission-basis/expense/movement actions where they are relevant to the agent-compensation lifecycle.

Do not create a generic `finance.write` permission. Do not assume the presence of a runtime callback proves that the action is registered, granted to a role, enforced on every route/repository, or represented in UI capability data.

For each operation, acceptance must prove:
- exact command/route and method;
- exact action identifier;
- role grant and resource scope;
- strict request body allowlist;
- actor identity from trusted server context;
- target agent/deal/compensation relationship checked server-side;
- expected-version/idempotency behavior where the command is retryable or concurrent;
- atomic domain mutation plus audit/outbox behavior;
- exact mutation response and dependent projection invalidation;
- denial for missing, wrong, expired or revoked permission.

No new route names or request payloads are prescribed in this architecture section. The implementation audit must inventory the real route table, BFF allowlist, command handler, repository and UI call site before deciding whether a gap exists.

### 43.5 Read contract and own-record isolation

Agent finance read surfaces must use a server-authorized read model, not client-side filtering of manager-wide results.

Required controls:
- Resolve the agent's canonical staff identity from the authenticated principal.
- Apply parent resource scope before relation expansion, joins, aggregates, filters, sorts, groups, saved views, exports and metadata-driven queries.
- Apply field authorization after resource scope; hidden fields must not leak through counts, facets, sort order, filter results, grouping, search snippets or error messages.
- Enforce identical scope for list, detail, drill-down, direct-ID access, relation endpoints and exports.
- Re-run policy at request time for saved views; definition-time validation is insufficient.
- Prevent a caller from changing agentId, ownerId, dealId or relation IDs in query/body to escape their own scope.
- Return only the minimum fields required for the agent's finance task.
- Ensure manager and finance-operator views do not bypass their own resource boundaries.

Positive own-record tests must be paired with cross-agent negative tests. A list that hides another agent while a direct detail route still returns that agent's record is a release-blocking defect.

### 43.6 Agent finance workspace — minimum first-release UI

The workspace is a presentation of existing finance domain records and read models, not a second ledger.

Minimum sections:
1. **Overview:** expected commission, accrued/approved compensation, recorded payouts and unreconciled amounts, shown separately with as-of dates.
2. **Compensation items:** itemized records, basis, status, effective period and permitted evidence.
3. **Payout history:** recorded payout, date, amount, status and reconciliation state; clearly distinguish bank-confirmed movement from a KEY OS record.
4. **Corrections/refunds:** visible linked correction history without destructive edits.
5. **Details/drill-down:** permitted deal/commission context and evidence, with sensitive fields omitted according to field policy.

Agent workspace is read-only by default in the first release. Agent self-service mutation buttons must not appear unless a separate owner-approved request/approval workflow and exact server action are documented. Manager/finance operator command surfaces remain separately capability-driven.

Loading, empty, stale, denied and partial-failure states must be explicit. A read refresh failure must never replay a payout/refund/configuration write.

### 43.7 Bank boundary and reconciliation

- The bank executes actual transfers. KEY OS does not initiate, schedule, hold, route or execute funds.
- A payout command records an internal business fact/instruction only.
- Bank statement/API/import evidence is external evidence. Import must be idempotent and preserve source identity.
- Reconciliation links a bank movement to the relevant payout/obligation without mutating the source bank record.
- Partial payments, combined transfers, fees, reversals, duplicate imports and unmatched movements must be represented explicitly; do not silently force a one-to-one match.
- A correction is append-only and references the original fact. Reconciliation must be repeatable and auditable.
- Do not mark an obligation paid from a manual UI toggle without the required bank-originated evidence and authorized reconciliation operation.

### 43.8 Projection and refresh dependencies

After a committed finance command, refresh or mark dirty only projections that depend on the changed fact. At minimum, the implementation trace must evaluate:
- agent finance overview;
- agent compensation list/detail;
- manager compensation overview;
- deal finance detail where the fact is deal-linked;
- payout/reconciliation history;
- relevant manager KPI/financial summary only if its query actually consumes the changed fact.

Use the existing typed projection dependency registry if present by the time of implementation; do not create a second invalidation bus. Duplicate/no-op command results must not cause misleading duplicate activity. If projection refresh fails after a committed write, retain the successful write result, show stale/read-refresh status and retry reads only.

### 43.9 First-release acceptance matrix delta

Add/expand the following acceptance assertions under F-10, F-12 and F-15, retaining the existing EV-G5 identifiers unless the evidence register assigns a more precise child identifier:

| Area | Required acceptance |
|---|---|
| Agent self-read | Agent A can read only A's permitted records and fields. |
| Cross-agent isolation | Agent A cannot read B through list, direct ID, relation, filter, sort, group, search, saved view, metadata, export or aggregate. |
| Manager scope | Manager can read only records within the approved manager scope. |
| Configure compensation | Exact configure action required; missing/wrong/revoked action denied; version and audit preserved. |
| Record payout | Exact pay action required; duplicate retry safe; no claim of bank execution; audit/outbox preserved. |
| Refund/correction | Exact refund action required; linked append-only correction; original record remains intact. |
| Reconciliation | Exact reconcile action required; bank-originated evidence retained; duplicate/partial/unmatched cases deterministic. |
| Amount semantics | Expected, basis, accrual, payout record, bank movement and refund are not conflated. |
| UI capability | Agent cannot invoke hidden/disabled manager commands through direct API calls. |
| Projection freshness | Only dependent views refresh; read failure never repeats a financial write. |
| Non-interference | No unauthorized access or command can mutate another agent's compensation or any bank account/payment. |

All evidence remains NOT RUN until produced in the approved isolated acceptance environment. Any cross-agent read, unauthorized write, destructive correction, false bank-paid state or financial double application is P0 and blocks release.

### 43.10 Implementation discovery checklist

Before source edits, inspect and record exact current state for:
- finance action registry and role grants;
- `authorizeReadFinance` and `authorizeReadDealFinance` composition;
- agent compensation read-model/repository methods and their scope predicates;
- compensation configure/pay/refund command handlers and repositories;
- movement reconcile handler and bank evidence import boundary;
- Event Core route/method/body allowlist;
- Local Admin BFF route/method/query allowlist;
- UI loaders, workspace components and command call sites;
- audit/outbox and idempotency/version handling;
- projection dependencies and response envelopes;
- tests covering own-agent, cross-agent and manager scope.

For each item, classify **EXISTS AND REACHABLE**, **EXISTS BUT NOT REACHABLE**, **PARTIAL**, **MISSING**, or **NOT VERIFIED**. Link the exact source path and relevant function/test. Do not add a route, table, action or migration merely because a UI screen is missing.

### 43.11 Work breakdown and dependencies

Split the former broad F-12 implementation into verifiable slices while retaining F-12 as the release umbrella:
- **F-12A — Finance policy and action registry:** exact role/action grants and resource scope.
- **F-12B — Agent self-scope read model:** own-record list/detail/overview and field authorization.
- **F-12C — Compensation configuration:** manager/finance operator command path and audit.
- **F-12D — Payout recording:** manager/finance operator command path, idempotency and pending-bank semantics.
- **F-12E — Refund/correction:** append-only correction path and linked history.
- **F-12F — Bank movement reconciliation:** import/source identity, matching, partial/unmatched/reversal handling.
- **F-12G — Agent finance workspace:** read-only first-release UI and correct states.
- **F-12H — Integrated finance acceptance:** end-to-end permissions, ledger semantics, projections and non-interference.

Dependencies: F-00, F-01, F-02, F-03 and F-11 are prerequisites. F-10 read acceptance is a dependency for F-12B/F-12G. F-12C..F require the relevant operation-specific policy and isolated acceptance fixtures. F-15 security regression covers all F-12 slices. F-16 pilot remains blocked until required finance evidence passes.

### 43.12 Source-edit and release boundary

This section does not authorize implementation. The prior WP-08G Gate B packet covered only the narrowly bounded booking tranche and did not include finance source files. A separate explicit source-edit authorization must list:
- exact finance source files and allowed functions/routes;
- approved base branch and observed SHA;
- permitted focused test commands and isolated environment;
- review/acceptance roles;
- explicit exclusions (bank execution, production data, migrations, deployment);
- linked EV IDs and expected evidence artifacts.

No finance source file, route, policy, UI, schema, migration, test, CI workflow, runtime or deployment is changed by this specification.

**WP-08J exit:** the first-release agent finance outcome, fact semantics, role/scope matrix, operation-specific authorization, read isolation, UI minimum, bank boundary, projection expectations, acceptance matrix, source discovery checklist and implementation slices are defined. Exact code reachability and source-edit authorization remain open.


## 44. WP-08K — Static Source Reachability Audit: Agent Finance

**Audit baseline:** candidate source tree `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/` on `feature/key-os-phase2-won-milestone-ui`. Read-only GitHub source inspection. No runtime or database inspection; no tests executed. Findings describe source wiring, not deployed behavior.

### 44.1 Verified existing capabilities

| Layer | Source | Verified capability | Classification |
|---|---|---|---|
| Finance read model | `apps/event-core/server/src/finance-read-model.mjs` | `listAgentCompensation`, `listAgentCompensationSummary`, deal finance, overview and movement queries | EXISTS |
| Finance command repository | `apps/event-core/server/src/finance-repository.mjs` | commission allocation, movement recording, reconciliation, idempotency and injected policy callbacks | EXISTS |
| Event Core HTTP | `apps/event-core/server/src/crm-http.mjs` | GET compensation register and summary; POST allocation and payout; POST reconciliation; finance routes use strict query/body validation, mutation protection and named-action checks | EXISTS |
| Event Core composition | `apps/event-core/server/src/first-slice-crm-runtime.mjs` | constructs finance read model/repository and injects read/write policy callbacks | EXISTS |
| Action registry | `apps/event-core/server/src/authz.mjs` | finance.read, compensation configure/pay/refund and movement reconcile action concepts | EXISTS |
| Local Admin BFF | `apps/local-admin/src/event-core-auth-proxy.mjs` | exact allowlist entries for compensation register/summary GET, allocation/payout POST and reconciliation POST | EXISTS |
| UI | `apps/local-admin/public/app.js` | manager finance workspace loads compensation register and summary; manager forms submit allocation and payout commands | EXISTS |

### 44.2 Blocking findings: agent self-service read

**K-01 — Finance read policy is manager-only.** In `first-slice-crm-runtime.mjs`, both `authorizeReadFinance` and `authorizeReadDealFinance` reject any actor whose role is not `manager`, then call `finance.read`. In `authz.mjs`, `finance.read` is registered for `manager` only. Agent self-read is therefore not currently authorized.

**K-02 — Compensation register is a manager-wide query, not an agent-scoped query.** `finance-read-model.mjs:listAgentCompensation` calls the global injected `authorizeReadFinance` policy and selects across `key_deals`, `key_finance_agent_commission_allocations`, `key_finance_movements`, `key_users` and `key_contacts`. The query is paginated but has no `agent_id = authenticated_actor_agent_id` predicate. It returns agent IDs/names and contact names. It must not be exposed to agents by merely adding `agent` to the `finance.read` role grant.

**K-03 — Monthly summary is also cross-agent.** `listAgentCompensationSummary` uses the same global finance-read authorization and groups by agent across the selected period. It is not safe as an agent endpoint without a separate self-scope policy and SQL-level restriction applied before aggregation.

**K-04 — Existing payout list is also cross-agent.** Within `listAgentCompensation`, the payout query selects all `agent_payout` movements and joins agent/contact names; it has no authenticated-agent predicate. A future self-service endpoint must use a separate query or a mandatory server-derived agent scope.

### 44.3 Blocking findings: write permissions and command surfaces

**K-05 — Allocation configuration is manager-only end-to-end.** Event Core route `POST /api/crm/finance/agent-compensation/allocations` requires `principal.role === 'manager'`, mutation verification and `finance.agent_compensation.configure`. Runtime repository policy independently requires manager plus the same action. This matches the proposed manager-controlled configuration boundary; no agent self-mutation should be added by default.

**K-06 — Payout recording is manager-only end-to-end.** Event Core route `POST /api/crm/finance/agent-compensation/payouts` requires manager role, mutation verification and `finance.agent_compensation.pay`; repository policy also checks the manager role/action. This is a manager payout-recording command, not a bank transfer.

**K-07 — Refund action exists in policy/repository concepts, but an independently reachable refund route was not established by this pass.** The runtime selects `finance.agent_compensation.refund` for a movement with `reversalOfId`; the action is registered manager-only. The exact HTTP payload/route reachability and correction invariants require a dedicated trace before classifying refund as end-to-end implemented.

**K-08 — Reconciliation is manager-only.** The Event Core reconciliation route checks manager role, mutation integrity and `finance.movement.reconcile`; runtime repository policy also checks manager plus the action. BFF has an exact POST allowlist entry.

### 44.4 UI and BFF status

- BFF allowlist already contains the compensation GET register/summary and allocation/payout POST routes. Route forwarding exists; that does not make the reads safe for agents.
- `app.js` finance loader requests the manager-wide compensation register and monthly summary alongside account balances, financial overview, deals, movements and expenses.
- The inspected finance state and loader belong to the existing manager finance workspace. No separate agent-owned finance workspace/loader was established by this trace.
- Existing manager UI commands for allocation and payout must remain manager-capability-driven. Do not copy these controls into the agent workspace.
- No separate agent-scoped compensation route was found in the inspected route branch.

### 44.5 Required implementation delta

1. Preserve existing manager-wide finance endpoints and their manager-only authorization.
2. Add a separate agent self-read policy and query contract; derive the agent's canonical staff ID from the trusted principal, never from a query/body parameter.
3. Add SQL-scoped agent read methods for compensation items, payout history and monthly totals. Every relation and aggregate must be restricted before aggregation; no manager-wide result may be filtered in the browser.
4. Decide whether agent read is exposed through new exact routes or a separately scoped existing route. Do not broaden current manager routes or their `finance.read` policy.
5. Keep allocation, payout, refund/correction and reconciliation manager-only unless the owner separately approves a request/approval workflow or another precise role grant.
6. Build a distinct read-only agent finance workspace and loaders. Do not reuse manager-wide finance payloads.
7. Trace the refund/reversal HTTP contract and bank evidence matching before marking F-12E/F-12F reachable.
8. Add cross-agent negative tests for list, detail, monthly summary, payout history, relation joins, filters, exports and direct IDs; add manager regression tests to prove existing scope is unchanged.

### 44.6 Current status matrix

| Capability | Current source status | First-release agent finance status |
|---|---|---|
| Manager finance overview | Exists; manager-only policy | Preserve |
| Manager compensation register | Exists; cross-agent manager view | Preserve; never expose to agent |
| Manager monthly compensation summary | Exists; cross-agent aggregate | Preserve; never expose to agent |
| Agent own compensation read | No self-scope path established | **MISSING / P0** |
| Agent own payout history | Current payout query is cross-agent | **MISSING / P0** |
| Agent own monthly summary | Current summary is cross-agent | **MISSING / P0** |
| Manager compensation allocation | Route/repository/UI path exists | Preserve and regression-test |
| Manager payout recording | Route/repository/UI path exists | Preserve and regression-test |
| Refund/correction | Action/repository concept exists; HTTP reachability not established | **PARTIAL / TRACE REQUIRED** |
| Movement reconciliation | Manager route/repository/BFF path exists | Preserve; bank-evidence acceptance required |
| Agent finance workspace | Not established by inspected UI trace | **MISSING / P0** |

### 44.7 Source identity and audit limits

The source hashes inspected in this pass:
- `finance-read-model.mjs`: `307785670871ec801ba99c0540650fb21f559b9f`
- `finance-repository.mjs`: `0852dd35156fd88548cd4567dda41528fb8a18c8`
- `crm-http.mjs`: `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5`
- `authz.mjs`: `006b94bb44fda630077c816a888b1940a833ed64`
- `first-slice-crm-runtime.mjs`: `d341aae32f14364ceeb9a5ce78131afd53f73e44`
- `event-core-auth-proxy.mjs`: `d8a19833357420f085edf40e91feb2096f6c2bf1`
- `app.js`: `7e3dcb801a00ac942bbe7c1528db919f8aa771db`

The audit was performed against the named candidate tree and branch. It does not prove that the branch is deployed, that Event Core routes are mounted in a running environment, or that database state matches migrations.

**WP-08K exit:** the existing manager finance capabilities and exact agent self-read gaps are identified. The central blocker is not a missing generic finance module; it is the absence of safe agent-scoped read policy/query/UI, while current manager-wide endpoints expose cross-agent datasets. No source changes, tests, CI, runtime, browser, database, migrations or deployment were performed.


## 45. WP-08L — Owner Scope Correction: Defer Agent Finance

**Owner decision (2026-12-13):** agent finance is removed from the first-release scope and deferred to a later phase. This decision supersedes the first-release inclusion assumptions in WP-08J and the first-release priority labels in WP-08K.

### 45.1 First-release scope correction

- Do not implement an agent finance workspace, agent self-service finance read model, agent finance routes, agent finance permissions or agent finance-specific projections in the first release.
- Do not add agent to the `finance.read` grant. Existing manager-wide finance endpoints must remain manager-only.
- Preserve the existing manager finance workspace, manager compensation register/summary, manager-authorized compensation configuration, payout recording and reconciliation within their already-approved boundaries.
- Preserve the bank boundary: KEY OS records and reconciles financial evidence; the bank executes transfers.
- Do not delete, weaken or refactor existing manager finance capabilities as a side effect of deferring agent finance.
- Keep source observations in WP-08K as useful future-phase discovery, but reclassify all agent self-read/workspace gaps as **DEFERRED**, not first-release P0 blockers.
- Remove F-12A..F-12H from the first-release critical path. Retain them as a future-phase backlog candidate, subject to a fresh scope decision before implementation.

### 45.2 First-release finance boundary

First release retains manager-facing financial oversight needed by the CRM/deal workflow:
- manager finance read and deal finance drill-down under existing approved manager scope;
- manager compensation register and monthly summary;
- manager-controlled compensation allocation and payout recording;
- manager-controlled movement reconciliation;
- existing expense and movement workflows where already in the approved first-release scope.

This does not authorize new finance actions, new roles, bank integrations, schema changes or payment execution. Existing route and UI gaps remain subject to their own acceptance evidence.

### 45.3 Backlog and release-gate correction

- F-10 remains the manager read-only deal-finance acceptance slice.
- Manager finance operations already approved for first release remain conditional on their exact operation-specific permissions and G5 evidence; they are not expanded by this decision.
- Agent self-read, agent payout visibility, agent compensation dashboard and agent finance workspace are deferred and must not block first-release G0–G7.
- Update the critical path and evidence register so no EV item whose sole purpose is agent self-service finance is treated as a first-release gate blocker. Preserve manager finance evidence cases.
- Before a later phase starts, reopen a separate owner decision covering agent-visible fields, own-record scope, correction request workflow, payout visibility and export policy.

### 45.4 Status of WP-08J and WP-08K

- WP-08J remains a useful future-phase technical design reference; it is **not first-release scope**.
- WP-08K remains a static source audit; its findings about cross-agent manager-wide queries are still security-relevant. They explicitly prohibit exposing those manager-wide endpoints to agents.
- No agent finance implementation is authorized or planned in the first-release tranche.
- The documentation update is not a source edit authorization.

**WP-08L exit:** first-release scope is corrected to exclude agent finance while preserving manager finance. F-12 agent-finance work is deferred; manager finance remains within its separately approved scope. No source changes, tests, CI, runtime, browser, database, migrations or deployment were performed.


## 46. WP-08M — Booking Command Static Source Trace After Agent-Finance Deferral

**Scope:** continue the first-release critical path with the owner-confirmed booking policy. Agent finance is excluded per WP-08L. This is a read-only source audit against candidate tree `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/` on `feature/key-os-phase2-won-milestone-ui`; no runtime/tests were run.

### 46.1 Verified command path

**Event Core handler — exists, but is not fully authorized.**
- `apps/event-core/server/src/crm-http.mjs` matches `POST /api/crm/leads/:leadId/deals`.
- It validates UUID path, manager role, empty query, configured mutation protection and a strict body allowlist: `idempotencyKey`, `bookingAgentId`, `bookedAt`, optional project/property refs and IDs.
- It passes `principal.userId` as actor ID; the request cannot supply actor ID or contact ID.
- It invokes `dealCommandRepository.createDeal` and returns 201 for new, 200 for duplicate.
- **Gap:** this branch does not invoke `authorizeNamedAction` / `authorizeAction` before the repository call. Manager role plus CSRF/mutation integrity is not a substitute for the named-action contract.

**Named-action registry — booking action absent.**
- `apps/event-core/server/src/authz.mjs` registers `deal.contract.confirm_signed` and finance/document actions, but no `deal.booking.record_confirmed` entry.
- The owner-approved product decision is manager-only recording of a developer-confirmed booking, with no mandatory developer URL/document/attachment. The suggested identifier `deal.booking.record_confirmed` remains the exact proposed identifier for the booking command; it must be added to the registry and enforced only as part of the separately authorized source tranche.
- The owner decision does not authorize an agent booking command.

**BFF — exact route absent.**
- `apps/local-admin/src/event-core-auth-proxy.mjs` uses an explicit CRM route allowlist with exact methods and query keys.
- The allowlist contains lead GET, interactions POST, details PATCH, assignment GET/POST and timeline GET, but no `/api/crm/leads/:leadId/deals` POST entry.
- Consequently the browser request cannot reach the existing Event Core booking handler in proxy mode. Do not broaden the lead namespace; add only the exact UUID-constrained POST route with an empty query allowlist after source-edit authorization.

**Domain repository — important invariants already exist.**
- `apps/event-core/server/src/deal-repository.mjs` requires a domain authorization callback at construction.
- It loads the actor from DB, locks the canonical lead row, loads the booking agent and verifies that the agent is active and has agent role.
- The callback receives DB-loaded actor, lead/contact/responsible-user and booking-agent identities; the current runtime callback requires manager actor and lead responsible user equal to booking agent.
- Contact is resolved from the canonical lead; client-supplied contact ID is not accepted.
- Idempotency uses an advisory transaction lock and actor/key lookup. Same-payload retry returns the prior deal only after audit-count check; changed payload conflicts.
- Property/project lookup resolves canonical identity only. It explicitly does not reserve, lock or mutate developer inventory.
- Deal insert is transactional; no evidence attachment is required by the approved owner decision.

### 46.2 UI and integration boundary

- Earlier WP-08A source trace established that the Local Admin booking form and submit handler already exist and submit the POST request with an idempotency key.
- The booking UI gate remains intentionally closed pending the BFF route, Event Core named-action enforcement and acceptance evidence.
- Do not remove the UI gate as part of the backend route patch. UI enablement is a later dependent work item after end-to-end acceptance.
- After an accepted booking command, refresh only proven dependent projections: deal list, relevant calendar/analytics/KPI views according to the existing dependency audit. Do not introduce a second event bus or replay the write on read-refresh failure.

### 46.3 Minimal source delta after explicit Gate B authorization

1. Add exact UUID-constrained `POST /api/crm/leads/:leadId/deals` to BFF route allowlist; empty query allowlist; preserve all other route behavior.
2. Add named-action authorization in the Event Core booking branch before `createDeal`, using the approved action and the lead resource identity. Keep manager role and mutation-integrity checks.
3. Register exact `deal.booking.record_confirmed` action for manager only; do not grant it to agents.
4. Preserve strict body allowlist, trusted actor, canonical lead/contact, booking-agent snapshot, repository idempotency, audit and inventory non-interference.
5. Keep UI gate closed until route, action, domain and integrated acceptance pass.
6. Do not add a booking evidence URL, attachment ID, document upload requirement or schema migration; owner explicitly rejected mandatory developer confirmation evidence.

### 46.4 Booking acceptance delta

- BFF forwards only exact UUID lead-deals POST; GET/other methods/query strings are denied.
- Event Core rejects non-manager, missing/wrong named action, invalid mutation integrity, invalid UUID/body and unapproved fields.
- Action registry grants the booking action to manager only.
- Domain callback verifies booking agent is the current responsible agent at transaction time.
- Contact is inherited from canonical lead; cannot be replaced by request body.
- Same idempotency key and same payload returns same deal; changed payload conflicts; no duplicate deal/audit inconsistency.
- Developer confirmation is represented by the manager's booking command and timestamp; no mandatory document/link.
- No property reservation, inventory status update, payment or bank action occurs.
- UI remains gated until end-to-end evidence passes.
- Projection refresh failure does not repeat the committed booking command.

### 46.5 Status

| Component | Source status | First-release readiness |
|---|---|---|
| Booking form/submit handler | Exists | Gated |
| Event Core POST handler | Exists | Named-action gap |
| Booking action registry | Missing exact action | Blocked |
| BFF exact POST route | Missing | Blocked |
| Deal repository invariants | Exists | Preserve and test |
| Developer evidence requirement | Not required | Resolved by owner |
| UI gate | Closed | Must remain closed until acceptance |
| Integrated acceptance | Not run | Blocked |

### 46.6 Source hashes inspected

- `authz.mjs`: `006b94bb44fda630077c816a888b1940a833ed64`
- `crm-http.mjs`: `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5`
- `event-core-auth-proxy.mjs`: `d8a19833357420f085edf40e91feb2096f6c2bf1`
- `first-slice-crm-runtime.mjs`: `d341aae32f14364ceeb9a5ce78131afd53f73e44`
- `deal-repository.mjs`: `d5564a027db833086b23c24aaef202e6e0348b0c`

**WP-08M exit:** exact remaining booking blockers are confirmed: missing BFF POST allowlist entry and missing Event Core named-action enforcement/registry entry. Existing domain invariants should be reused. No source changes, tests, CI, runtime, browser, database, migrations or deployment were performed.


## 47. WP-08N — Showing → Feedback → Buyer Matching → Booking Evidence Trace

**Scope:** static source trace of the first-release showing-to-booking journey. Agent finance remains deferred under WP-08L. Source baseline: candidate tree `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/`, branch `feature/key-os-phase2-won-milestone-ui`. No runtime/database/tests were executed.

### 47.1 Journey as implemented

1. **Schedule showing.** UI requires at least one concrete property for `eventPurpose='showing'`. Calendar event repository persists the lead, responsible agent, attendees and linked property IDs. It validates property/project/developer availability at scheduling/update time; this is a point-in-time check, not an inventory reservation.
2. **Complete showing.** The event is moved to `completed` only after its scheduled end. Showing schedule/details become terminal/frozen after start; completed/cancelled showings cannot be reopened through ordinary update.
3. **Record attendance.** Agent or manager records `held`, `buyer_no_show` or `other_not_held` after the showing window ends. Manager correction requires a reason and is rejected if downstream interaction/task/property-feedback evidence already uses the result.
4. **Record meeting summary and follow-up.** For a held showing, the responsible agent can record a lead interaction linked to the calendar event and create the next task in one transaction. Repository re-locks the lead/event, verifies lead/contact identity, completed+held status, elapsed showing window and responsible agent. The interaction and task have idempotency checks and audit/outbox writes.
5. **Record per-property reactions.** Responsible agent records `interested`, `considering`, `not_interested` or `wants_another_showing` for each property linked to that showing. Each write is independently idempotent and audited; a correction creates a new version and requires a reason.
6. **Buyer Matching consumes reactions.** Buyer Matching read model joins shortlist items to the latest property feedback for the same lead/property and returns reaction history. Manager and assigned agent can read Buyer Matching under lead scope.
7. **Mark shortlist item presented.** The transition to `presented` requires a completed, held showing containing that property. It does not require a separate reaction record.
8. **Record booking.** Existing booking command creates a deal from the canonical lead and current responsible agent snapshot. It does not require attendance or property-feedback rows. This is intentional under the owner decision that showing freshness is warning-only, not an automatic booking block.

### 47.2 Verified authorization and transport

- BFF allowlist already contains exact UUID-constrained routes for attendance POST, event property-feedback GET and lead/event/property feedback POST. No additional BFF route gap was found for this journey.
- Attendance POST enforces mutation protection and named actions `calendar.event.attendance.record` (agent/manager) and, for manager corrections, `calendar.event.attendance.correct` (manager).
- Property feedback POST enforces mutation protection and `interaction.record_and_followup` on the lead resource. The action is currently agent-only; the repository additionally enforces that the authenticated actor is the showing's responsible agent.
- Property feedback list GET is scoped in the repository to the responsible agent. A manager cannot use this raw event feedback list unless they are the responsible agent; manager can inspect latest reaction/history through Buyer Matching under manager lead scope.
- Event Core runtime constructs and injects the dedicated showing-feedback repository.
- Calendar event create/update, attendance and feedback use existing repositories/tables; no second event engine or feedback store is required.

### 47.3 Data integrity and partial-completion behavior

- Showing identity is tied to lead + calendar event + linked property. Feedback cannot be attached to a different lead or an unlinked property.
- Attendance is a distinct event fact; it is not inferred from interaction outcome.
- General meeting summary/task and each per-property reaction are separate commands, not one atomic multi-property transaction.
- UI records the summary first, then submits property reactions individually. If a later property write fails, the summary and any earlier property writes remain committed; UI retains the saved-summary state and per-property idempotency keys so the user can retry remaining work without repeating the committed summary.
- Each per-property correction is versioned; a correction reason is mandatory. Audit and workflow outbox append occur in the same DB transaction as each feedback write.
- Booking command remains separate and idempotent. A read/refresh failure must not replay a successful booking write.
- Property availability is checked for showing scheduling and Buyer Matching transitions, but KEY OS never reserves or changes developer inventory.

### 47.4 Gaps and risks

**N-01 — Lead timeline omits property-feedback events.** `timeline-scope-repository.mjs` includes interactions, selected audit events and calendar events (including attendance and linked properties), but has no projection branch for `key_calendar_event_property_feedback`. Therefore the lead timeline does not show the actual buyer reaction/correction history. Buyer Matching does show it. This is a projection completeness gap, not missing source data. **P1**: add feedback history to the existing timeline projection only if the product expects the timeline to be the unified activity record; reuse existing feedback rows/audit, do not add another event store.

**N-02 — Feedback write action is semantically generic.** The property-feedback route authorizes `interaction.record_and_followup`, although it writes a property-level feedback fact. The current agent-only grant plus repository ownership checks prevent cross-agent writes, but the action name couples two distinct operations. **P1 hardening**: consider a dedicated named action such as `calendar.event.property_feedback.record` (and explicit correction semantics) in a future source tranche; do not broaden the existing generic action.

**N-03 — Manager raw feedback list is not manager-scoped.** The direct event feedback list is responsible-agent-only; manager can see reaction/history through Buyer Matching, but the direct list's notes and complete correction details are not exposed to manager through that endpoint. **Owner/product clarification only if required**: decide whether manager needs a dedicated scoped review view or Buyer Matching is sufficient. Do not silently relax the repository check.

**N-04 — Booking does not require showing evidence.** This matches the explicit owner decision: showing freshness is warn-only and booking remains manager-only. Do not add a hidden attendance/feedback prerequisite. UI may show a freshness warning and retain the manager's explicit booking confirmation.

### 47.5 Acceptance cases to retain

- Showings cannot complete before their end; attendance cannot be recorded before the end.
- Only responsible agent records interaction summary and property reactions; manager attendance corrections require reason and are blocked after downstream evidence.
- Property feedback rejects mismatched lead/event/property and unlinked properties.
- Same idempotency key + same payload returns same fact; changed payload conflicts.
- Correcting property reaction requires reason, increments version, preserves prior history and writes audit/outbox atomically.
- Buyer Matching returns latest reaction/history for the same lead/property; no feedback from another lead/property may bleed into the shortlist.
- `presented` requires held completed showing for the property; `interested` requires the property to remain available.
- Partial UI submission can be resumed without duplicating summary or already-committed property reactions.
- Lead timeline acceptance explicitly documents whether property-feedback events are expected; if yes, verify new projection coverage.
- Booking can be recorded by manager without a mandatory feedback row or developer attachment; it does not reserve inventory.

### 47.6 Status matrix

| Capability | Source status | First-release interpretation |
|---|---|---|
| Schedule showing with properties | Exists | Preserve |
| Complete showing / freeze details | Exists | Preserve |
| Attendance record/correction | Exists; named actions enforced | Preserve and test |
| Meeting summary + next task | Exists; atomic command | Preserve and test |
| Per-property feedback | Exists; agent-owned and versioned | Preserve and test |
| Buyer Matching consumes feedback | Exists; manager/agent lead scope | Preserve |
| Shortlist `presented` requires held showing | Exists | Preserve |
| Booking requires feedback | Not required by design | Do not add gate |
| Unified lead timeline includes property feedback | Missing | P1 projection decision |
| Dedicated feedback named action | Generic action currently reused | P1 hardening |
| Manager raw feedback detail view | Not available through event list; partial visibility via Buyer Matching | Product decision if required |

### 47.7 Source hashes inspected

- `crm-showing-feedback-repository.mjs`: `dc7856c7abac688eb121cdf28b1bc2a00994de80`
- `crm-calendar-event-repository.mjs`: `72e21232824229de9f28309d8b7ccbfa3f81d4a`
- `crm-calendar-repository.mjs`: `0d7d9787c75a04ffcadbc0c18463c0647e7d1790`
- `crm-repository.mjs`: `216c04990e919ecdb63a2b1439036cad66023152`
- `buyer-matching-repository.mjs`: `0df9f6e01b89e136d6aaec6e7d6aa10a57fb16fa`
- `timeline-scope-repository.mjs`: `e8bd47f528262e2443f24b4ca14c2debab27d715`
- `crm-http.mjs`: `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5`
- `authz.mjs`: `006b94bb44fda630077c816a888b1940a833ed64`
- `event-core-auth-proxy.mjs`: `d8a19833357420f085edf40e91feb2096f6c2bf1`
- `app.js`: `7e3dcb801a00ac942bbe7c1528db919f8aa771db`

**WP-08N exit:** the core showing → attendance → interaction/follow-up → per-property feedback → Buyer Matching → manager booking path exists. The most material first-release gap is timeline visibility of property feedback; booking must remain independent of mandatory feedback evidence per owner decision. Agent finance remains deferred. No source changes, tests, CI, runtime, browser, database, migrations or deployment were performed.


## 48. WP-08O — Booking → Deal Lifecycle → Documents → Commission Basis Trace

**Scope:** static source trace of the post-booking journey, including manager finance only. Agent finance remains deferred under WP-08L. Source baseline: candidate tree `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/`, branch `feature/key-os-phase2-won-milestone-ui`. No runtime/database/tests were executed.

### 48.1 Deal lifecycle

The canonical deal lifecycle repository, HTTP route, BFF allowlist and UI panel all exist.

Canonical progression:
`booking_confirmed → documents_preparation → documents_requested → documents_received → [mortgage_approval] → documents_handed_to_developer → contract_preparation → contract_signed → registration → completed`.
Cancellation is permitted from non-terminal stages; completed/cancelled are terminal. From `documents_received`, the manager can proceed directly to handoff or record mortgage approval first.

- Lifecycle is an append-only event history with sequence number, trusted actor, from/to status, note, signed timestamp and optional evidence attachment.
- Writes are transactionally locked and idempotent; same key/same payload returns prior event, changed payload conflicts.
- Agent may read a deal if current responsible agent or booking-agent snapshot; only current lead owner may write ordinary lifecycle transitions.
- `contract_signed` is manager-only and separately checks `deal.contract.confirm_signed`.
- `signedAt` is mandatory and must be a valid past timestamp (five-minute clock-skew allowance). A contract file attachment is optional, not mandatory.
- Lifecycle never changes property inventory or developer availability.

### 48.2 Document register

The existing document register is a separate checklist/evidence workflow, not the deal lifecycle itself.

- Manager/agent can create document requirements; manager can manage deal-wide, agent write scope is current responsible lead owner. Booking-agent snapshot retains read access only.
- Each item has a required/optional flag, optional responsible employee and due date.
- Item statuses are `needed → requested → received → handed_off → acknowledged`; terminal acknowledged.
- Each transition requires `expectedVersion`, idempotency key and server-side scope check; events and audit records are written in the transaction.
- Attachments can be linked only when they belong to the same deal and are available, clean-scanned, checksummed and scanned.
- The UI explicitly states that document status reflects actions entered by agency staff. KEY OS does not automatically receive developer acknowledgement or legally validate document sufficiency.
- There is no automatic mandatory developer confirmation document or URL at booking. The document checklist is manually populated per deal; no evidence attachment is required to create the booking.

### 48.3 Commission basis and bank reconciliation

The existing manager finance boundary connects a deal to expected commission and later actual receipts:

1. Manager records one commission basis per deal, including deal type, currency, expected commission, confirmation flag, optional partner/terms/date references and one or more evidence attachment IDs.
2. Source requires expected commission to be confirmed and at least one valid clean-scanned attachment belonging to that deal. This is a **commission-basis control after booking**, not a developer-confirmation requirement for booking.
3. Manager can add/revoke commission evidence through separate named actions; revocation requires a reason and is serialized against receipts/allocations.
4. Commission receipt movement is not treated as reconciled until there is a confirmed commission basis with valid active evidence. Bank evidence reconciliation remains a separate fact.
5. Agent allocation/payout and other finance commands remain manager-only in this release. No agent finance workspace or agent finance permissions are included.

Important product distinction:
- Booking confirmation: manager records the external developer confirmation; no link/document/attachment required.
- Contract signed: manager records a factual signed timestamp; contract copy is optional.
- Commission basis: expected commission amount must be supported by at least one clean-scanned deal attachment before the basis can be recorded/reconciled.

### 48.4 Reachability and release risk

- Event Core contains the lifecycle and document HTTP routes.
- Local Admin BFF allowlist contains exact UUID-constrained lifecycle GET/POST and document list/detail/transition/attachment routes.
- UI contains the lifecycle panel, document checklist, upload/scan and link-to-requirement flows.
- Manager finance UI contains deal-finance drilldown; the finance read model exposes commission basis, active/revoked evidence, deal expenses and related movements.
- However, the active Event Core `server.mjs` calls `readEmployeeAuthConfig` and mounts CRM/auth only when `KEY_OS_AUTH_ENABLED=true`. If the flag is absent or false, CRM/auth handlers are not mounted. If true, all Argon2, rate-limit, session and allowed-origin parameters are mandatory; startup fails closed if any are missing.
- Local Admin proxy mode also requires the paired Event Core URL/origin configuration; otherwise the candidate follows its separate local JSON runtime path. A local demo path is not canonical acceptance.
- Thus source-level existence/reachability through route code is not proof of an enabled canonical runtime. The auth/config/DB/attachment-storage startup and protected-route acceptance gate remains P0 and must be evidenced before any first-release claim.

### 48.5 Gaps and implementation priorities

**O-01 — Document checklist is manually authored.** No standard per-deal document template/automatic checklist population was established in this trace. The UI allows manager/agent to add requirements one by one. **P1 product/operations decision:** whether first release needs a small configurable checklist template per deal type/project. Do not invent legal requirements or make every item mandatory by default.

**O-02 — Staff-entered acknowledgement can be mistaken for developer-confirmed acknowledgement.** Status `acknowledged` is a staff-entered fact; no developer-side integration or external verification exists. The UI already explains this. Keep labels and reports explicit about who recorded the fact and when; do not imply automatic developer confirmation.

**O-03 — Commission evidence is stricter than booking evidence by design.** Keep these gates distinct in UI, docs and acceptance tests. A booking can exist without developer attachment; commission basis/receipt reconciliation cannot be treated as confirmed without its required clean evidence.

**O-04 — Lifecycle/UI transition matrix must stay identical.** Repository, HTTP validation, UI choices and acceptance matrix must share the same transition graph. In particular, only managers can mark `contract_signed`; signedAt is mandatory; attachment is optional. Verify stale-version, duplicate and role-denial cases.

### 48.6 Acceptance cases

- Manager-only booking creates exactly one canonical deal from lead/contact/current responsible agent snapshot; no inventory mutation.
- Deal lifecycle starts at `booking_confirmed`; no lifecycle history is inferred from document checklist.
- Agent cannot write lifecycle or document requirements after lead reassignment; booking-agent snapshot is read-only historical access.
- Manager can move through permitted lifecycle transitions; invalid/skipped transitions conflict; terminal stages cannot reopen.
- Non-manager cannot mark `contract_signed`; manager must supply signedAt; optional attachment may be omitted.
- Document checklist transitions follow the strict graph, expectedVersion and idempotency; invalid stale writes conflict.
- Acknowledgement remains staff-entered; audit history identifies actor/time; no claim of external developer verification.
- Attachment link rejects other-deal, pending, quarantined, unscanned, checksum-missing or non-clean files.
- Booking is allowed without developer evidence attachment; commission basis creation requires confirmed expected commission and at least one clean scanned deal attachment.
- Commission receipt reconciliation fails closed without confirmed basis/valid active evidence; evidence revocation and receipt reconciliation serialize safely.
- CRM/auth startup is not accepted unless explicit auth flag, all security parameters, canonical Event Core runtime, DB/schema and attachment storage/scanner configuration are verified.

### 48.7 Source hashes inspected

- `deal-lifecycle-repository.mjs`: `797af558e4955d9c409fe42bea3d4ab4a1829c76`
- `deal-document-register-repository.mjs`: `d55e3fbd33357f8fbbacf3f8b44fc20e649f6efe`
- `deal-repository.mjs`: `d5564a027db833086b23c24aaef202e6e0348b0c`
- `crm-http.mjs`: `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5`
- `authz.mjs`: `006b94bb44fda630077c816a888b1940a833ed64`
- `first-slice-crm-runtime.mjs`: `d341aae32f14364ceeb9a5ce78131afd53f73e44`
- `server.mjs`: `4037580dff511ea7193c3b73133cfbe00c733242`
- `employee-auth-config.mjs`: `db4b426e69c0e9fb64cf6f32790b2d6d4e6aff40`
- `finance-repository.mjs`: `0852dd35156fd88548cd4567dda41528fb8a18c8`
- `finance-read-model.mjs`: `307785670871ec801ba99c0540650fb21f559b9f`
- `event-core-auth-proxy.mjs`: `d8a19833357420f085edf40e91feb2096f6c2bf1`
- `app.js`: `7e3dcb801a00ac942bbe7c1528db919f8aa771db`

**WP-08O exit:** post-booking lifecycle, document register and manager commission-basis flows are present in source and wired through Event Core/BFF/UI. No developer evidence is required for booking; contract copy is optional; commission-basis evidence remains mandatory for finance integrity. The highest release blocker is proving canonical auth/CRM runtime startup and protected-route acceptance. Agent finance remains deferred. No source changes, tests, CI, runtime, browser, database, migrations or deployment were performed.


## 49. WP-08P — Canonical Runtime Activation and Attachment Infrastructure Gate

**Scope:** static startup/configuration trace for the first release. Agent finance remains deferred. Source baseline: candidate tree `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/`, branch `feature/key-os-phase2-won-milestone-ui`. No runtime or deployment environment was inspected.

### 49.1 Runtime activation is explicitly opt-in

**Event Core**
- `server.mjs` calls `readEmployeeAuthConfig(process.env)`.
- `KEY_OS_AUTH_ENABLED` absent or `false` returns no auth config. In that case `authRuntime` and `crmRuntime` remain null, and `createKeyHttpServer` receives `crmHandler: null`, `employeeLoginHandler: null` and `employeeLogoutHandler: null`.
- CRM/auth endpoints are therefore not mounted in the default candidate startup. This is not a code-path failure; it is an explicit fail-closed release gate.
- With `KEY_OS_AUTH_ENABLED=true`, startup requires the complete security configuration. Missing/invalid values throw and prevent startup; no insecure defaults are guessed.

Required auth configuration keys:
- Argon2: `ARGON2_MEMORY_COST_KIB`, `ARGON2_TIME_COST`, `ARGON2_PARALLELISM`, `ARGON2_HASH_LENGTH`, `ARGON2_SALT_LENGTH`.
- Rate limiting: `LOGIN_RATE_LIMIT_HMAC_SECRET` (minimum 32 UTF-8 bytes), `LOGIN_RATE_LIMIT_WINDOW_SECONDS`, `LOGIN_RATE_LIMIT_MAX_ATTEMPTS`, `LOGIN_RATE_LIMIT_BLOCK_SECONDS`, `LOGIN_RATE_LIMIT_RETENTION_SECONDS`, `LOGIN_RATE_LIMIT_PRUNE_BATCH_SIZE`.
- Sessions: `AUTH_SESSION_IDLE_TIMEOUT_SECONDS`, `AUTH_SESSION_ABSOLUTE_LIFETIME_SECONDS`.
- Origins/body/token limits: `AUTH_ALLOWED_ORIGINS` (HTTPS origins only), `AUTH_LOGIN_MAX_BODY_BYTES`, `AUTH_CREDENTIAL_COMPLETION_MAX_BODY_BYTES`, `AUTH_CREDENTIAL_TOKEN_TTL_SECONDS`.
- Credential email relay is optional, but if any relay field is configured, all of `AUTH_CREDENTIAL_MAIL_RELAY_URL`, `AUTH_CREDENTIAL_MAIL_RELAY_TOKEN` and `AUTH_PUBLIC_APP_ORIGIN` must be supplied, and the public origin must be in `AUTH_ALLOWED_ORIGINS`.

**Local Admin**
- `KEY_EVENT_CORE_URL` and `KEY_EVENT_CORE_ORIGIN` must be supplied together or both omitted.
- If both are omitted, Local Admin initializes `LocalJsonRepository` + `KeyOsService`; `/api/runtime` reports `LOCAL_DEMO_ONLY`, and the production-connected flag is false.
- If both are supplied, Local Admin disables demo API and forwards only the explicit CRM/auth allowlist through the BFF.
- BFF requires Event Core URL to be loopback-only and Event Core origin to be an exact HTTPS origin. It forwards cookies/CSRF only through the controlled allowlist.
- Canonical first-release acceptance must use paired Event Core URL/origin and protected Event Core handlers; local JSON/demo acceptance is not evidence of canonical CRM readiness.

### 49.2 Private attachments are disabled by default

- `createAttachmentStorageFromEnv` reads `KEY_ATTACHMENT_S3_ENABLED`; absent/false returns an explicitly disabled S3-compatible adapter.
- When enabled, bucket and region are required; access key and secret must be supplied as a pair; optional endpoint must use HTTPS in production (HTTP loopback only in non-production).
- `createAttachmentScannerFromEnv` returns no scanner when storage is disabled. When storage is enabled, `KEY_ATTACHMENT_CLAMAV_HOST` is mandatory; port defaults to 3310 and timeout to 120000 ms.
- Local Admin CSP upload origins are configured separately by `KEY_OS_ATTACHMENT_UPLOAD_ORIGINS` (comma-separated HTTPS origins). If direct signed uploads are used, the actual storage origin must be allowed by the browser's connect-src policy.
- Attachment repository rejects linking files unless they are available, clean-scanned, checksummed and scanned. It also enforces parent/deal scope.
- Therefore, enabling CRM/auth alone does not make document upload available. The private S3-compatible store, ClamAV scanner, browser upload origin and attachment lifecycle must be configured and verified.
- Manager commission-basis creation requires at least one valid clean-scanned attachment belonging to the deal. With attachment storage/scanning disabled, this finance workflow cannot reach its intended acceptance state.

### 49.3 First-release infrastructure readiness matrix

| Gate | Required state | Source-level default | Acceptance evidence needed |
|---|---|---|---|
| Event Core DB | Canonical PostgreSQL + approved schema/recovery baseline | Required DB URL; actual environment unknown | Isolated DB, schema version, backup/restore proof |
| Employee auth + CRM | `KEY_OS_AUTH_ENABLED=true` + all required security config | Disabled unless explicitly enabled | Startup proof, login/session/CSRF/origin tests |
| Local Admin BFF | Both Event Core URL and HTTPS origin | Local demo if both omitted | Runtime mode reports Event Core auth; route allowlist tests |
| Attachment storage | Private S3-compatible store enabled | Disabled | Upload/download/retention/access tests |
| Malware scanner | ClamAV reachable when storage enabled | Not created when storage disabled | Clean/infected/timeout/retry/quarantine evidence |
| Commission evidence | Clean scanned deal attachment | Required by finance basis command | Positive/negative deal-scope and revoked-evidence tests |
| External developer inventory | Separate source of truth | Not modified by KEY OS | No inventory write side effects |

### 49.4 Recommended next execution order (planning only)

1. Owner/operations provide the canonical environment and hosting topology; do not infer secrets or production origins.
2. Confirm PostgreSQL isolation, migration baseline, backup and restore plan.
3. Prepare the auth configuration manifest by key name only; secrets remain in the secret manager, never in the repository or PR.
4. Configure the Event Core URL/origin pair and verify the BFF allowlist in a controlled environment.
5. Provision private attachment storage and ClamAV; configure allowed upload origin.
6. Verify protected auth, CRM, deal, document and manager-finance routes using the integrated acceptance matrix.
7. Only after these gates pass, consider opening the booking UI gate and internal pilot.
8. Keep deploy and production enablement as separate owner-approved gates.

### 49.5 Security and scope guardrails

- Never commit secrets, credentials, connection strings, signed URLs, session cookies or CSRF values.
- Do not use the local JSON runtime for canonical acceptance.
- Do not disable auth or malware scanning to make a demo pass.
- Do not allow clean-file status to be supplied by the browser; it is server/scanner-owned.
- Do not make developer evidence mandatory for booking; the commission-basis attachment is a separate downstream financial control.
- Do not add agent finance. Existing manager finance remains manager-only.
- No changes to Event Core startup, Local Admin, storage/scanner, schema, CI, tests, database or deployment were made in this work packet.

### 49.6 Source hashes inspected

- `server.mjs` (Event Core): `4037580dff511ea7193c3b73133cfbe00c733242`
- `employee-auth-config.mjs`: `db4b426e69c0e9fb64cf6f32790b2d6d4e6aff40`
- `http-server.mjs`: `6d0117d79269da7bb979d45274bb612ef4859f85`
- `server.mjs` (Local Admin): `dafc906d9b51ff845a49f667e6a9bdebaac34c11`
- `event-core-auth-proxy.mjs`: `d8a19833357420f085edf40e91feb2096f6c2bf1`
- `attachment-storage-runtime.mjs`: `6add43e9c3e949ccfc0dc1ad1132223c26d388f7`
- `attachment-scanner-runtime.mjs`: `440e9f1ea65a88dc53a52fdf135bd6e97e1e21ce`
- `crm-attachment-repository.mjs`: `a6416cce63aa179b3a1bd31d10fd8fc029f14fa7`
- `finance-repository.mjs`: `0852dd35156fd88548cd4567dda41528fb8a18c8`

**WP-08P exit:** the canonical runtime and attachment prerequisites are explicit. Source code is present, but default startup is demo/local or CRM/auth-disabled unless the owner-provided environment activates the protected Event Core path. Private attachment storage/scanning is separately opt-in and required for commission-basis evidence. This packet defines readiness checks; it does not assert that any environment is configured or deployed.


## 50. WP-08Q — Sales Analytics, Signed-Contract KPI and Finance Outcome Reconciliation

**Scope:** static trace of manager analytics and KPI from booking through signed contract, operational completion and manager finance. Agent finance remains deferred. No tests, runtime, database or deployment were executed.

### 50.1 Existing manager analytics

The source contains three distinct manager-facing layers:

1. `crm-sales-analytics-repository.mjs` calculates sales cohorts and deal lifecycle outcomes.
2. `crm-widget-aggregation-repository.mjs` combines sales + marketing analytics, comparison periods, sources/campaigns, agent activity and funnel metrics.
3. `agent-kpi-repository.mjs` stores versioned monthly targets and calculates actuals for the configured KPI set.

All three repositories validate an active manager principal. Event Core routes exist; the Local Admin BFF allowlist includes the read-only sales analytics, widget dashboard and KPI GET endpoints.

Sales cohort semantics:
- Leads are grouped by `received_at` in the selected period.
- Deals linked to those leads and booked before period end are counted; one lead can produce multiple bookings, so `leads_with_booking` and `bookings` are intentionally different counts.
- `won_deals` is based on the first `contract_signed` lifecycle event using `signed_at` as the business milestone date, falling back to event creation time for older records.
- Current stage/bottleneck uses the last lifecycle event recorded before the period end.
- `completed_deals` means the terminal operational `completed` stage, not merely a signed contract.
- Agent outcome attribution uses immutable `booking_agent_id`; activity/first-response metrics use the actor who recorded the interaction.
- Stage durations, transition rates, active-stage age, cancelled and active bookings are available.
- Showing activity is a separate appointment cohort, explicitly not treated as lead-to-booking conversion.

### 50.2 KPI semantics and current write gate

- KPI target metrics currently support: `leads_received`, `first_responses`, `average_first_response_hours`, `meetings_logged`, `bookings`, `completed_deals`, `completed_tasks`.
- KPI actuals for `bookings` use booking date; `completed_deals` use the first recorded transition to `completed`. There is no separate `contract_signed` / `won_deals` target metric.
- The manager KPI UI contains a plan form and submits POST `/api/crm/kpi/plans`; Event Core validates and supports the POST with mutation protection and idempotency.
- The global UI write gate explicitly disables `#crmKpiPlanForm` until write permission is approved. The Local Admin BFF allowlist exposes `/api/crm/kpi/plans` GET only, not POST. Thus plan creation is deliberately not reachable from the canonical browser path at present. Do not remove the gate or add POST to the BFF without a separate authorization decision.
- KPI plan versioning preserves earlier versions; current performance uses the latest version for each agent/month. Missing actual observations remain null rather than silently becoming zero.

### 50.3 Analytics-to-finance boundary

The sales/widget aggregation repository does **not** query the finance read model/repository. Its headline metrics cover leads, bookings, completion, cancellation, response time, source attribution and showing activity. It does not expose:
- signed-contract count as a dedicated headline metric in the widget aggregation output (the underlying sales repository calculates `won_deals`, and stage/agent breakdowns expose `contract_signed`/won state);
- expected commission / confirmed commission basis;
- commission accrual, actual receipt, agent allocation or payout;
- bank movement, reconciled/unreconciled amount or refund;
- deal-level commission evidence validity.

The manager finance workspace and deal-finance drilldown are separate read paths. This is consistent with the boundary that KEY OS does not execute bank transfers, and does not imply a missing bank integration. It does mean the manager must move between Sales Analytics and Finance to answer “how many deals signed/completed, and what financial result is confirmed/received/reconciled?”

**Recommended product direction (P1, not a new ledger):** add a manager-only finance outcome summary to the existing manager dashboard/read model, sourced from existing finance repositories and canonical deal IDs. Keep sales milestones and finance facts separate fields/sections; never infer received money from signed contract, commission basis or payout record. Show at minimum:
- signed contracts and operationally completed deals;
- confirmed expected commission basis;
- accrued/recognized commission, only if the existing accounting contract defines it;
- actual bank-reconciled receipts;
- agent payout records separately from bank movement/reconciliation;
- refunds/reversals and unmatched movements;
- counts/amounts with missing or revoked evidence.

This is an integration of existing read models, not a second finance ledger, and must preserve manager authorization and existing deal scope.

### 50.4 Findings and priorities

**Q-01 — Signed-contract milestone is calculated but not promoted to dashboard headline.** The sales repository calculates `won_deals`; widget aggregation does not include it in `metrics` or the period comparison metrics. Stage counts and agent outcome tables still expose `contract_signed`/won. **P1:** add explicit signed-contract count and signed-contract conversion to the existing widget aggregation, retaining the current distinction from operational completion.

**Q-02 — KPI plans cannot currently be saved from the browser.** UI is intentionally gated; BFF POST is absent, while Event Core handler exists. **P1/owner authorization:** approve or continue to defer KPI plan writes. If approved, add exact BFF POST with mutation/CSRF protection and keep the UI gate closed until acceptance. Do not infer approval from the existence of the Event Core handler.

**Q-03 — Sales and finance outcomes are separate.** No financial values are joined into the sales widget. **P1 product decision:** whether the manager's first-release dashboard needs a read-only financial outcome section. If yes, compose existing manager finance read model; do not duplicate ledger or expose agent self-finance.

**Q-04 — Metric dictionary needs explicit milestone definitions.** “Won”, “signed”, “completed”, “commission basis confirmed”, “accrued”, “paid out” and “bank-reconciled” must remain distinct in labels, targets, reports and exports. KPI `completed_deals` must not be relabelled as signed contracts.

### 50.5 Acceptance cases

- A lead with two bookings increments one `leads_with_booking` and two `bookings`.
- Booking increments booking count only; it does not increment signed-contract or completed count.
- A manager-recorded `contract_signed` increments signed/won metrics by `signed_at`, not by booking date or the time the event was later entered.
- Operational `completed` increments completed metrics separately.
- Cancellation is not counted as signed or completed; it remains visible as cancellation.
- Agent outcome attribution follows immutable booking-agent snapshot after lead reassignment; first-response attribution follows interaction actor.
- KPI `bookings` and `completed_deals` use their documented event dates and never conflate signed milestone with operational completion.
- KPI missing observations remain null; zero target behavior and lower-is-better response-time behavior are explicit.
- KPI plan writes remain blocked until owner permission, exact BFF POST, UI gate and acceptance evidence are all approved.
- Manager finance summary reconciles to the existing deal-finance read model and bank evidence; no amount is inferred from a sales stage.
- Agent role cannot access manager analytics or manager finance outcomes.

### 50.6 Source hashes inspected

- `crm-sales-analytics-repository.mjs`: `659397ecb40fb9f8252bbe8e5b014e32fa3744ca`
- `crm-widget-aggregation-repository.mjs`: `a04f7c992fe686c23f1b5b8272cf1e434dd59340`
- `agent-kpi-repository.mjs`: `321be6fd64d16c90bffac2ba37c2aceb5457ef00`
- `crm-http.mjs`: `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5`
- `first-slice-crm-runtime.mjs`: `d341aae32f14364ceeb9a5ce78131afd53f73e44`
- `event-core-auth-proxy.mjs`: `d8a19833357420f085edf40e91feb2096f6c2bf1`
- `app.js`: `7e3dcb801a00ac942bbe7c1528db919f8aa771db`

**WP-08Q exit:** manager sales analytics is substantially present and read-routed; signed contracts and operational completions are distinct in the underlying source. Two deliberate/incomplete boundaries remain: KPI plan writes are gated and lack BFF POST, and the dashboard does not present finance outcomes alongside sales milestones. Agent finance remains out of scope. Documentation only; no source changes or execution.

## 51. WP-08R — Manager Operating Loop: Daily Control, Team Workload, Signals and Decisions

**Scope:** static trace of the manager operating loop across operations overview, notifications/inbox, sales analytics, KPI plans, finance and workflow controls. Agent finance remains deferred. No runtime, DB, tests or CI were executed.

### 51.1 Existing manager workspace composition

The UI has distinct work areas:
- Operations overview: team workload, overdue tasks, tasks due within 24 hours, unassigned leads and leads without registered outbound contact for 48+ hours.
- Notifications inbox: assignments/reassignments, task changes, due tasks, meetings/showings, first response, no-show follow-up, manager operational signals and KPI pace deviations.
- Sales/marketing analytics: lead cohort, booking, signed/won, completion, cancellation, stage, source/campaign and activity measures.
- KPI planning/performance: monthly targets and actuals; plan-write UI is gated and BFF POST is absent.
- Finance: separate manager workspace and deal drill-down, with finance facts distinct from sales lifecycle.
- Workflow controls: automation rules and workflow engine are separate; current engine UI describes explicit/manual processing of CRM journal events, internal notifications only, no background scheduler, no customer messaging and no automatic lead assignment.

The UI composes operations, KPI and sales panels in the analytics workspace; inbox is separately toggled. These are separate read requests and state slices, not a single atomic dashboard snapshot.

### 51.2 Existing daily-control capabilities

**Team workload**
- Manager-only repository aggregates active agents, assigned leads, open tasks, overdue tasks and tasks due in the next 24 hours.
- Workload ordering prioritizes overdue tasks, then open tasks, assigned leads and name.
- No arbitrary threshold labels such as “overloaded” are applied; the UI presents counts.

**Attention queue**
- Repository returns up to 100 open tasks with due time before now + 24 hours, including overdue items, task title/description, contact name, lead status, agent and due timestamp.
- UI renders task, contact, responsible agent, due date and overdue/due-soon state.
- This is actionable visibility, but it exposes individual task/contact details through the broad manager overview. It conflicts with the earlier D-07 decision that the overview should not return individual task rows. Treat this as a permission/data-minimization gap, not as a reason to remove the manager's ability to inspect a task through a separately scoped task detail path.

**Operational signals**
- Overdue tasks, due within 24 hours, unassigned leads and leads without an outbound interaction in 48+ elapsed wall-clock hours are calculated server-side.
- The 48-hour signal is explicitly based on registered outbound interactions, not proof that the agent actually contacted the buyer. It is not business-hours aware and should not be described as a working-time SLA.

### 51.3 Inbox and alert semantics

- Notifications are assembled at read time from CRM audit events, task/event queries, meeting/showing data, workflow notifications, operational overview and KPI plan performance.
- Read receipts are persisted per user; marking a notification read does not mutate a CRM record.
- Manager receives team-level operational and KPI signals; agent notifications are scoped to their assignment/task/meeting/showing events and own KPI rows.
- KPI below-plan checks compare actual-to-date against a straight-line calendar-day target pace; this is a warning heuristic, not a forecast and not a working-day-adjusted target.
- Notification list is a bounded latest-items feed, not a durable event journal. Some operational notification keys are date-based, so repeated GETs on the same day refer to the same signal key.
- Current markRead endpoint stores a user-scoped receipt for the supplied key; it does not re-run the full notification query to prove the key is still present. It cannot change CRM domain state, but strict notification-key validation is a possible hardening item.

### 51.4 Manager operating loop — what is and is not closed

| Loop step | Existing capability | Status |
|---|---|---|
| See team workload | Agent workload and task counts | Exists and reachable in source |
| Detect overdue/due-soon work | Aggregate signals + task queue | Exists; queue data scope needs correction |
| Detect unassigned/stale leads | Aggregate signals + inbox alert | Partial; “48h” is wall-clock and interaction-log based |
| Open and resolve the underlying record | Existing scoped CRM task/lead detail and commands | Separate workflow; not atomic with dashboard |
| See appointments and showing outcomes | Calendar/showing and inbox events | Exists in separate workspace/read paths |
| See sales funnel and stage outcomes | Sales analytics | Exists; signed headline gap documented in WP-08Q |
| Compare target to actual | KPI performance | Read path exists; plan write intentionally gated |
| See confirmed financial outcome | Manager finance workspace/deal drilldown | Exists separately; not composed into operations summary |
| Execute automation | Workflow engine manual processing | Partial; no background scheduler/customer messaging/auto-assignment |
| Verify that a command refreshed all affected panels | Per-loader request guards, no universal verified invalidation bus | Partial; see WP-08E through WP-08Q |

### 51.5 Findings and priorities

**R-01 — Manager overview returns individual task rows.** This conflicts with D-07 and the previously recorded data-minimization requirement. **P0 authorization/data-scope correction:** remove detailed task rows from the broad operations overview; retain aggregate counts and a separate authorized, bounded task drill-down. Do not solve this by exposing all tasks in the manager dashboard.

**R-02 — 48-hour stale-lead signal is not an SLA.** It uses elapsed wall-clock time and absence of an outbound interaction row. **P1 metric correction:** either rename to “no registered outbound interaction for 48+ elapsed hours” and retain as a simple operational flag, or implement an explicitly approved working-hours calendar and SLA policy. Do not silently label it “untouched” or “overdue”.

**R-03 — Manager dashboard is a set of independently loaded projections.** A successful mutation can update one visible panel while other panels retain prior values until separately reloaded. **P1:** finish the existing typed projection dependency/invalidation registry from WP-08E; do not introduce a new event engine or cache service. Read refresh failure must never replay the write.

**R-04 — No single daily decision view.** Operations, inbox, sales, KPI and finance each answer a different question, and finance is not summarized alongside signed/completed sales outcomes. **P1 product integration:** compose existing read models into a manager-only “Today / Team / Sales / Finance / Decisions” view. Each tile must link to the authoritative existing record/workspace; show generated-at/freshness per projection and visibly distinguish missing/stale data from zero.

**R-05 — KPI pace alerts are calendar-day heuristics.** They can be misleading for part-time schedules, non-working days, onboarding or seasonal targets. **P1:** add explicit plan period/pace policy only after owner approves whether targets are calendar-day, working-day or milestone-based. Do not infer agent schedules.

**R-06 — Workflow automation is not autonomous operations.** The current UI describes manual processing and internal notifications only. **P1 scope clarity:** keep controls labeled as preview/manual processing until a separately approved scheduler, retry/dead-letter and external-channel contract exists. Do not imply background automation is active.

**R-07 — Notification receipts are user-scoped but key existence is not revalidated.** **P2 hardening:** validate keys against the current allowed notification namespace or make receipts reference stable persisted notification records if durable notifications become a product requirement. Do not create a second event log merely to harden read receipts.

### 51.6 Proposed manager daily screen contract

Compose, do not duplicate, existing sources:

1. **Today:** overdue tasks, due in 24h, unassigned leads, appointments today, no-show follow-ups, failed/pending evidence and stale projection warnings.
2. **Team:** per-agent assigned leads/open/overdue tasks, response-time distribution, meetings/showings and workload trend; no raw task/contact PII in aggregate cards.
3. **Sales:** leads, bookings, signed contracts, completed deals, cancellations, stage bottlenecks and conversion with cohort/time definitions.
4. **Finance:** confirmed commission basis, valid/revoked evidence, recognized/accrued amounts only where accounting contract defines them, actual bank-reconciled receipts, payouts, refunds and unmatched movements. Keep finance manager-only.
5. **Decisions:** explicit actionable exceptions with owner, source record, age, severity and next allowed command. The screen recommends attention; it does not autonomously reassign, close, approve or pay.

Each section must display its own generatedAt, period and source. Cross-panel figures must reconcile by canonical IDs and date semantics; do not imply a globally consistent snapshot unless one is actually implemented.

### 51.7 Acceptance cases

- Manager overview returns only permitted aggregate workload/signal fields; no individual task title, description, contact name or row list.
- Manager can open a task only through the separately authorized task list/detail route with correct scope and pagination.
- 48-hour signal counts only the documented outbound interaction condition and is labeled elapsed wall-clock; working-hours SLA is not implied.
- An overdue task appears consistently in aggregate count, authorized queue and inbox, with no duplicate command side effects.
- Notification read receipt affects only the current actor and never changes task/lead/meeting state.
- KPI pace warning labels calendar-day heuristic and handles missing actuals as unknown, not zero.
- Dashboard tiles show source timestamp, period and stale/error state independently.
- Booking, signed contract, completion, commission basis, accrual, payout and bank-reconciled receipt remain distinct.
- Finance tiles are manager-only; agent finance stays deferred.
- Manual workflow preview/run is never presented as a background scheduler or customer notification.
- Every successful command refreshes affected visible projections according to the existing dependency registry; failed refresh does not replay the command.

### 51.8 Source hashes inspected

- crm-operations-repository.mjs: b95db020ce2120c0f5058f2c2b8cf58deade4684
- crm-notification-repository.mjs: 6f76191f4c27820c69f451bcbfe5a7267dca915b
- agent-kpi-repository.mjs: 321be6fd64d16c90bffac2ba37c2aceb5457ef00
- crm-http.mjs: ed3f2ce6ee4513592784314d8d68edfa4a9b7db5
- event-core-auth-proxy.mjs: d8a19833357420f085edf40e91feb2096f6c2bf1
- app.js: 7e3dcb801a00ac942bbe7c1528db919f8aa771db

**WP-08R exit:** the core manager operating loop exists across separate read models and workspaces, but it is not yet a unified, freshness-aware decision surface. The broad operations endpoint leaks individual task rows against D-07; the 48-hour signal is a wall-clock interaction-log heuristic; projection freshness and finance composition remain incomplete. The next implementation-ready priority is to correct the overview data contract, then compose the existing projections into a manager-only daily screen. This is a documentation finding and recommendation only; no source code, permission registry, BFF route, UI, test, database or deployment was changed.

## 52. WP-08S — Agent Management, Lead Assignment, Task Handoff and Daily Work Control

**Scope:** static source trace of manager-to-agent operations, assignment and reassignment, task scope/status, team calendar and UI write gates. This is a source/documentation audit only. No tests, runtime, DB, CI or deployment were executed.

### 52.1 Employee directory and assignment capability

- `GET /api/crm/agents` is manager-only, bounded to 1–100, and additionally checks named action `lead.assign`.
- The employee directory returns active agent IDs, display names, email and credential activation timestamp. It does not expose inactive employees as assignable recipients.
- Named-action policy grants `lead.assign` and `lead.reassign` to managers only.
- Lead assignment uses the exact per-lead route `/api/crm/leads/:leadId/assignment`; BFF allowlist includes GET preview and POST command with UUID-constrained lead ID and no query parameters.
- The Event Core runtime resolves the trusted server-session principal. The repository separately requires an active manager session, active manager DB row and named action. Client JSON cannot choose the actor.
- Assignment command requires target agent, expected current assignee, expected lead assignment version, request ID, optional reason and optional task handoffs. Unknown body fields are rejected at HTTP boundary.

### 52.2 Reassignment and task handoff invariants

The reassignment path is unusually strong at the domain level:
1. Manager previews current assignee, lead version and every open task's assignee/version.
2. UI requires a reason for reassignment and asks the manager to choose the destination of each open task separately.
3. Command locks actor/recipient rows in stable order, then locks the lead and its complete open-task set.
4. It rejects stale lead versions, stale task versions, changed open-task sets, inactive/non-agent lead recipients and ineligible task recipients.
5. Lead reassignment, task handoffs, assignment history, audit events and idempotency result are committed in one transaction.
6. Same actor/request ID/payload returns the previous result; changed payload conflicts.
7. Initial assignment is intentionally simpler: an unassigned lead cannot carry task handoffs through this command. If the preview unexpectedly contains tasks or an assignee, UI refuses and requires a separate path.

The runtime currently supplies task-recipient eligibility as active agent only. The repository keeps this as an explicit injected policy rather than silently accepting arbitrary recipients.

### 52.3 Important release gate: UI assignment controls are disabled

Although the assignment API, BFF route, named actions and repository command exist, `CRM_UNAPPROVED_WRITE_GATES` currently disables both `[data-crm-assign]` and `[data-crm-reassign]` in the UI. The UI message explicitly says the controls remain disabled until BFF and Event Core integration acceptance is complete.

Therefore the correct status is **source-present, UI-gated, not accepted for operational use**. Do not remove the gate merely because the route and repository exist. The command needs Gate B authorization and end-to-end acceptance under the canonical Event Core runtime before the UI control is enabled.

### 52.4 Task ownership and manager visibility

- Agent task list/detail reads are intentionally agent-only.
- Agent read scope is: task assigned to the agent OR current responsible agent of the linked lead. The lead join is mandatory; standalone tasks are excluded.
- Agent status mutation requires task-assignee scope and only permits terminal transitions `open → completed` or `open → cancelled`; reopening is rejected. Mutation is audited transactionally.
- Task details can be edited through a separate record command, but that is not equivalent to changing task assignee.
- Manager can see team task aggregates in operations overview and calendar entries with an assignee filter. However, the current task detail/list API is agent-only, and the operations endpoint returns detailed task rows against D-07 (already recorded as R-01 in WP-08R).
- Manager task reassignment is only supported as part of lead reassignment's explicit handoff list. No separate manager task-reassignment route/command was found in the inspected route inventory.

**Finding S-01 — manager task control is incomplete. P1.** After correcting the broad operations endpoint under WP-08R, manager needs a separately scoped, paginated task queue/detail path and a dedicated task reassignment command if product requires managers to reassign individual tasks independently of lead ownership. Do not broaden the agent-only `/api/crm/tasks` routes or use generic record PATCH for assignment.

### 52.5 Calendar and showing management

- Manager calendar supports assignee filtering; the repository validates selected assignee is an active agent.
- Calendar read model merges task due dates, interactions and bookings; calendar-event repository supplies meetings/showings. Pagination uses a scope-bound cursor.
- Manager can create calendar meetings/showings and can set a responsible agent for a showing. A showing requires at least one concrete property; it does not reserve inventory.
- Calendar event update checks record scope, optimistic version and terminal/frozen showing rules. Only manager may change the responsible agent on a showing.
- Agent can update their own responsible showing while scheduled and before its start; showing details freeze at start. Attendance is recorded after completion/end; manager corrections require a reason and downstream-evidence safeguards.
- BFF allowlist contains calendar GET, event POST, event PATCH, attendance POST, response POST and feedback/recontact paths. This makes the calendar transport surface more complete than manager task queue management.
- Calendar, attendance and feedback remain separate domain operations. Event scheduling is not proof of attendance or a completed meeting.

### 52.6 Operational decision matrix

| Manager action | Source capability | Current readiness |
|---|---|---|
| View active assignable agents | Directory + manager named action | Present |
| Assign an unassigned lead | Preview + transactional command | UI gated; not accepted |
| Reassign lead with task handoffs | Versioned preview + atomic transaction | UI gated; not accepted |
| Reassign one task independently | No dedicated manager command found | Missing / owner scope decision |
| Read agent task list/detail | Agent-only endpoints | Not a manager capability |
| See team task counts | Operations aggregate | Present, but overview detail leak must be corrected |
| Filter calendar by agent | Manager calendar query | Present |
| Create/update meeting/showing | Calendar commands | Present in source; canonical runtime acceptance still outstanding |
| Change showing responsible agent | Manager-only repository rule | Present in source; acceptance outstanding |
| Correct showing attendance | Manager-only correction with reason | Present in source; acceptance outstanding |
| Change agent KPI targets | UI write gate + no BFF POST | Intentionally deferred pending separate permission decision |

### 52.7 Priorities and acceptance requirements

**S-01 — Manager task queue/detail and standalone task handoff. P1.** Design explicit manager-scoped read and assignment contracts. Enforce named actions and resource scope in Event Core, exact BFF allowlist, optimistic version, idempotency, audit and atomic update. Preserve agent's own task scope and terminal status graph.

**S-02 — Assignment UI gate. P0 release gate, not a missing implementation.** Keep both assignment controls disabled until canonical runtime, BFF/Event Core route parity, mutation protection, manager action checks, stale-preview conflicts, task handoff invariants and audit/outbox are accepted end-to-end. Gate A product decision does not imply Gate B source/activation authorization.

**S-03 — Manager command feedback. P1.** After accepted assignment/handoff, refresh lead ownership, agent workload, task/calendar views, inbox notifications and KPI projections using the existing typed projection dependency registry. Do not replay the assignment if a read refresh fails.

**S-04 — Calendar-to-task consistency. P1.** Verify that a task generated by a showing follow-up, an appointment reassignment and a lead handoff cannot leave mismatched responsible parties. Keep calendar attendance/feedback distinct from task completion and lead ownership.

Acceptance cases:
- Agent directory rejects agent caller and returns only active agent recipients for manager.
- Initial assignment requires unassigned lead, current version and active agent recipient.
- Reassignment requires reason, expected assignee/version and explicit handoff decision for every currently open task.
- Concurrent lead/task changes produce conflict and no partial reassignment.
- Lead and task handoffs, audit, history and outbox commit or roll back together.
- Same idempotency key and payload is duplicate-safe; changed payload conflicts.
- Assignment UI remains disabled before canonical integration acceptance.
- Manager cannot use agent task list/detail or agent task-status route to bypass separate manager scope.
- No generic task details update can change task assignee.
- Calendar manager assignee filter rejects inactive/non-agent IDs; event writes respect version, showing freeze and terminal-state rules.
- Projection refresh updates every affected visible panel; refresh failure never replays command.

### 52.8 Source hashes inspected

- lead-assignment-repository.mjs: 6b4f56eab51b7aa426bf5b695313dbfdc2d8334c
- employee-directory-repository.mjs: 1628b912f3dbde88697dfd84d59c71fa1daea89c
- task-scope-repository.mjs: e5378364fd7cff677066da76ece7d2cdbaee6bd1
- crm-calendar-repository.mjs: 0d7d9787c75a04ffcadbc0c18463c0647e7d1790
- crm-calendar-event-repository.mjs: 72e21232824229de9f28309d8b7ccbfa3f81d4a
- authz.mjs: 006b94bb44fda630077c816a888b1940a833ed64
- crm-http.mjs: ed3f2ce6ee4513592784314d8d68edfa4a9b7db5
- event-core-auth-proxy.mjs: d8a19833357420f085edf40e91feb2096f6c2bf1
- first-slice-crm-runtime.mjs: d341aae32f14364ceeb9a5ce78131afd53f73e44
- app.js: 7e3dcb801a00ac942bbe7c1528db919f8aa771db

**WP-08S exit:** manager lead assignment and full lead-plus-task handoff are implemented in source with strong transaction and concurrency controls, but the UI is explicitly gated and cannot be treated as operationally accepted. Individual manager task queue/detail/reassignment remains a separate capability gap. Calendar management is broader but still depends on canonical runtime and end-to-end acceptance. This section documents findings only; no source code, permission policy, BFF route, UI, tests, database or deployment changed.


## 53. WP-08T — Manager Workbench: Daily Decisions, Actionable Exceptions and Outcome Verification

**Status:** architecture / product contract proposal, documentation only. This section defines how existing manager capabilities should be composed into a daily operating workbench. It does not authorize source edits, UI activation, new permissions, new domain lifecycles, database changes or release. It inherits the owner decisions and release gates recorded in WP-08G through WP-08S.

### 53.1 Product objective

The manager home is not another analytics dashboard and not a second task system. It is an **operating surface** that connects:
1. a verified signal from an existing domain/read model;
2. the canonical source record and responsible owner;
3. the next command that the current actor is actually authorized to execute;
4. the resulting domain state and audit evidence;
5. refresh of every affected existing projection.

The screen must not turn a warning into a new business fact, make an automatic decision on behalf of the manager, or create a parallel task/deal/notification lifecycle.

### 53.2 Primary screen structure

**A. Start of day — Today**
- Appointments and showings scheduled for the selected local business date.
- Tasks overdue and tasks due during the next 24 elapsed hours, clearly separated.
- Leads without an assigned agent.
- No-show and follow-up exceptions derived from attendance/feedback/task evidence.
- Pending or invalid evidence that blocks a downstream operation, shown with its exact domain meaning.
- Stale or failed data projections, displayed as data-quality warnings rather than business exceptions.

**B. Needs attention — decision queue**
A unified presentation of exceptions from existing sources, grouped by domain:
- Lead ownership and first-response attention.
- Tasks and follow-up.
- Meetings/showings and attendance.
- Booking/deal lifecycle and document bottlenecks.
- Sales/KPI deviations.
- Manager finance reconciliation and evidence.

Every item must contain: exception type, canonical record ID, short grounded reason, responsible person (if known), age/time basis, source projection, generated-at timestamp, current state, severity rationale, and a deep link to the authoritative record.

**C. Team — capacity and execution**
- Active agents and current assignment counts.
- Open/overdue/due-soon task aggregates.
- Response and meeting/showing activity with explicit date/cohort definitions.
- Booking, signed-contract and completed-deal outcomes attributed according to the immutable booking-agent snapshot where specified.
- No contact PII or task descriptions in aggregate team cards.
- Do not infer agent capacity, working schedule or “overload” from counts alone. Show counts and policy-defined warnings separately.

**D. Sales — funnel and bottlenecks**
- Leads received, leads with at least one booking, booking count, signed/won deals, completed deals, cancellations and active bookings.
- Stage aging and bottlenecks, with the exact cohort and business-date basis.
- One lead may have multiple bookings; lead conversion and booking count must never be conflated.
- A signed contract is not the same as operational completion.
- Showing activity remains its own cohort and is not substituted for lead-to-booking conversion.

**E. Finance — manager-only operational outcome**
- Confirmed commission basis with current valid evidence.
- Accrual only if and where the finance contract explicitly defines it.
- Bank-reconciled receipts separately from unreconciled movements.
- Payout records separately from bank-executed and reconciled transfer evidence.
- Refunds/reversals and unmatched movements.
- Expected commission is not cash; unreconciled movement is not verified bank cash; no opening balance means no cash-balance claim.
- This is not statutory accounting, tax or P&L reporting. Agent finance remains deferred. No bank API execution is introduced.

**F. Decisions and review**
- A short list of records requiring an explicit manager decision, not a generic AI-generated recommendation.
- Each proposed action must show its preconditions, consequences, scope and whether it is currently enabled.
- The manager confirms a command; the screen does not autonomously assign, cancel, complete, approve, record a booking, alter commission or pay an agent.
- After the command, show the canonical result and refresh status of dependent projections.

### 53.3 Exception item contract

An exception is a **derived read projection**, not a new domain object or second task lifecycle. Minimum logical fields:

| Field | Contract |
|---|---|
| exceptionKey | Stable key derived from source type + canonical record ID + condition; never a client-chosen authorization token |
| sourceType / sourceId | Existing domain object and canonical identifier |
| reasonCode | Finite server-defined condition, not arbitrary client text |
| observedAt / age | Timestamp and explicitly stated clock basis |
| owner | Current responsible user where domain defines one; otherwise null |
| severity | Deterministic policy category with a visible rationale |
| sourceGeneratedAt | Timestamp for the projection that produced the signal |
| freshness | Fresh / stale / failed / unknown; never silently coerce to zero |
| allowedActions | Server-projected capabilities for presentation only; server re-authorizes every command |
| deepLink | Existing authorized record route, not a new unrestricted data endpoint |

Exception lifecycle is derived from source state. When the source condition disappears, the exception disappears on refresh. “Read” or “acknowledged” receipts may be per-user presentation state only; they must not suppress a still-active high-priority condition for the whole team. No “resolve exception” command is added unless it maps to a real domain command.

### 53.4 Prioritization policy

Do not invent a numeric AI priority score or combine unrelated counts into an opaque ranking. Use transparent bands:
- **Critical / blocking:** a real domain precondition prevents an intended next operation, e.g. missing/invalid required evidence for a commission-basis-dependent finance operation; show the exact blocked operation.
- **Overdue:** an existing task or domain deadline has passed, using the source's actual due-time semantics.
- **Due soon / today:** source-defined time window, clearly marked as elapsed time or local calendar date.
- **Attention:** a documented warning such as unassigned lead, stale interaction-log signal or stage-age threshold; label it as heuristic when it is not an SLA.
- **Information:** relevant state change or upcoming event without a required intervention.

Within a band, sort by explicit due timestamp, age and domain-defined tie-breaker. Missing timestamps remain unknown; do not fabricate age. Do not equate “critical” with a large monetary amount unless an owner-approved policy explicitly says so.

### 53.5 Action model and capability gates

The workbench must render actions from server-confirmed capabilities, but the backend remains authoritative:
- Open lead / task / event / deal / finance detail using existing scoped routes.
- Assign or reassign a lead only after Gate B and canonical end-to-end acceptance; the current UI gate remains closed.
- Transfer open tasks as part of lead reassignment only with explicit per-task handoff decisions and version checks.
- Standalone manager task read/detail/reassignment requires a separately designed manager scope and named action; do not reuse agent-only task endpoints or generic record PATCH.
- Record attendance, feedback, lifecycle transitions, signed contract or finance facts only through their existing operation-specific commands and preconditions.
- KPI plan write remains gated; no POST route or permission is inferred from read access.
- Finance actions remain manager/finance-authorized and operation-specific. No generic finance.write.
- Every mutation requires trusted actor context, resource scope, idempotency, optimistic concurrency where applicable, audit/outbox and exact BFF route allowlisting.

If a control is unavailable, explain why: “not authorized”, “not yet accepted for this release”, “record is stale; reload preview”, or “required evidence missing”. Do not render a button that appears actionable but fails silently.

### 53.6 Daily manager workflow

1. **Open Today:** inspect the date, local timezone and per-source freshness.
2. **Triage:** review blocking/overdue items first, then due-soon and attention items.
3. **Inspect:** open the canonical record and verify underlying facts before deciding.
4. **Act:** execute one explicitly authorized domain command; do not batch unrelated decisions behind a generic “fix all” button.
5. **Verify:** display returned canonical state, audit reference where available and idempotent command outcome.
6. **Refresh:** invalidate/reload dependent projections using the typed registry from WP-08E; keep failed reads separate from the successful write result.
7. **Close the day:** review unresolved exceptions and upcoming commitments; no new close-day lifecycle or forced status transition is introduced.

### 53.7 Data freshness and partial failure contract

- Every independent projection carries `generatedAt`, effective period/date range, timezone/date basis, source identifier and freshness/error status.
- A screen composed of multiple read models is not a globally consistent snapshot unless a shared snapshot contract is actually implemented.
- If one section fails, other sections remain usable and the failed section displays an explicit unavailable state.
- “0” is shown only when the query succeeded and returned zero. Missing, stale, unauthorized and failed are distinct states.
- A command response is authoritative for the mutation outcome. A subsequent projection refresh failure must never replay the command.
- Avoid duplicate totals when the same deal/lead appears in multiple panels; canonical IDs and documented cohort semantics govern reconciliation.
- Keep list pagination and resource scope on the server. Do not fetch an unrestricted dataset and filter it in the browser.

### 53.8 Navigation and interaction contract

- Workbench is a starting point, not a replacement for existing workspaces. Every card opens the canonical CRM record or existing manager workspace.
- Preserve current workspace state and filters when navigating back, subject to current user authorization.
- Deep links must be opaque to authorization: knowing an ID or URL never grants access.
- Filters should include date, responsible agent and domain only where the underlying repository supports them; filter choices must not broaden scope.
- Mobile layout prioritizes Today and Needs attention, with progressive disclosure for team/sales/finance detail. Do not place all charts above actionable exceptions.
- No new global search, chat assistant or autonomous agent is required to deliver this workbench.

### 53.9 Release slicing

**Slice T0 — contract and correction prerequisites**
- Resolve WP-08R R-01 manager operations task-row data-scope conflict.
- Confirm date/timezone and business-day policy for “today”, due-soon, first response and KPI pace.
- Preserve all current UI write gates.

**Slice T1 — read-only manager workbench**
- Compose existing operations aggregates, inbox, calendar, sales analytics and manager finance read models.
- Add per-projection generated-at/freshness/error metadata only through existing read contracts or a separately approved minimal contract change.
- Use existing deep links and no new mutation controls.
- No new database table, event engine, ledger, scheduler or role.

**Slice T2 — manager task control**
- Specify and approve manager-scoped task list/detail and standalone task reassignment, if required.
- Add operation-specific authorization, exact BFF routes, idempotency, optimistic concurrency, audit and projection dependencies.
- Keep agent task endpoints unchanged.
- Complete acceptance before enabling controls.

**Slice T3 — lead assignment activation**
- Separate Gate B authorization and canonical runtime acceptance.
- Verify preview freshness, full task handoff, transaction rollback, audit/outbox, route parity and refresh dependencies.
- Only then consider removing the current UI assignment gate.

**Slice T4 — operational automation (separate future decision)**
- Only if owner wants background execution: specify scheduler ownership, retry/dead-letter, observability, idempotency, external channels and opt-out policy.
- Until then, workflow processing remains manual/preview and internal notification only.

### 53.10 Owner decisions still required

These are not assumed by this proposal:
1. Whether manager needs standalone task reassignment, or lead reassignment with explicit task handoff is sufficient for first release.
2. Whether the “Today” date follows the agency's configured timezone and whether business hours/working days should be configurable.
3. Whether a read-only manager workbench is part of the first release or a later UI tranche.
4. Whether finance summary tiles belong on the manager home in first release, given the separate manager finance workspace and its non-accounting limitations.
5. Whether manager can see full showing feedback notes/history or only the current Buyer Matching view; existing raw event feedback list is not manager-wide.
6. Whether workflow background automation is in product scope; current implementation does not establish an active scheduler.

### 53.11 Acceptance criteria

- The home screen is composed from existing read models and does not create duplicate domain stores.
- Manager sees only permitted aggregate data on the overview; task/contact detail is obtained through separately scoped routes.
- Every exception is traceable to a canonical source record and a deterministic reason.
- Every action is shown only when server capability projection allows presentation; command endpoint independently re-authorizes.
- No hidden action is available by changing browser payload, route, record ID or query.
- Current lead-assignment UI gate, KPI plan gate and manager task scope remain intact until their individual acceptance gates pass.
- Task/lead/deal/calendar/finance lifecycle distinctions remain unchanged.
- Signed contract, operational completion, commission basis, accrual, payout and bank reconciliation are never merged into one “won/revenue” number.
- Finance view remains manager-only; agent finance stays deferred.
- Each section exposes independent period/timezone/generatedAt/freshness/error state.
- Failed projection refresh never repeats a successful write.
- Mobile Today/Needs-attention path is usable without loading every analytics/finance detail panel.
- No new task lifecycle, exception lifecycle, event engine, ledger, scheduler, external messaging or autonomous decision system is introduced by this workbench contract.

### 53.12 Source basis and limitations

This proposal composes source capabilities documented in WP-08Q (sales analytics, KPI and finance reconciliation), WP-08R (manager operating loop), WP-08S (agent management, assignment, task handoff and calendar) and the existing architecture sections for authorization, projections, deal lifecycle and finance. The inspected UI state has separate operations, notification, KPI, analytics, calendar and finance slices; finance read model explicitly warns that expected commission is not cash, unreconciled movements are not verified bank cash, and the output is not statutory accounting.

This is a product/architecture proposal based on static source inspection. It does not prove that the UI is production-ready, that all routes are mounted in canonical runtime, or that end-to-end acceptance has passed. No source code, permission policy, API/BFF route, UI, test, CI, runtime, browser, database, migration or deployment was changed.


## 54. WP-08U — Needs Attention Queue: Exception Taxonomy, Prioritization, Cards and Resolution Paths

**Status:** architecture / product contract proposal, documentation only. This section specifies the manager-facing exception queue described in WP-08T. It does not create an exception domain object, new task lifecycle, autonomous workflow, scheduler, permission grant or release authorization.

### 54.1 Queue purpose and boundaries

The queue answers four questions for each item:
1. What exactly requires attention?
2. Which canonical record proves it?
3. Who owns the next step, or why is no owner assigned?
4. What is the next permitted action?

The queue is a composed read projection over existing CRM, calendar, deal, document, sales analytics and manager-finance sources. It is not a second inbox, task manager, notification journal or universal event stream.

The queue must distinguish:
- **Business exception:** a condition in an existing domain record.
- **Manager decision:** a permitted operation that requires a human choice.
- **Informational signal:** useful context that does not require an action.
- **Data-quality / infrastructure issue:** stale, unavailable, incomplete or unauthorized projection state.

A failed source query is never converted into a business exception such as “no tasks” or “zero revenue”. It is a source-health state.

### 54.2 Queue sections and priority bands

The default view has four sections:
1. **Blocking** — a real precondition prevents a specific intended operation. The card must name the blocked operation and missing/invalid precondition.
2. **Overdue** — a canonical task or explicit domain due date has passed, using the source's actual due-time semantics.
3. **Attention** — a policy-defined heuristic or exception that warrants manager review but does not itself block a command.
4. **Information** — upcoming commitments and relevant changes with no required intervention.

Data health is a separate strip, not mixed into business priority:
- Fresh
- Stale
- Failed
- Unauthorized
- Unknown

No numeric composite score. No priority based solely on record value, agent rank, or notification unread state. Sort within each band by due timestamp, then age, then stable canonical ID; if the timestamp is absent, mark it unknown and do not invent a position from assumed age.

### 54.3 Exception catalogue and rule contract

The following catalogue is the first-release candidate. “Candidate” does not mean every signal is already implemented, accepted as an SLA, or authorized for a write action.

| Code | Domain / condition | Priority | Canonical evidence | Suggested next step |
|---|---|---|---|---|
| LEAD-UNASSIGNED | Active lead has no responsible agent | Attention | Lead assignment state | Open lead; assign only after assignment Gate B |
| LEAD-NO-OUTBOUND-48H | No registered outbound interaction for 48+ elapsed hours | Attention | Lead received timestamp + interaction history | Inspect lead and contact history; do not claim customer was not contacted |
| TASK-OVERDUE | Open task due timestamp is in the past | Overdue | Canonical task status and due_at | Open task; manager task read/control requires separate scope approval |
| TASK-DUE-SOON | Open task due within a configured display window | Attention | Canonical task due_at | Open task; no automatic reassignment |
| CAL-STARTING | Meeting/showing scheduled in the near-term display window | Information | Canonical calendar event | Open event |
| SHOWING-ATTENDANCE-PENDING | Completed showing has no attendance record after the event end | Attention | Event interval + attendance record absence | Open event; record attendance only through existing permitted command |
| SHOWING-FEEDBACK-REVIEW | Showing feedback exists and warrants inspection, e.g. correction history | Information / Attention only under an approved rule | Property feedback history | Open Buyer Matching / feedback record; no mandatory feedback inferred for every showing |
| DEAL-STAGE-AGED | Active deal crosses an explicitly configured stage-age threshold | Attention | Deal lifecycle last transition and stage age | Open deal; threshold is a review signal, not automatic escalation |
| DEAL-DOCUMENT-OVERDUE | Required document checklist item has passed its due date and is not acknowledged/handed off as applicable | Overdue | Deal document register | Open deal document checklist |
| DEAL-BOOKING-REVIEW | Booking exists with a manager review condition, such as stale showing context | Attention | Booking + source showing dates/status | Inspect booking; showing freshness remains warn-only |
| FINANCE-MOVEMENT-UNMATCHED | Bank movement remains unreconciled | Attention / Blocking only for a specifically blocked reconciliation-dependent operation | Canonical movement and reconciliation status | Open manager finance movement; reconcile only with permitted action |
| FINANCE-COMMISSION-EVIDENCE | Commission basis is unconfirmed or required evidence is invalid/revoked | Blocking only for an operation whose contract requires valid basis evidence; otherwise Attention | Commission basis and attachment evidence validity | Open deal finance/evidence; repair evidence through manager-authorized flow |
| KPI-BELOW-PACE | Actual-to-date is below selected target pace | Attention | KPI plan + actuals + period definition | Inspect team/agent KPI; pace remains heuristic until policy approval |
| PROJECTION-STALE | A workbench source is older than its approved freshness budget | Data health | Projection generatedAt and freshness policy | Retry read / open source section; never repeat prior mutation |
| PROJECTION-FAILED | A workbench source query failed | Data health | Source error and generatedAt if available | Retry read or report unavailable; do not show zero |
| ACCESS-DENIED | Current actor cannot read a requested source or record | Data health / access state | Authorization decision | Explain scope restriction; do not expose hidden record metadata |

### 54.4 Rule definitions and non-inference safeguards

**Lead response signal**
- The existing 48-hour source signal is elapsed wall-clock time, not business-hours SLA.
- The label must say “нет зарегистрированного исходящего взаимодействия 48+ ч” (or equivalent).
- It does not prove that the agent failed to contact the customer; communication outside KEY OS may exist.
- Do not reset the signal based on an incoming interaction or arbitrary record update; use only the defined outbound interaction evidence.

**Task due state**
- Overdue is derived only from an open task with a real due timestamp before the evaluation instant.
- Completed/cancelled tasks are excluded.
- Due-soon window is a display policy that must be explicit and consistent; do not hardcode a hidden promise to the customer or employee.
- Do not invent manager read access from the agent task endpoints. WP-08S S-01 remains an open scope gap.

**Showing attendance**
- A future event is not overdue because attendance is absent.
- Attendance can be recorded only after the event end under the existing contract.
- A completed showing without attendance may appear as pending attention; it is not automatically a no-show.
- Attendance values remain held, buyer_no_show, other_not_held; do not infer one from missing feedback.
- Feedback and attendance are separate facts. Booking does not require feedback; showing freshness is warn-only.

**Deal stage aging**
- Use existing lifecycle events and current stage semantics.
- Existing analytical bands such as 24 / 72 / 168 hours may be displayed as observed age buckets, but must not be reinterpreted as contractual deadlines or SLAs.
- A cancelled or completed deal must not appear as an active-stage bottleneck.
- Stage age is distinct from total deal age and from document due dates.

**Documents and commission evidence**
- A document checklist deadline applies to that checklist item, not automatically to the whole deal.
- acknowledged means the recorded workflow state; it is not external legal acceptance unless supported by evidence.
- Missing developer confirmation document/link is not a booking exception because owner explicitly removed that requirement.
- Commission basis evidence rules remain strict: confirmed basis and valid clean-scanned attachment are separate facts.
- Do not report expected commission as cash or an invalid evidence condition as a bank failure.

**Finance reconciliation**
- Unreconciled movement is a review item, not automatically fraud, loss or missing cash.
- Internal transfers remain separately classified.
- Do not add a cash-balance alert without opening balance and account attribution semantics.
- Agent finance is out of first-release scope.

**KPI pace**
- Below-pace is an indicator for discussion, not a performance verdict.
- Display target, actual, period elapsed, pace calculation method and calendar/workday basis.
- Do not use the signal for automatic disciplinary action, reassignment or compensation changes.
- Until owner approves the pace basis, mark the calculation provisional.

### 54.5 Card information architecture

Every business exception card must show:
- Domain icon and human-readable exception label.
- Priority band and a short factual reason.
- Canonical entity type and safe display identifier.
- Contact or deal label only if current manager policy permits it.
- Responsible person or “не назначен”; do not infer responsibility from the last editor.
- Due date / observed age with the clock basis (elapsed hours, local calendar date, stage age).
- Source projection name and its generatedAt/freshness.
- Exact next step: “Открыть лид”, “Открыть задачу”, “Открыть показ”, “Открыть сделку”, “Открыть финансы”.
- Action availability explanation: enabled, read-only, gated pending acceptance, not authorized, or blocked by a domain precondition.

The card itself does not carry an editable status field. Resolve, dismiss, snooze or assign-to-me controls are not introduced unless they map to an existing owner-approved domain command. A per-user hide/read receipt may affect presentation only and must never mutate the source record or suppress the item for another manager.

### 54.6 Grouping, filters and deduplication

Default grouping:
1. Blocking
2. Overdue
3. Attention
4. Information

Optional secondary grouping:
- By responsible agent (manager-only, subject to allowed scope).
- By domain (leads, tasks, calendar, deals/documents, finance, KPI).
- By due date / age bucket.

Filters:
- Date window only where source supports it.
- Responsible agent only where repository supports it and current manager scope allows it.
- Domain and priority band.
- “My decisions” only if an explicit manager ownership concept exists; do not infer it from record creator.

Deduplication:
- Primary key is (sourceType, sourceId, reasonCode, policyVersion).
- Multiple independent reasons on the same record remain separate but may be visually grouped under one record.
- Repeated refreshes do not create duplicate cards.
- A changed source state removes or changes the derived card on refresh.
- A card key is never an authorization credential.
- Do not merge unrelated task and calendar-event records merely because they share a lead or date.

### 54.7 Action and resolution matrix

| Exception | Read destination | Candidate mutation | Gate |
|---|---|---|---|
| Unassigned lead | Scoped lead detail / assignment preview | Assign lead | Gate B + E2E; current UI disabled |
| 48h outbound signal | Scoped lead timeline | Existing interaction/task commands only if authorized | Existing command policy; no auto-contact |
| Overdue task | Manager task detail | Complete/cancel/reassign only with manager scope and named action | S-01 design and acceptance outstanding |
| Due-soon task | Manager task detail | No automatic action | Read-only until authorized |
| Attendance pending | Calendar event detail | Record attendance | Existing named action and event-end precondition |
| Feedback review | Buyer Matching / scoped feedback | Correct feedback only under existing correction contract | Existing scope/version/reason checks |
| Deal stage aged | Deal lifecycle detail | Operation-specific lifecycle transition | Existing named action and lifecycle preconditions |
| Document overdue | Deal document register | Request/receive/hand off according to contract | Existing operation-specific route and attachment requirements |
| Booking review | Deal detail | No hidden booking prerequisite | Manager decides; freshness warning only |
| Unmatched movement | Manager finance movement | Reconcile/correct only through existing finance actions | Manager finance policy |
| Commission evidence | Deal finance evidence | Add/revoke evidence or correct basis | Existing finance actions, valid attachment/scanner |
| KPI below pace | KPI workspace | KPI plan edit remains gated | No inferred write permission |
| Projection stale/failed | Source panel | Retry read only | Never replay mutation |

A displayed capability is a convenience hint, not a grant. Every server command must repeat authentication, resource authorization, action authorization, validation and concurrency checks.

### 54.8 Evaluation, freshness and operational semantics

- Evaluate rules on read from existing bounded projections unless a separately approved background process is introduced.
- No scheduler, polling daemon or durable exception table in this scope.
- Each card carries the source projection generatedAt; the queue also shows its own assembledAt.
- The queue must state that different cards may come from different read snapshots.
- Freshness budgets are per source and must be explicitly configured/approved; this proposal does not invent universal seconds/minutes.
- A source with no generatedAt cannot be represented as fresh; use unknown.
- Failed, stale and unauthorized are not empty results.
- If the same source record changes while the manager is inspecting a card, command preconditions and expectedVersion reject stale decisions where supported; UI then reloads the record/preview.
- Read refresh failure after a successful command does not retry the command.
- Avoid N+1 per-card repository calls; compose bounded domain projections and fetch details only after navigation.

### 54.9 Acceptance scenarios

1. An unassigned lead appears once in Attention, shows no responsible agent and links to the scoped lead; assignment control remains gated.
2. A lead with no registered outbound interaction for 49 elapsed hours shows the exact neutral signal wording, not “agent did not call”.
3. An inbound-only interaction does not satisfy the outbound signal.
4. An overdue completed task is absent; an open task with due_at in the past is present.
5. A task without due_at is not labelled overdue.
6. A future showing without attendance is not flagged as overdue attendance.
7. A completed showing with missing attendance is pending attention, not automatically buyer_no_show.
8. A showing feedback correction does not rewrite attendance or booking state.
9. A deal at 72 hours in a stage may show an age bucket but is not called contractually overdue unless a separate due date exists.
10. A cancelled/completed deal is excluded from active-stage aging.
11. An overdue document checklist item links to the exact document requirement and does not imply developer acknowledgement.
12. Missing developer confirmation attachment does not block booking.
13. Invalid/revoked commission evidence is distinct from an unreconciled bank movement.
14. Expected commission does not contribute to verified cash or bank-reconciled receipts.
15. A KPI below-pace card displays its provisional calculation basis and does not trigger a write.
16. Stale/failed projection displays data-health state, not zero records.
17. Same record/reason refreshes to one card; two independent reason codes remain inspectable.
18. Agent cannot read another agent's lead/task/finance details by opening a manager card URL.
19. Manager cannot use agent-only task endpoints as a workaround for missing manager task scope.
20. A command conflict caused by stale version refreshes the preview and never silently retries the mutation.

### 54.10 Open policy decisions

1. Approve the exact due-soon window for tasks and upcoming calendar events.
2. Decide whether 48-hour elapsed outbound signal remains an attention heuristic or is replaced by an explicit business-hours SLA.
3. Approve stage-age display thresholds and whether any stage-specific due dates exist.
4. Approve freshness budgets for each composed source projection.
5. Confirm whether manager can see complete showing feedback/correction history or only Buyer Matching summary.
6. Decide whether per-manager read/hide receipts are needed; they are not required for initial queue correctness.
7. Confirm whether manager task detail/reassignment is required in first release; no manager scope is assumed by this proposal.

### 54.11 Delivery order and release gates

**U0 — data-scope correction (P0)**
- Correct the manager operations overview conflict identified in WP-08R R-01: no individual task rows or contact/task descriptions in broad team overview.
- Preserve aggregate counts and route manager to a separately authorized task view only when one exists.

**U1 — read-only exception composition (P1)**
- Compose only source signals with verified existing read paths.
- Label unsupported signals as unavailable/not implemented rather than fabricate data.
- Keep business exceptions separate from source-health state.
- Use current manager-only finance scope.

**U2 — manager task access (P1 / owner decision)**
- Design scoped manager list/detail and any standalone task reassignment as distinct read/command contracts.
- Do not broaden agent task endpoints or add generic record update.

**U3 — mutation activation (separate Gate B)**
- Lead assignment, task handoff, KPI plan writes and other gated actions remain disabled until their own route parity, named action, canonical runtime and end-to-end acceptance pass.

### 54.12 Source basis and implementation limits

This catalogue is derived from static findings in WP-08M through WP-08S and the previously documented CRM authorization, calendar, deal lifecycle, document register, finance and projection contracts. In particular: WP-08R records the manager overview task-row scope conflict and elapsed-time semantics; WP-08N distinguishes showing attendance from property feedback and booking; WP-08O defines deal/document/commission evidence states; WP-08Q distinguishes signed, completed and finance outcomes; WP-08S documents the manager task-scope gap and gated lead assignment.

The catalogue is a proposed presentation and rule contract. It does not assert that every signal has a production-ready manager read endpoint, that freshness metadata is already exposed by every repository, or that any write gate has passed. No source code, permission policy, API/BFF route, UI, test, CI, runtime, browser, database, migration or deployment was changed.


## 55. WP-08V — Team Workbench: Agent Capacity, Execution Quality, Outcomes and Manager Interventions

**Status:** architecture / product contract proposal, documentation only. This section specifies the Team screen referenced by WP-08T and WP-08U. It composes existing manager-scoped employee directory, sales analytics, KPI and operations read models. It does not create a second performance system, new agent lifecycle, automatic ranking, compensation engine or new write permission.

### 55.1 Product objective

The Team screen helps a manager distinguish workload and current operational capacity; execution discipline and follow-up coverage; speed and quality of lead handling; commercial outcomes across distinct business milestones; and records requiring manager intervention.

It must not reduce an agent to a single score. A large number of leads is not proof of high productivity; a low number of bookings is not proof of poor work without cohort, lead source, lead quality, tenure and time-to-maturity context.

The screen is a manager operating view, not an employee surveillance feed. Only work-relevant, policy-approved CRM facts are displayed. No private device, location, personal communication or off-platform activity is inferred.

### 55.2 Screen layout

**A. Team overview**
- Active agent count.
- Leads currently assigned, where a current assignment aggregate is available.
- Open / overdue / due-soon task aggregates only where manager-scoped data is authorized.
- Meetings/showings today and upcoming, with event responsibilities shown from calendar scope.
- Current active bookings, signed deals and completed deals as separate measures.
- Source freshness and selected reporting period.

Do not show task titles, descriptions, contact PII or per-task rows in a broad team overview. This preserves the WP-08R R-01 correction. Individual detail must use a separately authorized manager-scoped route.

**B. Agent roster**
Each row contains only:
- agent display name and active status;
- current assigned lead count (if verified);
- open / overdue / due-soon task counts (only if manager task scope exists);
- period lead handling / first-response indicators;
- meeting/showing activity;
- booking / signed / completed outcome counts;
- KPI plan status where a plan exists;
- data freshness and a neutral attention marker.

No personal email or credential activation data is needed on the performance roster. The employee directory used for assignment may return those fields for its own purpose; do not copy them into the Team screen by default.

**C. Agent detail**
Sections:
1. Current workload — assigned leads and task aggregates, not unrestricted task rows.
2. Lead handling — leads received/assigned, first response coverage, response-time distribution and source/cohort context.
3. Client work — meetings/showings, attendance, feedback and follow-up coverage as separate facts.
4. Sales outcomes — bookings, active/cancelled bookings, signed contracts and completed deals, with attribution basis and cohort.
5. KPI plan — target versus actual for configured metrics only.
6. Manager attention — open WP-08U exceptions linked to the agent's authorized work.
7. History — bounded period comparisons, no unsupported lifetime ranking.

**D. Workload distribution**
- Compare current assigned lead counts and task aggregates across active agents.
- Show unassigned leads separately.
- Show open, overdue and due-soon tasks separately.
- Display meetings/showings by date and responsible agent.
- Highlight concentration or imbalance only as descriptive facts until an owner-approved capacity model exists.
- Do not infer free capacity from low lead count alone; agents may have different active deals, meeting schedules, task complexity or working schedules.

### 55.3 Metric dictionary and attribution rules

Every metric must display its unit, period, denominator where applicable, cohort date and attribution rule. Existing source attribution is heterogeneous and must not be presented as if all metrics belong to the same agent cohort.

| Metric | Definition / attribution | Caveat |
|---|---|---|
| Leads received | Count of leads received in selected cohort; existing KPI query groups by current responsible_user_id | Not necessarily historical owner-at-receipt attribution |
| First responses | Count of first-response events in period; attributed to actor who recorded first response | Can differ from current lead owner |
| Average first response | Mean elapsed hours from lead received to first response; attributed to first-response actor | Display median and sample count where available; outliers affect mean |
| Meetings logged | Outbound meeting interactions recorded in period; attributed to interaction actor | Not identical to scheduled calendar meetings/showings |
| Appointments/showings | Calendar events in selected period; attributed to event responsible agent | Separate from interaction count and attendance |
| Bookings | Count of bookings by booking date; attributed to immutable booking_agent_id snapshot | One lead can have multiple bookings |
| Signed / won deals | First signed-contract lifecycle event in cohort; attributed to booking-agent snapshot | Not the same as booking count or operational completion |
| Completed deals | Operational terminal completion in cohort; attributed to booking-agent snapshot in sales analytics | Not synonymous with signed contract |
| Cancelled bookings | Bookings whose current state is cancelled under selected cohort; attributed to booking-agent snapshot | Distinguish cancellation count from leads with a cancelled booking |
| Completed tasks | Tasks completed in selected period; attributed to task assignee | Not necessarily the agent responsible for the linked lead |
| Active task count | Non-cancelled task records under source definition; attributed to task assignee / scoped lead relationship | Does not measure task effort or complexity |
| Attendance / feedback | Recorded showing attendance and property reactions; attributed to showing responsible agent under existing contract | Missing evidence is not an inferred no-show or negative reaction |

**Mandatory display rule:** if the selected metric's attribution basis differs from the roster's current assignment, label it (for example: “по ответственному сейчас”, “по автору первого ответа”, “по агенту бронирования”, “по исполнителю задачи”). Never sum or compare heterogeneous attributions as one undifferentiated “agent productivity” number.

### 55.4 Quality and execution indicators

The first release may show descriptive, denominator-backed indicators:
- First-response coverage = leads with a recorded first response / leads in the same explicitly defined cohort.
- Mean and median first-response elapsed hours, with sample count.
- Follow-up task coverage after held showings and buyer-no-show events, using existing showing analytics definitions.
- Open/overdue task counts where manager task scope is implemented.
- Document checklist overdue counts per deal, if the manager deal/document read model exposes the necessary scope.
- Booking cancellation and completion rates, using clearly stated denominators and cohort basis.

Do not label these “quality score” or “customer satisfaction”. A completed task is not proof that the customer was served well. A meeting log is not proof that a meeting occurred. Attendance and property feedback are stronger but still distinct evidence.

No first-release metric should infer number or quality of calls from no interaction record; customer sentiment from missing feedback; agent negligence from an overdue task without schedule/absence context; conversion quality without source and cohort maturity; or working-hours SLA from elapsed wall-clock response time.

### 55.5 KPI plans and target attainment

Use the existing manager KPI plan contract and metric set:
- leads_received
- first_responses
- average_first_response_hours
- meetings_logged
- bookings
- completed_deals
- completed_tasks

Rules:
- Show only configured targets; absence of a plan means “план не задан”, not zero target.
- Lower-is-better applies only to average first-response hours under current contract.
- A zero target must not produce an invented infinite attainment percentage.
- Null actual is unknown/not measurable, not zero.
- Actual and target must share the same metric definition and compatible period/cohort before an attainment value is shown.
- The current KPI plan write UI remains gated; read access does not imply write permission.
- Calendar-day straight-line pace remains a heuristic until the owner approves calendar-day, working-day or milestone-based calculation.
- Do not treat below-pace as an automatic performance failure or trigger compensation/reassignment.

### 55.6 Comparison and fairness safeguards

Permitted comparisons:
- same metric, same time window, same cohort rule and same attribution basis;
- prior period with equivalent duration and explicit date boundaries;
- agent's own trend over time;
- team aggregate with the same denominator.

Comparisons that require caution or must be suppressed:
- agents with materially different lead sources or lead maturity;
- new agents versus established agents without tenure context;
- booking outcomes for leads that have not had comparable time to mature;
- counts compared without exposure volume;
- averages with very small sample sizes;
- current owner attribution compared to booking-agent snapshot as if equivalent.

Do not publish an ordinal leaderboard or composite score in first release. If a later owner-approved ranking is requested, it requires metric governance, minimum sample sizes, cohort normalization, appeal/correction process and explicit employee policy.

### 55.7 Manager intervention model

| Situation | Manager response | Current gate |
|---|---|---|
| Unassigned lead | Open lead and assignment preview | Assignment controls remain disabled until Gate B + E2E |
| Uneven lead distribution | Inspect lead mix and assignment history | Reassignment remains gated |
| Overdue task concentration | Open authorized task queue and inspect context | Manager task list/detail scope is not yet established |
| Slow first-response trend | Inspect lead cohort, source and recorded interactions | No automatic task creation or disciplinary action |
| Missing showing attendance | Open event and record/correct attendance if authorized | Existing event/action scope and post-event precondition |
| Follow-up coverage gap | Open showing/lead and existing task context | No automatic creation without an authorized command |
| Stage aging / document delay | Open deal lifecycle/document register | Existing operation-specific permissions |
| KPI below pace | Review target and actual definitions with agent | KPI plan mutation remains gated |
| Signed-contract / completion gap | Inspect deal lifecycle and blockers | No inferred transition or forced completion |
| Finance outcome mismatch | Open manager finance workspace | Manager-only finance operations; bank executes transfer |

No “rebalance team”, “fix all overdue”, “auto-assign”, “discipline agent” bulk action or “pay agent” operation is introduced.

### 55.8 Privacy, scope and security

- Team roster and analytics are manager-only read surfaces under active manager authorization.
- Agent detail must not become an indirect path to another agent's lead contacts, task descriptions, finance or private notes.
- Aggregate cards should use minimum necessary fields and avoid contact PII.
- Deep links resolve through existing scoped routes; a URL or record ID is never authority.
- Agent finance remains deferred. Do not expose compensation, payout, refund or personal finance data in agent detail.
- Manager finance stays in its own manager-authorized workspace; only explicitly approved summary measures may be composed on the manager home.
- No email, credentials, login state or authentication secrets in analytics.
- All filters, exports and saved views must replay server-side scope; hiding columns in UI is not authorization.

### 55.9 Data freshness and partial failure

- Each section displays period, timezone/date basis, generatedAt, source and freshness.
- Agent roster may load while KPI or finance section fails; sections fail independently.
- Failed, stale, unauthorized, missing plan and genuine zero are distinct states.
- Do not merge current roster assignments with historical outcomes without visible attribution labels.
- A successful command remains successful if the following analytics refresh fails; do not replay it.
- Avoid N+1 per-agent requests; use existing bounded manager analytics/read models and fetch detail after navigation.
- Do not cache manager-scope data across actors or allow saved filters to widen scope.

### 55.10 First-release source readiness matrix

| Capability | Static source finding | Team screen treatment |
|---|---|---|
| Active agent directory | Manager-only directory exists, bounded to 100; assignment directory includes email/credential metadata | Use minimal display name + active status; avoid unrelated metadata |
| KPI plans and actuals | Manager KPI repository exists; seven metric keys; plan write UI gated | Read-only plan/actual display where plan exists |
| Sales outcome analytics | Manager sales analytics includes bookings, signed/won, completed, cancelled, active and stage bottlenecks | Reuse with exact cohort and attribution labels |
| Agent activity | Analytics includes first responses, response time, outbound interactions, meetings logged and completed tasks | Display descriptive indicators, not a single quality score |
| Showing execution | Analytics includes appointment, attendance, feedback and follow-up coverage summaries | Keep appointment, held/no-show and follow-up distinct |
| Workload overview | Operations overview has task aggregates but also individual task rows conflicting with D-07 | Remove rows from broad overview; aggregates only |
| Manager task detail | Existing task list/detail read path is agent-scoped | Do not expose; separate manager scope required |
| Lead assignment | Repository and route/UI exist, but UI controls disabled pending integration acceptance | Read/preview only if permitted; no enabled mutation |
| Finance | Manager read model and manager operations exist | Keep manager-only; agent finance excluded |
| Unified refresh | No fully verified command-to-projection invalidation registry | Show independent freshness; complete registry before claiming immediate consistency |

### 55.11 Acceptance scenarios

1. An agent with zero current assigned leads is not labelled “available” unless capacity policy and calendar/task context support that statement.
2. Team overview shows aggregate task counts only, never individual task titles/descriptions or contact PII.
3. Agent roster uses active-agent directory and does not expose credential activation timestamps or personal email by default.
4. Leads received are labelled by current responsible-user attribution if that is the query basis.
5. First responses are attributed to the actor who recorded the first response, not silently to current lead owner.
6. Bookings and signed/completed outcomes use immutable booking-agent attribution.
7. Completed tasks use task assignee attribution, not lead owner attribution.
8. Meetings logged are not conflated with scheduled meetings/showings.
9. Held/no-show attendance is not inferred from missing feedback.
10. First-response coverage displays numerator, denominator and cohort.
11. Null average response time is unknown, not zero.
12. Missing KPI plan displays “план не задан”; null actual is not zero.
13. Zero target does not produce infinite or misleading attainment.
14. Below-pace KPI does not trigger a write, reassignment or compensation action.
15. Agents with different cohort windows or attribution bases are not ranked together.
16. Small-sample comparisons are marked insufficient or suppressed under an approved threshold.
17. A manager cannot obtain agent-only task details by guessing an agent or task ID.
18. Agent detail does not expose agent finance or another agent's private lead data.
19. If KPI source fails but sales analytics loads, the sales section remains usable and KPI shows unavailable.
20. A failed refresh after a manager command does not replay the command.
21. Assignment and KPI plan controls remain gated until their individual acceptance conditions pass.
22. Team finance summaries, if later approved, distinguish expected commission, signed deals, accrual, payout record and bank-reconciled movement.

### 55.12 Owner decisions still open

1. Is current assigned-lead count sufficient as first-release workload context, or is a separate manager task list/detail required?
2. Should the Team screen include calendar capacity by working schedule, and if so who maintains agent working hours/absence data?
3. What minimum sample size is required before displaying agent comparisons or period deltas?
4. Which cohort basis should be the default for “leads received”: current responsible agent or historical owner at receipt? Existing KPI source currently uses current responsible user.
5. Should a read-only manager finance summary appear on Team, or remain only in the dedicated finance workspace?
6. Should first-release Team include source-level lead quality breakdown, subject to existing marketing attribution completeness?
7. Are any agent performance comparisons intended for compensation or HR decisions? If yes, that is a separate governance and owner approval, not implied by this screen.

### 55.13 Delivery sequence

**V0 — data-scope correction (P0)**
- Remove individual task rows/contact/task descriptions from broad operations overview.
- Keep aggregates only; preserve existing agent task scope.

**V1 — read-only team overview (P1)**
- Active agent roster, existing sales outcome aggregates, activity and KPI read-only values.
- Label each metric's attribution and cohort basis.
- No ranking, composite score or write controls.

**V2 — agent detail (P1)**
- Compose existing manager sales analytics, KPI and showing summaries.
- Add scoped manager task detail only after separate authorization design and acceptance.
- Ensure no agent finance.

**V3 — workload/capacity refinement (later)**
- Requires owner-approved working schedule, absence, task effort/complexity and capacity definitions.
- No “available/overloaded” claim based on raw counts alone.

**V4 — intervention activation (separate gates)**
- Lead assignment, task reassignment and KPI plan writes only after their own Gate B and canonical end-to-end acceptance.
- No bulk or autonomous action.

### 55.14 Source basis and implementation limits

Static source inspection for this section covered:
- agent-kpi-repository.mjs — manager-only KPI plans and actuals; current metric set and attribution query.
- crm-sales-analytics-repository.mjs — booking-agent outcome attribution, response/activity and showing summaries.
- crm-widget-aggregation-repository.mjs — comparisons, conversion and headline metric composition.
- employee-directory-repository.mjs — active manager-only agent directory.
- lead-assignment-repository.mjs — transactional manager assignment/handoff command, still subject to the UI integration gate.
- Prior WP-08R / WP-08S findings — operations overview task-row scope conflict and manager task-detail gap.

This section is a screen and metric contract based on static source inspection. It does not assert that every source is mounted in canonical runtime, that the manager task scope exists, or that end-to-end acceptance has passed. No source code, permission policy, API/BFF route, UI, test, CI, runtime, browser, database, migration or deployment was changed.


---

### 56. WP-08W — Sales Screen: Funnel, Conversion, Stage Velocity, Source Quality and Forecast Boundary

**Status:** architecture and static source reconciliation only. This section does not authorize source edits, UI activation, new permissions, KPI policy, forecast publication or release.

#### 56.1 Purpose and management questions

The Sales screen is the commercial outcome view of the existing CRM lifecycle. It should answer:

1. How many leads entered the selected cohort, and how many progressed to each distinct commercial outcome?
2. At which stage do active deals accumulate, and how long have they remained there?
3. Which transitions are advancing or stalling?
4. Which lead sources/channels and reviewed UTM campaigns bring leads that respond, book and ultimately complete?
5. How many bookings remain active, were cancelled, or reached signed-contract and operational-completion milestones?
6. What can be stated about the current portfolio without presenting an unsupported forecast as fact?

The screen is a composition of existing CRM sales analytics and marketing analytics. It must not create another deal lifecycle, a second sales ledger, an independent attribution engine or a duplicate metric store.

#### 56.2 Static source trace — current capability

Read-only source inspection on `feature/key-os-phase2-won-milestone-ui` confirmed:

- `crm-sales-analytics-repository.mjs` exposes manager-only `getSalesAnalytics({from,to})`. It validates an active manager principal and a bounded date range (maximum 366 calendar dates).
- `crm-marketing-analytics-repository.mjs` exposes manager-only lead-source/channel, UTM and campaign outcome analytics.
- `crm-widget-aggregation-repository.mjs` composes those two repositories, optionally computes an equal-length previous-period comparison, and returns summary metrics, funnel rows, source/campaign rows, stage counts, bottlenecks, stage durations, transitions and selected agent/showing aggregates.
- Event Core exposes GET `/api/crm/analytics/widgets?from=&to=&compare=`, GET `/api/crm/analytics/sales?from=&to=` and GET `/api/crm/analytics/marketing?from=&to=`. The inspected handlers reject unsupported methods/query keys and call manager-validated repositories.
- The Local Admin BFF has explicit GET allowlist entries for all three analytics routes. The existing sales UI currently loads the combined `/api/crm/analytics/widgets` route with `compare=previous`, rather than independently loading the sales and marketing endpoints.
- The existing UI already renders a “Продажи и воронка” panel with metric cards, period comparison, lead-cohort funnel, stage distribution, transition table, stage aging/bottlenecks, stage duration, agent outcome/activity tables, source/channel conversion and showing operations.
- Deal lifecycle remains the canonical source for booking-to-signed-to-completed progression. The lifecycle repository separately protects the manager-only `contract_signed` action and records `signed_at`; no sales screen action may manufacture a lifecycle transition.

This is evidence that a substantial sales analytics slice already exists in source. It is not evidence that the canonical runtime is mounted, the UI has been accepted end-to-end, or the numbers have been validated against production data.

#### 56.3 Funnel and cohort semantics

**Primary cohort:** leads whose `received_at` falls within the selected inclusive date range, evaluated using the repository's UTC date boundaries.

The current sales query joins deals to those cohort leads and includes deals booked before the exclusive end of the selected range. Therefore the report is a lead-received cohort with outcomes observed through the report end; it is not a pure “events that happened during this month” report.

Display the following as separate stages/outcomes:

| Funnel measure | Meaning | Required caveat |
|---|---|---|
| Leads received | Distinct leads received in cohort | Source query currently groups by received date |
| Leads with booking | Distinct cohort leads with at least one booking | One lead may have multiple bookings |
| Bookings | Number of deal/booking records | Not interchangeable with leads-with-booking |
| Leads won | Distinct cohort leads with a signed deal | A lead may have more than one deal |
| Signed / won deals | Deal records with first `contract_signed` milestone | Business date is `signed_at`, fallback to event creation time for legacy events |
| Leads completed | Distinct cohort leads whose deal is operationally completed | Not the same as signed |
| Completed deals | Deal records whose latest lifecycle state at period end is `completed` | Operational terminal state, not bank receipt |
| Active bookings | Deal records not completed/cancelled at period end | A portfolio count, not expected revenue |
| Cancelled bookings | Deal records whose latest lifecycle state at period end is cancelled | Distinguish deals cancelled from leads that had any cancelled booking |

**Required UI language:** “Бронь”, “Договор подписан”, and “Сделка завершена” must remain separate labels in every chart, export, tooltip and summary. Never call bookings “won” merely because the booking record exists.

**Cohort maturity warning:** a lead received near the end of the selected period has had less time to book or complete than a lead received near its beginning. Current-period conversion is therefore provisional and may rise as the cohort matures. The screen must show the cohort window and “результаты наблюдаются по состоянию на конец периода”; comparisons should either use equally mature cohorts or visibly mark unequal maturity. Do not silently interpret an immature cohort as poor source/agent performance.

#### 56.4 Stage progression and bottlenecks

Reuse the existing lifecycle-derived fields:

- Current stage distribution: count of deals by latest lifecycle state before period end.
- Stage transitions: deals entering a stage during the selected period and whether a later transition was recorded before period end.
- Stage duration: sample count, average and median duration between recorded lifecycle events.
- Active-stage bottlenecks: active deal count, average/median/maximum elapsed stage age and descriptive 24h/72h/7d buckets.

Rules:

1. Show sample count beside average/median duration; small samples must not look statistically stable.
2. Stage age is elapsed wall-clock time since the recorded stage event. It is not a contractual SLA or working-hours clock.
3. 24h/72h/7d buckets are descriptive filters, not breach states. Do not color them as overdue unless a separately approved stage SLA exists.
4. A transition rate is valid only for the exact stage-entry cohort and transition definition returned by the repository. Do not calculate it from unrelated current-stage totals.
5. A deal with no next transition by period end is “не продвинулась к концу периода”, not necessarily abandoned or lost.
6. Cancellation is a distinct terminal path. Do not mix cancelled deals into successful conversion or suppress cancellations from funnel context.
7. Do not infer stage reasons from age alone. A manager must open the canonical deal/lifecycle history to inspect actual blockers.

#### 56.5 Source and campaign quality

Reuse the existing marketing analytics fields rather than adding a second attribution model:

- CRM source and channel;
- UTM source, medium and campaign, with content/term/landing-page/referrer retained where available;
- lead volume and leads with first response;
- leads with booking, completed deal, and cancelled booking;
- booking/completion/cancellation rates;
- average and median lead-to-first-booking time;
- average and median booking-to-operational-completion time;
- reviewed campaign mapping where an exact reviewed UTM tuple and effective date match.

Display missing source/channel/UTM as “Не указан” or “Без UTM”; never discard unattributed leads from the denominator without an explicit filter and visible denominator change.

Attribution limits:
- The inspected source uses lead-level source/channel and UTM fields; this is not evidence of multi-touch attribution or causal incrementality.
- Canonical campaign association uses an exact reviewed UTM tuple and effective-from date. Unmapped or incomplete tuples must remain unassigned, not guessed by fuzzy campaign name.
- Source/campaign conversion is cohort-based and subject to the same maturity warning as the primary funnel.
- A source with few leads must show its sample size and avoid being declared “best” from a single booking.
- Marketing spend, allocated expenses and reconciled marketing cash cost are separate finance/marketing facts. Do not calculate ROI/ROMI from recorded spend alone or treat unreconciled amounts as final cash cost. Any return metric requires an owner-approved revenue/commission basis, cost basis, currency, attribution window and reconciliation rule.
- Keep source quality (response/conversion/completion) distinct from source volume (lead count). High volume does not imply quality; high conversion on a tiny sample does not imply scalable performance.

#### 56.6 Signed-contract and operational outcomes

The Sales screen must expose three separate milestone views:

1. **Booking:** created deal/booking count, leads with at least one booking, active bookings and cancellations.
2. **Signed contract:** first `contract_signed` lifecycle event, using `signed_at` as business milestone date and legacy event creation fallback as already implemented.
3. **Operational completion:** latest lifecycle state `completed` as of the selected period end.

Do not infer any of the following:
- a booking means the developer has legally accepted or signed the contract;
- a signed contract means the transaction is operationally complete;
- operational completion means commission cash has arrived;
- a manager-entered signed date is independent external legal verification;
- a cancellation is a lost lead if the same lead has another active booking.

Finance stays a separate manager-authorized source. If a later owner-approved Sales summary references commission, it must distinguish confirmed expected commission, accrued commission if the source defines it, bank-reconciled receipts, payout records and refunds/reversals. The bank executes transfers; KEY OS records and reconciles evidence. Agent finance remains deferred.

#### 56.7 Portfolio view and forecast boundary

**First release: descriptive portfolio, not probabilistic forecast.**

Allowed:
- active deal count by canonical lifecycle stage;
- elapsed stage age and stage-age buckets;
- known next document/lifecycle milestone where the canonical deal read model exposes it;
- upcoming/overdue document checklist facts where the authorized read model exposes them;
- explicit current state, last recorded lifecycle event and data freshness;
- manager drill-down to the canonical deal and its lifecycle/document evidence.

Not allowed:
- multiplying active deal count by an invented stage probability;
- presenting “expected sales this month” from stage counts or historical averages alone;
- assuming a deal will sign by its current stage-age bucket;
- treating unsigned booking amount, expected commission or agent payout as revenue/cash;
- forecasting from immature cohorts without a maturity adjustment and validated historical baseline.

A future forecast may be proposed only as a separate, owner-approved derived analytics contract. Minimum prerequisites:
1. sufficiently mature historical cohorts with stable stage-entry and stage-transition timestamps;
2. explicit forecast target (booking, signed contract, operational completion, or reconciled commission receipt — never an ambiguous “sale”);
3. explicit forecast horizon and cohort cut-off;
4. calibration by lifecycle stage and relevant segment/source, with minimum sample-size rules;
5. back-testing against historical as-of snapshots, including calibration error and drift;
6. low/base/high range or probability distribution, with sample count, assumptions, confidence/uncertainty and data freshness;
7. no automatic write, reassignment, commission change or employee evaluation from forecast output.

Until those prerequisites are met, label the portfolio “текущие активные сделки” and show factual counts/ages only.

#### 56.8 Screen layout contract

Recommended information hierarchy:

**A. Period and cohort controls**
- Date range, timezone/date basis, comparison period and maturity note.
- Default 30-day view; 90-day comparison remains available as existing UI supports.
- Every panel states its cohort or event-date basis.

**B. Executive outcome strip**
- Leads received.
- Leads with booking and bookings.
- Signed contracts.
- Operationally completed deals.
- Active bookings and cancelled bookings.
- First-response coverage and median first-response elapsed hours where sample exists.

**C. Funnel**
- Lead cohort → leads with booking → signed deals / leads won → completed deals.
- Display both lead-level and deal-level counts where relevant; do not visually imply each count is a one-to-one stage.
- Use explicit denominators and avoid a single conversion chain when multiple bookings per lead exist.

**D. Stage control**
- Current stage distribution.
- Transition table and period comparison.
- Stage duration and bottleneck table with samples and descriptive age buckets.

**E. Sources and campaigns**
- Source/channel table and previous-period comparison.
- UTM/campaign drilldown using reviewed mapping only.
- Sample counts, cohort maturity and attribution caveats.

**F. Portfolio**
- Active deals by stage, age and next recorded milestone.
- Drill down to canonical deal/lifecycle/documents.
- No forecast total in first release.

**G. Exceptions and manager decisions**
- Link relevant WP-08U exception cards (stale projection, stage age, overdue document, missing evidence where applicable).
- “Open deal” and other read navigation are preferred.
- Any write action remains subject to its own existing permission, route and release gate; this screen does not grant a new action.

#### 56.9 Metric and presentation safeguards

- Show counts and rates together; every rate has a named numerator and denominator.
- Distinguish lead-level conversion from deal-level lifecycle outcomes.
- Do not sum “leads with booking”, “bookings”, “signed deals” and “completed deals” as if they were mutually exclusive.
- Compare only equivalent date windows, cohort definitions, outcome cut-offs and attribution bases.
- Previous-period comparison is not automatically a same-maturity cohort comparison.
- Null/unknown values remain unknown; they are not zero.
- Zero denominator produces no rate, not 0% or infinity.
- Averages and medians include sample counts; median is preferred for skewed elapsed-time distributions.
- Show generatedAt/freshness per projection when the UI can obtain it; the current analytics payload does not itself establish a universal atomic snapshot.
- If source or finance sections fail independently, preserve successful sections and mark failed data unavailable/stale; never turn a failed query into zero.
- No global composite “sales score”, agent leaderboard, AI cause attribution or automatic performance verdict is introduced.

#### 56.10 Authorization and integration boundaries

- Analytics endpoints are manager-only at repository validation; BFF allowlist is method/path/query constrained.
- The UI is a presentation layer only. Server-side manager authorization remains authoritative for every read.
- Deal drill-down must use existing deal scope and canonical route; an analytics row or guessed ID is not authorization.
- No broadening of agent permissions, finance scope or manager task detail follows from this screen.
- No new booking, lifecycle, document, commission, bank or inventory command is introduced.
- KEY OS does not reserve, release or change developer inventory.
- The screen must not bypass the closed booking UI gate, the lead-assignment gate, KPI-plan write gate or unresolved manager-task scope.
- The combined widgets endpoint is a composition of existing repositories, not a new independent source of truth.

#### 56.11 Gaps and implementation backlog

| ID | Priority | Finding / required treatment |
|---|---|---|
| W-01 | P0 release gate | Canonical Event Core/auth/BFF runtime and database readiness remain unproven under WP-08P; analytics source presence is not release acceptance. |
| W-02 | P1 | Current cohort outcome semantics can make recent cohorts appear weaker due to unequal time-to-mature; add visible maturity context and/or an approved mature-cohort comparison. |
| W-03 | P1 | Funnel combines lead-level and deal-level outcomes; UI must show both units and denominators and avoid misleading one-to-one visual steps. |
| W-04 | P1 | Current dashboard exposes stage age buckets but no owner-approved stage SLA; retain neutral descriptive labels. |
| W-05 | P1 | Source/campaign quality requires sample-size and attribution completeness context; no causal or multi-touch claims. |
| W-06 | P1 | The existing dashboard does not provide a calibrated portfolio forecast; keep forecast out of first release. |
| W-07 | P1 | Add per-section generatedAt/freshness and partial-failure presentation through the existing projection contract; do not claim atomic snapshot. |
| W-08 | P2 | Consider a dedicated portfolio table with next milestone and canonical deal deep link, only from already-authorized deal/document projections. |
| W-09 | P2 | Any commission/ROI summary requires separate owner-approved metric and finance reconciliation contract; manager finance remains separate by default. |

#### 56.12 Acceptance scenarios

1. A cohort of 10 leads with 12 bookings displays 10 leads-with-booking and 12 bookings, without capping bookings at 10.
2. One lead with two bookings and one signed deal is not counted as two signed leads.
3. A booking is never displayed as a signed contract.
4. A signed contract is never displayed as an operationally completed deal.
5. A completed deal is not presented as a bank-reconciled commission receipt.
6. A contract signed date uses `signed_at`; legacy fallback is labelled/documented.
7. Deals booked after the selected cohort's end are excluded from outcomes observed at that period end.
8. Recent cohort results are marked provisional/unequal maturity rather than judged against mature cohorts.
9. Stage transition rates use the correct stage-entry cohort and do not divide by current stage totals.
10. A deal without a later stage event is “not advanced by period end”, not automatically lost.
11. Stage age 72h is not labelled SLA breach without an approved SLA.
12. Average and median stage durations show sample counts; empty samples are unknown.
13. Missing source/UTM remains in the denominator as unattributed unless the user explicitly filters it out.
14. UTM campaign mapping requires exact reviewed tuple and effective date; fuzzy matches are not silently assigned.
15. A low-volume source is not ranked as best based on a single booking.
16. Recorded marketing spend is not treated as reconciled cash cost or ROI denominator without the required finance evidence.
17. Source conversion and campaign conversion use the same cohort window and outcome cut-off as their displayed denominator.
18. Cancelled booking count and leads-with-cancelled-booking remain separate.
19. A lead with one cancelled booking and another active booking is not labelled as a fully lost lead.
20. A forecast is absent from first-release UI unless its separate owner-approved calibration and back-test requirements are satisfied.
21. An analytics failure is shown as unavailable/stale, not zero; successful sections remain visible.
22. A manager-only analytics endpoint denies a non-manager even if the UI route is opened directly.
23. Analytics IDs do not bypass canonical deal-scope checks on drill-down.
24. No Sales screen action bypasses booking, assignment, KPI, task or finance gates.
25. No screen operation mutates developer inventory.

#### 56.13 Source basis and hashes

Static source files inspected on `feature/key-os-phase2-won-milestone-ui`:

| Source | Blob SHA |
|---|---|
| `crm-sales-analytics-repository.mjs` | `659397ecb40fb9f8252bbe8e5b014e32fa3744ca` |
| `crm-widget-aggregation-repository.mjs` | `a04f7c992fe686c23f1b5b8272cf1e434dd59340` |
| `crm-marketing-analytics-repository.mjs` | `a353f787396c40d4932c3c456ec46a7d26d9d562` |
| `crm-http.mjs` | `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5` |
| `event-core-auth-proxy.mjs` | `d8a19833357420f085edf40e91feb2096f6c2bf1` |
| `app.js` | `7e3dcb801a00ac942bbe7c1528db919f8aa771db` |
| `deal-lifecycle-repository.mjs` | `797af558e4955d9c409fe42bea3d4ab4a1829c76` |
| `deal-repository.mjs` | `d5564a027db833086b23c24aaef202e6e0348b0c` |

This section is a documentation-only architecture and static source trace. No source code, schema, migration, route allowlist, permission policy, UI, tests, CI, runtime, browser, database, deployment or external provider configuration was changed or executed. All acceptance scenarios remain NOT RUN. `INTERNAL_ONLY / NOT_RELEASE_READY` remains; Gate B source-edit authorization remains closed; `main` is untouched.


---

### 57. WP-08X — Finance Screen: Management Cash Control, Commission Evidence, Expenses and Reconciliation

**Status:** architecture and static source reconciliation only. Manager finance remains in first-release scope under existing permissions. Agent finance remains DEFERRED. This section does not authorize source edits, permission changes, bank execution, financial policy changes or release.

#### 57.1 Purpose and boundary

The Finance screen is a manager-only operational control surface over existing canonical finance repositories. It must answer:

1. What bank/cash movements have been recorded, and which are reconciled?
2. What account balances can be supported by opening-balance evidence plus reconciled movements?
3. Which commission bases are confirmed and supported by valid deal evidence?
4. Which expenses are planned, accrued, paid and bank-reconciled?
5. Which movements remain unmatched or require reconciliation?
6. What compensation has been allocated, recorded as paid, refunded or remains outstanding?
7. Which data is missing, stale, truncated or unavailable?

**KEY OS is not a bank and does not execute transfers.** The bank or cash operator performs the actual movement. KEY OS records/imports the fact and reconciles it to bank evidence. A KEY OS payout record is not proof that the bank executed the transfer.

Do not create a second finance ledger, second commission engine or independent account balance store. Reuse existing Finance repositories/read models and bank-statement import/matching infrastructure.

#### 57.2 Static source trace — current capability

Read-only source inspection on `feature/key-os-phase2-won-milestone-ui` confirmed:

- `finance-read-model.mjs` exposes manager-policy-protected overview, CFO/register snapshot, account-balance, movement-history, expense/deal/agent compensation reads and deal-specific finance evidence.
- `finance-repository.mjs` contains transactional, idempotent write commands for commission basis/evidence, agent allocation, expenses, movements and reconciliation. The repository requires injected operation-specific authorization policies and does not grant roles itself.
- `first-slice-crm-runtime.mjs` wires finance reads and writes to manager role checks plus named actions:
  - `finance.read`
  - `finance.commission_basis.record`
  - `finance.expense.record`
  - `finance.movement.record`
  - `finance.movement.reconcile`
  - `finance.agent_compensation.configure`
  - `finance.agent_compensation.pay`
  - `finance.agent_compensation.refund`
  - `finance.commission_basis.evidence.add`
  - `finance.commission_basis.evidence.revoke`
- `crm-http.mjs` routes finance paths through explicit manager finance-read authorization and named action checks for mutations. Repository policies independently enforce manager authorization.
- Local Admin BFF has explicit method/path/query allowlist entries for overview, CFO snapshot, account balances, journal, movement history, agent/deal registers, expenses, compensation, commission basis, movement record/reconcile and evidence add/revoke.
- The UI already has a manager Finance workspace with independently loaded sections: account balances, overview, deal register, unreconciled queue, movement history, expenses, agent compensation and monthly compensation summary. It uses `Promise.allSettled` and section-specific errors rather than treating one failed section as zero.
- Deal-specific finance evidence drill-down already loads `GET /api/crm/finance/deals/:dealId`.
- Bank statement adapter/integration wiring exists in the runtime; its presence does not establish that a real bank account is connected, credentials are configured or reconciliation has been accepted in a canonical environment.
- Account-balance and finance read models are separate from sales analytics; sales metrics must not substitute for finance facts.

These are source-presence findings only. They do not prove canonical runtime activation, external bank connectivity, real statement ingestion, production data correctness or end-to-end acceptance.

#### 57.3 Canonical financial fact model

The UI and every export must preserve these distinctions:

| Fact | Meaning | Must not be presented as |
|---|---|---|
| Planned expense | Intended future cost | Accrued liability or cash outflow |
| Accrued expense | Recorded obligation/cost | Paid expense |
| Recorded expense payment | Payment movement entered in KEY OS | Bank-confirmed payment until reconciled |
| Reconciled expense payment | Movement matched to bank/cash evidence | Complete statutory accounting |
| Expected commission | Contractual/management expectation recorded against deal | Revenue received or cash |
| Confirmed commission basis | Expected commission marked confirmed and supported by valid active evidence | Bank receipt |
| Commission receipt movement | Inflow recorded against deal | Verified receipt until reconciled |
| Reconciled commission receipt | Bank evidence matched to recorded inflow | Agent payout |
| Agent allocation | Manager-recorded compensation share/amount | Earned cash transfer |
| Agent payout record | Outgoing movement recorded in KEY OS | Proof of bank execution until reconciled |
| Refund/reversal | Explicit correction/reversal record | Deletion or silent edit of original fact |
| Internal transfer | Two linked legs between managed accounts | External inflow/outflow or revenue |

Amounts must always carry currency. Do not aggregate unlike currencies or convert them without an approved exchange-rate source, date basis and conversion policy.

#### 57.4 Account balances and cash position

Existing account balance view is derived from:
- immutable opening balance and opening-balance date/evidence;
- reconciled net movements associated with the account;
- pending inflows/outflows shown separately;
- unallocated movements classified by reason (before opening balance, unknown account, currency mismatch, missing account).

Rules:
1. “Confirmed balance” means opening balance plus reconciled net movements under the current account model; it is not a bank live balance.
2. Pending/unreconciled movements must not change confirmed balance.
3. No opening balance is not the same as zero cash.
4. Unknown account, missing account, currency mismatch and pre-opening movements remain visible in an unallocated bucket; do not silently discard them.
5. Internal transfer legs are excluded from external inflow/outflow totals and shown separately.
6. Never sum balances across currencies.
7. Display account reference, currency, opening-balance date and evidence provenance; protect sensitive account identifiers under the existing manager scope.
8. The overview's movement totals are not per-account balances. Use the account-balance read model for account balances.
9. If an account snapshot is unavailable, show “Недоступно”, not zero.

#### 57.5 Commission basis and evidence

Commission basis is deal-linked and distinct from booking:

- Manager records deal type, currency, expected commission and confirmation state.
- A confirmed basis requires at least one valid active attachment belonging to the same deal, available and malware-scan clean, with checksum and scan timestamp.
- Evidence can be added or revoked through distinct named actions; revocation requires a reason and is audited.
- Revocation is serialized against receipts and allocations so a stale evidence state cannot silently authorize downstream finance operations.
- A basis can become unsupported if all evidence is revoked or no longer valid; the screen must show this state explicitly.
- Commission basis overview is a current all-deals snapshot in the inspected read model, not automatically filtered to the movement/expense date period. Label its as-of basis separately.
- A developer confirmation document is not required to record the booking itself. This does not waive the separate commission-basis evidence requirement.
- A confirmed expected commission remains an expectation; only a reconciled receipt movement establishes recorded bank-reconciled cash receipt.

No sales dashboard, booking form or deal lifecycle transition may implicitly confirm commission basis.

#### 57.6 Expenses, payment and cost attribution

Keep the existing expense lifecycle and movement records separate:

- Planned vs accrued status.
- Fixed vs variable classification.
- Direct deal cost vs company overhead.
- Planned/incurred/due dates.
- Deal link for direct deal costs.
- Recorded payment movement(s), partial payment and outstanding amount.
- Reconciled paid total as a distinct fact.

Rules:
1. A direct deal cost must have a canonical deal link.
2. A recorded payment may be partial; do not mark the expense fully paid based on a single movement unless outstanding amount is zero.
3. Recorded paid total and reconciled paid total are separate columns.
4. A payment form records an already-executed payment; it does not initiate a bank transfer.
5. Expense-only writes do not establish cash movement. The cash balance changes only when a corresponding movement is recorded and reconciled.
6. Marketing spend records and finance expense/payment records must not be double-counted. Campaign spend is a management attribution record; payment movement is the cash fact.
7. Planned, accrued, paid and reconciled expense amounts must not be collapsed into one “expenses” total without explicit label and state filter.

#### 57.7 Movements and reconciliation queue

The movement register must expose at minimum:
- movement date, type, direction, amount and currency;
- account and counterparty references;
- deal/expense/agent link where present;
- compensation month where relevant;
- purpose/evidence reference;
- reconciliation status and reconciler;
- reversal relation and idempotency-safe duplicate state.

The reconciliation queue is an exception worklist, not proof of fraud or loss.

Rules:
1. Unreconciled is “ожидает сверки”, not “ошибка”, “потеря” or “мошенничество”.
2. Reconciliation requires bank/cash evidence and an authorized manager action.
3. A matched statement row must be unique and consistent with amount, currency, date and account/movement context under the matcher contract.
4. Partial, combined, duplicate, fee-adjusted, reversed and unmatched bank movements require explicit supported matching outcomes; never force a match solely to clear the queue.
5. Internal transfer legs are reconciled against their respective source/destination evidence and remain a linked pair.
6. A duplicate import must not create duplicate financial facts; preserve statement import identity/idempotency.
7. Reversal/refund is an explicit new fact linked to the original, not an edit/delete of historical movement.
8. If reconciliation evidence is unavailable, the item remains pending.
9. A failed refresh after a successful command must never cause the write to be replayed. The UI already warns to refresh rather than resubmit; preserve this behavior.

#### 57.8 Agent compensation — manager-only first-release boundary

First release retains manager-controlled:
- compensation allocation/configuration;
- payout recording;
- refund/reversal recording;
- reconciliation and compensation summaries.

Agent finance remains deferred:
- no agent self-read route;
- no agent compensation workspace;
- no agent finance permissions;
- no agent-specific finance projections or exports;
- no self-service payout/refund action.

Do not infer that a manager-visible compensation register can be exposed to agents by filtering rows in the browser. Any future agent finance phase requires a separate owner decision and independent own-record authorization audit.

The compensation view must distinguish:
- deal allocation / expected agent share;
- earned/accrued amount only where the canonical source defines it;
- payout movement recorded;
- bank-reconciled payout;
- refund/reversal;
- outstanding amount and unmatched movement.

A payout record is not proof of payment until the related bank movement is reconciled. Preserve immutable booking-agent attribution and do not silently reassign historical compensation when current lead ownership changes.

#### 57.9 Screen information architecture

**A. Period and as-of controls**
- Movement/expense date range.
- Account balance “as of” date and opening-balance provenance.
- Commission basis snapshot as-of timestamp (not falsely constrained to movement date).
- Currency filter with no implicit conversion.
- Per-section generatedAt/freshness and pagination/truncation indicators.

**B. Financial overview**
- External inflows and outflows by currency and reconciliation status.
- Internal transfers separately.
- Planned/accrued expenses separately.
- Expected commission grouped by confirmation and evidence validity.
- Explicit note: overview is operational, not statutory P&L, tax or accounting reporting.

**C. Accounts**
- Opening balance, reconciled net movement, confirmed balance.
- Pending inflow/outflow.
- Unallocated movement exceptions and reasons.
- No cross-currency total.

**D. Commission register**
- Deal, booking date, basis type, expected commission, currency.
- Confirmation state and evidence validity.
- Evidence add/revoke history and canonical deal drilldown.
- Do not display as cash received.

**E. Expenses**
- Planned/accrued register.
- Direct/overhead and fixed/variable classes.
- Deal linkage for direct cost.
- Recorded vs reconciled paid totals and outstanding amount.
- Payment record command only after external payment occurred.

**F. Movements and reconciliation**
- Filterable, paginated movement history.
- Unreconciled queue with source evidence and authorized reconcile action.
- Reversal/refund relations and internal transfer pairs.
- No “clear all” or forced reconciliation action.

**G. Agent compensation**
- Manager-only allocations, payouts, refunds and summary.
- Immutable booking-agent snapshot attribution.
- Separate recorded payout and reconciled payout.
- No agent self-service UI.

**H. Deal finance drilldown**
- Existing read-only deal finance route.
- Basis, evidence validity, receipts, expenses and movements linked to deal.
- Distinguish missing, revoked, invalid and unavailable evidence.

#### 57.10 Authorization and integration contract

- All finance reads are manager-only via `finance.read`; repository policies validate active manager principal and resource context.
- Mutations require exact operation-specific named actions; never introduce blanket `finance.write`.
- BFF allowlist is exact method/path/query constrained; keep it that way.
- The browser is not an authorization boundary. Do not fetch manager-wide data and hide rows for a future agent screen.
- Finance mutation requires idempotency key and trusted actor from session; client cannot choose actor identity.
- Preserve repository transactions, audit evidence, idempotency and resource lock order.
- Commission evidence add/revoke and payout/reconciliation are separate commands with distinct permissions.
- No route or permission is added by the Finance screen contract.
- Bank integration can import/compare statements; it must not initiate outgoing transfers.
- No inventory mutation, booking prerequisite or agent finance expansion.

#### 57.11 Source gaps and operational readiness

| ID | Priority | Finding / required treatment |
|---|---|---|
| X-01 | P0 release gate | Canonical Event Core/auth/BFF/database runtime and protected-route acceptance remain unproven under WP-08P. |
| X-02 | P0 release gate | Private attachment storage and malware scanner must be operational for confirmed commission basis evidence; source configuration defaults disabled. |
| X-03 | P1 | Real bank statement connectivity, credentials, account ownership and import/matcher acceptance are not established by static source presence. |
| X-04 | P1 | Overview period and commission basis as-of semantics differ; UI must label each section's date basis. |
| X-05 | P1 | Partial failures and truncation must be visible per section; never substitute zero for failed/unloaded pages. |
| X-06 | P1 | Confirmed account balance is an evidence-derived management balance, not a live bank balance; display this limitation persistently. |
| X-07 | P1 | Reconciliation edge cases (partial/combined/fee/duplicate/reversal) need canonical fixture-backed acceptance before pilot. |
| X-08 | P1 | Compensation attribution must remain tied to immutable booking-agent snapshot, not current lead owner. |
| X-09 | P2 | Manager workbench may later show a compact finance health summary by composing this read model; do not duplicate calculations or ledger facts in the home dashboard. |
| X-10 | Deferred | Agent finance is explicitly out of first release; no agent route, permission, projection or UI. |

#### 57.12 Acceptance scenarios

1. A planned expense does not affect cash balance.
2. An accrued expense does not affect cash balance until a payment movement exists and is reconciled.
3. A recorded but unreconciled outflow remains pending and does not reduce confirmed balance.
4. A reconciled outflow reduces the correct account balance in the same currency.
5. A missing opening balance is unknown, not zero.
6. Unallocated movements remain visible with a reason and are not silently dropped.
7. Internal transfer legs do not inflate external inflow/outflow totals.
8. Cross-currency account balances are never summed without an approved conversion policy.
9. Commission basis expected total is never labelled revenue received or cash.
10. Confirmed commission basis without active clean-scanned same-deal evidence is not treated as valid.
11. Revoked evidence removes basis validity and preserves revocation reason/history.
12. Commission receipt remains pending until matched to bank evidence.
13. A bank-reconciled commission receipt is distinct from agent payout.
14. Agent allocation is distinct from payout movement.
15. A recorded payout is not displayed as bank-paid until reconciled.
16. A refund/reversal creates a linked historical fact and does not delete the original.
17. Partial expense payments leave a correct outstanding balance.
18. Direct deal expense without a canonical deal link is rejected.
19. Expense-only write does not change account cash balance.
20. A duplicate statement import does not create duplicate movements.
21. Partial/combined/fee-adjusted bank matching does not force a false one-to-one reconciliation.
22. Failed finance subsection remains unavailable/stale and is not shown as zero.
23. Pagination truncation is visible and totals are not implied complete when only a page is loaded.
24. A non-manager cannot read finance even when directly calling the endpoint.
25. A manager lacking the operation-specific action cannot record/reconcile that operation.
26. Client-supplied actor identity cannot override trusted session principal.
27. Agent cannot read manager-wide compensation register, payout history or finance summaries.
28. Current lead reassignment does not rewrite historical booking-agent compensation attribution.
29. A successful write followed by read-refresh failure is not resubmitted by the UI.
30. Bank transfer execution is never invoked by KEY OS.
31. Finance screen cannot reserve or change developer inventory.
32. All monetary values retain currency and explicit period/as-of basis.

#### 57.13 Source basis and hashes

Static source files inspected on `feature/key-os-phase2-won-milestone-ui`:

| Source | Blob SHA |
|---|---|
| `finance-read-model.mjs` | `307785670871ec801ba99c0540650fb21f559b9f` |
| `finance-repository.mjs` | `0852dd35156fd88548cd4567dda41528fb8a18c8` |
| `crm-http.mjs` | `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5` |
| `first-slice-crm-runtime.mjs` | `d341aae32f14364ceeb9a5ce78131afd53f73e44` |
| `event-core-auth-proxy.mjs` | `d8a19833357420f085edf40e91feb2096f6c2bf1` |
| `app.js` | `7e3dcb801a00ac942bbe7c1528db919f8aa771db` |

This section is a documentation-only architecture and static source trace. No source code, schema, migration, route allowlist, permission policy, UI, bank credential, external transfer, tests, CI, runtime, browser, database, deployment or provider configuration was changed or executed. All acceptance scenarios remain NOT RUN. Agent finance remains DEFERRED. `INTERNAL_ONLY / NOT_RELEASE_READY` remains; Gate B source-edit authorization remains closed; `main` is untouched.


---

### 58. WP-08Y — Manager Decisions Center: Decision Inbox, Evidence Review, Authorized Action and Outcome Verification

**Status:** architecture and static source reconciliation only. This contract composes existing read models, notifications, canonical records and already-authorized commands. It does not create a new CRM/task lifecycle, approval engine, decision ledger, autonomous agent, permission or source-edit authorization.

#### 58.1 Purpose and operating loop

The Manager Decisions Center is the manager's daily control surface. It converts signals already present in KEY OS into a traceable human operating loop:

1. **Detect:** receive an operational signal from an existing bounded projection or notification.
2. **Triage:** understand severity, freshness, age and whether action is actually required.
3. **Inspect:** open the canonical lead, task, showing, deal, document, finance movement or KPI source.
4. **Decide:** choose an available, server-authorized action; or record that no action is required through the existing canonical workflow where supported.
5. **Execute:** submit one command against the canonical resource, with its existing permission, idempotency and expected-version rules.
6. **Verify:** reload the canonical resource and dependent projections; confirm the actual persisted outcome.
7. **Close the loop:** the signal disappears or changes only when its source condition changes or an existing read receipt is marked. Do not invent a separate “resolved” state.

The center must never autonomously assign leads, reassign tasks, change deal stages, approve commission, record bank payments, reconcile movements, contact clients or change developer inventory.

#### 58.2 Static source trace — current capability

Read-only inspection on `feature/key-os-phase2-won-milestone-ui` confirmed:

- `crm-notification-repository.mjs` composes notifications from existing audit events, task rows, calendar/showing state, workflow notifications, first-response policy, manager operations signals and KPI performance. It returns a bounded, time-sorted feed and computes read state from per-user notification receipts.
- Notification types include lead assignment/reassignment, task assignment/status/reassignment/due, workflow notification, meeting invitation/reminder, first-response signal, showing completion/attendance/follow-up/no-show-recontact and manager-level overdue/unassigned/48h/KPI signals.
- `markRead` persists a per-user receipt in `key_notification_receipts`. This is a read receipt, not a domain resolution, approval or acknowledgement of the underlying business issue.
- `crm-operations-repository.mjs` exposes a manager-only overview with per-agent lead/task counts and aggregate operational signals. Its current implementation also returns individual open task rows with task title/description, agent, lead status and contact name. That broad task-row exposure contradicts the established D-07 aggregate-only rule and WP-08R/U P0 finding; it must not be copied into the Decisions Center.
- `crm-workflow-automation-repository.mjs` manages manager-owned policy thresholds and produces a bounded preview; its policy keys are limited to first response, lead inactivity and overdue task. Preview is not proof of scheduled execution or completed remediation.
- `crm-workflow-trigger-outbox-repository.mjs` appends trigger events from audit events transactionally and dispatches pending outbox rows to a queue with fingerprint/idempotency checks. This is workflow-trigger infrastructure, not a universal CRM event log or a manager decision record.
- Event Core exposes existing manager operations, notifications and workflow/automation read paths; Local Admin BFF has explicit GET allowlist entries for operations overview, notifications and automation preview/workflow/notification reads.
- The current UI state already has separate operations, workflowAutomation and notifications slices. It has no dedicated Decisions Center state/route or unified decision-review action contract.
- Existing commands remain distributed across canonical CRM domains: lead assignment, task status, calendar/showing attendance and feedback, deal booking/lifecycle/documents, finance, KPI plan and marketing. Their current gates and missing route parity are unchanged by this proposal.

Source-presence findings do not establish canonical runtime activation, complete route parity, valid production data, background worker operation or end-to-end acceptance.

#### 58.3 Decision item is a derived card, not a new domain entity

A card is a temporary projection of an existing source condition. Minimum presentation fields:

- `sourceType` and immutable `sourceId`;
- `reasonCode` and `policyVersion`;
- human-readable observation and why it matters;
- severity band from WP-08U: Blocking / Overdue / Attention / Information;
- age clock and due basis (wall-clock, event time, policy threshold, or period);
- owner/assignee only where the current read scope authorizes it;
- source `generatedAt`, freshness and data-health state;
- evidence summary with links to canonical source facts;
- allowed next steps as server-projected capabilities, not client-guessed buttons;
- canonical deep link and last verified source state.

The existing WP-08U deduplication key `(sourceType, sourceId, reasonCode, policyVersion)` remains the conceptual identity for a derived signal. Do not persist a second exception table solely to keep cards visible.

#### 58.4 Decision taxonomy and routing

| Decision category | Example signal | Required inspection | Allowed handling |
|---|---|---|---|
| Incoming lead control | Unassigned lead / first-response threshold | Canonical lead and assignment history | Open lead; assignment only after existing Gate B and scoped preview/command acceptance |
| Team execution | Overdue task / workload imbalance | Authorized manager task view; currently incomplete | Aggregate-only view until separate manager task scope is approved |
| Showing outcome | Completed showing without attendance or follow-up | Canonical calendar event and feedback history | Existing attendance/feedback commands only within current scope |
| Sales progression | Deal stage age / missing next document | Canonical deal lifecycle and document register | Existing authorized lifecycle/document action; age alone is not a failure verdict |
| Booking | New or changed booking | Deal and booking snapshot | Manager-only booking command remains gated pending BFF/action/E2E acceptance |
| Contract milestone | Contract signed / completion | Lifecycle history and signedAt evidence | Existing manager-only contract-signed action; no inferred legal verification |
| Finance control | Unreconciled movement / commission evidence issue | Finance movement, statement evidence, deal basis | Existing manager finance permissions; bank executes transfer |
| KPI / performance | Below-plan heuristic | KPI plan, period, denominator and activity cohort | Coaching/investigation prompt, not employee verdict or automatic penalty |
| Data health | Stale/failed/unauthorized projection | Source timestamp, error and authorization result | Refresh/retry read only; never replay prior write |

#### 58.5 Severity, confidence and freshness are separate dimensions

- Severity describes operational urgency, not certainty or blame.
- Confidence describes what the source actually proves. A missing registered outbound interaction does not prove a call was not made; a completed showing without attendance does not prove no-show; an unreconciled movement does not prove loss/fraud.
- Freshness describes how current the projection is. A high-severity card with stale data must be marked stale and cannot offer a destructive command based on stale assumptions.
- Authorization is not a severity. Unauthorized means do not expose details or actions; do not convert it to an empty result.
- Unknown/missing values remain unknown; they are not zero.
- Stage age buckets are descriptive absent an owner-approved SLA. KPI pace is a calendar-day heuristic, not a forecast.
- Never compute a composite AI risk score or sort agents into a punitive leaderboard from these cards.

#### 58.6 Daily screen layout

**A. Decision header**
- Selected business date/timezone and manager identity from trusted session.
- Counts by severity and data-health state.
- “Last updated” per underlying projection; no global atomic snapshot claim.
- Quick filter by category, severity, owner only where permitted, and freshness.

**B. Needs attention queue**
- Reuse WP-08U cards and taxonomy; no duplicate exception calculation.
- Group Blocking → Overdue → Attention → Information, then age within band.
- Deduplicate repeated source signals; show count only where multiple independent canonical sources are represented.
- Keep read/unread receipt separate from source condition and severity.

**C. Decision detail panel**
- Observed fact, source, timestamp, cohort/period, current owner and source freshness.
- Why it surfaced and what is not known.
- Canonical record preview under the same authorization scope as the destination.
- Available next steps and required permission.
- Prior relevant audit/lifecycle evidence when authorized.
- No copied contact PII or task description in a broad queue card.

**D. Action confirmation**
- One action at a time.
- Display exact target resource, effect, expected version/current state and any required reason.
- Require explicit user confirmation for destructive/reassigning/financial actions where the existing command requires it.
- Reuse canonical command forms; do not introduce a generic “fix” endpoint.
- If permission or route gate is closed, show “Недоступно в текущем релизе” and a safe read-only destination.

**E. Outcome verification**
- Re-read canonical record after successful command.
- Refresh only dependent existing projections via the documented projection dependency contract.
- If write succeeded but refresh failed, show “Действие сохранено; данные требуют обновления” and never submit the write again automatically.
- If source condition persists, keep the card or regenerate it from the source; a read receipt does not suppress the underlying issue.
- If source condition clears, derived card naturally disappears or changes category.

**F. Decision history**
- First release: use canonical audit/event history already available for the source record.
- Do not create a second append-only decision ledger or free-form manager action log.
- A future cross-resource decision journal requires separate owner-approved retention, privacy, audit and data model contract.

#### 58.7 Command and permission contract

The Decisions Center is an orchestration/presentation layer only:

- Server-projected capabilities may guide UI visibility but never replace server-side named-action, resource-scope and route checks.
- Every write goes through the existing canonical endpoint/repository and preserves trusted actor, idempotency, expectedVersion, transaction/audit/outbox and conflict semantics.
- Do not pass client-supplied actor, role, owner or resource scope as authority.
- Do not add `manager.decision.execute`, generic `crm.resolve`, `workflow.approve` or blanket `finance.write`.
- Do not convert a notification into an approval request unless the source domain already has an explicit approval contract.
- A read receipt is not an approval, dismissal, snooze or resolution.
- Do not expose manager-wide finance, agent compensation, contact PII or task details in a general card feed.
- Agent finance remains deferred. Bank execution remains external. Developer inventory remains external.
- Existing booking, lead assignment, KPI plan write, Buyer Matching writes and manager task-detail gaps remain under their current release gates.

#### 58.8 Open gaps and delivery sequence

| ID | Priority | Finding / required treatment |
|---|---|---|
| Y-01 | P0 | Fix WP-08R/U broad operations overview leak: manager overview must not return individual task/contact rows. Decisions Center must consume aggregate signals only until separately scoped manager task read is approved. |
| Y-02 | P1 | No dedicated unified Decisions Center route/state exists; compose current notifications, WP-08U exception cards and domain read models in UI without adding a second exception engine. |
| Y-03 | P1 | Current notification receipt is a read marker, not resolution. UI must explain this and keep source condition visible until it changes. |
| Y-04 | P1 | Notification list combines heterogeneous generated/event timestamps and bounded windows; each card must show its own time basis and source freshness. |
| Y-05 | P1 | Manager task detail/reassignment scope remains absent; do not expose task titles/descriptions via operations overview or decision cards. |
| Y-06 | P0 release gate | Canonical Event Core/auth/BFF/database runtime and acceptance remain blocked under WP-08P. |
| Y-07 | P1 | Workflow preview/outbox infrastructure does not establish a continuously running worker/scheduler or autonomous remediation; label preview/manual/queued states truthfully. |
| Y-08 | P1 | Add consistent per-projection generatedAt/freshness/error and partial-failure semantics using existing loaders/dependency map; no global snapshot claim. |
| Y-09 | P1 | Action availability needs a server-derived capability contract or existing endpoint checks; do not derive permission from role strings in UI. |
| Y-10 | P2 | Cross-resource decision history is not present; use canonical audit histories first and seek separate approval before introducing a persistent decision journal. |

**Delivery order:**
- **Y0 — Safety prerequisite:** remove individual task/contact rows from broad manager overview and verify aggregate-only response.
- **Y1 — Read-only composition:** create a manager-only screen over existing notification/exception/domain read models; no new commands.
- **Y2 — Evidence and verification:** canonical drill-down, freshness/partial-failure and post-command refresh.
- **Y3 — Existing command affordances:** expose only already-integrated, accepted commands; preserve all closed gates.
- **Y4 — Automation:** no autonomous execution in first release. Any future scheduler, retries, approvals or external messaging requires a separate owner decision and operational contract.

#### 58.9 Acceptance scenarios

1. A manager sees only aggregate team task signals in the broad queue; no task title, description, contact name or phone is returned.
2. A non-manager cannot read manager-only operational or decision projections.
3. A read receipt changes read/unread presentation but does not mark a source issue resolved.
4. A source condition that persists remains visible after marking its notification read.
5. A cleared source condition disappears or changes only after canonical source re-read.
6. Every card carries source type/id, reason code, time basis, generatedAt/freshness and canonical destination.
7. A stale card cannot trigger a write based on outdated owner/version/state.
8. Failed or unauthorized source projection is shown distinctly from zero/empty.
9. Partial projection failure does not hide successful independent sections or imply a global snapshot.
10. A 48h no-outbound signal is not described as proof no call occurred.
11. Missing attendance is not automatically described as buyer no-show.
12. Unreconciled movement is not described as loss/fraud.
13. Stage age alone does not produce an SLA breach or employee performance verdict.
14. KPI pace signal includes period/target/actual and is labelled heuristic.
15. A task detail link is not shown as authorized while manager task scope remains unavailable.
16. A lead assignment action is unavailable while Gate B remains closed.
17. Booking action remains unavailable until exact BFF route, named action and canonical E2E acceptance pass.
18. KPI plan write remains gated; read-only performance remains separate.
19. Finance action requires exact manager named action and canonical resource; no generic resolve/finance write action exists.
20. A manager decision cannot trigger a bank transfer; actual transfer remains bank-owned.
21. No card or command changes developer inventory.
22. Every mutation uses the canonical command, trusted actor, idempotency and expected-version contract where required.
23. Duplicate command response does not create a second audit/domain outcome.
24. Stale-version conflict returns the user to canonical current state; no blind overwrite.
25. Successful write followed by read-refresh failure is not resubmitted.
26. A card disappears because source condition cleared, not merely because the manager marked it read.
27. Workflow preview is not labelled completed automation or proof a background worker ran.
28. Queued workflow event is not labelled successful business remediation.
29. Agent finance data/routes/actions remain absent from first-release decision surface.
30. Cross-resource decision journal is not persisted without separate approval.

#### 58.10 Source basis and hashes

Static source files inspected on `feature/key-os-phase2-won-milestone-ui`:

| Source | Blob SHA |
|---|---|
| `crm-notification-repository.mjs` | `6f76191f4c27820c69f451bcbfe5a7267dca915b` |
| `crm-operations-repository.mjs` | `b95db020ce2120c0f5058f2c2b8cf58deade4684` |
| `crm-workflow-automation-repository.mjs` | `298a4c8dfdeee68637d5192e20336e11818fb2f7` |
| `crm-workflow-trigger-outbox-repository.mjs` | `99930b4e1f3cd7eb40df3a050e259b7bd08bc04c` |
| `crm-http.mjs` | `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5` |
| `event-core-auth-proxy.mjs` | `d8a19833357420f085edf40e91feb2096f6c2bf1` |
| `app.js` | `7e3dcb801a00ac942bbe7c1528db919f8aa771db` |

This section is a documentation-only architecture and static source trace. No source code, schema, migration, route allowlist, permission policy, UI, tests, CI, runtime, browser, database, external messaging, bank transfer, deployment or provider configuration was changed or executed. All acceptance scenarios remain NOT RUN. Agent finance remains DEFERRED. `INTERNAL_ONLY / NOT_RELEASE_READY` remains; Gate B source-edit authorization remains closed; `main` is untouched.


---

### 59. WP-08Z — Unified Search: Cross-Domain Discovery, Scope-Preserving Results and Canonical Navigation

**Status:** architecture and static source reconciliation only. Reuses the existing global-search repository and canonical domain read routes. This contract does not authorize source edits, a second search engine, a new index service, a new permission, or exposure of currently restricted records.

#### 59.1 Purpose

Unified Search is the navigation layer for finding records across KEY OS without requiring the user to know which workspace contains them. It should answer:
- Which canonical record matches this name, phone, identifier, project, property or business reference?
- What type of record is it?
- What minimal context helps distinguish duplicate/related results?
- Where can the user open the canonical record?
- Is the result current and visible under the user's own authorization scope?

Search is discovery, not an alternative record detail API. Search results must be minimal and every destination must re-authorize access to the canonical resource.

#### 59.2 Static source trace — current implementation

Read-only source inspection on `feature/key-os-phase2-won-milestone-ui` confirmed:

- `crm-global-search-repository.mjs` already implements `search(principal, rawQuery, {limit})`.
- Query normalization uses Unicode NFKC, trims and collapses whitespace, requires 2–100 characters and rejects control characters. Result limit is bounded 1–60 (default 50).
- Existing UNION search covers leads, contacts linked to at least one visible lead, tasks, interactions, deals/bookings, developers, residential projects and properties/units.
- Agent search scopes leads, contacts and interactions to leads currently assigned to the agent. Task search includes tasks assigned to the agent or linked to a lead currently assigned to the agent. Deal search currently filters only by current lead owner, unlike the canonical deal detail scope which also permits the immutable booking-agent snapshot. This is an under-inclusive inconsistency for agents after lead reassignment, not a reason to broaden access.
- The manager search currently searches all tasks, including standalone tasks, and matches against task title/description and linked contact fields. It returns task title and subtitle. This bypasses the separately documented manager task-detail scope gap and conflicts with D-07 aggregate-only policy for broad manager surfaces. Treat this as a P0 search-scope blocker: do not expose manager task results until a dedicated manager task scope is approved and enforced.
- The repository principal validator accepts only active agent/manager users with UUID user IDs.
- Event Core exposes GET `/api/crm/search?q=&limit=`; the handler validates query keys and bounds, then delegates to the repository.
- Local Admin BFF has an explicit GET route allowlist for `/api/crm/search` with only `q` and `limit`.
- The first-slice runtime constructs and injects the global-search repository.
- The inspected `app.js` source does not establish an integrated global-search UI/command palette; current source includes local collection-specific search controls, not evidence of a unified authenticated search surface.
- Existing search does not cover employee directory, calendar events, document register/attachments, finance records, KPI, notifications or audit history. These are not implied to be searchable merely because their workspaces exist.

Source presence and route wiring do not prove canonical runtime activation or end-to-end search acceptance. The Event Core server remains unmounted by default pending WP-08P.

#### 59.3 Searchable entity matrix

| Entity | Current source support | First-release contract |
|---|---|---|
| Leads | Existing global search | Search only within canonical lead scope |
| Contacts | Existing global search | Search only when at least one linked lead is visible; never expose orphan/foreign contact |
| Tasks | Existing global search | Agent scope as existing; manager results blocked until manager task scope approved |
| Interactions | Existing global search | Search only through visible linked lead; do not reveal notes from another agent's lead |
| Deals/bookings | Existing global search | Agent visibility must match canonical deal scope: current responsible agent OR immutable booking-agent snapshot |
| Developers | Existing global search | Search catalog fields permitted by catalog read policy |
| Projects/complexes | Existing global search | Search catalog fields permitted by catalog read policy |
| Properties/units | Existing global search | Search unit/building/section/project and permitted catalog fields; never reserve or mutate inventory |
| Employees/agents | No global-search branch found | Defer until a narrow directory result contract is approved; existing manager directory is not automatically a universal search index |
| Calendar/showings | No global-search branch found | Defer or add only minimal event title/time/type under existing calendar scope; do not expose attendee/contact details outside scope |
| Deal documents/attachments | No global-search branch found | Defer; filenames and document metadata can be sensitive; require same-deal scope and scan/availability rules |
| Finance | No global-search branch found | Keep out of general search in first release; manager-only finance workspace remains the entry point |
| KPI, notifications, audit | No global-search branch found | Keep out of first-release global search; use dedicated workspaces and scoped histories |

#### 59.4 Authorization contract: filter before match, projection and limit

Search must follow the same resource scope as the canonical read route. Applying scope only after returning results is insufficient because result existence, count, order, snippets and latency can disclose hidden records.

Required query shape for every entity:
1. Resolve trusted active principal server-side.
2. Apply canonical resource visibility predicate inside the SQL query (or call a scope-aware repository that does so).
3. Apply search terms only to records within that scope.
4. Project only the minimum fields required for a result card.
5. Apply deterministic ordering and bounded limit after scope.
6. On selection, open the canonical route, which independently rechecks resource scope and field authorization.

Specific invariants:
- Agent lead/contact/interaction visibility remains tied to current assigned lead scope.
- Agent tasks retain existing rule: linked lead is mandatory and task is visible if assigned to agent OR linked lead is currently assigned to agent.
- Agent deals must match canonical deal scope: current lead owner OR immutable booking-agent snapshot. Do not silently drop snapshot-owned historical deals from search.
- Manager task search remains disabled until manager task list/detail scope and standalone-task policy are explicitly approved. Do not use manager role alone as blanket authorization for task descriptions.
- Manager lead/deal/catalog search may use existing manager-scoped repositories; any contact fields returned remain subject to contact/field policy.
- Finance and attachments never inherit access from a general search query.
- Do not use client-side filtering, role-string checks, hidden result cards or guessed URLs as access control.

#### 59.5 Query behavior and relevance

**Input**
- Preserve current normalization and bounds unless a separate owner decision changes them.
- Debounce in UI (suggested 200–300 ms) and cancel/ignore stale responses with sequence guards.
- Minimum 2 normalized characters; do not issue an unbounded empty query.
- Limit 20 visible results in the initial overlay, with a bounded “show more” page if later supported. Repository maximum remains bounded.
- Escape all rendered values; treat query and result text as untrusted data.
- Search by exact UUID/record identifier may be offered as a separate exact-match path; never weaken ordinary text validation or infer entity access from a valid UUID.

**Matching**
- Prefer exact identifier, exact phone/email, exact name/unit, then prefix and token/substring matches. Ranking must be deterministic and explainable.
- Existing `position(lower(query) in lower(concat_ws(...)))` behavior is substring matching, not full-text search or typo tolerance. Do not claim fuzzy/semantic search.
- Do not add fuzzy cross-entity joins that return a result outside the entity's scope.
- Normalize phone punctuation only in a dedicated comparison expression; preserve original display value and do not rewrite stored data.
- Do not search attachment binary contents, private notes, finance memo fields or employee credentials.
- No AI-generated snippets, inferred identities or automatic duplicate merging.

**Grouping**
- Group by entity type with stable labels: Leads, Contacts, Tasks, Interactions, Deals, Developers, Projects, Properties.
- Within group order by exactness/relevance then updated/occurred/booked timestamp; current repository uses timestamp-first ordering, so any relevance-ranking change needs a separate tested implementation contract.
- Display entity type and a minimal, non-sensitive distinguishing subtitle; do not put phone/email or private task descriptions into broad manager results by default.

#### 59.6 Result card and navigation contract

Minimal card:
- entity type;
- title/name or safe display label;
- one-line, non-sensitive distinguishing context;
- status only where canonical read policy permits;
- timestamp with explicit basis (received, updated, booked, occurred, due, etc.);
- canonical entity ID held internally for navigation;
- no copied detail payload.

Navigation:
- Lead → canonical lead detail.
- Contact → canonical contact detail/linked leads, if the user has scope.
- Task → canonical task detail only when current task scope permits; manager task route remains unavailable until approved.
- Interaction → canonical lead timeline/interaction detail under lead scope.
- Deal → canonical deal detail under current-owner or booking-agent snapshot scope.
- Developer/project/property → canonical catalog detail/read route; inventory remains read-only from search.
- A stale/deleted/inaccessible record returns the same safe not-found/forbidden handling as canonical route; do not display a stale cached preview.
- No search result may navigate directly to an attachment download URL or finance detail without canonical authorization.

#### 59.7 Search UI and interaction model

Recommended universal entry:
- Header search field available from authenticated KEY OS workspaces.
- Keyboard shortcut may be supported on desktop; mobile gets a visible search affordance.
- Search overlay/panel with recent query history only if privacy and retention policy is approved; default first release stores no query history.
- Empty state: examples of supported search targets; do not reveal hidden entity categories.
- Loading state and explicit error state.
- Result groups with per-entity counts only for visible results returned in the bounded response; do not expose hidden global counts.
- “No results” means no visible matches for this user, not necessarily no such record exists.
- Keyboard navigation and screen-reader labels; focus returns to search field on close.
- Mobile result cards remain compact and open the canonical page, not require hover.
- Search must not open a new global dashboard or replace existing workspace navigation.

#### 59.8 Data freshness, pagination and performance

- Search executes against canonical PostgreSQL tables in the current repository; no separate search index is established.
- Result ordering uses source timestamps and stable entity/id tie-breakers.
- Limit is bounded; current implementation returns one limited result set and has no cursor/continuation contract.
- First release should keep the bounded overlay and avoid claiming exhaustive results. A “more results” interaction requires a stable cursor that preserves query and authorization scope; do not implement offset pagination over changing result sets without explicit acceptance.
- Show a lightweight “обновлено при поиске” timestamp rather than a false universal freshness timestamp.
- If the query times out or any repository branch fails, return a visible search error; do not silently return partial results unless the API explicitly identifies failed entity groups.
- Future per-entity partial failures require a response contract that labels each group success/failed and never converts failed to empty.
- Performance tuning (indexes, trigram/full-text, materialized search projection) must follow query-plan evidence and migration review. No speculative indexes or new service in this architecture-only phase.

#### 59.9 Gaps and implementation backlog

| ID | Priority | Finding / required treatment |
|---|---|---|
| Z-01 | P0 | Manager global search currently exposes task titles/descriptions and standalone tasks without an approved manager task detail scope; disable manager task branch/results until scope is approved. |
| Z-02 | P1 | Agent deal search uses current lead owner only, while canonical deal detail permits current lead owner OR immutable booking-agent snapshot; align search to canonical scope. |
| Z-03 | P1 | No integrated universal search UI is established in inspected `app.js`; add authenticated header/command-palette entry only after source-edit gate and UI contract approval. |
| Z-04 | P1 | Search currently omits employees, calendar/showings, documents/attachments, finance, KPI, notifications and audit; keep excluded categories explicit rather than implying universal coverage. |
| Z-05 | P1 | Existing result projection includes contact phone/email in contact subtitles and searches interaction notes/task descriptions. Review minimal field policy; avoid sensitive snippets in result cards and ensure search predicates remain scoped. |
| Z-06 | P1 | Current ordering is timestamp-first, not relevance-ranked; either label current behavior or introduce deterministic relevance with tests. |
| Z-07 | P1 | Single bounded result set has no cursor; do not imply exhaustive results or add “show more” until stable scoped cursor exists. |
| Z-08 | P1 | No per-entity partial failure/freshness contract; surface full query failure and avoid false empty results. |
| Z-09 | P2 | Add exact identifier/phone normalization and prefix matching only with explicit query contract and privacy-safe tests. |
| Z-10 | P2 | Add database indexes/full-text/trigram only after measured query plans, with migration and rollback review. |

#### 59.10 Acceptance scenarios

1. An agent searching another agent's lead name, phone or email receives no result and cannot infer its existence through counts/order/snippets.
2. An agent searches a contact linked to both visible and hidden leads; only the visible lead association is disclosed.
3. An agent sees a task assigned to them even when the linked lead is owned by another agent, subject to existing task scope.
4. An agent sees a task for their lead when assigned to another agent, subject to existing task scope.
5. A standalone task is not exposed to an agent through global search.
6. Manager task results are absent until manager task scope is explicitly approved; no task title/description is leaked.
7. Agent search finds a deal through immutable booking-agent snapshot after lead reassignment, matching canonical deal detail scope.
8. Agent search does not reveal a deal if neither current lead owner nor booking-agent snapshot matches.
9. Manager can search agency leads/deals within manager canonical scope.
10. A hidden contact cannot be surfaced by searching its phone/email when no visible lead links it.
11. A valid UUID does not bypass entity authorization.
12. A search result selection rechecks canonical authorization and does not rely on cached card data.
13. Deleted/inaccessible records do not reveal whether the ID exists outside scope.
14. Query shorter than two normalized characters is rejected without querying the database.
15. Query over 100 characters or containing control characters is rejected.
16. Unicode compatibility forms and repeated whitespace normalize consistently.
17. Phone normalization does not mutate stored contact values.
18. Result count/limit is applied after authorization scope.
19. No hidden entity counts are exposed in empty state or group headers.
20. Result cards do not show private task descriptions, interaction notes, finance memos or attachment filenames.
21. Search does not return finance, bank movement or agent compensation records in first release.
22. Search does not return attachment content or download URLs.
23. Catalog search never changes property status or developer inventory.
24. Stale result selection is handled by canonical not-found/forbidden response.
25. Search timeout is visible as error, not “no results”.
26. Bounded result list is not labelled exhaustive; no “show more” without stable scoped cursor.
27. Manager and agent see different result sets from the same query according to repository scope.
28. Search result rendering safely escapes untrusted query and database values.
29. Stale network response cannot overwrite a newer query's result set.
30. No query history is persisted by default.
31. Search remains read-only and creates no audit/domain event.
32. BFF rejects unsupported methods, query keys and duplicate query parameters.

#### 59.11 Source basis and hashes

Static source files inspected on `feature/key-os-phase2-won-milestone-ui`:

| Source | Blob SHA |
|---|---|
| `crm-global-search-repository.mjs` | `e89ac9f93da2914f8497a7380ef292329ca30a11` |
| `crm-http.mjs` | `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5` |
| `event-core-auth-proxy.mjs` | `d8a19833357420f085edf40e91feb2096f6c2bf1` |
| `first-slice-crm-runtime.mjs` | `d341aae32f14364ceeb9a5ce78131afd53f73e44` |
| `task-scope-repository.mjs` | `e5378364fd7cff677066da76ece7d2cdbaee6bd1` |
| `deal-scope-repository.mjs` | `82d31b21655e5ea45f113dc71e46ff122ecab21c` |
| `real-estate-catalog-repository.mjs` | `c376490ead77a2efac9e43942d55dbd8eaca36f4` |
| `app.js` | `7e3dcb801a00ac942bbe7c1528db919f8aa771db` |

This section is a documentation-only architecture and static source trace. No source code, schema, index, migration, route allowlist, permission policy, UI, tests, CI, runtime, browser, database, external provider or deployment was changed or executed. All acceptance scenarios remain NOT RUN. Agent finance remains DEFERRED. `INTERNAL_ONLY / NOT_RELEASE_READY` remains; Gate B source-edit authorization remains closed; `main` is untouched.


---

### 60. WP-09A — Unified Navigation Architecture: Role Workspaces, Global Shell, Route State and Mobile Information Architecture

**Status:** architecture and static source reconciliation only. This documents the current authenticated UI and defines a consolidation target. No source-edit authorization is granted.

#### 60.1 Correction to WP-08Z: global search UI already exists

A deeper inspection of the full authenticated `app.js` disproves the earlier statement that no integrated universal search UI exists. The authenticated CRM shell already renders a visible “Поиск по KEY OS” field, Ctrl/⌘+K shortcut, ARIA combobox/listbox results, 250 ms debounce, minimum two-character query, request-sequence guard, GET `/api/crm/search?q=&limit=50`, and canonical navigation for leads, contacts, tasks, interactions, deals, developers, projects and properties.

Therefore WP-08Z Z-03 is corrected: the global search UI exists in the authenticated CRM shell; it is embedded in the workspace header rather than a persistent shared application shell. It is not missing. This correction supersedes the negative statement in §59.2 and Z-03 in §59.9. Z-01 manager task scope leak and Z-02 agent deal-scope inconsistency remain open.

#### 60.2 Current UI architecture — static source trace

The inspected `index.html`, `styles.css` and `app.js` establish two distinct surfaces:

**Legacy Local Admin / synthetic sandbox**
- Fixed desktop sidebar: Overview, Leads, Tasks, Event Journal, Audit.
- Explicit LOCAL SANDBOX / DEV LOCAL ONLY labels, synthetic-data warning and local JSON store context.
- Hash-based view navigation and local demo actions.
- This is not the authenticated Event Core workspace and must not be used as the production permission/navigation baseline.

**Authenticated Event Core CRM workspace**
- Identity bootstrapped from `GET /api/crm/me`; role comes from authenticated response.
- Agent and manager are supported; unsupported roles see a no-access state.
- One shared CRM workspace shell with role-conditioned controls, not separate manager and agent navigation trees.
- Section switches include lead records, generic CRM objects, real-estate catalog, analytics, finance, metadata, access and document review.
- Manager-only controls include lead creation, metadata, employee access, document review, sales analytics and finance. Agent task panel and own lead scope are rendered separately.
- Global search and notifications are in the workspace header.
- Object browser has its own object-type switch; lead records support table/kanban/calendar and saved views.
- Section/record state is represented in URL query parameters and browser history; `popstate` restores section/record/UI state.
- UI history snapshots are associated with ownerUserId and discarded when a different authenticated user is detected.
- Request sequences and section invalidation prevent stale loads from overwriting the current workspace.

This is a functional role-aware CRM shell, but not yet a coherent product-wide navigation system. Header actions act as section switches; the full product's workspaces are not presented in a stable grouped information architecture.

#### 60.3 Target information architecture

One application shell, two role-specific navigation configurations. Role configuration controls presentation only; Event Core authorization remains authoritative.

**Shared shell**
- Brand/product identity and environment indicator.
- Global search (reuse existing component/state/API).
- Notifications (reuse existing read model; read receipt is not issue resolution).
- Workspace title and breadcrumb.
- Session/profile and logout.
- Contextual system status only when grounded in real runtime state.

**Manager navigation**
- **Главная:** Today / Manager Workbench, Needs Attention, Decisions Center.
- **Продажи:** Leads, Buyer Matching, Showings/Calendar, Deals and lifecycle.
- **Команда:** Team, Agent profiles, lead assignment and task handoff (only accepted capabilities).
- **Аналитика:** Sales, Marketing, KPI.
- **Финансы:** Manager finance, deal finance, movements, expenses, commission basis, compensation and reconciliation.
- **Недвижимость:** Developers, Projects/Residential Complexes, Properties.
- **Документы:** Deal document register and attachment review.
- **Администрирование:** Employees/access, CRM metadata and permitted configuration.

**Agent navigation**
- **Мой день:** Personal work queue and assigned tasks.
- **Мои лиды:** Current assigned leads and authorized details.
- **Календарь:** Meetings/showings under current scope.
- **Подбор:** Buyer Matching for visible leads and permitted property catalog.
- **Сделки:** Deals visible as current responsible agent OR immutable booking-agent snapshot, with permitted lifecycle/document actions.
- **Поиск:** Existing global search, scoped to agent-visible records.
- Agent finance remains excluded from first release.
- Manager team, agency-wide finance, employee access, metadata administration, manager-wide analytics and manager decision controls are not agent destinations unless separately approved.

These are proposed navigation groupings, not a claim that every target section is implemented or release-ready. Map existing features; do not create duplicate screens or domain services.

#### 60.4 Navigation item contract

Every item has stable `navId`, localized `label`, `group`, canonical `destination`, server-projected `requiredCapability`, `availability` (available / preview / gated / unavailable / error), existing bounded `badgeSource`, `mobilePriority`, and `preserveContext`.

Do not encode permissions as a role-string allowlist in UI. Hidden navigation is not access control; each destination and command reauthorizes on the server.

#### 60.5 Route and browser-history contract

- Reuse the current URL/history approach; do not introduce a second router.
- Stable route identifiers for role workspace sections and canonical records.
- URL may preserve safe view state (selected tab, date range, catalog kind, record ID); never tokens, access claims, credentials, private notes or full finance/contact payloads.
- Back/Forward restores workspace and safe selection; every data fetch rechecks current authenticated scope.
- On user/session change, discard user-owned UI history snapshots and private cached record data.
- Deep links load through canonical scoped endpoints; valid ID is not proof of access.
- Unknown route keys fall back safely; URL values cannot dispatch arbitrary components or commands.
- Preserve request-sequence guards and invalidate obsolete section loaders.
- No search query history by default. Existing browser history may retain route identifiers, but not search query strings absent explicit privacy approval.
- Safe filters/views may be restored; stale record payload is never authority.

#### 60.6 Desktop and mobile behavior

**Desktop:** persistent grouped sidebar; collapsible groups; selected destination and parent group; global search, notifications and profile in stable top bar; secondary object tabs remain inside workspaces; breadcrumbs show workspace → collection → record.

**Mobile:** compact top bar with title/search/notifications; choose one primary navigation pattern (bottom bar OR accessible drawer) after prototype review; bottom bar limited to 4–5 high-frequency destinations with remaining sections in “Ещё”; touch-friendly targets; no hover dependency; stacked cards/sections at narrow widths; tables cannot make horizontal overflow the only way to reach essential actions. Manager decisions and agent tasks should be reachable within one or two navigation steps.

Mobile is responsive presentation of the same authorized workspace, not separate business logic or permissions.

#### 60.7 State ownership

- **Canonical domain state:** server-owned and fetched through scoped endpoints.
- **Shareable view state:** safe filters, sort, tab, date range and catalog kind; URL only when useful and bounded.
- **User preference:** default workspace/view, sidebar state and density; persistence requires approved preference store and retention policy.
- **Ephemeral interaction:** open menu, focus, temporary panel and loading; memory only.
- **Sensitive:** tokens, credentials, private notes, finance/contact payloads; never URL, history snapshot or local storage.

Current source snapshots filters, object views, selected records, catalog and analytics/finance ranges into browser history state. This is navigation convenience, not canonical data. The ownerUserId check remains mandatory; logout/session-switch cleanup must be verified before expanding snapshots.

#### 60.8 Capability and release-gate presentation

Availability states must reflect actual source/runtime status. Preserve current gates:
- Booking recording remains manager-only and closed until exact BFF route, named action and canonical E2E acceptance.
- Lead assignment/reassignment remains closed until Gate B and E2E acceptance.
- KPI plan write remains gated; read-only KPI is separate.
- Manager task detail/reassignment unavailable pending scoped read/action contract.
- Agent finance deferred.
- Buyer Matching write-route parity deferred unless separately approved.
- Manager finance manager-only.
- No workflow scheduler/autonomous action implied by navigation.
- No developer inventory mutation through catalog.

A visible destination is not proof that its source/runtime/acceptance is ready. Label preview, gated, unavailable and error distinctly; do not turn errors into empty counts.

#### 60.9 Gaps and implementation backlog

| ID | Priority | Finding / required treatment |
|---|---|---|
| NAV-01 | P1 | Authenticated shell uses a long row of header action buttons; consolidate into grouped persistent navigation without replacing section loaders. |
| NAV-02 | P1 | Manager and agent share one shell with role-conditioned controls; define two explicit nav configurations with common shell and server authorization. |
| NAV-03 | P1 | Legacy sidebar is synthetic sandbox; do not reuse it as production baseline. |
| NAV-04 | P1 | URL state is split across section/object helpers; define one canonical route map and safe fallback behavior. |
| NAV-05 | P1 | Verify logout/session-switch cleanup and ensure snapshots contain no private payload or search query. |
| NAV-06 | P1 | Mobile navigation is not established by inspected shell; prototype drawer OR bottom navigation. |
| NAV-07 | P1 | Use server-projected capabilities for presentation; role checks are not authorization. |
| NAV-08 | P1 | Consistent preview/gated/unavailable/error labels needed. |
| NAV-09 | P2 | Preference persistence requires owner approval for storage and retention. |
| NAV-10 | P2 | Accessibility review: keyboard traversal, focus restoration, screen-reader labels, mobile targets, reduced motion. |
| NAV-11 | P1 | Promote existing search component into shared shell without duplicating state/API calls. |
| NAV-12 | P1 | Promote existing notifications toggle into shared shell while preserving read-receipt semantics. |

#### 60.10 Acceptance scenarios

1. Agent and manager receive distinct navigation configurations.
2. Direct access to a hidden manager route as agent is rejected by canonical server authorization.
3. Hidden menu item never substitutes for server authorization.
4. Every item has stable ID independent of visible label.
5. Capabilities come from authenticated server identity/server projection, not client role edits.
6. Booking, assignment, KPI write and manager task gates remain closed.
7. Manager finance appears only to manager and endpoints enforce manager scope.
8. Agent finance absent from first-release navigation and search.
9. Global search remains one shared component/state/API path in the shell.
10. Search results remain scope-filtered and canonical destinations reauthorize.
11. Notifications preserve read-receipt semantics.
12. Authorized lead deep link opens canonical record and restores safe selected tab/view.
13. Unauthorized/deleted record does not reveal existence outside scope.
14. Back/Forward restores prior section and safe view context.
15. User A history is not restored for User B.
16. Logout/session expiry clears authenticated private UI.
17. URL values cannot dispatch arbitrary components or commands.
18. URL/history contains no tokens, credentials, private notes or full finance/contact payloads.
19. Section changes invalidate obsolete requests; late responses cannot overwrite current workspace.
20. Failed projection is shown as error, not empty.
21. Desktop groups collapse without losing current selection.
22. Mobile primary daily tasks reachable within one or two actions.
23. Mobile destinations do not require hover.
24. Tables/detail panels remain usable at narrow widths.
25. Breadcrumb navigation rechecks destination scope.
26. Local sandbox is visibly distinguished from authenticated Event Core.
27. Preview/gated/unavailable destinations are not labelled production-ready.
28. Navigation cannot trigger autonomous assignment, bank transfer, external messaging or inventory mutation.
29. Saved filters/views remain user-scoped and reauthorized.
30. Preference persistence is not added without approved store/retention contract.

#### 60.11 Source basis and hashes

Static source files inspected on `feature/key-os-phase2-won-milestone-ui`:

| Source | Blob SHA |
|---|---|
| `apps/local-admin/public/index.html` | `cb3287672974249a3c433c9b7f8907b921e7291a` |
| `apps/local-admin/public/styles.css` | `29b3bf9e0b9707a5ca44718d0e85a8b6b5546fb4` |
| `apps/local-admin/public/app.js` | `7e3dcb801a00ac942bbe7c1528db919f8aa771db` |
| `apps/local-admin/public/auth-ui.js` | `6af8fe367b1d88b77ce1ba8561753f749ae9280e` |
| `crm-global-search-repository.mjs` | `e89ac9f93da2914f8497a7380ef292329ca30a11` |

This section is documentation-only. No source code, styles, route, permission policy, storage, tests, CI, runtime, browser, database, external provider or deployment was changed or executed. All acceptance scenarios remain NOT RUN. Agent finance remains DEFERRED. `INTERNAL_ONLY / NOT_RELEASE_READY` remains; Gate B source-edit authorization remains closed; `main` is untouched.


---

### 61. WP-09B — User Preferences and Workspace Personalization: Personal, Team and Organization Configuration

**Status:** architecture and static source reconciliation only. This section documents existing saved-view functionality and defines a bounded preferences target. It does not authorize source edits, new tables, migrations, UI changes, preference persistence, or release.

#### 61.1 Scope and non-negotiable separation

KEY OS personalization has three independent layers:

1. **Personal preferences** — an individual user's presentation and workflow defaults.
2. **Team/organization configuration** — shared views and operational conventions explicitly configured by an authorized manager.
3. **Authorization and data scope** — server-enforced access to resources, fields and commands.

Personalization may change presentation, never authorization. A saved filter, default workspace, favorite, hidden menu item, column layout or notification preference cannot grant access to another lead, contact, task, deal, finance record, attachment or manager-only action.

No preference is trusted as a permission claim. Every read and command resolves the authenticated principal and re-applies canonical resource/field/action policy.

#### 61.2 Static source trace — what already exists

**Saved CRM views**
- `crm-saved-view-repository.mjs` persists saved views in `key_crm_saved_views`.
- Views have owner, name, visibility (`personal` or `shared`), object key, JSON definition, created/updated timestamps.
- Agent and manager can create personal views; only managers can create shared views.
- Personal view update/delete is owner-only. Shared view update/delete is manager-only.
- Definitions are normalized and bounded: view type, filters/filter groups, sorts, columns, pinned columns, group-by, calendar view and event types. Object-specific capabilities constrain allowed fields and operations.
- List/get only returns owner-owned or shared views. Runtime record queries still execute through `crmRecordScopeRepository.list(principal,...)`; saved view is a query definition, not an access grant.
- Current supported object keys at the HTTP route are leads, contacts, tasks and deals.
- The API exposes list/get/create/update/delete and default assignment through `/api/crm/saved-views`, protected mutation requests, trusted principal and repository validation.

**Personal and team defaults**
- Migration 044 creates `key_crm_user_view_defaults`, keyed by user and object, and `key_crm_team_view_defaults`, keyed only by object.
- A user can set a personal default to an owned personal view or shared view.
- A manager can set a team default only to a shared view.
- Current precedence in UI/listing is personal default first, then team default.
- Team default is currently a single global default per object key, not a separately scoped default for each named team. Do not describe it as per-team until a team identity/membership model is explicitly established.

**Current UI**
- `app.js` already stores view-specific state in memory and loads saved views/defaults from the API.
- Lead views capture view mode, status, sort(s), filters, columns, pinned columns, grouping, calendar view and event types.
- Generic object browser has its own saved-view state, defaults and object-specific columns/filters/sorts.
- Browser history snapshots and URL parameters preserve selected workspace, object, view and record context. They are navigation state, not a durable general preference store.
- No dedicated general user-preferences API/repository or persistent profile-settings model was found in the inspected source tree.
- No confirmed persistent settings for default workspace, sidebar state, interface density, favorites, per-channel notification preferences or per-user timezone were found in this trace.

**Notifications**
- `crm-notification-repository.mjs` derives a bounded inbox at read time from CRM/audit/task/calendar/workflow/operations/KPI sources.
- Read receipts are persisted per user in `key_notification_receipts`; they mark a notification key as read, not a source record resolved.
- The current notification list is generated from current source conditions and bounded recent events; it is not a durable universal notification journal.
- No notification channel/frequency/category preference store was found. Do not add mute/snooze/dismiss semantics to read receipts.

#### 61.3 Preference taxonomy and ownership

| Preference | Owner / scope | Persistence target | First-release treatment |
|---|---|---|---|
| Personal default saved view per object | User | Existing `key_crm_user_view_defaults` | Existing; retain |
| Team default saved view per object | Manager / current global team scope | Existing `key_crm_team_view_defaults` | Existing; label accurately; do not imply per-team |
| Personal default workspace | User | Future preference record | Defer until owner approves |
| Sidebar collapsed/expanded | User/device or user | Future preference record or local ephemeral state | Keep ephemeral until storage decision |
| Interface density | User | Future preference record | Defer |
| Favorites / pinned destinations | User | Future preference record | Defer |
| Saved filters, columns, sorting, grouping | User or shared manager view | Existing saved-view definitions | Existing; scope replay mandatory |
| Default date range | User or workspace-specific | Future preference record | Defer; date/timezone policy first |
| Timezone | User profile preference | Future profile/preference record | Defer; must not change server business-date semantics |
| Notification category/channel/frequency | User | Future notification preference model | Defer; read receipt remains separate |
| Language/locale | User | Future preference record | Defer; do not assume locale from device |
| Organization-wide defaults | Organization | Explicit configuration model | Defer until organization/team identity and governance exist |

No general preference key/value blob should be added merely to accelerate UI work. Each preference needs a typed schema, owner, validation, default, versioning and reset behavior.

#### 61.4 Resolution precedence

For a supported workspace/view, resolve effective presentation in this order:

1. Canonical server authorization and resource scope (never overridden).
2. Explicit user-selected current view for this session/navigation.
3. User's personal default for the object/workspace.
4. Authorized shared/team default, if one exists.
5. Product safe default.

The order applies only to presentation. A personal default should normally override a shared default, but a manager may configure a policy-mandated team landing view only after an explicit product decision; do not silently invert precedence.

When a saved view is deleted, becomes unavailable, changes object type or fails validation, fall back to the next valid default and show a non-blocking explanation. Do not silently widen filters or replace a restrictive view with a broader query without informing the user.

#### 61.5 Saved-view security and definition replay

- Validate saved-view ownership/visibility on every list/get/update/delete/default operation.
- Revalidate every saved definition at use time against current object capabilities and metadata visibility.
- Apply parent resource scope before filters, relation joins, custom fields, grouping, sorting, counts and pagination.
- A saved view created by a manager must not expose manager-only fields or rows when opened by an agent.
- Shared means the definition is shared; it does not mean every user sees identical records. Results remain principal-scoped.
- Metadata/field visibility changes may invalidate a previously valid definition. Return a clear validation state; do not leak hidden field names or values.
- Never store raw contact PII, private notes, credentials or authorization claims as a saved-view preference value.
- Team default assignment must verify that the referenced view is shared, belongs to the same object key and is currently valid.
- A user cannot set a default to another user's personal view.
- The existing global team-default singleton is not sufficient for multiple independent teams. If true team-level defaults are needed, first establish canonical team identity, membership, manager scope, lifecycle and migration behavior.

#### 61.6 Future general preference contract

If approved, add a narrowly typed preference API rather than a generic arbitrary key/value endpoint.

Conceptual resource:
- owner: authenticated user ID from session, never request body;
- preference key: fixed allowlist;
- schema version: explicit integer;
- value: typed and bounded object for the key;
- updatedAt: server timestamp;
- optional device scope only for preferences explicitly classified device-local.

Candidate first set after approval:
- `home.defaultWorkspace`: allowlisted role-available workspace identifier;
- `navigation.sidebarCollapsed`: boolean;
- `appearance.density`: `comfortable` or `compact`;
- `navigation.favorites`: bounded list of stable nav IDs, each rechecked against current capabilities;
- `workspace.defaultDateRange`: named range, not arbitrary SQL or unbounded dates.

Do not include:
- roles, permissions, capability grants, resource IDs as access scopes;
- finance/PII payloads or query results;
- credentials, tokens or secrets;
- arbitrary route/component names;
- notification read/resolve state;
- developer inventory state;
- agent finance preferences (agent finance remains deferred).

Server must ignore/reject owner IDs or role/capability values supplied by the client. Unknown keys and unknown schema versions fail closed. Writes require authenticated session, CSRF/mutation protection, strict body allowlist, size limits and audit policy appropriate to the preference's impact.

#### 61.7 Notification preference contract — future only

Separate delivery/presentation preferences from notification facts and read receipts.

Possible later controls:
- categories (assignment, task, calendar, deal, operational, KPI);
- in-app visibility;
- email/push delivery only after external provider and consent contract;
- digest frequency and quiet hours with explicit timezone;
- per-category mute only if operationally safe and manager policy permits.

Safeguards:
- Critical security/access and legally/operationally required notices cannot be silently disabled by user preference.
- A muted notification remains an underlying source condition; it is not resolved.
- Read receipt means seen/read only.
- No delivery channel, email or push integration is implied by an in-app preference.
- No autonomous scheduling, retry engine or external messaging is added by this specification.
- Quiet hours require an explicit timezone source and daylight-saving behavior.
- Do not persist a notification as dismissed/resolved without a separate domain decision and lifecycle.

#### 61.8 Cross-device synchronization and conflict behavior

- Existing server-side saved views and defaults are already shared across authenticated sessions according to their owner/visibility.
- General preferences do not currently have a verified cross-device sync implementation.
- If general preferences are approved, server storage should be authoritative for user-scoped preferences; device-local preferences must be explicitly classified and must not overwrite account-wide preferences.
- Use `updatedAt`/version for optimistic concurrency. Concurrent updates must return a conflict or merge only independent typed keys; do not last-write-wins an entire opaque settings blob.
- Logout/session switch clears private in-memory preference and view state; next authenticated user loads only their own settings.
- Missing preference is distinct from a failed preference read. On read failure, use a safe in-memory default and visibly report that settings could not be loaded; do not overwrite server values with fallback defaults.
- Schema upgrades require versioned migration/normalization and rollback plan; unknown future versions must not be destructively rewritten by older clients.

#### 61.9 Gaps and implementation backlog

| ID | Priority | Finding / required treatment |
|---|---|---|
| PREF-01 | P1 | Saved views/defaults exist; perform a dedicated runtime acceptance of ownership, shared visibility, team default, definition replay and cross-role filtering before release. |
| PREF-02 | P1 | Current team default is one global default per object key, not per named team; label it accurately or establish canonical team model before expansion. |
| PREF-03 | P1 | No general user-preferences API/repository found; do not persist default workspace, density, favorites or sidebar settings until typed contract and owner approval. |
| PREF-04 | P1 | Current URL/history state preserves useful workspace context; verify logout/session switch cleanup and exclude sensitive payloads. |
| PREF-05 | P1 | No notification category/channel/frequency preference model found; keep read receipts separate and do not imply delivery controls. |
| PREF-06 | P1 | Saved-view definitions must be revalidated against current field/metadata/resource policy at runtime, not only creation time. |
| PREF-07 | P1 | Ensure manager-created shared views cannot disclose manager-only fields or records to agents. |
| PREF-08 | P2 | Define user timezone/date range before persisting calendar and analytics defaults; avoid changing server business-date semantics. |
| PREF-09 | P2 | Define preference schema versioning, optimistic concurrency, reset and account lifecycle behavior before adding storage. |
| PREF-10 | P2 | Favorites and per-user navigation customization should use stable nav IDs and be filtered by current server capabilities. |
| PREF-11 | P2 | Accessibility/locale/density settings need explicit defaults and no reliance on device fingerprinting. |
| PREF-12 | P2 | True per-team preferences require canonical team membership and manager scope; current global singleton is insufficient. |

#### 61.10 Acceptance scenarios

1. Agent and manager saved-view lists contain only owned personal views and permitted shared views.
2. An agent cannot create or convert a view to shared.
3. An agent cannot edit/delete another user's personal view.
4. Only a manager can update/delete a shared view or set a team default.
5. A team default can reference only a shared view for the same object key.
6. A personal default can reference only an owned personal or permitted shared view.
7. Personal default takes precedence over team default, then product default.
8. Removing a default cleanly falls back without broadening the user's resource scope.
9. A manager-created shared view opened by an agent returns only agent-authorized rows.
10. A manager-only field in a shared definition is rejected/omitted safely for an agent; no field values leak.
11. Relation filters, custom fields, grouping, sorting and pagination all apply after parent resource authorization.
12. A saved view created before metadata visibility changes is revalidated at use time.
13. An invalid/deleted saved view produces a safe fallback and visible explanation.
14. A view cannot be used to query unsupported object keys or fields.
15. Team default UI does not claim per-team behavior while storage is global per object key.
16. A general preference cannot modify role, permission, capability or resource scope.
17. Unknown preference keys/schema versions are rejected without overwriting existing preferences.
18. Preference owner is always the authenticated user, never a body-supplied user ID.
19. User A's settings are never returned to User B after logout/session switch.
20. A failed preference read is not treated as an empty preference set and does not trigger a destructive reset.
21. Concurrent updates do not silently overwrite unrelated preference keys.
22. URL/history state contains no credentials, tokens, private notes or full finance/contact payloads.
23. Notification read receipt remains distinct from resolve, dismiss, mute or delivery.
24. A notification preference cannot erase the underlying operational exception.
25. Critical access/security notices cannot be silently suppressed.
26. Quiet hours cannot be enabled until timezone and daylight-saving rules are defined.
27. No email/push delivery is claimed or invoked without an approved provider/consent contract.
28. Agent finance preferences and self-service finance remain absent from first release.
29. Saved views/defaults remain available across authenticated devices according to their existing server-side ownership.
30. Personalization changes presentation only; direct API calls remain subject to canonical server authorization.

#### 61.11 Source basis and hashes

Static source files inspected on `feature/key-os-phase2-won-milestone-ui`:

| Source | Blob SHA |
|---|---|
| `apps/event-core/server/src/crm-saved-view-repository.mjs` | `618035e38a5f08743f14f6467be29cbf4243cc40` |
| `apps/event-core/server/src/crm-notification-repository.mjs` | `6f76191f4c27820c69f451bcbfe5a7267dca915b` |
| `apps/event-core/server/src/crm-http.mjs` | `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5` |
| `apps/event-core/server/src/first-slice-crm-runtime.mjs` | `d341aae32f14364ceeb9a5ce78131afd53f73e44` |
| `apps/local-admin/public/app.js` | `7e3dcb801a00ac942bbe7c1528db919f8aa771db` |
| `apps/event-core/server/sql/022_crm_saved_views.sql` | `9d4944531956aed93f96785553fcf330d2c5e689` |
| `apps/event-core/server/sql/044_crm_saved_view_defaults.sql` | `3503e1f906e6ff3baba22ffcd3df3684b616f7a6` |
| `apps/event-core/server/sql/030_notification_receipts.sql` | `4e4804ac7f2424f22a06bafb302b11c697445e38` |

This section is documentation-only. No source code, schema, migration, route, permission policy, preference storage, notification delivery, UI, tests, CI, runtime, browser, database, external provider or deployment was changed or executed. All acceptance scenarios remain NOT RUN. Agent finance remains DEFERRED. `INTERNAL_ONLY / NOT_RELEASE_READY` remains; Gate B source-edit authorization remains closed; `main` is untouched.


---

### 62. WP-09C — Unified Inbox: Notification Taxonomy, Actionability, Source Navigation, Deduplication and Lifecycle Boundaries

**Status:** architecture and static source reconciliation only. This section documents the current derived notification feed and specifies a safe unified Inbox target. It does not authorize source edits, new notification tables, scheduler, delivery provider, external messaging, tests or release.

#### 62.1 Product boundary: Inbox is not a second CRM or task system

The Inbox is a personalized read model that answers:
- What changed or became relevant to me?
- Why am I seeing it?
- Which canonical record is involved?
- Is there an action I am authorized and expected to take?
- Has the underlying condition already changed?

It does not own the lifecycle of leads, tasks, calendar events, showings, deals, documents, finance movements or workflow runs. It must not create a second task/approval/exception lifecycle.

Keep these facts separate:
- **Notification:** a user-facing projection that something happened or currently needs attention.
- **Task:** a canonical CRM work item with assignee, due date and lifecycle.
- **Operational exception/signal:** a derived condition from a source projection; not automatically a task.
- **Decision:** an explicit manager judgment or command, not the notification itself.
- **Read receipt:** the user has seen a notification; it does not resolve its source condition.
- **Resolution:** the canonical source condition has actually changed or the relevant workflow evidence has been recorded.

A notification can disappear from the current derived feed when its source condition ceases to exist. Marking it read must never cause that disappearance.

#### 62.2 Static source trace — current implementation

**Server aggregation**
- `crm-notification-repository.mjs` composes notifications at read time from audit events, current task state, workflow notifications, calendar invitations/reminders, lead first-response conditions, showing state, manager operations overview and KPI performance.
- It validates an active authenticated principal with role agent or manager.
- GET list accepts a bounded limit (1–100; default 50).
- Each source query is independently bounded, then rows are concatenated, marked read using the user's receipt set, globally sorted by `created_at`, and truncated to the requested limit.
- Most event-derived items use audit IDs in their keys; current-condition items use entity IDs, timestamps, policy revisions or date/period keys.
- The manager receives team-wide task status changes, due tasks, first-response signals, operations aggregates and KPI deviations. Agent queries are constrained to their own lead/task/calendar responsibility or recipient identity as encoded by each source query.
- Manager operation signals are aggregate rows with `entity_type='operations'` and no entity ID. KPI rows point to an agent ID, not to an actionable CRM record.
- The no-show follow-up item exposes one explicit agent action to create a canonical recontact task; it is not itself a task.

**Read receipts**
- `key_notification_receipts` stores `actor_id`, `notification_key` and `read_at`, unique per actor/key.
- The receipt table has no source foreign key because the Inbox is derived from multiple domains.
- `markRead` validates the principal and key shape/length, then upserts the receipt.
- It does not verify that the supplied key is currently present in that actor's authorized notification list. The operation cannot mutate the CRM source, but it can create an orphan receipt for an arbitrary key.
- No retention/cleanup policy for old receipts was found.

**HTTP and BFF**
- Event Core exposes GET `/api/crm/notifications?limit=` and POST `/api/crm/notifications` to record a read receipt.
- POST rejects query parameters, checks mutation-request protection and a strict body containing only `notificationKey`.
- Local Admin's Event Core proxy allowlist currently includes only GET for `/api/crm/notifications`; it does not include POST. Therefore the browser's current “Прочитано” action calls a method not admitted by the BFF allowlist and is not end-to-end reachable through the canonical proxy path as inspected.
- This is a concrete route-parity defect, not a reason to bypass the BFF or call Event Core directly from the browser. It requires a separately authorized exact BFF POST allowlist entry and canonical E2E verification before claiming read receipts work end to end.
- The inspected POST path uses mutation-request protection; no separate notification-specific named action was observed. Read receipt is a personal UI preference/state mutation, not a CRM domain command; preserve narrow scope and do not add generic notification write authority.

**UI**
- The authenticated UI loads up to 100 notifications at bootstrap and again when the panel opens or refreshes.
- A request-sequence guard prevents stale responses from replacing newer notification state.
- The panel renders title, subject, message, timestamp and unread styling/count.
- Current UI has a “Прочитано” action and a specific “Создать задачу” action for agent buyer-no-show recontact.
- It does not render a generic canonical destination link/action for the other notification kinds, despite many rows having `entity_type` and `entity_id`.
- Unread count is calculated only from the currently loaded 100 items, not from a separate total-unread endpoint.
- Notifications panel open/closed state is stored in browser history UI snapshot; this is presentation state, not notification state.

#### 62.3 Existing source categories and semantic treatment

| Source family | Current kinds/examples | Meaning | Target Inbox treatment |
|---|---|---|---|
| Lead assignment | `lead_assigned`, `lead_reassigned` | Event happened; current ownership may have changed again | Informational + link to canonical lead; show current owner separately |
| Task assignment/change | `task_assigned`, `task_reassigned`, `task_status_changed` | Task event; task itself remains canonical work item | Link to task; suppress stale event action if task is terminal or no longer in scope |
| Task deadline | `task_due_soon`, `task_overdue` | Derived from current open task and due time | Action-required projection; link to task; deduplicate by task + dueAt + threshold |
| Workflow | `workflow_notification` | Existing recipient-specific workflow message | Informational or action-required only when the workflow contract defines a real user action; link to source entity when available |
| Meeting | invitations, accepted/declined response, reminders | Calendar participation and timing | Link to calendar event; response controls only if event contract permits |
| First response | `first_response_sla` | No registered outbound interaction before configured elapsed-time threshold | Label precisely; not proof that no real-world call occurred and not a working-hours SLA |
| Showing | awaiting completion, attendance, follow-up, buyer no-show recontact | Missing or newly relevant showing evidence | Link to event; action availability depends on current event state, owner and existing commands |
| Manager operations | overdue tasks, unassigned leads, 48h no registered outbound | Aggregate manager signal | Link to a filtered canonical manager view; never fabricate a record ID or task |
| KPI | `kpi_below_target` | Current month-to-date pace heuristic | Link to manager KPI/team report; not a disciplinary verdict or an individual task |

Do not merge unlike facts into one generic “problem” category. A task deadline is not an audit event; a KPI pace warning is not an overdue task; a notification is not a decision awaiting approval.

#### 62.4 Target notification envelope

Normalize presentation without creating a second domain store. A projected Inbox item should expose:
- `notificationId`: stable source-derived key, not a random render ID;
- `kind` and `category`: explicit bounded taxonomy;
- `occurredAt`: event time, or condition time with explicit clock basis;
- `generatedAt`: projection evaluation time;
- `title`, `summary`: concise localized explanation;
- `sourceType`, `sourceId`: canonical entity/event reference when one exists;
- `destination`: allowlisted canonical route descriptor, not arbitrary URL;
- `actionability`: informational, inspect, action_required, or no_longer_actionable;
- `availableActions`: server-projected action descriptors; each command still reauthorizes;
- `readAt`: current user's read receipt, if present;
- `freshness`: fresh, stale, failed, unknown;
- `clockBasis`: event_time, due_time, elapsed_wall_clock, configured_threshold or period_as_of;
- `dedupeGroup`: stable grouping identity where semantically safe.

For aggregate manager signals, use a typed destination descriptor such as a permitted manager queue/filter and a count/period; do not pretend the aggregate is a lead/task entity. Do not return private record details in the notification envelope beyond what the principal may see through the canonical scoped record route.

#### 62.5 Source navigation and action contract

- Every actionable notification must have a canonical destination or explicitly state why no record destination exists.
- Entity destinations are resolved through a server-owned allowlist by `sourceType`; no notification may supply arbitrary URL, component name, route fragment or command.
- Opening a notification loads the canonical record through the normal scoped endpoint. A valid source ID is not proof of access.
- If the record is deleted, terminal, reassigned or no longer visible, show a safe unavailable/stale state; do not leak whether an out-of-scope record still exists.
- An informational notification can open the source record but must not show a mutation button.
- Action buttons appear only when the server projects a specific capability and the source is currently eligible. The command endpoint rechecks principal, scope, current state, expected version and idempotency.
- Current no-show recontact action must continue to create a real task through the existing canonical command. After success, refresh both the source calendar/event and Inbox; the task is not created by marking the notification read.
- Mark-read is independent from opening, action execution and source resolution.
- Do not introduce “resolve”, “dismiss”, “snooze”, “approve”, “assign”, “close” or “complete” notification commands by default.

#### 62.6 Priority and grouping

Use deterministic, explainable priority; no opaque AI score.

Suggested display tiers:
1. **Требует действия:** current source condition with an available authorized next step (e.g. open overdue task, missing showing attendance for responsible agent).
2. **Важно:** assignment, meeting invitation/reminder, source change or operational issue requiring inspection.
3. **Информация:** completed event, status change, workflow update or read-only KPI observation.

Priority is presentation guidance, not an SLA, performance verdict or authorization grant. A source due time or policy threshold must be displayed with its clock basis.

Grouping rules:
- Group repeated reminders for the same canonical task/event when they represent the same active condition.
- Keep distinct audit events in history when they represent separate real changes; do not erase them through deduplication.
- Group manager aggregate signals by source condition and period; show one aggregate card with count and generatedAt rather than one card per underlying row.
- A task may have assignment, due and status events; show one current task card with a compact event history where useful, but retain canonical task state as authority.
- Do not merge lead assignment and task assignment merely because they occurred in the same reassignment command; they refer to different resources.
- Stable dedupe identity must include source type, source ID, reason/kind and policy/version where threshold changes alter meaning.
- Read receipt applies to the stable displayed item/group semantics. If a policy threshold changes and the item represents a materially new condition, version the key rather than silently inheriting a stale receipt.

#### 62.7 Read/unread, stale and retention semantics

- Read means seen by this user; it does not mean accepted, completed or resolved.
- A source condition can remain visible after read, with a read marker; it must not be hidden solely because it was read if it still requires action.
- When a condition disappears from the current derived feed, retain no false “resolved” claim. The source record provides the actual outcome.
- Event notifications may remain visible for a bounded recent-history window; current-state reminders remain while the condition exists.
- Distinguish `occurredAt` from `generatedAt`; do not sort a long-standing condition as though it newly occurred every time it is queried.
- Define receipt retention/compaction before the receipt table grows indefinitely. Do not delete receipts until the product confirms how old notification keys can reappear and what history window is promised.
- A separate unread count endpoint is optional; if added, it must share the same source scope and freshness contract as the list. Never infer total unread from the currently loaded page.
- A failed notification source query must not silently return an apparently complete empty Inbox. Either fail the projection or return explicit partial-source errors and freshness by source family.

#### 62.8 Security, privacy and cross-role constraints

- Notification queries must be scoped per authenticated principal on the server; never fetch agency-wide data and filter in the browser.
- Manager team signals may be aggregate; detailed task titles/descriptions or contact PII require their own authorized scoped endpoint.
- Agent notifications must not disclose another agent's lead, task, contact, deal, finance or KPI details.
- A manager-created workflow notification remains recipient-scoped; sharing a workflow definition does not make all notifications visible to all employees.
- Search, Inbox and notification deep links all use canonical scope; a notification key or entity ID is not an access token.
- Do not include agent finance notifications or self-service finance signals in first release.
- Never expose secrets, full private notes, raw audit payloads or unneeded contact fields in notification text.
- Read receipts are keyed by authenticated actor; client-supplied actor IDs are never accepted.

#### 62.9 Concrete gaps and backlog

| ID | Priority | Finding / required treatment |
|---|---|---|
| INBOX-01 | P0 | Event Core supports POST read receipt, but Local Admin BFF allowlist admits only GET. Add exact POST route only after source-edit Gate B; retain mutation protection and strict body; verify canonical proxy E2E. |
| INBOX-02 | P1 | Current UI has no generic canonical destination action for most notification rows; add allowlisted destination mapping and scoped navigation. |
| INBOX-03 | P1 | Current list combines heterogeneous source kinds without explicit category/actionability/clock basis/freshness; define typed presentation envelope. |
| INBOX-04 | P1 | Mark-read accepts arbitrary well-formed keys without confirming current authorized membership; consider validating key against current projected list before receipt insert. |
| INBOX-05 | P1 | Current unread count is only the loaded 100-item subset; either label it as loaded unread or add a scope-consistent count. |
| INBOX-06 | P1 | Source aggregation has no explicit per-source partial failure/freshness contract; prevent partial failure from masquerading as complete empty Inbox. |
| INBOX-07 | P1 | Task assignment and due/status signals can produce multiple cards for one task; design stable semantic grouping without erasing distinct audit history. |
| INBOX-08 | P1 | Manager aggregate signals have no canonical record ID; provide filtered manager destinations, not fake entity links. |
| INBOX-09 | P1 | KPI signal is a pace heuristic; show period, sample and metric definition, not an urgent action or performance verdict. |
| INBOX-10 | P1 | First-response signal is elapsed wall-clock/no registered outbound interaction; label exactly and do not imply business-hours SLA or proof of no real contact. |
| INBOX-11 | P2 | Read receipt records have no defined retention/compaction policy. |
| INBOX-12 | P2 | No category/channel/frequency preferences found; defer delivery settings to approved preference/provider contract (WP-09B). |
| INBOX-13 | P1 | Current no-show action is agent-only in UI; server action and source ownership must remain authoritative; refresh source and Inbox after success. |
| INBOX-14 | P1 | Notifications are loaded at bootstrap and panel open/refresh; no background scheduler or push delivery exists. Do not claim real-time delivery. |
| INBOX-15 | P1 | Separate workflow automation notifications from the unified derived Inbox only through a common read projection; do not create another notification store. |

#### 62.10 Acceptance scenarios

1. Inbox list is scoped to the authenticated principal on the server.
2. Agent never receives another agent's private lead/task/contact/deal/finance detail.
3. Manager aggregate signals do not expose individual task descriptions through a broad notification endpoint.
4. Every item has a stable source-derived identity and explicit kind/category.
5. Every record-backed item has an allowlisted canonical destination.
6. Aggregate items navigate to an authorized filtered manager view, not a fabricated record.
7. Deep links reauthorize canonical record scope and do not reveal out-of-scope existence.
8. Informational items do not display mutation controls.
9. Action-required items show only server-projected capabilities.
10. Every action rechecks current state, scope, version and idempotency on the server.
11. Mark-read changes only the user's read receipt.
12. Mark-read cannot resolve a task, lead, showing, deal or finance exception.
13. Arbitrary notification keys cannot create receipts unless the key belongs to the current authorized projection or a deliberately supported recent-history window.
14. BFF POST read receipt route exactly matches Event Core method/path/query/body contract.
15. A blocked BFF method cannot be bypassed by direct browser-to-Event-Core access.
16. Unread count is explicitly total or loaded-page count; no misleading label.
17. Source query failure is surfaced as failed/partial, never silently rendered as complete empty Inbox.
18. Read item remains visible while its canonical action-required condition remains active.
19. Resolved source condition disappears or changes only according to canonical source state, not receipt state.
20. A terminal task no longer presents a due-task action.
21. Reassignment updates current owner and actionability; stale assignment event remains historical information only.
22. Multiple signals for one task can be grouped without losing distinct audit events.
23. Meeting reminders distinguish event time from projection generation time.
24. First-response signal explicitly means no registered outbound interaction and shows elapsed clock basis.
25. Showing attendance/follow-up items disappear only after canonical evidence changes.
26. No-show recontact creates one canonical task idempotently; reading the card alone creates none.
27. Manager KPI warning is labelled as current-period pace heuristic and links to the KPI report.
28. Manager aggregate overdue/unassigned signals link to authorized filtered views.
29. Workflow notification visibility remains recipient-scoped.
30. Read receipts are isolated by authenticated user.
31. Old receipt retention/compaction follows an approved policy and does not resurrect read items unexpectedly.
32. Agent finance remains absent from Inbox first-release scope.
33. No push/email/external messaging is claimed or invoked without a separate provider and consent contract.
34. No scheduler, autonomous action, notification approval workflow or second task lifecycle is introduced.
35. Inbox freshness and generatedAt are distinguishable from event occurrence time.

#### 62.11 Source basis and hashes

Static source files inspected on `feature/key-os-phase2-won-milestone-ui`:

| Source | Blob SHA |
|---|---|
| `apps/event-core/server/src/crm-notification-repository.mjs` | `6f76191f4c27820c69f451bcbfe5a7267dca915b` |
| `apps/event-core/server/src/crm-http.mjs` | `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5` |
| `apps/event-core/server/src/first-slice-crm-runtime.mjs` | `d341aae32f14364ceeb9a5ce78131afd53f73e44` |
| `apps/local-admin/src/event-core-auth-proxy.mjs` | `d8a19833357420f085edf40e91feb2096f6c2bf1` |
| `apps/local-admin/public/app.js` | `7e3dcb801a00ac942bbe7c1528db919f8aa771db` |
| `apps/event-core/server/sql/030_notification_receipts.sql` | `4e4804ac7f2424f22a06bafb302b11c697445e38` |

This section is documentation-only. No source code, schema, migration, route, permission policy, notification store, scheduler, provider, UI, tests, CI, runtime, browser, database, external messaging or deployment was changed or executed. All acceptance scenarios remain NOT RUN. Agent finance remains DEFERRED. `INTERNAL_ONLY / NOT_RELEASE_READY` remains; Gate B source-edit authorization remains closed; `main` is untouched.


---

### 63. WP-09D — Unified Personal Work Queue: My Day, Task/Calendar Unification, Follow-up and Workload Boundaries

**Status:** architecture and static source reconciliation only. Documentation does not authorize source edits, new task lifecycle, manager task routes, schema changes, UI activation, tests or release.

#### 63.1 Product boundary — one canonical work item, multiple projections

KEY OS must not create a second task system to make “My Day” complete:
- `key_tasks` remains canonical for assigned work items, status and due date.
- Calendar events remain canonical for meetings/showings and their scheduling/attendance state.
- Interactions are evidence of recorded activity, not tasks.
- Deal lifecycle and document requirements remain canonical domain facts, not synthetic tasks.
- Notifications and Needs Attention are derived signals; they do not create or own tasks.
- “My Day” is a unified read projection of existing sources. A task in task list, calendar and My Day is one task with multiple views, not three work items.
- A meeting/showing in calendar and My Day is one event, not an automatically generated task.
- A missing next action is a workflow/data-quality signal; it must not silently create a task.

#### 63.2 Static source trace — canonical tasks

**Task repository**
- `task-scope-repository.mjs` is agent-only and validates active principal/agent role.
- List and detail require a join to canonical `key_leads`; standalone tasks are intentionally excluded.
- Agent read scope is task assigned to the agent OR task linked to a lead currently responsible for the agent.
- List is bounded to 1–100 (default 50), cursor uses `created_at,id`, and list ordering is newest-created first, not due-time priority.
- Returned fields include task/lead/contact/interaction/calendar references, title/description, assignee, creator, due date, priority, status and timestamps.
- Status mutation is narrower than read visibility: SQL mutation requires task `assigned_to` to equal the agent. Repository locks the task, checks transition policy and writes audit transactionally.
- Ordinary transition graph is `open → completed` or `open → cancelled`; terminal tasks cannot ordinarily be reopened.
- Status change increments `assignment_version`, invalidating stale lead/task handoff previews.
- A task visible through lead ownership may therefore be non-mutable by that agent if assigned to someone else. UI must not show a completion action unless server policy permits it.

**HTTP/BFF**
- Event Core exposes GET `/api/crm/tasks?limit=&before=`, GET `/api/crm/tasks/:taskId`, PATCH `/api/crm/tasks/:taskId/status`.
- GET list/detail require agent role and `task.read.visible`; status write requires mutation protection, `task.status.update`, and repository assignee scope.
- Local Admin BFF allowlist admits those exact GET/PATCH routes and query keys. Task transport parity exists.
- The inspected task-list HTTP response returns `items` without a next cursor. Do not claim complete pagination until response contract is reconciled.
- Manager task detail/list is not exposed by this scoped route. Manager task control remains an open S-01 decision; broad operations task rows remain disallowed under D-07.

#### 63.3 Static source trace — calendar and duplicate work projections

- `crm-calendar-repository.mjs` composes task, interaction and deal rows into a date-bounded calendar feed.
- Calendar task rows come from the same `key_tasks` table and include only tasks with non-null `due_at` inside the requested date range.
- Agent calendar task scope is assigned-to-agent OR current responsible owner of linked lead.
- Calendar is date-bounded (maximum 42 days) and has a cursor across event types. Task list is created-time ordered. Neither projection alone is a complete “today + overdue + unscheduled” queue.
- Calendar event repository separately returns meeting/showing events and attendance. These are not task rows and must remain distinct.
- Calendar and task routes are separately allowlisted by BFF. Reuse them as sources; do not create a second task/calendar API merely for My Day.

#### 63.4 Target My Day projection

Compose bounded, independently scoped canonical sources:
1. **Today:** calendar events scheduled for the explicit user/business date, plus tasks due that date.
2. **Overdue:** open tasks whose due time is before as-of timestamp.
3. **Needs planning:** open tasks without due date; do not invent a date.
4. **Follow-up:** existing canonical next-action tasks, plus explicit showing conditions only where an existing authorized command is available.
5. **Upcoming:** next bounded horizon of meetings/showings and future-due tasks.
6. **Recently completed:** optional short history of canonical task completions/events; not a new archive.

Each row carries source type/ID, title/summary, due/start time, source-specific status, owner/assignee only where visible, clock/timezone basis, generatedAt/freshness, canonical destination and server-projected available actions.

Do not flatten incompatible statuses into a generic “done” flag. A task is open/completed/cancelled; a calendar event is scheduled/completed/cancelled with attendance separately recorded; an interaction is historical activity; a deal has its own lifecycle.

#### 63.5 Ordering and priority

Use deterministic buckets, not opaque productivity scores:
1. Overdue open tasks (earliest due first).
2. Today's meetings/showings (start time).
3. Tasks due today (earliest due first).
4. Follow-up conditions with a concrete authorized next step.
5. Upcoming tasks/events (chronological).
6. Unscheduled open tasks (priority then creation date; clearly marked “needs planning”).
7. Optional recent completions, collapsed.

Priority is a tie-breaker, not an SLA. No due date means not overdue. Completed/cancelled tasks are not active. A showing is not overdue before its end; attendance is recorded after completion. Missing feedback is a workflow signal, not automatically a task.

#### 63.6 Follow-up semantics

- Follow-up should normally be a canonical task linked to lead and, where appropriate, interaction or calendar event.
- Existing interaction + next-task workflow is atomic; reuse it.
- Buyer no-show recontact already has a dedicated event-linked command creating a canonical task idempotently; reuse it.
- Showing feedback is separate evidence and must not be conflated with task completion.
- Completed task does not prove customer contact; recorded interaction is evidence of contact.
- Recorded interaction does not automatically complete every open task on the lead.
- Lead reassignment/task handoff follows explicit canonical handoff command; My Day shows current owner, not stale cached ownership.
- Never infer/persist a follow-up date from stage age or AI suggestion. Any future suggestion remains advisory until explicit task creation.

#### 63.7 Workload and manager boundary

- Agent My Day uses only server-scoped task/calendar queries.
- Agent may read tasks assigned to them or linked to their current lead ownership, but can change status only when assigned_to is the agent.
- Manager workload can use approved aggregates; broad overview must not reveal task titles/descriptions or contact PII.
- Manager task queue/detail and standalone task management require separate S-01 owner scope decision and dedicated authorization.
- Do not calculate capacity without approved work schedules, availability, max workload and business-hours policy.
- Task count alone is not productivity score. Separate assigned/open/overdue/completed counts and show period/freshness.
- Lead assignment/handoff controls remain gated until canonical runtime and E2E acceptance.

#### 63.8 Date and timezone semantics

- “Today” requires explicit timezone/date boundary.
- Until canonical user timezone is approved (WP-09B), use existing workspace/server date contract and display its timezone; do not silently infer business date from device locale.
- Store/compare instants in UTC; derive date buckets with explicit timezone.
- Overdue means dueAt < asOf and status=open; missing dueAt means needs planning.
- Working-hours SLAs require approved organization calendar, user schedule, holiday policy and timezone; do not infer them from elapsed 24/48-hour heuristics.

#### 63.9 Refresh, partial failure and idempotency

- Reuse existing loader sequence guards and request context checks.
- Task status mutation commits once, then invalidates/reloads task list, My Day task projection, calendar task row, lead activity/timeline and relevant KPI/workload projections.
- If post-write refresh fails, show command success separately from stale/failed read projection; never replay command.
- Meeting/showing creation/update refreshes calendar and My Day event projection, not task state unless a canonical task was also created.
- No-show recontact refreshes event, task/My Day projection and Inbox; idempotency prevents duplicate task.
- Independent sources expose generatedAt/freshness/error separately. Failed calendar read is not “no meetings”; failed task read is not “no tasks”.
- No new global task cache, queue, event engine, scheduler or outbox is required.

#### 63.10 Gaps and implementation backlog

| ID | Priority | Finding / required treatment |
|---|---|---|
| DAY-01 | P0 | Current agent home renders task panel but no unified My Day composition of due, overdue, unscheduled and calendar items. Define read-only composition using existing sources. |
| DAY-02 | P1 | Task list ordering is createdAt-desc, not due/priority; My Day needs deterministic buckets without changing canonical task list semantics. |
| DAY-03 | P1 | Task list is bounded but response has no next-cursor field; reconcile pagination. |
| DAY-04 | P1 | Task read scope (assigned OR lead owner) is broader than mutation scope (assigned only); project server capability per task and hide unavailable controls. |
| DAY-05 | P1 | Calendar task rows duplicate canonical tasks as a separate projection; deduplicate in composed view by task ID, not title/time. |
| DAY-06 | P1 | Calendar includes only tasks with dueAt in date range; overdue/unscheduled need separate bounded task source queries or carefully scoped composition. |
| DAY-07 | P1 | Manager task detail/list remains unavailable; keep manager controls disabled pending S-01 authorization/owner decision. |
| DAY-08 | P1 | Standalone tasks are excluded by mandatory lead join; decide separately whether first release needs them. |
| DAY-09 | P1 | Define user/organization timezone and date boundary before release; do not infer working hours. |
| DAY-10 | P1 | Define partial-source freshness/error and generatedAt so empty and failed sections differ. |
| DAY-11 | P1 | Ensure task completion refreshes My Day/calendar/timeline/KPI without replaying command. |
| DAY-12 | P2 | Define optional recent-completion history window and retention; reuse canonical facts. |
| DAY-13 | P2 | Capacity planning requires approved schedules/workload policy; until then show counts, not utilization. |
| DAY-14 | P2 | Advisory next-action suggestions must not auto-create tasks or claim contact occurred. |
| DAY-15 | P1 | Reassignment handoff and assignee display follow canonical lead/task state; assignment controls remain gated. |

#### 63.11 Acceptance scenarios

1. One canonical task appears at most once in My Day even if also in task list and calendar.
2. Same task retains canonical ID/status across views.
3. Calendar event and linked task remain distinct records/actions.
4. Task without dueAt appears in Needs planning, never Overdue.
5. Open task with dueAt before asOf appears Overdue.
6. Completed/cancelled tasks do not appear in active buckets.
7. Today uses explicit timezone and boundary.
8. Future tasks/events appear chronologically.
9. Priority only breaks ties; no opaque score.
10. Task visible through lead ownership but assigned to another agent has no status action for current agent.
11. Task status update rechecks current assignee/status server-side.
12. Terminal task cannot be reopened through ordinary status route.
13. Task pagination is explicit; rows do not silently disappear after limit.
14. My Day scope never exceeds authenticated agent scope.
15. Manager aggregate view does not expose task title/description or contact PII.
16. Manager task detail remains blocked pending S-01 approval and dedicated scoped route.
17. Standalone tasks remain excluded pending separate decision.
18. Lead reassignment updates current task owner after accepted handoff.
19. No-show recontact creates one canonical task idempotently and refreshes queue.
20. Reading notification does not create/complete/reschedule a task.
21. Interaction recording is distinct from task completion.
22. Completed showing awaiting attendance is a showing signal, not fabricated task.
23. Showing feedback and task completion remain separate evidence.
24. Failed task source is shown failed, not zero tasks.
25. Failed calendar source is shown failed, not empty day.
26. Stale loader cannot overwrite newer date/user.
27. Successful command + failed refresh is shown as success with stale projection.
28. Retry after refresh failure does not repeat committed mutation.
29. Workload counts distinguish assigned/open/overdue/completed and show period/freshness.
30. No capacity percentage without approved schedule/workload policy.
31. No working-hours SLA inferred from wall-clock age.
32. Suggested follow-up is not persisted until user explicitly creates task.
33. Agent finance remains outside My Day and first-release scope.
34. My Day adds no second task lifecycle/calendar/scheduler/event engine.

#### 63.12 Source basis and hashes

Static source files inspected on `feature/key-os-phase2-won-milestone-ui`:

| Source | Blob SHA |
|---|---|
| `apps/event-core/server/src/task-scope-repository.mjs` | `e5378364fd7cff677066da76ece7d2cdbaee6bd1` |
| `apps/event-core/server/src/crm-calendar-repository.mjs` | `0d7d9787c75a04ffcadbc0c18463c0647e7d1790` |
| `apps/event-core/server/src/crm-calendar-event-repository.mjs` | `72e21232824229de9f28309d8b7ccbfa3f81d4a` |
| `apps/event-core/server/src/crm-http.mjs` | `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5` |
| `apps/local-admin/src/event-core-auth-proxy.mjs` | `d8a19833357420f085edf40e91feb2096f6c2bf1` |
| `apps/local-admin/public/app.js` | `7e3dcb801a00ac942bbe7c1528db919f8aa771db` |

This section is documentation-only. No source code, schema, migration, route, permission policy, task lifecycle, scheduler, UI, tests, CI, runtime, browser, database, external provider or deployment was changed or executed. All acceptance scenarios remain NOT RUN. Agent finance remains DEFERRED. `INTERNAL_ONLY / NOT_RELEASE_READY` remains; Gate B source-edit authorization remains closed; `main` is untouched.


---

### 64. WP-09E — End-to-End Buyer Journey: Lead Intake → Qualification → Matching → Showing → Booking → Deal Completion

**Status:** architecture and static source reconciliation only. This section reconciles existing domain commands and records a coherent journey without introducing a universal lead/deal state machine. It does not authorize source edits, provider integration, Buyer Matching write-route activation, booking UI activation, new domain tables, tests or release.

#### 64.1 Core model: a journey is a graph of canonical records, not one status column

The customer journey is composed of distinct canonical records:
- **Lead** — agency work context and ownership for a buying/sales opportunity.
- **Contact** — person identity; one contact may be related to multiple leads.
- **Interaction** — evidence of a recorded contact/activity, linked to lead and contact.
- **Task** — explicit next work item with assignee, due date and lifecycle.
- **Buyer requirement** — structured buyer criteria used by matching.
- **Shortlist item** — a property proposed/presented/considered/rejected for a buyer requirement.
- **Calendar event** — scheduled meeting/showing; a showing has concrete property links and attendance evidence.
- **Property feedback** — per-property buyer reaction recorded after a held showing.
- **Deal** — separate canonical booking record, created only by confirmed booking command.
- **Deal lifecycle event** — append-only progress evidence from booking through signed contract/registration/completion.
- **Document requirement/attachment** — deal-scoped checklist and evidence, not a lead status.

One lead can produce multiple deals/bookings. A deal is not a renamed lead and must retain the contact identity of its source lead. Booking agent attribution is an immutable snapshot, separate from the actor who records the command.

#### 64.2 Stage A — intake and canonical lead creation

**Current source trace**
- Current first-release intake boundary is manager-entered manual lead creation; no real selected provider integration has been proven.
- `manual-lead-repository.mjs` permits active manager server-session only.
- It accepts an existing contact only when the manager explicitly selects that contact. For a new contact it requires name and phone or email.
- Phone/email are normalized for duplicate detection. If an identity already exists, the repository rejects with an identity conflict rather than silently merging or attaching the new lead.
- Lead creation is transactional, request-idempotent, creates the canonical contact/lead, writes audit and appends the workflow trigger outbox occurrence.
- Intake fields include source, channel, property, interest type/text, status and bounded attribution fields (UTM, landing page, referrer).
- Allowed initial statuses include new, in_progress, qualified and closed. This is a legacy/business status field, not a complete customer-journey state machine.
- Provider adapters remain deferred until a provider and official integration contract are selected. Do not infer Yandex Forms, Tilda, VK or Telegram integration from attribution labels or generic webhook scaffolding.

**Target experience**
- Capture source/channel and attribution as received evidence; preserve raw provider receipt separately from canonical lead fields when an approved provider is later selected.
- Detect possible duplicates and require explicit identity resolution; never auto-merge people based only on phone/email collision.
- Confirm lead creation once, show the canonical lead destination and current owner state.
- Unassigned lead is a visible manager queue condition, not an agent-owned lead.
- Manual intake is the approved temporary boundary; do not make a public webhook/provider claim.

#### 64.3 Stage B — assignment and qualification

**Current source trace**
- Manager can list/filter leads and view assignment state; agent read scope is only currently assigned leads.
- Lead assignment/reassignment has a dedicated preview/command, expected lead version, task handoff preview and transactional audit/idempotency.
- Assignment UI controls remain gated pending canonical runtime and end-to-end acceptance.
- Lead details command is manager-only, uses expectedVersion and request idempotency, and supports source, channel, property, interest type/text and a free-text `nextAction` field.
- Lead list model also contains `qualification_status` and `next_action_at`; these are not the same as the free-text `nextAction` details field.
- No complete agent-facing structured qualification command/contract was established by this static trace. Do not claim that every qualification field has a verified write path.
- Status values span current and legacy variants; no single enforced ordered pipeline from new → qualified → booked → won exists.

**Target experience**
- Assignment is an explicit manager decision with preview and task handoff; it is not inferred from first response.
- Qualification should capture structured buyer need, budget/financing, desired location/project, rooms/area, timing and decision participants only through approved fields and privacy rules.
- Keep qualification evidence separate from lead operational status. A qualified buyer is not a booked buyer.
- Define mandatory qualification fields and progression gates as a product decision before implementing them; do not treat empty fields as a failed lead or auto-close.
- Agent may update only through a separately authorized scoped command; manager-only details edit is not evidence of agent write access.

#### 64.4 Stage C — contact, interaction and next action

**Current source trace**
- `recordInteractionAndCreateTask` is a canonical transactional command.
- It validates lead/contact identity and responsible agent; when linked to a showing it requires a completed, held showing whose scheduled window ended and the actor is its responsible agent.
- It records the interaction and creates a linked next task in the same transaction, with audit and workflow outbox evidence.
- The next task is assigned to the acting agent; cross-user task assignment is rejected in this command.
- Idempotency prevents duplicate interaction/task creation on retry; changed payload with reused key conflicts.
- For showing-linked interaction, a buyer reaction is required from the allowed set; non-showing interactions do not require a showing reaction.
- Interaction history and task lifecycle remain separate. A completed task is not proof of contact; only recorded interaction is evidence of contact.
- This command requires a next task in its payload. The system does not establish that every contact must always have a next task in all circumstances; that is a product/workflow policy choice.

**Target experience**
- Every recorded contact should answer: who contacted whom, when, through which channel, what was learned, and what happens next.
- When a next action is agreed, create the canonical task in the same command as the interaction.
- If no next action is appropriate, do not fabricate one. Define an explicit no-follow-up outcome only through an approved command contract.
- Avoid free-text-only next steps when a canonical task is appropriate; do not duplicate the task in lead notes, notifications and calendar.
- Preserve event time vs record time and actor attribution.

#### 64.5 Stage D — buyer requirement and property matching

**Current source trace**
- Buyer Matching reads structured buyer requirements and property catalog data; it evaluates candidates using a versioned `buyer-matching-v2` / `buyer-fit-v2` contract.
- It returns matching status, searchable criteria count, unsupported criteria and warnings. Insufficient structured criteria returns `insufficient_criteria`, not a fabricated ranking.
- Text-only district hints are explicitly not treated as verified structured district filters.
- Candidate ranking excludes unavailable properties and properties already in the shortlist; shortlist items preserve position/status/note.
- Buyer Matching reads latest per-property feedback and historical reactions for the same lead/property.
- Shortlist statuses include proposed, presented, interested, rejected and removed.
- Transition to `presented` requires a completed held showing containing that property.
- Transition to `interested` requires supporting feedback evidence according to repository checks.
- Buyer Matching write-route parity was explicitly deferred from first-release scope; do not imply that all shortlist edits are currently operational or approved.
- Property availability is a catalog/developer fact, not a KEY OS reservation. Matching never reserves or changes inventory.

**Target experience**
- Capture structured requirements before presenting ranking as meaningful.
- Display why a property matched, unsupported criteria, data freshness and catalog availability source.
- Distinguish algorithmic fit from agent recommendation and buyer preference.
- A proposed shortlist item is not proof the client saw the property; `presented` requires held-showing evidence.
- Buyer reaction is evidence linked to a concrete showing/property, not an inferred score.
- Keep unsupported criteria visible; never silently convert free-text hints into hard filters.

#### 64.6 Stage E — showing, attendance and feedback

**Current source trace**
- Showing event requires a concrete property; event repository stores lead, responsible agent, attendees and linked properties.
- Scheduling checks agency calendar conflicts but does not reserve developer inventory.
- Attendance is recorded after event completion using held, buyer_no_show or other_not_held.
- Manager corrections require a reason and are constrained once downstream evidence exists.
- Per-property feedback is recorded only after a completed, held showing whose time window ended, by the responsible agent, for a property linked to that event.
- Feedback history is versioned; corrections require a reason; audit/outbox are transactional.
- Overall interaction + next task is a separate atomic command; property feedback can be recorded separately and partially. UI retains per-property idempotency keys so retries can resume without duplicating already committed writes.
- Booking is not technically blocked on attendance or feedback; owner policy is warn-only for stale/missing showing evidence.

**Target experience**
- Calendar event → attendance → meeting summary/interaction → per-property reaction → next task are distinct steps with visible completion state.
- Do not let a single “showing completed” button imply that attendance, interaction, every property reaction and follow-up are all recorded.
- Partial completion must be visible and safely resumable.
- Missing attendance is not automatically a no-show; missing feedback is not automatically negative.
- Freshness warning may inform booking decision but must not silently block manager-authorized booking.

#### 64.7 Stage F — booking and deal creation

**Current source trace**
- Deal creation is a separate manager-only confirmed-booking command `deal.booking.record_confirmed`.
- Booking creates a new canonical deal with unique ID, source lead/contact identity, booking agent snapshot and bookedAt.
- Contact is resolved from the canonical lead; client body cannot substitute a different contact or actor.
- Booking agent must be a valid active agent and matches current lead responsible agent under repository invariants.
- Command is transactional and idempotent; same request/payload returns the existing result, changed payload conflicts.
- No developer confirmation document/link/attachment is required by owner decision.
- No inventory reservation/status change is performed.
- Required first-release integration delta remains the separately documented exact BFF POST route and Event Core named-action enforcement/registry. Booking UI gate remains closed pending Gate B and canonical E2E acceptance.
- One lead can create multiple distinct bookings; don't assume one lead = one deal.

**Target experience**
- Manager sees current lead owner, booking agent snapshot, selected project/property and latest showing/feedback context (warn-only).
- Manager explicitly confirms booking; KEY OS records agency-side fact, not developer inventory reservation.
- Successful booking opens the canonical deal workspace with the deal ID; never reuse lead ID as deal ID.
- Duplicate submission returns the same deal; no second deal or inventory mutation.

#### 64.8 Stage G — deal execution, documents and completion

**Current source trace**
- Deal lifecycle is append-only and separate from lead status.
- Lifecycle path: booking_confirmed → documents_preparation → documents_requested → documents_received → documents_handed_to_developer → contract_preparation → contract_signed → registration → completed; mortgage_approval is an optional milestone in the supported path. Cancellation is available before terminal completion.
- `contract_signed` is manager-only and requires a valid past `signedAt`; attachment is optional for this lifecycle event under current owner policy.
- Deal lifecycle transition is idempotent, locked, sequence-ordered and audited.
- Document register has its own checklist states and attachment/scanning requirements. It is not a substitute for lifecycle milestones.
- Commission basis is a separate manager finance fact and requires confirmed basis plus valid clean-scanned same-deal evidence. This does not add developer evidence requirement to booking.
- Finance is manager-only in first release; agent finance remains deferred. Bank executes transfers; KEY OS records/imports/reconciles.
- Lifecycle does not mutate property inventory.

**Target experience**
- Deal page is the operational home after booking; lead remains source/customer relationship context.
- Show lifecycle milestones, document checklist, required attachments, commission basis and finance outcomes as separate evidence panels.
- Do not equate documents received with developer acknowledgement, contract signed with registration, operational completion with signed contract, or payout record with bank-reconciled payment.
- Completion requires the canonical terminal lifecycle transition; it must not be inferred from a paid commission or a closed lead status.

#### 64.9 Cross-stage integrity invariants

1. A contact can have multiple leads; a lead has one canonical contact identity.
2. A lead can have multiple deals; each booking creates a unique deal ID.
3. Deal contact must match the source lead contact.
4. Booking agent snapshot is immutable attribution; command actor is separate.
5. Lead owner and booking agent can differ only through explicit, audited correction/policy path; do not silently rewrite history.
6. Interactions, tasks, calendar events, property feedback, shortlist items and deal lifecycle events remain distinct records.
7. Showing feedback belongs to the exact event/property pair and has versioned correction history.
8. `presented` shortlist state requires held-showing evidence for the same property.
9. Booking does not require developer attachment or showing feedback; showing freshness is warn-only.
10. KEY OS does not reserve or alter developer inventory.
11. Lead status does not drive deal lifecycle automatically.
12. No generic “complete journey” command may bypass stage-specific authorization/evidence.
13. Every mutation uses trusted actor, resource scope, idempotency and expected version/locking as defined by its canonical command.
14. A failed read refresh never replays a committed mutation.

#### 64.10 Cross-stage friction and backlog

| ID | Priority | Finding / required treatment |
|---|---|---|
| JOURNEY-01 | P0 | Current manual intake is manager-only; provider selection/integration remains intentionally open. Keep manual intake as the documented first-release boundary. |
| JOURNEY-02 | P1 | Lead status, qualification_status and next_action/next_action_at are separate fields with no verified unified agent qualification workflow. Define structured qualification contract before UI activation. |
| JOURNEY-03 | P0 | Lead assignment UI remains gated pending canonical runtime/E2E acceptance. Do not promise fully automated intake-to-agent assignment. |
| JOURNEY-04 | P1 | Interaction command currently requires a next task; product must decide how to record legitimate no-follow-up outcomes without fabricating tasks. |
| JOURNEY-05 | P1 | Buyer Matching shortlist write-route parity deferred; keep write controls gated and distinguish read-only matching from accepted mutation paths. |
| JOURNEY-06 | P1 | Showing journey has multiple independently committed evidence steps; UI must expose partial completion and retry state, not one misleading completion flag. |
| JOURNEY-07 | P1 | Lead timeline does not currently include per-property feedback history; decide whether unified timeline should project existing feedback without duplicating storage. |
| JOURNEY-08 | P1 | Booking Event Core route exists but BFF POST parity and named action registry gap remain; keep booking UI gate closed until Gate B and canonical E2E. |
| JOURNEY-09 | P1 | Booking agent must match current lead owner under repository invariant; any exception/reassignment must be explicit, audited and policy-approved. |
| JOURNEY-10 | P1 | One lead may create multiple deals; all dashboards, navigation, timeline and matching must handle one-to-many correctly. |
| JOURNEY-11 | P1 | Lifecycle, document checklist, commission basis and finance outcomes must remain separate, with precise milestone labels. |
| JOURNEY-12 | P2 | Define journey-level reporting milestones and conversion denominators; do not infer conversion from current status alone. |
| JOURNEY-13 | P2 | Provider-specific raw receipt/normalization contract must be designed only after provider selection and official API/webhook specification. |
| JOURNEY-14 | P1 | Canonical cross-panel refresh dependencies must cover lead, interaction, task, calendar, feedback, shortlist, deal, lifecycle, document and finance projections. |

#### 64.11 Acceptance scenarios

1. Manual lead creation is manager-only and creates canonical contact/lead exactly once.
2. Duplicate phone/email collision requires explicit contact selection; no silent merge.
3. Repeated same request/payload returns same lead; changed payload conflicts.
4. Attribution values are preserved as attribution, not treated as proof of provider integration.
5. Agent cannot read unassigned lead; manager scope remains separately authorized.
6. Lead assignment preview shows current lead/task versions and handoff choices.
7. Assignment controls remain gated until canonical E2E acceptance.
8. Qualification fields are not silently inferred from free text or status.
9. Agent cannot update manager-only lead details endpoint.
10. Interaction records correct lead/contact/actor/channel/time.
11. Interaction and next task commit atomically.
12. Idempotent retry does not duplicate interaction or task.
13. Cross-user task assignment is rejected by interaction command.
14. Completed task is not treated as proof of contact.
15. Buyer matching reports insufficient criteria rather than fabricated ranking.
16. Unsupported district/free-text criteria remain explicit warnings.
17. Unavailable properties are excluded according to catalog status; no reservation occurs.
18. Shortlist item proposed is distinct from presented.
19. Presented requires completed held showing containing same property.
20. Interested state requires supporting feedback evidence.
21. Showing scheduling creates calendar event and property links without inventory mutation.
22. Attendance cannot be recorded as held before event completion.
23. Missing attendance is not auto-classified as buyer no-show.
24. Feedback requires exact held event/property/responsible agent scope.
25. Feedback corrections require reason and preserve history.
26. Partial showing feedback retry does not duplicate already committed reactions.
27. Booking is independent from feedback/attendance prerequisite; freshness is warning only.
28. Booking creates new deal ID and preserves canonical lead contact.
29. Booking actor and booking-agent snapshot are distinct.
30. Same booking request returns same deal; changed payload conflicts.
31. Booking requires no developer confirmation attachment/link.
32. Booking UI remains gated until exact BFF route and named-action checks pass canonical E2E.
33. One lead can have multiple deals without identity collision.
34. Deal lifecycle cannot be mutated through lead status.
35. Contract-signed event requires manager and valid past signedAt.
36. Document checklist state is separate from lifecycle state.
37. Commission basis requires its own valid same-deal evidence.
38. Finance first release remains manager-only; no agent finance surface.
39. Bank transfer execution is not represented as a KEY OS command.
40. Property inventory is never reserved/changed by booking or lifecycle.
41. Lead timeline and My Day refresh after canonical commands without replaying writes.
42. Failed source projection is not represented as an empty successful stage.
43. Dashboard conversion metrics distinguish lead count, booking count, signed deal count and completed deal count.

#### 64.12 Source basis and hashes

Static source files inspected on `feature/key-os-phase2-won-milestone-ui`:

| Source | Blob SHA |
|---|---|
| `apps/event-core/server/src/manual-lead-repository.mjs` | `0216704ee44695cf8220a081bed7ac886b1b8236` |
| `apps/event-core/server/src/lead-details-command-repository.mjs` | `b01668646053519ebefaa2ca7d026f69d5430cc6` |
| `apps/event-core/server/src/lead-scope-repository.mjs` | `e1de765b6a44070d898b95c1adbdfb8ca85353b5` |
| `apps/event-core/server/src/crm-repository.mjs` | `216c04990e919ecdb63a2b1439036cad66023152` |
| `apps/event-core/server/src/crm-showing-feedback-repository.mjs` | `dc7856c7abac688eb121cdf28b1bc2a00994de80` |
| `apps/event-core/server/src/buyer-matching-repository.mjs` | `0df9f6e01b89e136d6aaec6e7d6aa10a57fb16fa` |
| `apps/event-core/server/src/deal-repository.mjs` | `d5564a027db833086b23c24aaef202e6e0348b0c` |
| `apps/event-core/server/src/deal-lifecycle-repository.mjs` | `797af558e4955d9c409fe42bea3d4ab4a1829c76` |
| `apps/event-core/server/src/crm-http.mjs` | `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5` |
| `apps/local-admin/src/event-core-auth-proxy.mjs` | `d8a19833357420f085edf40e91feb2096f6c2bf1` |
| `apps/local-admin/public/app.js` | `7e3dcb801a00ac942bbe7c1528db919f8aa771db` |

This section is documentation-only. No source code, schema, migration, route, permission policy, provider adapter, Buyer Matching write route, booking gate, UI, tests, CI, runtime, browser, database, external provider or deployment was changed or executed. All acceptance scenarios remain NOT RUN. Agent finance remains DEFERRED. `INTERNAL_ONLY / NOT_RELEASE_READY` remains; Gate B source-edit authorization remains closed; `main` is untouched.


---

### 65. WP-09F — Unified Client Workspace: Contact/Lead 360, Relationship Composition and Role-Safe Drill-Down

**Status:** static source reconciliation and target information architecture. This contract does not authorize a new CRM, contact merge, source edits, wider agent access, manager task access, agent finance, or release.

#### 65.1 First principle — distinguish person, opportunity and booking

The client workspace must not collapse three different identities:
- **Contact** is the person record. A contact may be related to multiple leads/opportunities.
- **Lead** is a specific agency work context with its own owner, source, need, status and activity.
- **Deal** is a distinct confirmed booking with its own lifecycle. One lead can have multiple deals.

The primary entry point may be a lead workspace, but its header should identify the contact and show sibling leads only when the viewer is authorized to see them. A contact-wide view must not silently grant access to every lead belonging to that person.

Canonical IDs remain visible in internal navigation and audit/debug contexts; the UI should not use phone/email as identity keys.

#### 65.2 Existing lead detail and relation composition

**Lead scope**
- `lead-scope-repository.mjs` returns the canonical lead plus contact name/phone/email, lead source/channel/property/interest, status, qualification status, next action/next-action date and responsible agent.
- Agent detail query is scoped to `responsible_user_id = principal.userId`; manager detail query is manager-only and may read any agency lead.
- Contact fields are joined only after the lead scope predicate is defined.
- Lead list/detail is therefore a valid primary authorization anchor for a lead workspace.

**Lead relation projection**
- `lead-relations-scope-repository.mjs` returns contact, interactions, tasks and deals for one lead.
- Every relation query repeats the lead visibility predicate in SQL; agent requires current lead responsibility, manager is manager-scoped.
- Contact relation returns identity fields; interactions include notes and actor; tasks include title/description, due date, priority, status and assignee; deals include booking date, project/property references and booking agent.
- Each collection is independently bounded to 100 and loaded concurrently. This is a useful existing composition read model, not a new relationship store.
- Important limitation: it is not a complete 360. It does not compose calendar showing events, attendance, per-property feedback, Buyer Matching requirement/shortlist, deal lifecycle history, document register, or finance evidence.
- The current response has no per-section generatedAt/freshness/error envelope; a single aggregate failure can obscure which relation failed. Do not present missing data as a confirmed empty section.

#### 65.3 Contact identity and multiple leads

- `contact-scope-repository.mjs` allows agent contact detail only if at least one lead for that contact is currently assigned to the agent. It returns minimized identity fields only; no contact listing/search for agents.
- Manager contact search for lead creation is a separate manager-only action.
- `crm-record-scope-repository.mjs` contact list scope is based on existence of a lead currently assigned to the agent; manager list scope is manager-wide.
- `GET /api/crm/contacts/:contactId/leads` is an explicit relation endpoint. It must apply the contact's authorized lead scope, not become a shortcut to cross-agent leads.
- Contact identity is not deduplicated/merged automatically. Manual lead creation rejects phone/email identity collision and requires explicit existing-contact selection. Any future merge requires a separately designed audited command, collision resolution and relationship migration.
- The UI should show “other opportunities for this contact” only where each sibling lead passes the viewer's own lead authorization. For an agent, do not reveal another agent's lead existence, status, source, activity or deal merely because the contact record is visible through one assigned lead.
- If the current endpoint returns contact-wide lead references, the server contract must be tightened to current-user scope before exposing the sibling-lead panel; client-side filtering is insufficient.

#### 65.4 Timeline and activity coverage

- `timeline-scope-repository.mjs` is a read-only projection over existing interaction and selected audit records; it is not a second event store.
- The previously audited timeline includes interactions, selected lead/task audit events and calendar event evidence, but does not include per-property showing-feedback history.
- Lead relations separately returns interactions and tasks; timeline and relation panel can therefore show overlapping facts. UI should designate one canonical activity timeline and use relation panels for current linked records, not repeat the same interaction as two independent events.
- Timeline is agent-scoped to currently assigned lead in the inspected implementation; do not assume manager timeline support without route/repository confirmation.
- Timeline pagination is cursor-based and bounded. A 100-row relation list is not a substitute for complete activity history.
- Property feedback, lifecycle milestones, document transitions and finance movements are separate evidence streams. If included in a unified timeline, project them as typed references with source labels and their own access policy; do not duplicate or mutate canonical facts.
- Missing timeline event type means “not included in this projection”, not “did not happen”.

#### 65.5 Deal and post-booking drill-down

- `deal-scope-repository.mjs` lists deals for a lead with manager scope across agency leads; agent scope permits current lead owner OR immutable booking-agent snapshot.
- This is broader than lead relations' agent deal join, which uses current lead owner only. A booking agent who is no longer the current lead owner may be authorized for deal access but not receive the deal in the lead relation panel. The UI must not infer “no deals” from this relation panel; the deal-specific authorized list/detail is authoritative.
- Deal lifecycle and document register are separate deal-scoped repositories and commands. Their data belongs in a deal drill-down, not copied into lead fields.
- Finance read model `getDealFinance` is manager-authorized and read-only through the deal finance route. Finance workspace, commission basis/evidence, expenses and movements remain manager-only in first release.
- Agent finance is deferred. Do not show agent finance tabs, totals, payout details or finance-derived badges in the client workspace.
- Deal contact identity must match source lead contact. A contact with multiple leads/deals must retain explicit lead/deal association on every card.

#### 65.6 Buyer Matching, showing and property feedback

- Buyer Matching is a lead-scoped read projection of structured requirement, catalog candidates, shortlist items and latest property feedback/history.
- Showing event, attendance and per-property feedback have separate canonical routes/repositories and authorization.
- The lead relation projection currently does not include Buyer Matching, showing events or feedback; these should be separate lazily loaded panels, not duplicated into a broad unbounded lead response.
- Buyer Matching write-route parity remains deferred. A unified workspace must not make shortlist mutation appear enabled merely because the read panel is present.
- Feedback and attendance can be partially recorded; display their separate states and timestamps. Do not collapse into one “showing complete” indicator.
- Property availability is external catalog evidence; no client workspace action may reserve or mutate developer inventory.

#### 65.7 Target workspace information architecture

**Lead workspace — default operational page**
1. **Header:** contact name, safe phone/email, lead ID, source/channel, current owner, lead status, qualification status and freshness.
2. **Next action:** canonical open task(s), due date, assignee and server-authorized action; distinguish no task from failed task load.
3. **Client need:** structured buyer criteria, free-text context, unsupported criteria warnings and missing qualification fields.
4. **Activity:** one canonical timeline for interactions and selected audit/calendar evidence, with explicit event types.
5. **Properties:** Buyer Matching results and shortlist, with match explanation and catalog freshness.
6. **Showings:** scheduled events, linked properties, attendance and per-property feedback, each independently loaded.
7. **Opportunities and bookings:** sibling leads only when authorized; deals linked to this lead; each deal opens its own workspace.
8. **Documents and deal progress:** shown inside each deal drill-down, not as lead-level status.
9. **Manager-only finance:** separate deal finance drill-down and finance workspace; no agent finance surface.

**Contact workspace — optional secondary page**
- Identity and verified contact channels.
- Authorized lead/opportunity list, each with its own owner/status.
- No implicit access inheritance across sibling leads.
- No cross-lead combined activity unless every included event passes record-level policy.
- Contact-level edits/merge remain unavailable until dedicated command and audit policy exist.

#### 65.8 Loading, partial failure, freshness and navigation

- Lead core record is the authorization anchor; every child endpoint independently rechecks resource scope server-side.
- Load independent panels lazily and preserve section-level loading/error/empty states.
- Every panel should expose generatedAt, freshness and relevant period where source supports it. If source lacks those fields, mark freshness unknown rather than inventing it.
- A panel error must not be represented as an empty collection or zero count.
- Use existing sequence guards/request context so a late response for a prior lead/contact/session cannot overwrite the current workspace.
- Navigation state may carry canonical lead/deal IDs and safe tab selection; never put phone/email, contact notes, finance amounts, tokens or private payloads in URL/history.
- Session/user/role change clears private cached record state; back/forward navigation re-fetches and re-authorizes.
- Do not persist sensitive client records in localStorage or user preferences.
- A mutation refreshes only dependent panels; a failed refresh never replays the committed command.

#### 65.9 Authorization matrix

| Surface | Agent | Manager |
|---|---|---|
| Lead core/details | Current assigned lead | Agency lead scope |
| Contact identity | If at least one current assigned lead; minimized | Manager-authorized scope |
| Sibling leads | Only individually authorized leads; no cross-agent existence leak | Agency scope |
| Lead relations | Current assigned lead; per-query predicate | Manager scope |
| Timeline | Current assigned lead in inspected implementation | Not verified as manager-enabled |
| Tasks | Existing agent read scope; status mutation only if assigned to agent | Manager task detail/list remains separately gated |
| Deals | Current lead owner or booking-agent snapshot on deal-specific route | Agency scope |
| Buyer Matching | Assigned lead read | Manager lead scope |
| Showing/feedback | Existing responsible-agent/lead scope | Manager actions as explicitly authorized; raw feedback list caveat remains |
| Deal lifecycle/documents | Existing deal/lead role and action-specific scope | Manager scope and named actions |
| Deal finance | No agent access | Manager-only |
| Contact merge / broad cross-lead edit | Not available | Not available absent dedicated command |

This matrix describes existing or explicitly gated boundaries; it does not grant new access.

#### 65.10 Gaps and implementation backlog

| ID | Priority | Finding / required treatment |
|---|---|---|
| CLIENT-01 | P0 | Current lead relation projection is partial, not a complete 360. Label sections and avoid implying missing panels are empty. |
| CLIENT-02 | P0 | Relation panel deal scope uses current lead owner, while deal-specific route also permits booking-agent snapshot. Align authorized deal discovery without broadening unrelated lead access. |
| CLIENT-03 | P0 | Contact visibility via one assigned lead must not expose sibling cross-agent lead existence/details. Verify/tighten contact→leads endpoint before panel activation. |
| CLIENT-04 | P1 | Timeline is agent-scoped in inspected repository; manager timeline access is not verified. Do not expose manager timeline by assumption. |
| CLIENT-05 | P1 | Timeline omits per-property feedback; decide whether typed feedback projection belongs in timeline or separate showing panel. |
| CLIENT-06 | P1 | Relation projection loads four collections concurrently with hard 100-row caps and no per-section freshness/error envelope. Add explicit partial-state contract before expanding. |
| CLIENT-07 | P1 | Current relation panels and timeline overlap interactions/tasks; define one canonical activity surface and avoid duplicate cards. |
| CLIENT-08 | P1 | Buyer Matching/showings/feedback/lifecycle/documents are not part of current relation projection; compose separate authorized panels lazily. |
| CLIENT-09 | P1 | Manager task detail/list remains gated; do not surface manager task titles/descriptions through 360. |
| CLIENT-10 | P1 | Finance is manager-only; keep all finance data out of agent client workspace. |
| CLIENT-11 | P1 | Contact merge/identity resolution is not an implemented command; preserve explicit selection and no silent merge. |
| CLIENT-12 | P1 | Every child panel must reauthorize canonical resource; lead authorization is not inherited by arbitrary contact sibling records. |
| CLIENT-13 | P1 | Sensitive record data must not enter URL, history, localStorage or personalization sync. |
| CLIENT-14 | P2 | Add section generatedAt/freshness and source-specific error semantics where repositories can supply them. |
| CLIENT-15 | P2 | Consider contact-wide workspace only after sibling lead scope and manager/agent policy are settled. |

#### 65.11 Acceptance scenarios

1. Lead workspace loads only after canonical lead authorization succeeds.
2. Agent cannot open another agent's lead by guessing ID.
3. Manager can open agency lead under manager scope.
4. Contact details are joined only after lead scope predicate.
5. Agent contact read requires at least one currently assigned lead.
6. Contact visibility does not grant access to every sibling lead.
7. Sibling lead panel omits unauthorized leads without disclosing their existence/count.
8. Contact identity collision never auto-merges records.
9. Contact merge is unavailable absent a separately authorized audited command.
10. Lead relation query repeats lead scope in each child query.
11. Relation panel does not claim complete history after 100-row cap.
12. Timeline is one canonical activity feed; duplicate interaction cards are not rendered as separate events.
13. Missing property-feedback event in timeline is not interpreted as no feedback.
14. Manager timeline is not exposed until manager scope is verified.
15. Deal list for agent honors current lead owner OR booking-agent snapshot on the deal-specific route.
16. Lead relation panel does not falsely report zero deals when deal-specific authorized route returns a booking-agent-snapshot deal.
17. Every deal card includes canonical deal ID and its source lead association.
18. One contact with multiple leads/deals is displayed without identity collapse.
19. Buyer Matching panel is read-only while write-route parity remains deferred.
20. Unsupported matching criteria and catalog freshness are visible.
21. Showing, attendance and property feedback remain distinct states.
22. Feedback partial writes and corrections preserve idempotency/history.
23. Lifecycle and document checklist appear in deal drill-down, not as lead status.
24. Commission evidence requirements are not confused with booking evidence requirements.
25. Agent workspace contains no finance amounts, payouts or manager finance controls.
26. Manager finance drill-down is separately authorized and deal-scoped.
27. Manager task details do not leak through lead relation panel or broad operations projection.
28. Every child endpoint independently rechecks resource scope.
29. A panel error is not displayed as an empty successful result.
30. Stale response from prior lead/contact/session cannot overwrite current workspace.
31. URL/history contains canonical IDs and safe view state only, no PII/notes/finance.
32. Session or role change clears private cached client state.
33. Successful mutation plus failed panel refresh is shown as committed command with stale panel.
34. No panel refresh retries a committed mutation.
35. No second CRM, contact graph, timeline store, task lifecycle or finance ledger is introduced.

#### 65.12 Source basis and hashes

Static source files inspected on `feature/key-os-phase2-won-milestone-ui`:

| Source | Blob SHA |
|---|---|
| `apps/event-core/server/src/lead-scope-repository.mjs` | `e1de765b6a44070d898b95c1adbdfb8ca85353b5` |
| `apps/event-core/server/src/contact-scope-repository.mjs` | `afc622fb0a35cbbc02749211cd8da26c1f103d37` |
| `apps/event-core/server/src/lead-relations-scope-repository.mjs` | `4bf5d57af7e8992e3f1cefba276b98dfad41ac20` |
| `apps/event-core/server/src/timeline-scope-repository.mjs` | `e8bd47f528262e2443f24b4ca14c2debab27d715` |
| `apps/event-core/server/src/deal-scope-repository.mjs` | `82d31b21655e5ea45f113dc71e46ff122ecab21c` |
| `apps/event-core/server/src/crm-record-scope-repository.mjs` | `bcd037ac2b6915a36d04e1e9b8421dfa35e9fe83` |
| `apps/event-core/server/src/record-relation-repository.mjs` | `87a520384f0237818198204ed4c10a144dd892cf` |
| `apps/event-core/server/src/buyer-matching-repository.mjs` | `0df9f6e01b89e136d6aaec6e7d6aa10a57fb16fa` |
| `apps/event-core/server/src/finance-read-model.mjs` | `307785670871ec801ba99c0540650fb21f559b9f` |
| `apps/event-core/server/src/crm-http.mjs` | `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5` |
| `apps/local-admin/src/event-core-auth-proxy.mjs` | `d8a19833357420f085edf40e91feb2096f6c2bf1` |
| `apps/local-admin/public/app.js` | `7e3dcb801a00ac942bbe7c1528db919f8aa771db` |

This section is documentation-only. No source code, schema, migration, route, permission policy, contact merge, UI, tests, CI, runtime, browser, database, external provider or deployment was changed or executed. All acceptance scenarios remain NOT RUN. Agent finance remains DEFERRED. `INTERNAL_ONLY / NOT_RELEASE_READY` remains; Gate B source-edit authorization remains closed; `main` is untouched.


---

### 66. WP-09G — Unified Management Analytics: Metric Dictionary, Cohorts, KPI, Finance Outcomes and Forecast Boundary

**Status:** static source reconciliation and target analytics contract. No new analytics engine, metric store, forecasting model, KPI write route, finance permission or source edit is authorized.

#### 66.1 Architecture: compose existing read models

Existing canonical sources:
- `crm-sales-analytics-repository.mjs`: lead cohorts, booking/deal outcomes, stage distribution/transitions/durations, agent outcomes, first response, activity/tasks and showing operations.
- `crm-marketing-analytics-repository.mjs`: source/channel and UTM campaign cohorts, conversion/cancellation/completion, lead-to-booking and booking-to-completion times, mapped campaign spend/cost, reconciled commission receipts and direct deal costs.
- `crm-widget-aggregation-repository.mjs`: dashboard composition, current-vs-previous comparison, source/agent/stage comparisons and headline metrics.
- `agent-kpi-repository.mjs`: manager-owned monthly agent targets and actual-vs-target calculations.
- `finance-read-model.mjs`: manager finance overview/register, balances, movements, expenses, commission basis/evidence and compensation facts.

The unified dashboard is a presentation/composition layer over these read models. Preserve source-specific scope, period, currency, attribution, freshness and limitations. Do not introduce a parallel metric engine, ledger, KPI store or event pipeline.

#### 66.2 Canonical metric dictionary

| Metric | Definition | Not equivalent to |
|---|---|---|
| Leads received | Distinct leads by `received_at` in intake cohort | Assigned leads, unique people |
| Leads with booking | Distinct cohort leads with ≥1 booking by cutoff | Booking count |
| Bookings | Deal records by `booked_at` | Leads with booking, signed contracts |
| Leads won | Distinct leads with ≥1 signed deal | Signed deal count |
| Signed/won deals | Deal records with first `contract_signed` event by `signed_at` (legacy fallback to event creation) | Completed deals |
| Completed deals | Deal records reaching terminal `completed` by cutoff | Signed contracts or receipts |
| Cancelled bookings | Deal records whose lifecycle state is cancelled by cutoff | Cancelled leads |
| Active bookings | Deal records not completed/cancelled at cutoff | Forecasted revenue |
| First responses | First registered outbound interaction per lead | Verified successful conversation or buyer reply |
| First-response hours | Elapsed time from `received_at` to first qualifying outbound interaction | Working-hours SLA |
| Meetings logged | Outbound interactions with channel `meeting` | All scheduled/held showings |
| Showings held | Showing events with attendance `held` | Property feedback completion |
| Completed tasks | Tasks moved to completed in period, by assignee | Contacts made or sales outcomes |
| Stage age | Wall-clock elapsed lifecycle time | Contractual SLA |
| Expected commission | Expected amount on commission basis | Accrued amount, receipt, available cash |
| Confirmed basis | Manager-confirmed basis with valid active clean-scanned same-deal evidence | Bank receipt |
| Accrued expense | Expense recorded with accrued status/date | Paid expense |
| Recorded payout | Finance movement/payout record | Reconciled bank transfer |
| Reconciled receipt/payout | Movement reconciled against bank evidence | Expected commission or allocation |

Every tile/chart must expose its definition and denominator. Null, unavailable, stale and zero are different states.

#### 66.3 Cohort and period semantics

- Sales analytics cohorts leads by `received_at`; outcomes are observed up to the requested cutoff. This is an intake cohort report, not a pure event-date report.
- Deals are counted by `booked_at`; one lead may produce multiple bookings.
- Signed deal uses the first `contract_signed` milestone, preferring `signed_at` and falling back to event creation for older history.
- Current stage/bottleneck reflects the latest lifecycle state before cutoff; completed/cancelled are terminal and excluded from active bottlenecks.
- Lead-to-booking time uses first booking; booking-to-completion uses completion event.
- Previous-period comparison currently derives an equal calendar-day-length period; it is not necessarily the previous calendar month or equivalent business days.
- Display explicit timezone and cutoff. Recent cohorts are immature/right-censored: they have had less time to book/complete. Do not compare them with mature cohorts without age alignment.

#### 66.4 Funnel and conversion

Show separate lead and deal funnels. Suggested milestones:
1. Leads received.
2. Leads with first registered outbound interaction.
3. Qualified leads — only after structured qualification contract is accepted.
4. Leads with at least one held showing.
5. Leads with at least one booking.
6. Leads with at least one signed deal.
7. Leads with at least one completed deal.

For every transition show numerator, denominator, cohort/cutoff, sample size, conversion, median elapsed time where valid, cancellations, not-yet-advanced count and maturity warning.

Definitions:
- Booking conversion = leads_with_booking / leads_received.
- Booking completion rate = completed_deals / bookings.
- Lead completion conversion = leads_with_completed_deal / leads_received.

These are not interchangeable. Existing headline widget includes leads, bookings, booking conversion, completed deals, completion conversion and cancellations. Sales repository calculates signed/won deals, but headline widget has no dedicated signed-deal count/conversion. Add only as a read-model composition delta with an explicit deal denominator; never redefine completed as won.

#### 66.5 Agent performance: outcomes, activity, process quality

**Outcomes:** bookings by immutable `booking_agent_id`; signed deals; completed deals; cancellations; lead-to-booking and booking-to-completion times when sample supports them.

**Registered activity:** first responses by actor of first qualifying outbound interaction; outbound interactions; meetings logged; completed tasks by assignee; overdue tasks as current workload signal, not achievement.

**Process quality:** first-response median/distribution; held showings and attendance outcomes; follow-up coverage; property feedback completeness; lead ownership and unassigned backlog.

Do not create a composite “agent quality score” or rank by one number. Show period, sample and denominator. Booking attribution is immutable booking-agent snapshot; activity is attributed to actor/assignee. They may be different people.

Current KPI metrics are limited to: `leads_received`, `first_responses`, `average_first_response_hours`, `meetings_logged`, `bookings`, `completed_deals`, `completed_tasks`. KPI plan is manager-only, monthly and versioned. Do not add a KPI metric or enable plan writes without a separate contract and owner authorization.

#### 66.6 First response and SLA limitations

- First-response metric means first recorded outbound interaction, not inbound buyer reply or independently verified successful connection.
- Time is elapsed wall-clock hours from lead receipt.
- Operations 48h signal is also elapsed time and registered-activity evidence; it does not prove no call happened outside KEY OS.
- KPI pace is straight-line calendar-day target pace, not working-day-aware and not a calibrated forecast.
- Labels must say “first registered outbound activity” and “elapsed hours” unless an approved working-hours policy, schedule, holiday calendar and evidence definition exist.
- Do not call this an SLA breach or factual “missed contact” without that policy.

#### 66.7 Marketing/source attribution

- Current attribution uses source/channel and UTM source/medium/campaign.
- Canonical campaign mappings are effective-dated; raw UTM and mapped campaign attribution are distinct.
- Missing source is unattributed, not organic.
- Analysis is deterministic mapping, not multi-touch attribution or causal incrementality.
- Campaign spend, allocated marketing cost, accrued direct deal cost and reconciled commission receipts are distinct facts.
- Keep currency explicit; never sum currencies without approved FX source/rate/date policy.
- Do not present ROMI as realized profit if spend allocation, direct costs, refunds or reconciled receipts are incomplete.
- Reconciled commission receipts are cash evidence, not expected commission basis.
- Do not declare a channel “best” by raw bookings alone; include volume, cohort maturity, conversion, cancellation, completion and cost coverage.

#### 66.8 Finance outcome reconciliation — manager-only

Finance remains manager-only and canonical for expected commission, confirmation/evidence, accrued costs, recorded receipts, bank reconciliation, agent allocation/payout and refunds/reversals.

Show separate milestones:
1. Expected commission.
2. Confirmed commission basis with valid evidence.
3. Accrued/recognized amount under recorded finance model.
4. Receipt recorded.
5. Receipt reconciled against bank evidence.
6. Agent allocation.
7. Payout recorded.
8. Payout reconciled.

No opening balance means finance overview is not a cash balance. Unreconciled movement is not verified cash. Internal transfers are separate and excluded from external inflow/outflow. Currencies remain separate. Expense-only record does not change account balance. Bank executes transfers; KEY OS records/imports/reconciles. Agent finance remains deferred; no agent payout/finance data in first-release agent UI.

#### 66.9 Forecast boundary

Current sources support descriptive cohort and operational analytics, not calibrated prediction. First release may show active bookings by stage, historical stage age/median, observed transitions, mature cohort outcomes and explicit exceptions. Scenario ranges are allowed only as clearly labelled user-entered assumptions.

No single “expected revenue” or “probability to close” number may be presented as statistically calibrated. A later forecast requires leakage-safe temporal validation, mature historical cohorts, calibration/error and drift reporting, segment/sample thresholds, treatment of cancellations/multiple deals/right-censoring, and owner-approved model governance. No AI forecast, lead score, agent score or automated commercial decision in first release.

#### 66.10 Management dashboard information architecture

- **Home/Today:** operational exceptions, workload, current-period outcome tiles, period/freshness; no unverified forecast.
- **Sales:** lead funnel and deal funnel separately; signed vs completed; stage distribution/transitions/age; source/channel conversion and cohort maturity.
- **Team:** outcomes/activity/process quality separately; booking vs activity attribution; KPI target/actual/sample; no composite rank.
- **Marketing:** source/channel, canonical campaign mapping, UTM coverage, spend/cost coverage and currency; finance-linked measures under manager policy.
- **Finance:** separate manager-only workspace; expected/confirmed/accrued/received/reconciled; balances and movements with opening-balance/currency caveats.
- **Decisions:** explainable exceptions with canonical record, source, age, known facts vs inference; no opaque risk score.

#### 66.11 Data quality and freshness contract

Where available, every panel returns period, timezone, generatedAt/asOf, source read model, cohort/cutoff, sample/denominator, currency, attribution basis, freshness and partial/error status.

A uniform per-panel freshness/error envelope and atomic cross-panel snapshot are not established by this static review. Do not imply Sales, Team, Marketing and Finance are one atomic snapshot. Missing data, null actual, zero, stale projection, failed request and unauthorized panel must be distinct. Panel failure is not zero; read refresh failure never replays a committed write.

#### 66.12 Gaps and backlog

| ID | Priority | Required treatment |
|---|---|---|
| ANALYTICS-01 | P1 | Add signed-deal count/conversion to headline composition with explicit deal denominator. |
| ANALYTICS-02 | P1 | Publish versioned metric dictionary for cohorts, first response, showings, stage age and finance labels. |
| ANALYTICS-03 | P1 | Show cohort maturity/right-censoring and sample sizes for source/agent conversion. |
| ANALYTICS-04 | P1 | Label first response as registered outbound activity; elapsed hours are not working-hours SLA. |
| ANALYTICS-05 | P1 | Clarify previous-period window semantics. |
| ANALYTICS-06 | P1 | Separate activity actor, lead owner and immutable booking-agent attribution. |
| ANALYTICS-07 | P1 | Standardize period/timezone/generatedAt/freshness/error envelope. |
| ANALYTICS-08 | P1 | Keep finance-linked marketing measures manager-only and label cash vs expected vs accrued. |
| ANALYTICS-09 | P1 | Define campaign cost coverage/currency before ROMI claims. |
| ANALYTICS-10 | P1 | Keep KPI plan write UI gated; BFF POST parity and owner authorization unresolved. |
| ANALYTICS-11 | P2 | Add showing-to-booking analysis only with approved denominator and mature cohort window. |
| ANALYTICS-12 | P2 | Forecast only after temporal validation, calibration, sample thresholds and governance. |
| ANALYTICS-13 | P2 | Decide calendar-day vs workday vs milestone KPI pace. |
| ANALYTICS-14 | P2 | Reconcile panel as-of timestamps without claiming atomic snapshot. |
| ANALYTICS-15 | P2 | Define refunds, reversals, partial receipts and expense allocation before profitability metrics. |

#### 66.13 Acceptance scenarios

1. Lead cohort uses received_at and displays period/cutoff.
2. Leads-with-booking differs from booking count.
3. One lead with multiple bookings increments one lead and multiple deals.
4. Signed deals use contract_signed and signed_at where available.
5. Signed and completed are distinct.
6. Completed requires canonical completed lifecycle state.
7. Cancelled bookings differ from cancelled leads.
8. Booking conversion uses leads_with_booking / leads_received.
9. Booking completion uses completed_deals / bookings.
10. Lead completion conversion uses leads_with_completed_deal / leads_received.
11. Every conversion displays numerator, denominator and sample.
12. Immature cohorts are flagged.
13. First response is labelled registered outbound activity.
14. First-response wall-clock hours are not labelled working-hours SLA.
15. Activity actor, lead owner and booking agent are distinct.
16. Booking outcome uses immutable booking_agent_id.
17. Completed task is not treated as contact or sales outcome.
18. Meetings logged are not automatically held showings.
19. Held showing and feedback completeness are separate.
20. Stage age is not labelled SLA.
21. Stage reflects state at cutoff.
22. Previous period shows exact comparison window.
23. Missing source is unattributed, not organic.
24. UTM mapping is effective-dated and deterministic.
25. Attribution is not called causal/multi-touch.
26. Spend, allocated cost, accrued cost and reconciled receipt remain distinct.
27. Currencies are not summed without approved FX policy.
28. ROMI is qualified when cost/receipt coverage is incomplete.
29. Expected commission is not received cash.
30. Confirmed basis requires evidence; booking does not.
31. Reconciled receipt requires manager scope and bank evidence.
32. Unreconciled movement is not cash/loss/fraud.
33. Internal transfers are excluded from external cashflow.
34. Missing opening balance is not zero balance.
35. Agent finance/payout details do not appear in first-release agent UI.
36. KPI plans are manager-owned, monthly and versioned.
37. Unsupported KPI metrics are rejected.
38. KPI pace is not a forecast or final verdict.
39. Panel error is not rendered as zero.
40. Dashboard identifies period/timezone/source/freshness where available.
41. No cross-panel atomic snapshot is claimed without shared snapshot mechanism.
42. No composite agent score or opaque lead probability is shown.
43. No predictive forecast is presented as calibrated without validation.
44. Existing read models remain canonical; no parallel ledger/metric engine.

#### 66.14 Source basis and hashes

Static source files inspected on `feature/key-os-phase2-won-milestone-ui`:

| Source | Blob SHA |
|---|---|
| `apps/event-core/server/src/crm-sales-analytics-repository.mjs` | `659397ecb40fb9f8252bbe8e5b014e32fa3744ca` |
| `apps/event-core/server/src/crm-marketing-analytics-repository.mjs` | `a353f787396c40d4932c3c456ec46a7d26d9d562` |
| `apps/event-core/server/src/crm-widget-aggregation-repository.mjs` | `a04f7c992fe686c23f1b5b8272cf1e434dd59340` |
| `apps/event-core/server/src/agent-kpi-repository.mjs` | `321be6fd64d16c90bffac2ba37c2aceb5457ef00` |
| `apps/event-core/server/src/finance-read-model.mjs` | `307785670871ec801ba99c0540650fb21f559b9f` |
| `apps/local-admin/public/app.js` | `7e3dcb801a00ac942bbe7c1528db919f8aa771db` |

Documentation-only. No source code, schema, migration, route, permission policy, KPI write route, UI, tests, CI, runtime, browser, database, external provider or deployment was changed or executed. All acceptance scenarios remain NOT RUN. Agent finance remains DEFERRED. `INTERNAL_ONLY / NOT_RELEASE_READY` remains; Gate B source-edit authorization remains closed; `main` is untouched.


## 67. WP-09H — Decision Center: Evidence-to-Action and Outcome Verification

### 67.1 Purpose and boundary

The Decision Center is the manager's controlled decision surface over existing canonical CRM, task, calendar/showing, deal, analytics, finance, notification and workflow read models. It is not a second CRM, task queue, approval engine, event journal, autonomous manager or new domain lifecycle.

A decision card is a derived, read-only projection of an actionable condition. The underlying lead, task, showing, deal, document, finance movement or KPI plan remains canonical. A card does not own or mutate the source condition and must never be treated as proof that the underlying condition has been resolved.

The manager loop is:

1. Detect a condition from a bounded, authorized source projection.
2. Explain the condition using an explicit rule, source timestamp and data-health state.
3. Open the canonical record and inspect the evidence.
4. Choose one separately authorized command, if any.
5. Execute it with the existing command's idempotency, version and domain invariants.
6. Read back the canonical result.
7. Refresh affected projections and mark the card resolved only when the source condition no longer qualifies.

A dismissed/read card is not a resolved business condition. No generic "fix", "approve all", "assign automatically" or "close exception" command is introduced.

### 67.2 Static source findings

The source review confirms these existing building blocks:

- `crm-operations-repository.mjs` exposes a manager-only overview composed from workload, task and signal queries. The returned shape includes individual task rows; this remains a known D-07 data-scope defect from WP-08R and must be corrected before any Decision Center consumes the overview. The Decision Center must not copy or re-expose task titles, descriptions or contact PII from that broad endpoint.
- `crm-notification-repository.mjs` derives inbox entries at read time from existing operational sources and KPI/notification inputs. Read receipts are per actor and notification key. Mark-read records a receipt; it does not change the underlying CRM state or establish resolution. WP-09C separately records the Event Core POST vs BFF GET-only route parity defect.
- Workflow definitions, condition evaluation, action/provider registry, activation, trigger outbox, execution records and background-job lease/fencing infrastructure exist as separate modules. Their presence proves technical workflow infrastructure, not that every workflow is activated, safe, correctly permissioned, externally connected or accepted for production.
- Workflow execution uses persisted execution/step state and background-job machinery. It must not be conflated with the human Decision Center, nor used as a substitute for source-command authorization, domain transactions, audit or read-back verification.
- Existing manager Sales, Team, Finance, KPI, lead, task, calendar, showing, deal and document read models remain the evidence sources. They have different cohort, attribution, freshness and authorization semantics; the Decision Center must preserve those differences rather than flatten them into a single score.

Static source hashes on `feature/key-os-phase2-won-milestone-ui`:

| Source | Blob SHA |
|---|---|
| `apps/event-core/server/src/crm-operations-repository.mjs` | `b95db020ce2120c0f5058f2c2b8cf58deade4684` |
| `apps/event-core/server/src/crm-notification-repository.mjs` | `6f76191f4c27820c69f451bcbfe5a7267dca915b` |
| `apps/event-core/server/src/crm-workflow-engine-repository.mjs` | `810ab11c9a5a42d1754a055accef84023b6cebf3` |
| `apps/event-core/server/src/crm-workflow-execution-repository.mjs` | `a01e1d59d99fee96cf0dcd6845468f8755aaea6e` |
| `apps/event-core/server/src/crm-workflow-trigger-outbox-repository.mjs` | `99930b4e1f3cd7eb40df3a050e259b7bd08bc04c` |
| `apps/local-admin/public/app.js` | `7e3dcb801a00ac942bbe7c1528db919f8aa771db` |

### 67.3 Decision-card contract

Each card is a deterministic projection with, at minimum:

- `decisionId`: stable derived identity, not a new domain-record ID;
- `sourceType` and `sourceId`: canonical entity reference;
- `reasonCode` and `policyVersion`: explicit rule identity;
- `title` and concise factual explanation;
- `severity`: Blocking, Overdue, Attention or Information;
- `confidence`: rule/evidence completeness label, never an opaque AI score;
- `ownerRef`: canonical responsible user/team when available; unknown ownership remains explicit;
- `occurredAt`, `dueAt`, `generatedAt`, `asOf`, timezone and clock basis where applicable;
- `evidenceRefs`: bounded canonical record references and metric numerator/denominator where relevant;
- `dataHealth`: Fresh, Stale, Failed, Unauthorized, Unknown or Partial;
- `allowedActions`: server-projected affordances, each linked to an exact existing command contract;
- `canonicalDestination`: typed internal destination, never an arbitrary URL supplied by source data.

Deduplication reuses the exception identity rule from WP-08U: source type, source ID, reason code and policy version. Distinct audit events must not be collapsed into one card when they represent separate facts.

The card may display a suggested next step as guidance. It cannot infer an action permission from the user's role label or from a UI button. The server must authorize every command again against the current principal, resource scope, named action, version and domain rules.

### 67.4 Evidence and explanation rules

Every decision explanation must state what is known, what is not known and which clock/denominator applies.

- A lead with no registered outbound interaction is not proof that no real-world contact occurred.
- An overdue task is based on its due timestamp and status; a task without due date is not overdue.
- A completed showing without attendance evidence is "attendance not recorded", not "buyer no-show".
- A stage-age threshold is descriptive unless an owner-approved SLA calendar exists.
- A KPI pace deviation is a calendar-day heuristic unless work schedules, holidays and target phasing are defined.
- A booking is not a signed contract; a signed contract is not an operationally completed deal.
- Expected commission, confirmed commission basis, accrual, recorded payout and bank-reconciled movement are separate facts.
- An unmatched or unreconciled movement is not automatically a loss, fraud or unpaid commission.
- Missing, stale, failed or unauthorized source data must never be represented as zero or as a positive/negative business conclusion.
- Cross-panel data is not an atomic snapshot. Each card and evidence panel carries its own period/as-of/generatedAt and freshness.

A decision explanation must include the triggering rule and enough evidence to reproduce why the card appeared. Do not expose private contact fields, task descriptions, interaction notes, document contents or finance details beyond the viewer's record/field authorization.

### 67.5 Command and verification boundary

The Decision Center does not introduce new mutations. It may deep-link to an existing authorized workflow:

| Decision context | Existing canonical action path | First-release treatment |
|---|---|---|
| Unassigned lead / reassignment | Existing lead assignment/reassignment command with explicit open-task handoff | UI remains gated until Gate B and canonical end-to-end acceptance |
| Follow-up required | Existing interaction + next-task atomic command | Use only within current agent/lead scope |
| Task overdue | Existing task status command; no generic manager task reassignment | Manager task detail/control scope remains unresolved |
| Showing attendance/feedback missing | Existing attendance and per-property feedback commands | Do not infer no-show; respect actor and showing-responsibility checks |
| Booking confirmation | Manager-only `deal.booking.record_confirmed` | BFF route/named-action gap and Gate B remain blocking; no developer evidence required |
| Deal lifecycle/document work | Existing deal lifecycle and document checklist commands | Preserve manager/agent scope and stage-specific rules |
| Contract signed | Existing manager-only `deal.contract.confirm_signed` action | Signed timestamp required; attachment remains optional |
| Commission evidence/basis | Existing manager finance named actions | Clean-scanned same-deal evidence required for confirmed basis |
| Bank movement reconciliation | Existing manager finance reconciliation action | KEY OS records/imports/reconciles; bank executes transfer |
| KPI plan change | Existing Event Core capability only | UI remains gated; BFF POST and owner authorization unresolved |

After a successful command, the UI reads the canonical entity and dependent projections. A read/refresh failure must be shown as stale/failed and must never cause the write to be replayed. A duplicate idempotent command must not create a second effect. A version conflict returns the user to the canonical record for review; the Decision Center must not silently overwrite or retry with a new idempotency key.

### 67.6 Automation boundary

Workflow infrastructure is a capability, not a blanket authorization to automate decisions.

First-release Decision Center is human-in-the-loop:
- detect and explain;
- prioritize using transparent deterministic rules;
- navigate to canonical evidence;
- present only already-approved actions;
- require a human to initiate business mutations;
- verify the resulting canonical state.

No automatic lead assignment, manager approval, booking, deal-stage transition, document acknowledgement, commission basis confirmation, expense payment, bank movement, payout or external customer communication is authorized by this section.

A future automation must have its own owner-approved scope, trigger/action allowlist, actor model, idempotency and concurrency rules, failure/retry/dead-letter handling, kill switch, audit evidence, external-provider contract and acceptance cases. Workflow action availability alone is not sufficient. No workflow activation, scheduler configuration or provider connection is implied.

### 67.7 Information architecture

Manager Decision Center is a composition, not a replacement for existing sections:

1. **Needs attention** — ranked deterministic exception queue with filters and data-health states.
2. **Decision detail** — factual explanation, evidence, period/clock, source freshness and canonical links.
3. **Action handoff** — exact authorized action or an explicit "no action available" reason.
4. **Outcome verification** — canonical post-command state and dependent projection refresh status.
5. **History/context** — existing audit and workflow records where authorized; not a new decision journal.

The Home/Today workbench may show a bounded summary and counts, but every count must reconcile to the same filtered card set and disclose truncation. Decision cards are not tasks and do not inflate task/KPI counts. Inbox read receipts remain separate from decision resolution. Existing canonical task creation remains the mechanism when follow-up work is actually needed.

### 67.8 Priority and delivery sequence

| Priority | Work item | Dependency / exit condition |
|---|---|---|
| P0 | DEC-01 Correct manager operations overview to aggregate-only D-07 shape | Remove individual task/contact rows; verify no alternate broad leak |
| P0 | DEC-02 Close canonical runtime and protected-route acceptance gates | WP-08P; no Local Demo acceptance |
| P1 | DEC-03 Define versioned decision-card schema and reason taxonomy | Reuse WP-08U exception identity; no new lifecycle |
| P1 | DEC-04 Compose manager-only read-only Decision Center from existing projections | Per-source scope, period, generatedAt, freshness and partial failures |
| P1 | DEC-05 Add canonical evidence drill-down and exact capability projection | Server-side authorization; no UI-only permission |
| P1 | DEC-06 Implement post-action read-back and projection refresh mapping | Reuse WP-07E registry; never replay writes |
| P1 | DEC-07 Repair Inbox mark-read BFF parity separately | WP-09C; read receipt is not resolution |
| P1 | DEC-08 Add signed-deal headline only through WP-09G metric contract | Explicit numerator/denominator and cohort |
| P2 | DEC-09 Add decision outcome history only if existing audit is insufficient | Owner decision; do not create duplicate journal |
| P2 | DEC-10 Consider workflow-assisted recommendations after human-in-loop acceptance | Separate automation owner decision and kill switch |
| P2 | DEC-11 Consider automatic actions only per separately approved workflow | Not first-release scope |

### 67.9 Open owner decisions

The following are not assumed approved:

1. Which deterministic exception categories must appear on the first-release Home vs remain only in dedicated sections?
2. What default ordering is preferred when severity is equal: due time, age, business impact or explicit manager pinning?
3. Should managers be able to assign an owner to a derived exception, or must ownership always be read from its canonical source?
4. Is a durable decision-resolution record needed beyond existing canonical state and audit history?
5. Which workflow suggestions, if any, may appear as recommendations without executing actions?
6. What business calendar/timezone policy governs due-soon and SLA-like indicators?

Until decided, use existing approved severity bands, canonical ownership, current source clocks and read-only human-in-the-loop behavior.

### 67.10 Acceptance scenarios

1. A decision card always references a canonical source record.
2. A derived card never becomes a second task/deal/lead lifecycle.
3. Duplicate source condition yields one card per deduplication identity.
4. Distinct audit facts are not incorrectly collapsed.
5. Every card exposes reason code and policy version.
6. Every card shows source freshness independently.
7. Failed source is not rendered as zero.
8. Unauthorized source is not rendered as empty success.
9. Partial source failure remains visible.
10. No cross-panel atomic snapshot is claimed.
11. Manager overview contains no individual task title/description/contact PII.
12. Decision evidence obeys record and field scope.
13. Contact-wide access does not reveal sibling leads.
14. Agent cannot open manager-only Decision Center endpoints.
15. UI capability is server-projected and every command is reauthorized.
16. A card's suggested action does not imply permission.
17. Read receipt does not resolve source condition.
18. Dismissing/reading a card does not mutate canonical CRM state.
19. Overdue task requires open status and due timestamp before now.
20. Missing due date is not overdue.
21. Missing showing attendance is not interpreted as no-show.
22. No registered outbound interaction is not proof of no contact.
23. Stage age is not represented as an SLA without approved calendar.
24. KPI pace is not represented as forecast or final performance verdict.
25. Booking, signed contract and completed deal remain distinct.
26. Expected commission is not shown as received cash.
27. Unreconciled movement is not labelled loss/fraud.
28. Action uses existing idempotency key and expected version contract.
29. Duplicate action creates no duplicate effect.
30. Stale version returns conflict and canonical refresh.
31. Read-back failure does not replay a committed command.
32. Dependent projections refresh or are explicitly marked stale.
33. Booking remains manager-only and requires no developer evidence.
34. Agent finance remains absent from first-release Decision Center.
35. Workflow presence does not imply workflow activation.
36. No automatic external customer message is sent.
37. No automatic assignment, booking, contract signing or payment occurs.
38. Every command has a canonical audit trail.
39. Home summary counts reconcile to the visible filtered set or disclose truncation.
40. Decision cards do not inflate task or KPI counts.

### 67.11 Readiness verdict

Decision Center is architecturally feasible as a manager-only read-only composition over existing read models, followed by explicit handoff to existing commands. A second decision engine, task lifecycle, approval engine, audit journal, finance ledger or universal event bus is unnecessary.

It is not release-ready. The broad operations task-row scope defect, canonical Event Core runtime/configuration gate, BFF route parity defects, protected action enforcement, source-specific freshness and end-to-end acceptance remain open. Workflow execution infrastructure must be independently reviewed before any activation; this WP authorizes none.

Documentation-only. No production source, schema, migration, route allowlist, permission policy, UI, workflow activation, external provider, test, CI, runtime, browser, database or deployment was changed or executed. Acceptance scenarios are NOT RUN. Agent finance remains DEFERRED. Gate B remains closed. `INTERNAL_ONLY / NOT_RELEASE_READY` remains. `main` is untouched.


## 68. WP-09I — Goal, Planning and Performance Management Architecture

### 68.1 Purpose and boundary

KEY OS goal management must connect organization priorities, period plans, team/agent commitments, operational execution and verified outcomes without creating a parallel KPI engine or treating every activity count as business value.

The target hierarchy is:

1. **Organization objectives** — strategic outcomes and constraints approved by the owner.
2. **Period goals** — monthly/quarterly measurable outcomes with explicit scope, baseline, target and owner.
3. **Team contribution plan** — how the team contributes to the period goals, with dependencies and capacity assumptions.
4. **Agent commitments** — individually attributable targets, where the metric's attribution rule supports individual accountability.
5. **Operational drivers** — lead response, follow-up, meetings/showings, qualification, property matching and deal progression.
6. **Actual outcomes** — bookings, signed contracts, completed deals and reconciled financial facts, kept distinct.
7. **Management review** — explain variance, choose a permitted action, verify the canonical result and revise only future plan versions through an authorized process.

This is a management model over existing canonical records and analytics. It is not a new task lifecycle, CRM status model, finance ledger, forecasting engine, employee capacity system or compensation calculator.

### 68.2 Existing source capability and static findings

Static inspection on `feature/key-os-phase2-won-milestone-ui` confirms:

- `agent-kpi-repository.mjs` already supports manager-only monthly KPI plans, active-agent listing, plan versioning, idempotent plan creation, audit event insertion and performance calculation.
- Plan period is a UTC month anchor (`YYYY-MM-01`). Targets accept one to seven unique metrics from a fixed seven-metric allowlist. Target values are numeric, non-negative and bounded.
- Creating a plan locks an agent+period key, verifies the agent is active, assigns the next integer version and writes the plan and target rows in one transaction. Repeating the same idempotency key and payload returns the prior plan; changed payload under the same key conflicts.
- Plan listing/performance selects the latest version per agent and month. Historical versions are not surfaced by these current read methods.
- KPI performance only returns agents who have a plan for the selected month; active agents without a plan are not represented in that result.
- The seven existing metrics are `leads_received`, `first_responses`, `average_first_response_hours`, `meetings_logged`, `bookings`, `completed_deals`, and `completed_tasks`.
- Actuals use different attribution rules: leads by current `responsible_user_id`; first response by the actor of the first qualifying outbound interaction; meetings by outbound interaction actor with channel `meeting`; bookings/completed deals by immutable `booking_agent_id`; completed tasks by `assigned_to`.
- The first-response query bounds the first outbound interaction timestamp to the selected month, while lead receipt counts are bounded by lead `received_at`. These are event-period and receipt-period measures, not a single matched lead cohort. A first response in the selected month may belong to a lead received earlier.
- `meetings_logged` counts logged outbound interactions whose channel is `meeting`; it does not by itself prove a scheduled showing occurred, attendance was held or feedback was recorded.
- `average_first_response_hours` is elapsed wall-clock time between `received_at` and the qualifying outbound interaction; it is not a working-hours SLA.
- The performance response returns target, actual, achieved and attainment percentage. A zero target has no attainment percentage. Average response time is treated as lower-is-better; other metrics are higher-is-better. This does not constitute a forecast or weighted composite score.
- Event Core exposes GET plan listing/performance and a POST plan creation path protected by mutation-request verification. The repository enforces active manager role, but the inspected route does not demonstrate a dedicated KPI-plan named-action authorization check.
- Local Admin BFF allowlist currently exposes GET only for `/api/crm/kpi/plans`; the POST path is not forwarded. The KPI plan UI remains explicitly gated. Event Core route presence therefore does not mean the feature is usable end-to-end.
- Sales analytics already has broader lead/deal cohort and signed-contract semantics. KPI actuals must not be presented as interchangeable with Sales dashboard metrics.

Static source hashes:

| Source | Blob SHA |
|---|---|
| `apps/event-core/server/src/agent-kpi-repository.mjs` | `321be6fd64d16c90bffac2ba37c2aceb5457ef00` |
| `apps/event-core/server/src/crm-sales-analytics-repository.mjs` | `659397ecb40fb9f8252bbe8e5b014e32fa3744ca` |
| `apps/event-core/server/src/crm-widget-aggregation-repository.mjs` | `a04f7c992fe686c23f1b5b8272cf1e434dd59340` |
| `apps/event-core/server/src/crm-http.mjs` | `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5` |
| `apps/local-admin/src/event-core-auth-proxy.mjs` | `d8a19833357420f085edf40e91feb2096f6c2bf1` |
| `apps/local-admin/public/app.js` | `7e3dcb801a00ac942bbe7c1528db919f8aa771db` |

### 68.3 Goal and plan object model

The target model is deliberately small and versioned:

- **Objective**: stable identity, title, strategic rationale, owner, status, horizon and links to child goals. No arbitrary KPI values embedded in prose.
- **Goal**: objective/parent reference, metric definition, target value, unit, period, scope, owner, baseline/as-of, aggregation rule and version.
- **Contribution plan**: team or agent contribution to a goal, with explicit attribution method and dependencies. A contribution is not automatically additive to the organization target.
- **Plan version**: immutable snapshot of approved target values and metric definitions for a period. Revisions create a new version with author, timestamp and reason; historical versions remain queryable.
- **Actual observation**: read-only value from an existing canonical repository, tagged with metric-definition version, period semantics, attribution basis, generatedAt/asOf and freshness.
- **Review record**: optional durable management decision only if existing audit events and canonical commands cannot already preserve the needed evidence. Do not introduce it by default.

The existing `key_agent_kpi_plans` is the current agent-month plan implementation. It must not be silently repurposed as an organization/team objective hierarchy. A future hierarchy may require an additive schema, but only after an owner-approved data model and migration plan; no schema change is authorized by this WP.

### 68.4 Metric dictionary and attribution contracts

Every measurable goal must declare:

- metric key and immutable definition version;
- numerator, denominator and inclusion/exclusion rules where applicable;
- event timestamp vs cohort timestamp;
- owner attribution basis;
- unit/currency and rounding;
- direction (higher/lower/band);
- aggregation rule (sum, count, ratio, average, median, distinct count);
- target period, timezone and calendar basis;
- source repository and source-of-truth record;
- freshness and missing-data behavior.

Required distinctions:

| Metric | Canonical basis | Must not be confused with |
|---|---|---|
| Leads received | `received_at` period | Leads currently assigned |
| Leads assigned | Assignment history/current owner, explicitly selected | Leads received |
| First response | First qualifying outbound interaction after receipt | Any activity, inbound reply or actual successful contact |
| First-response time | Elapsed receipt-to-first-outbound interval | Working-hours SLA |
| Meetings logged | Outbound interaction with meeting channel | Scheduled calendar event, held showing or completed feedback |
| Showings held | Calendar event + recorded held attendance | Meetings logged |
| Bookings | Deal `booked_at`, immutable booking-agent snapshot | Leads with at least one booking |
| Signed contracts | First contract-signed milestone using signed business timestamp | Booking or operational completion |
| Completed deals | Canonical terminal completed milestone | Signed contracts |
| Completed tasks | Task completion timestamp and assignee | Sales outcome or quality of work |
| Commission expected | Expected/confirmed commission basis | Accrued or received cash |
| Bank-reconciled receipts | Reconciled external bank movement | Expected commission or allocation |

No composite score or team total may combine counts, durations, ratios and currency amounts without an explicit mathematical definition and a meaningful denominator.

### 68.5 Planning and review cadence

The recommended operating cadence is:

- **Annual/strategic horizon**: a small number of owner-approved objectives and constraints; not a detailed agent quota calendar.
- **Quarterly review**: adjust strategic priorities and dependencies; preserve closed period history.
- **Monthly planning**: approve organization/team goals, derive agent commitments only where attribution and workload make sense, record baseline and plan version.
- **Weekly review**: inspect leading indicators, data quality, workload distribution and risks; do not rewrite targets merely to make actuals look achieved.
- **Daily operations**: use Today/Needs Attention/Decision Center and canonical tasks, not KPI-plan editing.
- **Period close**: freeze the reporting period, reconcile source data and document any approved correction without overwriting prior observations.

Planning windows must use an explicit organization timezone and calendar policy. The existing KPI implementation uses UTC month boundaries; the UI must label that basis until a separate organization timezone policy is approved. No workday, holiday or business-hours adjustment may be inferred.

### 68.6 Plan governance and change control

The current plan repository provides transactional creation, version increment, idempotency and audit insertion, but the product contract still needs explicit governance:

- Who may propose, approve, revise and close a plan?
- Does a plan become effective immediately or after an approval step?
- Are targets frozen after period start, or may a new version apply prospectively?
- How are mid-period agent onboarding, leave, reassignment and part-time schedules handled?
- Can a metric be excluded from a particular agent's plan, and how is that absence displayed?
- What is the effective-date rule when an agent changes teams or lead ownership?
- How are corrections to source facts handled without rewriting historical plan snapshots?

Until decided, do not invent approval states, plan locks, compensation consequences or retroactive target changes. Preserve existing behavior as an internal capability behind the closed UI/BFF gate.

### 68.7 Variance and forecast boundary

Variance views should compare target and actual using the metric's own direction and period basis. They must show:

- target;
- actual as of timestamp;
- absolute variance;
- attainment percentage only when mathematically meaningful;
- remaining period and required run rate only when the metric is additive and the period calendar is known;
- data completeness/freshness;
- attribution and denominator.

A linear calendar-day pace is a descriptive heuristic, not a forecast. A run rate based on early-month performance is not a calibrated prediction. No probability of closing, expected revenue or expected commission should be generated from stage age or activity counts alone.

A future forecast requires historical backtesting, matured cohorts, cancellation treatment, source/agent attribution stability, confidence intervals, drift monitoring and a separate owner-approved model. Until then, label projections as scenarios or simple pace indicators, never "forecast".

### 68.8 Team and agent fairness safeguards

- Do not compare agents on raw totals when lead allocation, tenure, schedule, source mix or portfolio differ.
- Do not infer agent capacity without approved work schedules and workload policy.
- Separate current lead owner from first-response actor, meeting actor, task assignee and immutable booking-agent snapshot.
- Show sample sizes and denominators; suppress or qualify small-sample comparisons.
- Missing plan is "no plan", not zero target or failed performance.
- Missing actual due to source failure is unknown/stale, not zero.
- A zero target must not produce divide-by-zero or a misleading 100% attainment.
- Lower-is-better metrics such as response time must reverse variance direction.
- No leaderboard, punitive ranking, compensation deduction or automated performance verdict is authorized by this section.
- Agent self-service KPI/finance expansion is not implied; finance remains manager-only and agent finance remains deferred.

### 68.9 Information architecture

Manager Planning and Performance area should compose:

1. **Objectives** — strategic outcomes and linked goals.
2. **Plans** — monthly/quarterly versions, owners, targets and approvals if later authorized.
3. **Team contribution** — distribution of commitments and dependencies, not unsupported capacity.
4. **Agent plan vs actual** — metric dictionary, attribution, period and data quality.
5. **Variance review** — explain drivers using canonical lead/deal/task evidence.
6. **History** — plan versions and source corrections, with immutable audit evidence.
7. **Decision handoff** — deep link to Decision Center or canonical record; no direct mutation outside existing command contracts.

Agent view, if separately approved, should expose only the agent's own permitted plan and source-scoped performance, not team-wide or other-agent results. No such permission or route is approved here.

### 68.10 Implementation backlog

| Priority | Work item | Exit condition |
|---|---|---|
| P0 | PLAN-01 Keep KPI plan write UI gated | No BFF bypass or direct Event Core client path |
| P0 | PLAN-02 Add dedicated named-action authorization before any future activation | Owner-approved action, manager scope, audit and mutation protection |
| P0 | PLAN-03 Canonical BFF POST parity | Exact route/method/body allowlist plus negative tests |
| P1 | PLAN-04 Publish metric dictionary and attribution labels | UI and API share versioned definitions |
| P1 | PLAN-05 Correct first-response cohort/event-period presentation | Separate receipt cohort from first-response event period |
| P1 | PLAN-06 Include agents without plans as explicit no-plan rows | No silent omission or zero substitution |
| P1 | PLAN-07 Add plan history/version comparison | Preserve old versions and reason for revision |
| P1 | PLAN-08 Add plan effective-date/governance policy | Owner decisions on approval, freeze and prospective changes |
| P1 | PLAN-09 Align UTC period boundaries with approved organization timezone | Explicit timezone and period labels |
| P1 | PLAN-10 Connect goals to existing Decision Center evidence | No second task/exception lifecycle |
| P2 | PLAN-11 Organization/team objective hierarchy | Owner-approved schema and migration design |
| P2 | PLAN-12 Capacity-aware planning | Work schedules and workload policy supplied and accepted |
| P2 | PLAN-13 Forecasting | Backtested model, calibrated uncertainty and separate approval |

### 68.11 Open owner decisions

1. What are the organization's strategic objectives and their review horizon?
2. Which metrics are mandatory for every agent, and which are role/portfolio-specific?
3. Who proposes and who approves monthly agent targets?
4. Are plan revisions allowed after period start, and do they apply prospectively only?
5. Which organization timezone and working calendar govern reporting and SLA-like indicators?
6. Should team goals be manually entered or derived from approved agent plans?
7. Which fairness adjustments are acceptable for tenure, lead allocation and schedule?
8. Is an agent-facing personal plan view in first release, or manager-only?
9. Should durable review records be added, or are existing audit events sufficient?

These decisions remain OPEN. Existing agent KPI manager-only behavior is not a product approval for a wider goals module.

### 68.12 Acceptance scenarios

1. Every goal has a stable identity and explicit owner.
2. Every metric has a versioned definition.
3. Every target declares unit, period and aggregation.
4. Event-period and cohort-period measures are distinguishable.
5. Every actual identifies its canonical source.
6. Every actual identifies its attribution basis.
7. Missing plan is shown as no plan, not zero.
8. Agents without plans are not silently omitted from team review.
9. Missing source data is not rendered as zero.
10. Stale/failed/unauthorized source states remain distinct.
11. Zero target does not create divide-by-zero or false attainment.
12. Lower-is-better metrics reverse achievement direction.
13. First response is not represented as proof of successful contact.
14. First-response event-period count is not mislabeled as same-month lead cohort conversion.
15. Meeting logged is not represented as held showing.
16. Booking is not represented as signed contract.
17. Signed contract is not represented as completed deal.
18. Expected commission is not represented as cash received.
19. Current lead owner is not substituted for immutable booking-agent attribution.
20. Task assignee is not substituted for sales outcome attribution.
21. Team totals reconcile to the selected scope and period.
22. Ratios show their numerator and denominator.
23. Small samples are qualified and not ranked as reliable performance.
24. No unsupported agent capacity is inferred.
25. Plan versions are immutable and revisions auditable.
26. Repeating identical plan create request is idempotent.
27. Reusing an idempotency key with changed payload conflicts.
28. Unauthorized roles cannot list or create manager KPI plans.
29. KPI plan POST remains inaccessible through BFF until exact route and named-action gates pass.
30. UI gate remains closed until canonical E2E acceptance.
31. Period boundaries display the actual timezone basis.
32. Calendar-day pace is labelled heuristic, not forecast.
33. Forecast is not shown without calibrated/backtested model.
34. Plan revision does not rewrite historical actuals.
35. Decision Center deep links to canonical evidence and does not create duplicate tasks.
36. KPI metrics do not become automatic compensation decisions.
37. No agent finance workspace or permission is introduced.
38. No source command is replayed after read-back failure.
39. No organization/team goal schema is added without owner approval.
40. All acceptance scenarios are evidenced against canonical Event Core, not Local Demo.

### 68.13 Readiness verdict

A manager-only monthly agent KPI plan and performance slice already exists. It is a useful first building block, but it is not yet a complete organization goal hierarchy or governed planning system. Its current metric attribution and period semantics are heterogeneous and must be made visible before targets are used for consequential performance decisions.

The KPI plan write path is not end-to-end available: the UI remains gated, Local Admin BFF allowlist exposes GET only, and the inspected Event Core POST route does not demonstrate a dedicated named-action check. Do not remove the gate or activate plan writes under this documentation.

First release should retain existing read-only manager KPI visibility and focus on metric definitions, attribution, period semantics and trustworthy variance. Organization/team objective hierarchy, plan approval, capacity-aware quotas, agent self-service and calibrated forecasting remain future-phase work pending owner decisions.

Documentation-only. No production source, schema, migration, route allowlist, permission policy, UI, plan, target, workflow, test, CI, runtime, browser, database or deployment was changed or executed. Acceptance scenarios are NOT RUN. Agent finance remains DEFERRED. Gate B remains closed. `INTERNAL_ONLY / NOT_RELEASE_READY` remains. `main` is untouched.


## 69. WP-09J — Marketing Acquisition, Campaign Attribution and Financial Outcome Contract

### 69.1 Purpose and boundary

KEY OS marketing management must connect campaign identity, observed lead acquisition, reviewed attribution, recorded marketing spend, deal outcomes and reconciled financial evidence. It must not equate UTM presence with validated attribution, lead volume with commercial quality, recorded spend with paid cash, commission receipts with profit, or a derived ratio with approved ROMI.

The first-release target is a manager-only read and reconciliation workspace over existing marketing campaign, UTM mapping, spend, sales analytics and finance repositories. It is not an ad-platform connector, bidding optimizer, budget approval engine, multi-touch attribution model, accounting ledger or autonomous budget allocator.

### 69.2 Static source findings

Static source inspection confirms the following existing components:

- `crm-marketing-campaign-repository.mjs`: manager-only campaign directory, external campaign identifiers, observed UTM tuples, reviewed UTM mappings and mapping creation.
- `crm-marketing-spend-repository.mjs`: manager-only marketing spend entry creation/listing and allocation of a spend entry to an existing finance expense, with idempotency and audit.
- `crm-marketing-analytics-repository.mjs`: manager-only period report joining lead cohorts, reviewed UTM mappings, deals, recorded marketing spend, finance expense allocations, reconciled expense payments, direct deal costs and reconciled commission receipts.
- `crm-sales-analytics-repository.mjs`: canonical sales cohort/deal outcomes used as a separate outcome source.
- `crm-widget-aggregation-repository.mjs`: composes sales and marketing reports for the dashboard; it does not create an independent attribution or finance ledger.
- `finance-read-model.mjs`: manager finance read model; actual bank movement and reconciliation remain finance-owned.
- `crm-http.mjs`: Event Core marketing analytics GET and marketing command routes exist.
- `first-slice-crm-runtime.mjs`: wires campaign, spend, analytics and widget repositories into the authenticated CRM runtime.

Static source hashes on `feature/key-os-phase2-won-milestone-ui`:

| Source | Blob SHA |
|---|---|
| `apps/event-core/server/src/crm-marketing-campaign-repository.mjs` | `59d139ea67c0c7ba0a4b93a651de2ae7d3d6f0f2` |
| `apps/event-core/server/src/crm-marketing-spend-repository.mjs` | `8f55a35d154d7b65fe8ffff9bcfc2ab9aa427fc4` |
| `apps/event-core/server/src/crm-marketing-analytics-repository.mjs` | `a353f787396c40d4932c3c456ec46a7d26d9d562` |
| `apps/event-core/server/src/crm-sales-analytics-repository.mjs` | `659397ecb40fb9f8252bbe8e5b014e32fa3744ca` |
| `apps/event-core/server/src/crm-widget-aggregation-repository.mjs` | `a04f7c992fe686c23f1b5b8272cf1e434dd59340` |
| `apps/event-core/server/src/finance-read-model.mjs` | `307785670871ec801ba99c0540650fb21f559b9f` |
| `apps/event-core/server/src/crm-http.mjs` | `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5` |
| `apps/event-core/server/src/first-slice-crm-runtime.mjs` | `d341aae32f14364ceeb9a5ce78131afd53f73e44` |
| `apps/local-admin/src/event-core-auth-proxy.mjs` | `d8a19833357420f085edf40e91feb2096f6c2bf1` |

### 69.3 Campaign identity and attribution contract

The current campaign model has canonical campaign records, optional external provider/account/campaign identifiers and explicit UTM mapping records. Attribution is based on an exact reviewed tuple:

`utm_source + utm_medium + utm_campaign`

The mapping has an `effective_from` date; a lead is mapped only when its `received_at` is on or after that date. Mapping creation is manager-only, checks campaign existence, prevents duplicate tuple mappings and is idempotent/audited.

The report also exposes raw observed UTM campaign rows. Those are observations, not proof of reviewed campaign attribution. The legacy `utm_attributed_leads` field currently counts leads with any observed UTM component and is explicitly a compatibility alias, not a count of fully reviewed canonical attribution. UI labels must not call this validated attribution.

The current model is deterministic last-known lead metadata at intake, not multi-touch attribution. It does not prove which ad impression or click caused a conversion, nor whether a campaign received assisted influence. Missing/partial UTM remains unattributed or observed-only; do not fuzzy-match campaign names, infer from source/channel text, or overwrite original intake metadata.

Mapping changes are time-effective and audited. They must not silently rewrite campaign history before the effective date. If mapping corrections are needed, preserve the old mapping/audit evidence and require an explicit correction policy rather than deleting historical meaning.

### 69.4 Cohort, funnel and outcome semantics

Marketing report groups leads by `received_at` within the selected UTC date range and then evaluates linked deal outcomes through the report period boundary. It reports source/channel and UTM campaign metrics including leads, leads with bookings, bookings, leads with completed deals, completed deals, cancellations, lead-to-booking conversion, lead-to-completed-deal conversion and booking-to-completion conversion.

A lead may have multiple bookings/deals. Therefore:
- leads with booking is a distinct-lead count;
- bookings is a deal count;
- leads with completed deal is a distinct-lead count;
- completed deals is a deal count;
- cancellation count is a deal/booking outcome, not a count of unique leads unless explicitly labelled as such.

This is a lead-received cohort with outcomes observed through the report end, not a pure event-date report. A newly acquired cohort may be immature. Show cohort period, as-of boundary, sample sizes and maturation caveat. Do not compare recent and mature cohorts without qualification.

The current exact UTM mapping aggregates a campaign's lead cohort, then joins all deals for those leads booked before the report boundary. This preserves multi-deal leads but means the campaign result inherits the cohort's full downstream deal outcomes. It is not click-level or spend-touch-level causal attribution.

### 69.5 Spend, expense and cash evidence

Three distinct layers must remain visible:

1. **Recorded marketing spend entry** — manager-entered campaign/source/channel/date/amount/currency record.
2. **Finance expense allocation** — explicit link from spend entry to an existing finance expense, with allocated amount and currency.
3. **Reconciled cash payment** — existing finance movement linked to the expense and reconciled against external bank evidence.

The spend repository records positive amounts and currency, allows optional campaign association and writes an audit event. Allocations are idempotent and linked to an existing expense; they do not themselves prove the expense was paid.

Analytics exposes spend coverage states such as no spend entries, spend without expense allocation, partial allocation and linked spend. Unassigned campaign spend and unallocated portions must remain visible rather than being distributed by guesswork.

Campaign analytics separately returns recorded spend, allocated-to-expense amounts, unallocated spend, accrued allocated marketing cost, reconciled allocated marketing cash cost and unreconciled allocated payment amount. Cash allocation is calculated pro rata from explicit spend-to-expense allocations. It is an allocation convention, not a direct bank transaction tagged by advertising campaign.

Currency remains partitioned. Never sum RUB and other currencies into a single campaign total without a dated, sourced FX policy. An unreconciled payment remains pending evidence, not paid cash.

### 69.6 Revenue, commission and ROMI boundary

The current marketing analytics joins campaign-associated deals to:
- reconciled commission receipt movements;
- accrued direct deal costs;
- derived agent commission share where a matching allocation exists;
- campaign-allocated reconciled marketing cash cost;
- receipt/allocation completeness indicators.

The report explicitly returns ROMI as `not_calculated`, contribution margin as `not_calculated`, and budget as unavailable because there is no campaign budget register. This is the correct current boundary and must not be bypassed with a simplistic formula such as (commission receipts - ad spend) / ad spend.

Before a defensible campaign contribution margin/ROMI can be approved, the owner must define:
- revenue basis (commission expected, confirmed, accrued, received or reconciled cash);
- treatment of cancellations, refunds, reversals and chargebacks;
- direct deal cost policy and completeness;
- agent commission share basis (contractual allocation vs cash payout vs accrued liability);
- shared/overhead expense allocation policy;
- marketing spend period vs lead cohort vs deal outcome window;
- currency conversion and FX date/source;
- treatment of partial receipts, multiple deals per lead and cross-period cash;
- denominator (recorded spend, accrued expense or reconciled cash cost);
- minimum sample size and cohort maturity.

Until then, present financial components separately and label ROMI unavailable/not calculated. Reconciled commission receipts are cash evidence, not necessarily revenue recognized under the agency's accounting policy. Derived agent share is not proof of actual payout.

### 69.7 Budget and campaign governance

Campaign records and spend entries exist, but the inspected analytics explicitly reports `not_available_no_campaign_budget_register` and a null campaign budget. Therefore no approved budget-vs-actual, remaining budget, overspend alert or pacing-to-budget calculation is currently established.

A future budget register would need a separate owner-approved contract for:
- campaign and account scope;
- currency;
- period and effective dates;
- planned vs approved vs committed vs recorded spend;
- approval authority and revision history;
- shared spend allocation;
- budget carry-forward and close;
- stop/continue/reallocate decisions.

Do not overload campaign metadata or finance expenses to simulate an approved budget. Do not automatically pause campaigns or move budgets based on observed CPL or conversion.

### 69.8 API and integration readiness

Event Core has manager-only marketing campaign/spend repository methods and a GET `/api/crm/analytics/marketing?from=&to=` route. The analytics repository validates manager role and date range (maximum 365 days). Marketing write paths are present in Event Core and use manager checks, transactional persistence and audit/idempotency where implemented.

The inspected Local Admin Event Core BFF allowlist does not expose the marketing analytics, campaign or spend route family. Thus Event Core route presence and runtime wiring do not establish canonical Local Admin end-to-end availability. Do not call these paths production-ready or bypass the BFF.

No ad-platform provider connector or ingestion contract was verified. External campaign identifiers are reference metadata, not evidence that Google, Meta, VK, Avito or another provider is connected or syncing. Provider choice and official API contracts remain owner input. No vendor adapter should be built from assumed endpoints or fields.

### 69.9 Target Marketing workspace

Manager-only first-release Marketing workspace should compose existing canonical sources:

1. **Overview** — lead cohort, booking and completed-deal outcomes, UTM coverage and source freshness.
2. **Sources and channels** — source/channel results with distinct lead and deal counts and explicit denominators.
3. **Campaigns** — canonical campaign identity, exact reviewed UTM mapping, external reference metadata and observed-only tuples.
4. **Spend register** — recorded entries, campaign association, currency and period.
5. **Expense allocation** — allocated/unallocated spend and linked finance expense state.
6. **Cash reconciliation** — reconciled vs unreconciled expense payments and commission receipts, shown separately.
7. **Campaign outcome** — bookings, completed deals, cancellations and cohort maturity.
8. **Data quality** — missing/partial UTM, unmapped tuples, no spend entries, unassigned spend, unallocated expenses, missing agent allocations and incomplete receipt coverage.
9. **Decision handoff** — link to campaign/source/deal/finance canonical records; no automatic budget mutation.

Every panel must expose period, timezone basis, generatedAt/asOf, currency, denominator and freshness. A failed source is not zero. Marketing spend and finance data are manager-only; no agent self-service finance or campaign profitability access is implied.

### 69.10 Implementation backlog

| Priority | Work item | Exit condition |
|---|---|---|
| P0 | MKT-01 Canonical BFF route parity for approved marketing reads/writes | Exact path/method/query/body allowlist; no direct Event Core bypass |
| P0 | MKT-02 Confirm named-action authorization and mutation protection for every marketing write | Manager-only server reauthorization, strict payload, idempotency and audit |
| P1 | MKT-03 Separate observed UTM coverage from reviewed canonical attribution in API/UI labels | Legacy alias never labelled validated attribution |
| P1 | MKT-04 Show lead cohort and deal outcome windows explicitly | Cohort maturity and multi-deal semantics visible |
| P1 | MKT-05 Add spend/expense allocation completeness and unassigned spend indicators | No silent allocation or false completeness |
| P1 | MKT-06 Add data-health and per-currency period labels to every marketing panel | Failed/stale/partial/unknown distinct from zero |
| P1 | MKT-07 Audit mapping corrections and effective-date overlap policy | Immutable history and deterministic mapping |
| P1 | MKT-08 Define campaign budget register | Owner-approved schema, approval and revision policy before implementation |
| P1 | MKT-09 Define contribution-margin and ROMI accounting policy | Revenue/cost/currency/cohort rules approved before calculation |
| P2 | MKT-10 Select provider and official campaign ingestion contract | Provider, account identity, credentials and API contract supplied |
| P2 | MKT-11 Provider ingestion, reconciliation and backfill | Durable receipts, deduplication, source provenance and failure handling |
| P2 | MKT-12 Multi-touch attribution only if business need and evidence justify it | Separate methodology, validation and owner approval |
| P2 | MKT-13 Budget pacing and campaign optimization | Approved budget plus human review and separate automation gate |

### 69.11 Open owner decisions

1. Which acquisition channels are in scope for the first release: manual/organic, Avito, referral, paid search, social, partner or others?
2. Which campaign provider(s), if any, should be integrated first, and who supplies the official API contract?
3. Is the current exact UTM tuple mapping sufficient for initial reporting, or is another attribution policy required?
4. Who may create campaigns, map UTM tuples, record spend and allocate spend to finance expenses?
5. Should a campaign budget be monthly, lifetime, account-level or campaign-period based?
6. Which currency and organization timezone govern campaign planning and reporting?
7. Which accounting basis should eventually define contribution margin and ROMI?
8. Should first release show only manager-entered spend and CRM outcomes, with no external ad-platform synchronization?
9. What minimum cohort maturity/sample size is required before campaign comparisons drive budget decisions?

These decisions remain OPEN. No vendor, budget policy, attribution model, profitability formula or automatic optimization is assumed approved.

### 69.12 Acceptance scenarios

1. Marketing analytics is accessible only to an authorized manager.
2. Every report has explicit from/to period and UTC basis unless another timezone is approved.
3. Date range beyond repository limit is rejected.
4. Raw observed UTM is not labelled reviewed attribution.
5. Partial UTM tuple is not treated as canonical campaign mapping.
6. Exact tuple mapping is time-effective.
7. Duplicate tuple mapping is rejected.
8. Repeated mapping command is idempotent.
9. Changed payload under same idempotency key conflicts.
10. Mapping history is audited.
11. Lead received before mapping effective date is not attributed by that mapping.
12. Missing UTM remains unattributed/observed-only.
13. No fuzzy source/campaign-name matching occurs.
14. Report identifies lead-received cohort and outcome as-of boundary.
15. Cohort maturity is visible.
16. Leads with booking and bookings are separate counts.
17. Leads with completed deal and completed deals are separate counts.
18. One lead with multiple deals does not collapse deal count.
19. Cancellations are not hidden in a net conversion.
20. Recorded marketing spend is distinct from allocated expense.
21. Allocated expense is distinct from reconciled payment.
22. Unreconciled payment is not called paid.
23. Unassigned spend is visible.
24. Unallocated spend is visible.
25. Campaign and finance amounts are not combined across currencies.
26. Campaign budget is shown unavailable until a budget register exists.
27. ROMI and contribution margin remain not calculated until policy and cost coverage are approved.
28. Reconciled commission receipt is not labelled accounting revenue without policy.
29. Derived agent share is not labelled actual agent payout.
30. Direct deal cost completeness is disclosed.
31. Missing finance data is not zero.
32. Failed analytics source is not empty success.
33. Marketing routes are inaccessible through BFF until exact allowlist is approved.
34. No provider connection is inferred from external campaign identifiers.
35. No ad-platform API calls or ingestion occur without selected provider contract.
36. Marketing write is manager-only and mutation-protected.
37. Every write has strict body validation, idempotency where applicable and audit.
38. No campaign is automatically paused or budget reallocated.
39. Agent finance remains deferred and inaccessible from agent UI.
40. All first-release reporting is evidence-based and does not claim causal attribution.

### 69.13 Readiness verdict

KEY OS already has a substantial manager-only marketing analytics and spend/finance evidence foundation. This is materially more advanced than a simple UTM report: it connects reviewed campaign mappings, lead cohorts, deals, expense allocations, reconciled payments and commission receipts.

However, three major limits remain: no campaign budget register, no approved contribution-margin/ROMI policy, and no verified end-to-end Local Admin BFF route parity for the marketing route family. Provider ingestion is also unselected/unverified.

First release should expose the existing manager-only reporting and evidence reconciliation only after canonical BFF and action authorization gates are satisfied. It must clearly distinguish observed UTM, reviewed attribution, recorded spend, allocated expense, reconciled cash and deal outcomes. ROMI remains not calculated; budget pacing and autonomous optimization remain deferred.

Documentation-only. No production source, schema, migration, route allowlist, permission policy, UI, campaign, UTM mapping, spend entry, expense allocation, provider connection, workflow, test, CI, runtime, browser, database or deployment was changed or executed. Acceptance scenarios are NOT RUN. Agent finance remains DEFERRED. Gate B remains closed. `INTERNAL_ONLY / NOT_RELEASE_READY` remains. `main` is untouched.


## 70. WP-09K — Real Estate Catalog, Developer Data Provenance and Inventory Boundary

### 70.1 Purpose and owner boundary

The KEY OS real-estate catalog is an agency-owned reference and sales workspace for developers, residential projects and concrete properties/lots. It is not the developer's inventory system, reservation service, pricing authority or legal source of truth.

The developer or its explicitly authorized system owns:
- actual unit availability and reservation state;
- inventory holds, release and reservation confirmation;
- authoritative price/discount/offer terms;
- construction phase/queue and delivery information;
- legal and contractual confirmation.

KEY OS may store the latest information received or manually checked by agency staff, preserve its provenance and timestamp, help agents compare and present alternatives, and record a manager's report that a developer-confirmed booking occurred. It must never reserve, hold, release, sell, mark available, or otherwise mutate developer inventory.

Owner-approved booking boundary remains:
- booking is recorded only after the manager confirms that the developer has confirmed the booking;
- a developer confirmation URL, document, attachment or evidence ID is NOT mandatory for first release;
- the manager's booking command creates an agency CRM deal and immutable booking-agent snapshot;
- the command does not mutate property/project status, inventory history or reservation state;
- missing external evidence is not silently represented as a verified attachment.

### 70.2 Static source findings

Static inspection on `feature/key-os-phase2-won-milestone-ui` confirms:

- `real-estate-catalog-repository.mjs` implements a canonical catalogue for `developers`, `projects` and `properties`.
- Migration `023_real_estate_catalog.sql` defines `key_developers`, `key_projects`, `key_properties` and `key_property_history`.
- `first-slice-crm-runtime.mjs` constructs and injects the catalog repository into Event Core CRM HTTP handling.
- `crm-http.mjs` exposes catalog GET, POST and PATCH routes.
- Local Admin `app.js` contains a catalog workspace, paginated list, search/status/project filters, manager create/edit forms and property pickers.
- Local Admin Event Core BFF currently allowlists only the catalog collection GET route. It does not allowlist catalog POST or item PATCH routes. The UI submits both write methods, so these controls do not have canonical BFF route parity.
- Event Core catalog POST/PATCH handlers check manager role and mutation-request protection, but the inspected route does not call the dedicated named-action authorizer used by other sensitive commands.
- The canonical deal repository resolves a selected property to canonical identity only. It explicitly does not lock the property, inspect cached availability, reserve it, or change property/project status/history.
- Buyer Matching v2 currently filters suggestion candidates by local `property.status='available'`, active/completed project and active developer; shortlist creation and the transition to interested also check the local property status. These checks are against the KEY OS catalog snapshot, not a live developer inventory API.
- No external developer inventory/pricing connector or provider contract was verified in this source trace.

Static source hashes:

| Source | Blob SHA |
|---|---|
| `apps/event-core/server/src/real-estate-catalog-repository.mjs` | `c376490ead77a2efac9e43942d55dbd8eaca36f4` |
| `apps/event-core/server/sql/023_real_estate_catalog.sql` | `c8bc1d05405551c4db363b288b3b38f2c074a85d` |
| `apps/event-core/server/src/buyer-matching-repository.mjs` | `0df9f6e01b89e136d6aaec6e7d6aa10a57fb16fa` |
| `apps/event-core/server/src/deal-repository.mjs` | `d5564a027db833086b23c24aaef202e6e0348b0c` |
| `apps/event-core/server/src/crm-http.mjs` | `ed3f2ce6ee4513592784314d8d68edfa4a9b7db5` |
| `apps/event-core/server/src/first-slice-crm-runtime.mjs` | `d341aae32f14364ceeb9a5ce78131afd53f73e44` |
| `apps/local-admin/src/event-core-auth-proxy.mjs` | `d8a19833357420f085edf40e91feb2096f6c2bf1` |
| `apps/local-admin/public/app.js` | `7e3dcb801a00ac942bbe7c1528db919f8aa771db` |

### 70.3 Current canonical hierarchy and gaps

Current normalized hierarchy:

`Developer → Project / Residential Complex → Property / Lot`

The property record stores building and section as text fields and unit number as a required identifier. There are no separate canonical entities for:
- project phase/queue;
- building;
- section;
- floor plan/plan variant;
- offer/price list;
- developer inventory snapshot.

This is adequate for a simple agency catalog but does not yet model all developer inventory structures. Do not introduce generic EAV fields or a duplicate hierarchy to solve this. Add normalized entities only if a selected developer data contract or a real sales workflow requires them.

Catalog fields currently include developer contact/reference data; project name/city/address/website/status; property unit/building/section/rooms/area/floor/floors/price/currency/finishing/layout/status/description. There are no explicit source provider, external source ID, source record version, source observed timestamp, agency verified timestamp, verification actor, validity interval or source confidence fields in the inspected catalog projection.

### 70.4 Price and status history

The catalog stores current price and status on `key_properties`. Migration 023 creates `key_property_history` with before/after JSON, actor, event type and occurrence timestamp. Repository create/update writes history for creation, price changes, status changes and detail changes in the same transaction as the catalog mutation.

Important limitations:
- The inspected repository exposes no method to list property history.
- The catalog HTTP handler exposes no history endpoint.
- The Local Admin catalog detail panel renders current fields but no price/status timeline.
- A history row proves that a KEY OS user changed the local catalog value; it does not prove that the developer changed its official price or availability.
- `updated_at` is a local row update timestamp, not a developer source timestamp or verification timestamp.
- The current model does not distinguish an official developer price, a public advertised price, a manager-entered estimate, a discount, a mortgage subsidy or a personalized offer.

The target should preserve separate facts:
1. `observed_price`: value received from a named source, with currency and observed time.
2. `verified_price`: value manually checked against an identified developer contact/system, with checker and verification time.
3. `offer_terms`: discount/subsidy/validity/eligibility conditions, separately dated and sourced.
4. `agency_display_price`: optional display projection derived from an explicitly selected current fact, never an unlabelled overwrite.

For first release, do not add a pricing engine or assume multiple price layers are approved. At minimum, the UI must label locally maintained values as agency catalog data and show the last local update; it must not claim live or developer-verified pricing when no provenance exists.

### 70.5 Availability is information, not reservation authority

Current local status vocabulary is `available`, `reserved`, `sold`, `off_market`. It is stored as a mutable local property field. Buyer Matching uses `available` as a candidate filter, and shortlist actions use the same local value. That creates a freshness hazard: a stale local `available` value can cause an unavailable developer unit to appear as a suggestion, while a stale `reserved` value can hide an actually available unit.

Required semantics:
- `available` in KEY OS means "latest known local catalog status is available", not "developer guarantees availability now".
- A candidate match is a preference/criteria match, not a verified inventory result.
- Before a showing, booking discussion or offer submission, the responsible agent must recheck the developer's latest information using the agency's accepted process.
- Unknown, missing, stale or conflicting availability must be shown as unknown/needs recheck, never coerced to available.
- A showing does not reserve the property and does not prove availability.
- A developer-confirmed booking is recorded by the manager only after external confirmation; no KEY OS inventory mutation follows.
- A subsequent developer status change is reflected as new source information, not as a KEY OS reservation side effect.

The owner decision that KEY OS does not reserve or change inventory supersedes any older roadmap language about property row locks, availability guards, reservation status changes or booking race tests as product requirements. Do not restore those behaviors.

### 70.6 Catalog access and API readiness

Current repository behavior:
- Active managers and agents can list/read developers, projects and properties.
- Create/update is manager-only in repository and Event Core route.
- List page uses a single read-only `REPEATABLE READ` transaction for items and count.
- Property list joins project name; developer details are not fully joined into every property row.
- Event Core supports collection GET, collection POST and item PATCH with mutation-request verification.
- BFF allowlist currently includes only collection GET for catalog. It lacks collection POST and UUID-constrained item PATCH.
- The UI displays manager forms and submits POST/PATCH, but canonical BFF cannot forward these requests under the current allowlist.
- The Event Core catalog write routes do not show operation-specific named-action authorization. Manager role plus CSRF/mutation-request verification is not a substitute for an explicit `catalog.developer.create/update`, `catalog.project.create/update` and `catalog.property.create/update` policy.
- No catalog property detail GET or history GET route is present in the inspected route family.

This is a P0 route/policy parity gap. Keep catalog writes unavailable until exact BFF allowlist, named-action checks, strict payload validation, audit and negative authorization tests are accepted. Do not add a generic catalog PATCH route or rely only on UI role checks.

### 70.7 Buyer Matching and sales workflow integration

Buyer Matching v2 is a separate lead-scoped read/write model over canonical properties:
- agent access is constrained to the currently assigned lead; manager access is manager scope;
- matching suggestions rank candidates by required/preferred criteria, data confidence, price, update timestamp and stable ID;
- suggestions currently exclude local properties whose status is not `available`;
- shortlist rows retain canonical property IDs and current property status;
- a property that later becomes unavailable remains in the shortlist as historical context and should display a non-destructive warning;
- marking an item presented requires a completed held showing containing that property;
- a showing must contain at least one concrete property; project-only visit targets are not part of the approved product scope;
- feedback is recorded per property after a completed held showing and is distinct from booking;
- shortlist matching, showing feedback and booking are different business facts.

The target catalog flow is:

`Catalog search → Buyer criteria → Candidate comparison → Shortlist → Showing → Per-property feedback → Developer availability recheck → Manager records developer-confirmed booking → Deal lifecycle`

No step may silently convert a suggestion, shortlist status, showing attendance or property feedback into a developer reservation.

### 70.8 Target catalog workspace and data contract

The manager/agent catalog workspace should compose:

1. **Developer directory** — legal/business identity, contacts, official website and active/inactive state.
2. **Project directory** — developer relationship, city/address, project status and source provenance.
3. **Property inventory reference** — concrete lot identity, building/section/unit, dimensions, layout, current known price and local status.
4. **Price and offer history** — dated values, source, currency, effective period and verification status.
5. **Availability review** — latest known status, source/checked time, checker, freshness and explicit recheck warning.
6. **Buyer Matching** — criterion match, unknown/unsupported criteria, data confidence, shortlist and feedback.
7. **Booking handoff** — manager confirmation that developer has confirmed; creates agency deal only and does not change inventory.
8. **Data quality queue** — stale records, missing provenance, duplicate external identifiers, invalid relationships, missing price/currency, conflicting availability and unreviewed changes.

Every externally sourced fact should carry:
- `sourceType` (manual, developer portal, official feed/API, approved partner feed);
- `sourceRecordId` when supplied;
- `observedAt` and optional source update/version;
- `verifiedAt`, `verifiedBy` and verification method when manually confirmed;
- effective-from/effective-to where the source provides it;
- currency and price type for monetary facts;
- raw-source receipt reference only when a real integration supplies one.

A manual check must not be presented as automated sync. A source timestamp must not be substituted with local `updated_at`.

### 70.9 External provider integration boundary

No developer/provider is selected in this WP. No API, portal scraping, feed format, credentials, rate limit, webhook signature or legal data-use permission is assumed.

Before building an adapter, obtain:
- selected developer and authoritative system/contact;
- official API/feed/export specification;
- access and data-use authorization;
- stable external identifiers and entity mapping;
- update cadence and deletion/withdrawal semantics;
- price/availability effective-time semantics;
- authentication/signature and credential rotation contract;
- rate limits, retries, pagination, backfill and outage behavior;
- source precedence when manual and automated values conflict.

Provider-neutral infrastructure may later receive a normalized observation and retain its provenance. Do not build speculative Yandex/Avito/CRM-style adapters for developer inventory. Do not scrape private portals or store credentials in repository content.

### 70.10 Implementation backlog

| Priority | Work item | Exit condition |
|---|---|---|
| P0 | CAT-01 Restore exact BFF parity for catalog reads/writes | UUID-constrained PATCH and collection POST; exact query/method allowlist |
| P0 | CAT-02 Add named-action authorization for every catalog mutation | Manager action registry, strict payload, audit and negative tests |
| P0 | CAT-03 Remove any UI implication that local availability is live/guaranteed | Explicit local-known status and recheck warning |
| P1 | CAT-04 Add property history read projection and timeline | Price/status/detail history with actor and time, clearly marked agency-recorded |
| P1 | CAT-05 Add source provenance and verification freshness contract | Source type, observedAt, verifiedAt/by, freshness state |
| P1 | CAT-06 Add non-destructive stale/unknown availability presentation | Matching and shortlist preserve records but warn/recheck |
| P1 | CAT-07 Clarify price types and offer validity | No mixing official list price, promotional price and estimate |
| P1 | CAT-08 Add duplicate/external identity and catalog data-quality review | Deterministic identity resolution; no fuzzy destructive merge |
| P2 | CAT-09 Normalize phase/building/section hierarchy only if selected provider requires it | Domain model justified by actual feed and sales workflows |
| P2 | CAT-10 Select developer source and official integration contract | Owner-approved provider, legal/access and API specification |
| P2 | CAT-11 Provider ingestion and reconciliation | Durable observations, deduplication, source provenance and outage states |
| P2 | CAT-12 Multi-provider conflict/precedence policy | Deterministic authoritative source and manual override history |

### 70.11 Open owner decisions

1. Which developer(s) should be treated as the first authoritative data source?
2. Will the first release use only manual catalog entry and manual availability checks, with no external sync?
3. Who may verify price and availability, and how long is a manual check considered fresh?
4. Which price should the agent show by default: public list, promotional, mortgage-program or a verified personalized offer?
5. Should price/availability changes require manager review before appearing in the agent workspace?
6. Which developer project structures require a separate phase/queue/building entity rather than text attributes?
7. What is the approved external confirmation process for booking, while retaining the decision that no link/document is mandatory in KEY OS?
8. What should happen to a shortlist item after the developer marks a property sold/reserved: warning only, explicit agent decision or archived display?
9. Which provider's official API/feed and data-use terms can be supplied for a future integration?

These decisions remain OPEN except the already approved no-reservation/no-inventory-mutation boundary and no mandatory booking evidence attachment/link.

### 70.12 Acceptance scenarios

1. Developer, project and property have stable canonical IDs.
2. Property belongs to exactly one canonical project.
3. Project belongs to exactly one canonical developer.
4. Building/section/unit identity does not silently collide within a project.
5. Duplicate unit creation is rejected by canonical uniqueness.
6. Agents/managers can read catalog within the current approved agency scope.
7. Only authorized managers can create/update catalog records.
8. Catalog write routes are not reachable through BFF until exact parity is approved.
9. Every catalog mutation is protected against CSRF/mutation replay.
10. Every catalog mutation has a dedicated named action and audit record.
11. UI role visibility is not treated as server authorization.
12. Catalog list items and total come from one consistent read snapshot.
13. Missing price is unknown, not zero.
14. Currency is explicit and not silently assumed for imported facts.
15. Price history records before/after values and local actor/time.
16. Price history is not described as official developer history without source provenance.
17. Local updated_at is not labelled developer updatedAt or verifiedAt.
18. Manual availability is clearly labelled as locally checked/known.
19. Stale availability is not represented as current guaranteed availability.
20. Unknown/conflicting status is not treated as available.
21. Buyer Matching candidate score is not a guarantee of current inventory.
22. A stale local available status triggers recheck before consequential action.
23. Shortlist item remains visible as historical context after property status changes.
24. Unavailable shortlist items are warned, not silently deleted.
25. Showing requires at least one concrete property target.
26. Showing does not reserve or lock inventory.
27. Showing feedback does not reserve or lock inventory.
28. Booking command resolves canonical property identity only.
29. Booking does not lock, reserve, release or change property/project status/history.
30. Booking is recorded only after manager confirms developer confirmation.
31. No developer confirmation URL/document/attachment/evidence ID is mandatory for booking.
32. Booking agent snapshot remains immutable and separate from recorder identity.
33. Deal lifecycle completion/cancellation does not mutate developer inventory.
34. Provider connection is not inferred from a developer website or external ID.
35. No provider API/feed is called without selected official contract and authorization.
36. Source observations retain source identity and observed timestamp.
37. Manual corrections do not erase prior source observations/history.
38. Conflicting source values are surfaced for review, not silently overwritten.
39. Provider outage/stale feed is not rendered as zero inventory or fresh availability.
40. All acceptance scenarios are evidenced against canonical Event Core, not Local Demo.

### 70.13 Readiness verdict

The canonical developer → project → property catalog and its basic manager CRUD/agent read model exist. The property record contains useful sales attributes and a local price/status history writer. Buyer Matching v2 consumes the canonical catalog and preserves shortlist history. Deal creation resolves property identity without mutating developer inventory.

The catalog is not yet a trustworthy live inventory integration. It has no source/verification freshness contract, no history read timeline, no official price/offer model, and no selected developer provider. The local availability status is used by Buyer Matching as a candidate filter even though it may be stale. In addition, catalog POST/PATCH UI calls are not admitted by the Local Admin BFF allowlist, and Event Core catalog writes lack the dedicated named-action authorization demonstrated by other protected commands.

First release should retain manual catalog maintenance and manual developer rechecks, with honest labels and warnings. Close BFF/action-policy gaps before enabling catalog writes. Do not build an inventory reservation engine, do not make booking depend on an attachment/link, and do not claim live availability or developer-sourced price until an official provider contract and provenance are implemented.

Documentation-only. No production source, schema, migration, route allowlist, permission policy, UI, catalog record, property price/status, provider connection, inventory status, test, CI, runtime, browser, database, migration application or deployment was changed or executed. Acceptance scenarios are NOT RUN. Agent finance remains DEFERRED. Gate B remains closed. `INTERNAL_ONLY / NOT_RELEASE_READY` remains. `main` is untouched.


## 71. WP-09L — Documents, Contracts & Legal Transaction Support Architecture

**Status:** architecture/source audit; documentation-only. No legal workflow, document provider, e-signature provider, mortgage provider or state-registry integration is selected or activated.

### 71.1 Purpose and system boundary

KEY OS needs a reliable operational view of the documents and legal milestones that move a real-estate deal from confirmed booking through preparation, developer handoff, contract signing, registration and completion. This is an agency operating workflow, not a replacement for the legal or transactional systems of the buyer, developer, bank, notary, electronic-signature operator or state registry.

The design reuses the existing canonical deal lifecycle, per-deal document register, attachment repository, attachment audit and existing finance evidence links. It MUST NOT introduce a second deal lifecycle, a second document aggregate, a second attachment store, a generic legal-case engine or a parallel evidence ledger.

The system must distinguish the following facts:

1. A checklist requirement exists.
2. A file was uploaded and passed technical security checks.
3. An employee reviewed the file for agency operational completeness.
4. A file was sent or handed to an external party.
5. An external party actually acknowledged receipt.
6. A contract was signed by the relevant parties.
7. A mortgage was approved by a lender.
8. A transaction was registered by the competent registry.
9. The deal reached the agency's operational completion condition.

These are not interchangeable. An employee-entered status is an agency record of what the employee says happened; it is not external verification unless a separately approved integration supplies an authoritative response.

### 71.2 Static source inventory

Inspected the source branch `feature/key-os-phase2-won-milestone-ui` read-only:

| Area | Existing source | Current capability / boundary |
|---|---|---|
| Deal lifecycle | `deal-lifecycle-repository.mjs`, migration `061_deal_developer_document_handoff.sql` | Append-only milestones: booking, document preparation/request/receipt/handoff, mortgage approval, contract preparation/signing, registration, completion/cancellation. |
| Document register | `deal-document-register-repository.mjs`, migration `066_deal_document_register.sql` | Per-deal requirements, responsible employee, due date, status, optimistic version, append-only event history and file links. |
| Attachment security | `crm-attachment-repository.mjs` and attachment storage/scanner adapters | Private upload/download URL issuance, parent-scope authorization, content/size checks, scanner state, SHA-256, audit, internal review and deletion safeguards. |
| HTTP integration | `crm-http.mjs` | Named actions and mutation protection for attachment upload, completion, review and delete; document-register read/create/transition/link actions. |
| Local Admin BFF | `event-core-auth-proxy.mjs` | Exact UUID-constrained document and attachment route/method allowlist entries exist for the inspected route family. |
| UI | `app.js` | Deal file panel and document checklist, upload, status transition, history display and clean-file linking. |
| Contract evidence | `deal-lifecycle-repository.mjs` | Manager-only `deal.contract.confirm_signed`; mandatory valid `signedAt`; optional same-deal clean-scanned attachment. |

This inventory establishes source presence, not a successful canonical runtime path. Event Core authentication, attachment storage and ClamAV remain opt-in/configuration-gated as described in WP-08P. No runtime or database was inspected or exercised in this WP.

### 71.3 Existing document register contract

Migration `066_deal_document_register.sql` creates:

- `key_deal_document_items`: deal ID, optional type key, title, required flag, status, responsible employee, due/requested/received/handoff/acknowledgment timestamps, optimistic version, creator and idempotency key.
- `key_deal_document_item_attachments`: link between an existing document item and an existing CRM attachment.
- `key_deal_document_item_events`: append-only event history with actor, sequence, status change, optional note, optional attachment and idempotency key.

The current state progression is intentionally linear:

`needed → requested → received → handed_off → acknowledged`

A requirement is manually created by agency staff. No seeded global taxonomy or mandatory template pack is present. The system therefore must not claim that a checklist is legally complete merely because every currently entered item is acknowledged. Completeness is relative to the requirements actually configured for that deal.

The repository enforces deal scope, current lead owner write scope, immutable booking-agent read scope, manager access, optimistic version checks, idempotency and audit events. A current lead owner can write; an agent who is only the immutable booking agent receives read access, not write authority. Managers operate within manager scope. UI visibility is not an authorization control.

The document register is metadata and workflow. It is not the binary file store. A requirement can exist without an attachment; a file can exist without being linked to a requirement; a linked file can be technically clean without being legally sufficient.

### 71.4 Attachment security and evidence semantics

The attachment repository already provides meaningful security controls:

- Upload intent is bound to an authorized parent record and idempotency key.
- Completion verifies stored size and object identity, validates file content, scans bytes, checks SHA-256 integrity and only promotes a clean result to `available`.
- Scanner errors and uncertain results remain quarantined; infected or invalid content is rejected.
- Download URL issuance rechecks parent-record scope and `available` state, then records a download-authorization audit event.
- Internal manager review is separate from technical scanning and records its own decision.
- Deletion is blocked for evidence referenced by a signed-contract event or commission-basis evidence; storage cleanup failure is surfaced as pending.

A clean scan means technical malware/content validation passed. It does NOT mean the file is authentic, complete, current, signed by the correct parties, legally valid or accepted by a developer/bank/registry.

A manager's internal review means an agency employee reviewed the file for the stated operational purpose. It is not a legal opinion, developer approval, lender approval or official registration.

A document item attachment link must continue to accept only a same-deal attachment in `available` state with `scan_result='clean'`, non-null SHA-256 and scan timestamp. This is a technical evidence-integrity gate, not a legal sufficiency gate.

The existing attachment audit records upload, scan, review, download authorization and deletion events. The inspected contract does not establish a complete records-retention policy, a legal hold workflow, an immutable external-signature validation record or a first-class document supersession/version chain. These remain explicit design gaps; do not imply that repeated uploads automatically establish a legally meaningful version history.

### 71.5 Lifecycle and external legal facts

The existing deal lifecycle already separates these milestones:

- `documents_preparation`
- `documents_requested`
- `documents_received`
- `documents_handed_to_developer`
- `mortgage_approval`
- `contract_preparation`
- `contract_signed`
- `registration`
- `completed`

The lifecycle is an append-only agency milestone history. It is not a detailed state machine for the developer's legal department, lender underwriting, notarial execution or the state registry.

**Developer handoff.** `documents_handed_to_developer` records an agency-side handoff milestone. The document-item status `handed_off` is likewise an employee-entered event. The current schema does not record an external recipient identity, delivery channel, external receipt number or authoritative provider acknowledgment. `acknowledged` is a staff-entered acknowledgment record, not a webhook or signed receipt. UI language must say “Сотрудник зафиксировал подтверждение получения” or equivalent, not imply that KEY OS independently verified the developer's receipt.

This does not change the previously approved booking boundary: manager records a developer-confirmed booking; no developer confirmation URL, document, attachment or evidence ID is mandatory for booking.

**Contract signing.** `deal.contract.confirm_signed` remains manager-only. A valid `signedAt` timestamp is mandatory; a contract file is optional. If an attachment is supplied, it must be an available, clean-scanned attachment belonging to the same deal. The signed fact is not inferred from a file upload, document checklist status, e-signature request creation or a planned signing date. No e-signature provider or qualified-signature validation integration is selected.

**Mortgage.** `mortgage_approval` is a lifecycle milestone only. The inspected source does not establish a lender application workflow, bank document API, approval certificate validation, loan offer terms register or direct bank status feed. A staff-entered milestone must be labelled agency-recorded unless an authoritative lender integration is later approved. Mortgage approval is not equivalent to registration or contract signing.

**Registration.** `registration` is an agency lifecycle milestone. No official registry integration, registry response identifier, extract validation or authoritative registration timestamp was established in the inspected source. A manually entered registration status must not be presented as registry-verified. A future registry integration requires an official provider contract and explicit source provenance.

**Completion.** `completed` is the agency deal lifecycle's terminal operational milestone. It must not be automatically inferred from document checklist completion, a signed contract file, mortgage approval or a staff-entered registration milestone without an owner-approved completion policy.

### 71.6 First-release operating model

Keep the first release deliberately small and manual, using existing records and controls:

1. Manager creates the confirmed deal through the approved booking command.
2. Responsible employee/manager creates only the document requirements applicable to that deal. No universal legal checklist is asserted.
3. Each requirement has a clear title, required/optional flag, responsible employee and optional due date.
4. Employee records that a document was requested or received. When a file is provided, it is uploaded against the deal, scanned and linked to the appropriate requirement.
5. Manager may perform an internal completeness review. The UI labels this as an agency review, never a legal verification.
6. Employee records the agency-side handoff to the developer. Any actual external receipt confirmation is entered as a staff-recorded note/event only when the employee has a basis for doing so; the system does not manufacture an external acknowledgment.
7. Manager records contract signing through the existing named action and required signed timestamp. Attachment remains optional.
8. Mortgage and registration milestones are recorded as agency-known facts with explicit source/verification labels. No automatic state is inferred from uploaded files.
9. Deal completion follows an explicit owner-approved operating policy and remains separate from document checklist status.

No agent finance workspace or self-service finance operation is introduced. Existing manager finance and commission-basis evidence controls remain separate; the commission-basis attachment requirement from WP-08P is not generalized into a booking or contract-upload requirement.

### 71.7 Target document metadata and provenance

Future additive metadata should answer, without duplicating attachment storage:

- Document role: buyer-provided, developer-provided, agency-generated, lender-provided, registry/notary-provided or other explicitly classified source.
- Requirement identity: requirement type, title, required flag, applicable milestone, responsible employee and due date.
- File identity: existing attachment ID, checksum, scan state, upload actor/time and optional internal reviewer/time.
- Version relation: current/superseded/corrected relationship and explicit supersedes link, without overwriting prior evidence.
- External handoff: recipient organization/person where appropriate, handoff channel, agency-recorded time, employee and optional external receipt reference.
- External verification: source system/provider, external reference, observed time, verified time, verification actor and verification state; absent unless an approved source supplies it.
- Legal fact: signed/approved/registered fact, relevant parties/role, timestamp, source and verification grade. Do not equate this with a file or a checklist state.

Do not collect unnecessary identity documents or duplicate sensitive personal data into free-text notes. Prefer controlled metadata and links to the secured attachment. Do not place passport numbers, bank account data, signatures or full document contents into analytics, notifications, search snippets, URLs, logs or audit JSON.

### 71.8 Privacy, authorization and retention

Documents may contain passports, contact details, income data, bank statements, mortgage applications, signatures and other high-sensitivity personal information. Apply least privilege at the parent deal and attachment level.

- Manager and current responsible agent access must follow the canonical deal scope already enforced by repositories.
- Immutable booking-agent snapshot grants read scope only where existing contracts say so; it does not grant write or broad sibling-deal access.
- Every list, detail, upload, link, download, review and delete path must re-evaluate server-side scope. A hidden UI button is not a security boundary.
- Never expose signed download URLs in persistent records, notifications, analytics, browser history or logs. URLs must remain short-lived and private.
- Keep audit metadata minimal: actor, action, entity, timestamp, decision and safe reference. Avoid copying document contents or sensitive identifiers into audit payloads.
- Deletion must preserve references required by signed-contract and commission evidence. Legal hold, statutory retention periods, access/export requests and secure disposal require an explicit owner/legal policy before implementation.
- No blanket retention duration is invented in this WP. Retention differs by document class, transaction state and applicable legal obligations; an approved retention schedule is a prerequisite for automated expiry or deletion.
- Do not use documents as general-purpose attachments on unrelated records to bypass deal scope.

### 71.9 Integration boundary and non-goals

No provider is selected for e-signature, mortgage, developer document exchange, notary or state registration. No provider API, portal scraping, credential, webhook, signature-validation rule or legal data-use permission is assumed.

Before any external integration, obtain the owner-approved provider and official specification, permitted data scope, authentication and signing contract, stable external IDs, event authenticity/verification rules, idempotency/retry semantics, correction/revocation behavior, retention terms, outage behavior and source-of-truth precedence.

Explicit non-goals for first release:

- No legal advice, legal sufficiency engine or automatic contract drafting.
- No universal document taxonomy represented as statutory requirements.
- No e-signature or qualified-signature provider.
- No bank/mortgage application or underwriting integration.
- No developer portal automation or automatic receipt acknowledgment.
- No state registry integration or automatic claim of registration.
- No autonomous deal progression based on file upload or checklist percentage.
- No second document store, deal lifecycle, task lifecycle, approval engine or evidence ledger.
- No mandatory contract attachment for `contract_signed`, and no mandatory developer evidence for booking.

### 71.10 Priority implementation backlog

| Priority | Work item | Exit condition |
|---|---|---|
| P0 | DOC-01 Correct acknowledgment wording in UI | Every acknowledgment is visibly agency-recorded; no implication of external verification. |
| P0 | DOC-02 Preserve server-side deal and attachment scope | Negative tests cover current owner, booking-agent read-only, manager, cross-deal and unauthorized download/link attempts. |
| P0 | DOC-03 Canonical runtime and storage gate | Protected Event Core/BFF, private storage and required scanner are configured and evidenced before real document use. |
| P0 | DOC-04 Document lifecycle/evidence semantics | Upload, clean scan, internal review, handoff, acknowledgment, signed fact and registration are distinct in UI and API contracts. |
| P1 | DOC-05 Deal-specific checklist templates | Optional manager-maintained templates with applicability rules; no claim of legal completeness. |
| P1 | DOC-06 File supersession/version relation | Corrected file links to prior version; prior evidence and audit remain immutable. |
| P1 | DOC-07 External handoff record | Recipient/channel/time/actor and optional external receipt reference, explicitly distinguishing staff entry from verified response. |
| P1 | DOC-08 Provenance and verification labels | Agency-entered, internally reviewed and externally verified facts are visibly distinct. |
| P1 | DOC-09 Due-date and missing-document exceptions | Derived manager queue cards link to canonical checklist items; no new task lifecycle. |
| P1 | DOC-10 Retention/legal-hold policy | Owner/legal-approved schedule by document class, preservation rules and secure deletion evidence. |
| P2 | DOC-11 E-signature integration | Selected provider contract, authenticated callbacks, party/signature validation and immutable evidence mapping. |
| P2 | DOC-12 Mortgage/registry/developer integrations | Selected official sources, source-of-truth policy, external IDs, verified status and recovery semantics. |

### 71.11 Acceptance scenarios

1. A document requirement can exist without a file.
2. An uploaded file can exist without being linked to a checklist requirement.
3. A linked file belongs to the same canonical deal as the requirement.
4. An unscanned, quarantined, rejected or deleted file cannot be linked as clean evidence.
5. A clean scan is not displayed as legal verification.
6. Internal manager review is labelled agency review, not legal approval.
7. Checklist completion is calculated only against explicitly configured requirements.
8. An empty checklist is not represented as proof that no documents are required.
9. A manually entered requirement is not represented as a statutory requirement.
10. Current responsible agent can perform only the writes allowed by canonical deal scope.
11. Immutable booking agent can read only the deal scope already granted and cannot write solely by virtue of the snapshot.
12. Cross-agent/cross-deal file listing, linking and download are denied server-side.
13. Manager access is checked on every sensitive operation.
14. Download authorization is audited and returns a short-lived private URL.
15. Signed URLs and document contents never enter analytics, notifications or ordinary logs.
16. Every status transition checks expected version and idempotency.
17. Duplicate mutation retries do not create duplicate checklist events.
18. A document item history is append-only and identifies the acting employee.
19. `handed_off` means an agency employee recorded handoff, not developer acceptance.
20. `acknowledged` is labelled as staff-recorded unless external provider evidence exists.
21. A developer acknowledgment is never generated automatically by a status transition.
22. Deal lifecycle `documents_handed_to_developer` remains distinct from each document item's `handed_off` status.
23. A signed contract fact requires manager authorization and a valid signed timestamp.
24. A signed contract attachment is optional under the approved contract.
25. If supplied, signed-contract evidence is a same-deal, available, clean-scanned attachment.
26. A document upload alone never advances the deal to `contract_signed`.
27. Mortgage approval is not inferred from a mortgage document upload or checklist status.
28. A mortgage milestone without external integration is labelled agency-recorded.
29. Registration is not labelled registry-verified without authoritative registry evidence.
30. A signed contract does not automatically imply registration.
31. Registration does not automatically imply operational completion unless the approved completion policy says so.
32. Deal completion is not inferred from 100% checklist completion.
33. Prior corrected/superseded files remain traceable and are not overwritten.
34. Retention/deletion follows an approved document-class policy; no guessed expiry is applied.
35. Signed-contract and commission-basis evidence cannot be deleted through ordinary attachment deletion.
36. Legal hold, if later introduced, blocks destructive cleanup and is audited.
37. Sensitive identity/banking/signature data is absent from broad search snippets, notifications and manager overview projections.
38. Provider callbacks, if later integrated, require authentication, idempotency and source provenance.
39. Provider outage or missing response remains unknown/pending, not successful.
40. All acceptance scenarios are evidenced against canonical protected Event Core and BFF, not Local Demo.

### 71.12 Open owner decisions

1. Which deal document types, if any, should be offered as optional agency templates, and who maintains them?
2. Which employee roles may mark a document internally reviewed, and which classes require manager review?
3. What minimum fields are required for an agency-recorded external handoff?
4. Which source/record is accepted as evidence for developer receipt, mortgage approval and registration when entered manually?
5. What is the approved retention schedule and legal-hold policy by document class?
6. Which e-signature, mortgage, developer exchange and registry providers, if any, are authorized for later integration?
7. What exact agency operating condition constitutes `completed` after registration?

These are open policy decisions. They do not block the existing manual per-deal register, but they do block claims of automated legal completeness or external verification.

### 71.13 Readiness verdict

KEY OS already has the core operational primitives: a per-deal checklist with append-only history, a secure attachment pipeline, manager internal review, deal-scoped file authorization, an agency-side developer handoff milestone and a manager-only signed-contract command. Document routes and the Local Admin BFF allowlist are present in the inspected source. The signed timestamp is mandatory while the contract attachment remains optional, as previously approved.

The most important product risk is semantic rather than the absence of a document module: current UI wording can make a staff-entered `acknowledged` status sound like an externally verified developer receipt. The first-release UI must correct that language. The system also lacks a selected provider for e-signature, mortgage, developer document exchange or registry verification, a universal checklist/template policy, a formal retention/legal-hold schedule and a first-class file supersession model.

Proceed with the existing manual, deal-scoped operating model. Do not build external integrations or claim legal verification until provider contracts, data permissions and evidence semantics are owner-approved. No document upload or checklist percentage may autonomously advance contract, mortgage, registration or completion facts.

Documentation-only. No production source, schema, migration, route allowlist, permission policy, UI, attachment, document record, provider connection, test, CI, runtime, browser, database, migration application or deployment was changed or executed. Acceptance scenarios are NOT RUN. Agent finance remains DEFERRED. Gate B remains closed. `INTERNAL_ONLY / NOT_RELEASE_READY` remains. `main` is untouched.

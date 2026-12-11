# KEY OS — booking and transaction lifecycle audit

**Date:** 2026-12-11  
**Status:** source-level domain audit and implementation recommendation; no schema/runtime change  
**Branch:** feature/key-os-workflow-steps-integrated

## 1. Why this is the next domain slice

The first-channel Avito publication integration is explicitly deferred. The next useful agency-domain question is the transition from buyer pipeline to reservation and legally completed transaction. The current model has a canonical booking identity, but the reviewed implementation does not yet express the full post-booking transaction lifecycle.

Owner-confirmed rules carried into this audit:
- booking/reservation is not the same event as signing the contract;
- a deal must not be reported as won merely because an inventory unit was reserved or a booking was recorded;
- won is allowed only after the signed contract is confirmed;
- preserve the existing simple lead funnel; do not create a second pipeline or multiply statuses.

## 2. Source inspected

- docs/architecture/KEY_OS_CRM_DEAL_ENTITY_CONTRACT_DRAFT_2026-11-01.md
- candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/011_crm_deals.sql
- candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/deal-repository.mjs
- candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/025_canonical_booking_inventory.sql
- docs/operations/KEY_OS_BUYER_OPERATING_PROCESS_DRAFT_v0.1.md
- docs/research/KEY_OS_AGENCY_WORKFLOW_MAP_2026-12-12.md
- docs/research/KEY_OS_DONOR_ALIGNMENT_AUDIT_2026-12-12.md
- Topnlab deep API audit and donor capability crosswalk.

Static source review only. No test, migration, database, runtime or deployment validation was performed.

## 3. What exists today

### 3.1 Lead and pre-booking funnel

The agency workflow map treats the lead as the buyer's inbound request and sales process through qualification, matching, shortlist, viewing and decision support. Booking is a later event and should not be represented by an extra lead status that duplicates a transaction.

### 3.2 Canonical booking identity

The reviewed deal contract defines key_deals as one row per confirmed booking / real-estate transaction, with:
- immutable deal UUID;
- required originating lead and matching contact;
- immutable booking-agent snapshot;
- booking timestamp;
- optional canonical project/property references;
- trusted recorder and idempotency key.

The current candidate migration comment is explicit: “Canonical CRM booking identity. One row per confirmed booking; referenced by Finance. No lifecycle or money facts are stored here.” It also rejects update/delete/truncate of the row in the first slice.

### 3.3 Booking command and inventory reservation

The candidate deal-repository command:
- locks the lead and checks its contact identity;
- validates active actor and booking agent through an injected permission callback;
- uses idempotency locking and verifies the original audit event on retry;
- if a canonical property is supplied, requires it to be available and the project to be bookable;
- inserts the deal/booking row;
- changes the property from available to reserved in the same transaction;
- records property history and audit.

This is a booking/reservation command, not proof of contract signature or legal transaction completion.

### 3.4 Missing post-booking lifecycle

The reviewed key_deals schema has no lifecycle status, signed-contract confirmation, contract evidence reference, transaction milestones, cancellation/expiry state or completion timestamp. The generic audit event deal.booked proves that a booking command was recorded; it does not prove a signed contract.

The source contract intentionally leaves cancellation/correction policy out of scope. The workflow map marks offer/negotiation, transaction milestones and handover as scope questions pending source inspection.

## 4. Donor evidence and useful transfer

Topnlab evidence supports a separation between:
- stage / workflow position;
- business status / outcome;
- archive state;
- change log / note / call / task.

It does not justify cloning Topnlab's entity model. The useful transferable rule is dimensional separation: a reservation can exist while the transaction remains pending; publication, inventory availability, pipeline stage and legal completion must not be conflated.

Twenty is useful for timeline and record-page presentation of related activity, but its generic workflow runtime is not required to record signed-contract confirmation. This should remain a small domain command and auditable fact, not a workflow graph.

## 5. Recommended minimal domain contract

### 5.1 Keep one canonical deal identity

Do not create a second transaction, reservation, booking or won_deal aggregate. Keep key_deals as the stable CRM/Finance identity born at confirmed booking, subject to reconciliation of the current immutable-row design.

### 5.2 Keep booking and contract completion as separate facts

Minimum semantic states for the transaction read model:
- booked — booking confirmed and canonical inventory reservation committed;
- contract_pending — booking exists, signed contract not yet confirmed;
- won — signed contract is confirmed with evidence and effective date;
- cancelled / expired — only after cancellation/expiry policy and inventory release rules are approved.

Do not expose a status transition just to mirror every operational task. Document collection, financing, legal review and handover can initially be milestone facts or linked tasks, not new pipeline stages.

Important: if the business chooses to distinguish booked from contract_pending, they may be represented as one booking fact plus a derived transaction status; do not store two redundant status columns.

### 5.3 Signed contract confirmation

A won transition must require:
- authorized actor;
- confirmation that the relevant contract has actually been signed by the required parties;
- signed date / effective date;
- reference to the approved document evidence stored through the existing attachment/document boundary;
- audit record with actor, timestamp, previous and new derived status, and evidence reference.

A file upload alone is not proof of signature. The command must require explicit confirmation and evidence reference; document review/verification policy must define who can confirm.

Do not copy passport, bank, child or other sensitive legal-party data into the deal row or audit payload.

### 5.4 Event and read model before schema choice

Before changing the immutable key_deals table, inspect whether the existing canonical audit/event and attachment models can support an append-only lifecycle fact safely. Generic audit logs must not become an undocumented business source of truth. If no suitable domain event store exists, prefer a narrow append-only deal milestone/event table over mutating the booking identity row or creating a second aggregate.

The current deal row's no-update/no-delete trigger means adding mutable status directly would require a deliberate migration and correction policy; do not silently bypass that protection.

### 5.5 Inventory semantics

- Booking command reserves the property.
- Signed contract confirmation changes transaction outcome to won; it does not need to reserve the property again.
- Cancellation/expiry must release inventory only after an authorized, audited transition and only if the property is still reserved by that exact deal.
- A provider/property status update must never mark a deal won.
- A deal being won must not be inferred from Finance commission receipt; payment and legal completion are distinct facts.
- A booking can be recorded without a canonical property reference only where the business permits it; such a booking cannot silently reserve inventory.

## 6. What not to build

- No second deal/transaction/reservation aggregate.
- No separate won pipeline or duplicate lead stages.
- No giant document-management subsystem.
- No mandatory upload of every identity document.
- No finance/commission status used as legal transaction status.
- No generic workflow runtime, scheduler or external provider adapter for this rule.
- No cancellation/expiry behavior until inventory release, refund, compensation and audit rules are approved.

## 7. Recommended implementation sequence

D0 — Resolve existing contract: reconcile the owner-confirmed rule “won only after signed contract” with the current booking-born key_deals contract. Keep booking identity separate from signed-contract outcome.

D1 — Inspect evidence boundary: confirm whether current attachment subsystem can securely link an approved signed contract to a deal and whether the document verification actor/permission model exists.

D2 — Define the smallest lifecycle fact: choose append-only milestone/event record or existing domain event mechanism. Define exact fields, actor, evidence reference, idempotency and derived current status.

D3 — Define authorized commands: confirm signed contract; later, separately approve cancellation/expiry and inventory release.

D4 — Build one vertical slice: booking → contract pending → signed contract confirmed → won projection, with tests for missing evidence, unauthorized actor, duplicate command, concurrent confirmation and no accidental inventory transition.

D5 — UI: show booking date, contract status, signed evidence and next milestone on the existing deal/record workspace; do not create another pipeline.

## 8. Open decisions before implementation

1. What document is authoritative evidence of a signed transaction in the agency's operating process: developer contract, DDU, purchase/sale agreement, assignment agreement, or a confirmed set depending on deal type?
2. Who may confirm signature: responsible agent, manager, transaction coordinator, or manager-only?
3. Is a scanned/signed electronic document sufficient, or must a designated manager verify it?
4. Which event counts as legal completion for the first release, and is there any later final-completion event?
5. What is the approved cancellation/expiry and inventory-release policy? This remains out of scope until answered.

## 9. Decision

Proceed with a narrow booking-to-signed-contract lifecycle design and source audit. Keep Avito publication deferred. No schema, command, UI or migration change is authorized by this audit.


## 10. Follow-up inspection: deal attachment boundary

The current attachment migration and repository were inspected after the initial audit:
- migration 034 explicitly permits parent types lead, contact, deal and property;
- deal attachment access is manager-wide or limited to agents whose assigned lead is linked to that deal;
- the repository requires an injected storage adapter, verifies upload size/type and tracks pending/quarantined/available/rejected/deleted states;
- attachment audit records upload intent, scan outcome, authorized download and deletion;
- allowed file types include PDF and selected office/image formats.

**Conclusion:** KEY OS already has the basic secure attachment-to-deal link. Do not create a second document store or a new document aggregate for signed contracts.

**Important limitation:** the attachment's verified/scanned state proves upload/storage and scanning checks only. It does not prove that the file is a fully signed contract, that all required parties signed, or that a manager verified its legal sufficiency. A separate narrow domain confirmation command must reference an attachment in an allowed, available state and record who confirmed the signature. Keep that legal confirmation fact separate from generic attachment verification metadata.


## 11. Source correction — existing lifecycle implementation discovered

A subsequent exact-path source inspection found that the repository already contains migration 026 and a lifecycle runtime. The earlier section 3.4 statement that the schema has no lifecycle status/table and the earlier proposed need to introduce an append-only lifecycle table were incorrect and are superseded.

Existing implementation:
- `key_deal_lifecycle_events` is append-only and seeded with `booking_confirmed` at deal creation.
- `deal-lifecycle-repository.mjs` enforces an allowed transition graph and appends lifecycle/audit events.
- `crm-http.mjs` exposes GET/POST `/api/crm/deals/:id/lifecycle`.
- `first-slice-crm-runtime.mjs` already composes the repository.
- Current lifecycle includes `contract_signed`, `registration`, `completed`, and `cancelled`.

The actual missing control is that the generic transition command permits `contract_signed` without a signed-contract evidence attachment or signed date. See the corrected design:
`docs/research/KEY_OS_DEAL_SIGNED_CONTRACT_CONFIRMATION_DESIGN_2026-12-11.md`.

**Corrected decision:** extend the existing lifecycle event and command; do not create another lifecycle table or aggregate. The earlier audit's implementation sequence is superseded by the new signed-contract confirmation design. This audit remains useful for the booking identity/inventory boundary only.

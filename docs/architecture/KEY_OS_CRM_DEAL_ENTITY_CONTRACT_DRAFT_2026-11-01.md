# KEY OS — CRM Deal / Transaction entity contract

**Status:** OWNER-APPROVED MODEL / PUBLIC REPOSITORY — INTERNAL_PRODUCT / NOT_PRODUCTION_READY; BASE DEAL SCHEMA ACTIVE, LIFECYCLE NOT MOUNTED  
**Date:** 2026-11-01  
**Purpose:** define the one canonical CRM transaction entity that Finance references; prevent CFO from creating a parallel deal register.

**Reading boundary:** sections 1–10 preserve the original 2026-11-01 model-design baseline and may contain then-current source assumptions. The later developer-inventory and current-main supplements at the end supersede those assumptions. For present schema, migration activation and runtime wiring, use the current [Implementation Catalog](KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) and Release Control; this contract is a domain-model decision, not an implementation or acceptance report.

## 1. Why this contract is required

The current Event Core schema has contacts, leads, interactions, tasks and audit, but no canonical CRM deal/booking entity. CFO's existing data contract has `deal_id`, yet it is only a proposed finance-register identifier and has no FK to CRM. Creating Finance tables before defining this entity would reproduce the split-app problem at the database layer.

The owner-approved unified architecture requires:
- one CRM deal ID used by CRM and Finance;
- one contact/lead identity, not duplicated in CFO;
- one booking-agent identity that remains historically correct if the lead is later reassigned;
- separate expected commission, confirmed basis and actual cash events.

## 2. Source-derived business rules already recorded

The owner-approved agent compensation policy (2026-11-01) establishes:
- one client has one responsible agent as the normal model;
- if the client is transferred, the agent who completed the booking receives the agreed commission share;
- a co-agent/intermediary payment reduces the primary agent's base only when participation and allocation were agreed in advance;
- a transaction classified as own-client requires self-sourcing, first registration in CRM/one register, no prior active agency work, and booking by that agent;
- an own-client rate is 45%, distinct from the standard monthly 30/35/40% tier;
- commission is counted for compensation in the month the agency actually receives it;
- commission receipts, refunds, direct deductions, accrual and agent payout must be evidenced separately.

The minimum deal/cash register proposal defines one row per deal/booking and requires a stable deal ID, client ID, one responsible agent, booking date, developer/project/property and partner terms. That document remains unapproved as an operating standard; it is used here as source material for a proposed data contract, not as an approved process.

## 3. Proposed canonical CRM entity

### `key_deals` — one row per confirmed booking / real-estate transaction

Proposed fields:

| Field | Meaning | Proposed rule |
|---|---|---|
| `id` | Immutable UUID | Primary key shared by CRM and Finance |
| `lead_id` | Originating CRM lead | Required FK; a lead may have multiple deals over time |
| `contact_id` | Client identity | Required FK; must match the contact on the linked lead |
| `booking_agent_id` | Agent who completed the booking | Required FK to `key_users`; immutable after booking except audited correction |
| `booked_at` | Booking timestamp | Required; evidence-backed event time |
| `project_ref` | Project/development reference | Nullable until canonical property catalogue exists |
| `property_ref` | Unit/property reference | Nullable until canonical property catalogue exists |
| `created_by` | Employee who recorded the deal | Trusted server actor, not client payload |
| `created_at`, `updated_at` | Audit timestamps | Server-generated |
| `version` | Optimistic concurrency | Positive integer if mutable fields are introduced |

### Cardinality proposal

- One contact → many leads.
- One lead → zero or many deals.
- One deal → exactly one originating lead, one contact and one booking agent.
- One booking/deal is one transaction/booking, not one client and not one CRM lead.
- A new booking for the same client is a new deal ID; an amendment to the same booking is not silently duplicated as a new deal.
- A lead reassignment after booking does not change `booking_agent_id`.

This cardinality avoids assuming that one buyer enquiry can only ever produce one booking, while keeping the booked agent explicit for compensation.

## 4. Boundary between CRM and Finance

### CRM `key_deals` owns
- transaction/booking identity;
- links to lead, contact and booking agent;
- booking timestamp and CRM lifecycle reference;
- property/project references.

### Finance owns (separate tables, same Event Core DB)
- commission basis and partner-terms version;
- deal type for compensation (standard / own_client) and evidence for own-client eligibility;
- expected and confirmed commission values;
- actual cash movements, partial receipts and refunds;
- direct deal deductions with pre-approval/document evidence;
- agent compensation accrual and payout;
- reconciliation status and period close.

Finance tables reference `key_deals.id`; they do not create their own independent `deal_id` namespace or duplicate contact/agent names.

## 5. Proposed event and correction rules

- Creating a CRM deal does not prove commission entitlement or receipt.
- Confirming commission basis requires verified partner terms and evidence reference.
- Actual receipt is a separate immutable movement; partial receipts are separate rows.
- Refund is a separate movement linked to the original receipt; never overwrite/delete the receipt.
- A post-booking lead reassignment does not rewrite the booking agent or compensation history.
- A correction to booking agent, client or lead is an explicit audited correction with reason and reference; no silent update.
- A co-agent share is a pre-agreed direct deal deduction with evidence, not a second primary booking agent.
- Deal cancellation and post-payout refund/recovery require a separately approved lifecycle/compensation procedure.

## 6. Owner decisions recorded 2026-11-01

The owner approved this canonical model in the project conversation on 2026-11-01:

- A deal is created at confirmed booking; pre-booking pipeline remains a lead.
- One lead may produce multiple deals; each distinct booking gets a new deal ID.
- Every deal must reference its originating lead and the same contact as that lead.
- The booking agent is captured as an immutable snapshot, independent from the employee who records the deal.
- One primary booking agent per deal in the first slice; co-agent participation is handled only through pre-agreed, evidenced direct allocation, not multiple primary agents.
- The actor and booking beneficiary are separate identities. The database permits them to differ, but manager/on-behalf permission must be explicitly defined and implemented before any such command is exposed.
- Deal cancellation states and transitions remain out of scope until separately approved.
- Project/property references remain nullable until a canonical catalogue is approved.

## 7. Remaining policy questions before user-facing commands

| Decision | Recommendation | Why it matters |
|---|---|---|
| Is a deal created only after a confirmed booking? | **Yes** — use lead for pre-booking pipeline; create `key_deals` at booking | Prevents duplicating the lead pipeline and gives deal a clear meaning |
| Lead → deal cardinality | **One-to-many** | A client/lead may result in multiple bookings; new booking gets new deal ID |
| Required link to lead | **Required** | Every booking must have CRM source/history; own-client policy also requires first registration |
| Booking agent | **Immutable snapshot** of agent who completed booking | Preserves compensation when the lead is transferred later |
| Can a manager record a deal on behalf of an agent? | **Proposed yes**, with explicit actor vs booking_agent distinction and evidence | Must not confuse recorder with beneficiary |
| Can one booking have multiple primary agents? | **No in first slice**; co-agent share is a pre-agreed direct deduction | Matches the current owner-approved compensation policy |
| Deal cancellation states and transitions | **Do not implement yet** | Lifecycle statuses/transitions are not yet approved |
| Property/project identifiers | Use nullable external references initially; introduce canonical catalogue separately | No approved property catalogue schema exists yet |

## 8. Finance first-slice shape after this contract

The first finance persistence slice should add:
1. Commission basis linked to `key_deals.id`, with partner/terms references, expected amount, currency, confirmation flag and evidence reference.
2. Cash movements linked to deal/basis where applicable, with exact amount, currency, date, type, reconciliation status and evidence; partial receipts/refunds are separate events.
3. Expense/obligation records with direct/overhead classification and partial payments.
4. Agent compensation calculation using the existing approved policy and finance kernel, not a duplicate formula in UI.

All money values should use PostgreSQL `NUMERIC`, with explicit currency and precision conversion at the Node/kernel boundary. No mixed-currency aggregation without an approved FX policy.

## 9. Safety and implementation boundary

- No production migration or real data import is authorized by this draft.
- No CRM or Finance route is mounted as part of this contract.
- No UI localStorage or CFO snapshot becomes a persistence owner.
- No role grants for new deal/finance mutations are implied; Finance permissions remain separate and fail closed.
- The next implementation branch must include fresh-schema and PostgreSQL 16 acceptance, rollback/idempotency checks, and must preserve the current source-tree CI/artifact process.
- User-facing create/update commands require a separate permission and lifecycle review; this contract alone does not mount routes or authorize manager-on-behalf writes.

## 10. Related sources

- `docs/architecture/KEY_OS_UNIFIED_FINANCE_DOMAIN_DECISION_AND_PLAN_2026-11-01.md` — owner-approved unified architecture.
- `docs/finance/AGENT_COMPENSATION_POLICY.md` — owner-approved working commercial model; legal review required.
- `docs/finance/MINIMUM_DEAL_AND_CASH_REGISTER_SPEC.md` — unapproved minimum register proposal.
- `docs/finance/CFO_COCKPIT_DATA_CONTRACT.md` — technical three-register contract.
- `docs/operations/KEY_OS_BUYER_CRM_IMPLEMENTATION_GAP_REPORT_DRAFT_v0.1.md` — current CRM capability gaps.
- Event Core base deal table is defined by migration 011 (`011_crm_deals.sql`); later lifecycle migration 061 remains deferred. See current-main catalog and migration dependency map.


## 11. Developer inventory and commission-path correction (2026-12-13)

The earlier note in section 6 that project/property references remain nullable until a canonical catalogue is approved is superseded for the current domain baseline: KEY OS has an inspected developer → project → unit catalogue model, and the owner-confirmed agency scope is buyer requests for developer inventory only. A confirmed booking/deal should reference the canonical project and selected unit when those catalogue records exist; exact nullability and constraints remain subject to the current main-schema/source reconciliation and must not be changed by this note.

Booking confirmation is a recorded business fact received from the developer/provider; no separate link or uploaded document is mandatory merely to record it. This does not relax the separate Finance rule: commission basis confirmation requires verified partner terms and evidence. The deal/finance boundary and one-deal-per-confirmed-booking model remain unchanged.

See `KEY_OS_BUYER_JOURNEY_TO_COMMISSION_E2E_CONTRACT_2026-12-13.md` for the end-to-end buyer-to-commission process. No schema/API/runtime/finance calculation changed.


## Current-main implementation boundary — 2026-12-24

This contract records the owner-approved CRM/Finance entity boundary; it is not evidence that the full deal workflow is implemented. Current main contains the base `key_deals` table (migration 011) and source repositories for deal/lifecycle/document operations. The active migration manifest remains 001–025; deal lifecycle migration 061 and document register migration 066 are deferred. The deal/lifecycle/document repositories are not composed into `first-slice-crm-runtime.mjs` or mounted in CRM HTTP/BFF/UI. Developer-confirmed booking, immutable booking-agent snapshot, signed-contract→won, handoff and deal transitions are therefore NOT_OPERATIONAL / NOT_ACCEPTED. The historical `IMPLEMENTATION INTERNAL_ONLY` label is not current repository visibility: repository `PUBLIC`; product `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. No Finance integration, mutation permissions, migration, route or runtime is authorized by this clarification.

### Current-main lifecycle base migration dependency supplement — 2026-12-24 (G154)

The current-main note above must be read with one additional dependency: migration 011 creates the base key_deals entity and is in active manifest 001–025, but migration 026_deal_lifecycle.sql is also deferred under sql/deferred/pr151/; migration 061_deal_developer_document_handoff.sql extends that lifecycle and is deferred as well. The deal-lifecycle repository references the lifecycle event schema, so its source presence is not operational against the active manifest. Base deal identity schema exists; lifecycle event table, transition history and developer handoff schema are not active. No deal lifecycle HTTP/BFF/UI route or runtime composition exists. No migration was applied and no booking/deal acceptance was run.


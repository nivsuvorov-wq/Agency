# KEY OS — Buyer journey to agency commission: end-to-end contract

**Date:** 2026-12-13  
**Status:** PROCESS / DOMAIN CONTRACT DRAFT; owner-confirmed business boundaries are separated from proposed controls.  
**Product boundary:** agency working with buyers and developer inventory; first operating scale up to 10 people.  
**Release boundary:** PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

## 1. Purpose and governing boundary

This document connects the buyer operating process, CRM lead, developer catalogue, buyer matching, showing, booking/deal lifecycle and Finance Core into one traceable business path.

The agency works with developers. The customer-side workflow is a buyer purchase request for developer inventory. The first-release request type is `purchase` only. Seller/owner intake, seller-owned stock, secondary-market workflows and rental are not part of this path.

**Canonical path**

`Inbound buyer request → Lead/contact → Assignment → First contact → Needs discovery → Buyer requirements → Developer/project/unit search → Shortlist → Presentation/showing → Decision → Developer-confirmed booking → CRM deal → Signed contract (won) → Commission basis/expected receivable → Actual commission receipt → Reconciliation → Agent compensation calculation/payout`

This is a process/domain contract, not evidence that every step is already implemented or accepted.

## 2. Canonical records and ownership boundaries

| Record/domain | Owns | Must not become |
|---|---|---|
| Contact | Person identity and communication details | The buyer's request or transaction |
| Lead | One buyer purchase request, source, owner, operational work, interactions and next action | A property, booking or finance record |
| Buyer requirements | Buyer's current search criteria linked to the lead, with history/snapshots | A seller/property intake form |
| Developer | Developer/counterparty identity and relationship context | A unit or a buyer |
| Project / residential complex | Developer's project | A generic owner-owned property |
| Property / unit | Developer inventory offer and its availability/details | A lead or a booking |
| Shortlist | Candidate units selected for a buyer, feedback and matching evidence | A reservation or promise of availability |
| Showing | Calendar event linked to buyer and one or more selected properties | A separate duplicate calendar system |
| Booking / CRM deal | One confirmed booking/transaction identity linked to lead, contact, booked agent and selected developer unit | A lead status or commission receipt |
| Deal lifecycle | Append-only commercial milestones and corrections | Finance cash ledger |
| Commission basis | Partner terms/version, expected/confirmed amount and evidence | Actual money received |
| Cash movement | Actual receipt/refund/payout with reconciliation | An estimate or expected commission |

One contact may have multiple leads. One lead may result in zero or multiple deals. Each distinct confirmed booking gets its own deal ID. A changed lead owner after booking must not rewrite the immutable booking-agent snapshot.

## 3. End-to-end stages and exit conditions

| Stage | Responsible role | Required work and evidence | Exit / next record |
|---|---|---|---|
| 1. Inbound intake | Integration or employee; manager owns queue | Preserve original request, source/channel, provider event identity where available, received timestamp and contact details. Deduplicate only by stable event/identity rules; uncertain identity collisions go to manual review. | One purchase lead in unassigned queue |
| 2. Assignment | Manager | Assign one active responsible agent; preserve assignment history. Reassignment reason is mandatory; open tasks are handed off individually, not silently bulk-transferred. | Lead assigned; agent owns next contact |
| 3. First contact | Responsible agent | Contact buyer, record call/message outcome and timestamp, agree next step. Existing five-minute first-attempt target applies during configured working hours; out-of-hours requests wait for next working period. | Activity + next task or explicit no-next-action reason |
| 4. Needs discovery / qualification | Responsible agent | Clarify purchase purpose (own use/investment), location, developer/complex preferences, property category, budget/currency, rooms, area, payment/mortgage preference, timing and must-haves where relevant. Unknown values stay unknown. | Buyer requirements linked to lead; qualification decision under separately approved qualification policy |
| 5. Search and matching | Responsible agent | Search only developer inventory in first release. Compare supported criteria and show evaluated vs unknown/unsupported criteria. Verify availability and material terms from an appropriate current source before presenting them. | Explainable shortlist linked to lead and canonical units |
| 6. Presentation / showing | Responsible agent | Present options and trade-offs honestly. Schedule through the canonical calendar event, link selected properties, record attendance/result and buyer feedback. Update requirement snapshot if buyer changes criteria. | Showing/interaction outcome + next action; shortlist updated where justified |
| 7. Decision support | Responsible agent | Resolve questions with the developer, compare options, record objections and explicit buyer choice. Do not convert a verbal preference into a booking. | Buyer explicitly requests/accepts reservation steps for a specific unit |
| 8. Booking confirmation | Responsible agent; manager oversight according to approved permissions | Check the selected unit and reservation terms with the developer. Record that confirmation was received, who recorded it, when, the unit, key terms/deadline and any known payment condition. KEY OS records the confirmed state; it does not reserve, release or mutate the developer's external inventory. | Confirmed booking event; only now create the CRM deal |
| 9. Deal registration | Authorized CRM command | Create one deal for this booking, linked to the originating lead, same contact, selected project/unit and immutable booking-agent snapshot. Preserve the person who records it separately from the booked agent. Idempotent retries must not create a duplicate deal. | Canonical CRM deal ID |
| 10. Transaction / signing | Responsible agent with manager control | Track transaction milestones, responsible parties, dates and blockers. Keep booking, document upload, developer handoff and signed contract as distinct events. | Signed contract confirmed under the approved milestone rule |
| 11. Commercial outcome | Manager-confirmed lifecycle event | `won` only at signed contract; booking alone, a reservation, upload or handoff does not mean won. `lost` records a failed commercial opportunity. Lead `closed` means agency work has ended, independently of won/lost. | Append-only deal lifecycle event; lead work state handled separately |
| 12. Commission basis | Finance process owner | Link deal to actual partner/developer terms version, expected commission, currency and supporting evidence. Confirm expected commission only when terms and evidence are verified. Expected commission is a receivable expectation, not cash. | Confirmed commission basis / expected receivable |
| 13. Commission receipt | Finance process owner | Record each actual incoming payment as a separate immutable movement linked to the deal when known. Partial receipts are separate movements. A refund is a separate movement linked to the original receipt; never overwrite the receipt. | Actual cash received, separately from expected commission |
| 14. Reconciliation and agent compensation | Finance process owner | Reconcile receipts to bank/source evidence; apply only documented, pre-agreed direct deal deductions. Calculate agent compensation under the owner-approved policy using the month of actual receipt. Keep accrual, payout obligation and actual agent payout distinct. | Reconciled receipt, compensation calculation and payout record |

## 4. Booking confirmation is not inventory control

- KEY OS is the agency's operational record; the developer or its authorized sales platform remains authoritative for external unit availability and reservation.
- A shortlist item is not reserved.
- A buyer's choice is not a reservation.
- A reservation is recorded only after the agency receives confirmation from the developer/provider.
- **No separate link or uploaded document is mandatory merely to record the developer's booking confirmation.** The employee records the confirmation and the known facts in KEY OS. This does not remove the need for evidence when confirming the financial commission basis.
- No API or automated inventory write to the developer is authorized by this process contract.

## 5. Deal lifecycle and outcome semantics

- Pre-booking work stays on the lead; do not create a deal for every shortlist or showing.
- Create a CRM deal at confirmed booking, consistent with the existing owner-approved deal model.
- One lead can create multiple deal records if there are distinct bookings.
- `won` means signed contract confirmed; it is a commercial outcome, not the lead's work status.
- `lost` means the commercial opportunity failed.
- `closed` means the agency's work on a lead is finished, regardless of `won` or `lost`.
- Booking cancellation and post-payout recovery states remain unapproved. Do not invent status transitions or automatically map cancellation to `lost`; send exceptions to manager review until policy is approved.

## 6. Commission and cash semantics

The financial path has four separate facts:

1. **Expected commission:** amount expected under identified partner terms; it is not cash.
2. **Confirmed commission basis:** partner terms/version and evidence have been checked; this supports the expected receivable.
3. **Actual commission receipt:** money actually received by the agency; each partial receipt is its own cash movement.
4. **Agent compensation and payout:** calculated under the owner-approved agent policy and paid separately; a calculated accrual is not an actual payout.

Existing owner-approved compensation rules remain the source for calculation:
- standard monthly tier is based on the number of deals whose commission actually arrived during the calendar month;
- own-client rate is a separate deal classification and requires the policy's registration/source/booking criteria;
- calculation base is actual commission received less only documented direct deductions allowed by the policy;
- commission received after an agent leaves does not by itself erase the agent's agreed entitlement;
- agent payout is scheduled for the 15th of the following month under the current policy.

This document does not restate or change the percentages, guarantee, legal form or tax treatment. Legal/accounting review remains required. Partial receipts must be recorded separately, but their effect on the monthly paid-deal tier remains a manual-review policy gap until the owner resolves the partial-payment rule. Refund/reversal semantics are documented for data integrity only; refund/reversal HTTP/UI operations are deferred from the first release. Do not add a separate agent-facing Finance Agent/self-service module to this first-release journey; internal Finance Core remains the control surface.

## 7. Exceptions and safe handling

| Exception | Required handling |
|---|---|
| Unknown or unsupported request type | Keep unresolved / manager review; do not auto-disqualify or relabel |
| Rental inquiry | Outside this purchase path; unresolved/referral only under a separately approved routing policy |
| Buyer changes requirements | Preserve prior requirement snapshot/history; re-run matching |
| Unit unavailable before booking | Remove/mark ineligible under approved shortlist semantics; return to search and explain |
| Unit availability changes after presentation | Reconfirm with developer; never present stale availability as current |
| Booking confirmation is verbal / no document | Record the confirmation and known terms; no mandatory attachment for the booking-confirmation event |
| Commission basis lacks evidence | Keep expected commission unconfirmed; do not treat as confirmed receivable for finance/compensation |
| Partial commission payment | Record each receipt separately; do not mark the full expected amount as received |
| Unmatched bank receipt | Keep unreconciled; do not guess the deal from a similar amount/name |
| Commission refund / clawback | Separate linked movement; recovery after agent payout requires a separately approved policy |
| Buyer abandons after booking | Manager review; cancellation state machine is not approved by this document |

## 8. Phase A acceptance scenarios

All tests use synthetic data. These are acceptance requirements, not proof that tests have run.

1. Duplicate inbound provider delivery produces one lead and preserves original source.
2. Manager assigns a lead; an agent cannot read another agent's lead/contact through list, search, task or guessed ID.
3. Buyer requirements preserve unknown values and history; no seller-specific fields exist.
4. Matching never labels unsupported or missing inventory criteria as a positive match.
5. Shortlist cannot be mistaken for booking; unavailable units are not suggested as bookable.
6. One canonical calendar event supports a showing with multiple linked developer units and records attendance/result/follow-up.
7. Developer-confirmed booking creates exactly one CRM deal on idempotent retry.
8. Deal links to the originating lead/contact and correct project/unit; booking agent remains unchanged after lead reassignment.
9. Booking, document upload and developer handoff do not create `won`; only signed-contract confirmation does.
10. Lead `closed` is independent of deal `won`/`lost`.
11. Commission basis cannot be marked confirmed without verified partner terms/evidence.
12. Partial developer commission receipts are recorded as separate movements; expected commission is not counted as received cash.
13. Refunds do not overwrite original receipts; direct deductions require the policy's evidence/approval.
14. Agent compensation uses actual receipt month and the current approved policy; payout is a separate cash event.
15. Month-end reconciliation exposes unmatched receipts and discrepancies rather than silently allocating them.

## 9. Decisions deliberately not made here

This contract does not decide:
- provider-specific lead integrations or fallback channels;
- exact buyer qualification checklist and lead stage transition permissions;
- exact manager/agent permissions for booking, signed-contract confirmation and finance actions beyond existing approved access rules;
- developer-specific booking/cancellation states or external API integration;
- the legal meaning of reservation or signed contract in each developer's process;
- recovery/clawback after commission refund or payout;
- accounting/tax recognition, FX conversion or multi-currency aggregation;
- automatic bank sync or developer payment-status integration.

These require separate evidence and owner approval.

## 10. Source alignment and implementation status

Aligned references:
- `KEY_OS_BUYER_OPERATING_PROCESS_DRAFT_v0.1.md` — inbound buyer operations and lead handling.
- `KEY_OS_BUYER_CRM_LIFECYCLE_CONTRACT_DRAFT_v0.1.md` — lifecycle status, journey stage, assignment and access semantics.
- `KEY_OS_REAL_ESTATE_REQUEST_AND_PROPERTY_DOMAIN_MATRIX_2026-12-13.md` — buyer-only request and developer inventory boundary.
- `KEY_OS_CRM_DEAL_ENTITY_CONTRACT_DRAFT_2026-11-01.md` — one CRM deal per confirmed booking and CRM/Finance boundary.
- `AGENT_COMPENSATION_POLICY.md` — owner-approved agent compensation rules.
- `CFO_COCKPIT_DATA_CONTRACT.md` — expected commission, actual cash movements and reconciliation semantics.
- `KEY_OS_PHASE_A_MVP_READINESS_AUDIT_2026-12-13.md` — implementation acceptance gates.

**Disposition:** complete buyer-to-commission process contract drafted. No source/schema/migration/API/UI/permission or finance calculation changed. No tests, database, browser or CI acceptance run. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## 11. Implementation traceability

Use `../audits/KEY_OS_BUYER_TO_COMMISSION_TRACEABILITY_MATRIX_2026-12-13.md` as the operational acceptance map. It distinguishes documented source presence from runtime acceptance, identifies the canonical data owner and responsible role at every step, and records the remaining P0 gaps. The matrix is not a new implementation authorization.


## 12. Acceptance execution sequence

The dependency-ordered acceptance program is maintained in `../audits/KEY_OS_BUYER_TO_COMMISSION_ACCEPTANCE_EXECUTION_PLAN_2026-12-13.md`. It starts with source/migration provenance (AP-00) and does not authorize implementation or production release. The process contract remains INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## Current product and acceptance boundary — 2026-12-24

This remains a process/domain contract draft with owner-confirmed business boundaries separated from proposed controls. Repository visibility is PUBLIC; product status is INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No source, schema, migration, API, UI, permission, Finance calculation, production data or deployment is approved by this document. AP-00/01 and downstream acceptance remain governed by the active Release Control and buyer-to-commission execution plan; authored scenarios are not executed acceptance.

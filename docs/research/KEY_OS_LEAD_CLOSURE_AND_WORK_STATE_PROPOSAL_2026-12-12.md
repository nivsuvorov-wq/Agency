# KEY OS — commercial closure and operational work-state proposal

**Date:** 2026-12-12  
**Status:** RESEARCH / PARTIALLY APPROVED — commercial close-reason taxonomy owner-approved; qualification model proposed on 2026-12-12; implementation gates remain open  
**Scope:** distinguish commercial closure, qualification, contact restrictions and operational work state before any lifecycle schema or mutation is implemented.

## 1. Evidence reviewed

The proposal reconciles:
- `docs/operations/KEY_OS_BUYER_OPERATING_PROCESS_DRAFT_v0.1.md`;
- `docs/operations/KEY_OS_BUYER_CRM_LIFECYCLE_CONTRACT_DRAFT_v0.1.md`;
- `docs/research/KEY_OS_LEAD_LIFECYCLE_DECISION_RECONCILIATION_2026-12-12.md`;
- current candidate Event Core schema and Local Admin draft.

Observed legacy shape:
- `key_leads.status` is free text with default `new`;
- `qualification_status` defaults to `pending`;
- `disqualification_reason` is a free-text field;
- the initial schema has no canonical close-reason enum or constraint;
- Local Admin accepts `new / in_progress / qualified / closed`;
- operating drafts also use `unassigned / active / paused / inactive_exchange / closed / completed`.

These are incompatible historical vocabularies, not evidence of one approved canonical state machine. No production database inventory was run. Candidate schema and UI values must not be treated as the actual production value distribution.

## 2. Recommended separation

Keep five independent dimensions:

1. **Commercial outcome** — whether the buyer request is still commercially open, won or lost.
2. **Operational work state** — where/how the request is currently handled.
3. **Sales stage** — buyer journey progress; the eight-stage dictionary remains a separate proposal awaiting approval.
4. **Qualification outcome** — whether the request fits the agency's service and can be worked.
5. **Contact restriction** — whether outbound communication is prohibited or limited.
6. **Assignment** — current responsible agent and append-only assignment history.

The sixth item is not a new lifecycle dimension: contact restriction is a separate safety/control attribute that must not be overloaded into qualification, commercial outcome or exchange state.

## 3. Commercial outcome — recommended minimal values

| Value | Meaning | Required evidence |
|---|---|---|
| `open` | Request remains commercially actionable; includes active, paused and exchange handling | No terminal commercial decision recorded |
| `won` | Buyer completed the agreed contract milestone | Verified signed contract; booking is insufficient |
| `lost` | Buyer request ended without a signed contract and will not continue in the current request | Mandatory controlled reason and supporting note/evidence where applicable |

Do not add `reserved`, `completed`, `unreachable`, `paused` or `inactive_exchange` as commercial outcomes. They describe a sales milestone, post-signature operations or work state, not the commercial result.

A cancelled reservation is not automatically lost. It should return to an explicitly chosen earlier sales stage when the buyer remains interested; only a deliberate terminal decision closes the commercial request.

## 4. Proposed close-reason taxonomy

Use a small controlled reason key plus optional explanatory note. Do not rely on free text alone and do not infer reasons from call counts.

| Proposed reason key | Meaning / boundary |
|---|---|
| `buyer_declined` | Buyer explicitly decided not to proceed |
| `request_no_longer_relevant` | Buyer says the original need is no longer relevant |
| `chose_alternative` | Buyer proceeded with another agency, seller or property |
| `budget_or_financing_unavailable` | Buyer confirms the required budget/financing is not available |
| `no_matching_inventory` | No suitable available property can be offered and buyer does not want to wait or broaden criteria |
| `service_scope_mismatch` | Request is outside the agency's supported service/product scope |
| `duplicate_request` | Administrative duplicate; preserve/link the canonical request and audit the disposition |
| `invalid_contact` | Contact details are invalid and cannot be corrected after reasonable validation |
| `do_not_contact` | Buyer prohibits further contact; apply the contact restriction immediately and never route to exchange |

Important boundaries:
- `unreachable` is **not** a lost reason. After three qualifying unanswered outbound calls on three distinct calendar days, the lead enters the manager-controlled inactive exchange while commercial outcome remains `open`.
- `paused` is **not** a close reason. Use work state plus an agreed follow-up date/reason.
- `not_a_fit` belongs primarily to qualification outcome; it may lead to lost only after an authorized closure decision and a specific reason.
- `do_not_contact` must be enforced as a contact restriction even if the owner later chooses a different commercial disposition. It is not exchange eligibility.
- `duplicate_request` is an administrative disposition, not evidence that the buyer's commercial intent was lost. Preserve the canonical lead/contact relationship.
- `no_matching_inventory` should only be terminal if the buyer declines waiting or alternative criteria; otherwise pause/open with a follow-up.
- A signed contract determines `won`; any later aftercare, handover or commission collection is tracked outside the active sales lead outcome.

**Owner decision (2026-12-12):** the nine reason keys above are approved as the canonical design baseline for further specification. This approval fixes the vocabulary for design; it does not authorize schema constraints, migration, API mutations, UI controls, automatic closure or production mapping. Any later change to a key requires an explicit decision-record update.

## 5. Qualification outcome — keep separate

Recommended conceptual outcomes:
- `pending` — not yet enough two-way information to determine fit;
- `qualified` — request fits service scope and has sufficient verified buyer requirements to proceed;
- `disqualified` — request does not fit the agency's service scope or cannot be validly worked.

Do not use qualification outcome for:
- buyer refusal after a valid sales process;
- unreachable after three distinct days;
- paused requests;
- reservations or signed contracts;
- do-not-contact restriction.

A disqualified outcome should require a controlled reason. Whether the existing `disqualification_reason` can be normalized/reused must be checked against actual stored values before migration. No values are approved by this proposal.

## 6. Qualification outcome and disqualification reason — proposed contract

Reuse the existing `qualification_status` and `disqualification_reason` fields; do not create a second qualification entity or duplicate status field.

### Outcome values

| Value | Meaning | Entry evidence |
|---|---|---|
| `pending` | Not enough verified two-way information to determine whether the request fits the agency's service | Default at intake; remains pending while key fit criteria are unknown |
| `qualified` | Request fits the agency's actual service scope and buyer requirements are sufficiently understood to work it | Two-way buyer contact plus recorded service/property/transaction requirements and known material constraints |
| `disqualified` | Confirmed mismatch with the agency's service scope or an objective eligibility rule | Mandatory controlled reason; explanation/evidence when the reason is not self-evident |

Qualification is a fit decision, not a forecast of purchase likelihood, sales stage, work state or commercial outcome. A qualified buyer may later decline and become commercially lost; a disqualified lead is not automatically commercially lost without an explicit closure decision.

### Proposed disqualification reason keys

Keep the list narrow and tied to stable agency policy:

- `outside_service_area` — request is outside the geography the agency serves.
- `unsupported_property_type` — requested property type is outside the agency's service scope.
- `unsupported_transaction_type` — requested transaction/service type is not handled by the agency.
- `below_minimum_budget` — only when the agency has an explicit, approved minimum-budget policy; never infer from an agent's subjective judgment.
- `other_service_scope_mismatch` — exceptional reason, requires a written explanation and manager review.

Do not use `no_matching_inventory`, `buyer_declined`, `unreachable`, `paused`, `duplicate_request`, `invalid_contact` or `do_not_contact` as qualification reasons. These belong to inventory/close outcome, work state, administrative deduplication, contact quality or contact restriction. In particular, lack of a currently available matching property does not prove that the agency cannot serve the buyer.

### Reason and correction rules

- `pending` requires no disqualification reason.
- `qualified` requires the qualification evidence above and no active disqualification reason.
- `disqualified` requires exactly one controlled reason; `other_service_scope_mismatch` additionally requires explanatory text and manager review.
- Changing a previous `disqualified` decision requires a reasoned, audited correction; never silently clear the reason.
- Do not automatically set commercial outcome to `lost`, move the sales stage, pause the lead, or change assignment when qualification changes.
- Qualification remains `pending` when the buyer cannot be reached or the evidence is insufficient. Three unanswered calls affect exchange handling only under the separate approved rule.

The five reason keys and these transition/evidence rules are **proposed, not owner-approved**. The minimum-budget key is conditional on a written agency policy. Confirm actual service geography, property types and transaction types before treating these keys as exhaustive.

## 7. Operational work state — recommended interpretation

| Proposed state | Meaning | Boundary |
|---|---|---|
| `unassigned` | Commercially open request awaiting manager assignment | Current assignee is null |
| `active` | Commercially open request assigned and being actively handled | Current assignee exists; not paused or in exchange |
| `paused` | Buyer/request is temporarily deferred with a follow-up commitment | Requires reason and next review/follow-up date when agreed |
| `inactive_exchange` | Handling released after the owner-confirmed three-distinct-days unanswered-call rule | Current assignee cleared; manager alone assigns to another active agent |

Derivation rule to evaluate before storing: `unassigned` and `active` may be derived from commercial outcome + current assignee + pause/exchange markers. Avoid storing `assigned` if it merely duplicates a non-null `responsible_user_id`. Keep assignment as its own relation/history.

No work state should be `closed` or `completed`. Closure belongs to commercial outcome; post-signature completion/aftercare belongs to transaction/service operations. Do not introduce both `active` and `assigned` unless they encode genuinely different facts.

## 8. Legacy mapping must be evidence-based

| Legacy value | Safe interpretation |
|---|---|
| `new` | Intake hint only; cannot determine owner/work state/stage without related data |
| `in_progress` | Ambiguous; requires row-level review of owner, activity, pause and terminal evidence |
| `qualified` | May be a qualification hint; not a sales stage or commercial outcome |
| `closed` | Ambiguous; must not map automatically to `lost` |
| `unassigned` | Candidate work-state hint; verify owner is actually null |
| `active` | Candidate work-state hint; verify owner and current activity |
| `paused` | Candidate work-state hint; verify pause reason/follow-up |
| `inactive_exchange` | Candidate work-state hint; verify qualifying call evidence, owner cleared and manager-controlled allocation |
| `completed` | Never map automatically to `won`; require signed-contract evidence for `won` |
| `reserved` | Booking milestone only; never `won` |
| `unreachable` | Exchange/handling disposition, not commercial loss |

Unknown or contradictory rows must be quarantined for manual review, not silently coerced. Before migration, run the existing read-only preflight against the target database and review distinct values/counts, null patterns, owner references, event history and contract evidence with the data owner.

## 9. Open decisions and implementation gates

1. Owner approval of the eight-stage sales dictionary remains separate and pending.
2. Commercial outcome values `open / won / lost` and the nine-key close-reason taxonomy in §4 are approved as the design baseline. Exact transition authorization, evidence requirements, permissions, field mapping and implementation remain gated.
3. Qualification outcomes `pending / qualified / disqualified`, evidence requirements and the five proposed disqualification reason keys in §6 remain owner-review items; no enum is approved.
4. Owner approval of contact-restriction behavior and its interaction with closure/reopening is required.
5. Owner approval of work-state values and which states are derived versus persisted is required.
6. Reopen/correction behavior for lost and won remains open; won correction must be a separately audited corrective action, never an ordinary reopen.
7. D-INT-04/D-INT-05 permission and assignment decisions remain gates.
8. Read-only legacy inventory has not been run against the production database.

Until the remaining gates close: no lifecycle mutation, migration, Kanban drag/drop, automatic stage progression, exchange automation or production-data mapping. This document records a partial owner approval of commercial outcome/close-reason vocabulary and a separate, unapproved qualification proposal.

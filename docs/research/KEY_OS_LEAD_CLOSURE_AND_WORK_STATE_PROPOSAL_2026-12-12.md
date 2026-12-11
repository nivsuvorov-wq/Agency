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

## 6. Qualification outcome and service-fit — aligned with KEY company philosophy

The company philosophy and operating brief define the business focus as **new-build property and cooperation with developers**, not the secondary market and not private sellers. KEY owns traffic, legal/operational infrastructure, CRM/KEY OS, Academy, standards, control, analytics and support. The agent owns the buyer journey, including qualification, KЭВ (key emotional value / client task), financial qualification, new-build/complex/apartment selection and presentation, viewings, ethical objection handling, comparison, negotiations only on official terms, booking and transaction coordination. The developer owns authoritative product information and official prices, promotions, mortgage programs, dates, documents and terms.

This means qualification is not a generic budget filter. It checks whether the agency can responsibly serve the buyer within this model, and whether the agent has enough information to proceed. It must not be used to judge a buyer's worth or likelihood to purchase.

### Outcome values — proposed

| Value | Meaning | Evidence |
|---|---|---|
| `pending` | Insufficient information to determine fit or understand the buyer's task | Default at intake; remains pending until two-way contact and discovery provide enough facts |
| `qualified` | The buyer's request fits the company's new-build/developer service model and the task and financial context are sufficiently understood for suitable selection | Recorded buyer task/KЭВ, new-build requirements, decision participants/timing as known, and financial qualification appropriate to the request |
| `disqualified` | Confirmed request falls outside the company's explicitly defined service model, not merely difficult to serve or unlikely to convert | Controlled reason, factual explanation and manager review for exceptions |

### Service-fit reason candidates — narrow and grounded

- `secondary_market_request` — buyer seeks a secondary-market transaction, which is outside the stated company focus.
- `private_seller_request` — request requires working with a private property owner/seller rather than developer new-build inventory.
- `unsupported_transaction_type` — requested transaction is demonstrably outside the company's new-build/developer operating model; requires explanation.
- `other_company_scope_mismatch` — exceptional case, written explanation and manager review.

These are candidates for owner review, not approved enum values. The philosophy states Voronezh as the target city, but does not establish a hard geographic exclusion rule. Therefore do not create `outside_service_area` until a formal service-area policy exists. The philosophy includes financial qualification, but sets no minimum buyer budget; therefore remove `below_minimum_budget`. Financial qualification should capture affordability, financing route, down payment/approval status, timing and constraints needed for responsible selection—not reject a person against an invented price threshold.

### Qualification boundaries

- No current matching new-build inventory does not by itself mean disqualification; record the mismatch and determine with the buyer whether to wait, broaden criteria or close the request.
- Buyer refusal is a commercial close reason, not a qualification reason.
- Unreachable stays `pending`; exchange handling follows its separate rule.
- Paused, duplicate, invalid contact and do-not-contact are operational/administrative/contact controls, not service-fit reasons.
- Financial qualification is an evidence-based part of discovery, not a minimum-budget gate unless the owner later approves a written policy.
- Qualification does not automatically close the lead, change sales stage, work state or assignment.
- `disqualified` requires one controlled reason and an explanation; `pending` has none; `qualified` requires recorded service-fit evidence.
- Correcting a previous disqualification requires a reason and audit trail.

The outcome values and candidate reason keys remain **proposed, not owner-approved**. The company philosophy is the source of the service boundary; unresolved policy details must not be invented by CRM design.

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


## 10. Financial qualification — proposed service standard (2026-12-12)

The detailed design is recorded in `docs/research/KEY_OS_BUYER_FINANCIAL_QUALIFICATION_DESIGN_2026-12-12.md`. It is **PROPOSED, not owner-approved**. Financial discovery is a client-service conversation, not a minimum-budget gate, credit score or conversion prediction. The KEY philosophy defines no minimum budget, income, down-payment or monthly-payment threshold.

The agent should progressively clarify the buyer-stated purchase range, funding route, own contribution when relevant, mortgage process/status when applicable, comfortable payment constraints when useful, timing dependencies, and which facts are buyer-stated versus source-confirmed or unknown. Unknown and “prefer not to disclose” remain valid states; the agent must not infer income, approval, funds or readiness.

Candidate schema 024 already provides `budget_min/max`, `payment_methods`, `mortgage_preferred`, `desired_move_in` and `notes` on `key_buyer_requirements`. These support a basic search brief but do not prove financial readiness; in particular, `mortgage_preferred` is not approval. Reuse these fields where their semantics fit. Do not add a finance aggregate, readiness enum, score or columns now. Use existing interaction/audit context for relevant details pending privacy and field-contract review. No schema/API/UI/automation work is authorized.

# KEY OS — reconciliation of lead lifecycle decisions

**Date:** 2026-12-12  
**Status:** updated after partial owner approval on 2026-12-12; conceptual separation approved, implementation details remain open  
**Scope:** reconcile the current CRM source, D-INT-06, the lifecycle proposal and the owner-confirmed buyer operating rules before any lifecycle mutation is implemented.

## Executive decision

Do not implement lead status/stage mutations yet. The owner has now approved the conceptual separation into five independent dimensions: commercial outcome, operational work state, sales stage, qualification outcome and responsible agent/assignment. This is a partial approval of the conceptual model only. Exact enum values, transition graph, reasons, permissions, legacy mapping and mutation contract remain subject to D-INT-06. Implementing against draft enum values now would still encode unapproved rules. No universal workflow-runtime expansion is needed.

## 1. Evidence in current source

- `key_leads.status` is free text, default `new`; no check constraint was found in the reviewed initial schema.
- The same table already contains `qualification_status` (default `pending`) and `disqualification_reason`.
- Lead read scope returns `status`, `qualification_status`, `next_action`, `next_action_at`; it does not provide a canonical lifecycle write command.
- Manual lead creation validates legacy values `new / in_progress / qualified / closed`.
- The reviewed Event Core `PATCH /api/crm/leads/:id/details` updates descriptive fields, not status or qualification.
- Current CRM workspace contains additional status labels/columns including `unassigned`, `active`, `paused`, `inactive_exchange`, `closed`, `completed`; their presence in UI is not proof of a canonical backend enum.
- `preflight_lead_lifecycle_inventory.sql` is read-only and explicitly requires owner review of actual values before mapping. It has not been run against the production database in this work.

## 2. Conflicts that must be resolved

| Concern | Lifecycle proposal (Dec 9) | Buyer CRM lifecycle contract / operating process | Required resolution |
|---|---|---|---|
| Meaning of `status` | Initially `open / paused / won / lost`; later refined into commercial status + work state | Uses `unassigned / active / paused / inactive_exchange / closed / completed` as lifecycle statuses | Adopt separate commercial outcome and operational work state; exact field names and values need one canonical decision |
| Exchange | Later proposal says `inactive_exchange` is work state, owner cleared, manager assigns | Operating process says three unanswered calls on three distinct calendar days move lead to inactive exchange; exchange claim/visibility policies need gates | Preserve business rule; do not map it to `lost` or `paused` |
| Qualification | `pending / qualified / disqualified`; disqualified is not automatically lost | Outcome/reason vocabulary includes qualified, not a fit, unreachable, paused, reserved, completed, lost | Define whether existing `qualification_status` values can be expanded and where not-a-fit reason lives |
| Sales stage | Earlier proposal: `new → first_contact → qualification → property_selection → showing → negotiation → booking → contract` | Earlier contract draft: `intake/search/presentation/decision/reservation/transaction/aftercare`; operating process describes nine work stages | Reconciled proposal: `new → first_contact → qualification → property_selection → presentation → decision → booking → contract`; post-signature aftercare is a separate service process |
| Successful result | Owner-confirmed: `won` after contract signing; booking alone is not won; commission is financial domain | Operating process reports reserved/completed/lost as distinct outcomes | Preserve signed contract as won criterion; reservation remains intermediate |
| Do-not-contact | Distinct from exchange | Operating process explicitly says do not contact must never route to exchange | Preserve as a hard exclusion; decide whether it is a close reason or separate contact restriction flag |
| Reopen | Proposed manager-only reopen from lost; won correction only via corrective action | Contract draft proposes manager correction and audit | Decide reopen policy before implementing terminal-state commands |
| Permissions | Separate named permissions and row-level scope required | D-INT-04 visibility and D-INT-05 assignment are still PROPOSED/OPEN in Decision Register | Do not expose exchange queue or mutation routes until relevant authorization decisions are approved |

## 3. Business rules already recorded as owner-confirmed

These should not be reopened as if unknown, but they do not approve the complete technical state machine:

1. `won` occurs after the contract is signed. Booking is not won. Agent commission accrual/confirmation/payment is tracked separately in Finance.
2. New inbound leads first enter a common queue; a manager manually assigns an agent. Automatic distribution and AI scoring are out of initial scope.
3. Three qualifying unanswered outbound phone calls on three distinct calendar days stop active handling by the current agent and move the lead to inactive exchange.
4. Multiple unanswered calls on one calendar day count as one qualifying day. Messages, email, missed inbound calls and invalid numbers do not qualify.
5. A buyer's do-not-contact request must never move the lead to exchange.
6. Manager controls reassignment; open tasks are handed off individually, not silently bulk-transferred; reassignment reason is required.
7. History must survive closure, exchange, assignment and reassignment.

The agency timezone, exact preview field allowlist, complete permission matrix and some exchange/task edge cases remain open. The lifecycle contract's recommendation of `Europe/Moscow` is not proof that the timezone is configured.

## 4. Owner-approved conceptual model (2026-12-12) — not an approved schema

- **Commercial outcome:** `open / won / lost`. `won` only after signed contract. `lost` requires a reason. Do-not-contact should be separately represented as a contact restriction or a distinct close reason, never as exchange eligibility.
- **Work state:** `unassigned / assigned / paused / inactive_exchange`. Assignment is a separate relation/owner field; if `assigned` duplicates `responsible_user_id`, prefer deriving it instead of storing redundant state. Exchange release clears current assignee and preserves assignment history.
- **Sales stage:** one canonical stage dictionary with explicit evidence/exit criteria. Do not equate stage with status or use booking as a synonym for won.
- **Qualification:** reuse `qualification_status` and `disqualification_reason`; define allowed values and whether reason is mandatory for `disqualified`.
- **Assignment:** current owner plus append-only assignment events; do not encode owner changes as stage/status transitions.

Do not add all these fields mechanically. First inspect the actual production inventory and decide which dimensions can be derived safely from existing columns/relations. If a distinct field is required, add it only after approved legacy mapping.

## 5. Safe implementation order after approval

1. Approve canonical dimension names, values and legacy mapping rules.
2. Run the existing read-only preflight against the target database; review distinct values/counts and constraints with the data owner. No mapping inferred from code defaults.
3. Approve the timezone and no-answer evidence semantics for exchange automation.
4. Approve exact permissions and pre-claim preview fields; resolve D-INT-04/D-INT-05 implications.
5. Design migration with explicit mapping table; unknown values go to manual resolution, never silent coercion.
6. Implement a small Event Core command for the first approved transition using principal authorization, row lock, expected version, request idempotency, append-only audit and transactional outbox where applicable.
7. Add UI controls that call the command; no direct browser PATCH, drag-and-drop mutation or automatic stage progression around Event Core.
8. Only then enable exchange automation/claim as a separate slice, including task handoff and concurrent-claim behavior.

## 6. Explicit non-goals

- No new lead/opportunity aggregate.
- No universal workflow-runtime expansion.
- No automatic lead distribution or AI scoring.
- No silent migration of `new / in_progress / qualified / closed` or CRM UI labels.
- No assumption that `inactive_exchange` means lost, paused or unassigned.
- No production migration, runtime activation or test/Actions execution as part of this decision brief.

## 7. Owner decisions required before lifecycle code

1. Confirm the conceptual split: commercial outcome + work state + sales stage + qualification + assignment.
2. Approve one exact stage dictionary and the evidence required to advance/backtrack.
3. Approve the commercial close reasons and the distinct treatment of do-not-contact.
4. Confirm reopen/correction rules for lost and won.
5. Confirm whether exchange is available to agents to claim or manager-assigned only. Existing owner-confirmed operating process and later lifecycle proposal differ here; the operating process says eligible agents may claim, while the architecture proposal later says manager assignment only. This contradiction must be resolved explicitly.
6. Approve agency timezone and exact qualifying no-answer activity semantics before automation.
7. Approve exchange preview visibility and the assignment/permission boundary.

Until these decisions are recorded in D-INT-06, lifecycle mutation remains blocked. The next code change should not guess.


## 8. Owner approval recorded (2026-12-12)

The owner explicitly approved the conceptual split into five independent dimensions:
- commercial outcome;
- operational work state;
- sales journey stage;
- qualification outcome;
- responsible agent / assignment.

This approval is recorded as **PARTIALLY APPROVED** in D-INT-06. It does not approve any final field/enum dictionary, transition graph, permission change, legacy mapping, migration or runtime mutation.

The earlier apparent conflict about exchange self-claim is resolved by the later explicit owner-approved decision in lifecycle proposal section 13.9: the manager distributes exchange leads; agent self-claim is prohibited.


## 9. Proposed canonical buyer-stage dictionary (2026-12-12; not yet approved)

After reconciling the owner-confirmed operating process with the two lifecycle drafts, the recommended sales funnel is:

`new → first_contact → qualification → property_selection → presentation → decision → booking → contract`

| Stage | Entry evidence | Notes |
|---|---|---|
| `new` | Lead accepted; source, received time and request captured | Manager assignment alone does not advance stage |
| `first_contact` | First outbound attempt recorded with outcome | No-answer remains here; no two-way contact is inferred |
| `qualification` | Two-way contact; buyer agrees to discuss request; structured needs/criteria captured | Reuse existing qualification fields; qualification outcome remains a separate dimension |
| `property_selection` | Shortlist linked; at least one option checked against current available facts | Store verification source/time for material facts |
| `presentation` | At least one suitable option actually presented or a viewing conducted; feedback recorded | A merely scheduled viewing is not completion evidence |
| `decision` | Comparison/questions/objections and outcomes recorded; buyer selects an option or agrees a reservation next step | Replaces the narrower `negotiation` label |
| `booking` | Canonical booking/deal record confirms property reservation | Booking is not commercial won |
| `contract` | Contract preparation/signing process is underway with recorded evidence/milestones | Signed contract is the existing owner-confirmed trigger for commercial won |

**Process mapping:** operating-process stages New request, First contact, Needs discovery, Search and shortlist, Presentation/viewing, Decision support, Reservation, Transaction map to the above eight stages. Completion and aftercare is post-sale service, not another active sales-funnel stage. Viewing is an activity/event within presentation; negotiation is represented within decision support.

**Transition controls:** no time/message/task/assignment-driven auto-advance; next-stage entry requires recorded outcome evidence. Backward movement requires a separate reasoned command and audit. Paused/unassigned/assigned/inactive_exchange work states do not alter stage. Exchange reassignment preserves stage. Booking cancellation requires an explicit evidence-based return to decision or property_selection.

This dictionary is a recommendation, not an owner-approved enum. D-INT-06 remains partially approved; no schema, API mutation, Kanban or automation work is authorized by this proposal.


## 10. Stage vocabulary reconciliation detail

The lifecycle proposal and buyer CRM lifecycle draft now use the same proposed eight-stage dictionary. The earlier labels `showing` and `negotiation` were removed as separate stages: viewing is an activity/event within `presentation`; negotiation is handled within `decision`. The older `intake/search/reservation/transaction/aftercare` labels were aligned to `new/property_selection/booking/contract`, with aftercare explicitly moved to a separate post-sale service process.

A key operational correction is recorded: manager assignment does not advance the sales stage. A newly accepted lead remains at `new` until the first outbound attempt is recorded. A missed call does not prove two-way contact and cannot advance to qualification.

This dictionary is still PROPOSED and awaits explicit owner approval. The update reconciles documents; it does not authorize implementation.


## 11. Commercial closure and work-state reconciliation (2026-12-12; proposed)

A focused source audit compared the buyer operating process, buyer CRM lifecycle draft, candidate Event Core schema and Local Admin status validation. The current legacy shape is not canonical: `key_leads.status` is free text, `qualification_status` defaults to `pending`, `disqualification_reason` is free text, Local Admin accepts `new / in_progress / qualified / closed`, and older process drafts use `unassigned / active / paused / inactive_exchange / closed / completed`. No production DB inventory was run.

Recommended separation:
- Commercial outcome: `open / won / lost`; `won` only with signed-contract evidence; `lost` requires a controlled reason.
- Work state: proposed `unassigned / active / paused / inactive_exchange`; avoid persisting `assigned` when it duplicates current owner. Consider deriving `unassigned` and `active` from owner + pause/exchange markers.
- Qualification: conceptually `pending / qualified / disqualified`; exact values/reasons remain unapproved.
- Contact restriction: separate from qualification and commercial outcome; do-not-contact immediately blocks outbound contact and never routes to exchange.
- Assignment: current owner plus append-only history; never a stage transition.

Proposed close reasons include buyer_declined, request_no_longer_relevant, chose_alternative, budget_or_financing_unavailable, no_matching_inventory, service_scope_mismatch, duplicate_request, invalid_contact and do_not_contact. This taxonomy is not approved. Unreachable is not lost (it remains open in manager-controlled inactive exchange); paused is not closed; duplicate is administrative; cancelled booking is not automatically lost; completed is not won without signed-contract evidence.

Legacy mapping is explicitly non-deterministic for `in_progress`, `qualified`, `closed` and `completed`. Unknown/contradictory records require manual review. The read-only production inventory has not been run. Detailed proposal: `docs/research/KEY_OS_LEAD_CLOSURE_AND_WORK_STATE_PROPOSAL_2026-12-12.md`.

**Status:** research/proposal only. D-INT-06 remains PARTIALLY APPROVED. No enum, stage dictionary, close reason, contact restriction, permission, legacy mapping, migration or mutation is approved by this update.


## 12. Owner decision — commercial outcome and close-reason baseline (2026-12-12)

The owner approved the following as the canonical design baseline:

- Commercial outcomes: `open / won / lost`; `won` only after verified signed-contract evidence; `lost` requires a controlled reason.
- Close-reason keys: `buyer_declined`, `request_no_longer_relevant`, `chose_alternative`, `budget_or_financing_unavailable`, `no_matching_inventory`, `service_scope_mismatch`, `duplicate_request`, `invalid_contact`, `do_not_contact`.

This is a scoped approval of vocabulary and business meaning for further design. It does not approve the eight-stage sales dictionary, qualification outcome enum, work-state persistence/derivation, contact-restriction field/API, reopen/correction rules, D-INT-04/D-INT-05 permissions, legacy mapping, migration, lifecycle mutation commands, Kanban actions or automation. The special boundaries in proposal §4 remain binding: unreachable stays open in manager-controlled exchange; duplicate is an administrative disposition; do-not-contact is a hard contact restriction and never exchange eligibility; no matching inventory is terminal only when the buyer declines waiting or broader criteria.

D-INT-06 remains **PARTIALLY APPROVED**. Production read-only legacy inventory has not been run. No implementation is authorized by this decision.


## 13. Qualification model — proposed, owner decision pending (2026-12-12)

Reuse existing Event Core fields `qualification_status` and `disqualification_reason`; do not add a new aggregate or duplicate field. Proposed outcomes: `pending` (insufficient verified information), `qualified` (service-scope fit established and buyer requirements sufficiently understood), `disqualified` (confirmed mismatch with agency scope or an objective eligibility rule).

Proposed disqualification reasons: `outside_service_area`, `unsupported_property_type`, `unsupported_transaction_type`, `below_minimum_budget` (only if an explicit agency minimum policy exists), `other_service_scope_mismatch` (written explanation + manager review). These are not approved values. Lack of current matching inventory is not disqualification; it belongs to inventory/close handling. Buyer refusal is a commercial close reason; unreachable remains pending/open and affects only exchange handling; duplicate, invalid contact and do-not-contact are administrative/contact controls, not fit reasons.

A disqualified outcome requires one reason. Pending has none. Qualified requires recorded two-way contact and enough service/property/transaction criteria to establish fit. Qualification changes do not automatically close the lead, move sales stage, alter work state or change assignment. Corrections of a prior disqualification require a reason and audit. Existing schema defaults are evidence of field presence only; no production value inventory has been run.


## 14. Qualification model reconciled with company philosophy (2026-12-12)

The company operating brief `docs/strategy/source/Выжимка_KEY.md` defines focus as new-builds and cooperation with developers, excluding secondary-market transactions and private sellers. It assigns KEY the traffic/operations/CRM/Academy/standards/analytics/support layer; agents own buyer qualification, KЭВ, financial qualification, selection/presentation/viewings/ethical objections/official-terms negotiation/booking/coordination; developers own authoritative product and commercial terms.

Qualification therefore measures service fit and readiness for responsible selection, not buyer value or propensity to purchase. Proposed outcomes remain `pending / qualified / disqualified`. Candidate disqualification reasons: `secondary_market_request`, `private_seller_request`, `unsupported_transaction_type`, `other_company_scope_mismatch` (written explanation; manager review). These are not approved enum values. Voronezh is the target city but not yet a formal hard service-area boundary. Financial qualification is required as part of buyer discovery, but no minimum budget is specified; do not invent one or use budget as an automatic disqualification rule. No matching inventory is not itself disqualification. Unreachable stays pending; buyer refusal is a commercial close reason; duplicate/invalid contact/do-not-contact are separate controls.

The prior proposed keys `outside_service_area`, `unsupported_property_type` and `below_minimum_budget` are withdrawn because the cited company philosophy does not establish those rules. No lifecycle implementation or schema changes are authorized.


## 10. Financial qualification design reconciliation (2026-12-12)

The new proposal `docs/research/KEY_OS_BUYER_FINANCIAL_QUALIFICATION_DESIGN_2026-12-12.md` is research only. It follows the company philosophy: no minimum budget or financial threshold exists in the approved source, and financial qualification must not become automated rejection or buyer scoring.

Source inspection confirms candidate migration 024 already stores buyer search requirements: `budget_min/max`, `payment_methods`, `mortgage_preferred`, `desired_move_in`, `notes`. The current model is useful but incomplete for provenance and financing readiness. A preference flag must not be interpreted as application/approval. The schema also has lead-level qualification fields, but financial readiness must not be placed in `qualification_status` or `disqualification_reason`.

Proposed default: no new table, aggregate, enum, score or migration. Capture the minimum relevant buyer-stated facts through existing requirement fields and interaction/audit context, mark unknowns explicitly, and defer any structured extension until a concrete operating need, privacy/access policy and owner approval exist. No implementation authorized.



## 15. Owner correction — unified qualification and showings as the key funnel stage (2026-12-12)

**SUPERSEDES THE PREVIOUS SECTION 15.** The owner clarified the intended operating model:

1. **Qualification and financial qualification are one combined qualification process.** Do not create two separate funnel stages, modules, aggregates or parallel CRM concepts. Financial context is part of understanding the buyer's request and preparing a responsible property search. Collect progressively, only what is relevant; no minimum budget threshold, scoring or automatic rejection.
2. **КЭВ is not a separate CRM funnel stage.** It is part of the agent's qualification/discovery work and should not become a standalone status, entity or mandatory screen. Preserve the substance of understanding the client's task/value in the conversation and the existing interaction/qualification context without multiplying entities.
3. **Showings (встреча/показ) are the key stage of the sales funnel.** This is the central conversion milestone to design, operate and measure. The source strategy explicitly summarizes the funnel as `заявки → квалификация → встреча/показ → бронирование → сделка`.

Therefore, the canonical high-level funnel for further design is:

`Заявка → Квалификация (включая финансовый контекст и КЭВ) → Встреча/показ → Бронирование → Сделка`.

The detailed source journey (selection, presentation of ЖК/apartment, showing, objections, comparison and negotiation) describes activities and substeps within the buyer journey; do not automatically turn every activity into a persisted CRM stage. In particular, selection and presentations prepare the buyer for the key showing stage; they are not reasons to multiply top-level funnel statuses without evidence of a separate management need.

**Design priority:** define the operational contract for the combined qualification process and, above all, the showing stage: entry criteria, responsible agent actions, what constitutes a held showing versus a scheduled/no-show/cancelled event, client feedback, next step, CRM evidence, manager visibility, quality standards and conversion metrics. Keep booking and signed-contract deal outcome distinct; `won` remains only after verified signed contract.

This owner correction supersedes the earlier statement that КЭВ and financial qualification are distinct consecutive funnel stages. The earlier eight-stage proposal remains withdrawn. This decision authorizes the conceptual funnel above for product design only; exact CRM fields/enums, stage transitions, KPI formulas, permissions, migration, API/UI mutation and automation remain unapproved. No code/schema changes are authorized.

## Superseding assignment decision — scope boundary — 2026-12-30

The historical statement that new leads always enter a common unassigned queue and automatic distribution is out of scope is superseded for signed provider-webhook intake: the owner approved equal-turn round-robin for new inbound leads and the implementation currently assigns only `signed_provider_webhook` leads. The owner decision record retrieved for this implementation does not explicitly settle whether manager-created/manual lead intake is also included. That scope remains OPEN; do not infer inclusion or exclusion. The existing manager assignment command remains available for unassigned leads and reassignment. See Release Control MVP-06 and merged PR #479.

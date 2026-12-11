# KEY OS Integration Decision Register

Status labels: `OPEN` = requires owner decision; `PROPOSED` = safe draft, not approved; `PARTIALLY APPROVED` = only the explicitly recorded scope is approved; remaining details stay gated; `BLOCKED` = implementation must not proceed until resolved.

| ID | Decision | Status | Proposed default | Why it matters |
|---|---|---|---|---|
| D-INT-01 | Canonical lead/contact/task/audit entities | BLOCKED | One canonical entity/table per concept; migrate rather than duplicate | Prevent split-brain records and divergent histories |
| D-INT-02 | Session/authentication owner | BLOCKED | Trusted host session resolver + authoritative user lookup | No CRM routes without trustworthy principal |
| D-INT-03 | Manager visibility | APPROVED (2026-10-25) | All leads within the manager's active organization; never across organizations | Explicit owner decision: company-wide visibility is required; tenant isolation remains mandatory |
| D-INT-04 | Agent visibility | PROPOSED | Assigned leads and explicitly related entities only | Reduce cross-agent PII exposure |
| D-INT-05 | Assignment | OPEN | Active agent membership in same organization; authorized supervisor only | Prevent assignment to arbitrary/inactive user IDs |
| D-INT-06 | Lead lifecycle dimensions and transitions | PARTIALLY APPROVED (2026-12-12) | Owner approved the conceptual separation of (1) commercial outcome, (2) operational work state, (3) sales journey stage, (4) qualification outcome and (5) responsible agent/assignment. Exact enum values, transition graph, reasons, permissions, legacy mapping and mutation contract remain OPEN/PROPOSED. `won` only after signed contract; booking is not won. No lifecycle migration/mutation until remaining gates and legacy inventory are approved. | Prevent one overloaded status from conflating sales progress, work availability, qualification and ownership. See `docs/research/KEY_OS_LEAD_LIFECYCLE_DECISION_RECONCILIATION_2026-12-12.md` and the lifecycle proposal. |
| D-INT-07 | Contact dedupe/conflicts | PROPOSED | Org-scoped matching; do not overwrite conflicting populated values without review | Preserve trusted client data |
| D-INT-08 | Interaction + task + audit atomicity | PROPOSED | One transaction when created as one workflow | Avoid incomplete history / lost next step |
| D-INT-09 | Audit readers and fields | OPEN | Append-only; minimal necessary metadata; separate permissions | Audit is sensitive data too |
| D-INT-10 | Data retention/export/deletion | BLOCKED | No production PII until policy approved | Legal/privacy/operational risk |
| D-INT-11 | Voice processing consent and provider | BLOCKED for real data | Explicit consent; secrets server-side; separate browser/device gate | Audio/transcripts can contain sensitive PII |

No row or sub-scope is considered approved without explicit owner confirmation. Partial approvals authorize only the exact scope recorded in the row and its linked decision note.


## D-INT-06 scoped owner decision — commercial closure vocabulary (2026-12-12)

**APPROVED as design baseline only:** commercial outcome values `open / won / lost`; `won` only after an authorized manager confirms signing based on a trusted developer status and signed date; a file copy is optional evidence, not a prerequisite; `lost` requires a controlled reason. Approved close-reason keys: `buyer_declined`, `request_no_longer_relevant`, `chose_alternative`, `budget_or_financing_unavailable`, `no_matching_inventory`, `service_scope_mismatch`, `duplicate_request`, `invalid_contact`, `do_not_contact`.

This scoped approval does not finalize D-INT-06 or authorize schema/migration/API/UI implementation. Eight-stage sales dictionary remains proposed; qualification outcomes, work-state persistence/derivation, contact-restriction implementation, reopen/correction policy, permissions, legacy mapping and production read-only inventory remain open. Unreachable remains open in manager-controlled exchange; do-not-contact is a hard restriction and never routes to exchange. D-INT-06 overall status remains PARTIALLY APPROVED.


## D-INT-06 qualification sub-decision — PROPOSED (2026-12-12)

Reuse existing `qualification_status` and `disqualification_reason`; no new qualification aggregate or duplicate field. Proposed outcomes: `pending / qualified / disqualified`. Proposed disqualification reason keys: `outside_service_area`, `unsupported_property_type`, `unsupported_transaction_type`, `below_minimum_budget` (conditional on explicit agency policy), `other_service_scope_mismatch` (written explanation and manager review). These values and rules are not owner-approved. Qualification describes service-scope fit, not buyer intent or likelihood to purchase. No matching inventory, buyer refusal, unreachable, paused, duplicate, invalid contact and do-not-contact are not qualification reasons. Qualification must not implicitly close a lead, advance stage or alter work state/assignment. See `docs/research/KEY_OS_LEAD_CLOSURE_AND_WORK_STATE_PROPOSAL_2026-12-12.md` §6.


## D-INT-06 qualification proposal corrected against company philosophy (2026-12-12)

Source of business scope: `docs/strategy/source/Выжимка_KEY.md`. Company focus: new-builds and developer cooperation; not secondary-market transactions or private sellers. The agent performs qualification, KЭВ and financial qualification as part of the buyer journey. Financial qualification is not a minimum-budget gate: no hard budget threshold is stated. Voronezh is the target city but no formal hard geographic exclusion rule is stated.

Proposed outcomes (not approved): `pending / qualified / disqualified`. Candidate reason keys (not approved): `secondary_market_request`, `private_seller_request`, `unsupported_transaction_type`, `other_company_scope_mismatch` (written explanation + manager review). No current matching inventory is not itself disqualification. The earlier speculative reason keys `outside_service_area`, `unsupported_property_type`, `below_minimum_budget` are withdrawn. Do not infer stage, commercial closure, work state or assignment from qualification. No implementation authorized.


## D-INT-06 financial qualification sub-decision — PROPOSED (2026-12-12)

Financial discovery is part of the buyer journey, but no minimum budget, income, down-payment or monthly-payment threshold is established by the company philosophy. It must not be an automatic disqualification gate, lead score or conversion prediction. Candidate migration 024 already contains `budget_min/max`, `payment_methods`, `mortgage_preferred`, `desired_move_in` and `notes` on buyer requirements. Reuse where semantics fit; do not add a new finance aggregate, readiness enum or columns at this stage. Unknown and buyer-declined disclosure remain valid. Distinguish buyer-stated facts from current official bank/developer confirmation; `mortgage_preferred` is not mortgage approval. Detailed design: `docs/research/KEY_OS_BUYER_FINANCIAL_QUALIFICATION_DESIGN_2026-12-12.md`. This is a proposal only; owner approval and privacy/field-contract review remain open; no implementation authorized.


## D-INT-06 — Local Admin financial qualification copy (OWNER APPROVED, 2026-12-12)

Owner approved the minimal UI-only clarification in the existing lead → «Подбор» panel. Budget is explicitly a buyer-stated property-search range, planned funding route and mortgage preference are labelled accurately, notes carry provenance/privacy guidance, and property matching is distinguished from financial readiness. No new fields, schema, API, score, enum or migration. Implementation: `apps/local-admin/public/app.js`. This approval does not approve the broader financial qualification standard, structured readiness states or collection of sensitive evidence. Static review only; no tests/Actions.


## D-INT-06 — owner clarification: КЭВ is a distinct sales-funnel stage (2026-12-12)

**APPROVED PRINCIPLE:** КЭВ is a key, distinct stage of the buyer sales journey. It must not be collapsed into generic qualification, a notes field or financial qualification.

The authoritative source journey in `docs/strategy/source/Выжимка_KEY.md` places the sequence as `Lead → Contact → Qualification → КЭВ / задача клиента → финансовая квалификация → подбор новостроек → ...`. Qualification, КЭВ and financial qualification are separate consecutive parts of the journey. The previously proposed eight-stage dictionary that omitted КЭВ and financial qualification is withdrawn as incomplete and must not be used as the canonical CRM funnel.

This approval establishes only the distinct-stage principle. Exact stage count, names/enums, entry/exit evidence, transition rules, CRM capture, KPIs, permissions, migration and runtime/UI implementation remain open. No schema/API/UI/automation change is authorized. See section 15 of `docs/research/KEY_OS_LEAD_LIFECYCLE_DECISION_RECONCILIATION_2026-12-12.md`.


## D-INT-06 — owner correction: qualification unified; showing is the key funnel stage (2026-12-12)

**SUPERSEDES the prior KЭВ distinct-stage clarification.** Owner decision for the product model:

- Qualification and financial qualification form **one combined qualification process**. Do not create separate funnel stages, modules, aggregates or duplicated CRM concepts.
- КЭВ is **not** a separate CRM funnel stage; it belongs within the agent's qualification/discovery work.
- **Встреча/показ is the key sales-funnel stage** and the central milestone for operating standards, management visibility and conversion analysis.
- Canonical high-level funnel for further design: `Заявка → Квалификация (КЭВ и финансовый контекст внутри) → Встреча/показ → Бронирование → Сделка`.

This follows the strategy source's summary funnel `заявки → квалификация → встреча/показ → бронирование → сделка`. Selection, ЖК/apartment presentation, objections, comparison and negotiation are activities/substeps in the client journey; do not create a top-level CRM status for each without a demonstrated management need.

The approval is conceptual only. Exact CRM enum/fields, entry/exit evidence, showings lifecycle (scheduled/held/no-show/cancelled), KPI formulas, permissions, migration, API/UI mutations and automation remain open. No schema/API/UI/automation change is authorized. See section 15 of `docs/research/KEY_OS_LEAD_LIFECYCLE_DECISION_RECONCILIATION_2026-12-12.md`.


## D-INT-06 — owner decision: showing is the key sales-funnel stage (2026-12-12)

**APPROVED PRODUCT PRINCIPLE:** The key funnel stage is `Встреча/показ`. Qualification and financial qualification are one combined process; КЭВ is part of qualification/discovery and is not a separate CRM stage or entity. High-level funnel: `Заявка → Квалификация (КЭВ + финансовый контекст) → Встреча/показ → Бронирование → Сделка`.

**SOURCE AUDIT:** Existing Event Core already provides `key_calendar_events`, internal attendees, meeting reminders, `key_interactions`, `key_tasks` and booking/deal links. Reuse these primitives; do not create a second showing/appointment aggregate or calendar. The detailed gaps and proposed minimum contract are in `docs/research/KEY_OS_SHOWING_PROCESS_AND_EXISTING_PRIMITIVES_AUDIT_2026-12-12.md`.

**OPEN / NOT APPROVED:** exact distinction of generic meeting vs showing, event result values (held/no-show/cancelled), buyer attendance evidence, event↔interaction linkage, canonical ЖК/property reference, follow-up completion rules, attribution window and KPI formulas. No schema/API/UI/migration/automation change is authorized until these semantics are reviewed. Static audit only; no tests/Actions/runtime.


## D-INT-06 signed-contract confirmation clarification — OWNER APPROVED (2026-12-11)

For the agency's own operating model, the developer's legal team owns legal document preparation, review and registration. KEY OS records the commercial milestone when an authorized manager confirms the developer's signing status and records the signing date. A copy of the signed contract may be retained as optional evidence only where the agency has a legitimate operational need. Mandatory contract upload and mandatory manager review of each attachment are not required. Any retained file still must pass the existing technical security gate before download. This clarifies the evidence method without changing the owner-approved rule that booking is not won and signed contract is the win milestone.

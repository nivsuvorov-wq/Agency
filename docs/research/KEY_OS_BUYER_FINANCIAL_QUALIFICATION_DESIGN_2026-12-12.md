# KEY OS — buyer financial qualification design

**Date:** 2026-12-12  
**Status:** RESEARCH / PROPOSED — not owner-approved; no schema, API, UI or workflow implementation authorized  
**Scope:** practical financial discovery during the new-build buyer journey; no budget-based disqualification or credit scoring.

## 1. Purpose and boundary

Financial qualification helps the agent understand which new-build options and transaction paths are realistic for the buyer, what must be verified, and what the next useful action is. It is a service conversation, not a gate that decides whether a person is valuable, worthy of service or likely to convert.

The KEY philosophy does not define a minimum budget, income threshold, minimum down payment, maximum monthly payment, or geographic hard exclusion. None may be invented in CRM logic. A buyer whose available funds do not match a current listing remains a buyer whose options, timing, financing path or criteria may need to be discussed.

The agent is not the lender and must not represent an indicative calculation, preliminary conversation or agent assumption as bank approval or a developer commitment. Mortgage products, rates, subsidies, payment schedules, prices and promotions must be confirmed from current official bank/developer sources before being presented as facts.

## 2. Minimum useful financial picture

Collect naturally, progressively and only to the extent relevant to the buyer's request:

1. **Comfortable total purchase range** — the range the buyer is considering, not an agent-imposed affordability verdict. Record as a buyer-stated range and preserve unknown when not provided.
2. **Funding route** — own funds/cash, mortgage, installment plan, mixed funding, sale of another property, or not yet decided. The list is descriptive, not a ranking.
3. **Own funds / initial contribution** — whether the buyer expects to use own funds and the approximate amount/range only if relevant and the buyer is comfortable sharing it. Do not infer this from a stated total budget.
4. **Mortgage readiness, if applicable** — not started, considering, application submitted, preliminary decision/approval received, declined, expired/needs refresh, or unknown. The exact bank, amount, validity and conditions are recorded only when useful and voluntarily disclosed; the agent must distinguish preliminary from final approval.
5. **Acceptable payment burden and constraints** — the buyer's own view of a comfortable monthly payment and material constraints (existing obligations, timing of income, co-borrower/participant, preferred term) only when needed to compare a financing path. Do not request exhaustive income/debt details by default.
6. **Timing and dependency** — when the buyer hopes to purchase and whether the purchase depends on mortgage approval, sale of another asset, savings accumulation, developer installment terms or another event.
7. **Evidence / confidence** — for each material statement distinguish buyer-stated, document/source-confirmed, agent estimate and unknown; note when and from which source a fact was checked.

Not every lead needs all seven items before search. The minimum depends on the chosen payment route and the decision the buyer is trying to make. Do not turn this list into a mandatory long intake form.

## 3. Conversation sequence

Suggested progression:
- Ask what overall purchase range the buyer is considering and how they arrived at it.
- Ask how the purchase is expected to be funded.
- If mortgage is relevant, ask whether the buyer has started the process and what status they have received; clarify whether it is preliminary or final and whether it is still valid.
- Ask about own contribution and comfortable monthly payment only when these facts affect the shortlist or comparison.
- Clarify important timing dependencies and who participates in the financial decision, without assuming household structure.
- Summarize what is known, what remains unknown, and the next step the buyer agrees is useful.

The agent should explain why a question matters, accept “не готов обсуждать” or “пока не знаю”, and continue with the information available. Do not pressure the buyer to disclose private financial details.

## 4. CRM capture and existing model

### Existing source-backed fields

The current candidate already has `key_buyer_requirements` (migration 024) with:
- `budget_min` / `budget_max`;
- `payment_methods`;
- `mortgage_preferred`;
- `desired_move_in`;
- `notes`.

The repository validates non-negative ranges and stores one current requirement profile per lead. These fields are sufficient for a first structured search brief, but they do **not** fully represent financial readiness, source/provenance, approval validity, own contribution, comfortable monthly payment or confidence. `mortgage_preferred` is a preference flag, not proof of mortgage application or approval.

The lead schema separately has `qualification_status` and `disqualification_reason`; neither should be overloaded with financial readiness. Existing interaction and audit records can preserve conversation outcomes and changes, subject to the existing privacy and access gates.

### Proposed minimum capture mapping

| Information | Initial handling |
|---|---|
| Buyer-stated purchase range | Existing `budget_min/max`, if buyer supplies a range; do not manufacture a range from one number |
| Funding route | Existing `payment_methods`; normalize only after an approved controlled vocabulary review |
| Mortgage preference | Existing `mortgage_preferred`; never interpret as approval |
| Desired purchase/move timing | Existing `desired_move_in` only if its semantics match the actual date; otherwise retain timing in the interaction/next step pending field-contract review |
| Own contribution, monthly comfort, application status, approval amount/expiry, dependencies | Do not add columns now; record only the minimum relevant context in the existing interaction/requirement note with provenance, or leave unknown. A structured extension requires a separate demonstrated use case and privacy review. |

A buyer requirement is currently one mutable row per lead. Changes should be recorded through existing audit history; a dedicated version/history aggregate is not justified yet. The evidence audit notes that version-history behavior is not yet demonstrated end-to-end.

## 5. Financial readiness is descriptive, not a score

Do not introduce a numeric score, traffic-light grade, auto-disqualification or predicted conversion probability.

For manager/agent readability, the following descriptive summary may be useful in the UI, but remains a proposal:
- **Not discussed** — no financial discovery yet.
- **Buyer-stated** — buyer has described a possible range/route; no external confirmation.
- **In progress** — a bank/developer process or a required dependency is underway.
- **Evidence received** — buyer has shared a current approval/offer or other relevant evidence; agent records what it actually confirms and its expiry/conditions.
- **Needs refresh** — evidence expired, changed or no longer matches the selected property/terms.
- **Unknown / buyer prefers not to disclose** — do not treat as negative.

These are not qualification outcomes, lead stages, commercial outcomes or work states. They must not be persisted as a new enum until the owner approves a clear operational need and the existing interaction/requirement model is proven insufficient.

## 6. Agent responsibilities and prohibited shortcuts

Agent:
- asks respectfully and explains relevance;
- records the buyer's words without converting estimates into facts;
- checks official current sources for bank/developer terms;
- marks uncertainty and dates of verification;
- compares viable alternatives and explains trade-offs;
- does not promise approval, rate, discount, installment terms or unit availability without authoritative confirmation;
- agrees a next step when a material fact is missing.

Never:
- disqualify because the buyer's budget is below an invented threshold;
- infer income, down payment, creditworthiness, approval or urgency;
- treat “mortgage preferred” as “mortgage approved”;
- treat a preliminary approval as final or assume it remains valid;
- store identity documents, bank statements, account/card data or detailed debt schedules in free-text CRM notes;
- ask for sensitive financial evidence before it is necessary for the next transaction step;
- use financial data for automated lead scoring or discriminatory prioritization.

## 7. Completion criterion for qualification-stage discovery

Financial discovery is sufficiently complete for the next step when the agent can explain:
- what purchase range and funding route the buyer has actually stated (or that these remain unknown);
- which material financing facts are confirmed versus unconfirmed;
- which constraints/dependencies affect the search;
- what options can responsibly be searched or compared now;
- what the next action is, who owns it and when it is due.

This does not require a mortgage approval, disclosure of income, or a fully verified affordability calculation before the agent can begin a useful property search.

## 8. Open decisions / gates

1. Owner approval of the financial discovery standard and its privacy boundaries.
2. Confirm whether `budget_min/max`, `payment_methods`, `mortgage_preferred`, `desired_move_in` and `notes` semantics match the actual Local Admin form and buyer conversation.
3. Decide whether the descriptive readiness summary is useful enough to warrant structured capture; default is **do not add it**.
4. If structured finance evidence is later required, define source, verification timestamp, expiry, access policy, retention and deletion before schema work.
5. Confirm whether monthly payment comfort and own contribution belong in structured fields or remain in interaction notes for the first operating release.

No schema migration, API command, UI change, automation, scoring or production data access is authorized by this proposal.


## 9. Local Admin UI source audit (2026-12-12)

The current agent path is the existing lead record → **«Подбор»** tab → buyer requirement form. It already captures budget range, free-text payment methods, mortgage preference, desired move-in date and notes. The form saves through the existing buyer-matching endpoint; no separate finance page is needed.

Semantics are currently ambiguous: budget is a property-search criterion, not verified affordability; mortgage is a preference boolean, not an application/approval status; payment methods are free text; desired move-in is not necessarily purchase/financing date; notes have no provenance/privacy guidance. The displayed matching percentage concerns property criteria (city/district/budget/rooms/area), not buyer financial readiness.

A minimal UI-only proposal is recorded in `docs/research/KEY_OS_BUYER_FINANCIAL_QUALIFICATION_LOCAL_ADMIN_UI_AUDIT_2026-12-12.md`: clarify labels and helper text, add safe note guidance, and explicitly label the matching percentage. No new tab, fields, enum, score, API or schema. This remains pending owner approval; no code was changed.


## 9. UI copy implementation status (2026-12-12)

The owner approved the minimal UI-only clarification in the existing Local Admin «Подбор» panel. It is implemented in `apps/local-admin/public/app.js`: budget is labelled as purchase-cost range with buyer-stated/search-criteria helper; payment method and mortgage preference labels are clarified; mortgage helper distinguishes preference from application/approval; notes include provenance and privacy guidance; property match is labelled as criteria match and its percentage was removed from the add-to-shortlist button. No new fields, schema, API or backend behavior were introduced.

This approval applies to the UI copy only. The broader financial discovery standard, any structured readiness summary and any future collection of sensitive evidence remain subject to separate review. Static source review only; tests and Actions were not run.


## 10. Owner correction — financial discovery belongs inside unified qualification (2026-12-12)

The owner clarified that **qualification and financial qualification are one combined process**, not separate sales-funnel stages. This document must be read as a supporting discovery standard within the single Qualification stage, not as a separate stage/module/aggregate. КЭВ/client task discovery is also part of this combined agent conversation; it is not a separate CRM stage.

The combined qualification process should establish service-scope fit, client task and motivation (КЭВ), property requirements, purchase range/funding route, relevant financing constraints and timing, while respecting unknowns and buyer privacy. The agent gathers financial context progressively and only as it affects the next useful step. No minimum budget, income, down-payment or monthly-payment threshold may be invented; financial context must not become an automatic rejection gate, score or conversion prediction.

The key funnel stage is **встреча/показ**, after qualification and preparation/selection. It is the central operating and conversion milestone. The high-level funnel is `Заявка → Квалификация (КЭВ + финансовый контекст) → Встреча/показ → Бронирование → Сделка`.

Do not create a separate financial-qualification status, tab, entity, readiness aggregate or mandatory long intake form. Reuse the existing buyer requirement profile and interaction/audit context; the already implemented Local Admin copy clarification remains valid. Any future structured additions require evidence that the existing model cannot support a concrete agent/manager workflow.

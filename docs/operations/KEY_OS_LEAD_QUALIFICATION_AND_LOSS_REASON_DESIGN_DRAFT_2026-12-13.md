# KEY OS — квалификация лидов и причины отказов/потерь

**Версия:** 0.1  
**Дата:** 2026-12-13  
**Статус:** DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR SCHEMA OR RUNTIME  
**Scope:** lead qualification, disqualification, lead close outcomes, deal loss reasons, analytics semantics.

## 1. Цель и границы

Определить единый, доказательный процесс квалификации покупательского обращения и фиксации причин, по которым агентство не продолжило работу или не завершило сделку. Цель — повысить качество обработки, достоверность воронки, KPI агентов и маркетинговой аналитики.

Не создавать новый CRM lifecycle или параллельный справочник статусов. Использовать отдельные измерения:
1. operational lifecycle status — текущее состояние обработки лида;
2. journey stage — этап покупательского пути;
3. qualification_status — оценка соответствия обращения критериям агентства;
4. close outcome/reason — почему обработка лида завершена;
5. deal outcome/loss reason — чем закончилась конкретная сделка.

Один контакт может иметь несколько обращений и сделок. Квалификация относится к конкретному lead/request, а не навсегда к человеку.

## 2. Существующая база и подтверждённые ограничения

Статически прочитаны текущие candidate files и документы:
- `apps/event-core/server/sql/001_init.sql`: `key_leads.qualification_status` (default `pending`) и `disqualification_reason` уже существуют в базовой схеме candidate tree; в этом файле нет подтверждённого полного reason constraint.
- `apps/event-core/server/src/lead-scope-repository.mjs`: scoped lead list/detail read models возвращают qualification fields.
- `docs/operations/KEY_OS_BUYER_CRM_LIFECYCLE_CONTRACT_DRAFT_v0.1.md`: отдельные lifecycle statuses, journey stages и close reasons уже определены как draft.
- `docs/operations/KEY_OS_BUYER_OPERATING_PROCESS_DRAFT_v0.1.md`: manager manually assigns new requests; every meaningful interaction needs an outcome and next step; no AI qualification or automatic distribution before basic discipline is stable.
- Roadmap §6T: qualification field is currently unwired; manual creation leaves default; manager details command does not allow qualification fields; Local Admin workspace has no qualification control; no dedicated mutation command or qualification audit event was found in the reviewed source.

Candidate source paths are isolated and do not prove active production wiring. No database constraint, action policy, UI write path or runtime acceptance was verified in this design pass.

## 3. Four dimensions — never collapse them

### 3.1 Operational lifecycle status

Reuse the existing lifecycle draft:
- `unassigned`
- `active`
- `paused`
- `inactive_exchange`
- `closed`
- `completed`

A lead can be unqualified and still active while discovery is in progress. A lead can be qualified and later paused, closed, completed or moved to inactive exchange. Qualification does not automatically close, reassign, pause or exchange a lead.

### 3.2 Journey stage

Reuse current buyer journey stages:
`new → first_contact → qualification → property_selection → presentation → decision → booking → contract`.

Stage records progress, not quality. Reaching the qualification stage does not mean the lead is qualified. A missed call does not qualify a lead or establish two-way contact.

### 3.3 Qualification state

Reuse existing field `qualification_status`; proposed minimal allowlist:
- `pending` — not yet assessed or evidence is insufficient;
- `qualified` — genuine/current request, service fit and actionable buyer need have been established;
- `disqualified` — evidence shows the request is not serviceable or buyer explicitly declines further qualification.

Do not add scoring bands (hot/warm/cold), AI score or a numeric lead score in this slice. Qualification is an explicit business judgement backed by recorded facts, not an inferred status.

### 3.4 Close outcome and deal loss

A closed lead uses the existing structured `close_reason` draft taxonomy. A deal that was created/booked and later failed uses a separate deal-level `loss_reason`, owned by the deal lifecycle. Do not store deal loss in lead `disqualification_reason` and do not equate every closed lead with a lost deal.

## 4. Qualification criteria — minimum viable, not a questionnaire

Qualification should establish enough evidence to decide whether the agency can help and what the next meaningful action is. Capture only facts relevant to the specific request:

- buyer's purpose / transaction intent (own residence, investment, other / unknown);
- property or product need (new-build, residential complex/area, unit type/rooms or stated preferences);
- budget range and currency, or explicit `not_provided` / `unknown`;
- financing path (cash, mortgage, other, unknown); approval status only when buyer has explicitly stated it and evidence/source is recorded;
- desired timing (now, within a stated period, exploratory, unknown);
- decision participants/constraints when volunteered and relevant;
- current contactability and buyer-confirmed interest;
- agreed next action and due date.

Each fact needs a provenance state: `buyer_stated`, `document_verified`, `agent_observed`, `unknown`, or `not_provided`. Do not treat agent assumptions as buyer facts. Do not invent budget, mortgage approval, urgency or decision authority. Store currency and amount together; never infer currency from locale.

A lead may be qualified with some optional unknowns if the core service fit and actionable next step are established. Required minimum fields and thresholds are owner-configurable and must be approved before enforcement. Do not block a useful first conversation with a long mandatory form.

## 5. Disqualification reason taxonomy

Existing `disqualification_reason` is a text field in the inspected base schema. Proposed controlled reason keys (subject to owner approval):
- `outside_service_scope` — request/product/service is outside the agency's approved scope;
- `budget_mismatch_confirmed` — buyer-confirmed budget cannot be matched after reasonable alternatives;
- `financing_not_viable_confirmed` — financing path is explicitly confirmed as unavailable/not viable, not merely unapproved or unknown;
- `requirements_unserviceable` — explicit buyer requirements cannot be served by available/approved inventory or agency capability;
- `buyer_declined_qualification` — buyer explicitly declines further qualification/service;
- `other` — requires concise factual explanation.

Do NOT use these as disqualification reasons:
- `unreachable` — remains pending and follows the three-distinct-days inactive-exchange rule;
- `invalid_contact` — data/contact validity and existing close reason;
- `duplicate_request` — identity/request deduplication and existing close reason;
- `do_not_contact` — consent/contact restriction and existing close reason; never send to exchange;
- `not_relevant` / `buyer_declined` after qualified work — existing close outcomes, not proof the lead was never qualified;
- no response to one or more calls, no budget disclosure, lack of mortgage approval, or no immediate purchase date — not sufficient evidence to disqualify.

Qualification/disqualification reason keys and the existing text-field compatibility strategy remain owner-review items; do not write new values or migrate historical strings. This open qualification taxonomy is separate from the owner-approved nine-key lead commercial lost-reason design baseline recorded in the 2026-12-12 lifecycle proposal and carried into `KEY_OS_LEAD_LIFECYCLE_CONTRACT_DRAFT_2026-12-13.md`. The separate deal-level loss-reason taxonomy in §6 below also remains proposed, not approved. Do not merge these three reason domains into one enum or field.

## 6. Close reasons vs disqualification vs deal loss

### Lead close reason

Reuse the existing lifecycle draft:
- `not_relevant`
- `not_a_fit`
- `do_not_contact`
- `invalid_contact`
- `duplicate_request`
- `buyer_declined`
- `other` (explanation required)

A lead closed as `buyer_declined` may have previously been `qualified`. Preserve the historical qualification outcome; closing the request does not rewrite it to disqualified.

### Deal loss reason

Proposed separate deal-level taxonomy, not yet implemented or approved:
- `buyer_selected_competitor`;
- `buyer_changed_mind`;
- `property_unavailable_or_terms_changed`;
- `financing_declined_or_failed` (only with buyer-confirmed outcome);
- `contract_or_documentation_issue`;
- `timing_deferred` (deal not currently lost if buyer explicitly agrees to pause);
- `other` (explanation required).

A deal loss must be attached to a canonical deal and an evidenced terminal loss milestone. Booking cancellation, buyer pause, lender delay, unit unavailability and signed-contract completion are different events. Final deal lifecycle and reason codes need alignment with the canonical deal contract before implementation.

## 7. Qualification command and audit contract

Do not extend generic lead-details update with silent qualification writes. Add a dedicated command only after owner approval. Proposed command inputs:
- lead ID;
- requested qualification state;
- reason key and explanation when disqualifying;
- concise evidence/note reference;
- expected assignment/version token;
- idempotency key.

Authorization proposal:
- assigned agent may qualify/disqualify own currently assigned lead;
- manager may review/correct leads within the finally approved manager scope;
- unassigned/exchange leads cannot be qualified by an agent before claim;
- stale assignment/version must fail with conflict, not overwrite;
- correction/requalification requires explicit reason and stronger manager authorization if the owner chooses that policy.

Every successful transition should append an auditable event containing lead ID, before/after state, reason, evidence reference, actor, timestamp, assignment/version, command/idempotency ID. Do not rely only on mutable `updated_at` or current row state. The authoritative event store and append-only guarantees must be confirmed before choosing the physical write target; the existence of `key_lead_events` alone does not prove that it is the right immutable audit store.

Requalification is allowed only after new evidence or corrected facts, with reason and event. Do not delete the earlier disqualification event. If the buyer starts a materially new request, create/link a new lead according to the canonical lead/contact identity policy rather than resetting the old request.

## 8. Analytics contract

- Qualified lead count: distinct leads whose approved qualification state is `qualified` as of the selected cutoff, grouped by received cohort and with current/historical state semantics clearly labeled.
- Disqualified count: distinct leads with an explicit disqualification event in the period; do not infer from closed status.
- Disqualification rate: disqualified / eligible assessed leads, not all raw inbound leads unless explicitly labeled.
- Lead close reasons: group by close event date and reason; preserve qualification state at close.
- Deal loss rate: lost canonical deals / eligible deal cohort, not closed leads / all leads.
- Qualification-to-booking conversion: cohort of qualified leads with a valid qualification timestamp; numerator uses canonical booking milestone and maturity window.
- Marketing quality: use qualified/mature cohort outcomes only after source attribution is approved; raw UTM observation is not confirmed campaign attribution.
- Agent comparisons require assignment-at-event history and comparable lead mix. Current responsible_user_id alone must not rewrite historical owner attribution.
- Missing reason, no qualification event, ambiguous owner, immature cohort or missing denominator returns not_calculated/not_comparable/provisional with explanation, not zero.

Qualification is not a revenue proxy. Qualified lead count cannot be substituted for completed deals, earned commission, cash receipts or contribution margin.

## 9. UI behavior

### Lead workspace
- Show operational status, journey stage and qualification as three distinct fields.
- Default qualification state is Pending.
- Show a compact qualification summary with known/unknown buyer facts and provenance.
- Dedicated Qualify / Disqualify action; disqualify requires approved reason and concise explanation for `other`.
- Display who set the state, when, reason and latest evidence.
- Show close reason only when lifecycle status is closed.
- Do not let a user edit qualification by changing ordinary status/stage fields.

### Manager review
- Queue pending qualification and disqualification corrections.
- Filter by source, owner, qualification state, disqualification reason and cohort period.
- Show unqualified/pending leads separately from disqualified leads.
- Preserve scope/RBAC at API level; UI hiding alone is insufficient.

### Analytics
- Separate pending, qualified, disqualified, closed, inactive exchange and completed.
- Distinguish lead disqualification reasons, lead close reasons and deal loss reasons.
- Display event date, cohort date, as-of cutoff, sample size and maturity.

## 10. Acceptance scenarios (future tests; NOT RUN)

1. New lead starts pending; operational status remains independently unassigned/new.
2. First call attempt does not auto-qualify.
3. Two-way contact and sufficient evidence can qualify a lead without requiring every optional field.
4. Unknown budget or financing does not become zero or automatic disqualification.
5. Disqualification requires a controlled reason and evidence/explanation.
6. Unreachable lead remains pending and enters inactive exchange only under the three-distinct-days rule.
7. Do-not-contact closes the lead under the existing close reason and never enters exchange.
8. Invalid contact and duplicate request are not disqualification reasons.
9. Qualified lead later closed as buyer_declined remains historically qualified.
10. Lead closed as not_relevant does not automatically become disqualified.
11. Deal loss is recorded on canonical deal, not lead disqualification field.
12. A lead can be disqualified while lifecycle status remains active until an explicit close decision is made.
13. Qualification mutation is separate from generic lead details update.
14. Unauthorized agent cannot qualify an unassigned or another agent's lead.
15. Stale assignment/version fails without mutation.
16. Idempotent retry does not append duplicate qualification event.
17. Requalification requires new evidence and preserves prior event history.
18. Historical disqualification/close events are not overwritten.
19. Analytics uses event-time and cohort-time separately.
20. Immature cohort, missing reason or missing denominator does not yield false conversion.
21. Marketing attribution is not confirmed from raw UTM alone.
22. Candidate source presence is not treated as production UI/runtime availability.

## 11. Owner decisions

1. Approve minimal qualification states: pending / qualified / disqualified.
2. Approve the definition and minimum evidence for qualified.
3. Approve controlled disqualification reason keys and the treatment of legacy free-text values.
4. Approve whether an agent may disqualify their own assigned lead or whether manager confirmation is required.
5. Approve requalification/correction authority and evidence requirements.
6. Approve required buyer facts and provenance labels; define which are optional.
7. Approve distinction and taxonomy for deal loss at canonical deal level.
8. Confirm authoritative append-only audit/event storage and assignment version semantics.
9. Approve analytics cohort/maturity windows and attribution rules.
10. Confirm manager resource scope and API-level authorization before any command implementation.

## 12. Status and non-goals

This is a design-only draft. No source, schema, migration, API, UI, tests, action policy or runtime integration was changed. Do not add a generic lead-scoring engine, AI qualification, automatic disqualification, auto-assignment or long mandatory questionnaire. Do not reinterpret historical free-text values without a migration and review policy. No tests, GitHub Actions, PostgreSQL, browser, server, runtime, migrations or deployment were run.

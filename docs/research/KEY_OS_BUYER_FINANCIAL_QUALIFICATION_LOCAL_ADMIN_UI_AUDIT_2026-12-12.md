# KEY OS — financial qualification Local Admin UI audit

**Date:** 2026-12-12  
**Status:** STATIC SOURCE AUDIT / COPY-ONLY UI CLARIFICATIONS IMPLEMENTED IN MAIN; broader financial qualification remains PROPOSED  
**Scope:** existing buyer requirements panel in Local Admin; no schema or runtime changes.

## 1. Confirmed current UI path

The agent opens a lead record and selects the **«Подбор»** tab. The tab loads the existing buyer-matching endpoint and renders the buyer requirement form, recommended properties and shortlist.

Source: `apps/local-admin/public/app.js`, `renderBuyerMatching()`, buyer matching tab selection handler, and `data-buyer-requirement-save` form handler.

The current form already exposes:
- property type, city, districts;
- budget minimum and maximum;
- rooms and area ranges;
- free-text payment methods (comma-separated);
- a three-state mortgage preference field (undefined / preferred / not needed);
- desired move-in date;
- requirement status and a free-text note.

Save uses the existing `PUT /api/crm/leads/:id/buyer-matching` route and the existing buyer matching repository. No new UI route is needed to improve the financial conversation.

## 2. Important semantic gaps

| Current control | What it actually means | Risk / limitation |
|---|---|---|
| «Бюджет от / до, ₽» | Numeric range used as property-search criteria | Can be misread as verified affordability or a company qualification threshold; does not show whether the range came from the buyer or was inferred |
| «Способы оплаты (через запятую)» | Free-text `payment_methods` array | No explicit distinction between buyer intention, process underway and verified financing; inconsistent values likely |
| «Ипотека: предпочтительно / не нужна» | Boolean preference `mortgage_preferred` | Not a mortgage application status, approval or evidence |
| «Желаемый срок переезда» | Date field `desired_move_in` | Move-in date is not necessarily purchase date or financing deadline |
| «Комментарий» | Mutable free text, max 3000 chars | No guidance on provenance or sensitive data; unsafe to treat as a structured finance record |

The repository `buyer-matching-repository.mjs` validates and persists only the declared existing fields. It has no structured representation of own contribution, comfortable monthly payment, mortgage application/approval status, approval expiry, verification source or confidence.

The property suggestion query matches only city, districts, budget, rooms and area. Its displayed percentage is a **property-to-search-criteria match**, not a financial readiness score. The UI already says mortgage and property type do not participate in this score; preserve and strengthen that distinction.

## 3. Recommended minimum UX changes (proposal only)

Keep the current **«Подбор»** tab, current form, current endpoint and current schema. Do not add a separate finance page, readiness enum, score or mandatory questionnaire.

### A. Clarify existing labels

- Replace «Бюджет от / до» with **«Диапазон стоимости покупки, ₽»**.
- Add a short helper: **«Записывайте диапазон со слов покупателя. Это критерий поиска, а не подтверждение платёжеспособности и не порог допуска.»**
- Replace «Способы оплаты» with **«Планируемый способ финансирования»**; preserve existing comma-separated storage until a controlled vocabulary is approved.
- Replace «Ипотека» with **«Ипотека рассматривается?»**; retain the three existing values but explain that this is a preference only, not application or approval status.
- Keep «Желаемый срок переезда» but do not use it as purchase date or finance milestone without a separate semantic decision.

### B. Give the existing notes field safe, useful guidance

Add helper text near the existing notes field:
**«Фиксируйте только то, что влияет на подбор и следующий шаг. Разделяйте слова клиента и подтверждённые сведения. Не записывайте паспортные данные, реквизиты, банковские документы, точные сведения о долгах или иные избыточные финансовые данные.»**

Suggested compact note pattern (optional, not mandatory):
- `Со слов клиента:` …
- `Подтверждено официальным источником:` … (источник и дата)
- `Неизвестно / уточнить:` …
- `Следующий шаг:` … (действие уже фиксируется в существующем task/interaction flow where appropriate)

Do not add this as a new data structure. It is guidance for careful use of the existing note.

### C. Explicitly label the matching percentage

Keep the current property matching percentage, but call it **«Совпадение объекта с критериями поиска»** and show a visible note:
**«Не оценивает платёжеспособность, одобрение ипотеки или вероятность покупки.»**

### D. Avoid turning the panel into a long financial intake form

Do not add mandatory inputs for income, debts, down payment, monthly payment or mortgage approval. Ask these conversationally only when the buyer's chosen route and the next property/financing decision make them relevant. If the buyer does not know or prefers not to disclose, leave the information unknown.

## 4. Why this is the smallest coherent change

- The agent already has the right place in the workflow: buyer requirements and property matching.
- Existing `budget_min/max`, `payment_methods`, `mortgage_preferred`, `desired_move_in` and `notes` are sufficient for a first-pass search brief.
- The current backend already accepts these fields; the proposed label/helper adjustments do not require new persistence semantics.
- Additional financial fields would create privacy, provenance, access and retention obligations without demonstrated MVP need.
- A separate finance tab would duplicate the buyer requirements experience and fragment the agent's workflow.

## 5. Implementation gate

This audit is static source evidence, not runtime acceptance. Before UI edits:
1. Owner approves the exact label/helper text and privacy guidance.
2. Confirm product language for «стоимость покупки» and the existing `desired_move_in` field.
3. Confirm whether matching percentage copy may be changed without affecting other consumers.
4. Only then make a UI-only change in `public/app.js`; no migration, API or repository changes.
5. Per owner instruction, do not run tests or Actions; report the change as statically reviewed only.

No code was changed as part of this audit.


## 6. UI-only implementation record (2026-12-12)

**Status: IMPLEMENTED IN FEATURE BRANCH / STATIC REVIEW ONLY.** The owner approved proceeding with the minimal copy changes. Updated `apps/local-admin/public/app.js` in the existing buyer-matching panel:

- Budget labels now say «Стоимость покупки от/до» and explicitly state that the range is buyer-stated search criteria, not verified affordability or an eligibility threshold.
- «Способы оплаты» is now «Планируемый способ финансирования».
- Mortgage preference is labelled «Ипотека рассматривается?» with an explicit note that preference is not application status or bank approval.
- The existing notes field is labelled «Финансовый контекст и комментарий» and carries provenance/privacy guidance; no new fields were added.
- Suggested property match is explicitly described as match to search criteria, not buyer solvency, mortgage approval or purchase probability. The match percentage was removed from the add-to-shortlist button to avoid a decontextualized score.

No JavaScript behavior, request payload, API, database schema, migration or backend repository was changed. The same form names and persisted fields remain. Tests and GitHub Actions were not run by owner instruction; this is not runtime acceptance.


## 11. Current-main integration reconciliation (2026-12-15)

The approved copy-only changes are now ported into the current `main` Local Admin implementation, commits `7c3ed3e0a20f784ddc50bdafc3b33577b0d9a79f` and `33e7a2cbf0d95ddf7b6082aeb60d0c2ce1d57e60`, in `apps/local-admin/public/app.js` / `renderBuyerMatchingPanel`.

The PR #151 version of `app.js` and current main version are materially different (approximately 413 KB versus 66 KB, with different renderers and matching structures). The PR file was **not** copied over main. Only the approved text changes were adapted to the current renderer:

- Budget labels now say «Стоимость покупки от/до» and explain that the range is buyer-stated search criteria, not verified affordability or a threshold.
- Payment methods are labelled as the planned funding route.
- Mortgage is labelled as a preference, not application status or bank approval.
- Notes carry provenance and privacy guidance.
- Matching coverage/preference percentages are labelled as search-criteria coverage, not financial readiness or purchase probability.

Existing form field names, request payload, buyer-matching endpoint, persistence, matching logic and schema are unchanged. No new fields, finance aggregate, score, threshold, page, API mutation or workflow was added.

No tests or GitHub Actions were run. This is a source diff and documentation reconciliation, not browser/runtime acceptance. The broader financial qualification model remains PROPOSED and requires separate owner/privacy/field-contract approval.
# KEY OS — Lead request data contract (draft)

**Date:** 2026-12-13  
**Status:** Business request-type scope owner-approved; field/schema/API/UI design is a recommendation, not yet implementation-approved.  
**Scope:** First agency slice (up to 10 people), purchase and owner-side sale.  
**Release boundary:** INTERNAL_ONLY / NOT PRODUCTION APPROVED.

## 1. Approved business scope

- `purchase`: buyer request for new-build or secondary-market residential property.
- `sale`: owner-side request to sell an existing property.
- Investment acquisition is an intent/subtype within `purchase`, not a separate pipeline.
- `rent`: tenant/landlord rental workflows are deferred. A rental enquiry must not be automatically disqualified because this workflow is not in the first release; it remains unresolved/pending for manager review or referral under a separately approved routing policy.

This is business-scope approval only. It does not approve the proposed physical schema, exact purchase-purpose taxonomy, required qualification fields, actor permissions or implementation.

## 2. Source facts and current UI mismatch

Static review of the current Event Core candidate found:
- `key_leads` has `property`, `interest_type`, and `interest`; there is no request-direction field.
- Manual creation copies `interestType` to `interest_type` and `interest` to `interest`.
- External webhook normalization copies provider `interest_type` and `interest` without defining buyer/seller direction.
- The marketing integration example uses `interest_type: "price"` and `interest: "Current price and layouts"`.
- The current Local Admin manual-create form labels a free-text `interestType` field “Тип интереса” and its placeholder lists purchase/sale/rent. The UI therefore conflates request direction with enquiry topic and offers a deferred request type as if it were an active first-release type.
- The current manual-create HTTP payload accepts `interestType`, `interest`, and caller-supplied operational `status`; no `requestType` is accepted yet.

**Compatibility rule:** never repurpose `interest_type` as `purchase` / `sale`. Preserve its existing narrower enquiry-topic meaning and preserve `interest` as free-text detail.

## 3. Recommended canonical lead fields

| Field | Type | Meaning | First-release rule |
|---|---|---|---|
| `request_type` | nullable controlled string | Direction of the real-estate request | `purchase` or `sale`; null means legacy/unresolved |
| `purchase_purpose` | nullable controlled string | Why a buyer is acquiring property | Proposed `own_use` / `investment`; null means unknown/not collected/not applicable |
| `request_details` | JSON object | Type-specific structured details | Optional sparse object; server validates allowlisted keys by request type |
| `interest_type` | existing text | Specific enquiry topic (e.g. price, layout, mortgage) | Preserve unchanged |
| `interest` | existing text | Client's free-text question/need | Preserve unchanged |
| `property` | existing text | Project/property/source context as currently used | Preserve unchanged until its meaning is separately normalized |

The exact name and vocabulary of `purchase_purpose` remain a design recommendation. Do not add `rent` to the first-release `request_type` check constraint. Do not use a generic `other` request type to bypass the approved two-type scope.

## 4. Request details by type

### Purchase

Suggested optional `request_details` keys:
- `property_category`
- `geography`
- `budget_min`, `budget_max`, `currency`
- `rooms`, `area_min`, `area_max`
- `market_segment` (`new_build` / `secondary` / `either`)
- `financing` (structured only after mortgage workflow is defined)
- `purchase_horizon`

Investment purpose is captured separately as `purchase_purpose = investment`; do not infer it from budget, free text, UTM, property code or agent opinion.

### Sale

Suggested optional `request_details` keys:
- `property_category`
- `property_location`
- `rooms`, `area`, `condition`
- `expected_price`, `currency`
- `seller_authority` (`owner` / `authorized_representative` / `unknown`)
- `sale_horizon`
- `occupancy_or_encumbrance_note` only when relevant to serviceability and voluntarily supplied.

Do not collect passport, bank, health or other sensitive documents as part of lead qualification. Documentary verification belongs to a later transaction step if required.

### Completeness and validation

- All type-specific detail fields are optional at lead capture. Qualification checklist policy is a separate owner decision.
- Missing budget, expected price, exact area or timing alone must not reject a lead or automatically disqualify it.
- Unknown values remain absent/null; do not manufacture defaults such as zero budget or immediate timing.
- Server rejects unknown keys and type-incompatible fields rather than silently persisting arbitrary JSON.
- Monetary values must use exact decimal representation or integer minor units; do not use binary floating-point as the authoritative money representation.
- No client-supplied actor, assignee, qualification state or operational status is accepted as part of this request-data contract.

## 5. API and ingestion contract (proposed)

### Manual lead creation

Proposed request shape (illustrative, not yet implemented):

```json
{
  "requestId": "stable-client-generated-id",
  "requestType": "purchase",
  "purchasePurpose": "investment",
  "requestDetails": {
    "propertyCategory": "apartment",
    "geography": ["Voronezh"],
    "marketSegment": "new_build"
  },
  "contact": {
    "name": "Synthetic Example",
    "phone": "+79990000000"
  },
  "source": "manual",
  "channel": "phone",
  "interestType": "price",
  "interest": "Wants current prices and layouts"
}
```

Rules:
- `requestType` is required for new manual records and accepts only `purchase` or `sale`.
- `purchasePurpose` is accepted only when request type is `purchase`; proposed values `own_use` and `investment`. It may be omitted/unknown.
- Sale payloads must not include `purchasePurpose`.
- `requestDetails` is optional and validated against a closed allowlist for the selected type.
- Server sets operational status to `new` and qualification to `pending`; caller cannot set lifecycle or assignment fields.
- Existing contact identity conflict and idempotency behavior remains unchanged.

### External provider webhook

- Accept optional `request_type` / `requestType` only from a provider form whose field mapping has been explicitly verified.
- If missing, blank, unknown or untrusted, persist as unresolved (`request_type = NULL`); do not infer from `interest_type`, `interest`, `property`, UTM campaign, landing URL or free text.
- A provider-specific mapping table/config must map actual form option IDs to canonical `purchase` / `sale`; labels alone are not a stable contract.
- Legacy forms continue to ingest without a request type during the compatibility period.
- A rental response from a form is not mapped to `disqualified`; it is routed to a manager-review queue only after that routing action is explicitly designed and approved. Until then it remains unresolved.
- Preserve provider + submission idempotency, contact identity rules and first/last-touch attribution.

## 6. Database migration recommendation (not authorized yet)

Preferred safe migration:
1. Add nullable `request_type` text column.
2. Add a check allowing only `purchase`, `sale`, or NULL.
3. Add nullable `purchase_purpose` with a check allowing `own_use`, `investment`, or NULL; additionally enforce that non-NULL purpose is only valid for `request_type='purchase'`.
4. Add `request_details` JSONB NOT NULL DEFAULT '{}' and a check that its JSON type is object.
5. Do not backfill old rows automatically. All existing rows begin with NULL request type and empty details.
6. Do not rewrite `interest_type`, `interest`, `property`, source, campaign or contact data.
7. Preflight actual distinct legacy `interest_type` values and counts in a guarded disposable PostgreSQL copy before deciding whether any manually reviewed mapping is useful.
8. Add new indexes only when a real filter/reporting query requires them; no speculative index.
9. Migration must be additive, rerunnable under the repository migration conventions, and tested against fresh, current and legacy-schema paths before merge.

A nullable discriminator is preferred over an `unknown` enum value because it distinguishes absence of evidence from a confirmed business classification and avoids making unresolved records appear to be a valid request category.

## 7. UI contract recommendation

- Replace free-text “Тип интереса” with a required select “Тип заявки”: “Покупка” / “Продажа”.
- Show purchase-purpose selector only for purchase: “Для себя” / “Инвестиция” / “Пока не определено”.
- Show request-specific detail fields progressively; do not turn lead capture into a long questionnaire.
- Keep a separate “Тема обращения” field for existing `interest_type` values such as price/layout/mortgage, with a controlled vocabulary introduced only after existing values are inventoried.
- Keep “Потребность клиента” as the free-text `interest` field.
- Do not offer rental as a normal first-release type. If a rental request is entered, provide a separate manager-only unresolved/referral handling path once approved.
- UI visibility is not an authorization boundary; server validation remains authoritative.

## 8. Compatibility and rollout sequence

1. Confirm real provider form identities, option IDs and payload examples; the current repository spec says the provider is not yet identified/connected.
2. Run guarded, read-only distinct-value inventory of `interest_type`, `property` and provider metadata in a disposable PostgreSQL 16 target. Do not query production.
3. Agree the exact `purchase_purpose` vocabulary and request-details allowlists.
4. Approve the additive migration and API contract.
5. Implement schema and repositories with old webhook compatibility.
6. Implement manual form and server-side validation.
7. Update read models and UI display/filtering.
8. Add migration, repository, API, webhook and browser acceptance tests.
9. Only then consider data backfill, and only through explicit per-row reviewed mapping with an audit trail. No bulk inference.

## 9. Acceptance criteria

- Purchase and sale manual leads require explicit request type.
- Purchase purpose is optional and only valid for purchase.
- Type-incompatible or unknown request-detail keys are rejected.
- Existing webhook payloads without request type continue to ingest as unresolved.
- Verified provider mapping correctly maps purchase/sale; unverified provider data stays unresolved.
- Existing `interest_type='price'` and `interest` values survive unchanged.
- Legacy records remain readable and are not falsely classified.
- Rental enquiries are not auto-disqualified.
- Idempotency, contact conflict, role authorization, audit and transaction guarantees remain intact.
- Request type is visible in the correct role-scoped CRM read models.
- Tests use synthetic data in the guarded disposable PostgreSQL 16 target.

## 10. Explicit gates and non-goals

Still requires owner approval before implementation:
- physical field names and exact schema;
- `purchase_purpose` vocabulary;
- request-details key allowlists and units;
- provider form mapping and rental referral behavior;
- API and UI behavior;
- migration/backfill policy.

No separate seller CRM, rental pipeline, investment pipeline, automatic qualification, lead scoring, inferred classification, provider connection, or production rollout is introduced by this draft.

**Current disposition:** request-type business scope approved; data contract and migration are proposed design only. No source/schema/API/UI/data changes are authorized by this document.


## 11. Property and client attribute domain matrix (static review)

See `KEY_OS_REAL_ESTATE_REQUEST_AND_PROPERTY_DOMAIN_MATRIX_2026-12-13.md` for the detailed buyer/seller field matrix and donor evidence.

Key findings:
- The donor catalogue models developer → project → property/unit. A property requires a project and is therefore not a general seller-owned asset model.
- Buyer requirements include property type, city/district, budget, rooms, area, payment methods, mortgage preference and desired move-in. Buyer Matching v2 currently evaluates city, RUB budget, rooms and area; district remains unknown and property type/payment/mortgage/move-in are unsupported because canonical inventory evidence is absent.
- The current property catalogue has unit/building/section, rooms, area, floor/floors total, price/currency, finishing, layout URL and inventory status; it lacks structured district/category/ownership and publication state.
- Seller-owned property is distinct from developer inventory, publication listing, partner inventory and parser/comparable. Recommended Phase A seller scope is intake + qualification only, with progressive basic facts; no full owned-property/listing/publication system is approved.
- Buyer and seller intake should be separate progressive forms. Missing optional facts remain unknown and do not block intake or automatically disqualify.

The field matrix is static source/domain review. Topnlab source itself was not directly available for field-level schema inspection; recorded Topnlab domain distinctions in the donor roadmap were used without attributing individual field names to Topnlab. No code/schema/API/UI/data changes. Seller intake-only boundary and field contract remain recommendations pending owner approval.

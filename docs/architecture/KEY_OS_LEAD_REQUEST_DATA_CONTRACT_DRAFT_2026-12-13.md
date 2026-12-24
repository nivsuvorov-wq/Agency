# KEY OS — Buyer request data contract (draft)

**Date:** 2026-12-13  
**Status:** Corrected business scope after owner clarification; detailed schema/API/UI remain design recommendations.  
**Product boundary:** agency working with developers; first operating slice up to 10 people.  
**Release label at 2026-12-13 snapshot:** INTERNAL_ONLY / NOT PRODUCTION APPROVED (historical; current repository is PUBLIC and product status is INTERNAL_PRODUCT / NOT_PRODUCTION_READY).

**Current repository/product status (2026-12-24):** repository `PUBLIC`; product `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. The release label above is historical. The buyer-only business boundary is owner-confirmed, but detailed schema/API/UI, permissions, provider mapping, migration and acceptance remain gated as stated below. Public source does not authorize real customer data or production deployment.

## 1. Approved business scope

The agency works with buyers seeking developer inventory. The first-release request is `purchase` only.

- New-build / developer inventory is the supported first-release property supply.
- Investment acquisition is an intent/subtype within purchase, not a separate pipeline.
- Seller/owner-side sale requests are not part of this agency model.
- Secondary-market workflows are not part of the current scope.
- Rental workflows are deferred and must not be represented as supported first-release request types.
- No seller-owned property, owner mandate, owner listing or Avito owner-publication model is to be designed or implemented.

This corrects and supersedes the earlier draft sections that proposed `sale` and secondary-market purchase.

## 2. Existing source facts and compatibility

Static review found `key_leads` has `property`, `interest_type` and `interest`, but no dedicated request-direction field. Manual creation copies `interestType` into `interest_type`; external webhook normalization preserves provider `interest_type` and `interest`. An integration example uses `interest_type: "price"`, so this field is an enquiry topic, not purchase/sale direction.

Compatibility:
- Never repurpose `interest_type` as request type.
- Preserve `interest` as free-text client need/question.
- Preserve `property` as current source/project/property context until separately normalized.
- Do not infer request type from free text, UTM, ad name, phone or provider labels.
- Legacy/unverified records remain unresolved pending inventory; no guessed backfill.

## 3. Recommended buyer request fields

| Field | Type | Meaning | Rule |
|---|---|---|---|
| `request_type` | controlled string, legacy nullable | Request direction | New first-release records use `purchase`; no `sale` value |
| `purchase_purpose` | nullable controlled string | Buyer's purpose | Proposed `own_use` / `investment`; optional |
| `request_details` | sparse JSON object | Buyer requirements | Optional fields, server-side allowlist |
| `interest_type` | existing text | Specific enquiry topic | Preserve unchanged |
| `interest` | existing text | Free-text need/question | Preserve unchanged |
| `property` | existing text | Project/property/source context | Preserve until normalized |

Suggested optional `request_details` keys:
- `property_category`;
- `geography` / preferred district;
- `budget_min`, `budget_max`, `currency`;
- `rooms_min`, `rooms_max`;
- `area_min`, `area_max`;
- `payment_method` / financing preference only after vocabulary is defined;
- `purchase_horizon`;
- explicit criterion importance (required / preferred / informational), if aligned with matching profile model.

No secondary-market selector. No seller authority, expected sale price, owner property condition or sale horizon fields.

## 4. Intake completeness

At first contact capture contact identity/channel, purchase intent, source, and whatever location/property need is already known. Progressively capture budget, rooms, area, timing, financing and purpose.

- Optional fields do not block intake.
- Missing budget/area/timing means unknown, not zero or disqualified.
- No automatic qualification from free text, AI score or a single missing field.
- Money uses exact decimal or integer minor units, never authoritative binary float.
- Do not collect passport, bank, health or other sensitive documents as part of lead qualification.
- Actor, assignee, lifecycle status and qualification state are derived/controlled server-side, not accepted from the client.

## 5. Manual creation API (proposed)

Illustrative request:
```json
{
  "requestId": "stable-client-generated-id",
  "requestType": "purchase",
  "purchasePurpose": "investment",
  "requestDetails": {
    "propertyCategory": "apartment",
    "geography": ["Voronezh"],
    "budgetMin": "8000000",
    "budgetMax": "12000000",
    "currency": "RUB",
    "roomsMin": 1,
    "roomsMax": 2
  },
  "contact": { "name": "Synthetic Example", "phone": "+79990000000" },
  "source": "manual",
  "channel": "phone",
  "interestType": "price",
  "interest": "Wants current prices and layouts"
}
```

Rules:
- New manual record requires `requestType = purchase`.
- `purchasePurpose` is optional and only valid for purchase.
- Server sets operational status to `new` and qualification to `pending`; caller cannot set lifecycle, assignment or actor identity.
- Existing stable request ID/idempotency and contact identity conflict behavior remain.
- Closed allowlist validation rejects unknown or type-incompatible keys.

## 6. External forms and webhook ingestion

- Map provider request type only if an actual trusted form option ID is verified to mean purchase of developer inventory.
- Missing, unknown or untrusted provider mapping remains unresolved; never infer from `interest_type`, free text, property code, UTM or campaign name.
- Do not add seller-side or secondary-market routing.
- Rental inquiries stay unresolved for an explicitly approved manual referral path; do not silently relabel them purchase.
- Existing provider payloads continue to be preserved compatibly.

## 7. Migration proposal (not authorized)

A future additive migration may add a nullable controlled `request_type` constrained to `purchase` for new records while preserving NULL for legacy/unresolved, plus optional `purchase_purpose` and JSON object `request_details`. No backfill by guesswork. Before migration, inventory actual distinct legacy values and consumers using the guarded disposable PostgreSQL path. No migration is approved by this document.

## 8. UI proposal

- Manual lead form presents purchase intent only; no sale or secondary-market option.
- Capture buyer needs progressively; avoid a long mandatory questionnaire.
- Keep enquiry topic separate from request type.
- Show unknown values as unknown.
- Buyer requirement and catalogue matching must expose unsupported criteria honestly.
- No seller intake, seller property, owner mandate or owner publication UI.

## 9. Supersession and implementation gates

This corrected contract supersedes the earlier draft's owner-side `sale` request and secondary-market purchase scope. The previous draft was a design error caused by extending the model beyond the actual agency business.

The business boundary is now owner-confirmed. Exact request field vocabulary, qualification checklist, permissions, schema, API, provider mapping, migration and UI still require their respective approvals and acceptance.

**Disposition:** corrected buyer-only request contract. No source/schema/API/UI/data changes. No tests, PostgreSQL, browser or CI acceptance. Historical release label: INTERNAL_ONLY / NOT PRODUCTION APPROVED; current product status: PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

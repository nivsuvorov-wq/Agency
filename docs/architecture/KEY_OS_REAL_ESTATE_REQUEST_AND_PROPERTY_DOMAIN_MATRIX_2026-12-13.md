# KEY OS — Real-estate request and property domain matrix

**Date:** 2026-12-13  
**Status:** STATIC DOMAIN REVIEW / RECOMMENDATIONS; no implementation approval beyond the previously approved request-type business scope.  
**Product boundary:** first agency slice, up to 10 people.  
**Source-of-truth boundary:** KEY OS is the only product. Twenty is the CRM engineering donor; Topnlab is the real-estate domain donor. Donor branches are evidence, not merge bases.

## 1. Executive conclusion

Purchase and owner-side sale are both first-release request types, but they are not the same workflow:

- **Purchase:** capture buyer requirements, compare them with canonical agency inventory, prepare a shortlist, show properties and progress to booking.
- **Sale:** capture the seller's request and the seller-owned property's basic facts, assess whether the agency can accept/service it, then decide whether a separate owned-property record and publication/listing workflow are needed.

Do not force a seller's property into the existing developer/project apartment catalogue. The current canonical catalogue models developer → project → property/unit; it requires a project link and is designed around developer inventory. A seller-owned apartment/house may have no developer or project. The seller's enquiry is a Lead; the seller's asset is a separate domain concept and must not be conflated with the lead, catalogue unit, publication listing, partner inventory or parser/comparable.

**First-release seller scope recommendation:** accept and qualify an owner-side sale request, capture enough structured facts for manager/agent assessment, and record the next action. Do not promise full seller property publication, Avito sync, owner portal, valuations/comparables, title/legal verification or a second property catalogue in Phase A. Publication remains deferred under the existing owner decision.

## 2. Evidence reviewed and limits

### KEY OS current/donor source evidence

The following source was inspected on donor branch `feature/key-os-phase2-won-milestone-ui`, not integrated main:

- `src/real-estate-catalog-repository.mjs`: developer, project and property fields and write validation.
- `sql/023_real_estate_catalog.sql`: canonical catalogue tables and constraints.
- `sql/024_buyer_matching.sql`: buyer requirement and shortlist tables.
- `src/buyer-matching-repository.mjs`: accepted buyer requirement payload fields and validation.
- `src/buyer-matching-v2-evaluator.mjs`: criteria that matching can actually evaluate.

The PR #145 Phase A extraction map says the later branch is divergent and is a donor for bounded extraction only. None of the source observations below imply that code has been integrated, migrated, executed or accepted on main.

### Topnlab domain evidence and limits

The current donor roadmap records these Topnlab distinctions:
- buyer/order, property and service request are separate business records;
- owned property, publication listing, partner inventory and parser/comparable are distinct;
- publication state is channel-specific and carries external identifiers, sync health and reconciliation;
- CRM sales stage, business outcome and archive state are separate.

A directly accessible Topnlab source tree was not available during this review, so this is not a field-by-field Topnlab schema audit. Do not attribute individual field names below to Topnlab. The matrix is derived from KEY OS source and the already recorded domain distinctions.

## 3. Current canonical inventory model

### Developers → projects → properties

Current catalogue source has:

**Developer**
- name (required)
- legal name, website, phone, email, description
- active/inactive status

**Project / residential complex**
- developer (required)
- name (required)
- city, address, description, website
- active/completed/paused/archived status

**Property / unit**
- project (required)
- building, section, unit number (required)
- rooms, area in sqm, floor, total floors
- price and currency (default RUB)
- finishing, layout URL, description
- available/reserved/sold/off-market status
- append-only property history for creation, price/status/details changes

This is a useful new-build/developer inventory baseline. It is not a complete general property/MLS schema. In particular, it does not currently have a structured district, independent property category, ownership/authority, seller, title, occupancy, encumbrance, building completion/commissioning date, or channel publication state.

### Buyer requirement profile

Current donor schema/repository supports:
- property type;
- city and district strings;
- budget min/max;
- rooms min/max;
- area min/max;
- payment methods;
- mortgage preference;
- desired move-in date;
- notes and active/paused/closed profile state.

Matching v2 currently evaluates:
- city (exact normalized match);
- budget only when catalogue currency is RUB;
- rooms range;
- area range.

It deliberately reports district as unknown because a text address is not structured district evidence. It reports property type, payment methods, mortgage preference and desired move-in as unsupported because matching catalogue evidence is absent. Missing inventory values become unknown, not mismatch. This is the correct honesty contract; do not make unsupported criteria look like evaluated matches.

## 4. First-release attribute matrix

The labels below mean:
- **Capture:** useful to collect if known; not a hard gate.
- **Core:** needed to understand and work the request.
- **Later:** do not require or implement as part of the first release.

### Purchase request — buyer

| Attribute | First-release level | Why |
|---|---|---|
| Request type = purchase | Core | Explicitly distinguishes buyer workflow |
| Property category/type | Capture; preferred to collect | Helps understand the request; matching must mark unsupported until catalogue has comparable structured data |
| City / target geography | Core | Fundamental search boundary; city can be matched against current catalogue |
| District / preferred areas | Capture | Useful for agent search; current matcher cannot confirm district reliably |
| Budget min/max + currency | Core if client knows; otherwise unknown | Matching works only for comparable RUB values; do not convert currencies implicitly |
| Rooms min/max | Capture | Matching v2 supports range comparison |
| Area min/max (sqm) | Capture | Matching v2 supports range comparison |
| New-build / secondary / either | Core for triage | Current canonical catalogue represents developer/project stock; secondary inventory is not proven integrated |
| Purchase purpose (own use / investment / unknown) | Capture | Business context; investment remains a purchase subtype |
| Payment method / mortgage | Capture | Useful for consultation, but no inventory-side offer/eligibility matching in v1 |
| Desired timing | Capture | Helps prioritization; no comparable property availability-date model is proven |
| Must-have vs preferred | Core for criteria the client explicitly prioritizes | Reuse matching v2 importance model; do not silently make every field mandatory |
| Free-text needs / notes | Capture | Preserves nuance not represented by structured fields |
| Next action and due date | Core operationally after conversation | Makes the request actionable; belongs to task/follow-up, not property schema |

**Do not ask every buyer every field at first contact.** Minimum viable capture is request type, contact, city/geography if known, broad property category/market segment, and a short description of the need. Budget, rooms, area, timing and financing are progressively captured as the agent learns them. Absence means unknown, not zero or disqualified.

### Sale request — owner-side seller

| Attribute | First-release level | Why |
|---|---|---|
| Request type = sale | Core | Distinguishes owner-side service from purchase |
| Seller's relationship to property | Core: owner / authorized representative / unknown | Establishes whether the person can instruct the agency; do not require documentary proof during initial lead capture |
| Property category | Core | Apartment, house, townhouse, land, commercial only if the agency confirms service scope |
| City + address/location | Core | Identifies the asset and agency serviceability |
| Rooms | Capture for applicable residential properties | Basic buyer-facing description |
| Total area + unit | Capture; highly useful | Enables initial assessment and later listing preparation |
| Floor / floors total | Capture for apartment | Useful but not universal |
| Condition / finishing | Capture | Initial property understanding; avoid rigid taxonomy until agency confirms it |
| Expected price / currency | Capture | Seller expectation, not an appraisal or verified market value |
| Sale timing / urgency | Capture | Helps prioritize and set next action |
| Occupancy / encumbrance note | Capture only if voluntarily provided and relevant | Do not collect sensitive documents at lead qualification |
| Photos / floor plan / documents | Later or optional reference only | No upload requirement at first contact; secure document lifecycle is a separate gate |
| Ownership/title verification | Later transaction step | Do not imply legal verification during qualification |
| Valuation / comparable price | Later | No validated comparable data source is established |
| Publication channels / Avito status | Later / deferred | Per-channel publication is a separate bounded context and was explicitly deferred |

**Minimum viable seller intake:** request type, contact, relationship to property, property category, city/location, short description, expected price if known, timing if known, next action. Everything else can be captured progressively.

### Shared contact/request data

- Contact identity and communication channels remain in the existing Contact model, not duplicated in `request_details`.
- One Lead represents the request and its lifecycle. The property asset must not be embedded as a duplicate contact or lead.
- Do not store passport, bank, health or other sensitive documents in qualification.
- Do not infer request type, seller authority, budget, price, property state or investment purpose from UTM, ad name, phone, free text or provider labels.
- Preserve unknown separately from explicit negative answers.

## 5. Separate the property concepts

| Concept | Meaning | Phase A treatment |
|---|---|---|
| Developer inventory property | Unit within a developer project | Existing catalogue model; candidate donor source, not yet main acceptance |
| Seller-owned property | Asset a client asks the agency to sell | Capture basic facts in sale request; do not force into developer catalogue |
| Owned-property record | Canonical asset accepted/managed by the agency | Future separate aggregate if recurring seller workflow requires it |
| Publication listing | Per-channel representation of an owned property | Deferred; Avito first channel was selected but implementation deferred |
| Partner inventory | Asset supplied by another agency/partner | Separate future context; no conflation with owned stock |
| Parser/comparable | External observation used for research/valuation | Separate future context; no use as verified canonical inventory |
| Booking inventory | Canonical asset against which a booking is made | Keep existing canonical property/project locks and booking references; do not book a seller enquiry without an accepted asset record |

This separation follows the existing Topnlab domain findings in the roadmap. It avoids turning one `key_properties` table into a universal listing/MLS table with ambiguous ownership and publication semantics.

## 6. Matching v2 implications

Do not add buyer fields merely because the form can display them. For every criterion, distinguish:
1. captured buyer preference;
2. structured property evidence;
3. evaluated match/mismatch/unknown/unsupported;
4. agent's final judgment.

Current v2 evaluator's source contract is transparent:
- city, RUB budget, rooms and area can be evaluated;
- district is only a text hint and remains unknown;
- property type, payment methods, mortgage and desired move-in are unsupported;
- absent property values remain unknown;
- unsupported currency is not converted.

**Recommended first release:** retain the current v2 honesty semantics. Improve inventory evidence only when the corresponding structured field exists on canonical properties and is populated reliably. Do not make a score or "qualified" badge imply that unsupported criteria passed. An agent's manual decision must not be overwritten by a computed match score.

## 7. Recommended data architecture for the approved first-release scope

1. Keep `Lead` as the request record with `request_type = purchase | sale | NULL` (legacy/unresolved).
2. Keep `Contact` as the person/organization record; no contact data duplication.
3. Keep buyer requirements as one optional profile linked to a purchase lead. Do not create a buyer-specific lead table.
4. For sale leads, use a typed `request_details` payload for the initial intake only, with a closed allowlist and explicit validation. This is not a permanent property master record.
5. Keep developer/project/property catalogue unchanged in meaning.
6. If owner-side sale management is confirmed as a recurring operational process, design a distinct `owned_properties` aggregate with agency ownership/mandate, seller/contact relation, property facts and lifecycle. Do not design it as a publication listing.
7. Keep publication listings per channel, partner inventory and parser/comparables separate and deferred.
8. Keep booking references to accepted canonical inventory; a free-text seller lead cannot become a bookable property.

No table, enum, route, permission or migration is approved by this design note.

## 8. Scope risks and decisions still required

- Confirm actual agency service scope for property categories beyond apartments (houses, townhouses, land, commercial). The current buyer requirement schema lists these types, but the canonical catalogue and matching evaluator do not yet support all of them.
- Confirm whether the agency will handle secondary-market buyer stock in the first operational pilot; the approved business request scope includes secondary-market purchase, but current developer/project catalogue is not proof of secondary-market inventory capability.
- Confirm whether first-release sale means lead intake and qualification only, or full listing/mandate/marketing management. This note recommends intake + qualification only, with owned-property management/publication deferred.
- Confirm whether `purchase_purpose` values are exactly `own_use`, `investment`, `unknown`, or optional absence for unknown.
- Confirm whether district should be a controlled geo reference in a later catalogue phase; free-text matching is not sufficient.
- Confirm exact units and decimal/currency rules for area, price and ranges before schema/API work.

## 9. Acceptance criteria for a future implementation

- Buyer and seller have distinct first-contact forms and progressive details.
- New manual requests explicitly choose purchase or sale.
- Seller-owned property facts are not written into developer inventory.
- Legacy/unverified provider requests remain unresolved.
- Matching only claims evidence it can actually compare; unsupported/unknown stays visible.
- Buyer requirement and seller details are permission-scoped and audited.
- Missing optional facts do not block intake or automatically disqualify.
- No passport/bank/sensitive document capture in qualification.
- A seller asset becomes canonical owned inventory only after an explicit agency acceptance/mandate workflow is designed.
- Booking and property availability continue to use canonical inventory locks, never lead free text.

**Disposition:** domain field matrix complete as static design recommendation. Business request types purchase/sale are owner-approved; seller intake-only boundary and field contract are recommendations pending owner approval. No source/schema/API/UI/data changes. No tests, PostgreSQL, browser or CI acceptance. INTERNAL_ONLY / NOT PRODUCTION APPROVED.

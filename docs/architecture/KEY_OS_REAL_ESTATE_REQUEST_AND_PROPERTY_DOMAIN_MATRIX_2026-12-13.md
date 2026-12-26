# KEY OS — Buyer request and developer inventory domain matrix

**Date:** 2026-12-13  
**Status:** Corrected scope baseline after owner clarification.  
**Product:** KEY OS for a real-estate agency working with developers.  
**First operating scale:** up to 10 people.

**Reading boundary:** §§1–8 define the owner-confirmed business/domain scope and target acceptance criteria. The initial disposition in §9 is a dated snapshot; the later Current-main implementation boundary below supersedes its old INTERNAL_ONLY / production-status wording. Current runtime wiring and acceptance are governed by the Implementation Catalog and Release Control, not by this target-flow diagram.

## 1. Owner-confirmed business boundary

The agency works with **buyers and developer inventory**. It is not a seller-side agency and does not accept owner property-sale mandates in this product scope.

First-release business flow:

`Buyer lead → Contact → Buyer requirements → Developer / residential complex / unit catalogue → Matching and shortlist → Showing → Booking → Deal → Signed contract → Commission`

The first-release request type is therefore `purchase` only. Do not model `sale` as a request type. Investment is a purchase purpose/subtype, not a separate pipeline. Rental is deferred and must not be silently treated as a supported purchase request or automatically disqualified; handle only under a separately approved referral/unresolved policy.

## 2. Explicit exclusions

Do not build or include:
- seller/owner-side requests or seller intake forms;
- seller-owned property records or owner mandates;
- second-hand/secondary-market property workflow;
- owner property listing and publication management;
- Avito publication/synchronization for owner-owned stock;
- partner inventory or parser/comparable contexts unless separately approved.

These are outside the current agency model, not merely later UI screens.

## 3. Canonical domain objects

| Object | Purpose | Boundary |
|---|---|---|
| Lead | Buyer's enquiry and agency work lifecycle | One buyer request; not a property |
| Contact | Buyer identity and communication channels | Separate from request details |
| Buyer requirement profile | Search preferences and constraints | Linked to purchase lead; progressive capture |
| Developer | Counterparty supplying new-build inventory | Source and freshness must be recorded |
| Residential complex / project | Developer's project | Belongs to a developer |
| Property / unit | Available offer within a project | Canonical inventory unit |
| Shortlist | Candidate units shown to buyer | Must preserve snapshot/price freshness semantics |
| Showing | Visit/consultation event and result | Linked to buyer and selected unit(s) |
| Booking / deal | Confirmed commercial progression | Booking does not itself mean signed contract |
| Publication listing | External channel representation | Not in first-release scope |

## 4. Existing catalogue source model (donor evidence)

The inspected donor source branch `feature/key-os-phase2-won-milestone-ui` contains:
- Developer: name, legal name, website, phone, email, description, active/inactive.
- Project: required developer and name; city, address, description, website and project status.
- Property/unit: required project, building, section and unit number; rooms, area, floor/floors, price/currency, finishing, layout URL, description and inventory status.
- Property history for creation and material price/status/details changes.

This is aligned with the developer-led business. It is donor source evidence, not proof that the catalogue is integrated or accepted on main.

## 5. Buyer request fields

| Attribute | Capture policy | Notes |
|---|---|---|
| Request type | Fixed `purchase` | No seller-side `sale` |
| Property category | Progressive, preferred | Evaluator must not claim comparison until inventory evidence supports it |
| City / target geography | Core when known | Normalize before exact matching |
| District / preferred areas | Optional | Current text address is insufficient for reliable district matching |
| Budget min/max + currency | Progressive | Current matching evaluates RUB only; no implicit FX conversion |
| Rooms min/max | Optional | Matching v2 supports ranges |
| Area min/max (sqm) | Optional | Matching v2 supports ranges |
| New-build segment | Fixed product scope | Do not offer secondary-market selector |
| Purchase purpose | Optional: own use / investment | Investment remains purchase subtype |
| Payment / mortgage | Optional | Do not claim matching until comparable offer evidence exists |
| Purchase horizon | Optional | For agent prioritization |
| Must-have vs preferred | Capture per criterion | Preserve explicit importance; missing means unknown |
| Notes / client context | Optional | Free text supplements structured fields |
| Next action and due date | Operationally required after engagement | Stored in task/follow-up domain, not property details |

Do not require every detail at first contact. The minimum intake is contact identity/channel, purchase intent, broad location/property need when known, source and next action. Missing optional facts are unknown, not zero and not disqualification.

## 6. Buyer Matching v2 — evidence boundary

Current donor evaluator can compare:
- city;
- budget when catalogue currency is RUB;
- rooms range;
- area range.

It reports district as unknown and property type, payment methods, mortgage preference and desired move-in as unsupported where canonical inventory evidence is absent. Missing catalogue values remain unknown, not mismatch. Preserve these semantics; no false match claims or score-driven automatic qualification.

## 7. Data design recommendations (not implementation approval)

- Lead `request_type` should be `purchase` for new first-release manual records; legacy nulls remain unresolved until audited.
- `purchase_purpose` may be optional `own_use` / `investment`.
- `request_details` should contain only buyer search requirements, closed allowlist, sparse optional fields.
- Preserve existing `interest_type`, `interest` and `property` semantics until separately normalized.
- Do not create seller-specific fields, tables or APIs.
- Do not create an independent property type/secondary-market workflow without an explicit business decision.
- Record inventory source, checked-at time and freshness so agents can distinguish developer-confirmed availability from internal notes. Exact implementation remains subject to source audit and approval.

## 8. Acceptance criteria for implementation

- Buyer intake only; no seller-side options.
- New requests use purchase intent.
- Buyer profile progressively captures preferences without blocking intake.
- Catalogue records remain developer → project → unit.
- Matching exposes evaluated, unknown and unsupported criteria honestly.
- Shortlist/showing/booking/deal remain linked to canonical buyer and unit records.
- Inventory freshness/source is visible and no availability is represented as developer-confirmed without evidence.
- No secondary market, owner property, mandate or Avito owner-listing functionality appears in first-release scope.

## 9. Evidence and limits

The KEY OS donor roadmap records Topnlab distinctions between buyer/order, property and service request, and between owned property, publication listing, partner inventory and parser/comparable. A directly accessible Topnlab source tree was not available for a field-level schema audit; no individual field names are attributed to Topnlab here.

**Disposition:** buyer + developer inventory domain baseline. No code/schema/API/UI/data changes. Source and acceptance tests not run. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## Current-main implementation boundary — 2026-12-24

This matrix remains the owner-confirmed business/domain scope, not an implementation or acceptance record. Current main has buyer intake, developer/project/unit catalogue and Buyer Matching source composition. Calendar/showing source is not mounted in the first-slice runtime/BFF/UI; booking/deal lifecycle and document register source is not mounted; lifecycle migration 061 and document register migration 066 are deferred outside active manifest 001–025. Therefore the full journey shown above is a target workflow, not an operational end-to-end capability. The original `INTERNAL_ONLY / NOT PRODUCTION APPROVED` disposition is historical; current status is repository `PUBLIC` / product `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. No source, schema, policy, route or release status changed.
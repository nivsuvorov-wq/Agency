# KEY OS — Provider-neutral property publication readiness checklist

**Date:** 2026-12-11  
**Status:** source coverage assessment; not a provider specification  
**Scope:** compare current canonical property catalogue and attachment capabilities with generic publication capability categories. No assumptions about any particular portal/feed.

## 1. Current source model

Reviewed:
- `023_real_estate_catalog.sql`
- `real-estate-catalog-repository.mjs`
- `025_canonical_booking_inventory.sql`
- `034_crm_attachments.sql`
- `crm-attachment-repository.mjs`
- `s3-compatible-attachment-storage.mjs`
- `crm-http.mjs`
- `first-slice-crm-runtime.mjs`

Current catalogue fields:
- Developer: name, legal name, website, phone, email, description, active/inactive.
- Project: developer, name, city, address, description, website, active/completed/paused/archived.
- Property: project, building, section, unit number, rooms, area, floor, total floors, price, currency, finishing, layout URL, available/reserved/sold/off-market, description.
- Property history records creation, price/status/details changes.
- Deal records can reference canonical project/property; booking reserves the property.
- Attachments can be linked to property and support JPEG/PNG/PDF among allowed MIME types. Metadata tracks private storage, state, scan result and audit. Storage is disabled in default Event Core composition unless explicitly configured.

## 2. Generic publication capability coverage

Legend:
- **Present** — explicit canonical field or mechanism exists.
- **Partial** — some ingredients exist, but required semantics or UI are missing.
- **Absent** — not found in reviewed source.
- **Provider-dependent** — cannot decide until a concrete channel/API/feed is selected.

| Capability category | Current KEY OS coverage | Assessment / follow-up |
|---|---|---|
| Canonical property identity | UUID property ID, project relation, unit identity | **Present** |
| Developer/project identity | Canonical linked entities | **Present** |
| Property type/category | No explicit type field in reviewed property schema | **Absent / provider-dependent** |
| Location | Project city/address; property building/section/unit | **Partial** — no normalized property-level address/geospatial fields |
| Building/unit details | Rooms, area, floor, total floors, finishing | **Partial** — verify field requirements per channel |
| Price | Numeric price + currency | **Present**, but no explicit price validity/effective date |
| Availability | available/reserved/sold/off_market | **Present** for KEY OS; mapping to channel states requires policy |
| Description | Project and property free text | **Partial** — no per-channel content approval/versioning |
| Listing title | No explicit title field | **Absent** — can be derived, but provider-specific length/format rules unknown |
| Photos | Private property attachments; JPEG/PNG allowed | **Partial** — no verified ordering, cover selection, caption, transformation, provider upload flow or enabled storage guarantee |
| Floor plan | Single layout URL | **Partial** — URL semantics/rights/validation not established; not same as managed attachment |
| Video / virtual tour | No explicit field/mechanism found | **Provider-dependent** |
| Contact/agency representation | Developer phone/email/website exist; no clear agency listing contact/profile | **Partial** — avoid assuming developer contact is correct publisher contact |
| Legal publication rights | No property-level rights/consent model found | **Absent** — business/legal rule required |
| Per-channel overrides | No publication model | **Absent** |
| External listing ID and public URL | No publication model | **Absent** |
| Publication state/moderation | No channel state | **Absent** |
| Sync revision/hash/last success | No publication model | **Absent** |
| Provider errors/reconciliation | Generic queue exists; no publication-specific mapping | **Partial** — use existing queue, define domain evidence after provider selection |
| Bulk publishing | No channel batch workflow found | **Absent / defer** |
| Multi-channel accounts | No channel account model found | **Absent / defer until >1 real channel** |
| Export format / feed endpoint | No property publication export endpoint found | **Absent / provider-dependent** |
| Management UI | Local Admin inspected is a test harness; no completed property publishing workflow established | **Absent / unverified** |

## 3. Decisions that should not be made generically

Do not add fields simply because portals sometimes support them. First channel requirements determine:
- category taxonomy and allowed values;
- address granularity and geocoding;
- required title/description rules and character limits;
- price/availability update semantics;
- image count, order, dimensions, format, cover image and upload protocol;
- contact identity and display rules;
- property type/transaction type;
- publication moderation/rejection feedback;
- create/update/pause/remove operations and external ID behavior;
- rate limits, webhook semantics, reconciliation lookup and idempotency.

## 4. Safe provisional mapping

- Canonical property ID → internal mapping key only; never expose as provider ID.
- Developer/project/property fields → source facts, mapped through a provider-specific adapter.
- Property status → input to a policy mapping; never directly overwritten by provider status.
- Attachments → eligible media candidates only after rights/approval checks; do not expose private signed URLs.
- Layout URL → optional source URL only after validating provider support and link permissions.
- Description/title overrides → store against publication relationship, not on canonical property.
- Provider moderation/public URL/external ID → provider-owned publication state.

## 5. Readiness blockers before implementation

1. Confirm publishing is part of first-release product scope.
2. Select the first channel/provider and obtain current API/feed documentation and account access.
3. Identify who owns inventory data and who may approve/publish/pause/remove.
4. Define publisher contact identity (agency vs developer vs agent).
5. Define rights/consent and retention for photos, plans, contact details and public URLs.
6. Verify whether property location/type fields need normalization.
7. Decide how reservation/sale/off-market changes affect each channel.
8. Inspect the existing queue retry and attempt contract against the selected provider's rate limits and ambiguous-write behavior.
9. Define manager-facing preview, validation errors and sync status UI.
10. Set acceptance tests for duplicate publish, retry, timeout-after-create, rejection, media failure, stale property revision and removal.

## 6. Recommendation

The canonical catalogue is a valid starting point for a narrow publication adapter; it is not yet a complete publication-ready inventory schema. Do not add a generic list of real-estate attributes now. Select one channel, map its actual required fields against this matrix, then add only missing canonical facts or channel-specific overrides. Keep publication identity and state separate from property inventory and deal lifecycle.

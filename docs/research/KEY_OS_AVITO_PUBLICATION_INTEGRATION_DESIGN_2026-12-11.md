# KEY OS — Avito property publication integration design

**Date:** 2026-12-11  
**Status:** provider-specific design; implementation not started  
**First channel selected:** Avito (real estate)  
**Branch reviewed:** `feature/key-os-workflow-steps-integrated`

## 1. Executive decision

For Avito, KEY OS must implement a **feed-first integration**, not a direct REST CRUD client.

Avito Business API's ordinary `items` endpoints do not provide full listing create/edit/delete or photo upload. The reviewed API reference states that listing content and lifecycle are managed through Avito Autoload: KEY OS hosts a continuously updated XML feed at a stable HTTPS URL; Avito fetches and processes it according to the configured schedule. The Business API provides the control/observation plane: configure the Autoload profile, trigger an upload, inspect upload history/current/last-successful results, resolve KEY OS feed IDs to Avito item IDs, and retrieve category fields. The only narrow direct content mutation noted in the reference is price update; KEY OS should still keep one feed as the canonical publishing write path to avoid dual-write conflicts.

**Consequences:**
- No REST-based create/edit/delete adapter.
- No separate manual listing data store.
- No direct price update path in the first slice; change canonical property and regenerate feed.
- The Avito XML feed is a projection of KEY OS canonical property + approved media + explicit channel overrides.
- Feed generation and provider upload status are separate concerns.

## 2. Evidence and freshness

Reviewed:
- Avito Business API documentation snapshot in `MissiaL/avito-api`, `references/sections/autoload.md`, `references/index.md`, `SKILL.md`.
- Snapshot README says the OpenAPI catalogue was downloaded 2026-10-03; a later README note says a refresh on 2026-10-18 was unavailable due HTTP 429. This is a third-party mirror of official Avito documentation, not the live Avito API.
- Official Avito links surfaced by that reference: `https://www.avito.ru/developers/api-catalog`, `https://www.avito.ru/autoload/documentation/templates`, `https://autoload.avito.ru/format/xmlcheck/`.
- Avito official Business API tutorial video metadata (2024) and current secondary summaries were used only for orientation, not as the authoritative category schema.
- The exact real-estate category template must be downloaded from the target Avito professional account / official template catalogue and validated with Avito's XML checker before implementation acceptance.

**Not verified:** live API requests, account-specific tariff/access, account profile, current XML schema/template for the selected real-estate subcategory, feed schedule, per-account rate limits, credentials, or live publication.

## 3. Avito control plane

### 3.1 Authentication

The reviewed API reference describes OAuth2 Client Credentials:
- `POST https://api.avito.ru/token`
- `grant_type=client_credentials`, `client_id`, `client_secret`
- Bearer token; documented lifetime 24 hours in the snapshot.
- Cache token until expiry; on 401 refresh once.
- Secrets must live in deployment secret storage/environment, never CRM tables, source files, logs or chat.

Credentials/access are account- and product-dependent. Avito API and Avito Ads credentials are not interchangeable. KEY OS first slice requires only the Business API scope necessary for Autoload and item lookup; no Ads API integration is implied.

### 3.2 Profile and feed configuration

The reviewed reference describes:
- `POST /autoload/v2/profile` for creating/updating Autoload profile configuration;
- profile fields include `feeds_data` (feed name + URL), schedule, `autoload_enabled`, report email;
- `POST /autoload/v1/upload` to trigger processing; snapshot says no more than once per hour;
- feed schedule can be configured in Avito account. A periodic Avito fetch is the normal publishing mechanism.

Before implementation, confirm current operation schemas/security in the live catalog and the target account's permitted feed count/schedule. Do not copy the deprecated v2/v3 report endpoints.

### 3.3 Upload status and item mapping

Use the current v4 upload family described in the API reference:
- `GET /autoload/v4/uploads` — upload history;
- `GET /autoload/v4/uploads/current` and `/current/items` — current upload and item-level results;
- `GET /autoload/v4/uploads/last_successful` and `/last_successful/items` — last fully successful upload and item-level results.
- `/autoload/v2/items/avito_ids` and reverse mapping operations are described for resolving the feed's `Id` to Avito item ID (confirm exact current path/schema before coding).
- `GET /autoload/v1/user-docs/tree` and `GET /autoload/v1/user-docs/node/{node_slug}/fields` expose category tree and leaf-node field requirements in the reviewed snapshot.

**Migration warning:** old Autoload report endpoints are marked deprecated in the reviewed documentation. It says v4 upload methods launched 2026-06-08, old report methods began returning reduced history from 2026-09-08 and are scheduled for removal (410) on 2027-03-08. New KEY OS code must use v4 uploads, not legacy reports.

### 3.4 Direct item API

The reviewed catalogue exposes:
- `GET /core/v1/items` and item detail reads;
- `POST /core/v1/items/{item_id}/update_price` as a narrow price operation;
- promotion and statistics operations.

It does **not** expose general listing CRUD or photo replacement through the normal items REST section. KEY OS will not use the price endpoint in v1; all listing content changes go through the feed so the feed remains the single write path.

## 4. Feed contract

### 4.1 Feed URL

KEY OS serves a stable, authenticated-by-unpredictable-token HTTPS URL dedicated to one Avito account/feed, e.g. a route conceptually like:

`GET /integrations/avito/feeds/{opaque_feed_key}.xml`

The actual route must be implemented in Event Core or a narrowly scoped integration service behind the existing deployment boundary. The opaque key is a revocable read capability; do not expose internal property IDs, CRM tokens or provider credentials in the URL. No browser login, cookies, interactive redirects or expiring signed URLs should be required by Avito's fetcher.

Feed response requirements to verify with Avito:
- UTF-8 XML;
- expected `Ads` root and `Ad` records as specified by the selected template;
- deterministic ordering and stable IDs;
- correct XML escaping/CDATA handling;
- valid Content-Type and cache behavior;
- bounded streaming response, not materializing a huge feed in memory;
- access logs redact the opaque feed key.

The exact `formatVersion`, category taxonomy and full field list must come from the selected account's current official template. A secondary summary suggests `Ads target="Avito.ru" formatVersion="3"`, but do not hardcode this from secondary evidence without checking the official template.

### 4.2 Stable external feed ID

Each publication needs a stable Avito `Id`. Use the KEY OS publication's immutable internal identifier (or a separately persisted stable feed ID) rather than the mutable property unit number, title, address or database row order.

Rules:
- one stable feed ID per property-publication relationship;
- never regenerate when title/price/description/photos change;
- never reuse after a publication is retired;
- persist Avito item ID separately after mapping;
- a change in property ownership or a replacement unit must not silently inherit another publication ID.

### 4.3 Feed inclusion and removals

Feed membership must be governed by an explicit publication policy, not by whether a property happens to be returned from a generic catalogue query.

A publication can be included only when:
- property is active and eligible under agency rules;
- property-publication state is publish-approved;
- required channel fields validate;
- media rights/approval checks pass;
- account and feed are enabled.

Do not infer Avito removal semantics solely from a row disappearing. Before implementation, confirm from current official docs/account behavior how omission, explicit end date/status and feed disablement affect an existing item. Until then, removal is a controlled operation with preview and audit.

### 4.4 Content projection

The adapter maps canonical KEY OS data into Avito's category-specific fields:
- stable `Id`;
- Avito category and leaf category;
- title and description;
- price;
- full address and required location fields;
- transaction type (sale/rent), property type, building/room attributes;
- contact information where permitted;
- photo URLs and any category-specific optional media/attributes.

This is a mapping layer, not a second canonical property schema. Category-specific values must be selected from Avito's official dictionaries, not free-text guesses. Preserve Avito category field code, allowed values, required/optional state and schema/template version in adapter metadata/config, not as arbitrary fields on `key_properties`.

## 5. KEY OS catalogue gap analysis for Avito

Current KEY OS source has canonical developer → project → property records and property-linked private attachments. Property fields found: project, building, section, unit number, rooms, area, floor, total floors, price/currency, finishing, layout URL, availability status and description. No complete publication domain exists.

| Avito requirement category | KEY OS today | Decision |
|---|---|---|
| Stable feed ID | No publication relation | Add on publication record, not property |
| Category / leaf category | No canonical Avito category | Store provider mapping on publication/config; canonical property type may need a domain field if it serves other channels too |
| Sale vs rent / deal type | Not explicit in reviewed property schema | **Blocking gap**: determine whether canonical property describes inventory offer type; add canonical typed field only if business-domain concept, not Avito-specific |
| Property type | Not explicit | **Blocking gap**: canonical property type (apartment, room, house, land, commercial etc.) likely belongs to inventory; derive exact values after taxonomy review |
| Address | Project city/address + building/section/unit | Partial; normalize property address if project address is insufficient for Avito's required address granularity |
| Title | No field | Derive default from canonical facts; store per-channel override only if needed |
| Description | Property/project descriptions | Partial; require publication-specific approved description/override |
| Price | Numeric + currency | Present; verify Avito currency/unit constraints and price policy |
| Rooms/area/floor | Present | Map and validate category-specific constraints |
| Finishing/layout | Present | Category-specific optional mapping; layout URL is not equivalent to an uploaded plan/photo |
| Photos | Private attachments, JPEG/PNG allowed; storage disabled in default composition | Blocking until storage enabled, ordering/cover selection, public delivery/upload compatibility and rights approval exist |
| Contact phone/name | Developer contacts exist; agency/agent publisher contact not established | Blocking business decision: use agency, responsible agent or developer identity |
| Listing rights/consent | Not found | Blocking business rule and audit evidence |
| External item ID / URL | Not found | Persist on publication record from Avito mapping/status |
| Per-item upload results | No Avito adapter | Map v4 upload results back to stable feed ID and show field errors |
| Feed lifecycle and schedule | Not found | Configure once for first Avito account; keep account settings observable |

## 6. Proposed first-slice architecture

1. **Canonical inventory readiness:** add only genuinely missing canonical real-estate facts (especially offer type/property type and normalized address) after the business vocabulary is agreed. Avoid Avito-specific columns on `key_properties`.
2. **Publication relation:** one property × Avito account record with stable feed ID, state, title/description/contact overrides, approved media references, external Avito item ID/URL, submitted revision/hash and last known provider status.
3. **Feed renderer:** deterministic XML projection over eligible publication rows. Stream output, validate against a locally stored versioned mapping schema and Avito's official template. No business rules in XML serialization.
4. **Feed endpoint:** stable HTTPS URL with opaque revocable key; account-specific isolation.
5. **Control-plane adapter:** token cache, profile configuration read/write, manual upload trigger, v4 upload polling, item-level errors and feed-ID ↔ Avito-ID mapping.
6. **Existing queue:** reuse Event Core queue for refresh/verification jobs; do not add a new queue or generic workflow runtime.
7. **Operator UI:** publication preview, per-item validation, publish approval, current state, last successful upload, item-level errors, external Avito link, pause/remove confirmation.
8. **Audit:** actor, before/after state, feed revision, trigger, Avito upload ID and sanitized outcome.

## 7. Failure and consistency rules

- A feed URL returning 500/timeout is not an empty feed; never treat it as instruction to remove all ads.
- Do not publish partial/truncated XML. Return an explicit server error and alert operators.
- Keep last-known-good feed revision and last-successful Avito upload separately.
- A successful HTTP fetch by Avito is not proof every item published; only item-level upload results establish that.
- A successful feed upload is not proof of moderation approval if moderation is asynchronous; use provider status.
- Retry transient API errors with bounded backoff; respect per-endpoint rate limits and 429.
- On 401 refresh token once; on 403 surface access/scope/account issue, do not loop.
- Handle 207/partial item results where endpoint returns them; don't mark entire batch successful if individual items failed.
- Scrub tokens, feed key, phone numbers and private image URLs from logs.
- Do not let provider-side removed/rejected state change KEY OS property availability or deal state.

## 8. Implementation gates

No production implementation until:
- [ ] A real Avito professional account is available and Autoload for Real Estate is enabled/eligible.
- [ ] Account's exact real-estate leaf category and current official XML template are downloaded.
- [ ] Current API schemas/security for profile, upload, v4 status and category fields are verified against live catalog.
- [ ] Offer type/property type/address/contact vocabulary is agreed in canonical KEY OS domain.
- [ ] Photo storage and public media delivery are enabled and secured.
- [ ] Agency confirms who owns publication approval and which contact is displayed.
- [ ] Rights/consent, listing end-of-life and reserved/sold policy are approved.
- [ ] One test listing is validated in Avito's XML checker and processed in the target account.
- [ ] End-to-end tests cover duplicate IDs, duplicate trigger, feed failure, malformed XML, partial upload, moderation rejection, ambiguous API response, token expiry, 429 and removal.

## 9. Donor reuse

- **Topnlab:** retain per-channel publication state, provider-scoped IDs, safe reconciliation, incomplete-fetch guard, source provenance and operator sync diagnostics.
- **Twenty:** reuse existing background queue, idempotency, attempt history, permissions and bounded logs.
- Do not copy Topnlab/ Twenty runtime or create generic connector infrastructure.

## 10. Decision

Avito is the first provider. Implement the integration as a **single-account, real-estate XML Autoload adapter** with Business API control-plane support and v4 upload observability. Do not build direct REST CRUD, multi-provider framework, cross-portal listing engine, MLS ingestion or automatic ad content generation in the first slice.

The immediate next implementation work is not schema migration. First obtain the target account's real-estate template and settle canonical property type / offer type / address / publisher contact / photo rights. Then write exact field mapping and acceptance fixtures.

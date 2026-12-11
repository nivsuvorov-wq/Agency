# KEY OS — Property publication domain design

**Date:** 2026-12-11  
**Status:** design proposal; no schema or runtime implementation authorized by this document  
**Branch reviewed:** `feature/key-os-workflow-steps-integrated`

## 1. Decision

KEY OS keeps `key_properties` as the canonical owned inventory record. A listing/publication is not a second property and must not duplicate the full property card.

The publication domain represents the relationship between one canonical property and one external publishing destination/account. It owns channel-specific publication identity and synchronization state, while property facts remain owned by the canonical catalogue.

This is a conditional capability: implement only when the first release has a confirmed need to publish agency/developer inventory to at least one selected channel.

## 2. Existing foundations verified in source

- `023_real_estate_catalog.sql` defines `key_developers`, `key_projects`, `key_properties` and append-only property history.
- `real-estate-catalog-repository.mjs` exposes validated catalogue list/create/update operations; managers create/update, active agents and managers can read.
- `crm-http.mjs` mounts `/api/crm/catalog/{developers|projects|properties}` GET/POST/PATCH routes.
- `025_canonical_booking_inventory.sql` adds canonical property/project references to deals; the booking flow reserves inventory.
- `034_crm_attachments.sql` and `crm-attachment-repository.mjs` allow private attachments on `parent_type='property'`; storage adapter is S3-compatible and injected. In the reviewed default runtime, storage is disabled unless deployment composition explicitly enables it.
- `first-slice-crm-runtime.mjs` composes the catalogue, buyer matching and attachment repositories into CRM HTTP.
- The reviewed `local-admin` application is an operational test harness for leads/tasks/events/audit, not evidence of a finished property-management/publication UI.

**Current absence in reviewed Event Core source:** no publication/channel repository, provider account/credential binding, external listing ID mapping, publication status, provider sync attempt history, feed export endpoint or channel UI was found.

## 3. Domain boundaries

| Concept | Canonical owner | Publication relationship |
|---|---|---|
| Developer, project, property facts | Existing catalogue | Read and map; never duplicate as another property |
| Property availability/reservation/sale | `key_properties.status` + booking/deal lifecycle | Read as input; never overwrite from an ad portal |
| Listing content for a channel | Derived/mapped projection from property + approved media + channel overrides | Store only channel-specific overrides and the payload revision/hash actually sent |
| External listing identity | Publication record | Provider + account + external listing ID |
| Publication state | Publication record | Independent of property availability |
| Provider sync attempt/result | Existing background queue + narrow publication attempt/audit record | Operational integration state, not sales lifecycle |
| Photos/documents | Existing private attachment storage | Reference approved media; don't duplicate binary storage |

Never use one overloaded status for both inventory and publication. Example: a property can remain `available` while a portal publication is `rejected` or `paused`.

## 4. Minimal logical model (not final SQL)

### 4.1 Channel account

A configured destination/account, created only for a selected provider:
- stable internal ID;
- provider key (e.g. portal/feed integration identifier);
- account/agency scope;
- enabled/disabled state;
- non-secret connection reference (credentials live in a secrets boundary, never in ordinary CRM rows);
- capability/config version and timestamps.

Do not build a generic connector marketplace. One provider/account is enough for the first slice.

### 4.2 Property publication

One row per canonical property × channel account:
- internal publication ID;
- `property_id` FK to `key_properties`;
- `channel_account_id` FK;
- channel-specific state: `not_submitted`, `queued`, `published`, `paused`, `rejected`, `removed`, `sync_error`;
- external listing ID (nullable until provider accepts creation);
- external public URL (nullable);
- channel-specific overrides only (JSON object with strict schema/version, e.g. title/description/category/contact/price override where legally and commercially allowed);
- last submitted property revision/hash;
- last successful sync timestamp;
- last attempt timestamp and sanitized error code/message;
- created/updated timestamps and actor attribution.

Unique constraint: (`property_id`, `channel_account_id`). External identity unique within provider account: (`channel_account_id`, `external_listing_id`) when non-null.

### 4.3 Publication attempt evidence

Do not make a second generic job engine. Reuse Event Core's existing background queue for execution. Persist only the domain evidence needed to answer:
- what operation was attempted (create/update/pause/remove/reconcile);
- which publication and provider request/correlation ID;
- idempotency key and payload hash/revision;
- started/completed timestamps;
- outcome (success/retryable failure/permanent rejection/unknown);
- sanitized provider error code and short diagnostic;
- actor or system trigger.

Keep request/response bodies bounded and scrubbed. Never persist access tokens, personal contact data beyond approved payload needs, or raw provider secrets in logs.

A separate append-only attempt table is justified only if the existing queue attempt history cannot answer publication-specific support/audit questions. Verify the queue schema before adding one.

## 5. Lifecycle contract

1. Manager creates/configures one channel account after provider selection.
2. Manager or authorized inventory operator selects a canonical property and requests publish.
3. Validate property status, required fields, channel-specific required fields, rights/consent for media and allowed contact details.
4. Create or update the property-publication relationship and enqueue an idempotent operation in the existing queue.
5. Worker maps canonical property + approved attachments + explicit channel overrides to provider payload.
6. Provider response is classified:
   - accepted/published: persist external ID/URL and successful revision;
   - validation rejection: keep property intact; publication becomes rejected with actionable field errors;
   - retryable transport/provider failure: retry with bounded policy;
   - ambiguous timeout after write: reconcile by idempotency/external lookup before issuing another create.
7. Periodic reconciliation (if provider supports it) fetches authoritative provider state and updates only publication state/identity, never canonical property availability.
8. Property edits mark affected publication as needing update by comparing current property revision/hash with last submitted revision. They do not silently mutate the external listing.
9. Sold/reserved/off-market property changes raise a policy decision for channel action (pause/remove/update). They do not automatically delete listings until agency policy is explicit.

## 6. Source-of-truth and conflict policy

- KEY OS is source of truth for canonical property facts, availability, ownership and deal linkage.
- Provider is source of truth for external listing ID, moderation result, publication URL and provider-side delivery state.
- Channel overrides are explicit and visible; they never overwrite canonical property values.
- Provider callbacks/webhooks are wake-up signals. Fetch provider state before applying changes when the API supports it.
- A failed/incomplete provider fetch is not evidence that an external listing disappeared.
- External deletion/removal must be explicit and auditable.
- Do not let a portal change `key_properties.status` to `sold`; sales are established by KEY OS deal/booking lifecycle.

## 7. Media and data protection

- Reuse existing property attachments; do not create a second photo/document store.
- The existing attachment type allowlist includes JPEG/PNG and PDF; image ordering, cover selection, caption/alt text, image transformation and channel-specific media validation are not established in the reviewed source.
- Only attachments in an approved/available state may be exported.
- Define ownership/rights, consent, retention, removal propagation and provider-side cache behavior before live publishing.
- Never expose private signed attachment URLs as permanent public media URLs. A provider adapter must upload/copy media through a controlled flow or use provider-approved media upload semantics.
- Do not include identity/passport/bank documents in property publication payloads.

## 8. First-slice scope

For a first selected provider, the smallest useful slice is:
- one channel account;
- one property → one publication record;
- create/update/pause (remove only if business policy requires);
- external listing ID and URL;
- explicit channel state + last success/attempt + actionable last error;
- mapping validation and preview before first publish;
- one idempotent queue handler;
- reconciliation for ambiguous writes and provider-side status;
- manager-only configuration and publish permissions;
- audit and tests for duplicate request, retry, timeout-after-create, rejection, property status changes and missing media rights.

Out of scope for first slice:
- multi-provider abstraction framework;
- multi-tenant marketplace;
- automatic cross-portal price optimization;
- parser/MLS external inventory ingestion;
- AI-generated descriptions;
- bulk publish until single-property correctness is accepted;
- full image editor/CDN/transcoding pipeline unless selected provider requires it.

## 9. Donor transfer from Topnlab and Twenty

**Topnlab patterns worth transferring:**
- separate own inventory from publication/feed state;
- keep per-channel advertising flags and external IDs separate from property facts;
- use IDs/batches/rate limits in adapters;
- fetch authoritative records after webhook notifications;
- safe reconciliation that refuses destructive action after incomplete fetch;
- preserve external user/record identity and change provenance.

**Twenty patterns worth transferring:**
- reuse existing background queue, idempotency and attempt tracking;
- explicit action/permission context and bounded logs;
- observable execution and recoverable failure;
- avoid a visual workflow constructor for a fixed provider sync lifecycle.

No donor runtime, schema copy or code copy is proposed.

## 10. Acceptance criteria before implementation

- [ ] First-release owner confirms property publication is in scope.
- [ ] One actual provider/channel is selected; API/feed contract and credentials path are available.
- [ ] Supported operations, rate limits, payload requirements, media upload and moderation semantics are documented.
- [ ] Agency policy defines who may publish, pause, remove and approve channel overrides.
- [ ] Canonical property field coverage is compared against provider-required fields.
- [ ] Media rights/consent and retention are approved.
- [ ] Existing queue's retry, attempt and reconciliation capabilities are inspected.
- [ ] UI flow is defined for preview, errors, state and external URL.
- [ ] Tests cover idempotency, duplicate delivery, ambiguous writes, failed reconciliation and no mutation of canonical inventory.

## 11. Implementation decision

**Do not implement the publication schema yet.** The product requirement and provider are not selected. The correct next action is a provider-neutral field coverage checklist and a short business decision record. Once a concrete portal/feed is selected, specialize the contract against its API and only then create the smallest schema and adapter.

# KEY OS — Topnlab domain and API deep audit

**Date:** 2026-12-11  
**Repository/branch reviewed:** `nivsuvorov-wq/Agency`, `feature/key-os-workflow-steps-integrated`  
**Donor evidence:** public documentation extracts and integration code in `nick4man/victory` (third-party integrator repository, not Topnlab source).  
**Purpose:** classify Topnlab capabilities by evidence and API surface, map them to current KEY OS, and identify only justified donor transfers.

## 1. Evidence standard

| Label | Meaning |
|---|---|
| **API documented** | Endpoint, payload or behavior appears in the API extracts stored in `nick4man/victory/.claude/docs/topnlab/`. It is not a live vendor guarantee. |
| **Manual/UI evidence** | Described as a user-facing Topnlab feature in the public/manual-derived audit material, but no matching API operation was found in the reviewed API extracts. |
| **Third-party implementation evidence** | A real integrator has code for the capability. This proves an integration pattern/use, not Topnlab internals or general API availability. |
| **Not established** | The reviewed evidence does not establish the capability. This is not proof that Topnlab lacks it. |

The API extracts identify themselves as conversions of four Topnlab API PDFs, dated 2026-05-09 in the repository README. The primary PDFs are not in the reviewed repository; the README says the original export is outside the repo. No live Topnlab API request or vendor confirmation was performed.

## 2. Topnlab API surface — verified from the extracts

### 2.1 Core entity families

**API documented:**
- `realty`: seller/landlord property cards.
- `order`: buyer/tenant request cards.
- `service`: configurable service-order cards.
- `get-ids` retrieves IDs filtered by type and documented dimensions including action, realty type, creation/update dates, stage, deal state, advertising flags and feed flag.
- `get-entities` retrieves card payloads; up to 300 IDs per request; `append=stages|deals|statuses` adds lifecycle detail.
- Payloads include custom fields (`fc_*`) with field name/type/options/value, responsible user, parent/child entity references and source metadata.
- `getoptions` provides default-field option dictionaries.
- `get-entities-logs` and `get-event-types` expose change history with actor, timestamp, event type and event data.
- `get-notes` / `set-note` read and write public notes.
- Custom-field patching is documented; default-field editing is explicitly not supported by that endpoint.
- API rate limits documented in the extracts: 1 request per 6 seconds for `get-ids` and `get-entities`; 1 request per second for MLS/parser/log endpoints. Batch sizes differ by endpoint.

**KEY OS mapping:**
- Buyer/tenant order semantics map to the existing lead + contact + buyer-requirement model, not a new Topnlab-named order aggregate.
- The KEY OS canonical property catalogue is developers → projects → properties; buyer requirements and shortlist items already reference it.
- Existing audit events, interactions/notes and task records must remain distinct. External logs should be imported only with stable external event IDs and explicit source/actor identity.
- Metadata/custom fields are extension mechanisms, not replacements for canonical real-estate or sales entities.

### 2.2 Lifecycle dimensions

**API documented:**
- Topnlab exposes stage IDs separately from coarse business/deal states. Documented state examples: lead, active, ad, prepayment, denied, deal, deferred and archive.
- Optional appended data includes stage information, deal/prepayment details and status-specific information such as rejection reason or deferred-until date.
- A stage-list endpoint is documented.
- Call-center transfer endpoints accept an optional `stage_id` when assigning a request/property/service to a user.

**Not established by reviewed API extracts:**
- A general-purpose endpoint to transition any existing record to any arbitrary stage/state, with full validation and history semantics.
- Whether every manual UI transition is available over the public API.

**KEY OS decision:** keep sales stage, qualification, commercial outcome and archive/work state independent. Do not copy Topnlab's enum values as KEY OS statuses. The existing KEY OS lifecycle decisions and canonical commands remain authoritative.

### 2.3 Webhooks and synchronization

**API documented:**
- Topnlab sends form-encoded POST notifications containing `id` and `type` (`realty`, `order`, `service`) on create/update.
- The webhook is a change signal carrying an identifier, not a complete record.
- API extracts describe polling by IDs and subsequent entity fetch.
- The documented API does not expose a public endpoint for registering webhook URLs; registration is manual in Topnlab UI according to the third-party setup note.

**Third-party implementation evidence:**
- `victory` authenticates webhook requests, deduplicates short-lived retries, queues import work and maintains a last-seen timestamp.
- The implementation has both webhook and periodic reconciliation paths.
- A notable failure guard avoids archiving records when a bulk fetch was incomplete or malformed; an empty/failed API response must not be interpreted as an empty catalogue.
- Non-idempotent outbound create operations are treated cautiously when the transport outcome is ambiguous.

**KEY OS transfer:** adopt the integration principles, not Rails/Redis implementation:
1. authenticated webhook receipt;
2. durable receipt/idempotency key scoped to provider + entity type + external ID + event identity/window;
3. enqueue through the existing KEY OS background queue;
4. fetch authoritative state after notification;
5. idempotent upsert with external identity mapping;
6. reconciliation cursor/sweep with completeness guard;
7. sync run metrics, errors and lag visibility.

No Topnlab connector should be built until a concrete provider/account and migration/sync ownership are approved.

### 2.4 Realty, advertising, MLS and parser

**API documented:**
- Company-owned realty cards have advertising/feed dimensions such as currently advertised, ever advertised and feed-enabled.
- `get-entities-from-mls` and `get-entities-from-parser` return projections for supplied IDs, with a documented maximum batch of 100 and 1 request/second.
- The third-party integrator's code review explicitly determined that the MLS endpoint returns the agency's own realty cards in their MLS-network projection, not all other agencies' listings. It deprecated its attempted MLS sync as a duplicate of the own-property catalogue.
- The parser endpoint is a separate external-data surface, but the reviewed evidence does not establish a complete external comparable discovery/search API or universal rights to reuse parsed content.

**KEY OS mapping:**
- Existing KEY OS catalogue is canonical owned inventory.
- Do not merge owned inventory, per-channel publication state, partner inventory and parsed/comparable observations into one property row or overloaded status.
- A future publication domain should be a per-property/per-channel projection with provider listing ID, publication state, last sync, errors and source-of-truth/conflict rules.
- A future external inventory/comparable domain must retain source, observed time, rights/provenance and freshness separately from owned inventory.
- Topnlab's MLS projection is not a reason to create a second KEY OS property catalogue.

**Priority:** high only if KEY OS first-release scope includes publishing agency-owned listings or aggregating external inventory. Otherwise defer.

### 2.5 Calls and telephony

**API documented:**
- Call-center API can create buyer requests, property cards and service requests, and transfer responsibility.
- `importCall` creates a call record with caller/callee numbers, direction, internal extension, start/end timestamps, answered flag, linked order/property/short property ID and recording path.
- The API describes success, success-with-warning, validation failure and other error responses. It warns that missing/no response is an error outcome.
- The docs describe Asterisk or similar PBX integration.

**KEY OS mapping:**
- Existing interactions are human-entered activity records, not a provider-synchronized call ledger.
- If telephony is selected, create a provider call event/receipt model (or equivalent canonical integration table) and project it into the lead timeline. Preserve provider call ID, direction, timestamps, answer state, linked lead/contact/property, recording reference and provider metadata.
- Do not store recording binaries in a generic interaction text field. Use the existing attachment/storage security boundary for media references and define retention/access/consent policy.
- Do not add a generic call center module before selecting PBX/provider and confirming the agency workflow.

**Priority:** conditional B, dependent on telephony provider selection.

### 2.6 Services

**API documented:**
- `service` is a distinct card family in the general API.
- Call-center API documents creating a service request with a service type ID, contact details, owner email, private/public comments and transfer of responsibility.
- Service type IDs are configurable; child/parent entity links can appear in payloads.

**KEY OS mapping:** no service-request aggregate is established in the reviewed KEY OS Event Core source. Do not force service cases into leads, tasks or interactions.

**Decision needed before implementation:** does the first KEY OS product scope include mortgage assistance, legal support, insurance or other post-sale/client services as independently owned and tracked cases? If no, explicitly defer. If yes, define the service lifecycle, responsible team, SLA and relation to lead/deal before schema work.

### 2.7 Team structure and roles

**API documented:**
- `getUsers` returns users, role identifiers/names, account status, email, phone and department reference.
- `getStructure` returns the company tree; the third-party implementation recursively maps departments, parent department IDs, chiefs and user membership.
- User statuses include active, fired, invited and blocked in the extracts.

**Third-party implementation evidence:** the integrator soft-deactivates fired staff and retains their records to preserve historical ownership/audit relationships.

**KEY OS mapping:** employee directory/authentication and manager/agent authorization foundations exist. The current model is not evidence of a complete office/department/position hierarchy.

**Transfer:** first write the actual KEY OS agency role/permission matrix and reporting lines. Add team/department hierarchy only where it changes access, assignment, management reporting or commission ownership. Never use Topnlab role IDs as KEY OS roles.

### 2.8 Client identity and legal parties

**API documented:**
- Separate physical-person, legal-person, child and signer record field groups.
- Includes names, date of birth, identity document, INN/SNILS, addresses, bank account data, legal entity identifiers, director data and signer authority details.
- A `get-by-entity` operation retrieves clients linked to an entity.

**KEY OS mapping:** the reviewed KEY OS contact and buyer-qualification model does not establish a full transaction legal-party registry. The current buyer qualification design deliberately treats finance information as buyer context, not a document vault.

**Decision:** do not port these fields wholesale. Add legal entities, signers or identity documents only when a specific transaction/document workflow requires them. Use separate sensitive-data scopes, purpose limitation, access audit, retention and deletion rules. Do not place passport/bank details in ordinary contact custom fields.

### 2.9 Reports

**API documented:**
- API can register, rename, reorder and delete custom report menu entries.
- It can list registered report menu items and available Topnlab pages.
- When a user launches a report, Topnlab sends user context, selected record IDs and report ID to an external callback; the callback returns a download URL within a documented short timeout.

**Not established:** a public API for building arbitrary metric definitions, report query logic or dashboard visualizations. The endpoint is a custom-report menu/callback integration, not evidence of a full report-builder API.

**KEY OS mapping:** existing Sales, Marketing, Operations, Finance and Agent KPI read models remain canonical. A configurable report-definition layer is a separate later requirement; do not create a second analytics subsystem.

### 2.10 Documents and templates

**Evidence:** the manual/domain audit describes document templates, numbering and transaction documents. The reviewed API extracts do not establish template CRUD, numbering APIs or a complete document-generation/signing API.

**KEY OS mapping:** scoped attachments exist; a complete template/numbering/signing engine is not established.

**Transfer:** first define the actual deal document checklist, required documents by transaction type, owner, review/signing state and storage policy. Only then consider templates and numbering. Keep legal party PII outside generic files metadata.

### 2.11 Import/export

**API documented:**
- Batch ID and entity retrieval, with explicit batch sizes and rate limits.
- Custom field patching and public notes.
- No general CSV/Excel import/export mapping API was established in the reviewed extracts.

**Third-party implementation evidence:**
- Bulk import uses per-segment tracking, explicit fetch errors, idempotent upserts, and refuses destructive archive reconciliation after incomplete fetches.
- Option dictionaries and custom-field schemas are treated as mapping metadata.
- Sync status/error summaries are persisted for operators.

**KEY OS mapping:** no general-purpose CRM import/export wizard was established in the reviewed Event Core tree. Candidate later capability: import preview → field mapping → validation/deduplication → dry run → idempotent upsert → row-level error report → controlled rollback/repair. Export must be permission-scoped and auditable.

## 3. KEY OS source crosswalk

Reviewed current branch files include:
- `real-estate-catalog-repository.mjs`, `023_real_estate_catalog.sql`: canonical developers, projects, properties and property history.
- `buyer-matching-repository.mjs`, `024_buyer_matching.sql`: one buyer requirement profile per existing lead and canonical property shortlist items.
- Existing CRM repositories for leads, contacts, tasks, interactions, deals, saved views, record relations, attachments, calendar, analytics, notifications and audit.
- No Topnlab connector/client, external publication channel projection, provider call ledger, service-request aggregate, general import/export pipeline or document-template engine was found in the reviewed Event Core source directory.

**Important boundary:** this is source-presence evidence for the reviewed branch, not runtime acceptance. No migrations, tests, browser flows, live provider calls or deployment were run.

## 4. Donor transfer register

| Candidate | Donor value | KEY OS status | Decision |
|---|---|---|---|
| Buyer/tenant requirements | Requirement fields, separate lifecycle dimensions, stage metadata | Existing lead + qualification + buyer requirement + shortlist | **Already represented.** Reconcile fields and UX; no duplicate order aggregate. |
| Owned property catalogue | Typed property fields, advertising/feed metadata | Canonical developers/projects/properties | **Already represented in core.** Add only validated property fields, not another catalogue. |
| Publication channels | Per-channel state, external listing IDs, sync health | Not found as a complete domain in reviewed source | **Potential next domain gap**, conditional on first-release scope. |
| External inventory/parser | Source-separated observations and freshness | Not found as a canonical external-inventory domain | **Conditional.** Keep separate from owned properties. |
| Call records | Provider call identity, direction, timestamps, answer and recording reference | Generic interactions exist; provider call ledger not established | **Conditional** on PBX/provider selection. |
| Service cases | Configurable service types and independent lifecycle | Not found | **Conditional product decision**, no implementation yet. |
| Team hierarchy | Parent/child departments, chiefs, user membership | Employee directory and roles exist; full hierarchy not established | **Map actual agency first.** |
| Sensitive legal parties | Legal entity, child, signer and authority data | Not established | **Defer** until a concrete deal-document use case; strong privacy boundary. |
| Configurable reports | Report menu/callback integration | Fixed analytics read models exist | **Do not duplicate analytics.** Report definitions only if management asks for self-service metrics. |
| Document templates | Template/numbering concepts | Attachments exist; generator not established | **Later**, after deal checklist and legal process. |
| General import/export | Mapping, batch retrieval, row errors, reconciliation safety | No general wizard found | **Candidate platform capability**, after source-of-truth and dedup rules. |
| Workflow constructor | Configurable stages and process rules | KEY OS domain lifecycle and workflow foundations exist | **Do not port constructor.** Complete explicit domain commands first; automate only proven cross-record side effects. |

## 5. Highest-value integration patterns to retain

1. **Webhook is only a wake-up signal.** Fetch authoritative entity state after receipt.
2. **External IDs are provider-scoped identities.** Never use them as KEY OS primary keys.
3. **Batch/rate-limit discipline belongs in the adapter.** Respect per-endpoint limits and batch sizes; do not assume one global throttle.
4. **Empty result and failed fetch are different states.** A malformed response must never trigger destructive archive/deletion.
5. **Upsert must be idempotent.** Replays and periodic reconciliation should converge.
6. **Ambiguous writes need reconciliation.** A network timeout after sending a create request is not proof that the provider did not create the record.
7. **Preserve provenance.** Keep source, external ID, observed/synced timestamps, sync run and row-level errors.
8. **Separate provider events from user-authored interactions.** Call records, notes, tasks and audit events are different records.
9. **Soft-deactivate external users; do not erase history.** Translate the pattern to KEY OS identity lifecycle only if external directory sync is selected.
10. **Treat custom fields as metadata.** Preserve field type/options and validate mappings; never map by display label alone.

## 6. Updated implementation order

### T0 — Finish current domain contracts (no new donor module)
- Keep the existing buyer qualification and lead lifecycle decisions canonical.
- Verify that property inventory fields and buyer requirement fields cover the first agency's real work.
- Preserve the existing calendar/showing/task and analytics subsystems.

### T1 — Decide whether publication is in first-release scope
If yes, produce a small publication-domain design before code:
- property ↔ channel relationship;
- external listing ID and provider;
- publication state and channel-specific state;
- last successful sync, last attempt, error;
- field ownership/conflict policy;
- idempotent provider upsert and reconciliation;
- media/consent/rights boundaries.
Do not start with a general integration platform.

### T2 — Select one external source and one narrow integration
Only after T1: provider adapter, webhook receipt, background queue handler, canonical upsert, sync run/errors, reconciliation safety and acceptance tests. No Topnlab-specific code until actual vendor account/API credentials and first source are chosen.

### T3 — Conditional telephony
Choose PBX and recording provider; map provider call IDs and webhook semantics; add call ledger/timeline projection with retention and access controls.

### T4 — Conditional service cases and transaction documents
Only after product scope, ownership and legal process are approved.

### T5 — Import/export and configurable reporting
Prioritize when a real data migration/management use case is selected. Reuse existing repositories and read models.

## 7. Explicit non-goals

- No copy of Topnlab source code (none was reviewed).
- No Topnlab runtime dependency.
- No duplicate buyer-order, property-catalogue, task, note, calendar or analytics subsystem.
- No generic workflow/business-process constructor.
- No default ingestion of passport, bank, child or signer data.
- No assumption that Topnlab MLS means cross-agency inventory.
- No service-request, telephony, document-generator or import/export platform without first-release product scope.

## 8. Verification and limitations

Reviewed:
- `nick4man/victory/.claude/docs/topnlab/README.md`
- `listings-and-mls.md`, `call-center.md`, `clients-fields.md`, `reports.md`
- `docs/topnlab-webhook-setup.md`
- third-party `Topnlab::Client`, `Importer`, `OrderMapper`, `NotesSyncService`, `ActivityLogFetcher`, `StaffSyncService`, MLS sync adapter and webhook controller
- KEY OS source files and SQL migrations listed in section 3
- current KEY OS roadmap.

Not performed: live Topnlab API calls, vendor confirmation, full manual PDF review, runtime tests, browser acceptance, DB migration execution or deployment. The third-party integrator's production bug fixes and mapping assumptions are useful cautionary evidence, not canonical vendor semantics.

PR #151 remains source-only until its current state and runtime acceptance are independently verified. Do not describe the branch as deployed or production-ready.

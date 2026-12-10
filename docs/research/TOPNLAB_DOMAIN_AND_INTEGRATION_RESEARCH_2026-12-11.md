# Topnlab: domain model and integration research

**Date:** 2026-12-11  
**Purpose:** use public evidence to improve KEY OS's real-estate CRM domain model and workflow priorities.  
**Scope:** public GitHub repositories and API-documentation extracts only. This is not reverse engineering of Topnlab's private application internals.

## Executive conclusion

The public evidence is useful primarily as a map of the real-estate agency operating domain and of integration failure modes. It does not expose Topnlab's internal application source, database schema, UI implementation, or proprietary business logic.

The strongest source is [nick4man/victory](https://github.com/nick4man/victory), which contains a working Ruby client/integration, API documentation extracts, import/synchronization services, webhook handling, jobs, and a migration roadmap toward a proprietary CRM. A second repository, [Vindma2903/topnlab-bot](https://github.com/Vindma2903/topnlab-bot), contains a smaller Python/FastAPI integration project and API-documentation files. Neither repository is the Topnlab product source code.

## Sources and evidence quality

| Source | What it provides | Evidence classification |
|---|---|---|
| [Victory docs hub](https://github.com/nick4man/victory/blob/main/.claude/docs/topnlab/README.md) | Index of four Topnlab API documentation extracts; integration map; update date stated as 2026-05-09 | Third-party copy of vendor docs; validate freshness |
| [Listings and MLS API notes](https://github.com/nick4man/victory/blob/main/.claude/docs/topnlab/listings-and-mls.md) | Entity IDs, entity payloads, custom fields, stages, logs, notes, users, structure, MLS/parser endpoints | API contract evidence as documented by integrator |
| [Call-center API notes](https://github.com/nick4man/victory/blob/main/.claude/docs/topnlab/call-center.md) | Lead/object/service creation, reassignment, call records, phone-source attribution | API contract evidence as documented by integrator |
| [Client implementation](https://github.com/nick4man/victory/blob/main/app/services/topnlab/client.rb) | Actual HTTP client, batching, throttling, response-shape normalization and defensive validation | Working third-party integration code |
| [Webhook controller](https://github.com/nick4man/victory/blob/main/app/controllers/webhooks/topnlab_controller.rb) | Event intake, authentication, deduplication and dispatch to jobs | Working third-party integration code |
| [Import and sync services](https://github.com/nick4man/victory/tree/main/app/services/topnlab) | Property/client/staff/stage/note/order synchronization | Working third-party integration code |
| [Migration roadmap](https://github.com/nick4man/victory/blob/main/.claude/docs/topnlab/migration-roadmap.md) | Third-party team's plan for replacing Topnlab with its own CRM | Another team's design notes, not vendor architecture |
| [topnlab-bot](https://github.com/Vindma2903/topnlab-bot) | Python/FastAPI integration and additional API docs | Independent integration project |

## Domain model visible through the API

### 1. Core business records

- **Realty / property owner record** (type=realty): property, owner/seller/landlord context, property type, sale/rent action, advertising state and publication data.
- **Order / buyer inquiry** (type=order): buyer/tenant demand, requirements, responsible agent, stage and deal state.
- **Service request** (type=service): configurable request types, e.g. mortgage or other agency service; identified by a configurable service type ID.
- **Calls and communications**: call direction, caller/callee, internal extension, timestamps, answer state, recording URL, and links to a client/order or property.

The API distinguishes these record families rather than treating every CRM card as a generic lead. KEY OS should preserve this distinction in its domain model.

### 2. Lifecycle and workflow dimensions

The documented API exposes stage IDs and additional stage payloads, plus coarse deal states such as lead/data collection, active/in progress, advertised, prepayment, denied, deal, deferred and archive. Denial and deferred states can carry extra status details such as reason or date.

Important design implication: **pipeline stage, business outcome/status, and archival state are different dimensions**. KEY OS should not collapse them into one enum. A workflow step may update a business record, but workflow execution state is not the same thing as the CRM card's sales stage.

### 3. Configurable fields and relationships

Entity responses may contain constructed/custom fields (fc_*) with field name, type, current value and available options. Payloads can also include parent entity, child entities, contract types, responsible user, and optional appended stage/deal/status information.

Implications:
- custom-field definitions and values should be versioned separately;
- values should retain type and option identity, not only display text;
- parent/child links should be first-class relationships;
- responsible-agent identity should be an explicit assignment with history, not just a mutable text field;
- vendor IDs should be stored as external references, not used as KEY OS primary keys.

### 4. Organization model

The API exposes users and a company structure containing departments, parent-child department relationships, users and department heads. This suggests an agency CRM needs a hierarchy beyond a flat list of agents: company -> department/team -> manager -> agent, with assignment and visibility rules.

### 5. Activity, audit and reporting

The documented surface includes entity change logs, public notes, call records and configurable reports. These should be considered distinct capabilities: immutable audit/event history; human-readable notes and communication timeline; telephony activity and recordings; configurable reporting definitions and result snapshots.

## Integration patterns and operational lessons

### Event intake and reconciliation

The documented webhook model sends entity ID and entity type on create/update. The Victory integration authenticates the webhook, deduplicates repeated (type, id) deliveries, then enqueues asynchronous import/sync work. It also tracks webhook health.

For KEY OS, this reinforces a safe pattern:
1. authenticate and validate inbound event;
2. persist an inbox receipt/deduplication identity;
3. enqueue durable work;
4. fetch the latest source entity;
5. map/upsert idempotently;
6. record outcome and expose lag/failure state.

Do not assume webhook delivery is exactly once or that the event payload contains the complete entity. Treat the event as a notification to fetch authoritative current state.

### Batching and rate limits

The API notes describe batch retrieval (up to 300 IDs for entity payloads; other endpoints have smaller limits) and throttling around one request per six seconds for ID/entity retrieval, with faster limits for selected endpoints. The Ruby client implements per-endpoint throttling and batch loops.

KEY OS adapters should therefore declare endpoint-specific rate limits, batch limits, retry policy and pagination/cursor behavior as provider capabilities. Do not hard-code one global provider throttle.

### Fail-closed import safety

The integration code explicitly rejects malformed or error-shaped responses instead of silently interpreting them as an empty result. It documents a production failure mode: an empty/invalid fetch can be mistaken for a complete empty catalogue, causing valid local properties to be archived/deactivated.

KEY OS importers must distinguish authoritative empty result; partial result; malformed response; timeout/transport ambiguity; authorization failure; and source deletion/archive event.

Only an authoritative complete snapshot or explicit source lifecycle event may justify mass archival. A failed fetch must never be treated as proof that records disappeared.

### Ambiguous writes

The call-center docs describe HTTP 200 success, 422 validation failure, and other/empty responses as errors to retry. That generic retry advice is not sufficient for non-idempotent writes: a lost response may follow a successful remote create. KEY OS's existing durable Action Effect Ledger and signed reconciliation design is directly relevant here. Provider-specific idempotency support and authoritative lookup must decide whether a retry is safe; transport failure alone cannot prove non-execution.

### Important MLS naming trap

The Victory integration documents that get-entities-from-mls returns the agency's own realty cards in their MLS publication projection, not a cross-agency comparable inventory. The same repository marks a prior cross-agency MLS sync service as a no-op for this reason.

Therefore, do not infer that the Topnlab endpoint supplies the full inter-agency MLS marketplace. KEY OS should model separately: own listings and their publication/export projection; partner-agency/shared inventory, if available from a separate source; external comparable listings from portals/feeds.

This distinction is especially important for valuation, comparable search and agent collaboration.

## Mapping to KEY OS architecture

| Topnlab concept | KEY OS domain capability to evaluate | Existing architecture connection |
|---|---|---|
| Realty / property | Property aggregate, ownership/mandate, listing lifecycle | CRM domain + external provider references |
| Buyer/tenant order | Demand/inquiry aggregate and matching | Lead intake + workflow orchestration |
| Configurable service request | Typed service case and schema-driven forms | Workflow definitions + custom-field schema |
| Stages and deal states | Separate pipeline stage and business outcome | Workflow state must remain distinct from CRM state |
| Custom fields (fc_*) | Versioned field definitions and typed values | Schema registry / validation contracts |
| Parent-child entities | Explicit aggregate relationships | Domain events and relationship invariants |
| Users/departments | Organization graph, role and assignment policy | Identity/authorization + assignment workflows |
| Calls/notes/logs | Unified activity timeline with audit separation | Event Core + append-only audit |
| Webhooks | Durable inbox, dedupe, async fetch/upsert | Existing Outbox/Event Core and durable execution patterns |
| Reports | Saved report definitions, filters, snapshots | Analytics/read models; not provider execution core |
| External portal publication | Per-channel listing projection and sync state | Provider registry/adapters + effect ledger |

This table is a research mapping, not a statement that all listed KEY OS modules are already implemented.

## Gaps to investigate before building product features

1. Property lifecycle: ownership/mandate, exclusivity, document verification, publication channels, moderation, reservation, transaction completion and post-sale.
2. Demand-to-property matching: requirements normalization, matching/ranking, rejected matches and feedback loop.
3. Lead distribution: round-robin/weighted assignment, territories, agent workload, SLA timers, reassignment and escalation.
4. Agency hierarchy: branches, teams, managers, permissions, commission attribution and temporary substitutions.
5. Transaction workspace: participants, milestones, documents, legal/financial checks, mortgage and service cases.
6. Portal syndication: per-portal field mapping, media constraints, publication state, moderation errors, renewals and source attribution.
7. Communication timeline: calls, chats, emails, tasks, meetings, recordings and consent/retention policies.
8. Analytics: funnel conversion, lead-source ROI, agent productivity, listing ageing, forecast and commission calculations.
9. Multi-tenancy and data isolation: agency-level boundaries, staff membership, cross-branch visibility and partner-sharing consent.
10. Data migration: identity resolution, duplicate merging, field mapping, attachment transfer, history preservation and rollback.

## Reference governance: what not to do

Topnlab and Twenty are not parallel product tracks. Twenty is consulted for engineering patterns; Topnlab is consulted for real-estate operating-domain evidence. KEY OS remains the only product authority. Do not copy entire subsystems or add a feature simply because a reference product has it. Every finding must map to a concrete agency workflow and an identified KEY OS gap, or be recorded as no action. This research is time-boxed and must not interrupt the current reliability work on workflow execution.

## Recommended next sequence

1. Create a KEY OS capability matrix: supported / partial / absent / unknown for each domain row above.
2. Inspect our current domain schemas and APIs before proposing new tables; reuse existing aggregates and avoid duplicate queues or parallel event infrastructure.
3. Prioritize one end-to-end agency workflow, preferably inbound buyer inquiry -> qualification -> assignment -> property matching -> viewing -> offer -> transaction, with audit and SLA.
4. Use Topnlab only as one reference. Cross-check product requirements with other agency workflows and direct user discovery; API surface is not the same as the whole product.
5. Implement provider-specific Topnlab integration only behind explicit adapter pins, durable inbox/outbox, effect ledger and reconciliation controls. Never enable live writes without credentials, sandbox validation and operator approval.

## Scope and limitations

- No evidence of Topnlab's private application source code was found in the reviewed public repositories.
- The reviewed code belongs to third parties and is used here as an architectural reference; no code was copied into KEY OS.
- The API documentation extracts are third-party copies and may be stale. The Victory hub states they were derived from vendor PDFs dated 2026-05-09.
- No Topnlab account, credentials, production API, or live endpoint was accessed.
- No tests or GitHub Actions were run for this research capture.

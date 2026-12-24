# KEY OS — Full Donor Capability Audit: Twenty + Topnlab

**Date:** 2026-12-11  
**Repository:** `nivsuvorov-wq/Agency`  
**Reviewed branch:** `feature/key-os-workflow-steps-integrated`  
**Reviewed PR:** [#151](https://github.com/nivsuvorov-wq/Agency/pull/151)  
**Reviewed PR head:** `784d6274ee185d49bcabd43592d0f68b8c0b23b1` (snapshot at audit time)  
**Method:** read-only review of official Twenty documentation/source, the current KEY OS source tree and existing project audits, Topnlab's public user manual, copied Topnlab API documentation and third-party integrations. No Topnlab credentials/account, production data, migrations, tests or deployments were used.

## 1. Executive conclusion

The donor strategy remains correct:

- **Twenty is the CRM product/UX/engineering donor.** Its value is in mature interaction patterns and implementation contracts: metadata-driven objects, saved views, nested filters, record pages, permissions, workflow orchestration, integrations and extensibility.
- **Topnlab is the real-estate agency domain donor.** Its value is in the actual operating vocabulary and processes: realty records, buyer/tenant orders, service requests, stages, publication, telephony, department structure, task types, documents and reporting.
- **KEY OS remains the only product.** We should independently adapt selected behavior into the existing Event Core, PostgreSQL domain model and Local Admin. We should not embed either donor, create a parallel CRM, or chase feature parity for its own sake.

The current branch is materially more advanced than the original transfer plan's first-slice baseline. PR #151 currently contains 69 changed files and includes CRM workspace, search, saved views, metadata, calendar/showings, analytics and workflow runtime contracts. This audit therefore treats the existing project audits and implementation records as baseline evidence, not as new work to repeat.

The largest strategic risk remains **overbuilding a generic workflow engine before the first operational workflow requires it**. A second risk is confusing Topnlab's own-property publication/MLS projection with third-party inventory. The largest clear domain gaps are publication/feed management, provider call records, service requests (if in scope), and richer agency hierarchy/report configuration.

## 2. Evidence quality and limits

| Evidence | What it can establish | What it cannot establish |
|---|---|---|
| Official Twenty docs and public `twentyhq/twenty` source | Documented product capabilities and implementation patterns in the reviewed edition/source snapshot | That every feature is available in every edition or that KEY OS should copy the architecture wholesale |
| Topnlab public user manual | Visible user-facing modules and workflows described by the vendor manual | Internal schema, API completeness, or current behavior beyond the manual version |
| Topnlab API extracts copied in [nick4man/victory](https://github.com/nick4man/victory/tree/main/.claude/docs/topnlab) | Documented API entities, payloads, endpoints and constraints as recorded by an integrator | Topnlab proprietary source, private implementation, live API behavior or current vendor guarantees |
| Third-party integrations such as [nick4man/victory](https://github.com/nick4man/victory) | Real integration patterns, mapping decisions, rate-limit handling, webhook deduplication and operational failure modes | Topnlab's internal design or proof that a feature is absent when no matching code was found |
| Current KEY OS branch and PR records | Source-level presence of repositories, SQL migrations, routes and UI implementation | Runtime correctness, production readiness, migration success or test pass status |

**Rule:** classify an absent feature as `not found / unknown` until the relevant source path and product scope have been checked. Do not turn a missing search result into a product requirement.

## 3. Twenty capability audit and KEY OS crosswalk

| Twenty capability | Donor pattern worth retaining | KEY OS evidence at reviewed branch | Assessment / action |
|---|---|---|---|
| Objects, fields and relations | Typed fields, metadata registry, stable relations and clear object-vs-field decisions | Object/field metadata, custom-field values, relation metadata/store; fixed tables for leads, contacts, tasks, interactions, deals and property catalogue | **Already substantially adopted.** Keep fixed relational domain aggregates canonical; use metadata for extension and presentation. Do not replace domain tables with generic EAV. |
| Views and record workspace | Table/Kanban/calendar views, saved filters/sorts/groups, shareable views, side panel and record pages | Saved-view repository, table/Kanban/calendar contracts, nested filter-group normalizer/compiler, Local Admin CRM workspace and browser-history context | **Adopted in part.** Continue parity review at UX/acceptance level; do not rebuild the list engine. Validate entity coverage, view permissions and browser behavior later. |
| Record pages and widgets | Configurable tabs/widgets, related records, timeline and role-aware layout | Record-page layout repository, widget registry/configuration and Local Admin record tabs | **Foundation exists.** Compare supported widget catalog and per-object coverage before adding widgets. Avoid a general page-builder project unless operators need it. |
| Search and navigation | Global cross-object search, command navigation, record deep links | `crm-global-search-repository.mjs`, Local Admin URL/history restoration and CRM object navigation | **Implemented foundation.** Validate ranking, searchable object coverage, query scope and performance; no second search subsystem. |
| Tasks, calendar and activity timeline | One activity history, linked tasks/events, reminders and clear distinction between event and activity | Existing tasks, interactions, calendar events, reminders, timeline scopes; showing-specific extension in migrations 054/055 | **Core primitives exist.** Preserve calendar event vs interaction vs task distinctions. Showing is a KEY-specific extension, not a new aggregate. |
| Permissions | Server-side role/object/field/record/action checks and auditability | Trusted principal, manager/agent role checks, scoped repositories, named actions, custom-field visibility, audit events | **Partial.** Build a permission matrix from actual agency roles and test every endpoint; do not rely on UI visibility or copy Enterprise-only Twenty RLS. |
| Workflow automation | Trigger → steps → variables; record/manual/schedule/webhook triggers; branches, loops, delay, HTTP, code/logic functions, logs and controlled retry | Policies, workflow definitions/versions/activation, trigger outbox, execution/step/effect/wake receipts, worker and queue contracts | **Overbuilt relative to proven runtime use.** Handler registration and end-to-end execution are not established. Freeze generic runtime expansion until one concrete agency automation proves the minimum needed. Keep safe external-effect handling only where a real provider requires it. |
| Apps and developer extensibility | Typed server-side logic, UI extensions, APIs, metadata and role-scoped app capabilities | Event Core API, repositories and UI widget registry; no equivalent installable app platform established | **Do not copy as a platform.** Expose narrow, versioned domain commands/adapters as needed. A plugin/app marketplace is not a first-agency requirement. |
| API and integrations | Stable REST/GraphQL APIs, metadata endpoints, webhooks, OAuth and batch operations | Explicit CRM HTTP routes, PostgreSQL repositories, outbox, queue and attachment storage adapters | **Foundation exists, parity incomplete.** Improve API consistency, idempotency, external identity mapping and integration observability only for selected providers. |
| Email/calendar sync | Connected mailboxes, record-linked email and provider calendar sync | Calendar events and manual interaction channels exist; provider email/calendar synchronization not established | **Potential gap, not automatic priority.** Select provider and operational use case before designing sync. |
| Dashboards and reporting | Configurable dashboards/widgets, charts, filters and KPI views | Sales, Marketing, Widget Aggregation, Operations, Finance, monthly Agent KPI and showing analytics in existing reporting path | **Operational analytics already exists.** Missing capability is user-defined report/dashboard configuration, not another analytics repository. Preserve cohort and attribution definitions. |
| Import/export and data quality | CSV mapping, preview, duplicate detection, validation, error reporting and controlled export | No general CRM import/export workflow established in reviewed source; catalogue and CRM creation commands exist | **Clear candidate gap.** Prioritize only after data sources, canonical IDs, dedup/merge and permissions are specified. |
| Files | Secure upload, scoped download, metadata, retention and lifecycle | Attachment repository, private S3-compatible storage adapter, upload intent and scoped routes; malware scan/promotion/provider setup not established | **Foundation exists.** Complete security/retention lifecycle before document-template features. |
| AI | Permission-aware assistants and multi-step actions | Voice transcription and domain AI elsewhere in the wider project; no Twenty-equivalent CRM agent execution surface established in this branch | **Not a parity target.** Do not add lead scoring or autonomous customer actions without explicit operational requirement and guardrails. |

### Twenty transfer boundary

The existing feature-transfer plan remains binding:

- No Twenty deployment/embedding or package/runtime dependency.
- No AGPL source copying into the closed KEY OS codebase.
- No Twenty Enterprise-only feature dependency.
- One canonical Event Core API and PostgreSQL database.
- Adapt behavior independently; do not port architecture just because it exists upstream.

## 4. Topnlab capability audit and KEY OS crosswalk

Topnlab's documented model is more domain-specific than a generic CRM. Its API distinguishes `realty`, `order` (buyer/tenant), and `service` records. It also exposes custom fields, parent/child entity references, stages, business statuses, responsible users, change logs and public notes.

| Topnlab capability | Evidence from manual/API | KEY OS evidence at reviewed branch | Assessment / action |
|---|---|---|---|
| Buyer/tenant orders | Separate buyer/tenant order cards, requirement fields, responsible agent, stages and business statuses | Leads/contacts, buyer requirement profile, shortlist, assignment and lifecycle foundations | **Core domain already represented.** Close the existing qualification/lifecycle contract; do not add a duplicate `order` aggregate merely to match Topnlab terminology. |
| Realty / owned inventory | Seller/landlord records, property fields, sale/rent and advertising states | Developer → project → property catalogue, property history, canonical booking inventory | **Owned inventory foundation exists.** Do not confuse it with partner inventory or publication state. |
| Publication / MLS / parser | API documents separate entity retrieval for company cards, MLS projection and parser records; manual describes publication/export operations | No complete publication-channel projection or provider sync established in reviewed KEY OS tree | **High-value domain gap if listing publication is in product scope.** Model owned property separately from per-channel publication, partner inventory and external comparable feeds. |
| Service requests | Configurable service-order types; examples include mortgage and other paid/agency services | No dedicated service-request aggregate established | **Conditional gap.** First decide whether post-sale/mortgage/legal service case management belongs in the first product release. Never force it into lead, task or interaction. |
| Stages and business status | API exposes stage IDs plus separate coarse deal states (lead, active, advertised, prepayment, denied, deal, deferred, archive); some states carry reason/date | Lead lifecycle and deal lifecycle exist but lead qualification/status transition contract remains partly open | **Important domain pattern.** Keep sales stage, qualification result, commercial outcome and archive state independent. Do not create a single overloaded status enum. |
| Change logs and notes | API provides entity logs with event type, actor, timestamp and event payload; public notes can be read/written | Append-only audit events, interactions/timeline and notes-like communication records | **Strong overlap.** Preserve machine audit vs human note vs interaction; import external logs only with actor/source identity and stable external event IDs. |
| Calls, recordings and SMS | Manual has call detail, missed/answered status, call recordings, SMS; API can create a call linked to client/order or property, with direction, time, answer and recording path | Interactions include phone/messenger/email/meeting channels; no provider call-record/recording synchronization established | **Clear gap if telephony is selected.** A provider call event is not the same as a manually logged interaction. Need provider receipt, normalized call record, recording reference, consent/retention and event-to-lead linking. |
| Team structure and roles | Offices, departments, directions/matrix reporting, positions, users, individual permission sets and notifications | Employee authentication/directory and manager/agent role foundations; simple assignable-agent list | **Partial / likely gap.** Map actual KEY OS agency roles and reporting lines before adding department/team entities. Avoid copying Topnlab's full hierarchy unless required. |
| Task constructor | Configurable task types and task lists | Existing task aggregate, due dates, priorities, assignments and reminders | **Partial.** Add task categories/types only if a real agency workflow needs distinct handling/reporting; no separate task engine. |
| Business-process constructor | Configurable business processes for record families and parallel card movement | Workflow policy/definition/execution foundations; CRM lifecycle commands | **Conceptual donor, not a mandate to clone.** Prefer explicit domain transitions first; use automation only for repeatable cross-record side effects. |
| Documents and templates | Document types, numbering logic, template editor; manual also describes employee/client legal details, children and signers | Scoped attachments and deal lifecycle; no template/numbering engine established | **Potential later gap.** First define transaction-document checklist and signing responsibility. Do not import every passport/legal field or create a generic document platform prematurely. |
| Reports and dashboards | Configurable metric constructor, chart types, period comparison, plan/fact and role-specific table reports | Existing fixed Sales/Marketing/Operations/Finance/Agent KPI read models | **Partial.** Reuse current analytics. A configurable metric/report builder is a separate product requirement and should follow validated management questions. |
| Import/export | CSV/Excel-like export and import; property import uses Yandex Realty feed; API offers batch retrieval with rate limits | No complete CRM import/export pipeline established | **Candidate gap.** Prioritize canonical import, validation, mapping, idempotent upsert and error report over one-off scripts. |
| Client identity and legal parties | API covers natural persons, legal entities, children and signers with extensive identity/banking/passport fields | Contact records and attachments; no evidence of full legal-party model | **Do not copy wholesale.** Only add legal entity/signer/child records when contract and transaction processes require them; sensitive PII needs separate access and retention rules. |

### Topnlab domain distinctions to preserve

1. **Lead/order ≠ service request ≠ call.** They have different lifecycle, owner, permissions and reporting.
2. **Owned property ≠ publication listing ≠ partner inventory ≠ parsed comparable.** Separate ownership and source-of-truth.
3. **Sales stage ≠ business/deal status ≠ archive state.**
4. **Audit log ≠ note ≠ call record ≠ task.** They may be linked, but must not be collapsed.
5. **External IDs are references, not KEY OS primary keys.**
6. **Webhook is a signal, not necessarily a complete record.** Authenticate, deduplicate, persist receipt, fetch authoritative current state, map/upsert idempotently and expose sync failures/lag.
7. Respect documented per-endpoint batch/rate limits; do not assume one global throttle or unlimited bulk retrieval.

## 5. Consolidated gap register

| Priority candidate | Gap / opportunity | Donor contribution | Current disposition |
|---|---|---|---|
| A | Complete buyer lead lifecycle and qualification semantics using existing fields/commands | Topnlab's separate stage/status/reason dimensions; Twenty's typed fields and transition-aware UX | **First validate existing KEY OS contracts.** No new aggregate or status field until mapping is approved. |
| A | Workflow runtime scope and operational truth | Twenty's trigger/step/runner/log/retry semantics | **Audit and reduce scope.** Keep handler registration/action dispatch gated until a real workflow is executable end-to-end. |
| B | Property publication and external inventory/feed boundaries | Topnlab realty/MLS/parser API and Twenty integration patterns | **High-value domain design candidate.** No schema before channels, ownership, freshness and conflict rules are selected. |
| B | Provider call history and recording references | Topnlab call API/manual; Twenty activity/timeline patterns | **Provider decision required.** Do not label generic phone interactions as synchronized calls. |
| B | Data import/export | Twenty import mapping/error handling; Topnlab batch API/feed conventions | **Candidate after source-of-truth and dedup rules.** |
| C | Agency hierarchy and permission matrix | Topnlab departments/directions/positions; Twenty server-side access patterns | **Map actual roles first.** Do not create hierarchy for appearance. |
| C | Configurable reporting definitions | Topnlab report constructor; Twenty dashboards/widgets | **Only after management metrics are stable.** Current analytics read models remain canonical. |
| C | Transaction document templates and numbering | Topnlab document constructor; Twenty files/record widgets | **After deal-document workflow and legal requirements are specified.** |
| Conditional | Service request management | Topnlab service-order family | **Owner/product-scope decision required.** |
| Conditional | Legal persons, children and signers | Topnlab client API | **Only when an actual deal/legal workflow requires them.** |

## 6. What we should explicitly NOT port

- Topnlab's full set of client identity, passport, bank and family-member fields by default.
- A generic service-request object before the service scope is approved.
- A full business-process constructor or parallel card-movement engine before the lead/deal transition model is stable.
- A separate reporting subsystem that duplicates Sales, Marketing, Operations, Finance or Agent KPI.
- A second calendar, showing, task, note or activity aggregate.
- A generic workflow engine expansion for fixed read-time alerts such as first-response SLA or post-showing reminders.
- Twenty's multi-tenant workspace architecture, app marketplace, Enterprise-only access features or AGPL source.
- A second queue, event bus or persistence layer.
- Partner inventory and own-property publication in one table or one overloaded status.

## 7. Audit completion gates before the implementation roadmap is finalized

1. **Twenty code-level pass:** finish feature-by-feature source review of views/filters, record pages/widgets, permissions, calendar/timeline, workflow runner/executor, integrations and import/export. Record which patterns are already in KEY OS and which are not.
2. **Topnlab API/manual pass:** verify all documented entity families, lifecycle dimensions, publication/feed, calls, services, documents, reports, team structure, import/export and their actual API coverage. Mark manual-only vs API-supported vs third-party-integration evidence.
3. **KEY OS implementation pass:** inspect current branch repositories/routes/UI/migrations for every row in the gap register; separate source-present, partial, design-only, unverified and absent.
4. **Product scope pass:** confirm which real agency workflows are first-release requirements. Optional Topnlab modules stay conditional.
5. **Roadmap pass:** convert only approved gaps into ordered slices with dependencies, acceptance criteria, migration/test gates, owner and explicit defer list.

## 8. Existing project artifacts to preserve and reconcile

- `docs/architecture/KEY_OS_TWENTY_FEATURE_TRANSFER_PLAN_2026-12-09.md`
- `docs/architecture/KEY_OS_TWENTY_CAPABILITY_PARITY_REGISTER_2026-12-10.md`
- `docs/architecture/KEY_OS_TWENTY_IMPLEMENTATION_ROADMAP_2026-12-10.md`
- `docs/research/KEY_OS_TWENTY_ENGINEERING_AUDIT_2026-12-11.md`
- `docs/research/KEY_OS_TOPNLAB_DOMAIN_CAPABILITY_AUDIT_2026-12-11.md`
- `docs/research/TOPNLAB_DOMAIN_AND_INTEGRATION_RESEARCH_2026-12-11.md`
- `docs/research/KEY_OS_AGENCY_WORKFLOW_MAP_2026-12-12.md`
- `docs/research/KEY_OS_DONOR_ALIGNMENT_AUDIT_2026-12-12.md`

This document consolidates and extends the prior audits; it does not replace their detailed implementation contracts.

## 9. Verification boundary

Static documentation and source review only. No tests, GitHub Actions, database migrations, runtime/browser acceptance, live Topnlab API calls, provider calls, deployment or production access were performed. PR #151 remains an open Draft and its source must not be described as deployed or operationally accepted.

## Current-main import/export and data-portability reconciliation — 2026-12-24 (G127)

**Current result:** OPS-05 remains **MISSING in the current first-slice API/BFF/UI**. No general CRM import/export implementation is established in the inspected Event Core and Local Admin source.

- Event Core `crm-http.mjs` exposes the current CRM route families for principal/agents, leads, tasks, contacts/catalogue and buyer matching/shortlist. No CSV/XLSX import, export job, file-generation, bulk mutation, data-package or portability route exists in this handler.
- Local Admin `src/event-core-auth-proxy.mjs` has 15 explicit CRM route patterns. None is import/export or attachment download. The proxy parses upstream responses as JSON and has a bounded 262,144-byte response limit; it is not a binary/streaming export transport.
- Local Admin `public/app.js` contains no import/export workflow, CSV/XLSX controls or export UI. The local demo API's leads/tasks/events/audit endpoints return paginated JSON; they are not file export endpoints. The authenticated proxy mode does not turn the demo JSON store into a canonical data export.
- No CSV parser, spreadsheet import pipeline, staging/preview/field mapping, duplicate review/merge queue, row-error report, import job history, idempotent batch commit or rollback/replay workflow was found in the inspected app source.
- The attachment validator accepts XLSX as an attachment file type, but that is content validation only; it does not parse spreadsheet rows or import CRM records.
- `crm-attachment-repository.mjs::createDownload` is a narrow source primitive: it checks parent scope and `available` state, asks a storage adapter for a short-lived URL and writes a `download_authorized` audit row. It is not constructed by current `first-slice-crm-runtime.mjs`, has no current CRM HTTP route or Local Admin BFF allowlist entry, and the S3-compatible adapter is disabled by default. It is not a current user-facing download endpoint and is not a general export facility.
- The current form webhook ingress is a provider-specific single-submission path; it is not a CSV/bulk import pipeline. The property catalogue's CRUD/search API is not a Yandex Realty/feed importer.
- Infrastructure design §9 describes provider portability through containerized services, standard PostgreSQL/migrations and an S3-compatible adapter; the backup design also recommends an independent copy/export outside the hosting provider. These are architecture/operational design constraints, not an implemented user-level export, restore or exit workflow. No recovery/portability drill is evidenced here.

### Authorization, privacy and provenance gates

A future import/export capability must not be implemented as unrestricted SQL or raw database dump:

1. Name the first real source and business purpose. Define canonical external IDs, mapping/versioning, staging, preview, validation, duplicate detection, idempotent commit and row-level error/replay semantics. Existing contact identity collisions require explicit review; never auto-merge contacts or silently attach imported leads to an existing identity.
2. Export must apply the same server-side row scope and field projection as normal reads (agent assignment scope vs manager scope), with explicit allowlisted datasets and fields. Do not expose `raw_metadata`, credentials, session material, storage keys, private URLs or unrestricted audit payloads.
3. Record who imported/exported, scope, selected fields, time, source/job identity and result; protect generated artifacts with short-lived access, access audit, encryption and approved retention/deletion.
4. Free-text fields and native PII projections still need explicit classification; no general retention/legal-hold/export/erasure policy is approved. Do not infer consent or lawful basis from a user-visible export control.
5. The legacy `responsible_id` external-consumer inventory (BI, spreadsheets, scheduled reports, integrations and operator SQL) remains a separate unresolved compatibility gate. The absence of an in-product exporter does not prove there are no external consumers.

**Disposition:** KEEP donor/roadmap materials as future design references; classify OPS-05 as **MISSING / NOT_IMPLEMENTED / NOT_AUTHORIZED**. Do not add a generic ETL platform, bulk importer or raw export during inventory. Static source/document review only; no source, schema, route, UI, data, provider or policy changed. No tests, Actions, runtime, browser, database, migration, import, export or deployment was run.

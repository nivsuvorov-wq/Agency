# KEY OS — master donor coverage matrix: Twenty + Topnlab

**Snapshot:** 2026-12-12  
**Repository:** `nivsuvorov-wq/Agency`  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Snapshot HEAD:** `3bb1ece99ee77f7627cb3327b4d3b00842c5dc14`  
**Purpose:** reconcile prior donor audits with the current source tree and set the next architecture/integration sequence. This is a source/documentation audit, not runtime acceptance.

## 1. Executive conclusion

The user's concern is directionally correct: KEY OS has not achieved full functional parity with either donor, and several important donor capabilities remain only partially represented or absent. However, it is not accurate that nothing useful from Topnlab has been adopted. KEY OS already has a meaningful real-estate domain foundation: developer/project/property catalogue, buyer requirements and matching/shortlists, booking against canonical inventory, deal lifecycle, lead assignment, showing operations and sales analytics.

The more precise diagnosis is:

- **Twenty:** multiple core CRM patterns have already been independently adapted (metadata, custom fields, relations, saved views, nested filters, record pages/widgets, search, permissions, tasks/calendar/timeline and analytics). The remaining work is not “start importing Twenty”; it is closing coverage gaps, checking consistency across objects and roles, and avoiding duplicate/overbuilt subsystems.
- **Topnlab:** useful domain concepts have already informed the property catalogue, buyer requirement, shortlist, booking and deal lifecycle. But several higher-value domain capabilities are still not represented as complete operational domains: publication/channel projections, provider call records, service requests (if in scope), agency hierarchy and robust import/export. The evidence base is public manual/API extracts and third-party integrations, **not Topnlab's proprietary source or a live account**. Unknown must remain unknown.
- **KEY OS:** too much effort has gone into generic workflow runtime contracts relative to proven operational value. The worker does not register `crm.workflow.execute.v1`; generic workflow execution/provider dispatch must not be called operational. Freeze expansion and rationalize against Twenty's workflow model and actual agency automations.
- **Testing:** source-level assertions remain useful during development, but comprehensive acceptance should follow the target architecture and core end-to-end agency workflows. The present system has not passed comprehensive runtime acceptance.

The right strategy is not wholesale code copying. Twenty is an independent architecture/UX reference; Topnlab is an evidence-bounded real-estate domain reference; KEY OS remains the single product and source of truth.

## 2. Status vocabulary

- **Adopted — source-level:** a corresponding KEY OS schema/repository/API/UI mechanism was found. This does not certify end-to-end runtime behavior.
- **Partial:** a foundation exists, but important UX, lifecycle, permission, integration or operational behavior is missing/unverified.
- **Gap:** no complete corresponding implementation was found in the reviewed source paths.
- **Conditional:** do not implement until the agency's actual product scope/provider is decided.
- **Unknown:** evidence is insufficient; absence from public extracts/search is not proof of absence in the donor product.

No status in this document means deployed, production-ready or tests-passing.

## 3. Twenty → KEY OS coverage

| Twenty capability / donor pattern | KEY OS coverage at snapshot | Status | What remains / decision |
|---|---|---|---|
| Metadata-driven object and field model | Object/field metadata, custom-field values; fixed relational tables remain canonical for business aggregates | Adopted, partial UX | Keep hybrid model. Check object coverage, typed validation, indexes/search metadata, metadata migration lifecycle and admin UX. Do not rewrite domain tables as generic EAV. |
| Relations and relation navigation | Relation metadata/store plus explicit domain relations and scoped repositories | Adopted, partial | Audit relation picker, reverse relations, both-side authorization, cardinality/validation and navigation consistency for every important object. |
| Saved views | Personal/team saved views; list modes, filters, sorts, groups, defaults, URL restoration | Adopted, partial parity | Complete entity coverage and shared view UX; verify ownership, sharing, permissions and full browser acceptance. |
| Recursive filter groups | Bounded nested AND/OR normalizer/compiler, Local Admin editor and saved-view round trip | Adopted at source level | Runtime/security acceptance across leads, contacts, tasks and deals; custom-field semantics and pagination/count parity. |
| Sorting, columns, grouping | Multi-sort, pinned/visible columns, grouping foundations | Partial | Compare Twenty's view-field groups, reorder semantics, multiple group capabilities and per-view field configuration. |
| Table/Kanban/calendar views | CRM workspace includes table/Kanban/calendar paths; task calendar/agenda and calendar events | Partial | Consistent entity support, drag/drop only with approved domain transitions, month/week/day coverage, manager scope and browser UX. |
| Record pages, tabs, widgets | Versioned page layouts, widget registry/config and record tabs | Partial | Compare widget catalogue, layout editing, per-object defaults, permissions, related panels and responsive behavior. Avoid a general page-builder unless agency use requires it. |
| Global search and navigation | Global search repository, object navigation, URL/deep-link/history restoration | Partial | Verify all intended object types, ranking, scope, empty/error states, keyboard/command navigation and performance. |
| Tasks, activities, calendar, timeline | Separate task, interaction, calendar-event and timeline primitives | Adopted, partial | Close actor/record coverage, reminders, activity distinctions, manager visibility and full event history. Preserve one canonical activity model. |
| Permission model | Trusted principal, role checks, record-scoped repositories, action policies, field visibility and audit | Partial | Build a complete role × object × action × field × record-scope matrix for the actual agency. Verify every route/command. Do not depend on Twenty Enterprise RLS. |
| Workflow orchestration | Large custom definitions/trigger/execution/step/effect/wake/receipt/fencing code | Overbuilt / not operational | Worker lacks `crm.workflow.execute.v1` registration; no complete live handler/provider execution. Freeze generic expansion. Compare Twenty triggers/steps/branches/logs/retry and retain only necessary KEY-specific side-effect safety. |
| Integrations / Apps / logic functions | HTTP routes, outbox, job queue, adapter contracts; no concrete selected provider adapter | Partial | Build narrow adapters only after provider selection. No app marketplace/plugin platform. |
| Email/calendar provider sync | Manual interactions and calendar events | Gap / conditional | Choose provider and concrete agency need before building mailbox sync. |
| Dashboards / reporting | Sales, marketing, operations, finance, agent KPI and widget aggregation read models | Adopted, partial | Preserve current metrics. Remaining gap is validated self-service report/dashboard configuration, not a second analytics engine. |
| Import/export and data quality | No general CRM import/export workflow confirmed | Gap | Design canonical IDs, source mapping, preview, dedup/merge, row errors, idempotency, scoped export and audit before implementation. |
| File attachments and scanning | Private attachment metadata, scoped routes, S3-compatible adapter, upload intent and scanning/quarantine source components | Partial / not production-ready | Production storage wiring, scanner runtime, promotion/quarantine recovery, retention and end-to-end acceptance remain. Do not add a second file store. |
| AI-assisted CRM operations | No equivalent CRM action agent surface established | Conditional | Not a parity requirement. Only add bounded AI assistance with permissions, human confirmation and privacy controls if an agency workflow proves value. |
| Multi-tenant workspaces, billing, app marketplace, Enterprise-only access | Explicitly excluded | Not required | Do not port. KEY OS serves one own agency. |

## 4. Topnlab → KEY OS domain coverage

**Evidence boundary:** Topnlab's proprietary source was not available. Research used the public user manual, copied API-documentation extracts and third-party integration evidence (including `nick4man/victory` and `Vindma2903/topnlab-bot`). These materials reveal useful concepts and API contracts but cannot establish the complete private product feature set or current live API behavior.

| Topnlab domain / capability | KEY OS coverage at snapshot | Status | What remains / decision |
|---|---|---|---|
| Buyer/tenant order and customer inquiry | Leads/contacts, buyer requirement profile, qualification dimension, assignment, shortlist | Adopted foundation | Finish qualification lifecycle and align lead state, qualification, sales stage and commercial outcome as independent dimensions. Do not duplicate a second `order` aggregate merely to copy naming. |
| Realty / owned inventory | Developer → project → property catalogue and canonical booking inventory | Adopted foundation | Validate property attributes, availability, ownership, marketing state and history. This is agency/developer inventory, not MLS or partner feed. |
| Buyer needs and matching | Buyer requirements, matching suggestions and shortlist records | Adopted foundation | Improve requirement taxonomy, match explanations, shortlist feedback and operational UX after reviewing current coverage. |
| Booking / reservation | Booking/deal records linked to canonical inventory | Adopted foundation | Verify availability concurrency, expiry, cancellation/correction, deposits and handoff rules. |
| Deal lifecycle | Append-only lifecycle milestones; contract-signed commercial won milestone and later registration/completion | Partial | Complete operational transitions and handoff tracking. Legal drafting, document review and registration remain the developer's legal team responsibility; KEY OS records operational status and commercial facts, not a parallel legal system. |
| Showing / appointment outcome | Existing calendar event extended with showing purpose/outcome and follow-up task semantics | Adopted KEY-specific extension | Keep calendar as canonical appointment. Do not create another showing aggregate. Topnlab evidence did not establish a specific showing API contract. |
| Stages and business status | Lead/deal lifecycle and separate qualification/status dimensions | Partial | Avoid one overloaded status. Finish explicit transitions, reasons, actor, date and audit. |
| Property publication / channel / MLS projection | No complete publication-channel projection confirmed | Gap / high-value candidate | Design owned property vs per-channel listing, provider ID, publication state, sync health, field ownership, media rights and reconciliation. Decide scope before schema. Do not assume MLS means cross-agency inventory. |
| Partner inventory / parsed external feed | No canonical separate domain confirmed | Conditional | Only if the agency will work with partner inventory or external comparables. Keep source, freshness, deduplication and ownership separate from owned properties. |
| Calls, call-center, recordings, SMS | Generic interaction channels exist; provider call-record ledger/sync not established | Partial / conditional | If telephony selected, model provider call ID, direction, answer state, timestamps, recording reference, consent/retention, webhook receipt and CRM linkage. A manually logged phone interaction is not a synchronized provider call. |
| Service requests (mortgage/other services) | No dedicated service-request aggregate confirmed | Conditional | Decide if post-sale/mortgage/service case management belongs in first release. If yes, define separate lifecycle and owner; do not overload lead/task. |
| Agency offices, departments, directions, positions and reporting lines | Employee directory and manager/agent roles; no complete hierarchy confirmed | Partial / candidate | Map actual agency structure and access/reporting needs first. Do not reproduce Topnlab's full hierarchy for appearance. |
| Task types and task constructor | General task aggregate with due dates, priorities, assignments and reminders | Partial | Add categories only where a real agency workflow needs differentiated handling or reporting. No second task engine. |
| Business-process constructor | Domain transitions and workflow foundations | Partial / not operational | Do not clone a generic process constructor. Finish explicit domain commands; automate only proven cross-record side effects. |
| Change logs, notes, calls and activities | Append-only audit, interactions, timeline, tasks | Partial/adopted foundations | Keep system audit, human notes, provider calls, tasks and interactions distinct. Preserve source/actor/external IDs when importing history. |
| Documents, templates, numbering, legal parties | Scoped attachments; no general template/numbering engine or full legal-party model | Conditional | Legal team prepares/reviews contracts. Only add agency-side checklist, file handoff and operational status as needed. Do not ingest passport/bank/family data by default or create legal approval subsystem. |
| Reports and dashboards | Fixed Sales/Marketing/Operations/Finance/Agent KPI read models | Partial | Validate actual manager questions before building configurable report definitions. Reuse existing read models. |
| Import/export, API synchronization and webhooks | General-purpose CRM import/export not established; generic outbox/job foundations and external integration research | Gap / conditional | First select a real source/provider. Use provider-scoped external IDs, authenticated/deduplicated webhook receipts, authoritative fetch, idempotent upsert, rate limits, provenance, row errors and reconciliation. |
| Client legal identity / entities / children / signers | Contacts and attachment foundations; not a full legal-party model | Conditional / privacy-sensitive | Add only fields required by an actual legal/transaction workflow, with strict access and retention. Not a default parity target. |

## 5. Key architectural correction

The prior implementation sequence let generic workflow infrastructure become disproportionately large before it served a live agency workflow. This is not the correct donor balance.

**Decision for the next phase:**
1. Freeze new generic workflow runtime, provider registry and automation-control-plane expansion.
2. Keep the existing code under review; do not reflexively delete it until dependency and migration impact is mapped.
3. Compare Twenty's workflow model end-to-end: trigger types, step graph, conditions/branches, action/logic-function boundary, execution logs, stop/retry semantics and worker lifecycle.
4. Identify the first two or three actual agency automations (for example SLA escalation, task creation after a domain milestone, or notification after an operational handoff). Define the minimal supported subset.
5. Reuse the existing PostgreSQL-first worker/queue only if it meets those needs. Do not add Redis/BullMQ or a second queue solely to resemble Twenty.
6. Retain external-effect idempotency/reconciliation only for a real external provider where ambiguous writes exist.

## 6. Implementation program after the coverage audit

### Phase A — close core CRM parity (Twenty)
- Complete object-by-object coverage matrix for leads, contacts, tasks, calendar events, deals, properties and any approved service/publication entities.
- Verify saved view lifecycle, nested filters, sorts, columns, grouping and permissions across those objects.
- Verify record pages, widgets, relation navigation, global search and browser history.
- Produce agency-specific permission matrix and reconcile UI/backend enforcement.
- Finish activity/task/calendar/timeline semantics and file-security lifecycle.

### Phase B — complete core real-estate domain (Topnlab)
- Finish lead qualification, sales stage, business outcome and archive semantics.
- Reconcile buyer requirements, matching, shortlist and booking.
- Map own property catalogue and decide publication-channel scope.
- Decide partner inventory/external feed scope separately.
- Decide telephony provider and service-request scope; defer their schema until decisions exist.
- Complete deal handoff/commission/commercial reporting while keeping legal processing with the developer's legal team.

### Phase C — narrow integration and automation
- Select one actual provider/source before designing a generic integration framework.
- Define external identity, webhook receipt, authoritative fetch, idempotent upsert, rate limiting, sync health and reconciliation.
- Implement only the automations needed by validated agency workflows.

### Phase D — system acceptance
Only after A–C have stable scope: run unit/source tests, PostgreSQL migration/acceptance, browser flows, role/permission matrix, security/storage checks, integration failure/replay tests and end-to-end agency scenarios. Source assertions during development are allowed; they do not substitute for this acceptance.

## 7. Recommended order of work now

1. **This matrix is the baseline**, not a claim of exhaustive source-level parity.
2. Next perform the remaining Twenty object-by-object code audit and close the matrix with exact source files/routes/UI for each capability.
3. Then complete Topnlab agency workflow maps and validate domain scope: buyer journey, own-property publication, provider calls, service requests and deal handoff.
4. Produce the target architecture and migration/dependency plan, especially for the oversized workflow runtime.
5. Only then resume feature implementation in prioritized slices.

## 8. Constraints and verification

- KEY OS is one agency's internal operating system; no multi-tenant SaaS or external agency platform.
- Twenty is an architecture/UX reference only. No embedding, package/runtime dependency, or AGPL source copying into the closed KEY OS codebase. Adapt approved behavior independently and check licensing before any source-level reuse.
- Topnlab is a domain reference based on public documentation/integration evidence; no Topnlab source/runtime dependency and no claim of proprietary source audit.
- The developer's legal team handles legal review, contract preparation/signing arrangements and registration. KEY OS records operational handoff and commercial status.
- No GitHub Actions before January 2027 and no Actions run without separate user authorization after quota restoration.
- This document was produced by static repository/documentation review only. No unit tests, browser tests, PostgreSQL acceptance, migrations or deployment were run.


## 3A. Object-by-object verification addendum

The detailed crosswalk is in `docs/research/KEY_OS_TWENTY_OBJECT_BY_OBJECT_COVERAGE_AUDIT_2026-12-12.md`. It refines the generic coverage table with exact source-level object boundaries:

- Leads: dedicated workspace and lifecycle; not yet the same query adapter as generic objects.
- Contacts, tasks, deals: generic record list plus saved views; tasks additionally support Kanban/calendar.
- Interactions: generic record reads and record-page widgets, but no saved-view support in the repository/HTTP/UI allowlists — a confirmed inconsistency to decide, not an automatic feature request.
- Developers, projects, properties: dedicated real-estate catalogue with create/edit/search/status filtering and global search; not first-class generic record-browser/saved-view/page-layout objects.
- Global search spans all eight families, but search coverage is not equivalent to CRUD/view parity.

This confirms the next architecture task: define a shared typed query/view contract and object capability registry while preserving separate domain repositories and business invariants. Do not rewrite every entity as generic metadata objects.


## 3B. Property catalogue donor-transfer checkpoint — 2026-12-11

Detailed audit: `docs/research/KEY_OS_PROPERTY_CATALOG_TWENTY_TOPNLAB_TRANSFER_AUDIT_2026-12-11.md`.

- The first concrete Topnlab domain transfer target is the existing owned-property catalogue, using Twenty list/view mechanics. Keep `key_properties` canonical; no EAV rewrite, duplicate catalogue, MLS or partner inventory.
- Current catalogue has typed developer/project/property fields, agent/manager read and manager write, property history and audit. Its list query is limited to text, project ID, exact status, fixed sort and bounded pagination; the UI loads at most 100 records and has no saved inventory views or range filters.
- Event Core accepts `projectId` but the BFF allowlist currently omits it; reconcile before exposing project filtering.
- Static review found the list query source malformed and repeated method blocks. The current branch was reconstructed to one create/update method set and a parameterized `LIMIT/OFFSET` query.
- Added focused tests for pagination placeholders and bound values. Tests are authored, not run.
- Next: stable count/pagination, typed price/area/rooms/floor filters, allowlisted sorts, then a property-specific saved-view adapter reusing safe shared saved-view contracts.
- Avito publication, MLS/partner inventory, parser data, PBX calls and generic BPM remain deferred.
- No Actions, PostgreSQL, browser, migration or deployment was run; no PR opened.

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

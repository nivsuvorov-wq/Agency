# KEY OS — donor adoption blueprint: Twenty + Topnlab

**Date:** 2026-12-11  
**Status:** ARCHITECTURAL DIRECTION / IMPLEMENTATION PLAN  
**Scope:** transfer of proven CRM platform mechanisms from Twenty and real-estate domain capabilities evidenced by Topnlab API documentation and a third-party integration project.  
**Decision:** KEY OS remains the product and domain boundary. Twenty is the primary CRM architecture/mechanism donor. Topnlab is the real-estate domain/workflow donor. Neither donor is copied wholesale.

## 1. Strategic decision

KEY OS should stop independently recreating generic CRM platform capabilities where Twenty already has a mature, inspectable implementation.

Adopt the following division of responsibility:

- **Twenty → platform architecture and reusable CRM mechanisms:** record model, metadata, relationships, list/view infrastructure, record pages, widgets, workflow semantics, API/application extension model, and UI interaction patterns.
- **Topnlab → real-estate business domain:** buyer/seller inquiries, property catalogue attributes, pipeline/stage semantics, staff responsibility, call-centre intake, listing/MLS states, property and inquiry data exchange, reports and integration edge cases.
- **KEY OS → agency-specific source of truth and controlled implementation:** one own agency, one canonical backend, approved domain commands, security, audit, financial/deal logic, and the final operator experience.

This is not a decision to embed Twenty as a second live CRM runtime. It is an architecture transfer strategy: extract patterns and contracts, adapt them to KEY OS, and keep one writable source of truth.

## 2. Evidence and limits

### 2.1 Twenty evidence

Private research snapshot:
- Repository: `nivsuvorov-wq/Agency-twenty`
- Branch: `c--fix-relation-table-widget-filtering`
- HEAD: `1ca276b12198f7c5c00dfce471c5391eb543cf88`
- Full tree inspected: 26,168 files, tree response not truncated.
- Ten architecture documents exist under `docs/architecture/01–10`.

Research covers system composition, workspace/data model, records/fields/relations, standard objects/lifecycle, permissions/record UI, workflows/events/integrations, security/operations, extension points, API/external systems and functional fit.

The snapshot is dated 2026-12-09 and contains a previously imported upstream source snapshot. It must not be described as the latest upstream Twenty release without a new comparison.

### 2.2 Topnlab evidence

The available material includes:
- Topnlab API documentation converted from four PDF manuals into Markdown (documentation says approximately 98% coverage; dated 2026-05-09).
- Listings/MLS, call-centre, client-field and report API references.
- A migration roadmap written by the maintainers of the third-party Victory integration.
- A working third-party integration codebase, including mappers, importers, jobs, webhook handlers and tests.

This is useful evidence of API semantics and integration edge cases, but it is **not** Topnlab proprietary source code and is not proof of its internal architecture or full feature set.

Third-party implementation reference: `nick4man/victory`, branch `main`. Its code and design decisions are examples to inspect, not automatically approved KEY OS requirements.

### 2.3 License and provenance gate

- Do not copy Twenty source files, modules or runtime into KEY OS until license and Enterprise entitlement implications are reviewed. Prefer independently reimplemented patterns and documented interfaces.
- Do not copy code from the third-party Victory project into KEY OS without an explicit provenance/license review.
- Topnlab API manuals may inform interoperability and domain mapping. They do not authorize copying proprietary Topnlab implementation.
- Maintain a donor evidence register: source, exact ref/date, observed behavior, confidence, adaptation decision, and acceptance evidence.

## 3. What to adopt from Twenty

| Platform capability | Donor mechanism to study/adopt | KEY OS target | Transfer decision |
|---|---|---|---|
| Application architecture | Separation of platform engine, domain modules, API and frontend | Event Core + Local Admin boundary | Adopt module boundaries and composition discipline; do not port NestJS/Nx wholesale |
| Object/field metadata | Workspace metadata, object/field definitions, migration pipeline | Existing Object Capability Registry and domain adapters | Adopt server-owned metadata contracts; keep domain tables and typed repositories |
| Record infrastructure | Shared record query, table, record page, relation navigation | Leads/contacts/tasks/deals and catalogue adapters | Reuse interaction patterns and common query/view contracts; retain specialized lead workspace |
| Relations | Explicit relation metadata, relation UI and inverse navigation | Contact↔lead, lead↔task, deal↔property, buyer requirement↔property selection | Adopt explicit relation semantics; use dedicated junction aggregates where relation has its own state/history |
| Views | Table/Kanban/calendar, saved views, filters, sorts, grouping, pinned columns | Existing saved-view compatibility layer and capability registry | Adopt canonical contracts/adapters; preserve legacy DTO compatibility until safe rollout |
| Record pages | Tabs, sections, widgets and related-record panels | Local Admin record detail pages and widget registry | Adopt composable page-layout model after security/capability boundaries |
| Permissions | Role, object, field and row-level separation | Existing auth runtime, action policy, repository scopes and field policies | Adopt separation of concerns; do not assume Enterprise RLS is available or necessary |
| Workflow | Trigger → step graph → branches → logs → retry/wait semantics | KEY OS domain events and bounded automation runtime | Freeze generic runtime expansion until exact semantics and agency use-cases are mapped; adopt execution contracts, not blind feature parity |
| API | Stable resource commands, metadata discovery, OpenAPI and webhooks | Event Core HTTP + Local Admin BFF | Adopt API discoverability, explicit schemas, idempotency and webhook patterns |
| Applications/extensions | Manifest-based extensions and front components | Future integration and UI extension seams | Prefer bounded extension contracts over core forks; no plugin framework without concrete use |
| Files | Attachment lifecycle and storage abstraction | Existing private attachment pipeline and scanner controls | Adopt lifecycle/access patterns only; keep existing safe file pipeline |
| Calendar/tasks | Standard task/calendar interactions and record relations | Tasks, interactions and showings | Adopt UI and scheduling semantics; preserve our domain command invariants |
| Dashboards | Reusable widgets and view-based aggregation | Manager dashboard, sales/marketing/KPI analytics | Adopt composable widgets and query contracts; preserve finance read models |

### Twenty transfer rules

1. Study the current source implementation before designing an equivalent KEY OS module.
2. Write an adapter/spec first; do not create a second generic framework.
3. Keep business authorization in Event Core. UI metadata never grants access.
4. Keep record scope, field policy and command policy separate.
5. Keep domain transactions in dedicated repositories/commands.
6. Reuse shared table/view/page infrastructure only where the object capability registry says the object supports it.
7. Do not genericize every domain object into EAV.
8. Do not embed Twenty's runtime or its AGPL/Enterprise code without a separate legal decision.
9. Keep upstream references and adaptation notes beside the implementation.
10. Each adopted capability must have a concrete agency use-case and acceptance criteria.

## 4. What to adopt from Topnlab

| Topnlab domain area | Evidence found | KEY OS destination | Adaptation |
|---|---|---|---|
| Buyer/tenant inquiries | `order` entities, client fields, stage/status data, responsible employee, source and appended stage/deal/status details | `key_leads` + `key_contacts` + interactions | Keep contact separate from each inquiry; preserve independent lead lifecycle and assignment history |
| Seller/landlord property cards | `realty` entities and rich property attributes | `key_properties` + owner/contact relations | Canonical property catalogue with typed attributes and validation |
| Property taxonomy | flat, room, commerce, house, land, garage; sale/rent/daily | Property type/deal type dictionaries | Explicit controlled enums; do not encode all as free text |
| Property facts | price, area, room count, floor, building, address, district, metro, coordinates, condition, amenities, ownership and mortgage flags | Property domain model | Normalize units and preserve raw external values in integration staging, not in canonical fields |
| Business stages | lead/active/ad/prepayment/denied/deal/deferred/archive; optional stage history, refusal and deferral metadata | Lead lifecycle and property publication lifecycle as separate state machines | Do not conflate lead status, property availability, transaction status and channel publication |
| Responsibility | employee identity and transfer endpoints | Lead assignment command, task handoff and audit | Reuse canonical manager assignment command; do not mirror legacy owner fields |
| Calls/call centre | create inquiry, transfer responsible, create call, bind call to inquiry/property, phone/source mapping | Interactions + telephony ingress + source attribution | Preserve raw provider event, normalize phone/source, idempotently link to existing contact/lead |
| Custom service requests | `service` entities and type IDs | Future service request aggregate | Not MVP unless own agency actually sells these services |
| MLS/listing exchange | IDs, entity fetch, MLS/parser data, append=stages/deals/statuses, listing flags, photos and change webhooks | Property import/export integration adapter | Separate canonical property state from external listing/channel state |
| Reports | create/update/delete reports in Topnlab sections | Analytics/reporting read models | Reuse KPI/analytics architecture only for concrete reports; no generic report builder by default |
| Staff and departments | user list, organization tree, staff sync | `key_users` + future team/dept reference model | One-agency structure; server identity remains authoritative |
| Documents | Topnlab client/property document field vocabulary and third-party document requirement workflow | Existing attachment pipeline + narrowly typed document metadata | No second legal system; legal review/contracting belongs to developer's legal team |
| Parent/child entities | child service requests and parent entity references | Explicit related-aggregate links | Model only where agency workflow requires it; no generic arbitrary hierarchy |

### Topnlab data/integration lessons

The third-party integration reveals important edge cases worth preserving as requirements:

- Entity IDs are fetched separately from full entity payloads; bulk fetch has limits and request-rate limits.
- Change notifications carry entity type and ID; the receiver should authenticate, deduplicate, enqueue work and expose health/last-seen signals.
- A failed or partial full sync must never be interpreted as an empty result and trigger mass archival.
- Upsert and archive are separate decisions. Archive only after a complete successful sweep with a non-empty observed set.
- Optional payload sections (stages, deals, statuses) require explicit fetch flags/append semantics.
- Field values may be enums rather than human-readable values; dictionaries/options must be versioned and mapped.
- Units vary by property type. Land area may use square metres, sotkas or hectares; price-per-area may have different units for land versus buildings.
- Room-count fields can be enum IDs, not literal room counts. Missing/null values need conservative normalization.
- Property photos can include plans/maps/deleted images and multiple resolutions; import only eligible images and deduplicate.
- Staff ownership may be resolved by email; missing mappings need an explicit fallback/exception, not silent assignment to an arbitrary user.
- A webhook is a signal to fetch authoritative current data, not a complete trusted record snapshot.
- Network failures, malformed responses, HTTP 422 validation failures and provider/server errors must be handled differently.
- Integration health must surface stale sync, repeated failures, partial sweeps and skipped archive actions.

These are lessons from the documented API and third-party integration, not claims about Topnlab's internal implementation.

## 5. KEY OS domain model boundaries

The following existing object split remains correct and should be retained:

- **Lead:** each distinct buyer/seller inquiry and its lifecycle, owner, source and history.
- **Contact:** person/company identity; one contact may have multiple inquiries.
- **Task:** actionable follow-up with assignee, due date, status and lead/contact links.
- **Interaction:** call/message/meeting/note event in the lead timeline.
- **Deal/booking:** commercial transaction aggregate; contract signed is the commercial won milestone.
- **Developer:** partner/developer catalogue.
- **Project/complex:** residential project catalogue.
- **Property/unit:** canonical inventory; availability is `available | reserved | sold | off_market`.
- **Property publication:** external channel state is separate from availability and deal state.
- **Selection item:** explicit buyer-requirement ↔ property link with its own status, decision, comments and history; do not flatten many-to-many with attributes into a plain relation.
- **Viewing/showing:** scheduled event linked to a buyer requirement and a specific property; reschedule/cancel must preserve history.

Do not create a duplicate `Client` object beside `key_contacts`, or a second property catalogue beside `key_properties`.

## 6. Capabilities that should be consolidated, not newly invented

The existing KEY OS implementation already contains pieces of the target structure. Before building any new module, reconcile it with these assets:

- Object Capability Registry v2 and safe client metadata projection.
- Saved-view compatibility and canonical DTO design.
- Native record query adapters and lead query adapter.
- Dedicated lead scope, lead assignment and lead-details command repositories.
- Canonical lead assignment migration 017 and PostgreSQL acceptance harness.
- Authenticated first-slice CRM runtime and server-side principal resolution.
- Local Admin authenticated CRM workspace and explicit Event Core BFF route allowlist.
- Private attachment storage/scanning pipeline.
- Deal/finance commands and read models.
- Property/developer/project catalogue repositories.
- Task/interaction commands and lead timeline.
- Existing calendar/showing and buyer-matching functionality.

A donor capability is not a reason to duplicate an existing KEY OS capability. First classify each area as:
- `ADOPT_AS_IS` — already meets the approved contract;
- `ADAPT` — useful donor pattern, current KEY OS implementation needs correction;
- `BUILD_GAP` — required capability absent;
- `DEFER` — not required for own-agency MVP;
- `REJECT` — conflicts with approved scope/security/architecture;
- `VERIFY` — evidence or licensing insufficient.

## 7. Recommended implementation sequence

### Phase 0 — Donor and code reconciliation (now; static only)

- Freeze the donor source refs and evidence register.
- Map every Twenty and Topnlab capability to a KEY OS module and current implementation.
- Mark implementation status separately from production readiness.
- Resolve stale/contradictory architecture documents.
- Do not run GitHub Actions, PostgreSQL, runtime or deployment under the current January gate.

**Exit:** one source-of-truth adoption register; no duplicate feature plans.

### Phase 1 — Platform foundation from Twenty

Prioritize capabilities that unlock several CRM modules:

1. Record query and capability registry alignment.
2. Canonical saved-view DTO and adapters.
3. Shared record table, filters, sorts, grouping and saved views.
4. Record-page layout and widget capability contracts.
5. Relation navigation and relation-aware query patterns.
6. API schema/discovery and consistent command response conventions.

Do not attempt a wholesale UI rewrite in one pass. Integrate one object at a time through the existing Local Admin and Event Core boundaries.

### Phase 2 — Core agency CRM domain from Topnlab

1. Contact + multiple leads per contact.
2. Lead lifecycle, stages, refusal/defer reasons and stage history.
3. Lead assignment and task handoff.
4. Interaction/call history and next-action task.
5. Source attribution and telephony intake.
6. Buyer requirements and property selection items.
7. Viewing scheduling, feedback and next steps.

### Phase 3 — Real-estate inventory and partner operations

1. Developers/projects/properties canonical catalogue.
2. Property type-specific fields, units and validation.
3. Availability lifecycle distinct from publication channels.
4. MLS/Avito/website integration adapters, sync health and safe archive policy.
5. Deal/booking lifecycle and signed-contract won milestone.
6. Developer handoff and commercial outcome tracking.

### Phase 4 — Management and automation

1. Sales and marketing analytics, agent KPI and manager dashboards.
2. Safe workflow triggers/actions/retry/logging after semantic comparison with Twenty.
3. Reminder and follow-up automation.
4. Reports and operational controls.
5. Finance/commission read models and reconciliation, preserving separate finance domain.

### Phase 5 — Production readiness

- License review for donor code and any Twenty Enterprise-dependent capability.
- Threat model, role/scope/field tests, CSRF/Origin, audit, retention and offboarding.
- File scanning/access review.
- Migration/backup/restore/monitoring/recovery.
- Provider-specific integration tests.
- Full acceptance only after the January 2027 CI/PostgreSQL gate and explicit authorization.

## 8. Explicit non-goals and guardrails

- No multi-tenant SaaS, billing, marketplace or multiple agencies.
- No second writable CRM or dual-source-of-truth sync.
- No wholesale copy of Twenty or Topnlab.
- No generic EAV conversion of all business objects.
- No generic workflow expansion until Twenty semantics and real agency use-cases are mapped.
- No legal-document approval platform: developer's legal team owns legal review, contract preparation/signing arrangements and registration. KEY OS records operational handoff and commercial outcomes only.
- No passport, bank, income or sensitive document contents in notes.
- No second file store.
- No custom service-request aggregate until business use is confirmed.
- No assumption that Topnlab's API fields/stages are universally correct for our agency; validate each against our own process.
- No Avito integration until the existing deferral is revisited with a concrete need.
- No direct source copy from AGPL/Enterprise or third-party code before provenance and license review.

## 9. First implementation target

The best first vertical slice is:

**Contact → Lead → assignment → interaction → next task → lead timeline → manager view.**

Why:
- It uses Twenty's strongest generic CRM mechanisms: record pages, views, relations, permissions and UI patterns.
- It uses Topnlab's core operational domain: inquiry, responsible agent, stages, calls and follow-up.
- It exercises existing KEY OS assets: contacts/leads/tasks/interactions, authenticated runtime, lead assignment migration 017, audit and outbox.
- It avoids blocking on the full property catalogue, legal handoff and finance domain.
- It exposes missing route/UI/security wiring that must be closed before adding more breadth.

After this slice, the next vertical slice should be:

**Buyer requirement → property selection → viewing → feedback → next action.**

## 10. Decision record and open gates

This blueprint records the donor strategy, not production approval.

Still required:
- Reconcile recipient eligibility decision Issue #48.
- Close or explicitly retain Issues #34/#45/#46/#47/#48.
- Review assignment history task↔lead relational consistency and receipt retention.
- Complete assignment HTTP/BFF/Local Admin integration.
- Refresh the stale Event Core migration inventory.
- Confirm Twenty upstream snapshot and license/Enterprise dependencies before code reuse.
- Verify Topnlab API documentation version and provider constraints before building an integration.
- Respect the no-Actions/no-PostgreSQL/no-runtime gate until January 2027 and separate explicit authorization.

## 11. Sources

### KEY OS
- `docs/audits/KEY_OS_VS_TWENTY_COMPARATIVE_ARCHITECTURE_AUDIT_2026-12-09.md`
- `docs/architecture/KEY_OS_OBJECT_CAPABILITY_REGISTRY_SPEC_2026-12-12.md`
- `docs/architecture/KEY_OS_OBJECT_CAPABILITY_REGISTRY_QUERY_VS_SAVED_VIEW_CONTRACTS_2026-12-12.md`
- `docs/architecture/KEY_OS_SAVED_VIEW_COMPATIBILITY_AND_CANONICAL_DTO_DESIGN_2026-12-12.md`
- `docs/architecture/KEY_OS_LEAD_ASSIGNMENT_MIGRATION_017_REVIEW_2026-12-11.md`
- `docs/architecture/KEY_OS_CURRENT_IMPLEMENTATION_BASELINE_2026-12-11.md`

### Twenty
- `nivsuvorov-wq/Agency-twenty`, branch `c--fix-relation-table-widget-filtering`, HEAD `1ca276b12198f7c5c00dfce471c5391eb543cf88`.
- `docs/architecture/01-system-overview.md` through `10-functional-fit-matrix.md`.

### Topnlab API and integration reference
- `nick4man/victory`, branch `main`.
- `.claude/docs/topnlab/README.md`
- `.claude/docs/topnlab/listings-and-mls.md`
- `.claude/docs/topnlab/call-center.md`
- `.claude/docs/topnlab/clients-fields.md`
- `.claude/docs/topnlab/reports.md`
- `.claude/docs/topnlab/migration-roadmap.md`
- `app/services/topnlab/*`, `app/jobs/topnlab_*_job.rb`, `app/controllers/webhooks/topnlab_controller.rb`, `app/models/inquiry.rb`, `app/models/document_requirement.rb`.

## 12. Execution record

- Inspected the Twenty donor repository tree and the ten architecture research documents.
- Inspected Topnlab API documentation index, listings/MLS and call-centre documentation, migration roadmap, and selected third-party mapper/importer/webhook implementation.
- Created this strategy document only.
- No KEY OS source code or SQL changed.
- No tests, PostgreSQL, GitHub Actions, browser, worker, scheduler or deployment operation was run.
- No PR opened.

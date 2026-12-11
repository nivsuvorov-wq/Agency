# KEY OS — Twenty source-to-source adoption audit

**Date:** 2026-12-11  
**Status:** STATIC SOURCE/DOCUMENTATION AUDIT / no runtime claims  
**KEY OS ref:** `feature/key-os-phase2-won-milestone-ui`  
**Twenty donor ref:** `nivsuvorov-wq/Agency-twenty` branch `c--fix-relation-table-widget-filtering`  
**Twenty inspected research snapshot:** `1ca276b12198f7c5c00dfce471c5391eb543cf88` (architecture research docs in donor repo; their referenced source paths are pinned to this snapshot).  
**Purpose:** identify mechanisms worth adapting and exact KEY OS counterparts; this is not a wholesale port decision.

## 1. Executive conclusion

Twenty is useful beyond visual reference. It contains mature, separable mechanisms for:
- metadata-driven object/field descriptions and controlled schema evolution;
- typed relation metadata and relation-aware UI;
- reusable record list and record page composition;
- saved views, filters, sorts, grouping and calendar/Kanban modes;
- role/object/field/row permission layering;
- workflow trigger/action/version/run concepts;
- Page Layouts, widgets and application extension points;
- REST/OpenAPI, scoped API credentials, signed webhooks and file transfer.

KEY OS already has its own versions of several of these mechanisms. The biggest opportunity is **not to replace KEY OS with Twenty**, but to port missing contracts and UX patterns into existing KEY OS adapters. The strongest immediate targets are:
1. unify record-page/list metadata and the client workspace;
2. complete saved-view and query capability consumption without rewriting storage;
3. align relation metadata and record relation UX with real-estate aggregates;
4. finish permission/scope consistency across every route and UI action;
5. complete the P0 buyer→property→showing→deal path using Topnlab domain patterns.

Do not copy Twenty's whole ORM, workspace metadata engine, or permission implementation into the current PostgreSQL/ESM architecture. These are framework-level subsystems whose cost, license, migration semantics and runtime assumptions are disproportionate to the one-agency target.

## 2. Source snapshot and evidence quality

Twenty donor repository: [Agency-twenty](https://github.com/nivsuvorov-wq/Agency-twenty/tree/c--fix-relation-table-widget-filtering).  
The branch is a private repository snapshot. Its `docs/architecture/03`, `05`, `06`, `08`, and `09` documents record source paths and static findings. This audit used those documents and selected KEY OS modules. It does not claim that every cited Twenty file was re-opened and independently re-traced in this pass.

Key Twenty architecture evidence:
- `docs/architecture/03-records-fields-and-relations.md` — metadata → physical schema, relation direction, composite fields, indexes and search.
- `docs/architecture/05-permissions-and-record-ui.md` — role targets, object/field/row permissions, ORM enforcement, index and Page Layout UI.
- `docs/architecture/06-workflows-events-and-integrations.md` — workflow versions/runs, triggers/actions, queues, events and provider integrations.
- `docs/architecture/08-extension-points-and-customization.md` — metadata API, Page Layout widgets, Applications and Front Components.
- `docs/architecture/09-api-integrations-and-external-systems.md` — REST/OpenAPI, API keys, webhooks, OAuth and file upload.

## 3. Source-to-source crosswalk

### 3.1 Object/field metadata and schema evolution

**Twenty mechanism**
- `ObjectMetadataEntity` and `FieldMetadataEntity` hold workspace object/field metadata.
- `CreateObjectActionHandlerService` / `CreateFieldActionHandlerService` save metadata and generate PostgreSQL DDL through `WorkspaceMigrationValidateBuildAndRunService`.
- `generate-column-definitions.util.ts` maps typed fields to physical columns; composite fields expand into multiple columns.
- Index/search metadata is separately represented; full-text search uses a stored generated `tsvector` expression.
- Source paths are listed in Twenty research doc 03.

**KEY OS counterpart**
- `object-capability-registry-v2.mjs` and `object-capability-client-metadata-v2.mjs` describe capabilities, not user-defined physical schema.
- `crm-record-scope-repository.mjs`, `lead-scope-repository.mjs` and `crm-saved-view-repository.mjs` are typed field/query adapters.
- `key_object_metadata`, `key_field_metadata`, `key_relation_metadata` and the `record-relation-repository.mjs` support metadata-governed relations and custom field/query behavior.
- Domain aggregates remain explicit SQL tables and repositories.

**Decision: ADAPT SELECTIVELY**
- Adopt Twenty's separation of object metadata, field metadata, index/search descriptors, and migration planning as reference.
- Do not import its dynamic workspace DDL engine or replace typed domain tables with EAV.
- For KEY OS, metadata must never create an unreviewed column or widen an authorization scope. Schema changes remain explicit, reviewed migrations.
- Highest value: add a source-derived capability descriptor for custom fields, search/index support and record page support, and make safe client metadata consume it.

**Why not direct copy:** Twenty assumes workspace schemas, TypeORM/GraphQL/NestJS and a generic ORM; KEY OS uses one agency, PostgreSQL and explicit repositories. The DDL pipeline is a framework dependency, not an isolated helper.

### 3.2 Relations and relation UI

**Twenty mechanism**
- `RELATION` / `MORPH_RELATION` metadata.
- Physical `MANY_TO_ONE` creates a UUID join column and FK; `ONE_TO_MANY` is reverse metadata and does not create another column.
- Relation UI is metadata-driven; the audited source branch includes fixes around relation table widget filtering.
- Many-to-many and relationship-owned attributes must not be inferred from a simple relation field.

**KEY OS counterpart**
- `record-relation-repository.mjs` and relation metadata tables provide explicit relation operations with source/target object checks, record visibility checks, duplicate suppression and cardinality conflict handling.
- Business-specific relations remain explicit in `buyer-matching-repository.mjs`, deal/property references and assignment/history aggregates.

**Decision: ADAPT UI/QUERY PATTERNS; KEEP DOMAIN RELATIONSHIPS TYPED**
- Reuse the donor concept of relation metadata driving labels, relation pickers, table columns and filtering.
- Keep buyer requirement ↔ shortlist item ↔ property as its own domain aggregate, not a generic relation row: it has status, position, note, lifecycle and audit.
- Keep deal participants/assignment history as explicit aggregates if they carry role, dates, responsibility or history.
- Verify that generic relation list/filter endpoints cannot bypass target-record scope.

**Immediate gap:** relation metadata should be consumed consistently by Local Admin record pages and generic list widgets; the existence of repository support alone is not a complete UX.

### 3.3 Record index and saved views

**Twenty mechanism**
- Generic record index selects TABLE/KANBAN/CALENDAR presentation.
- Shared filter/sort/view components are driven by object metadata and saved view state.
- Twenty's saved views are part of the generic record workspace rather than separately hard-coded pages for every object.

**KEY OS counterpart**
- `crm-saved-view-repository.mjs`: separate legacy lead and generic contacts/tasks/deals view contracts.
- `crm-record-scope-repository.mjs`: native generic query filters/sorts/grouping for contacts/tasks/interactions/deals.
- `lead-scope-repository.mjs`: dedicated lead query.
- `object-capability-registry-v2.mjs`: separates `query` and `savedViews` and derives declarations from adapter exports.
- `object-capability-client-metadata-v2.mjs`: safe client projection omits adapter IDs and permissions.
- Compatibility design preserves legacy DTO formats and recommends in-memory adapters before persistence migration.

**Decision: ADAPT NOW; NO DATABASE REWRITE**
- Twenty's strongest transferable mechanism is one consistent list/view UX over object-specific query adapters.
- Keep lead's specialized query path; do not force it through generic CRM query.
- Keep interactions timeline-first unless a recurring queue use case is approved.
- Property catalogue is the first candidate for advanced query/view capabilities after its own typed field/operator contract is declared.
- Wire v2 metadata into the UI only as affordance metadata; server allowlists and record scopes remain authoritative.
- Do not convert JSONB saved-view definitions until dual-read/rollback compatibility is proven.

**Immediate gap:** KEY OS has query and saved-view contracts but they are split between UI declarations, repositories, BFF allowlists and capability registry. Need a generated parity check and one client consumption path.

### 3.4 Record pages, tabs and widgets

**Twenty mechanism**
- `PageLayoutRecordPageRenderer` loads a record and its layout.
- `PageLayoutRenderer` composes tabs and widgets.
- Built-in widget types include fields, field groups, views, charts, timeline, tasks, notes, files, calendar and front components.
- Layout CRUD is a settings-level operation; the widget type enum is closed and new widget types require backend/frontend support.

**KEY OS counterpart**
- `record-page-layout-repository.mjs`
- `record-page-widget-config-repository.mjs`
- `record-page-widget-registry.mjs`
- Local Admin `apps/local-admin/public/app.js` has authenticated CRM workspace and object-specific record experiences.

**Decision: ADAPT COMPOSITION, NOT FRONT-COMPONENT RUNTIME**
- Borrow Twenty's tab/section/widget composition, per-object default layouts, reusable field/list/timeline widgets and role-aware rendering.
- Keep widget types server-owned and allowlisted.
- Do not introduce arbitrary uploaded JS/front components now. This adds an unneeded execution and token boundary for one agency.
- Prioritize a consistent record-page contract for leads, contacts, tasks, interactions, deals and properties; catalogue detail pages can consume typed widgets without becoming generic CRUD objects.

**Immediate gap:** verify each visible widget has an authenticated read endpoint, per-record scope and a stable empty/error state; layout metadata must not expose fields unavailable to the current principal.

### 3.5 Roles, object, field and row-level access

**Twenty mechanism**
- Roles are assigned to users, agents and API keys through `RoleTarget`.
- Object permissions distinguish read/update/soft-delete/destroy.
- Field permissions distinguish read/update.
- Row-level predicates support groups and dynamic values, but the inspected RLS services are Enterprise-marked and check entitlement.
- Permission enforcement is in TwentyORM, not just UI.

**KEY OS counterpart**
- `authz.mjs`, first-slice auth runtime and principal resolver.
- `crm-http.mjs` named action checks.
- Scoped repositories: `crm-record-scope-repository.mjs`, `lead-scope-repository.mjs`, `task-scope-repository.mjs`, `timeline-scope-repository.mjs`, catalogue and deal repositories.
- BFF explicit `CRM_ROUTES` allowlist and CSRF/Origin enforcement.
- Registry v2 deliberately excludes roles/permissions/scope.

**Decision: ADAPT THE LAYERING, NOT THE ENTERPRISE RLS CODE**
- Keep separate layers: authenticated principal → action capability → record scope → field projection → domain command invariant.
- Add field-level projection where real sensitive fields require it; do not create an abstract policy builder until concrete use cases exist.
- Do not assume one action check implies record access.
- Do not copy Twenty RLS because of license/entitlement and architecture mismatch.
- Build a static route/repository matrix covering list, detail, search, counts, exports, widgets, relation targets and mutations.

**Immediate gap:** current source audit confirms action policies and several scoped repositories, but does not yet prove route-by-route scope/field enforcement for all UI paths. This is a security acceptance blocker, not a reason to add generic permissions UI.

### 3.6 Workflows, events and automation

**Twenty mechanism**
- Workflow definitions, versions and runs are separate concepts.
- Trigger and action handlers are registered and validated.
- Execution uses queues/jobs; workflow run status/logging and event triggers exist.
- Integration and retry details require review at queue/job configuration level; a handler existing does not prove delivery guarantees.

**KEY OS counterpart**
- Outbox, `background-job-repository.mjs`, `background-worker.mjs`, scheduler and notification/reminder paths.
- Current worker handler inventory is narrow: `system.noop.v1` and `calendar.meeting_reminder.v1`, plus attachment-scan recovery.
- No general CRM workflow execution handler is established in current audit.
- Workflow generic expansion is explicitly frozen pending Twenty semantic comparison.

**Decision: DO NOT PORT YET**
- Before implementing new automation, create a parity matrix for triggers, versioning, execution identity, permission context, branching, retries, dedupe/idempotency, logs, cancellation, recovery and dead-letter behavior.
- Start with a few deterministic agency automations: new lead follow-up reminder, overdue task escalation, showing follow-up, signed-contract handoff.
- Keep business decisions in typed commands; workflow actions call those commands rather than issuing generic SQL.

**Immediate gap:** current worker is not a full workflow engine. This is acceptable until the real agency scenarios and recovery semantics are specified.

### 3.7 API, integrations and attachments

**Twenty mechanism**
- REST Core and workspace-specific OpenAPI are metadata-driven.
- API keys are linked to roles and have expiry/revocation.
- Webhooks use a queue and HMAC-SHA256 signature with timestamp/nonce; SSRF protection exists in secure HTTP client, while retry behavior needs separate review.
- OAuth app registrations and file upload/download have separate flows.

**KEY OS counterpart**
- Authenticated Event Core API, BFF route allowlist and explicit plugin/provider adapters.
- Private attachment pipeline, storage adapter, scanner, scan recovery and signed/private download controls.
- No generic public API key or broad webhook platform should be inferred from existing internal APIs.

**Decision: ADAPT CONTRACTS LATER**
- Borrow per-integration credentials, least privilege, signed webhooks, timestamp/nonce replay defense, durable inbox/outbox and OpenAPI generation.
- Do not expose public API credentials directly to Local Admin/browser.
- Do not add OAuth app marketplace or general plugin runtime for one agency.
- Existing attachment pipeline is preferred; inspect MIME sniffing, scanner, ACL, retention and signed download before claiming parity.

## 4. Topnlab overlay: domain process adoption

Topnlab is not part of this source-to-source code comparison because its proprietary implementation is unavailable. Use public manual/product evidence only.

Its documented patterns should be translated into KEY OS domain scenarios:
- client categories and business-process stages → typed lead/customer lifecycle;
- buyer requirement, property matching and shortlist → existing buyer requirement/shortlist aggregate;
- delegated tasks and calendar → existing task assignment/showing/calendar commands;
- property/new-build catalogue → developer/project/property typed catalogue;
- reports and dashboards → governed KPI/read models;
- feed import and listing moderation → future staging/import and publication subsystems, not immediate core scope.

The key domain gap is not another generic CRM framework. It is completion of the full buyer journey and manager operating model.

## 5. Direct reuse versus adaptation decision matrix

| Twenty capability | Direct code reuse? | KEY OS action |
|---|---|---|
| Metadata-driven record list/page patterns | No, not as package | Port UX/contracts into Local Admin using existing APIs |
| Saved view/query metadata concepts | Mostly pattern; isolated pure adapters only after review | Preserve current repositories and canonical DTO adapters |
| Relation metadata UI patterns | Pattern | Extend current relation metadata and widgets; keep domain join aggregates |
| Generic ORM/workspace DDL | No | Keep explicit PostgreSQL migrations and repositories |
| Role/object/field permission data model | No | Retain KEY OS action/scope/field/domain layers |
| Enterprise row-level permission code | No | Do not depend on it; implement KEY OS scope rules |
| Workflow trigger/step/version UI concepts | Pattern only for now | Complete parity and execution contract before implementation |
| Webhook signing/OpenAPI/API credential concepts | Pattern | Add only when a named external integration is selected |
| File upload widget and transfer UX | Pattern | Keep existing private attachment pipeline |

No Twenty code has been copied in this audit. This is intentional: most value lies in architecture and interaction patterns, while direct reuse would bring NestJS/TypeORM/React assumptions and licensing/dependency review obligations.

## 6. Implementation sequence from this audit

### P0-A — Complete existing workspace, do not rebuild it
1. Compare Local Admin navigation and each object list/detail against the record-page and record-index contract.
2. Connect capability v2 to the client safely, or document why a screen remains specialized.
3. Build one parity source for BFF route ↔ Event Core handler ↔ action key ↔ record scope ↔ field projection.
4. Close assignment route and lead lifecycle decisions/gates before showing manager controls.

### P0-B — Complete buyer journey using Topnlab patterns
1. Verify buyer requirement cardinality and lifecycle.
2. Verify shortlist feedback and match rationale.
3. Complete showing scheduling, outcomes and follow-up task creation.
4. Complete booking/deal lifecycle and signed-contract handoff.
5. Verify manager funnel/workload dashboards use the same domain event definitions.

### P1 — Property query and reporting
1. Declare typed property query fields/operators/limits in the catalogue adapter.
2. Add safe client metadata for property table filters/sorts/grouping.
3. Add report metric definitions and authorized drilldown.
4. Design controlled import staging only after a source/feed is selected.

### P2 — Workflow and external integrations
1. Complete Twenty workflow semantic parity matrix.
2. Define three concrete agency automation scenarios.
3. Add one provider integration at a time with least-privilege credentials, signed events, durable inbox and reconciliation.

## 7. Open questions / gates

- Twenty license and Enterprise-marked source: file-level review before any direct code reuse.
- Topnlab source unavailable: no claims about internal architecture or direct code reuse.
- Lead assignment route/recipient policy and issue gates remain open.
- Lead Lifecycle status graph and closure reasons remain owner decisions.
- Property advanced query adapter not yet declared.
- Record-page widget route/scope parity not yet proven.
- Full workflow retries/dead-letter/execution identity semantics not yet reconciled.
- External API/webhook/provider selection not approved.
- GitHub Actions and PostgreSQL acceptance remain prohibited until January 2027 quota restoration and separate authorization.

## 8. Execution record

- Inspected pinned Twenty architecture research docs 03, 05, 06, 08 and 09.
- Inspected KEY OS v2 capability registry, client metadata projection, saved-view repository, buyer-matching repository, relation repository and record-page registry/repository modules.
- Crosswalk is bounded and source-oriented; it does not assert all paths are complete or production-ready.
- No code or SQL changed; no tests, PostgreSQL, browser, deployment or GitHub Actions were run; no PR opened.

# KEY OS — Object Capability Registry source reconciliation

**Status:** source-audit result; registry v1 corrected, integration not approved  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Scope:** static comparison of registry declarations with current server source.  
**Execution:** no tests, Actions, runtime, browser, DB, migration or deployment.

## 1. Executive result

The initial registry was directionally useful but overstated several capabilities. The audit found:
- catalogue item detail routes are not exposed as GET routes in `crm-http.mjs`, despite repository-level record access patterns; detail is therefore partial;
- catalogue CRUD is manager-only at HTTP boundary; agent visibility/read access must not be inferred as create/update permission;
- catalogue list API supports only `limit`, `offset`, `q`, `projectId`, `status`, with fixed per-object ordering; no multi-sort, grouping, custom columns or saved views;
- catalogue status changes are part of manager PATCH/update, not separately evidenced reserve/release/sold command handlers;
- property booking is created through the lead→deal command path, not through a property reservation command adapter;
- lead qualification mutation is not evidenced as a dedicated implemented command; registry no longer advertises it;
- interactions do have generic scoped list/detail query support and field descriptors, but remain excluded from saved-view HTTP/repository allowlists and remain timeline-first;
- widget registry supports the five CRM object families; catalogue widgets are not present.

Registry v1 was corrected accordingly. The remaining adapter IDs are logical integration keys, not claims that modules with those exact filenames already exist.

## 2. Route and repository evidence

### 2.1 Generic CRM records

`crm-http.mjs` exposes:
- `GET /api/crm/records/:objectKey/columns`;
- `GET /api/crm/records/:objectKey`;
- `GET /api/crm/records/:objectKey/:recordId`.

The generic record query accepts `limit`, `offset`, `filters`, `filterLogic`, `filterGroups`, `sorts`, `viewId`, `customColumns`, `relatedColumns`, `groupBy`. The repository query allowlist covers contacts, tasks, interactions and deals. Leads remain a separate specialized workspace.

`crm-record-scope-repository.mjs` defines native fields for those four objects and compiles:
- native/custom/related field descriptors;
- up to three sorts;
- flat filters using `eq`, `contains`, `empty`, `not_empty`;
- nested filter groups through the dedicated compiler;
- grouping by native/custom/related fields;
- role-scoped rows and role-aware custom field visibility.

The field metadata endpoint currently marks native and custom fields sortable/groupable/filterable. This is query capability, not a guarantee that every field is valid in saved views. Saved-view allowlists remain narrower.

### 2.2 Saved views

The current saved-view allowlist remains leads, contacts, tasks and deals. Interactions are intentionally excluded. The saved-view repository's per-object allowlists are still separate from the new registry; this is a known duplication to remove only after parity tests and DTO compatibility work.

### 2.3 Widgets

`record-page-widget-registry.mjs` currently supports contacts, leads, tasks, interactions and deals. It has role-specific widget availability (e.g. editing/custom fields are manager-only). It does not support developers, projects or properties.

The object registry's `widgets: current` for CRM objects means a widget catalogue exists, not that every widget is available to every role. Role authorization remains in the widget and action policy path.

### 2.4 Real-estate catalogue

`crm-http.mjs` exposes:
- `GET /api/crm/catalog/{developers|projects|properties}` with only `limit`, `offset`, `q`, `projectId`, `status`;
- `POST /api/crm/catalog/{kind}` for managers;
- `PATCH /api/crm/catalog/{kind}/{id}` for managers.

No GET-by-ID catalogue route is exposed in the inspected handler. The repository has typed create/update/list operations, transaction checks and related-entity validation, but the public HTTP surface does not expose a generic item detail route.

List ordering is fixed per catalogue type (`name` for developers/projects, `updated_at` for properties). No multi-sort, grouping, custom columns, advanced field filters, or saved views are exposed. Property list output additionally projects `project_name`. Actual property fields include `unit_number`, `area_sqm`, `floors_total`, `layout_url`, and `status`; there is no `availability_status` field.

Booking is created through `POST /api/crm/leads/:leadId/deals` and the deal command/lifecycle path. The catalogue registry must not advertise reserve/release/mark-sold property commands unless dedicated routes and transactional semantics are later introduced.

## 3. Corrections applied to registry v1

File: `apps/event-core/server/src/object-capability-registry.mjs`.

- Catalogue `detail` downgraded to `partial` because no GET-by-ID route is exposed.
- Catalogue fields aligned to actual response/database names, including `developer_id`, `project_id`, `project_name`, `unit_number`, `area_sqm`, `floors_total`, `layout_url`, `status`.
- Catalogue sorting and grouping remain empty arrays; filters remain limited to the currently exposed `status` and `projectId` query dimensions.
- Catalogue command lists are empty and command adapter is `null`; no fictional reserve/release/mark-sold/status-change command handlers are declared.
- Lead `qualify` command removed; no dedicated qualification mutation is confirmed by the inspected route surface.
- Adapter command field may be `null` where no distinct command adapter exists.

Test file extended to assert:
- catalogue operations are not invented;
- catalogue detail remains partial;
- lead qualification is not advertised as current.

## 4. Important nuance: capability vs authorization

The registry does not encode role grants. The inspected catalogue HTTP handler requires manager role for create/update. The generic CRM repository validates active agent/manager principals and applies row scope in SQL. Widget registry separately declares role availability. Those are independent mechanisms and must stay independent.

Do not expose internal adapter IDs or infer role permissions from registry metadata. A future client capability response must be safe, filtered metadata only; every request still passes server authorization, record scope and field policy.

## 5. Remaining mismatches and next safe steps

1. Registry declarations still duplicate field allowlists in saved-view repository, record query repository and Local Admin. Do not remove these yet.
2. Add a pure source-contract comparison test that imports the registry and checks its current fields/views against exported adapter metadata. Prefer explicit exported metadata over parsing source text.
3. Before exporting metadata, refactor each source module to expose immutable descriptors without changing behavior; keep that separate from registry consumption.
4. Only after parity fixtures, derive one consumer at a time: first read-only column metadata, then saved-view validation, then UI view capability metadata.
5. Property catalogue advanced query work remains a separate future slice. Begin with a typed read-only property query adapter; no booking or availability mutation changes in that slice.

## 6. Explicitly not done

- No registry runtime wiring into HTTP routes or repositories.
- No Local Admin changes.
- No saved-view allowlist changes; interactions remain excluded.
- No permissions or record-scope changes.
- No DB schema or data changes.
- Tests authored but not executed.
- No GitHub Actions until January 2027 and separate user authorization.


## 7. Source-derived metadata exports and parity contract

A first non-behavioral metadata-export slice is now authored:

- `crm-saved-view-repository.mjs` exports immutable `LEAD_SAVED_VIEW_CAPABILITIES`, `OBJECT_VIEW_CONFIG`, and `SAVED_OBJECTS`. The generic object descriptors now include allowed presentation modes; the validator consumes `config.views` rather than a duplicated inline task-only condition. The private Set remains the runtime membership index.
- `crm-record-scope-repository.mjs` exports `CRM_RECORD_QUERY_FIELDS`, derived directly from the native field map used by query compilation.
- `lead-scope-repository.mjs` exports `LEAD_QUERY_CAPABILITIES`, derived from the actual filter/sort/group expression maps.
- `record-page-widget-registry.mjs` exports `RECORD_PAGE_WIDGET_OBJECTS`, derived from its existing object allowlist.
- `object-capability-registry.test.mjs` now compares the capability registry with those live source exports for lead fields, generic saved-view fields and view modes, native query fields, saved-view object membership, and widget object coverage. It also permits an explicitly null command adapter where no separate command handler exists.

The current lead saved-view validator includes `email` in its native column allowlist. Registry metadata must mirror that checked-in validator; removing `email` would be a separate user-visible validation change and must not be inferred from an older audit note. This parity test is intended to make such drift fail visibly when tests are run.

This is still a server-source parity layer, not a central registry migration. The existing source modules remain authoritative for their own behavior. The registry does not yet drive HTTP allowlists, saved-view validation, Local Admin, or permissions.

**Verification status:** test assertions authored only; not executed. No runtime, browser, DB, migration, deployment, or GitHub Actions work performed.

## Current-main reconciliation — 2026-12-24

The branch name in the header records the original audit context. Current main retains the source-derived metadata exports and parity-test design described in §7, but this remains a non-authoritative parity layer:

- The live source modules remain authoritative for their own behavior: CRM HTTP route handlers, saved-view repository, record-scope repository, lead-scope repository and record-page widget registry.
- The exported capability metadata and parity test do not drive HTTP allowlists, permission checks, Local Admin, saved-view validation or command dispatch. Do not describe this as a central registry migration or as runtime policy enforcement.
- The current Implementation Catalog, Source Manifest, D-05 action matrix, role/record-scope matrix and current HTTP source govern current capability and authorization claims. Catalogue detail GET and manager/agent visibility must be checked against those current sources, not inferred from repository-level access.
- Test assertions remain authored but NOT_RUN. No runtime, browser, DB, migration, Actions or deployment acceptance is claimed.

**Disposition:** KEEP as a source-parity audit/reference. Do not promote the registry to an authority or expand permissions from its metadata.
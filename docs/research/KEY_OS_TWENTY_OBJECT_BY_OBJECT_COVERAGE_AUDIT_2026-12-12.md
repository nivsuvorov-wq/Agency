# KEY OS — Twenty object-by-object coverage audit

**Date:** 2026-12-12  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Reviewed HEAD:** `48d55f9e48c774905b3469436809e333102515b8`  
**Method:** static inspection of Event Core repositories/HTTP routes and Local Admin source. No runtime, browser, database or tests. Twenty remains an architecture/UX reference; no AGPL source copied.

## 1. Main finding

KEY OS has more CRM object infrastructure than the UI alone suggests, but it is not a uniform Twenty-style object-record system yet.

There are three distinct implementation tracks:
1. **Generic CRM record browser:** contacts, tasks, deals, interactions. Backend record-scope reads and configurable record-page layouts/widgets are broader than saved-view support.
2. **Dedicated lead workspace:** leads use their own lifecycle, assignment, qualification fields, buyer matching, timeline and custom views. They are not yet fully unified with generic object list/query contracts.
3. **Real-estate catalogue:** developers, projects and properties have dedicated catalogue APIs/UI and canonical relational schema. They are searchable and navigable from global search, but they are not yet first-class generic record-browser objects with saved views/page layouts.

This separation is not automatically wrong. Leads, deals and property inventory have domain-specific invariants that should remain explicit. The gap is inconsistent shared CRM capabilities and UX, not a requirement to turn every table into a generic object.

## 2. Verified object support crosswalk

| Object | Canonical data / backend | List & record UI | Saved views / query UX | Record-page widgets/layout | Global search | Current judgement |
|---|---|---|---|---|---|---|
| Leads | Dedicated `key_leads` path, scoped lead repository, lead command/assignment/lifecycle services | Dedicated workspace with table/Kanban, lead detail tabs, timeline, relations and matching | Server saved views; status/search/filter/sort; nested filter support has been integrated in current UI path | Widget registry supports leads; summary/custom fields/relations and lead-specific tabs | Yes | Strong dedicated implementation, but still a parallel query/UI path relative to generic records. Keep domain model; converge shared view contracts selectively. |
| Contacts | `key_contacts`; scoped read through lead visibility | Generic object table and record page; manager editing/custom fields; links to leads | Personal/team saved views, filters, sorts, columns, grouping, custom/related fields | Yes: summary, custom fields, manager edit, relations, contact leads | Yes | Best generic object coverage. Important limitation: agent scope only exposes contacts referenced by their visible leads, not an unrestricted agency address book. |
| Tasks | `key_tasks`; assignee-or-lead-owner scope; versioned status updates | Generic table, Kanban and calendar presentation; record page; lead/contact relations | Saved views, nested filters, sorts, columns/grouping; calendar view is task-only | Yes: summary/custom fields, manager edit, relations, linked contact/lead | Yes | Broadest generic list/view capability. Validate status transition policy, calendar semantics, task lifecycle and role matrix. |
| Interactions | `key_interactions`; scoped read; dedicated interaction write path and lead timeline | Object browser and record-page layout; interaction history also appears on lead timeline | Record query supports interaction list/columns, but saved-view repository and HTTP allowlist do not expose interactions as saved-view objects; UI view-field config omits interactions | Yes: summary/custom fields/relations/linked contact/lead | Yes | Material parity gap: list/read and page support without full saved-view/query configuration. Also not a provider-synchronized call ledger. |
| Deals / bookings | `key_deals`; deal scope and append-only lifecycle; canonical inventory references | Generic object table and record page; booking creation and lifecycle actions | Saved views, filters/sorts/columns/grouping; no deal Kanban/calendar | Yes: summary/custom fields, lifecycle, relations, linked contact/lead | Yes | Good domain-specific foundation. Do not equate this aggregate with all future commission/legal documents. Confirm all transitions and inventory concurrency. |
| Developers | Dedicated `key_developers` catalogue repository/API | Dedicated catalogue list/detail/create/edit | Local catalogue search/status filter only; no server saved views, reusable view model or generic record table | No generic page-layout/widget support found | Yes | Dedicated domain catalogue; could later use shared list/view components without replacing schema. |
| Projects / residential complexes | Dedicated `key_projects` catalogue, linked to developer | Dedicated catalogue list/detail/create/edit | Local catalogue search/status filter only | No generic page-layout/widget support found | Yes | Same as developers. Add only useful filters/sorts (city, developer, status) after catalogue use cases are clear. |
| Properties / units | Dedicated `key_properties` canonical inventory | Dedicated catalogue list/detail/create/edit; selection in deal booking and buyer matching | Local search/status filter only; no saved view, column model, grouping or server query parity | No generic page-layout/widget support found | Yes | Highest-value real-estate object gap after core CRM: richer inventory views, availability/status, project/building/floor/rooms/price filters and safe availability navigation. This is not MLS publication. |

## 3. Exact structural findings

### 3.1 Generic record scope is narrower than all KEY OS entities

In `crm-record-scope-repository.mjs`, `OBJECTS` includes `contacts`, `tasks`, `interactions` and `deals`; `FIELD_COLUMNS` defines native queryable fields for those same objects. Leads continue through their dedicated repository. Developers/projects/properties are not included in this generic query map.

The HTTP route `GET /api/crm/records/:objectKey` delegates to this repository. Therefore the generic object API is not yet a universal metadata-backed list engine for the entire agency domain.

### 3.2 Saved views have a smaller supported set than record reads

`crm-saved-view-repository.mjs` defines `OBJECT_VIEW_CONFIG` for contacts, tasks and deals; leads have a separate definition. The HTTP handler's GET/default allowlists are leads, contacts, tasks and deals. Interactions can be listed through the record-scope API but cannot use the same saved-view lifecycle. The Local Admin's `CRM_OBJECT_VIEW_FIELDS` also covers contacts/tasks/deals only, while `CRM_OBJECT_LABELS` includes interactions.

This is a confirmed inconsistency, not merely an unverified visual concern.

**Decision:** do not immediately add interactions to saved views just to make the object matrix look uniform. First decide whether managers/agents need reusable interaction views; if yes, define allowed fields, default sort, filters, and privacy/scope semantics, then add it consistently to repository, HTTP allowlists, UI and acceptance contracts.

### 3.3 Page layouts/widgets are not universal

The record-page widget registry supports contacts, leads, tasks, interactions and deals. The Local Admin has corresponding layouts. The real-estate catalogue entities are outside that registry. Metadata page-layout endpoints accept object keys but the widget catalogue only returns the explicitly supported objects.

This means the generic page-layout mechanism is not automatically suitable for catalog entities. If catalog details become more complex, prefer a small set of typed domain widgets or a shared read-only detail renderer; do not turn the property catalogue into a generic EAV object.

### 3.4 Global search is wider than the generic record browser

The global search repository searches leads, contacts, tasks, interactions, deals, developers, projects and properties. The UI can navigate the first five into the generic/lead workspaces and the last three into the dedicated catalogue.

This is useful coverage, but search presence does not imply full record-management parity for the result type. Search ranking, field coverage, result limits and role scope still require acceptance.

### 3.5 Real-estate catalogue is a distinct domain surface

The catalogue UI supports developers, projects and properties with dedicated create/edit forms, search and status filtering. Property availability is used by deal booking and buyer matching. It is not a generic object list, not an MLS feed, and not a per-channel publication manager.

Keep this separation. Later share table/filter components if they can consume a typed catalogue query contract without compromising property availability and booking invariants.

## 4. Twenty capabilities — object-level priority

| Priority | Work item | Why | Decision |
|---|---|---|---|
| P0 | Reconcile object query/view contract across leads, contacts, tasks, interactions, deals | Current split creates inconsistent capabilities and duplicated UI state | Design a shared view/query model, keep domain-specific repositories and commands. No wholesale rewrite. |
| P0 | Permission matrix per object and action | Agent visibility differs by object and linked lead; manager scope is not identical to unrestricted access | Build role × object × read/write/action × relationship matrix and trace every route. |
| P1 | Decide interaction saved views | Record list exists without saved-view support | Add only if recurring interaction queues/reports need them. |
| P1 | Property catalogue list/view enhancement | Properties are operationally central but only have dedicated basic catalogue controls | Specify inventory manager and agent workflows before implementation. |
| P1 | Related record navigation and page widget parity | Existing widgets cover CRM objects but not all domain links (developer/project/property/booking/matching) | Extend only with typed, permission-checked domain widgets. |
| P2 | Standardize reusable table/list controls | Generic object list and catalogue list currently diverge | Extract shared presentation patterns after contracts stabilize; do not force one backend abstraction. |
| P2 | Search quality and keyboard navigation acceptance | Search currently returns mixed object types from one query | Validate ranking, exact phone matching, duplicate entities, empty states and keyboard flows. |
| P2 | Import/export | No general CRM import/export workflow confirmed | Separate cross-domain initiative with provenance, preview, dedup and audit. |

## 5. Target architecture recommendation

- **One domain aggregate per real business concept:** lead, contact, task, interaction, deal/booking, developer, project, property.
- **One shared view definition contract:** view type, columns, pinned columns, filters/filterGroups, sorts, grouping and presentation state. The definition may be shared without forcing every object into the same SQL repository.
- **Typed query adapters:** each object supplies allowed fields, filter operators, sort expressions, scope predicate, relation expansion and pagination/count semantics. Server scope is always applied before user query operations.
- **Shared record navigation and page shell:** record header, related links, timeline/activity sections and widgets; domain-specific widgets stay typed and role-gated.
- **Dedicated real-estate catalogue adapter:** property inventory gets its own filter/sort/group fields and availability-safe actions, while sharing UI controls where appropriate.
- **No generic arbitrary workflow/page-builder expansion:** only capabilities used by the one agency.

## 6. Next implementation design slice (no code yet)

Before adding features, create a small contract design with:
1. Object capability registry: supported list, saved views, filters, sorts, groups, page layout, widgets, search, create/edit, role scope.
2. Role-scope matrix: manager and agent for every object and relationship.
3. Shared query/view DTO and migration compatibility rules for current lead and generic object saved views.
4. Explicit property catalogue view requirements.
5. Decision on interaction saved views and whether interactions need a separate timeline-first UI rather than a full object module.

Only after this design should implementation start. No code change or test run is authorized by this audit.

## 7. Verification boundary

The findings above are from static source inspection at the stated HEAD. They do not prove the routes are mounted in the deployed runtime, database migrations are applied, UI flows work in a browser, or access policies are correct under live data. No tests, GitHub Actions, migrations or deployment were run.

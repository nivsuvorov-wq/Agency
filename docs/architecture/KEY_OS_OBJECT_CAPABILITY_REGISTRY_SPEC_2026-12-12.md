# KEY OS — Object Capability Registry specification

**Status:** design proposal v0.1 — not approved for implementation  
**Repository snapshot:** `feature/key-os-phase2-won-milestone-ui`, HEAD `4b82df1cf44a7c5015c683a397b776b59ef0961f`  
**Scope:** leads, contacts, tasks, interactions, deals, developers, projects, properties. One own agency.  
**Evidence:** static source inspection. No runtime, DB, browser or test execution.

## 1. Purpose

Create one server-owned, versioned declaration of object capabilities so that server query validation, saved-view adapters, UI navigation, record-page composition and future catalogue views share a consistent description.

The registry is **not**:
- an authorization engine or grant of access;
- a replacement for domain repositories, SQL scope predicates or command policies;
- a generic object/EAV model;
- a page-builder or workflow engine;
- a claim that every declared capability is already implemented.

It is a capability contract and a map of typed adapters. Every capability has an implementation status and an owner. The server remains authoritative for authorization and data access.

## 2. Source audit: current capability declarations are fragmented

| Concern | Current source | Current coverage / issue |
|---|---|---|
| Generic record query objects | `crm-record-scope-repository.mjs` | Contacts, tasks, interactions, deals. Leads use a separate query path. |
| Query field descriptors | `GET /api/crm/records/:objectKey/columns` in record-scope repository | Native/custom/related field descriptors; sortable/groupable/filterable flags. |
| Saved views | `crm-saved-view-repository.mjs` | Leads, contacts, tasks, deals. Interactions excluded. |
| Filter operators/tree | `crm-filter-group.mjs` and SQL compiler | Typed allowlists; nested AND/OR, relation filters, limits. |
| Record page widgets | `record-page-widget-registry.mjs` | Contacts, leads, tasks, interactions, deals. No catalogue widgets. |
| Local Admin navigation/layout | `app.js` | Generic record browser only contacts/tasks/deals/interactions; catalogue separate. |
| Global search | `crm-global-search-repository.mjs` | All eight object families, subject to each query's scope. Search is not list-view parity. |
| Real-estate catalogue | `real-estate-catalog-repository.mjs` | Dedicated CRUD/query for developers/projects/properties; basic text/project/status filters, fixed ordering. |

Important mismatches to eliminate incrementally:
- Interactions have generic reads, columns and widgets but no saved-view config or generic record-browser navigation. Timeline-first may be the correct product choice.
- Contacts, tasks and deals have generic record browsing and saved views, but their UI/server field declarations are duplicated.
- Leads have separate list, saved-view and domain-state semantics and must remain a specialized adapter.
- Catalogue records appear in global search and dedicated UI, but do not have generic saved views, record-page widgets or rich list query contracts.
- Widget registry and Local Admin fallback layouts both describe widget support; the server registry must be the authoritative capability declaration.

## 3. Registry architecture

### 3.1 Conceptual record

The registry entry should contain only stable, non-secret descriptors and adapter identifiers. No SQL fragments or permission expressions are stored in public metadata.

```js
{
  registryVersion: 1,
  objectKey: "properties",
  domain: "real_estate",
  adapter: {
    query: "propertyCatalog",
    detail: "propertyRecord",
    commands: "propertyCommands",
    savedView: "canonicalSavedView"
  },
  capabilities: {
    list: { status: "planned" },
    detail: { status: "current" },
    create: { status: "current" },
    update: { status: "current" },
    archive: { status: "unsupported" },
    search: { status: "current", mode: "global_and_catalogue_text" },
    savedViews: { status: "planned" },
    views: ["table"],
    filters: [],
    sorts: [],
    groupBy: [],
    columns: [],
    widgets: [],
    relations: [],
    commands: ["reserve"]
  },
  policyRef: "propertyPolicy"
}
```

This is an illustrative schema, not executable configuration. `status` values: `current`, `partial`, `planned`, `unsupported`, `conditional`. A status never grants access.

### 3.2 Separate capability layers

1. **Domain capability:** the business operation exists (e.g. book a property).
2. **Query capability:** list/detail/filter/sort/group operations supported by a typed adapter.
3. **Presentation capability:** table/Kanban/calendar, columns and widgets supported by UI.
4. **Role capability:** separate policy decides whether a principal can use the operation.
5. **Record scope:** repository/query applies row visibility regardless of UI.
6. **Field policy:** controls visibility and mutation of sensitive fields.
7. **Operational readiness:** current source code vs runtime/production verified status.

Do not compress these into one `enabled` boolean. A UI may know a capability exists while the principal cannot invoke it; a server path may exist but not be production validated.

### 3.3 Registry ownership and consumption

Target flow:

```
Server object capability registry
       |
       +--> saved-view definition validation
       +--> typed query adapter selection
       +--> column/field descriptor response
       +--> record-page widget catalogue
       +--> UI navigation/view capability response
       +--> capability coverage audit
       
Identity / role policy ------> action authorization
Repository scope ------------> visible rows
Field policy ----------------> visible/mutable fields
Domain command --------------> business invariants
```

The registry may expose safe descriptors to Local Admin through existing authenticated metadata/column endpoints. Do not send internal adapter names, SQL expressions, hidden fields or policy internals to the browser.

## 4. Object-by-object capability baseline

Legend: **C** = current source path; **P** = partial/current but incomplete parity; **Pl** = planned; **—** = intentionally absent/not applicable; **?** = owner decision/conditional. Current means source implementation exists, not production acceptance.

### 4.1 Core CRM objects

| Capability | Leads | Contacts | Tasks | Interactions | Deals |
|---|---|---|---|---|---|
| Canonical domain path | C dedicated | C CRM record | C task + CRM record | C interaction + CRM record | C deal + lifecycle |
| List/read | C specialized | C generic | C generic | C generic | C generic |
| Detail page | C lead workspace | C widget page | C widget page | C widget page | C lifecycle page |
| Create | C lead intake path; command policy separate | ? | C task path; exact UI rights to verify | C interaction write path | C deal command path |
| Update | C limited commands | P manager edit/custom fields | P manager edit + task commands | P append-oriented activity semantics | P lifecycle commands, not generic update |
| Saved views | C lead-specific | C generic | C generic | — | C generic |
| Table | C | C | C | — generic browser | C |
| Kanban | C | — | C | — | — |
| Calendar | C lead calendar with event types | — | C | — timeline-first | — |
| Filters | C flat lead filters | C flat + nested | C flat + nested | P generic query; no saved view | C flat + nested |
| Sorts | C lead sorts | C | C | P generic query | C |
| Grouping | C | C | C | P generic query | C |
| Custom fields | C supported path | C | C | P query/layout; write policy separate | C |
| Related fields/filters | P | P | P | P | P |
| Record-page widgets | C | C | C | C | C |
| Global search | C | C | C | C | C |
| Role/record scope | C specialized | C assigned-lead relation | C assignee OR lead-owner | C linked lead owner | C linked lead scope |
| Domain commands | assign, qualify/status (qualification write gap to resolve), SLA etc. | limited CRUD | assignment/status/completion | append interaction | booking/lifecycle |
| First registry adapter | `leadWorkspace` | `crmRecord` | `crmRecord` | `activityTimeline` | `crmRecord` + `dealLifecycle` |

Important qualifications:
- The generic record repository exposes interaction field descriptors and read rows, but saved-view repository and Local Admin object-view config omit interactions.
- Do not automatically add interaction saved views. Preferred baseline is timeline-first with a possible activity queue later if the agency needs recurring manager/agent filters.
- Deals must not become a generic editable row for lifecycle transitions. Use explicit deal commands and append-only lifecycle.
- Lead status and calendar settings remain adapter-specific domain state.

### 4.2 Real-estate catalogue

| Capability | Developers | Projects | Properties |
|---|---|---|---|
| Canonical domain repository | C | C | C |
| Dedicated list/detail | C | C | C |
| Create/update | C manager-only | C manager-only | C manager-only |
| Global search | C | C | C |
| Text query | C name | C name/city | C unit/building/section |
| Current filters | status | status | projectId/status |
| Rich filters | Pl | Pl | Pl first priority |
| Multi-sort | — fixed order | — fixed order | — fixed order |
| User columns | — | — | — |
| Grouping | — | — | — |
| Saved views | — | — | — |
| Record-page widgets | — | — | — |
| Relations | developer→projects | developer→projects→properties | project→properties; deal/match links |
| Domain commands | status change | status change | availability, reservation/booking |
| First registry adapter | `realEstateCatalog` | `realEstateCatalog` | `realEstateCatalog` |

Current list query is basic: limit/offset, text query, optional projectId/status and fixed ordering. Do not advertise rich filters/sorts/grouping until a typed catalogue query adapter exists.

## 5. Field descriptor contract

The existing `GET /api/crm/records/:objectKey/columns` endpoint already emits descriptors such as `sortable`, `groupable`, `filterable`, and `filterGroupFilterable`. This is a useful starting point, but it is not the whole object registry.

Target safe descriptor:

```json
{
  "key": "price",
  "label": "Стоимость",
  "type": "currency",
  "capabilities": {
    "display": true,
    "filter": ["eq", "gte", "lte", "between"],
    "sort": true,
    "group": false,
    "select": true
  },
  "visibility": "role_filtered"
}
```

Rules:
- Use typed operators per field; do not assume every field supports every operator.
- Numeric/date range operators are only enabled after the adapter implements correct validation and SQL compilation.
- Relations must use declared relation descriptors and endpoint scope; no arbitrary dot paths.
- Custom fields must pass both metadata visibility and per-object adapter validation.
- Sensitive fields can be omitted from descriptors for the role; omission is not a substitute for repository-level access checks.
- Field descriptors may describe display/filter/sort/group separately; these are not interchangeable booleans.

## 6. Initial object capability declarations (target)

These are the initial intended capabilities, with implementation status above. This is the contract to converge toward, not a claim that all items exist today.

### Leads — specialized workspace
- Views: table, Kanban, calendar.
- Filters: status domain selector + flat typed filters; nested groups only if later supported by lead adapter.
- Sorts: received, contact name, status/source/owner/next action where current server supports them.
- Grouping: status/source/owner/custom where allowlisted.
- Columns: contact, phone, email, source, owner, status, received, property, interest, custom fields.
- Widgets: summary, custom fields, relations; lead-specific actions/timeline/matching.
- Operations: intake, assign/reassign, qualification/status, activity, match, booking/deal handoff — each command independently authorized.
- Never route leads through generic CRM SQL object adapter.

### Contacts — shared CRM adapter
- Views: table.
- Filters/sorts/columns: name, phone, email, created_at plus allowed custom/related fields.
- Grouping: only descriptors marked groupable by server.
- Widgets: summary, custom fields (role-gated), relations, contact leads.
- Scope: agent sees only contacts linked to at least one assigned lead; manager scope must follow explicit manager policy, not be inferred from agent scope.
- Mutations: field/action-specific policy.

### Tasks — shared CRM adapter
- Views: table, Kanban, calendar.
- Filters/sorts/columns: title, description, status, priority, due_at, created_at plus allowed custom/related fields.
- Grouping: server-marked fields only.
- Widgets: summary, custom fields (role-gated), relations, linked contact, linked lead.
- Scope: assignee OR linked lead owner, as implemented; keep relation checks scoped.
- Mutations: explicit assignment/status/completion commands, not unrestricted generic update.

### Interactions — activity timeline adapter
- Default UI: lead/contact timeline and activity detail, not a full object workspace by default.
- List/search: scoped activity query; generic read/column metadata currently exists.
- Saved views: unsupported until a real manager/agent queue use case is approved.
- Widgets: summary, relations, linked contact/lead.
- Notes and outcomes are sensitive client history; never broaden access simply to make manager dashboards convenient.
- Any provider call sync is conditional and separate from the manual interaction aggregate.

### Deals — shared record adapter + lifecycle
- Views: table.
- Filters/sorts/columns: booked_at, project_ref, property_ref, booking_agent_id, created_at plus approved custom/related fields.
- Widgets: summary, lifecycle, relations, linked contact/lead.
- Lifecycle: append-only events; explicit command for milestones/corrections. Signed contract is commercial won milestone; legal processing and registration are external developer/legal processes.
- Do not allow generic edit to mutate booking or lifecycle state.

### Developers / projects / properties — catalogue adapter
- Initial presentation: table/list and detail only.
- Developers: name, legal name, website, phone, email, description, status; do not assume all fields should be exposed to every role.
- Projects: developer, name, city, address, description, website, status.
- Properties: project, building, section, unit, rooms, area, floor, total floors, price, currency, finishing, layout URL, availability status.
- First rich view: properties; projects and developers follow only after property acceptance.
- Booking and availability changes remain domain commands with transaction/locking and history. No generic status edit bypass.
- Publication channel state is a separate future projection, not property availability.

## 7. Permission and registry interaction

Registry entries may identify policy keys, but they must not contain role grant expressions. Policy remains a separate module with explicit decisions.

Mandatory authorization pipeline:
1. Authenticate and resolve active principal.
2. Resolve action capability.
3. Evaluate role/action policy.
4. Apply record scope in repository/query.
5. Apply field visibility/mutation policy.
6. Execute domain command and audit where required.

No UI flag, saved view, widget role list, global search result or relation link may bypass this sequence.

Existing source indicates agent/manager roles only in the inspected repositories. Do not invent admin/operations role grants. Those roles remain unsupported/denied until a concrete agency responsibility is defined.

## 8. Implementation plan

### Stage 1 — pure registry, no behavior changes
- Create a server module exporting immutable registry declarations and lookup helpers.
- Populate only verified current capabilities; planned capabilities are clearly marked and never exposed as enabled.
- Add source-contract tests for unique object keys, valid statuses, known adapter IDs and consistency of current capabilities.
- Do not refactor routes or UI in the same commit.

### Stage 2 — derive existing metadata from registry
- Use registry to drive object labels, view modes and base field capability metadata where exact parity exists.
- Keep lead adapter, generic CRM adapter and catalogue adapter separate.
- Keep existing saved-view storage and legacy API response unchanged.
- Compare generated descriptors with existing column endpoint output before switching any consumer.

### Stage 3 — saved-view and query adapter integration
- Use prior canonical DTO compatibility design.
- Move allowlists/configuration from saved-view repository into typed object adapter declarations only after round-trip tests.
- Query adapters compile field expressions; registry contains only field keys/operators and adapter IDs.
- Interactions remain timeline-first; do not add to SAVED_OBJECTS without approval.

### Stage 4 — property catalogue
- Add read-only property query adapter first.
- Add filters/sorts/columns/grouping only when server compilation, counts, pagination and role scope are implemented together.
- Add saved views only after property view contract is accepted.
- Preserve booking commands and availability transaction.

### Stage 5 — retire duplicate declarations
- Remove duplicate UI/server declarations only after parity and regression acceptance.
- Keep a compatibility layer for old saved-view formats.
- No large-bang rewrite.

## 9. Acceptance criteria

Registry is ready to become authoritative only when:
- Every supported object has one unique declaration.
- Current vs planned vs unsupported are explicit.
- Server route/query/save/widget support matches declarations.
- UI cannot render a capability the server does not support.
- Server cannot accept fields/operators/views absent from object adapter allowlists.
- Agent and manager record scopes remain identical to approved policy on direct ID, list, search, count, grouping, relation and analytics paths.
- Saved-view round trips preserve old definitions.
- Property booking remains a transactional command and cannot be bypassed by generic update.
- Tests cover consistency and negative cases; browser and DB acceptance are completed later when allowed.

## 10. Explicit non-goals and guardrails

- No generic EAV conversion.
- No generic object CRUD for every domain aggregate.
- No automatic interaction saved-view rollout.
- No multi-tenant SaaS, admin console, billing or app marketplace.
- No generic workflow runtime or page-builder expansion.
- No MLS/Avito/provider sync until channel and data ownership are selected.
- No second legal workflow.
- No GitHub Actions until January 2027 quotas return and user separately authorizes execution.
- No lockfile changes or database migrations as part of this design.

## 11. Next decision gate

Before code implementation, approve these choices:
1. Keep interactions timeline-first, without saved views for initial release.
2. Properties are the first catalogue object to receive advanced list/view capabilities.
3. Existing agent read access to catalogue stays as-is until role policy review; no new sensitive developer contact/legal fields are added to agent UI by registry alone.
4. Registry is server-owned and drives safe client capability metadata; authorization remains separate.
5. First code slice is immutable registry + consistency tests, with no route behavior changes.

No implementation, tests, GitHub Actions, migrations, runtime validation or deployment were performed for this proposal.

## Current-main contact object capability status — 2026-12-24 (G134)

The shared CRM adapter, generic contact query, contact-leads widget and generic record route described in this registry remain target/design specifications, not current first-slice capability. Current main composes only the narrow `contact-scope-repository.mjs` for Event Core-only agent detail through an assigned lead; the route is not exposed by Local Admin BFF/UI. No generic `/api/crm/records`, contact list/search or contact-leads route is mounted.

The dormant generic record and lead-relations repositories must not be treated as approved implementation. Their manager branches can project contact PII and, for lead relations, interaction notes/task descriptions; this conflicts with the current manager lead/contact separation. Before activating this registry path, require explicit owner policy, named action mapping, role/field projections, direct/list/related query scope parity and negative acceptance. This addendum changes implementation status only; it does not approve manager contact access or a generic contacts workspace.

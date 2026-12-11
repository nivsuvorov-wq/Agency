# KEY OS — unified object, view, permission and real-estate catalogue architecture

**Status:** architecture proposal v0.1 — not approved for implementation  
**Snapshot:** branch `feature/key-os-phase2-won-milestone-ui`, HEAD before this document `2cdf1b947e159869d4d11d24713fcd76f2fd7d30`  
**Scope:** one own real-estate agency; Twenty is the CRM architecture/UX donor; Topnlab is an evidence-bounded domain reference.  
**Method:** static source review and architecture synthesis. No runtime, browser, database or test execution.

## 1. Decisions this proposal makes

1. KEY OS will have **one object capability registry and one shared view-definition contract**, not one universal generic object repository.
2. Each business object keeps its canonical domain repository, SQL scope and command invariants.
3. Leads keep their specialized lifecycle and assignment rules. Properties keep availability/booking invariants. Deals keep append-only lifecycle semantics.
4. Saved views and list controls should converge incrementally. Existing saved-view definitions remain backward compatible; no destructive migration or mass rewrite.
5. Authorization is three-dimensional: role capability × record scope × action/field policy. The UI registry is never the security boundary.
6. Catalogue list/query improvements are high priority; generic property CRUD/page-builder expansion is not.
7. No new code is authorized by this proposal. Role decisions marked OPEN require owner approval before changing runtime behavior.

## 2. Current source reality

### 2.1 Object families and their existing paths

| Object | Canonical path | Current view/list path | Record page / widgets | Key constraints |
|---|---|---|---|---|
| Leads | Dedicated lead repositories and commands | Dedicated saved-view/query path | Lead widget layouts | Single current responsible agent; manager reassignment is explicit and audited; agent scope is assigned leads only. |
| Contacts | `crm-record-scope-repository.mjs` | Generic record query + saved views | Widget registry/layouts | Agent reads contact only through at least one assigned lead; do not inherit another agent's lead/history access. |
| Tasks | Task repository + generic record scope | Generic record query + saved views; task Kanban/calendar | Widget registry/layouts | Visibility uses lead-owner OR task-assignee with linked-lead scope; status mutation is narrower than read. |
| Interactions | Interaction repository + generic record scope | Generic record query, no saved-view object config | Widget registry/layouts | Timeline/activity semantics; no provider-synchronized call ledger established. |
| Deals | Deal scope/command/lifecycle repositories | Generic record query + saved views | Lifecycle and relationship widgets | Lifecycle append-only; contract signed is commercial won milestone; legal processing remains with developer. |
| Developers | Real-estate catalogue repository | Dedicated catalogue list | No generic page widgets | Manager writes; agents can list/read in current repository. |
| Projects | Real-estate catalogue repository | Dedicated catalogue list | No generic page widgets | Parent developer must be active on create/update. |
| Properties | Real-estate catalogue repository | Dedicated catalogue list | No generic page widgets | Parent project must be available; booking/availability must remain transactional. |

Current catalogue fields observed in source:
- Developer: name, legal name, website, phone, email, description, status.
- Project: developer, name, city, address, description, website, status.
- Property: project, building, section, unit number, rooms, area, floor, total floors, price, currency, finishing, layout URL, status, description.
- Property status values: available, reserved, sold, off_market. Do not equate these with channel publication status.

### 2.2 Confirmed capability gaps

- Generic record query supports contacts/tasks/interactions/deals; leads use a separate path; catalogue entities use another path.
- Saved-view repository supports leads, contacts, tasks and deals. Interactions have generic reads and widgets but are not a saved-view object.
- Record-page widget registry supports contacts/leads/tasks/interactions/deals, not developers/projects/properties.
- Global search covers all eight families, but global search is not full object CRUD or view parity.
- Catalogue query currently has text query, project filter, status filter, limit/offset and fixed ordering; no rich field filter tree, multi-sort, user-defined columns, grouping or saved views.
- Catalogue list/read accepts active agent or manager; create/update is manager-only. This is the current code behavior, not a fully approved agency permission matrix.

## 3. Target architecture

### 3.1 Shared capability registry

Define a server-owned, versioned registry describing what each object supports. It is descriptive configuration for routes/UI and query validation; it does not itself grant access.

Proposed conceptual entry:

```js
{
  objectKey: "properties",
  domain: "real_estate",
  queryAdapter: "propertyCatalog",
  capabilities: {
    list: true,
    detail: true,
    create: true,
    update: true,
    savedViews: true,
    filters: ["projectId", "rooms", "areaSqm", "floor", "price", "status"],
    sorts: ["price", "rooms", "areaSqm", "floor", "updatedAt"],
    groups: ["projectId", "rooms", "status"],
    columns: ["project", "unitNumber", "rooms", "areaSqm", "floor", "price", "status"],
    pageWidgets: ["property_summary", "project_context", "availability_history"]
  }
}
```

This is illustrative, not an actual runtime object. Registry must separate:
- product capability (is a feature supported?);
- role capability (may this principal use it?);
- query schema (which fields/operators are allowed?);
- data scope (which rows are visible?).

Never expose arbitrary SQL identifiers, table names, policy expressions or field-level private data through client-supplied registry values.

### 3.2 Shared view-definition contract v1

The canonical in-memory definition is a stable DTO used by the query layer. Its exact compatibility and persistence rollout is specified in `KEY_OS_SAVED_VIEW_COMPATIBILITY_AND_CANONICAL_DTO_DESIGN_2026-12-12.md`. Each adapter validates its own allowed fields/operators and compiles the DTO to parameterized SQL.

```json
{
  "schemaVersion": 1,
  "objectKey": "properties",
  "presentation": {"type": "table"},
  "columns": {"visible": ["name", "status", "updatedAt"], "pinned": ["name"]},
  "query": {
    "filter": {"operator": "and", "filters": [], "groups": []},
    "sort": [{"field": "updatedAt", "direction": "desc"}],
    "groupBy": "none"
  },
  "domainState": {},
  "calendar": null
}
```

Contract rules:
- Existing lead view format and generic CRM format must be normalized by adapters; do not rewrite stored JSON until compatibility tests and migration plan exist.
- `filters` (legacy flat filters) and `filterGroups` (nested tree) are mutually exclusive as in the current repository.
- Columns, pinned columns, sorts, groups and filter fields are allowlisted per object.
- A view type is object-specific. Calendar is only exposed when the object has a meaningful date field and a safe calendar read adapter.
- Default sort must be deterministic with a stable ID tie-breaker.
- Pagination/count/group counts must use the exact same server-side scope and filter predicate.
- Saved-view ownership and sharing (personal/team) do not change record visibility. A shared view never shares access to records the recipient cannot read.
- Server scope is applied before user filters; filters cannot widen scope.
- Unknown schema versions are rejected or read-only migrated through a deliberate adapter, never silently interpreted.

### 3.3 Typed query adapters

One adapter per domain object (or tightly related group) supplies:
- allowed fields and operators;
- trusted SQL expressions and joins;
- record-scope predicate;
- supported view modes;
- safe related-field expansion;
- deterministic sorting;
- pagination and counts;
- optional group aggregation.

Keep repositories explicit. The common query service can orchestrate validation and normalization, but adapters own SQL and domain rules.

Proposed first adapters:
- `leadWorkspace`: preserve existing specialized repository and saved-view behavior.
- `crmRecord`: contacts/tasks/interactions/deals, split object configs within shared engine.
- `realEstateCatalog`: developers/projects/properties, separate SQL adapter using catalogue schema and availability rules.

No generic EAV conversion and no arbitrary dynamic joins.

## 4. Role × object × action × record-scope matrix

Legend:
- **Current** = supported by inspected source or prior approved implementation record; still requires runtime acceptance.
- **Proposed** = target policy recommendation, not yet approved.
- **Deny** = deny by default until explicit owner decision.
- **Open** = business rule is unresolved.

| Object/action | Agent | Manager | Admin | Operations |
|---|---|---|---|---|
| Leads: list/read | Current: assigned leads only | Current: agency-wide including unassigned | Deny | Deny |
| Leads: create intake | Current route/policy must be checked per source; do not infer from read | Proposed: manager intake/triage | Deny | Open, minimum fields only |
| Leads: assign/reassign | Deny | Current: manager-only explicit command, reason, audit, concurrency | Deny | Deny |
| Leads: update qualification/stage | Proposed: own assigned lead, allowed transition only | Open: correction/override permission must be explicit | Deny | Deny |
| Contacts: list/read | Current: only if linked to at least one assigned lead | Deny by default; agency-wide lead read does not grant contact access | Deny | Deny |
| Contacts: create/update/merge/export | Open; no blanket access | Open; separate capability | Deny | Deny |
| Tasks: list/read | Current: task assignee OR linked lead owner under scoped join | Current source supports manager scope; verify action-by-action | Deny | Deny |
| Tasks: create/update/status | Proposed: accessible lead and task-specific command rules | Proposed: manager operational exceptions only, separately authorized | Deny | Open |
| Interactions: list/read | Current: only scoped linked records | Open; manager lead read does not automatically grant private interaction history | Deny | Deny |
| Interactions: create | Proposed: accessible lead/contact, allowed channel and fields | Open | Deny | Deny |
| Deals: list/read | Current: scoped linked lead/contact/booking rules | Current manager scope must be confirmed for each route | Deny | Deny |
| Deals: commercial lifecycle | Proposed: assigned lead/deal and explicit transitions | Proposed: manager confirmation/override only where named | Deny | Deny |
| Developers/projects/properties: list/read | Current: active agent or manager | Current: yes | Deny by default | Deny |
| Catalogue: create/update | Current: manager-only | Current: yes | Deny | Deny |
| Property reservation/booking | Proposed: eligible agent may initiate only through booking command with availability lock | Proposed: manager exception/correction, audited | Deny | Deny |
| Attachments: read/upload/delete/review | Per-parent scope and attachment action policy; no blanket object inheritance | Per-parent scope; manager review queue is separately permissioned | Deny | Deny |
| Analytics | Proposed: own metrics for agent; manager agency-wide | Current source-specific read models; verify PII exclusion | Aggregate only if approved | Minimum operational metrics |
| Export | Deny | Deny by default | Separate explicit audited permission | Deny |
| Users/roles/settings | Deny | Deny | Separate admin capability; client data not implied | Deny |

### 4.1 Rules that are non-negotiable

- Resolve principal, role and active status from trusted server-side identity.
- Enforce record scope in SQL/repository for direct ID, list, search, counts, analytics, export and background work.
- Related-record access checks both endpoints; a relation never grants inherited access to another person's lead, tasks or notes.
- Mutation permission is not implied by read permission.
- Sensitive fields need explicit field policy; hiding a UI control is not security.
- Deny by default for admin and operations until their responsibilities are defined.
- Do not introduce teams/branches or manager hierarchy without an actual agency structure and owner decision.
- All ownership, assignment, booking, lifecycle and sensitive access changes remain auditable and concurrency-safe.

## 5. Real-estate catalogue — target list and detail architecture

### 5.1 Why catalogue is the next high-value domain surface

The property catalogue is operationally central to matching, showing, booking and deal conversion. Today it is a basic separate catalogue list with a small set of filters. It should gain useful CRM-style views without being converted into a generic CRM object.

### 5.2 Proposed catalogue views

**Properties — first priority**
- Table columns: project, building, section, unit, rooms, area, floor, total floors, price, currency, finishing, availability status, updated date.
- Filters: project, developer (via project), city, rooms, area range, floor range, price range, finishing, availability status.
- Sorts: price, area, rooms, floor, updated date; deterministic ID tie-breaker.
- Groups: project, rooms, availability status. Avoid excessive grouping options.
- Saved views: personal/team views with the same sharing semantics as CRM, subject to record scope.
- Detail page: property summary, project/developer context, price/status history, booking/availability events, linked deals and related buyer matches where permissions allow.

**Projects — second priority**
- Columns: name, developer, city, address, status, number of units (derived), updated date.
- Filters: developer, city, status.
- Sorts: name, city, status, updated date.
- Groups: developer, city, status.
- Detail: project summary, developer, property inventory and aggregate availability.

**Developers — third priority**
- Columns: name, legal name, status, website, phone, email, project count.
- Filters: status, city via projects (only if useful and efficiently scoped).
- Sorts: name, status, project count.
- Detail: company profile, projects and operational contacts.
- Access to legal details/contact data should be role-aware; do not expose sensitive fields merely because the object is readable.

### 5.3 Domain semantics that must remain separate

- Property availability status: `available | reserved | sold | off_market`.
- Channel publication status: future separate projection per channel, not a property status.
- Booking is a transactional domain command that locks/validates current availability; it must not be a generic row update.
- Matching suggestions are not bookings and must not mutate inventory.
- Project/developer status changes must not silently overwrite property status.
- History and audit remain append-only where already established.

### 5.4 Publication-channel domain — defer schema pending scope

If the agency decides to publish listings, model it separately:
- one canonical property;
- zero or more channel listing projections;
- provider/channel key and external listing ID;
- publication state, last successful sync, last error, retry state;
- field ownership/source-of-truth rules;
- media rights and publication consent;
- reconciliation and duplicate detection.

Do not implement MLS/Avito/provider sync until channel and operational workflow are selected. Do not use availability status as publication state.

## 6. Implementation sequence (design-first)

### Stage 0 — owner decisions (no code)
1. Confirm agent read scope for developer/project/property data and whether any developer contacts are restricted.
2. Confirm whether managers may read contacts and interactions across the agency.
3. Confirm whether agents can create contacts/interactions/tasks and which fields they can edit.
4. Confirm booking rights and manager override/cancellation rules.
5. Confirm whether interactions need saved views or are sufficiently served by timelines and activity queues.
6. Confirm if property publication is part of first-release operations; if yes, choose channels.
7. Define any operations/admin role use cases; otherwise keep denied.

### Stage 1 — shared contract, backward compatible
- Write DTO schema and per-object adapter configs.
- Map existing lead and generic saved-view shapes into canonical in-memory form.
- Preserve storage shape and old clients; no DB migration until read/write compatibility plan is approved.
- Add contract/source tests when implementation is authorized (not now).

### Stage 2 — catalogue view foundation
- Implement property list query adapter first, read-only.
- Add safe filters/sorts/columns/grouping and saved views using shared contract.
- Extend projects and developers only after property flow acceptance.
- Build property/project detail widgets with explicit role allowlists.
- Keep create/update/booking commands separate and unchanged.

### Stage 3 — object convergence
- Decide interaction saved views based on real manager/agent queues.
- Converge contacts/tasks/deals/leads to shared view UI incrementally.
- Do not rewrite domain repositories to achieve visual uniformity.

### Stage 4 — authorization and acceptance
- Close the approved role/action/field/record-scope matrix.
- Test direct ID vs list vs search vs counts vs analytics vs attachments for each role.
- Test related-record access, assignment race, property booking race, saved-view sharing, query injection and pagination consistency.
- Browser acceptance and PostgreSQL migration validation only after architecture and implementation slices stabilize.

## 7. Explicit non-goals

- Multi-tenancy, billing, app marketplace or external-agency workspaces.
- Copying Twenty Enterprise-only RLS/related-record path engine.
- Universal EAV object model or arbitrary schema builder.
- Generic page builder for every table.
- Generic workflow runtime expansion before concrete automation use cases.
- MLS/partner inventory or channel publication without selected source/provider.
- Parallel legal-document review or contract-preparation system. Developer legal team handles legal processing; KEY OS tracks operational handoff and commercial status.

## 8. Open decisions and owner review

The following must be decided before the corresponding permission or feature is implemented:
- **P0:** agent read access to developer/project/property records — current code allows it, but formal scope must be confirmed.
- **P0:** manager access to contacts and interactions — keep denied by default until explicitly approved.
- **P0:** agent create/update rights for contacts, interactions and tasks — action-specific, not inferred from record visibility.
- **P0:** booking authority, expiry, cancellation and manager correction.
- **P1:** interaction saved views vs timeline-first treatment.
- **P1:** property saved-view sharing and whether all agents can save personal/team views.
- **P1:** first-release publication channels and media rights.
- **P2:** admin and operations roles, if any real job function needs them.

Until decisions are made, preserve existing runtime behavior and do not silently widen access.

## 9. Verification boundary

This is a target architecture proposal based on source inspection. It does not assert that all current paths are mounted in production or that authorization is correct under live data. No tests, GitHub Actions, browser, PostgreSQL, migrations or deployment were run. The proposal does not authorize implementation until the owner decisions above are resolved.

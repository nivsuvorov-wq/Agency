# KEY OS — property catalogue donor transfer audit (Twenty + Topnlab)

**Date:** 2026-12-11  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Scope:** current KEY OS property catalogue vs Twenty list/view patterns and Topnlab real-estate operating concepts. Static source review only.

## 1. Decision

The next justified donor transfer is **a stronger property-inventory workspace built on the existing canonical catalogue**, not a new real-estate data model and not an MLS subsystem.

- Twenty is the donor for reusable list UX: typed query contracts, server-owned filters/sorts, saved views, column configuration, grouping, pagination and record navigation.
- Topnlab is the domain donor for the distinctions around owned realty, buyer orders, advertising/publication, imported feeds, call records and service requests.
- KEY OS keeps `key_properties` as canonical owned inventory, linked to `key_projects` and `key_developers`; booking continues to consume this same inventory.
- Do not turn property rows into generic EAV records, do not create a second catalogue, and do not treat MLS/parser projections as owned property data.

This is a scoped extension of the current catalogue. It does not authorize Avito publication, partner inventory, parser imports or telephony.

## 2. Donor evidence

### Twenty

The audited Twenty snapshot already supplies mature table/view patterns: table, Kanban and calendar views; nested AND/OR filters; multi-field sorting; grouping; saved views; configurable columns; record navigation and page layouts. The current KEY OS generic CRM list/view layer has independently adapted many of these mechanisms for contacts, tasks and deals. The property catalogue is not connected to that layer.

Twenty's custom-object and relation architecture is useful as a behavior reference, but KEY OS should keep its typed relational catalogue and dedicated booking invariants. Reuse shared UI/query patterns only where the contracts fit.

### Topnlab

The public Topnlab product materials describe distinct realtor, MLS, new-build catalogue, analytics, call-center, business-process, document and import/export blocks. The public user manual also describes company structure, calendar, notifications, calls/SMS, import/export and report configuration. The API research documents separate entity families for realty, buyer/tenant order and service request; it also distinguishes lifecycle stage from coarse deal/business state.

Evidence boundary: the Topnlab proprietary source and a live vendor account were not available. The API analysis is based on copied documentation extracts and third-party integration code; the public manual/product pages are evidence of user-facing capabilities, not proof of internal implementation or current live API guarantees.

For KEY OS:
- Topnlab's owned realty concept maps to the existing property catalogue.
- Buyer/tenant order maps to existing lead + contact + buyer-requirement, not a second order aggregate.
- Publication channel state is separate from property availability.
- MLS/partner inventory/parser data must remain separate from owned inventory.
- Provider calls are not equivalent to manually entered interactions.
- Service requests, hierarchy, generic BPM, templates and report builders remain conditional or deferred.

## 3. Current KEY OS source baseline

### 3.1 Canonical data and repository

`real-estate-catalog-repository.mjs` defines typed adapters for:
- developers: name, legal name, contacts, website, description, status;
- projects: developer, name, city, address, description, status;
- properties: project, building, section, unit number, rooms, area, floor, total floors, price, currency, finishing, layout URL, status and description.

Property statuses remain `available | reserved | sold | off_market`. The repository records property history for creation and material updates, and writes audit events transactionally with catalogue changes.

Read access is limited to active `agent` and `manager` principals. Create/update is manager-only. This role boundary must be preserved unless the agency permission matrix explicitly changes.

### 3.2 Current list query

The repository currently supports:
- bounded `limit` and `offset`;
- text query;
- project ID;
- exact status;
- fixed server-selected ordering.

The text search is intentionally narrow:
- developers: name;
- projects: name or city;
- properties: unit number, building or section.

It does not yet support range filters (price/area/floor/rooms), configurable sorts, grouping, counts, saved views, selected columns or reusable property-specific filters.

### 3.3 UI and HTTP surface

Local Admin's catalogue workspace:
- loads at most 100 records in one request;
- exposes text search and status filtering;
- uses dedicated developer/project/property tabs and detail forms;
- navigates to selected catalogue records and restores browser history;
- uses the same canonical catalogue for deal booking and buyer matching.

The Event Core HTTP route accepts `limit`, `offset`, `q`, `projectId` and `status`. The Local Admin BFF proxy allowlist currently permits only `q`, `limit` and `status` for catalogue reads. The current UI does not send `projectId`, so this is not a presently exercised UI failure, but it is a route-contract mismatch to reconcile before exposing project filtering through the UI.

The catalogue is not in the generic CRM saved-view/query adapter or record-page widget registry. This is intentional domain separation, not a reason to genericize its schema.

## 4. Source defect found and repaired

During the donor comparison, the current branch's `real-estate-catalog-repository.mjs` was found in a malformed state:
- the list query ended after the SQL `LIMIT` token;
- the result return and pagination query tail were detached;
- duplicated `create`/`update` method blocks followed the function body.

The repository was reconstructed into one valid method set, with the pagination parameters bound to the SQL query:
- `LIMIT $n OFFSET $n`;
- both values remain bound parameters;
- optional filters continue to determine the correct placeholder positions;
- exactly one `create` and one `update` method remain.

Added `tests/real-estate-catalog-repository.test.mjs` with focused assertions for pagination placeholder positions and parameter arrays, both with and without optional filters.

This is a source repair, not a runtime verification. The new tests have **not** been run.

## 5. What to transfer next

### P0 — stabilize the existing property list contract

1. Reconcile BFF and Event Core query allowlists, including `projectId`.
2. Return an explicit total count and a stable pagination contract; do not silently cap the catalogue at the first 100 rows.
3. Add validated server-owned property filters for the actual inventory fields:
   - project;
   - availability;
   - price range;
   - area range;
   - rooms;
   - floor / floors total;
   - building / section;
   - finishing only if the canonical field is consistently populated.
4. Add allowlisted sort keys and deterministic tie-break ordering. Never accept client SQL identifiers.
5. Keep manager/agent record scope and field exposure explicit. A visible filter is not authorization.

### P1 — add saved inventory views

After the query contract is stable:
1. Reuse the existing saved-view storage and canonical DTO/adapters where safe.
2. Add a dedicated `properties` saved-view adapter rather than placing properties in generic CRM record SQL.
3. Support personal views first; shared manager views only if the agency needs them.
4. Define safe columns, filters, sorts, grouping and defaults for property inventory.
5. Preserve property availability and booking constraints; a saved view must never widen access or create a booking.

### P1 — improve inventory detail and buyer matching UX

- Typed property detail sections for project/building/unit/price/availability/layout.
- Related developer and project navigation.
- Clear availability and history presentation.
- Matching and shortlist context should link back to the same canonical property record.
- Avoid duplicate property data inside leads or deals; store references and relevant transaction snapshots only where business evidence requires them.

### Deferred — not part of this transfer

- Avito or other publication adapters;
- external partner inventory and MLS;
- parser/comparable feeds;
- PBX/call recording synchronization;
- service-request aggregate;
- generic Topnlab-style BPM constructor;
- document template/numbering engine;
- configurable report builder.

These require named providers, product scope, source-of-truth rules, privacy/retention decisions and explicit owner approval.

## 6. Acceptance contract for the next implementation slice

When the test runner and PostgreSQL gate are available, verify:

1. Agent and manager can read only the catalogue records permitted by the approved agency policy.
2. Only managers can create/update catalogue entries.
3. Every supported filter is validated and parameterized.
4. Price/area/floor/rooms range boundaries and null behavior are deterministic.
5. Sorting uses an allowlist and stable tie-breaker.
6. Count and pagination refer to the same filtered/scoped result set.
7. Project filtering works through Event Core, BFF and Local Admin.
8. Saved property views round-trip without changing legacy lead/contact/task/deal definitions.
9. Booking and buyer matching still reference the canonical property ID.
10. A property cannot be booked twice due to stale availability or concurrent booking attempts.
11. Property history and audit are written consistently for create/update.
12. Browser back/forward restores catalogue kind, filters, page and selected record.

No migration is required merely to add server-side filters, sorting, count or saved-view adapters if the current property columns suffice. Add schema only when a specific missing domain fact is proven necessary.

## 7. Execution record

- Read current real-estate catalogue repository, Event Core catalogue routes, Local Admin catalogue workspace, BFF allowlist, current object-by-object audit and Topnlab domain/API audit.
- Repaired malformed catalogue list SQL construction and removed duplicate method blocks from the current branch source.
- Added focused repository pagination tests.
- No tests, GitHub Actions, PostgreSQL, browser, migration or deployment were run.
- No PR opened.


## 8. Catalogue pagination implementation progress (2026-12-11)

Implemented on the current feature branch:
- Event Core repository has a filtered count operation alongside its existing parameterized list query.
- Event Core catalogue GET returns the total count for the exact query/project/status filter set together with the requested page.
- Local Admin BFF allowlist admits `offset` and `projectId` while retaining the existing explicit query allowlist.
- The main Local Admin catalogue browser uses 50-row pages, total/page navigation and a project filter for properties.
- Focused tests were added for repository count parameterization, Event Core page response and BFF query forwarding. They have not been run.

Remaining acceptance work: buyer matching, deal booking and calendar property selectors still use bounded initial catalogue requests; catalogue page/project filter state is not yet fully restored through browser history. The current implementation is therefore a partial closure of the P0 list contract, not full inventory pagination across every buyer-journey picker. No Actions, test runner, PostgreSQL, browser, migration or deployment was run.
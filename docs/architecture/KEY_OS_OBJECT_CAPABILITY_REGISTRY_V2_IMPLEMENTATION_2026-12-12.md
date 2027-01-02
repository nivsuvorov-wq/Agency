# KEY OS — Object Capability Registry v2 Implementation

Date: 2026-12-12  
Status: source-only implementation, not authoritative  
Branch: `feature/key-os-phase2-won-milestone-ui`

## Summary

Added a parallel, versioned registry module that separates three contracts:
1. native query capabilities;
2. saved-view capabilities;
3. record-page widget capabilities.

The original v1 module remains unchanged and is not silently reinterpreted. No existing consumer imports v2 yet.

## Files

- `apps/event-core/server/src/object-capability-registry-v2.mjs`
- `apps/event-core/server/tests/object-capability-registry-v2.test.mjs`

The v2 module derives CRM and lead metadata from existing adapter exports:
- `CRM_RECORD_QUERY_FIELDS`;
- `LEAD_QUERY_CAPABILITIES`;
- `OBJECT_VIEW_CONFIG`;
- `LEAD_SAVED_VIEW_CAPABILITIES`;
- `SAVED_OBJECTS`;
- `RECORD_PAGE_WIDGET_OBJECTS`.

It uses deep-frozen declarations and exposes lookup/list/structural-validation helpers. It does not contain role grants, record scope, or authorization decisions.

## Contract mapping

### Leads

The specialized lead query contract and saved-view contract are separate. Query filters/sorts/grouping are derived from SQL expression maps. Saved-view columns, filters, sorts, grouping and presentation modes are derived from the saved-view validator metadata. Custom fields are represented as extensions, not silently mixed into native field arrays.

### Contacts, tasks and deals

Each object has:
- query columns/filter/sort/group fields derived from the generic query compiler's native field map;
- saved-view columns/filter/sort/group fields and presentation modes derived from its saved-view config;
- explicit custom-field and related-field extension support;
- explicit flat/nested filter modes where the underlying query and saved-view adapters support them.

Generic query grouping is supported for native fields as well as approved custom/related fields. Saved-view grouping is validated against that object's saved-view columns plus approved custom/related keys. These are similar but not interchangeable contracts.

### Interactions

Generic query support remains current. Saved views remain explicitly unsupported with a null adapter. Record-page widgets are independently current. This prevents query support from accidentally enabling saved views.

### Real-estate catalogue

Developers, projects and properties retain a separate partial catalogue query contract with the currently exposed columns and basic filters. Sorting/grouping arrays remain empty. No CRM saved-view or record-page adapter is assigned. Property saved views and record pages remain planned, not current. No booking or availability commands are declared.

## Important boundaries

- `query.status = partial` for catalogue means a basic list/query surface exists, not a fully featured typed CRM query adapter.
- Query metadata does not grant authorization or expand record scope.
- Saved-view support does not imply a corresponding generic query feature, and vice versa.
- Widget coverage does not imply query or saved-view support.
- The v2 registry is not wired into HTTP, Local Admin, repositories, routes, or permissions.
- v1 remains in place for compatibility and comparison until v2 has passed validation and an explicit migration plan is accepted.

## Tests

Added source-contract tests for:
- exact object coverage and structural validity;
- query-vs-saved-view separation;
- adapter-derived field parity;
- interaction query support with saved views denied;
- independent widget support;
- catalogue partial-query boundaries;
- absence of authorization data.

Tests are authored only and have not been executed. No runtime, browser, database, migration, deployment, or GitHub Actions operation was performed.

## Next gate

Before wiring any consumer:
1. Run the new and existing registry tests when test execution is authorized.
2. Fix source parity failures.
3. Add direct negative tests for nested filter operators and custom/related field extensions.
4. Review whether catalogue's partial query descriptor should be modeled as a separate `catalogueList` contract rather than a generic `query` contract.
5. Only then derive read-only capability metadata for one UI consumer.


## Follow-up hardening — nested filters and field extensions

A second static review compared v2 extension declarations against `crm-filter-group.mjs`, `crm-filter-group-sql.mjs`, the generic query compiler and both saved-view validators.

Corrections:
- Recursive filter logical/filter operators are now exported from `crm-filter-group.mjs` and consumed by v2 rather than independently retyped.
- Generic CRM query declares flat operators separately from recursive filter-group operators.
- Related-field filtering is marked `nested_only`: flat query filters accept native and custom fields, while recursive filters accept relation fields through the relation-aware compiler.
- Custom and related columns are represented as extension capabilities, distinct from native field arrays.
- Generic saved views describe nested filter support and relation-field boundaries separately from flat filters.
- Lead query and lead saved views remain flat-filter-only; related fields are supported for saved-view sorting but not lead columns, filters or grouping.
- Catalogue query remains partial and does not inherit custom-field or relation extensions.

Contract tests now assert these boundaries and compare recursive operators/limits with the source helper exports. These tests are authored only and have not been executed.


## Adapter ownership and registry composition

The follow-up audit found that v2 had copied adapter field lists and independently repeated query/saved-view limits. This was an avoidable second source of truth.

The contract declarations now live beside their owning adapters and are consumed by their validators:
- `crm-record-scope-repository.mjs` exports `CRM_RECORD_QUERY_CAPABILITIES` and `CRM_RECORD_QUERY_LIMITS`. Native field maps, filter operators/modes, nested-filter semantics, custom/related-field extensions and limits are exported from the query adapter; validator limits use the same constants.
- `crm-saved-view-repository.mjs` exports `OBJECT_SAVED_VIEW_CAPABILITIES` and `CRM_SAVED_VIEW_LIMITS`. Object fields/views, nested groups, extension support and limits are derived from the same configuration used by saved-view validation. Lead saved views have their own narrower declaration.
- `lead-scope-repository.mjs` exports `LEAD_QUERY_CAPABILITIES` and `LEAD_QUERY_LIMITS`; the lead query validator consumes those limits.
- Record-page object availability continues to derive from `RECORD_PAGE_WIDGET_OBJECTS`.

The registry now composes these adapter declarations. Its remaining authored data is domain-level status and adapter composition, which adapters do not own. It also checks that the declared query/saved-view/record-page adapter IDs agree with the corresponding contract adapter IDs.

Two corrections were made during reconciliation:
- Lead saved views do **not** support relation-field sorting; the earlier v2 declaration overstated this capability. Related-field columns, filters, sorting and grouping are all unsupported for lead saved views.
- Interactions use the read-only `crmRecordRead` adapter identity, not the general `crmRecord` identity.

### Catalogue boundary

The real-estate catalogue currently has a dedicated list API, not the generic CRM query contract. Its exact list fields and parameters have not yet been exported by the catalogue adapter. V2 therefore marks catalogue query metadata as `not_declared_by_adapter` and does not invent columns, filters, sort or grouping capabilities. The catalogue remains partial and must not be used to drive a generic query UI until its adapter publishes an authoritative list contract.

### Integration gate

V2 is now a composition layer for declared adapter capabilities, not a second hand-maintained copy of CRM query and saved-view configuration. The registry remains unwired. Contract tests have been extended to compare registry projections against adapter exports and to reject adapter mismatches. Tests remain authored but unexecuted.


### Command inventory boundary

The command names previously authored directly in v2 were not a reliable unified contract: task/contact edits, lead assignment/details, interaction append, deal creation and deal lifecycle transitions are implemented through different repositories and routes. A manually curated array would conceal that fragmentation and risk claiming operations that are not exposed through the same adapter.

V2 no longer publishes those operation names. It records the command capability as partial with `metadataStatus: not_declared_by_adapter`, mirrors only the adapter identity, and leaves `operations: null`. A future command inventory must be exported by the owning command adapters and reconciled with the actual HTTP routes before it is surfaced to clients.

The `list/detail/create/update/search` status fields remain registry-owned domain declarations for now; they are not represented as adapter-derived metadata. The registry validator now also checks query, saved-view, record-page and command adapter identity/membership consistency.


## First consumer — safe client metadata projection

Added `object-capability-client-metadata-v2.mjs` as a pure projection over the server-owned registry. It exposes object/domain identity and UI capability metadata while omitting internal adapter IDs and all roles, permissions and record-scope details. It also omits command operation names and preserves the catalogue's undeclared metadata state.

The projection returns defensive copies, so a client cannot mutate the server registry through a returned object. Its contract tests cover omitted internal keys, undeclared catalogue/command boundaries, unknown objects and copy isolation.

This is not an HTTP endpoint and is not wired into Local Admin or any client yet. It is the safe serialization boundary to use when the first authenticated metadata endpoint is designed. The projection is UI guidance only; server-side action authorization and record scope remain authoritative.

## Current-main adapter metadata repair — 2027-01-01

A current-main source-integrity audit found that the adapter metadata exports described above were absent from the checked-in query, saved-view, filter-group and record-page widget modules, while the v2 registry and parity tests still imported them. This caused module-load failures before the registry contract tests could execute.

PR #575 restores the adapter-owned exports and keeps runtime validation tied to the same exported declarations:
- generic CRM query fields, query capabilities and limits derive from the native query field map; query validation consumes the exported limits;
- flat/nested filter operator arrays are exported from the filter-group validator and used to construct its internal validation Sets;
- lead/generic saved-view capabilities, presentation modes, limits and saved-object membership derive from the saved-view validator; the runtime retains a private Set for membership checks;
- record-page object coverage is exported from the widget registry's existing allowlist.

This is a source-parity repair only. The v2 registry remains descriptive and unwired; no HTTP/UI integration, permission change, row-scope change, database change or migration is included. The exact-head CI result for PR #575 must be recorded before this repair is considered validated.

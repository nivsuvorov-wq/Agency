# KEY OS — Query vs Saved-View Capability Contracts

Date: 2026-12-12  
Status: architecture decision / source audit  
Scope: object capability registry v1; no runtime behavior change

## Executive decision

The registry must not expose one ambiguous `capabilities.fields` object as the universal description of an object's fields. Query capabilities and saved-view capabilities are separate contracts and must be represented separately before the registry drives HTTP metadata or UI behavior.

This is not a request to merge the query adapters, saved-view repository, lead workspace, or catalogue into one generic subsystem. Each typed adapter remains responsible for its own validation and authorization.

## Evidence from current source

### Generic CRM query

`crm-record-scope-repository.mjs` defines `FIELD_COLUMNS` for contacts, tasks, deals and interactions. It exports `CRM_RECORD_QUERY_FIELDS` directly from that map. The query compiler has its own supported filter operators (`eq`, `contains`, `empty`, `not_empty`) and supports typed sorting/filtering/grouping/query behavior through its repository contract.

The generic query object set is contacts, tasks, interactions and deals. This does not imply saved-view support for all four.

### Saved views

`crm-saved-view-repository.mjs` defines:
- lead-specific saved-view capabilities (`LEAD_SAVED_VIEW_CAPABILITIES`);
- generic `OBJECT_VIEW_CONFIG` for contacts, tasks and deals;
- `SAVED_OBJECTS` as leads, contacts, tasks and deals.

Interactions are deliberately excluded. The generic saved-view validator also supports custom fields, related fields and nested filter groups under its own validation rules. Those are not equivalent to the native query field map.

### Lead workspace query

`lead-scope-repository.mjs` exports `LEAD_QUERY_CAPABILITIES`, derived from SQL expression maps for filters, sorts and groupBy. Its query columns are not exported through the same metadata object as the saved-view column list. Lead queue status and the legacy saved-view sort token also have special semantics.

### Widgets

`record-page-widget-registry.mjs` exports widget object coverage. Widget availability is a separate record-page contract; it does not imply query or saved-view support, and role-specific widget policy remains in that module.

### Real-estate catalogue

The catalogue currently has its own list/create/update contract and basic query parameters. It has no advanced query adapter, saved views, or generic record-page widgets. It must not be assigned CRM query or saved-view capabilities by analogy.

## Confirmed mismatch in registry v1

The v1 registry places field arrays under one `capabilities.fields` object:
- for contacts/tasks/deals, the arrays are largely sourced from saved-view configuration and also compared with native query columns;
- for interactions, arrays describe generic query fields even though saved views are unsupported;
- for leads, columns come from saved-view metadata while filters/sorts/groupBy are cross-checked against the specialized query metadata.

These declarations may be accurate as individual facts, but their shared location makes the meaning ambiguous. A future consumer cannot safely infer whether a field is valid for a query, a saved view, a widget, or a displayed record.

## Required registry shape before consumer wiring

Use separate typed namespaces. Illustrative contract only:

```js
capabilities: {
  query: {
    status: 'current',
    fields: {
      columns: [],
      filters: [],
      sorts: [],
      groupBy: []
    },
    operators: []
  },
  savedViews: {
    status: 'current | unsupported | planned',
    views: [],
    fields: {
      columns: [],
      filters: [],
      sorts: [],
      groupBy: []
    },
    filterModes: []
  },
  recordPage: {
    status: 'current | unsupported | planned'
  }
}
```

The exact fields must be populated from the relevant adapter exports, not copied from another capability family. Omit unsupported dimensions rather than filling them with a plausible-looking superset.

Specific mapping:
- leads: specialized query metadata and lead saved-view metadata remain distinct;
- contacts/tasks/deals: generic query metadata and generic saved-view metadata remain distinct even where keys currently overlap;
- interactions: query metadata may be current while savedViews remains unsupported;
- developers/projects/properties: catalogue list metadata remains separate; advanced query and saved views remain planned/unsupported until implemented.

The registry must also preserve the distinction between capability existence and authorization. Query scope, role/action policy, field visibility, and domain commands remain enforced by their existing server paths.

## Safe implementation sequence

1. Keep current v1 registry non-authoritative.
2. Introduce the split as a versioned registry contract or a clearly documented v2 shape; do not silently reinterpret v1 fields.
3. Add source parity assertions for each namespace independently.
4. Verify negative cases: interactions cannot enter saved-view routes; catalogue cannot acquire CRM query features; a saved-view field does not automatically become queryable.
5. Only then derive safe read-only client metadata.
6. Migrate one consumer at a time; retain existing validators until parity and compatibility tests are accepted.

## Non-goals

- No query engine unification.
- No saved-view rollout for interactions.
- No catalogue-to-CRM adapter conversion.
- No changes to permissions, row scope, field visibility, domain commands, routes, database, or UI in this audit.
- No test execution or GitHub Actions.

## Verification status

This is a static source review based on the checked-in adapter declarations and validators. Contract tests have not been executed. No runtime, browser, database, migration, deployment, or GitHub Actions operation was performed.

# KEY OS — CRM record pages, fields and relations: static audit

**Review date:** 2026-12-12  
**Repository:** `nivsuvorov-wq/Agency`  
**Branch:** `feature/key-os-workflow-steps-integrated`  
**PR:** #151  
**Reviewed PR head after source fixes:** `841dba937098038fd01921cdd163139e83430251`

## 1. Executive conclusion

The record-page, metadata-field and relation foundations are already present and are aligned with the Twenty donor patterns without requiring a second metadata system.

One concrete source defect was found and corrected:
- `record-page-layout-repository.mjs` read and validated `widget.instanceId`, normalized and returned it, and the schema migration 039 plus repository tests relied on it;
- however, the allowed-key check rejected every widget property except `key` and `roles`, so any explicitly supplied `instanceId` was rejected before normalization;
- the validator now explicitly allows `instanceId`, while continuing to reject unknown widget properties.

A regression test was added for both behaviors. It has not been executed.

## 2. Existing implementation confirmed

### 2.1 Record pages and widgets

- One persisted layout per metadata object, stored in `key_object_page_layouts`.
- Manager-only layout mutation; active manager/agent read access.
- Layout sections and widgets are normalized server-side; unknown widget keys, unsupported object/widget combinations, invalid role lists, duplicate section keys and duplicate instance IDs are rejected.
- Widget catalog is object-scoped and role-aware.
- Runtime renders a widget only when both the widget catalog and the saved instance allow the current role.
- Widget configuration is separately persisted per object and widget instance, validated against registry-defined configuration fields/options, and protected by optimistic version checks.
- Legacy widget entries without `instanceId` receive the widget key as a stable fallback.
- Page-layout and widget-config mutations require manager role and the configured mutation-integrity verifier.

### 2.2 Metadata-driven fields

- Canonical objects remain the existing domain tables: contacts, leads, tasks, interactions and deals.
- Metadata describes fields; custom values are stored separately in `key_custom_field_values`.
- Custom-field creation and presentation changes are manager-only.
- Values are validated by field type, options, nullability and length.
- Agents may read/update custom values only for their own leads; other object custom-field value endpoints are denied to agents.
- `agentVisible` and `managerVisible` are applied to single-record reads, bulk reads and writes. The filter compiler also applies role visibility for custom-field predicates.
- No second custom-field storage or generic object database is needed.

### 2.3 Relations

- Relation definitions are manager-only and create metadata fields, not arbitrary SQL tables or client-controlled identifiers.
- Persisted record links use the existing `key_record_relations` table.
- Relation reads and writes validate that the caller can see the source and target records.
- Agent scope is object-specific and follows existing lead ownership/task assignment rules; manager scope checks an active manager identity.
- SQL constraints enforce relation type and cardinality; uniqueness conflicts are translated to a domain error.
- Deactivating a relation disables the metadata fields while retaining historical link rows; inactive relations are no longer returned by active-relation queries.

## 3. Confirmed defect and correction

### Widget instance ID validation mismatch

Before correction, the validator used:
```js
Object.keys(widget).some(k => !['key', 'roles'].includes(k))
```

Later in the same normalization path it read `widget.instanceId`, validated uniqueness/format, and returned it. Migration 039 introduced `instance_id`; widget-config repository keys configs by object and instance ID; tests already supplied instance IDs and explicitly cover repeated widget types.

The validator now allows exactly `key`, `roles` and `instanceId`. This preserves strict rejection of arbitrary properties while enabling stable instance-specific widget configuration.

Regression coverage was added to `tests/record-page-layout-repository.test.mjs`:
- valid stable `instanceId` is accepted and preserved;
- an unknown widget property is rejected.

## 4. Existing test coverage found

- `crm-object-workspace-filter-tree.test.mjs`: complete root filter-group load/save/query/snapshot/reorder source wiring.
- `record-page-layout-repository.test.mjs`: layout normalization, role restrictions, object/widget allowlists, repeated widget types and stable instance IDs.
- `record-page-widget-config-repository.test.mjs`: registry defaults, per-instance config, versioning and invalid configuration.
- `object-relation-metadata.test.mjs`: manager-only relation definitions, identifier/cardinality validation and metadata mapping.
- `record-relation-postgres-assertions.mjs`: PostgreSQL assertions exist for persisted relation behavior.
- Field metadata tests and HTTP tests cover manager mutation boundaries, field visibility and record-value routes.

These files show intended assertions only. No tests were executed in this review because GitHub Actions are unavailable due to usage limits.

## 5. Scope boundaries to preserve

1. Keep domain records in existing canonical tables. Metadata describes them; it does not replace them.
2. Keep custom values in the existing key/value store; do not introduce another document or field-value store.
3. Keep relation definitions manager-only and record-link operations visibility-scoped.
4. Keep record layouts global per object with widget-level role visibility until a concrete requirement approves per-team/per-user layout variants.
5. Keep widget config presentation-only. It must not become a hidden permissions or business-rule channel.
6. Do not expand the supported role set beyond agent/manager without an approved role matrix.

## 6. Verification limits

Static source inspection only. No Node tests, PostgreSQL, browser, migration application, production data access or deployment was performed. The source fixes and regression assertions are committed to the open Draft PR #151; they are not runtime-verified.

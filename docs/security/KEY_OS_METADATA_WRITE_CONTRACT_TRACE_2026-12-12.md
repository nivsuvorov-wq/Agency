# KEY OS — Metadata and record-page write contract trace

**Date:** 2026-12-12  
**Branch:** \`feature/key-os-phase2-won-milestone-ui\`  
**Status:** STATIC SOURCE TRACE / SELECTED WRITES  
**Product:** \`INTERNAL_ONLY\`

## 1. Evidence

- Local Admin \`public/app.js\`: \`a7461fd8f06150096c36c814623e885009e70962\`.
- Event Core \`crm-http.mjs\`: \`cecc871419edb29c2d40a892471c4c13aee14c93\`.
- \`object-field-metadata-repository.mjs\`: \`b6a6e725cb5697c4673895ffc2f2d119ad\`.
- \`record-page-layout-repository.mjs\`: \`3c75ef91840e1b6bb1bfbd2889f3d6380c24ac54\`.
- \`record-page-widget-config-repository.mjs\`: \`44f3b79ed037180c92dab07bc55a7296945f577d\`.

## 2. UI → HTTP → repository contract crosswalk

| UI operation | Payload | Event Core validation/repository | Static result |
|---|---|---|---|
| Create custom field | key, label, type, nullable, options | POST allowlist; repository key/type/label/options validation; manager only | MATCHED |
| Update field presentation | position, settings.section/required/agentVisible/managerVisible | PATCH allowlist; repository bounds and settings vocabulary; manager only | MATCHED |
| Update record custom values | values object, up to 50 keys | PATCH allowlist; field existence, visibility and typed value validation; agent restricted to assigned leads | MATCHED |
| Save page layout | layout, expectedVersion | PUT allowlist; supported widget/role/instance validation; manager only; optimistic version | MATCHED |
| Save widget config | config, expectedVersion | PUT allowlist; widget schema normalization; manager only; optimistic version | MATCHED |
| Read metadata and values | object/page layout/widget catalog/config/record values | active principal; agent record values limited to assigned leads and configured field visibility | MATCHED |

### Custom field values

The UI serializes numeric/currency fields as numbers, booleans as booleans, multi-select/JSON fields by JSON parsing and empty fields as null. Repository validates each field against the metadata type, options, nullability and visibility before writing. When a transaction-capable pool is available, all field writes in one PATCH are committed or rolled back together.

### Page layouts and widget config

Both writes carry \`expectedVersion\`; repositories use a compare-and-swap update and return conflict when the version no longer matches. The UI preserves a page-layout draft on conflict and offers explicit reload of the latest server version. Widget config preserves the attempted draft and displays a conflict state.

No definite UI payload-to-HTTP allowlist mismatch was found in the selected metadata write paths.

## 3. Field-policy and concurrency gaps

1. **META-FIELD-01 / P1 policy clarification:** metadata rows expose \`is_ui_editable\` as \`uiEditable\`, but the inspected record-value UI and \`updateRecordValues\` repository path do not use that flag to hide or reject writes. Determine whether it is an enforceable field policy or legacy metadata. If enforceable, apply it consistently in UI projection and repository write validation; do not rely on UI-only hiding.
2. **META-VALUE-01 / P1:** record custom-value PATCH has no expectedVersion or request idempotency key. A lost response can be safely re-read, but concurrent edits are last-write-wins; the API does not expose a conflict state for field values. Decide whether this is acceptable for first release.
3. **META-CREATE-01 / P2:** custom-field creation has no request idempotency key. The unique field key prevents a second identical field from being created, but a lost response followed by retry may surface a uniqueness error instead of duplicate success.
4. **META-UX-01 / P2:** \`multi_select\` and \`json\` custom fields are edited through a text input and JSON.parse rather than a structured multi-select/JSON editor. Payload shape is valid, but operator experience and validation messaging are limited.

## 4. Verification boundaries

- Static source review only.
- Existing metadata tests were not run in this pass.
- No CI/GitHub Actions launched or rerun.
- No PostgreSQL, migrations, browser acceptance, deployment or real data.
- No claim of production readiness or runtime acceptance.

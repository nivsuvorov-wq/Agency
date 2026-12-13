# KEY OS — saved-view compatibility audit and canonical DTO design

**Status:** design proposal v0.1 — not approved for implementation  
**Repository branch:** `feature/key-os-phase2-won-milestone-ui`  
**Inspected HEAD:** `47db0ff37361cc8df4bb7710ca48daf18e0d83e7`  
**Scope:** saved CRM views for leads, contacts, tasks and deals; future interactions and real-estate catalogue adapters.  
**Verification:** static source inspection only. No tests, Actions, runtime or database operations.

## 1. Executive conclusion

KEY OS currently stores saved views in one JSONB column, but the definition format is object-family-specific:
- Leads use a legacy queue-oriented format with lead status, legacy sort token, calendar settings and lead columns.
- Contacts/tasks/deals use a record-browser format with object-specific columns/sorts/filters and optional nested filter groups.
- The generic UI's nested filter group shape is `{ operator, filters, groups }`, matching `crm-filter-group.mjs`. It is not `{ logic, groups }`.

**Recommendation:** introduce a canonical in-memory DTO and typed object adapters first. Do not immediately rewrite persisted JSON or add a DB migration. Keep the existing JSONB storage and legacy API behavior during the first compatibility stage.

## 2. Source-grounded current formats

### 2.1 Storage layer

Migration `022_crm_saved_views.sql` defines:
- `key_crm_saved_views.object_key` as a text object key;
- `definition` as non-null JSONB with only an object-type check;
- no database-level version discriminator or per-object JSON schema.

Migration `044_crm_saved_view_defaults.sql` adds personal and team defaults, with object-key matching and visibility constraints enforced in repository logic.

Therefore, the existing database can store a versioned JSON envelope without a structural migration. That does **not** mean existing application code can safely consume one yet.

### 2.2 Lead definition (legacy queue format)

Written by Local Admin in `saveCurrentLeadView` and `editSavedLeadView`:

```json
{
  "view": "table",
  "status": "all",
  "sort": "received_desc",
  "sorts": [{"field": "received", "direction": "desc"}],
  "filters": [],
  "filterLogic": "and",
  "columns": ["contact", "phone", "source", "owner", "status", "received"],
  "pinnedColumns": [],
  "groupBy": "none",
  "calendarView": "month",
  "calendarEventTypes": ["task", "interaction", "deal"]
}
```

Actual supported values/constraints:
- View: table, kanban, calendar.
- Status: all, new, in_progress, qualified, closed, unassigned, active, paused, inactive_exchange, completed.
- Legacy sort: received_desc, received_asc, name_asc, name_desc.
- Sort fields: received, contact_name, status, source, owner, next_action_at; up to 3 sort entries.
- Filters: flat list, up to 8, fields status/source/property/interest/contact_name/responsible_user_id plus custom fields; operators eq/contains/empty/not_empty.
- Columns: contact, phone, email, source, owner, status, received, property, interest plus custom fields; pinned columns max 3.
- Calendar view: month/week/day; event types task/interaction/deal/calendar_event.
- The legacy sort token is retained alongside modern `sorts`; if `sorts` is absent, server derives it from `sort`.

Lead status is not merely a generic field filter: it represents a dedicated lead queue/status selector and must remain a domain-level query parameter unless the lead adapter explicitly maps it to equivalent filter semantics.

### 2.3 Generic CRM definition (record-browser format)

Written by `saveCrmObjectView` for contacts, tasks and deals:

```json
{
  "view": "table",
  "columns": ["name", "status", "created_at"],
  "pinnedColumns": [],
  "filters": [],
  "filterGroups": null,
  "filterLogic": "and",
  "sorts": [{"field": "name", "direction": "asc"}],
  "groupBy": "none"
}
```

When nested or relation filters are present, UI stores:
```json
{
  "filters": [],
  "filterGroups": {
    "operator": "and",
    "filters": [],
    "groups": [
      {
        "operator": "or",
        "filters": [{"field": "status", "op": "eq", "value": "open"}],
        "groups": []
      }
    ]
  }
}
```

Actual current limits:
- Saved objects: leads, contacts, tasks, deals. Interactions are not included.
- Contacts: columns/sorts name, phone, email, created_at; filters name, phone, email.
- Tasks: columns/sorts title, description, status, priority, due_at, created_at; filters title, description, status, priority.
- Deals: columns/sorts booked_at, project_ref, property_ref, booking_agent_id, created_at; filters project_ref, property_ref, booking_agent_id.
- View modes: generic objects are table-only except tasks, which also allow Kanban and calendar.
- Flat filters: max 8. Nested filter tree is normalized by `crm-filter-group.mjs`: max depth 4, max 16 groups, max 32 filters, max value length 120. Operators include eq, contains, empty, not_empty and relation existence operators where valid.
- Up to 3 sorts; pinned columns max 3.
- Custom and related columns are accepted only through server-owned field/relation adapters and allowlists.

## 3. Material compatibility risks

| Risk | Evidence | Consequence if ignored | Required mitigation |
|---|---|---|---|
| Lead status is dropped | Lead `status` has no generic counterpart in other object format | Saved queue can show wrong population | Keep `domainState.status` in canonical DTO and round-trip it. |
| Legacy sort token conflicts with sorts array | Both are stored; sorts may be absent in older definitions | Different ordering after load/save | Normalize with explicit precedence: valid `sorts` wins; otherwise derive from legacy `sort`; serializer emits both for legacy lead clients. |
| Calendar config is lead-specific | Lead has calendarView/eventTypes; tasks have generic calendar mode | Calendar preferences disappear or leak to unrelated objects | Typed calendar config; preserve lead event types and only allow task calendar mode for tasks. |
| Flat vs nested filters | Generic supports both, mutually exclusive; lead supports flat only | Filter loss or invalid writes | Canonical internal filter tree; object adapters enforce each object's supported subset. |
| Nested filter field allowlists differ | Object-specific filters plus custom/relation adapters | Unauthorized field filtering or invalid definitions | Server-owned per-object field/operator registry; never accept client SQL identifiers. |
| UI only partially supports view types | Generic UI object list is contacts/tasks/deals; interaction omitted | Server capability could exceed actual UI support | Registry marks server and UI capabilities separately until feature parity is implemented. |
| Old clients may not understand new envelope | Current app reads fields directly from `definition` | Defaults silently replace saved settings | Compatibility serializer and explicit version negotiation before canonical storage. |
| Shared view may be mistaken for shared data access | `visibility='shared'` only shares view definition | Record leakage if filters bypass record scope | Saved-view visibility never widens repository row scope. |

## 4. Canonical in-memory DTO v1

Use a normalized DTO inside the server/query layer. This is a target contract, not the current persisted shape.

```json
{
  "schemaVersion": 1,
  "objectKey": "leads",
  "presentation": {
    "type": "table"
  },
  "columns": {
    "visible": ["contact", "phone", "source", "owner", "status", "received"],
    "pinned": []
  },
  "query": {
    "filter": {
      "operator": "and",
      "filters": [],
      "groups": []
    },
    "sort": [
      {"field": "received", "direction": "desc"}
    ],
    "groupBy": "none"
  },
  "domainState": {
    "leadStatus": "all",
    "legacyLeadSort": "received_desc"
  },
  "calendar": {
    "view": "month",
    "eventTypes": ["task", "interaction", "deal"]
  }
}
```

DTO rules:
- `schemaVersion` versions the canonical DTO, not the SQL table.
- `objectKey` is bound from the saved-view row, not trusted from the JSON body.
- `presentation.type` is validated against object capability registry.
- `columns.visible` and `columns.pinned` are typed field keys; server allowlists remain authoritative.
- `query.filter` always uses the recursive shape `{operator,filters,groups}`; flat filters are normalized to a root group with no children.
- `query.sort` is ordered and capped at 3; the adapter owns deterministic tie-breaker behavior at SQL query time.
- `domainState` is optional and adapter-specific. Leads retain `leadStatus`; other objects cannot submit it.
- `calendar` is null unless the object supports a calendar view. Lead calendar settings and task calendar presentation remain distinct adapter semantics.
- Do not persist UI-only transient state such as collapsed groups, selected record, current page, search text or viewport.

## 5. Legacy adapter mapping

| Legacy source | Canonical target | Reverse serialization |
|---|---|---|
| Lead `view` | `presentation.type` | `view` |
| Lead `status` | `domainState.leadStatus` | `status` |
| Lead `sorts` or derived `sort` | `query.sort` | `sorts` plus legacy `sort` token |
| Lead `filters` + `filterLogic` | `query.filter` root | flat `filters` + `filterLogic`; reject nested groups for leads until supported |
| Lead `columns` + `pinnedColumns` | `columns.visible/pinned` | same legacy fields |
| Lead `groupBy` | `query.groupBy` | `groupBy` |
| Lead `calendarView/calendarEventTypes` | `calendar.view/eventTypes` | same legacy fields |
| Generic `view` | `presentation.type` | `view` |
| Generic flat `filters/filterLogic` | root `query.filter` | flat form |
| Generic nested `filterGroups` | `query.filter` | `filterGroups` with `operator/filters/groups`; `filters` remains empty |
| Generic `sorts` | `query.sort` | `sorts` |
| Generic `columns/pinnedColumns` | `columns.visible/pinned` | same legacy fields |
| Generic `groupBy` | `query.groupBy` | `groupBy` |

Normalization precedence:
1. If a canonical versioned envelope is explicitly present and supported, validate it against the object's adapter.
2. Otherwise treat the payload as the object's legacy shape; do not guess based on individual keys alone.
3. For leads, valid non-empty `sorts` take precedence; otherwise derive from legacy `sort`.
4. For generic CRM objects, `filterGroups` takes precedence only when supplied and non-null; flat `filters` must be empty in that case, matching current validation.
5. Reject unknown keys and unsupported capabilities rather than silently dropping them.

## 6. Safe rollout without data migration

### Phase A — pure adapter, legacy persistence (first implementation slice)
- Add pure `fromLegacySavedView(objectKey, definition)` and `toLegacySavedView(objectKey, canonical)` functions.
- Keep database JSON unchanged.
- Keep current API response shape unchanged.
- Use canonical DTO internally only for shared validation/query composition.
- Add round-trip tests with fixtures for every existing lead/contact/task/deal definition, including defaults and nested relation filters.
- Ensure unknown/invalid legacy definitions fail visibly; do not replace them with defaults during writes.

### Phase B — additive API capability
- Add explicit canonical format negotiation or an additive `canonicalDefinition` response field.
- Existing `definition` remains legacy-compatible for old UI versions.
- New UI reads canonical form when present and falls back to legacy form.
- Writes must identify the format explicitly; never infer v1 vs legacy ambiguously.
- Validate objectKey against the row and registry; clients cannot change an existing view's object family.

### Phase C — canonical persistence only after all consumers support it
- Store `{schemaVersion:1,...}` in JSONB only after API, UI, tests and rollback path support dual read.
- Server continues to serialize legacy `definition` for old clients during transition.
- Add an idempotent, dry-run-capable conversion script and per-object before/after counts/checksums.
- Back up original JSONB definitions and preserve a rollback serializer.
- Do not add a SQL migration merely to version JSON; a column migration is unnecessary unless operational constraints later justify it.

### Phase D — retire legacy shape
- Only after client-version floor is enforced and all saved-view records are verified.
- Remove legacy serializer in a separate release.
- Never combine format retirement with a broad UI redesign or object permission change.

## 7. Query execution and security contract

- Principal and record scope are resolved server-side before user filters are applied.
- Canonical filter tree is validated using per-object allowlists and existing normalization limits.
- SQL compilation uses only server-owned field expressions; values remain bound parameters.
- Counts, grouped counts and list rows must share the same scope and filter predicate.
- Saved view visibility (personal/shared) controls access to the definition only. It never grants access to the underlying records.
- Team default may only reference a shared view for the same object; personal default may reference the user's own or a shared view. Existing repository enforces these checks; preserve them.
- No arbitrary SQL, table, join, role predicate or permission expression is stored in the DTO.
- Keep custom-field visibility and relation endpoint scopes enforced by the query adapter, not by saved-view UI state.

## 8. Test plan to authorize later

Pure adapter tests:
- round-trip fixtures for all current lead and generic object examples;
- lead status and legacy sort preservation;
- nested AND/OR groups and relation operators;
- empty/default definitions and omitted optional keys;
- unknown keys, invalid versions, invalid fields/operators and unsupported view modes;
- custom fields and relation columns;
- maximum filter depth/count/value and sort/pin limits.

Repository/DB acceptance:
- personal/shared visibility and ownership;
- object-key mismatch rejection;
- personal/team default constraints;
- saved view cannot widen record scope;
- list/count/group consistency;
- concurrent updates and stale view version policy (if optimistic versioning is introduced).

Browser acceptance:
- open old saved view, edit, save, reload, duplicate and set as default;
- test lead calendar and task calendar separately;
- ensure old URL/session references still resolve;
- verify interaction remains excluded until an explicit product decision.

## 9. Current recommendation

**Do not write a DB migration or convert saved-view rows now.** First implement and test the pure legacy↔canonical adapters while preserving storage and API contracts. This is the lowest-risk route to a shared view architecture and gives us measurable proof before touching persisted user preferences.

No implementation, tests, GitHub Actions, migrations, runtime validation or deployment are performed by this document.

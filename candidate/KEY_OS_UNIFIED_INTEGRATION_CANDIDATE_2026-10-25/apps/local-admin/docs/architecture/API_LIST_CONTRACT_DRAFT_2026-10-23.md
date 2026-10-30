# KEY OS — paginated list API contract

**Status:** `PARTIALLY_IMPLEMENTED / INTERNAL_ONLY`; implemented in the isolated backend-refactor branch, pending PostgreSQL integration acceptance.  
**Purpose:** define one predictable list contract for leads, tasks, external events, and audit.

## 1. Proposed endpoint shape

Keep the current endpoint paths, but change list responses and the UI together in this internal prototype:

- `GET /api/leads`
- `GET /api/tasks`
- `GET /api/events`
- `GET /api/audit`

Implemented query parameters (all optional):

- `limit`: integer, default `50`, minimum `1`, maximum `100`.
- `cursor`: opaque continuation token returned by the previous response.
- `status`, `assignedTo`, and `q` are **not implemented** in this increment. Sending any unsupported query parameter returns `400 unsupported_filter`. Search and status filtering currently operate client-side on records already loaded in the UI; the UI labels this limitation.

Do not return a full-table `total` by default. If a count is needed for a dashboard, define a separate aggregate query and access policy.

## 2. Response envelope

```json
{
  "items": [],
  "page": {
    "limit": 50,
    "hasMore": false,
    "nextCursor": null
  }
}
```

- `items` contains only records visible to the authenticated actor and active organization.
- `hasMore` is computed by fetching at most `limit + 1` rows.
- `nextCursor` is present only when another page exists; otherwise `null`.
- Invalid limits, malformed cursors, unsupported filters, or filters not allowed for the actor return a structured client error. Do not silently ignore invalid query parameters.

## 3. Ordering and cursor semantics

Use deterministic keyset pagination rather than large offsets. Each collection has a stable order with a unique tie-breaker:

| Collection | Primary order | Tie-breaker |
|---|---|---|
| Leads | `updated_at DESC` | `id ASC` |
| Tasks | `created_at DESC` | `id ASC` |
| Events | `first_seen_at DESC` | `id ASC` |
| Audit | `created_at DESC` | `id ASC` |

The cursor includes the collection/version and the last row's sort timestamp and ID. For a `DESC` timestamp plus `ASC` ID order, the continuation predicate is conceptually `timestamp < cursor_timestamp OR (timestamp = cursor_timestamp AND id > cursor_id)`. The exact SQL must remain parameterized and include organization and role/assignment predicates in the same query.

Cursor parsing validates token shape, timestamp, collection, and contract version. The ID is validated as a bounded non-empty string rather than a UUID because the local synthetic fixture uses non-UUID IDs; PostgreSQL still uses UUID IDs at the database boundary. A cursor is a navigation aid, not authorization: every page query must independently enforce organization and actor visibility. A cursor from one collection must not be accepted for another.

## 4. Access-control invariants

- Organization scope is derived from verified server-side identity context, never query/body parameters.
- Agent visibility predicates remain mandatory even if the client sends `assignedTo`, `organizationId`, or other unexpected filters.
- Agents must not read the organization-wide audit collection.
- `viewer` remains denied until its policy is explicitly approved.
- Search/filter code may narrow authorized rows; it may never widen the actor's authorized set.

## 5. Repository contract

Both `LocalJsonRepository` and `PostgresRepository` expose the same observable shape for the implemented increment:

`list(collection, { limit, cursor }) -> { items, page }`

The PostgreSQL adapter applies the keyset predicate, authorization predicates, ordering, and `limit + 1` in SQL. The local adapter must mimic the same order/filter/cursor behavior for prototype acceptance. Do not fetch all PostgreSQL rows and paginate in JavaScript.

## 6. Error contract

- `400 invalid_limit`
- `400 invalid_cursor`
- `400 unsupported_filter`
- `403 filter_not_allowed` when a caller attempts a role-restricted filter (or choose a consistent fail-closed policy before implementation)

Error responses should preserve the project's existing structured error envelope. Final status-code mapping must be confirmed against the HTTP server's error mapper before implementation.

## 7. Compatibility and rollout

The API and UI now use the `{ items, page }` envelope. The UI loads the first page and exposes a “load more” control for each collection. Client-side search/status filters only inspect loaded records. Unit/API/SQL-contract tests cover limits, malformed and cross-collection cursors, tie-break ordering, continuation predicates, and agent visibility. PostgreSQL runtime behavior remains unverified until the gated integration suite is run.

## 8. Deferred decisions

1. Is server-side `q` needed, and which fields are searchable per collection?
2. Which statuses should be filterable for each collection?
3. Should managers/admins filter by assignee? The assignment target rule is already set: only active agents in the same organization.
4. Should cursors be integrity-protected? Current cursors are base64url JSON and are not an authorization mechanism.
5. Reassess `limit=50`, max `100` after UI usage is observed.

**Implemented increment:** `limit`, `cursor`, deterministic ordering, fail-closed query parameter validation, SQL keyset predicates, and “load more” controls. Server-side search and status/assignee filters remain deferred.

## Assignment role constraint

The approved assignment target is an active `agent` membership in the same active organization. Manager/admin roles may create or reassign a lead but cannot be selected as the assigned agent under the current rule. Tasks inherit the assigned agent through their lead; the current schema does not support a separate task assignee. The list API must not allow client-supplied filters to weaken these authorization predicates.

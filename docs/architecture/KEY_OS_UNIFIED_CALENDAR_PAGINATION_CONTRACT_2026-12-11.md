# KEY OS — unified CRM calendar pagination contract

**Date:** 2026-12-11  
**Status:** HISTORICAL FEATURE-BRANCH CONTRACT / CURRENT MAIN NOT MOUNTED / ACCEPTANCE NOT RUN  
**Owner:** Event Core  
**Scope:** unified calendar feed (tasks, interactions, deals, calendar events)  
**Verification:** source-only; runtime checks remain frozen

## 1. Confirmed current behavior

The authenticated endpoint `GET /api/crm/calendar` currently accepts only `from`, `to`, and optional manager-only `assigneeId`.

The endpoint:
1. loads CRM tasks/interactions/deals through `calendarRepository.listCalendarTasks`;
2. loads calendar events through `calendarEventRepository.list`;
3. sorts the concatenated arrays by event timestamp;
4. slices the merged result to 500;
5. reports `truncated: items.length === 500`.

Both source repositories independently cap their SQL result at 500. The task source sorts by `starts_at, event_type, id`; the calendar-event source sorts by `starts_at, id`. The final merge comparator sorts only by timestamp, so equal-time ordering is not deterministic across requests.

The browser requests one range and stores one array. Month view requests a 42-day grid; week/day views request 7/1 days. The browser displays a warning when the response says truncated, but it has no continuation action. Month/week cells intentionally render only the first three events per day; day view renders all returned events.

## 2. Problems

- The combined feed can silently omit records beyond the final 500.
- Independent source caps mean the API cannot accurately identify how many records remain.
- The final comparator has no deterministic tie-breaker.
- `truncated` based on exactly 500 is a coarse signal, not a continuation contract.
- No cursor or next-page operation exists in BFF/API/UI.
- A per-day "show more" UI alone would not fix server-side truncation.

## 3. Decision: global keyset cursor over a deterministic merged feed

Do not raise the hard cap. Do not use offset pagination. Add a shared, opaque keyset cursor to the unified feed.

Canonical order:
`(starts_at ASC, event_type ASC, id ASC)`

The cursor represents the last emitted tuple and is validated server-side. The same cursor is passed to every source repository. Each source applies the strict tuple predicate:
`(starts_at, event_type, id) > (cursor.startsAt, cursor.eventType, cursor.id)`
and fetches at most `limit + 1` rows in canonical order.

The API merges the source windows, sorts with the same three-part comparator, emits the first `limit` rows, and creates the next cursor from the last emitted row only when an additional row exists. Because every source returns at most limit+1 rows after the same global cursor, the merged first limit+1 rows are sufficient to determine whether another page exists.

Default page size: 100; maximum: 200. Cursor is bound to the normalized date range and manager assignee filter (or validated against those request parameters) so it cannot be reused with a different query scope.

## 4. Source repository contract

Both `listCalendarTasks` and `calendarEventRepository.list` accept:
- normalized `from` and exclusive `to`;
- optional `assigneeId` (manager only);
- `limit` (1..200);
- decoded `after` tuple or null.

Both return rows in canonical order and apply the same cursor tuple predicate. The task query's event type is part of the tuple; calendar event rows use `calendar_event`.

Do not fetch all records into memory. Do not remove existing row-level authorization predicates. Keep the existing 42-day maximum range until separately justified.

## 5. HTTP and BFF contract

`GET /api/crm/calendar?from=...&to=...&limit=100&cursor=...`

- Strict allowlist: `from,to,assigneeId,limit,cursor`.
- Reject duplicate and unknown parameters.
- Validate integer limit (1..200), cursor format/version, date range and manager-only assignee.
- Return `items, from, to, nextCursor, hasMore`.
- Keep `truncated` only as a backwards-compatible alias for `hasMore` during migration; remove after all clients are upgraded.
- BFF allowlist must forward only the new documented `limit,cursor` parameters.

## 6. UI contract

- Initial range load requests page 1 and resets the cursor/items.
- A clear "Загрузить ещё" action requests the next page using the same date range and assignee.
- Append only records not already present by `event_type + id`; preserve canonical ordering after append.
- Disable the continuation action while loading; prevent concurrent requests and stale responses when range, view, or assignee changes.
- Keep the truncation warning until `hasMore=false`; never claim the calendar is complete before the final page.
- In month/week view, disclose the number of additional events per day and provide a way to reveal them; do not silently make events inaccessible behind the three-item preview.
- Preserve the existing day/week/month range behavior and manager/agent visibility rules.

## 7. Acceptance criteria

1. More than 500 events across mixed source types are retrievable without gaps.
2. Same-timestamp events have deterministic order and no duplicates across page boundaries.
3. Repeated cursor requests return the same page absent concurrent writes.
4. Changing date range or assignee invalidates the old cursor.
5. Agent cannot request another agent's events or supply manager filters.
6. Unknown/duplicate query parameters, malformed cursor and invalid limit fail closed.
7. No source returns more than the requested bounded page window.
8. Browser can reach the last page and indicates completion accurately.
9. Existing create/update/attendance/response/recontact operations continue to work from paged items.

## 8. Concurrency semantics

Keyset pagination is stable against ordinary inserts before the current cursor (they will not shift already emitted rows) but such late-arriving earlier records require a refresh to appear. Updates that move an event's timestamp across the cursor can cause it to move between pages. For this reason, the UI must refresh the current range after mutations and on explicit refresh. A multi-request snapshot transaction is not held open across browser requests.

## 9. Verification boundary

Source-only changes and documentation are permitted during the current freeze. Do not run PostgreSQL, tests, GitHub Actions, browser automation, workers or deployment. Runtime acceptance remains open.

## 10. Source implementation status (2026-12-11)

The contract above is now implemented in source across both Event Core repositories, Event Core HTTP, the authenticated Local Admin BFF route allowlist and Local Admin calendar UI.

- Each source repository accepts the same global cursor tuple and bounded `limit + 1` window.
- SQL cursor ordering normalizes timestamps to millisecond precision with `date_trunc('milliseconds', ...)`. This is deliberate: node-postgres exposes timestamps as JavaScript Dates, whose precision is milliseconds. Normalizing SQL comparison and ordering prevents a cursor generated from a JavaScript Date from repeatedly selecting a row whose PostgreSQL timestamp contains additional microseconds.
- HTTP validates the query allowlist, duplicate keys, limit, cursor version and cursor scope (date range + assignee), fetches both sources, performs a deterministic three-part merge, and returns `nextCursor` / `hasMore`.
- BFF forwards only `from,to,assigneeId,limit,cursor`.
- UI loads 100-row pages, appends and de-duplicates by `event_type + id`, sorts deterministically, allows range changes to supersede in-flight requests, and exposes a continuation action until the final page.
- Existing 42-day range and row-level authorization remain in place. The former 500-row per-source and merged caps are removed.

This is source-level implementation, not runtime acceptance. No tests, PostgreSQL, Actions, browser automation, workers or deployment were run. The buyer journey and calendar remain NOT_ACCEPTED until frozen verification gates are reopened and end-to-end acceptance passes.

## Current-main route and migration correction — 2026-12-24 (G154)

This document's §§1–8 describe the feature-branch calendar implementation and must not be read as a current-main route contract. Current main composes only the first-slice CRM runtime. The active Event Core migration manifest is 001–025; calendar event/reminder migrations 035/036 and showing/property extensions 054/057 remain deferred. The current first-slice runtime does not compose the calendar-event repository, and current crm-http.mjs has no GET /api/crm/calendar route. Local Admin BFF has no calendar allowlist/caller, and the current authenticated app.js does not expose this unified calendar feed.

The reminder handler's presence in background-worker.mjs is not a mounted calendar capability: the calendar producer/runtime is not composed, its schema is deferred, and the server does not start a supervised worker/scheduler process. There is no accepted calendar pagination, manager assignee scope, cross-family cursor consistency or browser behavior on current main. Keep the pagination contract as branch-level design evidence only; do not expose or implement the route based on this document. Current-main calendar status is SOURCE PRESENT IN DONOR/BRANCH CODE / NOT COMPOSED / NOT ROUTED / NOT BFF-OR-UI WIRED / NOT ACCEPTED. No code, schema, route, BFF, UI, migration or policy changed; static review only.


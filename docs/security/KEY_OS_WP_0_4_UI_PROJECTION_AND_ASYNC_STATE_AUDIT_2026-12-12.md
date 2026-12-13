# KEY OS — WP-0.4 UI projection and asynchronous state audit

**Date:** 2026-12-12  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Status:** STATIC SOURCE TRACE / TWO UI RACE FIXES COMMITTED / RUNTIME NOT VERIFIED  
**Product:** `INTERNAL_ONLY`

## 1. Scope

This pass continues WP-0.4 after the notification, session lifecycle, finance pagination, contact and real-estate catalogue checks. It traces the lead relationship and timeline projections from Local Admin through Event Core repositories and HTTP responses, and checks asynchronous UI state when users switch between lead records.

No tests, CI, PostgreSQL, migrations, browser checks, deployment or real data were run.

## 2. Lead relationship projection — source contract match

UI caller:
- `apps/local-admin/public/app.js`: `GET /api/crm/leads/:leadId/relations`.
- UI consumes `result.item` with `contact`, `interactions[]`, `tasks[]`, and `deals[]`.
- Contact card consumes `id,name,phone,email`.
- Interaction cards consume `id,channel,direction,outcome,notes,occurred_at,actor_name`.
- Task cards consume `id,title,status,priority,due_at,assignee_name`.
- Booking cards consume `id,booked_at,project_ref,property_ref,booking_agent_name`.

Event Core:
- `lead-relations-scope-repository.mjs` returns those fields from canonical contact, interaction, task, deal and user rows.
- Every relation query starts from the requested canonical lead. Agent scope adds `l.responsible_user_id = principal.userId`; manager scope is agency-wide after trusted principal validation.
- Result bounds are 100 interactions, 100 tasks and 100 deals; contact is singular.
- `crm-http.mjs` wraps the repository result as `{ item }` and the UI reads that exact shape.

**Static result:** response projection matches the UI fields consumed. No projection mismatch was identified in this slice. The 100-row relation collections are bounded summaries without continuation cursors; this is a known completeness limit, not a claim that the full history is returned.

## 3. Timeline projection — source contract match

UI caller:
- `GET /api/crm/leads/:leadId/timeline?limit=50[&before=...]`.
- UI consumes `items`, `nextCursor`, and `hasMore`; appends only when requesting the next page.

Event Core:
- `crm-http.mjs` validates the cursor and passes the lead ID, limit and decoded cursor to the timeline repository.
- The cursor is lead-scoped and validated before the repository query.
- The UI displays interaction/audit event fields and supports cursor-based continuation.

**Static result:** the visible response envelope matches the UI consumption pattern. Runtime ordering, cursor behavior and query execution remain unverified.

## 4. Defect found — stale asynchronous request can permanently block lead relations

Before the fix, `loadCrmRelations()` returned early whenever the shared `crmState.relations.loading` flag was true. If a user switched from lead A to lead B while A's request was pending:
1. B's load was rejected by the shared loading guard.
2. A's response was discarded because B was now selected.
3. A's `finally` block did not clear loading because the selected lead no longer matched A.
4. The shared loading flag could remain true, preventing future relation loads.

**Fix:** added module-scoped `crmRelationsRequestSequence`. Every new lead request supersedes the previous request; stale responses and errors cannot update current state. Only the latest request can clear its loading flag.

Commit: `32f698f029bea641903d74fe4a4bce358b808e7b`.

## 5. Same class of defect found — timeline

The previous `loadCrmTimeline()` used the same shared-loading early return and only cleared loading when the original lead remained selected. Switching leads during an in-flight timeline request could therefore leave the timeline stuck as well.

**Fix:** added module-scoped `crmTimelineRequestSequence`. A new first-page request supersedes an older lead's request; append requests remain blocked while the current timeline is loading and require the same lead ID. Stale responses/errors cannot mutate the current timeline.

Commit: `45cf28500dda2d051352da49c8cabb45f59ab4a0`.

## 6. Other projections and query contracts checked in this pass

- Deal relation cards use only fields supplied by `lead-relations-scope-repository.mjs`; no unreturned `project_name` or property-detail fields are assumed by this card.
- Generic record scope uses explicit server-owned field maps, parameterized filter values, role-aware custom-field visibility, and a normalized recursive filter tree. Dynamic relation/custom-field identifiers are constrained before SQL generation.
- The record list uses bounded page size/offset, explicit sort-field maps and deterministic ID tie-breaking.
- Finance UI uses independent paginated registers: deals, expenses, compensation, payouts and unreconciled movements. It reads `hasMore` / `payoutsHasMore`, exposes per-section continuation, and displays partial-load errors separately from the report error.
- Finance summary totals are a separate all-time aggregate; the monthly rows use the selected summary date window. They must not be presented as one common date-filtered total.

## 7. Remaining decisions and limitations

1. **FIELD-05 — developer contact visibility:** developer phone/email are returned to agents and managers by the current catalogue detail projection. Owner policy decision remains open; this pass does not change it.
2. **CONTACT-DETAIL-01 — manager contact detail UX:** a dedicated manager contact-detail endpoint remains an open API/UI decision.
3. **RELATIONS-PAGE-01 — bounded lead relation lists:** interactions/tasks/deals stop at 100 without pagination. Decide whether the first release can retain bounded cards or requires continuation.
4. **RUNTIME-ACCEPTANCE-01:** source-level fixes and contracts are not runtime evidence.

## 8. Verification boundary

- Static source inspection only.
- No tests executed; any existing or newly authored tests remain **NOT_RUN**.
- No CI/GitHub Actions launched or rerun.
- No PostgreSQL, migrations, browser acceptance, deployment or production data.
- Product remains `INTERNAL_ONLY`; no production-readiness claim is made.

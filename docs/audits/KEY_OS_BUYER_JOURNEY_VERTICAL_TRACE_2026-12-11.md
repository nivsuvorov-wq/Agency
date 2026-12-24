# KEY OS — Buyer journey vertical source trace

**Date:** 2026-12-11  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Status:** STATIC SOURCE TRACE ONLY — no runtime or production acceptance  
**Canonical owner:** Event Core server; Local Admin is a client/BFF only.

## 1. Executive result

The buyer journey is more connected in source than the earlier gap summary implied. The current candidate branch composes the buyer matching, catalogue, calendar/showing, deal booking and deal lifecycle repositories into one authenticated Event Core handler. The Local Admin BFF has explicit allowlist entries for the matching, shortlist, calendar, booking and lifecycle endpoints, and the UI calls those paths.

Therefore, the main problem is not a missing backend vertical slice. It is the **last-mile completeness and scale of the operating workflow**:
- property catalogue consumers are hard-capped at 100 records in the UI;
- the BFF catalogue allowlist omits Event Core's `offset` and `projectId` query parameters;
- showing outcomes capture attendance, but not the buyer's qualitative feedback / next decision;
- the unified calendar caps the combined feed at 500 records and returns `truncated`, which the UI must surface or page;
- buyer shortlist state is editable and audited, but no dedicated buyer-feedback event/next-action command was established in this trace.

No code change is made in this audit. The above gaps require focused acceptance contracts before implementation.

## 2. Source inventory and composition

### Event Core
- `apps/event-core/server/src/first-slice-crm-runtime.mjs`
  - instantiates `createRealEstateCatalogRepository(pool)`;
  - instantiates `createBuyerMatchingRepository(pool)`;
  - instantiates `createCrmCalendarRepository(pool)`;
  - instantiates `createCrmCalendarEventRepository(pool)`;
  - instantiates `createDealRepository(pool)`;
  - instantiates `createDealLifecycleRepository(pool)`;
  - passes all of these into `createCrmHttpHandler`.
- `apps/event-core/server/src/crm-http.mjs`
  - exposes buyer matching/suggestions/shortlist;
  - exposes catalogue list/detail writes;
  - exposes calendar event creation, update, attendee response, attendance and recontact task;
  - exposes deal booking and deal lifecycle routes.
- `apps/event-core/server/src/buyer-matching-repository.mjs`
- `apps/event-core/server/src/real-estate-catalog-repository.mjs`
- `apps/event-core/server/src/crm-calendar-repository.mjs`
- `apps/event-core/server/src/crm-calendar-event-repository.mjs`
- `apps/event-core/server/src/deal-repository.mjs`
- `apps/event-core/server/src/deal-lifecycle-repository.mjs`

### Local Admin
- `apps/local-admin/src/event-core-auth-proxy.mjs`: explicit `CRM_ROUTES` patterns and method/query allowlists.
- `apps/local-admin/public/app.js`: buyer matching, shortlist forms, catalogue, showing calendar and deal lifecycle UI.

## 3. Vertical path trace

| Step | Local Admin action | BFF route | Event Core route/repository | Static result |
|---|---|---|---|---|
| Lead access/assignment | lead workspace | lead + assignment allowlists | scoped lead + assignment runtime | Present; assignment policy remains governed by existing issue decisions |
| Buyer requirement | load/edit requirement | GET/PUT `/leads/:id/buyer-matching` | `buyerMatchingRepository.get/save` | Present; lead row lock and owner scope |
| Suggestions | load up to 20 suggestions | GET `/buyer-matching/suggestions?limit` | `suggest` | Present; DB-side available-inventory search and simple criterion-count score |
| Add/update shortlist | add property, update status/note/position | POST/PATCH `/shortlist` | `addProperty/updateItem` | Present; validates active requirement and available property; audit events |
| Showing creation | create meeting/showing | POST `/calendar/events` | `calendarEventRepository.create` | Present; linked lead, attendees, responsible agent, property IDs |
| Showing outcome | held/no-show/not-held | POST `/calendar/events/:id/attendance` | `recordAttendance` | Present; completed showing, after end time, versioned and audited |
| No-show follow-up | create recontact task | POST `/recontact-task` | `createBuyerNoShowRecontactTask` | Present; idempotency and action policy |
| Booking | manager creates deal for lead | POST `/leads/:id/deals` | `dealRepository.createDeal` | Present; manager only, current lead owner must match booking agent |
| Signed contract | lifecycle form | POST `/deals/:id/lifecycle` | `dealLifecycleRepository.transition` | Present; manager-only signed confirmation callback and state machine |
| Legal handoff | deal lifecycle statuses | same lifecycle event stream | `documents_handed_to_developer`, later statuses | Present as operational state; no legal subsystem |

## 4. Important transaction and security facts

### Buyer requirement and shortlist
- Repository validates active principal with role agent/manager.
- Lead is locked; managers may access agency leads, agents only their currently assigned leads.
- Requirement update is transactional and writes a `key_audit_events` entry.
- Adding shortlist item requires an active buyer requirement and property status `available`; the requirement and lead are locked.
- Shortlist item update is scoped through the lead and writes before/after audit state.
- Suggestion search considers only available properties, active/completed projects and active developers. Its score counts matching criteria; it is not a weighted or explainable recommendation model.

### Showing
- Creation accepts `meeting|showing`; showing can link property IDs and a responsible agent.
- Agent cannot assign the showing to another agent.
- Attendance values are `held`, `buyer_no_show`, `other_not_held`.
- Attendance can only be recorded for a completed showing after its end time.
- Agent can record attendance only when they are the responsible agent.
- Manager correction requires the separate correction action and a reason; correction is blocked after downstream interaction/task records exist.
- No-show recontact task has its own command route and idempotency key.

### Booking
- HTTP route is manager-only and mutation-protected.
- Deal repository locks the lead and verifies active booking agent.
- The configured policy requires the booking agent to equal the lead's current responsible agent.
- If a property is attached, repository locks property/project, verifies property is available and project bookable, creates the deal, changes property to `reserved`, and writes property history and audit in the same transaction.
- Deal command uses actor-scoped idempotency and verifies a single corresponding audit record on replay.

### Signed contract
- Lifecycle is an explicit transition graph, not arbitrary status update.
- `contract_signed` requires a signed timestamp; future dates are rejected by the repository.
- Runtime supplies a manager-only `deal.contract.confirm_signed` authorization callback.
- The lifecycle remains an operational record. Developer legal team owns legal review, contract preparation/signing and registration.

## 5. Confirmed integration gaps

### G1 — Catalogue pagination is not end-to-end (P0 for real inventory)

Evidence:
- Local Admin loads properties with `limit=100` for buyer matching and booking selection.
- Catalogue panel loads at most 100 records per kind.
- Event Core catalogue GET supports `limit`, `offset`, `q`, `projectId`, `status`.
- BFF `CRM_ROUTES` catalogue allowlist permits only `q`, `limit`, `status`; it rejects `offset` and `projectId`.

Effect:
- If agency inventory exceeds 100 properties, UI property pickers/catalogue cannot access all records through one request.
- Even if Event Core supports pagination/project scoping, Local Admin cannot use those query parameters through the BFF.
- DB-side suggestions still search all available inventory, but manual shortlist selection and deal booking selectors are incomplete.

Recommended fix:
1. Add offset/page support to Local Admin catalogue state and selectors.
2. Extend BFF query allowlist only for the already-supported Event Core `offset` and `projectId`.
3. Ensure UI exposes loading/empty/error/has-more states and does not silently treat the first page as the whole inventory.
4. Keep server-side manager/agent policy and validation unchanged.

No DB migration is required. This is the best first implementation candidate after static review.

### G2 — Showing outcome is not the same as buyer feedback (P0)

Evidence:
- UI attendance controls capture held/no-show/not-held.
- Repository records `attendance_result` and audit.
- Shortlist item has status and note, but the inspected showing completion path does not establish a structured buyer-feedback command linking feedback to the showing and chosen shortlist items.

Effect:
- Agency cannot reliably answer: what did buyer think of the property, what objections arose, which alternative should be shown next, and what follow-up is due?
- A note on a shortlist item is not a reliable showing-specific feedback record.

Recommended fix:
- Define feedback contract before code: showing ID, lead ID (derived server-side), property IDs (derived from event links), outcome/interest, objection category, concise note, next action and request ID.
- Append an immutable interaction/audit event; do not overwrite attendance result.
- Optionally create a follow-up task in the same transaction after owner policy and idempotency are specified.
- Do not store sensitive financial/passport data in free-text feedback.

No schema change is approved. First determine whether existing `key_interactions` can represent this with a typed event contract; only then consider a migration.

### G3 — Unified calendar has a 500-item truncation boundary (P1)

Evidence:
- Event Core merges task/activity calendar rows and calendar events, sorts them, slices to 500 and returns `truncated: items.length===500`.
- Calendar route supports date range and manager assignee filter.
- Calendar-event repository has a separate maximum result limit.

Effect:
- Dense agency periods can silently lose agenda items if UI ignores `truncated`.
- Need explicit range chunking or cursor/page contract.

Recommended fix:
- UI must surface `truncated` now; long-term add deterministic cursor pagination or smaller range requests.
- Do not merely raise the limit without query cost and ordering review.

### G4 — Buyer shortlist feedback state is not a complete decision history (P1)

Evidence:
- Shortlist status values: proposed, presented, interested, rejected, removed.
- `updateItem` overwrites current status/note and writes generic audit before/after state.
- No dedicated shortlist transition history/feedback API was established in this source trace.

Effect:
- Current state is available, but a first-class, domain-queryable chronology of presentation, response, objection and next action is not clearly exposed to the workspace.

Recommended fix:
- Reuse append-only audit/timeline if sufficient; otherwise define a dedicated domain event table only after acceptance requirements.
- Preserve current shortlist row as projection/current state; append feedback events rather than replacing the status model.

### G5 — Match score is coarse and not explainable (P1)

Evidence:
- Suggestion score is a count of matched criterion groups: city, districts, budget, rooms, area.
- Score is a simple percentage and sorted with price/update time.
- Property type, payment method, mortgage preference and move-in date are not part of this score in the inspected query.

Effect:
- UI may imply more precision than the algorithm provides.
- Agent cannot see which criteria matched or which were relaxed.

Recommended fix:
- Return `matchedCriteria`, `unmatchedCriteria`, and `notEvaluatedCriteria` with every suggestion.
- Keep hard constraints vs soft preferences explicit and manager-configurable only after a domain decision.
- Never label this AI or smart matching.

## 6. Route parity observations

Confirmed Local Admin BFF allowlists exist for:
- buyer matching GET/PUT;
- suggestions GET;
- shortlist POST/PATCH;
- calendar GET and event POST/PATCH;
- attendance, attendee response and recontact task POST;
- deal create POST and lifecycle GET/POST.

Confirmed UI calls the buyer requirement, suggestions, catalogue, shortlist, calendar, attendance, recontact, deal creation and lifecycle paths.

One latent contract mismatch exists for catalogue query parameters: Event Core supports `offset` and `projectId`, but BFF rejects them. Current UI mostly uses first-page `limit=100`, so the mismatch is latent until pagination/project filter is introduced.

This is a static path/method/query trace only. It does not prove browser behavior, payload round trips, deployed proxy behavior or actual authorization under live sessions.

## 7. Recommended implementation order

1. **Catalogue pagination end-to-end** — source code only, no migration; highest-confidence bounded fix.
2. **Showing-specific buyer feedback** — contract first, reuse existing interaction/audit model if safe; no migration until justified.
3. **Match rationale** — additive read response; keep scoring transparent.
4. **Calendar truncation UX/paging** — first surface truncation, then define cursor/range pagination.
5. **Manager buyer funnel** — metrics for requirement completeness, shortlist presented/interested, showings held/no-show, next-action overdue, bookings, signed contracts.

## 8. Verification and restrictions

- No tests were run.
- No GitHub Actions, PostgreSQL, browser, worker, scheduler or deployment was run.
- No SQL or migrations were authored/applied.
- No lockfiles changed.
- No PR opened.
- All findings are static source observations, not production readiness claims.


## 9. Catalogue pagination implementation progress (2026-12-11)

Implemented on `feature/key-os-phase2-won-milestone-ui` in the canonical candidate source:
- Event Core catalogue repository now exposes a shared `buildCatalogFilters` path for list/count and a `listPage` read operation. `listPage` reads rows and total inside one `REPEATABLE READ READ ONLY` transaction, so both refer to the same database snapshot; all filter values remain parameterized.
- Event Core catalogue GET now returns `{ items, total, limit, offset }` through the snapshot-consistent page operation.
- Local Admin BFF catalogue allowlist now admits the already-supported `offset` and `projectId` parameters; unknown and duplicate query keys remain rejected by the existing proxy validation.
- Local Admin catalogue browser now requests 50-row pages, shows total/page navigation, resets to the first page when search/status/project filters change, and exposes a project filter for properties.
- Added repository count, Event Core response-contract and BFF query-forwarding tests. These tests are authored but not executed under the current January verification freeze.

Still open in the same catalogue slice:
- Buyer matching's manual property selector, deal booking selector and calendar property selector still request their initial bounded result set (100 rows). They need their own search/page interaction or a shared scoped picker before claiming that every buyer-journey selection surface is unbounded.
- Project filter's option list is currently loaded with the existing 100-project request; very large project directories need their own paging/search treatment.
- Browser back/forward currently restores catalogue kind/query/selected record; page and project filter persistence need to be added and accepted.
- No runtime, browser, test runner, GitHub Actions, PostgreSQL, migration or deployment was run.

This is source implementation progress, not acceptance or production readiness.

## 10. Shared paginated property picker implementation (2026-12-11)

The three buyer-journey selection surfaces now use one shared Local Admin property-picker implementation:
- Buyer matching manual shortlist add: remote search, available-only scope, 25-row pages, append pagination, selected property ID submission.
- Deal booking: same remote picker, optional legacy unlinked booking remains supported; selected property supplies canonical `propertyId` and `projectId`.
- Calendar showing: same picker in multi-select mode; selected property IDs are submitted as an array.
- Picker selection state is kept separately from the result page, so paging/search does not discard selected items. Changing buyer lead resets the buyer picker; successful booking/showing clears the relevant selection.
- Removed the previous eager first-100 property catalogue reads from these three selection surfaces.

The shared picker calls the existing authenticated BFF catalogue route with `q`, `limit=25`, `offset` and `status=available`. It relies on the filtered `total` response established in the previous slice.

Remaining: project filter option list in the main catalogue is still initially bounded to 100; page/filter browser-history persistence for the main catalogue remains open. Search is issued on input and is sequence-guarded against stale responses. No frontend/runtime/test execution was performed; this is source-level implementation only.

## 11. Source implementation update — catalogue and showing feedback (2026-12-11)

This section supersedes the earlier open-status statements in sections 5–7 where they conflict with the implementation recorded below.

### Catalogue/picker status

- Main catalogue pagination is implemented across Event Core repository → HTTP → Local Admin BFF → Local Admin UI.
- The repository page operation returns rows and filtered total in one `REPEATABLE READ READ ONLY` transaction.
- Main catalogue UI uses 50-row pages, total/page navigation and project/status/search filters.
- Buyer matching, deal booking and calendar showing use the shared available-only property picker with remote search and 25-row append pagination.
- Selected property IDs are retained independently of the visible page; calendar supports multiple selections and booking resolves canonical project ID from the selected property.

Remaining catalogue limitations:
- Main catalogue project-filter options are still loaded with a bounded 100-project request.
- Main catalogue page offset and project filter are not fully represented in browser back/forward state.
- Source implementation is not runtime acceptance.

### Showing feedback status

A source-level implementation now adds a dedicated feedback action to completed held showings in the calendar. It is shown only to the event's responsible agent. The form captures:
- constrained reaction: interested / considering / not interested / wants another showing;
- interaction direction;
- buyer impression, objections and comments on the showing's linked properties;
- required next task and due date.

The form reuses `POST /api/crm/leads/:leadId/interactions` with `calendarEventId`. Event Core already derives actor/contact identity, verifies lead/showing identity, held/completed/elapsed status and responsible-agent ownership, and atomically writes the event-linked interaction, next task, audit and workflow outbox. No new table or migration was added.

The first increment stores property-specific remarks in the interaction notes while the canonical property set remains derived from the showing. Structured per-property ratings and objection taxonomy are deliberately deferred. No-show continues to use its separate event-linked recontact task; it does not create a fabricated interaction.

Contract: `docs/architecture/KEY_OS_SHOWING_FEEDBACK_AND_NEXT_ACTION_CONTRACT_2026-12-11.md`.

### Remaining buyer-journey gaps

1. Calendar: UI now surfaces the `truncated` warning when the combined feed reaches 500 records. Cursor/range pagination remains open.
2. Matching: score remains a coarse five-group match percentage; matched/unmatched/not-evaluated rationale is not yet returned.
3. Main catalogue project option list and browser-history persistence remain open.

### Verification boundary

- Source code and documentation only.
- No tests, GitHub Actions, PostgreSQL, browser automation, workers or deployment were run.
- Do not mark the buyer journey accepted or production-ready until the frozen verification gates are reopened and end-to-end acceptance passes.
## 12. Calendar pagination source audit and decision (2026-12-11)

Confirmed source behavior: calendar HTTP loads tasks/interactions/deals and calendar events separately, each source is capped at 500, merges and sorts only by timestamp, then slices the combined list to 500. The UI requests one page/range, shows a truncation warning when the response has 500 rows, but exposes no continuation action. The 42-day range cap is independently enforced. Month/week view previews three events per day; day view renders all returned rows.

This means the existing warning is useful but does not make the calendar complete. The merge ordering is not deterministic for equal timestamps, and a 500-row cap at each source can hide additional events.

Decision: implement a global keyset cursor over `(starts_at,event_type,id)`, shared across both source repositories, with bounded pages (default 100, max 200), strict query validation, BFF forwarding, UI append/deduplication and a reachable final page. Do not merely raise 500 or rely on splitting date ranges.

Contract: `docs/architecture/KEY_OS_UNIFIED_CALENDAR_PAGINATION_CONTRACT_2026-12-11.md`.

No calendar pagination code has been changed in this step. Source-only audit and contract documentation only; tests, Actions, PostgreSQL, browser/runtime, workers and deployment remain unrun.

## 13. Calendar keyset pagination — source implementation (2026-12-11)

The approved global keyset contract is now wired through:
- `crm-calendar-repository.mjs` (tasks, interactions and deals);
- `crm-calendar-event-repository.mjs` (calendar events);
- `crm-http.mjs` (strict query validation, cursor scope validation, merge and next cursor);
- `event-core-auth-proxy.mjs` (BFF query allowlist);
- Local Admin `app.js` (100-row pages, append/dedupe, deterministic client ordering, load-more action and stale-request protection).

The shared tuple is `(starts_at,event_type,id)`. SQL normalizes timestamp comparison/order to millisecond precision to match JavaScript Date cursor precision. Both source repositories fetch at most `limit + 1` (maximum 201) rows; HTTP merges the two bounded windows and emits a next cursor only when another merged row exists. Cursor scope is bound to the exact date range and assignee filter. Existing repository-level row authorization and the 42-day maximum remain unchanged.

The former independent/final 500-row caps and timestamp-only merge are removed. Month/week view still previews three events per day, with the day-opening control providing access to the full selected day after pages are loaded.

Static source review confirmed that both repository cursor predicates and limits are present, HTTP emits `nextCursor/hasMore`, BFF allows only the documented pagination parameters, and UI supports continuation and stale-request suppression. This was not a runtime test.

No tests, GitHub Actions, PostgreSQL, browser automation, workers or deployment were run. Calendar and Buyer Journey remain NOT_ACCEPTED pending end-to-end verification.

## 14. Buyer matching explainability — source audit (2026-12-11)

Audited the canonical `buyer-matching-repository.mjs`, catalogue repository, migrations 023/024, runtime composition, HTTP routes, BFF allowlist and Local Admin rendering.

The subsystem is genuinely wired into the first-slice runtime: requirement GET/PUT, suggestions GET and shortlist POST/PATCH routes are present, BFF routes are allowlisted, and Local Admin displays the requirement, suggestions and shortlist. Requirement and shortlist mutations use transactions and audit events.

However, matching is not yet a trustworthy explainable recommendation:
- SQL calculates equal-weight matches across only city, district text, budget, rooms and area. UI displays only “N из M”.
- No per-criterion evidence/value/reason is returned.
- Missing property values are counted as non-matches instead of unknown.
- Requirement captures property type, payment methods, mortgage preference and desired move-in, but inventory has no corresponding fields and suggestions do not evaluate these criteria.
- District matching is a substring search against free-text project address.
- Ranges and city/district contribute score but do not filter; zero-match inventory can still appear in the recommendation list.
- No explicit must-have/preferred semantics or weighting exists.
- Suggestions are limited to 20 in the UI / max 50 in API and have no continuation contract.
- No dedicated buyer-matching repository test file was found in the candidate server test directory; catalogue tests exist. No tests were run.

Decision: preserve the existing requirement, catalogue and shortlist domains; add a pure deterministic explanation evaluator and a versioned per-criterion response. Unknown and unsupported must be separate from mismatch. Do not infer mandatory constraints from filled fields. Keep solvency, mortgage approval and purchase probability outside the matching score.

Contract: `../architecture/KEY_OS_BUYER_MATCHING_EXPLAINABILITY_CONTRACT_2026-12-11.md`.

Static audit only. No tests, Actions, PostgreSQL, browser/runtime, workers or deployment run. Matching explainability remains NOT_ACCEPTED.

## 15. Buyer matching explainability — first source slice implemented (2026-12-11)

Added a pure evaluator and wired it into the existing buyer-matching repository response. Each returned suggestion now carries per-criterion evidence and reason codes for city, free-text district, budget, rooms and area, plus explicit unsupported states for property type, payment methods, mortgage preference and desired move-in. Missing inventory values are unknown, not mismatches. Score is versioned as `buyer-fit-v1`, calculated only from evaluable criteria, and accompanied by coverage and counts. SQL pre-ranking no longer penalizes missing inventory values for the supported fields. Local Admin exposes expandable explanations and data-quality warnings; zero-match suggestions are visibly not recommendations.

A focused evaluator test file was added but not executed.

Still open: canonical district IDs, missing inventory attributes, required/preferred semantics and weights, candidate continuation/pagination, and runtime acceptance. The current UI still requests only 20 suggestions (API maximum 50); it is not yet a complete searchable inventory result set.

Contract: `../architecture/KEY_OS_BUYER_MATCHING_EXPLAINABILITY_CONTRACT_2026-12-11.md`.

No tests, Actions, PostgreSQL, browser/runtime, workers or deployment were run. Buyer matching remains NOT_ACCEPTED.

## Current-main implementation boundary — 2026-12-24 (G154)

This trace is a static snapshot of feature/key-os-phase2-won-milestone-ui. Its statement that buyer matching, catalogue, calendar/showing, booking and deal lifecycle repositories are composed into one handler, with matching BFF/UI paths, describes that branch only. Current main composes the first-slice CRM runtime; buyer intake, catalogue, buyer matching and selected CRM commands are present, but calendar/showing, developer booking, deal lifecycle, deal document register and Finance workflows are not composed into current first-slice runtime or mounted as CRM HTTP/BFF/UI routes. Active migration manifest is 001–025: base key_deals migration 011 is active; lifecycle 026/061, calendar 035/036 and deal document register 066 remain deferred. The current-main Buyer-to-Commission matrix, Main Implementation Catalog and Release Control govern capability status. The buyer-to-commission flow in this branch trace is a target process, not accepted E2E. No code, route, schema, policy or runtime changed.


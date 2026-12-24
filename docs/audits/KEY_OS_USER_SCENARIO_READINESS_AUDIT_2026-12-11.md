# KEY OS — user-scenario readiness audit

**Audit date:** 2026-12-11  
**Repository:** `nivsuvorov-wq/Agency`  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Audited commit:** `1640fdb89b10317a9c476b62069217d6873d36a9`  
**Audit type:** static source, route, UI, manifest and architecture-document inspection. No runtime, browser, database, migration, test or deployment execution was performed.  
**Release state:** `INTERNAL_ONLY`.

## 1. Executive conclusion

KEY OS has moved beyond a collection of isolated backend experiments: the active Event Core entrypoint now composes employee authentication, CRM repositories and the CRM HTTP handler. The server source includes substantial domain functionality for leads, contacts, tasks, calendar events/showings, catalogue inventory, buyer matching, booking, deal lifecycle, attachments and analytics.

However, **the current repository does not yet demonstrate an integrated, usable agency CRM**. The principal blocker is no longer simply the absence of backend code. It is the gap between the Event Core API and the Local Admin client:

- Local Admin contains two distinct client paths: the legacy local-demo workspace and a substantial authenticated Event Core CRM workspace in `public/app.js`. At startup, the client checks `/api/runtime`; it calls the demo `loadAll()` only when the Event Core proxy is disabled. After successful authentication, it listens for `keyos:authenticated` and calls `loadCrmWorkspace()`.
- When the Event Core auth proxy is enabled, Local Admin disables the demo API and forwards an explicit allowlist. It already covers the core agent journey (leads, contacts, generic records, catalogue, buyer matching, shortlist, tasks, calendar/showings, booking, deal lifecycle, metadata, saved views and attachments) and has explicit analytics, KPI, operations-overview, marketing-spend and finance route families. The finance family was just added as 12 individually constrained route patterns; execution remains unverified.
- The authenticated CRM workspace in `app.js` contains role-aware UI implementations for lead management, generic CRM records, catalogue, buyer matching, calendar/showings, deal booking/lifecycle, analytics, KPI, operations, finance, marketing, automation, notifications and attachment review. A static trace of the 110 `crmRequest()` call sites found one additional missing BFF route: agent-created no-show recontact tasks. That exact POST route is now allowlisted and covered by a proxy test. The proxy module was rebuilt from a clean single-definition source snapshot and rechecked to contain one route registry and one exported proxy function; the earlier duplicate-definition corruption is not present in the current branch file. This is source-level UI coverage; no section has been browser-accepted in this audit.
- The authenticated panel copy in `index.html` was updated to say that the CRM workspace is loading; the actual event listener in `app.js` starts it after authentication.

Consequently, a successful login is not evidence that an agent can complete the sales journey. The client-to-Event-Core integration exists in source, but route coverage, database migrations, runtime configuration, role-based browser flows and end-to-end acceptance remain unverified. The principal remaining gap is verifying every traced call's complete request/response contract and then performing integration acceptance, not absence of a CRM interface. The first pass over all `crmRequest()` call sites has been completed; the discovered recontact-task gap is fixed in source.

**The next development priority must be the integrated user-facing vertical slice, not further expansion of the capability registry or another architecture abstraction.**

## 2. Evidence and status vocabulary

Statuses below describe evidence in the audited source tree, not operational certification.

- `SOURCE_PRESENT` — implementation code exists in the candidate.
- `API_PRESENT` — a corresponding Event Core HTTP route is present.
- `CLIENT_PARTIAL` — some BFF/proxy or client support exists, but not a complete user flow.
- `CLIENT_MISSING` — no corresponding working Local Admin UI flow was found.
- `MIGRATION_PENDING` — migration source exists, but application to a database was not verified; for the showing slice, the implementation note explicitly says it has not been applied.
- `RUNTIME_UNVERIFIED` — no runtime/browser/database execution was performed in this audit.
- `DEFERRED` — intentionally not part of the immediate MVP.

The old 2026-11-01 estimate of approximately 40% MVP readiness is not reused as a current score: it predates the recent Event Core runtime composition and the subsequent domain slices. A new percentage would require a weighted acceptance matrix and execution evidence, not a guess from file counts.

## 3. Core agency journey — scenario-by-scenario

| Business scenario | Event Core source | HTTP / integration | Local Admin client | Current assessment |
|---|---|---|---|---|
| Employee login and MFA | Login, session, MFA and principal-resolution modules exist; active Event Core server composes the auth runtime | Login/MFA handlers are mounted; CRM handler is passed to the HTTP server | Login UI dispatches `keyos:authenticated`; `app.js` starts `loadCrmWorkspace()` | Source-level integration present; runtime/browser acceptance unverified |
| Lead intake | Lead ingress, manual lead and lead repositories exist | CRM lead routes and external form webhook path exist | Authenticated CRM workspace renders scoped leads and lead details; lead creation is wired in the client | Source/UI present; real inbound provider and end-to-end acceptance unverified |
| Lead assignment / reassignment | Assignment runtime and scoped lead repositories exist | Assignment route is in Event Core and in the BFF allowlist | Manager UI renders assignment controls and agent directory | Source/UI present; role acceptance unverified |
| Contact management | Contact scope repository and generic CRM record support exist | Contacts and generic records are exposed by Event Core and allowlisted by the BFF | Generic CRM record browser and contact record widgets are present in `app.js` | Source/UI present; full route coverage and acceptance unverified |
| Tasks and follow-up | Scoped task repository, task commands, lead interaction follow-up and calendar foundations exist | Task collection, detail and status routes are in the BFF allowlist | Agent task workspace, task calendar/Kanban and interaction follow-up UI exist | Source/UI present; browser acceptance unverified |
| Developers / projects / properties | Dedicated catalogue repository supports list/create/update and inventory statuses | Dedicated catalogue routes are in Event Core and allowlisted by the BFF | Manager catalogue UI exists in `app.js` | Source/UI present; CRUD acceptance and inventory concurrency tests pending |
| Buyer requirements and property matching | Buyer-matching repository supports requirement data, shortlist items and suggestions | Buyer-matching, suggestion and shortlist routes are in Event Core and the BFF allowlist | Lead workspace includes buyer requirements, matching suggestions and shortlist UI | Source/UI present; matching quality and complete flow unverified |
| Showings | Calendar-event repository was extended for showing purpose, accountable agent, attendance and linked reaction | Calendar event and attendance routes are in Event Core and the BFF allowlist; migrations 054/055 exist | Calendar/showing UI and attendance controls exist in `app.js` | Source/UI present; migrations explicitly pending and browser acceptance unverified |
| Booking / inventory reservation | Deal command repository creates canonical booking and reserves available inventory transactionally | Lead-to-deal booking route is composed in Event Core and allowlisted by the BFF | Manager deal workspace includes booking controls and canonical property selection | Source/UI present; transactional database acceptance unverified |
| Contract signed / won milestone | Deal lifecycle repository and lifecycle migration family exist | Deal lifecycle route is composed in Event Core and allowlisted by the BFF | Deal record workspace includes lifecycle timeline/actions | Source/UI present; status model still needs reconciliation with the approved developer/legal boundary |
| Sales, agent and management analytics | Sales analytics, KPI, operations, marketing and finance read models are composed | Analytics sales/marketing/widgets, KPI agents/plans/performance, operations overview, marketing spend and finance routes are explicitly allowlisted | Corresponding analytics, KPI, operations, marketing and finance UI code exists | Source/UI present; metric semantics and finance transaction acceptance remain |
| Secure attachments | Attachment repository, private storage adapter and scanning/review logic exist | Attachment routes are in Event Core and BFF allowlist | Record attachments and manager review UI exist in `app.js` | Source/UI present; storage/scanner configuration and lifecycle acceptance pending |
| Workflow automation | Many workflow contracts, repositories and migrations exist | Some automation endpoints exist | No proven end-user automation authoring/operations journey | Freeze generic expansion; not a prerequisite for the first sales cycle |
| Avito / external publication | No complete publication integration established | No approved live provider integration | No UI | Deferred by owner |

### 3.1 Lead-to-booking journey

The canonical journey should be:

`Заявка → Квалификация → Требования покупателя → Подбор → Избранное → Показ → Результат показа → Повторное действие → Бронирование → Подписание договора → Won`

The source tree contains significant backend and client pieces of this chain, and the authenticated workspace exposes many of them. However, the journey is not yet proven as one coherent working flow. In particular:

1. Buyer requirements, shortlist and suggestions are represented in the lead workspace; their full interaction with real inventory has not been browser-accepted.
2. Showing logic is an extension of existing calendar events and interactions, and calendar/showing controls are present in the client; the latest migrations remain unapplied.
3. Booking is a transactional repository command with manager-side UI controls; transaction behavior still needs database acceptance.
4. Contract lifecycle is present in backend code, but its detailed status model needs to respect the owner-approved boundary: the developer's legal function handles legal preparation and registration; KEY OS tracks the agency's commercial progress and operational handoff, not a duplicate legal department.

## 4. Critical integration findings

### 4.1 Event Core is composed, but composition is not product acceptance

The active `server.mjs`:

- creates the employee login runtime;
- creates the first-slice CRM runtime using the same PostgreSQL pool;
- passes `crmRuntime.handleCrmRequest` into `createKeyHttpServer`.

This corrects older repository documentation that described the CRM handler as unmounted. It establishes source-level runtime composition only. It does not prove that the current environment has all required configuration, migrations, valid employee bootstrap data, reachable storage, browser compatibility or successful end-to-end behavior.

### 4.2 Local Admin has two modes; authenticated CRM client is already implemented in source

The Local Admin manifest still identifies the active storage as local JSON and marks production as disconnected. Its server has two modes:

- Without Event Core proxy configuration: the local JSON demo API is active.
- With Event Core proxy configuration: the demo API is disabled and only explicit auth/CRM proxy routes are forwarded.

The browser application checks `/api/runtime` and calls the legacy demo endpoints only in local-demo mode. With the Event Core proxy enabled, it waits for the authentication event and then starts `loadCrmWorkspace()`. The authenticated panel copy now correctly says that the CRM workspace is loading. Treat the CRM UI as implemented source that still needs route-by-route contract verification and runtime/browser acceptance.

### 4.3 The BFF allowlist is narrower than the Event Core API

The proxy currently includes explicit routes for the core agent sales journey: login/MFA, leads, contacts, generic records, catalogue, buyer matching, shortlist, tasks, calendar/showings, booking, deal lifecycle, metadata, saved views, attachments, automation and notifications. A follow-up change added read-only analytics, KPI, operations overview and marketing-spend routes.

The finance route family has now been added explicitly: overview, deals, unreconciled movements, expenses and expense payments, agent compensation and summary, commission allocations and payouts, commission bases, receipts and reconciliation. A static pass over the 110 client `crmRequest()` call sites then found the missing `POST /api/crm/calendar/events/:id/recontact-task` route. Event Core already implements it for agents with CSRF verification, a dedicated action authorization check and a strict payload allowlist; the BFF now exposes only that exact POST path, and the proxy test covers CSRF, method and query rejection. A second static comparison of the observed client URL templates against the rebuilt route table found no further unmatched client paths. This establishes path coverage only; method/query combinations, request/response payload semantics and role-specific behavior still require acceptance.

The same trace found saved-view contract defects: the client uses `PUT /api/crm/saved-views?defaults=1&objectKey=...`, `PATCH /api/crm/saved-views?id=...` and bodyless `DELETE /api/crm/saved-views?id=...`. The BFF had omitted `PUT`, rejected mutation query strings and required a body for `DELETE`. It now permits query parameters only for `PUT`, `PATCH` and `DELETE` on this exact route, with method-specific key sets: `PUT` accepts only `defaults/objectKey`, `PATCH` and `DELETE` accept only `id`, and `GET` accepts the server-supported read keys. It permits bodyless `DELETE` while still requiring JSON bodies for `POST`, `PATCH` and `PUT`. The Local Admin HTTP adapter was also changed to skip JSON parsing for a bodyless `DELETE`; its existing auth-proxy integration test now asserts that the request reaches the upstream Event Core with no body or content type. The attachment UI uploads directly to a presigned object-storage URL, while the old Local Admin CSP allowed `connect-src 'self'` only. Local Admin now accepts an optional comma-separated `KEY_OS_ATTACHMENT_UPLOAD_ORIGINS` list of exact HTTPS origins and adds only those origins to `connect-src`; wildcards and non-HTTPS origins are rejected. The auth-proxy integration test asserts the configured origin is present and no wildcard is added. The object-store bucket still needs matching CORS configuration for the browser origin, `PUT` and `content-type`.

A subsequent integrity review found that the proxy source itself had accumulated duplicated module sections and truncated calendar route declarations during earlier scripted edits. The file was restored from a clean single-module revision and the complete allowlist was rebuilt as 79 one-line, exact route declarations. The repaired file now has one `CRM_ROUTES` declaration, one `LOCAL_HOSTS` declaration and one `createEventCoreAuthProxy` export; the attendance, response and recontact-task routes are each complete and non-duplicated. This was a source-integrity repair, not a runtime validation; no tests or Actions were run.

Do not solve this by opening a broad `/api/crm/*` proxy wildcard. Every finance route is constrained by path, method and query-key allowlist; all mutations still require the BFF CSRF token. Event Core independently enforces manager role, finance action authorization, mutation verification and payload validation. Proxy tests now cover the six finance read routes, seven finance mutations, saved-view default assignment, update and bodyless deletion, method-specific query-key rejection, analytics/KPI/marketing routes, and the agent recontact-task route with invalid methods, query parameters and missing CSRF. The Local Admin auth-proxy integration test also covers bodyless `DELETE` through the HTTP server. Tests were authored but not run.

### 4.4 Agent and manager workspaces exist in source but are not yet acceptance-proven

The authenticated renderer in `public/app.js` already generates role-aware screens for:

- agent daily work and personal pipeline;
- lead qualification and buyer requirements;
- property search, matching and shortlist;
- calendar and showing outcomes;
- booking and deal progress;
- manager assignment, catalogue maintenance and team oversight;
- operational and sales analytics.

The remaining gap is not creating these screens from scratch; it is validating each route through the BFF, checking data contracts and completing browser acceptance.

## 5. Domain and scope issues to reconcile before UI implementation

### 5.1 Deal lifecycle is more elaborate than the approved operating boundary

The current lifecycle repository declares statuses including document preparation/request/receipt, handoff to developer, mortgage approval, contract preparation, contract signed, registration, completed and cancelled.

The owner-approved boundary is narrower: the developer's legal structure handles legal document preparation, signing arrangements and registration. KEY OS should record the agency's operational handoff, status, responsible employee, dates and commercial outcome. It must not become a second legal system or legal-document approval platform.

Before building screens around every lifecycle status:

- keep `contract_signed` as the commercial `won` milestone;
- keep registration/completion as later external milestones where the agency needs visibility;
- reduce legal-process statuses to the minimum operational handoff facts genuinely needed by the agency;
- do not create an agency-side legal approval queue;
- store document evidence only when the agency legitimately needs a copy, using the existing private attachment pipeline.

### 5.2 Showing design reuses the correct existing aggregates

The showing slice deliberately extends calendar events and interactions instead of introducing a second showing, task or activity store. That is directionally correct. Showing UI and attendance controls are now present in `app.js`; migrations 054/055 remain unapplied and the slice is not runtime-verified. Analytics and manager on-behalf reaction correction remain acceptance items.

### 5.3 Capability Registry v2 is not a blocker for the first usable workflow

The v2 registry and safe metadata projection are architecture infrastructure. They are not yet wired to Local Admin and do not deliver an agent-facing capability. Keep them stable; do not expand them until the real client integration exposes a concrete need.

### 5.4 Generic workflow runtime remains frozen

The repository contains a large workflow contract and migration surface, but the roadmap itself records that an end-to-end generic CRM workflow handler has not been proven operational. Do not spend the next phase adding triggers, providers, steps or generic workflow metadata. The first sales journey can be delivered through explicit domain commands and existing tasks/calendar records.

## 6. Readiness gates

| Gate | Required evidence | Current audit status |
|---|---|---|
| Canonical backend ownership | Event Core is the only CRM write/persistence owner | Source-level composition present |
| Employee identity and session | Login/MFA, trusted principal, active-user lookup, revocation and failure handling verified | Source present; runtime acceptance not performed |
| API surface | Required routes exist with authorization, scope and mutation protection | Explicit client-facing BFF routes now include finance; complete UI-to-handler trace and runtime acceptance remain |
| Agent UI | Agent can complete the entire core journey without demo APIs or manual database work | Not met |
| Manager UI | Manager can assign leads, maintain catalogue and inspect team pipeline | Not met |
| Database | Required migrations applied in order and rollback/recovery understood | Not verified; recent showing migrations explicitly pending |
| End-to-end behavior | Browser acceptance with synthetic users and data across agent/manager roles | Not performed |
| Data security | No cross-agent leakage; field/action scope and attachment isolation verified | Source controls exist; current end-to-end proof not performed |
| Operations | Backup/restore, monitoring, retention, deployment, secrets and incident process | Not established by this audit |
| Production approval | Explicit owner approval after release gates | Not approved; `INTERNAL_ONLY` remains |

## 7. Recommended implementation order

This is the order that most directly converts the existing backend into a usable product.

### P0 — Make the canonical CRM visible and usable

1. Freeze capability-registry expansion and generic workflow work.
2. Preserve the existing role-aware authenticated CRM workspace; do not create a parallel UI.
3. Complete an exact UI-to-Event-Core-to-BFF route matrix for the first sales cycle, including methods and query keys.
4. Add only missing allowlist entries after confirming the Event Core handler's own validation, authorization and mutation checks.
5. Run the existing agent/manager UI against synthetic accounts and a disposable database when test/runtime capacity is available.
6. Fix only the concrete data-contract, navigation, loading/error and transaction defects revealed by acceptance.

### P1 — Complete the commercial lifecycle and manager operations

1. Reconcile deal lifecycle statuses with the developer/legal handoff boundary.
2. Surface signed-contract confirmation as the `won` milestone and keep later registration/completion facts distinct.
3. Complete the UI-to-Event-Core-to-BFF route trace for all manager sections, then verify finance transaction semantics, analytics metrics and role enforcement.
4. Connect operational analytics only after the underlying event definitions and UI flows are stable.

### P2 — Acceptance and operational readiness

1. Restore test execution only when the Actions quota is available and the owner authorizes it.
2. Apply migrations only in a disposable, approved acceptance database first; record exact migration order and results.
3. Perform browser acceptance with synthetic manager and agent accounts.
4. Verify data isolation, mutation protection, attachment scanning/storage and rollback.
5. Keep the product `INTERNAL_ONLY` until the owner explicitly approves the release gates.

## 8. Immediate next deliverable

The next implementation should be **close the verified client-to-BFF gaps and accept the existing authenticated CRM workspace**, not create a second workspace or another metadata endpoint.

A suitable first acceptance slice is:

- manager creates or receives a lead and assigns it;
- agent opens the lead, qualifies the buyer and records requirements;
- agent sees matching available properties and saves a shortlist;
- agent schedules a showing and records the result;
- agent records follow-up;
- manager confirms booking, which reserves canonical inventory;
- deal appears in the manager's pipeline with a clear pending-contract / signed-contract outcome.

The existing UI should be exercised against Event Core commands and repository contracts. Add only exact BFF route patterns that the UI needs, with method and query-key constraints; never replace the allowlist with a broad wildcard. Any missing domain command should be implemented narrowly where this scenario proves it is needed.

## 9. Evidence paths inspected

- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/server.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/first-slice-crm-runtime.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-http.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/employee-login-runtime.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/authz.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/real-estate-catalog-repository.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/buyer-matching-repository.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/deal-repository.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/deal-lifecycle-repository.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/054_crm_showing_integrity.sql`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/055_crm_showing_recontact_tasks.sql`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/manifest.json`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/src/server.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/src/event-core-auth-proxy.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/public/index.html`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/public/app.js`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/public/auth-ui.js`
- `docs/research/KEY_OS_SHOWING_IMPLEMENTATION_SLICE_2026-12-12.md`
- `docs/research/KEY_OS_BOOKING_TRANSACTION_LIFECYCLE_AUDIT_2026-12-11.md`
- `docs/architecture/KEY_OS_DONOR_IMPLEMENTATION_MASTER_ROADMAP_2026-12-12.md`

**Verification disclaimer:** This audit did not run unit tests, GitHub Actions, PostgreSQL, migrations, browser checks, deployment or production access. All implementation claims are source-presence claims unless explicitly stated otherwise.


## Current-main and owner-decision correction — 2026-12-24

This 2026-12-11 readiness audit is a historical scenario assessment, not the current work order or current product rule. The following statements above are superseded:

1. **Booking/inventory ownership:** the proposed scenario says “manager confirms booking, which reserves canonical inventory.” This conflicts with the explicit owner decision. The developer owns availability and reservation confirmation; KEY OS records developer-confirmed booking evidence and manages agency-side deal progress. KEY OS must not reserve, hold, lock, release or independently guarantee a property/unit. A showing is not a reservation. Availability is informational and freshness must be represented honestly.
2. **Current source wiring:** Event Core now composes employee login and first-slice CRM handlers, but calendar/showing, booking/deal-lifecycle, attachments, Finance and generic workflow remain unmounted or source-only/deferred as recorded in the current Implementation Catalog. The full buyer-to-commission journey in this audit is not a connected, accepted user workflow.
3. **Next deliverable:** the old recommendation to close UI/BFF gaps and immediately accept the workspace is not an active task order. Release Control is the sole current work order; no tests, Actions, runtime, browser, PostgreSQL, migration or deployment may be started unless the active Release Control item and owner authorization explicitly permit it.
4. **Status:** historical INTERNAL_ONLY labels in this dated audit are superseded as current status by PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Public repository visibility does not imply production readiness or authorize real customer data.

The audit's unmet acceptance observations (database migration application, browser end-to-end behavior, security, operations, backup/restore and production approval) remain useful historical evidence and are not marked passed by this correction. No booking, reservation, availability, role, permission or business policy is changed.

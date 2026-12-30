# KEY OS — UI → BFF → Event Core caller matrix

**Date:** 2026-12-12  
**Branch:** \`feature/key-os-phase2-won-milestone-ui\`  
**Status:** STATIC SOURCE TRACE / PARTIAL CONTRACT MATRIX  
**Product:** \`INTERNAL_ONLY\`

## 1. Scope and evidence

This pass enumerated Local Admin CRM request call sites in:

- \`candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/public/app.js\`
  - source SHA: \`8ca61339c6191f00d9f8b06a0220d2b6efcf5f20\`
- \`candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/src/event-core-auth-proxy.mjs\`
  - source SHA: \`00e69b68d811fb84f73c10e2ab1357f09357e111\`
- \`candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-http.mjs\`
  - source SHA: \`216501d596fa83437c1c23485cc6a6e909500b93\`
- \`candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/http-server.mjs\`
  - source SHA: \`80e2128bd6c7d41a4f5137c27ae7aa783d4afe0a\`

The UI file has more than 100 CRM request call-site occurrences. The list below groups source line locations by API family; a single line can contain multiple requests, and shared helper/function declarations are not API calls. Dynamic path and query construction means this is not yet a complete typed contract catalogue.

## 2. Static route-family crosswalk

The BFF source declares 85 CRM route-pattern entries with explicit method and query-key allowlists. The following UI families were matched against corresponding BFF patterns and Event Core handler branches at source level.

| UI feature / route family | UI source lines | BFF allowlist family | Event Core handler trace | Static result |
|---|---:|---|---|---|
| Current employee / agents | 2391, 2405 | \`/me\`, \`/agents\` | \`crm-http.mjs\` trusted principal and agent read branches | MATCHED |
| Leads list/detail/create/update | 2376, 2415, 2498, 2919, 3508, 3471 | \`/leads\`, \`/leads/{uuid}\`, \`/leads/{uuid}/details\` | lead list/create/detail/update branches | MATCHED |
| Lead assignment | 2931, 2960–2962 | \`/leads/{uuid}/assignment\` GET/POST | assignment preview/command branches | MATCHED |
| Lead timeline / relations / interactions | 1592, 1643, 3041, 3256, 3544 | timeline, relations, interactions | timeline/relations/interactions branches | MATCHED |
| Buyer requirements / matching / shortlist | 1712, 1716, 3181, 3188, 3194 | buyer-matching GET/PUT, suggestions, shortlist POST/PATCH | buyer matching and shortlist branches | MATCHED |
| Contacts and contact-linked leads | 2984 | contacts search, contacts/{uuid}/leads | contact search/read branch | MATCHED |
| Tasks and task status | 2409, 2739, 3565, 3589 | tasks list/detail/status | task read/status branches | MATCHED |
| Catalogue developers/projects/properties | 303, 325, 328–329, 3204, 3217 | catalog list/detail | catalogue list/create/update branches | MATCHED |
| Generic record lists/details/columns/relations | 521, 568, 604, 3230 | records list/columns/detail/details/relations | generic record branches | MATCHED |
| Saved views and defaults | 461, 523, 525, 983, 985, 999, 1028, 1046, 1059, 1061, 2723, 3602, 3613 | saved-views with method-specific query allowlist | saved-view GET/POST/PATCH/PUT/DELETE branches | MATCHED |
| Metadata, fields, page layouts, widgets | 522, 610–611, 620, 1732, 1791, 1802, 2508, 2510, 2536, 2540, 3364, 3377, 3400, 3432, 3453 | metadata objects/fields/values/page-layout/widgets/page-widgets | metadata handler branches | MATCHED |
| Calendar and event management | 887, 2025, 2804, 2817, 2846, 2863, 3068 | calendar list/events/event detail/attendance/response/feedback/recontact-task | calendar event, attendance, response, feedback and recontact branches | MATCHED |
| Attachments and document review | 589, 2157, 2559, 2572, 3280, 3290 | attachments list/review-queue/review/download/upload-intents/complete | attachment list/intent/complete/download/review/delete branches | MATCHED |
| Deals and lifecycle | 3317, 3339 | lead deals, deal lifecycle | canonical deal create/list and lifecycle branches | MATCHED |
| Deal document register | 660–686, 783–805, 3850–3875 | deal document-items collection/detail/transitions/attachments | document register list/detail/create/transition/link branches | MATCHED AFTER BFF FIX; regression test authored, NOT_RUN |
| Notifications | 2036, 2600 | notifications GET/POST | notification list/read branch | MATCHED |
| Automation | 2053, 2605, 2611, 3080, 3089 | policies/workflows/preview/run/automation notifications | policy/workflow/run branches | MATCHED |
| Finance | 1904, 3104, 3111, 3121, 3129, 3140, 3149, 3159 | overview, commission-bases, movements, reconcile, compensation allocations/payouts, expenses/payments | finance overview and command branches | MATCHED |
| Analytics / operations / KPI / marketing | 1823, 1919, 2046, 2107, 3095, 3166 | analytics widgets/marketing, operations overview, KPI agents/plans/performance, marketing spend | corresponding read and command branches | MATCHED |
| Global search | 1475 | \`/search\` | search handler branch | MATCHED |

**Meaning of MATCHED:** the visible UI route family and its observed HTTP verb(s) are represented by a BFF allowlist pattern and a corresponding Event Core handler branch. This does not certify request-body schema compatibility, response-field compatibility, successful authorization, or runtime behavior.

## 3. Method and query review

- The observed UI verbs are represented by the BFF method sets for the route families above, including the method-dependent saved-view operations.
- Saved views intentionally use query keys by method: GET supports \`id/objectKey/defaults\`, PATCH supports \`id\`, PUT supports \`defaults/objectKey\`, DELETE supports \`id\`.
- The generic record-list UI constructs paging, filtering, sorting, grouping, custom-column and related-column query keys; the BFF allowlist includes those keys.
- Calendar list uses \`from/to/assigneeId/limit/cursor\`; the BFF allowlist includes those keys.
- Catalogue collection GET uses `limit/offset/q/projectId/developerId/status/externalAvailability`; the current BFF and Event Core allowlists both include this complete set.
- Attachment list uses \`parentType/parentId/limit\`; finance and analytics date ranges use \`from/to\`; matching suggestions use \`limit\`.
- The BFF rejects unknown or duplicate query keys and disallows mutation query strings except for explicitly supported method-specific saved-view operations.

No definite UI verb-vs-BFF allowlist mismatch was identified in the statically traced call families in this pass. This is not a guarantee that every dynamic runtime value or every UI state is valid.

## 4. Dynamic construction and contract gaps

The following dynamic segments need explicit typed constraints in the next pass:

1. \`catalog/\${kind}\`: UI \`kind\` must remain one of developers/projects/properties; BFF regex enforces this set.
2. \`records/\${objectKey}\` and \`records/\${key}/\${id}/details\`: BFF constrains object keys to lowercase identifier syntax, but caller-specific supported-object and response projection contracts still need enumeration.
3. \`metadata/objects/\${objectKey}\`: caller uses metadata object keys; BFF constrains syntax, while Event Core owns object/field/role policy.
4. Saved-view PATCH/PUT/DELETE query combinations need exact negative cases for forbidden mixed keys and duplicate keys.
5. The UI caller inventory is not yet linked to every Event Core route branch's injected repository, action policy, SQL predicate, and response projection.

## 5. Confirmed integration lifecycle blockers

- **BFF-01 P0:** Event Core session store has a current-session revocation primitive, but there is no logout HTTP/BFF/UI route. A future logout must revoke the server-side session and expire the host-only cookie; clearing UI state alone is insufficient.
- **BFF-02 P1:** no safe session bootstrap/CSRF rehydration endpoint is exposed. After browser refresh the in-memory CSRF token is lost even if the cookie remains.
- **BFF-03 P0:** request-body schemas and response-field projections have not been compared for every call site.
- **BFF-04 P0:** runtime BFF/Event Core/browser/PostgreSQL acceptance has not been performed.
- **BFF-05 P1:** payload and response-size caps need measurement against intended page-layout, metadata, report and attachment-list sizes.

## 6. Required next pass

For every call site, add a stable row with:
- source file + line + UI feature/action;
- exact resolved path template and HTTP method;
- query keys and allowed values;
- request JSON schema and idempotency/version semantics;
- BFF pattern ID and method/query rule;
- Event Core handler branch and injected command/query repository;
- action policy and record/field scope;
- response schema/projection consumed by UI;
- matching test and evidence status.

Do not infer request/response contracts from route names. Read the actual caller payload, handler validation and repository return shape.

## 7. Verification boundaries

- Static source review only.
- BFF and Event Core tests: authored, **NOT_RUN**.
- No CI/GitHub Actions launched or rerun.
- No PostgreSQL, migrations, browser acceptance, deployment or real data.
- No claim of production readiness or end-to-end operational integration.


## 8. Deal document register caller follow-up — 2026-12-12

A fresh active-branch inspection found that the Local Admin deal card already calls the document register endpoints and renders the manual checklist, but the BFF allowlist did not contain those paths. This meant the browser requests were rejected before reaching Event Core.

Corrected by adding four explicit BFF patterns for collection GET/POST, item detail GET, status transition POST and attachment-link POST. The proxy now has 85 route patterns. The new BFF regression test verifies the five supported calls, requires cookie + CSRF for mutations, and rejects unknown query keys, methods and subpaths.

Current source blobs: Local Admin app.js `8ca61339c6191f00d9f8b06a0220d2b6efcf5f20`; BFF event-core-auth-proxy.mjs `00e69b68d811fb84f73c10e2ab1357f09357e111`; BFF test `event-core-auth-proxy.test.mjs` `79fbbef4d20978dffa6632cdf3696e1f5b848fc4`; Event Core crm-http.mjs `216501d596fa83437c1c23485cc6a6e909500b93`.

Static regex and route-count inspection confirms all four patterns match their intended path templates. The Node test was authored but NOT_RUN. No CI, browser or Event Core runtime request was executed.


## 9. Notification request/response contract follow-up — 2026-12-12

Traced the exact UI contract: `GET /api/crm/notifications?limit=100` consumes `items[]` fields `notification_key`, `title`, `subject`, `message`, `read`, and `created_at`; `POST /api/crm/notifications` sends only `{ notificationKey }` and consumes `{ item }`. Event Core validates GET query keys and limit bounds, rejects unknown POST body fields, runs the mutation integrity guard, and delegates both operations with the trusted principal to `notificationRepository`. The BFF has the matching GET/POST route with `limit` query allowlist and CSRF enforcement on POST.

Added an Event Core HTTP regression test for principal propagation, consumed response shape, strict body/query validation, mutation rejection and unsupported method; added a BFF regression test for GET/POST forwarding, query rejection, CSRF and method denial. Test sources: `crm-http.test.mjs` blob `d5c766e4189d85cfafa7b481d407f9daafb38b64`; `event-core-auth-proxy.test.mjs` blob `b2b2bc11603202b3014ba1228773fc1e8d5dff89`. Both authored, **NOT_RUN**. This closes a source-level test gap only; it does not prove notification repository SQL scope or browser/runtime behavior.


## 10. Notification repository SQL-scope follow-up — 2026-12-12

Static review of `crm-notification-repository.mjs` confirms that the derived inbox is assembled from parameterized queries. Agent-specific sources bind the trusted actor ID for lead/task assignment history, task assignment, workflow recipients, calendar invitations/reminders, first-response signals and showing follow-up. Manager-wide task-due, first-response and showing signals use explicit role-derived boolean scope parameters; task-status notifications are manager-only and restricted to status changes by agent users. Read receipts are selected and written using the trusted actor ID; the schema primary key is `(actor_id, notification_key)`, so read state is per employee.

Runtime composition injects the repository into `createCrmHttpHandler` using the canonical Event Core pool and the agent KPI/operations repositories. This closes the previously open source-wiring question for notifications, but does not prove actual SQL execution or isolation against a live database.

Added `crm-notification-repository.test.mjs` with mocked-pool regression cases for agent-bound query parameters, manager-only team-wide predicates, actor-scoped read receipts, and invalid principal/limit rejection. Test blob: `a21b9f64bfa1fc7d689907203c9251d506cbd96d`. Test authored, **NOT_RUN**. SQL migration `030_notification_receipts.sql` is present; migration application and PostgreSQL acceptance are **NOT_RUN**.

Remaining caveats: the mark-read repository accepts a syntactically valid notification key without proving that the key is currently present in that actor's derived inbox. The receipt is nevertheless written only under the authenticated actor and cannot alter another user's read state. Whether to add an existence check is a product/abuse-hardening choice, not a cross-user data disclosure demonstrated by this review. No runtime or browser isolation claim is made.


## 11. Authenticated logout route — source wiring — 2026-12-12

Added an explicit `POST /api/auth/logout` flow across the browser, Local Admin BFF, Event Core HTTP server and employee-auth runtime. The browser sends an empty JSON object plus its in-memory CSRF token; the BFF requires both the existing session cookie and a syntactically valid CSRF token; Event Core resolves the trusted principal, verifies the session-bound CSRF token and calls `revokeCurrentSession` with that principal's user ID and session hash. The response clears the host-only HttpOnly session cookie using the same Secure/SameSite attributes. The UI clears the in-memory token by reloading only after a successful response.

A missing/expired session is treated as an idempotent logout and receives a cleared cookie. A live session without valid CSRF is rejected without revocation. No caller-supplied user/session identifiers are accepted.

Source blobs: logout handler `e3cfda453af0b3811da0e2e7709a3fa9da0e90ca`; employee auth runtime `e9a0ee02bd13242870666056bdf0aecff0286d29`; Event Core HTTP server `65ae73fc227097c46f876f08f58407be384fbace`; Event Core entrypoint `b6b4eb3979ea02dfc36f91c4b6ecf7445e054ce8`; Local Admin BFF `03ba73bee2ce6746a554908e845b4c8e476f309e`; Local Admin server `9252f1bf5bbb46d85afc78a3501d3aa5f5e08e13`; auth UI `59eea725fb0281976ab9dfe1b37b32f20984eadf`; HTML `64df23c8982fb4270aec7e623dad5a310aaecfc0`; CSS `baff113835e4af81f5024c1ab9d91d040fe3e72a`.

Regression tests authored: `employee-logout-http.test.mjs` blob `cebee5da4b1f6a5e7dabafecff5fd44ac6628c90`; Event Core `http-server.test.mjs` blob `45508e44115ab90b34fc7ff053652716c36d20c9`; BFF `event-core-auth-proxy.test.mjs` blob `341821a4aa3bc05306a4f584df41f44778c95ec1`. All are **NOT_RUN**. This closes the source wiring gap, not runtime acceptance. A browser acceptance check must still prove that the pre-logout cookie cannot authenticate after logout.


## 12. Session restore after page reload — browser CSRF continuity — 2026-12-12

The browser previously held the synchronizer CSRF token only in module memory. A hard reload discarded it while the server correctly retained only its SHA-256 hash, so the existing design could not reconstruct the token. No endpoint can recover that raw token from the stored hash.

Implemented browser continuity without localStorage/sessionStorage: after a successful login or MFA verification, the UI writes the issued CSRF token to a host-only `__Host-key_os_csrf` cookie with `Path=/; Secure; SameSite=Strict` and no Domain attribute. The cookie is intentionally JavaScript-readable; the opaque session cookie remains HttpOnly. On page load in Event Core auth mode, the UI reads and format-validates this CSRF cookie, then calls the existing authenticated `GET /api/crm/me` using same-origin credentials. Only a successful authenticated response restores the workspace and in-memory CSRF token. A missing/invalid/expired session clears the CSRF cookie and returns the user to login. Logout clears both the server session cookie and the CSRF cookie.

The BFF already forwards the browser cookie header to Event Core and the session store ignores the CSRF cookie when resolving the opaque session cookie. All mutations continue to require the CSRF header and Event Core's session-bound hash verifier. The CSRF cookie is not an authentication credential by itself; it is useful only alongside the HttpOnly session cookie.

The UI shows the sign-out control only after a successful login or session restore. Static/integration contract assertions were added to `auth-proxy-mode.integration.test.mjs`, blob `4519b342e3271a878b2346e09ba1b9b1917ad497`. Test **NOT_RUN**. Browser acceptance must verify reload with a live session, reload after server-side expiry/revocation, missing CSRF cookie behavior, and logout/replay. This is source-level continuity, not runtime proof.

### Contact and catalogue read contracts — 2026-12-12

Local Admin contact browser consumes generic record list/detail routes and the contact-leads widget route. BFF rules allow GET on `/api/crm/records/:objectKey`, `/api/crm/records/:objectKey/:recordId`, and `/api/crm/contacts/:id/leads`; the latter has no query parameters. Event Core returns the fixed contact projection and repository-scoped results. Agent contact scope follows current lead assignment; manager generic-record scope is agency-wide and requires an active manager principal.

The contact-leads widget has no pagination contract: Event Core repository returns up to 100 associated leads; the widget renders at most its configured number (default 10). This is a bounded summary, not a complete history. No change was made because expanding the widget's contract is not necessary to resolve the current projection audit.

The catalogue UI reads developers, projects and properties through `GET /api/crm/catalog/{developers,projects,properties}`. BFF permits `q,limit,offset,projectId,status`; Event Core validates them and returns `items,total,limit,offset`. The repository performs item and count queries in one read-only REPEATABLE READ transaction. Property picker loads exact lots and uses the returned project name; status is labelled as informational and no inventory mutation is performed by KEY OS.

Developer phone/email are returned by the repository and rendered in the generic detail projection for both active agents and managers. This visibility is owner-approved by FIELD-05 (2026-12-28) and implemented/recorded by merged PR #399. Phone/email are excluded from dormant global-search match predicates; global search remains unmounted. A dedicated manager contact-detail endpoint remains a separate open UX/API decision.

A truncated catalogue `listPage()` and missing standalone `count()` method were repaired. Repository snapshot/filter-parity tests and added contact-scope regression tests are authored but NOT_RUN. No browser/runtime acceptance is implied.

## 5. Post-gate current-source refresh — 2026-12-12

The matrix above contains historical source hashes and must be read as an earlier static snapshot. A fresh scan after the UI-gate change used these current blobs:

| Component | Current source SHA |
|---|---|
| Local Admin `public/app.js` | `b6fa2f1e0505280409aeb64d395db8197740b0e9` |
| Local Admin `tests/crm-ui-request-sequence.test.mjs` | `d0fa61598e4e8d3fe916b37a627cfb8bfe6f4e59` |
| BFF `event-core-auth-proxy.mjs` | `85db45d0991d0ec46b70d62d3af606958597826e` |
| Event Core `crm-http.mjs` | `c5741b31dabedcffa7544f43c8fe8885432b32e1` |
| Event Core active `server.mjs` | `fa1c628c6ddf0252d1530e1fcecb08eaad9f623f` |

A current textual scan found **125 actual `crmRequest(` invocations** in `app.js` (excluding the helper declaration) and one canonical BFF `CRM_ROUTES` table with **76 route-pattern entries**. This refresh supersedes the older source hashes, route-entry count and callsite line numbers above.

### Mutation route disposition

**Still admitted by BFF and represented by Event Core handlers:**
- Lead create and manager lead-detail update; both use exact lead named actions and strict payload validation.
- Lead interaction/follow-up; `interaction.record_and_followup` and assigned-lead repository scope.
- Calendar event create/update, attendance/correction, attendee response, recontact task and per-property feedback; exact calendar/interaction actions and repository state/participant checks.
- Task status completion/cancellation; exact task-scoped action and immutable ordinary transition graph.
- Deal lifecycle and deal document-register commands; signed-contract confirmation and document-item operations use their approved deal action boundaries.
- Finance commission/expense/movement/reconciliation/compensation/evidence commands; manager-only named actions and repository transaction checks.

**Not admitted as mutation methods by the current BFF and gated in the UI:**
- Assignment/reassignment.
- Saved-view create/update/delete/default.
- Buyer requirement and shortlist writes.
- Lead-to-deal booking.
- Catalogue create/update.
- Attachment upload-intent/completion/review/delete.
- Automation definition/policy writes and run.
- Notification mark-read.
- KPI-plan and marketing-spend writes.
- Metadata schema/relation, field-presentation, page-layout/widget configuration, custom-value and generic record-detail writes.

The BFF remains a route/method containment layer, not a substitute for Event Core authorization. Event Core's active `server.mjs` intentionally mounts ingress/voice only and leaves employee-auth/CRM handlers unmounted. Thus even the BFF-admitted CRM routes are not a live CRM surface in the current candidate configuration.

### UI event-path check

The assignment/reassignment controls are disabled by the central gate. Their legacy delegated handler listens to `change` and attempts `GET /api/crm/leads/:id/assignment` before the POST. The assignment subroute is intentionally absent from the BFF. A capture-phase `change` guard was added so a synthetic/programmatic event cannot reach the old handler. The same source regression test verifies that the guard precedes the delegated listener.

The direct presigned-storage `PUT` in the UI is only reached after the gated attachment upload-intent form; it is not an independent CRM write surface. Auth bootstrap's `GET /api/crm/me` is conditional on `authProxyEnabled`; it is a session/bootstrap probe, while the active Event Core server intentionally leaves that route unmounted. The local demo API is disabled when the auth proxy is configured.

**Disposition:** no other active UI control was found in this static pass that can invoke an intentionally unapproved write handler through ordinary interaction. The assignment event bypass is source-corrected. Original UI screens, forms and handlers remain in place.

Commits:
- UI change-event guard: `8ff78d8e0668ee16b826b22454cb3319e72e90a0`
- UI regression test source: `3d049304c6037baa0496fc75cf904d3395d6d6bd`

Tests and syntax checking are NOT_RUN. No CI, server, database, migrations, browser, deployment or real-data operation was performed. This section is static source evidence only and does not close the full route × role × record × field × action/read-policy matrix or runtime acceptance.

## 6. Exact lead, interaction and deal-document payload/replay refresh — 2026-12-12

Current Local Admin UI source is `fd167c022060b47b02866779bcb640f6e6750e34`; its UI source test is `794700bf2d9c8251adcfa2b927c26a500d66347b`. Event Core HTTP is `c5741b31dabedcffa7544f43c8fe8885432b32e1`; BFF is `85db45d0991d0ec46b70d62d3af606958597826e`.

Exact contract matches:
- Lead create POST payload is within Event Core's strict body allowlist; manager role, mutation-integrity check and `lead.create` / `lead.create_from_existing_contact` are required before repository access. Repository enforces request replay with payload fingerprint and explicit contact selection; no automatic contact merge.
- Lead details PATCH payload uses requestId + expectedVersion + only approved detail fields; manager role, mutation integrity and `lead.update.details` are checked before repository access. Repository replays matching requests and rejects stale versions or changed-payload key reuse.
- Lead interaction POST payload uses the strict `idempotencyKey`, channel/direction/time/outcome/notes/nextTask allowlist. Event Core requires `interaction.record_and_followup` scoped to the lead; the repository atomically writes interaction, next task and audit and verifies payload equality on replay.
- Deal document item attachment-link and transition POSTs match BFF and Event Core allowlists; the repository stores actor-scoped idempotency events and validates same-key payload equality.

UI retry fixes are committed: lead create/details (`914dfc9e`), ordinary interaction key (`ab7d2b4a`) and stable timestamp (`0257cb33`), document attachment/transition keys (`2d443584`). Regression test-source commits: `fb57b0fa`, `3b26ef5e`, `1a6b4c8f`, `9ddc7406`.

The prior §30.26 statement that interaction retry keys were retained was true for the showing-feedback and object-record forms, but not the ordinary `crmInteractionForm`. The latter is now corrected and its timestamp is stable across retry as well.

Calendar create/update remains a separately documented retry-safety gap: requestId is audit-only and the UI rotates it on each submit. Do not infer idempotency from request correlation or optimistic version.

Tests are AUTHORED_NOT_RUN. No parser/syntax check, tests, CI, server, database, migration, browser, deployment or real-data operation was performed.

## 7. Calendar create/update exact caller and replay contract — 2026-12-12

UI callers:
- Create: `POST /api/crm/calendar/events` from the calendar create form.
- Update: `PATCH /api/crm/calendar/events/:id` from showing edit, generic meeting edit and showing completion.

BFF allowlist already includes both routes/methods; no BFF change was needed. Event Core checks mutation integrity and the named action `calendar.event.create` or `calendar.event.update`, plus the existing conditional assignment/complete/cancel actions. Repository performs the resource/role/state checks.

Migration 074 adds the append-only actor/request ledger. The repository hashes normalized payloads, serializes request IDs with a transaction advisory lock, returns stored original results for same-key/same-payload retries and rejects changed command/resource/payload with 409. Update replay occurs before expectedVersion rejection. Create returns HTTP 200 for replay, 201 for a new event.

Local Admin retains keys for identical payloads across retries and page refresh (Web Crypto + sessionStorage path); changed payloads receive a new key and successful commands clear the pending key. The sessionStorage value is only the request ID; the key name includes a SHA-256 payload digest, not raw payload data.

Source tests and a PostgreSQL acceptance assertion module are authored and wired into the isolated acceptance schema. Status is `AUTHORED_NOT_RUN`; no syntax/test/CI/DB/migration/browser/server/deployment run occurred. Attendance and attendee-response replay semantics are not covered by this ledger and remain open. CRM remains unmounted.

## 8. Local Admin direct-transport exception inventory — 2026-12-12

Current `app.js` source `e234cff88d92f3ba2851c1f0530c6c34df1ac4d2` contains 125 actual `crmRequest` callsites (126 textual occurrences including the helper declaration). Current BFF source `85db45d0991d0ec46b70d62d3af606958597826e` has 76 CRM route-pattern entries.

Only four `fetch(` source lines exist: the legacy local-demo request helper (behind the explicit disabled `data-legacy-demo` opt-in), the non-CRM `/api/runtime` mode probe, the `crmRequest` implementation itself, and the signed object-storage upload `PUT`. Upload intent and completion remain same-origin CRM requests through the BFF. No additional direct CRM API fetch, XHR or sendBeacon path was found in this static scan.

Two actual `crmRequest` callers use non-literal route expressions and must be resolved from their fixed route map/conditional branches; the third non-literal textual occurrence is the helper declaration. They are not evidence of an unbounded path. This scan does not establish actual server reachability or browser behavior.

No test, syntax check, CI, server, database, migration, browser or deployment was run. CRM remains unmounted.

## 9. Calendar attendance and attendee-response caller replay contract — 2026-12-12

Existing BFF route/method entries remain unchanged:
- `POST /api/crm/calendar/events/:id/attendance`.
- `POST /api/crm/calendar/events/:id/response`.

Event Core continues to require mutation-integrity verification and the named action `calendar.event.attendance.record` (plus manager correction action when applicable) or `calendar.event.respond`. Repository scope remains responsible-agent-only for agent attendance and attendee-membership-only for response.

Both operations now use the migration-074 actor/request ledger shared with create/update. Attendance replay precedes state/correction/version rejection after scope checks. Response replay precedes scheduled-state rejection after attendee membership checks. Original results are stored and replayed; changed payload reuse conflicts. State, audit and replay record commit atomically.

Local Admin attendee-response and attendance controls use the session-persistent payload-bound request-key helper. Tests are authored and wired into PostgreSQL acceptance; not run. See Release Control §47.37. CRM remains unmounted.


## 10. Current-source correction — calendar replay and dynamic caller closure (2026-12-12)

This section supersedes stale residual statements in §§6–8 where they conflict with the current source and Release Control §§47.40–47.41:
- Calendar attendance and attendee-response are covered by the same migration-074 actor-scoped immutable replay ledger as create/update. Repository, UI request-key, static contract test and PostgreSQL acceptance fixture are all source-present and wired. Execution remains NOT_RUN.
- The current `app.js` has 125 actual `crmRequest` callsites; the BFF has 76 route patterns. The two dynamic path expressions have been resolved: saved-view POST/PATCH are blocked by BFF/UI gates; finance pagination resolves through a fixed map of allowlisted GET routes using only limit/offset.
- Current BFF mutation disposition is authoritative in §5 above: approved interaction/calendar/task-status/deal-document/finance writes remain admitted; assignment, buyer-matching/shortlist, booking, catalogue, attachment, saved-view, automation, notification, KPI, marketing and generic metadata/record writes remain blocked and gated in place.
- The older 85-pattern BFF count, earlier source SHAs, and line references in §§1–4 are historical snapshot evidence only.

The active Event Core server still does not mount employee-auth or CRM handlers. No live route forwarding is claimed. Tests and runtime acceptance remain NOT_RUN.

## 11. Current-main caller reconciliation — 2026-12-14

**This section supersedes earlier callsite counts, source hashes and “CRM unmounted” statements in §§1–10.** Earlier sections remain historical evidence from their respective candidate snapshots.

**Main:** `3d6d360215804f553adcf8559eb8f2dd3d80764e`

| Component | Current blob SHA |
|---|---|
| Local Admin `public/app.js` | `298a0d52cc6342d36a2831484ccddfcc1c1b5ec0` |
| Local Admin BFF `event-core-auth-proxy.mjs` | `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da` |
| Local Admin server `server.mjs` | `c8ed169b618a1cb29562671b5e221e1fff5419f5` |
| Event Core server `server.mjs` | `cf93816b3fa7d04fc5318f3be9e39fa65852f463` |
| Event Core `crm-http.mjs` | `78342539c6dfb989189b54251260a24f052ea433` |
| Event Core `authz.mjs` | `aa21ef6fa2ebbee713ee80c201786bc16d7a2b72` |
| CRM runtime composition | `c86e4663618bb48519ed4fb0397c5236093d2d3e` |

### Current caller and route counts

- Current authenticated Local Admin workspace: **17 direct `crmRequest()` call sites** (excluding the helper declaration).
- Current BFF: **15 explicit CRM route patterns** in one `CRM_ROUTES` table.
- All 17 observed call sites resolve to one of those 15 explicit patterns. Dynamic catalogue create/update share one call site; dependent developer/project reads are separate calls.
- Current call families: `/me`, leads list/create, assignable agents, tasks list/status, lead assignment preview/commit, lead interaction/follow-up, Buyer Matching read/requirement/shortlist, and developer/project/property catalogue read/create/update.
- The previous **125 callsite / 76 pattern** count refers to a different historical Local Admin candidate snapshot and must not be used as current-main counts.

### Current policy crosswalk

- `lead.create`: manager only; purchase-only payload, CSRF and idempotent repository command.
- `lead.assign` / `lead.reassign`: manager only; explicit action authorization, CSRF on commit, locked lead/task version and recipient checks.
- `interaction.record_and_followup`: agent only on currently assigned lead; CSRF and transaction-level owner recheck.
- `task.status.complete` / `task.status.cancel`: current task assignee only; CSRF and ordinary one-way transition graph.
- `catalog.read`: agent and manager. `catalog.manage`: manager only; owner-approved D-05 §17, no delete and no external inventory reservation authority.
- `buyer_requirement.update`, `buyer_shortlist.add`, `buyer_shortlist.update`: agent and manager; agent current-assigned purchase lead, manager agency-wide purchase lead. The owner accepted PR #178's exact role/scope contract before merge; the merged source remains runtime-unverified.
- Named-action authorization, mutation integrity, repository record scope and field projection are independent checks. None substitutes for another.

### Current server composition correction

Current Event Core `server.mjs` creates the employee-login runtime and `createFirstSliceCrmRuntime()`, then injects `crmRuntime.handleCrmRequest` into `createKeyHttpServer()`. CRM and employee-auth handlers are therefore source-mounted in the INTERNAL_ONLY candidate. The Local Admin server proxies the explicit auth/CRM paths when configured; in that mode the legacy demo API fails closed. This supersedes historical statements that the active Event Core entrypoint mounts ingress/voice only and leaves CRM unmounted.

No server was started in this review. Source mounting does not establish successful startup, live session/cookie/CSRF behavior, database acceptance, browser behavior or production readiness.

### Open field and acceptance items

- FIELD-05 is OWNER-APPROVED for the existing catalogue scope: developer phone/email remain visible to active agents and managers as shared business contacts; global-search matching by these fields is prohibited and the search route remains dormant. Do not infer client personal-contact visibility or audit/replay retention approval.
- Buyer Matching action roles/scope are accepted at source-policy level through PR #178, but tests, SQL/JS parity, disposable PostgreSQL and browser/E2E acceptance were deferred.
- Native-field projection, free-text content policy and all response schemas are not fully closed by this caller scan.
- Tests and syntax checks are `NOT_RUN` in this revalidation. No Actions, PostgreSQL, migration, server, browser, deployment or production operation was performed.



## Current-main notification and calendar route correction — 2026-12-24

This correction supersedes the earlier candidate-snapshot Notifications row and §10's claim that `crm-notification-repository.mjs` is injected into the current runtime. The current-main source re-read establishes:

- `first-slice-crm-runtime.mjs` does not import or construct `crm-notification-repository.mjs` or the calendar-event repository.
- Current `crm-http.mjs` has no `/api/crm/notifications` or calendar route family and no notification repository injection point.
- Current Local Admin BFF `event-core-auth-proxy.mjs` has no notification/calendar allowlist; current Local Admin `app.js` has no notification or calendar UI.
- `crm-notification-repository.mjs` remains source-present, with query/read-receipt logic, but source presence does not make its GET/mark-read contract mounted.
- `background-worker.mjs` does register `calendar.meeting_reminder.v1`, but the handler writes to `key_calendar_reminder_notifications`, whose migration 036 remains deferred; the canonical calendar event/attendee schema in migration 035 is also deferred. The handler therefore does not establish a valid current-main end-to-end reminder path.
- The reminder handler creates an in-app database row only; no email/push provider delivery is implemented in this path.

**Correct current-main disposition:** Notifications inbox/read-receipt API and UI = **SOURCE ONLY / NOT MOUNTED**; calendar API/UI = **NOT MOUNTED**; reminder handler = **REGISTERED IN WORKER SOURCE / SCHEMA PREREQUISITES DEFERRED**; external notification delivery = **NOT IMPLEMENTED / NOT ACCEPTED**. Earlier branch route/field/role traces remain useful historical source evidence only.

No route, BFF, UI, repository composition, migration, test, Actions, database, worker, provider or deployment was changed or executed.

## Current-main notification route correction — 2026-12-24

This correction supersedes notification route/caller claims in the historical snapshot sections above.

- Current `first-slice-crm-runtime.mjs` does not construct or inject `createCrmNotificationRepository`.
- Current `crm-http.mjs` does not accept a notification repository dependency and does not recognize `/api/crm/notifications` as a CRM path.
- Current Local Admin BFF has 15 explicit CRM route patterns; none is a notification route. The current authenticated workspace has 17 direct `crmRequest()` call sites; none calls a notification endpoint.
- The source repository and its actor-scoped read-receipt primitive remain in the candidate tree, but repository presence and historical UI/BFF route maps do not establish current-main availability.
- Calendar reminder handler and queue sources are separately present, but calendar routes/repository are not composed into the current first-slice runtime and calendar/reminder migrations are outside active manifest 001–025.

**Disposition:** notification inbox, mark-read and calendar reminder UX are **NOT CURRENT-MAIN ROUTES / NOT UI-WIRED / NOT ACCEPTED**. Do not rely on the historical notification GET/POST contract as an available API. External email/push/SMS/messenger delivery is not implemented. No source, route, BFF, UI, schema, policy or data was changed; static review only.


## Current-main notification route and status correction — 2026-12-24

The §10 notification-repository SQL-scope follow-up is a static analysis of source code, not evidence that the notification repository is mounted in current main. Current `first-slice-crm-runtime.mjs` does not compose it; current `crm-http.mjs` has no notification read/receipt route; Local Admin BFF/server/app.js expose no notification route or inbox UI.

The source repository references calendar/workflow/receipt tables outside active manifest 001–025 (calendar 035/036 and workflow 032 are deferred; `key_notification_receipts` is not defined by the active migration set). The meeting reminder worker handler is registered but requires deferred calendar/reminder schema and has no active calendar producer; it writes an in-app row only, not email/push/provider delivery.

The old `INTERNAL_ONLY` product label in the 2026-12-12 header is historical. Current status is PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. This correction does not change the traced CRM caller matrix, permissions or source; no server, browser, test, database or worker was run.


## Current-main contact caller and route correction — 2026-12-24

The earlier contact-browser section describing generic record list/detail routes and a contact-leads widget is a historical caller snapshot, not the current Local Admin UI/BFF surface.

- Current Local Admin `app.js` calls the lead/task/catalogue/Buyer Matching paths; it has no `/api/crm/contacts`, `/api/crm/records` or `/api/crm/contacts/:id/leads` caller and no dedicated contact workspace.
- Current Event Core `crm-http.mjs` exposes only `GET /api/crm/contacts/:id`; `GET /api/crm/contacts` returns 404. No generic `/api/crm/records` or contact-leads widget route is mounted.
- The direct contact-detail route delegates to `getContactForAssignedLead`; the repository requires an active agent and an assigned lead and returns minimized contact fields. The route is Event-Core-only and is not in the Local Admin BFF allowlist.
- The current UI displays contact fields within an agent's lead detail. Manager lead views withhold contact fields; no manager contact-detail route is available.
- The route does not explicitly invoke the named `contact.read.via_assigned_lead` action key. Repository role/SQL scoping exists, but D-05 action wiring remains a consistency gap.

Do not infer a contact workspace or manager contact browser from the historical caller matrix. No route, role, permission, UI or source was changed.

## Current-main generic record and relation caller correction — 2026-12-24 (G134)

The earlier feature-branch sections describing generic record browser, contact-leads widget and record relation UI are not current-main callers. Current `app.js` has no verified authenticated call path for `/api/crm/records`, `/api/crm/leads/:id/relations`, `/api/crm/records/:object/:id/relations` or `/api/crm/contacts/:id/leads`; current BFF allowlist has no corresponding route patterns. Current Event Core HTTP does not dispatch these routes.

The source repositories and related query helpers remain isolated; their relation schema files are deferred under `sql/deferred/pr151/`, outside active manifest 001–025. Do not treat generic record pages, contact-linked leads, relation widgets or relation filters as user-facing current-main features. Do not widen BFF or UI access before owner-approved contact PII, row-scope, mutation-audit and migration gates are resolved. No caller, BFF route, UI or source was changed.

## Current-main contact relationship reader correction — 2026-12-24 (G134)

The G133 contact route/caller correction is extended to cover linked-record repositories:

- Active `first-slice-crm-runtime.mjs` composes `contact-scope-repository.mjs` only. It does not construct `lead-relations-scope-repository.mjs` or `crm-record-scope-repository.mjs`.
- Current `crm-http.mjs` exposes no generic `/api/crm/records` or contact-leads route. The direct Event Core contact-detail route remains absent from the BFF allowlist and current UI callers.
- Manager lead list/detail omit contact ID and direct contact fields. Agent task projection includes linkable `contact_id`/`lead_id`, but task assignee visibility does not grant contact or lead detail access.
- The uncomposed lead-relations repository has a manager branch returning contact PII, interaction notes and task descriptions. The uncomposed generic record repository has manager-wide contact projections and related contact field projections. Neither is a current caller/API capability; both are unsafe to wire without owner-approved manager and native/free-text field policy, named action gates and complete SQL scope/field-projection acceptance.

**Disposition:** current first-slice caller matrix remains unchanged; dormant relationship/query sources are NOT_MOUNTED / NOT_BFF_EXPOSED / NOT_UI_CALLED. Historical generic record/contact widget caller descriptions remain design or branch provenance only. No caller, route, BFF, UI or policy was changed.

## Current-main global search caller correction — 2026-12-24 (G137)

The historical caller-table row for global search is superseded. Current Local Admin `app.js` has no authenticated global-search caller or interaction-result navigation; BFF `CRM_ROUTES` has no `/api/crm/search` pattern; current Event Core `crm-http.mjs` does not recognize or dispatch that route; first-slice runtime does not compose the search repository. Global search is **SOURCE_ONLY / NOT_MOUNTED / NOT_BFF_OR_UI_WIRED**.

The dormant interaction test `crm-global-search-interactions.test.mjs` expects two UI patterns absent from current app.js. Its source assertions are mismatched and unrun. The repository's manager branch is broader than current contact/task/interaction read policy and includes interaction notes in result subtitles. Do not restore the historical UI route from branch-era source without policy, field-projection, BFF and acceptance reconciliation.


## Current-main first-slice caller correction — 2026-12-24 (G174)

This correction supersedes the older §10/§11 statements that assignment, Buyer Matching writes or other current first-slice mutations were blocked at the BFF. Current main source re-read shows:

- Local Admin app.js calls assignment preview GET and commit POST; BFF CRM_ROUTES explicitly allows GET/POST for the assignment path; Event Core crm-http and assignment runtime enforce manager role, lead.assign/reassign, CSRF and transactional lead/task version/recipient scope.
- Local Admin app.js calls interaction POST; BFF allows POST; Event Core checks interaction.record_and_followup and mutation integrity for the assigned lead, then atomically writes interaction, next task and audit. No interaction GET route is exposed.
- Buyer Matching requirement POST, shortlist POST and shortlist PATCH are BFF/UI/Event Core-wired and use PR #178 owner-accepted actions with agent assigned-purchase-lead / manager agency-wide purchase-lead scope. Runtime/PostgreSQL/browser acceptance remains NOT_RUN. Buyer Matching GET still lacks a separate named read action.
- Catalogue create/update and manager manual lead create are also in the current explicit BFF allowlist under their existing owner-approved actions.
- Current main supersedes this older login-only summary: Local Admin BFF now allowlists POST login and logout; Event Core dispatches logout; auth-ui exposes sign-out and session restoration. MFA remains deferred and its UI scaffolding is unreachable. Contact list remains 404; contact detail is not allowlisted. Calendar/showing, deal/document, Finance, attachments, workflow and global search remain outside the current BFF route family. Source wiring is not runtime/browser acceptance; tests remain NOT_RUN.

Treat the current 15-pattern BFF route array, current crm-http, app.js and current Local Admin Route Contract Matrix as controlling. This is source/caller evidence only; no tests, browser, runtime or PostgreSQL acceptance was executed. No source, route, BFF, UI, action or permission changed.

## 8. Current-main catalogue route refresh — G249 (2026-12-25)

**Snapshot:** application-source tree at main `46f9df61b44d4b256ac7651a6949423700bba159`; this addendum is documentation-only.

- Current Event Core route blob: `crm-http.mjs` `78342539c6dfb989189b54251260a24f052ea433`; catalogue repository `real-estate-catalog-repository.mjs` `c38551a3b3eca2f28321aec28105c1ce346ba8d3`.
- Current Local Admin BFF `event-core-auth-proxy.mjs`: `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da`; current UI `public/app.js`: `6d307723149e45587b94b9a38478612254d819e3`.
- Both Event Core and BFF collection-read allowlists accept `limit`, `offset`, `q`, `projectId`, `developerId`, `status`, and `externalAvailability`. The current UI actively sends query, pagination and external-availability filters; `developerId` is accepted at the API boundary even where the current UI does not expose a dedicated filter.
- Catalogue reads are `agent`/`manager` plus `catalog.read`; create/update are manager-only, require `catalog.manage` and mutation verification; item updates use an optimistic version; no DELETE route is exposed.
- Property records carry `source_kind`, `source_label`, `source_note`, `availability_checked_at`, and `price_checked_at`. Available status requires a check timestamp; unknown availability and absent price clear stale verification timestamps. The UI explicitly describes availability as an external observation, not a KEY OS reservation.
- Remaining contract gap: no age/TTL rule converts an old `available` observation into a visibly stale state. The UI renders source/check timestamps and current status but does not calculate staleness from elapsed time. Do not present this as live inventory or reservation confirmation.
- Test evidence is authored only: Event Core catalogue HTTP/repository/contract tests; Local Admin proxy allowlist, catalogue BFF integration and UI request-sequence tests. The BFF integration test directly exercises developer GET/POST only; it is not full all-kind/property-update coverage. No browser acceptance was run.
- Source hashes for the key authored tests: `real-estate-catalog-http.test.mjs` `a99553f4d00243f78c10fb8bb06a62b5d30a51ca`; `real-estate-catalog-repository.test.mjs` `83062a04bbb90afe41e41ec001625ee0118a0e68`; `real-estate-catalog-contract.test.mjs` `5964071c23e71b48ae83bacd9dd36fdbda8e0a64`; `event-core-auth-proxy.test.mjs` `11237bca97315dd386e1d9dc2b84a44ff498cd44`; `catalogue-bff-http-integration.test.mjs` `9c9cc1ba914ee269252b4feae928bd08dc862e0b`; `catalog-ui-request-sequence.test.mjs` `6c15589b97314e25edcf2ecc8347227e46a1ee98`.

**Evidence boundary:** static source and test-file inspection only. No tests, Actions, PostgreSQL, browser, provider or deployment operation was run.
## 13. Current-main source reconciliation — 2026-12-25

- **D-05 lead reads:** current `crm-http.mjs` checks `lead.read.agency` for managers and `lead.read.assigned` for agents before lead list/detail repository access. `first-slice-crm-runtime.mjs` passes `authRuntime.authorizeAction`; missing/denied/throwing policy fails closed. Focused HTTP tests are authored, NOT_RUN.
- **Login/logout/session restore:** Event Core employee-auth runtime returns the logout handler; `server.mjs` injects it; `http-server.mjs` dispatches `POST /api/auth/logout`; Local Admin BFF proxies login/logout. The browser issues and reads host-only `__Host-key_os_csrf`, restores a live session through `GET /api/crm/me`, and exposes sign-out. The opaque session cookie remains HttpOnly; logout clears both cookies. Auth/session/BFF/UI contract tests are authored, NOT_RUN.
- **Catalogue and reassignment UI:** Local Admin `app.js` now owns catalogue request sequence and discards stale responses; the focused catalogue sequence test matches the current renderer/loader. Manager reassignment UI now includes a lead-specific preview, mandatory reason, explicit recipient per open task, expected versions and idempotency request ID; a dedicated contract test is present. The older `lead-list-request-sequence.test.mjs` still contains obsolete source markers and is not valid evidence.
- A-12/A-14–A-16/A-24/A-44/A-48/A-49 remain NOT_RUN. No test, Actions, server, browser, PostgreSQL, migration or deployment acceptance is claimed. PR #213's D-05 hunk and PR #216's reassignment UI are overlapping with current main; preserve their Draft state until unique deltas are reconciled.

## G256 — current-main authentication lifecycle and UI request ownership (2026-12-25)

- Auth BFF allowlist now includes `POST /api/auth/logout` alongside password login. Logout is a CSRF-protected mutation for a live session; the BFF forwards the session cookie, CSRF header and both Set-Cookie clearing values. MFA routes remain deferred/404.
- Reload restoration uses the host-only `__Host-key_os_csrf` bootstrap cookie and authenticated `GET /api/crm/me`; the UI stores the token only in memory after the server confirms the current session/role. The session cookie remains HttpOnly; the CSRF bootstrap cookie is Secure, Path=/, SameSite=Strict, host-only and session-bound by the server-stored hash.
- Local Admin manager UI now calls the existing assignment preview/command routes for reassignment. Each open task requires an explicit recipient; reason, expected lead/task versions and idempotency are sent through the existing API. PR #216 was not merged; its UI behavior was ported to main.
- Catalogue UI request ownership is now sequence-based with immutable filter/workspace snapshots; stale responses cannot publish state. The focused test is aligned with the actual renderer/loader.
- Source and focused test files are present, but all focused tests remain NOT RUN. No browser, HTTP, PostgreSQL, Actions or production acceptance is claimed. Gate A A-01–A-49 remains NOT RUN.


## Superseding current-main auth and field-projection routes — 2026-12-28

This section supersedes earlier route/status statements in this matrix where they conflict with the current-main implementation. It does not activate deferred route families.

### Auth BFF allowlist

- `POST /api/auth/login`, `/api/auth/logout`, `/api/auth/first-login/change`, and `/api/auth/employees`.
- Admin-only `POST /api/auth/employees/:username/temporary-password` reissue and `POST /api/auth/employees/:uuid/deactivate` deactivation.
- Reserved MFA enrollment/verification, public activation/reset delivery, contacts, generic records, global search, attachments, calendar, workflow automation, deals, Finance and marketing remain outside the active allowlist.

### Privacy-sensitive projections

- **TASK-FIELD-01:** PR #402 is merged at `5e0a1eaed06b7bdc86540cec0e7de9bc51b697cf`. Agent task list/detail, task-status mutation responses and agent lead-relations summaries expose fixed `task_type: follow_up` only; they do not return/render free-text `task.title`. D-07 is unchanged (task executor OR current linked-lead owner); no manager task summaries were added.
- **FIELD-05:** PR #399 is merged. Developer phone/email remain visible in existing catalogue detail scope to active agents/managers, but are excluded from dormant global-search matching. No client personal-contact visibility is implied.
- **Employee deactivation:** owner-approved admin-only route is mounted and passed the Chromium/PostgreSQL lifecycle acceptance recorded in Release Control. This does not create public activation/reset delivery or a general employee directory.

The exact merge and focused-CI evidence, inherited broad-suite comparison and release boundary are recorded in the active Release Control. Broad inherited suites remain visible; focused acceptance does not imply full regression or production readiness.


## Owner-approved admin employee directory — 2026-12-30

- Add `GET /api/auth/employees` to the auth BFF allowlist as an authenticated, read-only admin request. A valid session cookie is required; CSRF is not required for GET. The exact path accepts no query string at the BFF boundary.
- Event Core resolves the authoritative principal, requires active role `admin` and named action `auth.employee.directory.read`, then invokes the dedicated directory projection.
- Response allowlist is exactly `id, username, displayName, active, activatedAt` for agent accounts. Inactive agent accounts remain visible. Email, phone, passwords, tokens, sessions, role details and audit payloads are excluded.
- Row deactivation uses the already mounted `POST /api/auth/employees/:uuid/deactivate` route, including existing CSRF, named-action, rate-limit and atomic revocation/audit controls.
- No other user-management actions are introduced. PR #473 merged as `ca34cc7800017c5bfe3e1b005c54cb0aec3d271d`. Exact-head Event Core/PostgreSQL 16/Chromium/Local Admin acceptance and scoped contracts passed; broad-suite comparison found zero new failure identities across six suite/runtime pairs. Post-merge main run `52757360706` passed Event Core PostgreSQL 16/runtime-role acceptance and structured comparison found zero new failure identities across six suite/runtime pairs. Broad suites remain baseline-red.


## 9. Admin employee directory auth route — PR #473 current-main addendum — 2026-12-30

This addendum supersedes the older static snapshot above for the employee-directory management surface. It does not convert the historical CRM route-family inventory into a complete current route catalogue.

| UI action | Local Admin BFF | Event Core | Authorization / projection | Evidence |
|---|---|---|---|---|
| Admin agent directory list | `GET /api/auth/employees`; exact auth route allowlist; requires session cookie; query strings rejected at BFF; read-only forwarding, no CSRF mutation token | `employee-directory-http.mjs` mounted GET; accepts only a single bounded `limit` (1–100), default 100 | Active `server-session` admin principal; named action `auth.employee.directory.read`; repository independently rechecks active admin, server-session method, UUID principal and session-hash format. SQL selects only agent rows and projects `id, username, displayName, active, activatedAt`; inactive agents are included. | PR #473 exact-head focused Event Core/PostgreSQL 16/Chromium/Local Admin acceptance run `52756899557`; scoped read-route contract run `52756899598`; Local Admin auth proxy/UI run `52756899695`; post-merge main run `52757360706`. |
| Temporary password reissue from selected row | Existing authenticated CSRF-protected POST route, username path segment | Existing `employee-provision-http.mjs` reissue action | Existing named `auth.employee.temporary_password.issue`; one-time temporary secret behavior unchanged | Existing employee credential focused acceptance; PR #473 reuses this route, no new credential semantics. |
| Deactivate selected row | Existing authenticated CSRF-protected POST route keyed by employee UUID | Existing employee-deactivation handler and transactional repository | Existing admin-only policy, self-deactivation and last-active-admin protections; sessions/tokens/challenges revoked atomically with audit | PR #471 focused PostgreSQL concurrency acceptance; PR #473 Chromium integration exercises directory action. |

**Negative/privacy boundaries**
- Directory read is not exposed to unauthenticated, manager or agent principals; action-policy denial and authorization-adapter failure fail closed before repository access.
- BFF rejects unknown query parameters before upstream forwarding; Event Core independently rejects unknown, duplicate or out-of-range query values. Local Admin's common API response writer also applies `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: no-referrer` and frame/CSP protections; Event Core's directory response independently applies no-store/nosniff/no-referrer. Event Core HTTP dispatch requires a bodyless request and enforces a 1 KiB body bound.
- The response schema rejects malformed repository projections; only the five allowlisted fields are serialized. Email, phone, password hash, token, session, IP, User-Agent and audit payload are not returned.
- No manager/admin directory, role change, reactivation, account deletion, credential reveal, activation/reset delivery or general audit reader is introduced.
- Exact-head source-tree broad-suite comparator reported zero new failure identities across six suite/runtime pairs. Broad inherited Event Core (71) and Local Admin (46) failures remain; this does not establish full-suite green or production readiness.

**Current disposition:** PR #473 merged at `ca34cc7800017c5bfe3e1b005c54cb0aec3d271d`; post-merge focused PostgreSQL/runtime-role acceptance and structured baseline comparison passed. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

## Current-main D-08 contact-route authorization disposition — 2026-12-30

This addendum supersedes the earlier sentence above that called the missing `contact.read.via_assigned_lead` invocation a D-05 consistency gap. The controlling D-05 / Gate A decision is narrower: D-08 contact visibility is an owner-decided scope invariant implemented by `contact-scope-repository.mjs`; Gate A explicitly says not to add a separate named action absent a new owner decision. The route is Event-Core-only, not BFF-allowlisted and has no current Local Admin UI caller. It is not a user-facing first-slice journey and does not create manager contact access.

Current source/test evidence:
- `crm-http.mjs` validates GET, UUID and query shape, then delegates to `getContactForAssignedLead`; no contact list/search route is dispatched.
- `contact-scope-repository.mjs` independently requires an active agent and parameterizes the contact ID and actor ID; SQL requires an `EXISTS` lead currently assigned to that actor and returns only the minimized contact projection.
- `crm-http.test.mjs` verifies repository delegation, rejects unsupported query/list and malformed IDs before repository access, and verifies manager contact read denial.
- `contact-scope-repository.test.mjs` verifies assigned-lead SQL predicate, minimized fields, rejection of malformed IDs/non-agent/inactive principals before query, and no record outside assigned-lead scope.

**Disposition:** no action-key addition, route widening or code change is justified. Keep the route Event-Core-only and not BFF/UI exposed. Manager contact-detail UX/API remains the separate owner decision FIELD-04. This is a source/test-contract disposition, not a new runtime acceptance claim.
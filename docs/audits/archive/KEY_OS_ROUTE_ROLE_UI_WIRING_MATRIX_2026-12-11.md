# KEY OS — route × role × UI wiring audit

**Date:** 2026-12-11  
**Repository:** `nivsuvorov-wq/Agency`  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Status:** STATICALLY_TRACED / ACCEPTANCE_NOT_RUN  
**Scope:** current-branch `crm-http.mjs`, `authz.mjs`, `first-slice-crm-runtime.mjs`, selected repositories and Local Admin `public/app.js`. No test, CI, browser or PostgreSQL execution.

## 1. Executive findings

1. The authenticated CRM HTTP handler is composed and mounted in the active Event Core runtime. Local Admin uses a same-origin `crmRequest()` wrapper with `credentials: 'same-origin'`, a CSRF token for non-GET requests and JSON response handling.
2. The security model has two distinct layers: named action authorization (role capability) and SQL/repository record scope. Both must be traced for each write.
3. Task status transition composition passes `statusTransitionPolicy: async () => true`. This is **not by itself a bypass**: the task repository independently enforces the hard-coded agent-only `open → completed/cancelled` transition graph and current task assignee predicate under `FOR UPDATE`. Keep the explicit callback, but do not mistake it for the actual policy.
4. A concrete Local Admin rendering defect exists in the showing creation form: the manager-only responsible-agent conditional is embedded literally inside the HTML string rather than evaluated as JavaScript. The form will render raw `+ (manager ? ...)` text and will not produce the manager assignment selector. This is a source-confirmed UI defect; browser acceptance was not run.
5. The role set contains `agent`, `manager`, `admin`, and `operations`, but the first-slice action policy has no capabilities for `admin` or `operations`. Most domain repositories accept only agent/manager. These roles fail closed in many paths, but their intended product permissions are not defined by the reviewed policy.
6. Matching, shortlist, calendar, attendance, property feedback, deal lifecycle, finance, catalogue, metadata, saved views and attachments all have HTTP route families. This audit confirms static dispatch and selected repository enforcement, not end-to-end user acceptance.

## 2. Role model and policy

### Named action policy (source: `src/authz.mjs`)

| Action | Agent | Manager | Admin | Operations |
|---|---:|---:|---:|---:|
| `lead.read.assigned` | yes | no | no | no |
| `lead.read.agency` | no | yes | no | no |
| `lead.create` / `lead.create_from_existing_contact` | no | yes | no | no |
| `lead.update.details`, `lead.assign`, `lead.reassign` | no | yes | no | no |
| `interaction.record_and_followup` | yes | no | no | no |
| `calendar.event.create/update/complete/cancel` | yes | yes | no | no |
| `calendar.event.assign` | no | yes | no | no |
| `calendar.event.attendance.record` | yes | yes | no | no |
| `calendar.event.attendance.correct` | no | yes | no | no |
| `calendar.event.recontact_task.create` | yes | no | no | no |
| `task.status.complete/cancel` | yes | no | no | no |
| `deal.contract.confirm_signed` | no | yes | no | no |
| `finance.*` listed first-slice actions | no | yes | no | no |

The named action map is not the whole access model. Repositories separately enforce record ownership, assignment, state and field visibility. Some routes also use explicit role checks before calling the named action authorizer.

## 3. Route and repository matrix

| User journey / API family | UI source path | HTTP guard | Repository scope / invariant | Static disposition |
|---|---|---|---|---|
| Current user `GET /me` | workspace bootstrap | trusted principal required | server session resolves active user | WIRED |
| Leads list/detail | Local Admin CRM workspace | manager uses agency list; all other roles sent to assigned list | lead repository requires agent for assigned scope, manager for agency scope | AGENT/MANAGER paths; admin/operations fail closed in repository |
| Lead create/contact search | lead creation UI | manager + mutation integrity + named create action | manual lead repository validates identity/idempotency | WIRED for manager |
| Lead assignment/reassignment | lead assignment UI | mutation integrity; manager-only assignment runtime and target agent validation | assignment transaction and task handoff/version checks | WIRED; runtime concurrency NOT_ACCEPTED |
| Lead timeline / relations | lead record page | authenticated route | scoped timeline/relations repositories | SOURCE_PRESENT; verify every related record scope |
| Buyer requirements / matching | buyer record page | GET/PUT routes; mutation integrity for save | buyer matching locks lead; manager or responsible agent; canonical requirement and shortlist operations | WIRED at source; browser and SQL acceptance NOT_RUN |
| Shortlist add/update | buyer record page | mutation integrity | matching repository checks lead scope and selected property identity/state semantics | SOURCE_PRESENT; owner-approved transition matrix still governs |
| Interactions + follow-up | lead record page | mutation integrity + `interaction.record_and_followup` | assigned lead pre-read plus repository repeats ownership under row lock; interaction and next task atomic | AGENT-only by action policy; nextTask currently mandatory |
| Calendar list | calendar UI | authenticated route; agent cannot supply manager assignee filter | calendar repository scopes agent/manager data | SOURCE_PRESENT |
| Calendar event create/update/complete/cancel | calendar UI | CSRF/mutation integrity + named action; assignment and transition actions checked separately | event repository validates responsible agent, dates, version, status and concrete showing lots | SOURCE_PRESENT; browser acceptance NOT_RUN |
| Calendar attendance | calendar UI | mutation integrity + attendance action; manager correction action required | repository checks event status/end and correction reason | SOURCE_PRESENT |
| Per-property feedback | calendar UI | mutation integrity + `interaction.record_and_followup` | feedback repository accepts only active responsible agent; completed/held/ended showing; property must be linked; history/idempotency | AGENT/responsible-agent path only; matches repository policy |
| Task read/status | task list and calendar | read via assigned task methods; status mutation requires named task action | repository only agent; reads assignee OR current lead owner; writes only current task assignee under row lock; hard-coded open→completed/cancelled | SOURCE_PRESENT; status callback true is redundant, graph remains authoritative |
| Real-estate catalogue | catalog/property picker | GET authenticated; create/update manager-only + mutation integrity | repository validates agent/manager; writes are manager-only at HTTP | SOURCE_PRESENT; source freshness absent |
| Deal creation | lead deal action | manager-only + mutation integrity | createDeal authorizer manager and booking agent must equal current lead responsible agent | SOURCE_PRESENT; no inventory reservation side effect |
| Deal lifecycle / signed milestone | deal record page | mutation integrity; signed evidence payload validated | repository checks lead/deal scope; contract_signed is manager-only via injected callback; transition graph in repository | SOURCE_PRESENT; signed-evidence attachment and lifecycle acceptance open |
| Finance | finance workspace | manager-only + named finance actions + mutation integrity on writes | finance repositories enforce manager and accounting validations | SOURCE_PRESENT; reconcile with CFO Cockpit still open |
| Analytics / KPI / operations | dashboards | authenticated route; role-specific scope expected in repositories | multiple read-model repositories | SOURCE_PRESENT; metric and role-scope acceptance open |
| Saved views | record browser | mutation integrity on writes; repository validates agent/manager, personal/team ownership | personal/shared view ownership rules in repository | SOURCE_PRESENT; UI acceptance open |
| Metadata/custom fields/relations | record pages / settings | manager for schema/config; agent custom field values only for leads | object-field repo validates active agent/manager and assigned lead scope; relation repo enforces relation and record scopes | SOURCE_PRESENT; broad matrix and object-by-object acceptance open |
| Attachments | record pages | mutation integrity for upload/review/complete/delete; read uses parent scope | attachment repo checks lead/contact/deal/property parent access; writes to property attachments manager-only; scanner required for completion | PARTIAL; storage defaults disabled, scanner/storage config and browser acceptance open |
| Workflow automation | automation settings | route and repository paths exist | repository composition does not prove producer→dispatcher→worker→effect | NOT_OPERATIONALLY_ACCEPTED |

## 4. Confirmed UI wiring and defect

### Same-origin CRM request wrapper

Local Admin `crmRequest()`:
- uses `fetch(path, { credentials: 'same-origin', cache: 'no-store' })`;
- adds `x-csrf-token` for every non-GET request;
- refuses mutations if the auth runtime has no CSRF token;
- maps 401/403/503 errors to user-facing messages.

This confirms a UI-to-HTTP request wrapper, not an external BFF/proxy layer. The active Event Core server mounts the CRM handler directly.

### Showing creation form defect

In `apps/local-admin/public/app.js`, `renderCrmCalendar()` constructs `createForm`. The string contains this literal fragment:

```js
... +propertyPicker+'</div> + (manager ? '<label>Ответственный агент...
```

The manager conditional is inside the quoted HTML string. JavaScript therefore does not evaluate it. The form will display the conditional source text and will not render the manager-only responsible-agent selector. This contradicts the intended manager create flow and the backend's `responsibleAgentId` support.

**Disposition:** P1 UI defect. Correct the string concatenation in a separate implementation change, then do browser acceptance when an approved browser environment is available. Do not silently change assignment semantics.

### Showing edit form

The dedicated edit modal is present and:
- preloads linked properties;
- supports multiple properties across projects;
- caps selection at 20;
- rejects empty selection;
- sends `expectedVersion` and request ID;
- is only offered for scheduled, not-yet-started showings.

Its static path reaches `PATCH /api/crm/calendar/events/:id`. Browser acceptance remains NOT_RUN.

## 5. Specific role-scope observations

- `admin` and `operations` are valid principal roles, but there is no first-slice action policy for them. Do not grant them manager access by inference. Decide whether to define capabilities or keep them intentionally denied in this MVP.
- Lead detail/list dispatch sends any non-manager to agent methods; repository rejects admin/operations. This is fail-closed but implicit. A clear route-level denial would improve clarity.
- Task repository itself is agent-only. Manager/admin/operations cannot use assigned task reads or status mutations through these methods.
- Catalogue GET is available to active agent/manager; writes are manager-only.
- Per-property feedback repository is explicitly agent-only and responsible-agent-only; manager is not allowed to submit feedback merely because manager can manage calendar events.
- Generic metadata record-value writes allow only agent leads or manager-supported objects, with SQL ownership checks. Agents cannot write custom values on contacts/tasks/deals.
- Deal lifecycle permits agent/manager read and transitions subject to scope; `contract_signed` requires manager-specific authorization.
- No role should inherit another role's permissions implicitly.

## 6. Open checks before claiming full buyer journey

1. Route matrix must be completed for all HTTP branches, including less-used settings/analytics/notification/attachment paths.
2. Reconcile all Local Admin controls and network paths against these routes; current code has at least one confirmed rendering defect.
3. Verify lead assignment and task handoff together with real PostgreSQL concurrency acceptance.
4. Verify showing completion → attendance → overall interaction/next task → per-property feedback as a full buyer journey.
5. Verify booking evidence → signed milestone → finance ledger and attachments.
6. Confirm admin/operations product policy; do not infer permissions.
7. Confirm catalog import/source provenance and `last_confirmed_at`; current `updated_at` is not a developer confirmation timestamp.

## 7. Acceptance boundary

Inspected source:
- `crm-http.mjs`: `cecc871419edb29c2d40a892471c4c13aee14c93`
- `authz.mjs`: current branch source inspected; action policy and principal roles read
- `first-slice-crm-runtime.mjs`: `159b82f3a8dc46e4f16caac1b4a9e96deae5d73c`
- `task-scope-repository.mjs`: `e5378364fd7cff677066da76ece7d2cdbaee6bd1`
- `object-field-metadata-repository.mjs`: `b6a6e725cb5697c4673895ffc60e8e2d425ab99e`
- `buyer-matching-repository.mjs`: `0df9f6e01b89e136d6aaec6e7d6aa10a57fb16fa`
- `crm-showing-feedback-repository.mjs`: `dc7856c7abac688eb121cdf28b1bc2a00994de80`
- `apps/local-admin/public/app.js`: `c8c41dfc86f18e87b9b8ff2db2a1a65c6e659204`

**Not performed:** tests, CI, PostgreSQL, browser, deployment or production acceptance. No source code was changed in this audit. Product remains INTERNAL_ONLY.


## 8. Follow-up: calendar form correction and showing-feedback chain — 2026-12-11

### 8.1 Calendar manager selector correction

The malformed interpolation identified in section 4 was corrected in `apps/local-admin/public/app.js`:
- changed the literal `</div> + (manager ? ...)` fragment into actual string concatenation `</div>' + (manager ? ...)`;
- the manager-only `responsibleAgentId` selector now evaluates as JavaScript;
- the agent form still omits that selector;
- no assignment semantics or Event Core code changed.

Source was fetched again after the update. The corrected interpolation is present and the malformed literal fragment is absent. This is **STATIC_SOURCE_VERIFIED**, not browser accepted.

### 8.2 Showing completion → attendance → feedback

Static trace confirms the following path:
1. A scheduled showing can be completed only after its planned end; the card action sends status-only PATCH with expected version.
2. Attendance can then be recorded; manager or responsible agent can resolve attendance, while correction is manager-only under the existing policy.
3. Overall showing reaction is stored through `POST /api/crm/leads/:leadId/interactions`, linked to the showing event. HTTP requires `nextTask`; repository requires task title and due date and assigns it to the acting agent. Interaction and follow-up task are committed atomically with idempotency and audit/outbox.
4. Per-property feedback is stored separately through `POST /api/crm/leads/:leadId/calendar-events/:eventId/properties/:propertyId/feedback`. It is agent-only and responsible-agent-only; showing must be completed, held and ended; the property must be linked. Each property has independent idempotency, versioned corrections with reason, audit and workflow outbox.
5. The feedback UI saves the overall event summary/next task first, then submits changed per-property reactions one by one. It preserves request IDs and skips already-recorded event summary on retry; each property write is independently idempotent. Therefore the full form is **resumable but not one atomic multi-property transaction**. This is a material behavior and must be reflected in UI copy/acceptance; do not claim all reactions are saved atomically.
6. Project-only feedback is not applicable because owner policy requires concrete lots on every showing. Event-level reaction covers the overall showing; property-level reaction covers each lot.

### 8.3 Product policy still requiring explicit owner decision

The overall reaction currently cannot be saved without creating a next task. The UI requires both next-task title and due time, and the HTTP/repository reject missing `nextTask`. This was previously identified as an unresolved product decision. No policy change is made here: retain the current requirement until the owner explicitly decides whether event summary may be recorded without a follow-up task.

### 8.4 Acceptance boundary

- Calendar selector: source corrected and statically re-fetched; browser acceptance NOT_RUN.
- Showing feedback: static path traced; no tests, CI, PostgreSQL, browser or deployment acceptance.


## 9. Expanded UI → BFF → Event Core route inventory — 2026-12-12

### 9.1 Refreshed source evidence

The following files were re-fetched from the active branch:

| Layer | Path | Blob SHA |
|---|---|---|
| Local Admin UI callers | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/public/app.js` | `1d0621a500ffc025bffd76881a841c9e9063bb5a` |
| Local Admin BFF route allowlist | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/src/event-core-auth-proxy.mjs` | `b703583de24cfcb597e0994c64f333fb75816c71` |
| Local Admin server/BFF mount | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/src/server.mjs` | `d9aa625530be4b99374623a8646227ffaf935a62` |
| Event Core HTTP routing | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-http.mjs` | `cecc871419edb29c2d40a892471c4c13aee14c93` |
| Action policy | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/authz.mjs` | `f1776f0c6d8da2b0b7dfbdd59571e1f2e09930ed` |

### 9.2 Inventory counts and route families

Static scan of the current UI source found **115 `crmRequest()` call sites** and **61 distinct literal route expressions**. Dynamic route construction adds parameterized paths for IDs, object keys, catalogue kinds, event feedback, attachments and metadata. The BFF contains **81 explicit CRM route patterns**, plus four explicit authentication POST routes. Event Core has matching route families and more detailed per-route validation/authorization branches.

Observed UI route families:
- identity and employee directory;
- leads, assignment, details, interactions, timeline and relations;
- contacts and contact-to-lead relations;
- generic records, columns, details and record relations;
- metadata objects, custom fields, page layouts, widgets and relations;
- saved views;
- developer/project/apartment catalogue;
- buyer requirements, matching suggestions and shortlist;
- calendar/showings, attendance, overall response and per-apartment feedback;
- deal lifecycle;
- attachments and review queue;
- tasks;
- workflow definitions, policies, preview and manual run;
- notifications;
- finance expenses, expense payments, commission bases, movements/reconciliation, allocations and payouts;
- sales/marketing analytics, widgets, KPI, operations overview and marketing spend.

At family level, every observed UI route family is represented in the explicit BFF allowlist and Event Core route tree. This is not yet a machine-generated one-to-one proof for every dynamic callsite. Exact caller → method → query → payload → response mapping remains open for dynamic paths and conditional branches; do not mark RC-0.3 complete from counts alone.

### 9.3 BFF transport and request controls

Static source confirms:
- Local Admin serves CRM requests through the same-origin `/api/crm/*` path and mounts the Event Core proxy only when both `KEY_EVENT_CORE_URL` and `KEY_EVENT_CORE_ORIGIN` are configured.
- The Local Admin HTTP server is loopback-only; when the Event Core proxy is configured, the demo API is disabled.
- The proxy accepts only explicit auth and CRM patterns; unknown paths fail closed.
- Route-specific method allowlists and query-key allowlists are enforced; duplicate and unknown query keys are rejected.
- Non-GET CRM mutations require a same-origin cookie and a CSRF token matching the expected token format. The Local Admin server requires an Origin header for non-GET requests and the proxy replaces upstream Origin with the configured HTTPS Event Core origin.
- Request and response size limits, timeout, no-store, manual redirect handling and JSON response validation are present.
- The browser wrapper uses same-origin credentials, no-store and the CSRF token for non-GET requests.

These are static source findings, not proof of deployed proxy headers, TLS termination, cookie flags or browser behavior.

### 9.4 Role and record-scope interpretation

- First-slice named action policy defines 26 action grants across agent and manager roles. The HTTP handler has explicit action checks for sensitive command families; repositories separately enforce record ownership/scope and transaction invariants.
- Manager-only areas confirmed in route code include employee directory/assignment support, lead creation and detail editing, contact search for lead creation, finance read/write and finance reconciliation/configuration.
- Agent and manager can create/update/complete/cancel calendar events subject to action policy; calendar assignment and attendance correction are manager-only; attendance recording is agent/manager.
- Interaction + follow-up is agent-only and checks assigned-lead scope; repository repeats the ownership check under a row lock.
- Task completion/cancellation is agent-only in the first-slice action policy; task repository additionally enforces current assignee and allowed state transition.
- Deal signed-contract confirmation is manager-only.
- Admin and operations are recognized role identifiers but have no first-slice grants. They must fail closed; do not infer elevated access from their names.
- Saved views, metadata, attachments, catalogue, KPI, analytics, operations and notifications also rely on repository-specific scope or explicit role checks. A full negative-access matrix still needs to be recorded and accepted.

### 9.5 Confirmed UI/product-boundary correction

The refreshed UI scan found that `loadPropertyPicker()` added `status=available` to every non-calendar property picker, hiding all other statuses from the buyer/shortlist picker. The calendar picker showed all statuses and labelled them informational. This conflicted with the approved rule that cached availability is informational and must not be presented as a guarantee of bookability.

Corrected in `app.js` commit `2e040f254ca1fbcca7d7d8e10cdc01f351e8fe4a` (current blob SHA in section 9.1): all property pickers now request the full matching catalogue set, and their hint consistently says status is informational. Existing status labels remain visible. No backend reservation/availability behavior was added or changed. Browser acceptance NOT_RUN.

### 9.6 Remaining RC-0.3 exit work

1. Produce a callsite-level matrix for all 115 calls, resolving dynamically concatenated IDs/keys and conditional branches to one BFF pattern and Event Core branch.
2. Record request method, query keys, body shape, response projection and UI consumer for every mutating/read path.
3. Produce the role × object × record-owner × field-visibility × action negative matrix, including manager/agent cross-record cases and dormant roles.
4. Review BFF query allowlists against Event Core validators for pagination, filter/sort JSON and per-method saved-view query exceptions.
5. Keep all runtime/browser/negative-access acceptance marked NOT_RUN until the approved environment is available.


### Count clarification

The static scanner initially counted the `crmRequest(path, options = {})` function declaration as a call. Excluding that declaration, the current UI contains **115 actual invocations**. There are **109 distinct syntactic path-expression forms** before expanding the conditional saved-view path/method branch, and 61 distinct literal route expressions. The counts are inventory aids, not acceptance evidence.


## 10. Active deal creation route: booking boundary violation found and corrected — 2026-12-12

The route trace followed the manager UI call `POST /api/crm/leads/:leadId/deals` through:
1. Local Admin deal form in `public/app.js`;
2. BFF explicit CRM route pattern;
3. Event Core `crm-http.mjs` route branch;
4. `first-slice-crm-runtime.mjs` composition, which constructs and injects `createDealRepository`;
5. `deal-repository.mjs` transaction.

This proved the old inventory mutation was reachable from the active composed API, not an unused module. The previous command locked property/project rows, required `available`, changed status to `reserved`, and wrote property history/audit. This was incompatible with developer-owned booking.

Corrected in source commit `14d535e74dab530fdb7ecc110995eca3f2eccac9`:
- retain manager-only agency deal creation and lead/agent authorization;
- resolve property/project identity without inventory row locks;
- do not gate on cached property or project status;
- do not update property status;
- do not write property reservation history or `property.reserved_by_booking` audit;
- retain deal transaction, idempotency, canonical lead/contact identity and deal audit.

The UI form now explicitly says it records a booking already confirmed by the developer and that KEY OS does not reserve the apartment or change catalogue status. Runtime comment and PostgreSQL acceptance fixture were aligned. Fixture is AUTHORED_NOT_RUN.

**Open evidence detail:** current manager form records date, responsible agent and selected property, but no dedicated developer booking reference or evidence artifact. Owner decision required before making any such field mandatory. This does not authorize KEY OS to reserve inventory.

Static source re-fetch confirms the reservation side effect is absent. Browser, PostgreSQL, tests and CI acceptance NOT_RUN.


## 11. Deal route → repository → audit/lifecycle trigger trace — 2026-12-12

The deal-create route is confirmed connected:
- Local Admin manager form calls `POST /api/crm/leads/:leadId/deals`.
- Event Core route requires manager role, no query string, mutation/CSRF verification and a strict body allowlist.
- Runtime composes `createDealRepository` with manager-only policy and requires the booking agent to remain the lead's current responsible agent.
- Repository uses trusted principal ID, active actor lookup, lead `FOR UPDATE`, booking-agent lookup, explicit authorization callback and identity-only property/project reads. No property/project inventory row lock or availability check remains.
- Deal insert is audited by migration 011's AFTER INSERT trigger; migration 025 refreshes its payload to include canonical property/project IDs. Migration 026 seeds `booking_confirmed` lifecycle in the same transaction.
- Idempotency serializes actor/key retries with an advisory transaction lock and checks payload equality plus exactly one audit row before returning a replay.

The migration 025 property column comment was corrected: a deal's `property_id` is a canonical reference to the apartment in an already developer-confirmed booking; it does not reserve or mutate inventory.

Static trace confirms the manager UI, route, runtime and database trigger chain. It does not prove deployment has applied migrations in the correct order. PostgreSQL/browser/runtime acceptance NOT_RUN. External developer confirmation evidence is not currently captured by a dedicated field; owner decision remains open.


## 12. Deal terminal lifecycle inventory side effect removed — 2026-12-12

The lifecycle repository was statically traced and found to write `key_properties.status='sold'` on deal completion and `status='available'` on cancellation, but only when the property currently showed `reserved`. It also rejected a property-linked terminal transition if the property was not reserved. This meant an external developer/catalogue status was still being modified by agency-side deal progress.

Removed the entire inventory status update, property history and property lifecycle audit branch, plus the `booked_property_not_reserved` conflict. The lifecycle repository now writes only the append-only deal lifecycle event and `deal.lifecycle_changed` audit. Source commit `9bb0d8115543c178a58344cf8475959d33af34c6`, blob SHA `34e41be11b948b99648176732bc85c729b064379`.

The PostgreSQL fixture now simulates developer setting a property to `reserved`, then records cancellation and completion for two agency deals linked to that property and asserts the status remains `reserved`; it also checks no property history/reservation audit. Fixture AUTHORED_NOT_RUN, SHA `ec348fb136770264da86d1f516f6e403120e2ea4`.

No tests, CI, PostgreSQL, browser or deployment acceptance were run. The change is statically verified only.


## 13. Deal cancellation wording aligned with agency-only lifecycle — 2026-12-12

The lifecycle `cancelled` status remains an agency-side deal workflow state. The Local Admin label `Бронь отменена` incorrectly implied that KEY OS cancels the developer's reservation. Updated it to `Сделка закрыта без результата`; stage analytics and manager summary now use `Закрыта без результата` / `Закрыто без результата`. Source blob SHA `fbb423b01e77fb36eaa535d7fcdc1b42e0a75dbf`. Browser acceptance NOT_RUN.

## 14. RC-0.3 caller inventory refresh after December 12 UI changes

**Status:** `SOURCE_SNAPSHOT_REFRESHED / CALLSITE_COUNT_RECONCILED / CONTRACT_MAPPING_OPEN`.

The active branch was re-fetched after the later Local Admin UI source changes. The previous section 9 count of 115 actual invocations is stale for the current source snapshot.

Current source evidence:
- Local Admin UI callers: `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/public/app.js`, blob SHA `eb619290d54f682f529780f1fb6b2d9c93b79424`.
- Local Admin BFF route allowlist: `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/src/event-core-auth-proxy.mjs`, blob SHA `7f34356ef23bf123764fa50c8633279c6b2acea3`.
- Event Core CRM HTTP router: `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-http.mjs`, blob SHA `00dc89fd4bc8b84c7d0645666e8a6cba4f39495b`.

A fresh literal source scan found 126 occurrences of `crmRequest(` in `app.js`, comprising one function declaration and **125 actual invocations**. The invocations occur across 113 distinct source-line expressions. The count is a static inventory aid: it is not an AST-derived contract proof, and several lines contain multiple invocations or conditional expressions. It supersedes the earlier 115-callsite count for this source snapshot.

The BFF source re-fetch confirms the canonical route array is present as a single active declaration in the inspected source; this does not establish that every caller's method, query, body or response contract matches its BFF and Event Core branch.

### Remaining RC-0.3 work — unchanged

1. Build the callsite-level mapping for all 125 current invocations, including dynamic IDs/object keys and conditional methods.
2. Record method, query keys, body schema, response projection and UI consumer per callsite.
3. Complete role × object × record-owner × field-projection × action negative-scope mapping.
4. Compare BFF query allowlists against Event Core validators for pagination, filters, sorting, saved-view method exceptions and response truncation.
5. Keep runtime/browser/negative-access acceptance `NOT_RUN` until the approved acceptance environment is used.

**Verification boundary:** GitHub source fetch and static text counting only. No parser, test, CI, server, PostgreSQL, migration, browser, deployment or network command was executed. No runtime acceptance is claimed. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 15. RC-0.3 contract slice: saved views method/query parity

**Status:** `STATICALLY_TRACED / METHOD_AND_QUERY_ALLOWLIST_PARITY_CONFIRMED / BODY_AND_RESPONSE_CONTRACT_REMAINS_OPEN`.

Current source re-fetch:
- BFF: `apps/local-admin/src/event-core-auth-proxy.mjs`, blob SHA `7f34356ef23bf123764fa50c8633279c6b2acea3`.
- Event Core HTTP: `apps/event-core/server/src/crm-http.mjs`, blob SHA `00dc89fd4bc8b84c7d0645666e8a6cba4f39495b`.

For `/api/crm/saved-views`, the BFF and Event Core agree on the method/query surface:

| Method | BFF accepted query keys | Event Core validation |
|---|---|---|
| GET | `id`, `objectKey`, `defaults` | Same allowlist; rejects duplicate keys; `defaults=1` requires one supported `objectKey` and exactly two keys; `id` lookup requires exactly one key; supported object keys are leads/contacts/tasks/deals. |
| POST | none | Any query string is rejected before create. |
| PATCH | `id` only | Requires non-empty `id` and exactly one query parameter. |
| PUT | `defaults`, `objectKey` only | Requires `defaults=1`, supported object key and exactly two query parameters. |
| DELETE | `id` only | Requires non-empty `id` and exactly one query parameter. |

The BFF also rejects mutation query strings unless the method is explicitly listed in `allowMutationQueryMethods`; saved views permits only PUT/PATCH/DELETE for this exception. Event Core independently verifies mutation integrity for POST/PATCH/PUT/DELETE. The route returns distinct list, item and defaults projections; this trace does not yet certify every response field against each UI consumer, nor does it complete repository-level role/record-scope review.

**Disposition:** no method/query mismatch found for this route. Keep the route in the RC-0.3 matrix as statically matched, not runtime accepted. Continue the same bounded comparison for the remaining route families.

**Verification boundary:** current BFF and HTTP source inspection only. No tests, parser, CI, browser, server, database, migrations or network operation was executed.

## 16. RC-0.3 contract slice: lead list, record read, timeline and relations

**Status:** `STATICALLY_TRACED / METHOD_AND_QUERY_PARITY_CONFIRMED / REPOSITORY_SCOPE_AND_RUNTIME_ACCEPTANCE_OPEN`.

Current source snapshot:
- UI `app.js`: `eb619290d54f682f529780f1fb6b2d9c93b79424`.
- BFF `event-core-auth-proxy.mjs`: `7f34356ef23bf123764fa50c8633279c6b2acea3`.
- Event Core `crm-http.mjs`: `00dc89fd4bc8b84c7d0645666e8a6cba4f39495b`.

### UI caller contracts checked

| UI use | Method and query sent | Event Core response consumed |
|---|---|---|
| Initial and paged lead list (`loadCrmLeads`) | GET `/api/crm/leads`; `limit=50`, optional `viewId`, `groupBy`, `offset` | `items`, `total`; UI appends pages using offset. |
| Open lead by ID | GET `/api/crm/leads/:leadId`; no query | `item`; UI handles unavailable/out-of-scope record as not found. |
| Lead timeline | GET `/api/crm/leads/:leadId/timeline`; `limit=50`, optional `before` cursor | `items`, `nextCursor`, `hasMore`. |
| Lead relations | GET `/api/crm/leads/:leadId/relations`; no query | `item`. |

### BFF and Event Core parity

- Lead collection: BFF permits GET/POST and query keys `limit,before,offset,viewId,groupBy`. The UI GET uses only a subset. Event Core independently accepts the same query-key set, rejects duplicate keys, validates limit (1–100), offset (0–10000), cursor format and incompatible cursor + view/offset combinations. The UI's current offset pagination is supported.
- Lead detail: BFF permits GET with no query. Event Core permits GET only, validates the UUID and selects `getLeadForManager` for manager or `getAssignedLead` for agent; missing or out-of-scope rows return 404.
- Timeline: BFF permits GET with `limit,before`. Event Core permits only those keys, rejects duplicates, validates limit (1–100) and timeline cursor, then returns `items,hasMore,nextCursor`. UI's `limit=50` and cursor consumption match.
- Relations: BFF permits GET with no query. Event Core permits GET only, rejects any query string, validates UUID and returns `{item}` or 404.

### Disposition and remaining work

No method/query or top-level response-envelope mismatch was found for these four read paths. This does **not** close the lead security scope: repository-level checks for timeline and relations, field projection, assignment changes, and role × owner × action negative cases still require separate source tracing and approved runtime negative tests. The UI's lead list consumes offset pagination; the server also returns `nextBefore`, but the current UI caller does not use it. This is not a mismatch because offset pagination is explicitly supported.

**Verification boundary:** static inspection of the three source snapshots only. No tests, parser, CI, HTTP request, server, database, migrations, browser, deployment or network probe was executed. Runtime acceptance remains `NOT_RUN`; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 17. RC-0.3 contract slice: lead interaction + follow-up task mutation

**Status:** `STATICALLY_TRACED / BFF_METHOD_AND_UI_BODY_SHAPE_MATCH / ROLE_SCOPE_RUNTIME_ACCEPTANCE_OPEN`.

Source snapshot remains:
- UI `app.js`: `eb619290d54f682f529780f1fb6b2d9c93b79424`.
- BFF `event-core-auth-proxy.mjs`: `7f34356ef23bf123764fa50c8633279c6b2acea3`.
- Event Core `crm-http.mjs`: `00dc89fd4bc8b84c7d0645666e8a6cba4f39495b`.

The UI uses `POST /api/crm/leads/:leadId/interactions` from the showing-feedback flow and the lead interaction form. The BFF route accepts POST only and no query parameters. Event Core independently accepts POST only, validates the lead UUID, and rejects mutation if request-integrity verification or the named action `interaction.record_and_followup` is unavailable or denied.

The Event Core body allowlist is:
- top-level: `idempotencyKey, channel, direction, occurredAt, outcome, notes, nextTask, calendarEventId`;
- `nextTask`: `title, description, dueAt, priority`.

The inspected UI callers send the required idempotency key, channel, direction, occurred-at timestamp and `nextTask.title/dueAt/priority`. The showing-feedback caller additionally sends `calendarEventId` and an outcome; both are allowed and the handler validates the outcome against the supported showing reactions. The ordinary interaction form sends no calendar event ID and uses the assigned-lead read as its record-scope check.

For ordinary interactions, Event Core reads the assigned lead before mutation and passes its contact ID into the interaction/task repository. The handler comment states that the repository repeats ownership validation under a row lock before committing. For calendar-linked feedback, the handler instead requires a supported showing reaction and passes the calendar event ID to the repository. This is a meaningful authorization boundary and must be retained in negative tests; static inspection does not prove the repository's complete transaction behavior.

**Disposition:** no BFF method/query mismatch or obvious UI-to-handler top-level body-key mismatch found in the inspected callers. Keep repository transaction, action-policy role matrix, manager/agent behavior and idempotency outcomes open for the role/scope trace and runtime acceptance.

**Verification boundary:** source inspection only. No tests, parser, CI, HTTP request, server, database, migrations, browser, deployment or network probe was executed. Runtime acceptance remains `NOT_RUN`; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 18. RC-0.3 contract slice: lead assignment and open-task handoff

**Status:** `STATICALLY_TRACED / UI_AND_HANDLER_PAYLOAD_SHAPE_MATCH / NOT_WIRED_TO_ACTIVE_EVENT_CORE`.

Current source snapshot:
- UI `app.js`: `eb619290d54f682f529780f1fb6b2d9c93b79424`.
- BFF `event-core-auth-proxy.mjs`: `7f34356ef23bf123764fa50c8633279c6b2acea3`.
- CRM handler `crm-http.mjs`: `00dc89fd4bc8b84c7d0645666e8a6cba4f39495b`.
- Assignment repository proof `spikes/lead-assignment/src/repository.mjs`: `b84a2a6ecf8ca9434f823140e2343fc1e6a9a7a5`.
- Active candidate server `server.mjs`: `fa1c628c6ddf0252d1530e1fcecb08eaad9f623f`.

### Caller and HTTP contract

The UI has two paths:
- Initial assignment: GET preview, require an unassigned lead with no open tasks, then POST `targetAgentId, expectedCurrentAssigneeId:null, expectedLeadVersion, requestId`.
- Reassignment: GET preview, compare the current assignee with the UI's displayed owner, ask for a non-blank reason, collect an explicit recipient choice for every open task, then POST `targetAgentId, expectedCurrentAssigneeId, expectedLeadVersion, requestId, reason, taskHandoffs[]`. Each handoff carries `taskId, expectedAssigneeId, expectedVersion, newAssigneeId`.

The BFF allowlist is GET/POST with no query parameters. Event Core's dormant handler also accepts GET/POST only, validates the lead UUID, and rejects unknown top-level and handoff keys. It requires a positive safe-integer lead/task version and a non-empty request ID (maximum 200 characters). This matches the inspected UI payloads. The Event Core response is wrapped as `{item}`; UI preview reads `currentAssigneeId, leadVersion, tasks`.

### Assignment repository proof: security and transaction invariants

The separate spike repository implements the following:
- Preview requires an active manager principal, re-reads and locks the manager row, and requires injected `lead.reassign` authorization.
- Assignment re-reads/locks actor and recipients, requires an active manager actor and injected `lead.assign` or `lead.reassign` authorization, and only allows an active agent as the lead's target.
- Reassignment requires a reason. Every open task must be represented exactly once; task executor/version must still match. Every task recipient must pass the injected eligibility policy.
- Lead and task versions are checked under row locks. Lead change, selected task handoffs, history, audit records and idempotency receipt are committed in one transaction. Replays with the same actor/request ID and same payload return the stored result; a changed payload conflicts.
- Initial assignment cannot include task handoffs. A same-agent no-op does not create business history/audit rows.

These are source-level properties of the spike repository, not proof of production wiring or deployed behavior. The spike design explicitly marks itself as not approved for runtime wiring and identifies the manager/recipient permission policies and preview field policy as decisions requiring approval.

### Critical integration finding

The active candidate `server.mjs` currently constructs only the ingress and voice handlers and starts the HTTP server with CRM and employee-auth routes intentionally unmounted. It contains no `assignmentRuntime` wiring and does not mount `createCrmHttpHandler`. Separately, the CRM handler defaults `assignmentRuntime = null`; if reached without injection, the assignment route returns 404. Therefore the visible assignment UI and dormant handler do **not** constitute a working assignment path in the active Event Core.

**Disposition:** caller/body contract is statically consistent, but assignment is an integration blocker, not a completed vertical slice. Before runtime wiring, the owner must approve the role/action policy (`lead.assign`, `lead.reassign`), eligible task-recipient policy and preview field projection; then integrate the repository through the authenticated CRM composition without bypassing the existing fail-closed boundary. Do not silently substitute a permissive policy or expose the spike's preview fields as final UI policy.

**Verification boundary:** source inspection only. No tests, parser, CI, HTTP request, server, database, migrations, browser, deployment or network probe was executed. Runtime acceptance remains `NOT_RUN`; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 19. RC-0.3 contract slice: buyer requirements, property suggestions and shortlist

**Status:** `STATICALLY_TRACED / BFF_METHOD_AND_QUERY_PARITY_CONFIRMED / REPOSITORY_POLICY_AND_ACTIVE_RUNTIME_WIRING_OPEN`.

Source snapshot:
- UI `app.js`: `eb619290d54f682f529780f1fb6b2d9c93b79424`.
- BFF `event-core-auth-proxy.mjs`: `7f34356ef23bf123764fa50c8633279c6b2acea3`.
- Event Core `crm-http.mjs`: `00dc89fd4bc8b84c7d0645666e8a6cba4f39495b`.
- Active candidate `server.mjs`: `fa1c628c6ddf0252d1530e1fcecb08eaad9f623f`.

### UI caller contracts

| UI action | Request | Response consumed |
|---|---|---|
| Load buyer requirement and current shortlist | GET `/api/crm/leads/:leadId/buyer-matching` | `{item:{requirement,items}}` |
| Load catalog suggestions | GET `/api/crm/leads/:leadId/buyer-matching/suggestions?limit=20` | `{matching,items}` |
| Save buyer requirement | PUT `/api/crm/leads/:leadId/buyer-matching`; requirement form fields plus `requestId` | `{item}` |
| Add property to shortlist | POST `/api/crm/leads/:leadId/shortlist`; `propertyId,requestId` | result including duplicate outcome |
| Update shortlist entry | PATCH `/api/crm/leads/:leadId/shortlist/:itemId`; `status,note,requestId` | `{item}` |

The requirement form includes property type and explicitness, city/districts, budget and room/area ranges, payment methods, mortgage preference, desired move-in date, per-criterion importance, status and notes. The UI explicitly labels several catalogue limitations: district is currently free text, some criteria are unsupported, and completeness is not freshness. It distinguishes required criteria from preferences and does not present preference score as purchase probability or affordability evidence.

### BFF and Event Core route parity

- Requirement GET/PUT: BFF allows exactly GET/PUT and no query; Event Core independently rejects query strings, validates the lead UUID, requires mutation-request verification for PUT and delegates persistence to `buyerMatchingRepository.get/save`.
- Suggestions GET: BFF allows only `limit`; Event Core rejects unknown or duplicate query keys and enforces integer limit 1–50 (default 20). UI's `limit=20` is within bounds.
- Shortlist collection POST and item PATCH: BFF method allowlists match UI methods. Event Core rejects query strings, requires mutation-request verification, validates the lead UUID, rejects unknown body keys and validates `propertyId` as UUID on add. PATCH allows only `status,position,note,requestId`; POST allows only `propertyId,position,note,requestId`.
- UI and handler agree on the response envelopes used by these callers.

### Open authorization and integration boundary

The HTTP handler accepts an injected `buyerMatchingRepository`, but the repository implementation and its role/record-scope policy were not located in the inspected source set. Thus this review cannot confirm that agents can only access their assigned leads, that managers have the intended scope, that shortlisted properties are tenant/agency-scoped, or that unavailable properties cannot be newly added under race conditions. Those are repository-level acceptance requirements, not assumptions to infer from the UI.

The active candidate `server.mjs` still mounts only ingress and voice handlers and explicitly reports CRM/employee-auth routes as unmounted pending security acceptance. It does not construct the CRM handler or inject a buyer-matching repository. Therefore the matching tab, requirement save, suggestions and shortlist routes are not reachable through the active candidate server at present.

**Disposition:** no method/query or inspected UI-to-handler payload mismatch found. This is not a working real-estate vertical slice yet. Keep repository authorization, catalogue freshness/availability policy, concurrency/idempotency and active-server composition as explicit blockers. Preserve the existing UI and its caveats; do not hide unsupported criteria or convert an unknown match into a positive match.

**Verification boundary:** static source inspection only. No tests, parser, CI, HTTP request, server, database, migrations, browser, deployment or network probe was executed. Runtime acceptance remains `NOT_RUN`; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 20. RC-0.3 contract slice: lead → developer-confirmed booking → deal lifecycle

**Status:** `STATICALLY_TRACED / CREATE-DEAL UI-TO-HANDLER CONTRACT MATCH / REPOSITORY EXISTS BUT NOT COMPOSED INTO ACTIVE SERVER`.

Source snapshot:
- UI `app.js`: `eb619290d54f682f529780f1fb6b2d9c93b79424`.
- BFF `event-core-auth-proxy.mjs`: `7f34356ef23bf123764fa50c8633279c6b2acea3`.
- CRM handler `crm-http.mjs`: `00dc89fd4bc8b84c7d0645666e8a6cba4f39495b`.
- Deal command repository `deal-repository.mjs`: `d5564a027db833086b23c24aaef202e6e0348b0c`.
- Active candidate `server.mjs`: `fa1c628c6ddf0252d1530e1fcecb08eaad9f623f`.

### UI and route contract

The manager-only deal form is explicitly for recording a booking already confirmed by the developer. It asks for lead, confirmation date and optionally a catalogue property; legacy project/property text fields remain for older records. UI copy states that KEY OS does not reserve a unit or change catalogue availability.

The submit handler sends POST `/api/crm/leads/:leadId/deals` with `idempotencyKey, bookingAgentId, bookedAt, projectRef, propertyRef, propertyId, projectId`. The BFF permits POST on this exact route with no query parameters. Event Core independently:
- validates lead UUID and requires manager role;
- requires mutation-request verification;
- rejects unknown payload keys and validates required/optional types;
- derives actor identity from the trusted principal, not the body;
- delegates to `dealCommandRepository.createDeal`;
- returns `{item}` with 201 for new records or 200 for an idempotent duplicate.

The UI and handler payload shapes match. The UI derives booking agent from the selected lead's responsible user and rechecks that a selected property belongs to the current picker selection before submission.

### Deal repository properties found in source

`createDealRepository` requires a transaction-capable pool and a mandatory `authorizeCreateDeal` callback. It validates UUIDs, booking date and text lengths; takes an advisory transaction lock for actor + idempotency key; checks the active actor and active agent; locks and reloads the canonical lead; and invokes the explicit authorization callback with DB-loaded actor, lead and agent identities. When a catalogue property is supplied, it resolves the canonical project/property references and rejects a project/property mismatch. It inserts the deal within the transaction and returns a canonical result. Reusing an idempotency key with a different payload conflicts.

The repository comments explicitly state that the external developer remains the inventory/reservation authority: this command records an external confirmation and does not reserve, lock or mutate catalogue availability. That boundary agrees with the UI wording.

Open repository-level questions: the exact `authorizeCreateDeal` policy implementation and the mechanism that writes the `deal.booked` audit event need confirmation. The idempotent replay path requires exactly one matching audit event, but the inspected repository function itself does not explicitly insert that event; a database trigger or composed audit writer may provide it, and must be traced before acceptance.

### Lifecycle and remaining route observations

The UI exposes staged transitions from booking confirmation through document preparation, mortgage approval, contract preparation/signing, registration, completion or cancellation. Contract-signed transition requires a signed timestamp; attachment evidence is optional and UI copy distinguishes operational confirmation from legal review. Event Core independently validates the lifecycle payload, signed timestamp and conditional evidence fields, requires mutation-request verification, and delegates to `dealLifecycleRepository.transition`.

The BFF allows the lifecycle GET/POST route and the document-register routes. The UI also uses deal document item create/read/detail, transition and attachment-link operations. Their repository-level authorization, concurrency, file-safety and audit contracts were not fully traced in this slice. The handler's GET `/api/crm/leads/:leadId/deals` route has no corresponding BFF allowlist entry in the inspected snapshot; no UI caller for that GET was found, so treat it as an unused handler route rather than a live UI mismatch.

### Active runtime blocker

The active candidate `server.mjs` still mounts only ingress and voice handlers. It does not instantiate `createCrmHttpHandler`, `createDealRepository`, lifecycle/document repositories, or inject them into a trusted authenticated CRM composition. The deal repository exists as source but is not part of the active server runtime. Therefore the booking-to-deal workflow is not currently executable through the candidate server.

**Disposition:** the UI-to-handler create-deal contract is statically consistent and the repository has a clear transactional/idempotency design. Do not treat this as a completed vertical slice until the authorization callback, audit writer, lifecycle/document repositories and trusted runtime composition are verified. Preserve the existing booking form and its explicit developer-confirmation boundary.

**Verification boundary:** static source inspection only. No tests, parser, CI, HTTP request, server, database, migrations, browser, deployment or network probe was executed. Runtime acceptance remains `NOT_RUN`; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 21. RC-0.3 contract slice: deal document register, attachments and signing evidence

**Status:** `STATICALLY_TRACED / UI-BFF-HANDLER-REPOSITORY CONTRACTS MATCH IN INSPECTED PATHS / AUTHENTICATED RUNTIME AND INFRASTRUCTURE ACCEPTANCE OPEN`.

Source snapshot:
- UI `app.js`: `eb619290d54f682f529780f1fb6b2d9c93b79424`.
- BFF `event-core-auth-proxy.mjs`: `7f34356ef23bf123764fa50c8633279c6b2acea3`.
- CRM handler `crm-http.mjs`: `00dc89fd4bc8b84c7d0645666e8a6cba4f39495b`.
- Document register repository `deal-document-register-repository.mjs`: `d55e3fbd33357f8fbbacf3f8b44fc20e649f6efe`.
- Deal lifecycle repository `deal-lifecycle-repository.mjs`: `797af558e4955d9c409fe42bea3d4ab4a1829c76`.
- Attachment repository `crm-attachment-repository.mjs`: `a6416cce63aa179b3a1bd31d10fd8fc029f14fa7`.
- Content validator `attachment-content-validator.mjs`: `782b2487f99b6032cfc997fd63a3a127985ea402`.
- Storage runtime `attachment-storage-runtime.mjs`: `6add43e9c3e949ccfc0dc1ad1132223c26d388f7`.
- Active candidate `server.mjs`: `fa1c628c6ddf0252d1530e1fcecb08eaad9f623f`.

### Document register caller and route contracts

UI calls:
- GET `/api/crm/deals/:dealId/document-items` for the checklist;
- GET `/api/crm/deals/:dealId/document-items/:itemId` for history and linked files;
- POST collection to create a requirement (`title,isRequired,dueAt,idempotencyKey`);
- POST `/:itemId/transitions` with `toStatus,expectedVersion,note,idempotencyKey`;
- POST `/:itemId/attachments` with `attachmentId,idempotencyKey`.

BFF route allowlists match these methods and reject query parameters. Event Core independently validates UUID path IDs, rejects query strings and unknown body fields, requires request-integrity verification on writes, calls the matching repository method, and returns the item/event envelopes consumed by UI. No caller/handler payload mismatch was found in the inspected paths.

### Repository scope, concurrency and audit

- Document register repository validates active agent/manager principals. Managers may access the deal; agents may read when they own the lead or are the booking agent, but writes require current lead ownership.
- Deal and lead rows are locked before a document item row on writes, giving a documented consistent lock order.
- Creation uses an advisory lock keyed by actor + idempotency key, verifies replay payload equality, validates an optional responsible employee as an active agent, creates the initial `needed` event and writes `deal.document_item.created` audit in the same transaction.
- Transitions use idempotency and expected-version checks, enforce the ordered state graph `needed → requested → received → handed_off → acknowledged`, increment the version, append history and write an audit event transactionally.
- File linking requires the attachment to belong to the same deal and be `available`, `clean`, SHA-256 identified and scanned. Link event and audit are committed with the relation. Existing links are treated idempotently and still bind the request key to that file.
- The lifecycle repository separately scopes deal access; agent writes require current lead ownership. It enforces the lifecycle graph, requires manager role plus `authorizeConfirmSigned` for `contract_signed`, rejects future signing dates beyond the documented clock-skew allowance, and only accepts optional evidence that is a clean, scanned attachment belonging to the same deal. Lifecycle event and `deal.lifecycle_changed` audit are committed together.
- Neither document status nor deal lifecycle mutates developer inventory availability. This matches the explicit UI boundary: KEY OS records agency workflow and staff-confirmed facts; it does not provide legal review or act as developer reservation authority.

### Attachment upload, scan and review path

UI flow is: POST upload intent → PUT bytes to the returned private-storage URL with browser credentials omitted → POST complete → reload attachment list. The BFF allows upload-intent, complete, list, download and manager review routes. Direct PUT to object storage is the intended signed-URL leg, not a missing BFF route.

The repository requires an injected storage adapter and validates the parent record before upload. For deal files, managers can access any deal; agents can upload only for deals attached to their currently assigned leads. Read/download scope also permits the booking agent. The upload intent validates size (1–50 MiB), media type and idempotency. Completion verifies object metadata/size and ETag, reads the bytes, validates file content and detected MIME against the extension/type, computes SHA-256, scans the content (provider defaults to ClamAV in audit labels), quarantines failures, and promotes only clean content to private available storage. Internal manager review is a separate optional business-control state, not the antivirus verdict and not legal approval. Download URLs are issued only for available attachments and are audited. Deletion checks retention references for signed-contract and commission evidence.

### Open gates and non-claims

- The HTTP handler still depends on injected `dealDocumentRegisterRepository`, `dealLifecycleRepository`, `attachmentRepository`, `authorizeAction` and `verifyMutationRequest`. The active candidate server does not compose or mount the authenticated CRM handler, so none of these UI paths is live through the active server.
- Storage runtime creates no storage client unless `KEY_ATTACHMENT_S3_ENABLED=true`; production bucket, endpoint, credentials, private ACL/policy, CORS, signed URL constraints, lifecycle/retention and scanner service availability have not been accepted.
- The code has a single-process attachment-processing concurrency guard; operational recovery, multi-instance coordination, scanner outage handling and retention reconciliation require deployment-level review.
- The earlier deal creation audit question remains open: `deal-repository.mjs` requires exactly one `deal.booked` audit event on idempotent replay, but the inspected create method does not explicitly insert it. Trace any trigger/composition writer before acceptance.
- Manager action-policy decisions and the authoritative authenticated session/user composition remain release gates.

**Disposition:** document checklist, file attachment and signing-evidence paths have coherent source-level contracts, scoped repository checks, version/idempotency handling and audit writes. They are not runtime-accepted and are not currently reachable from the active candidate server. Preserve the existing UI and its caveats; do not treat antivirus-clean, manager-reviewed or staff-entered statuses as legal/developer confirmation.

**Verification boundary:** static source inspection only. No tests, parser, CI, HTTP request, server, database, migrations, browser, deployment, object-storage upload or scanner operation was executed. Runtime acceptance remains `NOT_RUN`; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 22. Correction to §19: buyer-matching repository located and statically traced

**Correction reason:** §19 said the buyer-matching repository implementation had not been located. That statement was incomplete: repository code-search did not return it, but a direct listing of the active branch's Event Core source directory identified `buyer-matching-repository.mjs`. The repository was then fetched and reviewed. This section supersedes only §19's statement that repository implementation/policy could not be confirmed; the active-server integration blocker remains unchanged.

Source:
- `buyer-matching-repository.mjs`: `0df9f6e01b89e136d6aaec6e7d6aa10a57fb16fa`.
- Handler, BFF, UI and active-server source SHAs remain as recorded in §19.

### Repository facts now confirmed

- Every public repository operation validates an active principal with role `agent` or `manager` and a UUID user ID.
- Lead access is enforced in SQL while locking the lead: managers may access any lead; agents only a lead whose `responsible_user_id` is their own. An out-of-scope lead returns no result rather than exposing the record.
- Requirement create/update runs transactionally, locks the lead and existing requirement, and writes a `buyer_requirement.created/updated` audit event. Audit projections deliberately omit free-text notes.
- Adding a property requires an active buyer requirement and a catalogue property whose current status is `available`; the property row is share-locked. Existing shortlist rows are reactivated idempotently rather than duplicated. New/re-added entries are audited.
- Suggestion queries use only catalogue-available properties under active/completed projects and active developers, exclude already-shortlisted non-removed items, and return explicit matching contract/score versions, unsupported criteria and warnings. The algorithm reports insufficient criteria rather than fabricating a candidate list when none of the supported searchable criteria is populated.
- Shortlist status `presented` requires a completed, held showing for the same lead and property. Status `interested` rechecks that property, project and developer remain eligible/available under row locks. Mutations are audited.
- The SQL uses lead ownership and catalogue availability checks; no explicit agency/tenant discriminator is visible in this repository's inspected query set. If KEY OS is intended to support multiple agencies sharing one database/catalogue, agency isolation remains a separate schema/policy acceptance item. Do not infer multi-tenant isolation from the current lead-owner predicate.

### Updated disposition

Repository-level lead ownership, active principal validation, transactional locking, shortlist availability checks and audit writes are now source-confirmed. This improves the §19 result materially. It does **not** make matching runtime-ready: active candidate `server.mjs` still does not compose or inject the authenticated CRM handler or `buyerMatchingRepository`; route acceptance and runtime tests remain open.

**Verification boundary:** repository directory listing and static source fetch only. No tests, parser, CI, HTTP request, server, database, migrations, browser, deployment or network probe was executed. Runtime acceptance remains `NOT_RUN`; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 23. RC-0.3 contract slice: calendar, showings, attendance, feedback and task status

**Status:** `STATICALLY_TRACED / BFF-METHOD-QUERY PARITY CONFIRMED / REPOSITORY SCOPE AND AUDIT TRACED / CREATE-EVENT IDEMPOTENCY GAP OPEN / ACTIVE RUNTIME UNMOUNTED`.

Source snapshot:
- UI `app.js`: `eb619290d54f682f529780f1fb6b2d9c93b79424`.
- BFF `event-core-auth-proxy.mjs`: `7f34356ef23bf123764fa50c8633279c6b2acea3`.
- CRM handler `crm-http.mjs`: `00dc89fd4bc8b84c7d0645666e8a6cba4f39495b`.
- Calendar event repository `crm-calendar-event-repository.mjs`: `134596e275dcf79c604af3c2402943fa56467205`.
- Calendar aggregate read repository `crm-calendar-repository.mjs`: `0d7d9787c75a04ffcadbc0c18463c0647e7d1790`.
- Showing feedback repository `crm-showing-feedback-repository.mjs`: `dc7856c7abac688eb121cdf28b1bc2a00994de80`.
- General CRM command repository `crm-repository.mjs`: `216c04990e919ecdb63a2b1439036cad66023152`.
- Task scope repository `task-scope-repository.mjs`: `e5378364fd7cff677066da76ece7d2cdbaee6bd1`.
- First-slice runtime composition (dormant under active-server containment): `first-slice-crm-runtime.mjs`; source re-fetch not used for a new SHA claim in this section.

### UI → BFF → Event Core routes

The inspected UI callers and BFF route allowlist agree on method and query shape for:
- GET `/api/crm/calendar?from&to[&assigneeId][&limit][&cursor]`;
- POST `/api/crm/calendar/events`;
- PATCH `/api/crm/calendar/events/:eventId`;
- POST `/api/crm/calendar/events/:eventId/response`;
- POST `/api/crm/calendar/events/:eventId/attendance`;
- GET `/api/crm/calendar/events/:eventId/property-feedback`;
- POST `/api/crm/leads/:leadId/calendar-events/:eventId/properties/:propertyId/feedback`;
- POST `/api/crm/calendar/events/:eventId/recontact-task`;
- GET `/api/crm/tasks[?limit&before]`, GET `/api/crm/tasks/:taskId`, PATCH `/api/crm/tasks/:taskId/status`.

BFF rejects unknown routes, methods and query keys. Event Core independently validates calendar ranges/cursors, UUIDs, request integrity on mutations, exact action grants for event create/update/assignment/complete/cancel/respond/attendance/feedback/recontact, and payload allowlists. No UI-to-BFF method/query mismatch was found in these inspected routes.

### Record scope and business invariants

- Calendar aggregate read validates active agent/manager. Agent cannot request an arbitrary assignee filter; manager may filter to an active agent. Agent task rows include tasks assigned to them or linked to their currently owned lead; interaction/deal rows are scoped to current lead ownership. Manager sees all or selected agent's assigned/actor/booking-agent records. Calendar event rows separately scope agents by current lead owner, responsible agent or attendee.
- Calendar event creation locks the lead and requires current lead ownership for agents. Showing events require at least one currently valid catalogue property; responsible agent must be active. Attendees must be active users. The event, attendee links, property links, audit row and reminder outbox entries are committed in one transaction.
- Event update locks the event, checks expected version, enforces terminal states and freezes showing schedule/details at or after start. Agents cannot change the responsible agent; changing it is a separate manager-granted action. Showing completion is rejected before the scheduled end. Property validation is repeated for still-scheduled showings.
- Attendee response is limited to an active principal who is an attendee and an event still scheduled. Response changes and audit are transactional.
- Attendance is accepted only for a completed showing after its scheduled end. The responsible agent may record the initial result; a manager may correct an existing result only with a reason and only while no linked interaction, active event task or per-property feedback has consumed the previous outcome. Version checks and audit are transactional. Handler separately requires `calendar.event.attendance.record`; manager requests also require `calendar.event.attendance.correct`.
- Per-property feedback is agent-only and requires the responsible agent, a completed/held showing, an ended time window, exact lead/event/property linkage and property membership in that showing. Each correction is versioned and requires a reason. Idempotency key + payload equality is enforced under an advisory lock; audit and workflow outbox event commit atomically.
- Buyer-no-show follow-up task creation is agent-only, checks the completed showing's `buyer_no_show` outcome and responsible agent under lead/event locks, and serializes per event. It creates at most one active follow-up task for the event; same-payload retries return duplicate, changed payload conflicts. Task creation is audited and emits the workflow outbox occurrence.
- Task status mutation is narrower than task read visibility: agent can read tasks assigned to them or linked to their current leads, but status writes require the task to be assigned to that agent and the owner-approved `open → completed/cancelled` transition. Reopen is denied. UI status controls are rendered only for agent role on open tasks. Manager is not given a status-mutation path in this first-slice policy.

### Open issue: calendar event creation is not idempotent

The UI generates and sends `requestId` for `POST /api/crm/calendar/events`, and the repository validates it and writes it to the audit event. However, the create repository does not acquire an idempotency lock, persist a command receipt, or look up a prior event by actor/request ID. A retry after a network timeout can therefore create a second meeting/showing and a second reminder set. The disabled submit button reduces accidental double-clicks but does not protect a retry after an ambiguous response.

This is a concrete reliability gap, not a route mismatch. Before release, add an actor-scoped idempotency contract (same key + same normalized payload returns the original event; same key + changed payload conflicts), including attendee/property links and reminder outbox creation in the same transaction. Preserve `requestId` as audit correlation if the command key is separate. No implementation was made in this audit slice.

### Runtime boundary and verification

The first-slice runtime source constructs the calendar event, aggregate calendar, showing-feedback and task-scope repositories and injects them into the CRM handler. But active candidate `server.mjs` remains under the RC-0.3 containment recorded in Release Control §35: only ingress and voice are mounted. Thus these are coherent dormant source contracts, not live routes.

**Verification boundary:** static source inspection only. No tests, parser, CI, HTTP request, server, database, migrations, browser, deployment, notification worker or reminder delivery was executed. Runtime acceptance remains `NOT_RUN`; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 24. RC-0.3 contract slice: real-estate catalogue, record browser and custom metadata

**Status:** `STATICALLY_TRACED / BFF-METHOD-QUERY PARITY CONFIRMED / ROLE AND RECORD SCOPE PARTLY CONFIRMED / CUSTOM-FIELD AUDIT GAP OPEN / ACTIVE RUNTIME UNMOUNTED`.

Source snapshot:
- UI `app.js`: `eb619290d54f682f529780f1fb6b2d9c93b79424`.
- BFF `event-core-auth-proxy.mjs`: `7f34356ef23bf123764fa50c8633279c6b2acea3`.
- CRM handler `crm-http.mjs`: `00dc89fd4bc8b84c7d0645666e8a6cba4f39495b`.
- Catalogue repository `real-estate-catalog-repository.mjs`: `c376490ead77a2efac9e43942d55dbd8eaca36f4`.
- Object/field metadata repository `object-field-metadata-repository.mjs`: `54b908a87b6b4d91ae2cdf9bd0a6f69e7ca21d92`.
- Record browser scope repository `crm-record-scope-repository.mjs`: inspected; route/list scope evidence below.
- Record command repository `crm-record-command-repository.mjs`: `5bf5f9875f0cd3a22d93a7260743c9e3a9fa39b5`.
- Page layout repository `record-page-layout-repository.mjs`: `3c75ef91840e1b6bb1bfbd2889f3d6380c24ac54`.
- Widget config repository `record-page-widget-config-repository.mjs`: `44f3b79ed037180c92dab07bc55a7296945f577d`.

### Catalogue routes and policy

UI list/create/update callers for `developers`, `projects` and `properties` match BFF GET/POST collection and PATCH UUID item routes. Query allowlist is `q,limit,offset,projectId,status`; Event Core validates pagination, search length, UUID project filter and status. Repository validates active agent/manager principals; list is available to both roles, while create/update are manager-only. Manager mutations validate developer/project references against active/eligible parent rows, lock the updated catalogue row, and write audit records. Property creation/update also writes property history for creation, price/status/detail changes. Catalogue data is staff-maintained; it is not evidence that KEY OS reserves a developer unit or independently confirms inventory.

### Record browser and metadata routes

UI uses record collection/detail/column routes, custom field values, bulk lead values, page layout, widget catalog/config and field presentation. BFF method/query allowlists match the inspected UI calls:
- `GET /api/crm/records/:objectKey` with bounded filter/sort/group/column parameters;
- `GET /api/crm/records/:objectKey/:recordId`;
- `GET /api/crm/records/:objectKey/columns`;
- `GET/PATCH /api/crm/metadata/objects/:objectKey/records/:recordId/values`;
- lead-only bulk `GET /api/crm/metadata/objects/leads/records/values?ids=...`;
- `GET /api/crm/metadata/objects`, object definition and page-widget catalogue;
- `GET/PUT` page layout and widget instance config;
- manager-only `POST` custom field and `PATCH` field presentation.

Repository-level scope:
- Record browser scopes agent contacts through at least one currently assigned lead, tasks by current assignment or current lead ownership, and interactions/deals by current lead ownership. Managers are validated as active managers.
- Agent custom-field access is restricted to the `leads` object and current lead ownership. Bulk values apply the same lead-owner predicate. Fields marked hidden for the current role are omitted.
- Custom-field writes lock the lead/record row `FOR SHARE`, keeping assignment stable until commit; field metadata is checked for active/non-system status and role visibility before values are written.
- Managers alone may create custom fields, change field presentation, save page layouts and widget configuration. Layout/widget writes use expected-version compare-and-swap; widget definitions/configuration are normalized against supported widget schemas.
- Task/contact detail mutations in the record command repository are manager-only, lock the target row, and write audit events.

### Open issue: custom-field changes have no explicit audit write

The inspected `object-field-metadata-repository.mjs` creates custom field definitions, changes presentation and updates custom field values, but these methods do not write `key_audit_events` or a dedicated metadata history record. The value update is transactional and role-scoped, but there is no durable actor/change audit in this repository path. The page-layout and widget-config upserts likewise use version checks but do not visibly write audit/history rows. Treat these as release-policy gaps to resolve: at minimum audit custom-field value changes with actor, object/record, field keys and safe before/after values (avoid logging sensitive raw values where inappropriate); decide whether metadata/layout configuration changes require a separate admin audit. No code change was made.

### Other boundaries

- Agent custom-field writes are restricted to leads, while the record browser exposes additional object families to managers. This is intentional in current repository checks; do not broaden agent access by UI configuration.
- No explicit agency/tenant discriminator was confirmed in the inspected catalogue/metadata queries. If multiple agencies share one database/catalogue, tenant isolation requires an explicit schema/policy acceptance.
- Active candidate `server.mjs` remains ingress + voice only under RC-0.3 containment. These routes and repositories are dormant source capability, not live API paths.

**Verification boundary:** static source inspection only. No tests, parser, CI, HTTP request, server, database, migrations, browser, deployment or real catalogue/record operation was executed. Runtime acceptance remains `NOT_RUN`; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 25. RC-0.3 contract slice: sales analytics, KPI plans, marketing analytics and spend

**Status:** `STATICALLY_TRACED / BFF-METHOD-QUERY PARITY CONFIRMED / MANAGER-ONLY REPOSITORY POLICY CONFIRMED / ACTIVE RUNTIME UNMOUNTED`.

Source snapshot:
- UI `app.js`: `eb619290d54f682f529780f1fb6b2d9c93b79424`.
- BFF `event-core-auth-proxy.mjs`: `7f34356ef23bf123764fa50c8633279c6b2acea3`.
- CRM handler `crm-http.mjs`: `00dc89fd4bc8b84c7d0645666e8a6cba4f39495b`.
- Sales analytics `crm-sales-analytics-repository.mjs`: `659397ecb40fb9f8252bbe8e5b014e32fa3744ca`.
- Marketing analytics `crm-marketing-analytics-repository.mjs`: `933a074d7ae2757733df24e5b2798b1b2fc03288`.
- KPI `agent-kpi-repository.mjs`: `321be6fd64d16c90bffac2ba37c2aceb5457ef00`.
- Marketing spend `crm-marketing-spend-repository.mjs`: `b2fc85fc05a0659eba134f5a8d7b79a2f018e318`.
- Dashboard aggregation `crm-widget-aggregation-repository.mjs`: `a04f7c992fe686c23f1b5b8272cf1e434dd59340`.

### Route contract parity

UI callers match BFF and handler method/query definitions for:
- `GET /api/crm/analytics/sales?from&to`;
- `GET /api/crm/analytics/marketing?from&to`;
- `GET /api/crm/analytics/widgets?from&to[&compare]`;
- `GET /api/crm/kpi/agents`;
- `GET /api/crm/kpi/plans?periodMonth=YYYY-MM-01`;
- `POST /api/crm/kpi/plans`;
- `GET /api/crm/kpi/performance?periodMonth=YYYY-MM-01`;
- `GET/POST /api/crm/marketing/spend` (GET requires `from,to`; POST has no query).

BFF allowlists the exact methods and query keys. Event Core independently rejects duplicate/unknown query keys, validates date ranges, restricts dashboard comparison to `none|previous`, and verifies mutation integrity for KPI plan and marketing spend writes.

### Roles, business semantics and audit

- Sales analytics, marketing analytics, dashboard aggregation, KPI plans/performance and marketing spend are manager-only at repository level; active manager principal and UUID are required.
- Sales analytics cohort is leads received in the requested UTC date window; it derives deal stages from lifecycle events and includes funnel, stage aging/transitions, response time, agent activity and showing follow-up coverage. Date span is capped at 366 days.
- Marketing analytics uses lead source/channel and UTM attribution plus staff-entered marketing spend; reconciliation is explicitly classified by exact source/channel/campaign, partial source/channel or campaign match, or unmatched. It does not claim that attribution is causal or that spend is reconciled financially.
- Dashboard aggregation validates the date window (maximum 366 days) and optionally compares the immediately preceding equal-length period. Null/zero denominators remain explicitly non-comparable rather than fabricated percentages.
- KPI plan creation accepts only the seven named metrics, 1–7 unique targets, a month boundary and active target agent. Actor/agent/month advisory lock serializes version creation. Actor-scoped idempotency returns the existing plan for identical target payload and conflicts on changed payload. New plan and audit event are committed together; prior plan versions remain in history, while current performance reads the latest version per agent/month.
- Marketing spend creation is manager-only, validates date, positive decimal amount and ISO currency, rechecks active manager under row lock and writes an audit event transactionally. Spend list is capped at 1,000 entries per request.

### Scope caveat

These report repositories aggregate across all records in the database and rely on manager-only access; no explicit agency/tenant discriminator appears in the inspected SQL. This is acceptable only if the database is a single-agency boundary. If multiple agencies share the same database, tenant partitioning and report filters are required before release.

### Runtime boundary

The first-slice runtime source composes these repositories, but active candidate `server.mjs` remains ingress + voice only under RC-0.3 containment. No report, KPI or marketing route is live through the active server at this snapshot.

**Verification boundary:** static source inspection only. No tests, parser, CI, HTTP request, server, database, migrations, browser, deployment or real finance/marketing data operation was executed. Runtime acceptance remains `NOT_RUN`; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 26. RC-0.3 contract slice: notifications, operations overview and workflow automation

**Status:** `STATICALLY_TRACED / BFF-METHOD-QUERY PARITY CONFIRMED / MANAGER-ONLY AUTOMATION / RECIPIENT SCOPES TRACED / ACTIVE RUNTIME UNMOUNTED`.

Source snapshot:
- UI `app.js`: `eb619290d54f682f529780f1fb6b2d9c93b79424`.
- BFF `event-core-auth-proxy.mjs`: `7f34356ef23bf123764fa50c8633279c6b2acea3`.
- CRM handler `crm-http.mjs`: `00dc89fd4bc8b84c7d0645666e8a6cba4f39495b`.
- Notification repository `crm-notification-repository.mjs`: `6f76191f4c27820c69f451bcbfe5a7267dca915b`.
- Workflow engine `crm-workflow-engine-repository.mjs`: `810ab11c9a5a42d1754a055accef84023b6cebf3`.
- Workflow policy/preview repository `crm-workflow-automation-repository.mjs`: `298a4c8dfdeee68637d5192e20336e11818fb2f7`.
- Workflow definition contract `crm-workflow-definition-contract.mjs`: `29e9a96d2c3a085491dfbcb905236aed433671a9`.
- Operations overview `crm-operations-repository.mjs`: `b95db020ce2120c0f5058f2c2b8cf58deade4684`.

### Route contract parity

UI callers match BFF and handler routes:
- `GET /api/crm/notifications?limit`, `POST /api/crm/notifications` (mark current user's notification read);
- `GET /api/crm/operations/overview`;
- `GET/PUT /api/crm/automation/policies`;
- `GET /api/crm/automation/preview?limit`;
- `GET/POST /api/crm/automation/workflows`;
- `PUT /api/crm/automation/workflows/:workflowId`;
- `POST /api/crm/automation/run`;
- `GET /api/crm/automation/notifications`.

BFF method/query allowlists match these routes. Event Core independently validates query/body shape, limits and mutation request integrity. No UI/BFF method or query mismatch was found in the inspected callers.

### Notifications and operations scope

- Notification repository validates active agent/manager principals. Agent-facing notifications are scoped to their lead assignment, task assignment/reassignment, attendee/responsible-agent relationships and recipient-specific workflow notifications. Manager-only task status changes and manager operational/KPI signals are included only for managers.
- Read receipts are keyed by current principal ID plus notification key; marking a notification read does not mutate the underlying lead/task/event.
- Operations overview is manager-only and reports workload, overdue/due-soon tasks, unassigned leads and leads without recorded outbound contact. UI explicitly labels these as operational signals, not an automatic agent quality score or inferred overload rating.
- Operations and notification calculations use recorded CRM facts; absence of a logged interaction is not proof that no real-world contact occurred.

### Workflow policy and engine contract

- Policy/preview repository is manager-only. The supported policies are first response, lead inactivity and overdue task. Threshold is bounded from 1 to 10,080 minutes. Policy writes lock the policy row and write an audit event. Preview returns candidates and suggested actions; it does not itself mutate leads or tasks.
- Workflow definitions are manager-only, versioned and audited. Create is actor-scoped idempotent: identical payload returns the existing definition; changed payload with the same key conflicts. Update locks the definition and records before/after state.
- Definition registry currently allows seven audit-event triggers: manual lead creation, lead assignment/reassignment, interaction recorded, property feedback recorded/corrected and task created.
- Only two action types are enabled: `notify_manager` and `notify_assignee`, both in-app notifications. No external email/SMS, outbound messaging, lead mutation or task mutation action is enabled in this registry.
- Conditions are allowlisted: source, channel, status and minimum event age. Unsupported trigger/action/condition values are rejected.
- Manual processing is manager-only and requires mutation integrity. Runs are unique by workflow + source audit event; notification rows are unique by run + recipient. Recipients are resolved from active managers or the current active agent assignment, not from arbitrary workflow-supplied user IDs. The engine records completed/skipped runs and notification counts transactionally.
- Notifications from the workflow engine are separately listed for managers; recipient-specific in-app notifications are also surfaced by the main notification repository.

### Open operational gates

- Workflow execution is exposed as a manager-triggered batch endpoint in the inspected UI/handler; no autonomous scheduler/worker was proven in this slice. Do not describe policy previews or workflow processing as automatically running in the background without a separately accepted worker.
- Workflow engine processes a bounded batch inside a database transaction. Operational throughput, lock contention, crash recovery, outbox delivery and multi-instance scheduling require runtime/operations acceptance.
- Manager policy, notification and workflow repositories show no explicit agency/tenant discriminator. The same single-agency database boundary caveat in §25 applies if shared-database multi-agency deployment is intended.

### Runtime boundary and verification

These repositories are present in first-slice runtime source, but active candidate `server.mjs` remains ingress + voice only under RC-0.3 containment. No notification or workflow route is currently live through the active entrypoint.

**Verification boundary:** static source inspection only. No tests, parser, CI, HTTP request, server, database, migrations, browser, deployment, scheduled worker or notification delivery was executed. Runtime acceptance remains `NOT_RUN`; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 27. RC-0.3 contract slice: finance read/write routes, evidence and reconciliation

**Status:** `STATICALLY_TRACED / BFF-METHOD-QUERY PARITY CONFIRMED / MANAGER ACTION POLICIES AND DB AUDIT TRIGGERS CONFIRMED / COMMISSION-EVIDENCE AUDIT GAP OPEN / ACTIVE RUNTIME UNMOUNTED`.

Source snapshot:
- UI `app.js`: `eb619290d54f682f529780f1fb6b2d9c93b79424`.
- BFF `event-core-auth-proxy.mjs`: `7f34356ef23bf123764fa50c8633279c6b2acea3`.
- CRM handler `crm-http.mjs`: `00dc89fd4bc8b84c7d0645666e8a6cba4f39495b`.
- Finance command repository `finance-repository.mjs`: `77f8464cbe164c523b4b5e6b0e00847925ad32c6`.
- Finance read model `finance-read-model.mjs`: `f631ac52c076f68921f600c6e8ab292ba61cf639`.
- Finance migration `012_finance_core.sql`: `1c3f1400d9488fed445618213757f66e0c39b6b2`.
- First-slice runtime policy composition `first-slice-crm-runtime.mjs`: `6fe89bfd083bc60a65a36158eef16c5981ad1f31`.

### Route contract parity

UI finance calls match BFF allowlists and Event Core handler methods for:
- GET overview, deal list/detail, unreconciled movement queue, expenses and agent compensation/summary;
- POST commission basis, expense, movement, expense payment, reconciliation, agent allocation, agent payout, payout reversal, and commission-basis evidence add/revoke.

BFF explicitly allows the UI's `POST /api/crm/finance/expenses/:expenseId/payments` route. Query keys are bounded per collection; writes reject query strings and use exact body allowlists plus mutation-request integrity verification. No mismatch was found in the inspected finance callers.

### Read and write authorization

- Finance read model validates an active actor and invokes mandatory injected read policies. First-slice runtime maps both finance-wide and deal-finance reads to manager-only `finance.read`.
- Every finance command requires an active trusted actor and mandatory injected action policy. Runtime maps commands to explicit grants: commission basis record; agent commission configure; expense record; movement record; movement reconcile; agent compensation pay/refund; evidence add/revoke.
- Command authorization is evaluated against canonical DB-loaded deal, booking agent, expense, movement, attachment or commission-basis facts, rather than trusting a client-supplied actor/owner label.
- Finance read models use repeatable-read snapshots. The route and UI labels distinguish operational records and unreconciled items; the finance module does not claim tax accounting, statutory P&L, bank synchronization or FX conversion.

### Financial invariants confirmed in source

- One commission basis is recorded against a canonical KEY OS deal; confirmation requires positive expected commission and valid clean deal-attachment evidence. Confirmed basis cannot be silently unconfirmed.
- Agent commission allocation requires confirmed commission basis/evidence and the deal's canonical booking agent; rate is bounded to 100%.
- Expenses distinguish fixed/variable and direct-deal/overhead classes. Direct deal cost requires canonical deal ID; planned/accrued/cancelled obligation state is distinct from payment. Actual payments are separate movements and cannot exceed outstanding accrued expense.
- Movements are positive decimal amounts with explicit direction and currency. Commission receipt/refund requires a deal; agent payouts require canonical agent/deal/month/allocation and available earned balance. Internal transfers require a transfer group.
- Movement facts are immutable after creation except a one-way evidence-backed transition from unreconciled to reconciled. Reconciliation requires a reason/evidence reference and expected version. Reversal must be opposite-direction, same-currency/same-link and amount-bounded; payout reversals require a reconciled original and cannot exceed remaining eligible amount.
- Command idempotency is actor-scoped and namespace-specific; reuse with changed payload conflicts. Transactional locks protect canonical deal, expense, movement, allocation and evidence state.
- Migration 012 installs database triggers that append commission-basis, expense and movement insert/update events to `key_audit_events`. It also rejects delete/truncate, enforces version/reason/request identity for updates, and restricts movement mutation to reconciliation metadata.

### Open issue: commission evidence association/revocation audit

The command repository inserts and revokes rows in `key_finance_commission_basis_evidence` and `key_finance_commission_basis_evidence_revocations`, but migration 012 defines shared-ledger audit triggers only for the parent commission-basis, expense and movement tables. The evidence association/revocation tables have no visible audit trigger in this migration, and the command repository does not explicitly insert a corresponding `key_audit_events` row. Thus the fact that a file was attached to or revoked from a commission basis is not independently represented in the shared audit ledger by the inspected paths. Add an explicit append-only audit record or DB trigger for both operations before finance acceptance. Do not confuse the attachment's own upload/scan audit with the separate financial evidence-link decision.

### Runtime boundary and verification

The first-slice runtime composes the finance repositories and maps mandatory action policies, but active candidate `server.mjs` remains ingress + voice only under RC-0.3 containment. No finance endpoint is currently live through the active entrypoint.

**Verification boundary:** static source inspection only. No tests, parser, CI, HTTP request, server, database, migrations, browser, deployment or real financial operation was executed. Runtime acceptance remains `NOT_RUN`; product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 28. RC-0.3 authorization reconciliation: named actions, owner decisions and active containment

**Status:** `CURRENT-SOURCE-RECONCILED / POLICY DECISIONS PARTLY CLOSED / BUYER-MATCHING ACTION GAP + FIELD-05 + LEAD-LIFECYCLE GATES OPEN / ACTIVE CRM ROUTES UNMOUNTED`.

Rechecked current source against the authorization negative-test inventory and owner decision records.

### Current protected-route boundary

Active candidate `server.mjs` (`fa1c628c6ddf0252d1530e1fcecb08eaad9f623f`) composes ingress and voice only. It does not initialize employee-auth or first-slice CRM runtime and does not pass login/MFA/logout/CRM handlers to the HTTP server. The first-slice runtime remains dormant source capability. Its task status and handoff policy callbacks must not be interpreted as active route exposure.

### Owner decisions now reflected in current policy

- Task status Issue #47: current assignee only; ordinary `open → completed` and `open → cancelled`; terminal cross-transitions/reopen denied; same-state no-op; no manager override. Repository enforces graph and shared task version.
- Task handoff Issues #34/#48: active agents only, authoritative role revalidated transactionally; manager selects every open-task recipient individually; recipient may differ from new lead owner; all lead/task changes atomic. UI now supports per-task choice.
- FIELD-02: property attachment reads are limited to property links through current assigned deal/showing work; manager read remains agency-wide; agent property writes denied.
- FIELD-03: former booking agent has read-only access to the specific booked deal and its deal-owned lifecycle/document/attachment history; no access to the originating lead/contact or mutation rights.
- Calendar attendee response: HTTP requires `calendar.event.respond`; action policy grants agent/manager, while repository still requires attendee membership and scheduled event.
- Metadata object list: field definitions are role-filtered and internal settings are omitted from list response.

These decisions/repairs supersede stale wording in Security Inventory §§7–9. Source/test commits are recorded there; no current-candidate test execution is claimed.

### Confirmed remaining action/policy gaps

1. Buyer requirement save (`PUT /api/crm/leads/:id/buyer-matching`), shortlist add (`POST /shortlist`) and shortlist update (`PATCH /shortlist/:itemId`) have transactional manager/current-owner repository checks, but no dedicated named `authorizeAction` gate in `crm-http.mjs`. Owner must decide whether to add explicit action capabilities and their role grants. Do not remove repository scope.
2. FIELD-05 remains open: catalogue developer phone/email are returned to agents. Owner must classify them as shared business contact details or manager-only/internal.
3. Issue #49 remains open: lead lifecycle status/stage graph, pause/close/complete/reopen, completion evidence, working calendar and exchange claim/preview scope are not approved. Do not implement lifecycle transitions by inference.
4. Native PII/free-text projection still needs a complete role × object × field inventory and raw-response negative assertions; custom-field visibility alone is not enough.
5. Manager analytics/catalogue/metadata SQL has no confirmed agency discriminator in the inspected paths. Shared-database multi-agency deployment requires explicit tenant partitioning and report scoping; single-agency database boundary must be documented if that is the intended deployment model.

### Other source repairs rechecked

The current BFF contains one canonical route array/export and includes finance unreconciled-movement plus commission-evidence add/revoke paths. The current attachment repository applies FIELD-02 property scope. The current deal scope includes immutable booking-agent read-only access. The metadata repository applies role-visible definition projection. These are source facts only; no parser/test/runtime acceptance was executed.

### Acceptance boundary

This reconciliation does not authorize mounting employee-auth or CRM routes. No tests, syntax check, CI, server, database, migrations, browser, deployment or network probe was run. RC-0.3 remains partial; release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

### 29. RC-0.3 native-field projection review — 2026-12-12

Reviewed current candidate repository SELECT projections and corresponding CRM HTTP route responses. Agent lead list/detail includes contact name, phone and email but only for assigned leads; manager lead list/detail is agency-wide. Agent contact detail remains linked-lead scoped; manager contact search is gated by role and the named lead-creation action. Task descriptions and interaction notes are returned as free text under task/lead scope. Deal reads expose booking/project/property and booking-agent metadata, not commission/payment details in the dedicated deal scope. Catalogue developer phone/email are returned to both roles and remain FIELD-05 OWNER_DECISION_REQUIRED. Attachment list exposes filename and review note, with agent parent scope and a wider manager projection.

**Important correction:** tenant isolation is not an unresolved product gate. Owner decision D-02 explicitly fixes the product to one agency / one legal entity and rejects multi-tenancy. Keep cross-agent record isolation as acceptance; do not introduce organization_id/membership infrastructure.

Open decisions: developer contact classification; free-text content/retention policy; route-family raw-response negative assertions. Exact evidence and field-by-field matrix are in Security Inventory §17. This remains source review only; no test or runtime acceptance was executed.

### 30. RC-0.3 mutation-to-action authorization gap review — 2026-12-12

Static comparison of `crm-http.mjs` with `KEY_OS_FIRST_SLICE_ACTION_POLICY` confirms explicit named-action checks for lead create/update/assignment, interactions, calendar, task status, deal document actions and finance mutations. The reviewed buyer-matching/shortlist, saved-view, metadata/schema/relation/widget configuration, workflow automation and KPI-plan mutation branches do not call the named action authorizer, although request-integrity checks and selected role/repository controls are present.

Do not treat request-integrity verification as authorization. These are candidate-runtime source gaps, not live route findings: CRM/auth remains unmounted in active `server.mjs`. Exact family list and required remediation sequence are in Security Inventory §18. Issues #49 and #50 remain open; lifecycle/exchange actions must not be activated by inference.

### 30.1 Extended mutation-path pass

The extended handler review adds missing named-action checks for deal creation, marketing-spend creation, workflow run, notification mark-read and KPI-plan creation. These sit alongside the buyer matching/shortlist, saved-view, metadata/schema/relation/widget and workflow configuration gaps already recorded in §30. The recontact-task and property-feedback branches do call named action authorization. Exact route families and caveats are in Security Inventory §18.5.

### 30.2 Full-surface mutation inventory extension

The extended source pass identified further candidate mutation families without distinct named-action checks: attachment upload/complete/review/delete; catalogue create/update; task/contact detail edits; saved views; relation records and relation schema; widget/page-layout/custom-field configuration and custom values; workflow configuration and execution; notification mark-read; KPI plans; marketing spend; deal creation. The finance expense-payment route currently checks `finance.movement.record`, which requires a semantic least-privilege decision. Some routes have manager-role gates or repository scope checks; those controls are not substitutes for explicit capability policy. Exact table and closure criteria are in Security Inventory §18.6–18.8.

### 30.3 Proposed named-action taxonomy and approval boundary

Security Inventory §18.9 now proposes stable capability names for every outstanding mutation family, with candidate role decisions explicitly marked NOT APPROVED. This is a design register only: no grants were added to `authz.mjs`. Buyer requirement/shortlist mutations are tracked separately from generic lead editing. The finance expense-payment action is proposed as distinct from `finance.movement.record`.

### 30.4 D-05 owner-policy reconciliation

The extended proposed action list is not an approved grant list. Security Inventory §18.10 and D-05 §10 separate (a) already owner-approved action keys present in `authz.mjs` from (b) additional mutation families that remain NOT_APPROVED. Manager role checks and repository scopes do not substitute for owner approval or a named capability. Issues #49/#50 and FIELD-05 remain independent blockers. No source authorization policy was expanded.

### 30.5 Call-graph correction for approved actions and assignment integration

A handler-only grep is insufficient to classify delegated authorization. The current call graph confirms:
- `deal.contract.confirm_signed` is enforced by the `authorizeConfirmSigned` callback injected into the deal lifecycle repository by `first-slice-crm-runtime.mjs`; the callback is manager-only and resource-scoped to the deal.
- Expense payment is a forced `expense_payment` outflow and is authorized as `finance.movement.record` in both the HTTP handler and the runtime repository policy callback. A separate payment capability is not currently owner-approved.
- The separate `spikes/lead-assignment/src/repository.mjs` enforces injected `lead.assign` / `lead.reassign` authorization inside its transaction. The generic CRM handler accepts an injected `assignmentRuntime`, but the canonical `first-slice-crm-runtime.mjs` does not instantiate or inject the spike repository/runtime. The active Event Core server remains ingress + voice only. Treat assignment as a proven isolated command plus an outstanding canonical integration/acceptance item, not as an active route.

These corrections supersede any handler-only interpretation in §30.3–30.4. No grants, UI, source behavior, tests or route mounting changed.

### 30.6 D-05 named action enforcement for lead reads

Implemented the missing named-action checks in the CRM HTTP handler for lead list and detail:
- Agent reads require `lead.read.assigned`.
- Manager reads require `lead.read.agency`.
- Missing/throwing policy, unknown role or mismatched capability denies before repository access.
- SQL-level assigned-agent and manager agency scope remains independently enforced.

The source and negative-test changes are commits `90d8c8fadd3821620c851b6edd7f9dead0be4103` and `44646898c4727c1fe4cc528a3a58a176a356375e`. Test source has not been executed. This does not mount CRM routes or close actual-server acceptance.

### 30.7 D-05 read checks for contact and task

The previously approved D-05 read actions are now explicit in the policy map and enforced before repository access:
- Contact detail: agent-only `contact.read.via_assigned_lead`, resource-bound to the linked lead ID.
- Task list/detail: agent-only `task.read.visible`; detail is resource-bound to the task ID.
- Missing/throwing policy and non-agent role deny; repository-level contact linkage and task assignee/current-lead-owner SQL scopes remain independent requirements.

Commits: policy `1afc37b`, HTTP `1b1bd35`, test source `46e1494`. Tests not run. CRM remains unmounted.

### 30.8 Finance read capability wiring

All manager finance GET surfaces in `crm-http.mjs` now require the already-approved `finance.read` action before read-model access: unreconciled movements, expenses, agent compensation/list and summary, finance deals/list and detail, and overview. Role check remains manager-only; repository/read-model scope remains independently required. Missing/throwing policy denies.

Commits: `1ab9da2`, `c5c6f71`; test source `b901177`. Tests not run.

### 30.9 Attachment and catalogue read-scope reconciliation

Source review confirms generic attachment reads are parent-scoped in the repository before projection: assigned lead/contact; current owner or immutable booking agent for deal; property through current assigned deal/showing. Manager access remains agency-wide. Download repeats authorization under row lock and requires available state. Review queue/review are manager-only and audited. Existing attachment repository tests cover former booking-agent read-only, reassignment, property scope and manager/agent separation.

No generic attachment mutation capability is owner-approved by D-05; no grant was added. Catalogue GET remains active-principal + repository projection; catalogue writes are manager-only. Developer phone/email remain exposed to agents and FIELD-05 unresolved. No source changes; tests not run.

### 30.10 RC-0.3 remaining read-route authorization pass

The route/repository pass distinguishes named D-05 reads from repository-only scope:
- Named and enforced: lead list/detail, contact detail, task list/detail, finance read.
- Repository-scoped without an approved named read action: calendar tasks/events, lead timeline, lead-deal list, buyer-matching GET/suggestions, relations, catalogue, attachments, metadata, saved-view metadata, notifications and global search. Preserve their SQL/principal scopes; do not manufacture a capability.
- Calendar agent scope is assignee/current-lead-owner for tasks and lead-owner/responsible-agent/attendee for events; manager may query agency-wide or a selected active agent.
- Global search applies agent scoping to CRM leads/contacts/tasks/deals, but developer/project/property branches are not agent-filtered. Developer search includes phone/email; FIELD-05 therefore applies to search as well as catalogue projections.
- Sales/marketing analytics, dashboard widgets and KPI performance are manager-only in repositories but have no approved D-05 named read key. D-05 §10 leaves broad client-data dashboards undecided. Calendar read similarly has no read key; event mutation keys do not imply read.
- Saved-view metadata is owner/personal or manager-shared, with team defaults manager-only. Notification list is recipient-scoped plus manager operational/KPI-derived items; mark-read remains an unapproved mutation.
- Existing HTTP tests do not yet provide a complete missing/wrong/throwing-policy negative matrix for these route families. Add only after the owner policy decisions are recorded.

No capability/grant or source/UI behavior changed. No tests run. CRM remains unmounted in active server.

### 30.11 RC-0.3 buyer matching and booking command trace

UI/BFF/Event Core route-family trace confirms:
- Buyer requirement: GET `/api/crm/leads/:id/buyer-matching`, PUT same path; suggestions GET; shortlist POST and item PATCH. BFF patterns exist. HTTP writes require mutation-integrity verification, while no named `authorizeAction` check is present. Repository adds active principal, current-lead-owner/manager scope, lead row locking, transactional writes and audit. Current D-05 policy has no buyer-matching read/write keys. Owner approval and explicit named action wiring are required before mounting.
- Lead-to-deal booking: BFF pattern exists for POST `/api/crm/leads/:id/deals`. Handler checks manager role + request integrity; repository callback checks manager and booking agent equals current lead owner. Repository locks lead, validates active agent/property/project, and serializes idempotency. No named `deal.create` action is in the approved D-05 map. The command records externally confirmed booking only and must not reserve inventory.
- Deal read/lifecycle are separate from booking creation; read scope permits current lead owner or immutable booking agent for the specific deal, with former booking agent read-only. Lifecycle transition is separately protected by manager action for contract signing.

BFF route inclusion does not imply authorization. Candidate CRM remains unmounted in active server. No source/UI change or tests.

### 30.12 RC-0.3 calendar response and pending mutation action reconciliation

Current-source verification corrects the historical calendar-response gap:
- `POST /api/crm/calendar/events/:eventId/response` verifies mutation integrity, requires the existing approved `calendar.event.respond` named action scoped to the event, then calls the repository.
- Repository row-locks the event and attendee, requires `scheduled` status and actual attendee membership, and writes `calendar_event.responded` audit on a changed response.
- D-05 §10.1 already approves this action for agent/manager. No new capability is needed. The old Security Inventory §9.4 finding is superseded; tests remain NOT_RUN.

Mutation routes that remain unapproved by D-05 §10.2:
- Saved-view create/update/default/delete: HTTP verifies mutation integrity; repository enforces personal owner/shared manager/team-default manager. These checks do not replace a named action. Do not mount writes until owner approves action names, actors and scopes.
- Notification mark-read: HTTP verifies mutation integrity; repository keeps notification keys recipient-scoped. D-05 does not approve the mutation or a named action. Keep it unavailable until owner approval and enforcement.
- This does not invalidate saved-view metadata reads or recipient-scoped notification list reads; read visibility and mutation authority are separate.

No source/UI changes or new grants. No tests run; candidate CRM remains unmounted.
### 30.13 RC-0.3 delegated named-action call-graph closure

The current 36-key action map was compared against direct action literals in `crm-http.mjs`. Two approved keys are intentionally enforced through injected repository callbacks rather than direct HTTP calls:

- `lead.reassign`: `first-slice-crm-runtime.mjs` composes `assignmentRuntime`; `lead-assignment-repository.mjs` determines assign vs reassign from locked state and calls the required authorization callback within the transaction.
- `deal.contract.confirm_signed`: runtime injects `authorizeConfirmSigned`; `deal-lifecycle-repository.mjs` requires manager role and callback approval scoped to the deal before the transition.

These are not missing HTTP checks; authorization is delegated to the transaction-owning repository/runtime seam. The source remains fail-closed when the callback is missing or denies. This static call-graph trace does not prove runtime composition or acceptance. No source/UI changes; tests not run.

### 30.14 RC-0.3 FIELD-05 end-to-end UI/API proof

Current UI-to-repository trace confirms the developer contact exposure:
- `renderRealEstateCatalogPanel()` fetches developer catalogue for agents and managers. The selected-record detail renders all response fields other than IDs/audit timestamps, so developer `phone` and `email` are visible to agents.
- `real-estate-catalog-repository.mjs` selects `phone,email` in the developer projection and accepts both active roles. HTTP catalogue GET has no role-specific projection.
- Global search UI displays title/subtitle. Developer SQL searches phone/email without returning them in subtitle; an agent can nevertheless discover matching developer rows by those fields. Clicking the result loads the full developer detail and displays phone/email.
- The developer create/edit forms are manager-only; this does not restrict read visibility.

D-05 §10.3 leaves FIELD-05 unresolved. No source/UI change is safe until owner decides separately whether agent access includes (1) display in catalogue detail, (2) matching/search by phone/email, and (3) navigation from global search to those fields. Once decided, enforce at server projection and search-query layers, not by hiding UI only. Add HTTP/repository assertions for both roles. Preserve current UI structure.

No source/UI changes; tests not run. CRM remains unmounted.

### 30.15 RC-0.3 buyer matching / deal booking action trace

Verified candidate composition and HTTP route behavior:
- `first-slice-crm-runtime.mjs` composes and injects buyer-matching repository into the CRM handler.
- Suggestions GET and buyer-requirement GET have no named-action authorization. Requirement PUT and shortlist POST/PATCH verify request integrity but have no named-action authorization.
- Repository row locks, lead scoping and audit writes are integrity controls, not permission grants. D-05 §10.2 leaves requirement/shortlist mutations unapproved and has no buyer-matching capability keys.
- Lead-to-deal POST has a manager role check and request-integrity check, but no approved `deal.create` action. The repository enforces current lead-owner booking-agent consistency transactionally; this is not a substitute for named HTTP permission.
- Issues #49 and #50 remain OPEN with unresolved lifecycle, exchange preview, claimant, manager preview, and task behavior decisions. Their current issue bodies still state decision/design only and prohibit source/schema/route activation.

Keep these paths unmounted. Do not invent action keys or alter role grants. After owner approval, add exact action checks before repository calls and negative HTTP tests that prove denied calls do not reach the repository. No source/UI changes; tests not run.

### 30.16 RC-0.3 calendar event create idempotency trace

The calendar create form generates a fresh UUID inside each submit handler. The UI does not retain the key for an ambiguous-response retry. BFF forwards POST /api/crm/calendar/events. Event Core validates requestId; repository stores it only as audit correlation. No actor-scoped idempotency claim, payload fingerprint, replay lookup or unique constraint exists in the create path.

The event/attendee/property/audit/reminder writes are transactional within one attempt, but a retry after an unknown response can create duplicate events and reminders. This is a P1 reliability gap, not a permission gap; calendar.event.create remains the named action gate.

Before runtime acceptance, add persistent actor-scoped idempotency with payload fingerprint, replay of the original event, conflict on changed payload, and atomic commit with event, attendee/property links, audit and reminders. UI must preserve the same key across retries and rotate only after definitive completion/new intentional create. Add concurrency, replay, changed-payload, rollback and actor-isolation tests. No source change until the command ledger/schema and migration-chain contract are designed together; do not mistake audit requestId for idempotency.

### 30.17 RC-0.3 attachment mutation action trace

Current candidate route trace:
- POST /api/crm/attachments/upload-intents → mutation-integrity verification → repository createUploadIntent; no named action check. Repository allows current-scope agent writes for lead/contact/deal parents; property writes manager-only.
- POST /api/crm/attachments/:id/complete → mutation-integrity verification → repository completeUpload; no named action check; parent write scope and upload state are rechecked.
- POST /api/crm/attachments/:id/review → mutation-integrity verification → repository review; repository is manager-only and state-checked, but no named action check.
- DELETE /api/crm/attachments/:id → mutation-integrity verification → repository delete; parent write scope and signed-contract/commission-evidence reference guards apply, but no named action check.

D-05 has no approved generic attachment upload/complete/review/delete capabilities. The repository's role and record-scope constraints are defense-in-depth, not substitutes for named permission. Keep these candidate mutations unmounted until exact owner-approved actions/actors/scopes are defined; then add HTTP denial-before-repository tests. No source/UI change and no tests/runtime operations.

### 30.18 Correction: attachment methods are currently BFF-allowlisted

The BFF route table explicitly allows upload-intents POST, attachment completion POST, review POST and attachment DELETE. They are not individually excluded at the proxy boundary. They remain unreachable only because the whole protected CRM/auth-proxy surface is disabled in the active server configuration. Before enabling that surface, remove these method patterns or implement approved named-action checks and denial tests. Do not label these four operations individually unmounted.

### 30.19 RC-0.3 BFF allowlist — unresolved mutation exposure inventory

Full CRM_ROUTES in event-core-auth-proxy.mjs was reconciled with current crm-http branches. The BFF explicitly admits the following unresolved writes:
- notifications POST (mark-read);
- saved-views POST/PATCH/PUT/DELETE;
- buyer-matching PUT and shortlist POST/PATCH;
- lead-to-deal booking POST;
- attachment upload-intent/complete/review/delete;
- automation workflow POST/PUT, automation run POST and policy PUT;
- KPI plan POST and marketing spend POST.

Their current Event Core branches rely on mutation integrity and repository role/scope/transaction guards, but the reviewed D-05 map does not provide approved named-action contracts for these mutations (see per-route findings above). These methods are not individually removed from BFF. They remain unreachable only while the protected CRM/auth-proxy surface is globally disabled.

Document-register and finance write routes also appear in BFF; Event Core contains named-action gates for document register and the finance paths have their own approved write-action checks. Verify exact D-05 names/scopes before activation; BFF presence alone is not proof.

Before enabling CRM, remove each unresolved method from the BFF allowlist or obtain exact owner approval, enforce named actions before repository access, and add denial-before-repository tests. No source/UI change or runtime operation.

### 30.20 Correction: approved document-register and finance write gates verified

The current D-05 §9 (source SHA 387f67984788cbb128aee1906e1e763f0fd3faa2), authz map and HTTP handlers agree:
- Deal document register uses deal.document_item.read/create/attachment.link/transition with deal resource scope before repository access; D-05 approves these for agent/manager, subject to repository deal scope.
- Finance write handlers use the exact manager-approved keys finance.movement.reconcile, finance.expense.record, finance.movement.record, finance.agent_compensation.configure/pay/refund, finance.commission_basis.record, finance.commission_basis.evidence.add/revoke.

These are not missing-action gaps. This corrects the provisional verification note in §30.19; unresolved BFF mutation families remain as listed. No tests/runtime operations.

### 30.21 Catalogue mutation BFF containment

D-05 §10.2 marks catalogue create/update NOT APPROVED. Removed POST on /api/crm/catalog/{developers|projects|properties} and PATCH on /api/crm/catalog/{kind}/{id} from CRM_ROUTES; catalogue GET remains available in the route table. Added proxy negative assertions (404, no upstream forwarding implied by route miss). Event Core source is unchanged and remains inaccessible through active CRM while global protected surface is disabled. Tests authored, NOT RUN.

### 30.22 RC-0.3 unresolved mutation containment at BFF

Removed the unapproved method patterns from CRM_ROUTES:
- buyer matching PUT, shortlist POST/PATCH, lead-to-deal POST;
- saved-view POST/PATCH/PUT/DELETE;
- attachment upload-intent/complete/review/delete;
- automation policy PUT, workflow POST/PUT, automation run POST;
- notification mark-read POST;
- KPI plan POST and marketing spend POST.

Corresponding GET/list/detail/report routes remain. Approved deal document-register and finance write routes were not changed. Catalogue writes remain blocked by §30.21. Proxy tests now assert blocked mutations do not reach upstream while approved reads continue. Tests are authored, NOT RUN; active CRM remains globally disabled.

## 30.22 RC-0.3 metadata mutation route containment — 2026-12-12

Candidate BFF route reconciliation against D-05 §10.2: unapproved metadata relation schema changes, relation record link/unlink, custom-field schema writes, custom record-value PATCH, page-layout/widget configuration PUT and generic custom-record details PATCH are no longer allowlisted. The specific relation-record GET is preserved. The approved lead detail route remains separate and unchanged. Negative proxy assertions were added; not executed. This is BFF containment, not Event Core authorization acceptance.

## 30.23 RC-0.3 lead mutation route availability reconciliation — 2026-12-12

The candidate BFF had admitted lead assignment POST and interaction POST despite D-05's explicit route-availability notes: assignment/reassignment HTTP route remains blocked, and interaction HTTP route is absent. Removed assignment POST while retaining its read route; removed interaction POST. This does not revoke the underlying owner-approved capabilities; it prevents BFF forwarding before the corresponding HTTP route implementation and acceptance exist. Lead collection POST and lead detail PATCH remain unchanged under approved manager capabilities.

### 30.23 correction — assignment route fully blocked

Final BFF re-fetch confirms no nested assignment route remains in CRM_ROUTES. Both assignment GET and POST do not reach Event Core; POST may receive 405 from the enclosing route-method guard. Interaction POST returns route miss. No assignment HTTP read or write is represented as available.

## 30.24 RC-0.3 calendar route and idempotency reconciliation — 2026-12-12

Calendar BFF mutations were cross-checked against active candidate HTTP handlers, named D-05 actions and repository operations. Create/update, attendance/correction, attendee response, recontact-task creation and property feedback have corresponding handlers and action checks; repository-level scope/state checks remain independent. Calendar read remains unchanged.

A P1 reliability gap blocks acceptance of calendar event create/update as retry-safe: create `requestId` is audit correlation only, not an idempotency key; the UI generates a fresh UUID on every submit. Update has optimistic version conflict protection but requestId remains audit-only. Recontact and property-feedback flows already use explicit idempotency keys. Do not disable the approved calendar routes as an authorization workaround; keep them behind the existing globally disabled CRM surface until the idempotency ledger, UI retry-key lifecycle and DB tests are delivered.

### 30.24 correction — interaction BFF route restored

The exact interaction POST entry is present in the active CRM route allowlist and matches the implemented Event Core handler. The route requires the approved `interaction.record_and_followup` action and repository lead scope. Assignment remains blocked.

## 30.25 RC-0.3 calendar named-action negative test coverage — 2026-12-12

Added HTTP regression test source for calendar event create, update and manager attendance correction. The tests cover missing/denied action callbacks, resource-bound update/attendance actions, additional assignment and completion permissions, and denial before repository access. This strengthens source-level proof only; tests were not run. Calendar create/update retry-safety and runtime acceptance remain open.

## 30.26 RC-0.3 task, calendar and interaction UI/BFF/Event Core wiring — 2026-12-12

Static reconciliation of the active candidate UI, BFF route allowlist and Event Core HTTP branches:

| UI operation | UI request | BFF | Event Core gate / repository |
|---|---|---|---|
| Agent task list/detail | GET /api/crm/tasks[/:id] | GET list + detail allowlisted | task.read.visible; task repository rechecks assignee/current linked-lead owner |
| Complete/cancel task | PATCH /api/crm/tasks/:id/status | PATCH status only | Request-integrity check + task.status.complete or task.status.cancel scoped to task; reopen rejected; repository owns transition |
| Record interaction + follow-up | POST /api/crm/leads/:id/interactions | POST restored and allowlisted | Request-integrity check + interaction.record_and_followup scoped to assigned lead; transactional repository command |
| Calendar aggregate | GET /api/crm/calendar | GET allowlisted with constrained query | Repository/principal scope; no new named read capability inferred |
| Calendar create/update | POST /api/crm/calendar/events; PATCH /api/crm/calendar/events/:id | Exact POST/PATCH patterns allowlisted | Existing create/update actions; update additionally requires assignment or terminal-transition action when those fields change |
| Attendance/response/recontact | POST matching event subroutes | Exact POST patterns allowlisted | Existing attendance/correction, response and recontact named actions plus repository state/participant checks |
| Property feedback | GET event property-feedback; POST lead/event/property feedback | Exact GET/POST patterns allowlisted | Repository event/lead/property scope and feedback idempotency |

No route mismatch was found for these operation families. Task UI controls are agent-only and expose only completed/cancelled transitions; Event Core rejects reopening. Interaction form keeps its idempotency key across retry. Calendar create/update still have the separately recorded P1 retry/idempotency gap in §30.16/§30.24; do not treat audit requestId or optimistic version as replay idempotency.

This matrix is static source proof only. The protected CRM surface remains globally disabled. Tests are authored but not run; no live runtime, browser, database, migration, CI or deployment acceptance is claimed. No UI structure or source route was changed in this audit.

## 30.27 RC-0.3 BFF route table syntax repair — 2026-12-12

The route table contained one incomplete RegExp/string declaration for a metadata-relation records endpoint that has no matching UI or Event Core route. Removed this orphaned malformed fragment only. Preserved the valid GET /api/crm/metadata/relations catalogue route and GET /api/crm/records/:objectKey/:recordId/relations route.

Added a proxy regression assertion for the preserved metadata relation catalogue GET. BFF source commit daccb50acb7499b227b28f2d0c480aa1567c47ab; test-source commit c0f2d3cb9590d0e9e031c92f67f67c391dea5fda. Tests not run and no syntax checker/runtime started; this is source inspection only.

## 30.28 RC-0.3 BFF recovery, read-route restoration and UI write gates — 2026-12-12

Correction to §30.27: the BFF defect was a repeated/truncated module concatenation, not one isolated malformed route. Restored a single coherent proxy module from the last clean baseline and re-applied the approved route allowlist. Current BFF is 249 lines with one CRM_ROUTES array and one proxy export; current SHA 85db45d0991d0ec46b70d62d3af606958597826e. Recovery commit fae68232433dc5ec57a26346d6f601ce6e79adf7.

Restored read-only paths required by existing UI: lead timeline, custom-record values, page-layout, widget config and metadata relation-record reads, while keeping their unapproved mutation methods unavailable. Existing approved task status, lead interaction, calendar, deal-document and finance routes remain. Assignment, buyer shortlist/requirements writes, lead booking, generic metadata/record writes, attachment mutations, saved-view mutations, automation writes/run, notification mark-read, KPI-plan writes and marketing-spend writes remain blocked.

Proxy test source now checks these retained GET routes and distinguishes 405 for a known path with a blocked method from 404 for an unlisted route. Test source commit ece5993b3493d227f24c0f7288a52072fd81882e; SHA f477847521fddb5d893fab3a9a138e8e6ce5fd8e. Tests not run.

The UI still renders controls for several blocked writes. Keep the screens and visual design, but before enabling CRM either disable/gate those controls in place with a clear reason or obtain exact owner approval and implement the corresponding named action. This is a release blocker, not a reason to delete the UI. CRM remains globally disabled; no runtime/CI/server/DB/browser/deployment acceptance is claimed.

## 30.29 RC-0.3 UI-to-route write gating — 2026-12-12

Added in-place UI gates for operations that remain intentionally unavailable in the BFF: lead assignment/reassignment; saved-view mutations/defaults (including generic object workspaces); buyer requirement and shortlist writes; lead-to-deal booking; catalogue create/update; attachment upload/completion/review; automation create/update/toggle/run; notification mark-read; KPI plan writes; marketing spend; page-layout/widget configuration saves; metadata field creation/presentation; custom-field values; and generic record-detail writes.

The gate helper runs after every CRM workspace render, disables matching forms/controls and inserts a short status explanation. Capturing click/submit listeners block the existing delegated write handlers as defense in depth. Read paths and approved task status, lead interaction, calendar, deal lifecycle/document-register and finance controls are deliberately not gated.

No screens, layout, styling system, form markup or write handlers were removed. The UI remains intact and the gated actions can be restored later when the corresponding owner decision, named action, BFF route and negative/positive tests are complete.

UI commits: `884cfd706d610fdb9becb3eb97759ae0716f24cd`, `39cf0c345092a3761a7ff45238d6e6668982bf8b`; current `app.js` SHA `23b67f00adc83fe41f519673c3e40d92a983ef34`. Tests/syntax check NOT RUN; no runtime/CI/server/DB/browser/deployment acceptance.

## 30.30 RC-0.3 UI write-gate event coverage correction — 2026-12-12

A fresh static re-fetch was performed after the in-place UI gates were added. Current source blobs:

- Local Admin `public/app.js`: `b6fa2f1e0505280409aeb64d395db8197740b0e9`
- Local Admin UI source test: `d0fa61598e4e8d3fe916b37a627cfb8bfe6f4e59`
- BFF `event-core-auth-proxy.mjs`: `85db45d0991d0ec46b70d62d3af606958597826e`
- Event Core `crm-http.mjs`: `c5741b31dabedcffa7544f43c8fe8885432b32e1`
- Event Core active `server.mjs`: `fa1c628c6ddf0252d1530e1fcecb08eaad9f623f`

The current UI source contains 125 actual `crmRequest(` invocations (excluding the helper declaration). The BFF contains one canonical CRM route table with 76 route-pattern entries. This is a refreshed count; earlier caller-matrix source SHAs and line numbers must not be reused as current evidence.

### Confirmed event-boundary defect and correction

The assignment/reassignment controls are `select` elements. Their existing delegated handler runs on `change` and first requests `GET /api/crm/leads/:id/assignment`, followed by the blocked POST if the flow continues. The BFF intentionally has no assignment subroute (both GET and POST are denied before upstream forwarding; see release-control §47.27).

The original UI gate disabled the select and intercepted click/submit, but did not intercept `change`. A programmatically dispatched change event could therefore reach the old delegated handler and attempt the unsupported GET. This was a real defense-in-depth gap even though ordinary user interaction with the disabled select was unavailable.

Correction:
- Added a capturing `change` listener using the same `crmUnavailableWriteTarget` lookup.
- The listener calls `preventDefault()` and `stopImmediatePropagation()` before the existing delegated change handler.
- Added a source regression test in `tests/crm-ui-request-sequence.test.mjs` asserting that the assignment select is covered and the capture guard precedes the delegated handler.

Commits:
- UI guard: `8ff78d8e0668ee16b826b22454cb3319e72e90a0`
- Regression test source: `3d049304c6037baa0496fc75cf904d3395d6d6bd`

### Current unsupported-write disposition

The current UI gate inventory covers every unresolved mutation family identified in the current UI caller scan: assignment/reassignment; saved-view create/update/delete/default; buyer requirement and shortlist writes; lead-to-deal booking; catalogue create/update; attachment upload-intent/completion/review; automation create/update/toggle/run; notification mark-read; KPI plan; marketing spend; page-layout/widget configuration; metadata field changes; custom-record values; and generic record-detail writes.

The corresponding mutation methods remain absent from the BFF allowlist or are not admitted by its method sets. Their Event Core handler/repository source may remain present, but that does not make the methods callable through the BFF. The UI controls/forms are gated in place. The approved calendar, interaction, task-status, deal lifecycle/document-register and finance write paths remain outside the gate list and retain their BFF entries.

The direct presigned-storage `PUT` in the UI is downstream of the attachment upload-intent flow and remains unreachable through the gated upload form; it is not an independent CRM write entry point. The legacy demo request helper is separate from the Event Core auth-proxy path; Local Admin disables demo API routes when the proxy is configured.

**Disposition:** the change-event bypass is source-corrected. No other active UI control was found in this pass that can invoke one of the intentionally unapproved write handlers through ordinary UI interaction. The old assignment handler remains in source but is unreachable through the disabled control and capture-phase change guard; its BFF route remains absent.

This is static source evidence only. Tests and syntax checking are NOT_RUN. No CI, server, database, migrations, browser, deployment or real-data operation was performed. UI gates remain defense-in-depth, not authorization. The Event Core active server still intentionally leaves CRM and employee-auth routes unmounted. RC-0.3 remains partial pending the remaining exact payload/response, route-action/read-policy, field-projection and negative-scope closure.

## 30.31 RC-0.3 lead and deal-document request-contract retry reconciliation — 2026-12-12

Current Local Admin UI/test source:
- `app.js`: `fd167c022060b47b02866779bcb640f6e6750e34`
- `crm-ui-request-sequence.test.mjs`: `794700bf2d9c8251adcfa2b927c26a500d66347b`
Event Core/BFF sources:
- `crm-http.mjs`: `c5741b31dabedcffa7544f43c8fe8885432b32e1`
- `event-core-auth-proxy.mjs`: `85db45d0991d0ec46b70d62d3af606958597826e`
- `manual-lead-repository.mjs`: `0216704ee44695cf8220a081bed7ac886b1b8236`
- `lead-details-command-repository.mjs`: `b01668646053519ebefaa2ca7d026f69d5430cc6`
- `crm-repository.mjs`: `216c04990e919ecdb63a2b1439036cad66023152`
- `deal-document-register-repository.mjs`: `d55e3fbd33357f8fbbacf3f8b44fc20e649f6efe`

### Exact route and payload contracts

| UI operation | BFF | Event Core / repository contract | UI response handling |
|---|---|---|---|
| Manager creates lead | `POST /api/crm/leads` | Manager role; mutation-integrity verification; `lead.create` or `lead.create_from_existing_contact`; strict request allowlist. New contact and selected contact are mutually exclusive. Repository fingerprints payload and replays same-key/same-payload requests. | Reads `item.duplicate`; resets/hides form only after success, then reloads workspace. |
| Manager updates lead details | `PATCH /api/crm/leads/:id/details` | Manager role; mutation integrity; `lead.update.details`; requestId + expectedVersion + nonempty allowlisted changes. Repository locks lead, checks version, fingerprints payload and writes audit atomically. | Reloads after success; stale version is surfaced distinctly. |
| Agent records interaction/follow-up | `POST /api/crm/leads/:id/interactions` | Mutation integrity; `interaction.record_and_followup` scoped to lead; strict body allowlist; repository uses actor-scoped idempotency lock and verifies complete interaction/task payload before replay. Interaction, next task and audit commit in one transaction. | Refreshes workspace after success. |
| Deal document item create | `POST /api/crm/deals/:id/document-items` | Deal-scoped create action; repository stores creator-scoped idempotency key and rejects changed-payload reuse. | Existing form already retained its key. |
| Deal document attachment link | `POST /api/crm/deals/:id/document-items/:itemId/attachments` | Deal/item scope; clean available attachment required; repository records idempotency key and event/audit. | Now retains key on form across failed/ambiguous retries and clears only after success. |
| Deal document transition | `POST /api/crm/deals/:id/document-items/:itemId/transitions` | Deal/item scope; expectedVersion; repository replays by actor-scoped key and rejects changed payload. | Now retains key on action control across failed/ambiguous retries and clears only after success. |

### Client retry-key corrections

The source trace found four client retry-key gaps where Event Core already supported replay:
1. Manual lead create generated a new requestId on every submit despite repository payload-fingerprint replay.
2. Lead details update generated a new requestId on every submit despite repository audit-backed replay.
3. The ordinary `crmInteractionForm` generated a new idempotencyKey on every submit. Other showing-feedback and record-workspace interaction forms already retained their keys. The ordinary form also regenerated occurredAt, changing the payload on retry.
4. Deal document attachment-link and transition controls generated fresh keys on every attempt despite repository replay support.

Corrections:
- Lead create/details retain requestId on the form for the operation and clear it only after confirmed success.
- Ordinary interaction form retains idempotencyKey and occurredAt across retry and clears both after success.
- Deal document attachment-link form and transition action retain their keys across retry and clear them after success.

Commits:
- Lead create/details UI `914dfc9eac95ff57d938de028699f86de7823d95`; tests `fb57b0fa59d05e0a364004a05bded5bb16e3254a`.
- Interaction key UI `ab7d2b4a4fe7db7795fcdb048b339c4c6558725a`; test `3b26ef5efa307786806a196979820b6fcebec7a8`.
- Stable interaction timestamp UI `0257cb3352114408b237cd4919ae18e3c39c8e0e`; test `1a6b4c8f4ecf1d7499cf95dad4079f0154a8f517`.
- Deal-document key UI `2d4435842e078a77ace819e9031f90567636aa6c`; tests `9ddc740631c5e8a9d5a6e941151cf557fed8ac59`.

### Remaining retry gap

Calendar event create/update remains a separate P1 gap from §47.19: Event Core stores requestId as audit correlation, not an actor-scoped idempotency ledger; the UI still creates a fresh requestId per submit. Do not treat this client-side work as a fix for calendar event replay. Attendance uses expectedVersion; attendee response writes request correlation to audit. These paths need their own replay semantics/acceptance.

This is source-level contract reconciliation only. Regression tests are AUTHORED_NOT_RUN; no syntax check, tests, CI, server, database, migration, browser, deployment or real-data operation was performed.

## 30.32 RC-0.3 calendar create/update retry-contract reconciliation — 2026-12-12

Exact caller path is unchanged: Local Admin `POST /api/crm/calendar/events` and `PATCH /api/crm/calendar/events/:id` → same-origin BFF allowlist → Event Core `crm-http.mjs` → `crm-calendar-event-repository.mjs`. BFF already admits both methods; no route/method expansion occurred.

Create requires mutation-integrity verification and `calendar.event.create`. Update requires `calendar.event.update`; existing additional `calendar.event.assign`, `calendar.event.complete` or `calendar.event.cancel` checks remain conditional. The repository continues to enforce lead/event scope, role, showing-state rules and optimistic version checks.

Migration 074 adds an actor-scoped append-only command ledger keyed by `(actor_id, request_id)`. It records command type, calendar event resource ID, SHA-256 hash of the normalized command payload and original JSON result. PostgreSQL transaction advisory locking serializes concurrent uses of a request ID. Same key/same payload returns the original result; same key/different command/resource/payload returns 409. Update replay is checked before expectedVersion so a committed retry is replayed rather than rejected as stale.

Atomic transaction boundary:
- Create: event row + attendees + property links + audit + meeting reminders + replay ledger row.
- Update: versioned event row + attendee/property changes + audit + meeting reminders + replay ledger row.
- Ledger is append-only at the database layer. The create HTTP response is 201 for a new event and 200 for a replay.

Local Admin retains a key for identical payloads on create, showing edit, generic edit and completion. Session persistence stores only the UUID request ID; a SHA-256 payload digest is used in the sessionStorage key. Changed payloads use a new key; successful commands clear their pending key. The BFF file is unchanged.

New test sources cover repository contract, HTTP replay status, UI retry lifecycle and PostgreSQL concurrency/actor-isolation/changed-payload/rollback cases. Migration 074 is wired into the isolated PostgreSQL acceptance schema. Current source SHAs and commits are recorded in Release Control §47.36.

Status: `SOURCE_CORRECTED / TEST_AUTHORED_NOT_RUN`. No syntax check, tests, CI, migration, PostgreSQL, server, browser, deployment or real-data operation was run. Attendance and attendee-response request IDs still need their own replay contract; do not infer their idempotency from this create/update ledger. CRM remains unmounted.

## 30.33 RC-0.3 Local Admin transport bypass scan — 2026-12-12

Re-fetched current Local Admin `app.js` (`e234cff88d92f3ba2851c1f0530c6c34df1ac4d2`) and BFF `event-core-auth-proxy.mjs` (`85db45d0991d0ec46b70d62d3af606958597826e`). Static token scan found 126 `crmRequest(` occurrences: 125 actual callsites plus the helper declaration. The current BFF contains 76 CRM route-pattern entries.

Direct `fetch(` callsites are limited to four source lines:
- Legacy local-demo `request()` helper: guarded by the explicit `document.documentElement.dataset.legacyDemo === 'enabled'` opt-in and not enabled in the current candidate.
- `GET /api/runtime`: mode discovery only; it does not call a CRM operation.
- The internal fetch inside `crmRequest()` itself.
- Signed object-storage `PUT` to the upload-intent URL; upload-intent and completion API commands themselves use `crmRequest()`.

No additional direct fetch/XHR/sendBeacon CRM API path was found in the current `app.js` scan. Two actual `crmRequest` callsites use non-literal route expressions: a conditional saved-view create/update path and a collection path selected from the fixed route map. The third non-literal textual occurrence is the helper declaration. The two dynamic callers require callsite-by-callsite route resolution rather than counting only literal string prefixes.

This is a static transport inventory, not proof of successful runtime forwarding. BFF method/query allowlist, Event Core named actions, record scope and repository checks remain separate gates. The active Event Core server still does not mount CRM/auth. No tests, syntax check, CI, server, database, migration, browser or deployment was run.


## 30.34 RC-0.3 correction — assignment proxy test matches active route policy (2026-12-12)

The active BFF `CRM_ROUTES` table has no `/api/crm/leads/:id/assignment` entry. This is intentional containment: per-task recipient selection and the assignment HTTP acceptance contract are not complete. A legacy proxy test still expected both assignment preview GET and assignment POST to be forwarded, contradicting the current allowlist and Release Control §§47.27/47.34.

Corrected `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/tests/event-core-auth-proxy.test.mjs` to assert that both methods return 404 without upstream calls, while the independent contacts GET remains forwarded. The test-source update is commit `085a35c8c627fe2eb484fa6ece3e8bc438cec0da`; current test blob SHA `8b213721a3a93b052cc0f56903f7a82cdb7e5cde`.

Status: `SOURCE_RECONCILED / TEST_AUTHORED_NOT_RUN`. This does not enable assignment or change UI behavior. No tests, syntax check, CI/Actions, server, database, migration, browser, deployment or real-data operation was run.

## 30.34 RC-0.3 calendar attendance and response replay closure — 2026-12-12

Extends §30.32: the actor-scoped migration-074 ledger and repository helpers now cover `create`, `update`, `attendance` and `response`. Existing BFF paths and HTTP authorization remain unchanged.

Attendance (`POST /api/crm/calendar/events/:id/attendance`): the repository verifies event/agent scope, then replays a same-key/same-payload result before checking current attendance state, correction/downstream guards or expectedVersion. The normalized payload includes event ID, expectedVersion, result and correction reason. New writes and their audit + replay result are atomic. An initial no-op result is also persisted; same-key changed payload is 409.

Attendee response (`POST /api/crm/calendar/events/:id/response`): the repository verifies event and attendee membership, then replays before requiring the event to remain scheduled. The normalized payload includes event ID and accepted/declined response. State change, audit and replay result are atomic; same-state no-op is persisted without duplicate audit.

All four command types use the same `(actor_id, request_id)` primary key and immutable ledger, so keys cannot be silently reused across command types. UI response and attendance controls now retain the same key across identical retries and page refresh through the shared SHA-256/sessionStorage helper.

PostgreSQL acceptance source now covers concurrent replay, changed-payload conflict, audit de-duplication, actor isolation, immutable ledger and forced replay-ledger insert rollback for create/update/attendance/response. Tests are authored but not run. Current SHAs are in Release Control §47.37.

Status: `SOURCE_CORRECTED / TEST_AUTHORED_NOT_RUN`. No test, syntax check, CI, migration, PostgreSQL, server, browser, deployment or real-data operation was performed. CRM remains unmounted.


## 30.35 RC-0.3 proxy test suite reconciled with current blocked mutation families (2026-12-12)

The current BFF allowlist was compared against the Local Admin proxy tests. Two legacy positive tests contradicted the current least-privilege route table:

1. Assignment preview GET and assignment POST were expected to forward, although the assignment subroute is intentionally absent pending the independent per-task recipient contract and acceptance.
2. Attachment review POST was expected to forward, although the current BFF retains attachment list/download and review-queue GET only; attachment upload-intent, completion, review mutation and delete remain blocked.

The proxy tests now assert 404/no upstream call for both assignment methods and for attachment review POST with or without CSRF. They retain positive forwarding checks for contact search, attachment list and manager review-queue GET, with query validation intact.

Final test file: `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/tests/event-core-auth-proxy.test.mjs`; commit `5642c03a8c543626e4227fd37b58cbfce7e195db`; blob SHA `cf15ae1bb593b3cefc3b0e3de35a989a383766bb`.

Status: `SOURCE_RECONCILED / TEST_AUTHORED_NOT_RUN`. No test, syntax check, CI/Actions, server, database, migration, browser, deployment or real-data operation was run. This does not enable the blocked operations or close RC-0.3.


## 30.36 RC-0.3 active-server composition wording corrected (2026-12-12)

The current `server.mjs` does not import or mount `createFirstSliceCrmRuntime` or the employee-auth runtime. It mounts the legacy ingress and voice handlers only and explicitly logs that CRM/auth routes are unmounted pending acceptance. The factories and route handlers are source-present and can be traced in isolation; BFF allowlisting does not make them active-server reachable.

Corrected stale module-header comments in `authz.mjs` and `first-slice-crm-runtime.mjs` so they no longer claim active mounting. Commits: `463ec7002580461f28a507ebdea38ba8c4aa00b3` and `0bf98c98eb2e63a8d39c9ca44a9f9a8ca7bde0b4`.

No runtime behavior or UI was changed. Status remains `SOURCE_PRESENT / NOT_MOUNTED / NOT_RUNTIME_ACCEPTED`. No tests, syntax check, CI/Actions, server, database, migration, browser, deployment or real-data operation was run.


## 30.37 RC-0.3 exact current UI caller count and dynamic route resolution (2026-12-12)

Re-fetched current Local Admin `public/app.js` and extracted balanced `crmRequest(...)` expressions, excluding the helper declaration: **125 actual callsites** (blob SHA `81fd76ff0442b5fe36fff0744768b9f31796db56`). The BFF contains one canonical route table with **76** explicit patterns (blob SHA `85db45d0991d0ec46b70d62d3af606958597826e`). Method distribution: 61 default GET, 39 explicit POST, 15 explicit PATCH, 7 explicit PUT, 2 explicit DELETE and one conditional POST/PATCH saved-view call.

Both non-literal path expressions were resolved:
- Saved-view save selects only the saved-view collection POST or `?id=` PATCH route. These are intentionally not allowlisted and are stopped by the central in-place UI gate. Read-only saved-view GETs remain allowlisted.
- Finance pagination selects only fixed keys from a local map: `deals`, `unreconciled`, `expenses`, `compensation`, `payouts`. They resolve to the allowlisted finance collection GETs and use only `limit`/`offset`; payouts shares the agent-compensation collection and reads its separate `payouts` projection.

The authenticated CRM request wrapper is the transport for all 125 callsites. The legacy demo helper is a separate opt-in mode; the signed object-storage PUT follows a gated upload-intent flow and is not an independent CRM API route. Static source trace only; no runtime forwarding is claimed. The Event Core active server still does not mount CRM/auth.

Status: `STATICALLY_TRACED / DYNAMIC_CALLERS_RESOLVED`. Exact per-route payload/response and full role/record/field policy closure remain open. No tests, syntax check, CI/Actions, server, database, migration, browser, deployment or real-data operation was run.


## 30.38 RC-0.3 correction — all four calendar command types have source-level replay contracts (2026-12-12)

The earlier residual note that attendance and attendee-response replay semantics were not implemented is stale against the current candidate. Migration 074's actor-scoped immutable ledger allows `create`, `update`, `attendance`, and `response`. The calendar repository uses the shared actor/request advisory lock, command-type/resource/payload-hash conflict check and original-result replay for all four operations. Attendance replay is checked before expected-version rejection; response replay is checked before scheduled-state rejection. Local Admin retains the request IDs for attendance and response controls and clears them only after confirmed success.

The current static test covers repository replay ordering, while the disposable PostgreSQL assertion covers concurrent attendance/response replay, changed-payload conflict, duplicate-audit prevention and rollback. `postgres-acceptance.mjs` imports the assertion, applies migration 074 in the isolated schema and invokes it.

Evidence SHAs: repository `72e21232824229de9f28309d98b7ccbfa3f81d4a`; migration `19c3725477c487f8de41119d96e696bd7365c7ae`; static test `bcca87297bd638d643087c5e459502c627494a91`; PostgreSQL assertions `5f5d24a3bdf5d5a22cdd68ff0742f94a3a51fe3e`; acceptance runner `fa0437955c024a1cebea9d66bef45018915e026e`; UI sequence test `cc31ab5bc8eaa357796ac08bf5b80b1457271ec2`.

Status: `SOURCE_PRESENT / STATICALLY_TRACED / ACCEPTANCE_AUTHORED_NOT_RUN`. No test, syntax check, CI/Actions, PostgreSQL, migration, server, browser, deployment or real-data operation was run. Do not list attendance/response replay as an open source gap; runtime acceptance remains open.


## Current-main reconciliation — 2026-12-24

This matrix is a feature-branch snapshot. Current main Local Admin BFF exposes only its explicit auth and CRM route allowlist (me/agents/leads/tasks/catalogue); Event Core first-slice mounts CRM, lead assignment, catalogue and Buyer Matching. It does not mount the Finance, calendar/showing, deal-lifecycle, attachment or generic workflow route families described in the branch matrix. The current main Local Admin app.js is the smaller mainline UI and does not contain the branch's Finance, calendar/showing or developer-handoff panels.

Do not infer route availability from the branch matrix's UI components or BFF proxy helpers. Current route truth is the Local Admin Event Core Route Contract Matrix plus the current implementation catalog/source manifest. No browser, API, PostgreSQL or deployment acceptance is implied.


## Current-main product-status precedence — 2026-12-24

This matrix is a historical feature-branch route/caller snapshot. Its dated section-level labels such as `INTERNAL_ONLY / NOT_RELEASE_READY` describe the state at those snapshots and are not the current product-status string. Current repository visibility is `PUBLIC`; current product status is `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

The §30.38 current-main route correction remains controlling for route families: only the current mainline CRM/auth/catalogue/Buyer Matching composition and allowlists may be counted as source-mounted. Finance, calendar/showing, deal lifecycle, attachments and generic workflow remain outside the first-slice HTTP/BFF surface unless a later verified mainline reconciliation says otherwise. No test/runtime/browser/PostgreSQL/deployment acceptance is implied. This addendum changes status precedence only; no route, role, permission or source changed.

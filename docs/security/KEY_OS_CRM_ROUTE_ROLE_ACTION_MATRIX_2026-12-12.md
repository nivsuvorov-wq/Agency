# KEY OS — CRM route × method × role × action matrix

**Date:** 2026-12-12  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Status:** STATIC ROUTE INVENTORY — initial dispatch inventory of active route families from the CRM HTTP handler; exact per-route contracts remain open; repository predicate and response-field acceptance remain separate gates.

## 1. Source and interpretation

Primary source: `apps/event-core/server/src/crm-http.mjs`, blob `216501d596fa83437c1c23485cc6a6e909500b93` (1,760 lines). Policy source: `authz.mjs`, blob `c5540390192876b3114a2ffb4a56df601b9ebd23`. Repository composition: `first-slice-crm-runtime.mjs`, blob `4c6d0f314d35ffa3d58b8322da31c1a92b417b27`.

The matrix distinguishes:
- **Named action** — HTTP route invokes the injected named-action authorizer.
- **Explicit role gate** — HTTP handler checks a role directly.
- **Repository/read policy** — repository validates active role and enforces row/record scope.
- **Verifier** — mutation request-integrity/CSRF verifier is required.
- **Policy gap** — the current source behavior is visible, but intended product access needs owner confirmation.

The role identifiers `admin` and `operations` are recognized by principal resolution but receive no first-slice grants. Repositories in the inspected CRM slice generally accept only `agent` and `manager`; this matrix does not infer extra access.

## 2. Route and method inventory

| Route | Methods | Current role/action boundary | Repository / scope boundary | Status / note |
|---|---|---|---|---|
| `GET /api/crm/me` | GET | Authenticated principal | Returns own user ID and role only | Low-sensitivity self projection |
| `/api/crm/leads` | GET | Agent/manager branch | Agent assigned-lead SQL; manager agency-wide SQL | SOURCE_TRACED |
| `/api/crm/leads` | POST | Manager + verifier + `lead.create` or `lead.create_from_existing_contact` | Manual lead repository canonical contact/lead creation | SOURCE_TRACED |
| `GET /api/crm/leads/:id` | GET | Agent/manager branch | Agent current assignment; manager agency-wide | SOURCE_TRACED |
| `PATCH /api/crm/leads/:id/details` | PATCH | Manager + verifier + `lead.update.details` | Lead details command repository and version/idempotency checks | SOURCE_TRACED |
| `/api/crm/leads/:id/assignment` | GET, POST | Assignment preview/commit; commit is manager-only + verifier | Assignment runtime re-resolves trusted principal; manager-only transaction, row lock/version, active-agent target | SOURCE_TRACED; preview/commit negative matrix still needed |
| `GET /api/crm/leads/:id/timeline` | GET | Authenticated route | Timeline repository currently agent-only and current-lead scoped | Manager timeline access is not exposed by this repository |
| `GET /api/crm/leads/:id/buyer-matching/suggestions` | GET | Agent/manager repository policy | Buyer matching repository locks/scopes lead by current owner or manager agency scope | SOURCE_TRACED |
| `/api/crm/leads/:id/buyer-matching` | GET, PUT | Agent/manager; PUT + verifier | Buyer matching repository current-lead scope | SOURCE_TRACED |
| `/api/crm/leads/:id/shortlist[/:itemId]` | POST collection, PATCH item | Agent/manager; writes + verifier | Buyer matching repository current-lead scope and shortlist item/transition checks | SOURCE_TRACED; transition policy remains separate |
| `GET /api/crm/leads/:id/relations` | GET | Agent/manager repository policy | Relation repository checks source and target record scope | SOURCE_TRACED |
| `POST /api/crm/leads/:id/deals` | POST | Manager + verifier | Deal command repository validates lead, booking agent and property/project under transaction/lock | SOURCE_TRACED |
| `GET /api/crm/leads/:id/deals` | GET | Agent/manager repository policy | Agent current lead assignment; manager agency scope | Historical booking-agent access decision open |
| `GET /api/crm/contacts?q=...` | GET | Manager + `lead.create_from_existing_contact` | Manager contact search repository | SOURCE_TRACED |
| `GET /api/crm/contacts/:id` | GET | No explicit HTTP role check | Contact repository allows agent only when linked to current assigned lead | Manager dedicated detail endpoint absent; UX/API decision open |
| `GET /api/crm/contacts/:id/leads` | GET | Agent/manager repository policy | Generic record repository scopes leads by current assignment or manager agency | SOURCE_TRACED |
| `PATCH /api/crm/records/{tasks,contacts}/:id/details` | PATCH | Verifier; repository manager-only | Command repository locks and updates task/contact; contact fields name/phone/email | Manager-only repository policy; no distinct named action |
| `GET /api/crm/records/:object`, `/:id` | GET | Agent/manager repository policy | Fixed object allowlist, role-specific SQL scope, custom-field visibility, related-record scope | Native field policy remains open; see field classification |
| `GET /api/crm/records/:object/columns` | GET | Agent/manager repository policy | Available native/custom columns filtered by repository metadata rules | SOURCE_TRACED |
| `GET /api/crm/records/:object/:id/relations` | GET | Agent/manager repository policy | Relation repository independently authorizes both record endpoints | SOURCE_TRACED |
| `/api/crm/saved-views` | GET/POST/PATCH/PUT/DELETE | Agent/manager repository policy; shared/team views manager-only | Personal ownership, manager shared/team default controls | SOURCE_TRACED |
| `/api/crm/catalog/{developers,projects,properties}` | GET, POST | Agent/manager read; manager write + verifier | Catalogue repository active agent/manager validation; manager-only create/update | SOURCE_TRACED; field exposure decision for developer phone/email open |
| `/api/crm/catalog/{developers,projects,properties}/:id` | PATCH | Manager + verifier | Catalogue repository manager-only transaction/update | SOURCE_TRACED |
| `/api/crm/attachments/review-queue` | GET | Manager-only repository | Available + pending-review attachments | SOURCE_TRACED |
| `/api/crm/attachments` | GET | Agent/manager repository | Parent-scoped; lead/contact/deal use current assignment/manager agency; property parent currently checks existence only | Property attachment read policy open |
| `/api/crm/attachments/upload-intents` | POST | Agent/manager repository + verifier | Parent authorization; manager-only for property writes, current scope for lead/contact/deal | SOURCE_TRACED |
| `/api/crm/attachments/:id/complete` | POST | Agent/manager repository + verifier | Parent authorization, storage integrity and scanner pipeline | SOURCE_TRACED; runtime not accepted |
| `/api/crm/attachments/:id/download` | GET | Agent/manager repository | Rechecks parent scope and available state before signed URL | Property scope decision applies |
| `/api/crm/attachments/:id/review` | POST | Manager-only repository + verifier | Available/pending state, review audit | SOURCE_TRACED; retry/idempotency gap separately recorded |
| `DELETE /api/crm/attachments/:id` | DELETE | Agent/manager repository + verifier | Parent scope; signed-contract evidence retention check | Agent deletion of any in-scope attachment, not only own upload, needs policy confirmation |
| `/api/crm/deals/:id/document-items` | GET, POST | Named actions `deal.document_item.read/create`; POST + verifier | Deal document repository current responsible-agent scope; manager agency scope | SOURCE_TRACED |
| `/api/crm/deals/:id/document-items/:itemId` | GET | `deal.document_item.read` | Same deal scope | SOURCE_TRACED |
| `/api/crm/deals/:id/document-items/:itemId/transitions` | POST | `deal.document_item.transition` + verifier | Versioned one-way state transition and idempotency | SOURCE_TRACED |
| `/api/crm/deals/:id/document-items/:itemId/attachments` | POST | `deal.document_item.attachment.link` + verifier | Existing clean attachment must belong to same deal | SOURCE_TRACED |
| `/api/crm/deals/:id/lifecycle` | GET, POST | Agent/manager; POST + verifier; signed contract manager-only through `deal.contract.confirm_signed` | Lifecycle repository current responsible-lead scope and append-only transition graph | SOURCE_TRACED |
| `/api/crm/finance/*` | GET/POST | Manager-only; named actions for reconcile, expense, movement, compensation configure/pay, commission basis | Finance read-model/repository manager scope and transactional invariants | SOURCE_TRACED; read-model projection audit remains separate |
| `/api/crm/notifications` | GET, POST | Agent/manager repository policy | Recipient-only list/mark-read scope | SOURCE_TRACED |
| `/api/crm/automation/*` | GET/POST/PUT/PATCH | Manager-only repository policy | Workflow engine/policy repositories | SOURCE_TRACED; worker execution is operational gate |
| `/api/crm/operations/overview` | GET | Manager-only repository policy | Operations repository | SOURCE_TRACED |
| `/api/crm/kpi/*` | GET/POST | Manager-only repository policy | KPI repository | SOURCE_TRACED |
| `/api/crm/analytics/*`, `/api/crm/marketing/*` | GET/POST | Manager-only repository policy | Analytics/marketing repositories | SOURCE_TRACED; response projections and pagination remain open |
| `/api/crm/calendar` | GET | Agent/manager repository policy; agents cannot select another assignee | Calendar repository filters by current assignment/attendee/assignee rules | SOURCE_TRACED |
| `POST /api/crm/calendar/events` | POST | Agent/manager + `calendar.event.create` + verifier | Calendar event repository validates related lead/participants | SOURCE_TRACED |
| `PATCH /api/crm/calendar/events/:id` | PATCH | `calendar.event.update`; assignment changes additionally require `calendar.event.assign`; status changes require complete/cancel action; verifier | Calendar event repository rechecks event/lead/attendee scope under lock | SOURCE_TRACED |
| `POST /api/crm/calendar/events/:id/attendance` | POST | `calendar.event.attendance.record`; manager correction additionally `calendar.event.attendance.correct`; verifier | Event/attendee scope, correction reason and downstream-effect guard | SOURCE_TRACED |
| `POST /api/crm/calendar/events/:id/response` | POST | Authenticated attendee action | Calendar event repository requires matching attendee | SOURCE_TRACED |
| `POST /api/crm/calendar/events/:id/recontact-task` | POST | Agent-only + `calendar.event.recontact_task.create` + verifier | Event/lead scope and task creation in repository | SOURCE_TRACED |
| `POST /api/crm/leads/:id/calendar-events/:eventId/properties/:propertyId/feedback` | POST | `interaction.record_and_followup` + verifier | Showing feedback repository requires eligible completed showing and responsible-agent scope | SOURCE_TRACED |
| `GET /api/crm/calendar/events/:id/property-feedback` | GET | Agent/manager repository policy | Feedback repository event/lead scope | SOURCE_TRACED |
| `POST /api/crm/leads/:id/interactions` | POST | Agent-only `interaction.record_and_followup` + verifier | Interaction command repository validates current lead assignment and writes atomically with follow-up task | SOURCE_TRACED |
| `GET /api/crm/search` | GET | Agent/manager repository policy | Global search applies object-specific SQL scope | SOURCE_TRACED |
| `GET /api/crm/tasks`, `GET /api/crm/tasks/:id` | GET | Agent/manager repository policy | Agent task assignee OR current responsible-lead scope; manager agency scope | SOURCE_TRACED |
| `PATCH /api/crm/tasks/:id/status` | PATCH | Named `task.status.complete/cancel` action + verifier | Repository restricts agent to assigned task and allowed transition graph | SOURCE_TRACED |

## 3. Findings and remaining owner decisions

1. **Resolved — attachment review feedback:** deal UI explicitly displays `review_note` and `review_status` to authorized deal users. The agent list projection now omits `reviewed_by`, `reviewed_at`, `uploaded_by` and `verified_at`; manager projection remains extended. Regression test authored, NOT_RUN.
2. **Property attachment scope:** agent reads are currently permitted for any existing property. Decide whether all property attachments are shared catalogue collateral or whether reads must be linked to assigned lead/deal/project.
3. **Historical booking agent:** deal reads follow current lead assignment, not `booking_agent_id`. Decide whether the original booking agent retains historical access after reassignment.
4. **Manager contact detail:** manager can use agency-scoped lead/generic record paths, but dedicated contact detail uses an agent-assigned-lead repository. Decide whether a manager endpoint is needed.
5. **Developer contact fields:** catalogue read includes developer phone/email for agents. Confirm intended visibility.
6. **Attachment deletion:** an agent with access to the parent can request deletion of an attachment even if another employee uploaded it. Confirm whether parent-scope is sufficient or deletion should be uploader/manager-only.

No implementation change should be made for these six items until policy is approved.

## 4. Remaining audit work

- Enumerate every route's accepted query/body keys and exact response projection, not only route family.
- Inspect route branches whose role enforcement is repository-only and prove the injected runtime repository is the one mounted.
- Add a negative-test specification for anonymous, admin, operations, wrong agent, inactive user, wrong parent, wrong relation endpoint, hidden field, missing verifier, stale version and forbidden state.
- Reconcile the route inventory with every Local Admin caller and the BFF allowlist. The BFF count is 85 patterns after the deal-document route correction; count parity alone is not contract proof.
- Runtime tests, PostgreSQL and browser acceptance remain NOT_RUN. CI remains prohibited by owner instruction.


### Attachment list projection follow-up

Agent response projection was narrowed in `crm-attachment-repository.mjs` blob `5804a083739d8691b0a0efe1fa964d850577adc9`. Actionable feedback remains visible; internal reviewer/uploader/verification identifiers are not selected for agents. The new repository test is authored but NOT_RUN.

### Contact and real-estate catalogue read projection follow-up — 2026-12-12

- `GET /api/crm/records/contacts` and `GET /api/crm/records/contacts/:id`: fixed contact projection (`id,name,phone,email,created_at,updated_at)); agent scope is through a currently assigned lead; manager scope is an active-manager agency predicate.
- `GET /api/crm/contacts/:id/leads`: agent current-assignment scope / manager agency scope; current repository cap is 100 with no continuation token. The contact page widget shows a configured subset (default 10), so this is a summary and must not be presented as complete lead history.
- `GET /api/crm/catalog/{developers,projects,properties}`: agent and manager reads; manager-only writes. Developer phone/email are in the returned projection and rendered by the UI for both roles. FIELD-05 remains an explicit product-owner decision; no field masking change was made.
- Property list/detail projections are catalogue data only; the picker presents lot-level properties, includes project name, and treats status as reference information. It does not book, reserve, or mutate the developer's inventory.
- Repaired the truncated catalogue `listPage()`/missing `count()` implementation. Existing snapshot and filter-parity tests remain NOT_RUN. Added contact scope/projection regression tests, NOT_RUN.

No new authorization policy was introduced. Runtime, PostgreSQL and browser acceptance remain NOT_RUN.

## 5. Current Local Admin/BFF reconciliation — 2026-12-12

Current source snapshot:
- Local Admin `public/app.js`: `fd167c022060b47b02866779bcb640f6e6750e34`.
- Local Admin BFF `event-core-auth-proxy.mjs`: `85db45d0991d0ec46b70d62d3af606958597826e`.
- Event Core `crm-http.mjs`: `c5741b31dabedcffa7544f43c8fe8885432b32e1`.
- Event Core `authz.mjs`: `5a2d4169a6c97d1a164fbfcc1ca1ebcca83c7555`.
- Event Core active `server.mjs`: `fa1c628c6ddf0252d1530e1fcecb08eaad9f623f`.

Fresh UI scan: 125 actual `crmRequest(` invocations; current BFF CRM allowlist: 76 route-pattern entries. This replaces the earlier 85-pattern count and stale source hashes above.

Important distinction: Event Core `crm-http.mjs` still contains the assignment preview/commit handler, but the current Local Admin BFF has no `/api/crm/leads/:id/assignment` entry. Therefore neither GET preview nor POST commit can be forwarded through the BFF. The legacy UI select is disabled by the central gate, and a capture-phase `change` guard now stops synthetic/programmatic changes before the old delegated handler. Do not add the assignment route to the BFF as part of this release slice.

Unapproved write methods remain excluded by BFF route/method policy and their UI controls/forms are gated: saved views, buyer requirements/shortlists, lead-to-deal booking, catalogue writes, attachment upload/review, automation writes/run, notification read-state, KPI/marketing spend, metadata schema/relations, layout/widget configuration and generic record/custom-field writes.

Admitted writes remain the explicit first-slice set: manager lead create/details; scoped lead interaction/follow-up; calendar create/update/attendance/response/recontact/property feedback; task status; deal lifecycle/document register; and finance operations. Their handler/repository action, role and scope boundaries remain separately recorded in the source matrix. Event Core's active `server.mjs` still does not mount CRM or employee-auth, so these routes are not a live runtime surface.

Lead create/details, ordinary interaction, and deal-document retry keys have been aligned with repository replay contracts (see route/wiring matrix §30.31 and caller matrix §6). Calendar create/update remain a separate retry-safety gap.

Static only. No tests, syntax check, CI, server, database, migration, browser or deployment acceptance. Owner decisions in §3 and the full route × method × role × action/read-policy × field projection closure remain open.


## 6. Current candidate disposition — superseding the initial route inventory (2026-12-12)

The route table in §2 describes Event Core handler capability, not current BFF exposure. The current BFF is the 249-line canonical module with 76 explicit route patterns; the current UI has 125 actual `crmRequest` callsites. The following disposition supersedes any older row that suggests an operation is currently admitted merely because an Event Core handler exists:

**Admitted at the BFF boundary (still not live because the active Event Core server is unmounted):**
- Manager lead create and lead-details update.
- Assigned-agent interaction/follow-up.
- Calendar event create/update, attendance/correction, attendee response, recontact task and per-property feedback.
- Assigned-task status completion/cancellation.
- Deal lifecycle and deal document-register reads/writes.
- Manager finance read/write commands covered by existing named actions.
- Approved read-only paths for leads, contacts, tasks, calendar, catalogue, saved-view reads, metadata reads, attachments list/download, analytics/reporting and other currently listed GET families, subject to the still-open owner read-policy gates below.

**Blocked at the BFF boundary and gated in place in the preserved UI:**
- Lead assignment/reassignment (Event Core handler and assignment runtime factory exist, but no BFF assignment pattern; GET preview and POST commit cannot be forwarded).
- Buyer requirement and shortlist writes; lead-to-deal booking.
- Saved-view create/update/default/delete; catalogue create/update.
- Attachment upload-intent, completion, review mutation and delete.
- Automation definition/policy writes and run; notification mark-read; KPI-plan and marketing-spend writes.
- Metadata schema/relation, field-presentation, page-layout/widget configuration, custom-value and generic record-detail writes.

The BFF proxy regression tests now assert that assignment GET/POST and attachment review POST return 404 without upstream calls; approved contact/attachment read paths remain forwarded. Tests are authored, NOT_RUN.

**Owner policy/read decisions still open:** FIELD-04 dedicated manager contact endpoint UX; FIELD-05 developer phone/email visibility to agents; attachment deletion by a non-uploader; free-text notes/description handling; manager analytics/KPI/reporting read scope; calendar read policy; buyer-matching read/write action policy and shortlist transition graph; Issue #49 lead lifecycle and Issue #50 exchange behavior. Do not invent actions or expose new methods while these remain open.

**Runtime boundary:** `server.mjs` deliberately mounts ingress/voice only. No CRM or employee-auth route is live through the active entrypoint. This remains a source-composition fact pending actual-server negative acceptance; BFF admission is not proof of reachability.

Source snapshot: BFF blob `85db45d0991d0ec46b70d62d3af606958597826e`; UI blob `81fd76ff0442b5fe36fff0744768b9f31796db56`; Event Core HTTP blob `dcff3d4d1c77a57a4b163a167d93ad294c9f5db7`; active server blob must be read from current branch rather than this document's historical hash. Static only; no tests, syntax check, CI/Actions, PostgreSQL, server, browser, deployment or network probe was run.

## Current-main route/action correction — 2026-12-14

**This section supersedes the earlier broad route-family inventory above wherever it conflicts with current `main`.** The earlier table records historical candidate surfaces and must not be interpreted as routes mounted by the current first-slice handler.

Current main: `3d6d360215804f553adcf8559eb8f2dd3d80764e`.

Current source blobs:
- BFF: `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da`
- Event Core HTTP: `78342539c6dfb989189b54251260a24f052ea433`
- Action policy: `aa21ef6fa2ebbee713ee80c201786bc16d7a2b72`
- Runtime composition: `c86e4663618bb48519ed4fb0397c5236093d2d3e`
- Active Event Core server: `cf93816b3fa7d04fc5318f3be9e39fa65852f463`

### Current first-slice API surface

The current BFF contains 15 explicit CRM patterns:

1. `GET /api/crm/me`
2. `GET /api/crm/agents`
3. `GET|POST /api/crm/leads`
4. `GET /api/crm/leads/{uuid}`
5. `GET|POST /api/crm/leads/{uuid}/assignment`
6. `POST /api/crm/leads/{uuid}/interactions`
7. `GET /api/crm/tasks`
8. `GET /api/crm/tasks/{uuid}`
9. `PATCH /api/crm/tasks/{uuid}/status`
10. `GET|POST /api/crm/catalog/{developers|projects|properties}`
11. `GET /api/crm/leads/{uuid}/buyer-matching`
12. `POST /api/crm/leads/{uuid}/buyer-requirement`
13. `POST /api/crm/leads/{uuid}/shortlist`
14. `PATCH /api/crm/leads/{uuid}/shortlist/{uuid}`
15. `PATCH /api/crm/catalog/{developers|projects|properties}/{uuid}`

The current CRM HTTP handler independently resolves a trusted principal and handles the corresponding current route families. Historical routes for calendar, attachments, deals, finance, notifications, saved views, metadata, automation, analytics and other advanced surfaces are not part of this current BFF/handler pair and must not be treated as available in this first-slice route map.

### Current action and role policy

- `lead.create`: manager only; purchase-only lead creation.
- `lead.assign` / `lead.reassign`: manager only; assignment runtime and transactional recipient/version checks.
- `interaction.record_and_followup`: agent only; current assigned lead and actor-assigned follow-up task.
- `task.status.complete` / `task.status.cancel`: current task assignee only; open-to-terminal transition.
- `catalog.read`: agent and manager. `catalog.manage`: manager only; D-05 §17 owner-approved; no delete.
- `buyer_requirement.update`, `buyer_shortlist.add`, `buyer_shortlist.update`: agent and manager; agent current-assigned purchase lead, manager agency-wide purchase lead; owner accepted through merged PR #178. Runtime acceptance remains pending.
- Unsupported roles remain denied by the first-slice principal/action policy.

Named action authorization, mutation integrity, record scope, transactional invariants and field projection remain independent layers. The current action map does not close FIELD-05 or the free-text/native-field policy.

### Server composition and acceptance boundary

Current Event Core `server.mjs` composes employee login and the first-slice CRM runtime and injects `crmRuntime.handleCrmRequest` into the HTTP server. This corrects historical statements in this file that CRM/auth handlers are unmounted. It remains INTERNAL_ONLY source mounting, not runtime acceptance. No server, PostgreSQL, browser, migration, CI or production operation was run in this refresh.

For current caller-level evidence use [Local Admin ↔ Event Core Route Contract Matrix](../audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md). For current source-level negative-test and policy gaps use [Authorization Negative-Test Inventory](KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md).

## Current-main route inventory correction — generic records and relations (2026-12-24, G134)

The earlier route table rows for `GET /api/crm/leads/:id/relations`, `GET /api/crm/contacts?q=...`, `GET /api/crm/contacts/:id/leads`, generic `/api/crm/records` list/detail/columns/relations and generic contact/task PATCH are **HISTORICAL FEATURE-BRANCH SOURCE CLAIMS**, not routes in the current first-slice main handler.

Current-main verification:
- `server.mjs` composes `createFirstSliceCrmRuntime`; the runtime does not instantiate the generic record, lead-relation or record-relation repositories.
- Current `crm-http.mjs` has no dispatch for the route families above; `/api/crm/contacts` returns 404, and only the agent-scoped direct contact detail path exists.
- Current Local Admin BFF allowlist and authenticated UI do not expose/call those routes.
- Relation DDL `022_object_relation_metadata.sql` and `023_record_relations.sql` remains under `sql/deferred/pr151/`, not the active 001–025 migration manifest.

Do not use the historical SOURCE_TRACED labels in §2 as current-main route evidence. For current route and caller status, the current-main corrections in the implementation catalog, route contract matrix and caller matrix control. Generic record/relation routes remain NOT CURRENT-MAIN / NOT MOUNTED / NOT ACCEPTED. No routes, permissions or source were changed.

## Current-main linked-contact and relationship route correction — 2026-12-24 (G134)

The current first-slice route list above is the controlling API surface. Additional repository source does not add routes:

- `lead-relations-scope-repository.mjs` and `crm-record-scope-repository.mjs` are not composed by `first-slice-crm-runtime.mjs`; no generic `/api/crm/records` or contact-leads route exists in `crm-http.mjs`.
- The only direct contact route is Event Core `GET /api/crm/contacts/:id`, scoped to an active agent with at least one currently assigned lead. It is not allowlisted by Local Admin BFF and is not a current standalone UI caller. It still lacks the named `contact.read.via_assigned_lead` action check.
- Manager lead list/detail projections omit contact ID and contact PII. Do not treat manager agency-wide lead access as manager contact-detail/search permission.
- Dormant `lead-relations-scope-repository` manager projection includes contact PII, interaction notes and task descriptions; dormant `crm-record-scope-repository` manager contact and related-field projections include contact name/phone/email. These projections conflict with the current manager contact/interaction separation and are **NOT APPROVED FOR ROUTE WIRING**.

No new route, role grant or named action is created by this correction. Keep both repositories source-only until owner policy, field projection, SQL scope and acceptance are reconciled.

## Current-main global search route correction — 2026-12-24 (G137)

The `GET /api/crm/search` row in the historical route inventory above is **not a current-main route**. Current `first-slice-crm-runtime.mjs` does not compose `crm-global-search-repository.mjs`; `crm-http.mjs` neither recognizes nor dispatches `/api/crm/search`; Local Admin BFF has no search allowlist pattern; current UI has no authenticated search caller. Mark the route **NOT MOUNTED / NOT BFF-EXPOSED / NOT UI-CALLED / NOT ACCEPTED**.

The dormant repository's manager branch removes CRM row-scope predicates and returns contact PII/task/interaction result rows; interaction subtitles include notes. This conflicts with current manager contact/task/private-history boundaries and open free-text policy. Agent branch has object-specific predicates, but that is not route acceptance. Developer phone/email search matching remains a FIELD-05 discovery side channel. Do not mount or create a read grant before explicit policy, field projection and negative acceptance. Main Source Manifest already records the advanced search bundle as SOURCE_ONLY_NOT_MOUNTED.


## Current-main native-field decision reconciliation — 2026-12-24 (G171)

This addendum supersedes the older §3 owner-decision wording for FIELD-01/02/03. It does not convert the historical branch route rows into current-main routes.

- **FIELD-01 — attachment review feedback: RESOLVED at source.** Authorized deal users retain actionable review status/note; agent projection omits reviewer/uploader/internal verification identifiers. Tests are authored, NOT_RUN.
- **FIELD-02 — property attachment read scope: OWNER-APPROVED / SOURCE-FIXED.** Agent property reads require an eligible booked deal linked to a currently assigned lead, or a non-cancelled scheduled/completed showing linked to the property where the agent is current lead owner, responsible agent or attendee. Manager reads remain agency-wide; agent property writes remain denied. The attachment repository is not composed by current first-slice runtime and no attachment route is mounted/BFF-exposed on main; this is source-level policy implementation, not current availability or acceptance.
- **FIELD-03 — former booking-agent deal access: OWNER-APPROVED / SOURCE-FIXED.** Immutable booking agent retains read-only access to the specific deal and its deal-owned lifecycle/document/attachment history after lead reassignment; no lead/contact/task/interaction access and no writes. Deal/lifecycle/document routes are not mounted/BFF-exposed in current main; this is source-level policy implementation only.
- **FIELD-04 — manager contact detail remains OPEN.** Manager lead list/detail omits contact ID/name/phone/email; the only current direct contact route is Event Core agent-only, assigned-lead scoped and not BFF-exposed.
- **FIELD-05 — developer phone/email visibility remains OPEN.** Current catalogue response includes developer phone/email for agent and manager reads. Do not silently redact or broaden the policy; obtain an owner decision.
- Non-uploader attachment deletion and free-text content/retention/visibility remain open. No new action, route or permission is created by this addendum.

Current main has no mounted calendar/showing, deal/document, attachment or Finance route family. Preserve the historical route table as branch provenance; use the current Implementation Catalog, Source Manifest, Native Field Classification and Release Control for present capability status. No code, route, field, policy, test, database or deployment changed.


## Current-main first-slice mutation route correction — 2026-12-24 (G174)

This addendum supersedes older §19/§20 statements in this matrix that assignment POST was blocked, interaction POST was absent, or Buyer Matching write policy remained open. Those statements describe an earlier source snapshot.

- **Lead assignment preview/commit:** Event Core crm-http handles GET/POST /api/crm/leads/:id/assignment; Local Admin BFF explicitly allows both methods; app.js calls both. Commit is manager-only, CSRF protected, action-authorized for lead.assign/reassign, and uses transactional lead/task version, recipient and audit checks. Source-mounted / BFF-exposed / UI-called; runtime and PostgreSQL acceptance remain NOT_RUN.
- **Interaction + follow-up:** Event Core crm-http handles POST /api/crm/leads/:id/interactions; Local Admin BFF allows POST; app.js submits the form. Event Core checks mutation integrity and interaction.record_and_followup for the assigned lead, then writes interaction + next task + audit transactionally. No interaction GET/read route exists; notes are not returned. Source-mounted / BFF-exposed / UI-called; runtime acceptance remains NOT_RUN.
- **Buyer Matching writes:** PR #178 merged and owner-accepted buyer_requirement.update, buyer_shortlist.add and buyer_shortlist.update for agent/manager; agent scope is current assigned purchase lead, manager scope is agency-wide purchase lead. Event Core action checks, repository scope and Local Admin BFF/UI routes are present. Runtime, SQL/JS parity and browser acceptance remain NOT_RUN. Buyer Matching GET still has no separate named read action (see G170); do not conflate read and write policy.
- **Catalogue and manual intake:** catalog.manage remains manager-only and owner-approved under D-05 §17; create/update routes are BFF/UI exposed. Manager purchase lead creation is POST-allowlisted and action-checked.
- **Authentication:** BFF auth allowlist remains POST login only. MFA is deferred; the reserved Event Core route returns 404. The Local Admin MFA panels/footnote are stale UI scaffolding, not an enabled capability. No logout route/UI is mounted.

Current BFF allowlist is the explicit 15-pattern first-slice CRM array plus login; use the current route contract matrix and source, not historical §10/§20 statements. Contact list remains 404 and direct contact detail is not BFF-exposed. No route, action, permission, UI or source changed; no acceptance was executed.

## Current-main route/action reconciliation — D-05, D-07, D-08 and FIELD-05 — 2026-12-29

This addendum supersedes older current-main statements in this matrix where they conflict with the current Release Control and Gate A owner-policy record.

- **Lead collection/detail GET:** role-specific `lead.read.assigned` / `lead.read.agency` checks are implemented before repository access; missing, denied or throwing policy fails closed.
- **Buyer Matching GET:** uses those same existing role-specific lead-read actions (agent: `lead.read.assigned`; manager: `lead.read.agency`) before repository access. No separate `buyer_matching.read` action is introduced. Repository purchase-lead and actor/agency scope remains mandatory.
- **Contact detail:** D-08 shared-contact visibility is enforced by the active-agent/assigned-linked-lead repository predicate. The route is not BFF-exposed and has no current UI caller. Gate A says not to add a separate `contact.read.via_assigned_lead` action absent a new owner decision.
- **Task list/detail:** D-07 read visibility is enforced by repository scope (task assignee OR current owner of linked lead). Gate A explicitly says this is not a separate `task.read.visible` D-05 action. Managers have no general task-list/detail grant.
- **Assignment preview:** the transaction-owning repository reads the locked lead state and authorizes `lead.assign` for an unassigned lead or `lead.reassign` for an already-assigned lead. Both branches have focused source tests.
- **FIELD-05:** developer phone/email are approved shared business-contact fields in existing catalogue detail projections for active agents and managers. They remain excluded from global-search match predicates; global search is dormant and unmounted. Audit/replay/property-history retention is a separate unresolved governance decision.
- These are source/policy reconciliations, not runtime acceptance. Exact-SHA Actions, PostgreSQL, browser and Gate A evidence remain separate. No new permission, route, projection or deployment is authorized by this addendum.


# KEY OS — route, repository and resource-scope authorization trace

**Snapshot:** 2026-12-12  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Status:** STATIC SOURCE TRACE — PARTIAL. No runtime, browser, PostgreSQL or test execution.

## 1. Scope inspected

Active-branch source inspected:
- `apps/event-core/server/src/crm-http.mjs` (1,711 lines; route dispatch, principal resolution, request validation, action checks and repository calls).
- `first-slice-crm-runtime.mjs` (repository composition and injected authorization callbacks).
- `authz.mjs` (first-slice role/action map).
- Lead/contact/task/timeline/deal/record-scope/record-command/record-relation/global-search repositories.
- Calendar event, buyer matching, assignment, attachment, metadata, saved-view, catalogue, finance, KPI, analytics, notification, workflow and operations repositories.

Paths are relative to:
`candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/`.

## 2. Trust boundary and general result

1. CRM route dispatch resolves a server-side principal before handling any recognized CRM path. Unrecognized paths fail closed.
2. The principal comes from trusted session/runtime resolution, not a client-supplied role header.
3. Mutation routes generally require the configured mutation-request verifier; missing verifier or rejected request returns 403.
4. Named action authorization is used for selected high-impact commands. Other routes rely on explicit role checks and/or repository-level principal validation and SQL resource predicates.
5. The canonical repositories inspected commonly accept only active `agent` or `manager`; this prevents recognized-but-ungranted `admin` and `operations` role strings from inheriting access.
6. Repository SQL predicates are the final record-scope boundary. UI hiding and HTTP route presence are not authorization evidence.
7. No evidence in this trace justifies granting extra privileges to admin/operations or weakening repository guards.

## 3. Route-family trace

| Route family | HTTP boundary | Repository / resource enforcement | Static conclusion |
|---|---|---|---|
| `/me` | Authenticated GET; returns current user ID and role only | Principal resolver | Low-sensitivity self identity projection; no domain record access |
| Leads list/detail | GET; manager selects agency-wide repository path, other roles attempt assigned path | `lead-scope-repository.mjs`: active agent/manager validation; agent SQL includes `responsible_user_id = principal.userId`; manager requires active manager principal | Strong source-level ownership boundary |
| Lead create/details | Manager route checks, CSRF/mutation verifier, named create/update action, strict payload allowlists | Manual lead and lead-details command repositories; canonical contact/lead writes, idempotency/version handling | Layered source boundary; full HTTP regression execution not performed |
| Lead assignment | POST verifier; assignment runtime independently re-resolves trusted session; repository requires manager + explicit policy callback and locks lead | `lead-assignment-repository.mjs` manager-only, target must be active agent, row-lock/version/history/outbox behavior | Strong source-level boundary; preview also re-resolves principal |
| Contacts | Lead-creation search is manager-only + named action; contact detail uses assigned-lead repository | `contact-scope-repository.mjs`: agent assigned-lead predicate; manager search requires trusted active manager | Scope is explicit; manager detail access should be checked against intended UX because direct detail method is agent-specific |
| Tasks | List/detail/status routes | `task-scope-repository.mjs`: agent task read scope is assignee OR current responsible lead; status mutation additionally requires explicit action policy and assignee predicate | Strong source-level task scope; full task transition policy remains separate |
| Timeline/interactions | Timeline GET and interaction POST | Timeline is agent-only and SQL-scoped to current assigned lead; interaction command checks action and assigned lead, repository writes atomically | Strong source-level boundary; manager timeline access is not exposed by this repository |
| Generic record pages | `/records/:object`, detail, columns, relations | `crm-record-scope-repository.mjs` accepts only active agent/manager; manager agency scope, agent SQL scopes by assigned lead/task ownership; field names and related targets are allowlisted | Good record-level structure; native field sensitivity policy remains open |
| Saved views | GET/POST/PATCH/PUT/DELETE | `crm-saved-view-repository.mjs` accepts only agent/manager; personal ownership, shared manager-only, team defaults manager-only | Strong ownership boundary; query/view schema and object coverage remain incomplete |
| Record relations | GET/POST/DELETE | `record-relation-repository.mjs` validates principal and authorizes source/target records independently using object-specific SQL scope before relation mutation/read | Good source-level two-endpoint check; acceptance not run |
| Metadata/custom fields | HTTP gate for manager administration; agent custom values limited to leads; mutation verifier | `object-field-metadata-repository.mjs` accepts agent/manager, checks record ownership and `agentVisible`/`managerVisible`; custom-field definitions and presentation are manager-only | Good custom-field controls; native fields are not covered by the same visibility settings |
| Calendar/events | Create/update/attendance/response routes require verifier; selected commands use named actions | `crm-calendar-event-repository.mjs` SQL scope includes assigned lead, responsible agent or attendee; manager/agent restrictions rechecked under row lock; response requires attendee row | Strong layered scope; event policy and edge cases still need browser acceptance |
| Buyer requirements/matching/shortlist | Routes resolve principal; writes require mutation verifier | `buyer-matching-repository.mjs` accepts agent/manager and locks lead with manager-wide vs agent-assigned predicate | Strong source-level lead scope; shortlist transition graph remains a product decision |
| Deals/booking | Booking manager-only, verifier, strict payload; deal reads scoped by lead | `deal-repository.mjs` validates responsible booking agent and locks lead/property/project; `deal-scope-repository.mjs` scopes agent reads to current responsible lead | Strong booking transaction boundary; policy question on historical booking-agent visibility after reassignment |
| Deal lifecycle | Read/write routes; signed-contract command has manager-only injected action callback | `deal-lifecycle-repository.mjs` accepts agent/manager, agent limited to current responsible lead; signed confirmation requires manager and explicit `deal.contract.confirm_signed` callback | Strong source boundary for signed milestone |
| Catalogue | GET list; manager-only POST/PATCH | `real-estate-catalog-repository.mjs` accepts agent/manager for reads and manager only for writes | Explicit manager write boundary; row/field projection and availability acceptance remain open |
| Attachments | Read/list/download and mutation routes; mutations require verifier | `crm-attachment-repository.mjs` accepts agent/manager; parent lead/contact/deal scope is SQL checked; property write is manager-only; review is manager-only; download rechecks parent | Layered source boundary; property-read scope, signed URL lifetime and full attachment lifecycle need focused acceptance |
| Finance | Manager route checks and named actions on mutations | Finance read model injects `finance.read`; finance repository injects manager-only action callbacks for commission, expense, movement, payout and reconciliation | Strong manager-only composition; complete row/field classification and finance acceptance still open |
| Notifications | Authenticated GET/mark-read POST | `crm-notification-repository.mjs` accepts agent/manager; notification selection is manager-wide or agent-specific; mark-read scoped to recipient | Good recipient scope in inspected SQL |
| Automation/workflows | Routes delegate all methods to repositories | Workflow engine and policy repositories enforce manager-only at repository entry points | Manager-only source boundary; worker/dispatcher execution remains a separate operational gap |
| Operations/KPI/marketing/analytics | Routes delegate to repositories | Operations, KPI, marketing spend and sales analytics repositories inspected as manager-only | Explicit manager-only boundary; exact response fields and report reconciliation remain to audit |

## 4. Confirmed source-level controls

- Lead list/detail SQL enforces assigned-lead scope for agents and validates manager identity for manager-wide scope.
- Contacts, tasks, interactions, deals, timeline and global search use SQL predicates rather than relying on client-side filtering.
- Generic record relations authorize both endpoint records before exposing or creating a relation.
- Saved-view personal/shared/team visibility is enforced in the repository, not merely in UI.
- Custom-field visibility is checked in SQL projections, filters, sorts and groupings.
- Calendar event operations re-check event/lead/attendee/responsible-agent scope inside repository transactions.
- Booking and assignment commands repeat security-critical conditions under row locks.
- Workflow, operations, KPI, finance and marketing write/read domains inspected here are manager-only.
- Attachment operations re-authorize the parent record; manager review and property writes are manager-only.

## 5. Open findings and policy decisions

| ID | Finding | Classification | Required action |
|---|---|---|---|
| ROUTE-01 | Route-to-action map is incomplete: many GET/read routes intentionally have no named action and rely on repository scope; several mutation routes rely on repository role checks without a distinct named action | AUDIT_GAP, not a proven vulnerability | Build complete route × method × role × action × repository matrix and retain explicit read-policy labels |
| ROUTE-02 | Custom-field `agentVisible`/`managerVisible` applies to custom fields; native fields are statically projected and not covered by these settings | POLICY_DECISION_REQUIRED | Classify native contact phone/email, task description, interaction notes, deal booking agent and attachment metadata; approve role visibility |
| ROUTE-03 | Agent deal visibility follows the lead's current responsible agent, while canonical deal also retains immutable `booking_agent_id` | POLICY_DECISION_REQUIRED | Decide whether prior booking agent retains read access after lead reassignment; align deal scope, timeline, KPI and reporting |
| ROUTE-04 | Contacts direct detail is agent-assigned-lead only; manager has separate lead-creation search and manager-wide generic record path | UX/API_CONTRACT_REVIEW | Confirm whether manager direct contact-detail endpoint is intentionally absent or should be explicitly exposed |
| ROUTE-05 | Property attachment parent read scope needs explicit product/role confirmation; write is manager-only | POLICY_DECISION_REQUIRED | Confirm who can read property documents and whether agent property availability access implies attachment access |
| ROUTE-06 | Some mutation routes have only repository-enforced manager/agent policy rather than a named action key | DESIGN_CONSISTENCY_GAP | Decide whether named actions are required for all sensitive commands or whether repository policy is canonical; avoid duplicate inconsistent policy |
| ROUTE-07 | Full response field inventory is not yet complete for analytics, finance, metadata, attachments, records and notifications | NOT_AUDITED | Inspect serializers/projections and data classification per role |
| ROUTE-08 | Route tests exist for selected high-risk commands, but comprehensive wrong-role/wrong-owner/wrong-field negative coverage is not proven here | TEST_AUTHORED_NOT_RUN / NOT_AUDITED | Map every route to a test case; do not run CI or DB without explicit authorization |

## 6. Required follow-up order

1. Resolve ROUTE-02/03/04/05 policy questions with product owner.
2. Finish all route branches omitted from this initial family trace, including exact query/body schemas and all repository methods.
3. Produce a field-level data classification matrix for native and custom fields.
4. Compare Local Admin request callers/BFF allowlist with each Event Core route, including method and payload compatibility.
5. Produce per-role negative test inventory: anonymous, admin, operations, wrong agent, inactive user, missing verifier, wrong parent, wrong relation endpoint, hidden field, stale version.
6. Only promote an authorization row to audited after source evidence and the negative-test specification are linked. Runtime acceptance remains separate.

## 7. Verification constraints

- Source inspection only; no tests executed.
- CI/GitHub Actions were not launched or rerun.
- No PostgreSQL, migrations, browser acceptance or deployment.
- No conclusion in this document is a production security certification.


## 8. HTTP host and BFF composition correction

The active candidate's host composition was separately traced in [KEY_OS_LOCAL_ADMIN_EVENT_CORE_INTEGRATION_AUDIT_2026-12-12.md](KEY_OS_LOCAL_ADMIN_EVENT_CORE_INTEGRATION_AUDIT_2026-12-12.md): Event Core `server.mjs` composes and mounts `crmRuntime.handleCrmRequest`; Local Admin optionally selects `EVENT_CORE_AUTH` and proxies approved CRM routes through a same-origin BFF. Older repository notes that the handler was unmounted describe historical commits and must not be used as current-ref evidence.

This confirms source wiring only. The BFF/UI exact caller-method-query-body-response matrix is partial, and logout/session-bootstrap routes are absent. Tests, browser, PostgreSQL and runtime acceptance remain NOT_RUN.


## 9. Active source refresh — 2026-12-12

The previous route-family trace referenced an older crm-http source snapshot. The active branch now resolves to `ccd5ad9e0b8807e3a8dc9f2bd73a2a782046bdef`.

Refreshed source blobs:
- `crm-http.mjs`: `216501d596fa83437c1c23485cc6a6e909500b93` (1,760 lines).
- `authz.mjs`: `c5540390192876b3114a2ffb4a56df601b9ebd23`.
- `first-slice-crm-runtime.mjs`: `4c6d0f314d35ffa3d58b8322da31c1a92b417b27`.
- `deal-document-register-repository.mjs`: `d871bf0c9193f1fecb8b5a71f3d7500a4a93abe8`.
- `server/sql/066_deal_document_register.sql`: `efcec3a686697ebae926d87979efb63aae9e964d`.

### Deal document register route and scope

The current `crm-http.mjs` contains four deal-scoped route patterns:
- `GET /api/crm/deals/:dealId/document-items` — list.
- `GET /api/crm/deals/:dealId/document-items/:itemId` — detail with append-only events and linked attachments.
- `POST /api/crm/deals/:dealId/document-items` — create a manually named requirement.
- `POST /api/crm/deals/:dealId/document-items/:itemId/transitions` — status transition.
- `POST /api/crm/deals/:dealId/document-items/:itemId/attachments` — link an existing deal attachment.

The HTTP handler maps these operations to `deal.document_item.read`, `.create`, `.transition` and `.attachment.link`; mutations also require the request-integrity verifier. The active `authz.mjs` grants these four named actions to agent and manager only. The repository independently validates active agent/manager principals and enforces deal scope by joining `key_deals` to the lead's current `responsible_user_id`; managers receive agency scope, agents only their currently assigned lead's deals.

Migration 066 adds the deal-scoped item table, attachment join, append-only item event table, version, due/request/receipt/handoff/acknowledgement timestamps and idempotency constraints. The implemented one-way item states are `needed → requested → received → handed_off → acknowledged`. No template taxonomy is seeded, and no document item automatically blocks signing, registration or completion. Linking accepts only an existing attachment belonging to that deal whose scan state is available/clean and whose hash/scan metadata exists.

### Lifecycle boundary

The separate deal lifecycle route remains append-only. The repository rechecks current deal scope under lock. `contract_signed` is manager-only through the injected `deal.contract.confirm_signed` action and can reference an optional clean deal attachment; other lifecycle transitions use the repository's transition graph. No lifecycle transition writes developer-owned property inventory.

### Remaining authorization work

- ROUTE-01 remains open: the complete route × method × role × action/read-policy × repository matrix is not yet enumerated.
- ROUTE-02/03/04/05 remain policy or UX decisions: native field classification, historical booking-agent visibility after reassignment, manager direct contact detail access, and property attachment read scope.
- Response-field classification and exhaustive negative-test inventory remain incomplete.

Static source review only. No tests, CI, PostgreSQL, browser, migration or deployment acceptance was run.


## 10. Native field/data classification follow-up — 2026-12-12

The native field audit is recorded in [KEY_OS_NATIVE_FIELD_DATA_CLASSIFICATION_2026-12-12.md](KEY_OS_NATIVE_FIELD_DATA_CLASSIFICATION_2026-12-12.md). Current native projections expose contact name/phone/email, lead operational data, task description, interaction notes, deal booking metadata, developer phone/email and attachment review metadata. Custom fields are separately filtered by agentVisible/managerVisible; native fields do not use that policy.

Material findings: attachment list returns review status, reviewer identity, review timestamp and review note to both agents and managers after parent authorization; property attachment reads currently check only that the property exists, not an agent-specific project/deal scope. These may be intended agency-sharing rules, so no change is made pending owner approval.

Owner decisions: FIELD-01 attachment review metadata visibility; FIELD-02 property attachment sharing scope; FIELD-03 historical booking-agent access after reassignment; FIELD-04 manager contact detail endpoint; FIELD-05 developer phone/email visibility to agents. Full route × method × role × action/read-policy enumeration and exhaustive response-field mapping remain open. Static review only.

## 11. Current caller/BFF alignment refresh — 2026-12-12

Current source snapshot:
- Local Admin `public/app.js`: `fd167c022060b47b02866779bcb640f6e6750e34`.
- Local Admin BFF `event-core-auth-proxy.mjs`: `85db45d0991d0ec46b70d62d3af606958597826e`.
- Event Core `crm-http.mjs`: `c5741b31dabedcffa7544f43c8fe8885432b32e1`.
- Event Core `authz.mjs`: `5a2d4169a6c97d1a164fbfcc1ca1ebcca83c7555`.
- Event Core active `server.mjs`: `fa1c628c6ddf0252d1530e1fcecb08eaad9f623f`.

Fresh static inventory: 125 actual UI `crmRequest(` invocations and 76 BFF CRM route-pattern entries. The old 85-entry count in earlier snapshots is stale.

The BFF intentionally excludes the assignment preview/commit route even though its handler remains in `crm-http.mjs`. The UI assignment controls are disabled and their change event is intercepted in capture phase, so the legacy handler cannot issue the unsupported preview GET through ordinary or synthetic UI interaction.

Other unsupported mutation families remain excluded by BFF route/method policy and contained by the UI gates. Approved calendar, interaction, task, deal-document/lifecycle and finance commands remain outside the gate list. Event Core's active server still leaves CRM and employee-auth unmounted; no runtime reachability is implied by source handler presence.

Current lead-create/details, interaction and deal-document retry-key corrections are recorded in route/wiring matrix §30.31 and caller matrix §6. Calendar create/update requestId remains audit correlation only, not idempotency; that P1 remains open.

Static source review only. No tests, syntax check, CI, PostgreSQL, migration, browser, deployment or real-data acceptance. The route × method × role × action/read-policy and response-field matrix remains PARTIAL.


## 12. Current scope-policy corrections — 2026-12-12

This section supersedes stale statements in §§3, 5 and 10 about attachment property scope and former booking-agent visibility:
- FIELD-02 is owner-approved and source-fixed: agent property attachment reads require an eligible booked deal on a currently assigned lead or an eligible non-cancelled scheduled/completed showing linked to the property and the agent as current lead owner, responsible agent or attendee. Managers retain agency-wide read. Agent property writes remain denied.
- FIELD-03 is owner-approved and source-fixed: immutable former booking agent retains read-only access to that deal, its lifecycle/document register and its own deal attachments after lead reassignment. This does not grant lead/contact/interactions/timeline/tasks access; writes remain current-owner/manager only.
- FIELD-01 attachment review feedback is resolved: actionable review status/note remain visible to authorized deal users; internal reviewer/uploader/verification identifiers are omitted from agent projection.
- FIELD-04: manager contact data is already available through agency-scoped generic contact records and lead paths; a dedicated manager-only endpoint remains a UX/API decision, not a missing authorization bypass.
- FIELD-05 developer phone/email visibility to agents remains open. Attachment deletion by a non-uploader and free-text content/retention policy also remain open.

Current BFF/source/runtime distinction: 76 BFF route patterns and 125 actual UI `crmRequest` callsites are statically traced. Assignment and other unapproved mutation families remain BFF-blocked and UI-gated. The active server still mounts ingress/voice only and leaves employee-auth/CRM unmounted. See Release Control §§47.24, 47.31, 47.37–47.41 and the current native-field classification.

No permission grant or additional field visibility was inferred. Tests are authored but NOT_RUN; no CI/Actions, PostgreSQL, server, browser, migration or deployment acceptance was performed.


## Current-main reconciliation — 2026-12-24

This remains a partial static route/repository trace based on its dated snapshot. Do not treat the original branch label or closing runtime statement as current.

Current main composes employee login and CRM handlers in the internal Event Core candidate. The earlier statement that the active server mounts ingress/voice only and leaves employee-auth/CRM unmounted is superseded. This confirms source-level composition/mounting only; it is not evidence of successful runtime startup, real browser cookie/session/Origin/CSRF enforcement, PostgreSQL behavior, end-to-end acceptance or production readiness.

The D-05 owner-approved action policy and subsequent catalogue/Buyer Matching decisions remain the authority for capability grants. This trace is not a blanket grant: route presence, BFF allowlisting and UI callsites do not independently confer permission. Repository/SQL scope and field projection remain independent requirements. Existing open items—including FIELD-05 developer contact visibility, non-uploader attachment deletion, free-text content/retention, calendar read policy and analytics/KPI/reporting read scope—remain unresolved unless a later owner decision and source reconciliation explicitly closes them.

MFA is deferred for all first-slice roles; the reserved MFA route returns 404. Product remains `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Tests remain NOT_RUN; no runtime, browser, database, migration or deployment acceptance is claimed by this addendum.

## Route-level evidence matrix — current main, 2026-12-24

**Inspected source:** Event Core crm-http.mjs, authz.mjs, first-slice-crm-runtime.mjs, lead-assignment-repository.mjs, contact-scope-repository.mjs, task-scope-repository.mjs, buyer-matching-repository.mjs; Local Admin event-core-auth-proxy.mjs. This is static source tracing only.

| Event Core route | Named action gate in current handler/runtime | Record scope / effective boundary | Local Admin BFF | Result / gap |
|---|---|---|---|---|
| GET /api/crm/me | Authenticated trusted principal; no separate D-05 action | Own principal/profile only | Allowed | **KEEP**. |
| GET /api/crm/agents | lead.assign | Manager-only active-agent directory used for assignment | Allowed | **KEEP**; directory read is intentionally coupled to assignment authority. |
| GET /api/crm/leads | No named action call | Manager agency-wide list or agent assigned-lead list via repository methods | Allowed | **GAP:** lead.read.agency / lead.read.assigned exist in authz map but handler does not call them; repository SQL scope still applies. |
| POST /api/crm/leads | lead.create | Manager-only manual purchase-lead intake; repository validates allowlisted fields | Allowed | **KEEP**; D-05 includes the manager-only first-slice action. |
| GET /api/crm/leads/:id | No named action call | Manager agency-wide detail or agent assigned-lead detail via repository methods | Allowed | **GAP:** same missing named lead-read action check; repository scope still applies. |
| GET /api/crm/contacts/:id | No named action call | Contact detail only through at least one currently assigned lead; contact repository is agent-scoped | **Not allowed** | **GAP:** D-05 lists contact.read.via_assigned_lead, but authz map lacks that key and handler relies on repository scope only. Route is not exposed by Local Admin BFF. |
| GET /api/crm/leads/:id/assignment | Assignment runtime authorizes lead.reassign | Manager; preview is limited to one lead and its open-task handoff set | Allowed | **KEEP** for reassignment preview. Confirm it is not used as initial-assignment preview because this path is reassign-specific. |
| POST /api/crm/leads/:id/assignment | Assignment runtime authorizes lead.assign or lead.reassign according to current state | Manager; one lead, explicit recipient and task map, transactional handoff | Allowed | **KEEP**; repository/runtime is wired despite a stale repository comment claiming it is not wired to HTTP routes. |
| POST /api/crm/leads/:id/interactions | interaction.record_and_followup | Current assigned lead/contact; follow-up task assigned to actor; lead ownership rechecked under lock | Allowed | **KEEP**. |
| GET /api/crm/leads/:id/buyer-matching | No named action call | Buyer-matching repository applies manager/agent lead scope | Allowed | **OPEN POLICY MAPPING:** D-05 has no buyer.matching.read row; PR #209 proposes reusing lead.read.*. Owner/policy mapping remains required. |
| POST /api/crm/leads/:id/buyer-requirement | buyer_requirement.update | Purchase lead; agent current-owner / manager agency scope | Allowed | **KEEP**. |
| POST /api/crm/leads/:id/shortlist | buyer_shortlist.add | Scoped purchase lead; canonical currently eligible property | Allowed | **KEEP**. |
| PATCH /api/crm/leads/:id/shortlist/:itemId | buyer_shortlist.update | Shortlist item belongs to scoped lead; eligibility and showing evidence rechecked | Allowed | **KEEP**. |
| GET /api/crm/tasks | No named action call | Task assignee OR current owner of linked lead; mandatory linked-lead join | Allowed | **GAP:** D-05 lists task.read.visible, but authz map lacks that key and handler relies on repository scope only. |
| GET /api/crm/tasks/:id | No named action call | Same assignee/current-lead-owner predicate | Allowed | **GAP:** same missing named task-read action; repository scope still applies. |
| PATCH /api/crm/tasks/:id/status | task.status.complete or task.status.cancel | Current task assignee only; open → completed/cancelled; no ordinary reopen | Allowed | **KEEP**. |
| GET /api/crm/catalog | catalog.read | Shared developer/project/property supply; no buyer PII | Allowed | **KEEP**. |
| POST /api/crm/catalog | catalog.manage | Manager-only create | Allowed | **KEEP**. |
| PATCH /api/crm/catalog/:entity/:id | catalog.manage | Manager-only update with version/idempotency/audit checks | Allowed | **KEEP**; no GET-by-ID catalogue route is implemented. |

### Action-map reconciliation

- Current authz.mjs exposes 13 action keys. D-05 separately defines contact.read.via_assigned_lead and task.read.visible, but those two keys are absent from the action map. Their current repository SQL scope predicates still restrict returned records; this is a policy-to-code traceability gap, not evidence that reads are unscoped.
- lead.read.assigned and lead.read.agency exist in the action map, but current GET /api/crm/leads list/detail handlers do not call them. The PR #209 draft adds these route-level checks; PR #209 is not merged and its full branch remains blocked by unrelated file/history issues.
- GET /api/crm/leads/:id/buyer-matching has role/lead scope in the repository but no named D-05 action. Do not silently add a grant; owner must decide whether lead.read.* is sufficient or a separate buyer.matching.read capability is required.
- lead.create is present in both D-05 and authz.mjs as manager-only; it is not a missing policy entry.
- The Local Admin BFF allowlist is narrower than Event Core: contacts are not forwarded, there is no catalogue detail GET, and reserved MFA endpoints are not forwarded by the current login-only auth proxy. Local demo CRM routes are disabled when the Event Core proxy is configured; no fallback to local demo data is allowed.

**No authorization grants or route code changed.** This matrix records source behavior and outstanding owner/policy mapping only. Tests and runtime acceptance remain NOT RUN.

## Current-main notification and calendar route availability correction — 2026-12-24

The notification and calendar rows in the earlier route/repository matrix describe the inspected feature-branch snapshot. They are not current-main mounted route evidence.

- Current `first-slice-crm-runtime.mjs` does not compose `crm-notification-repository.mjs` or the calendar-event repository.
- Current `crm-http.mjs` exposes no notification or calendar route family; current Local Admin BFF has no corresponding allowlist and current app.js has no notification/calendar UI.
- The notification repository's actor-scoped query and receipt SQL remains source-level security evidence, but no current-main HTTP path invokes it.
- `calendar.meeting_reminder.v1` is registered in worker source, but migrations 035 (calendar events/attendees) and 036 (reminder notification rows) are deferred outside active manifest 001–025. No current-main calendar producer/API is mounted.
- The reminder handler only creates an in-app database row; it does not deliver email, push or external-provider messages.

**Correct current-main status:** notification inbox/read-receipt API/UI = **NOT_MOUNTED**; calendar API/UI = **NOT_MOUNTED**; reminder handler = **SOURCE_REGISTERED / SCHEMA_NOT_ACTIVE**; external notification delivery = **NOT_IMPLEMENTED**. Keep the earlier route-level authorization trace as historical branch evidence; do not infer that the old GET/POST notification or calendar route contracts are available on main.

No permissions, routes, source, schema, tests, Actions, database, migration, worker, provider or deployment were changed or executed.

## Current-main contact and relationship scope correction — 2026-12-24 (G134)

This section supersedes the earlier §12 statement that manager contact data is already available through agency-scoped generic contact records and lead paths. That statement describes a historical/dormant object-view source design and is not true of the active first-slice composition.

- Active `first-slice-crm-runtime.mjs` composes `contact-scope-repository.mjs` only. No generic record or lead-relations repository is composed; current `crm-http.mjs` has no `/api/crm/records` or contact-leads route.
- Manager lead list/detail is agency-wide but selects only lead-domain fields and assignment metadata; it omits `contact_id` and contact PII. Manager lead visibility does not grant contact detail, contact search, interaction history or task description access.
- Direct `GET /api/crm/contacts/:id` remains Event-Core-only and agent-only through at least one currently assigned lead; BFF excludes it. The route lacks a named `contact.read.via_assigned_lead` action check, while repository SQL scope is present.
- Agent task read uses task-assignee OR current lead-owner visibility and includes linkable `contact_id`/`lead_id` identifiers, not contact name/phone/email. It does not confer linked lead/contact detail.
- Dormant `lead-relations-scope-repository.mjs` would expose contact PII, interaction notes and task descriptions to managers if wired. Dormant `crm-record-scope-repository.mjs` would expose agency-wide contact records and related contact fields to managers. Neither is composed or routed; do not mount as-is. These source-level projections conflict with the current owner-approved manager contact/interaction separation.

**Correct status:** manager contact detail/search and generic contact browser = NOT AVAILABLE in current first-slice API/BFF/UI; relationship/generic record repositories = SOURCE ONLY / NOT MOUNTED / NOT APPROVED FOR WIRING. The earlier broad manager-contact availability statement is withdrawn. No policy grant or source change is made.

## Current-main global search scope correction — 2026-12-24 (G137)

Earlier references in this trace to global search as a scoped read surface describe source/feature-branch behavior, not an active current-main route. The repository exists but is not composed by the first-slice runtime; Event Core HTTP has no `/api/crm/search` branch; Local Admin BFF and authenticated UI have no search route/caller. The route is NOT MOUNTED / NOT ACCEPTED.

The dormant manager branch passes `agent=false`, which removes CRM row predicates across lead/contact/task/interaction/deal branches. That would expose contact PII, task records and interaction history to managers, contrary to current first-slice separation. Interaction result subtitles also include notes. The agent SQL branches use assigned-lead/contact, task-assignee-or-lead-owner, and lead-owner predicates, but this source behavior is not runtime accepted. Developer phone/email match predicates create a FIELD-05 discovery side channel even though those values are omitted from the result projection.

Keep the repository/test as source-only provenance; do not count it as an active read route or rely on historical generic action/scope rows. No action grant or source change is made.


## G256 — lead-read named-action enforcement (2026-12-25)

- Current main `crm-http.mjs` now invokes the D-05 named action before lead collection GET and lead detail repository access. Manager requires `lead.read.agency`; agent requires `lead.read.assigned`. Missing/false/throwing policy fails closed with 403. The focused test asserts action authorization precedes the repository call.
- Manager reassignment continues to use the existing assignment runtime: preview and command operations resolve the trusted session principal and require `lead.reassign` (or `lead.assign` for initial assignment) in the transaction-owning repository. The Local Admin UI now exposes the approved reassignment workflow without widening the API or role scope.
- No contact read, interaction-history GET, global search, task/calendar visibility or provider ingress scope is added by this tranche. D-09/D-10/D-11/A-28 remain unchanged. Tests and runtime/browser acceptance remain NOT RUN.

# KEY OS — authorization positive/negative test inventory

**Date:** 2026-12-12  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Status:** TEST INVENTORY — existing test source inspected; no test command or CI was run.



> **Authority / execution boundary (2026-12-14):** This is a specialist inventory of authored positive/negative test sources and policy evidence. It is not a current task list or proof of execution. Current source/wiring state is in the Implementation Catalog; current authorization task order is only in Release Control. RC-0.3 is DEFERRED BY OWNER while SYNC-0 is active. All listed tests remain AUTHORED_NOT_RUN unless an exact-SHA execution record is added after separate explicit owner authorization.

## 1. Purpose

Define which authorization boundaries already have test source and which negative cases remain unproven. “Test exists” means source contains a test; it does not mean the test has passed on the current commit. This document must not be interpreted as runtime acceptance.

## 2. Existing test source inspected

| Test file | Existing coverage evidenced by test names/source | Remaining gap for authorization acceptance |
|---|---|---|
| `authz.test.mjs` | Trusted session and active user resolution; malformed/disabled/unknown roles; deny-by-default named actions; object-level access positive/negative and dependency failure | Map each route action to its test; no comprehensive route × role matrix |
| `lead-scope-repository.test.mjs` | Agent assignment predicate; manager agency scope; admin/operations denial; two-agent isolation; malformed IDs and DB failure | Expand wrong-agent tests across every lead-related route and projection |
| `contact-scope-repository.test.mjs` | Agent contact read through assigned lead; malformed/non-agent principal; contact outside assignment | Manager detail endpoint decision; cross-agent reassignment behavior and contact field projection |
| `task-scope-repository.test.mjs` | Executor OR current lead owner; single-record scope; agent-only transition graph; admin/operations and cross-agent denial; audit rollback | Verify all task route response fields and interaction with task reassignment |
| `crm-record-scope-filter-groups.test.mjs` | Mandatory ownership scope remains ANDed with nested OR filters; related-field scope; visible custom columns; unsupported columns rejected | Native PII/free-text projection by role; per-object wrong-agent list/detail cases |
| `crm-http.test.mjs` | Selected auth, CSRF, lead, task, contact, assignment, interaction, metadata, workflow, catalogue, booking, lifecycle and document-register route cases | Route-wide negative matrix; attachment list/upload/complete/download/delete scope; property attachment; generic native-field response exposure |
| `first-slice-crm-runtime.test.mjs` | Actual HTTP boundary for assignment, task completion, interaction and booking-policy cases | Runtime route coverage for attachments, generic records, calendar, deal reads and finance |
| `deal-document-register-repository.test.mjs` | Transaction pool requirement; due-date validation; invalid input/status; unsupported roles denied | Agent wrong-deal and wrong-item scope; former booking-agent read-only list/detail and denied create/transition/link; manager agency scope; attachment same-deal enforcement; idempotency/replay and version conflicts |
| `deal-lifecycle-repository.test.mjs` | Signed-date requirement, optional evidence, lifecycle graph and legacy handoff rules | Former booking-agent read-only lifecycle history and denied transition; wrong-agent deal scope, manager/agent transition matrix, evidence attachment ownership and cross-deal denial |
| `deal-scope-repository.test.mjs` | Former booking agent can read only the deal they booked; current owner and manager retain access; lead-linked deal list remains current-owner-only | Database-backed reassignment fixture and direct route/BFF acceptance |
| `crm-attachment-repository.test.mjs` | Agent vs manager list projection; actionable review note/status; former booking-agent deal attachment list/download and denied upload/delete; property scope | Property reads, cross-uploader delete, signed-download parent isolation and full attachment HTTP negative cases |
| `crm-attachment-repository-scan.test.mjs` | Clean/infected scan, scanner outage, integrity mismatch, quarantine, manager review after clean scan | Parent record scope, property reads, cross-uploader delete, field projection and signed-download parent isolation |
| `crm-attachment-scan-gate.test.mjs` | Scan/promote state gate, S3 prefix isolation, delete tombstone and active-scan behavior | Does not establish route/repository role scope or property/lead/deal parent authorization |
| `real-estate-catalog-repository.test.mjs` | SQL parameterization, repeatable-read page/count, filtering and property search | Agent/manager role matrix and developer phone/email projection |
| `crm-showing-feedback-repository.test.mjs` | Idempotent feedback, versioned correction, property belongs to showing, responsible agent and completed showing | HTTP route negative role/CSRF cases and response-field classification |
| `lead-assignment-repository.test.mjs` | Manager authorization, active target agent, row locking, task handoff, replay, rollback, trusted runtime principal | Route preview/commit exhaustive response projection and wrong-role cases for every HTTP method |

## 3. Required negative test cases

### Identity and roles

- AUTH-N01: no session, malformed session, inactive user, unknown role → 401/deny; no repository call.
- AUTH-N02: `admin` and `operations` attempt each first-slice CRM route → deny unless a separately approved policy exists.
- AUTH-N03: forged browser actor/role/owner fields → ignored or rejected; trusted principal remains authoritative.
- AUTH-N04: auth/session/user-store dependency outage → generic 503, not unscoped fallback or misleading 401.

### Record scope

- AUTH-N10: agent A reads/updates agent B lead, contact, task, interaction, deal, timeline, buyer requirement, shortlist, showing feedback and attachment → no data or mutation.
- AUTH-N11: reassignment from A to B immediately changes current-owner access for lead-derived records; test before/after in one transactionally consistent fixture.
- AUTH-N12: manager reads agency/unassigned lead and its related records; agent cannot read unassigned lead.
- AUTH-N13: relation source is in scope but target is not (and inverse) → deny without exposing target existence.
- AUTH-N14: task executor differs from current lead owner → read is permitted only under the explicit executor-OR-owner rule; status mutation remains assignee/transition constrained.
- AUTH-N15: deal's booking agent differs from current lead owner → permit read-only access to that deal, lifecycle history, deal-document register and deal attachments; deny access to the originating lead/contact/interaction/task history and deny every deal/document/attachment mutation.

### Attachments and documents

- AUTH-N20: agent lists/downloads attachment for another agent's lead/contact → deny; for a deal, permit only its current lead owner or immutable booking_agent_id, with former booking agent read-only.
- AUTH-N21: agent reads property attachment not connected to assigned work → expected result is blocked on FIELD-02 policy approval.
- AUTH-N22: agent tries to review an attachment or access review queue → deny; manager can review only a clean available attachment.
- AUTH-N23: agent tries to delete an attachment uploaded by another employee on an otherwise accessible parent → expected result is blocked on attachment deletion policy approval.
- AUTH-N24: attachment parent changes/mismatches between list, detail, download and deal-document link → deny; a deal document item may link only a clean existing attachment on that same deal.
- AUTH-N25: authorized deal agent receives attachment list → assert `review_note` and status are available as actionable feedback, while reviewer/uploader/verification identifiers are absent from the response; manager projection remains extended. Regression test authored in `crm-attachment-repository.test.mjs`, NOT_RUN.
- AUTH-N26: signed-contract evidence attachment cannot be deleted while referenced by lifecycle event.
- AUTH-N27: document item create/transition/link require CSRF verifier, named action, deal scope, strict payload and idempotency/version behavior.

### Field and response projection

- AUTH-N30: each object response asserts only approved native fields for agent and manager.
- AUTH-N31: hidden custom fields are absent from columns, values, filters, sorts, groups and relation projections for each role.
- AUTH-N32: contact phone/email, task description, interaction notes, deal booking agent and developer phone/email obey the approved data classification.
- AUTH-N33: error responses for out-of-scope IDs do not reveal existence, field values, versions, filenames or signed URLs.

### Mutation and method boundaries

- AUTH-N40: every mutation without verifier or with failed verifier → 403 before repository call.
- AUTH-N41: unsupported method, unknown query key, unknown body key and unknown path suffix → 405/400/404 as contracted; no repository call.
- AUTH-N42: stale version, duplicate idempotency key with changed payload, and exact replay → conflict/replay semantics per command contract.
- AUTH-N43: manager-only catalogue, finance, KPI, operations, automation and metadata writes reject agent/admin/operations at HTTP and repository layers.

## 4. Prioritized gaps

| Priority | Work | Why |
|---|---|---|
| P0 | Attachment parent-scope and field-projection tests | Current repository source exposes review metadata to agents and allows property attachment reads without assignment scope; policy decisions are open. |
| P0 | Deal-scope and deal-document repository tests | Deal scope is security-critical; no dedicated deal-scope test file is present in the inspected directory. |
| P0 | Generic native-field projection tests | Current fixed projections include PII and free text; custom-field visibility tests do not prove native field policy. |
| P0 | Wrong-agent tests across all lead-derived routes | Existing lead/contact/task tests are useful but do not cover every route family. |
| P1 | Manager contact and developer contact visibility tests | API/field policy decisions need an explicit expected result. |
| P1 | Full method/query/body negative contract matrix | Prevent route and BFF contract drift. |

## 5. Execution restrictions and status

- Existing tests are source-authored, not confirmed passing in this audit.
- No local test command was run.
- No CI/GitHub Actions were launched; owner instruction against CI remains in force.
- No PostgreSQL, migration, browser or deployment acceptance was performed.
- Convert each approved policy decision into an explicit expected result before adding or changing tests. Do not write tests that encode an unapproved business/security rule.


## 6. Attachment field-projection test update — 2026-12-12

Added `crm-attachment-repository.test.mjs` to cover the role-specific attachment list projection. The agent test asserts that actionable review feedback remains available and `reviewed_by`, `reviewed_at`, `uploaded_by` and `verified_at` are not selected or returned. The manager test asserts the existing extended projection remains. It also checks the deal parent scope predicate and rejects the operations role before database access. Test NOT_RUN.


Current regression test blob: `2cca03298309549c3960145e4de8d14a20e514ed`.


## 7. Explicit first-agency role × object × record-scope matrix — 2026-12-12

This matrix consolidates the currently observed source behavior. It is not a grant of new permissions and does not close unresolved owner decisions. “Manager agency scope” means the active manager can read agency records where the specific repository exposes that operation; it does not imply unrestricted access to every endpoint.

| Object / operation | Agent | Manager | Admin / operations | Record and field boundary / unresolved policy |
|---|---|---|---|---|
| Leads: list/detail | Read current assigned leads only | Read agency leads, including unassigned | Deny | Agent SQL predicate is current `responsible_user_id = principal.userId`. Lead native projection joins contact name/phone/email. |
| Leads: create / update details | Deny | Create and update | Deny | Named actions `lead.create`, `lead.create_from_existing_contact`, `lead.update.details`; strict request validation and repository command checks. |
| Leads: assign / reassign | Deny | Manager-only | Deny | Versioned assignment; reassign requires reason and explicit task-recipient choices. Per-task recipient eligibility remains open in Issue #48; do not treat test-only policy as approved. |
| Contacts: read/search | Read only when linked to a currently assigned lead; no broad agent contact search | Agency-scoped search and generic-record detail/list | Deny | Fixed native projection includes name, phone, email, created/updated timestamps. Dedicated manager contact-detail endpoint is a UX/API decision (FIELD-04), not a permission grant. |
| Interactions / timeline | Agent may record interaction + mandatory follow-up for currently assigned lead; scoped read follows lead scope | Agency read through supported related-record paths; no general interaction-write grant | Deny | Interaction notes are free text. Actor identity is trusted server principal; repository repeats current assignment under lead row lock. |
| Tasks: read | Read if current task assignee OR current owner of linked lead | No general manager task list/detail; only bounded open-task handoff access for the lead being reassigned | Deny | Visibility does not grant mutation. Task description is free text. |
| Tasks: status mutation | Current assignee only, subject to injected transition policy | Deny general status mutation | Deny | Action keys exist for agent complete/cancel, but approved transition graph and correction/reopen semantics remain open (Issue #47). |
| Calendar events: create/update/complete/cancel | Allowed by named action policy, subject to event/repository scope | Allowed by named action policy, subject to event/repository scope | Deny | Calendar assignment and attendance correction are manager-only; attendance record is agent/manager. |
| Calendar event assignment / attendance | Assignment: deny; attendance record: allow | Assignment and attendance correction: allow | Deny | Event-specific responsible-agent scope and exact UI/browser acceptance remain to be proven. |
| Per-property showing feedback | Responsible agent only, for completed/held showing and linked property | Deny | Deny | Agent-only repository checks responsible agent and property membership; notes are free text. |
| Deals: read | Current lead owner OR immutable booking_agent_id for this deal only | Agency-wide for supported manager read | Deny | Former booking agent receives only the direct deal projection, lifecycle history, document register and deal attachments; lead/contact/interaction/task scope remains current-assignee-only. |
| Deal lifecycle / signed contract | Current lead owner: read and supported transitions; former booking agent: read only; signed-contract confirmation denied | Manager may confirm signed-contract milestone | Deny | Signed contract is a commercial milestone; lifecycle action scope is not legal approval. |
| Deal document items | Current lead owner: read/create/transition/link; former booking agent: read only | Read/create/transition/link when authorized on the deal | Deny | Deal-parent scope and clean same-deal attachment linkage required. Former booking agent cannot create, transition or link. |
| Attachments on lead/contact/deal | Lead/contact: current scope only; deal: current lead owner or immutable booking agent read-only; writes/review denied | Read/write/review/delete on manager-authorized parent, subject to state and audit rules | Deny | Former booking agent may list/download attachments on the booked deal only; upload/complete/review/delete remain denied. |
| Attachments on property | Read currently succeeds if property exists; agent writes denied | Manager read/write if property exists | Deny | **Scope gap:** agent property-parent authorization does not check assignment/project relationship. FIELD-02 owner decision required before changing behavior. |
| Real-estate catalogue | Read developers/projects/properties | Read and manager-only create/update | Deny | Developer phone/email are returned and rendered to agents; FIELD-05 owner decision open. Property status is informational, not reservation authority. |
| Custom fields / metadata | Role-filtered fields only where repository applies `agentVisible` | Role-filtered fields only where repository applies `managerVisible` | Deny by default | Visibility applies to custom fields; it does not automatically classify/mask native fields. Metadata write support is object/action-specific. |
| Finance | Deny | Read and manager-only finance mutations | Deny | Includes commission basis/evidence, compensation, expense, movement and reconciliation named actions. No agent finance access. |
| Notifications / KPI / analytics / operations / workflow | No blanket grant; route-specific policy/scope only | Route-specific manager policy/scope only | Deny unless separately approved | Must not infer access from role name or dashboard visibility; each endpoint remains in the exact caller/route audit. |

### 7.1 Source evidence snapshot

Re-fetched from active branch `feature/key-os-phase2-won-milestone-ui`:

| Source | Blob SHA | What it establishes |
|---|---|---|
| `authz.mjs` | `80abced9ad2280e415f18d048cd76a3cec11e706` | Four recognized role identifiers; absent policy denies; 26 named first-slice action grants; no implicit admin/operations grants. |
| `lead-scope-repository.mjs` | `e1de765b6a44070d898b95c1adbdfb8ca85353b5` | Agent current-assignment lead scope; manager agency scope; joined contact projection. |
| `contact-scope-repository.mjs` | `afc622fb0a35cbbc02749211cd8da26c1f103d37` | Manager contact search; agent contact read only through current assigned lead. |
| `task-scope-repository.mjs` | `e5378364fd7cff677066da76ece7d2cdbaee6bd1` | Agent read scope = executor OR current lead owner; mutation scope = current assignee. |
| `deal-scope-repository.mjs` | `d984ec804c1503c0dd27197b88c30cea1c27698c` | Agent deal scope follows current lead owner; manager read is agency-scoped. |
| `crm-attachment-repository.mjs` | `52aad98904c5f2a4881caf89c4a9e12e90a23fcd` | Lead/contact/deal parent scope; property parent currently checks existence only; manager-only writes; role-specific list projection. |
| `real-estate-catalog-repository.mjs` | `c376490ead77a2efac9e43942d55dbd8eaca36f4` | Agent/manager catalogue read; manager-only writes; developer projection includes phone/email. |
| `crm-showing-feedback-repository.mjs` | `dc7856c7abac688eb121cdf28b1bc2a00994de80` | Per-property feedback is agent-only and responsible-agent-only. |

### 7.2 Owner decisions and hard stops

- **FIELD-02 — property attachments:** current agent read is broader than assigned-work scope. Decide whether property attachments are shared catalogue collateral or restricted to related project/property work. Do not silently add either behavior.
- **FIELD-03 — historical booking agent:** current access follows current lead owner. Decide whether the former booking agent retains deal/attachment access after reassignment.
- **FIELD-04 — manager contact detail:** manager can use agency-scoped generic contact records; decide whether a dedicated manager detail route is needed. This is a UX/API decision, not a reason to widen agent scope.
- **FIELD-05 — developer phone/email:** catalogue API and UI currently expose these fields to agents. Confirm whether they are shared business contact details or manager-only/internal.
- **Issue #47 — task status graph:** current assignee mutation is narrow, but completion/cancellation/reopen transitions and manager override are not owner-approved.
- **Issue #48 — handoff recipients:** owner-approved handoff invariants exist; eligible recipient set is still undecided. Option A (active agents only) is a recommendation, not an approval.
- **Issue #49 — lead lifecycle:** proposed status/stage graph, close/reopen permissions and exchange visibility/claim details remain unapproved.
- `admin` and `operations` remain recognized identity roles with no first-slice data/action grants. Do not infer manager powers.

### 7.3 WP/RC acceptance status

**Static matrix consolidation: COMPLETE FOR THE CURRENTLY TRACED CORE OBJECTS.** This is an inventory milestone only.

**Authorization gate: PARTIAL / NOT CLOSED.** Remaining:
1. Map every current route/caller to the exact action and repository scope (continues under RC-0.3 route/caller closure).
2. Complete negative coverage for every lead-derived route, relation, attachment parent, deal and response projection.
3. Resolve the owner decisions above before encoding expected outcomes in tests.
4. Keep all test execution and browser/runtime acceptance NOT_RUN under the existing restrictions.

No source code changed. No tests, CI, PostgreSQL, migrations, browser, deployment or real-data operation was run.


## 8. P0 source/governance mismatches: assignment handoff and task status — 2026-12-12

Static trace found that two operations explicitly held behind owner decisions in Issues #47 and #48 are already composed into the active Event Core runtime and HTTP surface.

### 8.1 Per-task lead reassignment handoff — Issue #48 / owner-approved Issue #34 invariants

**Source path:**
`Local Admin app.js → BFF explicit CRM route → crm-http assignment handler → first-slice-crm-runtime assignmentRuntime → lead-assignment-repository`.

Evidence:
- UI `app.js` blob `36512927986af9112a7d62f71a73630362921d2d`, around lines 3304–3334: on reassignment it maps every preview task to `newAssigneeId: targetAgentId`. There is no separate per-task recipient selector. Thus all open tasks are automatically routed to the new lead owner.
- BFF `event-core-auth-proxy.mjs` blob `b703583de24cfcb597e0994c64f333fb75816c71` explicitly allows GET/POST `/api/crm/leads/:id/assignment`.
- HTTP `crm-http.mjs` blob `d2983036be63e98eae65f2454ea2733db8db58d9` mounts GET preview and POST assignment, accepts the `taskHandoffs` map and passes it to `assignmentRuntime`.
- Runtime `first-slice-crm-runtime.mjs` blob `6fe89bfd083bc60a65a36158eef16c5981ad1f31` injects `isEligibleTaskRecipient: recipient.active === true && recipient.role === 'agent'` — exactly Option A from Issue #48, which Issue #48 labels recommended but NOT APPROVED.
- Server `server.mjs` blob `b6b4eb3979ea02dfc36f91c4b6ecf7445e054ce8` creates `createFirstSliceCrmRuntime({ pool, authRuntime, ... })` and passes `crmRuntime.handleCrmRequest` to the HTTP server. This is active composition, not an isolated factory.
- Assignment repository `lead-assignment-repository.mjs` blob `94e4455a323ec41448ad283c4e312408a7197abf` validates exact open-task membership and recipient policy transactionally, but the policy itself is supplied by the runtime. Its nearby comment claiming the command is not wired to HTTP routes is stale relative to the current server/HTTP composition.

**Policy mismatch:** Issue #34 explicitly requires the manager to choose each open-task recipient individually; a task recipient may differ from the new lead owner. Current UI forces all recipients to equal `targetAgentId`. Issue #48 explicitly says not to implement or mount the handoff command until eligible-recipient policy is decided; current server mounts it and injects the unapproved active-agent-only recommendation.

**Disposition:** P0 / BLOCKS ACCEPTANCE. Do not treat this route as policy-approved or production-ready. No source fix is made in this audit. Before enabling it, owner must decide recipient eligibility; UI must support an independent recipient choice for every open task; HTTP/repository must preserve exact task map, version and atomicity invariants. Until then keep the handoff capability unavailable in any release candidate.

### 8.2 Task status mutation — Issue #47

Evidence:
- BFF `event-core-auth-proxy.mjs` blob `b703583de24cfcb597e0994c64f333fb75816c71` allows PATCH `/api/crm/tasks/:id/status`.
- HTTP `crm-http.mjs` blob `d2983036be63e98eae65f2454ea2733db8db58d9`, around lines 1789–1820, mounts GET task detail and PATCH status; PATCH rejects `open`, requires mutation verification and named `task.status.complete` or `task.status.cancel`, then calls the repository.
- Runtime `first-slice-crm-runtime.mjs` blob `6fe89bfd083bc60a65a36158eef16c5981ad1f31` injects `statusTransitionPolicy: async () => true`.
- Task repository `task-scope-repository.mjs` blob `e5378364fd7cff677066da76ece7d2cdbaee6bd1` separately hard-codes agent/current-assignee scope and `open → completed|cancelled`; the injected callback therefore does not represent an owner-reviewed transition policy.
- Issue #47 remains OPEN and explicitly says no task-status mutation route should be mounted until transition rules and per-transition permissions are decided.

**Policy mismatch:** a proposed conservative transition graph has been composed as if approved. The named action keys do not close the missing owner decision about reversibility, correction, cancellation terminality or required completion evidence.

**Disposition:** P0 / BLOCKS ACCEPTANCE. Keep task status mutation unavailable until Issue #47 is decided and the runtime receives the exact approved transition policy. No source fix is made in this audit.

### 8.3 Required corrective sequence (not authorized as code change)

1. Owner decides Issue #48 recipient eligibility and Issue #47 transition graph.
2. Implement the per-task recipient picker so each open task can be retained or assigned to a different eligible recipient, independent of lead owner.
3. Remove any policy injection that merely encodes an unapproved recommendation; inject only the recorded owner decision.
4. Ensure prohibited operations are not mounted/exposed while the corresponding decision is open.
5. Add route + repository + PostgreSQL concurrency/rollback tests for the approved behavior; execution remains subject to explicit environment authorization.

**No tests, CI, PostgreSQL, migrations, browser, deployment or real-data operation was run.**


### 8.4 Decision-record reconciliation correction — 2026-12-12

The issue-comment history was fetched after the initial section 8 write. The following owner comments materially refine the status above:

- Issue #47: owner comment at 2026-11-01 12:59 explicitly approves `open → completed` and `open → cancelled`, both terminal for the ordinary command, current assignee only, same-state no-op, no generic reopen/restore, and a separate future correction action. The later 19:42 owner comment says the D-05 policy document records these as OWNER-APPROVED but the issue remains open pending reconciliation/acceptance.
- Issue #48: owner comment at 2026-11-01 12:59 explicitly accepts Option A (active agents only). The later 19:42 owner comment says the issue body and D-05 decision record conflict, the issue remains open, and routes remain disabled pending reconciliation.
- Issue #34 owner-approved invariant remains unambiguous: manager individually selects the recipient of every open task; task recipient may differ from new lead owner.

Therefore, the task transition graph and active-agent-only recipient rule have explicit owner-acceptance comments, but their canonical decision/issue status is not reconciled. The current source's repository transition guard matches the Issue #47 decision comment; the runtime callback returning true does not bypass that hard repository guard. The current runtime/HTTP route mounting still conflicts with the later owner comments' stated route gate. The UI's forced `newAssigneeId = targetAgentId` remains a direct violation of Issue #34 regardless of the recipient-role decision.

This subsection supersedes any wording in sections 7.2 and 8 that says the owner has made no decision at all. Status should be tracked as `OWNER_DECISION_COMMENT_PRESENT / CANONICAL_RECONCILIATION_REQUIRED / ROUTE_ACCEPTANCE_OPEN`, not simply `UNDECIDED`.


## 9. RC-0.3 expanded UI → BFF → Event Core trace: BFF parse blocker and projection gaps — 2026-12-12

**Status:** `P0 BFF SOURCE INTEGRITY BLOCKER / P1 ROUTE-PROJECTION GAPS / NOT FIXED`.

### 9.1 BFF module contains an orphaned route-array fragment and duplicate export

Current source evidence:
- `apps/local-admin/src/server.mjs`, blob `9252f1bf5bbb46d85afc78a3501d3aa5f5e08e13`, imports `./event-core-auth-proxy.mjs` at line 7 unconditionally.
- `apps/local-admin/src/event-core-auth-proxy.mjs`, blob `5df82f401b8616b4cce3bef904ed81eba7a37eeb`, defines `CRM_ROUTES` at line 9 and closes the first `createEventCoreAuthProxy` export at line 262. Lines 263–283 then contain an orphaned array tail beginning `), methods: new Set(['GET']), query: new Set() },`, followed by additional route entries and a closing `];` without an enclosing array declaration. A second `createEventCoreAuthProxy` export begins at line 317.
- The active route resolver at lines 120–127 iterates the first `CRM_ROUTES` declaration.

**Disposition:** P0 / BLOCKS LOCAL ADMIN STARTUP AND RC-0.3. Static source structure is syntactically invalid; no runtime reproduction or parser command was run. Because `server.mjs` imports this module unconditionally, this is not limited to the configured Event Core mode. Restore one valid route array and one export, then run a separately authorized syntax/startup check. Do not mark the BFF operational from source inspection alone.

### 9.2 Finance UI routes are absent from the active BFF allowlist

The Local Admin UI calls:
- `GET /api/crm/finance/unreconciled-movements` (app.js around line 2156);
- `POST /api/crm/finance/commission-basis-evidence/add` and `/revoke` (app.js around lines 3551 and 3568).

Neither route is present in the first, active `CRM_ROUTES` array (BFF blob above, lines 9–101). Both appear only in the orphaned tail at lines 264–265. The active resolver uses only the first array, so even after repairing the syntax, these calls remain rejected by the BFF before reaching Event Core unless the routes are added to the canonical allowlist. Event Core has corresponding handler branches in `crm-http.mjs` blob `d2983036be63e98eae65f2454ea2733db8db58d9`.

**Disposition:** P1 / FINANCE UI PATHS NOT END-TO-END WIRED. Add exact method/path/query entries to the one canonical BFF allowlist and verify BFF/Event Core query parity.

### 9.3 Agent metadata listing returns manager-hidden custom-field definitions

- UI call: `GET /api/crm/metadata/objects`, app.js blob `36512927986af9112a7d62f71a73630362921d2d`, around lines 604–605 and 2040.
- BFF allowlist admits the route.
- Event Core `crm-http.mjs` admits the metadata list for active principals.
- `object-field-metadata-repository.mjs`, blob `7c6289c242536927d812593ee7b988fc28da8de9`, `listObjects` around lines 44–55 aggregates every active field with `to_jsonb(f)` without role filtering. `mapField` at lines 19–23 returns `settings`, `description`, `defaultValue`, `options` and other field metadata.
- The UI filters `agentVisible` client-side after receiving the response. That does not protect the API response.

**Disposition:** P1 / FIELD-METADATA PROJECTION LEAK. This is not evidence that hidden field values are exposed; it is evidence that agents receive definitions/settings for fields intended to be hidden from them. Apply role filtering in the repository response and add a raw-API negative assertion.

### 9.4 Calendar attendee response lacks a named-action check

- UI call: `POST /api/crm/calendar/events/:eventId/response`, app.js blob `36512927986af9112a7d62f71a73630362921d2d`, around line 3171.
- BFF blob `5df82f401b8616b4cce3bef904ed81eba7a37eeb` admits this method/path.
- Event Core `crm-http.mjs` blob `d2983036be63e98eae65f2454ea2733db8db58d9` verifies the mutation request and calls `calendarEventRepository.respond`, but does not call `authorizeAction`.
- `crm-calendar-event-repository.mjs`, blob `134596e275dcf79c604af3c2402943fa56467205`, restricts response to an existing attendee on a scheduled event and writes an audit event.
- `authz.mjs`, blob `80abced9ad2280e415f18d048cd76a3cec11e706`, has no `calendar.event.respond` grant.

**Disposition (superseded by current-source verification 2026-12-12):** the current handler now requires `authorizeAction(principal, 'calendar.event.respond', { resourceType: 'calendar_event', resourceId }) === true` after mutation-request verification and before repository access. The current D-05 reconciliation §10.1 lists this already-existing approved action for agent/manager, and the repository independently locks the event, requires scheduled status, verifies the acting user is an attendee, and writes the response audit event. The historical finding is closed at source level; HTTP positive/negative test execution and actual-runtime acceptance remain NOT_RUN.

### 9.5 Property attachment read is restricted to assigned work — FIELD-02

**Owner policy approved 2026-12-12:** agents may read property attachments only when the property is connected to their current assigned work. General catalogue visibility does not grant attachment visibility. Managers retain agency-wide read access; property attachment writes remain manager-only.

Implementation in `crm-attachment-repository.mjs` now applies the following server-side parent scope for agent reads:
- A canonical booked deal links the property to a lead currently assigned to the acting agent (`key_deals.property_id` + `key_leads.responsible_user_id`).
- An explicitly linked showing links the property to work assigned through the showing's lead owner, responsible agent, or attendee (`key_calendar_event_properties`, `key_calendar_events`, and `key_calendar_event_attendees`). Only scheduled/completed showing events qualify; cancelled events do not.
- A property outside both relationships resolves as not found, avoiding disclosure of its existence. Agent property writes continue to fail closed.

Regression coverage was added for assigned-deal access, assigned-showing access, out-of-scope property list and download denial (including no signed-URL issuance), manager-wide reads, and agent write denial in `crm-attachment-repository.test.mjs`.

**Evidence boundary:** source and test changes are committed; tests are authored but NOT_RUN. No CI, PostgreSQL, migration, browser, deployment or real-data operation was run.

### 9.6 RC-0.3 consequence

The route/caller trace now has one newly confirmed P0 BFF source-integrity blocker, a finance allowlist omission, and API projection/action-scope gaps. These are source findings only. No application code changed; no tests, CI, syntax check, PostgreSQL, migrations, browser, deployment or real-data operation was run.


## 10. RC-0.3 caller trace continuation: buyer-matching mutations and action-policy parity — 2026-12-12

**Status:** `P1 NAMED-ACTION POLICY GAP / RECORD SCOPE PRESENT / OWNER DECISION REQUIRED`.

### 10.1 Buyer requirement save

- UI: `PUT /api/crm/leads/:leadId/buyer-matching`, `app.js` blob `36512927986af9112a7d62f71a73630362921d2d`, around line 3612.
- BFF: active `CRM_ROUTES` admits GET/PUT for this exact path family, blob `5df82f401b8616b4cce3bef904ed81eba7a37eeb`, line 18.
- Event Core: `crm-http.mjs` blob `d2983036be63e98eae65f2454ea2733db8db58d9`, around lines 759–778, verifies mutation integrity and strict method/query, then calls `buyerMatchingRepository.save`; no `authorizeAction` call is made.
- Repository: `buyer-matching-repository.mjs` blob `0df9f6e01b89e136d6aaec6e7d6aa10a57fb16fa`, around lines 80–95 and 150 onward, locks the lead and permits manager or the current responsible agent; the write is transactional and audited.
- Action policy: `authz.mjs` blob `80abced9ad2280e415f18d048cd76a3cec11e706` has no buyer-requirement update action.

**Finding:** no demonstrated cross-lead write from this path; repository lead scope is present. However, the capability is not represented in the named-action policy, unlike the neighboring interaction/calendar/deal commands. Owner must decide whether buyer-requirement editing is an explicit capability and which roles may invoke it. If yes, add a named action and enforce it before repository mutation.

### 10.2 Shortlist mutations

- UI: `POST /api/crm/leads/:leadId/shortlist` and `PATCH /api/crm/leads/:leadId/shortlist/:itemId`, `app.js` around lines 3619 and 3625.
- BFF: active route entries admit these methods, blob `5df82f401b8616b4cce3bef904ed81eba7a37eeb`, lines 20–21.
- Event Core: `crm-http.mjs` around lines 779–808 verifies mutation integrity and strict payload/method, then calls `addProperty` / `updateItem`; no `authorizeAction` call is made.
- Repository: `buyer-matching-repository.mjs` locks the current lead under manager/current-agent scope, requires an active buyer requirement, checks property availability and performs transactional writes/audit.

**Finding:** record-level scope and state invariants exist, but there are no separate named actions for shortlist add/update in `KEY_OS_FIRST_SLICE_ACTION_POLICY`. Treat as the same owner decision family as buyer-requirement editing; do not call it an authorization bypass without a failing scope test.

### 10.3 Metadata custom-field write boundary — correction to avoid overstatement

The earlier section 9 metadata finding concerns `GET /api/crm/metadata/objects` definitions/settings only. It must not be interpreted as evidence that agents can write arbitrary custom fields:
- `object-field-metadata-repository.mjs`, blob `7c6289c242536927d812593ee7b988fc28da8de9`, rejects agent writes for every object except `leads`, checks current lead assignment under row lock, and only accepts active fields visible to the acting role.
- Agent record-value reads/writes are limited to leads; manager writes remain active-object scoped.

The exposed metadata definitions/settings remain a response-projection issue; custom-field value write scope is separately enforced in the repository.

### 10.4 RC-0.3 disposition

Add owner policy reconciliation for buyer-requirement and shortlist actions to the authorization decision queue. Preserve the existing repository lead lock, property-availability check, transaction and audit invariants. No application code changed; no runtime or acceptance tests were run.


## 11. RC-0.3 remaining manager-control surfaces — source trace 2026-12-12

**Disposition:** the following manager-facing control/reporting routes have matching BFF allowlist entries and server-side manager guards in their repositories or read models. This is static source evidence only.

### 11.1 Workflow automation and execution

- UI callsites include `GET/PUT /api/crm/automation/policies`, `GET /api/crm/automation/preview`, `GET/POST /api/crm/automation/workflows`, `PUT /api/crm/automation/workflows/:id`, and `POST /api/crm/automation/run`.
- BFF active route array admits these method/path families.
- Event Core `crm-http.mjs` dispatches each route; `crm-workflow-automation-repository.mjs` and `crm-workflow-engine-repository.mjs` independently require an active manager principal for policy reads/writes, previews, workflow CRUD, processing and workflow notification reads.
- Workflow writes and processing also require mutation-request verification. Repository writes use transactions and audit events where applicable.

### 11.2 KPI, operations and analytics

- KPI agents/plans/performance routes are admitted by BFF. `agent-kpi-repository.mjs` requires an active manager for agent directory, plan creation, plan listing and performance reads; plan creation is transactional and audited.
- Operations overview delegates to `crm-operations-repository.mjs`, which requires an active manager.
- Sales and marketing analytics read models require an active manager. Widget aggregation independently validates an active manager before composing sales and marketing reports.
- Marketing spend GET/POST delegates to `crm-marketing-spend-repository.mjs`, which requires an active manager; writes are mutation-verified.

**Negative-test implications:** include agent-denied coverage for each manager-only surface, including GETs (not just mutations), and manager success coverage. These checks are not claimed as executed.

### 11.3 Metadata presentation configuration

- Page-layout and widget-config GETs are intentionally available to active agent/manager principals; writes are manager-only and mutation-verified.
- Their repositories validate active principal and object/widget allowlists. Layout normalization limits supported widgets and role assignments; widget config is normalized against the registered widget definition.
- This is presentation configuration, not evidence that agents can read underlying records through these endpoints. The separate object-list field-definition projection issue in section 9 remains open.

### 11.4 Current route-wiring status

The active BFF allowlist covers the traced automation, KPI, operations, analytics, marketing-spend and metadata presentation paths. The previously documented finance unreconciled-movements and commission-basis evidence add/revoke UI paths remain absent from the active BFF route array. They occur only in the malformed orphaned tail and remain blocked at the BFF boundary until the P0 file is repaired and the routes are added to the canonical array.

No application code changed. No syntax check, tests, CI, PostgreSQL, migrations, browser, deployment or real-data operation was run.


## 12. P0 BFF source repair — 2026-12-12

**Status:** `SOURCE_REPAIR_COMMITTED / SYNTAX_AND_RUNTIME_VALIDATION_PENDING`.

The malformed orphaned duplicate tail in `apps/local-admin/src/event-core-auth-proxy.mjs` has been removed. The canonical module now contains one `createEventCoreAuthProxy` export and one active `CRM_ROUTES` array. The two missing finance route families have been added to that canonical array:
- `GET /api/crm/finance/unreconciled-movements` with `limit` and `offset` query allowlist;
- `POST /api/crm/finance/commission-basis-evidence/add` and `POST /api/crm/finance/commission-basis-evidence/revoke`.

Application commit: `11da5e73be7fab6d426942e372b481303848a085` (includes the module repair and finance route entries).

**Validation boundary:** source was re-fetched after the commit and the canonical route entries/export count were inspected. No parser/syntax command, unit test, CI, application startup or browser check was run. Therefore this is a source-level repair, not a runtime-confirmed fix. Re-run a syntax check and BFF route tests before treating the blocker as closed.


## 13. P1 metadata field-definition projection repair — 2026-12-12

**Status:** `SOURCE_REPAIR_COMMITTED / TESTS_NOT_EXECUTED`.

`createObjectFieldMetadataRepository.listObjects()` now applies role visibility before constructing the response:
- agents receive only fields whose `settings.agentVisible` is not explicitly `false`;
- managers receive only fields whose `settings.managerVisible` is not explicitly `false`;
- the list endpoint omits the internal `settings` object from every returned field definition.

The manager-only `getObject()` path retains its full field presentation settings for configuration workflows. Custom-field value reads/writes and their assignment/visibility controls were not changed.

Added a focused repository test covering agent/manager visibility and absence of `settings` in the list response. Test source is committed but was not executed.

Application commits:
- `94ba82591ab1db420fba0bf0fb454553133ba849` — repository projection;
- `0585f989579659c139a04d4a044405443a8d2371` — negative tests.

**Validation boundary:** source and test files were committed through GitHub and inspected statically. No test, syntax check, CI, PostgreSQL, migration, browser, deployment or runtime command was run. Treat this as a source-level repair pending test execution and API-level acceptance.


## 14. P1 calendar attendee response named-action enforcement — 2026-12-12

**Status:** `SOURCE_REPAIR_COMMITTED / TESTS_NOT_EXECUTED`.

The `POST /api/crm/calendar/events/:eventId/response` HTTP handler now requires the named action `calendar.event.respond` after mutation-request integrity verification and before calling the repository. The explicit action policy grants this capability to active `agent` and `manager` roles; unknown roles remain denied by default.

The repository's independent invariants remain unchanged: the event must exist and be scheduled, and the acting user must be a registered attendee. The repository continues to perform the response update and audit write transactionally.

Added HTTP-level tests for missing/denied/allowed action authorization and policy tests for agent, manager and admin roles. Test source is committed but was not executed.

Application commits:
- `6bb7637f4bf526476e17beeaed960bef88c45375` — HTTP named-action enforcement;
- `77cc0509cb4fa17eebfe616a50f3b61572da845b` — capability policy;
- `9cd89c3c116adb19d0d7db93a2272c46b2333293` — HTTP negative/positive tests;
- `816013e08c95f43ca3a415119d5b3bae42a1ba30` — policy tests.

**Validation boundary:** static source inspection only. No tests, syntax checks, CI, database, migrations, browser, deployment or runtime commands were executed. API-level acceptance remains pending.


## 15. FIELD-03 approved former booking-agent read-only deal scope — 2026-12-12

**Owner policy approved in project conversation:** after a lead is reassigned, the former agent who completed the booking retains read-only access to that specific deal and its deal-owned history. This does not restore access to the originating lead, contact, interactions, general timeline, or tasks not independently visible under the executor-OR-current-owner rule. The current lead owner and managers retain their existing access. The former booking agent cannot transition lifecycle, create/change/link document items, upload/complete/review/delete attachments, or mutate the deal.

Source implementation:
- deal-scope-repository.mjs: new getDealById returns a deal only to its current lead owner, its immutable booking_agent_id, or a manager. listDealsForLead remains current-owner-only.
- crm-http.mjs and BFF route allowlist: added GET /api/crm/deals/:dealId; no mutation method is exposed.
- deal-lifecycle-repository.mjs: former booking agent is admitted only on read; both normal and idempotent transition paths explicitly require write scope.
- deal-document-register-repository.mjs: list/detail permit booking-agent read; create/transition/link explicitly require current-owner write scope.
- crm-attachment-repository.mjs: deal-parent list/download permit current owner or booking agent; all write paths continue to require current owner/manager policy.

Regression coverage added in deal-scope-repository.test.mjs, crm-http.test.mjs, deal-lifecycle-repository.test.mjs, deal-document-register-repository.test.mjs, and crm-attachment-repository.test.mjs. Tests are authored but NOT_RUN.

**Evidence boundary:** static source inspection only. No tests, syntax check, CI, PostgreSQL, migrations, browser, deployment or real-data operation was run.


## 8.5 UI correction: independent task-recipient selection — 2026-12-12

The lead reassignment UI no longer derives every open task recipient from the new lead owner. It now obtains the manager-visible assignable-agent list (the Event Core `/api/crm/agents` route delegates to `listAssignableAgents`, which is the active-agent-only directory) and requires a separate explicit selection for each task. The current executor is identified in each prompt and preselected when present in the eligible list; the new lead owner is marked separately. The submitted `taskHandoffs` preserves each task ID, expected executor and task version from the preview, while only `newAssigneeId` comes from the manager's per-task choice. Cancelling any prompt aborts the whole reassignment before POST.

- UI source: `apps/local-admin/public/app.js`.
- Static UI contract: `apps/local-admin/tests/lead-list-request-sequence.test.mjs`.
- Source commit: `884365b4096de437fb25b3c38ebd2dfc2b7f7130`.
- Test commits: `93b149e282808715008b1763e0335604a7621e8a`, `bd3138fb610fb2f8ef690facd2659793984e4c4c`.

**Scope boundary:** this repairs the UI's violation of the Issue #34 per-task choice invariant. It does not reconcile the canonical decision records/issues or satisfy the still-open route-acceptance gate identified in section 8.4. No backend transaction contract was changed. The new static test is AUTHORED / NOT_RUN; no browser, unit test, CI, PostgreSQL, migration, deployment or runtime operation was run.


## 8.6 Canonical task policy reconciliation — 2026-12-12

Owner decisions already recorded in Issues #47 and #48 have now been reconciled into the architecture decision register and D-05 policy document, and stale issue-body language has been superseded with explicit addenda. The approved policy is:

- Task status: only current assignee may perform `open → completed` or `open → cancelled`; completed/cancelled are terminal in the ordinary command; same-state is a no-op without version/audit increment; no manager override or generic reopen/restore/cross-transition.
- Handoff recipient: active KEY OS user with authoritative role `agent` at transaction-time revalidation; no manager/admin/operations recipient exception. Recipient may differ from new lead owner.
- Handoff: manager explicitly chooses every open task recipient; no bulk transfer; lead and all task choices commit atomically; unchanged eligible executor is a per-task no-op.

Canonical reconciliation commits:
- Architecture decision register: `a48a93ccc12677e28437d2f604e94516cb5b28da`.
- D-05 policy: `b87431e241df61cb4f783e99d5bbd99e6c0a5f8a`.
- Issue #34/#47/#48 bodies now include superseding decision addenda; all remain open for implementation/acceptance as applicable. Policy selection is closed, route/HTTP/runtime acceptance is not.

**Security boundary:** this documentation reconciliation does not authorize mounting routes or enabling production writes. Active route wiring, trusted session/D-04, complete D-05 runtime composition, actual HTTP tests, exact preview field approval, assignment history/idempotency/audit retention, migration compatibility and disposable PostgreSQL acceptance remain separate release gates. Existing static/UI test authored in section 8.5 remains NOT_RUN.


## 8.7 Active-server composition contradicts route stop condition — 2026-12-12

Static inspection of the current candidate shows:
- `apps/event-core/server/src/server.mjs` creates the employee-auth runtime and first-slice CRM runtime, then passes `handleLoginRequest`, `handleMfaRequest`, `handleLogoutRequest` and `crmRuntime.handleCrmRequest` into `createKeyHttpServer`.
- The same entrypoint calls `server.listen` and logs that employee login + CRM API are mounted.
- `http-server.mjs` forwards `/api/crm/*` to the supplied CRM handler.
- `server.mjs` uses Node `http`, defaults HOST to loopback but accepts environment override; this source review did not establish TLS termination, proxy topology, inbound listener restrictions or actual network reachability.

This source composition conflicts with the release/owner stop condition that protected CRM routes remain unmounted until actual-server acceptance and deployment boundary approval. It is not evidence that a server is currently running or externally reachable. No runtime was started.

Other bounded D-03/D-04 findings:
- Runtime configuration requires explicit allowed origins, Argon2 parameters, shared login rate limits, idle/absolute session lifetimes, MFA encryption/TOTP parameters and challenge limits; no security-sensitive defaults are supplied.
- Employee login service requires username and non-empty password but does not impose a minimum password length at authentication time (expected to be enforced at credential creation/reset through the injected password policy).
- Credential repository requires an explicit password-policy callback and does not choose a minimum length. Owner package approved 12 characters, but the later role-specific 15/12 OWASP refinement is not owner-approved. Do not silently select either value.
- Manager/admin password-only login receives only an MFA challenge/enrollment path; full session is issued after TOTP. Agents may receive password-only session under the owner-approved first-slice policy.
- Session cookie and CSRF verifier source use the approved host-only Secure/HttpOnly/SameSite=Lax cookie and exact HTTPS Origin + session-bound synchronizer token pattern.

**Status:** source composition is a P0 containment/reconciliation blocker. No code change, server start, tests, CI, database, migration, browser, deployment or network probe was performed. Obtain explicit owner authorization before changing active handler mounting.



## 8.8 Owner-authorized active-server containment — 2026-12-12

The owner explicitly authorized removal of protected handler mounting pending actual-server security acceptance. In `apps/event-core/server/src/server.mjs`, the entrypoint no longer initializes `createEmployeeLoginRuntime` or `createFirstSliceCrmRuntime`, and no longer passes login, MFA, logout or CRM handlers to `createKeyHttpServer`. CRM-only attachment scanner/storage setup and its shutdown hook were removed from the active entrypoint. The underlying feature implementations remain in the candidate and are not deleted.

The entrypoint retains ingress and voice composition only. Its startup message now states that CRM and employee-auth routes are intentionally unmounted pending security acceptance.

Source commit: `4a0edeeaf12ab39a28c8a0e553fc5033549e6287`.

**Evidence boundary:** static source inspection only. No test, syntax check, CI, server, database, migration, browser, deployment or network probe was run. The source change does not establish actual runtime absence until approved actual-server HTTP negative acceptance is performed. Release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


## 8.9 Local-admin runtime-disabled state fails closed — 2026-12-12

The local-admin auth bootstrap previously revealed the legacy demo shell when `/api/runtime` reported `authProxyEnabled: false`. Because the active Event Core entrypoint intentionally unmounts employee-auth and CRM handlers pending security acceptance, this fallback could expose an apparently usable demo workspace with unrelated legacy API calls. The disabled branch now keeps the application shell hidden, presents an explicit authorization-disabled state, hides the login form and does not start the demo workspace. The index title/footnote also identify the security-acceptance-pending state.

Commits:
- `61a7d3e39ffc21095e94ef3783b7793e3b05a769` — fail-closed auth bootstrap;
- `f1baeeee9167a91f80df6b2eb88336171f0f0242` — page identity/access copy.

Legacy shell markup and old event wiring remain as inert compatibility scaffolding because `app.js` still binds those DOM IDs at module evaluation. Removing the nodes before separating the legacy initialization would risk a page-load exception. Browser behavior, including the auth-enabled path, is not verified. No tests, syntax check, browser, server, CI, database, migrations or deployment were run. This UI containment does not authorize restoring auth/CRM route mounting; actual-server HTTP acceptance remains open.


## 8.10 Legacy local-admin demo bootstrap disabled by default — 2026-12-12

The legacy event wiring in `apps/local-admin/public/app.js`—including test CRUD form handlers, demo navigation, legacy status mutations, initial view selection and the legacy `/api/runtime` → `loadAll()` bootstrap—is now behind the explicit opt-in `document.documentElement.dataset.legacyDemo === 'enabled'`. The current HTML does not set this attribute. This prevents the hidden demo shell from registering its demo handlers or initiating demo API bootstrap by default. The shared utility layer and authenticated CRM workspace code remain outside the guard; the CRM authentication event listener remains active for a future owner-authorized restoration of protected routes.

Source commit: `85a1b5d6cddf6cec1779ab6f9ab208015cb8ab3b`.

Static source re-fetch confirmed the guarded blocks and CRM listener separation. No tests, syntax check, browser, server, CI, database, migration or deployment were run. This does not delete legacy source, establish browser/runtime behavior or authorize route mounting. Do not enable the legacy demo flag in the candidate.


## 8.11 Legacy demo global state removed — 2026-12-12

Removed the legacy demo global mutable state object and four demo-only formatting/status declarations from `app.js`. Shared escaping, date formatting, toast and request helpers were retained because the CRM workspace uses them; CRM state is held in `crmState`. Dormant legacy demo function declarations remain guarded and the legacy opt-in must not be enabled. This is source cleanup, not runtime verification.

Source commit: `1db5b2bd4c05ab1109a396763c55608a4ca2122d`. No tests, syntax check, browser, server, CI, DB, migration or deployment were run. Protected routes remain unmounted; release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 16. Consolidated authorization inventory correction — current candidate recheck 2026-12-12

This section supersedes stale rows and statements in §§7–8 where later owner decisions or committed source repairs changed the state. It is a source reconciliation, not runtime acceptance.

### 16.1 Current source snapshot

| Source | Current branch blob | Rechecked fact |
|---|---|---|
| `server.mjs` | `fa1c628c6ddf0252d1530e1fcecb08eaad9f623f` | Only ingress + voice handlers are composed; employee-auth and CRM handlers are intentionally unmounted. |
| `authz.mjs` | `9a5d8e415cf4af3db005d2b70868ad46eb7cdbd1` | Explicit grants include manager-only lead assign/reassign, agent+manager calendar attendee response, and agent-only task complete/cancel; absent grants deny. |
| `first-slice-crm-runtime.mjs` | `6fe89bfd083bc60a65a36158eef16c5981ad1f31` | Dormant composition still injects active-agent-only task recipient eligibility and a permissive task status callback; these are not active server routes. |
| `crm-http.mjs` | `00dc89fd4bc8b84c7d0645666e8a6cba4f39495b` | Protected route handlers exist in source; they are not mounted by active `server.mjs`. |
| BFF `event-core-auth-proxy.mjs` | `7f34356ef23bf123764fa50c8633279c6b2acea3` | One canonical allowlist includes the previously missing finance unreconciled-movement and commission-evidence add/revoke paths. |
| `crm-attachment-repository.mjs` | `a6416cce63aa179b3a1bd31d10fd8fc029f14fa7` | Property attachment agent reads are scoped to current assigned deal/showing work; manager reads remain agency-wide; agent property writes denied. |
| `deal-scope-repository.mjs` | `82d31b21655e5ea45f113dc71e46ff122ecab21c` | Current lead owner and immutable booking agent can read the specific deal; former booking agent remains read-only. |
| `real-estate-catalog-repository.mjs` | `c376490ead77a2efac9e43942d55dbd8eaca36f4` | Active agent/manager reads; manager-only writes. Developer phone/email remain in the agent-visible catalogue projection pending FIELD-05 decision. |
| `object-field-metadata-repository.mjs` | `54b908a87b6b4d91ae2cdf9bd0a6f69e7ca21d92` | Object-list field definitions are role-filtered and omit internal settings; manager object-detail retains configuration settings. Agent custom values remain lead-only/current-owner/visible-field scoped. |
| `buyer-matching-repository.mjs` | `0df9f6e01b89e136d6aaec6e7d6aa10a57fb16fa` | Requirement/shortlist writes are transactional and manager/current-lead-owner scoped, but named action policy is not wired at the HTTP layer. |

### 16.2 Resolved or superseded entries

- **FIELD-02 property attachments:** resolved by owner policy and server-side repository scope. Agents can read property attachments only when the property is connected to their current assigned work through an eligible deal or showing. Out-of-scope property reads/downloads fail closed; manager reads remain agency-wide; agent writes remain denied. This supersedes §7 row 123 and §7.2 FIELD-02 wording.
- **FIELD-03 former booking agent:** resolved by owner policy and source implementation. Former booking agent may read only the booked deal and its deal-owned lifecycle/document/attachment history; cannot mutate the deal, lifecycle, document items or attachments. This supersedes §7.2 FIELD-03 and §7 row 119/122 where they implied current-owner-only access.
- **Issue #47 task status graph:** policy decision is closed: current assignee only; `open → completed|cancelled`; terminal states cannot be reopened/cross-transitioned by ordinary command; same-state no-op; no manager override. Repository enforces the graph and shared task version. The route remains unmounted pending D-03/D-04/D-05 acceptance. This supersedes §7.2 Issue #47 “not owner-approved” wording.
- **Issue #48 handoff recipient eligibility:** policy decision is closed: active KEY OS agents only, revalidated inside the transaction; manager explicitly selects each open-task recipient independently of new lead owner; all changes atomic. UI per-task selection is committed. The route remains unmounted pending D-03/D-04/D-05 acceptance. This supersedes §7.2 Issue #48 “undecided” wording.
- **P0 BFF module integrity:** the malformed orphaned duplicate tail was removed; one canonical export/route array remains. Finance unreconciled-movement and commission-evidence routes are now in that active allowlist. Source repair only; no parser/startup/test execution was performed.
- **Metadata definition projection:** agent/manager role visibility is now enforced in the repository response; the list no longer returns the internal settings object. This supersedes the unfiltered-definition leak in §9.3. Test source exists but remains NOT_RUN.
- **Calendar attendee response:** HTTP now requires `calendar.event.respond`; the action is granted to active agents/managers and the repository still independently requires attendee membership and scheduled event state. This supersedes §9.4. Tests remain NOT_RUN.

### 16.3 Still-open authorization/policy gates

1. **FIELD-05 developer contact projection:** catalogue returns developer phone/email to agents. Owner decision on whether these are shared business contacts or manager-only/internal remains open. Do not mask or expose differently without that decision.
2. **Buyer matching action policy:** `PUT buyer-matching`, `POST shortlist`, and `PATCH shortlist item` have manager/current-owner repository checks, but no dedicated named `authorizeAction` capability at the HTTP layer. Owner must decide whether these are explicit capabilities and which roles may invoke them. Preserve repository scope even after adding action checks.
3. **Lead lifecycle / exchange:** Issue #49 remains open. The proposed status/stage graph, pause/close/complete/reopen permissions, completion evidence, working calendar and exchange-claim visibility remain unapproved. No lifecycle mutation should be introduced by inference.
4. **Native field projection:** custom-field visibility is enforced, but the native PII/free-text projection matrix across lead, contact, task, interaction, deal, catalogue and attachment responses still needs explicit classification and negative assertions.
5. **Tenant boundary:** inspected manager analytics/catalogue/metadata paths rely on a single-agency database boundary. If multi-agency shared-database operation is in scope, explicit tenant isolation remains a P0 architecture gate.
6. **Action matrix completeness:** finish mapping every mutation route to named action plus independent repository scope; buyer matching is a confirmed gap. Existing route-family parity sections do not replace this negative authorization matrix.

### 16.4 Active-server and verification boundary

The current active `server.mjs` is confirmed to compose ingress and voice only. The dormant first-slice runtime still contains the assignment/task policy callbacks described above, but this does not expose them through the active entrypoint. Do not restore employee-auth or CRM mounting during this source inventory.

No test, parser, CI, server, database, migration, browser, deployment or network probe was run in this recheck. Existing test source and historical CI records do not establish that the current candidate passes. Release remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

## 17. Native-field projection inventory — current candidate source review (2026-12-12)

**Scope:** source-level response projections only. This section distinguishes fields selected by repositories from fields that exist in storage. It is not a runtime response capture and does not claim that any route is currently mounted.

### 17.1 Role × object × native fields

| Object / response path | Agent projection and scope | Manager projection and scope | Classification / remaining decision |
|---|---|---|---|
| Leads: list/detail | Assigned leads only. Returns lead/contact IDs, received/source/channel/property/interest/status/qualification/next-action fields, responsible user and assignment version; contact name, phone and email are joined into both list and detail. | Agency-wide lead list/detail with the same native fields and contact name/phone/email. | Contact PII is exposed to agents only through leads assigned to them, consistent with the approved contact-access rule; manager agency-wide lead scope is owner-approved. No raw_metadata or attribution payload is selected by this repository. |
| Contacts: detail/search | Detail returns id/name/phone/email/timestamps only when at least one linked lead is assigned to the agent. | Lead-creation search returns id/name/phone/email; HTTP route additionally requires manager role and named lead-create-from-existing-contact action. | Shared identity access remains lead-linked; no unrestricted agent contact directory. |
| Tasks: list/detail | Returns task/contact/lead/interaction/calendar IDs, title, description, assignee, creator, due date, priority, status and timestamps. Repository read predicate is task assignee OR current lead owner. | Generic record-scope manager projection includes the same task fields, agency-wide. The first-slice task repository itself is agent-only. | Task description is free text and is returned without content-level redaction. Whether descriptions may contain client PII, sensitive notes or third-party data needs an owner-approved content/retention rule and negative assertions. |
| Interactions: generic record list/detail | Generic record projection returns IDs, actor, channel, direction, outcome, notes, occurred/created timestamps; scoped to current lead owner. | Same projection with manager agency-wide record scope. | notes is free text and is returned unredacted. Owner decision required for allowed content, visibility/retention and whether manager/agent projections should differ. |
| Deals: dedicated deal scope | Returns deal/lead IDs, booking date, project/property refs and IDs/names/unit/building/section, booking-agent ID/name and created timestamp. Agent can read if current lead owner OR immutable booking agent. Lead deal list remains current-owner scoped. | Same deal data for agency leads. | No commission amount, payment details, customer documents or raw deal metadata appear in this dedicated projection. Verify other deal/finance endpoints separately in their domain gates. |
| Real-estate catalogue | Agent and manager read the same catalogue projection. Developers include name, legal name, website, phone, email, description and status; projects/properties include descriptive/location and property/price fields. | Same read projection; writes are manager-only. | FIELD-05 remains OWNER_DECISION_REQUIRED specifically for developer phone/email: shared business contact or manager-only/internal. Do not mask by assumption. Catalogue descriptions are free text; content rule remains open. |
| Attachments | Agent list projection includes file name/type/size/state/review status/review note/timestamps; parent access is scoped to assigned lead/contact/deal/showing work. | Manager list adds reviewer identity and verification timestamp, with agency-wide parent scope. | Review note and filename are free text. Confirm allowed content and PII handling; storage keys and signed URLs are not in the list projection. |

### 17.2 Other projection findings

- Generic CRM record lists expose configurable native columns plus explicitly requested custom/related fields. Custom fields are filtered by agentVisible / managerVisible; this does not classify native free-text fields.
- Lead list/detail SQL selects contact PII but not raw_metadata; interaction notes, task description, attachment review_note, and catalogue descriptions are selected directly.
- The generic record-list object registry does not expose a raw_metadata column. This is a source fact, not proof that every other response family excludes it.
- The first-slice contact repository intentionally omits attribution/raw metadata and exposes no general contact listing for agents.

### 17.3 Tenant-boundary correction

The prior §16.3 item describing tenant isolation as an unresolved P0 is superseded. Owner decision D-02 in docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md explicitly limits the product to one agency / one legal entity and rejects multi-tenancy and organization-membership partitioning. Therefore multi-tenant SQL predicates are not a release requirement for the approved product scope. The required acceptance remains cross-agent isolation within the single agency (agent A cannot read or mutate agent B's assigned records; manager scope remains agency-wide).

### 17.4 Required owner decisions and acceptance evidence

1. FIELD-05 developer phone/email: explicitly classify as shared business contact or manager-only/internal.
2. Free-text policy: define permitted content, retention, visibility and redaction rules for task descriptions, interaction notes, attachment review notes and catalogue descriptions.
3. Add raw-response negative assertions for prohibited PII/metadata fields across each route family; do not infer coverage from repository SELECT lists alone.
4. Capture exact response schemas for timeline, relations, buyer matching/shortlist, calendar, finance and attachment download routes during the later isolated acceptance phase.

No application source or UI was changed. No tests, parser, CI, server, database, migrations, browser, deployment or network probe was run. Release remains INTERNAL_ONLY / NOT_RELEASE_READY.

## 18. RC-0.3 mutation-to-action authorization matrix — source review (2026-12-12)

**Scope:** static review of `crm-http.mjs` and `authz.mjs`. These handlers belong to the dormant candidate CRM runtime; the active Event Core server still does not mount employee-auth/CRM. Findings below identify missing or present named-action checks in source, not live exploitable routes.

### 18.1 Mutation families with explicit named-action checks

| Mutation family | Named action in HTTP handler | Additional boundary |
|---|---|---|
| Lead create / create from existing contact | `lead.create` / `lead.create_from_existing_contact` | Manager role, request-integrity check, repository transaction |
| Lead detail update | `lead.update.details` | Manager role, request integrity, command repository |
| Lead assignment / reassignment | `lead.assign` / `lead.reassign` in assignment runtime | Manager-controlled assignment contract; task handoffs separately validated |
| Interaction + follow-up task | `interaction.record_and_followup` | Lead resource scope, request integrity, repository |
| Calendar create/update/assign/complete/cancel/attendance/respond | Corresponding `calendar.event.*` action | Event resource scope; attendance correction manager-only |
| Task complete/cancel | `task.status.complete` / `task.status.cancel` | Task resource scope; reopen explicitly denied |
| Deal document register transitions | `deal.document_item.*` actions | Deal resource scope and repository checks |
| Finance reconcile, expense, movement, commission basis/evidence, compensation | Corresponding `finance.*` action | Manager-only action policy plus request integrity |

### 18.2 Mutations with no distinct named-action check in the reviewed handler

The following operations have request-integrity checks and, in some cases, role gates or repository-level ownership checks, but the reviewed HTTP branch does not call `authorizeAction` with an operation-specific capability:

- Buyer matching: `PUT /leads/:id/buyer-matching`; shortlist `POST /leads/:id/shortlist` and `PATCH /leads/:id/shortlist/:itemId`. Repository scope/transaction checks exist, but the HTTP action capability is absent.
- Saved views: create, update, set default and delete. The repository applies owner/scope rules, but no named action is checked in these branches.
- Metadata and schema configuration: page-layout update; field presentation update; field creation; custom record-value update; relation create/delete and relation-record add/remove; widget configuration upsert. Some branches are manager-only, others rely on repository scope, but no operation-specific action capability is checked in the inspected HTTP branches.
- Workflow automation: workflow create/update/delete and automation policy update. Request integrity and repository controls exist; named action checks are absent in the inspected branches.
- KPI plan creation and notification mutation paths also require an explicit action/role reconciliation; request integrity alone is not an authorization decision.

These are **authorization design gaps to resolve**, not a blanket conclusion that every operation is reachable or improperly scoped. The candidate runtime is not mounted. Do not patch by inventing action names or role grants: define owner-approved capabilities, then add HTTP negative tests and repository scope assertions.

### 18.3 Buyer matching decision and lifecycle dependency

Buyer matching and shortlist require separate capabilities for requirement update, shortlist add and shortlist-item update (or an explicitly approved grouped capability). Their exact role matrix must be decided; do not infer that lead-read permission grants matching mutation rights.

Issues #49 and #50 remain open design gates. Issue #49 has not approved the buyer lifecycle status/stage graph, transition actors, completion evidence or close reasons. Issue #50 has not approved exchange preview fields, claimant eligibility, manager exchange view or task behavior on claim. Do not activate lifecycle/exchange mutations or infer permissions from the current proposal.

### 18.4 Acceptance requirements

1. Produce a complete route × HTTP method × named action × role × resource scope matrix, including all mutation paths rather than only the representative families above.
2. Every mutation must have request-integrity protection, an explicit action capability (or a documented owner-approved exception), and independent repository-level record/field/transition scope.
3. Add negative tests for missing action, wrong role, wrong resource owner, stale version, duplicate request and audit/transaction failure.
4. Keep lifecycle/exchange paths unmounted until Issues #49/#50 and dependent identity/assignment decisions are closed.

No application source, permissions, route activation or UI changed. No tests, parser, CI, server, database, migrations, browser, deployment or network probe was run.

### 18.5 Supplemental route-level gaps from extended pass

Extended review of the same candidate handler adds these concrete mutation paths to §18.2:

- `POST /api/crm/leads/:id/deals`: manager role and request integrity are checked, but no named `deal.create` capability is invoked in the HTTP branch.
- `POST /api/crm/analytics/marketing-spend` (marketing spend create branch): request integrity is checked; no named marketing-spend capability is invoked in the inspected branch.
- `POST /api/crm/automation/run`: request integrity is checked before invoking workflow processing; no separate `automation.run` capability is invoked in the branch.
- `POST /api/crm/notifications` (mark-read command): request integrity is checked; no named notification capability is invoked. Decide whether this is an ordinary self-service action with an explicit documented exception or requires its own capability.
- `POST /api/crm/kpi/plans`: request integrity is checked; no named KPI-plan capability is invoked.
- Saved-view create/update/default/delete and the metadata/schema/relation/widget branches listed in §18.2 remain without named action checks.
- Buyer matching/shortlist and deal creation are separate from lead lifecycle Issue #49; do not treat them as lifecycle transitions.

The recontact-task creation and property-feedback branches do invoke named action checks in the inspected source; keep them in the explicit-action family, subject to their repository resource-scope assertions. Deal-document operations also have named action checks, but the inspected code should be included in the eventual full method/action matrix rather than assumed complete from the summary table.

These are source-level findings in a dormant candidate handler. No route is thereby considered live or approved for activation.

### 18.6 Full-surface supplemental mutation inventory — extended source pass

The route-handler pass was extended to attachment, catalogue, record detail, metadata, relation, saved-view, assignment, and finance subroutes. The following candidate mutations also lack a distinct named-action call in the inspected HTTP branch:

| Route family / mutation | Controls visible in handler | Required capability decision |
|---|---|---|
| Attachment upload-intent create, upload complete, review, delete | Request-integrity check; repository methods receive principal and enforce parent/attachment scope | Define separate upload, complete, review and delete capabilities, or document an owner-approved grouped attachment capability. |
| Catalogue developer/project/property create and update | Manager role + request integrity; repository validates entity and fields | Define catalogue create/update capability (or explicit manager-only policy exception). |
| Task/contact detail PATCH | Request integrity + repository record scope | Separate task-details and contact-details capabilities; clarify which role may edit each field. |
| Saved-view create/update/default/delete | Request integrity + repository owner/scope checks | Decide self-service agent/manager capabilities and personal/team default scope. |
| Relation-record add/remove | Request integrity + relation repository checks | Define relation-record mutation capability and endpoint-specific role policy. |
| Relation metadata create/delete | Manager role + request integrity | Define manager-only relation-schema capabilities. |
| Widget config upsert and page-layout upsert | Manager role + request integrity + expected-version repository calls | Define widget/layout configuration capabilities. |
| Custom object field presentation update, custom field create, custom record value update | Manager role for schema paths; agent PATCH is allowed for record values; request integrity + repository visibility/version checks | Define schema-edit and record-value-edit capabilities, including explicit agent-visible field policy. |
| Workflow create/update and automation policy update | Request integrity + workflow repository controls | Define workflow configuration capabilities and role scope. |
| Workflow run/process | Request integrity + repository processing | Define automation execution capability and permitted actor/trigger model. |
| Notification mark-read | Request integrity + principal passed to repository | Decide whether this is an explicit self-service exception or named notification capability. |
| KPI plan create | Request integrity + repository validation | Define KPI-plan capability and manager-only or delegated role policy. |
| Marketing spend create | Request integrity + repository validation | Define marketing-spend capability and role policy. |
| Deal create from lead | Manager role + request integrity + idempotency key + deal command repository | Add explicit deal-create capability or owner-approved manager-only exception. |
| Finance expense payment | Request integrity + current handler checks `finance.movement.record` | Confirm semantic correctness: payment may need a distinct `finance.expense.payment.record` capability rather than movement-record permission. |

The assignment mutation route also performs request-integrity and manager gating and delegates to the assignment command repository; the handler must be included in the final action matrix alongside the assignment runtime's `lead.assign` / `lead.reassign` checks. Do not count the two paths as equivalent until their actual call graph is verified.

### 18.7 Positive and negative controls observed

- Lead create and lead detail update invoke named action authorization.
- Interaction/follow-up, calendar event create/update/assign/transition/attendance/respond, task status complete/cancel and deal document item operations invoke named action authorization.
- Finance reconcile, expense record, movement record, compensation configure/pay/refund, commission basis record and evidence add/revoke invoke named action authorization.
- Recontact-task creation and property-feedback invoke named action authorization.
- The finance expense-payment branch currently reuses `finance.movement.record`; treat this as an action-semantic decision, not as proven least-privilege separation.

### 18.8 Closure rule

Do not mechanically add a capability to every route without considering product semantics. For each row, record: exact method/path, actor role, named capability or approved exception, resource type/id, repository scope invariant, field/transition constraints, audit event, idempotency/version requirement, and negative-test cases. A route is closed only when both the capability policy and repository-level invariants are evidenced. No route activation is authorized by this inventory.

### 18.9 Proposed capability taxonomy for owner review — NOT APPROVED / NO GRANTS

The following names are proposed to make the outstanding routes explicit and testable. This is a naming and decision proposal only. No roles are granted here, and the current `KEY_OS_FIRST_SLICE_ACTION_POLICY` remains unchanged. Missing entries continue to deny if a route is later wired to named-action authorization.

| Proposed action | Candidate route(s) | Role decision still required |
|---|---|---|
| `attachment.upload` | upload-intents create | Manager only vs assigned agent on an accessible lead/deal/showing parent. |
| `attachment.upload.complete` | upload complete | Same actor as upload; confirm whether completion is system-owned rather than user-owned. |
| `attachment.review` | attachment review | Manager only; confirm review queue is a manager workflow. |
| `attachment.delete` | attachment delete | Manager only; define referenced-file and uploader constraints independently. |
| `catalog.item.create`, `catalog.item.update` | developers/projects/properties | Manager only, consistent with current route/repository gate. |
| `task.details.update` | task detail PATCH | Assigned agent, manager, or both; do not infer from task status rights. |
| `contact.details.update` | contact detail PATCH | Manager only vs agent on a currently assigned lead-linked contact; define field allowlist. |
| `saved_view.create`, `saved_view.update`, `saved_view.delete` | saved views | Self-service agent/manager policy; distinguish personal and team views. |
| `saved_view.default.set` | saved-view defaults | Personal default vs team default; team default likely manager-only but requires owner approval. |
| `relation.record.add`, `relation.record.remove` | relation records | Manager-only vs record-scoped agent; verify relation definition and both endpoint records. |
| `metadata.relation.create`, `metadata.relation.delete` | relation schema | Manager only. |
| `metadata.widget.configure`, `metadata.page_layout.configure` | widget config/page layout | Manager only. |
| `metadata.field.configure`, `metadata.field.create` | field presentation/schema | Manager only; schema mutation must remain separate from value mutation. |
| `record.custom_value.update` | custom record values PATCH | Agent only on assigned record and visible/editable field vs manager agency scope. |
| `workflow.create`, `workflow.update`, `workflow.policy.update` | workflow/policy routes | Manager only; confirm workflow authoring is in first release scope. |
| `workflow.run` | automation run | Manager-only manual execution vs a future system actor; no autonomous worker is established. |
| `notification.mark_read` | mark-read | Self-service exception for authenticated recipient, or named action granted to agent/manager. |
| `kpi.plan.create` | KPI plan create | Manager only. |
| `marketing.spend.record` | marketing spend create | Manager only. |
| `deal.create` | lead-to-deal create | Manager only, consistent with current handler gate. |
| `finance.expense.payment.record` | expense payment | Manager only; preferred distinct action over reusing `finance.movement.record`. |

Additional decisions remain open for buyer requirement/shortlist editing: proposed names are `buyer_requirement.update`, `buyer_shortlist.add`, and `buyer_shortlist.update`; candidate roles are current assigned lead agent and manager, subject to owner approval and repository resource checks.

**Approval rule:** only promote an action/role pair into `KEY_OS_FIRST_SLICE_ACTION_POLICY` after the owner confirms the exact actor set and resource semantics. In particular, do not treat an existing manager-only handler check as blanket approval for new action grants.

### 18.10 Owner-decision reconciliation against D-05

The proposed capability taxonomy in §18.9 has been checked against the owner-approved D-05 policy (§9) and the current `authz.mjs` map.

**Already owner-approved / existing named action keys:** lead create/update/assignment/reassignment; interaction + follow-up; task complete/cancel; calendar event operations; deal contract-signed and deal document-item operations; finance read and the listed finance commands. Keep their precise role/resource constraints; do not broaden them.

**Not owner-approved for first-slice protected runtime:** attachment upload/complete/review/delete; catalogue writes; task/contact detail edits; saved-view mutations/defaults; relation record/schema writes; widget/layout/custom-field schema writes; custom record-value edits; workflow create/update/policy/run; notification mark-read; KPI plan creation; marketing spend creation; deal creation; buyer requirement/shortlist writes; separate expense-payment capability. Manager-only repository or HTTP checks do not constitute owner approval for a new D-05 action.

**Separate unresolved blockers:** FIELD-05 developer phone/email projection; Issues #49/#50 buyer lifecycle and exchange claim/preview. Preserve these as unresolved; do not infer an outcome from adjacent permissions.

This reconciliation changes documentation only. No action grants, source behavior, route mounting, tests, CI or runtime state changed.

### 18.11 Call-graph verification: approved action checks versus HTTP-handler checks

A focused call-graph pass corrected two false positives that can arise when looking only for `authorizeAction` inside `crm-http.mjs`:

1. **Deal contract confirmation is protected in the repository callback.** `first-slice-crm-runtime.mjs` injects `authorizeConfirmSigned` into `createDealLifecycleRepository`; it requires manager role and `authRuntime.authorizeAction(principal, 'deal.contract.confirm_signed', { resourceType: 'deal', resourceId: dealId }) === true`. The lifecycle repository invokes this callback for the `contract_signed` transition. This approved action is present in the call graph; do not report it as missing merely because the HTTP branch delegates to the repository.
2. **Finance expense payment uses the existing movement action through two checks.** The HTTP branch checks `finance.movement.record`; the runtime's `authorizeRecordMovement` callback applies the same named action to movement types other than agent payout/refund. The expense-payment command is persisted as `movementType: 'expense_payment'` and forced to outflow. Current policy therefore treats it as a manager-recorded cash movement. A separate `finance.expense.payment.record` key is an optional future least-privilege refinement, not an already-approved requirement; do not add it without an owner decision.
3. **Lead assignment action checks live in the isolated assignment repository proof.** `spikes/lead-assignment/src/repository.mjs` requires an injected fail-closed `authorize` callback and selects `lead.assign` versus `lead.reassign` from the transactionally re-read assignment state; preview requires `lead.reassign`. The CRM HTTP handler itself delegates through injected `assignmentRuntime`, and the current `first-slice-crm-runtime.mjs` does not compose this spike repository/runtime. The active Event Core entrypoint remains ingress + voice only. Therefore the action policy exists in the isolated proof, but canonical CRM route integration/acceptance is still open; do not describe the assignment path as active or release-ready.

This call-graph correction does not change source behavior, grants, or route mounting. The route-wide HTTP and PostgreSQL acceptance requirements remain open.

### 18.12 Named authorization added to lead list/detail reads

The approved D-05 read capabilities were present in `authz.mjs`, but the CRM HTTP list/detail branches previously delegated directly to role-selected repositories without invoking the named authorizer. This left the capability layer incomplete even though repository SQL scopes were independently enforced.

Source change:
- `crm-http.mjs` now requires `lead.read.assigned` for an agent and `lead.read.agency` for a manager on both `GET /api/crm/leads` and `GET /api/crm/leads/:id`.
- Missing authorizer, unknown role, thrown policy and wrong capability fail closed before the lead repository is called.
- The existing SQL repository scope remains mandatory; named action permission does not replace assigned-lead or agency-wide record predicates.
- Added handler test source for missing policy, wrong grant, exact agent grant and no repository call on denial.

Commits:
- `90d8c8fadd3821620c851b6edd7f9dead0be4103` — source enforcement.
- `44646898c4727c1fe4cc528a3a58a176a356375e` — test source.

Tests were authored but NOT RUN. This is a source-level authorization fix only; CRM remains unmounted and release remains INTERNAL_ONLY / NOT_RELEASE_READY.

### 18.13 Named read-action enforcement for contact and task routes

D-05 §2 already defines `contact.read.via_assigned_lead` (agent only, contact reachable through an assigned lead) and `task.read.visible` (agent only, task assignee OR current owner of linked lead). The policy map previously omitted these keys and the corresponding HTTP GET branches relied only on repository predicates.

Implemented:
- Added both already-approved capabilities to `KEY_OS_FIRST_SLICE_ACTION_POLICY`, restricted to `agent`.
- `GET /api/crm/contacts/:id` now requires `contact.read.via_assigned_lead` scoped to the linked lead ID before contact repository access.
- `GET /api/crm/tasks` and `GET /api/crm/tasks/:id` now require `task.read.visible`; detail additionally passes the task resource ID.
- Missing policy, wrong role, denial or policy exception fails closed before repository access. Repository SQL predicates remain mandatory and continue to enforce linked-lead/current-owner and assignee scope.

Commits:
- `1afc37ba96be550b6c946c3f8eea90ebb6abe1c5` — approved policy keys.
- `1b1bd35f5888bcbf130518f9a7d671a1fc79d2b8` — HTTP enforcement.
- `46e1494056be0ebb6a3b5feef3b954bad0cb2f91` — test source.

Tests were authored but NOT RUN. No active-server mounting or runtime acceptance implied.

### 18.14 Finance read routes now enforce the approved `finance.read` capability

D-05 §9 explicitly retains `finance.read` as a manager capability. Finance GET handlers previously checked only `principal.role === 'manager'`, despite the named action being present in the policy map.

Implemented a fail-closed `finance.read` check before finance read-model access for:
- unreconciled movements;
- expenses;
- agent compensation and period summary;
- finance deal list and detail;
- finance overview.

The helper also independently requires manager role; missing, throwing or false action authorization denies before repository access. Finance write routes retain their own distinct action keys and were not changed by this read fix.

Commits:
- `1ab9da27b39d9228288475d5f9556c940b1139aa` — initial finance read enforcement.
- `c5c6f719de38b2dfead6ea8474eadb9d272393f1` — completed remaining finance read routes.
- `b90117719cc44b6db838c4cf872f7d3709fa6a33` — test source for allowed, missing-action and wrong-role cases.

Tests NOT RUN. No server, database, migrations or deployment touched.

### 18.15 Attachment and catalogue read-scope reconciliation — no new D-05 grants

Reviewed the actual HTTP branches, repositories and existing repository tests.

**Attachments**
- `GET /api/crm/attachments?parentType=...` delegates to `crm-attachment-repository.list`; the repository authorizes the referenced parent in SQL before returning rows.
- Agent scope is limited to assigned leads and linked contacts; current lead owner or immutable booking agent for a deal; and properties linked to the agent's current assigned deal or explicitly assigned showing work. Manager scope is agency-wide.
- Agent projection omits internal reviewer/uploader identity and timestamps; manager projection retains review/audit metadata.
- Download re-reads and locks the attachment, repeats parent authorization, requires available state, and writes an audit event before issuing the private URL.
- Review queue is manager-only; review locks the row, repeats parent authorization, enforces pending/available state and writes audit.
- Existing repository tests cover former booking-agent read-only access, reassignment revocation, property deal/showing scope, manager agency-wide access and agent property-write denial.
- D-05 does not approve generic attachment upload/complete/review/delete capabilities. No new action keys or grants were added. Existing repository controls do not constitute owner approval for those mutation families; they remain blocked from release wiring.

**Catalogue**
- Catalogue GET list/page uses active-principal validation and returns only the kind-specific projection. Writes remain manager-only in both HTTP and repository layers.
- Developer projection currently includes phone and email for both agent and manager. FIELD-05 remains an explicit owner decision; do not silently redact or approve these fields. This is a release blocker, not a closed permission item.
- No new named read capability is specified in D-05 for catalogue reads; do not invent one.

Source references inspected: `crm-attachment-repository.mjs`, `real-estate-catalog-repository.mjs`, `crm-http.mjs`, `crm-attachment-repository.test.mjs`. No source behavior changed in this pass. Tests were not run.

### 18.16 RC-0.3 remaining read-route authorization and scope pass

Reviewed the active candidate `crm-http.mjs`, D-05 §2/§10, `authz.mjs`, and the corresponding repository implementations. This is source inspection only; the candidate CRM routes remain unmounted in active Event Core.

**Already named and enforced**
- Lead list/detail: `lead.read.assigned` / `lead.read.agency`; repository SQL retains assigned-agent / agency scope.
- Contact detail: `contact.read.via_assigned_lead`; linked-lead scope remains mandatory.
- Task list/detail: `task.read.visible`; assignee-or-current-lead-owner SQL remains mandatory.
- Finance GET: manager-only `finance.read`; all identified finance read surfaces now fail closed before read-model access.

**Read paths with repository scoping but no D-05-approved read capability**
- Calendar aggregate (`/api/crm/calendar`) combines tasks and events. Agent queries reject arbitrary assignee selection; task rows are assignee/current-lead-owner scoped, and event rows are current lead owner/responsible agent/attendee scoped. Manager can request agency-wide or a selected active agent. Calendar mutation action keys do not approve a general calendar-read capability.
- Lead timeline, deal list for lead, buyer suggestions/matching GET, lead relations, catalogue, attachments and metadata use their respective repository scopes/projections. Do not invent generic read grants for these surfaces.
- Saved views are owner/personal or manager-shared; team defaults are manager-only. This is saved-view metadata visibility, not an authorization substitute for the underlying record query.
- Global search applies assigned-lead/task/contact scoping to CRM records for agents; manager search is agency-wide. Developer/project/property search branches are not agent-filtered. Developer search includes phone/email, so FIELD-05 must explicitly cover search projections as well as catalogue list/detail.
- Notifications are recipient-scoped; manager list includes additional manager operational/KPI-derived notifications. Mark-read remains a separately unapproved mutation family.

**Read surfaces requiring owner policy decision before release**
- Sales analytics, marketing analytics, dashboard widgets and KPI performance are manager-only in repository validation but lack a D-05-approved named read capability. They expose agency-wide agent performance and/or client-derived aggregates. D-05 §10 explicitly leaves broad dashboards with client data undecided. Do not add a grant without owner decision.
- Calendar read has detailed repository scopes but no separately approved named read capability. Do not infer read permission from event mutation grants.
- Global search breadth, especially developer contact fields, requires an explicit FIELD-05 and search-projection decision. Existing SQL scope does not resolve field visibility.

**Negative-test gap**
Current HTTP test fixture grants the four approved CRM read actions and finance tests cover `finance.read`, but there is no route-wide negative matrix proving missing/throwing/wrong grants for calendar, analytics, KPI, global search, notification list, saved views, catalogue and metadata. Author such tests only after owner-approved read-action decisions; retain repository scope tests independently.

No new capabilities or grants added. No source/UI changes. Tests not run.

### 18.17 RC-0.3 buyer matching and lead-to-deal command gate

Targeted source trace completed across `crm-http.mjs`, `buyer-matching-repository.mjs`, `deal-repository.mjs`, `first-slice-crm-runtime.mjs`, `authz.mjs`, HTTP tests and the Local Admin BFF route allowlist.

**Buyer requirement / shortlist**
- BFF allowlist includes GET/PUT buyer-matching, GET suggestions, POST shortlist and PATCH shortlist item.
- HTTP GET routes call the repository directly; PUT/POST/PATCH require `verifyMutationRequest` (request-integrity/CSRF) but do not call `authorizeAction`.
- Repository validates active agent/manager principal, locks the lead row, and limits agent access to the current lead owner; managers have agency-wide lead scope. Writes are transactional and write audit events.
- These controls do not replace D-05 named action authorization. The current approved `KEY_OS_FIRST_SLICE_ACTION_POLICY` contains no buyer requirement/shortlist read or mutation keys. No action names or role grants are approved in this record.
- Consequently buyer matching read and write route policy remains a release gate. Do not mount these routes as live CRM capabilities until owner approves the exact read/write action set and role/resource semantics, then wire and test it.

**Lead-to-deal booking command**
- BFF allowlist includes `POST /api/crm/leads/:leadId/deals`.
- HTTP handler currently gates the command by manager role and mutation request-integrity, then validates the payload. It does not call a named `deal.create` authorizer.
- Runtime-injected repository callback further requires manager actor and booking agent equal to the lead's current responsible agent. Repository locks the lead and active booking-agent rows, validates canonical property/project identity, serializes idempotency keys and checks the audit record on duplicate retry.
- The repository does not explicitly insert the `deal.booked` audit event; migration `011_crm_deals.sql` installs an AFTER INSERT trigger that records actor, deal, lead/contact IDs, booking agent, booking timestamp and idempotency request ID in the same transaction. Source-level audit path is therefore present; actual PostgreSQL trigger/rollback acceptance remains unrun. Do not infer the callback to be an owner-approved named capability.
- The command represents a manager recording a booking already confirmed externally; it must not reserve inventory or mutate developer availability.
- No `deal.create` key exists in the current approved D-05 policy. Owner action decision and named-action wiring remain required before release.

**HTTP reachability boundary**
The candidate BFF has explicit route patterns for these paths, but the active Event Core server still composes ingress + voice only; employee-auth/CRM handlers remain deliberately unmounted. BFF allowlisting is transport routing, not authorization or proof of a live feature.

No source or UI changes. No tests run. These remain static findings and release gates.


### 18.18 RC-0.3 calendar response, saved-view and notification mutation reconciliation

Current-source re-fetch of `crm-http.mjs`, `crm-calendar-event-repository.mjs`, `crm-saved-view-repository.mjs`, `crm-notification-repository.mjs` and D-05 §10 confirms:

- Calendar attendee response `POST /api/crm/calendar/events/:eventId/response` is protected by mutation-request verification and the already-approved `calendar.event.respond` action, resource-bound to the event. Repository independently requires a scheduled event and attendee membership under row lock, then writes an audit event. The old §9.4 missing-action finding is superseded; tests remain NOT_RUN.
- Saved-view POST/PATCH/PUT-default/DELETE routes verify mutation-request integrity, and repository enforces personal owner/shared manager/team-default manager rules. D-05 §10.2 explicitly lists saved-view create/update/default/delete as NOT APPROVED. No named action is present or may be inferred from role/ownership/CSRF. Keep these writes out of protected runtime composition until owner approves exact action names, actors and resource scopes.
- Notification mark-read POST verifies mutation-request integrity and recipient-scoped repository mutation, but D-05 §10.2 explicitly lists notification mark-read as NOT APPROVED. No action key is approved. Keep the write unavailable in protected runtime until owner decision and named-action enforcement.
- These are distinct from notification-list reads and saved-view metadata reads; their existing repository scopes do not authorize mutation.

No source or UI behavior changed; no new capability was invented. No tests, parser, CI, server, database, migrations, browser, deployment or real-data operation was run. Candidate CRM remains unmounted.

### 18.19 RC-0.3 approved action-map call-graph reconciliation

A static literal comparison of the current 36-key `authz.mjs` action map with `crm-http.mjs` found only two approved keys without a literal direct HTTP call; both have previously verified delegated enforcement paths:

- `lead.reassign`: injected `assignmentRuntime` calls `createLeadAssignmentRepository`; the repository selects `lead.assign` versus `lead.reassign` from locked current assignment state and invokes its mandatory injected authorization callback inside the transaction. `first-slice-crm-runtime.mjs` composes this runtime and injects it into the CRM handler. This is not a missing direct-handler check.
- `deal.contract.confirm_signed`: `first-slice-crm-runtime.mjs` injects `authorizeConfirmSigned` into `createDealLifecycleRepository`; the repository independently requires manager role and a successful callback for the exact deal ID before the signed transition.

The other approved action keys occur in the HTTP source and their individual route checks are tracked in the preceding sections. This string comparison is a navigation aid, not a proof of execution or a substitute for route-specific review. No new capability or grant was added. Source and tests remain unexecuted; actual runtime composition/acceptance remains NOT_RUN.

### 18.20 RC-0.3 FIELD-05 end-to-end UI/API projection trace

Re-fetched current candidate UI, HTTP handler, catalogue repository, global-search repository and D-05 §10.3. The UI/API path confirms FIELD-05 is a real data-exposure decision, not merely a display-label question:

- Catalogue UI `renderRealEstateCatalogPanel()` loads `/api/crm/catalog/developers` for both active roles. Selecting a developer renders every returned property except `id`, `created_by`, `created_at`, `updated_at`; therefore `phone` and `email` from the developer projection are displayed to agents. Manager-only guards apply to create/edit forms, not read projection.
- `real-estate-catalog-repository.mjs` developer `SPECS.select` explicitly includes `phone,email`; repository `validate()` admits both active agents and managers. The HTTP GET list/detail paths call this repository without a role-specific field projection.
- Global search UI renders each result's `title` and `subtitle`. Developer search SQL does not place phone/email in the returned subtitle, but it searches `d.phone,d.email` and returns a matching developer row to an agent. This creates a match/no-match discovery side channel even though the contact values are not rendered in the result row. Opening the result navigates to the catalogue developer detail, where phone/email are rendered from the full response.
- Project and property search are not currently agent-filtered by assignment; FIELD-05 specifically covers developer contact fields, while the broader global-search/catalogue visibility policy remains separately scoped in §18.16.

**No implementation change is authorized yet.** D-05 §10.3 explicitly leaves FIELD-05 unresolved. Do not mask fields, narrow search, or change catalogue visibility by assumption. Owner must decide whether agents may: (a) see developer phone and email in catalogue detail; (b) search by those fields; and (c) reach those fields through global-search navigation. The conservative deny/mask alternative is also an owner decision because it changes the approved data contract and UI behavior. After decision, implement a role-specific server projection (not a UI-only hide), align search predicates/result visibility, and add positive/negative HTTP and repository assertions. Preserve manager access and the existing catalogue UI structure.

No source or UI changes. No tests run; candidate CRM remains unmounted.

### 18.21 RC-0.3 buyer-matching and deal-booking action boundary recheck

Re-fetched current `crm-http.mjs`, `first-slice-crm-runtime.mjs`, `buyer-matching-repository.mjs`, and Issues #49/#50.

- Buyer matching runtime is composed and injected into the candidate CRM HTTP handler. This does not mean the active Event Core mounts it; active-server CRM remains intentionally disabled pending acceptance.
- HTTP buyer-matching suggestions GET and requirement GET call repository reads without a D-05 named action check. Requirement PUT, shortlist POST and shortlist PATCH verify mutation-request integrity but do not require a named action. Repository transactions lock requirement/shortlist rows and write audit, but repository scoping/audit/request integrity do not replace D-05 named authorization.
- D-05 §10.2 explicitly leaves buyer requirement/shortlist mutations unapproved. No buyer-matching read/write capability or actor/resource contract is approved. Do not invent capability names or mount these routes.
- Lead-to-deal POST is manager-role gated and mutation-integrity protected, then delegates to the deal command repository. No `deal.create` named action is approved. The runtime repository separately enforces current lead-owner booking agent and transactional/idempotent booking invariants; those checks do not substitute for an approved HTTP action.
- Issue #49 and #50 remain OPEN and their bodies still mark lifecycle graph, transition actors, completion evidence, working calendar, exchange preview, claimant eligibility, manager exchange preview and task-on-claim behavior as decisions/design only. No newer owner decision is present in the issue payloads.

**Disposition:** no source change. Keep buyer matching and deal-create routes out of the protected runtime until owner approves action keys, roles, scopes and read projections, then add HTTP negative tests proving denial before repository access. Do not treat successful repository isolation as permission to expose the route.

No tests run; no active server, DB, migration, browser, deployment or real-data operation. CRM remains unmounted.

### 18.22 RC-0.3 calendar event creation retry/idempotency proof

The exact UI → BFF → HTTP → repository path was re-fetched.

- Calendar create UI (app.js, create-form submit handler) generates requestId: crypto.randomUUID() immediately in each submit call. Unlike several other commands, the value is not retained in form/state for an ambiguous-response retry; a second submit generates a different request ID.
- BFF admits POST /api/crm/calendar/events and forwards the body. Event Core validates that requestId is a non-empty string and passes it to the repository.
- crm-calendar-event-repository.mjs uses that value only in the key_audit_events.request_id column. It does not claim/insert an actor-scoped idempotency record, check a prior result, or return the original event on replay.
- The create transaction inserts the event, attendees, property links, audit event and meeting reminders. The transaction is atomic for one attempt, but retry after an ambiguous response can create a second event and duplicate reminders.

**Disposition:** confirmed P1 reliability gap, not an authorization bypass. The approved calendar.event.create named action remains enforced. Before runtime acceptance, implement actor-scoped idempotency with canonical payload fingerprint and replay of the original event result; changed-payload reuse must conflict. Persist the same client key across retries until a definitive response, then rotate it for a new intentional event. The idempotency claim, event, attendees/properties, audit and reminder enqueue must commit atomically. Add concurrent same-key, retry-after-commit, changed-payload conflict, rollback-on-audit/reminder-failure and different-actor isolation tests. No source change is made in this trace because the persistent command record/schema contract must be designed with the migration chain rather than adding an in-memory or audit-only approximation.

No tests run; no server, DB, migration, browser, deployment or real-data operation. CRM remains unmounted.

### 18.23 Attachment mutation route/action reconciliation

Re-fetched current attachment HTTP handler and repository.

- POST /api/crm/attachments/upload-intents: mutation-integrity check, payload validation, then createUploadIntent; no D-05 named action check. Repository write-scope allows an agent to create intents for eligible lead/contact/deal parents under its current record scope; property-parent writes are manager-only.
- POST /api/crm/attachments/:id/complete: mutation-integrity check, then completeUpload; no named action check. Repository repeats parent write-scope and uploader/state/scanning constraints.
- POST /api/crm/attachments/:id/review: mutation-integrity check, then review; repository enforces manager role and pending/available state, but no named action check.
- DELETE /api/crm/attachments/:id: mutation-integrity check, then delete; repository repeats parent write-scope and prevents deletion when referenced as signed-contract or commission-basis evidence; no named action check.
- GET list/download and manager review queue remain scoped as documented previously.

D-05 currently approves no generic attachment upload-intent, completion, review or delete action keys. Repository role/parent/state checks and mutation integrity do not constitute an approved named action grant. Therefore these candidate write routes must remain unavailable until the owner approves exact action names, actors and resource semantics, or be removed from the mounted route surface. Do not invent capability names or treat manager-only repository guards as equivalent to D-05 approval. Add HTTP negative tests proving denial before repository calls once the owner-approved contract is supplied.

This is a candidate-source authorization-contract blocker; no active server behavior was changed. No tests run; no server, DB, migration, browser, deployment or real-data operation.

### 18.24 Correction: attachment mutations are BFF-allowlisted

The BFF route table in event-core-auth-proxy.mjs explicitly admits:
- POST /api/crm/attachments/upload-intents
- POST /api/crm/attachments/:id/complete
- POST /api/crm/attachments/:id/review
- DELETE /api/crm/attachments/:id

Therefore these operations are not individually excluded at the BFF boundary. The current safety property is only that the entire CRM/auth-proxy protected surface remains disabled in the active Event Core/server configuration pending acceptance. Do not describe the attachment routes as individually unmounted. Before enabling the protected CRM surface, either remove these exact method patterns from the BFF allowlist or add owner-approved named-action enforcement in Event Core and negative tests. The same restriction applies to any route whose policy remains unresolved.

### 18.25 BFF allowlist exposure reconciliation — unresolved mutation families

Re-fetched the full current CRM_ROUTES allowlist in event-core-auth-proxy.mjs and cross-checked matching Event Core branches. The following candidate mutations are explicitly admitted by the BFF, but their D-05 named-action contract is absent or still unresolved in the current inventory:

- POST /api/crm/notifications (recipient mark-read): request-integrity + recipient-key repository scope only; D-05 §10.2 does not approve the mutation.
- POST/PATCH/PUT/DELETE /api/crm/saved-views (method-specific): request-integrity + repository ownership/manager rules; D-05 §10.2 does not approve saved-view mutations.
- PUT /api/crm/leads/:id/buyer-matching, POST /api/crm/leads/:id/shortlist, PATCH /api/crm/leads/:id/shortlist/:itemId: request-integrity + repository scope/transaction; no approved buyer-matching action keys.
- POST /api/crm/leads/:id/deals: manager + request-integrity checks and repository booking consistency/idempotency; no approved deal.create action.
- Attachment upload-intent POST, complete POST, review POST and DELETE: request-integrity + repository parent/role/state guards; no approved generic attachment mutation actions (see §18.23–18.24).
- Automation workflow POST/PUT, automation run POST and automation policy PUT: request-integrity + repository role/record behavior; no matching D-05 action approval was identified in the current action map.
- KPI plan POST and marketing spend POST: request-integrity + repository behavior; no corresponding owner-approved named-action contract was identified in the current D-05 map.

The BFF also admits document-register writes and finance mutations. These are not classified as gaps here where the Event Core branch already applies a named action; each must remain separately verified against its exact approved action and resource scope. Deal document-item handlers currently select action keys deal.document_item.read/create/attachment.link/transition; confirm those keys and actor/resource semantics against the authoritative D-05 map before enabling. Do not infer approval from the existence of an action literal.

**Release control:** while the whole CRM/auth-proxy surface is disabled, these are candidate exposure risks, not currently reachable production endpoints. Before enabling the proxy, remove unapproved methods from the allowlist or add exact owner-approved D-05 actions and denial-before-repository tests. No source changes and no tests/runtime operations.

### 18.26 Correction: document-register and finance write actions are approved and enforced

Cross-checked the current D-05 source (387f67984788cbb128aee1906e1e763f0fd3faa2), authz.mjs (5a2d4169a6c97d1a164fbfcc1ca1ebcca83c7555) and crm-http.mjs (c5741b31dabedcffa7544f43c8fe8885432b32e1).

- Deal document register routes select deal.document_item.read/create/attachment.link/transition and call authorizeAction with {resourceType:'deal',resourceId:dealId} before repository access. D-05 §9 explicitly approves these keys for agent/manager, with agent current-deal scope and former booking agent read-only; manager scope remains repository-defined. These routes are not an unresolved named-action gap.
- Finance write routes enforce exact D-05 keys before repository access: finance.movement.reconcile, finance.expense.record, finance.movement.record, finance.agent_compensation.configure/pay/refund, finance.commission_basis.record, finance.commission_basis.evidence.add/revoke. D-05 §9 explicitly approves these keys for manager. The expense payment path continues to use finance.movement.record as previously documented; no separate unapproved payment key is implied.

This supersedes the provisional “confirm exact keys” wording in §18.25. The unresolved BFF mutation families listed there remain unresolved; document-register and these finance writes are excluded from that unresolved set. Static source reconciliation only; no tests run and no runtime operations.

### 18.27 Catalogue write allowlist closure

D-05 §10.2 explicitly leaves catalogue create/update unapproved. The BFF previously admitted POST /api/crm/catalog/{developers|projects|properties} and PATCH /api/crm/catalog/{developers|projects|properties}/{id}; Event Core relied on manager-role plus mutation-integrity checks, with no named action.

Closed at the BFF boundary:
- Removed POST from the catalogue collection allowlist; GET remains.
- Removed the catalogue item PATCH allowlist pattern.
- Added proxy tests asserting both write methods return 404 without forwarding upstream.

This is least-privilege containment, not a substitute for future owner-approved action gates. Candidate Event Core handler source remains unchanged; do not expose these writes through another ingress until D-05 approval and named-action enforcement are implemented. Test source authored but NOT RUN. Active CRM remains globally disabled.

### 18.28 RC-0.3 BFF containment of unresolved mutation families

Applied least-privilege route-table containment for the previously inventoried D-05-unapproved writes:
- buyer-matching PUT, shortlist POST/PATCH and lead-to-deal booking POST removed; buyer-matching and suggestion GET remain;
- saved-view POST/PATCH/PUT/DELETE removed; GET remains;
- attachment upload-intent, completion, review and delete removed; attachment list/download and manager review-queue GET remain;
- automation policy PUT, workflow POST/PUT and run POST removed; automation GET surfaces remain;
- notification mark-read POST removed; notification list GET remains;
- KPI plan POST and marketing spend POST removed; their GET reports remain.

Deal document-register create/transition/attachment-link routes and separately approved finance write routes remain unchanged. The earlier catalogue write containment remains in force. This does not resolve product policy; it prevents candidate proxy forwarding until owner-approved D-05 actions and Event Core checks exist.

Added/updated proxy negative tests for blocked methods and retained GET/read paths. Source/test commits are recorded in Release Control §47.25. Tests authored but NOT RUN; no CI/server/DB/migration/browser/deployment/real-data operations. CRM remains globally disabled.

## 18.28 RC-0.3 metadata and generic record mutation containment — 2026-12-12

D-05 §10.2 explicitly leaves relation schema/record mutations, widget/page-layout/custom-field configuration and custom record-value updates unapproved. The BFF previously admitted these writes, plus a generic record-details PATCH route. The allowlist now blocks relation create/delete/link/unlink, custom-field create/update, custom record-value PATCH, page-layout PUT, widget-config PUT and generic record-details PATCH. Relation-record GET remains available; approved lead-specific update routes are not changed.

Proxy negative tests cover each blocked method and assert that only the retained relation read reaches the upstream. Tests are authored but NOT RUN. No Event Core source, UI, database, migration, server or deployment change.

## 18.29 RC-0.3 lead assignment and interaction route containment — 2026-12-12

D-05 §3/§4 and §10.1 distinguish approved capability policy from implemented HTTP route availability. The manager assignment/reassignment repository command is owner-approved, but the current candidate HTTP route is explicitly recorded as blocked pending route implementation/acceptance. The BFF now retains only the assignment read route and rejects assignment POST with 405. The interaction record-and-follow-up action is owner-approved for an assigned agent, but D-05 records its HTTP route as absent; the BFF interaction POST route is therefore removed and returns 404. Manager lead creation/detail updates and approved calendar operations are untouched.

Proxy assertions cover retained assignment read and blocked assignment/interaction writes. Tests are authored but NOT RUN; no route activation, UI, server, database, migration or deployment change.

### 18.29 correction — assignment subroute is wholly unavailable

Final BFF re-fetch confirms the nested `/api/crm/leads/:id/assignment` route is absent, not read-enabled. Both GET and POST are denied before upstream forwarding (the POST may be rejected by the enclosing route-method guard as 405). Interaction POST is also absent. The positive test is therefore the general lead read; no assignment subroute is claimed available.

## 18.30 RC-0.3 calendar route and retry-safety reconciliation — 2026-12-12

Calendar mutation route audit against D-05 and current Event Core source:
- `POST /api/crm/calendar/events`: requires mutation integrity and `calendar.event.create`; repository validates lead/attendee/property scope and commits event, attendees, property links, audit and meeting reminders in one transaction.
- `PATCH /api/crm/calendar/events/:id`: requires `calendar.event.update`; assignment changes additionally require `calendar.event.assign`; terminal transitions additionally require `calendar.event.complete` or `.cancel`; repository enforces resource scope, version and state constraints.
- Attendance POST requires `calendar.event.attendance.record`; manager correction additionally requires `calendar.event.attendance.correct`.
- Response POST requires `calendar.event.respond` and attendee membership in repository.
- Recontact-task POST requires agent role and `calendar.event.recontact_task.create`; payload carries an idempotency key.
- Property feedback POST requires `interaction.record_and_followup`; repository operation carries an idempotency key. Feedback GET is read-only.

P1 retry-safety gap remains in calendar event create: the repository validates `requestId` but uses it only as `key_audit_events.request_id`; no actor-scoped idempotency ledger, payload fingerprint, replay result or uniqueness guard exists. UI currently creates `crypto.randomUUID()` inline on each submission, so an ambiguous-response retry generates a new key. Calendar update also stores requestId only in audit; optimistic `expectedVersion` prevents stale overwrites but does not replay a successful response. Do not treat either requestId as idempotency.

Required follow-up before calendar create/update is accepted for pilot: actor-scoped idempotency key + canonical payload hash + stored original result; same-key/same-payload replay; same-key/changed-payload conflict; atomic commit with event, attendees, property links, audit and reminder enqueue; stable UI key across ambiguous retries; concurrency, replay, actor-isolation and rollback tests. This requires a designed forward migration and DB acceptance, which are deferred to the planned acceptance stage. No runtime or UI change in this audit.

### 18.30 correction — restored the implemented interaction route

Final BFF re-fetch verifies `POST /api/crm/leads/:id/interactions` is present with POST-only method matching. Its Event Core handler enforces request integrity, `interaction.record_and_followup`, assigned-lead scope and the repository command. The BFF test asserts successful forwarding and no extra calls from blocked routes. Assignment remains absent.

### 18.31 RC-0.3 calendar create/update/attendance HTTP negative coverage — 2026-12-12

Added focused HTTP test source coverage for three calendar mutation paths:
- Create: missing authorizer and denied `calendar.event.create` both fail before repository invocation; exact approved action permits the command.
- Update: `calendar.event.update` alone is insufficient when responsible-agent assignment is changed; `calendar.event.assign` is also required. Completing an event additionally requires `calendar.event.complete`. Tests assert denial before repository access and successful exact-action path.
- Manager attendance correction: both `calendar.event.attendance.record` and `calendar.event.attendance.correct` are required; neither action substitutes for the other. Tests assert denial before repository access and successful exact-action path.

Test source commit: `da240e378d39e48f39cbc74e94d71c7d42fa646f` (create/update) and `9ca13fb55717d03aa0e63dfb2e35f460d9ce71df` (attendance). Final test file SHA: `9abed60f90e4c3335ce5b4c4be22b9319fc62c3d`.

Tests are AUTHORED_NOT_RUN. This does not close actual-server acceptance or calendar retry/idempotency. No source handler, UI, database, migration, server, CI, browser or deployment change.

### 18.32 RC-0.3 UI → BFF → Event Core task/calendar/interaction wiring audit — 2026-12-12

Current candidate UI (apps/local-admin/public/app.js), BFF (src/event-core-auth-proxy.mjs), Event Core (server/src/crm-http.mjs) and existing test sources were reconciled.

- Task list/detail: UI requests GET /api/crm/tasks and GET /api/crm/tasks/:id; BFF admits both; Event Core requires task.read.visible and then repository task visibility. UI completion/cancellation controls send PATCH /api/crm/tasks/:id/status; BFF admits only PATCH on the status route; Event Core rejects reopen to open, requires request-integrity verification and exact task.status.complete or task.status.cancel scoped to the task before repository mutation. UI exposes these controls only in the agent task workspace.
- Lead interaction: UI submits POST /api/crm/leads/:id/interactions; the POST-only BFF entry matches the Event Core handler. Event Core checks request integrity, interaction.record_and_followup scoped to the lead, validates the command and delegates to the transaction-owning repository. The UI retains the interaction idempotency key on the form for retry.
- Calendar: UI aggregate read uses GET /api/crm/calendar; create uses POST /api/crm/calendar/events; update/complete uses PATCH /api/crm/calendar/events/:id; attendance, response and recontact use their matching POST subroutes; property feedback uses the matching GET and POST routes. Each mutation has an exact BFF allowlist entry and a corresponding Event Core handler/action gate; repository scope, attendee, state and transaction checks remain independent.
- Calendar aggregate read has repository/principal scoping but no separate named calendar-read capability in the reviewed D-05 map. Do not invent one. It remains behind the globally disabled protected CRM surface pending the existing acceptance gates.
- No UI→BFF or BFF→HTTP path mismatch was found in these three route families. This is static wiring evidence, not proof of live runtime reachability.

Existing HTTP test source covers task status missing/rejected integrity and missing/denied named action, no-write behavior, reopen rejection and allowed scoped completion. Existing proxy test source covers task-status forwarding and malformed-ID rejection, interaction forwarding, and calendar recontact/property-feedback routes. Calendar create/update/attendance action negative coverage is recorded in §18.31. All test sources remain AUTHORED_NOT_RUN.

No UI, Event Core handler, BFF route, permission map, database, migration or runtime configuration was changed by this audit. CRM remains globally disabled; no tests, CI, server, database, migration, browser, deployment or real-data operation was run.

### 18.33 RC-0.3 BFF allowlist syntax repair — 2026-12-12

The source-level route audit found an orphaned, incomplete RegExp declaration in CRM_ROUTES for a metadata-relation records path. It had no matching Event Core/UI operation and left an unterminated string/constructor, making the BFF module syntactically invalid. Removed only that malformed fragment; the approved GET /api/crm/metadata/relations entry and existing record-relations GET entry remain unchanged.

Added a proxy regression assertion that the approved metadata relation catalogue GET still forwards. Source commit: daccb50acb7499b227b28f2d0c480aa1567c47ab. Test-source commit: c0f2d3cb9590d0e9e031c92f67f67c391dea5fda. Current BFF source SHA: 3fe82c47424435692bd5fdc2fdf7163e8a2329a5; test SHA: 24cade07250e8b7b6493245977122747920a804c.

Tests are AUTHORED_NOT_RUN; no syntax-check command or runtime was executed. This is a narrow static source correction, not proof of BFF startup or CRM reachability. No UI, Event Core handler, permission, database, migration, CI, server, browser, deployment or real-data operation changed.

### 18.34 RC-0.3 full BFF module recovery and UI write-gate inventory — 2026-12-12

Correction to §18.33: the defect was not a single orphan line. The BFF file had grown into a concatenation of repeated/truncated module fragments (11k+ lines, repeated exported proxy declarations and several incomplete route expressions). The one-line removal in §18.33 was therefore only a partial repair and did not restore a usable module.

Recovered the last coherent source baseline (commit fb8061b1374ddca644f768456ebce6aa8eb7d9c4) and rebuilt one complete 249-line module with one CRM_ROUTES array and one createEventCoreAuthProxy export. Reapplied the currently approved route boundary:
- Preserve task list/detail and task status PATCH; lead interaction POST; calendar create/update/attendance/response/recontact/property-feedback; approved deal document-register/lifecycle and finance operations.
- Preserve read-only lead timeline, buyer-matching read, saved-view read, catalogue read, custom-record values read, page-layout/widget-config reads, relation reads, attachment reads, automation reads, notification reads and reporting reads.
- Remove lead assignment, buyer-matching writes/shortlists, lead-to-deal booking, unapproved generic record/metadata writes, attachment upload/complete/review/delete, saved-view mutations, automation policy/workflow/run writes, notification mark-read, KPI plan writes and marketing spend writes. Approved finance and deal-document writes remain.
- Preserve interaction POST; assignment remains absent.

Source recovery commit: fae68232433dc5ec57a26346d6f601ce6e79adf7. Current BFF SHA: 85db45d0991d0ec46b70d62d3af606958597826e (249 lines; one route array; one proxy export; no incomplete RegExp declaration).

The proxy test source was corrected to reflect the actual resolver contract: a known path with a disallowed method returns 405; a path with no allowlist entry returns 404. Added positive forwarding assertions for lead timeline, custom-record values, page-layout, widget-config and relation-record GETs. Test commit: ece5993b3493d227f24c0f7288a52072fd81882e. Current test SHA: f477847521fddb5d893fab3a9a138e8e6ce5fd8e.

Additional UI finding: app.js still renders controls for owner-unapproved writes (assignment, buyer shortlist/requirements, booking, saved-view changes, catalogue edits, metadata/custom-field changes, attachment upload/review, automation writes/run, notification mark-read, KPI-plan and marketing-spend writes). BFF now blocks these at the boundary, but the controls remain visible in the preserved UI and would return 404/405 after CRM activation. Before enabling CRM, gate these controls in-place with clear unavailable states or obtain the exact owner-approved policy and HTTP enforcement. Do not delete screens or redesign them.

Tests and syntax checking are NOT RUN. Static structure and route text were re-fetched only. No UI, Event Core, database, migration, CI, server, browser, deployment or real-data operation was performed. CRM remains globally disabled.

### 18.35 RC-0.3 in-place UI gates for unapproved CRM writes — 2026-12-12

Implemented in `apps/local-admin/public/app.js` without removing screens, changing layout, deleting components, or removing backend handlers:
- Central `CRM_UNAPPROVED_WRITE_GATES` maps blocked controls to explicit Russian explanations.
- After each `renderCrmWorkspace()`, matching forms and controls are disabled and receive an adjacent status hint. This applies to assignment/reassignment; all saved-view create/update/duplicate/delete/default actions in lead and object workspaces; Buyer Matching requirement and shortlist writes; lead-to-deal booking; catalogue create/update; attachment upload/completion and review decisions; automation create/update/toggle/run; notification mark-read; KPI plan and marketing spend writes; page-layout and widget-config saves; metadata field presentation/creation; custom field values; and generic record-detail writes.
- Capturing `submit` and `click` guards prevent delegated handlers from executing even if a blocked event is dispatched programmatically or a control is re-enabled by unrelated UI state.
- Read-only controls remain available. Approved lead interaction, calendar event create/update/attendance/response, task status, deal lifecycle/document-register and finance flows are not included in the gate list.
- Original screens, forms, handlers and styles remain in place. The change is additive: disabled controls plus explanatory hints.

Commits:
- UI gate implementation: `884cfd706d610fdb9becb3eb97759ae0716f24cd`
- Additional saved-view gates for all CRM object workspaces: `39cf0c345092a3761a7ff45238d6e6668982bf8b`
- Current `app.js` SHA: `23b67f00adc83fe41f519673c3e40d92a983ef34`.

Static re-fetch confirms the gate table is present and invoked from the CRM render path. Tests and syntax checking are NOT RUN. This is a UI guard, not a replacement for BFF/Event Core authorization. CRM remains globally disabled; no server, DB, migration, CI, browser, deployment or real-data operation occurred.

## 18.36 RC-0.3 UI containment regression — assignment change event

The UI containment source test now covers the one event type not handled by the original click/submit guards.

- The manager assignment/reassignment controls are disabled by the central UI gate.
- The old delegated assignment handler listens to `change`, not `click` or `submit`.
- A capture-phase `change` guard now resolves the same blocked target, prevents default behavior and stops propagation before the delegated handler can issue the unsupported assignment-preview GET.
- The source regression assertion is in `local-admin/tests/crm-ui-request-sequence.test.mjs`.

Commits: UI guard `8ff78d8e0668ee16b826b22454cb3319e72e90a0`; test source `3d049304c6037baa0496fc75cf904d3395d6d6bd`.

Status: `TEST_AUTHORED_NOT_RUN`. This is UI containment only. It does not grant or replace any server-side permission, named action, BFF method restriction, Event Core route check or repository scope rule. No tests, syntax check, CI, server, database, migration, browser or deployment was run.

## 18.37 RC-0.3 UI idempotency-key lifecycle regression coverage

Source tests now cover the Local Admin retry-key lifecycle for:
- Manual lead creation: same requestId across ambiguous retry; clear only after successful response.
- Lead details update: same requestId across retry; clear only after successful response.
- Ordinary lead interaction/follow-up: same idempotencyKey and occurredAt across retry; clear only after success.
- Deal document attachment linking: same key across retry; clear after success.
- Deal document status transition: same key across retry; clear after success.

The underlying Event Core contracts already implement replay/fingerprint behavior for these operations. UI corrections align the client with those contracts; they do not replace mutation-integrity, named-action, resource-scope, optimistic-version or repository transaction checks.

Commits: UI `914dfc9e`, `ab7d2b4a`, `0257cb33`, `2d443584`; test source `fb57b0fa`, `3b26ef5e`, `1a6b4c8f`, `9ddc7406`.

Status: `TEST_AUTHORED_NOT_RUN`. Calendar event create/update retry-safety remains a separate P1 acceptance blocker (§47.19); its requestId is currently audit correlation, not an idempotency ledger. No tests, syntax check, CI, server, database, migrations, browser or deployment were run.

## 18.38 RC-0.3 calendar create/update idempotency controls — 2026-12-12

Calendar create/update now have a durable replay contract in addition to the existing mutation-integrity, named-action, role, record-scope and expectedVersion controls.

- Ledger primary key is actor + request ID; a different actor cannot replay another actor's event.
- Command type, resource ID and canonical SHA-256 payload hash are compared before replay. Changed-payload or changed-command reuse fails with 409.
- PostgreSQL advisory transaction lock serializes concurrent retries.
- Original result is persisted in JSONB and replayed; update replay is checked before optimistic-version rejection.
- Event, attendee/property links, audit, reminder jobs and idempotency row share one transaction.
- Database trigger rejects ledger UPDATE/DELETE.
- Local Admin retains identical-payload request IDs across retry and page refresh where Web Crypto/sessionStorage are available; only request ID is stored in sessionStorage.

Acceptance source covers concurrent create/update, actor isolation, changed payload, duplicate audit/reminder prevention, immutable ledger and forced idempotency-insert rollback. UI and HTTP tests are also authored. Files/SHAs: Release Control §47.36.

Status: `TEST_AUTHORED_NOT_RUN`. No parser, test, CI, migration, PostgreSQL, server, browser or deployment was run. This does not resolve attendee response or attendance replay semantics, which remain separate. CRM remains globally unmounted.

## 18.39 RC-0.3 calendar attendance and response replay controls — 2026-12-12

Migration 074's actor-scoped immutable calendar command ledger now supports `create`, `update`, `attendance` and `response`. This closes the remaining source-level request-correlation gap for attendance and attendee response; it does not replace existing authorization checks.

- Attendance replay is after resource/agent scope verification but before current-state, correction/downstream and expectedVersion checks. The command hash includes event ID, expectedVersion, result and correction reason.
- Attendee response replay is after event/attendee membership verification but before scheduled-state validation. The command hash includes event ID and response.
- Same actor/key/same payload returns the original result; changed payload, resource or command type conflicts. Both operations store their original result atomically with state/audit changes; no-op outcomes are stored without duplicate audit.
- UI attendee response and attendance controls retain payload-bound keys across identical retries and browser-session refresh; only the request ID is stored in sessionStorage.

PostgreSQL acceptance source covers concurrent retries, changed-payload conflicts, audit de-duplication, immutable ledger and forced insert-failure rollback for all four calendar command types. See Release Control §47.37.

Status: `TEST_AUTHORED_NOT_RUN`. No tests, syntax check, CI, database, migration, server, browser or deployment was run. CRM remains globally unmounted.

## 19. Current-main authorization reconciliation — 2026-12-14

**This section supersedes conflicting historical source hashes, route counts, buyer-matching approval labels and “CRM unmounted” statements in earlier sections.** Earlier findings remain provenance for their exact historical snapshots only.

**Current main:** `3d6d360215804f553adcf8559eb8f2dd3d80764e`

| Component | Current source SHA |
|---|---|
| Local Admin UI | `298a0d52cc6342d36a2831484ccddfcc1c1b5ec0` |
| Local Admin BFF | `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da` |
| Event Core CRM HTTP | `78342539c6dfb989189b54251260a24f052ea433` |
| Event Core action policy | `aa21ef6fa2ebbee713ee80c201786bc16d7a2b72` |
| First-slice CRM runtime | `c86e4663618bb48519ed4fb0397c5236093d2d3e` |
| Event Core active server | `cf93816b3fa7d04fc5318f3be9e39fa65852f463` |

### Current UI/BFF/HTTP surface

Current Local Admin authenticated workspace contains 17 direct `crmRequest()` call sites. The BFF contains 15 explicit CRM route patterns. Every observed call site resolves to an allowlisted path/method/query contract:

- Identity, lead list/create, manager assignable-agent list, agent task list/status.
- Lead assignment preview/commit and interaction + follow-up.
- Buyer Matching read, requirement save, shortlist add and shortlist update.
- Developer/project/property catalogue reads, manager create and manager update.

The BFF requires a session cookie for CRM requests and a CSRF token for non-GET requests. Event Core independently resolves the trusted principal, validates action/role, applies request-integrity verification on mutations, and delegates record scope/transaction invariants to repositories.

### Current source-mounted status — supersedes older unmounted claims

The current Event Core `server.mjs` composes employee login and `createFirstSliceCrmRuntime()`, then injects `crmRuntime.handleCrmRequest` into `createKeyHttpServer()`. CRM and employee-auth handlers are source-mounted in the INTERNAL_ONLY candidate. The Local Admin proxy is optional by configuration; when enabled, the legacy demo API fails closed.

This is source-composition evidence only. No server, session store, PostgreSQL, browser or production environment was started or exercised in this review. Runtime acceptance remains NOT_VERIFIED.

### Current action and record-scope contract

- Lead creation: manager only; `lead.create`, CSRF, purchase-only strict payload and idempotent repository command.
- Assignment/reassignment: manager only; `lead.assign` / `lead.reassign`, CSRF on commit, locked lead/task versions and active-agent recipient checks.
- Interaction + follow-up: agent only, currently assigned lead; `interaction.record_and_followup`, CSRF, transactional owner recheck, follow-up task assigned to actor.
- Task status: current task assignee only; `task.status.complete` or `task.status.cancel`; `open → completed|cancelled`, no ordinary reopen.
- Catalogue: `catalog.read` for agent/manager; `catalog.manage` for manager only. D-05 §17 (2026-12-14) explicitly approves manager create/update and denies delete. Availability is an observation, not inventory reservation.
- Buyer Matching: `buyer_requirement.update`, `buyer_shortlist.add`, `buyer_shortlist.update` for agent/manager; agent scope is currently assigned purchase leads, manager scope is agency-wide purchase leads, other roles denied. The owner accepted PR #178's exact action/role/resource contract before merge. The merged implementation is source-present but runtime-unverified. D-05 capability catalogue and approved mutation section have been reconciled to this owner acceptance.

### Remaining policy and acceptance gaps

- **FIELD-05 remains OPEN:** developer phone/email are returned by the catalogue repository and rendered by the generic detail renderer to both agent and manager. No masking or visibility expansion is authorized by this source review.
- Free-text handling/retention and exhaustive native-field response projection remain open.
- Buyer Matching tests, SQL/JS parity, disposable PostgreSQL, browser/E2E acceptance and deferred-calendar positive showing evidence remain NOT_RUN / NOT_ACCEPTED.
- No test, syntax check, CI/Actions, PostgreSQL, migration, server, browser, deployment or production operation was run in this reconciliation.



## 20. Current-main identity and lead-read enforcement correction — 2026-12-24

**Current-main baseline before this documentation batch:** `7c42ee58ca308a209697faf8ed64772cd9f53f5f`. Earlier test mappings for logout, CSRF-cookie session restoration and broader route families must be treated as historical candidate-branch evidence unless the exact code is present and wired in current main.

- `employee-logout-http.test.mjs` exists, but its handler is not constructed by `employee-login-runtime.mjs`, not passed by `server.mjs`, and not dispatched by `http-server.mjs`; Local Admin BFF/UI have no logout route. These tests are isolated unit tests, not current HTTP/BFF/UI integration coverage.
- Current `auth-ui.js` keeps the CSRF token in module memory; no `__Host-key_os_csrf` cookie or hard-reload restore exists. Current browser session restoration is therefore NOT WIRED.
- Current `crm-http.mjs` enforces lead list/detail scope through role branches and repository methods, but does not invoke `authorizeAction` for `lead.read.assigned` / `lead.read.agency`. Those action keys are present in `authz.mjs`; PR #209 is an open draft and is not main. Add explicit negative tests for missing/denied read-action policy only after the source change is merged or otherwise owner-authorized.
- The current action map contains 13 first-slice named keys. Admin and operations remain known principal roles but receive no first-slice CRM action grants.
- All test files and PostgreSQL assertion modules remain authored/not-run. No Actions, test process, browser, PostgreSQL or migration was executed in this reconciliation.


## Current-main status precedence — 2026-12-24

The §19–20 authorization findings remain source-level evidence for the unchanged current source. Re-fetched source identities include `crm-http.mjs` `78342539c6dfb989189b54251260a24f052ea433`, `authz.mjs` `aa21ef6fa2ebbee713ee80c201786bc16d7a2b72`, `first-slice-crm-runtime.mjs` `c86e4663618bb48519ed4fb0397c5236093d2d3e`, and Local Admin BFF `event-core-auth-proxy.mjs` `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da`.

The policy/code trace gaps recorded in §20 remain: lead list/detail handlers do not call the named `lead.read.assigned` / `lead.read.agency` actions; contact detail has no corresponding registered contact-read action; task read relies on repository scope without the separately named `task.read.visible` action; Buyer Matching read has no explicit named D-05 action. Repository SQL scopes remain present; this is a policy-to-code traceability gap, not evidence that reads are unscoped. PR #209 remains donor material and does not alter current-main behavior.

Any historical `INTERNAL_ONLY / NOT_RELEASE_READY` wording in earlier sections is superseded for current product labeling by `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. This does not imply production readiness. All test/negative-test/PostgreSQL/browser evidence remains AUTHORED / NOT RUN unless a separately linked exact-SHA execution record says otherwise. No permission, route, policy or source change is authorized by this status correction.

## Current-main global search negative-test and scope correction — 2026-12-24 (G137)

The earlier statements that manager global search is an agency-wide active read path and that the UI renders global-search results are historical source/feature-branch findings. Current main has no active search route: repository not composed, Event Core HTTP does not dispatch `/api/crm/search`, BFF does not allowlist it, and current app.js has no authenticated search caller. Search is SOURCE_ONLY / NOT_MOUNTED / NOT_ACCEPTED; do not write route-negative tests as if a current route exists until an owner-approved activation plan exists.

The dormant repository itself is not policy-ready: manager mode removes CRM row predicates across contacts/tasks/interactions/deals and would expose fields outside current manager scope; interaction subtitles include free-text notes; developer phone/email match predicates create a FIELD-05 discovery side channel. Agent predicates are present in source but unaccepted. The interaction test file expects UI result-label/navigation patterns absent from current app.js. Keep this as a source-contract mismatch and pre-activation blocker, not as a test result or live exposure. No source/action grant changed; no tests run.


## Current-main route and owner-action status correction — 2026-12-24 (G174)

This addendum supersedes earlier §8–§18 statements that assignment POST was absent, interaction POST was absent, or Buyer Matching write actions remained only proposed. Those statements describe earlier snapshots and conflict with current main.

- Current Event Core crm-http implements assignment GET/POST and interaction POST. Current Local Admin BFF allowlist explicitly forwards assignment GET/POST and interaction POST; event-core-auth-proxy.test.mjs asserts the assignment POST and interaction POST forwarding paths. Current app.js calls these routes.
- Assignment commit is manager-only and uses approved lead.assign/reassign action, CSRF/mutation integrity, lead/task version and recipient checks in the transaction-owning assignment runtime/repository. Interaction POST is agent-only on a currently assigned lead and checks interaction.record_and_followup plus CSRF before the atomic interaction/next-task/audit command. There is no interaction GET/read route.
- PR #178 owner-accepted buyer_requirement.update, buyer_shortlist.add and buyer_shortlist.update for agent/manager with agent assigned-purchase-lead and manager agency-wide purchase-lead scope. The current action map, Event Core routes, BFF allowlist and UI calls are present. Runtime/PostgreSQL/browser acceptance remains NOT_RUN. Buyer Matching GET still has no dedicated named read action; that separate G170 gap remains.
- The current BFF auth allowlist remains POST login only; MFA endpoints are 404/deferred and logout is not mounted. The UI's hidden MFA panels and MFA footnote are unreachable scaffolding; password login immediately establishes the normal session.
- Keep all older negative-test specifications as historical evidence, but classify the assignment/interaction absence claims and pre-PR178 Buyer Matching policy as superseded. Do not treat source/BFF tests as runtime acceptance.

No route, policy, permission, test, source or UI changed. No tests, Actions, HTTP, database or browser acceptance was run.


## G256 — current-main logout and named-action corrections (2026-12-25)

- Supersedes the earlier statement that the BFF auth allowlist exposes POST login only and logout is not mounted. Current main explicitly allowlists POST `/api/auth/logout`; live-session logout requires exact Origin/session-bound CSRF, revokes only the current session and clears session plus CSRF cookies. Reload restoration validates the session through `/api/crm/me` before restoring the CSRF token in memory.
- D-05 lead collection/detail GET now require `lead.read.agency` for manager or `lead.read.assigned` for agent before repository access. Missing, denied or throwing policy fails closed. Focused test asserts the authorization check precedes the repository call.
- D-06/D-07/A-24 manager reassignment UI is present in main through existing preview/command routes, with reason, explicit per-open-task recipient, expected versions, idempotency and stale-preview refresh. PR #216 remains Draft and unmerged; its UI behavior is a donor only.
- A-48 catalogue request ownership and stale-response invalidation are present; the focused test now matches the current renderer/loader.
- All tests remain authored/not-run; no negative-test result or acceptance state is upgraded. Gate A A-01–A-49 remains NOT RUN. No Actions, PostgreSQL, SQL, runtime, browser or deployment was executed.

## Current-main L3 authorization reconciliation — 2026-12-27 (main 7b81f6b2)

This addendum supersedes older G174/G256 statements about unmounted logout, untested session restoration, donor-only reassignment UI and the earlier Buyer Matching GET action gap. Historical negative-test specifications remain historical; they are not current route or test status.

### D-05 named actions versus D-07/D-08 visibility

- D-05 §9 keeps task and contact reads as separate approved visibility invariants: task visibility is D-07; contact visibility is D-08. They are not new named D-05 action grants. Do not add task.read.visible or contact.read.via_assigned_lead to the action map. Proposals #289 and #295 were closed unmerged; the repository-level predicates remain authoritative.
- Buyer Matching GET uses the owner-approved lead.read.assigned / lead.read.agency decision from PR #241. No separate buyer_matching.read action is required.
- D-05 lead collection/detail reads continue to require lead.read.assigned for agents or lead.read.agency for managers before repository access.

### Current active route/role boundary

- GET /api/crm/leads and lead detail: agent assigned-lead scope; manager agency-wide lead scope; named lead-read action plus independent repository scope.
- GET /api/crm/tasks and task detail: agent-only D-07 scope (task assignee OR current responsible owner of the linked lead); manager is denied by the task repository. Task read does not grant task mutation. The row scope is implemented, but free-text task.title remains an open field-approval gate (TASK-FIELD-01); do not infer field approval from row visibility.
- GET /api/crm/contacts/:id: Event Core route only; not in the Local Admin BFF allowlist. D-08 repository scope limits it to an agent with an assigned lead for that contact; there is no generic contact list/search route.
- GET /api/crm/leads/:id/relations: agent receives D-07-visible task summaries; the task title is currently included and is subject to TASK-FIELD-01. Manager retains lead access but receives null contact PII and an empty task list (PR #293).
- GET /api/crm/leads/:id/interactions: manager-only lead.activity.read.agency projection; POST is agent-only interaction.record_and_followup.
- Assignment preview/commit: manager-only lead.assign / lead.reassign, mutation integrity, explicit recipient for each open task, expected versions and idempotency. Preview returns task ID, current assignee, due date, priority and assignment version only; no free-text title or description.
- Workload and assignable-agent directory: manager-only; aggregate/work assignment data, not client contact detail.
- Catalogue: agent/manager read and manager manage; Buyer Matching GET uses lead-read scope; requirement/shortlist writes use their approved named actions.
- Contact identity review/merge/unmerge: manager-only protected workflow; contact PII is limited to collision participants and raw phone/email values are excluded from audit metadata.
- Employee auth BFF: POST login, logout, first-login password change, employee provisioning and temporary-password reissue. Provision/reissue are admin-only. MFA, public activation/reset delivery and employee offboarding are not mounted.

### Exact evidence and remaining truth

- PR #293 manager task-visibility correction: reviewed head 641a0d1887b5b1fab8efe00bc384a785d8899503, merge 6aa21cc21623780e17542c6489c1c3ef64125054; focused lead-record/BFF/UI and Event Core/PostgreSQL acceptance runs 52164309709, 52164309730, 52164309766.
- PR #297 bounded Argon2id/session/rate-limit configuration: reviewed head 859d4417c79a6a6b1f56dde2a3fe26599bc38b24, merge b0b7b083011b0ea95a7d5542bbd43b41e691b137; exact-head run 52164684006. Event Core PostgreSQL, opaque-session and native Argon2id jobs passed across Node 22/24/26; broad unit and Local Admin PostgreSQL suites remained red.
- PR #299 task-description minimization: reviewed head 72d576f07604973a0ad47ae7408a76a74ead50da, merge a65a30ff8d0a3b6ec021cf9e6455252c9a79c97c. Agent task list/detail no longer select unused free-text key_tasks.description; task.title remains open under TASK-FIELD-01.
- PR #300 employee credential actor validation/auth-contract repairs: reviewed head 637d2ca5647566a3a4e8436353180d382091c8aa, merge 30bb1964a1f648e5c727e60b56cf6aca2c80c146, run 52165233027.
- PR #309 session restore/logout browser acceptance: reviewed head e548f348a7ceff3b68db2b0d9770b56c9f505cf8, merge 380b5a6d7bd2bf724d7bc5351c5c574f61b27160, run 52165894521. Event Core PostgreSQL acceptance passed on Node 22/24/26; Node 22 Chromium verified session restore, CSRF rehydration, logout, both-cookie clearing, protected-route denial, DB revocation and one audit event. Opaque-session and native Argon2id jobs passed on Node 22/24/26.
- PR #314 recorded TASK-FIELD-01 as OPEN / OWNER PRIORITIZATION REQUIRED; head d990aa5b7dcaf508e6957824de5f4f8d202db1d5, merge/current main 7b81f6b2698add9eafdc6dda783f169058999fce. It is documentation-only; no task projection or UI change was made.
- Post-merge main run 52166321431 (main 380b5a6d) confirms Event Core PostgreSQL acceptance, opaque-session tests and native Argon2id pass on Node 22/24/26. Broad Source Tree remains RED: 132 Local Admin/Event Core unit/contract failures and 51 Local Admin PostgreSQL/source-marker failures, matching the immediately preceding baseline; no assertions were weakened or skipped.

The focused first-slice authorization and authentication evidence is not a full Gate A pass, full regression pass, production readiness or 10-agent pilot approval. Keep TASK-FIELD-01 and all inherited failures visible.

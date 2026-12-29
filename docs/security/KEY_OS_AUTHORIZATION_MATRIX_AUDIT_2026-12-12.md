# KEY OS — authorization matrix audit (initial source trace)

**Date:** 2026-12-12  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Status:** PARTIAL STATIC AUDIT — not a complete authorization certification.

## 1. Scope and source inspected

Inspected the active branch versions of:
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/authz.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-http.mjs`
- Existing repository-wide authorization/runtime audit sections and current implementation baseline.

Not yet inspected end-to-end: every repository constructor/policy callback, every route branch, every Local Admin BFF route and every field projection. This document records only confirmed source facts and the remaining audit plan.

## 2. Principal and role boundary

- `authz.mjs` accepts four principal role identifiers: `agent`, `manager`, `admin`, `operations`.
- Principal resolution is server-side: session resolution plus active-user lookup; client headers/UI state are not authoritative.
- The first-slice action map currently grants the listed CRM actions to `agent` and/or `manager` only.
- `admin` and `operations` being valid role identifiers does **not** grant them CRM capabilities. Their intended status is a product/owner decision; do not broaden permissions by assumption.
- The action authorizer answers only whether the principal's role may attempt a named action. It explicitly does not replace record ownership, field policy or transactional invariants in repositories.

## 3. Current named action policy

Exact roles below are read from `KEY_OS_FIRST_SLICE_ACTION_POLICY` in the active `authz.mjs`.

| Action | Agent | Manager | Admin | Operations | Domain |
|---|---:|---:|---:|---:|---|
| `lead.read.assigned` | yes | — | — | — | Lead read |
| `lead.read.agency` | — | yes | — | — | Agency-wide lead read |
| `lead.create` | — | yes | — | — | Lead creation |
| `lead.create_from_existing_contact` | — | yes | — | — | Lead/contact link |
| `lead.update.details` | — | yes | — | — | Lead details |
| `lead.assign` | — | yes | — | — | Lead assignment |
| `lead.reassign` | — | yes | — | — | Lead reassignment |
| `interaction.record_and_followup` | yes | — | — | — | Interaction/follow-up |
| `calendar.event.create` | yes | yes | — | — | Calendar |
| `calendar.event.update` | yes | yes | — | — | Calendar |
| `calendar.event.complete` | yes | yes | — | — | Calendar |
| `calendar.event.cancel` | yes | yes | — | — | Calendar |
| `calendar.event.assign` | — | yes | — | — | Calendar assignment |
| `calendar.event.attendance.record` | yes | yes | — | — | Showing attendance |
| `calendar.event.attendance.correct` | — | yes | — | — | Attendance correction |
| `calendar.event.recontact_task.create` | yes | — | — | — | Showing follow-up |
| `task.status.complete` | yes | — | — | — | Task status |
| `task.status.cancel` | yes | — | — | — | Task status |
| `deal.contract.confirm_signed` | — | yes | — | — | Signed-contract milestone |
| `finance.read` | — | yes | — | — | Finance read |
| `finance.commission_basis.record` | — | yes | — | — | Finance mutation |
| `finance.agent_compensation.configure` | — | yes | — | — | Finance mutation |
| `finance.agent_compensation.pay` | — | yes | — | — | Finance mutation |
| `finance.expense.record` | — | yes | — | — | Finance mutation |
| `finance.movement.record` | — | yes | — | — | Finance mutation |
| `finance.movement.reconcile` | — | yes | — | — | Finance mutation |

**Interpretation:** this is the current first-slice named action policy, not the complete product role matrix. In particular, it does not describe all GET routes, field visibility, assignment-derived resource scope, object administration, attachments, KPI, analytics, catalogue writes or workflow administration.

## 4. CRM HTTP action call-site trace

Static extraction from current `crm-http.mjs` found 16 distinct literal action names at direct `authorizeAction(principal, '...')` call sites:
- `lead.assign`
- `lead.create_from_existing_contact`
- `lead.update.details`
- `interaction.record_and_followup`
- `calendar.event.create`
- `calendar.event.update`
- `calendar.event.assign`
- `calendar.event.attendance.record`
- `calendar.event.attendance.correct`
- `calendar.event.recontact_task.create`
- `finance.movement.reconcile`
- `finance.expense.record`
- `finance.movement.record`
- `finance.agent_compensation.configure`
- `finance.agent_compensation.pay`
- `finance.commission_basis.record`

The HTTP handler also contains computed action variables and branches; a literal-string extraction is not an exhaustive route-to-action mapping. The policy includes actions that are not found as direct literal call sites in this one file; some may be used in other modules or through computed names. Every such key must be mapped before the audit can close.

The route source includes families for leads, contacts, tasks, calendar, deals, finance, catalogue, saved views, metadata/relations, records, search, analytics, KPI, operations, marketing, notifications, automation and attachments. Route presence is not proof of correct access enforcement.

## 5. Confirmed security design rules

1. Server-side session and active-user lookup establish principal identity.
2. Client-supplied role, actor ID or ownership is not trusted.
3. Named role/action permission is only one layer.
4. Record ownership/assignment and resource scope must be enforced by SQL repositories, not only UI or post-query filtering.
5. Field allowlists/projections must prevent exposure of private finance, legal, attachment and contact data.
6. Mutations must preserve transactionally consistent domain writes, audit history and assignment/history events.
7. Inaccessible resources must fail closed without leaking existence or versions where applicable.

## 6. Open authorization decisions and gaps

| ID | Gap / decision | Status | Required evidence |
|---|---|---|---|
| AUTH-01 | Intended privileges of `admin` and `operations` | POLICY_DECISION_REQUIRED | Owner-approved role definitions and route matrix; no automatic grants |
| AUTH-02 | Complete route × method × role × action mapping | NOT_AUDITED | Every CRM HTTP branch mapped to a named action or documented read policy |
| AUTH-03 | Repository record-scope enforcement | PARTIAL / NOT_AUDITED | Every query/mutation predicate traced; positive and cross-agent negative cases |
| AUTH-04 | Field-level visibility and write allowlists | NOT_AUDITED | Object/field classification, response projections and mutation validation |
| AUTH-05 | Finance reads and mutations | PARTIAL | Confirm manager-only scope, row-level visibility, actor/beneficiary semantics, and decimal/ledger rules |
| AUTH-06 | Catalogue read/write access | NOT_AUDITED | Agent/manager query and mutation matrix, project/property scoping and audit |
| AUTH-07 | Attachments and document review | PARTIAL | Uploader/reviewer/downloader role matrix, deal association, signed URL and quarantine scope |
| AUTH-08 | KPI/analytics/operations/marketing | NOT_AUDITED | Role and row-scope matrix for every read model and export |
| AUTH-09 | Metadata, saved views, record pages and relations | PARTIAL | Prevent metadata from becoming an authorization grant; verify field/relationship data scope |
| AUTH-10 | Notifications and automation administration | NOT_AUDITED | Recipient privacy, role/ownership filters and mutation controls |
| AUTH-11 | Role provisioning/deactivation and recovery | POLICY_DECISION_REQUIRED | Owner-approved admin workflow and audit trail |
| AUTH-12 | Route-level negative regression coverage | TEST_AUTHORED_NOT_RUN / NOT_AUDITED | Tests for unauthenticated, wrong role, wrong owner, wrong field, missing verifier and invalid resource |

## 7. Next work package order

1. Build the route inventory from `crm-http.mjs`, then classify each route by method, named action/read policy, resource ID and repository.
2. Trace the runtime composition and injected policy callbacks for each route.
3. Trace the corresponding repository SQL predicates and field projections.
4. Compare Local Admin UI/BFF requests with the Event Core route inventory.
5. Create positive and negative test cases for every role/scope combination; tests remain authored/not run until execution is explicitly permitted.
6. Resolve AUTH-01 before granting additional role permissions.
7. Only then mark each capability row in the master register as audited.

## 8. Verification restrictions

- Static source review only. No tests were run.
- Do not launch or rerun GitHub Actions/CI; user has explicitly prohibited this due to runner limits.
- No PostgreSQL acceptance, migration, browser test or deployment was performed.
- This document does not certify that every route is secure or that the system is ready for production.


## 9. Route/repository scope follow-up

A separate active-branch static trace now maps route families to repository enforcement and SQL scope: [KEY_OS_AUTHORIZATION_ROUTE_SCOPE_TRACE_2026-12-12.md](KEY_OS_AUTHORIZATION_ROUTE_SCOPE_TRACE_2026-12-12.md).

Key results:
- Source inspection found layered scope checks for leads, contacts, tasks, interactions, deals, timeline, generic records, saved views, relations, calendar, buyer matching, attachments, finance, notifications, workflows and analytics.
- The strongest pattern is repository-level principal validation plus SQL predicates; UI/route checks are not treated as sufficient by themselves.
- Custom-field visibility is enforced by `agentVisible`/`managerVisible`; native field projections do not use that same policy and require data classification.
- Deal visibility for agents follows the lead's current responsible agent, while the deal preserves `booking_agent_id`; product owner must decide whether historical booking agents retain read access after reassignment.
- The exact route × method × role × action matrix and response-field classification remain open. No security certification is implied.


## 10. Active action-policy refresh — 2026-12-12

The active `authz.mjs` blob is `c5540390192876b3114a2ffb4a56df601b9ebd23` on branch HEAD `ccd5ad9e0b8807e3a8dc9f2bd73a2a782046bdef`. In addition to the earlier first-slice actions, the current policy includes four deal-document actions:

- `deal.document_item.read` — agent, manager.
- `deal.document_item.create` — agent, manager.
- `deal.document_item.transition` — agent, manager.
- `deal.document_item.attachment.link` — agent, manager.

These actions are wired from the current `crm-http.mjs` document-item route family and are not present in the earlier route-scope snapshot. Repository SQL independently enforces the deal's current responsible-agent scope. The four known role identifiers remain `agent`, `manager`, `admin`, `operations`; the latter two still receive no first-slice CRM grants. This refresh does not resolve AUTH-01 or certify the complete role matrix.

Current `crm-http.mjs` blob: `216501d596fa83437c1c23485cc6a6e909500b93`; current runtime composition blob: `4c6d0f314d35ffa3d58b8322da31c1a92b417b27`.

Verification remains static only; no tests or CI were run.


## 11. Exact route/method inventory follow-up

Created [KEY_OS_CRM_ROUTE_ROLE_ACTION_MATRIX_2026-12-12.md](KEY_OS_CRM_ROUTE_ROLE_ACTION_MATRIX_2026-12-12.md) from the active `crm-http.mjs` dispatch branches. The matrix lists route families, supported methods, explicit role gates, named action checks, mutation verifier requirements and repository/read policies. It is an initial static inventory, not runtime acceptance.

Native field classification is in [KEY_OS_NATIVE_FIELD_DATA_CLASSIFICATION_2026-12-12.md](KEY_OS_NATIVE_FIELD_DATA_CLASSIFICATION_2026-12-12.md). The main unresolved decisions concern attachment review metadata/property scope, historical booking-agent access, manager contact detail, developer business contact visibility and cross-uploader attachment deletion.

Remaining: exact query/body/response contract per route, exhaustive route-to-repository predicate evidence, runtime composition proof for each path and negative-test inventory. CI remains prohibited; no tests were run.


## 12. Negative-test inventory follow-up

Created [KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md](KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md). It maps existing test source and specifies missing negative cases for identity/roles, wrong-agent/wrong-parent scope, attachments, deal documents, native fields, mutation integrity and stale/idempotent requests.

Highest-priority unproven areas are attachment parent scope/field projections, deal-scope SQL enforcement, generic native-field response projections and cross-agent isolation across all lead-derived route families. Tests were not run; CI remains prohibited.


## 13. Current RC-0.3 reconciliation snapshot — 2026-12-12

The route/action table and native-field inventory have since been extended and corrected. Current candidate source evidence is recorded in `KEY_OS_CRM_ROUTE_ROLE_ACTION_MATRIX_2026-12-12.md`, `KEY_OS_NATIVE_FIELD_DATA_CLASSIFICATION_2026-12-12.md`, and Release Control §§47.37–47.41.

Superseding corrections:
- Current BFF contains 76 route patterns; Local Admin contains 125 actual CRM request callsites. Two dynamic path expressions are resolved (saved-view writes are blocked; finance pagination is a fixed map of allowlisted GET routes).
- Assignment Event Core handler exists but BFF has no assignment pattern; assignment preview/commit remain blocked and UI-gated.
- Buyer requirement/shortlist writes, booking, saved-view/catalogue/attachment/automation/notification/KPI/marketing/metadata generic writes remain blocked and UI-gated. Admitted writes remain the explicit owner-approved first-slice set.
- FIELD-01 is resolved in source; FIELD-02 property attachment scope and FIELD-03 former booking-agent read-only deal scope are owner-approved and source-fixed; FIELD-04 dedicated manager contact endpoint remains a UX/API decision; FIELD-05 developer contact visibility remains open.
- Calendar create/update/attendance/response share migration 074's actor-scoped immutable replay ledger. Static and PostgreSQL acceptance tests are authored and wired, NOT_RUN.
- Active Event Core server mounts ingress/voice only; CRM and employee-auth remain unmounted.

The full route × method × role × action/read-policy × repository predicate × field projection matrix is still partial. Outstanding owner decisions include FIELD-05, attachment deletion by a non-uploader, free-text handling, calendar read policy, analytics/KPI/reporting read scope, buyer matching action/shortlist transition policy, and Issues #49/#50. No permission grants are inferred. Static review only; no tests, CI/Actions, PostgreSQL, server, browser, migration or deployment acceptance.


## Current-main reconciliation — 2026-12-24

This file remains a partial static audit, not an authorization certification. Its dated branch snapshot and historical conclusions must not be read as current-main status.

- Current main has employee login and CRM handler composition/source mounting in the internal Event Core candidate. The earlier closing statement that the active server mounts ingress/voice only and leaves employee-auth/CRM unmounted is superseded. Source mounting does not establish runtime startup, actual HTTP/session/CSRF behavior, PostgreSQL acceptance or production approval.
- The current D-05 policy is in `KEY_OS_D05_MINIMUM_ACTION_PERMISSION_POLICY_DRAFT_2026-10-31.md` including owner-approved first-slice actions and later catalogue/Buyer Matching decisions. Do not infer additional capabilities from role names, UI visibility, a route's existence or repository presence.
- MFA is deferred for every role in the first slice; password login issues the normal server-side session. The reserved MFA route returns 404. Older MFA requirements in historical source/audit text are superseded.
- The route/action and native-field records cited above are still partial evidence. The full route × method × role × action/read-policy × SQL predicate × field projection certification remains incomplete. The open items recorded in the current route-scope trace and Release Control remain open; no permissions are inferred by this addendum.
- Product status is `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. All tests/CI, actual-server HTTP, PostgreSQL, browser and deployment acceptance remain NOT_RUN unless separately evidenced in a later authoritative record.


## Current-main assignment, interaction and Buyer Matching route correction — 2026-12-24 (G174)

The dated route-count/assignment-absence statements in the branch snapshot above are not current-main facts. Current main has a bounded 15-pattern CRM BFF allowlist (plus POST login) and the following source-wired first-slice paths:

- Assignment GET/POST is implemented in Event Core, allowlisted in Local Admin BFF and called by app.js. Commit is manager-only with lead.assign/reassign action, CSRF and transactional lead/task version/recipient checks.
- Interaction POST is implemented in Event Core, allowlisted in BFF and called by app.js. It is agent-only for the currently assigned lead, requires interaction.record_and_followup and mutation integrity, and writes interaction + next task + audit atomically. No interaction GET route exists.
- Buyer Requirement/shortlist writes are owner-accepted by PR #178 (buyer_requirement.update, buyer_shortlist.add/update) with agent assigned-purchase-lead and manager agency-wide purchase-lead scope. Current action map, HTTP, BFF and UI are source-wired. Runtime/SQL/JS/browser acceptance remains NOT_RUN.
- Buyer Matching GET remains a distinct named-read-action gap; the lead/task/contact read gaps in G170 also remain. Do not treat the write approvals as a blanket read grant.

The old statement that assignment preview/commit are blocked and any pre-PR178 Buyer Matching write-policy uncertainty are superseded. The audit remains partial static evidence, not authorization certification or production acceptance. No source, route, policy or permission changed.

### Current-main decision reconciliation — contact scope and FIELD-05 — 2026-12-29

The dated statements above that list FIELD-05 as an outstanding owner decision are historical and superseded by the owner decisions and merged implementation recorded in the current Release Control.

- **D-08 / AUTH-02 contact-sharing policy is resolved:** an agent may read a shared contact only through at least one currently assigned linked lead. This does not expose another agent's lead or private records. Manager-wide lead-read does not imply contact-detail access. The active contact-detail route remains agent-only; contact list/search is disabled.
- **FIELD-05 is resolved for the existing catalogue projection:** active agents and managers may see developer phone/email as shared business contacts. Developer phone/email are excluded from global-search match predicates; global search remains dormant/unmounted. This does not approve client contact exposure or broader catalogue access.
- **Not resolved by these decisions:** FIELD-04 dedicated manager contact-detail UX/API; audit/replay/property-history readers and retention; free-text descriptions/notes; and the remaining route/action coverage audit.
- **No new permissions or routes** are granted by this documentation correction. The current RC is the authoritative status source; preserve older audit entries as dated history, not current policy.


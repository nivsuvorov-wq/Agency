# KEY OS — donor-to-implementation register

**Date:** 2026-12-11  
**Status:** INITIAL STATIC REGISTER / backlog input, not implementation acceptance  
**Scope:** one agency; Twenty technical donor; Topnlab real-estate workflow donor.  
**Rule:** maturity describes inspected KEY OS source, not production readiness. Exact source paths are listed only where already confirmed; unresolved paths are explicitly marked for the next static trace.

## Status legend

- **Implemented-source:** a source path exists; end-to-end operational readiness is not implied.
- **Partial:** some layers exist, but the complete user/API/security/data path is not connected.
- **Contract/draft:** architecture or product contract exists, runtime may be absent.
- **Missing/unverified:** not established by the current bounded audit.
- **Blocked:** requires an owner decision, security gate, dependency or acceptance not yet cleared.

## P0 — Core workspace and buyer journey

| Donor / capability | Donor evidence | Current KEY OS evidence | Maturity | Target / canonical owner | Adoption mode / gap / acceptance |
|---|---|---|---|---|---|
| Twenty — unified record workspace | Twenty architecture docs 03–05, 08; record list/detail/Page Layout/widgets | Local Admin authenticated CRM workspace in `apps/local-admin/public/app.js`; server registry v2 and client metadata projection exist | Partial | Local Admin as sole workspace; Event Core as source of truth | Adopt record navigation, list/detail, tabs/widgets and responsive page composition. Gap: compare every visible action with authenticated route, BFF and server scope. Accept: agent/manager open records and perform permitted actions end-to-end. |
| Twenty — object capability registry | Metadata/field/object architecture; extension metadata | `object-capability-registry-v2.mjs`, `object-capability-client-metadata-v2.mjs`; v1 retained | Implemented-source / not wired | Server-owned capability registry | Continue v2 as safe metadata projection; wire one consumer at a time after parity. Never treat registry as permission grant. |
| Twenty — saved views | View/filter/sort/group/column UX and record query patterns | `crm-saved-view-repository.mjs`; legacy DTO and compatibility design | Partial | `key_crm_saved_views` + canonical DTO adapters | Preserve old lead and generic view formats; add canonical adapters before any persistence rewrite. Accept round-trip fixtures and server allowlist parity. |
| Twenty — query/filter engine patterns | Typed field metadata, filters and list query architecture | `crm-record-scope-repository.mjs`, `lead-scope-repository.mjs`; v2 registry adapter metadata | Implemented-source / fragmented | Typed query adapters per domain | Reuse typed metadata and field descriptors, not a universal SQL engine. Accept field/operator negative tests and scope checks across list/search/count/group. |
| Twenty — relation UI and record links | Relation metadata and relation widgets | Dedicated lead/contact/task/deal/catalogue repositories and record-page widgets | Partial | Typed relations + explicit join aggregates | Borrow relation UI, but use explicit aggregates where links carry status/history/role. Accept multi-record buyer/property relationships without leaking linked records. |
| Twenty — record pages/widgets | Page Layout and widget registry | `record-page-widget-registry.mjs`; Local Admin fallback layouts | Partial | Server-owned widget allowlist and per-object page layout | Derive safe UI metadata from registry; no browser-created widget grants. Accept role-safe fields and actions in each widget. |
| Topnlab — buyer/seller/tenant client workflows | Manual 2025 client categories and business-process stages | Leads/contacts and lead workspace exist; lifecycle command remains draft | Partial / blocked | `key_leads`, `key_contacts`, dedicated lifecycle commands | Adopt category/process concepts; decide which categories belong in one agency's new-build-first process. Accept full lead progression with audit/version/idempotency. |
| Topnlab — task delegation and calendar | Manual calendar: individual/group tasks, delegation, filters by employee/team/office/type | `key_tasks`, calendar/showing/reminder paths; assignment command source exists | Partial | `key_tasks` + calendar/showing aggregates | Adopt delegated-task UX; preserve task-assignment version and lead handoff transaction. Accept task assignment, calendar display, completion/cancel and reminders with correct scope. |
| Topnlab — company structure and job roles | Manual pages 24–25: offices, departments, directions, positions, individual permissions | Employee auth and manager/agent policy; account lifecycle integration gap remains | Partial | KEY OS employee directory and explicit role/action policy | Borrow organization/position management concepts only as needed for one agency. Do not copy multi-office/matrix hierarchy blindly. Accept join/disable/offboard with retained audit attribution. |
| KEY OS — lead assignment/handoff | Existing KEY OS assignment repository and migration 017 | `lead-assignment-repository.mjs`, `first-slice-crm-runtime.mjs`, canonical `017_lead_assignment.sql` | Implemented-source / route missing | Lead assignment aggregate and history | Keep domain transaction. Remaining: issue decision reconciliation, HTTP/BFF/UI, receipt retention, relational invariant review, PostgreSQL acceptance. |
| KEY OS — lead details/version | Existing optimistic version command | `lead-details-command-repository.mjs`, migration 017 | Implemented-source / partial route path | Shared `key_leads.assignment_version` | Reuse shared lead version for all future lifecycle commands; no second version column. |
| Topnlab + KEY OS — property catalogue | Topnlab new-build catalogue and listing workflows | `real-estate-catalog-repository.mjs`; dedicated developer/project/property UI | Implemented-source / basic query | `key_developers`, `key_projects`, `key_properties` | Adopt property-card/catalogue UX, floor plans and facets. Keep typed catalogue and availability commands. P0 next: richer safe property search and details. |
| Topnlab + KEY OS — buyer matching / shortlist | Topnlab buyer/property workflows; KEY OS buyer matching domain | Dedicated buyer matching exists in Local Admin and Event Core; exact repository path needs focused trace | Partial / exact contract to re-audit | Buyer requirement + match/shortlist aggregate | Adopt requirement-led matching and per-property buyer feedback. Verify multiple requirements per buyer, many buyers per property, matching rationale and privacy-safe scope. |
| Topnlab + KEY OS — showing workflow | Topnlab task/calendar process; KEY OS showings/calendar audit | Showings/calendar/reminders paths documented in current audit | Partial | Showing event + interaction/task follow-up | Adopt scheduling/delegation and follow-up patterns. Accept held/no-show/reschedule/cancel and next action without duplicate tasks. |
| KEY OS + Topnlab — deal/booking | Topnlab documented full realty workflows; KEY OS explicit booking/deal contracts | Deal lifecycle, property booking and finance read models exist in candidate source | Partial / acceptance gaps | `key_deals` + property inventory transaction | Preserve KEY OS transaction and append-only lifecycle. Signed contract = commercial won; legal/registration remain developer legal team's work. |
| Twenty + Topnlab — activity timeline | Twenty Timeline/Note/Task; Topnlab calls and interactions | `key_interactions`, scoped read/write and record-page widgets | Partial | Interaction timeline and immutable audit separately | Adopt timeline UX; never equate timeline with audit ledger. Interactions remain timeline-first; no saved views without use case. |

## P1 — Management, reporting and automation

| Donor / capability | Donor evidence | Current KEY OS evidence | Maturity | Target / canonical owner | Adoption mode / gap / acceptance |
|---|---|---|---|---|---|
| Topnlab — dashboard/report builder | Manual pages 19, 23, 28: metric constructor, sections, chart types, tabular reports | Sales/marketing analytics, KPI, finance and Local Admin dashboards in Event Core | Partial | Governed analytics read models and metric definitions | Adopt configurable metric/section/chart patterns, not arbitrary user SQL. Accept company/team/agent scope, period comparisons and drill-down authorization. |
| Twenty — workflows/triggers/steps | Twenty workflow source/docs 06 | KEY OS workflow specs, outbox, queue and worker foundation; end-to-end runtime audit finds gaps | Contract + partial runtime / frozen expansion | KEY OS workflow engine only after donor parity | First compare trigger/step/branch/log/retry/error semantics and execution identity. No generic runtime expansion until concrete agency scenarios are approved. |
| Topnlab — configurable business-process stages | Manual business-process configuration and parallel card movement | Lead lifecycle and deal lifecycle contracts/commands; status transition policy still draft | Partial / blocked | Separate lead/deal domain state machines | Borrow configurable stage UX only where it doesn't bypass typed command transitions. Accept valid transitions, manager reopen, audit and idempotency. |
| Topnlab — import/feed | Manual import via Yandex Real Estate feed and import history/log | Catalogue repositories; no approved live source/ownership contract | Missing/blocked | Dedicated import job + staging/validation | Adopt mapping, validation, errors, import logs and replay. No external feed until provider/source and data ownership are selected. |
| Topnlab + Twenty — notifications/reminders | Topnlab push notifications; Twenty queue/event patterns | KEY OS notifications and reminder worker paths | Partial | Existing event/queue/notification infrastructure | Reuse existing bounded worker; accept duplicate delivery, preference, failure/recovery and role-safe links. |
| Topnlab + Twenty — telephony/call capture | Topnlab call records, call-created client cards, API telephony surface; Twenty integration APIs | Voice/text capture candidates and interaction model; provider integration not established | Missing/blocked | Provider adapter → call event → interaction/lead review | Defer until provider and consent/recording policy chosen. Never auto-merge identity or silently write confirmed client facts. |
| Topnlab — internal chat/deal rooms | Public manual/app feature descriptions | Notifications exist; complete chat/deal collaboration not established | Missing/unverified | Optional collaboration feature | Defer unless real agency workflow proves value. Do not create a second messaging platform by default. |
| Twenty — files and attachments | Attachment/file modules and widgets | Private attachment pipeline and scanner controls | Partial | Existing private attachment storage | Reuse current pipeline; inspect file ACL, scanner, MIME, download and retention. No second file store. |
| Topnlab — listing moderation/publication | Manual/app moderation queue and advertising status | Property availability exists; channel publication deliberately separate | Missing/deferred | Future publication projection and moderation commands | Defer. Never conflate available/reserved/sold/off_market with external publication state. |
| Twenty — API/webhooks/extension points | REST/OpenAPI, API keys, webhooks, OAuth, app/front component docs | Authenticated Event Core API/BFF and webhook foundations | Partial | Versioned Event Core API and explicit adapters | Adopt API contracts, signing/idempotency and extension boundaries. No arbitrary front components or broad plugin runtime without security review. |

## P2 — Explicitly deferred / excluded

| Capability | Donor | Decision | Reason |
|---|---|---|---|
| MLS / inter-agency exchange | Topnlab | Deferred | One agency only; no multi-agency marketplace or shared database. |
| Multi-tenant SaaS and billing | Twenty | Excluded | KEY OS is one proprietary agency operating system. |
| Full legal workflow and e-signature | Topnlab / Twenty | Excluded from KEY OS core | Developer legal team owns legal review, contracts and registration; KEY OS records operational handoff and milestones. |
| Broad supplementary department ERP | Topnlab | Deferred | Add only a concrete need, not parity for parity's sake. |
| Enterprise-only Twenty permission code | Twenty | Blocked pending license | No production dependency without entitlement and legal review. |
| Direct wholesale code import | Both | Not approved | License, source provenance, dependency and architecture fit must be checked module by module. |

## Immediate implementation order

1. Reconcile P0 CRM workspace, lead lifecycle/assignment, task/calendar and object catalogue against current authenticated route map.
2. Finish property catalogue + buyer requirement/matching + showing/deal end-to-end path.
3. Build manager queues and reporting from governed read models.
4. Only then decide which Topnlab business-process, import and telephony patterns are required.
5. Deeply compare Twenty workflow semantics before expanding KEY OS automation runtime.

## 6. Catalogue pagination implementation status (2026-12-11)

The first bounded implementation slice is now present in the candidate source:
- shared parameterized catalogue filter builder plus a snapshot-consistent `listPage` operation that reads rows and total in one PostgreSQL `REPEATABLE READ READ ONLY` transaction;
- Event Core page response with `total`, `limit` and `offset`;
- BFF allowlist parity for `offset` and `projectId`;
- 50-row page navigation and property-project filter in the Local Admin catalogue browser;
- focused tests authored for repository, HTTP response and BFF forwarding.

This does not close the entire P0 catalogue/picker gap: buyer matching, booking and calendar property pickers still load only their first bounded batch; browser-history persistence for catalogue page and project filter remains open. Do not mark the buyer journey fully paginated until those consumers are migrated to a shared searchable/paginated property picker and acceptance is run.

Verification gate unchanged: no tests, Actions, PostgreSQL, browser, migration or deployment run.

## Evidence references

- Twenty pinned research branch: [Agency-twenty architecture docs](https://github.com/nivsuvorov-wq/Agency-twenty/tree/c--fix-relation-table-widget-filtering/docs/architecture)
- Twenty comparative audit: [KEY OS vs Twenty](https://github.com/nivsuvorov-wq/Agency/blob/main/docs/audits/KEY_OS_VS_TWENTY_COMPARATIVE_ARCHITECTURE_AUDIT_2026-12-09.md)
- Topnlab 2025 manual: https://login.topnlab.ru/assets/documents/manual.pdf (notably pages 19, 23–29)
- Topnlab public product description: https://login.topnlab.ru/
- Topnlab mobile feature description: https://apps.apple.com/ru/app/topnlab/id1575363766
- Current KEY OS baseline: `docs/architecture/KEY_OS_CURRENT_IMPLEMENTATION_BASELINE_2026-12-11.md`
- Current capability registry specification: `docs/architecture/KEY_OS_OBJECT_CAPABILITY_REGISTRY_SPEC_2026-12-12.md`
- Query vs saved-view contracts: `docs/architecture/KEY_OS_OBJECT_CAPABILITY_REGISTRY_QUERY_VS_SAVED_VIEW_CONTRACTS_2026-12-12.md`

## Verification / constraints

This is a static register derived from inspected docs and source paths. Several exact repository paths and full UI→BFF→Event Core traces remain to be confirmed in focused follow-up audits. No code or SQL changed; no tests, PostgreSQL, browser, deployment or GitHub Actions were run. GitHub Actions remain prohibited until January 2027 quota restoration and separate authorization.


## 9. Donor source deepening — Topnlab API and integration reference

A deeper static inspection of the Topnlab API manuals and the Victory integration adds the following implementation evidence. It does not change the donor strategy or imply that the proprietary Topnlab runtime was inspected.

| Evidence area | Newly confirmed donor capability/pattern | KEY OS consequence | Priority |
|---|---|---|---|
| Entity discovery | Separate ID discovery and full entity fetch for realty/order/service; incremental date/state filters; bulk fetch limits and rate limits | Build provider adapter with cursor/watermark, bounded chunking, retry/backoff and explicit sync-run state | P1, only after source/provider approval |
| Stage metadata | Optional appended stages/deals/statuses; configured stage lists | Map provider stages to versioned KEY OS state dictionaries; never use external numeric IDs as canonical state | P0 for lifecycle design |
| Custom fields | Provider-defined fields include type, options and value | Import only allowlisted fields with type, validation, sensitivity and owner; no automatic EAV expansion | P1 |
| Staff/org | User list and organization tree; payload may include assigned user by email | Explicit staff identity mapping and quarantine for unmapped users; no silent arbitrary fallback | P0 security requirement |
| Telephony | Create inquiry/property/call; transfer owner; link call to inquiry/property; short IDs | Normalize provider call into interaction and lead intake; dedupe, preserve source and actor attribution | P1 / provider deferred |
| Webhooks | Entity type+ID notifications | Authenticated webhook → dedupe → enqueue → fetch canonical current entity; webhook payload is a signal, not truth | P1 |
| Full sync | Rate-limited entity ID sweeps and bulk fetch | Failed/partial sweep must never trigger mass archive; require complete success and non-empty observed set | P1 |
| Property mapping | Type-specific area/price units, enum room IDs, multiple metro payload shapes, photo flags/resolutions | Canonical typed mapper with unit conversions and raw payload quarantine; missing facts stay null | P0 domain correctness |
| Listing channels | Independent in_ad/in_mls flags and deal_state | Separate property availability, commercial deal status and external publication status | P0 domain boundary |
| Reports | Report API supports create/update/delete | Governed KEY OS analytics read models and curated report definitions; do not expose arbitrary SQL | P1 |
| Document requirements | Third-party workflow example has typed document requirements and lifecycle | Reuse only minimal typed attachment metadata where agency needs it; legal approval and contract handling remain with developer legal team | P2 / narrow |

### 9.1 Source provenance

- Topnlab API manuals are documented in the Victory repository under `.claude/docs/topnlab/`; README says four PDF manuals were converted to Markdown and dated 2026-05-09.
- The Victory repository implements a third-party integration using explicit mappers/importers/jobs/webhooks. It is an implementation reference, not Topnlab source and not an approved code donor.
- The API manual documents request/response semantics but not internal DB schema, authorization model, transaction guarantees or proprietary workflow runtime.
- The Twenty donor remains the pinned private snapshot in `nivsuvorov-wq/Agency-twenty`; license and Enterprise gates remain.

## 10. First-slice acceptance checklist

Before coding the first donor-derived slice, verify these contracts against current source:

1. Contact can have multiple independent leads without accidental merge.
2. Lead create/update/status/assignment use canonical commands and shared `assignment_version`.
3. Assignment and task handoff are accessible only through named authenticated routes with role/action, record scope, CSRF/Origin and BFF checks.
4. Interaction write and next-task creation are atomic and idempotent.
5. Agent sees only permitted lead/task/contact fields through list, detail, search, count, relation, widget and direct-ID paths.
6. Manager sees team workload and can assign/reassign with durable history.
7. Timeline presentation is distinct from immutable audit.
8. Retry/replay does not create duplicate leads, interactions, tasks, history or outbox events.

The second slice acceptance checklist is buyer requirement → selection item → property → showing → feedback → next action, with explicit many-to-many selection records and role-safe related-record navigation.

## 11. Immediate next static audit

The next audit should not be another generic donor survey. It should trace the first slice end-to-end in current KEY OS source and compare each boundary to the donor-derived target:
- Local Admin UI event handlers and rendered controls;
- BFF allowlist, methods, query/body and CSRF behavior;
- Event Core HTTP routes and action authorization;
- principal/session and record scope;
- repository transaction, idempotency, audit and outbox;
- migration/harness coverage and response DTO;
- negative tests for cross-agent direct-ID, list/search/count/relation/widget access.

No runtime tests, PostgreSQL, Actions or browser execution is permitted under the current gate.


## 12. Topnlab domain deepening (2026-12-11)

The public manual/app evidence has now been mapped to exact KEY OS source modules. Important corrections to the initial register:
- Calendar is not absent: separate task/activity/deal calendar read model and explicit meeting/showing event repository exist. Gap is unified agenda and complete manager delegation filters, not missing calendar primitives.
- Showing workflow is not absent: event-purpose, responsible agent, attendees, linked properties, attendance result, optimistic version and reminder jobs exist. Gap is end-to-end feedback/follow-up UX and acceptance.
- Analytics are not merely planned: sales/marketing read models, showing KPIs, agent KPI and notifications exist. Gap is governed metric definitions and report presentation configuration, not raw reporting capability.
- Buyer matching is not a blank slate: requirements, shortlist, property suggestion and status feedback exist. Gap is explainable scoring, feedback history and source/availability freshness.
- PBX ingestion, call recording management, rich new-build catalogue presentation, feed staging/publication moderation and org hierarchy are not established by this source audit.

Detailed source mapping and priorities: `docs/audits/KEY_OS_TOPNLAB_DOMAIN_WORKFLOW_GAP_AUDIT_2026-12-11.md`.


## 13. Buyer journey vertical trace corrections (2026-12-11)

Static trace confirms the candidate already composes the core buyer workflow end-to-end across Event Core and Local Admin. Do not mark buyer matching, calendar/showings, booking or lifecycle as absent.

Concrete implementation priorities:
1. Catalogue pagination: UI first-page limit 100; BFF currently rejects Event Core-supported `offset` and `projectId`.
2. Showing-specific qualitative buyer feedback and next action (distinct from attendance result).
3. Surface/paginate calendar `truncated` result at 500 combined rows.
4. Explain matching score and disclose unscored buyer preferences.

See `docs/audits/KEY_OS_BUYER_JOURNEY_VERTICAL_TRACE_2026-12-11.md`.


## 14. Shared paginated property picker (2026-12-11)

A shared Local Admin property picker is now wired into buyer matching manual shortlist addition, deal booking, and calendar showing creation. It uses authenticated catalogue search with available-only scope, 25-row page size, offset pagination, stale-response sequencing, and selection state independent of the current result page. Calendar supports multiple selections; buyer matching and booking use single selection. Booking carries the selected property's canonical project ID. The three prior eager `limit=100` property reads were removed.

Source implementation only; acceptance remains blocked by the January verification freeze. The main catalogue's project options and browser-history persistence remain follow-up work.

## Current-main status note — 2026-12-24

This file is the initial static donor-to-implementation register and backlog input, not the current implementation inventory or task order. Its maturity labels and source-path assumptions are a 2026-12-11 snapshot. Use KEY_OS_MAIN_IMPLEMENTATION_CATALOG, KEY_OS_MAIN_SOURCE_MANIFEST and Release Control §3C for current main/runtime status. In particular, catalogue and Buyer Matching are now composed in the first CRM runtime; Finance routes, calendar/showing, attachments, deal lifecycle and general workflow execution remain unmounted or deferred as described in those current sources. The donor strategy remains a reference, not an instruction to copy Twenty/Topnlab wholesale.


## Current-main notification/reminder boundary — 2026-12-24

The donor table's “notifications/reminders — Partial” row is a donor-to-source comparison, not a current user-facing capability statement.

- `crm-notification-repository.mjs` exists as source but is not composed in the active first-slice runtime; Event Core CRM HTTP and Local Admin BFF/server/app have no notification route or inbox UI.
- Its calendar/workflow/receipt query dependencies are outside active manifest 001–025: calendar 035/036 and workflow 032 are deferred; `key_notification_receipts` has no active migration definition.
- The worker's `calendar.meeting_reminder.v1` handler is registered, but calendar producer/runtime is not composed and the handler writes only an in-app row to deferred migration 036. No email/push provider adapter or external delivery exists.
- **Current disposition:** notification source present / not mounted / schema incomplete; reminder handler registered in source / no active producer / no active schema; no user-facing inbox or external delivery. Keep this as dormant source, not a shipped notification feature.

# KEY OS — donor implementation master roadmap (Twenty + Topnlab)

**Status:** owner-review baseline; strategic sequencing proposal, not deployment approval.  
**Product:** KEY OS only. Twenty is the primary platform/CRM architecture donor; Topnlab is the real-estate domain donor. Neither is embedded as a runtime or built as a parallel product.  
**Current implementation branch:** `feature/key-os-phase2-won-milestone-ui` (source-only continuation; PR #151 is historical context, not the current branch head). All source-presence claims below are static-review claims unless an acceptance gate explicitly says otherwise.
**Readiness control index:** see [`KEY_OS_MASTER_READINESS_AND_IMPLEMENTATION_CONTROL_2026-12-12.md`](KEY_OS_MASTER_READINESS_AND_IMPLEMENTATION_CONTROL_2026-12-12.md) for the consolidated audit status, required release scope, implementation work packages, dependencies and acceptance gates.

## 1. Executive decision

The agreed development strategy is donor-first: use Twenty as the primary source of platform architecture and proven CRM behavior, use Topnlab for real-estate domain behavior, and make KEY OS the single integrated product. This is not a reference-only relationship. For every capability, inspect the donor's actual implementation, compare it with KEY OS migrations/API/repositories/UI, then retain, adapt or replace the corresponding KEY OS implementation. Existing good KEY OS code stays; missing or weaker mechanisms are transferred as compatible behavior and schema migrations rather than reinvented.

The repository's existing licensing decision remains binding: do not copy AGPL-covered Twenty source into the closed KEY OS codebase or add a Twenty runtime/package dependency. Transfer architecture, data contracts, interaction patterns and behavior through independently implemented compatible code and migrations. This is a legal boundary on source reuse, not a reason to reduce Twenty to a passive inspiration/reference.

The next phase must not be another architecture rewrite or a feature-by-feature clone of either donor. It must be a controlled donor-transfer and completion program:

1. **Transfer and stabilize the platform foundation** — compare each CRM capability against Twenty's actual implementation, preserve existing KEY OS foundations and close only proven transfer gaps.
2. **Finish the agency's actual sales workflow** — inquiry, qualification, showing, booking and signed contract, reusing current domain records and adapting Topnlab domain distinctions.
3. **Close only high-value gaps** — secure files, data import/export and selected property publication / provider integrations when their real source and business rules are approved.
4. **Improve management and team operations** — permission matrix, team structure and configurable reporting only after actual use and metrics are stable.
5. **Keep speculative infrastructure frozen** — especially a generic workflow engine, AI document review, broad service-case model, telephony platform and app marketplace.

This roadmap replaces the fragmented sequence of donor-specific task lists as the **program-level priority order**. Existing detailed design documents remain technical references; they do not override the phase gates below.

## 2. What the donor audits actually taught us

### Twenty — primary platform donor for KEY OS

| Finding | What it means for KEY OS | Decision |
|---|---|---|
| Metadata-driven objects, typed fields and relations are already present in KEY OS | The hybrid model is right: fixed relational tables for critical business aggregates; metadata for extension and presentation | Preserve; no generic EAV rewrite |
| Saved views, table/Kanban/calendar, nested filters, sorting/grouping and workspace restoration are substantially represented | The next gap is end-to-end coverage, permissions, UX and acceptance—not rebuilding the list engine | Validate existing implementation across objects |
| Record pages and widgets have persistence/configuration foundations | Schema presence is not proof of a complete page-builder UX | Verify useful widgets and role-aware record pages; avoid a general page-builder project |
| Global search, tasks, calendar, interactions and timeline foundations exist | These should behave as one coherent workspace | Validate relevance, coverage and navigation |
| Twenty's permissions are deeper than the currently proven KEY OS matrix | UI hiding is not security; record/action scope must be enforced server-side | Build and test a real agency permission matrix |
| Twenty has a mature workflow model, but KEY OS has accumulated many workflow contracts without proven end-to-end handler execution | We risk investing in infrastructure before proving a need | Freeze generic workflow expansion; no second queue/worker/runtime |
| Twenty import/export and connected email/calendar are useful patterns | They are not yet a demonstrated first-release requirement | Candidate later; select a provider/source before integration |
| Twenty's app marketplace and enterprise/multi-tenant features do not match the first agency product | Copying them adds cost without improving the agency's daily work | Explicitly out of scope |

### Topnlab — borrow the real-estate operating model and data distinctions

| Finding | What it means for KEY OS | Decision |
|---|---|---|
| Buyer/order, property and service request are distinct business records | KEY OS already represents the core buyer/property path; service cases are not a reason to overload leads or tasks | Keep current core; service cases conditional |
| Sales stage, business outcome and archive state are separate dimensions | One overloaded status field will corrupt funnel reporting and ownership | Preserve distinct lifecycle dimensions; finalize only approved transitions |
| Owned property, publication listing, partner inventory and parser/comparable are not the same thing | KEY OS catalogue is not an MLS or external inventory integration | Keep separate bounded contexts |
| Publication uses per-channel identifiers, status, sync health and reconciliation | This is a genuine future domain gap if publication is in product scope | Avito is selected as a future first channel but explicitly deferred by owner |
| Provider call records carry provider IDs, direction, answer state, timestamps and recording references | A manually logged phone interaction is not a synchronized PBX call | Wait for a provider decision; then add a narrow call ledger/integration |
| Team structure, departments and permission sets exist in Topnlab | KEY OS has basic roles, but should model the actual agency rather than clone a vendor hierarchy | Map actual roles/reporting lines before schema |
| Reports are configurable, but KEY OS already has fixed operational analytics | The current gap is report configuration, not another analytics backend | Stabilize metric definitions first |
| Import/export and batch API patterns are valuable | A controlled import pipeline is a likely high-value gap, but needs canonical IDs and deduplication rules | Candidate after core workflow validation |

## 3. Current KEY OS baseline — avoid duplicate implementation

| Capability | Baseline from source audit | Roadmap treatment |
|---|---|---|
| Contacts, leads, assignment, buyer requirements and shortlist | Buyer Matching v2 is source-integrated across the existing repository, SQL ranking, Event Core routes, BFF and Local Admin; independent SQL/JS parity + migration fixtures are wired but NOT_RUN | Do not rebuild matching. Execute approved disposable-PostgreSQL and browser acceptance; measure SQL query plans; resolve shortlist/showing policy gaps before adding new domain fields |
| Developers → projects → properties and canonical booking | Existing domain model and booking foundation | Preserve canonical inventory and booking references |
| CRM workspace, saved views, nested filters, list modes and history restoration | Substantial implementation exists; runtime/permission coverage remains to prove | Acceptance and gap closure, not rewrite |
| Record pages, widgets, custom fields and relations | Metadata and configuration foundations exist | Verify per-object UX and access control |
| Global search, tasks, interactions, calendar and timeline | Existing primitives; showing extension uses calendar event + linked interaction/task | Complete acceptance and workflow usability |
| Showings and post-showing follow-up | Showing-specific implementation and query-driven follow-up reminders exist in source | Validate operational flow and reporting |
| Sales/Marketing/Operations/Finance/Agent analytics | Existing read models and metric dictionary exist | Correctness, consistency and acceptance; no duplicate analytics subsystem |
| Durable workflow contracts and queue | Large set of contracts exists; generic CRM workflow handler was not proven operational | Freeze; audit whether any current code is needed before further investment |
| Documents / handoff | Local Admin deal-card UI → BFF (85 explicit CRM patterns) → Event Core → repository → migration 066 manual per-deal register is source-wired; migration 061 lifecycle handoff also present; tests/browser/PostgreSQL and production storage remain unverified | Preserve the narrow manual V1 register and existing attachment pipeline; no templates, in-house legal approval, OCR or lifecycle blocking |
| Signed contract / won outcome | Lifecycle evidence and manager-only confirmation source changes exist; migration and acceptance remain open | Keep manager confirmation as a sales milestone based on developer status/evidence; do not make manager legal review of every file a prerequisite |
| Publication / Avito, partner inventory, PBX calls, service cases, import/export | Not established as complete operational capabilities | Prioritized future gaps, each gated by a concrete business/provider decision |

## 4. Ordered implementation program

### Phase 0 — Program control and source-of-truth baseline

**Goal:** one accurate view of what is already implemented, what is only designed, and what is missing.

Work:
- Keep this document as the program-level roadmap and maintain one row per capability in a status register.
- Reconcile PR #151 source against the existing detailed audits; classify each item as `source-present`, `partial`, `design-only`, `not-found`, `runtime-verified` or `deferred`.
- Stop appending speculative design sections to the old roadmap without changing the priority order here.
- Record tests, Actions, PostgreSQL, browser and migration evidence separately; never infer runtime readiness from source files.

Exit gate:
- Every Phase 1/2 capability has an owner, current source paths, known dependencies and an acceptance definition.
- No unresolved duplicate entity or competing source-of-truth remains in the selected core journey.

### Phase 1 — Stabilize the CRM foundations inherited from Twenty

**Priority: P0 — before new broad modules.**

1. **CRM workspace and saved views**
   - Verify leads, contacts, tasks and deals across table/list modes; verify saved filters, nested AND/OR groups, sorting, grouping, pinned/selected columns and calendar/Kanban where supported.
   - Verify legacy saved-view compatibility and manager/agent record scope.
   - Validate empty/error/loading states, deep links, browser back/forward and stale-request behavior.
2. **Record pages and metadata**
   - Verify record detail, related records, timeline, widgets, custom fields and relation metadata for actual agency objects.
   - Confirm that manager layout/configuration changes cannot overwrite newer versions and that agents see only permitted fields/actions.
   - Do not build a universal page builder unless a concrete operator task cannot be completed with the current layout model.
3. **Global search and navigation**
   - Verify object coverage, access scoping, useful ranking, keyboard navigation and deep links.
4. **Permissions and audit**
   - Define the actual first-agency matrix: owner/admin, manager, agent (and finance role only if currently in product scope).
   - Test object access, record scope, field visibility/editability and named actions on the server.
   - Confirm audit trail distinguishes machine events, human notes and customer interactions.
5. **Tasks, calendar and timeline**
   - Use Twenty's Activity/Task/Calendar/Timeline patterns as the donor baseline: reusable target relations, unified activity loading, event composition, pagination and record-linked history.
   - Transfer missing behavior into existing KEY OS records; keep one calendar, one task aggregate and one interaction/timeline model. Do not create a second generic activity store.

Exit gate:
- Full server unit suite and PostgreSQL acceptance pass on a supported runner.
- Browser acceptance covers the daily agent and manager workflows.
- No cross-agent data leakage; no critical navigation or saved-view regressions.
- Migrations are reviewed and applied only through an explicitly approved environment procedure.

### Phase 2 — Complete the agency's core sales journey

**Priority: P0 — the product's central business value.**

Canonical journey:
`Заявка → Квалификация (КЭВ и финансовый контекст внутри) → Встреча/показ → Бронирование → Сделка`.

1. **Lead qualification**
   - Keep qualification and financial context together; preserve buyer-stated, confirmed and unknown values.
   - No financial score, automatic rejection or duplicate qualification entity.
   - Verify ownership/assignment, manager reassignment and audit history.
2. **Showing**
   - One calendar event represents one client meeting/showing and may include multiple projects/properties.
   - Attendance, result, linked interaction and next task must be clear and auditable.
   - The key funnel milestone is showing; do not create a second showing aggregate.
3. **Booking and transaction**
   - Booking remains distinct from contract signing.
   - Keep `key_deals` as canonical booking and the existing append-only lifecycle as transaction progression.
   - Manager-confirmed signed contract is the `won` milestone; registration/completion remains a later operational measure.
4. **Document handoff — not an in-house legal workflow**
   - The agency works with developers whose legal teams prepare and process transaction documents. KEY OS must not duplicate that legal department or build a legal-document approval platform.
   - Keep the existing append-only lifecycle for deal-wide milestones (migration 061), and use the manual per-deal document register (migration 066) for exact document items. V1 item states are `needed → requested → received → handed_off → acknowledged`; items are manually created, may have a responsible employee and due date, and link only to existing clean deal attachments. No global taxonomy/templates are seeded and missing items do not block signing, registration or completion. `registration` remains distinct from `completed`; KEY OS records agency-side/developer-reported progress and does not perform legal registration.
   - Keep the existing attachment capability only for files the agency genuinely needs to receive or retain. If files are uploaded, private storage, server-side content validation, malware scanning, integrity checks and scoped access remain mandatory; never make quarantined files available.
   - Manager confirmation of a signed contract records the business milestone and may reference evidence/status received from the developer. It is not a legal review of the document. Do not require a separate manager approval of every uploaded document unless a real agency control need is demonstrated.
   - Do not collect or retain passports, bank statements or other sensitive documents merely because the developer's legal team needs them. Define the minimum agency copy, lawful purpose, access and retention before enabling such collection.
   - No AI/OCR review, legal drafting, e-signature or separate document workspace in V1.
5. **Sales reporting**
   - Verify funnel conversion and cohort definitions from canonical events.
   - Keep won separate from operational completed; avoid double counting leads with multiple bookings.

Exit gate:
- An agent can take a real test lead through qualification, showing, booking and developer document handoff, with ownership and timestamps visible.
- A manager can confirm the signed-contract milestone from an authoritative developer update or retained evidence; this is a sales-control action, not legal document review.
- Sales analytics reflect the same canonical events as the CRM; tests prove no booking or file upload alone creates won.

### Phase 3 — Data quality and one approved external channel

**Priority: P1 — start only after Phase 1 and Phase 2 gates.**

1. **Import/export**
   - Choose the first real source (existing spreadsheet, legacy CRM or other named system).
   - Define canonical external IDs, field mapping, preview, validation, duplicate detection/merge policy, idempotent upsert, row-level errors, permissions and audit.
   - Start with a controlled one-time or repeatable import; do not build a generic ETL platform.
2. **Property publication**
   - Owner selected Avito as a future first channel, but explicitly deferred implementation.
   - Before activation, define property × channel-account identity, external listing ID, per-channel state, sync attempts/errors, field ownership, media/consent rights, idempotent upsert and reconciliation.
   - Keep owned inventory separate from partner inventory and parser/comparable data.
   - Do not add credentials, feed generation, Avito adapters or publication UI until the owner reopens this phase.
3. **Provider call history**
   - Conditional on selection of a PBX/telephony provider.
   - Only then define webhook receipt, provider call ID, deduplication, call direction/status/timestamps, recording reference, retention/consent and lead/property linking.
   - Do not treat a manual phone interaction as a provider-synchronized call.

Exit gate:
- One selected source/provider works end-to-end with retry, idempotency, observable errors and reconciliation; no general integration platform is introduced.

### Phase 4 — Management scale and optional domain extensions

**Priority: P2 / conditional.**

- **Team hierarchy:** map real reporting lines, teams, manager scope and reassignment rules first; add only the minimum hierarchy required by access and reporting.
- **Configurable reports/dashboards:** only after managers use and approve stable metric definitions; reuse existing analytics read models and widget infrastructure.
- **Service requests:** add a distinct service-case aggregate only if the agency confirms mortgage/legal/post-sale service management is part of the product scope.
- **Legal entities/signers/extended identity:** add only when a real transaction requires them; apply strict field-level access and retention for sensitive personal data.
- **Document templates/numbering:** only after transaction checklist, legal requirements and template ownership are known.
- **Email/calendar provider sync:** only after provider selection and a real daily workflow justify mailbox/calendar synchronization.

Exit gate:
- Each optional capability has a named user, recurring workflow, data owner, permission model and measurable benefit before schema or UI is approved.

## 5. Frozen scope — do not build now

- Generic workflow-engine features (branches, loops, waits, arbitrary HTTP/code actions, provider catalog expansion) until a concrete agency process cannot be served by simple domain logic.
- A second queue, event bus, scheduler, CRM core, analytics subsystem, calendar, task store or document store.
- In-house legal processing, legal-document approval queues, AI contract review, OCR and automatic legal-document classification.
- Avito integration until the owner explicitly reopens the deferred channel work.
- Partner inventory/parser/comparable data without a named source and freshness/ownership rules.
- Telephony synchronization without a selected PBX/provider.
- Service cases, broad legal-party records and passport/bank/child data without approved product scope.
- Twenty app marketplace, multi-tenant workspace architecture and Enterprise-only dependencies.
- Topnlab/ Twenty source code or runtime embedding; adapt patterns independently within the existing KEY OS architecture and licensing boundary.

## 6. Workstream status and next concrete actions

| Workstream | Current status | Next action |
|---|---|---|
| Program roadmap | Donor audits exist; previous roadmap has become a long append-only implementation log | Use this document for priority decisions; preserve detailed docs as evidence |
| Twenty CRM parity | Substantial source foundations, runtime acceptance incomplete | Phase 1 acceptance matrix and test execution |
| Topnlab agency domain | Core buyer/property journey represented; optional domain gaps identified | Phase 2 core journey acceptance |
| Workflow runtime | Persistence/contracts are extensive; generic handler execution not established and may be overbuilt | Freeze; do not add more runtime code |
| Signed contract / document handoff | Signed-contract rule, lifecycle handoff (migration 061) and manual per-deal document register (migration 066) are source-present; due-date parsing defect corrected and regression test authored; tests and PostgreSQL/browser acceptance remain unverified | Keep manager-confirmed signing and developer-owned legal processing; verify the register in the approved PostgreSQL/browser acceptance phase. CI remains prohibited by the owner instruction; do not alter lockfiles or trigger workflows as a workaround |
| Avito/publication | Designed and selected as future channel, explicitly deferred | No implementation until owner reopens |
| Import/export | Clear candidate gap; source and dedup rules not selected | Defer until Phase 3 source is named |
| PBX/calls | Provider call ledger not established | Wait for provider decision |
| Service cases | Conditional scope gap | No action until owner decision |

### Immediate next 3 work packages

1. **WP-01 — PR #151 implementation inventory and acceptance matrix.** Reconcile each changed capability against current source and donor evidence; list exact unit, PostgreSQL and browser tests still missing. Do not add features during this pass.
2. **WP-02 — Phase 1 stabilization.** Run the supported test suites, resolve CI/runner visibility, complete PostgreSQL acceptance and browser acceptance for CRM workspace, views, record pages, permissions, search, tasks and calendar.
3. **WP-03 — Phase 2 business journey acceptance.** Walk a test lead through qualification → showing → booking → signed contract; verify analytics and attachment security. Only fix gaps found by this walkthrough.

**Do not begin Phase 3 until WP-01–WP-03 gates are met.**

## 6B. WP-02 static audit checkpoint — CRM saved views, filters and permissions

Static source audit: `docs/research/KEY_OS_CRM_FOUNDATION_SAVED_VIEWS_FILTERS_PERMISSION_AUDIT_2026-12-12.md`.

- Existing backend foundation retained: personal/shared saved views, personal and agency-wide defaults, recursive AND/OR filters (depth 4, 16 total groups, 32 filters), parameterized SQL, static field adapters, custom-field role visibility, mandatory record scope and scoped related-record predicates.
- No replacement filter engine or new entity is required.
- **Source fix committed:** Local Admin now stores the complete root `nestedFilterGroups[]` array; loads all sibling groups from a saved view; renders, applies, moves and deletes root/nested groups; snapshots/restores the full array; and saves/queries the full filter tree rather than truncating to the first group.
- **Regression source test updated:** `apps/local-admin/tests/local-admin.test.mjs` now asserts full-tree load/save/query/render/delete wiring and rejects the former single-root serialization pattern.
- Manager record scope remains agency-wide; the defaults schema has no team/branch identifier. Do not claim branch-level isolation.
- Saved-view and record-scope repositories currently allow only `agent` and `manager`; `admin` and `operations` remain denied by default pending explicit role-matrix approval.
- Existing backend tests cover normalization, SQL parameterization, scope preservation and multi-root persistence. The Local Admin test is source-contract coverage. **None of these tests have been executed** because GitHub Actions are unavailable due to usage limits; PostgreSQL/browser acceptance remains pending.

**Next:** continue static audit of record pages, metadata-driven fields, relations and role-aware layout. Do not rebuild existing subsystems or claim runtime verification.

## 6A. WP-01 inventory checkpoint — 2026-12-12

Static inventory completed and recorded in `docs/research/KEY_OS_PR151_IMPLEMENTATION_INVENTORY_AND_ACCEPTANCE_MATRIX_2026-12-12.md`.

- Current PR #151 inventory: 88 changed files, 443 commits, 11,516 additions and 157 deletions; draft/open/unmerged.
- 16 SQL migrations: 045–053 are workflow infrastructure; 054–055 are showing; 056 is signed-contract evidence schema; 057 is calendar; 058–059 are attachment scan/review; 060 makes signed-contract file evidence optional.
- Showing/follow-up/reporting changes are product-aligned and reuse existing calendar/task/notification/analytics primitives.
- Signed-contract flow has been corrected to manager-confirmed developer status + signed date, with optional file evidence. The source includes the technical scan path and deal-page attachment controls; production S3/ClamAV provisioning and end-to-end/browser acceptance remain unverified.
- Workflow infrastructure is substantial but not operational: the background worker does not register `crm.workflow.execute.v1`, no generic end-to-end runner is connected, and no live provider/KMS integration is present. Freeze further expansion and make an explicit scope/split decision for migrations 045–053.
- The current head's pull-request workflow-run lookup returned no runs. No unit suite, PostgreSQL acceptance or browser acceptance was executed in this checkpoint.

**Current program status:** WP-01 static inventory and scope correction are complete. Next is WP-02 validation of the CRM foundation and showing flow. WP-03 validates developer handoff and manager-confirmed signing; private file security is a separate acceptance gate only for documents the agency elects to retain. No new donor feature work is authorized before these gates.

## 6C. WP-02 static audit checkpoint — record pages, fields and relations

Static source audit recorded in `docs/research/KEY_OS_CRM_RECORD_PAGES_FIELDS_RELATIONS_AUDIT_2026-12-12.md`.

- Existing record-page layout, widget registry/config, metadata-field and relation subsystems are retained; no replacement subsystem is justified.
- **Source defect fixed:** `record-page-layout-repository.mjs` read and normalized `widget.instanceId` but its allowed-key validator rejected it. It now allows exactly `key`, `roles`, and `instanceId`; arbitrary widget properties remain rejected.
- Regression source test added for stable instance ID acceptance and rejection of unknown widget properties. Existing layout tests also cover repeated widget types and unique IDs.
- Confirmed server-side controls: manager-only layout/configuration mutations; active manager/agent reads; object-scoped widget registry; role-filtered rendering; custom-field visibility on reads/writes; agent custom-field values limited to owned leads; relation read/write requires visibility of both linked records.
- No new storage or object model is needed. Preserve canonical records, current custom-field value store and record-relations table.
- No Node/PostgreSQL/browser tests were executed because GitHub Actions are unavailable due to usage limits.

**WP-02 next:** review API-to-repository-to-SQL wiring and acceptance coverage for object field presentation, widget instance configuration and relation cardinality; then proceed to tasks/calendar/interactions foundation. Runtime verification remains pending.

## 7. Definition of done for any donor-derived feature

Every implementation proposal must include:
1. Donor evidence: exact capability and behavior worth retaining.
2. KEY OS evidence: current repository, migration, route and UI status.
3. Gap: specific user-visible failure or missing operational capability.
4. Smallest adaptation: reuse existing KEY OS entities and primitives.
5. Scope boundary: what is deliberately not being copied.
6. Acceptance: unit, PostgreSQL, permission/security, browser and migration evidence as relevant.
7. Roadmap update: status, commit/PR, unresolved risks and next dependency.

If no concrete gap or user outcome can be demonstrated, do not implement it.

## 8. Evidence and limits

This roadmap synthesizes:
- `KEY_OS_FULL_DONOR_CAPABILITY_AUDIT_2026-12-11.md`
- `KEY_OS_TWENTY_ENGINEERING_AUDIT_2026-12-11.md`
- `KEY_OS_TOPNLAB_DOMAIN_CAPABILITY_AUDIT_2026-12-11.md`
- `KEY_OS_TOPNLAB_DOMAIN_API_DEEP_AUDIT_2026-12-11.md`
- `KEY_OS_DONOR_ALIGNMENT_AUDIT_2026-12-12.md`
- `KEY_OS_TWENTY_FEATURE_TRANSFER_PLAN_2026-12-09.md`
- `KEY_OS_TWENTY_CAPABILITY_PARITY_REGISTER_2026-12-10.md`
- Existing agency workflow, showing, metric and signed-contract documents.

Evidence is static source/documentation review. No fresh full test suite, GitHub Actions, PostgreSQL migration, browser acceptance, provider integration or production deployment was run while writing this plan. PR #151 must not be represented as production-ready.


## 6D. Owner-authorized donor-first implementation checkpoint — multi-property showings

**Strategy correction:** this roadmap now records the owner's explicit decision that Twenty is the primary platform/CRM donor, not merely a passive reference. Donor implementation is the default development method: inspect Twenty's concrete source, map it to KEY OS, and adapt missing behavior through KEY OS code and migrations. The existing prohibition on copying AGPL-covered source or embedding Twenty remains in force.

**Twenty source snapshot reviewed:** `twentyhq/twenty@2742dd438930cf0ebd5e4e971b8d23e93f57dd7c`.
Reviewed Activity/Task/Calendar/Timeline implementation paths include:
- `packages/twenty-front/src/modules/activities/tasks/components/TaskGroups.tsx`
- `packages/twenty-front/src/modules/activities/tasks/components/TaskRow.tsx`
- `packages/twenty-front/src/modules/activities/tasks/hooks/useTasks.ts`
- `packages/twenty-front/src/modules/activities/calendar/components/CalendarEventComposerFields.tsx`
- `packages/twenty-front/src/modules/activities/timeline-activities/components/TimelineCard.tsx`
- `packages/twenty-server/src/engine/core-modules/calendar/timeline-calendar-event.service.ts`

**Confirmed KEY OS gap:** the existing calendar event was linked to one lead/contact and attendees, but had no canonical relation to one or more property records. The existing catalogue already owns `key_projects` and `key_properties`; the event composer did not allow selecting several properties. This prevented one client showing from accurately representing a route across multiple apartments or ЖК.

**Implemented in PR #151 source (static, not runtime-verified):**
- Added migration `057_calendar_event_properties.sql`, a junction table from existing calendar events to canonical properties, with a database guard that only showing events may have property links.
- Extended the existing calendar-event repository to read, create, update and audit multiple property links transactionally. No `key_showings` aggregate or duplicate property catalogue was created.
- Extended the existing property catalogue list projection with the project name.
- Extended the existing calendar HTTP create contract to accept `propertyIds`.
- Extended the Local Admin calendar composer with multi-select property targets and displayed selected property labels on calendar events.
- Added source-contract test `crm-calendar-event-properties.test.mjs`.

**Verification boundary:** source files were written to the branch and read back through GitHub. No test, GitHub Actions, PostgreSQL migration, browser or runtime execution was performed; Actions remain blocked by usage limits. Migration 057 has not been applied to any database.

**Next donor-transfer slice:** compare Twenty's Task/Activity target and task-list behavior with KEY OS's existing task assignment and record-page widgets. First determine what is already present in the current UI and transfer only proven gaps; do not create a generic Activity table or replace the canonical task aggregate.


## 6E. Twenty Activity/Timeline donor transfer — calendar event projection

Audit report: `docs/research/KEY_OS_TWENTY_ACTIVITY_TASK_CALENDAR_TIMELINE_TRANSFER_AUDIT_2026-12-12.md`.

- Inspected Twenty's Activity target model, task hooks/rows, calendar composer, timeline calendar-event service, timeline hook and paginated timeline UI at the pinned donor snapshot.
- Confirmed KEY OS's lead timeline previously included interactions and selected task/lead audit events, but not calendar events as first-class timeline entries.
- Extended the existing `timeline-scope-repository.mjs` projection with canonical calendar events and property/project targets. Preserved agent/current-lead-owner SQL scope and existing cursor pagination; no new timeline/event store.
- Updated the existing lead timeline UI to display meeting/showing purpose, status, location and selected properties.
- Added source-contract test `timeline-calendar-event-projection.test.mjs`.
- **Verification:** static source review only. Tests and Actions were not run; migration 057 is not applied; runtime and browser behavior remain unverified.

**Next work package:** compare Twenty's permission/record-visibility enforcement with KEY OS's existing record-scope, field-visibility, relation-scope and action-authorization code. Produce an explicit gap matrix and acceptance coverage; do not broaden roles, agency/team scope or manager/agent permissions without approved policy.


## 6F. Task and interaction donor comparison — retain existing implementation

Audit report: `docs/research/KEY_OS_TWENTY_ACTIVITY_TASK_CALENDAR_TIMELINE_TRANSFER_AUDIT_2026-12-12.md` (sections 7–8).

- Compared Twenty's `TaskGroupsContent`, `TaskList`, `TaskRow`, `useTasks` and `useCompleteTask` with KEY OS task record browser and mutation path.
- Confirmed KEY OS already has table, Kanban and calendar task views, status lanes, task record navigation, due-date/priority display, completion/cancellation actions, scoped record reads and an owner-approved transition/concurrency contract.
- Compared Twenty's generic Activity model with KEY OS's `recordInteractionAndCreateTask` command. KEY OS already creates an interaction and its next task atomically and idempotently, and validates showing-linked interactions against the canonical calendar event and lead/contact.
- **No new task/interaction code was justified.** The current task and interaction aggregates are retained; no generic Activity table or duplicate status engine is added.

**Next work package:** compare Twenty's global search implementation with KEY OS's current search repository, API, ranking, access scope and UI. Preserve server-side visibility; identify only high-value gaps in searchable objects, relevance, keyboard navigation and deep links.


## 6G. Twenty permission-model donor audit — preserve current scope, no policy expansion

Audit report: `docs/research/KEY_OS_TWENTY_PERMISSION_MODEL_TRANSFER_AUDIT_2026-12-12.md`.

- Inspected Twenty's role service, object permission service, field permission service, row-level permission predicate service, related-record-path service and role-permission UI.
- Confirmed Twenty separates role flags, per-object CRUD, field read/update and optional row-level predicate groups. Related-record paths are Enterprise/entitlement-gated and are not a dependency candidate for KEY OS.
- Mapped these layers against KEY OS's SQL record scope, custom-field visibility/write checks, both-endpoint relation visibility, widget role allowlists and named action authorization.
- **No permission code was changed.** The current manager/agent boundary, agency-wide manager scope and default denial for admin/operations remain unchanged. A generic RLS/policy engine would encode unresolved role and team rules and is not justified yet.

**Next donor-transfer work package:** compare Twenty's record-page/command-menu navigation and deep-link restoration with KEY OS's existing URL state, saved workspace state and record-page layouts. Reuse the current router/state model; do not introduce a parallel navigation system.


## 6H. Twenty global search donor transfer — include canonical interactions

Audit report: `docs/research/KEY_OS_TWENTY_GLOBAL_SEARCH_TRANSFER_AUDIT_2026-12-12.md`.

- Inspected Twenty's authenticated search resolver, metadata-driven SearchService, search argument contract, search ranking/cursor patterns and command-menu search entry point.
- Confirmed KEY OS already has parameterized cross-object search, agent/manager SQL visibility predicates, query normalization, debounce, stale-request protection, Ctrl/Cmd+K, Escape, arrow-key navigation, Enter selection and deep links.
- **Confirmed gap fixed:** canonical interactions were absent from global search.
- Extended the existing search CTE to search interaction contact identity, channel, direction, outcome and notes under the same lead-owner visibility predicate. Added the result label and deep link to the existing interactions record browser.
- Added source-contract test `crm-global-search-interactions.test.mjs`.
- Kept the explicit canonical-object search union. Generic metadata-driven search, FTS/ranking and cursor pagination remain candidates only after actual data volume/use demonstrates the need.

**Verification:** static source review only. No tests, Actions, PostgreSQL query plan, browser or load testing were performed.

**Next work package:** compare Twenty's record-page/command-menu navigation and deep-link restoration with KEY OS's existing URL state, saved workspace state and record-page layouts. Reuse the current router/state model; do not introduce a parallel navigation system.



## 6I. Twenty record navigation donor transfer — catalogue deep links

Audit report: `docs/research/KEY_OS_TWENTY_RECORD_NAVIGATION_TRANSFER_AUDIT_2026-12-12.md`.

- Inspected Twenty's contextual record-index/record-show command menus and its navigation engine commands at the pinned donor snapshot.
- Confirmed KEY OS already has a user-scoped History API snapshot, lead/object deep links, saved-view restoration, popstate handling and keyboard-accessible global search. No parallel router or command-menu framework is justified.
- **Confirmed gap fixed:** global-search navigation to developer/project/property records did not write a catalogue route; manual catalogue row selection did not update browser history; reload reset the selected record to the first row.
- Extended the existing catalogue URL state with validated selected-record and query parameters; catalogue search results and manual selection now create restorable history entries; reload preserves the selected record when present in the result set.
- Added source-contract test `crm-catalog-navigation.test.mjs`.
- **Verification:** static source read-back only. Test not executed; Actions remain blocked by usage limits; browser/runtime acceptance remains pending.

**Next work package:** inspect Twenty's file-storage/upload architecture against KEY OS's existing attachment aggregate and trusted scanning lifecycle. This historical implementation note is superseded by the single-agency developer-handoff decision above: retain secure upload → quarantine/scan → trusted available state when the agency has a legitimate file-retention need; manager confirmation records the sales milestone and is not a mandatory legal review of every file. Do not introduce OCR/AI review, another document store or a second attachment aggregate.


## 6J. Twenty file-storage donor audit — preserve the KEY OS attachment aggregate

Audit report: `docs/research/KEY_OS_TWENTY_FILE_STORAGE_TRANSFER_AUDIT_2026-12-12.md`.

- Inspected Twenty's pinned file-upload, upload-target, completion, file-storage and file-serving services.
- Reusable donor patterns: server-owned pending file identity, short-lived upload targets, exact size verification, server-side content sniffing, sanitization of active content, server-computed SHA-256, storage-driver abstraction and signed downloads.
- Confirmed KEY OS already has a stronger domain-specific parent-scoped attachment aggregate, idempotent upload intent, private S3 quarantine key, short-lived encrypted upload URL, append-only audit and clean-state gates for downloads and signed-contract confirmation. Keep it; do not copy Twenty's generic FileEntity/storage subsystem.
- **Critical gap confirmed:** KEY OS upload completion currently verifies only object existence/size and changes state to `quarantined`. No inspected scanner, content-read/hash/sniff, quarantine promotion or scan-result transition can make the attachment `available`. The deal lifecycle correctly rejects signed-contract evidence until clean scan, server SHA-256 and scan timestamp exist.
- Twenty's generic upload path does not itself provide malware scanning or legal manager approval. Its MIME sniffing/sanitization is not an antivirus substitute.
- Historical scope note superseded: technical security checks remain mandatory for retained uploads; manager review is optional internal completeness control, not legal approval and not a default prerequisite for signed-contract confirmation. AI/OCR/document understanding stays deferred.

**Decision:** do not mark attachments available through a browser command, manual SQL or a fabricated clean result. Do not write a fake scanner. Before implementing the clean-state transition, select/provision the actual malware-scanning service/runtime; then add server-only read/stream, content sniffing, server SHA-256, scanner invocation, fail-closed error handling, private quarantine-to-blob promotion and append-only scan audit. Downloads and contract confirmation remain gated on `available`.

**Verification:** static source inspection only. No storage bucket, scanner, database, test, Actions, browser or deployment validation was performed.

**Historical next work package — completed at source level:** the scanner/runtime boundary and quarantine → verified-clean → available lifecycle were subsequently implemented inside the existing attachment repository/storage adapter. Production S3/ClamAV provisioning and end-to-end acceptance remain pending. No new document aggregate, workflow engine, queue or AI review layer was introduced.



## 6J. Twenty file-storage donor transfer — secure attachment lifecycle

Audit report: `docs/research/KEY_OS_TWENTY_FILE_STORAGE_ATTACHMENT_TRANSFER_AUDIT_2026-12-12.md`.

- Inspected Twenty's provider-neutral storage-driver interface, validated storage wrapper, S3 conditional move, pending-upload isolation, completion verification, MIME sniffing, SVG sanitization, checksum handling and stale-upload cleanup.
- Confirmed KEY OS already has migration 034, canonical attachment repository, authenticated attachment routes and a disabled-by-default private S3-compatible adapter. No second attachment aggregate or document store is needed.
- Confirmed the signed-contract file lifecycle is incomplete: completion checks only object existence/size and marks the record quarantined; there is no server-side content read/MIME sniff/SHA-256 path, trusted malware scanner, quarantine-to-final promotion or clean-to-available transition. Download expects the final `blob` key, while upload targets `quarantine`.
- Confirmed storage deletion currently occurs inside the metadata DB transaction before commit; a later SQL failure could leave a metadata row pointing to a deleted object. Move this to a retryable cleanup/outbox path.
- **Targeted hardening implemented:** the existing S3 adapter now accepts only exact canonical UUID-based `blob`/`quarantine` object keys for HEAD and DELETE; traversal, foreign prefixes and arbitrary suffixes are rejected before the SDK is called.
- Added source-contract test `s3-compatible-attachment-storage.test.mjs`. No test was executed; Actions remain blocked by usage limits.
- Twenty's inspected upload completion does content sniffing and SVG sanitization but is not an antivirus scanner. KEY OS must retain a separate trusted malware-scanning gate.
- No provider, scanner, worker, migration, deal UI or production configuration was added. AI/OCR remains deferred.

**Next work package:** finish the existing attachment lifecycle after selecting the private storage and malware-scanning providers: server-side read/stream and content identity, conditional quarantine promotion, scanner-bound clean transition, retryable deletion/cleanup, then the existing deal-page upload/review UI. Keep the feature disabled until the security and runtime acceptance gates pass.


## 6K. ClamAV scanner implementation — fail-closed attachment gate

Implementation candidate on the integration branch:
- Added a minimal clamd `INSTREAM` client that streams bytes directly from the storage adapter to a private ClamAV TCP endpoint, computes SHA-256 server-side, enforces the 50 MiB stream ceiling and times out on stalled scans.
- Extended the S3-compatible storage adapter with quarantine-only object streaming and same-attachment quarantine-to-blob copy operations. Download signing remains on the final `blob` key.
- Added explicit `scanning` state migration `058_crm_attachment_scanning_state.sql`.
- Updated attachment completion: no scanner → fail closed; clean verdict + exact byte count + valid server SHA-256 + successful private promotion → `available`; infected → `rejected`; scanner/promotion errors → `quarantined` with `scan_result='error'`. Downloads remain available-only.
- Added scanner protocol, storage promotion, schema and source-contract tests.
- Added server-side optional `CLAMAV_HOST/PORT/TIMEOUT` wiring and deployment documentation.

**Important boundary:** no production scanner or storage is provisioned. The active server still defaults attachment storage to disabled; the scanner is optional and fails closed if absent. This is not a production-ready document upload feature yet. Actual MIME detection and OOXML archive validation are not complete; a ClamAV clean verdict is not a legal review or document sanitization. Manager review is optional internal completeness control, not legal review and not a default prerequisite for signing confirmation; AI/OCR remains deferred.

**Next acceptance gate:** verify private S3 storage wiring and real clamd deployment, then run unit tests and end-to-end PostgreSQL + S3 + ClamAV tests (including EICAR, timeout, scanner outage, oversize, malformed response, promotion failure and replay). Add stale-scan/orphan reconciliation and MIME/OOXML validation before enabling uploads with real contracts.


- Operational hardening: the clamd client now has both an absolute/inactivity deadline and a per-process concurrent-scan cap (default 1, configurable up to 16). Excess scan requests fail closed and return to quarantine; they are not queued or marked clean.
- Added guarded PostgreSQL acceptance assertions that apply migrations 034 and 058, prove the new `scanning` state, reject `available` without clean scan evidence, accept a clean evidence tuple, and verify the attachment audit remains append-only. This acceptance source was added but not executed.


## 6L. Attachment content validation and recovery

- Added bounded actual-content validation for PDF, PNG, JPEG, UTF-8 text, DOCX and XLSX. The declared MIME type and filename extension must match the detected signature.
- DOCX/XLSX are checked as ZIP/OOXML packages: central directory and local header consistency, supported compression methods, no encryption, safe entry paths, unique names, CRC/size verification, required content-types and main document/workbook parts, no DTD/entity declarations, maximum entry count, 100 MiB total expansion, 200x compression ratio and 10 MiB required XML parts.
- The validator collects no more than 50 MiB, validates OOXML before malware scanning, then ClamAV independently streams the same bytes and computes SHA-256. The two hashes and byte counts must agree before the final private object is promoted. HEAD/GET ETags must match, and the S3 copy uses `CopySourceIfMatch` to bind promotion to the exact validated object.
- Added stale-scan recovery to the existing background worker. Claims older than the configurable threshold return to retryable quarantine with append-only audit evidence. The recovery safely skips if the attachment migration is not installed yet.
- Changed deletion ordering: commit the metadata tombstone and audit first, then attempt private object deletion. A failed cleanup cannot leave a deleted record downloadable.
- Added unit/source-contract and PostgreSQL acceptance coverage for content validation, scan recovery, migration gating and audit evidence.

**Verification boundary:** code and test sources were committed and fetched back for inspection; no test suite or PostgreSQL acceptance run has been executed in this environment. No S3 bucket or ClamAV daemon is provisioned. Stale quarantine/blob cleanup after storage failures, actual PDF/image decoding and OOXML active-content sanitization remain outstanding. This does not enable production uploads.


## 6M. Attachment manager review workflow

- Added migration 059 with separate `review_status`, reviewer identity/time/note and a pending-review partial index. Malware scan state remains independent.
- A clean ClamAV result moves the attachment to `available` and `review_status='pending'`. Managers can query the review queue and approve, reject or request corrections; every decision is append-only audited.
- Deal lifecycle transition to contract_signed now requires signed_at; a clean, available, SHA-256-verified same-deal attachment is optional. Manager review status no longer gates the transition. Migration 060 supersedes the mandatory-evidence constraint from migration 056.
- Local Admin has a manager review workspace with open-document, approve, reject and return-for-correction actions, plus deal-page upload/list/download and status controls for agents/managers. AI document analysis remains outstanding and is explicitly shown as not connected.
- PostgreSQL acceptance fixture now applies migrations 034, 056, 058, 059 and 060; it covers optional pending-review evidence and signing without a copied contract. The suite remains unexecuted because no Actions run is available.


## 6N. Developer legal handoff and optional signed-contract evidence — owner decision implemented

The owner confirmed KEY OS serves only the agency's own team and the developer has its own legal structure. The developer's legal team owns legal document preparation, review and registration. KEY OS records the agency's commercial progress and handoff status; it is not a legal-document management platform.

Implemented in source on the PR branch:
- contract_signed remains the first won milestone and remains manager-only through the existing named authorization.
- A manager confirms the developer's signing status and records signed_at; an uploaded contract is not required.
- evidence_attachment_id is optional. If supplied, it must belong to the same deal and be available, malware-clean, SHA-256 verified and scanned. The optional manager review state is not a gate.
- Migration 060 replaces migration 056's mandatory attachment check while preserving the foreign key and requiring signed_at.
- Event Core HTTP validation, lifecycle repository, Local Admin form and PostgreSQL acceptance assertions now reflect the same rule.
- Manager review remains available only as an optional internal completeness check for files the agency chooses to retain. Technical security gates remain mandatory for all retained uploads.

**Current verification:** source files were fetched back from the PR branch after commits. No unit test, PostgreSQL acceptance, browser test, live S3/ClamAV test or deployment has been run. The latest PR-head Actions lookup returned no workflow runs. PR #151 remains Draft/Open and unmerged.

This section supersedes earlier statements in this roadmap that required a manager-approved attachment for contract_signed or described the attachment scan/UI implementation as absent. Earlier checkpoints remain historical records of the source state at their respective times.

## 6O. Phase 2 sales-journey static review — won milestone UI alignment

A source-only walkthrough of the deal lifecycle found one concrete mismatch between the backend analytics contract and the deal record page:
- Sales analytics correctly derives `won` from the first manager-confirmed `contract_signed` event; later `registration` and `completed` are separate operational milestones.
- The deal-page conversion widget previously displayed `Конвертирована` only at `completed`, leaving a signed deal labelled `В процессе`. This contradicted the established `won` definition and understated successful sales until registration/completion.
- **Source correction committed** on `feature/key-os-phase2-won-milestone-ui` (based on PR #152 head): `contract_signed`, `registration` and `completed` now display `Выиграна`; `cancelled` remains `Не конвертирована`; earlier stages remain `В процессе`.
- Added Local Admin source-contract assertions for the outcome mapping. These assertions are test source only and have not been executed.

**Verification boundary:** static source inspection only. No test, browser, PostgreSQL, migration or GitHub Actions run was performed. The change is not yet a PR and is not merged. After the January Actions limit reset, validate the UI against the full lifecycle and analytics cohort, then integrate this small fix with the stacked handoff work.

## 6P. Phase 2 sales-journey static review — use actual contract signing date

A second cross-check of the deal lifecycle and sales analytics found that the system collects two distinct timestamps for the signed-contract milestone:
- `key_deal_lifecycle_events.signed_at`: the actual date/time the parties signed, entered by the manager and validated against future dates.
- `created_at`: when the manager recorded the milestone in KEY OS.

The analytics query previously used `created_at` as `won_at`. A delayed manager confirmation could therefore attribute a sale to the wrong reporting period even though the actual signed date was captured. This contradicted the schema comment and the explicit signed-date field.

**Source correction committed** on `feature/key-os-phase2-won-milestone-ui`:
- The won milestone now uses `COALESCE(signed_at, created_at)` and period-end filtering uses the same expression.
- The fallback preserves historical `contract_signed` events created before `signed_at` was introduced.
- Lifecycle stage as-of-period-end still uses event `created_at`; only the commercial won-date attribution uses the actual signed date.
- Added source-contract assertions to the analytics repository test.

**Verification boundary:** static SQL/source review only. No test suite or PostgreSQL query was executed. Validate historical fallback, delayed manager confirmation, cohort boundaries and agent attribution in PostgreSQL acceptance after January. No migration is required because `signed_at` already exists in the append-only lifecycle table.

## 6Q. Phase 2 showing-to-follow-up static audit — outcome boundary

The showing path uses the existing calendar-event aggregate rather than a separate showing entity:
- A showing is a calendar event with `event_purpose='showing'`, a responsible active agent, and optional links to canonical property IDs.
- The event must be completed and its time window ended before an attendance outcome can be recorded.
- Outcomes are explicit: `held`, `buyer_no_show`, or `other_not_held`. Agents can record their assigned showing outcome; managers can correct an outcome with a reason.
- A correction is blocked after a linked interaction or non-cancelled event task exists, protecting downstream activity from silent reinterpretation.
- The sales analytics rollup measures held-showing follow-up coverage and no-show recontact coverage from tasks linked to the showing event.

No new source defect was confirmed in this pass. One reporting nuance remains for acceptance: follow-up coverage currently treats any non-cancelled linked task (including a completed task) as evidence that follow-up was covered. That is defensible for a coverage metric, but the UI/metric wording must not imply that such a task is still open. Keep this distinction explicit in acceptance examples.

**Verification boundary:** static source inspection only. No tests, browser checks, PostgreSQL, or GitHub Actions were run. Next inspect lead qualification and assignment through the first-response/task creation path, then complete a synthetic lead-to-showing-to-booking walkthrough after January validation becomes available.

## 6R. Lead ownership handoff — close the manager UI gap

The server-side lead assignment capability was already composed into the authenticated CRM runtime and exposed at `/api/crm/leads/:id/assignment`. It supports initial assignment, manager reassignment with a mandatory reason, optimistic lead/task versions, an exact open-task-set check, append-only assignment history, audit and idempotent command receipts.

The Local Admin interface did not expose the reassignment path: assigned leads showed only a static owner label, while the select control existed only for unassigned leads. The backend therefore had a safe reassignment mechanism that managers could not use from the normal lead workspace.

**Source correction committed** on `feature/key-os-phase2-won-milestone-ui`:
- Added one shared manager assignment control to list, table and kanban lead views. Unassigned leads retain the initial-assignment path; assigned leads now expose a current-owner selector.
- Reassignment first loads the server preview and verifies the displayed owner is still current.
- The manager must enter a reason and explicitly confirm the handoff. The confirmation states how many open tasks will move.
- Every open task returned by the preview is included in the command with its expected assignee/version and the new agent as recipient. This satisfies the repository's exact-task-set and optimistic-concurrency contract; it does not silently leave open tasks with the previous owner.
- The backend remains authoritative for permissions, eligible active agents, stale lead/task versions and concurrent changes. A failed command leaves the UI selection reset to the current owner.
- Added Local Admin source-contract assertions for the manager control, reason, preview, confirmation and complete task handoff payload.

**Verification boundary:** source inspection only. No browser, test, API integration, PostgreSQL or GitHub Actions run was performed. After January, validate initial assignment, reassignment with zero/one/multiple open tasks, cancelled tasks excluded from preview, stale preview conflicts, unauthorized users and idempotent retries. No schema migration is required for this UI integration.

## 6S. First-response measurement: cohort conversion vs monthly agent activity

A static review of `crm-sales-analytics-repository.mjs`, `agent-kpi-repository.mjs`, `crm-repository.mjs`, and the Local Admin interaction form found two related measurement defects and one input-integrity gap.

**Confirmed defects and source corrections:**
- The first-response cohort query was restricted to interactions before the cohort period's end. A lead received on the final day of a month and first contacted in the next month could therefore remain permanently classified as unanswered in the original cohort. Removed that upper bound from the cohort first-response query; the cohort remains anchored to lead receipt period and measures whether/when that cohort eventually received a first outbound interaction.
- The monthly agent KPI and agent-activity table reused the cohort query, so first responses for prior-month leads could be attributed to the month the lead arrived rather than the month the first response actually occurred. Split the two concepts: source/conversion reporting remains lead-cohort based; monthly agent activity and KPI count the lead's first-ever outbound interaction when that event occurs inside the selected month. A `NOT EXISTS` check excludes later outbound contacts for leads already answered in an earlier period, with deterministic timestamp/id ordering.
- The interaction form allows a date/time entry, and the repository previously accepted future `occurredAt` values. Future-dated interactions could prematurely count as first responses. The write command now rejects future interaction timestamps before opening a database connection. Historical backdating remains possible for legitimate late CRM entry; the business timestamp continues to represent when the interaction actually happened.
- Both first-response reporting paths explicitly exclude future timestamps as an additional read-side safeguard.

**Metric semantics now documented:**
- Source efficiency: leads received in the selected cohort period; first response may occur after the period closes. This supports eventual response coverage and response latency for that lead cohort.
- Agent monthly KPI / operational activity: first responses that actually occurred in the selected calendar period, including responses to leads received earlier. A lead contributes only once, at its first outbound interaction.
- The average and median response latency are calculated from lead receipt to that first outbound interaction, not from task creation or manager assignment.

Added source-contract assertions to the sales analytics tests and a validation regression assertion to the CRM repository tests. No schema migration is required.

**Verification boundary:** source inspection and repository updates only. Tests, browser, PostgreSQL, and GitHub Actions were not run. January acceptance should include a lead received on the last day of one month and first contacted on the first day of the next, an older lead answered during the current month, a lead already answered in a prior month, a future timestamp rejection, and a historically backdated interaction. Confirm source-cohort response coverage changes retrospectively while monthly agent activity remains attributed to the actual first-response month.

## 6T. Qualification state is a separate, currently unwired lead dimension

A focused source audit of the lead qualification path found that the base lead schema contains `qualification_status` (default `pending`) and `disqualification_reason`, and the scoped lead read model returns both fields. However:
- manual lead creation writes the operational `status` only and leaves qualification at its database default;
- the manager lead-details command allowlists source, channel, property, interest type, interest and next action, but not qualification fields;
- the Local Admin lead workspace does not render a qualification control;
- no dedicated qualification mutation command or corresponding audit event was found in the reviewed Event Core source.

This means the existing lead `status` (new / in progress / qualified / closed) must not be mistaken for the separate `qualification_status` field. The latter is presently visible in the read model but has no verified write/UI lifecycle. This is a confirmed product gap, not a confirmed data-corruption defect.

**Next design step:** add a dedicated qualification command rather than silently extending generic lead details. Proposed minimal states are `pending`, `qualified`, and `disqualified`; require a non-empty reason when disqualifying; preserve the operational lead status independently; allow the assigned agent to qualify their own lead and the manager to correct any lead; enforce assignment/version checks and append an auditable before/after record. Before implementation, inspect the current database constraints and action-policy catalog and decide whether qualification changes should emit workflow triggers. Do not invent a large qualification questionnaire or auto-qualify from free-text notes.

No code or migration was changed for this gap in this pass because the allowed state values and correction policy need to be explicit. The existing column can likely be reused without schema expansion once its current constraints are verified.


## 6U. SLA preview candidates now open their underlying CRM records

The lead-to-first-sale operational review confirmed that KEY OS already has manager-configurable SLA policies for first outbound response, lead inactivity after an outbound interaction, and overdue open tasks. The manager preview is intentionally request-driven (no background scheduler) and exposes the affected entity type and ID from the repository.

A usability gap remained: the Local Admin preview rendered only the subject text. A manager could see a breach but had no direct route from that row to the lead or task that needed attention. The preview now renders:
- lead candidates as links through the existing related-lead navigation;
- task candidates through the existing related-object navigation for CRM tasks.

No new SLA engine, notification channel, scheduler, policy, or data model was added. Existing authorization and record-scoped read paths remain authoritative when a manager opens the target record. A source-contract regression assertion covers both link types and their existing click handlers.

**Verification boundary:** static source review and GitHub file updates only. No tests, browser session, PostgreSQL, API acceptance, or GitHub Actions were run. January acceptance should verify a manager can open a lead from first-response/inactivity candidates and a task from overdue-task candidates, while inaccessible or stale records continue to be rejected by the existing scoped endpoints.


## 6V. Master donor coverage baseline — Twenty + Topnlab

The consolidated source-level coverage matrix is now recorded in `docs/research/KEY_OS_MASTER_DONOR_COVERAGE_MATRIX_2026-12-12.md` at snapshot HEAD `3bb1ece99ee77f7627cb3327b4d3b00842c5dc14`.

This supersedes any impression that the next step is simply more isolated CRM polish or immediate comprehensive testing. The donor strategy remains:
- Twenty: CRM architecture, interaction patterns and engineering contracts, independently adapted;
- Topnlab: evidence-bounded real-estate agency domain model and workflows;
- KEY OS: the only product and canonical source of truth for one agency.

**Program corrections:**
1. Freeze generic workflow runtime expansion. The current worker does not register `crm.workflow.execute.v1`; contracts and persistence code do not prove operational workflow execution. Compare the whole design with Twenty's trigger/step/branch/log/retry model and retain only the minimal subset needed by concrete agency automations.
2. Close Twenty parity at object/role level: views, filters, columns, grouping, record pages/widgets, search, permissions, activity/calendar/timeline and file lifecycle.
3. Close Topnlab domain decisions: lead qualification/stage/outcome, buyer requirements and matching, own-property publication projection, provider call records, service-request scope, agency hierarchy and import/export. Keep conditional capabilities out of schema until the agency use case/provider is confirmed.
4. Keep current source-level regression assertions as development safeguards, but defer comprehensive system acceptance until the target architecture and core agency workflows are stable.

No existing subsystem is automatically deleted by this decision. First map dependencies, migrations and data contracts, then propose a bounded simplification/migration plan. No tests, migrations, deployment or GitHub Actions were run for this documentation update.


## 6W. Twenty object-by-object audit — confirmed capability boundaries

Detailed report: `docs/research/KEY_OS_TWENTY_OBJECT_BY_OBJECT_COVERAGE_AUDIT_2026-12-12.md`.

The current source tree has three distinct tracks: (1) dedicated lead workspace, (2) generic CRM record browser for contacts/tasks/deals/interactions, and (3) dedicated real-estate catalogue for developers/projects/properties. They are not yet a uniform Twenty-style object system.

Confirmed differences:
- Leads, contacts, tasks and deals have saved-view support; interactions have generic record reads and page widgets but are excluded from saved-view repository and HTTP allowlists and from the UI's generic view-field config.
- Generic record scope covers contacts/tasks/interactions/deals; leads remain on their dedicated path; developers/projects/properties remain on the catalogue API/UI.
- Record-page widget registry covers contacts/leads/tasks/interactions/deals, not the real-estate catalogue entities.
- Global search covers all eight families, but search does not establish full record-management parity.

**Architecture decision:** design a shared typed query/view DTO and object capability registry. Keep one domain aggregate and repository adapter per real business object; do not convert the entire product into a generic metadata/EAV system. Preserve separate lead lifecycle and property availability/booking invariants. Share UI primitives only after contracts and role scopes are explicit.

**Next design artifact before implementation:** object capability registry + manager/agent scope matrix + shared query/view DTO compatibility plan + property catalogue view requirements + decision on interaction saved views. No code change, tests, Actions, migrations or deployment were performed for this audit.


## 6X. Unified object/view/permission/catalogue target architecture v0.1

Architecture proposal: `docs/architecture/KEY_OS_UNIFIED_OBJECT_VIEW_PERMISSION_AND_CATALOG_ARCHITECTURE_2026-12-12.md`.

The proposal defines four deliverables requested by the donor audit:
1. A server-owned object capability registry that describes supported features without granting permissions.
2. A backward-compatible shared view-definition DTO and typed query adapters, preserving dedicated lead, CRM-record and real-estate repositories.
3. A role × object × action × record-scope matrix, with current behavior distinguished from proposed policy and unresolved owner decisions.
4. A property-first catalogue view architecture with safe filters/sorts/columns/grouping and typed detail widgets, keeping booking/availability separate from future channel publication state.

Key source-grounded constraints:
- Current catalogue repository permits active agents and managers to list/read developers/projects/properties; create/update is manager-only. This is existing code behavior, not a fully owner-approved access policy.
- Generic saved views cover leads, contacts, tasks and deals; interactions are absent from saved-view allowlists.
- The generic record browser and catalogue remain distinct adapters. No universal EAV model or generic repository rewrite.
- Manager contact/interaction access and agent mutation/booking rights remain denied/open until owner decisions are explicit.

**Implementation remains paused at design stage.** Next work should close the owner decision register and produce a migration-compatible DTO mapping. Do not change runtime permissions or stored saved-view JSON before approval. No code, tests, Actions, migrations or deployment were performed for this proposal.


## 6Y. Saved-view compatibility and canonical DTO rollout

Detailed audit/design: `docs/architecture/KEY_OS_SAVED_VIEW_COMPATIBILITY_AND_CANONICAL_DTO_DESIGN_2026-12-12.md`.

Source inspection confirmed two persisted legacy definition families in the same `key_crm_saved_views.definition` JSONB column:
- Leads: queue-specific `status`, legacy `sort` token + `sorts`, flat filters, lead columns, and calendar view/event types.
- Contacts/tasks/deals: object-specific columns/sorts/filters and optional nested `filterGroups` with the exact shape `{operator, filters, groups}`.

Migration 022 only requires JSONB object shape; migration 044 stores personal/team defaults. There is no DB-level definition version. Interactions are not in the saved-view allowlist. Generic nested filter limits are 4 levels, 16 groups, 32 filters, 120 chars; lead flat filters are capped at 8. Task is the only generic object supporting Kanban/calendar; leads have their own calendar semantics.

**Decision recommendation:** pure legacy↔canonical adapters first; preserve database JSON and current API response shape in Phase A. Add explicit API format negotiation/compatibility serialization in Phase B. Canonical JSONB persistence only after all consumers support dual-read and rollback. No DB migration is currently justified.

The earlier unified architecture document's canonical DTO example has been corrected to the nested `presentation/columns/query/domainState/calendar` shape and points to the compatibility design.

**Implementation remains design-only.** No source code, tests, Actions, migrations, runtime or deployment were changed/run. Next implementation slice, once authorized, is pure adapter functions plus round-trip fixtures, not a DB conversion.


## 6Z. Object Capability Registry specification

Detailed proposal: `docs/architecture/KEY_OS_OBJECT_CAPABILITY_REGISTRY_SPEC_2026-12-12.md`.

Static source audit confirms capability declarations are fragmented across:
- `crm-record-scope-repository.mjs` (generic object query/field descriptors: contacts, tasks, interactions, deals);
- `crm-saved-view-repository.mjs` (leads, contacts, tasks, deals; interactions excluded);
- `crm-filter-group.mjs` (typed nested filter semantics and limits);
- `record-page-widget-registry.mjs` (contacts, leads, tasks, interactions, deals);
- Local Admin `CRM_OBJECT_LABELS`, `CRM_OBJECT_VIEW_FIELDS`, and page-layout fallback declarations;
- `crm-global-search-repository.mjs` (all eight CRM/catalogue families);
- `real-estate-catalog-repository.mjs` (separate catalogue CRUD and basic list query).

The spec defines a server-owned, versioned registry describing capabilities and adapter IDs, while keeping authorization, row scope, field policy and domain commands separate. It explicitly distinguishes current source implementation from partial/planned/unsupported and runtime acceptance.

Product/architecture recommendations:
1. Interactions remain timeline-first; no saved views until a real activity-queue use case is approved.
2. Properties are the first catalogue object for advanced list/query capabilities; projects and developers follow later.
3. Registry drives safe metadata and consistency, but never grants permissions or replaces repositories.
4. First code slice, when approved, is an immutable registry plus consistency tests; no route behavior change.
5. Keep leads specialized, CRM objects typed, and catalogue domain-specific. No EAV conversion or generic CRUD rewrite.

**Design-only:** no application source, tests, Actions, migrations, runtime or deployment were changed/run. GitHub Actions remain prohibited until January 2027 and separate user authorization.


### 6Z.1 — Stage 1 implementation started (source-only)

Added the first server-side registry slice:
- `apps/event-core/server/src/object-capability-registry.mjs` — immutable version-1 declarations for leads, contacts, tasks, interactions, deals, developers, projects and properties; typed adapter identifiers; explicit current/partial/planned/unsupported status; safe lookup helpers; structural consistency validator.
- `apps/event-core/server/tests/object-capability-registry.test.mjs` — contract tests for exact object coverage, deep immutability, status semantics, timeline-first interactions, planned property saved views, adapter presence and separation from authorization.

This is deliberately not wired into routes, repositories, Local Admin, saved-view validation or widget rendering yet. Existing behavior and allowlists remain unchanged. The declarations are an initial contract snapshot and must be reconciled field-by-field with adapters before they become authoritative; in particular, capability status describes source-level support, not runtime/production readiness.

**Validation status:** tests were authored but not executed. No local test run, GitHub Actions, runtime, browser, database, migration or deployment was performed. GitHub Actions remain prohibited until January 2027 and separate user authorization.


### 6Z.2 — Source reconciliation of registry v1

Audit: `docs/architecture/KEY_OS_OBJECT_CAPABILITY_REGISTRY_SOURCE_RECONCILIATION_2026-12-12.md`.

Corrections applied after checking actual HTTP routes and repositories:
- Catalogue item detail is partial: the inspected CRM HTTP handler exposes catalogue list/create/update, but no GET-by-ID item route.
- Catalogue list supports only limit/offset/q/projectId/status with fixed ordering; no multi-sort, grouping, custom columns or saved views.
- Catalogue fields aligned to actual names (including `project_id`, `project_name`, `unit_number`, `area_sqm`, `floors_total`, `layout_url`, `status`). No `availability_status` field.
- Removed invented property reserve/release/mark-sold command declarations; booking remains lead→deal command/lifecycle path.
- Removed lead `qualify` command declaration because a dedicated qualification mutation is not confirmed.
- Catalogue command adapter is null; create/update are manager-only at the HTTP boundary.
- Interactions remain generic-query capable but intentionally outside saved-view allowlists and remain timeline-first.

Added contract assertions for these boundaries. Tests are authored, not run. No route/repository/UI wiring or permissions changed. No Actions, runtime, browser, DB, migration or deployment work was performed.


### 6Z.3 — Source-derived capability metadata and parity tests

Audit detail: `docs/architecture/KEY_OS_OBJECT_CAPABILITY_REGISTRY_SOURCE_RECONCILIATION_2026-12-12.md`.

Added immutable metadata exports from existing server adapters:
- saved-view object and field allowlists, including allowed view modes;
- native generic CRM query field keys;
- lead filter/sort/group field keys derived from their actual SQL expression maps;
- record-page widget object coverage.

The saved-view validator now consumes per-object `config.views` metadata rather than a duplicated inline task-only presentation condition. The registry test file compares the registry against these source exports and catches drift in lead columns, saved-view fields/modes, generic query fields, saved-view object membership and widget coverage.

This does not yet make the registry authoritative and does not change HTTP allowlists, authorization, record scope, Local Admin, or catalogue behavior. It is the parity foundation before any consumer is migrated.

Tests are authored but not executed. GitHub Actions remain prohibited until January 2027 and separate user authorization. No runtime, browser, DB, migration, or deployment work was performed.



### 6Z.4 — Separate query and saved-view capability contracts

Architecture decision: `docs/architecture/KEY_OS_OBJECT_CAPABILITY_REGISTRY_QUERY_VS_SAVED_VIEW_CONTRACTS_2026-12-12.md`.

Static review found that registry v1 currently groups several distinct field contracts under `capabilities.fields`:
- native generic CRM query fields;
- saved-view field allowlists;
- specialized lead query fields and lead saved-view columns.

This is semantically ambiguous even where current arrays overlap. Interactions demonstrate why: generic query support is current, while saved views are deliberately unsupported. Catalogue list parameters are a separate contract and must not inherit CRM query capabilities.

Decision:
1. Keep registry v1 non-authoritative.
2. Split query and saved-view metadata into separate namespaces before wiring registry consumers.
3. Keep record-page widget availability separate from both.
4. Populate each namespace only from its own typed adapter exports.
5. Add negative parity checks so query support cannot imply saved-view support and catalogue metadata cannot inherit CRM capabilities.

No runtime behavior, routes, permissions, Local Admin, database, or UI changed in this slice. No tests were run. GitHub Actions remain prohibited until January 2027 and separate user authorization.


### 6Z.5 — Registry v2 split-contract implementation (source-only)

Implementation record: `docs/architecture/KEY_OS_OBJECT_CAPABILITY_REGISTRY_V2_IMPLEMENTATION_2026-12-12.md`.

Added a parallel `object-capability-registry-v2.mjs` and dedicated contract tests. V2 separates native query, saved-view, and record-page widget capabilities. CRM/lead descriptors are derived from existing adapter metadata exports. Interactions remain query-capable but saved-view unsupported. Catalogue query remains explicitly partial, with no advanced sort/group or CRM saved-view/widget inheritance.

The original v1 registry remains unchanged and no consumer has been switched. This is deliberate: v2 is a compatibility candidate until its tests and negative cases are executed and reviewed.

Tests are authored but not executed. No GitHub Actions, runtime, browser, database, migration, deployment, route, permission, or UI work was performed. GitHub Actions remain prohibited until January 2027 and separate user authorization.


### 6Z.6 — Registry v2 filter and extension boundary hardening

Static source reconciliation extended to recursive filters, custom fields and relation fields. The recursive filter helper now exports its logical/filter operator contract for reuse by the registry. V2 distinguishes flat filters from nested filters, marks relation-field filtering as nested-only for generic CRM query/saved views, and exposes custom/related columns separately from native field arrays.

Lead query/saved-view capabilities remain distinct and flat-filter-only; lead saved-view related-field support is limited to sorting. Catalogue query remains partial and does not inherit CRM custom-field/relation extensions. Dedicated negative contract tests were added.

No consumer wiring or application behavior changed. Tests remain unexecuted; no GitHub Actions, runtime, browser, database, migration, or deployment work was performed.


### 6Z.7 — Adapter-owned capability declarations and registry composition

The v2 registry no longer authors duplicate CRM query/saved-view field lists and limits. Query, lead-query and saved-view adapters export their authoritative capability declarations and share limit constants with their validators; the registry composes those declarations and validates adapter identity consistency.

Reconciliation corrected lead saved-view relation sorting to unsupported and the interactions query adapter identity to `crmRecordRead`. The real-estate catalogue remains a separate list API; because it does not yet export a canonical list contract, v2 explicitly marks its query metadata undeclared rather than inventing generic CRM capabilities.

No client consumer has been switched. Contract tests compare adapter exports and registry projections but remain unexecuted. No GitHub Actions, runtime, browser, database, migration, or deployment work was performed.


### 6Z.8 — Command inventory deferred to adapter-owned contracts

Removed manually authored command operation arrays from v2. Command behavior is distributed across separate lead, CRM-record, interaction and deal repositories; until those owners export a unified operation contract and route evidence is reconciled, the registry records command metadata as undeclared and exposes no operation names. The registry validates adapter identity without inventing a command inventory.

List/detail/create/update/search statuses remain explicit registry-owned domain declarations. The catalogue query contract likewise remains undeclared rather than inferred.


### 6Z.9 — Safe client metadata projection

Added a pure client-metadata projection over the v2 registry. It returns UI capability metadata without adapter identities, roles, permissions or record scopes; command operation names remain withheld until adapter contracts exist, and catalogue query metadata remains explicitly undeclared. Returned objects are defensive copies.

The projection is not an HTTP endpoint and is not wired to Local Admin. It establishes a safe serialization boundary for a future authenticated metadata route; server-side authorization and record scope remain mandatory.

### 6Z.10 — Authenticated workspace BFF route reconciliation

A static trace covered the authenticated Local Admin workspace's 110 `crmRequest()` call sites and compared their route paths, methods and query parameters with the Event Core handler and the explicit Local Admin BFF allowlist.

The reconciliation completed these source changes:
- Added individually constrained management analytics, KPI, operations and marketing-spend routes.
- Added the finance route family as explicit path/method/query-key patterns; no broad CRM wildcard was introduced.
- Corrected saved-view `PUT`, `PATCH` and bodyless `DELETE` forwarding, including method-specific query keys (`PUT`: `defaults/objectKey`; `PATCH`/`DELETE`: `id`; `GET`: server-supported read keys). Local Admin's HTTP adapter now skips JSON parsing for bodyless `DELETE`.
- Found and exposed the previously missing agent `POST /api/crm/calendar/events/:id/recontact-task` route. Event Core already enforces agent role, CSRF mutation verification, a dedicated action authorization check and a strict payload allowlist; the BFF adds only the exact path and method.
- Added proxy tests for finance, management, saved-view mutations, bodyless deletion and the recontact-task route, plus an HTTP integration assertion that bodyless deletion reaches Event Core without a body or content type.
- Fixed a browser upload CSP mismatch: the attachment UI sends presigned object-storage PUT requests directly, but Local Admin previously allowed `connect-src 'self'` only. Local Admin now adds only exact HTTPS origins from `KEY_OS_ATTACHMENT_UPLOAD_ORIGINS` to `connect-src`; no wildcard is allowed. The integration test asserts the configured origin is present. The object-store bucket's matching CORS policy remains a separate deployment requirement.

The first route-path pass found one missing client-facing route and that gap is now fixed in source. A second static comparison of the observed client URL templates against the rebuilt route table found no further unmatched client paths; this is path coverage only, not request/response contract acceptance. A subsequent integrity review also found duplicate module sections and truncated calendar route declarations in the proxy file left by earlier scripted edits. The module was restored from a clean single-module revision and rebuilt with 79 explicit route declarations; static checks confirm one route table, one proxy export, and complete non-duplicated attendance, response and recontact-task patterns. The Local Admin HTTP adapter's bodyless-DELETE handling and its integration assertion remain present. This is source integrity evidence only, not runtime correctness: tests are authored but not executed, and request/response semantics, database migrations, role-specific browser flows, storage/scanner configuration, and full end-to-end acceptance remain open.

No GitHub Actions, PR, test execution, runtime, browser, database, migration, or deployment work was performed. GitHub Actions remain prohibited until January 2027 and separate user authorization.


## 6Z.11 — Trusted proxy and login rate-limit topology gate

A separate security audit found that the current authentication boundary is suitable for loopback development but not yet a complete multi-user reverse-proxy topology.

- Event Core's `resolveSocketClientKey` trusts only the TCP peer address and deliberately ignores forwarding headers.
- The PostgreSQL login limiter consumes username, client-address and username/client-pair HMAC buckets. Behind one shared BFF/reverse proxy, the Event Core TCP peer would be the same for all employees, so the shared client bucket could throttle unrelated users.
- Local Admin currently binds to loopback, restricts Host/Origin to loopback and proxies only to a loopback Event Core URL. No public HTTPS origin or trusted proxy contract is configured.
- Do not solve this by trusting arbitrary `X-Forwarded-For`, `X-Real-IP` or custom client-key headers. A trusted edge must strip caller-supplied headers, and Event Core must accept any propagated client key only from an explicitly trusted private peer.
- Before implementation, choose one request topology: browser → HTTPS edge → Event Core API directly with Local Admin static UI served separately, or browser → HTTPS edge → Local Admin BFF → private Event Core. The trusted client-key, Origin and CSRF contracts differ and must not be mixed.

No trusted-proxy code, public-origin support, deployment, migration or real-data access was added. This is a release blocker for multi-user public exposure, not for continued source-only development. The product remains `INTERNAL_ONLY`.


## 6Z.12 — Runtime configuration inventory and bootstrap guidance

Added `docs/operations/KEY_OS_RUNTIME_CONFIGURATION_CONTRACT_2026-12-11.md`, derived from the current Event Core, Local Admin, attachment-storage, ClamAV, worker, scheduler and bootstrap source. It lists required variable names, validation bounds, source defaults and operational dependencies without containing secrets or selecting unapproved security values.

Also corrected the first-manager bootstrap success message: manager password authentication yields only the MFA enrollment/login challenge; a full session is issued only after the required MFA flow succeeds.

This inventory does not make the environment deployable by itself. Argon2 parameters, rate-limit/session values, MFA key provisioning/rotation, database migration order, trusted proxy topology, private storage/scanning, worker supervision, backup/restore and public-origin policy still need review and acceptance. No secrets, production environment, migration or deployment were created.


## 6Z.13 — Employee credential lifecycle integration gate

A source audit confirms that `employee-credential-repository.mjs` already contains provisioning, one-time activation, password-reset and deactivation commands, but the current Event Core server composes only login/MFA and does not mount the credential lifecycle. Local Admin has no corresponding employee management UI.

This is a required agency-operations vertical slice, not optional polish. Implement it only through Event Core, following the owner-approved D-03 policy:
- admin-only provisioning and one-time activation;
- admin-triggered reset without visibility of the employee's final password;
- one-time token activation/reset, exact Origin/CSRF, rate limiting, idempotency and audit;
- offboarding revokes sessions and outstanding tokens;
- password policy enforces the approved 12-character minimum and common/compromised-password block.

Before wiring the runtime, select the password breach-check mechanism, token delivery/handoff and manager/admin MFA recovery method. The current repository tests inject a length-only password predicate; that does not satisfy the approved policy. No new employee provisioning route or credential store was added by this audit.

See `docs/audits/KEY_OS_EMPLOYEE_ACCOUNT_LIFECYCLE_INTEGRATION_GAP_2026-12-11.md`. This gate remains open and the product remains `INTERNAL_ONLY`.


## 6Z.14 — Per-property showing feedback connected to buyer workspace

The per-property showing feedback source slice is now connected to the buyer shortlist read model. Each shortlist card can display the latest reaction for the same lead/property across completed showings, plus a non-mutating next-step prompt. This closes the context-switch gap between the calendar feedback panel and the buyer workspace.

The implementation deliberately does not automate shortlist status transitions, interaction creation or task creation from a reaction. Those behaviors require an approved status graph and explicit workflow policy. The read-model query and Local Admin rendering have source-level static coverage, but tests remain NOT_RUN; migrations 063/064 are not applied, and PostgreSQL/browser/runtime acceptance remains open. Product remains INTERNAL_ONLY.

**Next implementation priority:** add a dedicated per-property feedback history view and an integrated disposable-PostgreSQL fixture that proves the complete calendar event → property feedback → buyer shortlist read path. Only after that, review owner-approved rules for turning a reaction into a suggested or explicit agent command. Do not auto-execute these transitions.


## 6Z.15 — Immutable per-property feedback history in the showing workspace

The existing per-showing feedback GET response now exposes the complete append-only version history for every linked property, including reaction, notes, timestamp, actor attribution and correction rationale. Local Admin renders a collapsed history section for each property. Corrections continue to append a new version; no historical feedback row is edited or deleted.

The history endpoint retains its current responsible-agent authorization boundary. A manager/team-wide view is not implicitly granted by this change and requires a separate access-control decision.

Static source coverage and an integrated PostgreSQL fixture assertion for newest-first history after correction are authored/wired but NOT_RUN. No PostgreSQL/browser/runtime acceptance. The buyer workspace still shows only the latest reaction across showings; a unified cross-showing buyer feedback timeline remains a follow-up gap.

**Next priority:** complete integrated PostgreSQL verification for the full calendar → feedback history → shortlist projection and inspect query cost with realistic data before expanding the history into the buyer workspace. Keep status/task automation disabled pending an approved lifecycle contract.


## 6Z.16 — Cross-showing feedback history in buyer workspace

Added a source-only buyer shortlist history projection for every shortlisted property. It aggregates immutable reaction versions across that lead's completed, held showings and renders them chronologically in a collapsed history section. The projection intentionally includes only showing identity/title/time, version and reaction; it excludes notes, correction rationale and actor identifiers, which remain in the responsible-agent calendar panel.

Authorization continues through the buyer-matching repository's lead lock and scope rule: assigned agents can read their leads and managers retain manager scope. The lateral history query additionally binds both the lead and shortlist property and filters to completed held showings. It does not create tasks, interactions or shortlist state changes.

Static source coverage and integrated disposable-PostgreSQL assertions are authored but NOT_RUN. The fixture now covers two held showings for one lead/property, chronological immutable versions, exclusion of a second lead's feedback for the same property, and omission of notes/correction rationale/actor IDs from the buyer projection. Query-plan/index review and execution remain open. No DB, test execution, browser, server, Actions or runtime acceptance. Product remains INTERNAL_ONLY.

**Next priority:** add the buyer shortlist history assertions to the existing disposable-PostgreSQL acceptance fixture, then inspect query plan/index coverage before any broader history/reporting surfaces. Keep all reaction-to-command automation disabled.


## 6Z.17 — Buyer Matching v2 reconciliation — 2026-12-11

The active branch already contains the v2 evaluator, required/preferred/informational criteria, explicit property-type intent, PostgreSQL-side canonical ranking, SQL-to-JS metric parity fixtures, Local Admin explainability and the existing Event Core/BFF path. This is source-level integration, not runtime acceptance.

The v2 contract is the detailed technical record. Immediate program treatment:

1. Preserve the existing implementation; no parallel matching engine or second buyer/order entity.
2. Execute the already-wired pure and PostgreSQL acceptance tests only with approved disposable infrastructure and explicit consent.
3. Verify query plans at representative synthetic catalogue sizes before adding indexes or changing the SQL ranking strategy.
4. Accept the full agent journey through suggestions, shortlist, showing feedback and booking in browser tests with synthetic accounts.
5. Keep structured district/property type/payment/mortgage/availability work behind canonical data-source and ownership decisions.
6. Keep shortlist transition graph and per-property reaction semantics open until product policy is confirmed.

No tests, PostgreSQL, query plans, browser checks, Actions or migrations were executed during this source reconciliation. KEY OS remains INTERNAL_ONLY.


## 6Z.18 — Buyer journey source reconciliation: shortlist and feedback — 2026-12-11

The next source pass reconciled roadmap sections 6Z.14–6Z.16 against the active branch implementation.

**Confirmed source state:**
- `crm-showing-feedback-repository.mjs` writes feedback per `(event_id, property_id)`, only for the responsible active agent, after a completed/held showing window has ended. The property must be attached to that showing. Corrections append a new version and require a correction reason; idempotency keys reject changed-payload replays. Audit and workflow-outbox writes share the transaction.
- `buyer-matching-repository.mjs` projects the latest reaction and an immutable cross-showing history onto each shortlisted property. The history is constrained to the same lead + canonical property + completed/held showing, and intentionally excludes notes, correction rationale and actor IDs. Lead locking/scope remains the access boundary.
- `crm-http.mjs` exposes buyer-matching GET/PUT, shortlist POST/PATCH and showing-feedback routes through the existing Event Core handler; no parallel repository or entity was introduced.
- The integrated PostgreSQL assertion fixture covers two properties in one showing, corrections, idempotent replay, a second showing for the same lead/property, isolation from another lead, and the minimized buyer projection. It is authored/wired, **NOT_RUN**.

**Confirmed policy gap, not a source defect to patch speculatively:** `updateItem` validates the status vocabulary and enforces evidence for `presented` plus current eligibility for `interested`, but it does not enforce a complete transition graph. Other allowed values (`proposed`, `rejected`, `removed`) can still be written without a predecessor-state policy. Existing contract explicitly leaves the transition matrix for owner approval. Do not invent a graph or automate reaction-to-status changes before that decision.

**Next audit gates:**
1. Trace showing creation and property linking through calendar repository, Event Core HTTP, BFF and Local Admin; confirm whether non-shortlisted properties may be included (current policy remains undecided).
2. Trace booking command against canonical inventory: transactional availability re-check, concurrency lock/constraint, idempotency, rollback and status lifecycle.
3. Run the existing integrated PostgreSQL fixture only in an explicitly approved disposable database; browser acceptance remains separate.
4. Obtain owner policy for shortlist transitions before implementing a graph or feedback-driven commands.

No tests, PostgreSQL, browser, Actions, migrations or deployment were executed in this reconciliation. KEY OS remains **INTERNAL_ONLY**.


## 6Z.18 — Buyer feedback history lookup index

Added source migration 065 with a property-leading composite index to support the buyer shortlist's per-property cross-showing feedback lookup. It complements rather than replaces migration 063's event-leading index, because the calendar panel and buyer shortlist enter the feedback table through different leading predicates.

The isolated PostgreSQL acceptance harness now references migration 065 after the feedback schema migrations, and a static source guard checks the index definition. All tests remain NOT_RUN; migration is not applied. The index is a candidate based on SQL shape only: EXPLAIN (ANALYZE, BUFFERS), realistic catalogue/feedback volume, and write-amplification review remain mandatory before production. Product INTERNAL_ONLY.

**Next priority:** obtain explicit permission for disposable PostgreSQL/runtime verification; then benchmark buyer matching with realistic synthetic lead/property/showing counts. Do not infer the index is beneficial in production from source inspection alone.


## 6Z.19 — Showing creation and canonical booking source trace — 2026-12-11

**Showing creation — source present, policy boundary open:** `crm-calendar-event-repository.mjs` creates the showing under a transaction and lead row lock, validates up to 20 unique canonical property IDs, links them through `key_calendar_event_properties`, writes an audit event and enqueues reminders in the same transaction. The repository checks that each property exists, but does not require shortlist membership or current availability. The HTTP handler is composed into the first-slice CRM runtime. Whether a showing may introduce a property not yet shortlisted remains a product decision; do not silently tighten this rule.

**Booking — source path is wired, runtime acceptance open:** `server.mjs` composes `createFirstSliceCrmRuntime`; that runtime creates `dealCommandRepository` with a fail-closed policy requiring a manager actor and the selected booking agent to be the lead's current responsible agent, then injects it into `createCrmHttpHandler`. The POST lead/deals handler is manager-only, verifies mutation integrity, and calls the canonical command.

`deal-repository.mjs` performs actor/key idempotency serialization, locks the lead, then locks the canonical property and project (`FOR UPDATE OF p,pr`), rechecks `property.status='available'` and bookable project status, inserts the canonical `key_deals` row, changes the property from available to reserved, and writes property history + audit before commit. The conditional status update is an additional guard. This is a credible source-level concurrency design; it is **not** a substitute for concurrent PostgreSQL acceptance.

**Acceptance gap found:** the current `deal-postgres-assertions.mjs` tests reference-only deals and concurrent retries using the same idempotency key. It does not seed a canonical property and does not prove that two different booking commands racing for the same property yield exactly one reservation/deal. Add an isolated PostgreSQL assertion for that race, including rollback/audit invariants for the losing command, before claiming canonical property booking accepted.

The existing fixture comment that says active HTTP routes remain unmounted is stale relative to `first-slice-crm-runtime.mjs` + `server.mjs`; correct that comment when touching the fixture. No tests, PostgreSQL, browser, Actions or migrations were executed during this source trace. Product remains **INTERNAL_ONLY**.

**Next sequence:** (1) add propertyId-based competing-booking fixture coverage, (2) verify BFF + Local Admin booking path and permission behavior, (3) run integrated buyer→showing→booking acceptance on approved disposable PostgreSQL, then browser acceptance.


## 6Z.20 — Competing canonical booking acceptance fixture and UI route trace — 2026-12-11

The booking source trace is now extended through the Local Admin manager workflow. The UI renders a manager-only booking form, selects the lead's current `responsible_user_id` as booking-agent identity, selects a canonical inventory property, creates an idempotency key, and submits same-origin `POST /api/crm/leads/:leadId/deals` with CSRF protection. Event Core's authenticated CRM handler accepts only manager principals, verifies mutation protection, derives `actorId` from the trusted principal, and calls the runtime-injected canonical deal repository. The runtime policy rechecks that the selected booking agent is the lead's current responsible agent. The UI clears the picker and refreshes the deal list only after success.

Added a PostgreSQL assertion case to `deal-postgres-assertions.mjs`: two different leads, distinct idempotency keys, same canonical `propertyId`, concurrent calls. It asserts exactly one fulfilled command and one `KEY_CRM_CONFLICT`/409, exactly one canonical deal and `deal.booked` audit, final property state `reserved`, and exactly one property reservation audit + status-history entry. The fixture's same-lead booking count accounts for which competing lead wins. This tests different command keys and independent lead locks, not just duplicate retries.

Corrected the stale Event Core README section that claimed deal routes were unmounted; it now documents runtime composition, manager policy, Event Core POST/GET routes, Local Admin call path, property locking and current acceptance coverage.

**Status:** source and fixture changes committed; race fixture **AUTHORED / NOT_RUN**. No PostgreSQL, unit tests, browser, Actions, migrations or deployment executed. The UI route trace is static only; no browser acceptance. The test still requires an explicitly approved disposable PostgreSQL environment. Product remains **INTERNAL_ONLY**.

**Next:** run the deal PostgreSQL assertion in approved disposable DB; if it passes, run the integrated buyer → shortlist → showing → feedback → booking browser scenario, including manager/agent denial and stale inventory conflict. Then verify booking list/lifecycle refresh and race UX. Do not call concurrency accepted before runtime result is recorded.


## 6Z.21 — Canonical booking HTTP regression coverage — 2026-12-11

Added a dedicated `crm-http.test.mjs` regression for `POST /api/crm/leads/:leadId/deals`. It covers agent denial, mutation verifier rejection, missing verifier fail-closed behavior, strict payload allowlist, malformed lead ID, successful 201 creation, duplicate 200 replay, query-string rejection, and propagation of a repository 409 conflict. It also asserts the exact trusted `actorId`, route `leadId`, booking agent, booking timestamp, canonical project/property IDs and idempotency key passed to the command repository.

This complements the new PostgreSQL property-race fixture: HTTP boundary assertions are **AUTHORED / NOT_RUN**; canonical property concurrency assertions remain **AUTHORED / NOT_RUN**. No Node test suite, PostgreSQL, browser, Actions or deployment was executed. Next: run Event Core unit tests in the repository's Node >=22 environment; then execute the guarded PostgreSQL acceptance in an approved disposable DB. Do not mark the route or booking concurrency as accepted until test results are recorded.


## 6Z.22 — Runtime booking-beneficiary authorization regression — 2026-12-11

Added a runtime-level regression in `first-slice-crm-runtime.test.mjs` using the real Node HTTP server, `createFirstSliceCrmRuntime` and real `deal-repository.mjs` with a narrow fake transaction pool. A manager request naming an active but non-responsible agent must return HTTP 403 and must not reach `INSERT INTO key_deals`; the same manager request naming the lead's current responsible agent must return HTTP 201 and persist that exact booking-agent ID. Both requests pass through actual HTTP body parsing and the Origin/CSRF mutation verifier. This closes the gap between the route unit test and runtime-injected domain authorization at source/test level.

Status remains **AUTHORED / NOT_RUN**. This fake-pool test does not replace PostgreSQL, actual Node HTTP boundary or browser acceptance. Next: run the Event Core unit suite (Node >=22), then the guarded PostgreSQL acceptance in an approved disposable DB, then full buyer journey browser acceptance.


## 6Z.23 — Node 22 unit-test workflow execution status — 2026-12-11

Added `.github/workflows/event-core-unit-tests.yml` for Node 22 and `npm test` on pushes to the active feature branch (plus manual dispatch). The workflow was fetched back from GitHub and confirmed present. GitHub recorded run `48849757130` for commit `59461aad47e91f5c14729e0eebf347bb83949bd6`; both the initial attempt and one retry concluded `failure` within seconds. The job endpoint returned no step summaries and the log download returned `BlobNotFound`, so there is no evidence that dependency installation or test execution started. Treat this as **CI EXECUTION FAILED / ROOT CAUSE NOT VERIFIED**, not as a failing unit-test result. Run: [GitHub Actions run](https://github.com/nivsuvorov-wq/Agency/actions/runs/48849757130).

A static manifest comparison found `package.json` declares `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`, while the root `packages[""]` dependency list in `package-lock.json` contains only `argon2` and `pg`. The workflow deliberately uses `npm install` rather than `npm ci` to avoid immediate lockfile/manifest mismatch, but this leaves reproducibility weaker. Regenerate and commit the lockfile in a Node 22 environment, then switch CI to `npm ci`. Unit tests remain **NOT_RUN / NOT_ACCEPTED** until a runner executes the steps and reports their results. PostgreSQL acceptance remains separately gated by the explicit disposable-database guard.


## 6Z.24 — Static booking and matching parity review — 2026-12-11

Manually compared the canonical booking route, runtime composition, deal repository, HTTP regression fixture, runtime fake-pool fixture, and PostgreSQL race fixture. The route derives the recorder from the trusted principal; the repository loads and validates the active agent and lead ownership under locks; runtime policy requires a manager and the lead's current responsible agent. Canonical property booking locks property/project, rechecks bookability and availability, then writes deal, reservation state, property history, and property audit in one transaction. The newly authored HTTP/runtime fixtures' request and SQL response shapes are consistent with the reviewed source paths. No source-level mismatch was confirmed in this pass.

Also compared Buyer Matching v2 SQL ranking and aggregate metrics with the pure evaluator/comparator: disposition order, required-pass precedence, preferred score, coverage, confidence, price, update time, and stable ID tie-break are aligned in the reviewed paths. SQL applies the canonical order before LIMIT; JavaScript enriches rows and deliberately does not reorder the limited page. This is a static comparison only. All newly authored booking tests, matching SQL/PostgreSQL assertions, PostgreSQL race acceptance, and browser journey remain **NOT_RUN**. Per the explicit project decision, do not launch or rerun GitHub Actions/CI while runner limits remain exhausted. Continue static review and keep runtime acceptance gates open.


## 6Z.25 — Buyer requirement refresh and shortlist transition-policy audit — 2026-12-11

Static trace of `buyer-matching-repository.mjs` confirms `save()` updates the canonical requirement row inside a lead-locked transaction, while each `suggest()` call reads that current row and recomputes SQL-ranked candidates; no persisted suggestion snapshot or server-side result cache was found in this path. Thus the next suggestions request after a requirement change is recalculated from current criteria. Both operations lock the same lead row, serializing requirement writes against suggestion reads. Existing shortlist entries are intentionally excluded from fresh suggestions unless their status is `removed`; changing criteria does not silently rewrite prior shortlist decisions.

A policy gap remains in `updateItem()`: the accepted status vocabulary is `proposed`, `presented`, `interested`, `rejected`, `removed`, but the repository does not enforce a complete predecessor/transition matrix. It has targeted guards for `presented` (requires a completed, held showing) and `interested` (requires an active requirement and currently available property), but other transitions are not governed by a full graph. Do not invent transition rules in code. Product owner must approve allowed transitions, including whether reopening `removed`/`rejected` is permitted and how availability changes affect existing buyer reactions. Mark as **SOURCE_PRESENT / PARTIALLY_GUARDED / POLICY_DECISION_REQUIRED**. No tests or CI were run; PostgreSQL and browser acceptance remain **NOT_RUN**. CI remains prohibited by the current project decision.

### 6Z.25 — Requirement refresh, shortlist availability and UI trace — 2026-12-11

Static trace of `buyer-matching-repository.mjs` and Local Admin `public/app.js` confirms:
- `save()` and `suggest()` both acquire the lead row lock; suggestions are recomputed from the current canonical requirement row on each request. No persisted suggestion snapshot/cache was found in the reviewed path.
- Requirement-save UI reloads the buyer-matching read model and suggestions after successful save. The UI does not leave the old suggestion array as the post-save result.
- Fresh suggestions select only currently `available` properties. Existing non-removed shortlist items are intentionally excluded from fresh suggestions, preserving the agent/buyer shortlist decisions across requirement changes.
- The shortlist read model still returns `property_status`; Local Admin renders that raw status next to the item. The shortlist is not filtered out when property availability changes, so an unavailable item remains visible as historical/contextual shortlist state. The UI does not currently translate that state into a dedicated stale/unavailable warning. `updateItem()` prevents setting `interested` when the property is no longer available, but this is a write-time guard, not a proactive display warning.
- Matching coverage/confidence is not freshness. UI text explicitly says catalogue verification date is not stored; no `verified_at`/freshness contract was found in this path.

No automatic deletion, status rewrite, or removal of shortlist items is authorized by this audit. Product decision is required for stale-item treatment and full shortlist predecessor-state matrix. Recommended next source task: add explicit, non-destructive availability labeling in the shortlist UI using the already returned `property_status`; keep backend transition semantics unchanged until owner approval. Static review only; tests, CI, PostgreSQL and browser acceptance remain **NOT_RUN**. Do not launch CI.

### 6Z.26 — Non-destructive unavailable-property shortlist UI — 2026-12-11

Local Admin `public/app.js` now renders a prominent unavailable-for-new-booking warning for shortlist entries whose `property_status` is not `available`, with known labels for `reserved`, `sold`, and `off_market`. Unknown/missing status is fail-closed and displayed as unknown rather than treated as available. The entry and feedback history remain visible. The `interested` option is disabled in the UI when availability is not `available`; the Event Core repository's existing write-time availability guard remains authoritative. No automatic shortlist deletion, buyer-reaction rewrite, or backend transition change was made. Source change commit: `76724d9f866284e218887581819b036d65c8a5b1`. UI/browser acceptance and tests remain **NOT_RUN**; CI was not launched.

### 6Z.27 — Showing availability and feedback lifecycle audit — 2026-12-11

Static source trace of `crm-calendar-event-repository.mjs` and `crm-showing-feedback-repository.mjs`:
- Showing creation validates linked property IDs for existence, but does not check `key_properties.status`, project/developer bookability, or lock the property rows. Showing update/relink uses the same existence-only `syncEventProperties()` path. A showing can therefore be created or relinked against a reserved/sold/off-market property; a property can also become unavailable after a showing was scheduled without the event being flagged for revalidation.
- Existing scheduled showing details are frozen at/after start; completed/cancelled showings are terminal for detail edits. This protects event history but does not resolve a property becoming unavailable after scheduling.
- Attendance is recorded only for completed showings after their scheduled end. Allowed outcomes are `held`, `buyer_no_show`, and `other_not_held`. Agent must be the responsible agent; manager may record/correct. Corrections require a reason and are blocked once downstream interactions, active tasks, or property feedback exist.
- Per-property feedback is stricter: responsible active agent only; matching lead; completed showing; `attendance_result='held'`; event window ended; property must be linked to that event. Cancelled, no-show, other-not-held, scheduled, and incomplete events cannot receive feedback. Feedback correction is versioned, reasoned, idempotent, audited and appended to workflow outbox transactionally.
- Feedback list read path checks event purpose and responsible agent but is less restrictive than write path; it can return an empty/current feedback projection for a scheduled or non-held showing. UI must not present this as permission to record feedback; write endpoint remains authoritative.

Open product policy: should a showing be rejected when a linked property is not `available` at scheduling/relink time, and what should happen when availability changes after scheduling (warn, require reschedule, cancel, or preserve with explicit review)? Do not silently auto-cancel or rewrite attendance. Recommended technical hardening after policy approval: lock selected property/project rows and recheck availability in the same transaction for create/relink; expose current property status on calendar events and a non-destructive revalidation warning for already scheduled events. Source-only audit; tests, PostgreSQL and browser acceptance **NOT_RUN**; CI not launched.

### 6Z.28 — Non-destructive calendar availability review warning — 2026-12-11

Local Admin calendar now inspects the property statuses already returned with calendar events. For scheduled showings, any linked property whose status is not exactly `available` (including missing/unknown status) produces an inline warning asking the agent to recheck availability before the showing. Known `reserved`, `sold`, and `off_market` statuses are localized; unknown states fail closed as unknown. The event, linked properties, attendance and feedback history are preserved; no automatic cancellation or state mutation occurs. This is a presentation warning only: it does not close the scheduling/relink race and is not a substitute for transactional availability validation. Source authored; browser acceptance NOT_RUN; CI not launched.

### 6Z.29 — Transactional inventory guard for showing creation/relink — 2026-12-11

Event Core now validates linked property inventory inside the showing transaction. It locks property and project rows in stable `(project_id, property_id)` order, requires `key_properties.status='available'`, and applies the canonical booking rule `key_projects.status IN ('active','completed')`. The guard runs before showing creation and when a scheduled showing relinks properties or changes its scheduled date/window/status while remaining scheduled; current linked properties are revalidated when no replacement list is supplied. Unavailable properties and non-bookable projects return 409; unknown property IDs remain validation errors. Validation and calendar-event/property-link writes are in one transaction, serializing against canonical booking/status updates that lock the same rows. Added targeted regression fixtures for reserved/sold/off-market, non-bookable project, missing property, and unavailable replacement property during scheduled-showing relink. Fixtures authored, NOT_RUN. CI not launched; PostgreSQL/browser acceptance NOT_RUN. Existing already-scheduled events whose availability later changes remain preserved and are handled by the calendar warning; this guard does not retroactively cancel them.

### 6Z.30 — Donor-aligned showing slot conflict guard and policy correction — 2026-12-11

The Victory donor review identified a concrete reusable appointment rule: active showings for the same property must not overlap. KEY OS's existing calendar-event repository and property junction had no equivalent overlap check in the reviewed create/update path. Added a transactional check to the canonical Event Core repository:
- after acquiring the same stable property/project row locks used by inventory booking, query existing linked calendar events;
- reject another showing with status=scheduled when intervals overlap using half-open semantics (existing.starts_at < requested.ends_at AND existing.ends_at > requested.starts_at);
- exclude the current event on update, and run the guard on creation plus scheduled-showing relink/reschedule;
- adjacent slots are allowed; completed/cancelled events do not occupy a slot.

The unverified project-status restriction (active|completed) inherited from booking was removed. Property availability remains checked; project eligibility for viewings is not inferred from booking policy and remains open for domain confirmation.

**Parity/gap matrix:** Victory provides status lifecycle, date/end-time validation, overlap validation and notification hooks; KEY OS reuses its canonical calendar lifecycle, reminders, attendance/feedback and property junction, and now has a transactional property-slot conflict check. Topnlab's proprietary viewing implementation remains unverified; no dedicated showing API was found in the reviewed public integration files. KEY OS still lacks project-only appointment targets even though the showing domain contract allows a project-only visit; current junction represents property IDs only. This must be reconciled before claiming full showing-domain parity.

Regression fixtures updated for unavailable inventory, unknown property IDs, overlapping create and relink; authored but **NOT_RUN**. No CI, PostgreSQL, concurrency or browser acceptance was run. Do not trigger CI. A real PostgreSQL race acceptance remains required before claiming concurrency correctness.

### 6Z.31 — Project-only showing target parity audit and implementation design — 2026-12-11

A full source trace was completed across migration 057, calendar event repository, CRM HTTP routes, runtime composition, real-estate catalog API and Local Admin.

Confirmed gap:
- migration 057 and Event Core store only `property_id` targets;
- the domain proposal allows project-only visits and multiple projects/properties in one client appointment;
- the Local Admin picker only searches available properties; calendar create/edit and read projections have no project-only target representation;
- generic record relations are not a safe drop-in because the repository registry excludes calendar_events/projects/properties, relation values are UUID-only and target-specific FKs/visibility are absent.

Created `docs/research/KEY_OS_SHOWING_PROJECT_AND_PROPERTY_TARGETS_DESIGN_2026-12-12.md` with the proposed typed junction, migration/backfill strategy, API/read-model contract, UI impact, parity matrix and acceptance sequence.

**Owner decision recorded — inventory reservation belongs to the developer (2026-12-11):**
- KEY OS creates and tracks buyer appointments; it does not reserve, hold, lock or change developer inventory.
- A showing of a project does not block all other showings in that project. The previously proposed project-wide overlap/serialization rule is rejected.
- Property availability is contextual information/warning from the latest known developer data, not a KEY OS booking authority. The hard `status === available` guard in the current Event Core showing path must be removed in a separate source change.
- A reservation is recorded only after explicit confirmation by the developer or its authorized system, retaining source and timestamp. A showing is never evidence of a reservation.
- Calendar/logistics overlap rules, if needed, must be specified independently from inventory reservation; no project-wide inventory lock is authorized. The current same-property overlap rejection remains provisional until its real scheduling-resource meaning is confirmed; it is not an owner-approved inventory rule.

Still unresolved before migration 066: whether every showing must have at least one project/property target; project visit/access eligibility; and how overall client reaction is captured for a project-only visit. The typed inventory-target schema remains a proposed implementation direction, not yet implemented.

No runtime or migration changes were made in this documentation update. No CI, tests, PostgreSQL, browser or deployment acceptance was run. CI remains prohibited under the current instruction.


### 6Z.32 — Event Core showing reservation-boundary correction — 2026-12-11

The owner-approved boundary is now implemented in Event Core. Commit `55494d75ecdf57764c20d927a7f80d3802c9d0d9` changes showing target validation to identity resolution only (`key_properties.id`): no cached availability predicate, no `FOR UPDATE` lock on property/project inventory rows, and no same-property time-overlap rejection. Therefore KEY OS does not behave as developer inventory reservation or as an unapproved appointment-slot arbiter. Unknown property IDs still return the existing validation error. The legacy `key_calendar_event_properties` link table remains unchanged.

Regression fixtures were rewritten in commit `cf1575f34d3f54d83e7a947630a6efb8abc932d1`: they assert that inventory lookup does not read status, lock rows or enforce overlap, and preserve unknown-ID validation. Fixtures are **AUTHORED / NOT_RUN**. The fixture intentionally stops after inventory identity resolution; it is a boundary regression fixture, not an end-to-end create acceptance test. CI remains prohibited; no Node test, PostgreSQL, browser or deployment acceptance was run.

The former same-property overlap guard is removed along with the inventory lock. A genuine calendar/logistics conflict policy remains **NOT OWNER-APPROVED**; before reintroducing any overlap rule, specify the real constrained resource and whether it is agent, access slot, room, vehicle, or property. No project-wide blocking or inventory reservation semantics are authorized. Project-only target migration 066 remains gated on the still-open target/read-model/feedback decisions recorded in the design document.


### 6Z.33 — End-to-end showing workflow contract audit — 2026-12-11

Static source trace now confirms that the current KEY OS calendar already supports one showing with multiple property IDs, attendance (held, buyer_no_show, other_not_held), an overall showing-linked interaction outcome (interested, considering, not_interested, wants_another_showing), and versioned per-property feedback with correction history. Overall interaction + follow-up task is written atomically; the HTTP contract currently requires a nextTask even when recording the overall post-showing reaction. Per-property feedback is only possible for property IDs linked to the showing and requires completed + held + ended event; the responsible agent records it, corrections require reason, and audit/outbox are transactional.

The backend accepts an empty propertyIds list (targetless showing), but the Local Admin create UI only offers a multiple-property picker. Neither API nor schema represents a project-only target as a typed first-class relation. Thus no linked property is not equivalent to an explicit project visit. A project-only visit can still use the existing overall showing interaction for client reaction; it has no per-property feedback row. Do not invent a separate project-feedback subsystem unless the domain later requires project-specific scoring.

**Next design gate:** preserve existing event/attendance/interaction/property-feedback aggregates; define a typed project | property target union and coordinated read/write compatibility; decide whether the overall post-showing interaction must always create a follow-up task. No migration 066 or runtime/UI changes were made in this audit. Tests, CI, PostgreSQL, browser and deployment acceptance remain NOT_RUN; CI remains prohibited.

### 6Z.34 — Typed showing target contract designed — 2026-12-11

Proposed canonical API uses discriminated inventoryItems: `{type:'project', projectId}` or `{type:'property', propertyId}`. Server derives project_id for a property. A typed persistence junction stores event_id, project_id, nullable property_id, linked_by, position and created_at, with composite FK `(property_id, project_id)` to canonical inventory. Project-only is a real project relation, not an empty propertyIds list. Legacy propertyIds remains accepted as a compatibility alias for property targets; inventoryItems and propertyIds are mutually exclusive. PATCH replaces the target set only when the field is supplied. Read projection adds ordered inventoryItems while retaining properties for old consumers during rollout.

Proposed migration 066 backfills existing 057 links, keeps 057 intact during compatibility, and switches Event Core reads/writes in a coordinated change. No dual-write indefinitely. No inventory availability gate, reservation side effect, row lock or overlap policy is introduced. Existing event, attendance, interaction, task and per-property feedback aggregates remain in place; no project-feedback subsystem is proposed. Overall interaction continues to require nextTask unless separately approved.

Contract, persistence and rollout design are documented in `KEY_OS_SHOWING_PROJECT_AND_PROPERTY_TARGETS_DESIGN_2026-12-12.md` section 13. **NOT OWNER-APPROVED / NOT IMPLEMENTED.** Owner decisions still required: project-target plus same-project unit mixing, targetless showing, multiple projects per event. CI remains prohibited; PostgreSQL and browser acceptance are NOT_RUN.

### 6Z.35 — Owner correction: apartment-only showings — 2026-12-11

Owner clarified that KEY OS sells concrete lots/apartments, not ЖК as visit targets. Every showing must contain at least one concrete property. ЖК is derived grouping/context from selected properties, never a project-only target. Multiple specific apartments across multiple ЖК are strongly recommended as buyer alternatives. Existing `propertyIds[]` and migration 057 already support multiple properties and derive project metadata; therefore the proposed typed project/property union and migration 066 are withdrawn.

Next implementation should keep existing relation/schema, require non-empty propertyIds on showing create and explicit replacement PATCH, preserve existing links when PATCH omits propertyIds, and update the Local Admin picker to group/select concrete units across multiple ЖК. Meetings remain unaffected. No availability lock, developer booking action or overlap policy. No new project-feedback subsystem. Fixtures AUTHORED / NOT_RUN; CI prohibited; PostgreSQL/browser acceptance NOT_RUN. See design doc section 14.

### 6Z.36 — Apartment-only showing guard and multi-ЖК lot picker implemented — 2026-12-11

Event Core now rejects showing creation without a concrete `propertyIds[]` target and rejects PATCH when the effective target set is empty; omission preserves existing links. Local Admin validates the same before submit. The lot picker groups results and selected lots by ЖК, recommends cross-project alternatives, searches by ЖК name as well as lot/building/section, and displays inventory status without filtering to `available` (booking remains developer-owned). Existing migration 057/propertyIds contract is retained; no migration 066 and no project-only target.

Fixtures added for empty create, empty PATCH, and search-by-ЖК. Fixtures AUTHORED / NOT_RUN. No CI or tests run; PostgreSQL/browser/deployment acceptance NOT_RUN. Legacy targetless showing records are not auto-repaired; editing one requires adding a concrete lot.

**UI follow-up:** all-status/informational picker behavior is scoped to calendar showings; booking and buyer-shortlist pickers retain their available-only filter. Calendar event edit remains prompt-based and cannot attach/replace lots. Backend protects target invariant, but legacy targetless events cannot yet be repaired in the current UI; a dedicated edit form/picker remains a follow-up before operational rollout.

### 6Z.37 — Dedicated multi-lot showing editor implemented — 2026-12-11

Local Admin now opens a dedicated editor for scheduled showings, initializes current lots, groups selected/search results by ЖК, supports adding/removing cross-project alternatives, and submits full `propertyIds[]` with optimistic version/request ID. It refuses targetless save and refuses opening once showing is terminal or its start time has passed. Event Core performs atomic target validation/replacement and before/after audit in the same transaction. Generic meeting edit remains separate. Booking and buyer-shortlist pickers retain available-only behavior; informational all-status search is calendar-showing-only.

Added a fixture for audited multi-lot PATCH replacement. Fixture AUTHORED / NOT_RUN. CI/tests not run; PostgreSQL/browser/deployment acceptance NOT_RUN.

**6Z.36 follow-up — showing edit UI source implemented:** calendar click opens a dedicated modal for eligible scheduled/future showings. It preloads and groups existing lots by ЖК, permits cross-project add/remove/replace, includes all inventory statuses as informational, and edits event details/attendees plus manager-only responsible agent. PATCH retains optimistic versioning and Event Core audit/authorization/freeze rules. No inventory reservation side effect. Source present; browser/tests/CI/PostgreSQL acceptance NOT_RUN.

### 6Z.38 — Re-audit of dedicated showing editor — 2026-12-11

Re-fetched current source confirms 6Z.37's dedicated scheduled-showing editor is wired from calendar click action to modal, initialized from the event's `properties[]`, backed by all-status calendar-only lot search, and submits a versioned full target replacement. Event Core returns the new property projection and writes before/after property ID arrays into `calendar_event.updated` audit within the transaction. Existing fixture for multi-lot replacement/audit is AUTHORED / NOT_RUN. Showing picker status labels are now localized and explicitly marked as catalog data; no booking authority is implied. The old 6Z.36 prompt-only edit follow-up is superseded by 6Z.37/6Z.38. No CI/tests/PostgreSQL/browser/deployment acceptance.

### 6Z.38 — Post-end showing completion path — implemented, policy acceptance open

Static audit identified an unreachable state transition: showing details freeze at start in UI, while Event Core allows completion only after end; the edit modal's completed option therefore could never work and no separate card action existed. Added a post-end **«Завершить показ»** action for scheduled events, sending status-only PATCH with optimistic version and request ID. The route requires mutation verification, `calendar.event.update`, and `calendar.event.complete`; Event Core validates end time, increments version and records audit in transaction. Removed the dead completed option from the pre-start editor. Calendar reload then exposes existing attendance/per-property feedback actions.

Added status-only completion fixture (AUTHORED / NOT_RUN). Exact runtime grants for manager/responsible agent still need explicit permission-policy verification. No CI/tests/PostgreSQL/browser/deployment acceptance.

UI parity: calendar showing picker now enforces the existing maximum of 20 lots on both create and edit, with immediate feedback.

### 6Z.39 — Calendar showing action authorization — source verified

Closed the open authorization audit item by tracing active composition end to end: `server.mjs` → `createEmployeeLoginRuntime` → `createFirstSliceActionAuthorizer` → `KEY_OS_FIRST_SLICE_ACTION_POLICY` → `createFirstSliceCrmRuntime` → `createCrmHttpHandler`. Confirmed agent and manager can create/update/complete/cancel/record attendance; only manager can assign responsible agent and correct attendance; admin has none of these first-slice calendar capabilities. These are named role capabilities only; repository SQL still scopes record access and agent showing mutations to the responsible agent. The PATCH route requires mutation integrity plus update and transition-specific permissions.

Extended authz fixture for this matrix (AUTHORED / NOT_RUN). Source-level question resolved; no tests/CI/runtime/browser acceptance.

### 6Z.40 — External GitHub donor research — completed (static source review)

Created `docs/research/KEY_OS_GITHUB_DONOR_RESEARCH_2026-12-11.md` with a comparative source-level review of Keystone, OpenEstate, InsulaCRM, Realty CRM, mallyav/CRM and a small real-estate matching API. The review compared donor features, repository activity, licenses, architecture, test evidence and KEY OS policy fit.

Decision: keep KEY OS Buyer Matching v2; no rewrite and no third-party code port. Keystone's fixed weighted score, full inventory scan + sequential upserts, lack of criterion evidence/unknown states and missing license are inferior to the current KEY OS v2 contract. OpenEstate is a useful PostgreSQL/RLS, stage-history, follow-up-scope and race-test-design reference, but is AGPL-3.0 and developer-booking-oriented. InsulaCRM is MIT but its buyer-to-deal wholesale scoring is not apartment inventory matching. Other reviewed CRM repositories are either developer booking systems, small/unlicensed or only useful as QA checklists.

Follow-up inspection of `real-estate-catalog-repository.mjs` and migration `023_real_estate_catalog.sql` confirms that the catalogue stores only local `created_at` / `updated_at`; no developer/provider source timestamp, last-confirmed timestamp, source identity or import watermark is present. The evaluator emits `observedAt: null` and explicitly identifies confidence as coverage-only. **Source freshness is not currently computable.** Generic local `updated_at` must not be represented as developer confirmation. A provider-neutral observation/import contract would need explicit product/source approval before implementation; until then freshness is unknown.

No product source changes. No tests, CI, PostgreSQL, browser or deployment acceptance run.


## 6Z.41 Cross-module source/wiring audit and corrected readiness sequence — 2026-12-11

A current-branch static trace confirms that `server.mjs` composes employee authentication and the first-slice CRM runtime, then mounts `crmRuntime.handleCrmRequest` in the active Event Core HTTP server. The runtime constructs and injects repositories for leads/contacts/tasks/interactions, buyer matching, catalogue, showings/feedback, deals, finance, sales/marketing/agent/operations analytics, notifications/workflow, metadata, saved views/relations and attachments.

This supersedes older blanket statements that the CRM HTTP handler is not mounted. It does **not** establish that every route is authorized correctly, every UI control reaches the route, or that the system has passed runtime acceptance.

Detailed evidence and statuses: [KEY_OS_CROSS_MODULE_SOURCE_WIRING_AUDIT_2026-12-11.md](../audits/KEY_OS_CROSS_MODULE_SOURCE_WIRING_AUDIT_2026-12-11.md).

**Execution order updated:**
1. Route × role × record-scope × action matrix.
2. Local Admin/BFF → Event Core route coverage and orphaned-control audit.
3. Full buyer journey trace from intake through developer-confirmed booking and signed milestone.
4. Migration/release chain reconciliation.
5. Catalogue source provenance and honest last-confirmed freshness.
6. Attachment storage/scanner/retention acceptance, finance source-of-truth reconciliation and metric correctness.

**Owner boundary correction:** replace “inventory availability protection” in the CRM booking requirement with “record developer-confirmed booking evidence”. Developer owns reservation and inventory availability; KEY OS must not reserve, lock or block inventory. No cached-availability scheduling gate or reservation side effect.

Generic workflow expansion remains frozen until the complete producer → dispatcher → queue → worker → effect chain is proven. Matching Engine rewrite remains out of scope. No CI, tests, PostgreSQL, browser or deployment acceptance was run.


## 6Z.42 Route × role × UI wiring matrix and confirmed calendar defect — 2026-12-11

Added [KEY_OS_ROUTE_ROLE_UI_WIRING_MATRIX_2026-12-11.md](../audits/KEY_OS_ROUTE_ROLE_UI_WIRING_MATRIX_2026-12-11.md), tracing the active CRM HTTP handler, action policy, selected repositories and Local Admin request paths.

Key findings:
- Local Admin sends same-origin requests and CSRF tokens for mutations.
- Task status callback is permissive, but repository-level hard-coded transition graph and current-assignee SQL predicate remain authoritative; no bypass identified in the traced path.
- `admin` and `operations` roles have no first-slice action grants; do not infer manager permissions.
- Confirmed P1: calendar showing creation manager-assignment conditional is accidentally inside an HTML string and renders literally, so the responsible-agent selector is absent.

**Next scoped source change:** fix the malformed string concatenation only, preserving existing owner-approved assignment behavior. Then browser-accept the manager and agent create flows when an approved environment is available. Do not run CI/tests under the current instruction.

## 6Z.43 Calendar form fix and showing feedback path — 2026-12-11

Corrected the malformed manager-only responsible-agent selector interpolation in Local Admin showing creation. Source statically re-fetched; browser acceptance NOT_RUN.

Completed a static trace of showing completion → attendance → overall event reaction + next task → per-property feedback. Overall event summary and follow-up task are atomic; per-property feedback writes are independent, sequential and idempotent/resumable, not one multi-property transaction.

Keep the current mandatory next-task rule until the owner explicitly decides whether event-level reaction can exist without a follow-up task. No tests, CI, PostgreSQL, browser or deployment acceptance.

## 6Z.44 First-agency release control and booking-boundary correction — 2026-12-12

The first-agency release scope, capability register, ordered work packages and acceptance gates are consolidated in [KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). Use that document as the execution queue.

**Supersedes stale booking work package:** prior Phase 2 WP 2.5 language requiring KEY OS canonical booking, inventory row locks, availability rechecks and competing-booking race acceptance is withdrawn. The owner-approved rule is that the developer owns inventory availability and reservation confirmation. KEY OS only records developer-confirmed booking evidence and agency-side lifecycle. No KEY OS reservation/hold/lock/block or inventory-booking race implementation is allowed. Showing remains a separate calendar event and never reserves inventory.

Other older roadmap content remains valid only where consistent with this boundary and the current first-agency single-agency scope. No CI, tests, PostgreSQL, browser or deployment acceptance was run.


## 6Z.45 Active deal-create inventory mutation removed — 2026-12-12

The manager route `POST /api/crm/leads/:leadId/deals` was statically traced through the active Event Core composition to `deal-repository.mjs`. Its previous implementation locked property/project rows, gated on availability/bookability, set the property to `reserved`, and wrote property history/audit. This was an active product-boundary regression.

Corrected in commit `14d535e74dab530fdb7ecc110995eca3f2eccac9`: the deal command now resolves only canonical property/project identity; it does not lock or mutate inventory, gate on availability, or write property reservation history/audit. Manager UI copy now says it records an already developer-confirmed booking. The PostgreSQL acceptance fixture was updated to assert no inventory mutation (AUTHORED_NOT_RUN).

This supersedes any older source or roadmap language that treats KEY OS as reservation authority. The current command still does not store a dedicated developer confirmation reference/evidence artifact; that remains an owner decision.


## 6Z.46 Deal trigger and lifecycle chain reconciled — 2026-12-12

Extended the corrected booking-boundary trace through schema:
- Migration 011 installs the immutable deal insert audit trigger.
- Migration 025 replaces its audit payload to include canonical project/property IDs.
- Migration 026 seeds the first `booking_confirmed` lifecycle event after deal insert.
- All of these triggers execute in the same database transaction as the deal insert; the repository's advisory idempotency lock protects retries.
- Migration 025's stale comment that said the deal property reference reserves the apartment was corrected to describe an informational canonical reference to a developer-confirmed booking.

This is source-level trace only. PostgreSQL fixture AUTHORED_NOT_RUN. Dedicated developer confirmation reference/evidence remains an owner decision. See First Agency Release Control section 15.


## 6Z.47 Deal lifecycle no longer mutates developer inventory — 2026-12-12

Removed the lifecycle repository's `completed → sold` and `cancelled → available` property status updates and its `booked_property_not_reserved` guard. The agency lifecycle is now independent of catalogue inventory status. Updated PostgreSQL fixture to preserve a simulated developer-owned `reserved` status across cancellation and completion (AUTHORED_NOT_RUN). Source commit `9bb0d8115543c178a58344cf8475959d33af34c6`. No tests/CI/PostgreSQL/browser acceptance.


## 6Z.48 Agency-side deal closure wording — 2026-12-12

Changed the Local Admin lifecycle and analytics label for `cancelled` from reservation cancellation language to `Сделка закрыта без результата` / `Закрыта без результата`. KEY OS records agency workflow closure only; developer reservation status is external. Browser acceptance NOT_RUN. Source commit `c1e5b250d93afa1e618fabafb8b0adb423fb0a91`.

## 6Z.49 Finance manager workflow statically traced — 2026-12-12

Confirmed mounted manager path for commission basis → commission receipt → reconciliation → agent allocation → agent payout, plus expenses and partial expense payments. Runtime and repository action checks are explicit; finance writes are transactional/idempotent; database triggers audit changes. Unreconciled movements are separated from reconciled cash and expected commission is labelled non-cash.

Do not expand scope blindly. Release gaps: no refund/reversal HTTP/UI route; deal finance read model not mounted; no commission-basis correction API/UI; receipt can be recorded against a deal with no/unconfirmed basis (owner policy); evidence references are not independently verified; no bank import/opening balance/statutory accounting. See First Agency Release Control section 18. Finance PostgreSQL fixtures AUTHORED_NOT_RUN; no CI/tests/DB/browser acceptance.

### Finance monthly compensation reporting caveat — 2026-12-12

Monthly earned commission is grouped by receipt/refund date, while payouts are grouped by manager-selected compensation month. The monthly `net_due` is not a rolling carry-forward balance and can mislead when payouts occur in a later month. Clarify report semantics before payroll approval. See First Agency Release Control section 18.

## 6Z.50 Finance policy decisions implemented — 2026-12-12

Owner-approved: no commission receipt without a confirmed documentary basis; refunds deferred; no per-deal Finance panel. Implemented transactionally in finance repository with basis `FOR SHARE`, confirmation/amount/evidence/currency validation, and UI picker filtered to confirmed deals. Unit fixture authored, NOT_RUN. No CI or runtime acceptance. See Release Control section 19.

## 6Z.51 Deal-to-Finance boundary verified — 2026-12-12

Lifecycle status changes do not automatically recognize commission or cash. Finance basis, receipt, reconciliation, agent allocation and payout remain independent manager operations. Agent allocation requires confirmed basis; payout capacity is limited by reconciled net receipts. Do not couple lifecycle `completed` to cash receipt without an explicit business rule. See Release Control section 20.

## Deal document management gap — 2026-12-12

Do not create a second attachment subsystem: reuse the existing KEY OS attachment pipeline. The missing domain layer is a deal-specific checklist/evidence projection above generic attachments. Before implementation, define with the owner: document categories required by the agency; which are conditional on mortgage/developer/deal type; whether a checklist item means requested, received, reviewed internally, handed to developer, or externally accepted; responsible agency role; dates and evidence references; and replacement/version behavior. Keep developer legal processing outside KEY OS. The lifecycle stage remains a high-level agency milestone, not proof of document completeness. No universal document list or new transition gate is approved. See Release Control section 21.

## 6Z.52 Deal document workflow audit — 2026-12-12

Static trace completed for lifecycle events, generic deal attachments, upload/scan/review, lifecycle HTTP route, runtime action authorization and migrations 026/056/060/061.

Findings:
- Migration 060 intentionally makes the signed contract copy optional and documents that developer legal teams own legal preparation/processing. Do not restore migration 056's former mandatory-evidence constraint.
- contract_signed remains manager-authorized and requires signedAt. Optional evidence, if supplied, must be a clean-scanned available attachment belonging to that deal. Manager review of generic attachments is separate and optional; it is not developer legal review.
- Generic deal attachments are visible in the deal card, but they are not classified into document types. No checklist, required-document matrix, missing-file projection, pack-completeness calculation or required attachment gate exists for documents_received / documents_handed_to_developer.
- Lifecycle status transitions store actor, event time, note and (for signed contract) signed date/evidence. No dedicated document-pack assignee or developer acknowledgement is modeled.
- This is a real scope/readiness gap only if the first agency needs KEY OS to manage document-pack completeness. It is not a reason to build a parallel legal document system or to move developer legal work into KEY OS.

No source implementation was changed. Next work is policy discovery only: define the agency's exact document pack, who checks it, what “received” means, how developer handoff is evidenced, and whether a developer acknowledgement is needed. Do not add a checklist or block transitions until those rules are approved. Static only; no tests/CI/PostgreSQL/browser/deployment acceptance.

See First Agency Release Control section 21.

### Follow-up UI data-quality correction — 2026-12-12

Local Admin now leaves the actual contract-signing date blank until the manager enters it, rather than silently pre-filling the current time. Lifecycle history displays both the actual signed date (signed_at) and the separate time the agency recorded the milestone (created_at). This preserves the distinction between the underlying event and its later CRM entry. Source SHA: bcf9766a8907c87a1ecb15cc6ed0741aca84c10a. Static source verification only; browser acceptance NOT_RUN. No tests or CI run.

## Donor parity result — deal document checklist

Reuse Twenty's generic attachment pattern and KEY OS's existing secure attachment pipeline. Borrow Victory's typed DocumentRequirement + template-builder pattern (per-deal kinds, conditional applicability, actor/timestamps, optional SLA) as a design reference only. Do not copy its Russian document taxonomy or assume it describes Topnlab internals.

Design proposal: docs/architecture/KEY_OS_DEAL_DOCUMENT_REGISTER_DESIGN_2026-12-12.md. Next work is owner policy confirmation, then schema/API/UI implementation. No second file store. No automatic document-to-requirement matching in first slice. No lifecycle stage gate until explicitly approved. Status DESIGN ONLY / NOT_IMPLEMENTED.


### Donor implementation detail — Victory DocumentChecklist

The Victory source was inspected directly (nick4man/victory, commit 12c3c0f41c24bcf49fe1a04ad94c0f983ed4760e): DocumentRequirement anchored to LeadEvent/Property, TemplateRegistry with required/conditional items, idempotent Builder, Manager transitions, actor/time fields, SLA assessor/reminders, and OCR ClientDocument auto-match. Adapt the requirement/template/manager concepts only. Do not copy its taxonomy, TelegramUser auth, OCR/PII intake, Nextcloud, auto-receive threshold or LeadEvent anchoring. KEY OS Deal + existing attachment subsystem remain canonical. Design spec: docs/architecture/KEY_OS_DEAL_DOCUMENT_REGISTER_DESIGN_2026-12-12.md. DESIGN ONLY / NOT_IMPLEMENTED.


### KEY OS technical blueprint completed — deal document register

Static trace now grounds the design in KEY OS's immutable key_deals identity (011), append-only lifecycle events (026/061), polymorphic deal attachments (034), attachment security repository, Event Core HTTP routing and Local Admin deal page layout. Design blueprint proposes three domain tables (deal items, attachment links, append-only item events), same-deal + clean-file validation in repository, optimistic versioning, actor-scoped idempotency, scoped routes and explicit authz grants. Existing generic attachment panel should be relabeled «Файлы сделки»; a separate «Чек-лист документов» widget must not be conflated with lifecycle history. See docs/architecture/KEY_OS_DEAL_DOCUMENT_REGISTER_DESIGN_2026-12-12.md sections 12–13. DESIGN ONLY / NOT_IMPLEMENTED. Owner policy decisions remain open; no migration or runtime code changed.


### Owner decision: manual deal-document register first

First release has no pre-seeded document catalogue or templates. Employees manually create requirements within each deal; type_key is optional and title is the deal-specific requirement. No global developer/mortgage/deal-type packs, no universal mandatory checklist, and no lifecycle gate. Required/optional is selected per item. Status transitions, physical-only receipt, external acknowledgement evidence and waiver authority remain unapproved and must be confirmed before transition code is implemented. See design spec section 14.


### Implementation update — deal document register (2026-12-12)

Owner approved the linear status sequence: `needed → requested → received → handed_off → acknowledged`. Implemented the first manual deal-scoped register on `feature/key-os-phase2-won-milestone-ui`:
- Migration `066_deal_document_register.sql`: requirement rows, links to existing secure attachments, append-only item events.
- Repository: agent/manager role boundary, current lead-assignment scope for agents, idempotent create/transition/link commands, optimistic versions, audit writes, same-deal + clean-file attachment validation.
- Event Core: collection/detail/transition/attachment-link routes and explicit action grants.
- Local Admin: separate «Чек-лист документов» beside «Файлы сделки»; manual title, required/optional, optional due date, approved status actions, link to already uploaded clean files.
- No seeded catalogue/templates, OCR, automatic matching, reminders, waiver, legal review, lifecycle gate, deal-completion gate or inventory side effects.
- Open owner policy: whether a physical-only document may be marked «Получен» without a digital attachment; whether an external acknowledgement must include a source reference/evidence. Current implementation permits received without an attachment and treats acknowledgement as a manual employee record, not independently verified. These semantics must be confirmed before operational reliance.
- Fixture `deal-document-register-repository.test.mjs` authored / NOT_RUN. No tests, CI, PostgreSQL, browser or deployment acceptance. Migration application and production runtime remain NOT VERIFIED.
- Static review found and corrected the due-date timestamp regex; acknowledgement was left without a mandatory evidence prompt because evidence policy was not approved.

### Static follow-up — API and schema fixture coverage

Added focused source fixtures to `crm-http.test.mjs` for all document-register routes, named-action authorization, CSRF rejection, strict payloads and repository delegation; added `schema.test.mjs` assertions for migration 066, the approved state graph, append-only event triggers and same-deal clean-file boundary. Tightened due-date parsing to reject impossible calendar dates and updated its fixture. All fixtures remain AUTHORED / NOT_RUN; no tests or CI were executed.


### Migration integration blocker — static verification (2026-12-12)

The document-register migration is not connected to an executable Event Core migration path. apps/event-core/server/src/server.mjs starts the runtime without applying migrations; apps/event-core/server/package.json has no migration script. The internal runner at apps/local-admin/scripts/migrate-postgres.mjs only scans apps/local-admin/docs/db/migrations, not apps/event-core/server/sql/. Event Core SQL also has duplicate numeric prefixes and no canonical manifest. Consequently migration 066 remains AUTHORED / NOT_APPLIED. Do not route it through the Local Admin migrator or apply it by filename. Next engineering prerequisite: design and review an Event Core migration manifest/history mechanism against the existing SQL inventory, then obtain a disposable PostgreSQL acceptance environment. No DB operation was performed.


### UI follow-up — idempotent manual creation

Static review found that the manual checklist form retained its idempotency key even after the user edited fields following an ambiguous failed request. The UI now clears that key on form input: unchanged retries retain the key and remain idempotent; an edited payload receives a fresh key. Added a static Local Admin UI contract fixture covering deal-record mounting, approved labels/actions, required-vs-optional choice, date serialization and this idempotency behavior. Fixture AUTHORED / NOT_RUN; no tests or browser acceptance.


## Active implementation delta — WP-0.4k / WP-0.4l — 2026-12-12

- Notification SQL scope and runtime injection have been statically reviewed. A dedicated repository regression suite now covers actor-bound agent sources, manager-only team-wide branches, per-actor receipts and invalid principals/limits. Test authored, NOT_RUN; PostgreSQL/migration acceptance NOT_RUN.
- Authenticated logout is now source-wired across browser UI, Local Admin BFF, Event Core HTTP and employee auth runtime. It requires the session-bound CSRF verifier for a live session, revokes only the current authenticated session, and clears the HttpOnly cookie. Logout module, HTTP server and BFF regression tests are authored, NOT_RUN.
- The next acceptance gate is a real browser session replay: login → logout → replay old cookie → expect 401. Also verify CSRF denial does not revoke a live session and repeated logout is harmless.
- WP-0.4 remains open: session bootstrap/CSRF rehydration, remaining UI response projections, finance pagination/older-deal selection and full browser acceptance are not closed. No CI, test runner, GitHub Actions, PostgreSQL, migration apply, browser or deployment was run.


### WP-0.4m — restore browser session after reload — 2026-12-12

The auth UI now writes the synchronizer token returned by login/MFA to a host-only `__Host-key_os_csrf` cookie (`Secure`, `SameSite=Strict`, `Path=/`, no Domain). On page load it validates the cookie format and confirms the existing HttpOnly session by calling authenticated `GET /api/crm/me`; only then is the workspace restored and the CSRF token returned to memory. If the session is missing, expired or revoked, the CSRF cookie is cleared and login is shown. No localStorage/sessionStorage is used. Logout clears the CSRF cookie after successful session revocation.

Static/integration assertions added to `auth-proxy-mode.integration.test.mjs`; blob `4519b342e3271a878b2346e09ba1b9b1917ad497`, NOT_RUN. Browser acceptance remains open: live session reload, expired/revoked session reload, logout, and old-cookie replay. WP-0.4 is still open; do not mark auth runtime verified.

### WP-0.4n — finance read-list pagination — 2026-12-12

Finance list pagination is now source-wired end to end for the deal picker, unreconciled movement queue, expenses, agent-compensation register and payout history. Read models use bounded offset plus a one-row lookahead; Event Core validates the deal-picker pagination contract; Local Admin BFF explicitly allows `limit`/`offset`; UI tracks independent continuation state and appends pages through per-list controls. Compensation rows and payout history have independent offsets over their existing shared read endpoint.

Regression tests are authored for read-model pagination/lookahead, HTTP query bounds/forwarding and BFF query allowlist forwarding/rejection. NOT_RUN. This closes the implementation portion of FIN-READ-UI-02, not release acceptance. Offset pagination can shift under concurrent writes; assess real workload before adding cursor/count complexity. No CI, test runner, PostgreSQL, browser, migration or deployment acceptance was run. WP-0.4 remains open for other response projections and browser acceptance.

### WP-0.4o — contact and catalogue projection audit / catalogue read repair — 2026-12-12

Completed the static UI/BFF/Event Core/repository trace for generic contact records and the property catalogue. Agent contact records remain scoped through currently assigned leads; managers use active-manager agency scope on generic record routes. Contact PII projection is fixed to `id,name,phone,email,created_at,updated_at`. Contact-leads widget is capped at 100 by repository and displays at most its configured subset (default 10); no pagination is exposed, so it is a summary rather than complete lead history.

Catalogue reads are available to agent/manager; writes remain manager-only. BFF/Event Core query allowlists agree. The catalogue page read returns items and total from a single read-only REPEATABLE READ transaction. Developer phone/email are actually rendered to agents; owner decision FIELD-05 remains open and no masking decision was invented. The manager direct contact-detail endpoint remains an owner UX/API decision.

A real source defect was repaired: restored the truncated `listPage()` and missing `count()` method in `real-estate-catalog-repository.mjs`. Added regression tests for contact role scope and projection. Existing catalogue snapshot/filter tests and new contact tests are authored/updated, NOT_RUN. No CI/test runner/PostgreSQL/browser/migration/deployment was run. WP-0.4 remains open for other response projections and browser acceptance.

### WP-0.4p — catalogue request sequencing — 2026-12-12

Fixed a UI race in the real-estate catalogue: rapid category/filter/page changes could let stale requests overwrite current data. The loader now snapshots query state and uses a monotonically increasing request sequence; stale primary/dependency responses are ignored, and only the active request may change result/error/loading state. Leaving the catalogue workspace invalidates pending writes by ownership check. Static regression test authored in `catalog-ui-request-sequence.test.mjs`, NOT_RUN. No CI/test runner/browser/runtime/DB/migration/deployment executed. WP-0.4 remains open.

### WP-0.4q — primary lead-list request sequencing — 2026-12-12

Fixed stale-response overwrite risk in the primary CRM lead list by sequence-guarding requests and snapshotting pagination/group inputs. Added static test `lead-list-request-sequence.test.mjs`, NOT_RUN. No CI/test runner/browser/runtime/DB/migration/deployment executed. Further list-loader audits remain in WP-0.4.

### WP-0.4r — finance overview request sequencing — 2026-12-12

Fixed stale range/refresh response overwrite risk in the finance overview using a request sequence and finance-workspace ownership guard. Only the current request can commit response groups or clear loading/error state. Static test authored in `finance-overview-request-sequence.test.mjs`, NOT_RUN. No CI/test runner/browser/runtime/DB/migration/deployment executed. WP-0.4 remains open.


### WP-0.4s — deal/document access after reassignment — 2026-12-12

Completed a static cross-layer trace for document register, deal lifecycle history, secure attachments and financial evidence after lead reassignment:
- Document register collection/detail and lifecycle history resolve agent access through the current key_leads.responsible_user_id; document item mutations use the same scope and lock deal+lead before item rows.
- Deal attachment listing/download authorization also follows the current lead assignee. The download path holds an attachment shared lock through authorization and URL issuance; deletion takes the conflicting update lock.
- Event Core HTTP routes delegate to the scoped repositories; deal.document_item.read is available to agent/manager, runtime injects both repositories, and Local Admin BFF explicitly allows document-item and lifecycle routes.
- Signed lifecycle events and document-item events are append-only (including truncate guards). Signed-contract evidence attachments and commission-basis evidence attachments are retained and protected against identity/integrity mutation. Commission evidence links are append-only. Reassignment changes current access, not historical booking/commission facts.
- No source defect requiring a production-code change was found in this slice. Added cross-contract coverage to tests/deal-assignment-finance-contract.test.mjs for current-assignee scope, HTTP/BFF/runtime wiring and historical-evidence immutability. Commit 2d20d39f2b6c230555e4d377162eaff20591ebdc; test AUTHORED / NOT_RUN.
- Migration runner work supersedes the earlier migration-integration blocker note above at the implementation level: a guarded Event Core runner, independent migration history, checksums, ordering, preflight gates and unknown-history fail-closed checks now exist. It has NOT been executed against PostgreSQL; schema adoption and migration acceptance remain NOT VERIFIED.
- No test runner, CI/GitHub Actions, PostgreSQL, browser, migration apply or deployment was run. This closes only the static reassignment-access/evidence-retention slice; WP-0.4 and runtime acceptance remain open.


### WP-0.4t — remaining CRM read-loader sequencing — 2026-12-12

Static audit identified three remaining stale-response windows in Local Admin:
- Sales analytics range/refresh requests could resolve out of order. Added a monotonically increasing request sequence, snapshot date parameters, and active analytics/sales-tab ownership checks before committing report/error/loading state.
- KPI month requests could resolve out of order and mix agent, plan and performance projections from different periods. Added a request sequence, period snapshot, and active analytics/sales-tab ownership checks around the combined Promise.all result.
- Custom lead-value reads could commit an older set of record values after a newer lead-set request, including after the input set became empty. Added a request sequence; the empty-input branch now invalidates pending requests and resets loading/error state; only the current request may commit results/errors/loading state, and values are projected against the current selected lead.

Added Local Admin source-contract fixture `tests/crm-ui-request-sequence.test.mjs` covering all three guards. UI source and test fixture were re-read from GitHub after writes. Commits: app changes `bc8b4b65bde126d19f7c4d2e13baf992f3c39450` and `13692167be835528e361127638c3969e28746bea`; tests `9ce4a118d491edc4a51fe2273fed956eef4e7c26` and `43ad17a9a592e8d1b5e5f6d9b1a5e70c6f46ed71`. Test fixture AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. Further loader audits and browser acceptance remain open; WP-0.4 is not closed.


### WP-0.4u — document register and attachment review queue request sequencing — 2026-12-12

Continued the Local Admin stale-response audit and found two additional races:
- Deal document-register collection reads could let an older request overwrite a newer selected-deal result; stale errors and finally blocks could also affect the current loader state. Added a request sequence and current-deal guard for success, error, loading and render commits.
- Attachment review-queue refreshes could resolve out of order or commit after leaving the documents workspace. Added a request sequence and documents-workspace ownership guard for result/error/loading/render commits.

Added two source-contract cases to `apps/local-admin/tests/crm-ui-request-sequence.test.mjs`. App source and fixture are to be re-read after write; tests AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. The detail-item loader, same-parent attachment refreshes and remaining CRM loaders remain candidates for further static review; WP-0.4 is not closed.


### WP-0.4v — attachment/document detail races and workspace read invalidation — 2026-12-12

Continued static review of Local Admin read paths:
- Deal attachment list refreshes now use a request sequence and capture the active record-load generation. A response is committed only while the same attachment-state object, deal, object workspace and record generation remain active. Stale errors and detached state objects are ignored; loading/render cleanup is limited to the owning request/state.
- Document-item detail reads now use per-item request sequences and require the same active deal, object workspace and record-load generation before updating detail cache or surfacing an error.
- Document-item list reads now also validate object type, active workspace and record-load generation, not only the deal ID.
- Object metadata refreshes now use a request sequence so older manual reloads cannot overwrite newer metadata or clear the newer loading state.
- `invalidateCrmWorkspaceReadRequests()` now invalidates in-flight lead-list/timeline reads when leaving the records workspace and object-list/detail reads when leaving the objects workspace. This complements per-request guards and prevents hidden stale responses from committing after navigation.

Added five additional source-contract tests to `apps/local-admin/tests/crm-ui-request-sequence.test.mjs` (10 tests total in that fixture), covering attachment refresh ownership, document detail generation, document list object/workspace scope, metadata reload sequencing and workspace invalidation. App and test files were re-read from GitHub after writes. Commits: app `b3cb39416940ae95c9a5963cc0623503e2dbb8c6` (attachment/document loaders), app `071c4d09d0de9bc68fc499f2b678d29ce3273a4b` (metadata and workspace invalidation), tests `e298f776578047f85318bc0c8210b215aafc51c0` and `9d6ff6065f44701709f593bf03b3cd6afa3948e3`. Tests AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. WP-0.4 remains open; remaining read-loader audit and full runtime acceptance are outstanding.


### WP-0.4w — clear prior record evidence projections on selection change — 2026-12-12

A further UI context audit found that `loadCrmObjectRecord()` changed the selected record before clearing the previous deal's document and attachment projections. During the next record's initial fetch, the previous deal's files could therefore remain visible under the newly selected record until its attachment/document requests completed. This was a presentation-context isolation defect (the server-side scope checks remain authoritative).

Fixed by clearing `documentItems`, `documentItemsLoading`, `documentItemsError`, `documentDetails` and replacing the record-attachment projection immediately when a record load starts, before the first `/api/crm/records/:objectKey/:recordId` request. Added a source-contract regression asserting the reset occurs before the network request. App and fixture re-read from GitHub after writes. Commits: app `bc802a80014ccd9e3888b4064ef6a41766aa928b`; test `437126b7a83fb6aeea178f7caded180cc6b3d268`. Test AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. WP-0.4 remains open.


### WP-0.4x — CRM list pagination, saved views and hidden-workspace invalidation — 2026-12-12

Continued static review of collection loaders and navigation boundaries:
- `loadCrmLeads()` now snapshots the requested saved-view ID, grouping and starting workspace. It commits list rows, totals, offset and selection only while the same request, workspace, grouping and saved-view context remain active. Stale failures are suppressed instead of bubbling into UI-level toast/error handlers. The offset is captured per request, so an older pagination response cannot append into a newer query.
- `loadCrmObjectRecords()` now publishes collection errors only while its object and object workspace are still current; stale failures no longer overwrite the active collection's error state.
- `loadSavedLeadViews()` now sequences refreshes and verifies the current authenticated user before applying saved views/defaults or changing loading/error state.
- Leaving the records workspace now invalidates pending timeline, relations, buyer-matching and calendar reads in addition to the lead list. Their loading flags are released at invalidation so an abandoned append cannot leave the next visit stuck in a loading state.

Added four source-contract tests (15 tests total in `crm-ui-request-sequence.test.mjs`) for lead pagination/query identity, stale object-list errors, saved-view refresh ownership and record-workspace read invalidation. App and test fixture re-read from GitHub after writes. Commits: app `6e471bee210ae52395c5acd56fd749d85771bf4e` and `c1d460027e1a8888d6fc19ebfa6e875a28bf3570`; tests `f80eb664e8008a799adf205dd3f2af555888b644` and `14d90ae1188c15a302edb7423ad83402fbb50926`. Tests AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. WP-0.4 remains open.

### WP-0.4y — suppress stale finance-pagination errors after navigation — 2026-12-12

Static review of the finance continuation loader found that a failed next-page request could still emit a toast after the user had left the finance workspace. The response data was already protected by the finance overview generation and pagination-state identity, and the finalizer already avoided rendering into a hidden workspace; the error path lacked the same workspace ownership check. Tightened the toast condition to require the same overview generation, same pagination state object and active finance workspace. The finalizer still releases the owning page's loading flag, while rendering only when finance is active.

Added a source-contract regression to `apps/local-admin/tests/crm-ui-request-sequence.test.mjs`. App and fixture are to be re-read after writes. Test AUTHORED / NOT_RUN. This is a narrow stale-notification correction, not proof of finance pagination runtime correctness. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. WP-0.4 remains open.

### WP-0.4z — invalidate calendar reads when switching back to list view — 2026-12-12

Static navigation tracing found that switching from the CRM calendar to the lead-list view did not invalidate an in-flight calendar collection request. The sequence guard already handled month/date changes and leaving the records workspace, but a response could still populate the hidden calendar state and trigger a workspace render after the user had returned to the list. The view switch now increments the calendar request generation and releases its loading flag whenever the target view is not the calendar; entering calendar still starts a fresh read.

Added a source-contract regression to `apps/local-admin/tests/crm-ui-request-sequence.test.mjs`. App and fixture are to be re-read after writes. Test AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. WP-0.4 remains open.


### WP-0.4aa — guard stale metadata fallback in object collection loader — 2026-12-12

A focused review of the object collection's nested metadata request found one remaining stale-write path: when the metadata request failed after the user had switched to another object or left the objects workspace, the nested catch still assigned an empty `customFields` array to the shared record-browser state. The success path already checked request ownership, but the failure fallback did not. The catch now applies that fallback only while the same object-list request still owns the active object workspace.

Added a source-contract regression to `apps/local-admin/tests/crm-ui-request-sequence.test.mjs` asserting both the post-await ownership check and guarded fallback. App and fixture were re-read from GitHub after writes. Commits: app `af10e21a4b3e380e962dce701e9068f635f9e5cc`; test `613a113256d26eaea688c48737f8400c47f2c8d9`. Test AUTHORED / NOT_RUN. This closes only the identified stale fallback path, not the broader object metadata/runtime acceptance. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. WP-0.4 remains open.


### WP-0.4ab — finance deal-evidence detail request sequencing — 2026-12-12

Static review of the finance evidence detail action found that repeated requests for the same deal were guarded only by selected deal ID. Two requests for the same deal could therefore resolve out of order, and an older catch/finally could publish an obsolete error or clear the newer request's loading state. Added a monotonically increasing request sequence and a shared current-request predicate requiring the same selected deal and active finance workspace. Success, error, loading cleanup and rendering now commit only for the owning request.

Added a source-contract regression to `apps/local-admin/tests/crm-ui-request-sequence.test.mjs`. App and fixture were re-read from GitHub after writes. Commits: app `123bff6f5628ca1d103bf88f30419f141d999721`; test `bd129fad6d015732f561f7ca711457ddfb528b52`. Test AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. This is a narrow finance detail-read correction; WP-0.4 remains open.


### WP-0.4ab — guard asynchronous related-lead navigation against stale origin context — 2026-12-12

Static review found that `openCrmRelatedLead()` awaited a lead-detail request and then unconditionally switched the workspace to that lead. If the user navigated to another record, changed the lead selection or left the originating view while the request was pending, the late response could unexpectedly pull the UI back to an obsolete related lead. The loader now uses a monotonic request generation and snapshots the originating workspace, object/record, selected lead and record/list subview. It applies the navigation only while that context remains unchanged; stale errors are suppressed as well. This is a client-navigation ownership guard only and does not replace server-side record authorization.

Added a source-contract regression for the request generation, origin-context snapshot, post-await guard and stale-error suppression. App and test fixture re-read from GitHub after writes. Test AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. WP-0.4 remains open.


### WP-0.4ac — unify finance evidence refresh ownership — 2026-12-12

Follow-up review found two mutation-success paths (commission-basis evidence add and revoke) bypassing the sequenced finance evidence detail loader and issuing direct GET requests. A late response from either mutation flow could overwrite the currently selected deal's evidence detail. Extracted `loadCrmDealFinanceEvidence(dealId,{select})` as the single guarded read path; it owns sequence, selected-deal and active-finance-workspace checks across success, error, loading cleanup and render. The manual evidence-load action and both post-mutation refreshes now use this helper. Selecting a deal clears the previous detail before loading.

Updated the source-contract regression to assert the helper's ownership checks, manual selection delegation, both mutation refresh delegations, and absence of the old direct assignment. App and test fixture commits: `00ccd8b606c4a128c3969ab29e86af2d4841c037`, `99c28f030ab5fd510e5ee60a554968d4c3bb78f4`. Test AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. WP-0.4 remains open.


### WP-0.4ad — serialize finance writes and preserve retry identity — 2026-12-12

Static review of the ten Local Admin finance mutation forms found a shared-state race: every operation toggled one boolean `finance.saving`, while the overview loader's `finally` also reset it. A successful first write could therefore unlock other financial controls while another mutation remained active. In addition, rendering the workspace from a failed-write cleanup could discard the form's DOM-held idempotency key, making an ambiguous retry use a new key.

Added a centralized single-writer guard shared by all ten finance mutation forms (commission basis, receipt, reconciliation, agent allocation, payout, payout reversal, evidence add/revoke, expense and expense payment). The guard rejects a second active submit, marks the active form, disables every finance submit control and period/refresh controls, and holds `finance.saving` until the owning request's `finally`. Cleanup decrements the active-write count, restores controls without rerendering, and therefore retains the original form data and idempotency/request keys after a failed or ambiguous response. The finance overview loader no longer clears the write state in its own `finally`; range and refresh controls also render disabled while saving.

Added one source-contract regression covering all ten form branches, begin/finalize ownership, lock controls, idempotency-preserving cleanup and overview-state isolation. App commit series: `ddd1843b921fdef1ebf7f0568f2ef8502df53401`, `fa4dd811fe166e8190a3821e811b4bd6a751f155`, `ff706f1b3c08b84ffd50dc8e06e024d5cc26508d`, `9e32bfa5d5d1e7bfceefe263d86f7a7f8e5b4d57`, `d7d8b061c893281fc0f76edbfaed818e83b70873`; test commits: `187227d69f39f0decb0795af1b69580dbcae1465`, `10784bced593085c2fe2884b739d2bf58eb83f4c`, `c19023e20f0c1571f9014fa987ebed8c109778c4`, `d21ece4e288f78625c2a82241ee004a8d0d4b6cd`, `3637983ef9958157b16d824e94ab336974fe939b`, `9c5db7a769128eca6ed3bd2ac759ba5a1ce85405`, `ad5c38b7a4056bcc1afff86cdfddc7a024a6d5e9`. Test AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. WP-0.4 remains open.


### WP-0.4ae — isolate partial finance refresh results — 2026-12-12

Static review of the finance overview's `Promise.allSettled` path found that rejected requests left the previous request's arrays/report in shared state while successful sibling requests committed new data. Pagination had already been reset, so the screen could combine stale rows with fresh summaries and could expose stale rows without a valid continuation cursor.

Changed the finance overview refresh to clear all projections and section-availability flags before the first render/network wait, and reset pagination before rendering so old continuation controls cannot be clicked against empty collections. Each of the six independent read groups is now marked loaded only after its response shape is validated. Rejected or malformed groups remain empty and are named in the partial-error banner; each affected table shows a specific “not loaded” message rather than a false empty-state claim. The panel can still display independently successful groups when the overview report itself fails. Deal-dependent commission/receipt/allocation actions now explain when the deal list is unavailable, direct-deal expense class is disabled without its deal list, and new agent allocations are blocked if either the deal or existing-allocation projection failed. This avoids duplicate allocation attempts based on an incomplete list.

Added a source-contract regression for clearing old projections, validating payloads before marking groups loaded, resetting pagination before render, explicit unavailable states and dependency-gated actions. Static trace confirmed the summary endpoint returns both `items` and `totals`, matching the response-shape contract. App commits: `65cdd997c868b30125ceddf2585523fea8d25e8f`, `c7bf03009844d71b01ef0168eddfd098962a8b54`, `91be9b00ae964e44653b1294f3cf75f861cd7afa`, `54c73a9aa25d47f00c62ed62cf4791c4f6fd0eac`; test commits: `85b0079b52167cea078b8c51a81b56180ac218cf`, `6d165940dde855c0d6d8b31511417a2c6892692b`, `60bde4a2bddfddf5c2dea6a7494e09054cfc34d3`. Test AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. WP-0.4 remains open.


### WP-0.4af — distinguish finance mutation success from refresh failure — 2026-12-12

Static tracing of all ten Local Admin finance write handlers found that the POST and the subsequent GET refresh were inside the same `try/catch`. If the server committed a financial mutation but the follow-up overview/evidence read failed, the catch displayed the read error as though the write had failed. That ambiguous message could prompt a duplicate submission even though the mutation had already succeeded.

Added `refreshCrmFinanceAfterMutation()` as a separate post-commit read phase. All ten finance mutation handlers now report the successful write independently, then call this helper. It refreshes the selected deal's evidence where applicable and reloads the finance overview; it inspects both the overview-level error and every partial-section error. Read failures now produce an explicit warning that the operation was saved and must not be submitted again; they never bubble into the mutation catch. If the user has left the finance workspace, the helper does not initiate a hidden refresh or show a misleading failure warning. The original form/idempotency keys remain untouched by the read phase.

Added a source-contract regression asserting the helper's separate read/error handling and delegation from all ten write handlers. App commit: `06e11fb9bb7d33cc0a9e3f869cc31e5316e26038`; test commit: `e5a84d0e0e6558d693e4ce508848c9aac87032c2`. Test AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. WP-0.4 remains open.


### WP-0.4ag — preserve finance period and evidence-deal context during writes — 2026-12-12

Static review after WP-0.4af found a narrower context race in the manager evidence panel. The evidence-deal selector and “load documents” action remained interactive during a financial write. The add/revoke handlers also read `selectedDealFinanceId` after the POST completed rather than capturing the deal represented by the submitted evidence form. If the manager loaded another deal while the write was in flight, the post-write refresh could target that newly selected deal instead of the deal whose evidence was changed.

The evidence selector and its load action are now disabled while a finance write is active, and the delegated evidence-load action rejects attempts while the write lock is held. Evidence add/revoke handlers snapshot the selected deal ID before issuing the mutation and pass that immutable ID to the post-commit refresh. Period change, overview refresh and finance pagination actions now also explicitly reject events while a write is active; the rendered range controls were already disabled, and the event guards make the lock effective beyond visual disabled state.

Added a source-contract regression covering the evidence selector/load lock, guarded period/refresh/pagination events, and pre-POST deal snapshots in both evidence mutation handlers. App commit: `2e0ebb2a344ed7e4f4d3e737653aa683804270bb`; test commit: `333382e447cdf5dfdc2b4a58f1cd248486d53603`. Test AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. WP-0.4 remains open.


### WP-0.4ah — enforce evidence-panel controls in the active write lock — 2026-12-12

A follow-up line-by-line audit found that WP-0.4ag rendered the evidence selector and load button as disabled when `state.saving` was true, and guarded the delegated load action, but `beginCrmFinanceWrite()` did not immediately disable those existing DOM controls. Because the write lock did not itself render the workspace, the controls could remain visually interactive until the post-commit refresh. The event guard prevented a second evidence load, and the submitted deal ID was already snapshotted, so this was a lock/UI consistency defect rather than a demonstrated cross-deal write.

`beginCrmFinanceWrite()` now explicitly disables `[data-finance-evidence-deal]` and `[data-finance-evidence-load]` at lock acquisition. `endCrmFinanceWrite()` restores the selector and re-enables the load button only when evidence is not currently loading. The source-contract regression now asserts both lock acquisition and release behavior. App commit: `b8364f54bfccd1fb76ea95f526fd59f03e97a86b`; test commit: `93cf7f63c78212d33daefb08a9521b26c94df90b`. Test AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL, migration apply or deployment executed. WP-0.4 remains open.


### WP-0.4ai — prevent stale showing-editor focus after modal replacement — 2026-12-12

Static navigation review found one remaining detached-view side effect in `openShowingEditModal()`: after awaiting the property picker, the function unconditionally focused the search input belonging to the original backdrop. If the user closed that modal or opened another showing editor while the request was pending, the property-picker sequence correctly discarded stale data, but the original async opener still attempted to focus its detached DOM node.

The opener now verifies that its backdrop is still connected and is still the active showing-edit backdrop before focusing the search field. This complements the existing picker request-sequence invalidation; it does not change picker data, edit permissions, or server-side authorization.

Added a source-contract regression in `apps/local-admin/tests/crm-ui-request-sequence.test.mjs`. App commit: `cc3f1f221aeca867d8b78c22ced148826bbef541`; test commit: `98b75052ec213bf14ecdda357545c809c5650cbb`. Both files were re-read from GitHub after writes and the expected guard/test were confirmed. Test AUTHORED / NOT_RUN. No test runner, GitHub Actions, browser, API runtime, PostgreSQL, migration apply or deployment executed. WP-0.4 remains open.


### WP-0.4aj — account balance read-model presentation guard — 2026-12-12

The account-balance calculation path is present in the finance read model and is exposed through `GET /api/crm/finance/accounts/balances`; the Local Admin finance workspace already renders per-account confirmed balances, pending inflow/outflow and unallocated exceptions. The read model keeps currencies separate, includes only reconciled movements in confirmed balances, requires both legs of an internal transfer to be reconciled before either leg affects a confirmed balance, and surfaces movements without a usable account/opening-balance context separately.

Corrected the UI heading and explanatory copy: the exception list is not limited to movements with no registered account. It also includes unknown account references, currency mismatches and movements dated before the account's opening-balance date. The copy now explicitly states that these amounts are not added to registered-account balances. Added a source-contract regression for the exception categories and non-addition statement.

Commits: UI `7939f981d4b3f5e6f829b17b6df6b1f02bf98897`; test `4dec27c05a636b977c1f201da81d316a3603361e`. Test AUTHORED / NOT_RUN. No test runner, GitHub Actions, browser, API runtime, PostgreSQL, migration apply or deployment executed. Account balance arithmetic and PostgreSQL acceptance remain unverified at runtime.


### WP-0.4ak — PostgreSQL acceptance for account-balance arithmetic — 2026-12-12

Extended the disposable PostgreSQL Finance acceptance scenario to execute the real `createFinanceReadModel().getAccountBalances()` against the migrated schema and synthetic records. The scenario now reconciles both legs of an internal transfer, verifies that the transfer changes the two registered account balances only after the pair is reconciled, verifies that unreconciled inflow/outflow remain pending and excluded from confirmed balances, and verifies that a separate-currency movement without an account remains in the unallocated queue. Expected balances are asserted independently for RUB bank, RUB cash and EUR account; no cross-currency sum is produced.

Acceptance assertions are authored in `apps/event-core/server/tests/finance-postgres-assertions.mjs`, commit `553bcc28ac315b15535b2e8dcecdfa2554cbc8cb`. This is a test addition only: PostgreSQL acceptance has NOT_RUN, so arithmetic and database behavior remain unverified at runtime. No GitHub Actions, test runner, PostgreSQL, browser, API runtime or deployment was launched. Next: continue closing the Finance read-model/UI contract and ensure account-balance state is clearly distinguished from statutory accounting and bank-reconciled cash; preserve separate currencies and explicit exceptions.


### WP-0.4al — exact decimal formatting in the Finance workspace — 2026-12-12

Static review found that the Finance panel's shared monetary formatter converted PostgreSQL decimal strings to JavaScript `Number` before display. That can lose precision for large numeric values and can introduce binary floating-point rounding in financial totals. Replaced it with string-based decimal formatting: it validates a plain signed decimal, rounds to two display places using the third decimal digit, groups integer digits, and never converts monetary values to binary floating point. Invalid/non-decimal values render as an em dash rather than a misleading zero. Account-balance values continue to be rendered from their original decimal strings.

Added a source-contract regression in `apps/local-admin/tests/finance-overview-request-sequence.test.mjs` to guard the decimal-string path and prohibit `Number`, `parseFloat` and `toLocaleString` in the formatter. App commits: `b532e90dcda682d00f1f11e866a7ba4ccf7f36f3`, `f6a9b4fe7a9846a33825f56eea077f2f5498dc63`, `3d83a25baeabc6e0f82d1a1eff3886cdad81a988`; test commits: `9a6a6bcea850b7ee79d743732173c820438f458e`, `a105227ad05c19c8bf89fe01c6f0a91adbefd541`, `d500094eb4049e029e8f75c942f56c327d109154`, `c501578b01800acc049c6df41ad4bfd4299307d2`. Test AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL or deployment executed.


### WP-0.4am — disclose the account-balance snapshot date — 2026-12-12

The balances endpoint returns an explicit `asOfDate` (defaulting to the current server date), but the Finance panel did not show which date its confirmed/pending figures represented. Added the returned snapshot date to the account-balance panel heading so managers can distinguish the balance snapshot from the selected movement/report period. Added a source-contract regression for the visible date label. App commit: `5fa4d72b0a525fd26f52137fa46d8d0ad6729481`; test commits: `cbbf4965b7c142a77cbb86cfcc7cc0dc6ca48fd1`, `04762de6016e6bd3ced6fef9751878c542fa2eee`. Test AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL or deployment executed.


### WP-0.4an — separate period movement activity from account cash position — 2026-12-12

The Finance workspace already loaded the account-balance read model separately from the date-range movement summary. The latter is grouped by currency, direction and reconciliation status, but its heading alone could be mistaken for an account cash-position figure. Renamed the section to “Движения денег за период”, displayed the selected period, and added explicit scope text: this is a period activity register, not an account balance; unreconciled and unallocated operations do not establish cash held in registered accounts; currencies are not added together. Added a source-contract regression. App commit: `5587495ded4eb418ef74929999763382e76456db`; test commit: `22b2a3a84df09ce3907ba76e5494c7201970b954`. Test AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL or deployment executed.


### WP-0.4ao — distinguish registered expense payments from reconciled outflow — 2026-12-12

Corrected an expense-register semantic mismatch. Previously `paid_total` included every recorded expense-payment movement, including unreconciled ones, while the UI labeled the value “Оплачено”. The read model now preserves `paid_total` as the amount reserved by all registered payments (so outstanding capacity is not accidentally offered twice), and additionally returns `reconciled_paid_total` and `pending_payment_total`. The UI labels these separately as “Зарегистрировано к оплате” and “Подтверждено сверкой”; remaining amount is explicitly “Остаток к регистрации”. Added a focused read-model regression test. Read-model commit: `e1f40289cb7b321ad7ec9c1ba2a0a2c2c1e5a005`; UI commit: `a566d0c658752be16f39af7d5ce9605d64ecb647`; test commit: `06e0e9c87088b2474ce611786902b7e328a0e5b6`. Test AUTHORED / NOT_RUN. No CI, test runner, browser, API runtime, PostgreSQL or deployment executed.


### WP-0.4ap — constrain expense-payment reversals — 2026-12-12

Static inspection found that the generic movement reversal constraint enforced opposite direction, matching expense/deal links and total reversal capacity, but did not require an expense-payment original to be reconciled before a return could be registered. That allowed a reconciled return to be linked to an unreconciled payment; the expense read model subtracts reconciled reversals from registered payment totals, which could therefore produce a misleading negative/residual payment state and split registered versus confirmed totals.

The repository now accepts an expense-payment reversal only as an `other_inflow` linked to the same expense/deal/currency and a reconciled original outflow. It locks the original movement and reserves capacity across all linked reversals, including unreconciled reversals, before insertion. Added migration `075_expense_payment_reversal_guard.sql` to enforce the reconciled-original/inflow rule at the database trigger boundary as well. Added a focused source-contract regression covering repository and SQL guards.

Repository commit: `45f0664929ab871bcd767a80e92635c13835f55d`; migration commit: `5365d8ff0d0d5d88068699de7434c1e2a2f549fc`; test commits: `f20311387b565188da83a3b5efd9acc0aef217a1`, `0e5576c1d564c007492dcf5ebcf1f90565b09479`, `9340d656476d1937b8fb80b26fb8fb317c310473` (assertion regex correction). Test AUTHORED / NOT_RUN. Migration NOT_APPLIED. No unit tests, GitHub Actions, PostgreSQL, browser, API runtime or deployment executed. Runtime behavior, partial-return arithmetic and account-balance effects remain unverified.


### WP-0.4aq — preserve account attribution on agent payout returns — 2026-12-12

Static inspection found that `recordAgentPayoutReversal` created the linked inflow without forwarding an account reference. The account-balance read model attributes balances exclusively through `account_ref`, so a reconciled return created through this helper would remain unallocated instead of restoring the receiving account balance.

The helper now reads the original payout's `account_ref` and uses it by default for the return. A caller may explicitly supply `accountRef` when the returned funds were deposited into a different registered account. This leaves the account-balance aggregation model unchanged and preserves its single-source attribution rule. Added a focused source-contract assertion for both the selected original account and default/override propagation.

Repository commit: `16bd19704bd1f7e25941488b7c5a26cd55037a76`; test commits: `3802e9a41f3ef2d349f33e8522b6c08dd6b85067`, `4715eed1b1456a2ebcfde26340d02e14fd846085` (assertion regex correction). Test AUTHORED / NOT_RUN. No unit tests, GitHub Actions, PostgreSQL, browser, API runtime or deployment executed. Actual balance restoration remains unverified until the migration/runtime test suite is permitted.


### WP-0.4ar — agent payout reversal period attribution — 2026-12-12

Reviewed `listAgentCompensationSummary`, `listAgentCompensation`, and the account-balance attribution path for partial agent payout returns.

Finding: the monthly compensation query intentionally has two separate time axes and the existing SQL keeps them distinct:
- `paid` groups payouts by the original `compensation_month` and subtracts only reconciled linked returns. This revises the original compensation period once, rather than treating a return as a new payout or moving the obligation into the return month.
- `cash_by_movement_month` groups by the actual `movement_date`; reconciled return inflows appear as cash returned in the month they arrived. Unreconciled returns remain in the pending-return column.
- The UI explanatory text already distinguishes period-attributed payouts from actual cash paid/returned by calendar movement month. No SQL or UI behavior change was warranted.

Added a focused source-contract regression test to preserve the distinction and prevent future double-counting or month-shifting regressions.

Test commit: `083ad7333e461b74f2d8d07c6bfe68ed53fb5558`. Test AUTHORED / NOT_RUN. No unit tests, GitHub Actions, PostgreSQL, browser, API runtime or deployment executed. This is a static consistency finding; live dataset behavior remains unverified.


### WP-0.4as — explicit immutable agent-allocation attribution — 2026-12-12

Reviewed the agent allocation write path, deal mutation rules, compensation register, monthly summary and lifetime totals.

The suspected reassignment scenario is already blocked by existing schema invariants: migration 028 enforces one allocation per deal (`deal_id UNIQUE`) and rejects allocation UPDATE/DELETE; migration 011 makes a confirmed deal immutable, including `booking_agent_id`. Therefore an ordinary post-allocation agent reassignment cannot occur through the current data model. No reassignment workflow or retroactive allocation mutation was introduced.

A small consistency hardening was still worthwhile: the compensation register and monthly earned projection now take the allocated agent from `key_finance_agent_commission_allocations.agent_id` (falling back to the booked agent only for deals without an allocation in the register), matching payout validation and lifetime totals. This makes the financial ownership source explicit instead of relying on the invariant that allocation agent and booking agent match forever.

Added source-contract tests for both read projections and schema tests preserving the single-allocation and immutable-deal invariants.

Commits: read model `05616bb514d197c919d612ae40d4bb9d2edcde65`; read-model test `62a86907b4942cf50503f065b708a47a43f6f11c`; schema test `117f3e392e4e50465da05d4130f1ecccd8d8bc58`. Tests AUTHORED / NOT_RUN. No GitHub Actions, unit tests, PostgreSQL, browser, API runtime or deployment executed.


### WP-0.4at — reconcile developer commission refunds independently from prior agent payouts — 2026-12-12

Static review found that reconcileMovement rejected a valid, reconciled developer commission refund whenever the agent's already-recorded payouts exceeded the reduced commission share. This coupled the agency's actual cash refund to the agent's historical payout and could prevent recording a real bank movement.

Corrected the rule:
- Commission refunds are now limited by the agency's reconciled commission receipts, not by whether the agent has already been paid.
- All registered commission refunds, including other pending refunds, reserve capacity against reconciled receipts. The deal row and allocation row remain locked while the refund is reconciled.
- If a refund reduces the agent's earned share below amounts already paid, KEY OS keeps the historical payout intact and treats the difference as an informational advance; no automatic agent receivable/debt is created.
- The per-deal compensation read model now exposes advance_amount separately from available, and the Finance UI displays an explicit “Аванс агенту” column.
- Added focused source-contract regressions for refund capacity and advance visibility.

Repository commit: f8cb0a816adba9eb278e71518f113a527219aefa; repository test commit: 4d0f8a1064f25fc2b13f3d1880e3bded877f87a0; read-model commit: 46665153e3ec8b659d73fb1a275fe86d4355b3bd; read-model test commit: f8337e77affd244d00e39b35fd1c4cb49c3f298e; Finance UI commit: 51f0a4a924d38b9a2f00777d961be695717f0a24.

Tests AUTHORED / NOT_RUN. No GitHub Actions, unit tests, PostgreSQL, browser, API runtime or deployment executed. This is a static source correction; actual reconciliation, pending-refund contention and UI behavior remain unverified.


WP-0.4at follow-up: clarified the cumulative compensation panel's negative-balance explanation so it explicitly says the amount is an informational advance already paid to the agent and does not automatically create an agent debt. Added a Local Admin source-contract assertion for the “Аванс агенту” column and this disclosure. UI clarification commit: 377da9e0cdaf456046fcd073e534fdee30dfcb31; UI test commit: 8d03dd8a0ab727474ca927bc1d110d666db26d70. Both tests remain AUTHORED / NOT_RUN.


### WP-0.4at — reconcile developer commission refunds independently from prior agent payouts — 2026-12-12

Static review found that reconcileMovement rejected a valid, reconciled developer commission refund whenever the agent's already-recorded payouts exceeded the reduced commission share. This coupled the agency's actual cash refund to the agent's historical payout and could prevent recording a real bank movement.

Corrected the rule:
- Commission refunds are now limited by the agency's reconciled commission receipts, not by whether the agent has already been paid.
- All registered commission refunds, including other pending refunds, reserve capacity against reconciled receipts. The deal row and allocation row remain locked while the refund is reconciled.
- If a refund reduces the agent's earned share below amounts already paid, KEY OS keeps the historical payout intact and treats the difference as an informational advance; no automatic agent receivable/debt is created.
- The per-deal compensation read model now exposes advance_amount separately from available, and the Finance UI displays an explicit “Аванс агенту” column.
- Added focused source-contract regressions for refund capacity and advance visibility.

Repository commit: f8cb0a816adba9eb278e71518f113a527219aefa; repository test commit: 4d0f8a1064f25fc2b13f3d1880e3bded877f87a0; read-model commit: 46665153e3ec8b659d73fb1a275fe86d4355b3bd; read-model test commit: f8337e77affd244d00e39b35fd1c4cb49c3f298e; Finance UI commit: 51f0a4a924d38b9a2f00777d961be695717f0a24.

Tests AUTHORED / NOT_RUN. No GitHub Actions, unit tests, PostgreSQL, browser, API runtime or deployment executed. This is a static source correction; actual reconciliation, pending-refund contention and UI behavior remain unverified.


### WP-0.4au — align monthly agent earnings with allocation ownership — 2026-12-12

A focused follow-up to WP-0.4at found that the monthly earned CTE selected the immutable allocation owner (a.agent_id) but grouped by the booking-agent column (d.booking_agent_id). This relied on the current deal/allocation invariant instead of consistently using the authoritative allocation owner.

Changed the monthly aggregation GROUP BY to a.agent_id, matching the selected agent and the per-deal/lifetime compensation projections. Added a source-contract regression that locks monthly attribution to the allocation owner.

Read-model commit: f8543c785fca4bdd5024c372cbc9398b2481ae96; test commit: 0719cd4a2a8cd684e1369e58b9890b1c38166428.

Test AUTHORED / NOT_RUN. No unit tests, GitHub Actions, PostgreSQL, browser, API runtime or deployment executed.


### WP-0.4av — reserve pending developer commission refunds from agent payout availability — 2026-12-12

Static review after WP-0.4at/0.4au found a double-reservation gap: a registered but unreconciled developer commission refund reserved agency receipt capacity during refund reconciliation, but did not reduce agent payout availability in the compensation register or payout command. This could allow an agent payout to be registered while a developer refund was already pending.

The per-deal compensation read model now exposes `pending_refund_total` and `pending_refund_reserve` separately. Confirmed `net_received` and `earned` remain based only on reconciled receipts/refunds; pending refunds reduce `available` without rewriting confirmed earned history. The payout command subtracts the same unreconciled-refund reserve before accepting a new agent payout. Agent payout creation and developer commission-refund registration serialize on the deal row using an UPDATE lock. Focused source-contract regressions were added.

Tests AUTHORED / NOT_RUN. No GitHub Actions, unit tests, PostgreSQL, browser, API runtime, migration apply or deployment executed. Pending-refund reservation and concurrent transaction behavior remain unverified at runtime.


### WP-0.4aw — monthly and lifetime agent compensation reserve alignment — 2026-12-12

Static review found that WP-0.4av's per-deal register and payout command reserved unreconciled developer commission refunds, while the monthly agent statement and lifetime totals did not expose the same reserve. This made period payable amounts and lifetime payout availability appear higher than the per-deal register/command would permit.

Changes:
- Added a dedicated monthly `refund_reserves` aggregate for unreconciled developer commission refunds, attributed to the month of the refund movement and multiplied by the immutable allocation rate.
- Kept monthly confirmed `earned` and historical `net_due` unchanged. The pending reserve is a separate field and reduces only `payable_due`.
- Lifetime totals now expose `pending_refund_reserve` and `payable_outstanding`, while retaining `outstanding` as historical earned less registered payouts.
- Local Admin now shows historical balance, active refund reserve and payable availability as separate values in both lifetime and monthly views. The monthly note explains that older pending reserves remain in lifetime availability and are not copied into every month.
- Added source-contract regressions for monthly reserve attribution, lifetime totals and UI disclosure.

Tests AUTHORED / NOT_RUN. No GitHub Actions, unit tests, PostgreSQL, browser, API runtime, migration apply or deployment executed. SQL behavior, month-boundary semantics and alignment with live data remain unverified at runtime.


### Finance policy decision — immutable recorded movements — 2026-12-12

Accepted business rule: a recorded financial movement is an immutable fact. It is never returned, reversed, cancelled, deleted, edited, or rewritten in place. Reconciliation is the only permitted one-way state transition and only confirms the original movement with evidence and audit attribution.

A later real cash movement in the opposite direction is a new independent movement on its actual date/account/direction; it does not reduce or rewrite the earlier movement. An erroneous record may only be addressed by a separately designed append-only correction workflow; no such workflow is authorized implicitly. No automatic agent debt/receivable is created.

This decision supersedes the reversal-oriented assumptions embedded in WP-0.4aq, WP-0.4ar, and the return/refund reserve logic in WP-0.4at through WP-0.4aw. Those entries describe legacy implementation, not accepted business requirements. The next implementation work package must align repository commands, SQL schema/triggers, read models, UI and tests with this policy. In particular, legacy `reversal_of_id`, payout/expense reversal calculations, and refund-based rewriting/reservation of prior movements require coordinated removal or reclassification. Do not apply migrations or rewrite historical records until the migration strategy and treatment of any existing data are explicitly designed.

Policy document: `docs/finance/KEY_OS_IMMUTABLE_FINANCIAL_MOVEMENT_POLICY.md`.

No application code, schema, or existing data was changed in this policy-decision step. No tests, GitHub Actions, PostgreSQL, browser, API runtime, migration apply, or deployment were run.


### WP-0.4ax — enforce immutable financial movements and remove reversal accounting — 2026-12-12

Business decision: a recorded cash movement is a fact and cannot be reversed, cancelled, or netted away. A later real cash flow is an independent movement on its actual date. It does not reduce a prior commission receipt, agent payout, or expense payment. No automatic agent receivable/debt is created.

Implemented:
- Added migration `076_immutable_financial_movements.sql`. New inserts using legacy `commission_refund` or non-null `reversal_of_id` are rejected. Historical rows and the legacy column are retained; this migration does not rewrite or delete data.
- Finance repository no longer accepts `commission_refund`, linked reversal inputs, or the agent payout reversal command. Expense payment capacity is based on registered expense-payment movements only. Agent payout capacity is based on confirmed commission receipts less registered payouts; no refund reserve or reversal offset is applied.
- Agent compensation read models now calculate earned commission from confirmed commission receipts and payouts from recorded payout rows. Monthly and lifetime views no longer net later inflows against payouts, and expense totals no longer subtract linked inflows.
- Local Admin no longer offers payout reversal forms or refund reserve/cash-return columns. Historical legacy movements remain visible in the general movement history with archival wording.
- Replaced source-contract and database acceptance assertions to cover rejection of new legacy refund/reversal inserts and immutable compensation/expense projections.

Commits:
- repository boundary: `6738e5d`, `9e6e8c8`
- database guard migration: `4bc7480`
- read models: `85d4469`
- Local Admin: `fb69fd0`, `5fc540e`
- regression tests: `c2d62a8`, `6a7aa7e`, `eb95035`, `003012f`, `4ca33c1`, `f7a910b`

Tests AUTHORED / NOT_RUN. No GitHub Actions, unit tests, PostgreSQL, browser, API runtime, migration apply, data migration, or deployment executed. Existing historical rows using `commission_refund` or `reversal_of_id` remain untouched and require a separate inventory before production migration. The separate CFO Cockpit prototype and its data contract/rebuild specification were also aligned: the legacy refund type is rejected by adapters, independent outflows no longer net commission receipts or agent compensation, and CFO metrics no longer expose refund/net-receipt projections. The older base migration remains unchanged as historical migration history; migration 076 prevents new use.


CFO Cockpit alignment follow-through:
- `src/finance/cfoCockpitKernel.mjs`, adapters, `apps/cfo-cockpit/src/financeViewModel.mjs`, and `CFORegisterStatusPanel.jsx` now use independent inflow/outflow semantics and no longer calculate refund-netted commission.
- `docs/finance/CFO_COCKPIT_DATA_CONTRACT.md` and `CFO_COCKPIT_REBUILD_SPEC.md` now mark `commission_refund` as retired and direct later real outflows to independent movement types.
- CFO kernel and view-model regression fixtures were rewritten for independent outflows.
- Additional commits: `160c45c`, `da0031b`, `47388c4`, `43e63bc`, `dc36b50`, `71e0a80`, `56fed15`, `fcb2cd9`, `4b36306`, `8a1b156`, `9d264cc`.

All checks remain AUTHORED / NOT_RUN. The new migration and historical-data behavior remain unverified in PostgreSQL.


#### WP-0.4ax follow-through — policy and CFO contract alignment

Additional implementation completed after the initial WP-0.4ax entry:
- Database delete-guard error text now states that financial records cannot be deleted or reversed; the original row remains immutable. Existing one-way reconciliation remains the only permitted update.
- Removed the last stale repository comment that referenced refund-specific locking.
- Updated the owner-approved Finance domain decision, immutable-movement policy status, CFO data contract, CFO rebuild specification, and CFO source decision draft. New snapshot records no longer describe commission refunds as a supported type; historical commission_refund rows are explicitly legacy-only.
- Replaced remaining CFO planning scenarios that assumed a return/refund after agent payout with independent later cash movements and immutable original records.
- Added a schema source-contract assertion for the database delete guard.

Additional commits:
- migration delete guard wording: e726ad1
- repository comment: 721f975
- domain decision alignment: d246446, e6ff4cc
- immutable policy status: f27b092
- CFO data contract: d1a92c5
- CFO rebuild spec: 3ed4196
- CFO source decision draft: 438905e
- schema assertion: `0404b94`
- migration sequence assertion: `9a6e858`
- Event Core README migration/API guidance: `ed16ba8`, `dc18609`, `4bd9a71`
- retired HTTP endpoint removal and route regression: `94d9941`, `9a96680`

All tests remain AUTHORED / NOT_RUN. The original migration 012_finance_core.sql is intentionally preserved as historical migration history; migration 076 replaces its insert-trigger function and the delete-guard function for the current schema. Existing legacy rows are not rewritten. Runtime migration order, trigger behavior, and historic-data compatibility remain unverified in PostgreSQL.


### WP-0.4ay — isolate legacy commission-refund history from commission accounting — 2026-12-12

The CFO prototype's adapter correctly keeps historical `commission_refund` rows readable, but the kernel still mixed those rows into commission-ledger exception classification and deal/agent currency checks. That could make a legacy row appear as an unallocated commission receipt or block a valid commission calculation despite not changing the earned commission.

**Implementation**
- Historical `commission_refund` rows remain accepted for reading only; this does not authorize new writes or revive the retired movement type.
- Cash summary continues to count a reconciled legacy refund as a historical cash outflow, because it is a recorded movement, and now exposes its amount and count separately.
- Deal commission receivable and received totals are calculated only from `commission_receipt` rows. Legacy refund rows are returned separately and do not create an unallocated-commission exception.
- Agent compensation currency validation now checks commission receipts only; a legacy refund row cannot change earned commission or block the calculation.
- CFO view model and status panel explicitly disclose the count and amount of archived legacy refund movements.
- Added focused kernel and view-model regression tests for historical cash visibility, non-netting, non-misclassification and compensation isolation.

**Source commits**
- Kernel: `7c6fd8081dedf4b3a9772b8e16e0f1e838e56ca2`
- View model: `1a6d73448996660e2fb76cf16b21e7a85c88fc6e`
- CFO UI: `db85dc4590b31688e86049d2ddc16d0dc097e2d8`
- Kernel regression tests: `d5372069fb023e676e95dc87597699cea51b7d18`
- View-model regression tests: `aa6c84d6e123ee6d50d2f3bad4b71dd858d54bcb`

**Verification**
- All five changed files were re-fetched from the active branch after the commits; the new fields, calculations, UI disclosure and regression assertions are present.
- Tests are `AUTHORED / NOT_RUN`. No local test command, syntax check, GitHub Actions, PostgreSQL, browser, migration apply, server start or deployment was run.
- No historical rows, schema or migrations were changed. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; WP-0.4 and RC-0.3 remain open.


### WP-0.4az — expose the complete reconciled cash-flow breakdown — 2026-12-12

The CFO status panel previously showed commission receipts, agent payouts, expense payments and net movement, but omitted tax payments, owner distributions, other inflows/outflows and the amount of internal transfers excluded from net cash movement. The kernel calculated most of these components, but the view model/UI did not expose them consistently.

**Implementation**
- Cash summary and view model now expose other inflows, other outflows, tax payments, owner distributions, internal transfers excluded from net movement, and opening balance.
- CFO status panel displays each component separately, alongside agent payouts, expense payments, net movement and closing balance.
- Internal transfers remain visible as a separate informational amount and are not counted as income or expense in net cash movement.
- Added kernel and view-model regression assertions for the full cash-flow breakdown.

**Source commits**
- Kernel: `6e670d6f3070f560aa2ba107aa36b8c4abc9b4ee`
- View model: `a4ca0e1080196875f0e119037b722f7f00d77f9e`
- CFO UI: `4f81189665ea44b0662e668c70eabdc51de1d093`
- Kernel regression tests: `b90b6a3e7b12c07b630448c0bb47601d458f2785`
- View-model regression tests: `0f425c3d2d88355d33774186b66128bd73dfe9be`

**Verification**
- Tests are `AUTHORED / NOT_RUN`. No local test command, syntax check, GitHub Actions, PostgreSQL, browser, migration apply, server start or deployment was run.
- Source changes are limited to the CFO calculation/view-model/presentation and focused tests. No financial records or database schema were changed.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; WP-0.4 and RC-0.3 remain open.


### WP-0.4ba — prevent false zero-payable status for cross-month commission receipts — 2026-12-12

A focused review of the monthly agent-compensation kernel found an ambiguous case: a deal's full confirmed commission could be received in multiple months, while each monthly calculation considered only that month's receipts. The deal was neither eligible for a monthly allocation nor necessarily marked for review; a month could therefore look `calculated` with zero payable despite the missing allocation policy.

**Implementation**
- When lifetime reconciled receipts equal the confirmed commission basis but those receipts span more than one calendar month, monthly agent compensation now returns `review_required`.
- The review reason explicitly states that a monthly allocation policy is required.
- The calculation does not invent a split, move receipt dates, rewrite prior months, or create/alter a financial movement.
- Fully received commissions whose receipts all fall within one month retain the existing tier/rate calculation.
- Added regression coverage for both sides of the boundary: cross-month receipts require review; same-month partial receipts that sum to the confirmed amount remain eligible.

**Source commits**
- Kernel: `3c0fc58dcc6eb3e83e93848fa064f57dcad7601b`
- Kernel regression tests: `a22b23d3f6dc98cbec67b2cb418d9d8d5e1b477f`

**Verification**
- Tests are `AUTHORED / NOT_RUN`. No local test command, syntax check, GitHub Actions, PostgreSQL, browser, migration apply, server start or deployment was run.
- No historical financial movements or database schema were changed.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; WP-0.4 and RC-0.3 remain open.


### WP-0.4bb — add an as-of cumulative agent compensation balance — 2026-12-12

The monthly compensation kernel correctly attributes an agent payout to its declared `compensationMonth`, but there was no dedicated cumulative balance function to present accruals and later actual payments together over an explicit reporting range.

**Implementation**
- Added `calculateAgentCompensationBalance` with mandatory `fromMonth` and `throughMonth` bounds.
- It calculates each month's accrual using the existing monthly compensation rules, then applies confirmed agent-payout movements by their `compensationMonth` only when the actual payout date is on or before the through-month cutoff.
- The result reports month rows, total accrued, total paid and remaining outstanding. It does not rewrite a prior month's accrual or mutate any financial movement.
- A payout exceeding that month's accrued amount, a currency mismatch, or an unresolved monthly calculation makes the cumulative result `review_required` rather than silently netting or hiding the difference.
- Added regression coverage for a December payout allocated to November, exclusion of a payout dated after the as-of month, and overpayment requiring review.

**Source commits**
- Kernel: `d2b25118c5ab28bf9205ec6cbaf06e3fad7d13f9`
- Kernel regression tests: `de1627dec05d116b7a7c61349eb7bb83bcfb454c`

**Scope and verification**
- This is a calculation-kernel capability; the CFO UI/read-model wiring is not yet implemented.
- Tests are `AUTHORED / NOT_RUN`. No local test command, syntax check, GitHub Actions, PostgreSQL, browser, migration apply, server start or deployment was run.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; WP-0.4 and RC-0.3 remain open.


### WP-0.4bc — wire cumulative agent compensation into CFO Cockpit — 2026-12-12

**Implementation**
- Added an optional canonical agent register adapter: `agent_id`, optional display name, currency (defaults to RUB), and explicit `guarantee_eligible` boolean.
- CFO finance view model now derives the cumulative month range from historical commission receipt dates and payout compensation months through the as-of month, then invokes the cumulative kernel per agent.
- CFO register status panel now displays per-agent accrued, actually paid and outstanding amounts, with the month range and review status.
- Later payouts reduce only the original compensation month's outstanding amount; the historical accrual remains unchanged.
- Missing agent register or missing as-of date yields `not_available`, not fabricated zeros.
- Aggregate totals are withheld when any agent is under review or when agent currencies differ from the selected CFO summary currency. Per-agent rows retain their own currency.
- Added adapter, view-model, and kernel regression cases, including cross-currency aggregate protection and missing payout attribution.

**Source commits**
- Agent adapter: `f37df02204c3554788f98101e5813f3360de78ea`
- CFO view model: `3979a07630f074a340ad952e6f9629a3aef6f92f`
- CFO panel: `febc4aa520931801535031d2488cd2bdfba27e57`
- Adapter tests: `7a5f1dc5988da9315331d708c1be79dc741f99a4`
- View-model tests: `d56666e9656d29a53a26e763212145fffa8679a6`
- Kernel attribution guard: `1304e9e7e23db1a88b0e5a2d555c783846ccb0ab`
- Kernel tests: `298a0c0faa2dce5cf1e7c845bc06d74993ebf455`

**Scope and verification**
- UI wiring is source-level only. A real agent register still must be supplied through `financeRegisters.agents`; absent register is shown as unavailable.
- Tests are `AUTHORED / NOT_RUN`. No local test command, syntax check, GitHub Actions, PostgreSQL, browser, migration apply, server start or deployment was run.
- Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`; WP-0.4 and RC-0.3 remain open.


**Follow-through correction — as-of cutoff and currency safety**
- The cumulative kernel now filters commission receipts and payout movements by the actual movement date through the requested month-end before calculating each month's accrual. Future-dated receipts cannot inflate an earlier as-of balance.
- The CFO aggregate is withheld if any agent currency differs from the selected summary currency; no cross-currency addition is performed.
- Additional source commits: kernel cutoff `3ab90e231db9c2e6fc4c2198d772f9e79c8ff59a`; cutoff regression test `e3dfd638af7ab2cb9579f31269f422abfb39db6d`; currency-safe view model `b0688450adaeda7c10615a6b2f30a477923d8e16`; currency guard test `feb75402f699beb0ff02eeaa7354251ed99c85b6`.


### WP-0.4bd — include the optional agent register in CFO snapshot v1 — 2026-12-13

- Extended the existing snapshot v1 parser and schema with optional `registers.agents`; old v1 snapshots remain valid without it.
- Empty template now includes an empty agent collection.
- Added parser regression cases for mapped agent identity, backward compatibility, and duplicate agent IDs.
- The canonical agent record is an existing KEY OS user with the agent identity supplied by a trusted export. Snapshot parsing does not query the database, create users, or infer guarantee eligibility.
- This closes the missing snapshot-contract path for passing the agent register into the CFO view-model. It does **not** create a production financial read API or a live source: repository evidence still shows no active backend read endpoint/export and no production persistence integration for the CFO registers. A separate owner-approved finance read-source decision and implementation remain required.
- Tests: `AUTHORED / NOT_RUN`; no Actions, local tests, DB, browser, migration, server or deployment.


### WP-0.4be — expose canonical agent identities through a finance-scoped read path — 2026-12-13

- Added `financeReadModel.listAgents()` using the canonical Event Core `key_users.id`; it includes current agent-role users and historical payees referenced by commission allocations or agent-payout movements, including inactive/former-role accounts.
- Added read-only `GET /api/crm/finance/agents`, guarded by the same manager-only `finance.read` permission as other finance reads, with bounded pagination and strict query allowlist.
- Added source-level regression tests for historical payee retention, canonical ID lookup, read-only route, and fail-closed permission.
- No second agent directory, new user fields, guarantee eligibility inference, finance writes, or movement mutations.
- This is an isolated Event Core candidate route. The active server remains gated by the authenticated runtime/security release controls; no route was enabled or deployed.
- Tests: `AUTHORED / NOT_RUN`; no Actions, local tests, PostgreSQL, browser, migration or deployment.


### WP-0.4bf — unified CFO register snapshot endpoint — 2026-12-13

- Added `financeReadModel.getCfoSnapshot()`: agents, all deals, all financial movements and all expenses are read inside one `REPEATABLE READ READ ONLY` transaction.
- Added manager-only `GET /api/crm/finance/cfo-snapshot` and Local Admin authenticated BFF allowlist; strict query allowlist requires from/to/asOf/currency.
- Snapshot v1 returns one transaction timestamp and complete collections; opening balance remains null. Each collection is capped at 20,000 rows; overflow returns HTTP 413 rather than silently truncating totals.
- Deals without a commission basis are represented with null type/currency and no commission amount. Snapshot parser preserves references to such deals without inventing a basis.
- Guarantee eligibility remains false unless explicitly supplied; no guarantee policy or user attributes are inferred.
- Tests: `AUTHORED / NOT_RUN`; no Actions, PostgreSQL, browser, migration apply, server start or deployment.

## Finance direction clarification — management accounting, not payment execution

The finance module is an internal management-accounting and analytics control plane. Banking institutions remain the sole execution layer for real payments and transfers. KEY OS may import/read bank statements, preserve source references, reconcile movements to obligations and report actuals; it must not initiate or execute payments, store bank-write credentials, or become a payment gateway.

Priority sequence for finance completion:
1. Establish bank-statement ingestion and idempotent source-row identity as read-only data import; preserve evidence and human reconciliation.
2. Keep obligations/accruals, bank cash movements, settlement status, budgets and forecasts as separate concepts.
3. Deliver confirmed cash-flow reporting per account/currency, with internal transfers excluded and unknown opening balances remaining null.
4. Approve management revenue/expense recognition rules before presenting management P&L or profit. Do not equate cash movement with profit or claim statutory accounting.
5. Connect marketing costs to the canonical expense register and actual bank movements; the existing append-only marketing spend ledger is not proof of payment.
6. Extend source/campaign → lead → deal → commission receipt → direct costs/agent compensation attribution with explicit versioned attribution models and data-quality coverage.
7. Calculate ROMI only from attributed contribution margin and recognized marketing cost; otherwise show not_calculated and the reason.

Do not create a second payable ledger for marketing or a payment execution subsystem. Detailed invariants are in docs/finance/CFO_COCKPIT_DATA_CONTRACT.md section 7.


### Marketing expense linkage package

Implemented at source level in the isolated Event Core integration candidate:
- migration 077 adds append-only `key_marketing_spend_expense_allocations`;
- amount/currency bounds prevent allocations exceeding either recorded spend or canonical expense obligation;
- guarded manager command links spend entries to the existing expense register and records an audit event;
- authenticated Local Admin BFF allowlist exposes only the intended POST route;
- marketing spend listing includes linked expense metadata and reconciled/unreconciled expense-payment totals.

This bridge does not create a second payable register and does not execute payments. Migration is not applied; endpoint is not activated/deployed; tests remain AUTHORED / NOT_RUN.


### Stable campaign identity foundation

Candidate migration 078 defines a stable internal campaign UUID, provider/account-scoped external identifiers, and an optional campaign reference on marketing spend entries. Spend creation accepts an explicit campaign ID; spend analytics exposes that ID alongside the untouched raw labels. Existing rows are not backfilled. This is identity groundwork only: no lead/UTM mapping or campaign revenue attribution is implied. Migration NOT_APPLIED; runtime/tests NOT_RUN.


Campaign registry source-level package also includes manager-only Event Core list/create API, idempotent audited creation, optional provider/account-scoped external ID, Local Admin BFF allowlisting, and explicit optional campaignId on spend creation/list/aggregates. The ID is never inferred from raw text. Lead UTM resolution and attributed campaign revenue remain separate open packages. Tests authored, NOT_RUN.


### WP-0.4bi — reviewed UTM-to-campaign association (source-level)

Added candidate migration 079, append-only exact UTM tuple mappings, effective date, manager repository methods, observed-UTM review queue, GET/POST Event Core routes and Local Admin BFF allowlist. Analytics now reports canonical campaign cohorts only through an approved exact tuple and UTC effective date. Marketing spend reconciliation joins by canonical campaign UUID rather than raw text labels. No lead or financial history is rewritten. This is observed-UTM grouping, not first/last-touch or multi-touch attribution. Migration NOT_APPLIED; tests AUTHORED / NOT_RUN.


The marketing analytics response now distinguishes `utm_observed_leads` from the legacy `utm_attributed_leads` compatibility alias; both count observed UTM presence, not verified attribution. Canonical campaign cohort is separate.


WP-0.4bi UI follow-through: Local Admin now renders the campaign registry, observed-UTM review queue, campaign creation, exact UTM mapping form/history, and canonical Campaign ID-based spend association. UI contract test authored / NOT_RUN. Governed mapping correction/reassignment remains open; mapping rows are currently append-only.


### WP-0.4bj — campaign-linked financial components (source-level)

Marketing analytics now follows approved campaign mapping → lead → canonical deal and reports separate campaign/currency components: reconciled commission receipt cash, accrued direct-deal costs, and derived agent commission share from immutable allocation rates. Missing agent allocations are explicit. No legacy refund netting, no unreconciled receipt inclusion, no profit or ROMI claim. ROMI remains NOT_CALCULATED pending contribution-margin policy and complete reconciled marketing cost allocation. Tests AUTHORED / NOT_RUN.


### WP-0.4bk — campaign-allocated marketing cash cost (source-level)

Campaign finance analytics now links campaign spend allocations to canonical expense obligations and reconciled expense-payment movements. It reports recorded allocated spend, accrued allocated cost, period-specific reconciled cash cost allocated pro-rata, unreconciled payment amount separately, and overpayment review status. Period settlement uses the delta of capped cumulative reconciled payments to avoid double counting across reporting periods. No payment execution or mutation. ROMI remains NOT_CALCULATED pending contribution-margin, full cost coverage and attribution policy. Tests AUTHORED / NOT_RUN.


Spend reconciliation now surfaces allocated-to-expense and unallocated recorded spend with explicit coverage status, so a campaign spend record is not mistaken for a fully linked or paid cost.


### WP-0.4bl — financial attribution completeness diagnostics (source-level)

Added read-only period-scoped diagnostics for canonical campaign deals without reconciled commission receipts in the period, receipt deals missing matching-currency agent allocation, campaigns without spend entries or with incomplete expense allocation, spend entries without canonical campaign IDs, and accrued direct-deal expenses in the cohort without reviewed campaign mapping. Missing evidence is reported, not converted into debt, payment failure or inferred attribution. Tests AUTHORED / NOT_RUN.


### WP-0.4bm — unified campaign performance read model (source-level)

Added campaign/currency performance rows combining reviewed funnel metrics, recorded spend and allocation coverage, reconciled marketing cash cost, commission receipts, accrued direct costs, derived agent share, completeness warnings and separately labelled cost-per-lead metrics. Monetary amounts remain currency-separated. Budget is explicitly unavailable (null) because no canonical budget register was found in inspected schema; contribution margin/ROMI remain NOT_CALCULATED. Tests AUTHORED / NOT_RUN.


### WP-0.4bn — management margin and ROMI recognition policy (draft only)

Created docs/finance/KEY_OS_MANAGEMENT_MARGIN_AND_ROMI_POLICY_DRAFT_2026-12-13.md. It separates expected commission, earned commission, reconciled cash receipts, accrued costs, agent compensation and paid cash; proposes deal contribution, campaign contribution after marketing and operating result; defines ROMI prerequisites and blocking data-quality reasons. Policy remains NOT_APPROVED; no calculations or runtime behavior enabled. Requires owner decision and accounting/legal review. Tests not applicable (documentation-only); runtime unchanged.


### WP-0.4bo — commission recognition and agent accrual policy (draft)

Created docs/finance/KEY_OS_COMMISSION_RECOGNITION_AND_AGENT_ACCRUAL_POLICY_DRAFT_2026-12-13.md. Separates partner contractual recognition event, expected commission, cash receipt, agent-month accrual and payout. Encodes the existing approved agent commercial model without changing it: retroactive monthly 30/35/40% standard tiers, evidence-gated 45% own-client, explicit 30,000 RUB guarantee floor for first three guarantee months, payout on the 15th of next month. Flags cross-month receipts and campaign guarantee allocation as unresolved. No calculation/runtime/schema change. Owner review required.

### WP-0.4bp — immutable agent month-close specification (draft)

Created `docs/finance/KEY_OS_MONTH_END_AGENT_COMPENSATION_CLOSE_DRAFT_2026-12-13.md`. Defines month-period inputs/cutoff, receipt aggregation and unique deal count, own-client/retroactive tier calculation sequence, guarantee floor, blocking review statuses, immutable versioned calculation snapshots, approval/accrual separation, payout reconciliation against original compensation month, and unresolved owner decisions. Explicitly blocks production accrual, month close, schema/runtime changes and payment execution until owner approval. Cross-month partial receipts, guarantee allocation, approved-snapshot re-version governance, payout split allocation and commercial-policy/immutable-movement conflict remain open. Documentation-only; no tests, Actions, DB, migration, runtime, browser or deployment.


### WP-0.4bq — agent obligation register and payout allocation architecture (draft)

Created `docs/finance/KEY_OS_AGENT_COMPENSATION_OBLIGATION_AND_PAYOUT_ALLOCATION_DESIGN_DRAFT_2026-12-13.md`. Static source review found no canonical agent-compensation obligation or payout-to-obligation allocation bridge. Existing `key_finance_expenses` is typed for direct-deal cost/company overhead; existing deal-level agent commission allocation is not an accrual; current `agent_payout` validation requires a deal reference. The draft prohibits a second payable ledger and fake deal-linked expenses, proposes an owner decision on extending the canonical obligation register, and specifies an append-only payout allocation bridge with explicit amount/currency/agent/month checks. No schema, source, migration, test, runtime or payment behavior changed. Owner approval required.


### WP-0.4br — unified obligation register design (draft)

Created `docs/finance/KEY_OS_UNIFIED_OBLIGATION_REGISTER_DESIGN_DRAFT_2026-12-13.md`. Recommended one canonical obligation register by evolving existing `key_finance_expenses`, retaining the table name initially; no parallel agent accrual/supplier/tax payable ledgers. Draft separates obligation type, counterparty identity, obligation period, accounting treatment and settlement. Proposes append-only movement-to-obligation allocation bridge for one bank movement to multiple obligations and partial payments, with explicit legacy `movement.expense_id` compatibility/preflight. Agent compensation references approved month-close snapshot. P&L treatment is independent from payable type. Owner approval required; no schema/source/migration/test/runtime changes.


### WP-0.4bs — obligation lifecycle and approval workflow (draft)

Created `docs/finance/KEY_OS_OBLIGATION_LIFECYCLE_AND_APPROVAL_DESIGN_DRAFT_2026-12-13.md`. Static source review found current expense lifecycle limited to planned/accrued/cancelled, with no explicit submit/approve/accrue/cancel command workflow or lifecycle event log in inspected paths. Draft specifies Draft → Planned → Submitted → Approved → Accrued plus pre-accrual Cancelled/Superseded; approval is distinct from recognition/accrual; settlement and overdue are computed projections from accrued obligations and reconciled allocations. Accrued obligations are not silently cancelled/edited. Owner decisions required. No source/schema/migration/tests/runtime changed.


### WP-0.4bt — CFO financial calendar and liquidity forecast (draft)

Created `docs/finance/KEY_OS_CFO_FINANCIAL_CALENDAR_AND_LIQUIDITY_FORECAST_DESIGN_DRAFT_2026-12-13.md`. Defines CFO overview, daily/weekly/monthly calendar, upcoming obligation register, expected inflow view, account/currency-separated liquidity forecast, base/conservative/stress scenarios, cash-shortfall signals, as-of cutoffs, immutable forecast snapshots, permissions and audit. Explicitly separates reconciled actual cash, accrued obligations, approved/planned commitments and forecast inflows; no invented opening balance, probabilities, receivables or buffer. No payment initiation. Owner approval required before schema/API/UI/runtime.


### WP-0.4bu — budgeting and plan-fact control (draft)

Created `docs/finance/KEY_OS_BUDGETING_AND_PLAN_FACT_CONTROL_DESIGN_DRAFT_2026-12-13.md`. Defines one versioned hierarchical budget plan for agency/departments/teams/cost centers/budget owners/articles/campaigns, with explicit P&L/cash/commitment/forecast bases, immutable approvals/revisions, parent-child anti-double-counting, plan-fact comparability, marketing budget linkage, agent compensation boundaries, RBAC and overspend review. Budget remains a plan, never a bank movement, obligation or payment rail. No canonical budget register was found in inspected contract scope; campaign budget stays unavailable/null. Owner approval required before schema/API/UI/runtime.


### WP-0.4bv — management analytics and KPI framework (2026-12-13)

Created `docs/analytics/KEY_OS_MANAGEMENT_ANALYTICS_AND_KPI_FRAMEWORK_DRAFT_2026-12-13.md`. This is a semantic/governance design over existing candidate read models, not a parallel analytics subsystem. It defines agency acquisition, cohort funnel, agent activity/service/outcome scorecards, team/manager effectiveness, financial-result layers, attribution/ownership, KPI formulas, dashboard roles, target fairness and acceptance scenarios.

Static source review covered candidate crm-sales-analytics-repository.mjs, agent-kpi-repository.mjs, crm-marketing-analytics-repository.mjs and marketing integration spec. Key gates: current responsible_user_id is not sufficient historical owner-at-event evidence; qualification lifecycle remains unwired; task completion uses status/update timestamp; agent KPI plan is a limited metric allowlist; signed/won differs from operational completed; candidate code does not prove runtime wiring. Keep composite score disabled by default. No schema/API/UI/source/test/runtime changes; draft requires owner review.


### WP-0.4bw — lead qualification and loss reason lifecycle (2026-12-13)

Created `docs/operations/KEY_OS_LEAD_QUALIFICATION_AND_LOSS_REASON_DESIGN_DRAFT_2026-12-13.md`. Aligns existing candidate fields `qualification_status` / `disqualification_reason`, lead lifecycle contract, buyer operating process and KPI framework. Separates operational status, journey stage, qualification, lead close outcome and deal loss. Proposed qualification states reuse pending/qualified/disqualified; existing lead close reasons remain distinct; deal loss belongs to canonical deal. Defines evidence/provenance, minimal buyer discovery facts, controlled reason candidates, dedicated audited command, role/assignment/version gates, UI and analytics semantics.

Static review confirms current candidate qualification fields are read but no verified dedicated mutation/UI/audit lifecycle exists (prior WP-6T finding). No schema/source/API/UI implementation is approved. Owner decisions required for reason keys, evidence, requalification, manager scope, audit storage and deal-loss taxonomy. No tests, Actions, DB, browser, runtime, migrations or deployment.


### WP-0.4bx — manager lead dispatch and agent workload view (2026-12-13)

Created `docs/operations/KEY_OS_MANAGER_LEAD_DISPATCH_AND_CAPACITY_DESIGN_DRAFT_2026-12-13.md`. Consolidates existing manager-owned unassigned intake, versioned/idempotent assignment/reassignment, per-task explicit handoff, first-response SLA preview and manager-only inactive exchange into one dispatch workspace design. Workload is descriptive counts only: current active leads by stage/owner, open/overdue tasks, no-next-action leads, paused follow-ups, response SLA and exchange inventory.

Static source review confirmed candidate assignment repository already has trusted manager principal, named authorization, assignment preview, optimistic lead/task versions, idempotency, append-only assignment history and audit; existing SLA preview is request-driven and manager-configurable (no background scheduler inferred). Prior roadmap notes already document Local Admin assignment/reassignment UI and SLA preview links. No duplicate queue, scheduler, task ledger, auto-distribution, AI score, capacity threshold or agent self-claim is proposed. Manager-only exchange routing supersedes older agent-claim language.

Open gates: agency working calendar/timezone/holidays, first-attempt event definition, queue tie-break/due-soon window, manager preview field scope and active-agent eligibility policy. No source/schema/API/UI/test/runtime changes. Tests NOT_RUN; no Actions, DB, browser, migration or deployment.
### WP-0.4bq — canonical agent obligation and payout allocation design (draft)

Created `docs/finance/KEY_OS_AGENT_COMPENSATION_OBLIGATION_AND_PAYOUT_ALLOCATION_DESIGN_DRAFT_2026-12-13.md`. Source review confirmed `key_finance_expenses` is expense-specific and current repository validation requires a deal reference for `agent_payout`, although migration 012 SQL check only requires agent_id + compensation_month. Draft recommends one canonical typed obligations source (not a parallel agent payable ledger), immutable month-close snapshots, and an append-only allocation bridge from reconciled payout movements to obligations. It defines CFO fields, states, source/API impact map and migration gates. No owner decision, schema change, migration, test execution, Actions, DB, runtime, browser or deployment.

### WP-0.4br — bank statement import and reconciliation design (draft)

Created `docs/finance/KEY_OS_BANK_STATEMENT_IMPORT_AND_RECONCILIATION_DESIGN_DRAFT_2026-12-13.md`. Source review confirmed current one-way reconciliation exists but statement batch/line staging, stable bank transaction identity, duplicate-file controls and statement-line provenance are not implemented in the inspected candidate paths. Draft specifies protected manual file import, staged rows, layered idempotency, exact-only matching, separate movement creation and reconciliation, statement completeness controls, internal-transfer two-sided checks, security/permissions and CFO coverage metrics. No real bank data, parser, endpoint, schema, migration, tests, Actions, DB, runtime, browser or deployment.

### WP-0.4by — unified financial journal and end-to-end traceability (2026-12-13)

Created `docs/finance/KEY_OS_UNIFIED_FINANCIAL_JOURNAL_AND_TRACEABILITY_DESIGN_DRAFT_2026-12-13.md`. This is a read-only projection over canonical source records, not a duplicate financial ledger or generic event store. Static review of finance-read-model, finance-repository, marketing analytics and migration 012 confirmed separate domain read models but no complete cross-register timeline/provenance projection. The draft defines semantic layers (operational, contractual, forecast, budget, commitment, accrual, cash, settlement, attribution, management result, control), entity relationship chains for deal/campaign/agent/obligation/bank account, event identity, effective-date/as-of semantics, anti-double-count rules, permission-aware drill-down, completeness gates and staged implementation. Existing source gaps and limits are recorded. No source/API/schema/migration/UI/tests/runtime changes; no tests, Actions, DB, browser or deployment.

### WP-0.4bz — financial source/table/repository/API map (2026-12-13)

Created `docs/finance/KEY_OS_FINANCIAL_SOURCE_TO_API_MAP_DESIGN_DRAFT_2026-12-13.md`. Inventory maps canonical finance and marketing tables to migrations, repository/read-model ownership, Event Core endpoints and Local Admin BFF forwarding. It records source-level mismatches (including BFF missing account balances, movement history, account and transfer routes; marketing spend POST not forwarded; stale payout-reversal allowlist entry), current CFO snapshot limitations, deal-centric agent payout limitations and missing journal/bank/obligation/month-close provenance objects. The map is a design input, not a production certification. No source/API/schema/UI/migration/tests/runtime changes; no tests, Actions, DB, browser or deployment.

### WP-0.4ca — finance/marketing BFF route parity and journal API contract (2026-12-13)

Updated Local Admin `event-core-auth-proxy.mjs`: added exact forwarding for Event Core account balances GET, movement history GET, account creation POST, internal transfers POST and marketing spend POST; removed the stale payout-reversal allowlist entry. Updated `event-core-auth-proxy.test.mjs` to cover the new routes, strict query scope, CSRF on marketing spend POST and rejection of the obsolete reversal path. Added `docs/finance/KEY_OS_FINANCIAL_JOURNAL_API_CONTRACT_DRAFT_2026-12-13.md` defining the proposed read-only journal GET envelope, semantic layers, source identity, completeness, access control, join safety and implementation gates. Current deal-linked agent payout validation remains unchanged; no synthetic deal ID or monthly obligation shortcut was introduced. Tests AUTHORED / NOT_RUN. No Actions, DB, migration, runtime, browser, deployment or bank operations.

### WP-0.4cb — first read-only unified financial journal slice (2026-12-13)

Implemented Event Core `financeReadModel.listJournal` as a read-only projection using independent `UNION ALL` branches over canonical `key_finance_movements`, `key_finance_expenses`, `key_finance_commission_bases` and `key_marketing_spend_entries`. Added GET-only `/api/crm/finance/journal` with finance.read authorization, strict query allowlist, entity/layer/currency/date filters and bounded offset pagination; added exact Local Admin BFF forwarding. Stable namespaced source IDs, event layers, evidence, basis and quality warnings are returned. The endpoint reports `completeness=partial` and lists missing bank-statement, agent-month-close/obligation, settlement, attribution/recognition, budget and forecast sources. It deliberately omits historical as-of and cursor semantics until source support exists. Tests authored for source isolation/no duplicate joins, validation, authorization, HTTP and BFF; NOT_RUN. No schema/migration/DB/Actions/runtime/browser/deployment changes.
### WP-0.4cc — expose existing bank-movement traceability in the journal (2026-12-13)

Implemented a read-only `bank_movement_traceability` section in `GET /api/crm/finance/journal`. It groups existing `key_finance_movements` by `account_ref`/currency within the requested date/currency scope, joins only the canonical account alias by exact alias+currency, and returns a bounded maximum of 200 groups with has-more indication. Per group: linked/missing/unknown/currency-mismatch account status, movement/reconciled/unreconciled counts, evidence-ref presence counts and separate reconciled/unreconciled inflow/outflow totals. No statement line, batch or provider ID exists in current schema, so `statement_provenance_status=not_available`; evidence_ref remains opaque and is not treated as statement provenance. This is an account/movement hygiene diagnostic, not statement reconciliation coverage. Actual statement ingestion and provenance link remain gated by owner decisions in the bank statement design. Tests authored, NOT_RUN. No schema/migration/DB/Actions/runtime/browser/deployment or bank file handling.

### WP-0.4cd — bank statement owner decision pack (2026-12-13)

Documentation-only. Added nine proposed owner decisions and safe defaults to the bank statement import/reconciliation design: initial bank/format; secure raw-file storage and retention; permissions and separation of duties; exception closure; stable provider identifiers; booking/value date; aggregate/fee/internal-transfer evidence; separate append-only statement-line-to-movement provenance and cardinality; security/privacy controls. All remain NOT APPROVED BY OWNER. No bank/provider or storage system assumed. Implementation gate remains closed for tables, migrations, parser, upload API/UI, connector and runtime until relevant decisions are explicitly approved. No source changes, tests, Actions, DB, migration, runtime, browser or deployment.

WP-0.4cd provider refinement: Tochka Bank is the likely first provider based on owner indication, not final approval. Public API documentation supports an asynchronous JSON statement flow (Init Statement → retrieve by statementId), ReadStatements scope, opening/closing balances, final Ready transactions and a 24-hour retrieval window. Account-currency amount and RUB-converted amount are distinct source fields. Next design must preserve both and exclude payment execution/signing permissions. No credentials or runtime connection requested. See bank statement design §16.


### WP-0.4ce — single-account Tochka scope (2026-12-13)

Owner confirmed one Tochka Bank settlement account for the first bank integration. Record a fixed account binding to one canonical KEY OS account alias/currency; exclude account switching, multi-account orchestration and multi-tenant onboarding from the first slice. Exact `accountId`, legal account owner, currency and provider-supported auth mode remain activation prerequisites. Keep read-only statement scope; no payment/write permissions. Preserve a namespaced provider/account identity for future extension. This is a scope decision only: no connector, credentials, schema, migration, parser, endpoint, UI or runtime activation. Existing financial movements remain immutable.


### WP-0.4cf — Tochka single-account adapter scaffold (2026-12-13)

Added `tochka-bank-statement-adapter.mjs` to the Event Core candidate and composed its disabled-by-default instance into the first-slice runtime at `bankIntegrations.tochka`. The adapter establishes a one-account, read-only statement transport contract (`initStatement` then `getStatement`), validates the normalized statement envelope and final `Ready` transactions, rejects account/currency mismatches and duplicate provider transaction IDs, and emits namespaced source identities. Booking/value dates and account-currency amount/RUB-converted amount remain separate. It does not persist rows, create or reconcile canonical movements, store credentials, call the bank or expose payment operations. Raw Tochka JSON mapping, HTTP client, JWT/token lifecycle, secure secret storage, retry/rate-limit policy and live contract verification remain outstanding. Regression tests authored, NOT_RUN. No Actions, DB, migration, deployment or live bank request.


### WP-0.4cg — private immutable Tochka statement archive scaffold (2026-12-13)

Added a disabled-by-default S3-compatible archive module to Event Core and composed it into runtime as bankIntegrations.tochkaStatementArchive. It accepts bounded JSON bytes, hashes account and statement IDs into opaque deterministic object keys, requests AES256 server-side encryption and IfNoneMatch conditional creation, and stores SHA-256 content integrity metadata. It exposes put/head/server-side read only; no list, public/presigned URL, delete, overwrite, DB or movement mutation. Added archive design document with deployment security gates and future append-only manifest/provenance requirements. Tests authored, NOT_RUN. No configured bucket/SDK/credentials, raw bank data, live storage, schema, migration, API endpoint, Actions or runtime deployment.


### WP-0.4ch — Tochka statement import pipeline (2026-12-13)

Added `tochka-statement-import-pipeline.mjs` and composed it as `bankIntegrations.tochkaImportPipeline`. Adapter supports preservation of original provider response bytes alongside normalized envelope. Pipeline requires and archives original bytes, performs exact source-identity duplicate lookup, exact-only movement-candidate lookup, and decimal-safe opening/closing balance arithmetic. Review classifications: duplicate source identity, one exact candidate (still review-required), ambiguous exact candidates, unmatched. Conditional archive conflict stops for identity review. Output is in-memory only; no DB writes, import batch/line records, movement creation or reconciliation. Tests authored, NOT_RUN. No Actions, DB, migration, live bank/storage, credentials, API endpoint or deployment.


WP-0.4ch implementation follow-up: runtime factory exposes explicit future injection seams for one fixed Tochka account ID, read-only transport, private archive storage, exact identity lookup and exact movement matcher. The default composition remains unconfigured and disabled. No credentials, API client, persistence, reconciliation or live bank call.


WP-0.4ch validation refinement: strict period/account/statement/currency and per-line identity/date/direction/amount validation now precedes archive and candidate matching. Signed opening/closing balances are supported using integer-micro arithmetic, while transaction amounts remain positive. No runtime tests executed.


WP-0.4ch idempotency/enablement refinement: require both exact read-only lookup seams before enabling the pipeline. On S3 conditional-create conflict, the archive adapter reads existing object metadata; matching content SHA-256 is an idempotent retry, while mismatched/missing digest is a hard identity conflict and manual review. Validate signed statement balances before archive write. This prevents a retry after a transient lookup failure from being misclassified as a duplicate-file conflict, without permitting overwrite. Tests AUTHORED / NOT_RUN.


### WP-0.4ci — bank statement registry and provenance schema (2026-12-13)

**Status:** DESIGN + PURE SOURCE CONTRACT IMPLEMENTED / TESTS AUTHORED-NOT_RUN / NO PERSISTENCE.

- Drafted additive logical schema for immutable statement batches, line occurrences, account-wide transaction identity deduplication across overlapping statements, and append-only provenance decision events linking lines to existing canonical movements.
- Provider account/statement/transaction identifiers are stored as keyed HMAC fingerprints only; original documents remain in private archive storage. No raw counterparty/purpose values in registry/audit.
- Provenance candidate/confirmed/rejected events remain distinct from one-way movement reconciliation; no automatic confirmation and no mutation of financial movement facts.
- Added `tochka-statement-registry-contract.mjs`, a pure builder that returns immutable-shaped version-1 batch/line metadata drafts with `persistenceStatus: not_persisted`; no SQL/DB calls.
- Open owner/security decisions: HMAC key lifecycle, provider account→canonical account mapping, line↔movement cardinality/splits, role separation, retention, retry/quarantine and reconciliation evidence policy.
- Tests added, AUTHORED / NOT_RUN. No migration, repository persistence, endpoint, scheduler, Actions, DB or runtime deployment. Product remains INTERNAL_ONLY / NOT_RELEASE_READY.


WP-0.4ci runtime composition refinement: Event Core exposes the pure registry draft builder under `bankIntegrations.tochkaStatementRegistry.buildDraft`; it remains a transformation-only seam, with no HMAC key, DB persistence, import activation or reconciliation.


### WP-0.4cj — statement registry persistence transaction contract (2026-12-13)

**Status:** PURE TRANSACTION PLAN + NON-RUNNABLE SQL DRAFT / TESTS AUTHORED-NOT_RUN / NO DB PERSISTENCE.

- Added `src/tochka-statement-registry-persistence-contract.mjs`, a pure transaction plan builder with deterministic sorted lock keys, actor consistency, same-digest replay, digest-conflict semantics, atomic write ordering and explicit no-cash/no-reconciliation guarantees.
- Added `sql/drafts/080_tochka_statement_registry.sql.draft`, outside migration discovery. It proposes immutable import batches, statement-line occurrences, account-scoped transaction observations and append-only provenance events, with update/delete/truncate guards and RESTRICT foreign keys.
- Added persistence contract design doc. Candidate provenance events are suggestions only; confirmation requires separate evidence-backed review and does not reconcile the movement.
- Fingerprint key version is now required in the metadata contract. HMAC key rotation and cross-version identity remain unresolved owner/security gates.
- Tests authored, NOT_RUN. No repository writer, migration, DB, API, scheduler, Actions or runtime activation. Product remains INTERNAL_ONLY / NOT_RELEASE_READY.


WP-0.4cj integrity refinement: the non-executable transaction planner validates the complete metadata envelope and recomputes line digests bound to provider transaction fingerprints; actor and candidate provenance constraints are explicit. Tests AUTHORED / NOT_RUN.


### WP-0.4ck — Working Product First: финансовый контур (2026-12-13)

**Решение владельца:** переориентировать разработку на рабочую KEY OS, а не на самостоятельную инфраструктуру банковского подтверждения. Расширение statement registry persistence приостановлено после WP-0.4cj. WP-0.4ck — product-first переоценка и корректировка приоритетов; repository writer, миграция 080, statement tables, HMAC lifecycle и дальнейшее расширение provenance не входят в текущий план.

Static review подтверждает, что Local Admin уже содержит финансовый workspace: остатки, очередь сверки, историю движений, ДДС-сводку, расходы/обязательства, агентские начисления/выплаты, помесячную ведомость, основания комиссий и формы регистрации фактических движений. Event Core содержит manager-scoped finance repository/read model/routes. Marketing UI показывает funnel, UTM, campaign costs и раздельные финансовые компоненты; contribution margin/ROMI остаются gated. Отдельный root CFO Cockpit не считается интегрированным интерфейсом без отдельной проверки.

**P0:** довести существующие сценарии до ежедневного управленческого использования; корректно показывать остатки, ДДС, обязательства, фактические оплаты, агентские начисления/выплаты и неполные данные; устранить ложные месячные нули/carry-forward ambiguity; после отдельного разрешения провести runtime/browser/PostgreSQL acceptance. Не создавать второй ledger.

**P1:** минимальная read-only интеграция Точка на один счёт, простой импорт и точная сверка с ручной обработкой исключений — только после P0 и подтверждения продуктовой необходимости.

**P2:** P&L, contribution margin, ROMI, бюджеты и прогнозы — после утверждения recognition/attribution/FX policy.

Local Admin finance UI теперь явно сообщает, что платежи/переводы выполняются вне KEY OS; формы переименованы в «Записать факт оплаты/выплаты/состоявшийся перевод», учётный счёт — «Добавить счёт в управленческий учёт». Это только UI wording, API/финансовая семантика не менялись. Source-contract test AUTHORED / NOT_RUN.

Статус: source-level reassessment, не release acceptance. Тесты, Actions, PostgreSQL, browser, migrations, bank API, storage и deployment не запускались. Product remains INTERNAL_ONLY / NOT_RELEASE_READY.


### WP-0.4cl — executive management finance summary (2026-12-13)

Добавлена управленческая сводка в существующий Local Admin Finance workspace, без отдельного CFO приложения и без второго реестра.

- Остатки по каждому счёту/валюте отдельно, с as-of date и ожидающими сверки приходами/расходами.
- ДДС за период: сверенные внешние поступления, внешние расходы и чистое движение по валютам; ожидающие сверки суммы отдельно.
- Event Core исключает внутренние переводы из внешних cash-flow totals и возвращает их отдельной разбивкой по валюте/статусу сверки.
- Начисленные обязательства по валютам: начислено, зарегистрировано к оплате, подтверждено сверкой, ожидает сверки, остаток к регистрации. Если список расходов неполон из-за пагинации, сумма не агрегируется.
- Агентские итоги по валютам: расчётная доля по текущему распределению, зарегистрированные выплаты, подтверждённые сверкой выплаты, ожидающие сверки, историческая разница и предварительно доступная сумма — разные показатели. Это не итоговое начисление до закрытия месяца и применения ретроактивных условий/гарантий; автоматический долг агента не создаётся.
- Внешние списания не называются расходами целиком. Точная десятичная агрегация; валюты не суммируются.

Изменены Event Core read model/test и Local Admin UI/test. Тесты AUTHORED / NOT_RUN. No Actions, test runner, browser, server, PostgreSQL, migrations, bank API, storage or deployment. Product remains INTERNAL_ONLY / NOT_RELEASE_READY.


**WP-0.4cl clarification:** the management summary's agent totals are lifetime/cumulative across all counted movement history as of the data snapshot; they are not limited to the selected cash-flow period. The monthly statement remains period-bounded (up to the preceding 12-month window). The UI labels this distinction explicitly. Tests AUTHORED / NOT_RUN.


### WP-0.4cm — cash aggregate integrity

Static source review found that the executive period cash-flow UI used a zero fallback when an exact decimal aggregation returned `null` (invalid/unavailable input), conflating unavailable data with a true zero. The fallback was removed: a missing/invalid aggregate now remains unavailable (`—`), and net movement also remains unavailable when either side cannot be calculated. A Local Admin source-contract test was authored to guard this distinction. No change to financial records, reconciliation semantics, bank integration, or schema. Test `AUTHORED / NOT_RUN`; no test runner, Actions, browser, server, PostgreSQL, migration, bank API, storage or deployment run. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


### WP-0.4cn — lifetime agent totals: independent movement aggregates

Static review found a join-multiplication defect in the lifetime agent totals query: commission receipt rows and agent payout rows were joined together before aggregation, so multiple receipts and multiple payouts on one deal could multiply both totals. The query now aggregates reconciled commission receipts and agent payouts independently with separate lateral aggregates, then combines the per-deal results. This preserves the existing agent allocation owner, currency grouping, reconciliation statuses and immutable movement history. A source-contract test guards the independent aggregates and rejects the former combined movement join. Test `AUTHORED / NOT_RUN`; no test runner, Actions, browser, server, PostgreSQL, migration, bank API, storage or deployment run. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


### WP-0.4co — agent payout attribution month versus cash month

Static source review confirms two distinct month dimensions in the agent statement: `compensation_month` attributes a payout to the remuneration period it settles; `movement_date` records when the cash outflow actually occurred. Monthly `paid_total` / reconciliation status are grouped by the compensation month, while `cash_paid_out` / pending cash outflow are grouped by actual movement month. The payout history UI now labels these columns explicitly as “Дата фактической выплаты” and “Месяц вознаграждения”. Source-contract assertions guard both SQL date bases and UI labels. This is reporting clarification only: no carry-forward balance is inferred from period `net_due`, no movement facts are edited, and no debt is created. Tests `AUTHORED / NOT_RUN`; no test runner, Actions, browser, server, PostgreSQL, migration, bank API, storage or deployment run. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.


### WP-0.4cp — cumulative agent balances at month-end

The existing agent monthly summary now returns `balancesByMonth`: one cumulative snapshot per agent/currency for each month in the requested (maximum 366-day) window. Historical reconciled commission receipts and payout movements are accumulated independently through each month-end (`movement_date <= as_of_date`); the current partial month is cut off at the requested `toDate`. `compensation_month` remains the remuneration-period attribution dimension for the monthly payout statement and is deliberately not used to determine when cash reduced the cumulative balance.

Each snapshot separates earned-to-date, evidence-eligible earned-to-date, all registered payouts, reconciled payouts, payouts pending reconciliation, earned-minus-reconciled-payout difference, and provisional available amount (evidence-eligible earned less all registered payouts, floored at zero). The historical difference is informational, not an automatically created agent debt; pending payouts reserve provisional availability but do not count as reconciled cash. Currency partitions remain separate. Existing movement history is read-only and unchanged. Local Admin now renders month-end snapshots in the existing management summary; no parallel ledger or new payment workflow was added. Source-contract tests `AUTHORED / NOT_RUN`; no test runner, Actions, browser, server, PostgreSQL, migration, bank API, storage or deployment run. Product remains `INTERNAL_ONLY / NOT_RELEASE_READY`.

Evidence eligibility caveat: the evidence gate in these historical cash-date snapshots reflects the currently active/valid evidence state at report time. The existing evidence model does not provide a complete dated history from which prior-month evidence eligibility can be reconstructed as it was known at each historical month-end. UI/API labels therefore explicitly say “under current evidence state”; do not interpret this component as a historically frozen month-close approval.

Reconciliation timing: the month-end snapshot uses `movement_date <= as_of_date` and also applies the immutable `reconciled_at` timestamp against the exclusive UTC start of the following day. A movement reconciled after the snapshot cutoff is treated as pending in that earlier snapshot, even if its current row status is now reconciled. The current-month snapshot is date-based through the supplied `toDate`; this is not a formal accounting close or a frozen ledger extract.

Timezone decision still required before formal month-close: the current read model uses an explicit UTC end-of-day cutoff for `reconciled_at` to avoid dependence on PostgreSQL session timezone. This is a deterministic source-level convention, not an owner-approved agency accounting timezone. Before treating snapshots as official closed periods, configure and approve the agency timezone; no such configuration is introduced in this package.

Verified opening-balance / history-coverage gate: the present schema has no approved history-coverage marker or independently verified opening agent balance. Therefore the month-end query may expose cumulative totals of recorded movements as diagnostic history only; `recorded_history_difference` is not an outstanding balance, debt or payable. API `balance_status` is `not_available` and `outstanding_as_of` is `NULL` until an explicit, owner-approved coverage/opening-balance source exists. UI labels this as unavailable and does not render a fabricated zero. No migration or opening-balance registry is introduced in this package.

Confirmed carry-forward remains deliberately `not_available` (`outstanding_as_of = null`) until the complete historical movement set and opening balance are verified. The month-end query returns analytical cumulative components and an explicitly labelled recorded-history difference, but it does not promote that difference into a confirmed balance, debt, or payable. The UI shows the confirmed balance as unavailable rather than substituting zero or presenting an unverified calculation as authoritative.


Balance availability decision: the API returns `balance_status='not_available'` and `outstanding_as_of=null` for these snapshots. This is intentional: the available source does not establish a validated opening balance or prove completeness of the full historical movement population. `recorded_history_difference` is only a comparison across records currently available; it must never be labelled or consumed as the agent's payable balance. `provisional_available_under_current_evidence_state` is a planning indicator only, not an approved payable or payment instruction. The Local Admin explicitly displays the unavailable balance as `—`, not zero.


### WP-0.4cq — prerequisite for a real agent payable balance (design only)

Static schema review confirms that `key_finance_accounts.opening_balance` is an evidence-backed baseline for bank/cash account funds only. It is not an agent-compensation opening balance and must never be reused for that purpose. The current schema has no equivalent validated opening payable baseline per agent/currency, and the available movement history has not been proven complete from inception.

A future real `outstanding_as_of` calculation requires, at minimum: (1) a separately defined immutable opening compensation baseline per agent and currency, effective from a stated date and supported by evidence; (2) an explicit rule distinguishing amounts owed to the agent from any prior advances, without silently converting an overpayment into an agent debt; (3) complete post-baseline commission-receipt and payout movement history, with movement-date and reconciliation-time cutoffs; and (4) a documented close policy for retroactive allocation/evidence changes. The bank-account opening baseline, monthly `net_due`, current document eligibility, and an unverified historical difference are not substitutes. Until these prerequisites and an authorized append-only correction policy are designed and approved, keep `balance_status='not_available'` and `outstanding_as_of=null`. No schema change or migration is part of this design note.

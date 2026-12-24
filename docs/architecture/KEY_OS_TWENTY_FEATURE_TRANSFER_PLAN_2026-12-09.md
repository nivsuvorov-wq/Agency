# KEY OS — Twenty feature transfer plan

**Date:** 2026-12-09  
**Status:** implementation plan / internal  
**Product boundary:** KEY OS is an independent, closed CRM for one real-estate agency. Twenty is a reference implementation and source of product/UX patterns, not a runtime dependency.

## Non-negotiable decisions

- Do not deploy or embed Twenty as the CRM.
- Do not make KEY OS depend on Twenty packages, services, database schema, API, or upgrade path.
- Do not copy AGPL-licensed Twenty source into the closed KEY OS codebase. Reimplement approved behavior independently; use only code with a separately verified compatible license if a specific component is ever proposed.
- Do not use Twenty Enterprise-only features, paid licenses, or Enterprise applications.
- Keep one canonical Event Core API and one PostgreSQL database. Local Admin is a UI / loopback BFF, not a second writable CRM.
- No multi-tenant SaaS model, organizations, organization memberships, or tenant billing in the current product.
- User instruction for this phase: defer adding/running tests. This does not change the existing test files or imply that new behavior has been validated.

## Transfer inventory

| Area | Target KEY OS capability | Implementation status |
|---|---|---|
| Data tables | Reusable record tables, column definitions, row actions, responsive horizontal scrolling | First lead table view added in this branch; generic reusable component still planned |
| Filters | Search, field filters, status filters, compound conditions | Lead search and status filter added; advanced filter builder planned |
| Sorting | Multi-column sorting, stable ordering | Event Core accepts up to three ordered sort keys; Local Admin now exposes primary plus secondary/tertiary standard-field criteria for saved lead views. Custom-field sort execution exists server-side but is not yet exposed in the UI and currently compares stored JSON text. |
| Grouping | Group records by status, assignee, source, date | Lead table grouping by status, source, responsible agent, and visible custom fields is executed in scoped Event Core SQL; group counts are calculated before pagination and the UI renders server-ordered group sections. |
| Views | Named/saved views with mode, filters and sorting | Persistent personal/team saved lead views are supported by Event Core; Local Admin loads, applies, edits, duplicates and deletes them. Full visual builder polish and broader entity support remain. |
| Kanban | Configurable columns, cards, counts, drag/drop, quick actions | Read-only board retained; canonical status/stage model drafted in `KEY_OS_LEAD_LIFECYCLE_PROPOSAL_2026-12-09.md` and D-INT-06 marked PROPOSED; drag/drop remains blocked pending owner approval and legacy-value inventory |
| Calendar | Month/week/day calendar, task/event cards, due-date navigation | Agent task agenda view added; full month/week calendar and manager scope planned |
| Record pages | Record header, details, tabs, related panels, contextual actions | Lead record panel has Details / Actions / History / Relations tabs; generic record renderer planned |
| Relations | Contact ↔ leads, lead ↔ tasks/activities/deals, property/developer relations, relation picker | Read-only lead relations projection returns contact, tasks, interactions and bookings under SQL scope. Manager lead creation supports explicit existing-contact selection. Real-estate catalogue schema and scoped read/create API now establish developer → project → property references; lead/property selection and booking FK integration remain planned |
| Forms | Reusable create/edit forms, validation, field layouts, relation fields | Lead create form and manager-only lead details editor added with allowlisted fields, optimistic concurrency and audited Event Core command; reusable form schema system planned |
| Activity timeline | Chronological calls, messages, meetings, notes, system events | Agent-scoped SQL read model, cursor-paginated HTTP route, authenticated runtime composition and lead-card timeline tab added; lead detail edits now appear as allowlisted field-name audit events; end-to-end runtime verification, manager scope and additional event types remain |
| Global search | Search across contacts, leads, deals, tasks and property inventory | Current search limited to loaded leads; indexed server-side global search planned |
| Workflow | Trigger/event/action definitions, conditions, delays, execution history | Event Core/outbox foundation exists; user-configurable workflow builder planned |
| API | Consistent resource endpoints, cursor pagination, filters, sorts, relation expansion | Existing CRM endpoints retained; unified query contract planned |
| Events/queues | Domain events, outbox, background jobs, retries, dead-letter handling | Existing ingress/event foundations retained; general-purpose job runner planned |
| Permissions | Role capabilities + record-level SQL scope + field/action policy | Existing trusted principal and scoped repositories retained; expanded permission matrix planned |
| Navigation | Workspace navigation, module switcher, breadcrumbs, quick create, command palette | Current workspace shell retained; modular navigation and command palette planned |
| Import/export | CSV import, mapping, preview, deduplication, export permissions/audit | Not started |
| Files | Secure file attachments, metadata, access control, retention | Foundation + scoped Event Core API added: metadata migration 034, private S3-compatible adapter (disabled by default), parent-scope repository, upload intents, quarantine verification, scoped listing/download/delete routes and Local Admin proxy allowlist; malware scanning, promotion to available, UI and provider configuration pending |
| Communication | Email/calendar integrations and communication logging | OSS integration patterns only; provider adapters planned separately |
| Analytics | Saved operational dashboards, funnel, SLA, manager workload | Existing operational/finance read models retained; CRM dashboards planned |

## Implemented in this change

The authenticated Event Core workspace now has an initial lead-view layer, explicit existing-contact selection and a limited lead-details editing flow:

- Table and Kanban modes.
- Search across the loaded lead fields.
- Lifecycle-status filter.
- Sorting by received date or contact name.
- Browser-local saved views containing the current mode, filter, sort and search.
- Agent-only task agenda grouped by due date.
- Record selection continues to open the existing lead detail panel.
- Manager assignment controls remain available for unassigned leads.
- Manager can search existing agency contacts and select one when creating a new lead; the command locks/revalidates the selected contact, keeps request idempotency, and writes the lead audit event in the same transaction. New-contact creation still rejects identity collisions instead of silently merging.
- Contact search is manager-only, requires the named `lead.create_from_existing_contact` action, returns a bounded/minimized result set, and only searches contacts already referenced by agency leads.
- Manager can edit lead source, channel, property, interest type/text and next action through a named Event Core command. The command uses the shared `assignment_version`, row locking, request idempotency and append-only audit; stale writes fail with a conflict. The agent timeline records the changed field names only, never the entered values. Contact PII remains a separate contact-domain workflow.
- Lead status/stage editing remains unavailable: D-INT-06 now has a concrete PROPOSED lifecycle model (work status, sales stage, qualification and assignment separated), but owner approval and legacy-value inventory are still required. No generic status PATCH or data migration is introduced.
- No client-side data access bypass was introduced. The Event Core API remains the authority for record scope and mutations.

The current implementation is intentionally a first slice, not feature parity with Twenty. Search/filter/sort only operate on records already returned to the current session; they are not yet server-side query operations. Browser-local saved views are preferences, not shared CRM data.

## Target implementation architecture

### Frontend
- Vanilla JS modules for the current MVP; avoid adding a framework migration as a prerequisite.
- Shared view model: `entity`, `viewType`, `columns`, `filters`, `sorts`, `groupBy`, `visibleFields`, `density`.
- Renderers: table, Kanban, calendar, record page, timeline.
- UI state is separate from domain records.
- Saved view definitions move from browser-local preferences to server-owned user/team preferences when the preferences API is implemented.

### Backend
- Event Core remains the only writer and policy enforcement point.
- Introduce a consistent list-query contract with allowlisted filter/sort fields, cursor pagination and explicit maximum limits.
- Apply record scope inside repository SQL before filtering, sorting, pagination, counts, search or export.
- Store shared view definitions in PostgreSQL only after user ownership, permissions and schema migration are specified.
- Workflow execution uses transactional outbox events; never execute arbitrary client-supplied code.
- Relation endpoints must enforce access to both the source record and related record.

### Real-estate domain modules
- Developers, residential complexes, buildings, apartments/units, listings.
- Buyer needs and preferences.
- Selections and shortlist items.
- Showings, reservations and booking lifecycle.
- Deals, documents and commission records.
- Marketing sources, campaigns and attribution.
- CFO Cockpit remains a separate operational/finance area and is not pulled wholesale into the CRM MVP.

## Explicitly out of scope

- Twenty as a hosted or self-hosted application inside KEY OS.
- Copying AGPL source into the closed product.
- Twenty Enterprise features, Applications and Enterprise-only row-level security.
- Generic metadata-driven CRM schema as a prerequisite for the MVP.
- Multi-tenant/SaaS architecture.
- AI lead scoring, automatic lead distribution, complex BI, voice AI, billing, and microservices before the core workflows are stable.

## Next implementation order

1. Complete reusable list-view model and server-side query contract.
2. Build record pages with tabs and related panels.
3. Finish trusted-session wiring for the CRM HTTP handler, then activate the activity timeline read model and task calendar.
4. Obtain owner approval for D-INT-06 lifecycle proposal; inventory all existing status values and approve explicit legacy mappings before migration. Then implement named Event Core lifecycle commands and transition-aware Kanban. Verify lead/contact selection and lead-details editing end-to-end when runtime verification is authorized.
5. Add configurable Kanban lifecycle actions with domain-safe transitions.
6. Add user/team saved views backed by PostgreSQL.
7. Add workflow definitions and outbox-driven execution history.
8. Add global search, import/export, files and integrations.
9. Real-estate catalogue foundation is in place: developers, projects and properties have manager-only create/update commands, agent/manager read access, UI search/status filters and manager edit forms. Status changes provide soft archive paths (`inactive`, `archived`, `off_market`); property price and status changes append separate history events, and every update writes an audit event.
10. Buyer matching foundation is in place: one structured requirement profile per existing lead, scoped to the lead's current agent or agency manager; manager/agent can save budget, property type, city/districts, rooms, area, payment methods, mortgage preference, desired move-in and notes. Canonical available properties can be added to a lead's shortlist; shortlist items track proposed/presented/interested/rejected/removed states and position/note, with transactional audit writes. UI exposes the `Подбор` tab on the lead card. A deterministic suggestion endpoint ranks available inventory against city, district, RUB budget, rooms and area, and the UI can add a suggestion directly to the shortlist. The score is a transparent equal-weight match ratio, not a predictive model; property type and payment/mortgage preferences are intentionally excluded until inventory has comparable attributes. Canonical property-ID links from confirmed bookings remain future work.

Testing is deliberately deferred by the owner for this implementation phase. Do not describe this branch as tested or production-ready.


11. Booking-to-inventory linkage: migration `025_canonical_booking_inventory.sql` adds nullable canonical `project_id` and `property_id` foreign keys to immutable `key_deals`, retaining legacy `project_ref`/`property_ref` display snapshots. The booking command validates the selected available property and its project under row locks, creates the deal, changes the property to `reserved`, writes property history and audit, and commits all of it atomically. A partial unique index prevents one canonical property from being booked twice. The deals UI loads available catalogue objects and submits their canonical IDs; the read projection exposes project/property details. Legacy text-only bookings remain supported. Migration is not applied and no runtime/test verification has been performed.


12. Deal lifecycle: migration `026_deal_lifecycle.sql` adds append-only `key_deal_lifecycle_events` with a monotonic per-deal sequence, actor, from/to status, optional operational note, and idempotency key. Existing bookings are backfilled to `booking_confirmed`; future bookings seed the same initial event via trigger. The workflow progresses through document preparation, optional mortgage approval, contract preparation/signing, registration, and completion; cancellation is available before terminal completion. Manager and currently responsible agent access is enforced in SQL. Every transition locks the immutable deal row, validates the state machine, appends the event, and writes audit data atomically. Completing a deal changes its reserved catalogue property to `sold`; cancelling returns it to `available`, with property history and audit in the same transaction. The booking row itself is never updated. No migrations applied, tests unrun, no VPS/deployment, no E2E verification.


12. Deal lifecycle: migration `026_deal_lifecycle.sql` introduces append-only `key_deal_lifecycle_events`, sequence-numbered per deal, with an initial `booking_confirmed` event seeded for new and existing immutable bookings. Database triggers reject UPDATE, DELETE and TRUNCATE. `deal-lifecycle-repository.mjs` enforces authenticated agent/manager scope, lead assignment visibility for agents, idempotent event writes, serialized transitions under deal row lock, and an explicit stage graph: booking confirmed → document preparation → mortgage approval or contract preparation → contract signed → registration → completed; cancellation is available from any non-terminal stage. Completing a deal marks its reserved inventory item sold; cancellation releases it to available. Inventory status, property history, deal event and audit record commit atomically. Event Core exposes GET/POST `/api/crm/deals/:id/lifecycle`; Local Admin shows the timeline and allowed next-stage control. The CRM HTTP path allowlist explicitly includes deal lifecycle paths. Existing deal records are backfilled to the initial stage by migration. Migration remains unapplied; tests and end-to-end verification remain intentionally outstanding.


13. Sales analytics: `crm-sales-analytics-repository.mjs` provides a manager-only read model and `GET /api/crm/analytics/sales?from=YYYY-MM-DD&to=YYYY-MM-DD`. Reporting uses explicit UTC day boundaries and a bounded maximum date range. Conversion is cohort-based: leads received in the selected interval are followed through bookings and lifecycle state as of the interval end, rather than dividing unrelated same-period activity counts. The report returns lead cohort size, distinct leads with a booking, booking count, completed/cancelled/active bookings, booking/completion counts by immutable booking agent, and average/median elapsed hours for lifecycle stages whose start event falls inside the selected interval and has a subsequent event before interval end. Local Admin adds a manager-only Analytics Sales view with 30/90-day ranges. Revenue and collected commission are intentionally excluded: the Finance domain distinguishes expected commission basis from actual cash movements and needs its own permissioned read model. No tests run; report query and UI remain unverified against a live database.

14. Marketing attribution analytics: `crm-marketing-analytics-repository.mjs` adds a manager-only, read-only report at `GET /api/crm/analytics/marketing?from=YYYY-MM-DD&to=YYYY-MM-DD`. It groups cohort leads by the existing source/channel fields and reads UTM source, medium, campaign, content, term, landing page and referrer from top-level or nested `raw_metadata` fields when present. It follows each lead's bookings and lifecycle state as of the selected UTC interval end, returning leads, leads with bookings, booking counts, completed deals and cancelled bookings by source/channel and UTM campaign. It deliberately does not calculate ad spend, CPL or ROI: no verified advertising-cost ledger or spend attribution exists yet. UTM campaign rows will remain empty until inbound integrations actually persist UTM values. Local Admin adds a Marketing tab alongside Sales in the manager analytics workspace, with 30/90-day ranges. No tests run, migrations applied, VPS or E2E verification.

15. Marketing spend ledger and source-level cost attribution: migration `027_marketing_spend_ledger.sql` creates append-only `key_marketing_spend_entries` with spend date, source, channel, campaign, amount, ISO currency, note, creator and audit event. UPDATE/DELETE/TRUNCATE are rejected by database triggers. `crm-marketing-spend-repository.mjs` exposes manager-only list/create operations; Event Core provides GET/POST `/api/crm/marketing/spend` with mutation verification on writes. Local Admin adds a spend-entry form and ledger table. Marketing reporting now returns spend grouped by source/channel/campaign/currency and displays spend plus indicative CPL when source/channel keys match (and campaign keys match for UTM rows). CPL is spend during the reporting period divided by leads received in that period, so it is an operational period ratio rather than a fully matured cohort cost. Amounts remain in original currencies; no FX conversion is invented. Manual lead creation now accepts a strict UTM/referrer/landing-page attribution object and persists it in `key_leads.raw_metadata`; no automatic web-form or advertising-platform ingestion is implemented yet. ROI remains unavailable until actual agency revenue/commission cash receipts are recorded in a permissioned finance ledger. Migration remains unapplied; tests, E2E and deployment remain intentionally deferred.

16. Finance overview integration: the repository already contained the bounded Finance schema (migration `012_finance_core.sql`), transactional write-command primitives (`finance-repository.mjs`) and a read-only repeatable-read model (`finance-read-model.mjs`). Rather than create a parallel money ledger, the active Event Core runtime now composes the existing read model with explicit `finance.read` capability checks for managers. Authenticated GET `/api/crm/finance/overview?from=YYYY-MM-DD&to=YYYY-MM-DD` returns movements grouped by currency/direction/reconciliation, expenses grouped by currency/status/cost class, and expected commission bases grouped by currency/confirmation. Local Admin adds a manager-only Finance workspace with 30/90-day views and clear limitations: no opening balances/cash balance, unreconciled movements are not verified cash, expected commission is not cash received, currencies are not combined, and the report is not statutory P&L/tax reporting. No new migration was necessary; migration 012 remains unapplied. Finance write commands remain internal-only and are not exposed by this read-only integration; next work must add reviewed capability mapping and UI/API flows for commission basis, expenses, receipts/refunds, payouts and reconciliation before ROI or profit is presented.

17. Finance entry commands (commission basis + receipts): reused `finance-repository.mjs` and migration `012_finance_core.sql`; no new ledger or migration. Added manager-only capabilities `finance.commission_basis.record`, `finance.movement.record`, and `finance.movement.reconcile` (plus the read capability already introduced). Runtime now composes the write repository with fail-closed authorization callbacks. Authenticated POST `/api/crm/finance/commission-bases` records one commission basis per canonical deal with deal type, currency, expected amount, partner/terms references, DDU/act dates, optional evidence references, explicit confirmation and idempotency. Confirmed basis requires evidence per the repository contract; a second basis for the same deal is rejected. Authenticated POST `/api/crm/finance/movements` currently exposes only commission receipts, always as positive inflow amounts, linked to a canonical deal, with idempotency and initial unreconciled status. Local Admin adds a manager-only deal picker and separate forms for commission basis and actual receipt; existing basis deals are excluded from the new-basis picker. The API requires mutation-integrity verification and the named action capability in addition to repository authorization. Errors for invalid Finance payloads and idempotency conflicts map to safe 400/409 responses. Retry keys remain attached to forms until success. Reconciliation, commission-basis amendment/versioning, partial refunds, expense and agent-payout forms remain future slices. No tests run, migration 012 unapplied, no deployment/E2E validation.

18. Evidence-backed Finance reconciliation: reused the existing `finance-read-model.mjs.listUnreconciledMovements` and `finance-repository.mjs.reconcileMovement` primitives; no new schema or migration. Added manager-only GET `/api/crm/finance/unreconciled-movements` (bounded 1–100 page size) and mutation-protected POST `/api/crm/finance/movements/reconcile`. The command requires a non-empty evidence reference, explicit `finance.movement.reconcile` authorization and request ID; it locks the movement, allows only the one-way `unreconciled → reconciled` transition, preserves idempotent retry with the same evidence, rejects conflicting evidence, and relies on migration 012 database trigger/audit to retain immutable movement facts and append reconciliation audit. Local Admin now loads the reconciliation queue and shows each pending operation with a required bank-document reference field. The UI explicitly instructs the manager to verify the bank statement/cash document; entering a reference is not itself proof of authenticity. No tests run; migration 012 remains unapplied and no live environment verification performed.

19. Finance expense register and payments: reused the existing `key_finance_expenses` ledger, `recordExpense` command, and `expense_payment` movement type from migration 012. Added manager-only bounded expense listing with paid/outstanding totals, expense creation route and Local Admin register for overhead versus deal-direct costs, fixed versus variable classification, planned versus accrued dates, due dates, counterparty and evidence references. Added separate expense-payment command route and per-expense partial-payment UI. Payments are ordinary immutable outflow movements and enter the existing reconciliation queue; they are not treated as verified cash until reconciled. The repository locks the expense row, permits payment only for accrued expenses, checks currency and prevents cumulative payments exceeding the original amount using SQL numeric arithmetic. No new migration was required. No tests run; migration 012 remains unapplied and runtime behavior is not E2E verified.

19. Finance expense register and payment commands: reused the existing migration 012 expense and movement ledger, existing `recordExpense` and `recordMovement` commands, and existing `finance.expense.record` / `finance.movement.record` capabilities. Added bounded manager-only GET `/api/crm/finance/expenses`, manager-only mutation-protected POST `/api/crm/finance/expenses`, and POST `/api/crm/finance/expenses/:id/payments`. Expense creation supports planned/accrued states, fixed/variable cost type, overhead/direct-deal cost class, currency, dates, counterparty and evidence reference. Direct deal costs require a deal reference; planned and accrued records require their corresponding dates. Payment commands create immutable `expense_payment` outflow movements, permit partial payments, and expose paid/outstanding totals in the read model. Payment is allowed only for accrued expenses, must use the expense currency, and is guarded against overpayment under a row lock using database numeric arithmetic. Payment movements remain unreconciled until they pass the existing evidence-backed reconciliation queue. Local Admin now has an expense/obligation form, a register with paid and outstanding balances, and a per-expense partial-payment form. No new migration was added. No tests run, migration 012 remains unapplied, and no deployment/E2E validation performed.


---

## Progress update — CRM list-view definition (2026-12-10)

The saved-view definition contract in `crm-saved-view-repository.mjs` now accepts and validates:

- up to three ordered sort keys with explicit ascending/descending direction;
- compound filter groups using a single explicit `and` or `or` operator;
- legacy single-sort definitions remain accepted and are normalized to the new sort-array representation;
- existing table/Kanban/calendar mode, status, columns, grouping and custom-field column/filter validation remain intact.

This is a backward-compatible persistence/model step only. It does **not** yet execute these multi-sort or compound-filter definitions in SQL, does not make the view model generic across CRM object types, and does not add the configuration UI. The next slice is the server-side list-query contract, applied after the authenticated role/record scope and before pagination/counts, then the reusable view configuration UI. No tests were run, per the current phase instruction.


### Progress update — executable saved lead views (2026-12-10)

The lead-list API now loads an accessible saved view by ID and executes its supported definition in the scoped PostgreSQL query:

- status selection is applied as a mandatory scope predicate;
- up to eight validated field filters execute with the saved AND/OR group logic;
- up to three ordered sort keys execute with deterministic lead-ID tie-breaking;
- offset pagination returns a total count, including when a requested page is empty;
- the original received-date cursor path remains available for the default lead list;
- personal/shared saved-view visibility is checked server-side before its definition can be applied;
- the local-admin Event Core proxy allowlist includes the view query parameters and saved-view read/write route.

Current supported query fields are standard lead/contact fields only. Custom-field filtering, arbitrary object types, grouped result presentation, and the reusable view-builder UI remain incomplete. Unsupported custom-field filters fail explicitly rather than being silently ignored. This is still a code candidate in the feature branch; no tests, migrations, deployment, or runtime validation were performed.


Implementation note (same slice, 2026-12-10): total counts are preserved even when offset pagination returns an empty page, using a count query with the same authorization and filter predicates. Cursor pagination is restricted to the default received-date ordering so custom sort orders cannot be combined with an incompatible cursor. The API rejects duplicate/unknown query parameters. These changes remain untested by instruction.


### Follow-up — server-side saved-view execution and custom-field filtering (2026-12-10)

A source recheck found that the lead list path already executes the saved view's status, AND/OR filters, multi-sort order, total count and offset pagination through the scoped lead repository. The scope predicate is applied in the SQL query itself (agent: assigned leads only; manager: agency leads), before filtering, sorting and pagination. This functionality was already present in the current branch and was not rewritten in this follow-up.

This change closes one mismatch in that path: saved-view definitions accepted `custom:<field_key>` filters, but the lead SQL query rejected them. The scoped query builder now resolves a custom field by its metadata key and matches its stored value through `key_custom_field_values`, requiring an active, non-system field on the active `leads` object. It also honors the field's agent/manager visibility setting. The implementation uses bound parameters for field keys and filter values; SQL identifiers are not constructed from user input.

Remaining gaps in the Twenty-style view system include: custom-field sorting, returning configured custom columns in the list read model, grouping execution (currently definition-only), a reusable view builder UI, and broader object support beyond leads. Filter composition is currently a bounded flat list with one AND/OR operator, not nested condition groups. No tests were run, no migration was applied, and no deployment was performed.


### UI connection update — saved lead views (2026-12-10)

The Local Admin workspace now applies a selected saved lead view through `GET /api/crm/leads?viewId=...`, rather than treating that selected view as a purely browser-local filter. It keeps server ordering, displays the server total, and supports loading subsequent 50-record pages. The view toolbar exposes AND/OR logic for the standard-field filter group, and newly saved/edited views are immediately reloaded from the server. Custom-field filtering is intentionally not offered in saved-view filters until the Event Core query can join and authorize the metadata-value store; custom-field columns remain a separate display capability. The current UI still exposes one primary sort selector; the backend definition/query contract accepts up to three sort keys, so secondary/tertiary sort controls remain a UI gap.


### Follow-up — custom-field sorting and selected columns for lead views (2026-12-10)

The lead list query now supports custom fields in the ordered sort list. Each custom sort resolves the field through active, non-system metadata on the active `leads` object and applies the agent/manager visibility setting. The saved-view definition validator now accepts custom-field sort keys as well as custom-field filters.

The lead list read model also returns a `custom_fields` JSON object containing only custom fields selected in the saved view's `columns` definition and visible to the requesting role. The HTTP lead-list route passes those selected custom columns to the scoped repository. Standard field filters now use bound SQL placeholders consistently in the same query builder.

Scope remains intentionally limited to the lead list. The response data is available for the UI, but visible custom-column rendering and the reusable view configuration interface are still outstanding. Grouping remains definition-only; custom sort is text-based over the stored JSON value. No tests were run, no migrations were applied, and no deployment was performed.


### Follow-up — multi-column sort controls in saved lead views (2026-12-10)

Local Admin now exposes ordered multi-column sorting for lead views: one primary sort plus up to two additional criteria, each with ascending/descending direction. The selected sort list is persisted in the saved-view definition and restored when the view is applied. The existing Event Core lead query already accepts up to three sort keys and applies them after SQL scope predicates; this UI change connects to that existing contract rather than duplicating query logic. The controls currently expose standard lead fields only. Custom-field sorting remains server-side and is not exposed until type-aware ordering is defined. Tests were not run; no migration or deployment was performed.


### Follow-up correction — custom-field query support (2026-12-10)

The first server-query slice was extended after the initial UI note: saved lead views now accept custom-field filters and sort keys, and the scoped lead query resolves custom values through the existing metadata/value tables while enforcing each field's agent/manager visibility settings. Selected custom columns are passed to the query and returned as a `custom_fields` projection. Local Admin exposes custom fields in filter and sort pickers. This supersedes the earlier temporary note that custom-field filters were unsupported. The implementation remains a feature-branch candidate and has not been tested or run against PostgreSQL in this phase.


### Follow-up — server-side lead grouping (2026-12-10)

- Connected the existing saved-view `groupBy` definition (`none`, `status`, `source`, `owner`) to the scoped lead-list query.
- Event Core validates the grouping key against a fixed allowlist; grouping expressions are static SQL expressions, not user-supplied identifiers. Agent/manager record-scope predicates and saved-view filters are applied inside the query before group counts, ordering and pagination.
- Each returned lead carries a group key and a window-derived count for the complete filtered group, not just the current page. Results are ordered by group key and then the configured sort keys, with stable lead tie-breakers. The custom sort subquery now resolves against the filtered row projection.
- Local Admin passes the selected grouping key to Event Core and renders the server-ordered group sections and full filtered group counts. Selecting a different grouping reloads the list; saved-view grouping is restored from its definition.
- Supported groups remain status, source and responsible agent. Grouping by arbitrary/custom fields, collapsible group state, and group-level aggregate summaries are not implemented. Tests were not run; no migrations or deployment were performed.


### Follow-up — custom-field grouping in saved lead views (2026-12-10)

- Saved lead views now accept `groupBy: custom:<field_key>` in addition to status, source, and responsible agent.
- Event Core builds the custom grouping value through a correlated metadata/value lookup. The field key and role are bound SQL parameters; only active, non-system fields on the active `leads` object are eligible, and agent/manager visibility settings are enforced before a value participates in grouping.
- Group counts are calculated over the scoped and filtered lead set before pagination. Empty or missing custom values are placed in one “not filled” group. The UI offers only custom fields visible to the current role and labels each group with the field name and value.
- The grouping capability remains lead-specific. Grouping by date buckets, multiple simultaneous group dimensions, collapsible group state, and aggregate summaries are not implemented. Tests were not run; no migrations or deployment were performed.


### Follow-up — lead table column ordering and pinning (2026-12-10)

- Local Admin lead table headers support native drag-and-drop reordering. The displayed cell order follows the same `columns` array, so header and row cells remain aligned.
- Up to three columns can be pinned to the left. Pinning moves selected columns into the leading segment; sticky header and body cells use deterministic offsets, while the column chooser exposes pin/unpin controls for touch and keyboard-accessible interaction.
- Saved-view definitions now accept and persist `pinnedColumns`. Event Core validates that the list is an array of at most three unique entries and that every pinned key is also present in `columns`. Existing saved views without the property remain compatible and default to no pinned columns.
- Creating, editing, duplicating, and applying saved lead views retain the pinned-column configuration. Removing a column also removes it from the pinned set.
- This is currently implemented for the lead table only. Column widths are fixed for pinned cells to keep sticky offsets deterministic; resize handles and multi-object view support remain future work. Tests were not run; no migrations or deployment were performed.


### Follow-up — saved views for contacts, tasks, and deals (2026-12-10)

- The existing saved-view repository now supports object-scoped personal/team views for `contacts`, `tasks`, and `deals`, while preserving the original lead definition and behavior. Object keys are allowlisted; shared views remain manager-only, and update permissions continue to follow owner/manager rules.
- Object-specific view definitions validate columns, up to eight AND/OR filters, up to three ordered sort keys, and up to three pinned-column keys. Current non-lead view UI exposes standard columns, filters, sorting, and personal/team save/apply/update. Custom-field columns and grouping are not yet exposed for these objects.
- The generic record-list repository now applies role scope first, then validated field filters and multi-sort ordering, and returns a total count with bounded pagination. Field expressions are selected from static per-object maps; filter values and pagination are bound parameters. Supported objects are contacts, tasks, deals, and the existing interactions list; saved views are enabled only for contacts/tasks/deals.
- Event Core accepts object-specific saved-view lookup and executes a selected view only when its `objectKey` matches the requested record collection. Local Admin now renders table-based object lists and view controls for contacts, tasks, and deals; the existing detail panels and record workflows remain in place.
- No database migration was needed: migration 022 already stores `object_key` as a constrained-format text value and has no leads-only check constraint. Tests were not run; no migrations or deployment were performed.
- Remaining Twenty parity gaps for these object lists: drag-and-drop column reordering, sticky pinned-column rendering, custom-field columns/filtering/grouping, collapsible groups, and richer relation-aware filters. The current generic list-view implementation is intentionally limited to the supported standard fields.


### Follow-up — custom fields in contact, task, and deal views (2026-12-10)

- The existing object-list query now accepts `custom:<field_key>` in columns, filters, and sort definitions for contacts, tasks, and deals. No parallel metadata system was introduced: it reuses `key_object_metadata`, `key_field_metadata`, and `key_custom_field_values`.
- Custom values are returned as a `custom_fields` map for explicitly selected columns. Custom filtering supports `contains`, `eq`, `empty`, and `not_empty`; custom sorting supports ascending/descending and remains bounded to three keys.
- SQL field identifiers are never taken from request values. Object keys are selected from the fixed CRM object registry; field keys and role values are bound parameters; custom values use correlated metadata/value lookups. Agent/manager visibility settings are enforced in the SQL predicates for selection, filtering, and sorting.
- Local Admin loads active custom-field definitions from the existing metadata endpoint, applies the field's role visibility setting, and exposes available custom fields in column, filter, and sort controls. Values are rendered from the server-projected custom-field map.
- Saved views for contacts/tasks/deals now accept custom field keys in columns, filters, and sorts, preserving those choices when saved and reapplied. This remains standard-field plus custom-field functionality; custom-field grouping and drag/pin behavior are still follow-up work.
- No migration was required. Tests were not run; no migrations or deployment were performed.


### Follow-up — reorder and pinned columns for contact, task, and deal views (2026-12-10)

- The existing object-list tables for contacts, tasks, and deals now render draggable column headers. Drag-and-drop updates the shared column order in the record-browser state; pinned columns remain in the leading segment.
- Up to three selected columns can be pinned to the left from the existing column chooser. Pin/unpin changes update the same `pinnedColumns` configuration already persisted by the saved-view repository; applying a saved view restores its pinned columns and places them first.
- Pinned cells and headers use sticky positioning with a fixed 180px width per pinned column and cumulative left offsets. The limit of three pinned columns bounds the offset calculation. This matches the current lead-table approach; dynamic column-width measurement remains a future refinement.
- No database migration or API change was needed. Tests were not run; no migrations or deployment were performed.


### Follow-up — server-side grouping for contacts, tasks, and deals (2026-12-10)

- Extended the authenticated record-list repository with optional grouping by approved standard fields or a role-visible custom field. Group aggregates are computed in PostgreSQL over the same access-scoped and filtered record set as the list; counts are not inferred from the current page. Empty values are normalized into the `Без значения` group.
- The record-list API accepts `groupBy`, reads it from saved object views, and returns `groups` alongside the paginated records. For custom-field grouping, the selected field is projected even when it is not a visible table column, while the repository enforces the same agent/manager field visibility rules.
- Contact, task, and deal saved-view definitions now persist and validate `groupBy`. The Local Admin object tables expose grouping selectors for suitable standard fields and visible custom fields, render grouped sections with aggregate counts, and support collapsing/expanding each section. Group configuration is restored when a saved view is applied.
- Current page rows are displayed within their respective groups while each group count reflects the complete filtered/access-scoped result set. Groups with no rows on the current page are omitted from the current page rendering; the existing bounded list page size remains unchanged.
- No database migration was needed. Tests were not run; no migrations or deployment were performed.


### Follow-up — task Kanban and calendar saved views (2026-12-10)

- Object saved views now accept `table`, `kanban`, or `calendar` for the `tasks` object only. Contacts and deals remain table views; unsupported object/view combinations are rejected server-side.
- Local Admin adds a task view-mode selector. Kanban lanes reflect the canonical Event Core task states `open`, `completed`, and `cancelled`; cards open the canonical task record. Agents can complete/cancel open tasks with the existing named status command or drag an open card into a terminal lane. No reopen or cross-transition is exposed; the server's task policy remains authoritative. Manager view is read-only.
- The task calendar renders a Monday-first six-week month grid using task `due_at`, supports previous/next/today navigation, and opens the corresponding task record. Both non-table views request up to 100 records; when more exist, the UI explicitly discloses that the board/calendar is showing only the loaded subset. Date navigation is local to the loaded result set; a dedicated month-bounded server calendar query remains a future refinement.
- The selected view mode is persisted with the saved view and restored when applied. No database migration was needed. Tests were not run; no migrations or deployment were performed.


### Follow-up — unified CRM calendar (2026-12-10)

- Extended the existing Event Core calendar read model rather than introducing a second calendar API. Its bounded 42-day range and 500-event cap remain in force.
- Calendar query now returns a unified event projection from canonical `key_tasks` (`due_at`), `key_interactions` (`occurred_at`) and `key_deals` (`booked_at`). Each event includes its type, record ID, lead ID, title, timestamp, status/priority where applicable, responsible actor and contact label.
- Access scope is enforced in SQL for every event family: agents see events tied to leads they currently own (and tasks directly assigned to them); managers see agency events and may filter by active agent. The selected-agent filter is applied to task assignee, interaction actor and booking agent respectively.
- The existing calendar UI now displays task, interaction and confirmed booking events with distinct labels. Task events open their task record; interaction and booking events open the associated lead. Manager agent filter is retained.
- Added day, week and month modes. The server request is bounded to 1, 7 or 42 calendar days respectively; navigation moves by day, week or month and Today aligns the selected period. Month/week remain Monday-first.
- No migration was required. Static source/contract inspection only; tests were not run. No migrations or deployment were performed.


### Follow-up — calendar day drill-down (2026-12-10)

- Month/week date headings now open the selected date in day mode, using the same bounded server calendar endpoint and the current manager assignee filter.
- Day mode lists every event returned for that date instead of applying the month/week three-event preview. Month/week retain the compact preview and explicitly direct users to open the day when additional events exist.
- This is a presentation/navigation refinement only: no new event store, endpoint, permissions, schema or migration. The existing 500-event server cap remains authoritative.
- No tests run; no migration or deployment performed.


### Follow-up — saved calendar preferences and event-type filters (2026-12-10)

- Calendar filters can include/exclude the existing Event Core event types: tasks, interactions, and confirmed bookings. At least one type must remain selected. Filtering is applied only to the already access-scoped server response; it does not widen access or change the event query.
- Calendar subview (month/week/day) and selected event types are persisted inside the existing lead saved-view definition. Personal/shared visibility and ownership continue to use the existing saved-view repository and policies.
- Saved-view validation accepts only the three known event types and three calendar modes; old saved views default to month and all event types.
- No new tables, endpoints, permissions, migrations, or background processing.
- No tests run; no migration or deployment performed.

 
## Scheduled calendar meetings (2026-12-10)
- Added migration `035_crm_calendar_events.sql` for scheduled meeting records linked to canonical leads and contacts, with start/end time, title, description, location, lifecycle status, optimistic version and employee attendees.
- Added Event Core calendar event repository and composed it into the canonical CRM runtime. Reads are scoped to current lead ownership or explicit meeting attendance; managers may filter by attendee. Creation validates the lead/contact and active participants in one transaction. Updates lock the event and reject stale versions.
- Added mutation-protected POST `/api/crm/calendar/events` and PATCH `/api/crm/calendar/events/:id`. Calendar read model now includes scheduled meetings alongside existing tasks/interactions/bookings.
- Extended the Local Admin loopback proxy allowlist and calendar UI with meeting creation, attendee selection, edit, date/time and status updates. Calendar filters and saved views now include the meeting event type.
- Meeting history remains separate from immutable interaction records. No reminder delivery or background scheduler is claimed; participant response workflow is not yet exposed.
- Migration 035 is not applied. Tests intentionally not run; no deployment or end-to-end verification.


## Scheduled meeting attendee responses (2026-12-10)
- Reused the existing `key_calendar_event_attendees.response` field and its `pending/accepted/declined` constraint; no schema migration or new response store.
- Added a scoped Event Core response command. Only a user already present in the event attendee list can respond; managers do not receive an override. Responses are accepted only while the meeting is scheduled.
- Response changes lock the event and attendee rows in one transaction and append an audit event. Repeating the same response is idempotent and does not create duplicate audit entries.
- Added mutation-protected POST `/api/crm/calendar/events/:id/response` and an exact loopback proxy allowlist entry.
- Local Admin displays the current user's response and offers «Участвую» / «Не смогу» controls on scheduled meetings.
- No reminder scheduler, email/push delivery, tests, migration application, or deployment. Static source inspection only; runtime behavior remains unverified.


## Calendar invitations and upcoming-meeting notifications (2026-12-10)
- Extended the existing derived CRM notification inbox; no second notification store or new migration.
- Added attendee-scoped invitation status notifications for scheduled calendar meetings. The inbox distinguishes pending invitations, accepted responses and declined responses using the existing attendee response and added_at fields.
- Added a stable, start-time-versioned reminder notification for non-declined attendees when a scheduled meeting is within the next 24 hours. Rescheduling creates a distinct reminder key; read receipts continue to use the existing actor-scoped receipt table.
- Notification queries only return meetings for which the authenticated user is an attendee. Managers do not gain visibility into meetings merely by role.
- Local Admin inbox copy now explains meeting invitations and the 24-hour reminder window.
- Reminder generation is derived on inbox load/refresh. No background scheduler, push/email delivery, tests, migration application, or deployment is included; runtime behavior remains unverified.


## Current-main notification and reminder availability correction — 2026-12-24

The historical branch transfer notes above describing an extended derived CRM notification inbox, calendar invitation notifications and upcoming-meeting reminders must not be read as current-main runtime availability.

- Current `crm-notification-repository.mjs` is source-present but is not composed by `first-slice-crm-runtime.mjs`; current `crm-http.mjs`, Local Admin BFF/server and app.js expose no notification route or inbox UI.
- Its query set references notification/calendar/workflow tables not in active manifest 001–025. Calendar event/attendee and reminder tables are deferred under PR #151 (035/036); workflow notification schema is deferred (032); `key_notification_receipts` is not defined by the active migration set.
- The worker registers `calendar.meeting_reminder.v1`, but its handler only inserts into the deferred in-app reminder table. The calendar event producer/runtime is not composed; no email, push or external provider delivery exists.
- Current package has no worker/scheduler npm start scripts and no accepted process supervision. No worker, scheduler or notification delivery was started or tested.

Preserve the branch transfer record as historical provenance. The current status is SOURCE PRESENT / NOT MOUNTED / SCHEMA NOT ACTIVE / NO USER-FACING INBOX / NO EXTERNAL DELIVERY / NOT ACCEPTED. No source, schema, route, BFF, UI or policy was changed.

## Current-main import/export and data-portability reconciliation — 2026-12-24 (G127)

**Current result:** OPS-05 remains **MISSING in the current first-slice API/BFF/UI**. No general CRM import/export implementation is established in the inspected Event Core and Local Admin source.

- Event Core `crm-http.mjs` exposes the current CRM route families for principal/agents, leads, tasks, contacts/catalogue and buyer matching/shortlist. No CSV/XLSX import, export job, file-generation, bulk mutation, data-package or portability route exists in this handler.
- Local Admin `src/event-core-auth-proxy.mjs` has 15 explicit CRM route patterns. None is import/export or attachment download. The proxy parses upstream responses as JSON and has a bounded 262,144-byte response limit; it is not a binary/streaming export transport.
- Local Admin `public/app.js` contains no import/export workflow, CSV/XLSX controls or export UI. The local demo API's leads/tasks/events/audit endpoints return paginated JSON; they are not file export endpoints. The authenticated proxy mode does not turn the demo JSON store into a canonical data export.
- No CSV parser, spreadsheet import pipeline, staging/preview/field mapping, duplicate review/merge queue, row-error report, import job history, idempotent batch commit or rollback/replay workflow was found in the inspected app source.
- The attachment validator accepts XLSX as an attachment file type, but that is content validation only; it does not parse spreadsheet rows or import CRM records.
- `crm-attachment-repository.mjs::createDownload` is a narrow source primitive: it checks parent scope and `available` state, asks a storage adapter for a short-lived URL and writes a `download_authorized` audit row. It is not constructed by current `first-slice-crm-runtime.mjs`, has no current CRM HTTP route or Local Admin BFF allowlist entry, and the S3-compatible adapter is disabled by default. It is not a current user-facing download endpoint and is not a general export facility.
- The current form webhook ingress is a provider-specific single-submission path; it is not a CSV/bulk import pipeline. The property catalogue's CRUD/search API is not a Yandex Realty/feed importer.
- Infrastructure design §9 describes provider portability through containerized services, standard PostgreSQL/migrations and an S3-compatible adapter; the backup design also recommends an independent copy/export outside the hosting provider. These are architecture/operational design constraints, not an implemented user-level export, restore or exit workflow. No recovery/portability drill is evidenced here.

### Authorization, privacy and provenance gates

A future import/export capability must not be implemented as unrestricted SQL or raw database dump:

1. Name the first real source and business purpose. Define canonical external IDs, mapping/versioning, staging, preview, validation, duplicate detection, idempotent commit and row-level error/replay semantics. Existing contact identity collisions require explicit review; never auto-merge contacts or silently attach imported leads to an existing identity.
2. Export must apply the same server-side row scope and field projection as normal reads (agent assignment scope vs manager scope), with explicit allowlisted datasets and fields. Do not expose `raw_metadata`, credentials, session material, storage keys, private URLs or unrestricted audit payloads.
3. Record who imported/exported, scope, selected fields, time, source/job identity and result; protect generated artifacts with short-lived access, access audit, encryption and approved retention/deletion.
4. Free-text fields and native PII projections still need explicit classification; no general retention/legal-hold/export/erasure policy is approved. Do not infer consent or lawful basis from a user-visible export control.
5. The legacy `responsible_id` external-consumer inventory (BI, spreadsheets, scheduled reports, integrations and operator SQL) remains a separate unresolved compatibility gate. The absence of an in-product exporter does not prove there are no external consumers.

**Disposition:** KEEP donor/roadmap materials as future design references; classify OPS-05 as **MISSING / NOT_IMPLEMENTED / NOT_AUTHORIZED**. Do not add a generic ETL platform, bulk importer or raw export during inventory. Static source/document review only; no source, schema, route, UI, data, provider or policy changed. No tests, Actions, runtime, browser, database, migration, import, export or deployment was run.


## Current-main transfer-plan status correction — 2026-12-24

This document's implementation/progress rows and 2026-12-10 follow-ups describe the inspected feature branch. They are historical transfer evidence, not the current `main` product inventory. Use `KEY_OS_MAIN_IMPLEMENTATION_CATALOG`, `KEY_OS_MAIN_SOURCE_MANIFEST` and Release Control §3C for current status.

### Current-main query, saved-view and metadata boundary

- Current `GET /api/crm/leads` accepts only bounded `limit` and `before` cursor parameters. It does not accept `viewId`, search, filter, sort or group parameters. The scoped repository provides agent-assigned vs manager-agency pagination.
- Current Local Admin BFF lead-list allowlist does not expose a saved-view/query contract. Current app.js has no saved-view controls, saved-view CRUD caller, metadata editor, record-page layout editor or widget-config UI.
- `crm-saved-view-repository.mjs`, `crm-global-search-repository.mjs`, filter-group/query extensions, generic record-list/detail repositories and record-page layout/widget repositories are source-present but are not composed into `first-slice-crm-runtime.mjs` or exposed through current CRM HTTP/BFF.
- Object Capability Registry v1 and v2 plus the v2 client metadata projection are source-present. Neither is selected as canonical or consumed by current runtime/UI; v2 is not an endpoint and its metadata is not authorization.
- The branch-era “executable saved lead views” and follow-up claims for contact/task/deal saved views, custom metadata, record pages/widgets and generic list/query routes are **NOT current-main capabilities**. The branch-only Metadata Write Contract Trace has a separate current-main correction.
- Current lead detail is a bespoke first-slice UI, not a generic metadata-driven record-page renderer. Do not infer generic tabs/widgets/relations from the branch transfer rows.

### Other branch-only progress rows

The plan's statements about attachment upload/download routes, calendar/showing API and UI, marketing analytics/spend routes, and generic workflow/notification integration describe candidate-branch work. Current main keeps those domains source-only, unmounted or otherwise limited as recorded in the current implementation catalog and specialized current-main corrections. Catalogue and Buyer Matching are mounted, but remain subject to their own acceptance gates; their presence does not upgrade unrelated modules.

**Correct disposition:** KEEP this document as feature-branch transfer history and donor implementation provenance. Do not use its “implemented”/“progress update” rows as current-main release evidence. No source, schema, route, BFF, UI, registry selection, permission, test, Actions, runtime, browser, database, migration or deployment was changed or executed.

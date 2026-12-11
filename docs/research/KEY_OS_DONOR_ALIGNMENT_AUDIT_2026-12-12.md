# KEY OS — donor alignment audit: Twenty + Topnlab

Date: 2026-12-12  
Scope: read-only comparison of current KEY OS branch/PR #151 with public Twenty source/docs and publicly available third-party Topnlab integration evidence. No tests, Actions, runtime or production systems used.

## Executive finding

Existing owner-approved documents establish an important boundary: Twenty is a donor of proven product/UX/engineering patterns, **not** a runtime dependency or source-code base. The feature-transfer plan explicitly prohibits embedding Twenty, adding Twenty package dependencies, or copying AGPL source into the closed KEY OS codebase; approved behavior is independently adapted. Topnlab is the domain-process donor, based on evidence available from public integrations and API extracts.

Therefore, the custom Node.js Event Core is not by itself a violation of the agreed strategy. The real risk is different: PR #151 may implement too much generic infrastructure before a concrete agency workflow or external provider requires it. This audit checks scope and reuse, not whether we should mechanically port Twenty's code.

## Evidence boundary

- Twenty evidence comes from the official `twentyhq/twenty` repository and official documentation/release notes.
- Topnlab evidence comes from public API-documentation extracts and third-party integrations in `nick4man/victory` and `Vindma2903/topnlab-bot`. These are not Topnlab's proprietary application source, internal schema or complete feature catalogue.
- Absence from the reviewed Topnlab API extracts is not proof that a feature is absent from the private product.

## Donor comparison

| Capability | Twenty donor | Topnlab evidence | KEY OS state | Decision |
|---|---|---|---|---|
| CRM objects, fields, relations, views | Mature metadata-driven objects, custom fields, relations, saved views and pipelines | API exposes realty/order/service record families, custom fields and parent/child relations | Existing metadata tables, CRM aggregates and catalogue | Continue adapting donor patterns; do not build another generic object system |
| Calendar and activities | Calendar sync, record-linked meetings, timeline activities and calendar views | Reviewed public API extracts expose calls, notes and logs; no dedicated viewing/appointment API found | Existing calendar event, interaction and task primitives; PR adds showing purpose/outcome and event-linked interaction | Keep calendar as canonical appointment. A small showing-specific extension may be justified, but avoid a parallel subsystem |
| Workflow orchestration | Native visual workflows with record/schedule/manual/webhook triggers, conditions/branches, HTTP/webhook actions, server-side logic functions, step logs, stop and retry-from-failed-step capabilities | Stages and stage transfer are exposed; API extracts do not establish a general workflow engine | PR #151 adds migrations 045–053 and a custom execution/effect/wake/receipt/fencing framework | **Highest-priority donor-alignment concern. Freeze new general-purpose runtime work. Evaluate using/adapting Twenty's workflow runtime; retain only proven KEY-specific external-effect safety boundaries.** |
| External integrations | Twenty logic functions/apps can expose server-side code as workflow actions; workflows can call external endpoints | Third-party Topnlab integration demonstrates API sync, webhooks, dedupe, throttling, imports and call records | Custom provider registry/effect ledger/reconciliation contracts, but no concrete live adapters | Prefer Twenty workflow orchestration + narrow KEY OS provider adapters. Do not duplicate the whole orchestrator |
| Real-estate lifecycle | Generic CRM primitives, not an agency-specific domain model | Topnlab API distinguishes realty, buyer/tenant order, service request, stages, logs, notes, calls | KEY OS has leads, property catalogue, buyer matching, bookings/deals, tasks and interactions | Topnlab is domain donor; map each source record to existing KEY OS aggregate before adding entities |

## Specific findings

### 1. Showing implementation in PR #151

The showing slice changes:
- `sql/054_crm_showing_integrity.sql`
- `src/crm-calendar-event-repository.mjs`
- `src/crm-repository.mjs`
- `src/crm-http.mjs`
- `src/authz.mjs`

It extends the existing calendar and interaction/task primitives. It does not create a `key_showings` aggregate. This is a bounded KEY-specific domain extension, not a port of a donor implementation.

Twenty provides generic calendar/timeline primitives, not the complete property-viewing process. The reviewed Topnlab API documentation does not expose a specific viewing appointment contract. Therefore no ready-made donor implementation was identified for the business-specific attendance/result/feedback semantics.

**Disposition:** do not expand this slice into a separate showing subsystem. Do not automatically revert the additive code. Before adding UI, analytics or inventory links, compare the exact Twenty calendar/timeline extension points and validate the agency's minimum operational requirements.

### 2. Workflow runtime in PR #151

PR #151 includes migrations 045–053 and custom code for execution steps, action effects, provider registry pinning, reconciliation evidence, key-management contracts, executor contracts, wake receipts and claim fencing.

Twenty already ships a general workflow product: triggers, branching/conditions, HTTP/webhook actions, server-side logic functions, step-level logs, stop controls and retry from a failed step. Its Apps/Logic Functions extension point lets custom server-side operations become workflow actions.

The current KEY OS implementation is therefore at risk of recreating a substantial part of a donor subsystem. The durable effect ledger and signed reconciliation evidence may still solve a narrower problem—safe handling of ambiguous, non-idempotent external side effects—but they should not automatically justify owning a second general workflow engine.

**Disposition:** freeze new generic workflow-runtime features. Next technical task should be a code-level feasibility map of:
1. the smallest Twenty workflow runtime/app surface that can orchestrate KEY OS business operations;
2. how KEY OS domain commands can be exposed as Twenty logic functions/actions;
3. whether the effect ledger can remain a narrow adapter-side safety component;
4. which migrations 045–053 become unnecessary, reusable, or still justified.

Do not delete migrations or code until the adoption path and data compatibility are known.

## Development method from this audit onward

For each feature:
1. locate the corresponding donor capability and source implementation;
2. locate the existing KEY OS implementation;
3. compare behavior and identify the smallest useful subset;
4. independently adapt the donor pattern within the approved KEY OS architecture and licensing boundary;
5. write custom code only for a demonstrated domain gap;
6. defer advanced infrastructure until a concrete agency workflow/provider needs it;
7. update this roadmap with the concrete implementation result, not another speculative subsystem proposal.

## Verification

- Static source and public documentation review only.
- No tests, GitHub Actions, database migration, runtime, deployment or production access.
- No code changes are made by this audit record itself.

## First concrete agency automation selected

The first scope-control example is the existing first-response SLA alert: assigned lead + no recorded outbound interaction after the manager-configured threshold → unread in-app alert for the responsible agent and managers.

The branch already implements this with the existing SLA policy, canonical lead/interaction data, notification read model and read receipts. It is query-driven, not a durable scheduled push or an automatic task/client action. No generic workflow runtime is needed for this fixed rule.

Detailed evidence, donor comparison and future acceptance checklist: `docs/research/KEY_OS_FIRST_RESPONSE_SLA_AUTOMATION_MINIMUM_SLICE_2026-12-12.md`.

This confirms the intended method: inspect the actual agency process first, then reuse the smallest existing KEY OS primitives and compare the more general Twenty mechanism only as a future extensibility reference.

## Second concrete agency process — post-showing follow-up

The existing showing command already links one post-showing interaction to the calendar event and atomically creates the next task. The operational gap was that incomplete showing steps were not surfaced in the notification read model.

The minimum extension adds three query-driven reminders (past scheduled → complete event; completed without attendance → record attendance; held without linked interaction → record reaction and next task). It reuses calendar, interaction, task and notification receipt primitives; no new entity, queue, scheduler or workflow node.

Implementation and limitations: `docs/research/KEY_OS_POST_SHOWING_FOLLOW_UP_MINIMUM_SLICE_2026-12-12.md`. This is a fixed agency rule, not a reason to expand the generic workflow runtime.


## Third donor check — property availability and viewing appointments (2026-12-11)

A focused read-only check was made against the accessible Topnlab integration evidence and the nick4man/victory application repository at commit 12c3c0f41c24bcf49fe1a04ad94c0f983ed4760e.

**Evidence boundary:** this is not Topnlab's proprietary application source. The Victory repository contains a Topnlab API client/integration and its own real-estate website/application. It is useful domain evidence, but must not be described as the implementation inside Topnlab CRM.

Findings:
- The reviewed Topnlab API client exposes property/order/service entity fetches, stage lookup, notes, change logs and webhook-driven entity refresh. The inspected webhook handler handles realty and order; no dedicated Topnlab showing/appointment API contract was found in the reviewed files.
- Victory has a ViewingSchedule model linked to Property, with pending/confirmed/completed/cancelled/no_show lifecycle, scheduled start/end, duration, and notification hooks.
- Its schedule model validates that the date is not in the past, that end follows start, and that active pending/confirmed viewing slots do not overlap for the same property. Slot validation runs on creation, rescheduling, activation and property/time-boundary changes.
- That model does not establish a transactional property inventory-availability rule (available vs reserved/sold) in the inspected implementation. It therefore supplies a useful appointment/slot-overlap pattern, not a ready-made answer to KEY OS's inventory race.
- Victory's Topnlab importer separates external CRM deal_state (lead/active/ad/prepayment/deferred/deal/archive/denied) from its own website publication status (draft/pending/active/sold/rented/archived/rejected/pending_consent). It derives publication through publish_if_ready!; do not collapse external sales stage and publication status into one KEY OS status field.

**Disposition for KEY OS:** reuse the existing canonical calendar/event aggregate; compare the Victory schedule's slot validation, status lifecycle and notifications before adding more showing-specific logic. The new Event Core transactional availability guard is a KEY OS-specific protection not found in the reviewed donor code. However, the active|completed project-status gate currently reused from canonical booking is not established by Topnlab/Victory viewing semantics and needs a separate owner/domain check before it is treated as final. Keep this guard provisional until the exact property/project status contract is verified. Do not create a second viewing subsystem or copy Victory/Topnlab source wholesale.

Static source review only; no donor application runtime or tests executed.

### Follow-up implementation after the Victory viewing-schedule comparison

The code-level comparison confirmed that the existing KEY OS calendar repository had no equivalent same-property time-overlap query in its showing create/update path. The Victory rule was adapted into the existing canonical Event Core aggregate rather than creating a separate scheduler:
- scheduled showing intervals are compared per linked property using half-open overlap semantics;
- the current event is excluded during its own reschedule/relink;
- the check runs after stable inventory/project row locks and inside the same transaction as the event/property write;
- completed and cancelled events do not reserve a viewing slot; adjacent time windows are allowed.

The earlier project-status gate (active|completed) was removed because it was borrowed from booking semantics and not demonstrated by the viewing donor. Property inventory availability remains guarded. Project eligibility for viewing is still an owner/domain decision.

One additional contract mismatch remains: the showing domain contract allows a project-only appointment, but migration 057 currently links calendar events to property IDs only. The new overlap guard therefore covers property-linked showings; project-only slot conflicts are not yet representable. Resolve this cardinality gap before claiming complete parity.

**Verification state:** repository and fixture changes are authored and fetched back from the active branch. Tests are **NOT_RUN**; CI was not launched; PostgreSQL concurrency and browser acceptance remain **NOT_RUN**. Static implementation is not proof of race correctness.
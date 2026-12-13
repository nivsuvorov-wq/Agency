# KEY OS — Twenty + Topnlab donor adoption blueprint

**Date:** 2026-12-11  
**Status:** IMPLEMENTATION DIRECTION / FEATURE ADOPTION PLAN — not a platform migration  
**Target:** one proprietary real-estate agency  
**Evidence basis:** KEY OS current architecture and capability audits; Twenty snapshot `Agency-twenty`, branch `c--fix-relation-table-widget-filtering`, inspected HEAD `1ca276b12198f7c5c00dfce471c5391eb543cf88`; Topnlab 2025 public user manual, public product materials and public integration references.  
**Important limitation:** Topnlab proprietary source/runtime was not available. This document maps documented features and product patterns; it does not claim a source-code audit or exact internal implementation knowledge.

## 1. Architecture direction

KEY OS should stop rebuilding generic CRM infrastructure from first principles where a mature donor already demonstrates the mechanism.

Adopt a deliberate two-donor strategy:

- **Twenty is the primary technical/CRM-platform donor.** Study and adapt its proven architecture for records, metadata, relations, views, record pages, widgets, access-control layers, workflow design, API surfaces, extension points and operational patterns.
- **Topnlab is the primary real-estate business/domain donor.** Study and adapt its documented agency workflows: buyer/seller/tenant records, property catalogue, matching, task/calendar delegation, business-process stages, listing moderation, analytics/reporting, imports and agency operating structure.
- **KEY OS remains the product, canonical data owner and domain authority.** Its approved agency-specific invariants, PostgreSQL transaction boundaries, access scopes, financial rules and deal/property lifecycle remain authoritative unless a deliberate ADR changes them.

This is **not** a decision to run two writable CRM systems, embed Topnlab, or wholesale-fork Twenty. There must be one canonical database and one write path per business aggregate.

## 2. Donor evidence and confidence

### 2.1 Twenty

The inspected Twenty snapshot has architecture research documents covering:
- metadata-driven object/field definitions and workspace schema migration;
- record/field/relation mechanics and physical FK behavior;
- standard records, tasks, notes, attachments and lifecycle;
- roles, object/field/row permission architecture and record UI;
- workflow triggers/actions/queues and integrations;
- extension points, Page Layouts, widgets and Front Components;
- REST/OpenAPI, API keys, webhooks, OAuth and external integrations;
- functional fit for a real-estate agency.

These are source-based architecture investigations of a pinned repository snapshot, not proof that every module is enabled, licensed, secure or production-ready for KEY OS. The previous comparative audit records material caveats:
- Twenty row-level security path is Enterprise-marked in the inspected snapshot; do not make KEY OS security depend on it until exact entitlement/legal terms are confirmed.
- Timeline is not automatically an immutable audit ledger.
- Workflow execution identity, permission context, retry/idempotency and recovery need explicit acceptance.
- relation UI/filters and many-to-many semantics have limitations; associations with their own attributes should be modeled as explicit domain aggregates.
- AGPL and separately marked Enterprise code require a file-level license review before code reuse or production distribution.

### 2.2 Topnlab

The public 2025 manual and product material document:
- client categories including buyers, sellers, tenants and landlords;
- client-card workflows and business-process stages;
- property catalogue and new-build interactive catalogues;
- calendar with individual/group tasks, delegation and filters by employee/team/office/company/task type;
- listing advertising moderation;
- object import through Yandex Real Estate feed format and import history/logs;
- report builder with metrics, sections, charts and tabular reports;
- dashboards and comparison/dynamics/pie/counter metrics;
- company structure, offices/departments, directions, job positions, user-specific permissions;
- API surfaces for core data exchange, telephony and report creation;
- telephony/call records, call-created client cards, internal chat and notifications in public product/mobile descriptions.

Evidence references:
- [Topnlab 2025 user manual](https://login.topnlab.ru/assets/documents/manual.pdf)
- [Topnlab official product overview](https://login.topnlab.ru/)
- [Topnlab app feature description](https://apps.apple.com/ru/app/topnlab/id1575363766)
- [Topnlab product profile](https://proptech.digitaldeveloper.ru/solutions/topnlab-plyus)

The public manual establishes visible user-facing functionality and configuration surfaces. It does not disclose the proprietary database schema, internal service boundaries, workflow engine implementation, permission enforcement code or transaction semantics. We must not invent those internals.

## 3. Feature adoption matrix

Status labels:
- **Adopt pattern:** use donor design as reference, then implement through KEY OS contracts.
- **Reuse selectively:** reuse a separable implementation only after license/security/dependency review.
- **Keep domain-native:** retain KEY OS repository/command because it owns business invariants.
- **Defer:** documented feature exists, but it is outside the one-agency launch scope or depends on a later gate.

| Capability | Donor | KEY OS target | Adoption decision |
|---|---|---|---|
| Object/field metadata and record lifecycle | Twenty | Existing typed domain repositories + safe capability metadata | Adopt metadata principles; do not convert all aggregates to EAV |
| Relation model and relation UI | Twenty | Leads/contacts/tasks/deals/catalogue links | Adopt UI/query patterns; preserve explicit relation aggregates where relationship has state/history |
| Table/Kanban/calendar views | Twenty + Topnlab | Leads/tasks/property inventory and manager work queues | Adopt common view mechanics; keep domain-specific state and validators |
| Saved views, filters, sorts, grouping, columns | Twenty | Existing legacy-compatible saved-view DTO and capability registry | Adopt after canonical DTO compatibility; no breaking storage rewrite |
| Record page / tabs / widgets | Twenty | Lead, contact, task, interaction, deal, property pages | Adopt Page Layout composition; keep server-owned widget allowlists and record scope |
| Roles, field/object/record permissions | Twenty + Topnlab | Agent/manager and approved internal roles | Adopt layered policy concepts; implement security in KEY OS repositories; do not depend on Enterprise-only RLS |
| Buyer/seller/tenant lifecycle | Topnlab | Lead lifecycle and client profiles | Adopt process patterns; define one-agency status graph and commands in KEY OS |
| Buyer requirement and property matching | Topnlab + KEY OS | Buyer requirement, shortlist, match decisions | Keep KEY OS domain model and matching rules; borrow Topnlab workflow concepts |
| Property/new-build catalogue | Topnlab | Developers/projects/properties | Keep canonical KEY OS catalogue; adopt catalogue UX, plans/floor layouts and data-ingestion patterns |
| Booking/deal milestones | KEY OS + Topnlab process cues | Property reservation and deal lifecycle | Keep KEY OS transactional commands; legal execution remains with developer's legal team |
| Task delegation/calendar | Twenty + Topnlab | Tasks, showings, reminders and handoff | Adopt delegated calendar/task UX; preserve KEY OS assignment transaction and audit |
| Listing moderation/publication | Topnlab | Future channel publication state | Defer; distinguish property availability from channel publication state |
| Report builder / dashboards | Topnlab + Twenty | Sales, agent activity, funnel, marketing and finance analytics | Adopt metric/section/chart patterns; use governed read models and metric definitions |
| Workflow triggers/actions/branches/logs/retry | Twenty; Topnlab documents configurable business processes | KEY OS workflow automation | Study Twenty deeply first; freeze generic runtime expansion until parity/agency need is proven |
| Import/feed pipeline | Topnlab | Developer/property catalogue ingestion | Adopt import job, mapping, validation, error log and replay concepts; no live feed until source and ownership chosen |
| Telephony/call centre | Topnlab + Twenty integration surfaces | Inbound call → identity match → lead/interaction/task | Defer provider-specific work; preserve consent, dedupe, actor attribution and review |
| Internal chat/notifications | Topnlab + Twenty | Notifications and deal collaboration | Reuse existing notification infrastructure where possible; chat only if one-agency workflow requires it |
| Attachments/document handling | Twenty + Topnlab | Existing private attachment pipeline | Keep current private storage/scanner path; no second file store or legal approval subsystem |
| API / extension points | Twenty + Topnlab | Authenticated Event Core API and future connectors | Adopt API contract/versioning/webhook patterns; integrations remain explicit adapters |
| MLS / inter-agency exchange | Topnlab | Not in current one-agency scope | Defer entirely; no marketplace or multi-tenant data exchange |
| Supplementary departments (mortgage/legal/insurance) | Topnlab | External handoff and deal collaboration | Keep minimal operational handoff; developer legal team handles legal process |

## 4. What to bring into KEY OS first

### P0 — Make the agency's core workspace complete

1. **One coherent CRM workspace:** navigation, object lists, saved views, record pages, tabs, widgets and relations, based on Twenty's record UI.
2. **Lead and contact work:** lifecycle, assignment, deduplication review, timeline and explicit next-action workflow.
3. **Task/calendar work:** delegated tasks, showing events, reminders and assignment handoff, using Topnlab's operating patterns and KEY OS transactional rules.
4. **Real-estate catalogue:** developer → project → property, inventory availability, plans/media metadata and search.
5. **Buyer requirement and matching:** reusable requirement profile, shortlist, match rationale, buyer response and showing feedback.
6. **Deal conversion:** reservation/booking, signed-contract won milestone, handoff to developer legal team and post-signature registration tracking.
7. **Manager visibility:** team queues, agent workload, overdue tasks, funnel and sales outcome views.

### P1 — Improve agency management

1. Metric definitions and report builder for sales/activity/funnel cohorts.
2. Manager dashboards with company/team/agent dimensions and permission-safe drilldown.
3. Controlled property import pipeline with mapping, validation, duplicate detection, import logs and rollback/replay.
4. Notification preferences and event-driven reminders.
5. Workflow automation after the Twenty trigger/step/branch/log/retry semantics review and concrete agency use cases.
6. Telephony integration only after provider selection, inbound identity and recording/consent policies.

### P2 — Later or explicitly excluded

- Public listing publication and moderation across external channels.
- MLS and inter-agency exchange.
- Multi-agency/tenant features, SaaS billing and marketplace.
- Full legal document approval, signing and registration workflow.
- Broad chat platform or supplementary department ERP.

## 5. Donor adoption rules

1. **Copy the idea before copying code.** First map source mechanism, dependency graph, license, data model, security boundary and tests.
2. **Prefer architecture patterns over large code imports.** Port isolated modules only where license and dependency review is clean and the module fits the existing KEY OS stack.
3. **No dual source of truth.** Every aggregate has one canonical repository/write path. No sync between two writable CRM backends.
4. **No generic CRUD bypass.** Leads, assignments, property availability, bookings, deals and finance retain explicit domain commands.
5. **No generic EAV conversion.** Metadata is for safe descriptors/configuration; core business aggregates remain typed.
6. **Security is not a UI feature.** Role/action policy, record scope, field policy and command invariants remain server-enforced.
7. **No Enterprise assumption.** Any Twenty Enterprise-marked code is unavailable to the plan until entitlement and license review are complete.
8. **No proprietary-source assumptions for Topnlab.** Implement from observed user workflows and independently designed contracts; do not reproduce protected code/assets.
9. **One-agency scope wins.** Do not build MLS, cross-agency sharing, billing or tenant administration because a donor has them.
10. **Measure completeness by end-to-end agency scenarios, not feature count.** A visible screen is not complete unless UI → BFF → Event Core → repository → database/audit and negative access cases line up.

## 6. Work sequence

### Phase A — Donor source inventory (now)
- Pin Twenty snapshot and inspect exact modules for record UI, views, permissions, workflow, integrations, files and extension APIs.
- Expand Topnlab manual review into domain workflow maps: client cards, buyer requirements, property inventory, matching, showing, deal handoff, report builder, import and organization structure.
- For every candidate capability record: donor evidence, current KEY OS equivalent, gap, security/data implications, license, adoption decision and acceptance scenario.
- Separate documented feature from inferred implementation.

### Phase B — KEY OS target architecture reconciliation
- Update current implementation baseline and object capability registry from verified inventory.
- Identify which current KEY OS modules should be preserved, replaced, adapted or retired.
- Resolve route/security/record-scope gaps before connecting more UI.
- Keep the Twenty-inspired UX and Topnlab-inspired operating process on the same canonical KEY OS domain model.

### Phase C — Foundation transfer
- Complete record workspace/view/page layout integration.
- Complete role/record/field policy and assignment/lifecycle command routes.
- Complete property catalogue + buyer requirement/matching + showing/deal path.
- Reconcile event/audit, task/calendar and notification patterns.

### Phase D — Management and automation
- Implement report/metric definitions and manager dashboards.
- Compare Twenty workflow semantics with KEY OS contracts before adding new workflow runtime features.
- Add import/telephony/channel adapters only after data ownership and provider gates are approved.

### Phase E — Acceptance
- Test real end-to-end scenarios: inbound lead → assignment → requirement → matching → showing → feedback → booking → signed contract → legal handoff.
- Test role separation, direct-ID access, search, counts, exports, widgets, background jobs, idempotency, audit and rollback.
- Only then call the agency workspace operationally ready.

## 7. Immediate next deliverable

Create a **donor-to-KEY OS feature register** with one row per capability and these columns:
- donor (Twenty / Topnlab / both);
- source evidence and exact pinned ref/page/path;
- current KEY OS implementation and exact module;
- current maturity (implemented, partial, proposal, missing, blocked);
- target contract and canonical aggregate;
- security/permission and data-retention impact;
- reuse mode (pattern, adapter, isolated code reuse, defer);
- dependencies and owner decisions;
- acceptance scenario and priority.

This register becomes the controlling implementation backlog. Do not start another broad feature implementation until the first P0 donor rows are reconciled against the current source baseline.

## 8. Execution constraints

- This document changes architecture direction and prioritization only; it does not change runtime code or schema.
- No migration, tests, PostgreSQL, browser, deployment or GitHub Actions were run.
- GitHub Actions remain prohibited until January 2027 quota restoration and separate user authorization.
- No PR opened.


## 9. Expanded Topnlab API and integration evidence (2026-12-11)

The donor evidence has now been expanded beyond the public product manual. The third-party Victory repository contains a Topnlab API documentation set converted from four PDF manuals (README records approximately 98% coverage, dated 2026-05-09), plus an operational integration layer. This still does not expose Topnlab's proprietary internals.

### 9.1 API capabilities confirmed by the manuals

- Entity ID discovery and bulk entity fetch for `realty`, `order` and `service`.
- Incremental discovery by creation/update dates and filters including action, realty type, stage, deal state and advertising flags.
- Optional appended business data for stages, deals and statuses.
- Configurable/custom fields with field metadata, available options and selected values.
- Staff/user lists and organization structure.
- Public notes and report create/update/delete endpoints.
- Webhooks for created/updated entity IDs and types.
- Call-centre API for creating inquiries, property cards and call records; transferring responsibility; linking calls to inquiry/property; and using short property IDs.
- External listing credentials and property lookup by listing-board identifiers.

### 9.2 Integration patterns confirmed in the Victory implementation

- Webhook receiver validates a shared secret, deduplicates events, enqueues bounded jobs and tracks last-seen health.
- Webhook payload is treated as an identifier/signal; the worker fetches authoritative entity data from the provider.
- Property and order importers use explicit mappers and upsert by external identity.
- Full synchronization is rate-limited and chunked; partial fetch errors prevent destructive archive sweeps.
- The implementation maintains sync-run records and reports observed IDs, upserts, archive counts and errors.
- Staff ownership is resolved through normalized email mapping with an explicit fallback.
- Property normalization handles provider enum IDs, mixed payload shapes, units, room-count edge cases, metro station structures, image eligibility and channel flags.
- A separate CRM intake job converts synced buyer orders into the agency's own lead intake path; provider sync and internal lead creation are not the same operation.

### 9.3 Domain semantics to preserve in KEY OS

1. **Inquiry and contact are separate.** A single person may have multiple distinct buyer/seller/tenant requests. Do not merge separate inquiries just because phone/email matches.
2. **Property inventory and advertising are separate.** Internal availability and external channel publication must be separate state dimensions.
3. **Provider stages and KEY OS lifecycle are not interchangeable.** Map provider state through an explicit versioned adapter; never persist opaque external stage IDs as canonical business status.
4. **Custom fields are provider metadata, not permission to create arbitrary KEY OS fields.** Each field needs a domain owner, type, validation, sensitivity classification and migration decision.
5. **Webhook delivery is at-least-once in practice.** Deduplication, idempotent upsert and replay must be explicit; a short Redis TTL alone is not a durable command receipt.
6. **A failed sync must not archive records.** Archive only after a complete successful sweep and an observed non-empty inventory; otherwise preserve current records and raise a sync warning.
7. **Units must be canonicalized by property type.** Land area and land price-per-area use different units from apartments/houses; store normalized values with explicit unit semantics.
8. **Missing provider values remain missing.** Do not invent area, room count, price or description to satisfy a downstream display requirement.
9. **Staff mapping is security-sensitive.** Unmapped provider staff must be quarantined or assigned only by an approved fallback policy; never silently grant a random agent ownership.
10. **Call capture requires identity review.** Normalize numbers and correlate call, contact, lead and property, but do not auto-merge records or silently promote unverified caller data.

### 9.4 What not to copy from the integration example

The Victory project contains implementation choices that are specific to its own product, geography and operations: Rails/ActiveJob/Redis, Telegram staff bot, website publishing, MLS feed generation, local district parsing, valuation, Yandex Real Estate, and a migration-away-from-Topnlab plan. These are not automatically KEY OS requirements.

We should reuse the domain insight and failure-prevention patterns, not transplant that stack or its assumptions.

## 10. Updated first implementation slice

The first P0 slice remains:

**Contact → Lead → assignment → interaction/call → next task → lead timeline → manager view.**

Before implementation, perform one focused static reconciliation of:
- the existing lead/contact/task/interaction repositories and commands;
- assignment route and preview gaps;
- role/action/record-scope/CSRF/BFF parity;
- manager UI action contracts;
- canonical lead version and idempotency receipts;
- the active-agent recipient policy decision.

The next vertical slice is:

**Buyer requirement → property selection item → showing → feedback → next action.**

Only after that should property import, telephony provider adapters, listing publication and reporting expansion be scheduled.

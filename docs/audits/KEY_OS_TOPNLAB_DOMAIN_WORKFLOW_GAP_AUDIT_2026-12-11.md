# KEY OS — Topnlab domain workflow and implementation gap audit

**Date:** 2026-12-11  
**Status:** STATIC SOURCE + PUBLIC PRODUCT EVIDENCE / not runtime acceptance  
**KEY OS branch:** `feature/key-os-phase2-won-milestone-ui`  
**Topnlab evidence boundary:** public 2025 user manual, official product overview and official mobile app descriptions. Proprietary source/runtime was not available and is not inferred.

## 1. Executive conclusion

Topnlab's most valuable ideas for KEY OS are not a generic CRM clone. They are the operating loops around a real-estate agency:
1. client/request type → business process → next task;
2. buyer requirement → property shortlist → presentation/showing → feedback;
3. manager calendar and delegated task control;
4. source/call attribution → lead intake → first response → conversion;
5. team performance → consistent metric definitions → dashboards and tabular reports;
6. property catalogue → availability/publication moderation → client presentation.

KEY OS already has meaningful foundations for most of the buyer path: contacts/leads, buyer requirements and shortlist, property catalogue, showing calendar events, deal lifecycle, sales/marketing analytics, KPI and notifications. The key issue is **vertical integration and operational completeness**, not a lack of domain modules.

The clearest donor-derived gaps:
- calendar/task UX and semantics are fragmented across two read paths;
- no confirmed provider-backed telephony/call log pipeline;
- property catalogue is basic and lacks a documented rich new-build presentation/import/moderation path;
- organization/position structure and per-position analytics configuration are not established;
- dashboards exist as fixed governed read models, not a configurable metric/report constructor;
- seller/landlord/rental/MLS/advertising features should not be copied into the initial single-agency new-build buyer scope.

## 2. Topnlab evidence and confidence

### 2.1 Official 2025 user manual

The public manual describes:
- calendar views day/week/month/year/list, active/successful/unsuccessful tasks, event creation, reminders, creators, attendees and task filters;
- monitoring of order status by self/company/department/user;
- telephony records for inbound/outbound calls and recordings delivered by the connected cloud PBX API;
- dashboards with metrics scoped to company/departments/employees and four chart types;
- tabular reports grouped into sections and tabs configured by position, with department/employee metric visibility controlled by permissions;
- company structure: offices/departments, matrix directions, positions/roles, individual access settings, user registration and employee blocking/termination.

Primary source: [Topnlab 2025 user manual (PDF)](https://login.topnlab.ru/assets/documents/manual.pdf). Relevant pages/sections: calendar pp. 11–14; monitoring and requests pp. 15–16; calls/SMS pp. 16–18; dashboards p. 19 onward; tabular reports and company management pp. 23 onward; settings pp. 28 onward.

### 2.2 Official app and product overview

The official mobile app description lists seller/buyer/tenant/landlord cards, property advertising, presentations, delegated and group tasks, business-process stage movement, moderation queue, call recordings and call-derived card creation, company/department task filters, cross-search, notifications and deal-room/team chat.

Official product overview lists analytics constructor, new-build catalogs with layouts/floor plans/facades, mobile app, call center, business-process constructor, supplementary departments, document flow and employee chat/newsfeed.

Sources:
- [Topnlab App Store description](https://apps.apple.com/ru/app/topnlab/id1575363766)
- [Topnlab official product overview](https://topnlab.ru/)

These descriptions establish marketed/product-visible capabilities, not their internal implementation or guarantees.

### 2.3 Confidence rules

- **High:** explicitly described in the official manual or official app/product page.
- **Medium:** product page describes a capability but not its detailed contract.
- **Not established:** public material does not specify the underlying schema, permissions, transaction model, retry guarantees or detailed business rules.

No claims are made about Topnlab's internal database, proprietary workflow engine or private API implementation.

## 3. Domain map and KEY OS source crosswalk

### 3.1 Client categories and process stages

**Topnlab evidence**
- Official mobile app exposes separate seller, buyer, tenant and landlord cards.
- It exposes movement of client cards through business-process stages.
- Dashboards have client-category tabs for all, sellers, buyers, landlords and tenants.

**KEY OS source**
- `lead-scope-repository.mjs`, `crm-http.mjs`, lead lifecycle and lead assignment command repositories.
- `buyer-matching-repository.mjs` stores a buyer requirement and shortlist linked to a lead.
- Contacts and leads are separate canonical records; one contact can have multiple independent leads.

**Gap / decision**
- For KEY OS first release, keep **buyer/new-build journey** as the primary process. Do not introduce seller/landlord/tenant objects merely for Topnlab parity.
- Ensure lead process stage is a typed, audited state machine with exit evidence, not a free-form card drag.
- Make the lifecycle, status, reason and next action visible in the lead workspace.
- Separate a lead's operational stage from deal/booking lifecycle. A booked deal must not silently overwrite the lead's history.
- Revisit other client categories only when the one-agency operating model expands.

**Priority:** P0 lifecycle completeness; P2 other client categories.

### 3.2 Buyer needs, matching and shortlist

**Topnlab evidence**
- App supports buyer cards, property catalogue/advertising and sending property presentations.
- Official product describes new-build catalogues with layouts, floor plans, facades and interactive catalogues.

**KEY OS source**
- `buyer-matching-repository.mjs`: buyer requirement fields include property type, city/districts, budget, rooms, area, payment methods, mortgage preference, desired move-in and notes.
- Requirement is linked to lead; shortlist items link requirement to property with status, position and note.
- Suggestion query filters available properties by city, district, price, rooms and area, returns a match score.
- `real-estate-catalog-repository.mjs`: typed developers/projects/properties, basic text/status/project filters; property includes layout URL and typed inventory status.
- Property availability is `available | reserved | sold | off_market`.

**Gap / decision**
- Matching exists, but its scoring is a simple count of satisfied criteria, not a weighted relevance engine. That is acceptable as a transparent first pass; do not market it as intelligent ranking.
- Preserve match rationale: which criteria matched, which were missing, which were relaxed. The current score alone is not enough to explain a recommendation.
- Add a buyer feedback loop on shortlist items: proposed → presented → interested/rejected, with reason and feedback timestamp; record the next action.
- Add verified-at/source metadata for price and availability; stale inventory must not be presented as confirmed.
- Rich new-build presentation (building/section/floor plan/facade/media) is a product gap. Keep it as typed property/project presentation metadata, not arbitrary EAV.
- Multiple requirements per contact and many shortlist items per requirement must remain supported; do not collapse everything into a contact-level preference blob.

**Priority:** P0 feedback + source/verification + match rationale; P1 rich property presentation.

### 3.3 Calendar, meetings, showings and delegated tasks

**Topnlab evidence**
- Calendar supports day/week/month/year/list views.
- It distinguishes personal tasks (user is executor) and delegated tasks (user is creator, another user is executor).
- It supports group events, personal/client tasks, delegation, filters by own/delegated/company/employee/department/office and task type.
- Active, successfully completed and unsuccessfully completed task filters are documented.
- Event creation includes start/end, all-day, reminder, creator and publication to newsfeed.

**KEY OS source**
- `crm-calendar-repository.mjs` builds a calendar feed from tasks, interactions and deals, with agent scope and manager assignee filtering.
- `crm-calendar-event-repository.mjs` separately stores meeting/showing events, attendees, responsible agent, linked properties, attendance result, optimistic version and reminder jobs (24h/1h).
- `task-scope-repository.mjs` and task assignment/handoff code enforce task access and versioned assignment.
- `crm-sales-analytics-repository.mjs` already contains showing summary and agent activity read models.
- Notifications include meeting invitations/reminders, showing completion/attendance/follow-up and no-show follow-up.

**Gap / decision**
- The system has the domain primitives, but the calendar is split between task/activity/deal feed and explicit calendar events. The UI must present one coherent agenda while preserving event/task identity and permissions.
- Task list/calendar access is based on assignee OR current lead owner; manager can filter by assignee. Topnlab's creator/delegated/company/department filters are broader. KEY OS should add only manager-useful filters (my tasks, assigned by me, team tasks, overdue, task type) and must preserve the approved per-task visibility/handoff rules.
- Explicit group task semantics are not yet proven by KEY OS source. Calendar events can have multiple attendees; that is not automatically equivalent to a group task with one responsible executor.
- Add clear outcomes: completed successfully, unsuccessful/no-show, cancelled, rescheduled. Do not map all outcomes to generic task status.
- Showings need feedback, linked shortlisted properties and next action. Ensure no-show requires recontact task; held showing requires documented feedback or explicit no-feedback reason.
- Reminders need preference/time-zone/work-calendar behavior and duplicate/recovery acceptance before production claims.
- The current event repository limits list windows to 42 days and 500 results; calendar UI must page or split ranges without silent omission.

**Priority:** P0 unify agenda + showing outcome/follow-up; P1 expanded manager filters and group-task semantics if needed.

### 3.4 Monitoring and order/service requests

**Topnlab evidence**
- Monitoring provides order status views by own, company, department and selected user.
- “All requests” contains agency services offered in response to customer requests, paid or included by default.

**KEY OS source**
- Deal lifecycle has explicit stages from booking confirmation through document preparation/request/receipt, handoff to developer, mortgage approval, contract preparation, signed contract, registration, completion/cancellation.
- Finance repositories and operations overview track commissions, expenses, obligations, cash movements and payouts.
- Architecture decision: developer legal team owns legal review, contract preparation/signing and registration. KEY OS records operational handoff, status, responsible party, dates and commercial outcomes.

**Gap / decision**
- The Topnlab-style monitoring idea maps well to a manager/deal-operations board: items awaiting document handoff, developer response, mortgage decision, contract signing or completion.
- KEY OS should not recreate a generic service-order/department ERP. Only include agency services that are actually offered and need tracking.
- Keep legal-document content and legal approval outside KEY OS. The CRM may track handoff/checklist status and attach only documents legitimately needed by the agency.
- The `contract_signed` event is the commercial won milestone; registration/completion remains later operational status.

**Priority:** P0 deal operations monitor and legal handoff status, without legal subsystem.

### 3.5 Telephony, call center and communication attribution

**Topnlab evidence**
- Manual describes inbound/outbound call records and recordings received through a connected cloud PBX API; multiple PBX providers are listed.
- Calls can be filtered by period, type, status, department/source, target/non-target, phone, client ID and call ID.
- Official app says call records include missed calls and can create client cards from calls.
- App describes notifications, chat and group chats among departments and transaction participants.

**KEY OS source**
- `key_interactions` is the activity/timeline domain.
- `voice-transcription.mjs` exists for voice transcription, but it is not proof of PBX event ingestion, call recording management or call-to-lead identity resolution.
- Marketing analytics supports source/campaign attribution and spend reconciliation.
- Notifications exist; a complete internal chat/deal-room system was not established in the inspected source.

**Gap / decision**
- No provider-backed PBX adapter/call-detail/recording pipeline is confirmed. Treat this as a genuine gap, not as “voice transcription already covers telephony”.
- When a provider is selected, implement: inbound webhook authentication → durable event inbox/dedupe → call record → safe phone matching → explicit lead/contact candidate review → interaction and follow-up task.
- Never auto-merge contacts or silently create a confirmed lead from a phone match. Unmatched/ambiguous calls go to a review queue.
- Recording access requires separate ACL, retention, consent/legal policy, signed download and audit. Do not copy raw recordings into general attachments without a policy.
- Chat/deal rooms are not required for the initial single-agency workflow. Notifications and task comments/interaction history may be enough; only add chat if cross-functional deal handoff demonstrates a concrete need.

**Priority:** P1 after provider and privacy decisions; chat P2/deferred.

### 3.6 Property catalogue, listing publication and moderation

**Topnlab evidence**
- Official app describes exporting property objects to advertising, advertising backlinks, moderation queue, approve/reject, removal from advertising, parser and MLS sections.
- Official product page describes interactive new-build catalogues with layouts, floor plans and facades.

**KEY OS source**
- `real-estate-catalog-repository.mjs` provides typed developer/project/property list/create/update with basic text/status/project filters and audit/property history.
- Property availability is separate from external publication state by architecture decision.
- No complete publication provider, import staging or moderation subsystem is established in the current audited source.

**Gap / decision**
- The basic catalogue is not yet a full new-build product catalogue.
- Next property work should be: typed rich presentation fields → facets (rooms, area, price, floor, building/section, finishing, project) → media/layout access → availability verification timestamp → manager curation.
- Add import staging only after a concrete source/feed is selected. Require mapping preview, validation errors, dedupe, dry-run, audit, import history and safe replay.
- Add advertising publication/moderation only if the agency itself manages listings across channels. Keep `availability_status` and `publication_status` separate.
- MLS, parser and inter-agency exchange are excluded under the one-agency architecture.

**Priority:** P0 property search facets and verified availability; P1 rich presentation/import staging; P2 publication moderation if approved.

### 3.7 Dashboards, metric constructor and tabular reports

**Topnlab evidence**
- Dashboard metrics can be scoped to company, department and employee.
- Documented chart types: comparison, dynamics, pie, counter.
- Metrics have configurable period, prior-year comparison and plan/actual.
- Tabular reports group metrics into sections; tabs can be configured by position and permissions restrict which departments/employees a user sees.

**KEY OS source**
- `crm-sales-analytics-repository.mjs` exposes leads, bookings, won/completed deals, response times, stage counts/durations/transitions, bottlenecks, agent activity and showing KPIs.
- `crm-marketing-analytics-repository.mjs` exposes sources, campaigns, spend and reconciliation.
- `agent-kpi-repository.mjs`, operations overview, finance read models and Local Admin dashboards exist.
- BFF and Event Core expose manager analytics/KPI routes.

**Gap / decision**
- KEY OS already has deeper domain-specific sales and marketing read models than a simple chart builder. Do not replace these with arbitrary configurable SQL metrics.
- Topnlab's valuable idea is a manager-configurable **presentation layer** over governed metrics: choose metrics, periods, comparison, sections, chart style and role-safe visibility.
- First standardize metric definitions (name, formula, grain, time basis, event inclusion/exclusion, scope, null behavior, drilldown).
- Add plan/actual only after baseline data and quota ownership are approved. Do not invent targets from a dashboard.
- Add a tabular report view over existing read models before building a generic report constructor.
- Drill-down must reapply record scope; hiding a widget is not authorization.

**Priority:** P0 metric dictionary + manager report tabs; P1 configurable presentation/plan-actual.

### 3.8 Organization, roles and management

**Topnlab evidence**
- Manual describes offices/departments, matrix “directions”, positions, role rights, notifications, individual overrides, employee registration, blocking and termination.
- Reports can be configured by position and scoped to departments/employees.

**KEY OS source**
- Current first-slice roles are primarily agent and manager.
- Employee login/session lifecycle exists; role/action policy is explicit and fail-closed.
- No complete office/department/direction hierarchy or per-position dashboard configuration is established.

**Gap / decision**
- For one agency, begin with a small organization model: employee, manager, active/inactive state, optional team/department, manager relationship.
- Do not copy Topnlab's matrix org tree until one agency's real operating structure needs it.
- Offboarding must deactivate credentials while preserving actor attribution and historical references; do not hard-delete employees.
- Analytics scope must use server-side organizational relationships, not client filters.
- Role/position-specific dashboard tabs can be a later configuration layer; action permissions stay server-owned.

**Priority:** P1 team/department model if management requires it; full matrix org P2/deferred.

### 3.9 Notifications, internal chat and newsfeed

**Topnlab evidence**
- App describes push notifications, a two-month notification history, active links to relevant records, group chat, file/photo exchange, replies/forwarding and mute.
- Manual describes internal chat and company newsfeed.

**KEY OS source**
- `crm-notification-repository.mjs` composes notifications from assignments, task changes, due tasks, workflow events, meeting/showing reminders and follow-ups.
- Background job/outbox infrastructure exists for reminders.
- No complete persistent read/unread notification preference or internal chat/newsfeed subsystem was established in this audit.

**Gap / decision**
- Finish notification semantics before adding new channels: stable event key, read state, expiry/retention, per-user preference, deep link authorization and duplicate suppression.
- Existing notifications should cover lead assignment, task reassignment/due/overdue, meeting invitation/reminder, showing outcome/follow-up and deal milestone.
- Internal chat and social newsfeed are not core CRM requirements for one agency; defer unless they remove a documented communication failure.
- Deal collaboration should first be represented as role-scoped tasks, timeline events and operational handoff.

**Priority:** P0 notification consistency; P2 chat/newsfeed.

## 4. Consolidated gap matrix

| Domain | KEY OS maturity from static source | Actual gap | Priority |
|---|---|---|---|
| Buyer lead lifecycle | Partial / command and contracts exist | Stage dictionary, route/UI, exit evidence and no-answer path need end-to-end reconciliation | P0 |
| Buyer requirement + shortlist | Implemented-source | Feedback history, explainable match rationale, property fact freshness | P0 |
| Property catalogue | Basic typed CRUD/search | Facets, rich new-build presentation, verified availability, safe import | P0/P1 |
| Showing workflow | Implemented-source / partial UX | Unified agenda, outcomes, feedback, no-show follow-up, range paging | P0 |
| Tasks/calendar | Separate read/write primitives | Unified agenda and manager delegation filters; explicit group-task semantics | P0/P1 |
| Deal lifecycle | Typed lifecycle and milestones | Operational monitor and handoff UX, no legal subsystem | P0 |
| Sales/marketing analytics | Strong fixed read models | Metric dictionary, governed report tabs, drilldown scope | P0/P1 |
| Telephony | Interaction/transcription foundation | PBX provider ingestion, call records/recording ACL, phone match review | P1 |
| Organization | Agent/manager policy | Optional team/department and offboarding administration | P1 |
| Import/publication | Not established | Source-specific staging/moderation only after approval | P1/P2 |
| Chat/newsfeed | Not established | Not required for first operating loop | P2 |

## 5. Recommended build sequence

### Slice 1 — Close the buyer operational loop
1. Lead lifecycle and manager assignment queue.
2. Buyer requirement and explainable shortlist.
3. Unified calendar: task + meeting + showing.
4. Showing feedback/outcome and follow-up task.
5. Booking/deal lifecycle and signed-contract handoff.
6. Manager funnel and showing report.

### Slice 2 — Make the catalogue genuinely useful
1. Property facets and stable sorting.
2. Rich project/property presentation.
3. Verified-at and source provenance for price/availability.
4. Buyer feedback and shortlist status history.
5. Manager curation.

### Slice 3 — Manager control plane
1. Team/department structure only if needed.
2. Overdue, unassigned, stale, no-next-action and showing-follow-up queues.
3. Governed metric dictionary.
4. Role-safe report tabs and drill-down.
5. Plan/actual after baseline.

### Slice 4 — External channels
1. Choose PBX provider and recording policy.
2. Implement call ingestion/dedupe/review.
3. Choose one property data/feed source.
4. Implement import staging and reconciliation.
5. Decide if publication moderation is an actual agency responsibility.

## 6. Explicitly excluded from current scope

- Multi-agency MLS/inter-agency exchange.
- Rental, landlord and tenant workflows until the agency operates them.
- Generic supplementary departments/ERP.
- Full legal document preparation, legal review, signing and registration platform.
- Arbitrary SQL/report builder.
- Internal chat/newsfeed before operational need.
- Broad telephony integration before provider and consent policy.
- Generic workflow automation before trigger/step/branch/retry/error semantics are reconciled.

## 7. Engineering gates and verification

- This audit is source-level only. It does not assert runtime readiness.
- Do not create a migration or schema change: current migration gate remains.
- Do not run GitHub Actions, tests, PostgreSQL, browser, worker, scheduler or deployment under the current restriction.
- No lockfile changes.
- Before implementation, perform focused route → BFF → Event Core → authorization → repository → response/UI trace for the chosen slice.
- The next code slice should be selected only after that trace identifies the smallest safe change.

## 8. Sources

- [Topnlab 2025 User Manual (PDF)](https://login.topnlab.ru/assets/documents/manual.pdf)
- [Topnlab official product overview](https://topnlab.ru/)
- [Topnlab App Store listing](https://apps.apple.com/ru/app/topnlab/id1575363766)
- KEY OS current branch source modules under `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/`:
  - `buyer-matching-repository.mjs`
  - `real-estate-catalog-repository.mjs`
  - `crm-calendar-repository.mjs`
  - `crm-calendar-event-repository.mjs`
  - `task-scope-repository.mjs`
  - `deal-lifecycle-repository.mjs`
  - `crm-sales-analytics-repository.mjs`
  - `crm-marketing-analytics-repository.mjs`
  - `agent-kpi-repository.mjs`
  - `crm-notification-repository.mjs`
  - `crm-http.mjs`


## Current-main analytics and marketing availability correction — 2026-12-24

The earlier donor-comparison section states that BFF/Event Core expose manager analytics/KPI routes and that operations/marketing dashboards exist. Those statements describe the inspected feature branch, not the current first-slice `main`, and must not be used as current availability claims.

Current-main catalog §§4.8–4.10 and the current-main cross-module wiring reconciliation show:
- `crm-sales-analytics-repository.mjs`, `agent-kpi-repository.mjs`, `crm-marketing-campaign-repository.mjs`, `crm-marketing-spend-repository.mjs`, and `crm-marketing-analytics-repository.mjs` are source/candidate artifacts not mounted in the first-slice CRM runtime.
- Current CRM HTTP and Local Admin BFF/UI do not expose analytics, KPI or marketing route/workspace families.
- Historical candidate dashboards and metric APIs are not current-main capabilities. The root CFO Cockpit remains isolated.
- The valuable donor-derived recommendation is still valid only as future product/design guidance: if authorized later, build a governed presentation layer over approved metric definitions rather than arbitrary SQL. It does not authorize implementation, metric targets, ranking or plan/actual.
- Cohort ownership-at-event, booking/signed/completed semantics, qualification/loss reason lifecycle, denominator maturity, campaign attribution and ROMI source/denominator policy remain unresolved gates. Missing/incomparable data must remain unknown, not zero.

**Correct disposition:** KEEP the donor comparison as historical research and design guidance; current analytics/KPI/marketing status is **SOURCE ONLY / NOT MOUNTED / NOT ACCEPTED**. Current repository visibility is `PUBLIC`; product status is `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. No source, schema, route, BFF, UI, KPI target, scoring rule, test, Actions, runtime, database, migration or deployment was changed or executed.

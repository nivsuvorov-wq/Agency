# KEY OS — showing process and existing CRM primitives audit

**Date:** 2026-12-12  
**Status:** STATIC SOURCE AUDIT COMPLETE / DOMAIN CONTRACT PROPOSED / IMPLEMENTATION NOT AUTHORIZED  
**Branch:** `feature/key-os-workflow-steps-integrated`  
**Scope:** scheduled and completed buyer showings, calendar, interactions, tasks and sales analytics.

## 1. Owner-approved product direction

High-level sales funnel:

`Заявка → Квалификация (КЭВ + финансовый контекст внутри) → Встреча/показ → Бронирование → Сделка`

Qualification is one process. КЭВ is not a separate CRM stage/entity. **Встреча/показ is the key funnel stage.** Do not create a second appointments/showings subsystem if existing calendar events can serve as the canonical scheduled appointment.

## 2. Existing implementation confirmed by source

### Calendar appointment

Migration `035_crm_calendar_events.sql` creates:
- `key_calendar_events`: lead_id, contact_id, title, description, starts_at, ends_at, status (`scheduled / completed / cancelled`), location, created_by, updated_by, version, timestamps.
- `key_calendar_event_attendees`: event_id, user_id, response (`pending / accepted / declined`).

Repository `crm-calendar-event-repository.mjs`:
- creates a calendar event linked to a lead and its contact;
- includes internal KEY staff as attendees;
- supports versioned update/cancel/complete and staff attendee responses;
- writes audit events;
- schedules 24h and 1h reminders in the existing background queue.

The current Local Admin calendar renders a generic event as «Встреча», and its create form accepts a lead, title (with «Показ квартиры» as a placeholder), start/end, location, description and internal attendees.

### Interactions and next tasks

Migration `003_crm_interactions_tasks.sql` creates:
- `key_interactions`: lead/contact, actor, channel (including `meeting`), direction, occurred_at, outcome, notes;
- `key_tasks`: follow-up task linked to the interaction, lead/contact, assignee, due date, priority and status.

The interaction command `POST /api/crm/leads/:id/interactions` records an interaction and creates its next task. This is a useful existing pattern for capturing the conversation result and agreed follow-up. However, an interaction is not currently linked to a particular calendar event/showing ID.

### Calendar aggregation and analytics

`crm-calendar-repository.mjs` combines tasks, interactions and bookings into one calendar feed. Scheduled calendar events are supplied by the separate calendar-event repository/API path.

Sales analytics currently count `key_interactions` where `direction='outbound'` and `channel='meeting'` as `meetings_logged`. This is not a reliable showing conversion measure: it does not prove a scheduled appointment was held, does not identify a showing specifically and is disconnected from the calendar event record.

## 3. Material gaps

1. Calendar event `completed` does not prove that the buyer attended or a property showing actually happened. It is a generic event lifecycle status.
2. There is no explicit no-show result in the calendar event contract.
3. Staff attendee acceptance/decline is not buyer attendance confirmation.
4. Event fields do not explicitly identify the ЖК/property shown. Title/description are free text and unsuitable as durable analytics dimensions.
5. The interaction/outcome record is not directly linked to the scheduled calendar event. The system cannot reliably join appointment → held showing → feedback → next task → booking.
6. Analytics count logged meeting interactions rather than scheduled/held/no-show/cancelled showings and their conversion to booking.
7. The generic calendar is a shared schedule for meetings, not yet a managed showing process. The UI labels all `calendar_event` entries «Встреча».

## 4. Recommended smallest domain model — reuse, do not duplicate

**Canonical appointment remains `key_calendar_events`.** Do not create `key_showings`, a second appointments table, a separate showing calendar, or a duplicate showing task entity.

Treat a showing as a purpose/type of existing calendar appointment. The appointment is the scheduled operational fact; the linked interaction records what actually happened and the buyer's response; the existing task records the agreed next action.

Before any schema change, validate whether existing record relations can link a calendar event to a catalog project/property without a new direct foreign key. Do not rely on free-text titles for durable property identity.

A minimal future contract may require:
- an explicit appointment purpose (at least generic meeting vs property showing) so analytics do not count every meeting as a showing;
- a terminal appointment result that distinguishes actually held, cancelled and buyer no-show (with cancellation/no-show reason where operationally useful);
- one explicit link from the result interaction to the calendar event, so the calendar event, interaction and follow-up task remain one traceable chain;
- a reference to the ЖК/property presented, reusing existing catalog/relation infrastructure where viable.

These are candidate field/contract needs, **not approved columns or enums**. Do not add them until a read-only audit confirms the existing relation model cannot express the links and the owner approves the contract.

## 5. Proposed operational lifecycle

1. **Prepare and schedule** — after qualification, agent selects a relevant ЖК/apartment, agrees a time with the buyer, creates one calendar event linked to the lead/contact and records the relevant property/project using a canonical reference where available.
2. **Confirm** — reminders and client confirmation are operational steps. Existing attendee responses remain internal employee attendance only; they must not be presented as buyer confirmation.
3. **Conduct** — agent performs the meeting/showing and records whether it actually happened. Rescheduling should preserve the original event history and create/retain a traceable new appointment, not silently rewrite the past.
4. **Record result** — if held, record the buyer's reaction/feedback, options of interest, unresolved questions and agreed next step in the existing interaction history. If no-show/cancelled, record the reason where known and the next contact action. Do not treat cancellation or no-show as a lost lead.
5. **Follow up** — create the next task through the existing interaction-and-follow-up path, with owner and due date. A showing without a documented next step should be visible to the agent/manager as incomplete operational work.
6. **Convert** — link later booking/deal to the same lead and preserve the appointment history. A showing does not itself mean a booking or a won deal.

## 6. Proposed result vocabulary — design candidates only

Keep appointment lifecycle and commercial result separate:
- Appointment lifecycle candidates: scheduled; held; cancelled; no_show. Existing `completed` requires explicit migration/compatibility semantics before any rename or replacement.
- For a held showing, interaction outcome should capture the buyer response and agreed next step in a controlled, minimal way. Candidate descriptive outcomes: interested/continue selection; needs comparison or another showing; follow-up after a stated dependency; no suitable option; buyer declined for a stated reason. Free-text notes remain available for nuance.
- Cancellation and no-show reasons should be operational (buyer/agent/developer/other or unknown), not automatically commercial loss reasons.

Do not finalize enum values, force a buyer score, or equate «held» with «successful». A showing can be correctly conducted and still not result in immediate booking.

## 7. Management metrics — define only after event semantics

Once events are reliable, the useful funnel metrics are:
- qualified leads with a planned showing;
- scheduled showings;
- held showings;
- buyer no-show and cancellation rates, separated;
- time from qualification to first held showing;
- held showings per lead;
- held-showing → booking conversion over a defined attribution window;
- next-step capture/completion after a showing;
- agent-level quality and conversion, interpreted with cohort and inventory context.

Do not use raw calendar event count as held showings. Do not count employee attendance responses as buyer attendance. Do not infer showings from free-text titles or all `channel='meeting'` interactions.

## 8. Implementation gates

1. Read-only inspect the existing generic record-relation model and catalog references to determine how a calendar event can reference a project/property without a new bespoke relation system.
2. Agree exact definitions for showing vs generic meeting, held, no-show, cancellation and rescheduling.
3. Agree the minimum result/feedback and next-step capture that agents can complete immediately after the showing.
4. Confirm manager permissions and whether agents can mark an event held/no-show; retain audit and version fencing.
5. Design reliable analytics and attribution before adding KPI targets.
6. Only then propose the smallest migration/API/UI delta. Prefer extending the existing calendar event and interaction link over creating a new aggregate.

No schema/API/UI/repository/workflow changes are authorized by this audit. No tests, Actions, runtime, production data access or deployment were performed.


## 9. Record-relation follow-up audit (2026-12-12)

A read-only source inspection of migration `023_record_relations.sql`, `record-relation-repository.mjs` and catalog migration `023_real_estate_catalog.sql` refined the property-link conclusion:

- The generic relation table `key_record_relations` stores source/target record UUIDs and relation metadata.
- The current repository's supported object map is explicitly limited to contacts, leads, tasks, interactions and deals. It does **not** expose `calendar_event` as a relation endpoint.
- Catalog objects are registered as `projects` and `properties`; properties already have a canonical `project_id`.

Therefore, generic relations are not currently a drop-in way to connect a calendar event to a project/property. This does not justify a new showing aggregate. If canonical property attribution is required, the smallest options to compare are: (a) add calendar_event support to the existing relation repository and metadata with the necessary visibility/projection contract, or (b) add narrowly scoped nullable project/property references to the existing calendar event. Choose only after confirming whether a showing is expected to cover one or multiple objects. Do not implement both paths.

This is a static source finding, not a runtime/metadata-state verification. Exact cardinality and permissions remain open.

## 10. Showing cardinality and minimum domain contract (2026-12-12)

The follow-up design resolves the cardinality question: **one calendar event = one client appointment**, regardless of how many projects or apartments are presented during it. A single appointment may reference multiple ЖКs and multiple apartments. A project-only visit is valid when no specific unit is being shown; each apartment already identifies its parent project through `key_properties.project_id`. Do not create one event per unit.

The generic relation repository is not a suitable drop-in for this bounded requirement: its object registry lacks calendar events and inventory objects, and the generic relation table has no target-specific foreign keys. The preferred candidate is one narrowly typed event-to-inventory association table with an event FK, required project FK, optional property FK plus composite property/project FK, and presentation order. This is a relationship table, not a new showing aggregate. Do not implement both this and generic relation expansion.

Keep calendar scheduling state distinct from actual attendance. Existing `completed` does not prove a client attended. Proposed explicit attendance outcomes are `held`, `buyer_no_show`, and `other_not_held`; cancellations remain cancellations. Employee attendee responses are internal staff participation, not buyer confirmation. Rescheduling retains the cancelled original event and creates a new event; history must not be overwritten.

Reuse `key_interactions` for the post-showing client result and `key_tasks` for follow-up. Candidate minimal link: nullable `calendar_event_id` on interaction. A held showing should capture a concise client reaction and agreed next task; avoid a long questionnaire, sentiment score or purchase-probability score. Booking remains separate and uses canonical `key_deals.project_id/property_id`; positive feedback does not auto-create a booking or mark won.

Initial metrics should count distinct events explicitly marked held, not calendar events completed or free-text meeting interactions. Conversion attribution window and policy must be defined before KPI implementation. Detailed proposal: `docs/research/KEY_OS_SHOWING_MINIMAL_DOMAIN_CONTRACT_2026-12-12.md`.

**Status remains proposal only:** no migration, API, UI, repository or analytics implementation is authorized by this design note.

## 11. Implementation follow-up — donor parity guard (2026-12-11)

The earlier sections record the read-only design gate at the time of that audit. A later owner-directed implementation pass extended the existing canonical calendar-event repository without creating a separate showing aggregate:

- linked property inventory is locked and checked for current availability inside the create/relink/reschedule transaction;
- another scheduled showing for the same property is rejected when its time interval overlaps; adjacent intervals are permitted;
- the current event is excluded during its own update;
- the project active|completed booking restriction was removed because it is not established as a viewing policy by the reviewed donor evidence.

Remaining domain gap: the approved showing cardinality allows a project-only appointment, but the current event-property junction only represents property IDs. The new overlap guard is therefore property-targeted, not complete for project-only appointments. Project viewing eligibility and project-level slot-conflict semantics remain open.

Implementation source and acceptance state are recorded in the Event Core README, donor alignment audit and master roadmap. Fixtures are authored but NOT_RUN; CI, PostgreSQL concurrency and browser acceptance remain NOT_RUN.

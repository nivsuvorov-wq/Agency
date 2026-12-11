# KEY OS — Twenty Activity, Task, Calendar and Timeline transfer audit

**Status:** source-level donor comparison and implementation checkpoint. Runtime acceptance is pending.  
**KEY OS branch:** `feature/key-os-workflow-steps-integrated`, PR #151.  
**Twenty snapshot:** `twentyhq/twenty@2742dd438930cf0ebd5e4e971b8d23e93f57dd7c`.

## 1. Donor implementation inspected

Twenty's Activity layer is a coherent record-targeted model rather than separate unrelated screens.

| Twenty implementation | Observed behavior | KEY OS transfer implication |
|---|---|---|
| `modules/activities/hooks/useActivities.ts` | Tasks and notes are fetched through ActivityTarget junctions for one or more targetable records; loaded activity records are upserted into the record store. | Preserve KEY OS's canonical task rows; reuse the target-oriented pattern where a record can legitimately relate to multiple targets. |
| `modules/activities/tasks/hooks/useTasks.ts` and `TaskGroups.tsx` | Task lists are scoped to target records and share activity loading/pagination. | Keep one task repository and one task record; avoid a second calendar-task store. |
| `modules/activities/tasks/components/TaskRow.tsx` | Task completion is an inline action; opening a row navigates to the task record; linked targets are shown in the row. | Preserve inline completion and record navigation as UX acceptance criteria. |
| `modules/activities/calendar/components/CalendarEventComposerFields.tsx` | Calendar composition supports participants, multiple record targets, location, start/end, timezone, recurrence and invitation options. | Transfer the multi-target principle, while limiting V1 to the approved KEY OS meeting/showing fields and not importing email/calendar provider complexity. |
| `core-modules/calendar/timeline-calendar-event.service.ts` | Timeline calendar events are resolved against calendar-event target junctions or participant relationships, with explicit visibility handling and pagination. | Calendar events should appear as activities on the relevant lead record; target visibility must remain server-enforced. |
| `modules/activities/timeline-activities/hooks/useTimelineActivities.ts`, `TimelineCard.tsx`, `EventList.tsx` | Timeline activities are filtered by target-record identity, paginated, loaded with linked records, grouped by month, and rendered through activity-type-aware rows. | KEY OS should project its existing interactions, task audit events and calendar events into one record timeline without creating another event store. |

## 2. Existing KEY OS implementation before this transfer

- `key_tasks` is the canonical task aggregate. Agent task reads are scoped to the assignee or lead owner; status changes use row locking, a transition policy, optimistic assignment versioning and atomic audit writes.
- `key_interactions` is the canonical interaction history. Interaction writes remain in the existing CRM command path.
- `key_calendar_events` is the canonical scheduled meeting/showing record. It already carries lead/contact, attendees, event purpose, responsible agent for showings, attendance outcome, versioning, audit and reminder scheduling.
- `timeline-scope-repository.mjs` previously projected interactions and selected task/lead audit events only. A scheduled calendar event was not represented as a first-class timeline row; the creation audit could not replace the scheduled event's time, location, attendance or property context.
- Timeline access remains limited to an active agent viewing a currently assigned lead. This transfer deliberately does not broaden roles or alter record ownership semantics; the manager permission matrix remains a separate approved work item.

## 3. Transfer completed

### 3.1 Multiple canonical property targets per showing

Twenty's calendar target model demonstrates that one event can point to more than one CRM record. KEY OS's business rule is narrower: one client showing event can cover several apartments and/or several ЖК, while remaining one calendar event and one funnel milestone.

Implemented:
- Migration `057_calendar_event_properties.sql` creates `key_calendar_event_properties`, a junction between existing `key_calendar_events` and canonical `key_properties`.
- Database trigger prevents attaching property targets to non-showing events.
- Existing calendar-event repository validates, synchronizes, reads and audits target property IDs in the same transaction as the event mutation.
- Existing catalogue list exposes project names for property options.
- Existing calendar composer allows multiple property selection; calendar cards display the selected property/project labels.
- No second showing aggregate, no duplicate property/project catalogue, no separate activity store.

### 3.2 Calendar events in the lead timeline

Implemented:
- Existing timeline CTE now unions canonical calendar events with existing interaction and audit projections.
- Event rows carry scheduled start, event purpose, status, location, attendance outcome, responsible/creating user and the linked canonical property/project labels.
- SQL record scope remains the current lead owner for the active agent.
- Existing cursor ordering and pagination are preserved; stable event IDs use the `calendar_event:` prefix.
- Existing lead timeline UI renders meeting/showing purpose, status, place and linked properties.
- No timeline write model or duplicate event table was added.

## 4. Changed files

- `apps/event-core/server/sql/057_calendar_event_properties.sql`
- `apps/event-core/server/src/crm-calendar-event-repository.mjs`
- `apps/event-core/server/src/real-estate-catalog-repository.mjs`
- `apps/event-core/server/src/crm-http.mjs`
- `apps/event-core/server/src/timeline-scope-repository.mjs`
- `apps/event-core/server/tests/crm-calendar-event-properties.test.mjs`
- `apps/event-core/server/tests/timeline-calendar-event-projection.test.mjs`
- `apps/local-admin/public/app.js`
- `docs/architecture/KEY_OS_DONOR_IMPLEMENTATION_MASTER_ROADMAP_2026-12-12.md`

## 5. Acceptance and verification boundary

Source-level contract tests were added for the junction schema, event repository, HTTP contract, calendar composer and timeline projection. They were **not executed**. GitHub Actions remain blocked by usage limits; no attempt was made to bypass them. No PostgreSQL migration was applied and no browser/runtime acceptance was performed.

Before deployment, acceptance must verify:
1. One showing can link several properties from one or several projects.
2. A meeting cannot acquire property links.
3. Invalid or duplicate property IDs are rejected without partial writes.
4. Property links are included in event create/update audit snapshots.
5. Property targets survive event reads and appear in the calendar and lead timeline.
6. Timeline cursor pagination remains stable when interactions, audit events and future/past calendar events share timestamps.
7. Agent A cannot read another agent's lead timeline or infer its calendar event targets.
8. Event attendance and correction rules remain unchanged.

## 6. Next donor-transfer work

Continue with Twenty's Task/Activity target and task-list behavior versus KEY OS's existing task assignment and record-page widgets. First determine which parts are already present in the current UI and which are missing. Do not introduce a generic Activity table, replace the existing task aggregate, broaden assignment permissions, or change task transition policy without explicit approval.


## 7. Task UI and interaction command comparison — no duplicate subsystem required

### Task UI

Twenty's `TaskGroupsContent` groups tasks by status; `TaskList` renders grouped rows; `TaskRow` opens the task record and supports inline completion, due-date display and linked target display.

KEY OS already has equivalent or broader task workspace coverage:
- The task record browser supports table, Kanban and calendar views.
- Kanban groups canonical task rows into open, completed and cancelled lanes.
- Task cards open the existing task record; cards expose description, priority and due date.
- Open tasks support completion and cancellation actions through the existing status endpoint.
- Task record browsing uses the existing record-scope repository; agent visibility is constrained to assigned tasks or tasks on owned leads, while manager access is separately scoped.
- The task status repository preserves the owner-approved transition graph, assignee authorization, row locking, optimistic assignment version and atomic audit record.

**Decision:** retain the current KEY OS task aggregate and UI. No task table, Activity entity, duplicate status engine or replacement list UI is justified by this donor comparison.

### Interaction write path

Twenty's generic Activity model provides a reusable platform pattern, but KEY OS has a more specific and already-integrated real-estate interaction command:
- `crm-repository.mjs` exposes `recordInteractionAndCreateTask`.
- The command records the interaction and its next task in one transaction, with an idempotency key and advisory lock for safe retries.
- When the interaction follows a showing, the command validates the referenced calendar event, lead/contact identity, showing purpose and outcome.
- The existing `key_interactions` and `key_tasks` rows remain canonical; the lead relation projection exposes both without duplicating their storage.
- The lead timeline now projects interactions, task/lead audit entries and calendar events together.

**Decision:** preserve the domain command and canonical records. Do not replace them with a generic Activity table. Provider-synchronized calls remain deferred until a PBX provider is selected.

## 8. Task/interaction transfer conclusion

The donor comparison did not identify a high-value task implementation gap requiring code changes. KEY OS already has table/Kanban/calendar task views, record navigation, task status transitions and atomic interaction-plus-next-task creation. The next donor work should focus on the remaining platform foundations and explicit permission acceptance, not task feature parity for its own sake.

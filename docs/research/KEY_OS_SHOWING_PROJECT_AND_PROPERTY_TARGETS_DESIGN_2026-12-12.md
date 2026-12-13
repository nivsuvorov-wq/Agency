# KEY OS — project and property targets for calendar showings

## Status

**OWNER-APPROVED DOMAIN BOUNDARY / TECHNICAL DESIGN — IMPLEMENTATION NOT STARTED.**

This design resolves the schema and integration gap found after the donor-aligned property-slot guard. It does not authorize a migration or runtime changes. The canonical event remains `key_calendar_events`; no new showing aggregate or calendar is proposed.

## 1. Confirmed current source state

Inspected on branch `feature/key-os-phase2-won-milestone-ui`:

- `sql/057_calendar_event_properties.sql` defines `key_calendar_event_properties(event_id, property_id, linked_by, created_at)`. It can link one event to many properties, but cannot represent a project-only visit.
- `sql/025_canonical_booking_inventory.sql` defines the unique key `key_properties(id, project_id)`, enabling a composite FK that guarantees a property belongs to the selected project.
- `sql/023_real_estate_catalog.sql` defines `key_projects` and `key_properties`; each property already has a canonical `project_id`.
- `crm-calendar-event-repository.mjs` accepts only `propertyIds`, reads and writes only the old property junction, and returns a `properties` projection. Empty `propertyIds` currently pass through, so a showing can exist without any inventory target.
- `crm-http.mjs` permits only `propertyIds` on create and patch. The authenticated calendar GET merges event data with calendar tasks.
- `first-slice-crm-runtime.mjs` composes the existing calendar event repository and real-estate catalog repository; no separate showing service is needed.
- Local Admin `app.js` renders only a property picker for showing creation. It queries `/api/crm/catalog/properties?status=available`; there is no project target picker. Calendar display and property feedback also consume the `properties` array.
- Generic `key_record_relations` is not a suitable direct substitute: its repository registry does not include calendar events/projects/properties, it has no typed FK to inventory, and using it would require widening visibility, metadata and UI behavior for a bounded calendar use case.

## 2. Recommended canonical association

Add a typed junction in a forward migration (next available number at this branch snapshot: `066_calendar_event_inventory_items.sql`):

```sql
key_calendar_event_inventory_items (
  event_id uuid NOT NULL REFERENCES key_calendar_events(id) ON DELETE CASCADE,
  project_id uuid NOT NULL REFERENCES key_projects(id) ON DELETE RESTRICT,
  property_id uuid NULL,
  linked_by uuid NOT NULL REFERENCES key_users(id) ON DELETE RESTRICT,
  position integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
)
```

Constraints and indexes:

- Composite FK `(property_id, project_id) REFERENCES key_properties(id, project_id)`; the existing unique key from migration 025 supports it. A non-null property can therefore never be attached to the wrong project.
- Partial unique `(event_id, property_id)` where `property_id IS NOT NULL`.
- Partial unique `(event_id, project_id)` where `property_id IS NULL`.
- Lookup indexes on `(property_id, event_id)` for non-null properties and `(project_id, event_id)`.
- Trigger equivalent to migration 057: only `event_purpose='showing'` events may receive inventory targets.

Semantics:

- `property_id IS NULL`: a project-level visit (showroom, ЖК tour, infrastructure).
- `property_id IS NOT NULL`: a visit to a specific unit within `project_id`.
- Project is stored on every row, including property rows, to support project-only visits and project-level conflict detection; property/project consistency is guaranteed by the composite FK.
- Multiple properties in one project are allowed. A project-only row and property rows for that same project should normally not be mixed in one event because the project-level row subsumes the unit rows; permit the combination only if the product explicitly needs to distinguish a project tour plus selected unit viewings.
- `position` preserves the agent's presentation order.

## 3. Migration and compatibility

Do not rewrite migrations 057 or 025.

Migration 066 should:
1. Create the new typed junction, constraints, indexes and showing-purpose trigger.
2. Backfill every existing row from `key_calendar_event_properties`, deriving `project_id` from the referenced `key_properties`.
3. Preserve the old table during the compatibility period; do not delete or silently rewrite historical event links.
4. Switch Event Core reads/writes to the new junction in one coordinated source change. If a rollback path is required, define it explicitly rather than dual-writing indefinitely.
5. Keep existing event IDs, attendance, property feedback, audit events and reminder records unchanged.

## 4. API and read-model contract

Create and PATCH payload should replace the property-only input with a typed collection, e.g.:

```json
{
  "inventoryItems": [
    { "projectId": "uuid", "propertyId": null },
    { "projectId": "uuid", "propertyId": "uuid" }
  ]
}
```

Validation:
- Only showing events accept inventory items.
- Every project ID must exist.
- Every non-null property ID must belong to its supplied project.
- Reject duplicate project-only rows and duplicate property rows.
- Enforce the agreed maximum number of targets (recommend 20 to match the current picker/repository cap).
- Do not silently infer or persist duplicate project rows from property rows; project is already available through each property's canonical parent.
- Decide whether a scheduled showing must have at least one inventory target. The domain proposal says one or more projects/properties, but current API permits none; enforce only after owner confirmation.

Calendar event read model should expose an ordered `inventoryItems` array with target kind, project identity/name/status and nullable property details/status. During UI transition it may also expose the legacy `properties` projection for existing property feedback/display consumers. The long-term UI should read `inventoryItems` as canonical.

The existing catalog API already lists projects and properties; no new catalog subsystem or endpoint is required. Project search can reuse `GET /api/crm/catalog/projects`; property search can continue using `GET /api/crm/catalog/properties?projectId=...`.

## 5. Appointment scheduling is not inventory reservation — OWNER-APPROVED

The owner confirmed the domain boundary:

- The developer controls inventory availability and the reservation/booking process. A reservation is made and confirmed by the developer or its authorized system, not by an agent creating a showing in KEY OS.
- KEY OS does not reserve, hold, lock, or change the availability of a property or project.
- A project-only visit and a property-specific visit are calendar appointments, not inventory reservations.
- A project-only appointment does **not** block all other appointments in that project. The previously proposed project-wide conflict rule is rejected.
- A property status check in KEY OS is informational and may warn the agent that the latest known status is unavailable, stale or unknown. It must not be presented as a developer reservation confirmation.
- Inventory status changes only from confirmed developer data or an explicitly recorded authorized update, with source and history retained.

Keep calendar scheduling conflicts conceptually separate from inventory state. Any same-agent, same-resource or same-property time-overlap rule is a calendar/logistics policy, not an inventory lock; it must be validated against the actual showing workflow before being enforced. The previous Event Core implementation also rejected overlapping appointments for the same property. That rule was removed in the source correction because no calendar-resource conflict policy has yet been approved. The prior project-wide serialization/conflict design is withdrawn. Do not add project or property locks merely to prevent inventory booking or serialize visits. Reintroduce a calendar overlap rule only after the actual operational resource (agent, room, access slot or property) and its conflict semantics are explicitly approved.

Use half-open interval comparison if a genuine calendar resource-conflict rule is later approved: `existing.starts_at < requested.ends_at AND existing.ends_at > requested.starts_at`. Completed and cancelled events do not occupy a calendar slot; current event is excluded during its own update. PostgreSQL race acceptance is still required for any transactional scheduling invariant.

## 6. Availability and status policy — OWNER-APPROVED BOUNDARY; DETAILS SOURCE-DEPENDENT

- A showing may reference a project or a specific property regardless of whether the latest cached status is `available`, `reserved`, `sold`, `off_market` or unknown; status is surfaced as a warning/context, not used as KEY OS's authority to accept or reject a developer reservation.
- Remove the current hard `status === available` scheduling/relink gate from the Event Core showing path. This is a required source correction; it has not yet been implemented in this design update.
- If an already scheduled property's status later changes, preserve the appointment and history and show a non-destructive warning; do not auto-cancel.
- A developer reservation must be represented separately, with explicit confirmation/source and timestamp. Do not infer it from a showing, calendar overlap or agent action.
- Project status eligibility for visiting remains a separate operational question; do not borrow booking eligibility rules. If the project is closed or access is restricted, display the known restriction and require agent coordination rather than pretending KEY OS has reserved or authorized access.

## 6. Availability and status policy

- Specific property target: resolve the property ID and display its latest known status; do not require `available` merely to create or relink a showing.
- Project-only target: project status eligibility is unresolved. Do not copy the booking gate (`active|completed`) without product/domain evidence. Decide whether paused or completed projects may still be visited.
- If an already scheduled property's status later changes, preserve the appointment and show the existing non-destructive warning; do not auto-cancel.
- Project-level status changes should receive equivalent calendar warning behavior after project targets are exposed.

## 7. UI and downstream parity

Local Admin:
- Replace the property-only picker with one inventory-target picker that supports project-only and specific-property targets.
- Project search uses existing catalog endpoint; property search is scoped to the chosen project.
- Show selected target chips in presentation order; prevent redundant project-only + property selection by default.
- Calendar card and event detail show project name and, where selected, unit/building/section.
- Edit/reschedule path must use the same target editor and send `inventoryItems`.
- Availability warnings must cover both property and project statuses.

Downstream:
- Existing property-specific feedback remains tied to actual property IDs. A project-only visit has no property row for that feedback API; do not fabricate one.
- The current minimal showing contract also asks for an overall client reaction. The current reviewed flow has per-property feedback and attendance, but no confirmed project-level feedback record. Decide whether overall reaction is captured through the existing post-showing interaction extension or a small event-level field before implementing project-only feedback UI.
- Attendance, employee attendee responses, reminders, audit and booking remain on their current canonical models.

## 8. Parity / gap matrix

| Capability | Donor / existing source | KEY OS state | Gap |
|---|---|---|---|
| One appointment, multiple targets | Victory schedule is one appointment per record; Topnlab proprietary source not verified | One calendar event with many property links | Project-only target unsupported |
| Project hierarchy | Victory Property model and KEY OS catalog | Canonical project/property hierarchy | Project target not linked to calendar |
| Same-property overlap | Victory validates active slots | KEY OS no longer enforces overlap pending product policy | Calendar-resource conflict policy not approved |
| Project-only overlap | Not established by reviewed donor | Not represented | Product policy + implementation |
| Availability revalidation | Developer-owned inventory; KEY OS calendar warning | Informational status only; no hard scheduling gate | Project status warning and freshness metadata pending |
| Feedback | KEY OS per-property feedback | Property IDs only | Project-only overall reaction contract unresolved |

## 9. Implementation sequence after owner decisions

1. Confirm project-only vs property-specific conflict policy and project-status eligibility.
2. Confirm whether every showing must have at least one inventory target and how overall reaction is recorded for project-only visits.
3. Add migration 066 and backfill with preservation of migration 057 data.
4. Update Event Core validation, locking, overlap query, read projection and audit payload.
5. Update CRM HTTP payload allowlists and Local Admin create/edit/calendar rendering.
6. Add fixtures for migration/backfill, FK mismatch, duplicates, mixed project/property targets, project-only conflicts, property-only conflicts, adjacent intervals and update exclusion.
7. Perform static review; later run Node tests, PostgreSQL concurrency acceptance and browser acceptance only in an explicitly approved environment. Do not launch GitHub Actions under the current no-CI constraint.

## 10. Verification boundary

This document was updated after the owner-approved reservation boundary was implemented in Event Core. The source now resolves property identity only: it does not inspect inventory status, lock property/project rows, or reject overlapping showings. The test fixtures were rewritten to assert that unavailable/unknown cached statuses do not gate appointment creation and that unknown property IDs still fail validation. Fixtures are authored but NOT_RUN. No migration, database, browser or deployment acceptance was performed. The developer-owned reservation boundary is OWNER-APPROVED; project-only target schema and remaining workflow details are still NOT OWNER-APPROVED.


## 11. Event Core reservation-boundary correction — 2026-12-11

Implemented in `crm-calendar-event-repository.mjs` (commit `55494d75ecdf57764c20d927a7f80d3802c9d0d9`): showing target validation now checks only that referenced property IDs resolve. It does not read `status`, lock inventory/project rows, or enforce same-property overlap. The old availability and overlap rejection fixtures were replaced with boundary a boundary fixture asserting that the inventory lookup does not read status, lock rows or enforce overlap, plus unknown-ID rejection (test commit `cf1575f34d3f54d83e7a947630a6efb8abc932d1`). These fixtures have not been executed. No CI, PostgreSQL, browser or deployment acceptance was run.


## 12. End-to-end showing workflow contract audit — 2026-12-11

Static source trace after the reservation-boundary correction:

### Current behavior verified in source

- **Creation/API:** crm-calendar-event-repository.mjs accepts up to 20 unique propertyIds for a showing. The field is allowed only for eventPurpose='showing'. Empty propertyIds are accepted, so the backend already permits a targetless showing. It cannot represent a project-only target because the only persisted target is a property ID.
- **Persistence/read model:** migration 057's property junction is the only typed event-to-inventory association used by the repository. Calendar list/create/update projections return properties; there is no project-only target collection or project target ID.
- **UI:** Local Admin's calendar create form uses the shared property picker, configured for multiple selected properties. It searches available properties; no project-only selector or unified project/property target model is present. Calendar cards render the linked properties. The UI therefore exposes less than the backend permits: it does not offer project-only visit targets and has no explicit empty-target rationale.
- **Attendance:** recordAttendance records held, buyer_no_show, or other_not_held on a completed showing after its scheduled end. Corrections are manager-only, require a reason, and are blocked once downstream interaction, active event task or property feedback exists.
- **Overall buyer reaction:** existing interaction endpoint accepts a showing-linked outcome from interested, considering, not_interested, wants_another_showing; the Local Admin feedback form uses this as the overall event summary. The interaction endpoint requires a nextTask payload and records interaction plus follow-up task atomically. Thus overall reaction is already represented without inventing a new event-level feedback table, but it is coupled to creation of a follow-up task.
- **Per-property reaction:** existing crm-showing-feedback-repository.mjs records versioned reactions per linked property, only after completed + held + ended showing, by the responsible agent. Corrections require a reason. Idempotency, audit and workflow outbox are part of the same transaction. The read projection exposes current reaction and history for each linked property.
- **Project-only feedback:** because per-property feedback requires a property linked in key_calendar_event_properties, a project-only visit has no per-property feedback item. The overall event reaction/interaction can still be recorded against the showing, subject to the mandatory follow-up task requirement.
- **Target semantics:** one showing event can already contain multiple property IDs; it cannot represent a project-only target or explicitly retain a project as a first-class target. The targetless backend path should not be confused with a deliberate project visit.

### Parity/gap matrix update

| Workflow element | Existing KEY OS capability | Gap |
|---|---|---|
| One showing, multiple units | Supported through propertyIds[] | Project-only target missing |
| Project-only showing | Backend permits no linked property; UI has no target selector for project | No explicit project association |
| Attendance | Held / buyer no-show / other not held | Existing contract; do not duplicate |
| Overall buyer reaction | Showing-linked interaction outcome | Coupled to mandatory next task |
| Per-unit reaction | Versioned property feedback + correction history | Existing contract; only applies to linked units |
| Project-level reaction | Overall showing interaction can capture reaction | No separate project-specific rating; likely not needed if event summary is sufficient |
| Developer reservation | External confirmation only | No reservation write authority in KEY OS |

### Recommended next implementation order (no schema change yet)

1. Keep the existing event, attendance, interaction, task and per-property feedback aggregates; do not create a second feedback subsystem.
2. First design the UI target picker and read projection contract around a typed target union: project or property, while preserving existing propertyIds compatibility until a coordinated migration is ready.
3. For project-only feedback, use the existing event-level interaction outcome and follow-up task rather than fabricating a property ID.
4. Decide whether overall reaction should continue requiring a next task or whether the existing interaction aggregate should support an optional next task for post-showing summary. This is a product/contract decision; do not silently relax the current endpoint.
5. Only then implement migration 066, API allowlists, read projections and UI as one coordinated change.

### Verification boundary

This is static source inspection only. No migration or runtime changes were made in this audit pass. No tests, CI, PostgreSQL, browser or deployment acceptance were run. The existing reservation-boundary source correction remains separate and committed.

## 13. Typed showing target API and persistence contract — proposed, not owner-approved

### 13.1 Canonical event model

Keep `key_calendar_events` as the sole appointment aggregate. A showing may reference a set of inventory targets. Use a discriminated union at the API boundary:

```json
{
  "inventoryItems": [
    { "type": "project", "projectId": "<uuid>" },
    { "type": "property", "propertyId": "<uuid>" }
  ]
}
```

- `project` is an explicit ЖК-level target; it is not equivalent to an empty property list.
- `property` identifies one specific unit. The server derives its canonical project_id from key_properties; clients must not supply a second projectId that could disagree.
- One event may contain multiple targets, preserving the existing multiple-property capability and allowing a visit route across projects.
- Proposed deduplication: each project target appears once; each property target appears once; a project target and property targets from that same project cannot coexist in one event because the project target already represents the whole ЖК. Targets from different projects may coexist.
- Proposed maximum: 20 targets, matching the existing propertyIds[] bound. This is a conservative compatibility cap, not a measured platform limit.
- Preserve current targetless-showing backend behavior during migration: omitted/empty targets remain possible unless product explicitly chooses to require a target. UI should make intentional targetless scheduling explicit rather than silently treating it as a ЖК visit.
- `inventoryItems` and legacy `propertyIds` must be mutually exclusive in one request. During compatibility window, propertyIds maps to property targets. A PATCH with inventoryItems replaces the complete target set; omission preserves it.

### 13.2 Persistence proposal (migration 066; not implemented)

Create `key_calendar_event_inventory_items` with `event_id`, `project_id NOT NULL`, nullable `property_id`, `linked_by`, `position`, and `created_at`.

- FK event_id to key_calendar_events; project_id to key_projects; linked_by to key_users.
- Composite FK `(property_id, project_id)` to canonical `key_properties(id, project_id)` so a property cannot be attached to the wrong project. For a project target property_id is NULL.
- Partial unique `(event_id, property_id)` where property_id IS NOT NULL; partial unique `(event_id, project_id)` where property_id IS NULL.
- Stable `position` preserves the order chosen by the agent.
- Check/trigger restricts targets to showing events only.
- Backfill all existing `key_calendar_event_properties` rows by joining property to project. Keep the old table during the compatibility period; do not dual-write indefinitely. Switch all Event Core reads/writes in one coordinated source change, then decide separately when legacy table can be retired.
- No inventory status predicate, reservation lock, booking side effect or schedule-overlap enforcement belongs in this target relation.

### 13.3 API and read projection

- POST `/api/crm/calendar/events`: accept either `inventoryItems` or legacy `propertyIds`, never both. Validate every referenced project/property exists; reject duplicate and mixed project/property targets for the same project. Only eventPurpose=showing may carry targets.
- PATCH `/api/crm/calendar/events/:id`: same mutually exclusive fields; inventoryItems is full replacement, omitted means unchanged. Preserve existing expectedVersion optimistic concurrency, authorization, audit and transaction boundary.
- GET/list and create/update response: retain legacy `properties` projection for existing UI during rollout and add ordered `inventoryItems` with `type`, `projectId`, `projectName`, and nullable `propertyId` plus property descriptors/status. Consumers must use type, not infer project-only from an empty properties array.
- Catalog: reuse existing `/api/crm/catalog/projects` and `/api/crm/catalog/properties`; no parallel catalog endpoint or donor runtime dependency.
- UI picker: mode selector 'ЖК целиком' / 'Конкретные квартиры'; project mode selects one or more projects, property mode continues current multi-property picker. Show selected targets as typed chips; do not filter out unavailable properties as though KEY OS guarantees bookability. Availability is an informational status with source/freshness caveat.

### 13.4 Feedback and attendance

- Do not add a new project-feedback table in this slice.
- Attendance remains the existing event-level contract: held, buyer_no_show, other_not_held.
- Overall reaction remains the existing showing-linked interaction outcome. It can describe a project-only visit; do not manufacture a property ID to force per-property feedback.
- Per-property feedback remains unchanged and is available only for property targets. Existing completed/held/ended guard, responsible-agent scope, idempotency, correction reason, audit and outbox remain authoritative.
- Current overall interaction endpoint requires nextTask and commits interaction plus task atomically. Proposed product behavior: preserve this requirement in the target-model slice; separately consider an explicit optional-task mode only if owner approves and after checking donor parity. Do not silently relax the HTTP contract.

### 13.5 Rollout and acceptance

1. Approve this API and mixed-target rule.
2. Implement migration 066 with backfill and constraints; no destructive alteration to migration 057.
3. Update repository read/write projection and HTTP allowlists in one coordinated change; preserve propertyIds compatibility for existing clients.
4. Update Local Admin picker and edit flow to use typed inventoryItems, while displaying legacy properties until all consumers are migrated.
5. Update audit before/after snapshots to include typed inventoryItems; keep actor, request ID, version and idempotency behavior.
6. Author unit/contract fixtures for legacy propertyIds mapping, project-only, multiple units, multiple projects, duplicate IDs, mixed target collision, non-showing rejection, unknown IDs, project/property FK mismatch, PATCH replace/omit semantics and audit projection.
7. Run no CI. PostgreSQL migration/FK/trigger acceptance and browser acceptance remain separate NOT_RUN gates until an explicitly approved environment exists.

### 13.6 Decisions still required

- Owner approval of the typed `inventoryItems` contract and the rule that a project target cannot coexist with unit targets from that same project in one event.
- Whether a showing must have at least one target or targetless appointments remain allowed. Proposed default: preserve targetless backend compatibility; UI labels it as a generic showing without a selected ЖК/unit.
- Whether selecting multiple project targets in one event is valid for real-world workflows. Proposed default: allow, matching current multi-property/multi-project behavior.
- Whether overall reaction should ever be recordable without a next task. Proposed default for this implementation: no change; retain mandatory nextTask.

## 14. Owner correction — apartment-only showings; multi-project shortlist — 2026-12-11

**This section supersedes the project-target union proposal in section 13 wherever they conflict.**

Owner clarified the actual sales workflow:

- KEY OS sells specific lots/apartments, not residential complexes as abstract visit targets. A showing without at least one concrete property/unit is invalid.
- A project/ЖК is contextual grouping derived from each selected property's canonical `project_id`; it is not a selectable showing target and there is no project-only visit mode.
- A showing may and should often include specific properties from several ЖК. Multi-project selection is strongly recommended as a way to present alternatives to the buyer. Do not constrain one event to one project.
- The existing `propertyIds[]` model already expresses this correctly: multiple specific property IDs; project identity/name is derived in read projection. The picker must make cross-project alternatives easy to select and visually group them by ЖК.
- Therefore do **not** add `type:'project'` inventory targets, do not create migration 066 for a project-only target relation, and do not invent a project-level showing row.
- Enforce at the Event Core domain boundary that a `showing` has at least one valid property ID on create and after a target-replacement PATCH. An omitted `propertyIds` on PATCH preserves existing links; an explicit empty array clears them and must be rejected for showings. Meetings remain unaffected.
- Keep current maximum of 20 unique property IDs unless a separately evidenced product requirement changes it. Validate all IDs exist; derive each property's project. Do not impose inventory availability or reservation locks; developer remains owner of booking.
- UI should label the selection as concrete apartments/units, group selected results by ЖК, and encourage alternatives across several ЖК. Do not offer a project-only selection mode. Availability remains informational and must not imply KEY OS can reserve.
- Existing attendance, event-level buyer reaction and per-property feedback remain the aggregates; no new project feedback subsystem is needed.

### Revised implementation path

1. Drop the proposed migration 066 and typed project/property union.
2. Keep migration 057 and existing `key_calendar_event_properties` as canonical relation.
3. Tighten Event Core create validation: showing requires at least one property; non-showing cannot carry property IDs.
4. Tighten PATCH semantics: if propertyIds is supplied for a showing, it must be a non-empty valid array; omission preserves current property links. Ensure no path can leave a scheduled showing targetless.
5. Update Local Admin picker copy/behavior to select concrete units across multiple ЖК, show ЖК grouping and selected count, and guide agents to add alternatives. Do not silently cap the user at one project.
6. Keep current property read projection and legacy `properties` response; no new `inventoryItems` field is required.
7. Author focused fixtures for targetless create rejection, explicit empty PATCH rejection, omission-preserves-targets, multiple units same ЖК, units across several ЖК, duplicate/unknown IDs, meeting unaffected, and audit consistency. Fixtures AUTHORED / NOT_RUN.
8. No CI or tests are run. PostgreSQL/browser acceptance remain NOT_RUN.

### Clarification still needed only if product wants it

The phrase describing multi-project selection as 'используется как кэВ' is preserved as owner wording; do not infer an expansion or encode an acronym until clarified. It does not change the unambiguous requirement: multiple ЖК are strongly recommended.

## 15. Apartment-only showing implementation pass — 2026-12-11

Implemented in source on the active feature branch:

- Event Core create now rejects a showing with an empty/missing `propertyIds` list using `showing_requires_property`, before opening the transaction. Existing unique UUID and max-20 validation remains.
- Event Core PATCH now rejects a showing when the effective target list is empty. Supplying `propertyIds: []` or `null` cannot clear the final lot; omitting the field preserves existing links. Existing terminal/freeze, optimistic version, audit and transaction rules remain.
- Local Admin create form validates at least one concrete lot before sending a showing.
- The showing picker groups both search results and selected lots by ЖК; supports multiple lots and multiple ЖК. The prompt explicitly recommends adding alternatives from several ЖК.
- Picker searches by ЖК name in addition to unit number, building and section. It no longer forces `status=available`; status is shown as informational context, consistent with developer-owned booking and the absence of KEY OS reservation authority.
- No schema/migration change. Existing `key_calendar_event_properties` and `propertyIds[]` remain canonical. No project-only target or migration 066.

Fixtures authored, not executed:

- `crm-calendar-event-availability.test.mjs`: targetless showing create rejection and PATCH clearing final property rejection.
- `real-estate-catalog-repository.test.mjs`: lot search by ЖК name with no implicit availability filter.

Status: source changes committed; fixtures AUTHORED / NOT_RUN. No CI, unit tests, PostgreSQL, browser, or deployment acceptance was run. Existing legacy targetless showings, if any, are not migrated or automatically rewritten; a later edit to such an event will require attaching a concrete lot before it can be saved.

### 15.1 Scope boundary and remaining UI gap

The informational all-status search behavior is scoped to the calendar showing picker only. Existing booking and buyer-shortlist pickers retain their `available` filter and prior labels/behavior. The Local Admin calendar edit action remains prompt-based and does not expose property-link editing; PATCH omission preserves links and server rejects a targetless showing, but repairing a legacy targetless event through the current UI is not yet supported. Add a dedicated edit-form/picker task before operational rollout.

### 15.2 Dedicated showing edit UI — implemented

- Replaced the prompt-only edit path for scheduled showings with a dedicated modal form. It edits title, start/end, status and the complete selected lot set.
- The editor initializes from the event's existing `properties[]`, groups the current and searchable lots by ЖК, permits adding/removing lots across multiple ЖК, and submits the full `propertyIds[]` replacement with `expectedVersion` and request ID.
- The UI rejects an empty selection. Event Core remains authoritative and atomically validates lot identities, replaces junction rows, increments event version, and writes before/after `propertyIds` into the audit event in the same transaction.
- Booking and buyer-shortlist picker behavior remains available-only; all-status informational search is limited to calendar showing and its editor.
- The editor refuses to open for completed/cancelled showings or once the scheduled start time has passed, matching the backend frozen-details boundary. Meeting edit flow remains unchanged apart from using local datetime formatting.

Additional fixture authored: multi-lot PATCH replacement returns the selected lot set and verifies audit before/after target IDs. AUTHORED / NOT_RUN. No CI, tests, PostgreSQL, browser, or deployment acceptance.

### 15.2 Dedicated showing edit UI — implemented

- Replaced the prompt-only edit path for scheduled showings with a dedicated modal form. It edits title, start/end, status and the complete selected lot set.
- The editor initializes from the event's existing `properties[]`, groups current and searchable lots by ЖК, permits adding/removing lots across multiple ЖК, and submits the full `propertyIds[]` replacement with `expectedVersion` and request ID.
- The UI rejects an empty selection. Event Core remains authoritative and atomically validates lot identities, replaces junction rows, increments event version, and writes before/after `propertyIds` into the audit event in the same transaction.
- Booking and buyer-shortlist picker behavior remains available-only; all-status informational search is limited to calendar showing and its editor.
- The editor refuses to open for completed/cancelled showings or once the scheduled start time has passed, matching the backend frozen-details boundary. Meeting edit flow remains separate.

Additional fixture authored: multi-lot PATCH replacement returns the selected lot set and verifies audit before/after target IDs. AUTHORED / NOT_RUN. No CI, tests, PostgreSQL, browser, or deployment acceptance.

### 15.2 Showing edit UI completed in source — 2026-12-11

- Calendar event click for an editable scheduled showing now opens a dedicated modal instead of prompt-only edits.
- Modal preloads the event's linked concrete lots, grouped by ЖК; supports adding/removing/replacing lots across projects and searches all inventory statuses with status shown as informational context.
- Modal edits title, date/time, status, location, description, attendees, and (manager only) responsible agent. PATCH sends `expectedVersion` and request ID; server remains authoritative for role, freeze, terminal-state, and target invariants.
- Save uses the existing PATCH path; property relation synchronization and before/after audit remain in Event Core. It does not reserve or change developer inventory.
- Completed/cancelled or already-started showings are not offered for editing in the calendar UI, consistent with the server freeze rules.
- Source inspection only. No browser interaction, tests, CI, or PostgreSQL acceptance executed.

### 15.3 Re-audit and status-label refinement — 2026-12-11

Section 15.1's statement that calendar editing remained prompt-only is historical and is superseded by 15.2. Re-fetch of current branch confirms the dedicated editor, click-handler routing, calendar `properties[]` projection, existing-property initialization, multi-ЖК picker, API PATCH, optimistic version check, and transactional before/after property-ID audit are present. The separate meeting prompt editor remains intentionally unchanged.

Inventory labels in the showing picker now render localized, explicitly catalog-qualified values (`В продаже (по данным каталога)`, `Забронирован (по данным каталога)`, `Продан (по данным каталога)`, `Снят с продажи (по данным каталога)`); unknown values fail closed to `Статус неизвестен`. This is informational only and does not imply a booking guarantee or freshness SLA.

Static source trace only. Existing multi-lot PATCH/audit fixture is AUTHORED / NOT_RUN. No CI, tests, PostgreSQL, browser, or deployment acceptance.

### 15.3 Post-end completion path and audit correction

Static end-to-end trace found that the editor is intentionally unavailable once a showing starts, while Event Core permits `status: completed` only after `ends_at`. The prior editor exposed a `completed` option but could never submit it successfully. There was no separate completion control in the calendar card, so the feedback/attendance workflow was unreachable for a normally elapsed showing.

Correction implemented:
- Calendar card now exposes **«Завершить показ»** only for a scheduled showing after its planned end and only to the manager or responsible agent according to the existing UI scope.
- It sends a status-only PATCH with `expectedVersion` and request ID. HTTP continues to require CSRF/mutation verification, `calendar.event.update`, and the additional `calendar.event.complete` action; repository applies the post-end guard, increments version, writes audit and commits transactionally.
- Removed the unreachable `completed` option from the pre-start details editor. Cancellation remains a separate selectable status before start.
- After completion, calendar reload exposes the existing attendance and per-property feedback controls.

Fixture authored for status-only completion after end, including returned lot links and audit status. AUTHORED / NOT_RUN. The exact deployed `authorizeAction` policy grants for manager/responsible agent were not independently resolved in this static pass; route fails closed if the action is not granted. CI/tests/PostgreSQL/browser/deployment acceptance remain NOT_RUN.

UI parity correction: calendar showing picker now enforces the existing 20-lot maximum before adding a selection, so the user receives immediate feedback rather than a server-side validation error on save. This applies to create and edit showing pickers only.

### 15.4 Calendar showing authorization audit — statically verified

The previously open `authorizeAction` question is resolved at source level. `server.mjs` composes `createEmployeeLoginRuntime`; that runtime creates `authorizeAction` with `createFirstSliceActionAuthorizer()`; `authz.mjs` supplies the immutable `KEY_OS_FIRST_SLICE_ACTION_POLICY`; `first-slice-crm-runtime.mjs` passes the runtime authorizer into `createCrmHttpHandler`.

Confirmed role matrix:

| Action | Agent | Manager | Admin |
|---|---:|---:|---:|
| `calendar.event.create` | yes | yes | no |
| `calendar.event.update` | yes | yes | no |
| `calendar.event.complete` | yes | yes | no |
| `calendar.event.cancel` | yes | yes | no |
| `calendar.event.assign` | no | yes | no |
| `calendar.event.attendance.record` | yes | yes | no |
| `calendar.event.attendance.correct` | no | yes | no |

Role capability is not record access. PATCH repository SQL scopes agent mutations to events whose lead is assigned to the agent or whose responsible agent is that user (with the existing meeting attendee/creator exception). For showings, the repository further requires an agent to be the responsible agent and the showing to remain scheduled for agent update; manager access is broader within the manager role. The UI completion control mirrors this: managers may resolve visible showings; agents see it only for their own responsible showings without an attendance result. The route checks both `calendar.event.update` and the transition-specific `calendar.event.complete`/`calendar.event.cancel` action, plus CSRF/mutation verification.

A role-policy fixture was extended to assert the calendar matrix explicitly. AUTHORED / NOT_RUN. Source configuration verified; runtime role scenarios and browser behavior remain unaccepted because tests/browser/CI were not run.
# KEY OS — project and property targets for calendar showings

## Status

**TECHNICAL DESIGN / OWNER DECISIONS REQUIRED — NOT IMPLEMENTED.**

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

## 5. Slot-conflict semantics — product decision required

Recommended conservative rule:

- Two property-specific appointments conflict only when they target the same property and their scheduled intervals overlap.
- A project-only appointment conflicts with any other scheduled showing targeting that project during an overlapping interval (including another project-only visit or a property-specific visit).
- A property-specific appointment conflicts with a project-only appointment for its parent project.
- Different properties in the same project may be shown concurrently when neither event includes a project-only target.
- Use half-open interval comparison: `existing.starts_at < requested.ends_at AND existing.ends_at > requested.starts_at`; adjacent appointments are allowed.
- Completed and cancelled events do not occupy a slot; current event is excluded during its own update.

Why this default: project-only is a broad target and should not be treated as unrelated to a specific unit in that same project. This is a conservative operational assumption, not a confirmed owner policy.

Concurrency design must serialize all appointments for the same project. Lock project rows in stable ID order for every target; then lock specific property rows in stable ID order. Confirm lock ordering against canonical booking and property status mutation paths before implementation. The overlap query must run as a separate statement after lock acquisition so a transaction that waited for the project lock sees the committed preceding appointment under READ COMMITTED. Do not claim concurrency safety without PostgreSQL race acceptance.

## 6. Availability and status policy

- Specific property target: preserve current rule that property status must equal `available` at scheduling/relink time.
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
| Same-property overlap | Victory validates active slots | KEY OS property-only overlap guard authored | Project-wide collision semantics pending |
| Project-only overlap | Not established by reviewed donor | Not represented | Product policy + implementation |
| Availability revalidation | KEY OS property guard + calendar warning | Property only | Project status policy/warning pending |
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

This document is based on static source inspection of the active feature branch. No source implementation, migration, test, database, browser or deployment change was made by this design pass. Tests and runtime acceptance are NOT_RUN. The project-only design remains NOT OWNER-APPROVED.

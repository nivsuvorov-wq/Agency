# KEY OS — post-showing follow-up: minimum operational slice

Date: 2026-12-12  
Status: implementation slice authored; static review only  
PR: #151

## Business rule

A completed real-estate showing must not silently disappear from the agent's work queue. The operational path is:

1. Appointment time passes: event is still scheduled → remind responsible agent/manager to complete the calendar event.
2. Event is completed but attendance result is empty → remind responsible agent/manager to record whether it was held, buyer no-show or not held for another reason.
3. Event is completed with `attendance_result='held'`, but no linked interaction exists → remind responsible agent/manager to record client reaction and create the next task.
4. The existing atomic interaction command stores the reaction in `key_interactions`, links it to the showing via `calendar_event_id`, creates the follow-up `key_tasks` row, and writes audit/outbox records in one transaction. This resolves the follow-up alert.

## Existing primitives reused

- `key_calendar_events`: appointment, purpose, responsible agent, calendar status and attendance result.
- `key_interactions`: post-showing client reaction, with nullable event link.
- `key_tasks`: next action, already created atomically with linked interaction.
- `key_notification_receipts`: read/unread state for the reminders.
- `crm-notification-repository.mjs`: query-driven reminders; no persisted workflow execution is needed.

No new table, aggregate, queue, scheduler, workflow node, or action-effect ledger is introduced.

## Implementation

Added three notification read-model queries to `crm-notification-repository.mjs`:

- `showing_awaiting_completion`: showing is still scheduled although `ends_at <= now()`.
- `showing_awaiting_attendance`: completed showing has no attendance result.
- `showing_awaiting_follow_up`: held showing has no linked interaction.

Managers see agency-wide reminders. Agents see reminders for showings where they are the event-time responsible agent. Notification keys are stable per event and step; after the step changes, the next reminder has a different key. Existing read receipts continue to work.

These are generated when the notification list is read/refreshed, not push notifications and not a background SLA timer.

## Explicit boundaries

- Calendar status `completed` is not treated as proof of attendance.
- Staff attendee responses are not buyer confirmation.
- Buyer no-show and other-not-held are recorded as attendance results; this slice does not automatically invent a recontact task for those outcomes.
- The linked post-showing interaction command is currently available to the event-time responsible agent and requires a next task assigned to that same agent. Manager on-behalf entry is not added here.
- The linked interaction's outcome vocabulary remains `interested`, `considering`, `not_interested`, `wants_another_showing`.
- One linked interaction per showing remains the canonical model.
- No analytics, inventory association, compensation KPI, automatic stage transition, booking or deal creation is added.

## Acceptance checks for a future runtime-authorized validation window

1. A past scheduled showing appears as awaiting completion.
2. Completing it without attendance result moves it to awaiting attendance.
3. Recording `held` moves it to awaiting follow-up.
4. Recording a linked reaction and creating its next task removes the follow-up reminder.
5. Recording `buyer_no_show` or `other_not_held` does not produce a false held-follow-up reminder.
6. Agent sees only their event-time responsible showings; manager sees agency-wide items.
7. Read receipts mark each event/step reminder independently.
8. Generic meeting events never appear in showing reminders.
9. No tests, Actions, runtime, database or deployment validation was run for this slice.

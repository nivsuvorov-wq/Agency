# KEY OS — showing permission matrix and state transitions (2026-12-12)

## Status

**IMPLEMENTED IN BRANCH FOR THE MINIMAL CRM SLICE — NOT RUNTIME-VERIFIED.** The calendar repository, HTTP commands and named action policy now implement the approved showing subset. Buyer confirmation, multi-inventory associations, manager-on-behalf reaction recording, UI and analytics remain deferred. See `docs/research/KEY_OS_SHOWING_IMPLEMENTATION_SLICE_2026-12-12.md`.

## 1. Findings in current implementation

Static inspection of current branch source:

- `crm-calendar-event-repository.mjs` accepts only active `agent|manager` principals.
- Event creation: an agent may create only for a lead currently assigned to them; manager may create for any existing lead. Creator is automatically added as an internal attendee.
- Current event listing: agents see events for currently owned leads or where they are attendees. Managers can filter by creator/attendee, but the query does not provide a complete manager-wide calendar view.
- Current event update: manager can update any event; an agent can update if currently lead owner, creator or attendee. An agent who did not create an event is blocked from changing status/attendees, but may still change event details/time. This is too broad for showing accountability.
- Employee attendee response (`accepted|declined`) is an internal staff response, not buyer confirmation or proof of attendance.
- Event update currently accepts any status in `scheduled|completed|cancelled` without enforcing a transition graph.
- `crm-http.mjs` validates browser mutation integrity, then calls calendar repository. Calendar writes do not currently use a named action authorization check comparable to task status actions.
- `crm-repository.mjs` interaction+task command requires the actor to be the current lead owner and assigns the next task to the actor. A historical showing owner may no longer own the lead after reassignment, so a linked showing outcome needs an event-based authorization exception without weakening generic interactions.
- Existing calendar updates use row lock + optimistic `expectedVersion`; audit records currently capture only status/version for update, not the full changed state.

## 2. Permission matrix for showing events

The matrix below is the proposed policy. Existing generic meeting behavior should remain compatible during the first migration unless a separate security review approves broader calendar cleanup.

| Action | Agent | Manager |
|---|---|---|
| View showing | If current lead owner, event-time responsible agent, or internal attendee | All showing events; optional filter by accountable agent |
| Create showing | Only for a lead currently assigned to self; responsible agent is self | For any accessible lead; select an active agent, defaulting to current lead owner only when that owner is an active agent |
| Assign/change responsible agent | No | Yes, only before appointment start; target must be active `agent` |
| Edit title/time/location/details | Only if event-time responsible agent and event is still scheduled; never by attendee/creator status alone | Yes, subject to state rules and audit |
| Manage internal attendees | No, except manager-defined workflow if later approved | Yes |
| Respond to internal invitation | Only own attendee row; accepted/declined | Same |
| Record first attendance result | Only event-time responsible agent; no-show/other-not-held only after appointment end | Yes |
| Correct an existing attendance result | No | Yes, with mandatory correction reason in audit |
| Record linked post-showing reaction | Event-time responsible agent for that event, even if lead has since been reassigned | Yes |
| Cancel/reschedule | Responsible agent before appointment starts; manager at any time | Yes; reschedule is cancel original + create new event |
| Reopen cancelled event | No | No; create a replacement event |
| Change completed showing back to scheduled | No | No; correction must not rewrite history; create a replacement event if appointment is genuinely rescheduled |

### Important distinctions

- Creator, event-time responsible agent, current lead owner, and internal attendees are four different concepts.
- Only event-time responsible agent is used for showing performance attribution.
- Creator and attendees do not gain edit or attendance authority merely because they created/attended the calendar record.
- Current lead owner may retain operational visibility to continue servicing the client, but must not inherit historical showing attribution.
- Manager-wide calendar visibility is necessary for management control. The current manager query is not sufficient; implement explicit manager scope rather than relying on creator/attendee filtering.
- Agent calendar visibility must include their event-time assigned showings after lead reassignment, otherwise they cannot close the operational loop. Do not expose unrelated agent calendars.

## 3. Named authorization checks

The current calendar HTTP routes only verify mutation-request integrity and then rely on repository scope. For the new showing commands, add named action checks in the HTTP adapter using the existing `authorizeAction` mechanism. Candidate action names:

- `calendar.event.create`
- `calendar.event.update`
- `calendar.event.assign`
- `calendar.event.attendance.record`
- `calendar.event.attendance.correct`
- `calendar.event.cancel`
- `calendar.event.respond`
- `crm.interaction.record` remains the interaction action if already used by the command adapter; confirm actual policy registration before coding.

These names are proposed identifiers, not claims that policy entries already exist. Resource context must include event ID and event purpose where applicable. Repository-level authorization and row locks remain mandatory; HTTP permission checks are not a substitute for scope validation. If the existing auth policy registry cannot express resource-aware constraints, extend it narrowly rather than bypassing it.

## 4. Showing state model

Keep two independent dimensions.

### Scheduling status (existing field)

- `scheduled`: appointment planned/upcoming.
- `completed`: appointment window is closed administratively; it does not prove that the client attended.
- `cancelled`: appointment cancelled; terminal.

For showing events, allowed transitions:

| Current | Next | Rule |
|---|---|---|
| scheduled | completed | After `ends_at`; manager or event-time responsible agent |
| scheduled | cancelled | Responsible agent before start, or manager |
| completed | completed | No scheduling transition; attendance may be resolved or corrected under separate rules |
| cancelled | — | Terminal; reschedule by creating a new event |
| completed | scheduled/cancelled | Forbidden; preserve history |

This graph applies to new showing events. Do not silently impose it on all legacy generic meetings in the same migration.

### Attendance result (new nullable field)

- `NULL`: unresolved/not yet entered.
- `held`: showing actually took place.
- `buyer_no_show`: buyer did not attend.
- `other_not_held`: appointment did not take place for another reason.

Rules:
1. Attendance result can be set only after the appointment end time and only when scheduling status is `completed`.
2. First resolution: `NULL → one allowed result`, by event-time responsible agent or manager.
3. Repeating the same result is idempotent.
4. Changing a resolved result is manager-only, requires a non-empty reason, increments event version and writes before/after + reason to append-only audit.
5. A cancelled event must always have null attendance result.
6. No result is inferred from elapsed time, internal attendee RSVP, creator, interaction existence, or calendar status.
7. Unresolved past completed events remain visible in an “awaiting result” operational queue and are excluded from held/no-show numerators and denominators until resolved.

### Client reaction (existing interaction outcome)

A reaction is separate from attendance:
- It can be entered only when attendance result is `held`.
- Controlled values: `interested`, `considering`, `not_interested`, `wants_another_showing`.
- No sentiment or probability score.
- One canonical linked reaction interaction per showing in the initial slice; task remains linked to that interaction using the existing `key_tasks.interaction_id`.
- A non-showing interaction keeps existing free-text outcome semantics.

## 5. Safe interaction authorization after lead reassignment

Extend the existing interaction+task command with optional `calendarEventId`.

When absent, preserve the current rule exactly: actor must own the lead at command time.

When present:
- lock lead and event in one transaction using a consistent lock order (lead then event, documented for all commands that touch both);
- validate event belongs to the same lead and contact, is a showing, is completed, has attendance result `held`, and has `responsible_agent_id = actorId`;
- authorize by event-time responsibility, not current lead ownership;
- require actor to be active;
- preserve current task assignment rule (task assigned to actor) unless a manager explicitly uses a separate approved assignment workflow;
- keep one canonical linked interaction per event, idempotency, task creation, audit and outbox writes atomic;
- manager may record/correct on behalf of the accountable agent only through explicit manager action and audit; do not make managers impersonate agents.

The event reference must not weaken generic interaction authorization or allow an agent to attach an unrelated event.

## 6. Audit/version contract

Every event update that changes purpose, responsible agent, schedule, status or attendance result must:
- lock the row;
- require `expectedVersion`;
- increment version exactly once;
- write meaningful before/after values to `key_audit_events`;
- include actor, request ID, event ID and reason for privileged corrections;
- update reminders transactionally when schedule or attendee recipients change.

Do not store notes, contact PII or buyer financial details in audit JSON. Attendance result, accountable agent ID, state transition and correction reason are operational metadata; avoid copying free-text client notes.

A responsible-agent reassignment is allowed only before appointment start. Once the appointment starts, the accountable agent is frozen for this event; any genuine change of appointment/agent is represented by cancelling the original and creating a replacement event. This makes the event row's responsible agent a reliable event-time attribution value without adding a second snapshot field. Append-only audit preserves all pre-start assignment changes. Do not permit post-start edits to accountable agent, even for convenience; any data repair must be a separately reviewed manager correction that preserves the original attribution evidence and cannot silently rewrite KPI history.

## 7. Implementation order

1. Confirmed design matrix and global manager calendar behavior are implemented in the branch.
2. Migration 054 adds purpose/responsible agent/attendance and composite interaction FK.
3. Calendar repository enforces resource scope, event-time accountability, transitions, versioned audit and reminder-safe attendee updates.
4. Named action checks are registered in `authz.mjs` and enforced by the HTTP adapter.
5. Existing interaction+task command accepts event-linked reaction with lead→event locking and held-showing authorization.
6. Calendar UI remains deferred until the server contract is reviewed and migration is deployed.
7. Operational analytics remain deferred until data capture coverage is measured. Inventory association remains a separate later slice.

## 8. Explicit non-goals and verification

No buyer RSVP; internal attendee response is not buyer confirmation. No showing aggregate/table/repository. No KPI targets or compensation effects. No causal conversion claims. No tests, GitHub Actions, runtime, DB migration, production DB access or deployment were performed.

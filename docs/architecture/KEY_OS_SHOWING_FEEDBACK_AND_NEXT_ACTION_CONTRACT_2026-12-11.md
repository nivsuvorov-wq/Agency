# KEY OS — showing feedback and next-action contract

**Date:** 2026-12-11  
**Status:** SOURCE IMPLEMENTED IN STACKED INTEGRATION BRANCH / NOT_RUNTIME_VERIFIED / INTERNAL_ONLY  
**Scope:** completed held showing → buyer reaction → next task  
**Canonical owner:** Event Core. Local Admin is a client/BFF only.

## 1. Decision

Reuse the existing `key_interactions` + `key_tasks` command path for the first showing-feedback increment. Do not add a table, migration, generic feedback subsystem or second timeline.

The integration branch now carries the showing-linked interaction command from the held-showing feedback slice together with the calendar, shortlist handoff and per-property feedback path. The command accepts `calendarEventId`, a constrained reaction, notes and a required next task; it retains actor-scoped idempotency and commits the interaction, task and audit records in one transaction.

The calendar card exposes the event-level form only when the authenticated agent is both the showing's responsible agent and the lead's current owner. It submits through the existing interaction route. Per-property feedback remains a separate, versioned record path for each linked property. Both paths reuse the existing calendar and interaction aggregates; neither creates a second showing or timeline subsystem.

## 2. Command contract

Local Admin submits to the existing route:

`POST /api/crm/leads/:leadId/interactions`

Payload:
- `calendarEventId`: required for showing feedback; exact showing ID from the selected calendar event.
- `channel`: `meeting`.
- `direction`: explicit `inbound | outbound | internal` selection.
- `outcome`: one of `interested | considering | not_interested | wants_another_showing`.
- `notes`: concise buyer impression, objections and property-specific remarks. The linked showing remains the source of the property IDs; do not duplicate or trust client-supplied property IDs.
- `occurredAt`: current timestamp.
- `idempotencyKey`: stable for a single form submission and retained on retry.
- `nextTask`: required title and due date; priority defaults to `normal`.

The route derives the actor from the authenticated principal. The lead ID comes from the route. Contact ID is resolved from the lead. Property IDs are read from the showing's canonical property links.

## 3. Preconditions and authorization

The command is available only to the active agent responsible for the showing. Event Core remains authoritative and verifies:
- lead, contact and showing identity match;
- event purpose is `showing`;
- event status is `completed`;
- attendance result is `held`;
- the showing window has ended;
- the authenticated actor is the responsible active agent;
- the named `interaction.record_and_followup` action is authorized;
- mutation request integrity/CSRF checks pass.

A manager may correct attendance under the separate correction policy but must not impersonate the responsible agent to submit buyer feedback.

No-show remains a separate event-linked recontact task. Never create a fabricated held-showing interaction for `buyer_no_show` or `other_not_held`.

## 4. Transaction and data guarantees

Reuse `createCrmRepository.recordInteractionAndCreateTask`:
1. Acquire actor-scoped idempotency lock.
2. Lock lead, then showing; recheck identity, attendance, responsible agent and elapsed window.
3. Insert `key_interactions` with `calendar_event_id`.
4. Insert the next `key_tasks` row linked to the interaction and showing.
5. Append interaction/task audit events and workflow outbox occurrences.
6. Commit atomically; any failure rolls back the full command.

Do not write feedback into attendance fields, overwrite the showing, or mutate the shortlist status as a substitute for an interaction. Timeline and immutable audit remain separate concepts.

## 5. UI acceptance

For a completed held showing, the responsible agent can:
- open “Зафиксировать впечатление и следующее действие” from the calendar event;
- select the buyer reaction;
- record what the buyer liked, objections and comments on the linked properties;
- set the next task and due date;
- submit once and receive a clear success/error result.

The action is hidden for other agents and managers. The form must retain its idempotency key on retry, prevent double submission, and refresh the calendar after success. No-show continues to expose only the existing recontact action.

## 6. Deliberate limitations

- The first increment stores property-specific remarks in the interaction notes, with the canonical property set derived from the showing. It does not create per-property structured ratings.
- Structured objection taxonomy, per-property preference records, and feedback analytics are deferred until the agency has agreed on the fields and reporting questions.
- Do not add a migration unless later acceptance proves the existing interaction aggregate cannot support the required reporting grain.

## 7. Verification boundary

Source implementation and contract tests are authored in the stacked integration branch. The event-level summary + next-task command and per-property reaction path have not been executed together. Node tests, GitHub Actions, disposable PostgreSQL, browser automation, workers and deployment have not been run. Runtime and production acceptance remain open.

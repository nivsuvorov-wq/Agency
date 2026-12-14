# KEY OS — showing feedback and next-action contract

**Date:** 2026-12-11  
**Status:** source implementation added in stacked candidate PR #185; NOT_RUNTIME_VERIFIED / INTERNAL_ONLY  
**Scope:** completed held showing → buyer reaction → next task  
**Canonical owner:** Event Core. Local Admin is a client/BFF only.

## 1. Decision

Reuse the existing `key_interactions` + `key_tasks` command path for the first showing-feedback increment. Do not add a table, migration, generic feedback subsystem or second timeline.

The existing command already supports a showing-linked interaction through `calendarEventId`, a constrained showing reaction, notes, a next task, actor-scoped idempotency, one transaction, audit events and workflow-outbox occurrences.

The generic lead interaction form remains unchanged and does not send `calendarEventId`. The stacked candidate adds a separate held-showing feedback form in the calendar view and extends the existing interaction command to accept an optional `calendarEventId`. This is source-wired in PR #185, not yet accepted in runtime.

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

Source implementation and contract tests are authored in stacked PR #185. They have not been executed. Do not claim runtime acceptance. GitHub Actions capacity is unavailable; disposable PostgreSQL, browser automation, workers and deployment have not been run. Runtime and production acceptance remain open.

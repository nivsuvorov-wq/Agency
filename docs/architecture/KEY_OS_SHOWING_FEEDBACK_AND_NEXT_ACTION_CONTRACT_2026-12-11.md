# KEY OS — showing feedback and next-action contract

**Date:** 2026-12-11  
**Status:** HISTORICAL IMPLEMENTATION CONTRACT / CURRENT MAIN NOT MOUNTED / PUBLIC repository / INTERNAL_PRODUCT / NOT_PRODUCTION_READY  
**Scope:** completed held showing → buyer reaction → next task  
**Canonical owner:** Event Core. Local Admin is a client/BFF only.

## 1. Decision

Reuse the existing `key_interactions` + `key_tasks` command path for the first showing-feedback increment. Do not add a table, migration, generic feedback subsystem or second timeline.

The target command contract is a showing-linked interaction through `calendarEventId`, a constrained showing reaction, notes, a next task, actor-scoped idempotency and one transaction. **Current-main correction (2026-12-24):** the main `crm-repository.mjs` does not yet accept or persist `calendarEventId`, the main `crm-http.mjs` interaction allowlist does not include it, and the active runtime does not mount showing-feedback routes. PR #187 adds the event-linked interaction/task behavior on an unmerged Draft branch.

The missing piece is the authenticated user workflow: the calendar currently records attendance and can create a no-show recontact task, but it does not offer a dedicated feedback action for a held showing. The generic lead interaction form does not send `calendarEventId`, so it cannot currently create the event-linked showing feedback record.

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

Source-only implementation. Do not run local tests, GitHub Actions, PostgreSQL, browser automation, workers or deployment during the current verification freeze. Record tests as authored/not-run only if they are actually added. Runtime and production acceptance remain open.


## Current-main and candidate reconciliation — 2026-12-24

This 2026-12-11 contract is a design baseline, not evidence that the feature is implemented on main. The original no-new-table/no-migration rule is superseded as a complete feedback model by the #187 candidate, which adds append-only versioned feedback for each exact property alongside the overall showing reaction/next-task command. These are complementary grains, not duplicate interactions.

Current main has no calendarEventId support in the CRM interaction command/HTTP allowlist, no showing-feedback HTTP routes/runtime wiring, and active migrations only 001–025. PR #187 is OPEN / DRAFT and unmerged; its workflow-trigger outbox publication remains deferred. PR #204 keeps the AP-01 attachment/calendar/showing migrations deferred. PR #196 is an overlapping BLOCKED / DIRTY alternative; #185 is superseded by #187.

Do not use the design's original statement that the existing command already supports calendarEventId as a current-main fact. Tests, PostgreSQL, browser, Actions and runtime acceptance remain NOT_RUN. Current product label: PUBLIC repository / INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

# Buyer flow + calendar integration — static review

Date: 2026-12-14
Repository: `nivsuvorov-wq/Agency`
Review branch: `integrate/showing-event-feedback-and-property-reactions-2026-12-14` (PR #196)
PR chain: #180 → #181 → #182 → #183 → #184 → #186 → #187 → #196; PR #196 ports the held-showing event-summary/next-task slice from sibling PR #185 into the #187 chain
Status: SOURCE WIRED IN STACKED CANDIDATE / RUNTIME UNVERIFIED

## Product boundary

The first release remains purchase-only. A buyer lead is the workflow root; developers and their residential projects/properties are catalogue supply. Calendar events may be created only for leads whose `request_type='purchase'`. A showing links one or more canonical catalogue properties. Calendar creation does not reserve inventory and does not create a developer booking.

## Current source path

1. Buyer Matching repository is composed by `first-slice-crm-runtime.mjs`.
2. `crm-http.mjs` exposes buyer requirement, matching, and shortlist routes, with named action checks and mutation verification.
3. Local Admin BFF has exact route/method/query allowlists for buyer matching and calendar routes. Mutations require the session cookie and CSRF token.
4. Local Admin buyer panel loads requirements, explainable suggestions, and shortlist; each shortlist item can hand off its lead/property IDs to a prefilled showing form in the separate lazy-loaded calendar view.
5. Calendar repository is composed in the same Event Core runtime with `scheduleReminders:false`.
6. Calendar HTTP endpoints and Local Admin proxy/UI are present in this stacked candidate. Calendar list queries include events overlapping the selected time range.
7. Calendar create locks and rechecks the lead, requires `request_type='purchase'`, and for showings validates active responsible agent and available canonical inventory rows.
8. A shortlist item can only satisfy the existing `presented` evidence check when the same lead/property has a completed showing with `attendance_result='held'`.
9. Showing feedback repository is composed in Event Core runtime. Agent-only HTTP routes read per-property feedback history and record versioned reactions after the responsible agent has a completed, held showing. The UI already exposes per-property reaction forms, correction reasons and history.
10. The event-level buyer reaction and next-task form is also wired from the calendar card. It submits the exact `calendarEventId` through the existing interaction command; Event Core rechecks lead/contact/showing identity, current lead ownership, responsible agent, completed/held state and elapsed window before atomically writing the interaction and next task. Per-property feedback remains separately versioned.

## Conservative workflow guard

The owner has not approved a complete shortlist status transition graph. The UI therefore displays existing statuses read-only, and the repository rejects any status change with `shortlist_status_transition_policy_not_approved`. This intentionally prevents invented transitions such as proposed → interested/rejected/removed. The existing active-requirement, inventory availability, and held-showing evidence checks remain in source for a future owner-approved transition policy.

This is a deliberate workflow gate, not a missing implementation to silently bypass.

## Calendar scope and behavior

- Agent list scope: assigned buyer leads, showings for which the agent is responsible, and events where the agent is an attendee.
- Manager list scope: agency-wide; optional assignee filter matches lead owner, showing responsible agent, creator, or attendee.
- Agent event creation is limited to assigned purchase leads; manager can create for agency purchase leads.
- Showing creation requires at least one property and revalidates canonical availability in the transaction.
- Event mutations use actor/request idempotency, payload hash comparison, and optimistic version checks.
- Attendance is recorded only after a completed showing's end time. A manager correction requires a reason and is blocked when downstream interactions/tasks already use the result.
- Attendee responses are limited to scheduled events and the authenticated attendee.
- Reminder enqueue is disabled by default; reminders, external calendar sync, recurring events, conflict detection, and automatic inventory reservation are not part of this MVP.

## Remaining integration/acceptance gaps

- Calendar migrations 028/030/032/033 are not active in the main manifest and have not been applied.
- PR #180 sparse migration runner is still a draft dependency; PRs #181–#184 are stacked drafts and must not be merged out of order.
- No Node.js tests, disposable PostgreSQL, browser/E2E, CI, or production acceptance has been run for this review branch.
- Buyer Matching's full matching SQL/JS parity and shortlist scenarios still require disposable PostgreSQL and Node acceptance.
- A complete shortlist status transition graph requires owner approval before any status-changing UI is re-enabled.
- Showing feedback migration 035 is prepared but not active in `migrations.manifest.json`; it depends on 028/030/032. No database has received it.
- The event-level summary + next-task slice from PR #185 was previously a sibling of the #186/#187 chain; PR #196 ports its runtime, HTTP, repository, UI and test changes into the #187 chain. This combined source has not been runtime-tested.
- Feedback writes create append-only audit events only. Workflow-trigger publication/outbox is deliberately deferred until the owner-approved trigger registry includes these event types; no automation is enabled.
- Reminder delivery and booking/commission workflows remain separate downstream work; held attendance and buyer reaction are evidence, not a booking or commission basis.

## Required acceptance sequence

1. Restore Actions capacity and run Event Core + Local Admin Node tests.
2. On disposable PostgreSQL only, apply active migrations 001–025 followed by 028/030/032/035 (and 033 only if separately approved) and verify ledger versions, constraints, indexes, rollback and idempotent rerun.
3. Run repository/API tests for assigned-agent vs manager scopes, purchase-only lead creation, multi-property showings, overlapping calendar range, optimistic concurrency, replay conflicts, held attendance, per-property feedback create/correction/replay, and shortlist evidence.
4. Verify shortlist-to-showing handoff preserves the selected buyer lead and catalogue property while still revalidating availability server-side.
5. Run browser acceptance across buyer requirement → matching → shortlist read → prefilled showing → held attendance → event-level buyer reaction + next task → per-property buyer reactions and correction history.
6. Verify the app does not imply inventory reservation, booking, commission, or reminder delivery.
7. Keep production untouched until separate security and deployment approval.

## Verification boundary

This document records static source inspection only. It is not evidence that tests passed or that the calendar is operational. No production service or database was accessed.

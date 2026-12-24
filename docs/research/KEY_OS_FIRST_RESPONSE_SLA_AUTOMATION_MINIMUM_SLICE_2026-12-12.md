# KEY OS — first-response SLA: minimum automation slice

Date: 2026-12-12  
Status: existing capability audit / implementation boundary  
Branch: `feature/key-os-workflow-steps-integrated`

## Decision

The first agency automation to use as the scope-control example is:

**When an assigned lead has no recorded outbound interaction after the manager-configured first-response threshold, show an unread in-app SLA alert to its responsible agent and to managers.**

This is an operational reminder, not an automatic client contact, task creation, lead reassignment or sales-stage transition.

## Existing KEY OS implementation

The behavior is already present in the current branch; this audit found it in existing code and did not add another implementation:

1. `crm-workflow-automation-repository.mjs`
   - manager controls `first_response` policy enabled state and threshold (1–10,080 minutes);
   - preview selects assigned leads whose `received_at` is older than the threshold and that have no outbound interaction.
2. `crm-notification-repository.mjs`
   - the notification list queries the same enabled policy and lead/interaction facts;
   - manager receives agency-wide candidates; agent receives candidates assigned to that agent;
   - notification key is stable for the lead and policy revision/threshold;
   - existing `key_notification_receipts` supplies read state;
   - the alert timestamp is the threshold-breach time (`received_at + threshold`).
3. `crm-workflow-policies` and canonical `key_interactions` are reused. No new aggregate, migration, queue, scheduler, action-effect ledger or provider adapter is required for this alert.

This is a dynamically evaluated notification read model: the alert appears when the notification list is read/refreshed and disappears from the current candidate set after an outbound interaction is recorded. It is not a background push, persisted workflow execution or external communication.

## Twenty donor comparison

Official Twenty workflow source provides reusable behavioral patterns:
- Delay action: `packages/twenty-server/src/modules/workflow/workflow-executor/workflow-actions/delay/delay.workflow-action.ts` returns a time wait/resume timestamp.
- If/Else action: `.../if-else/if-else.workflow-action.ts` evaluates grouped filters and chooses a branch.
- Find Records: `.../record-crud/find-records.workflow-action.ts` resolves typed record filters and executes a scoped record query.
- Logic Function action: `.../logic-function/logic-function.workflow-action.ts` invokes a registered server-side function exposed as a workflow action.

Twenty's generic graph can represent a delayed check and action. KEY OS does not need that graph for this single fixed SLA rule: it already has a bounded policy, a canonical query and an existing notification/read-receipt path. Recreating delay/branch/record-query/notification orchestration just to show this alert would add infrastructure without adding business value.

Twenty remains the donor when KEY OS later needs configurable multi-step workflows, not a reason to convert every fixed operational policy into a workflow graph.

## Boundaries and gaps

- This alert does not itself enforce a response SLA; it surfaces a candidate for human action.
- It does not prove that a call occurred; it only checks for a recorded outbound interaction.
- It does not distinguish an unanswered attempt from a successful conversation. That remains an interaction outcome/data-quality concern.
- It does not create a follow-up task or send email/messenger messages.
- It depends on all relevant lead intake paths writing canonical `key_leads.received_at` and all first-contact paths recording canonical outbound interactions. Manual lead creation is not proof of coverage for every future provider/import source.
- It is query-driven, not a real-time push. If operational use later demonstrates that users miss alerts, the next smallest step is a scheduled/durable notification delivery using the existing scheduler/queue and notification primitives—not a new workflow engine.
- Threshold edits change the notification key, intentionally making the new policy revision visible as a fresh alert.

## Acceptance checks for a future runtime-authorized validation window

1. Disabled policy yields no first-response alerts.
2. Assigned lead below threshold yields no alert.
3. Assigned lead beyond threshold with no outbound interaction appears for its agent and managers.
4. The same lead is not visible to another agent.
5. Recording an outbound interaction removes it from the current candidate list.
6. Read receipt marks the exact policy-revision alert read.
7. Changing threshold/revision creates the expected new alert identity.
8. The notification and preview candidate sets agree on lead eligibility.
9. Unassigned leads are excluded, matching the existing preview policy.
10. No test/Actions/runtime/DB validation was run for this checkpoint.

## Scope consequence for PR #151

Do not add a generic workflow node, delay executor, new SLA execution table, new notification store or action-effect ledger behavior for this use case. Keep the existing implementation. The custom workflow runtime should be justified by a different, concrete agency process that cannot be handled by the fixed policy + existing command/read-model primitives.


## Current-main implementation availability correction — 2026-12-24

This document's source-level design for a derived first-response SLA signal remains a useful proposal, but the claims that it is implemented in an existing notification inbox and that `key_notification_receipts` is an available active table are superseded for current main.

- `crm-notification-repository.mjs` exists as source but is not composed by `first-slice-crm-runtime.mjs`; `crm-http.mjs` has no notification read/receipt route; Local Admin BFF/server/app have no notification route or inbox UI.
- The active migration manifest 001–025 has no `key_notification_receipts` definition. The notification repository also queries calendar and workflow tables outside the active manifest (calendar 035/036 and workflow 032 are deferred).
- Consequently, the described dynamic alert, read receipt and notification/preview candidate-set agreement are not a current-main user-visible behavior. The existing `first_response` policy/preview source must not be conflated with an operational inbox.
- No email/push delivery is part of this design. The calendar reminder handler is a separate registered worker handler and only inserts into the deferred in-app reminder table; it is not an external delivery adapter.
- The current product remains PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Tests and runtime/DB/browser acceptance remain NOT_RUN.

Retain the design as a candidate specification; do not mark the SLA notification implemented or add a new notification store. No source, policy, route, schema or permission was changed.

# KEY OS V46.5 — Lead Assignment Decision Extraction

Status: **candidate pending browser QA; INTERNAL_ONLY**.  
Baseline: exact V46.4 Client Phone Duplicate Refactor Candidate.  
Scope: pure lead-assignment decision extraction only. No intentional business-rule change.

## Change

Added `keyResolvePrototypeLeadAssignment`, which resolves:

- whether a requested assignee is a valid active agent;
- whether to use explicit assignment or existing automatic load-based routing;
- the existing fallback to the current user when no eligible agent is available;
- the assignment reason recorded in the event payload.

`createClient` delegates this decision to the helper. State writes, first-task creation, schedule-conflict handling, event recording, marketing outcome emission, notifications, toast messages, and form closing remain in `createClient`.

## Compatibility preserved

- Explicit assignment is accepted only when the selected team member is active and has role `Агент`.
- Invalid or absent explicit assignment continues through `keySelectLeadAssignee`.
- Automatic selection continues to use current active-client load, capacity, preferred current user as a tie-breaker, then Russian name ordering.
- If no eligible agent exists, the current user remains the fallback.
- Event reason remains `explicit_assignment` or `lead_routing`.
- Explicit assignment continues to report `load: 0` and `atCapacity: false`, matching the prior behavior; this extraction does not reinterpret capacity for explicitly assigned leads.

## Regression coverage

Four scenario groups are asserted in the runtime smoke test:

1. A valid explicit agent takes precedence over automatic routing.
2. Automatic routing selects the available agent with lower active load.
3. A manager cannot be accepted as an explicit agent; routing falls back to an eligible agent.
4. The current user remains the fallback if no eligible agent exists.

The existing complete automated test suite remains enabled, including agent command red-team, workflow/lifecycle, voice, event-result-sheet and server ingress tests.

## Not covered / next gate

- No browser QA was performed.
- First-task creation and schedule-conflict behavior were not changed by this patch and still need dedicated regression tests before refactoring those paths.
- No server persistence, authentication/RBAC, multi-user consistency, backup/recovery or production integration was added.
- Do not use real client personal data. Release remains `INTERNAL_ONLY`.
- Preserve V45.9 separately as the rollback baseline; this archive does not overwrite it.

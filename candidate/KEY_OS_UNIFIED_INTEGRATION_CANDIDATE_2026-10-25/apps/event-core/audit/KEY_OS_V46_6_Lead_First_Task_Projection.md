# KEY OS V46.6 — Lead First-Task Projection Extraction

Status: **candidate; INTERNAL_ONLY**. Browser QA for this candidate has not been performed.  
Baseline: V46.5 Lead Assignment Decision Extraction Candidate, with V45.9 preserved separately as rollback baseline.

## Scope

Extracted construction of the first task for a new lead from `createClient` into the pure helper `keyBuildPrototypeLeadFirstTask`.

The helper projects the task object only. It does not write state, generate IDs, record events, resolve schedule conflicts, emit marketing outcomes, notify agents, close forms, or show toasts. Those operations remain in `createClient` in their existing order.

## Behavior preserved and covered

- First task remains linked to the newly created client (`clientId`) and assigned agent (`ownerId`).
- Task title, client label, selected time/date, assigned agent, priority, completion flags and Lead Engine marker remain present.
- Showing tasks retain `kind: "showing"`, a 60-minute end time and client label.
- Non-showing actions retain contact name and phone.
- Task retains the lead SLA due timestamp.
- A task dated today retains the `day: "today"` alias; other dates remain their date string.
- Existing task ID strategy (`"t" + Date.now()`) remains in `createClient`.
- State insertion and `TASK_CREATED` event recording remain in their previous order.
- Schedule conflict behavior remains outside the extracted helper and is covered separately.

## Regression checks added

`tests/test_lead_first_task_regression.cjs` adds:
- pure projection checks for showing and call tasks, including complete task shape and client/owner linkage;
- guard behavior for missing next action;
- schedule overlap and two-hour showing-buffer checks;
- checks that free-slot suggestions are conflict-free;
- checks that calls and completed tasks do not block showing slots;
- conflict-sheet metadata/message checks;
- source-level checks that `createClient` still delegates projection and preserves lifecycle ordering, selected time/date handling and deferred creation when a showing conflict exists.

## Validation run

- `npm run build` — PASS
- `npm test` — PASS
- Static analysis — 0 parser diagnostics, 0 unused locals/parameters
- Server ingress tests — 4/4 PASS
- First-task projection checks — PASS
- Showing conflict/free-slot regression checks — PASS
- ZIP integrity — must be verified on the final archive

No browser QA was performed for V46.6. Passing automated tests do not prove the full React UI behavior.

## Release gate and remaining risks

Remain `INTERNAL_ONLY`. Do not use real client personal data. The prototype still relies on localStorage and lacks production-grade server persistence, authentication/RBAC, multi-user consistency, backup/recovery guarantees, privacy/retention review and deployed integrations. Browser QA and production readiness review remain outstanding.

No change is made to V45.9 or the separately archived V46.5 candidate.

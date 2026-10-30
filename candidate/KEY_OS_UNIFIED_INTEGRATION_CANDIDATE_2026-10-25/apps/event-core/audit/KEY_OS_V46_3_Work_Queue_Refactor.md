# KEY OS V46.3 — Work Queue Projection Extraction

Status: **candidate pending validation; INTERNAL_ONLY**.

## Change
Extracted the existing work queue projection from `KlyuchCRMPrototype` into the pure helper `keyBuildPrototypeWorkQueue`. The helper receives tasks, eligible new leads, stalled clients, the demo date, and the existing time conversion function. The component still owns state, eligibility calculations, navigation, and rendering.

## Preserved behavior
- unfinished overdue tasks have priority 0;
- unfinished non-overdue tasks for today have priority 1;
- eligible new leads have priority 2;
- stalled clients have priority 3;
- task groups sort by time; client items sort after tasks within their priority;
- duplicate queue keys are removed after sorting;
- output is capped at 12 items.

## Regression checks added
- priority grouping and time ordering;
- duplicate task identifiers collapse to the first item after priority/time sorting;
- completed and non-today tasks are excluded;
- lead/stalled-client ordering;
- queue cap of 12 and stable retained order.

## Scope limits
No task state, business-event transitions, data contracts, persistence, or visual components were intentionally changed. This is not browser QA and not a production release. `localStorage` persistence, production authentication/RBAC, multi-user consistency, backup/recovery, deployed integrations, privacy/retention review, and production QA remain blockers. V45.9 remains the separate rollback baseline.

# KEY OS V46.4 — Architecture Inventory and Phone-Duplicate Helper Extraction

Status: **candidate pending validation; INTERNAL_ONLY**.  
Baseline: the exact V46.3 Work Queue Refactor Candidate archive.  
Scope: architecture inventory plus one pure helper extraction. No data contract or intended business rule change.

## 1. `KlyuchCRMPrototype` responsibility map

The active core source places `KlyuchCRMPrototype` at approximately lines 5134–7136 before assembly. The line numbers are an aid for this candidate and can shift as code changes.

| Area | Main responsibilities / entry points | Risk notes |
|---|---|---|
| App navigation and screen state | `tab`, `moreScreen`, sheet/form state; render selection | Many unrelated UI flags share one component state owner. |
| Persistent collections | `useKEYPrototypeCollectionV459` for tasks, calls, clients, docs, properties, key event ledger | Uses browser `localStorage`; not multi-user or production persistence. |
| Event ledger | `recordKEYEvent`, `keyEvents`, event creation for client/task/document flows | Must preserve event names and payload shapes. |
| External transaction bridge | `ingestKEYExternalTransactionEvent` and event/message listeners | Validation decision is extracted, but state writes, notifications, task creation and marketing outcomes remain coupled. |
| Inbound lead bridge | `ingestKEYInboundLead` and `key:lead` / message listener | Creates a client and delegates to existing lead creation; external provider is not production-connected. |
| Task and schedule workflow | `toggleDone`, `reschedule`, `openCallScheduler`, `scheduleCall`, schedule conflict handling | High behavioral risk: task completion can require a business-event result, not a simple boolean update. |
| Call workflow | `startCall`, `startCallFromDigits`, `endCall`, call return/fallback effect | Has browser lifecycle and timeout behavior; should not be moved as a whole without focused tests. |
| Client lifecycle | `saveClient`, `createClient`, assignment, lead context, first action/task, event recording, notifications | High-risk transaction-like flow with several side effects; extract only pure sub-decisions first. |
| Notifications and onboarding | notification open/close, morning welcome, onboarding and reminder state | UI and workflow state are interleaved. |
| Derived view data | `buildKEYSnapshot`, filtering and work-queue projection | Pure projections are the safest extraction candidates when contracts are fixed by tests. |

## 2. Hook-order warning

The component contains hook calls whose returned values are not bound, including an intentionally documented `useState(false)` near the component start, another `useState(null)` adjacent to the `slotConflict` declaration, and an ignored `useMemo(() => sortAgentTasks(tasks), [tasks])`. These are **not automatically removed**. Their origin and lifecycle must be established before any deletion or reordering because React hook order is positional.

## 3. V46.4 change

Extracted `keyHasDuplicatePrototypeClientPhone(clients, phone)` as a pure helper and changed `createClient` to call it. The helper preserves the existing behavior exactly:

- strips non-digits using the existing `digitsOnly` helper;
- does not flag an empty input;
- compares the last 10 digits;
- does not alter duplicate handling, toast copy, or client creation side effects.

The extraction intentionally does **not** change the underlying matching rule. A separate product decision would be required to change edge cases such as short phone numbers.

## 4. Regression coverage

Added five runtime assertions:

1. formatting variants match;
2. last-ten-digit compatibility remains;
3. a different number is not a duplicate;
4. empty input is not a duplicate;
5. empty client collection is not a duplicate.

Existing client filtering, work queue, external event, agent command, lifecycle, voice, event-result-sheet and server-ingress tests remain in the full test suite.

## 5. Validation and release criteria

- `npm run build` must pass and regenerate a manifest-matching bundle.
- `npm test` must pass in full.
- Browser QA remains unperformed in this iteration.
- V45.9 remains untouched as the rollback baseline.
- Historical release files and deferred modules remain present.
- Release status remains `INTERNAL_ONLY`; this refactor does not add production persistence, authentication/RBAC, multi-user consistency, backups/recovery, deployed integrations, privacy/retention review, or production QA.

## 6. Next recommended refactor

Do not decompose the full `createClient` flow yet. First add explicit tests around lead assignment and first-task creation, then consider extracting the pure lead-assignment decision from the component. Keep state setters, notifications, event recording and schedule-conflict UI inside the existing controller until their contracts are separately tested.

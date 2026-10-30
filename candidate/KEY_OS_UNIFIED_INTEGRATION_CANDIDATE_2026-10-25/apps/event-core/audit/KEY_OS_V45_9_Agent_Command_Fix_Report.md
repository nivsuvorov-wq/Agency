# KEY OS V45.9 — Agent Command Fix Report

Date: 2026-10-14  
Status: **INTERNAL_ONLY**  
Scope: agent command parsing and Event Core execution boundary

## Summary

Fixed the agent-command path while preserving the Event Core as the only authority for workflow projections. The first regression test was run against the unchanged release and failed at the first assertion: `Поставь этап 1` produced no extracted command. After the implementation, the dedicated regression suite and embedded red-team suite pass.

## Changes

1. **Unicode-aware Russian command parsing.** Replaced ASCII-style `\b` boundaries with Unicode letter/number boundaries for Cyrillic command forms.
2. **One-based spoken stage numbers.** `Поставь этап 1` resolves to `stageIndex = 0`; spoken stages 1–10 map to indices 0–9. Named stages map to the existing `KEY_STAGES` indices.
3. **Canonical event processing.** Agent stage, state, next-action, close/reopen and result commands are translated to Event Core inputs and passed through `processKEYEvent` plus `keyApplyEventToClient`.
4. **No workflow fallback writes.** Removed the direct-write fallback for `stage`, `state`, `nextAction`, `activeDeal` and similar workflow fields from the V32/V33 command execution path. Unsupported/invalid commands report `executed: false` and `reason: unsupported_or_invalid_command`.
5. **Legacy API adapter.** The older public `KEYAgentCommandLayer.apply/execute` path now delegates to canonical command handling rather than writing workflow fields directly.
6. **Quote and negation behavior.** Quoted client instructions are stripped from agent-command context; “не закрывай клиента” no longer becomes a reopen command. Client-originated inputs remain excluded by the V32 source gate.
7. **Regression gate.** Added `tests/test_agent_command_regression.cjs`; the embedded 12-case red-team suite now runs as part of the required runtime smoke test. The npm test script includes the new regression suite.
8. **Manifest integrity.** Updated component and release hashes/sizes for the rebuilt artifact.

## Verified results

Commands executed from the project directory:

```bash
python3 build/build.py
python3 tests/test_cleanup_integrity.py
node tests/test_v45_6.js
node tests/test_runtime_smoke.cjs
node tests/test_agent_command_regression.cjs
```

Results:

- Build and manifest integrity: PASS
- Cleanup/integrity tests: PASS
- V45.6 semantic tests: 12/12
- Runtime smoke: PASS
- Workflow scenarios: 3/3
- Full lifecycle checks: 27/27
- Object lifecycle assertions: 9/9
- Prototype repository assertions: 13/13
- Agent command red-team: 12/12
- Dedicated agent-command regression: PASS

Patched release SHA-256: `b05bc04732f3be9c9ab5e1ddaea7b18862ffe3571f48d34f537ea760d6f43d82`

## Important semantics

- Spoken `этап 1` is the first funnel stage and maps to `stageIndex = 0`.
- A close command is a terminal canonical `DEAL_LOST` event and results in `workflowState = closed`, `stageIndex = 9`; it cannot leave the client simultaneously marked as closed and on an active sales stage.
- `nextAction` is produced at the canonical projection boundary. The command may set an explicit action description/date; it does not directly mutate the workflow projection.
- Unsupported command types do not fall back to direct field mutation.

## Remaining limitations

This is not production readiness. The release gate remains `INTERNAL_ONLY` (score 58 in the existing gate). Server persistence, authentication/RBAC, production AI, complete property/client/deal lifecycle integration, and real browser/mobile/accessibility/API QA remain open blockers. Tests run here use the project's Node-based runtime harness and do not replace browser or deployment testing.

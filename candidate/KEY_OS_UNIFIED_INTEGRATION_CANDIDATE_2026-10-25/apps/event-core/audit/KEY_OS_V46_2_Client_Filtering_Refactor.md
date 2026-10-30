# KEY OS V46.2 — Client Filtering Extraction

Status: **automated checks passed; internal-only candidate**.

## Change
Extracted the client list filter and query matching from `KlyuchCRMPrototype` into the pure helper `keyFilterPrototypeClients`. The existing filter rules are preserved: `all`, `new` (stage 0), `showings` (stages 4 and 5), `stage:<number>`, case-insensitive trimmed search across name and phone, and the existing permissive fallback for unknown filter values. The UI now delegates to this helper.

## Regression coverage added
- default/all filter and stable ordering
- new-client filter
- showings stages
- explicit stage filter
- trimmed case-insensitive name query
- phone fragment query
- combined stage and text filters
- unknown-filter fallback compatibility

## Scope limits
No React state ownership, persistence, event processing, workflow rules, or client data contracts were changed intentionally. This is not browser QA and not a production release. `localStorage` persistence, production authentication/RBAC, multi-user consistency, backup/recovery, deployed integrations, privacy/retention review, and production QA remain blockers. V45.9 remains the separate rollback baseline.

## Validation result
- Reproducible build: PASS
- Component and release integrity: PASS
- Static analysis: PASS (0 parser diagnostics; 0 unused locals/parameters)
- Runtime smoke and client-filter regression assertions: PASS
- Agent command red-team: 12/12
- Object lifecycle: 9 assertions
- Prototype repository: 13 assertions
- Workflow tests: 3/3; lifecycle checks: 27/27
- Shared voice controller and event result sheet simulation: PASS
- Unsupported-browser voice fallback: PASS
- Server ingress tests: 4/4

Browser QA was not run as part of this refactor.

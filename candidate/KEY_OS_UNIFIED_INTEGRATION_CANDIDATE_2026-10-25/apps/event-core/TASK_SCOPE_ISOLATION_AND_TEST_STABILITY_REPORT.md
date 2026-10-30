# KEY OS V46.8 — Task Scope Isolation & Test Stability

Status: `INTERNAL_ONLY` — not approved for production.

## Changes in this iteration

- Added cross-agent isolation tests for lead lists and task lists. Each request must bind the authenticated agent UUID as the SQL scope parameter; tests assert separate principals produce separate scope values and that empty scoped results remain empty (no unscoped fallback).
- Kept the task and lead repository scope predicates inside SQL.
- No HTTP routes were added. The repositories remain not wired to a live authenticated API.
- No production or external database was accessed.

## Verification performed

- `cd server && npm test`: PASS, 33/33 tests.
- Root `npm test`: PASS in the latest run, including the 33 server tests, static analysis, runtime smoke, command regression, voice controller, event result sheet, voice intelligence, and cloud voice client.
- `npm run build`: PASS. Release integrity PASS. SHA-256: `32b1567e8da1e4f3a28f21c10c8ad976dbe596c6490569fc2fd8f9ee61df2802`.
- ZIP integrity checked after packaging.

## Known issues / limitations

1. Earlier full-suite runs exceeded the execution window. The issue did not reproduce in the latest full run; keep monitoring repeatability in CI instead of declaring the prior incident permanently resolved.
2. PostgreSQL acceptance tests were not run locally because Docker/PostgreSQL tooling is unavailable. CI configuration exists, but no remote CI result was observed in this environment. Do not claim database acceptance passed.
3. Auth primitives and scoped repositories are not yet wired into HTTP routes.
4. Access policy for managers, operations, administrators, team visibility, unassigned tasks, exports, and reassignment remains unapproved. Such roles stay denied by the current scoped repositories.
5. Production remains blocked pending real PostgreSQL acceptance, route-level authorization tests, backup/recovery verification, security/privacy review, and release QA.

## Next step

Continue with a route integration design that requires an injected trusted session resolver and authoritative user lookup, while keeping all routes disabled until the owner-approved access policy is recorded. Before route implementation, add integration tests that attempt cross-agent access by list, direct ID, status update, and related-contact lookup.

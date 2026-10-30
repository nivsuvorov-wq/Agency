# KEY OS V46.8 — Object-Level Authorization Hardening

**Status:** `INTERNAL_ONLY`. Candidate only; not approved for production.

## Changes in this candidate

- Added `requireResourceAccess` to `server/src/authz.mjs`.
- The helper validates the authenticated principal and requires an application-owned authoritative access checker.
- Access is denied if the checker is missing, returns anything other than literal `true`, throws, or receives malformed resource parameters.
- The checker receives a frozen request with actor ID and requested resource/action. It must query trusted server-side data; it must not trust client-supplied ownership/team metadata.
- Added focused tests for allow, deny, missing checker, malformed resource, inactive principal and access-store failure.
- CI workflow is configured for root regression/build and PostgreSQL acceptance against a disposable PostgreSQL 16 service.

## Verification performed in this environment

- `node --test server/tests/authz.test.mjs server/tests/crm-repository.test.mjs`: **11/11 passed**.
- Full root `npm test`: **passed on rerun**. The suite initially exceeded a 45-second timeout at `tests/test_event_result_sheet.cjs`; a subsequent full run completed successfully. All 23 server tests passed, and voice-intelligence/cloud-voice client checks passed. The initial stall did not reproduce; CI should continue monitoring test duration.
- `npm run build`: **passed**. Component integrity and release integrity passed.
- Release artifact SHA-256: `32b1567e8da1e4f3a28f21c10c8ad976dbe596c6490569fc2fd8f9ee61df2802`.
- PostgreSQL acceptance tests: **not run locally**. Docker and `psql` are not available in this environment. The workflow is configured but no CI execution/result is available in this session, so integration acceptance remains unverified.

## Important limitations

- The helper is not wired into HTTP CRM routes.
- The session resolver remains an integration contract: the host application must supply a trusted server-side session verifier and authoritative user lookup.
- No business policy for agent/team/client visibility has been approved. The helper deliberately does not invent one.
- No production data should be used until resource-scope policy, session integration, PostgreSQL acceptance, backup/recovery, privacy/security review and production QA are independently accepted.

## Next gate

1. Obtain and review the actual PostgreSQL CI logs/results.
2. Approve an explicit record-visibility matrix (agent, manager, operations, admin) before wiring CRM endpoints.
3. Implement repository-level resource-scope queries and negative tests for cross-agent access.
4. Verify backup/recovery and privacy/security controls before any production pilot.

## Follow-up work in the updated candidate

- Added explicit CI job time limits (15 minutes for unit/regression/build and 10 minutes for PostgreSQL acceptance) so a stalled job cannot run indefinitely.
- Added `CRM_RESOURCE_SCOPE_DESIGN_DRAFT.md`, a non-approved decision draft documenting current schema limitations, a conservative baseline to discuss, open business decisions, and acceptance criteria. It does not enable routes or impose the proposed role policy in code.

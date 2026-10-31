# KEY OS manager lead-read candidate import — 2026-10-31

## Status
- Release status: INTERNAL_ONLY
- Branch: `integration/manager-lead-read-auth-2026-10-31`
- Base: current main, including the owner-approved task visibility implementation and isolated PostgreSQL session proof.
- This candidate has a new versioned archive and SHA-256 manifest; earlier versioned archives remain preserved.

## Owner-approved access boundary implemented
- Agents can list/read only leads currently assigned to them, including direct-ID reads.
- Managers can list/read all leads within this single agency, including unassigned leads.
- Manager lead read access does not imply CRM write, assignment, contact or general task permissions.
- General task reads remain agent-scoped by the approved task executor OR current lead owner predicate.
- General contact reads remain scoped through at least one lead assigned to the requesting agent.
- Admin and operations receive no data access by role name alone.

## Authentication outage behavior
- Invalid/revoked/malformed sessions and disabled/unknown users remain 401.
- Session provider, user-store or object-authorization dependency failures return a generic 503.
- Error responses do not expose database connection details, secrets or dependency messages.

## Verification coverage
- Unit tests for manager/agent lead scope, direct-ID isolation, cursor pagination and role denial.
- HTTP tests for manager-wide lead read and explicit denial of manager task/contact reads.
- Auth tests distinguish invalid credentials from dependency outages.
- PostgreSQL 16 acceptance verifies two-agent lead isolation, manager visibility of all agency leads including the unassigned queue, shared-contact/task visibility rules, and existing migration/transaction checks.
- Session resolver integration tests verify trusted server-side principal resolution and generic 503 behavior.

## Boundaries
- Candidate only; CRM HTTP routes remain unmounted.
- No login/password verification, token issuance/rotation, logout endpoint, cookie middleware, CSRF/Origin protection, MFA or account recovery are implemented by this change.
- No production migrations, real client data, deployment or live CRM traffic.
- D-01 canonical backend selection remains open; this is a verified candidate integration, not an owner decision to activate Event Core as the production backend.
- Manager lead assignment/reassignment and atomic per-task handoff are separate; see issue #34 and the merged command contract.
- Task recipient role eligibility remains open; active agents only is a safe proposal, not an owner-approved rule.

The exact archive SHA-256 is stored in `KEY_OS_CANDIDATE_MANAGER_LEAD_READ_2026-10-31.sha256`.

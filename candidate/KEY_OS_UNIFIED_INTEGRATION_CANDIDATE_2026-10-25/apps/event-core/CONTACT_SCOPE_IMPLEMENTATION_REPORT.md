# KEY OS V46.8 — Contact Read Scope

Date: 2026-10-21  
Status: `INTERNAL_ONLY`; production release remains prohibited.

## Objective

Add a conservative contact-detail read without creating a global contact directory or search surface. An agent may read contact details only when at least one lead for that contact is explicitly assigned to the agent.

## Implemented

- Added `server/src/contact-scope-repository.mjs`.
- SQL requires `EXISTS` over `key_leads` where `contact_id` matches and `responsible_user_id` equals the trusted principal's ID.
- Response fields are limited to `id`, `name`, `phone`, `email`, `created_at`, and `updated_at`. `first_touch`, `last_paid_touch`, raw metadata, and other fields are omitted.
- Added `GET /api/crm/contacts/:id` to the unmounted CRM HTTP handler. No contact list or search route is enabled.
- Contact repository dependency is optional in the route factory; if not injected, contact detail fails closed with `404`.
- Extended PostgreSQL acceptance harness to verify visible contact details for the assigned agent and no record for a second agent.
- Updated README and acceptance checklist.

## Verification

- Server test suite: **46/46 passed**.
- Root `npm test`: **exit code 0**; root regression suites and all 46 server tests passed.
- `npm run build`: **PASS**; component and release integrity passed.
- Release output SHA-256: `32b1567e8da1e4f3a28f21c10c8ad976dbe596c6490569fc2fd8f9ee61df2802`.
- PostgreSQL acceptance: **NOT RUN**. `docker`, `psql`, and `pg_isready` are not available in this environment. Unit tests and SQL-shape assertions do not prove behavior on a real PostgreSQL server.

## Deliberate limitations

- No contact listing, global search, export, mutation, or ownership/team transfer is implemented.
- This policy is a conservative technical default for the candidate, not an approval for managers/operations/admin access.
- A shared contact associated with leads assigned to multiple agents is readable by each of those assigned agents. Whether this is the intended confidentiality model needs owner confirmation before production.
- The route factory remains unmounted; no real host session adapter has been verified.
- CSRF/origin policy, production rate limiting, and end-to-end HTTP-to-PostgreSQL tests remain open.

## Release decision

Remain `INTERNAL_ONLY`. Do not mount routes or deploy migrations to production until real session integration, approved access policy (including shared contacts), live PostgreSQL acceptance, privacy/security review, audit controls, and production QA are complete.

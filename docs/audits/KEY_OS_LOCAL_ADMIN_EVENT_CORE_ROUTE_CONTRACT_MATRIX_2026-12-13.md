# Local Admin ↔ Event Core HTTP Route Contract Matrix

**Date:** 2026-12-13  
**Status:** STATIC SOURCE REVIEW / NOT RUNTIME ACCEPTANCE  
**Scope:** Current default-branch source for Local Admin authenticated workspace, BFF proxy allowlist and Event Core CRM HTTP handler.  
**Release boundary:** INTERNAL_ONLY / NOT PRODUCTION APPROVED.

## 1. Executive result

The nine direct authenticated-workspace `crmRequest()` call sites found in `apps/local-admin/public/app.js` currently map to routes and methods admitted by the BFF proxy. The core first-slice calls are:

- `GET /api/crm/me`
- `GET /api/crm/leads?limit=50`
- `GET /api/crm/agents?limit=100`
- `GET /api/crm/tasks?limit=50`
- `PATCH /api/crm/tasks/:taskId/status`
- `GET /api/crm/leads/:leadId/assignment`
- `POST /api/crm/leads/:leadId/assignment`
- `POST /api/crm/leads`
- `POST /api/crm/leads/:leadId/interactions`

This is a narrower and more accurate finding than treating every legacy/demo UI route as an authenticated CRM call. Local Admin has two distinct modes: `EVENT_CORE_AUTH` and `LOCAL_DEMO_ONLY`. When the Event Core proxy is configured, the legacy local-demo API returns `demo_api_disabled`; the CRM workspace uses its own authenticated request helper.

## 2. BFF route allowlist

| Route | Allowed methods | Query keys | UI caller found |
|---|---|---|---|
| `/api/crm/me` | GET | none | Yes |
| `/api/crm/agents` | GET | limit | Yes |
| `/api/crm/leads` | GET, POST | limit, before | Yes |
| `/api/crm/leads/:uuid` | GET | none | No direct call found |
| `/api/crm/leads/:uuid/assignment` | GET, POST | none | Yes |
| `/api/crm/leads/:uuid/interactions` | POST | none | Yes |
| `/api/crm/tasks` | GET | limit, before | Yes |
| `/api/crm/tasks/:uuid` | GET | none | No direct call found |
| `/api/crm/tasks/:uuid/status` | PATCH | none | Yes |

BFF rejects unknown paths with 404, disallowed methods with 405, unsupported/duplicate query parameters with 400, unauthenticated CRM calls with 401, and mutating CRM calls without a valid CSRF token with 403. Mutations require an object body and are size-limited.

## 3. Event Core handler coverage

The current `crm-http.mjs` handler recognizes `/api/crm/me`, `/api/crm/agents`, leads, tasks and contacts. It implements the first-slice lead/task routes above, with principal-derived identity, role checks and mutation verification.

Additional source-level observations:

- `GET /api/crm/contacts/:id` exists in Event Core, but the BFF does not expose it and no direct authenticated-workspace caller was found. This is a deliberate least-privilege boundary unless/until a UI use case is approved.
- `/api/crm/contacts` collection GET is not implemented as a list route; it returns not found.
- The BFF and Event Core do not expose broad write access to contacts or arbitrary CRM resources.
- The BFF is not to be expanded merely to make a dormant UI control appear functional.

## 4. Authentication, cookie, CSRF and Origin contract

Source review confirms:

- BFF forwards the session cookie without persisting it.
- BFF forwards a syntactically valid `x-csrf-token` for mutation requests.
- Browser Origin is not trusted as the upstream Origin; BFF sends the configured exact Event Core HTTPS origin.
- Redirects are manual; responses are bounded.
- CRM routes require a session cookie; CRM mutations additionally require CSRF.
- The session cookie attributes are set by the Event Core auth response and preserved through the BFF response path.

This is source evidence only. It does not prove browser cookie acceptance, proxy/TLS deployment behavior, CSRF lifecycle, or session revocation against a live server.

## 5. MFA allowlist correction

A source mismatch was found: the BFF previously allowlisted three MFA endpoints (`enrollment/start`, `enrollment/confirm`, and `verify`) even though the current owner-approved first-slice policy defers MFA for every role.

Corrective change committed:

- `AUTH_ROUTES` now exposes only `POST /api/auth/login`.
- Proxy contract tests now verify password login forwarding and assert all three MFA routes return 404 without contacting Event Core.

This aligns the BFF surface with the deferred-MFA policy. It does not activate MFA or create optional enrollment in this release.

## 6. Required follow-up before widening scope

1. Add a single source-derived route inventory test that compares every authenticated UI caller with the BFF allowlist and Event Core handler.
2. Add payload/response schema assertions for lead creation, assignment, interaction creation and task status transitions.
3. Add a full HTTP acceptance path with real auth runtime and CRM runtime, then PostgreSQL acceptance in the isolated PG16 target.
4. Keep dormant/unsupported controls hidden or explicitly unavailable; do not broaden BFF methods without approved product scope, role policy, CSRF, audit and repository enforcement.
5. Keep contacts detail, notifications, saved views, automation, attachments, catalog, buyer matching, deals and KPI mutations outside the first-slice allowlist until individually accepted.

## 7. Evidence boundary

- Static source inspection only; no tests were executed in this review.
- The updated BFF test specifications are **AUTHORED / NOT RUN**.
- GitHub Actions remain unavailable due to the exhausted monthly quota.
- No Local Admin browser session, Event Core HTTP server, PostgreSQL database, deployment, secrets or production configuration were touched.
- No runtime, browser, PostgreSQL, TLS/proxy or production acceptance is claimed.

**Release status: INTERNAL_ONLY / NOT PRODUCTION APPROVED.**

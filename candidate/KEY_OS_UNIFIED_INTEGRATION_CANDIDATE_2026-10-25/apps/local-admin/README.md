# KEY OS Local Admin — localhost sandbox

**Status: `INTERNAL_ONLY`. Local development harness with two mutually exclusive runtime modes.** `LOCAL_DEMO_ONLY` uses synthetic JSON data; `EVENT_CORE_AUTH` uses the same-origin Local Admin BFF to call the canonical Event Core authentication and CRM APIs. Neither mode is production-connected or approved for real client data. This candidate does not modify the V45.9/V46.8 baselines.

## What is included

- Responsive admin UI: overview, leads, tasks, external-event ledger and local audit log.
- Node.js built-in HTTP backend; no external runtime dependencies required.
- Synthetic demo records only (`data/seed.json`). First run copies seed data into `data/dev-store.json`.
- JSON API for local CRUD-like test workflows, task scheduling/status transitions, event ingestion and deduplication.
- Serialized write queue and atomic file replacement for the local JSON store. This is not a substitute for PostgreSQL transactions.
- Loopback-only binding by default (`127.0.0.1`), Host/Origin checks, JSON body limit, CSP and other baseline security headers.
- Automated tests for UI availability, validation, event replay/deduplication, task transitions, local-only guardrails and persistence.

## Requirements

- Node.js 20 or newer.
- No `npm install` is needed: runtime uses only Node.js built-in modules.

## Run locally

### macOS / Linux

```bash
cd KEY_OS_LOCAL_ADMIN_2026-10-22
npm start
```

### Windows PowerShell

```powershell
cd KEY_OS_LOCAL_ADMIN_2026-10-22
npm start
```

Open <http://127.0.0.1:4173>. Stop with `Ctrl+C`.

Optional local port override: `PORT=4180 npm start` (PowerShell: `$env:PORT=4180; npm start`). The server refuses to bind to non-loopback hosts. Do not expose it through a tunnel or reverse proxy.

## Run tests

```bash
npm test
```

Tests use an isolated temporary data file and do not alter `data/dev-store.json`.

## API contract

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/health` | Liveness and local-only mode |
| GET | `/api/dashboard` | Counts and recent audit entries |
| GET | `/api/leads` | List synthetic leads |
| POST | `/api/leads` | Create a synthetic lead (`name` and phone or email required) |
| PATCH | `/api/leads/:id` | Change status or assignee |
| GET | `/api/tasks` | List tasks |
| POST | `/api/tasks` | Create task; absent due date remains `unscheduled` |
| PATCH | `/api/tasks/:id` | Change status or due date |
| GET | `/api/events` | List event ledger |
| POST | `/api/events/ingest` | Accept event; duplicate key is provider + external ID + type |
| GET | `/api/audit` | Read local audit entries |

List endpoints return `{ items, page }` with keyset pagination (`limit` defaults to 50; accepted range 1–100). Use the returned `page.nextCursor` as the `cursor` query parameter to load the next page. Unsupported list query parameters fail with `400 unsupported_filter`. The local UI includes “load more” controls; search and status filters only cover records loaded so far.

POST/PATCH JSON payloads are limited to 64 KiB and must be JSON objects. Invalid requests return structured error codes. Task due dates sent through the API must include an explicit timezone (for example, an ISO timestamp ending in `Z` or `+03:00`) so machines do not interpret the same payload differently. Event replay increments `deliveryCount` on the existing ledger entry rather than creating a second one.

## Storage and privacy

- `data/seed.json` is version-controlled synthetic fixture data.
- `data/dev-store.json` is generated local state and is ignored by Git.
- Do not enter real names, phone numbers, email addresses, client needs, financial details, or other personal data.
- The local audit is mutable JSON and is not a tamper-proof audit trail.
- `LOCAL_DEMO_ONLY` has no login and is a single-developer synthetic-data harness. `EVENT_CORE_AUTH` uses Event Core employee login/MFA and server-side sessions through the BFF. Both modes are loopback-only; do not make either network-accessible.

## Important limitations

1. This is a local UI/API sandbox, not the production KEY OS backend.
2. JSON persistence is suitable only for one local developer process. It is not a multi-user database, not cross-process-safe, and not the final persistence architecture.
3. In `LOCAL_DEMO_ONLY`, PostgreSQL migrations and the transactional repositories are not started. In `EVENT_CORE_AUTH`, Event Core owns PostgreSQL and transactional CRM writes; its database, migrations, secrets and acceptance gates must be configured and verified separately before any use beyond local synthetic testing.
4. The optional Event Core BFF integration is a local candidate path only. Form-provider, analytics, voice-transcription and other external integrations are not thereby approved or enabled.
5. Do not use the local test harness as evidence that PostgreSQL concurrency, authorization, or production security has passed.

## Next gates

1. Validate UI and API flows manually on localhost.
2. Add explicit API contract tests for all intended test scenarios.
3. Start PostgreSQL in a disposable environment and run the existing transactional acceptance suite.
4. Design a documented adapter boundary between the admin UI and the PostgreSQL API before connecting the two.
5. Only after that, decide how real KEY OS authentication/session and organization scoping will be wired. Production remains prohibited until the existing release blockers are cleared.

## Architecture and future acceptance

- [`docs/ARCHITECTURE_AND_ACCEPTANCE.md`](docs/ARCHITECTURE_AND_ACCEPTANCE.md) — current module map, API/domain invariants, local storage limitations, future laptop QA checklist, and release gates.
- [`docs/REPOSITORY_CONTRACT.md`](docs/REPOSITORY_CONTRACT.md) — explicit repository operations, optimistic concurrency rules, PostgreSQL transaction boundaries, and acceptance criteria.

These documents are design and acceptance aids, not evidence of production readiness.

## Подготовка к росту команды

Архитектурный план масштабирования до 10–50 агентов: [`docs/SCALING_BLUEPRINT.md`](docs/SCALING_BLUEPRINT.md). Черновик будущей схемы PostgreSQL: [`docs/db/migrations/001_team_scaling_schema_draft.sql`](docs/db/migrations/001_team_scaling_schema_draft.sql).

**Важно:** схема SQL — только проектный черновик; она не запускалась на PostgreSQL и не предназначена для применения к рабочей базе. Текущая админка остаётся однопользовательским localhost-прототипом без авторизации и гарантий многопроцессной конкурентности. Не вводите реальные данные клиентов и не публикуйте сервер в сети.

## Масштабирование команды и доступ к лидам

Предварительно выбрано направление: агент видит только назначенные ему лиды; переназначать лид может только руководитель или администратор. См. `docs/decisions/ACCESS_POLICY_PRELIMINARY.md` и `docs/SCALING_BLUEPRINT.md`.

Это пока проектное требование, а не реализованная функция: у локального прототипа нет аутентификации и серверной авторизации. Не используйте реальные данные клиентов и не публикуйте прототип в сеть.

## Application architecture

- `src/server.mjs` — loopback-only HTTP transport and response mapping.
- `src/application/key-os-service.mjs` — application use cases and current domain validation.
- `src/repositories/local-json-repository.mjs` — local development repository adapter.
- `src/store.mjs` — serialized JSON persistence implementation.


### PostgreSQL adapter draft (not active in Local Demo mode)

A draft SQL adapter is available at `src/repositories/postgres-repository.mjs`. The HTTP server still uses local JSON storage. The adapter requires a trusted organization UUID and a `pg.Pool`-compatible pool; it is not safe to wire into shared use before authentication/session, actor context, assignee UUID mapping, migrations, and real PostgreSQL acceptance tests are complete. See `docs/REPOSITORY_CONTRACT.md`.

The internal migration helper is opt-in only: install dependencies, set `KEY_DATABASE_URL` to a disposable development database, then set `KEY_ALLOW_INTERNAL_MIGRATIONS=1` and run `npm run db:migrate:internal`. Each migration SQL file and its history row are committed in one transaction; migration files must not contain their own `BEGIN`/`COMMIT`. **Do not use production credentials or a production database.** Migration execution has not been verified in this environment.

## Authentication design status (2026-10-23)

The selected direction is internal email+password accounts with server-side sessions. The target design, threat model and acceptance checklist are in `docs/security/AUTHENTICATION_ARCHITECTURE_DRAFT.md`, `docs/security/AUTHENTICATION_THREAT_MODEL.md` and `docs/security/AUTHENTICATION_ACCEPTANCE_CHECKLIST.md`. The isolated branch now also contains additive draft migration `docs/db/migrations/002_auth_credentials_sessions_draft.sql` for password-hash metadata and server-side sessions. The migration is not executed/verified against PostgreSQL, and authentication is not implemented or connected to the HTTP runtime. The current Local JSON prototype remains loopback-only and synthetic-data-only. Do not use production credentials or real client data; `INTERNAL_ONLY` remains in force.


## Tool execution safety

`docs/operations/TOOL_EXECUTION_POLICY.md` documents the circuit-breaker policy for tool rate-limit failures. `scripts/verify-artifact.sh` checks that a generated artifact exists and validates ZIP integrity and SHA-256 before it is shared.


## Event Core authentication mode (local MVP)

The Local Admin can run in one of two mutually exclusive modes:

- **Demo mode** (default): the existing synthetic JSON sandbox. It is not authenticated and must never contain real client data.
- **Event Core auth mode**: enabled only when both `KEY_EVENT_CORE_URL` and `KEY_EVENT_CORE_ORIGIN` are set. In this mode the JSON repository is not initialized, demo API routes return `404 demo_api_disabled`, and only the explicit password/MFA and CRM allowlists are proxied to Event Core.

Example local environment:

```bash
KEY_EVENT_CORE_URL=http://127.0.0.1:8787
KEY_EVENT_CORE_ORIGIN=https://crm.local
npm start
```

Open the Local Admin using `http://localhost:4173`. The Event Core process must already be running on the loopback address. Its `KEY_OS_ALLOWED_ORIGINS` must include the exact value configured in `KEY_EVENT_CORE_ORIGIN`. The Local Admin bridge replaces the browser's loopback Origin with this explicitly configured Event Core origin; it does not trust or forward arbitrary browser Origin values. The upstream URL is restricted to loopback HTTP(S), and redirects are not followed.

The bridge forwards a strict allowlist:

- `POST /api/auth/login`
- `POST /api/auth/mfa/enrollment/start`
- `POST /api/auth/mfa/enrollment/confirm`
- `POST /api/auth/mfa/verify`
- `GET /api/crm/me` (authenticated user ID and role only)
- `GET /api/crm/agents` (manager-only active agent directory)
- `GET /api/crm/leads`, `POST /api/crm/leads` and `GET /api/crm/leads/:id`
- `GET /api/crm/leads/:id/assignment` and `POST /api/crm/leads/:id/assignment`
- `POST /api/crm/leads/:id/interactions`
- `GET /api/crm/tasks`, `GET /api/crm/tasks/:id`, and `PATCH /api/crm/tasks/:id/status`

CRM reads require the opaque session cookie. CRM mutations additionally require the 43-character CSRF token held in page memory; the bridge forwards it as `X-CSRF-Token` and never stores it. CRM query parameters are allowlisted per route. Unknown paths, methods, query keys, missing session cookies, and malformed CSRF tokens are rejected before reaching Event Core. Event Core remains responsible for the authoritative role, record-level authorization, Origin/CSRF verification, and transactional writes. The bridge does not add client-side authorization.

The opaque Event Core session cookie is passed through to the browser and back to Event Core. The browser does not store passwords, challenge tokens, TOTP secrets, or session tokens in localStorage/sessionStorage. The challenge token, enrollment secret and CSRF token are held only in page memory and are cleared when their flow completes. The TOTP secret is shown for manual entry; no QR-code dependency is added.

**Event Core workspace boundary:** after authentication, Local Admin loads the trusted current-user identity, leads and (for agents only) assigned tasks. Managers see the agency lead list and a minimal directory of active agents. Managers can create a new contact and lead in one PostgreSQL transaction, then make an initial assignment to an active agent through the existing versioned assignment command. Agents see only records returned by Event Core's assigned-lead scope, can record an interaction plus its next task atomically, and can complete or cancel their own open tasks. Existing phone/email identity matches stop manual creation with a conflict; the system never silently merges contacts. Contact search/review and reassignment with task handoff are not exposed in this UI yet. Session restoration after refresh and logout/revocation UX remain follow-up work. Task status changes are limited to completing or cancelling an open task; reopening tasks is not exposed. The CSRF token is available to the CRM client only through an in-memory getter; it is never written to browser storage.

This remains `INTERNAL_ONLY`. Use only a disposable local database and synthetic test identities. Do not expose Local Admin or Event Core to a network, do not use production credentials, and do not deploy this candidate.

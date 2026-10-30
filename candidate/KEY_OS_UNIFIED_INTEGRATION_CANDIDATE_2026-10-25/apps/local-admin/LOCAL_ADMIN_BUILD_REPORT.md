# KEY OS Local Admin — build and audit report

**Date:** 2026-10-22  
**Status:** `INTERNAL_ONLY` — localhost development sandbox only.  
**Scope:** standalone local admin project; no modifications to Event Core, V45.9/V46.8 baselines, or the transactional ingress candidate.

## Current structure

- `public/index.html`, `public/styles.css`, `public/app.js` — browser-based admin UI.
- `src/server.mjs` — Node.js built-in HTTP server and API routes.
- `src/store.mjs` — serialized local JSON mutations, schema guard, and atomic temp-file replacement.
- `data/seed.json` — synthetic demonstration records only.
- `tests/local-admin.test.mjs` — child-process integration tests against an isolated temporary store.

## Audit changes in this pass

1. JSON write endpoints now reject `null`, arrays, and primitive JSON payloads with `400 json_object_required` instead of allowing a type error to become a `500`.
2. Creating a lead with an explicitly invalid status now returns `422 invalid_status`; it no longer silently changes the requested status to `new`.
3. Task due dates accepted by the API now require an explicit timezone. This avoids server-local timezone differences changing the meaning of the same request. UI-generated due dates are normalized to ISO timestamps before submission.
4. Malformed or foreign `Origin` values are rejected as `403 origin_not_allowed` instead of potentially surfacing as an internal error.
5. Fixed quick-action navigation: “Все лиды” now opens the leads view without unexpectedly opening the create modal. The quick-action modal is opt-in via `data-modal`. Renamed the event action so its label accurately describes sending a new test event rather than replaying an existing one.
6. Expanded integration coverage for JSON shape validation, explicit status validation, timezone handling, malformed origins, and the quick-action markup contract.

## Verification results

- `npm test`: **8/8 PASS**.
- `node --check src/server.mjs`: PASS.
- `node --check src/store.mjs`: PASS.
- `node --check public/app.js`: PASS.
- Tests use a temporary store; they do not change the working `data/dev-store.json`.

## Not verified

- No real browser automation or manual visual QA.
- No verification on the user's own computer.
- No live PostgreSQL acceptance run.
- No authentication/session integration, multi-user safety, or production security review.
- The JSON store is not cross-process-safe; audit records are not tamper-proof.

## Release gates / safety

- Do not expose the server beyond loopback or through a tunnel/reverse proxy.
- Do not enter real personal/client data.
- Do not describe this as production-ready.
- Before adding more product features, continue API contract and UI-flow review; before database integration, define the repository/adapter contract and run the separate PostgreSQL acceptance suite against a disposable database.

## Team scaling design pass — 2026-10-23

- Added `docs/SCALING_BLUEPRINT.md` describing the intended modular-monolith architecture for a 10–50 agent team: users and memberships, role/access proposal, organization scoping, user-ID-based assignment, optimistic concurrency, transactional audit, event idempotency, server pagination, operational/security requirements, staged release gates, and unresolved business decisions.
- Added `docs/db/migrations/001_team_scaling_schema_draft.sql` with a PostgreSQL design draft for organizations, users, memberships, leads, tasks, external event ledger, audit log, foreign keys, uniqueness constraints, version columns, and query-oriented indexes.
- Linked the design artifacts from `README.md` and `docs/ARCHITECTURE_AND_ACCEPTANCE.md`.
- These artifacts are not production-approved. The SQL migration has not been executed against PostgreSQL. The runtime code is still a single-user localhost sandbox with JSON storage; multi-user auth/authorization and repository/service extraction remain implementation work.

## 2026-10-23 — предварительная политика доступа команды

Владелец проекта выбрал предварительное направление: агент видит только назначенные ему лиды; переназначать лиды могут только руководитель или администратор. Добавлен `docs/decisions/ACCESS_POLICY_PRELIMINARY.md` с предварительной матрицей, серверными требованиями и критериями приёмки; обновлён `docs/SCALING_BLUEPRINT.md`.

**Важно:** текущий local admin не имеет аутентификации и не реализует указанную авторизацию. Политика задокументирована, но не внедрена. Не использовать реальные клиентские данные и не публиковать прототип в сеть. Реализация требует отдельного этапа: identity/session, application service authorization, фильтрация на уровне repository, транзакционный аудит и тесты IDOR/межорганизационной изоляции.

## Application/repository boundary pass — 2026-10-23

- Extracted lead, task, and event use cases into `src/application/key-os-service.mjs`; HTTP route handlers now delegate business operations instead of mutating store snapshots.
- Added `src/repositories/local-json-repository.mjs` as a development adapter around the existing serialized JSON store.
- Updated architecture documentation and README to reflect the new layer boundaries.
- Added direct service tests for validation, persistence/audit, and event idempotency.
- Important limitation: the local adapter still uses an in-memory transaction facade over the JSON document. A PostgreSQL adapter must use explicit SQL-backed repository operations and actual database transactions; this adapter must not be copied literally.
- Multi-user authentication and the preliminary lead access policy remain unimplemented.


## Repository contract and optimistic concurrency pass — 2026-10-23

- Replaced service-level generic predicate/find-and-mutate usage with entity-specific transaction operations: lead/task reads and inserts, version-checked updates, event identity lookup/delivery increment, and audit writes. The local adapter still serializes the whole JSON document internally; this remains demo-only and is not a PostgreSQL implementation.
- Added `version` to newly created leads/tasks and a safe local startup backfill for older demo records. Lead/task PATCH operations require `expectedVersion`; missing value returns `428 expectedVersion_required`, stale value returns `409 stale_version` and includes the current version. Successful writes increment version once.
- Updated UI mutation calls to submit the version currently loaded.
- Added `docs/REPOSITORY_CONTRACT.md` with SQL implementation guidance and acceptance criteria for transactional audit, optimistic concurrency, organization scope, and concurrent event idempotency.
- Added tests proving stale lead updates do not alter the record or add audit entries, and that version preconditions are required.
- Verification: `npm test` **12/12 PASS**; syntax checks passed for server, application service, repository adapter, and browser JS.
- Not verified: no PostgreSQL adapter or live database tests, no auth/session or server-side authorization, no organization isolation, and no browser automation/manual visual QA. Status remains `INTERNAL_ONLY`.


## PostgreSQL repository draft — 2026-10-23

- Added `src/repositories/postgres-repository.mjs`: parameterized SQL, organization-scoped reads/writes, real SQL transaction boundary, conditional version updates, transactional audit, and atomic event upsert.
- Updated `KeyOsService` transaction calls to `await` repository operations; local JSON adapter remains compatible. Event ingestion now uses `upsertEvent` rather than a race-prone read-then-write sequence. Newly generated record IDs are UUIDs to align with the draft PostgreSQL schema.
- Added guarded internal migration runner `scripts/migrate-postgres.mjs` and declared `pg` as a dependency. The helper requires `KEY_ALLOW_INTERNAL_MIGRATIONS=1` and is not a production migration tool.
- Added fake-pool tests for audit-failure rollback, optimistic-concurrency SQL scope, and mandatory organization scope.
- Verification: `npm test` **15/15 PASS**; syntax checks passed for the PostgreSQL adapter, migration helper, and application service.
- Not verified: dependencies have not been installed here, no PostgreSQL server was available, migration SQL has not been executed, and real database concurrency/constraint tests have not run. The HTTP server is still connected only to local JSON.
- Status remains `INTERNAL_ONLY`. No real client data; no network exposure.

# KEY OS Local Admin — UI и Backend-for-Frontend

**Статус:** `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Это браузерный интерфейс и loopback-only BFF внутреннего продукта; не production-приложение.

## Роль в архитектуре

- **Event Core** — единственный владелец CRM API, бизнес-логики, авторизации, repositories и PostgreSQL.
- **Local Admin** — браузерный интерфейс и BFF, который проксирует разрешённые запросы в Event Core.
- Local JSON repository — только изолированный synthetic demo mode. Он не является canonical CRM store и не должен использоваться с реальными клиентами.

Каталог реализации от 2026-12-14 — исторический snapshot путей, не текущий реестр возможностей. Очередь и статус MVP определяет [Release Control](../../../../docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md); текущую реализацию подтверждать live source и exact-SHA acceptance.

## Что уже есть в коде

- Responsive UI с рабочей оболочкой CRM: лиды, задачи, назначение, взаимодействия и каталог недвижимости.
- CRM UI с обращениями к `/api/crm/*`; каталог содержит экраны застройщиков, ЖК и объектов.
- Node.js HTTP server, loopback-only binding, Host/Origin checks, JSON body limits, CSP и security headers.
- BFF proxy module `src/event-core-auth-proxy.mjs`: ограниченный method/path/query allowlist для login/logout, first-login password change, admin-only employee directory GET/provisioning/deactivation/temporary-password reissue, CRM и catalogue routes; не сохраняет credentials, cookies, CSRF tokens или CRM payloads.
- При конфигурации `KEY_EVENT_CORE_URL` и `KEY_EVENT_CORE_ORIGIN` локальные demo API отключаются; приложение не должно писать CRM-данные в Local JSON.
- При отсутствии этих двух переменных запускается только Local JSON demo mode на synthetic data.

## Текущая граница интеграции

- Каталог застройщиков, ЖК и объектов проходит через Event Core route gate и BFF method/query allowlist. Pagination/project-filter contracts и Chromium/PostgreSQL acceptance проверены в focused CI; это CI evidence, не deployed runtime evidence.
- Отдельный `/api/crm/contacts` path по-прежнему не включён в Local Admin BFF allowlist. Наличие contact repository или Event Core handler не означает, что Local Admin предоставляет полноценный contacts UI/API.
- Auth proxy разрешает login/logout, first-login password change и ограниченные admin employee mutations. MFA enrollment/verify endpoints не входят в allowlist; MFA остаётся deferred для всех first-slice roles, и старые MFA UI fragments не являются действующей MFA-функцией.

Не создавать каталог заново: его route gate и proxy allowlist уже присутствуют в текущем main. Любое дальнейшее расширение contacts API/UI требует отдельной сверки контракта, авторизации и тестов.

## Запуск локального demo режима

Требования: Node.js 22+.

```bash
npm install
npm start
```

Открыть `http://127.0.0.1:4173`. Без Event Core proxy конфигурации сервер использует `data/seed.json` и локальный JSON store. Только синтетические записи.

## Подключение к Event Core (internal candidate)

Задать обе переменные:
- `KEY_EVENT_CORE_URL` — loopback Event Core URL;
- `KEY_EVENT_CORE_ORIGIN` — точный Origin, который BFF передаёт upstream.

Обе переменные обязательны вместе. Event Core URL ограничен loopback; upstream origin проверяется отдельно. В proxy mode demo API отключается. Использовать только локальную тестовую среду с synthetic data и тестовыми credentials.

### Historical synthetic-staging ingress design — NOT AUTHORIZED — 2026-12-30

Historical source design for a proposed synthetic-data staging environment. This design is **not authorized for use**: the owner later set spend authorization to `$0` and explicitly prohibited further Railway actions. Do not create, inspect, configure or deploy any provider resource.

`Cloudflare Quick Tunnel (mandatory exact-email one-time PIN allowlist) → Caddy → Local Admin BFF → loopback Event Core`.

- All four processes must share one isolated service/container for the first staging proof so Local Admin sees Caddy as a loopback peer and Event Core continues to see its signed BFF identity only from loopback.
- Never expose the Railway-generated public domain directly. The protected Quick Tunnel is the only browser ingress.
- `cloudflared` must start with one or more exact `--allowed-mail` values on every run; wildcard domains and an empty allowlist are forbidden. Email addresses are runtime configuration only, never Git content or logs.
- Caddy must delete client-provided `X-Forwarded-For` and set one value from `CF-Connecting-IP`. Local Admin's existing immediate-peer CIDR check and raw-header/single-IP validation remain enabled; no code path may trust XFF without that loopback peer check.
- The Quick Tunnel hostname changes on restart. The launcher must discover the HTTPS hostname before starting Local Admin/Event Core and set the exact same origin in Local Admin public-origin, Event Core origin and Event Core allowed-origin configuration. No wildcard Origin.
- Quick Tunnel email PIN is an outer browser-access gate only; it does not replace KEY OS employee login/session/CSRF authorization.
- This is a historical implementation pattern only, not an approved deployment or staging work order. The empty `KEY OS Staging` Railway project shell was created by mistake and must remain inert; it has no services, database, bucket, volume, variables or deployment. Do not inspect account tier/credits, test egress, create a tunnel or use any provider resource. The code and CI tests remain source-only evidence.

Quick Tunnel email authentication requires `cloudflared` >= 2026.9.2 and interactive browser access; it has no uptime guarantee, supports at most 200 in-flight requests and does not support SSE. See the canonical Release Control for the operational gates and evidence.

### Historical staging container source — code only, NOT AUTHORIZED FOR DEPLOYMENT

A historical staging-only container definition and fail-closed launcher remain in this candidate workspace for source review. They are not an approved deployment path; do not build/deploy them to a provider or supply runtime secrets.

- Build context: this candidate directory.
- Dockerfile: `Dockerfile.staging`.
- Entrypoint: `apps/local-admin/deploy/staging/entrypoint.mjs`.
- Runtime policy/parser tests: `apps/local-admin/tests/staging-runtime.test.mjs`.
- The image pins Node 22.23.4, Caddy 2.11.8 and cloudflared 2026.9.2. The Quick Tunnel command always receives exact `--allowed-mail` values; wildcard domains are rejected.
- The launcher starts Caddy, obtains exactly one generated `https://*.trycloudflare.com` origin, then starts Event Core and Local Admin with exact-origin equality and loopback-only listeners. It refuses stale origin overrides, mismatched BFF identity secrets, missing security settings, non-synthetic data classification and non-private Railway database hosts.
- Event Core and Local Admin share one container; Event Core remains at `127.0.0.1:8787`, Local Admin at `127.0.0.1:4173`, Caddy at `127.0.0.1:8080`. The image declares no exposed port and the launcher does not bind to Railway's public `PORT`. Do not create a Railway public domain.
- The launcher does not run migrations, bootstrap employees, seed CRM data, or write production data. It only checks that Local Admin reports its Event Core auth proxy enabled before printing the temporary URL.

Historical runtime configuration schema (documentation only; do not supply values, create secrets or provision a staging platform):

- `KEY_STAGING_DATA_CLASSIFICATION=synthetic`.
- `KEY_STAGING_ALLOWED_EMAILS`: comma-separated exact email addresses; no wildcard/domain-wide entries.
- `DATABASE_URL`: PostgreSQL URL whose host is a Railway private-network `.railway.internal` hostname and whose database is an isolated synthetic staging database; SSL disable is rejected.
- `KEY_STAGING_DATABASE_NAME`: exact database name from `DATABASE_URL`; the fail-closed staging launcher currently accepts only `keyos_staging`.
- `FORM_WEBHOOK_SECRET`, `INTERNAL_API_TOKEN`.
- `KEY_OS_BFF_CLIENT_IDENTITY_SECRET` and `KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET`: same value, at least 32 bytes.
- All mandatory Event Core first-slice policy values: `KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET`, `KEY_OS_ARGON2_MEMORY_COST_KIB`, `KEY_OS_ARGON2_TIME_COST`, `KEY_OS_ARGON2_PARALLELISM`, `KEY_OS_ARGON2_HASH_LENGTH`, `KEY_OS_ARGON2_SALT_LENGTH`, `KEY_OS_LOGIN_RATE_WINDOW_SECONDS`, `KEY_OS_LOGIN_RATE_MAX_ATTEMPTS`, `KEY_OS_LOGIN_RATE_BLOCK_SECONDS`, `KEY_OS_LOGIN_RATE_RETENTION_SECONDS`, `KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE`, `KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS`, `KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS`, and `KEY_OS_LOGIN_MAX_BODY_BYTES`.

No security-sensitive defaults are supplied. In particular, the previously measured Argon2id parameters remain UNAPPROVED for deployment; provide only values explicitly approved for this isolated staging environment. The container build and unit tests do not authorize creating a Railway service, database, tunnel, volume, public domain, paid resource or deployment. No deployment, Railway account inspection, egress probe, tunnel, service, database, volume, secret or migration is authorized. Do not use Railway. Existing disposable CI checks are the only approved execution of the staging source contract.

## Проверки и ограничения

- Тесты Local Admin находятся в `tests/`.
- Тесты проверяют application service, BFF, auth UI contract, request sequences и отдельные PostgreSQL contracts.
- Наличие тестовых файлов не означает, что они выполнены на текущем main commit.
- First-login, session restore после reload, CSRF rehydration, logout/session revocation, admin provisioning/deactivation и CRM journeys имеют disposable PostgreSQL/Chromium CI acceptance. Это не подтверждает live deployment, production security review или disaster-recovery rehearsal.
- Не использовать Local JSON mode для реальных клиентских данных.


## Historical diagnostic artifacts — not current runtime instructions

Reports and checkpoints dated 2026-10-22/23 (`LOCAL_ADMIN_BUILD_REPORT.md`, `AUTHENTICATION_*`, `AUTH_SCHEMA_*`, `POSTGRES_*`, `evidence/STATIC_TEST_OUTPUT_2026-10-23.txt`) describe an earlier standalone Local Admin/JSON/PostgreSQL draft. They are historical evidence only and must not override current source, Release Control or exact-SHA CI evidence. The old `POSTGRES_ACCEPTANCE_RUNBOOK_2026-10-23.md` and `KEY_DATABASE_URL` / `KEY_ALLOW_INTERNAL_MIGRATIONS` procedure are not the Event Core migration/acceptance path; do not execute them. The canonical Event Core migration manifest currently covers migrations 001–029; any future database procedure must follow the current Event Core runner contract and the active Release Control authorization boundary.


## Legacy Local Admin migration command — current-main safety boundary (2026-12-24, G162)

The package script `db:migrate:internal` still invokes `scripts/migrate-postgres.mjs` for the former Local Admin draft schema under `docs/db/migrations`. This is not the Event Core canonical migration path and must not be used for current application schema changes. The migrator itself checks `KEY_ALLOW_INTERNAL_MIGRATIONS=1` and `KEY_DATABASE_URL` but does not independently enforce the loopback host/database-name guard; those checks live in `run-postgres-acceptance.sh`. Invoking the npm script directly bypasses that wrapper guard. Do not run `db:migrate:internal` or the old Local Admin runner against any database. Event Core is the schema owner; its active manifest contains migrations 001–029. The canonical runner has been exercised by the guarded `npm run test:migrations:postgres` acceptance on disposable PostgreSQL 16 (`keyos_test`) in CI run `52340971629`, job `161883921023` (SUCCESS), using separate migration and non-owner runtime roles. This proves the runner/manifest/rollback/role contract in that disposable test harness only. It does not mean the standalone CLI has been run against a staging or other target database, that any target ledger has been reconciled, or that staging schema provisioning is approved. The staging launcher intentionally does not run migrations; any future staging migration requires its own explicitly authorized target verification, dedicated migration credential, exact manifest/ledger reconciliation and controlled procedure. This is a documented safety boundary, not an instruction to run or repair the old tool.


## Current-main Event Core schema and protected staging evidence — 2026-12-29

This addendum supersedes earlier references to the Event Core active manifest ending at 029.

- Event Core is the schema owner and its active canonical manifest is **001–031**, with migration 031 adding fixed-purpose scoped audit readers and removing runtime SELECT on the broad audit projection view. The guarded migration-runner PostgreSQL 16 acceptance passed on main merge commit `b323aee1b2d0891795459e6d55caa437da8920f2`, workflow `52512135963`, job `162460270301`, using disposable `keyos_test` and separate migration/runtime roles. No live/shared/staging database was migrated.
- The staging-only Dockerfile/entrypoint are source and CI artifacts, not a deployment. Source Tree CI built the pinned image, verified non-root execution and absence of development assets, checked the cloudflared email-allowlist flag and exercised real Caddy header normalization. The staging runtime and child-supervisor unit tests are included in `tests/*.test.mjs`.
- Staging runtime configuration is fail-closed to synthetic data, an exact `keyos_staging` database on Railway private networking, TLS not disabled, matching BFF identity secrets and exact origin settings. The launcher waits for Event Core's loopback-only `/ready` before starting Local Admin.
- No Railway project/service/database/bucket, Cloudflare tunnel, custom domain, deployment or provider secret is evidenced. The 2026-12-28 read-only account inspection recorded a $5 trial credit, $0 usage and zero projects; Railway egress 7844 remains unverified. Do not create resources or run network probes without separate approval.
- The Local Admin legacy `db:migrate:internal` command remains non-canonical and must not be used for Event Core schema changes. The active schema and all migration procedures remain controlled by Event Core Release Control.


### Admin employee directory

The authenticated admin panel reads `GET /api/auth/employees` through the explicit Local Admin BFF allowlist. Event Core requires an active server-session admin and the named `auth.employee.directory.read` capability. The repository returns only `id`, `username`, `displayName`, `active` and `activatedAt` for agent accounts (including inactive accounts); it does not return email, phone, credentials, tokens, sessions or audit payloads. Deactivation is initiated from the row action and uses the existing admin-only, CSRF-protected atomic offboarding endpoint. The directory is cleared from the browser UI when the authenticated panel is hidden. No reactivation, role changes, deletion or credential display is added.

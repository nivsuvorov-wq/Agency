# KEY OS Local Admin — UI и Backend-for-Frontend

**Статус:** `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Это браузерный интерфейс и loopback-only BFF внутреннего продукта; не production-приложение.

## Роль в архитектуре

- **Event Core** — единственный владелец CRM API, бизнес-логики, авторизации, repositories и PostgreSQL.
- **Local Admin** — браузерный интерфейс и BFF, который проксирует разрешённые запросы в Event Core.
- Local JSON repository — только изолированный synthetic demo mode. Он не является canonical CRM store и не должен использоваться с реальными клиентами.

Основная актуальная карта модулей, статусов и ограничений находится в [KEY OS main implementation catalog](../../../../docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md).

## Что уже есть в коде

- Responsive UI с рабочей оболочкой CRM: лиды, задачи, назначение, взаимодействия и каталог недвижимости.
- CRM UI с обращениями к `/api/crm/*`; каталог содержит экраны застройщиков, ЖК и объектов.
- Node.js HTTP server, loopback-only binding, Host/Origin checks, JSON body limits, CSP и security headers.
- BFF proxy module `src/event-core-auth-proxy.mjs`: ограниченный allowlist для login, CRM и catalogue routes; не сохраняет credentials, cookies, CSRF tokens или CRM payloads.
- При конфигурации `KEY_EVENT_CORE_URL` и `KEY_EVENT_CORE_ORIGIN` локальные demo API отключаются; приложение не должно писать CRM-данные в Local JSON.
- При отсутствии этих двух переменных запускается только Local JSON demo mode на synthetic data.

## Текущая граница интеграции

- Каталог застройщиков, ЖК и объектов сейчас проходит через BFF на уровне исходного кода: `src/server.mjs` включает `/api/crm/catalog/*` в Event Core route gate, а `src/event-core-auth-proxy.mjs` содержит отдельный method/query allowlist для catalog endpoints. Прежнее утверждение, что Local Admin блокирует каталог на BFF, устарело. Сквозная браузерная/сетевые приёмка в этой инвентаризации не выполнялась.
- Отдельный `/api/crm/contacts` path по-прежнему не включён в Local Admin BFF allowlist. Наличие contact repository или Event Core handler не означает, что Local Admin предоставляет полноценный contacts UI/API.
- Auth proxy разрешает только `POST /api/auth/login`; MFA enrollment/verify endpoints не входят в его allowlist. MFA-панели и функции в Local Admin UI остаются неактивными остатками прежней интеграции и не являются рабочей MFA-функцией при действующей owner policy `mfa_deferred`.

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

### Approved synthetic-staging ingress pattern — 2026-12-28

Owner-approved pattern for a future isolated Railway synthetic-data staging environment:

`Cloudflare Quick Tunnel (mandatory exact-email one-time PIN allowlist) → Caddy → Local Admin BFF → loopback Event Core`.

- All four processes must share one isolated service/container for the first staging proof so Local Admin sees Caddy as a loopback peer and Event Core continues to see its signed BFF identity only from loopback.
- Never expose the Railway-generated public domain directly. The protected Quick Tunnel is the only browser ingress.
- `cloudflared` must start with one or more exact `--allowed-mail` values on every run; wildcard domains and an empty allowlist are forbidden. Email addresses are runtime configuration only, never Git content or logs.
- Caddy must delete client-provided `X-Forwarded-For` and set one value from `CF-Connecting-IP`. Local Admin's existing immediate-peer CIDR check and raw-header/single-IP validation remain enabled; no code path may trust XFF without that loopback peer check.
- The Quick Tunnel hostname changes on restart. The launcher must discover the HTTPS hostname before starting Local Admin/Event Core and set the exact same origin in Local Admin public-origin, Event Core origin and Event Core allowed-origin configuration. No wildcard Origin.
- Quick Tunnel email PIN is an outer browser-access gate only; it does not replace KEY OS employee login/session/CSRF authorization.
- This is an approved implementation pattern, not a deployment approval. Railway account tier, remaining credits, outbound TCP/UDP 7844, exact allowed email addresses, current runtime readiness and no-billable cost boundary must be verified first. No Railway resource or tunnel is currently created. Synthetic data only; no production or real client data.

Quick Tunnel email authentication requires `cloudflared` >= 2026.9.2 and interactive browser access; it has no uptime guarantee, supports at most 200 in-flight requests and does not support SSE. See the canonical Release Control for the operational gates and evidence.

### Staging container preparation — code only, not deployment approval

A staging-only container definition and fail-closed launcher are provided in this candidate workspace:

- Build context: this candidate directory.
- Dockerfile: `Dockerfile.staging`.
- Entrypoint: `apps/local-admin/deploy/staging/entrypoint.mjs`.
- Runtime policy/parser tests: `apps/local-admin/tests/staging-runtime.test.mjs`.
- The image pins Node 22.23.4, Caddy 2.11.8 and cloudflared 2026.9.2. The Quick Tunnel command always receives exact `--allowed-mail` values; wildcard domains are rejected.
- The launcher starts Caddy, obtains exactly one generated `https://*.trycloudflare.com` origin, then starts Event Core and Local Admin with exact-origin equality and loopback-only listeners. It refuses stale origin overrides, mismatched BFF identity secrets, missing security settings, non-synthetic data classification and non-private Railway database hosts.
- Event Core and Local Admin share one container; Event Core remains at `127.0.0.1:8787`, Local Admin at `127.0.0.1:4173`, Caddy at `127.0.0.1:8080`. The image declares no exposed port and the launcher does not bind to Railway's public `PORT`. Do not create a Railway public domain.
- The launcher does not run migrations, bootstrap employees, seed CRM data, or write production data. It only checks that Local Admin reports its Event Core auth proxy enabled before printing the temporary URL.

Required runtime configuration (supply through the staging platform's secret/environment mechanism; never commit values):

- `KEY_STAGING_DATA_CLASSIFICATION=synthetic`.
- `KEY_STAGING_ALLOWED_EMAILS`: comma-separated exact email addresses; no wildcard/domain-wide entries.
- `DATABASE_URL`: PostgreSQL URL whose host is a Railway private-network `.railway.internal` hostname and whose database is an isolated synthetic staging database; SSL disable is rejected.
- `KEY_STAGING_DATABASE_NAME`: exact database name from `DATABASE_URL`; the fail-closed staging launcher currently accepts only `keyos_staging`.
- `FORM_WEBHOOK_SECRET`, `INTERNAL_API_TOKEN`.
- `KEY_OS_BFF_CLIENT_IDENTITY_SECRET` and `KEY_EVENT_CORE_CLIENT_IDENTITY_SECRET`: same value, at least 32 bytes.
- All mandatory Event Core first-slice policy values: `KEY_OS_LOGIN_RATE_LIMIT_HMAC_SECRET`, `KEY_OS_ARGON2_MEMORY_COST_KIB`, `KEY_OS_ARGON2_TIME_COST`, `KEY_OS_ARGON2_PARALLELISM`, `KEY_OS_ARGON2_HASH_LENGTH`, `KEY_OS_ARGON2_SALT_LENGTH`, `KEY_OS_LOGIN_RATE_WINDOW_SECONDS`, `KEY_OS_LOGIN_RATE_MAX_ATTEMPTS`, `KEY_OS_LOGIN_RATE_BLOCK_SECONDS`, `KEY_OS_LOGIN_RATE_RETENTION_SECONDS`, `KEY_OS_LOGIN_RATE_PRUNE_BATCH_SIZE`, `KEY_OS_SESSION_IDLE_TIMEOUT_SECONDS`, `KEY_OS_SESSION_ABSOLUTE_LIFETIME_SECONDS`, and `KEY_OS_LOGIN_MAX_BODY_BYTES`.

No security-sensitive defaults are supplied. In particular, the previously measured Argon2id parameters remain UNAPPROVED for deployment; provide only values explicitly approved for this isolated staging environment. The container build and unit tests do not authorize creating a Railway service, database, tunnel, volume, public domain, paid resource or deployment. Before deployment, verify the Railway workspace tier/credits and outbound port 7844, confirm the exact email allowlist and synthetic database, and enforce the no-billable cost boundary. Do not run migrations until a separate disposable-database migration acceptance has been authorized.

## Проверки и ограничения

- Тесты Local Admin находятся в `tests/`.
- Тесты проверяют application service, BFF, auth UI contract, request sequences и отдельные PostgreSQL contracts.
- Наличие тестовых файлов не означает, что они выполнены на текущем main commit.
- Полный браузерный сценарий, PostgreSQL acceptance, security review, backup/restore и deployment rehearsal не подтверждены.
- Не использовать Local JSON mode для реальных клиентских данных.


## Current lifecycle and historical checkpoint boundary — 2026-12-24

- Current Event Core login and CRM source handlers are mounted in the candidate server. The catalog route gate is present in `src/server.mjs`; the earlier `manifest.json` claim that `/api/crm/catalog/*` was not gated was stale and has been corrected.
- Local Admin auth proxy exposes `POST /api/auth/login` only. It does not expose logout; the UI has no sign-out action. MFA routes are not proxied and MFA remains deferred for every first-slice role.
- Employee provisioning, manager/admin credential issuance, one-time activation and password-reset endpoints are not proxied or mounted; there is no employee-access panel in the current UI and no credential email relay is configured. The corresponding Event Core modules/tests are source-only. The first-manager bootstrap script is local-only and was not executed.
- The CSRF token is held in memory only. There is no `__Host-key_os_csrf` cookie or hard-reload session rehydration.
- Local Admin remains loopback-only. Local JSON mode is synthetic demo data only; Event Core is the sole canonical CRM/backend owner. No public client topology, runtime/browser/PostgreSQL acceptance, backup/restore rehearsal or deployment approval exists.
- The `LOCAL_ADMIN_BUILD_REPORT.md` (2026-10-22), `AUTHENTICATION_*`, `AUTH_SCHEMA_*`, `POSTGRES_*` checkpoint/report files dated 2026-10-23, and `evidence/STATIC_TEST_OUTPUT_2026-10-23.txt` are historical diagnostic snapshots. They describe the earlier standalone Local Admin/JSON/PostgreSQL draft and must not be used as current auth/runtime status or as instructions to execute migrations. Current source/runtime truth is in the main implementation catalog, source manifest, Release Control and current security/operations documents.
- `POSTGRES_ACCEPTANCE_RUNBOOK_2026-10-23.md` is a historical isolated-database procedure. Its `KEY_DATABASE_URL` / `KEY_ALLOW_INTERNAL_MIGRATIONS` variables and old Local Admin migration context are not the current Event Core acceptance path. Do not execute it as a current acceptance instruction; reconcile any future test plan against the active 001–025 manifest and obtain explicit authorization first.


## Legacy Local Admin migration command — current-main safety boundary (2026-12-24, G162)

The package script db:migrate:internal still invokes scripts/migrate-postgres.mjs for the former Local Admin draft schema under docs/db/migrations. This is not the Event Core canonical migration path and must not be used for current application schema changes. The migrator itself checks KEY_ALLOW_INTERNAL_MIGRATIONS=1 and KEY_DATABASE_URL but does not independently enforce the loopback host/database-name guard; those checks live in run-postgres-acceptance.sh. Invoking the npm script directly bypasses that wrapper guard. Do not run db:migrate:internal or the old Local Admin runner against any database. Event Core is the schema owner; its canonical 001–025 runner is separate and itself remains unexecuted pending explicit authorization. This is a documented safety blocker, not an instruction to run or repair the old tool.

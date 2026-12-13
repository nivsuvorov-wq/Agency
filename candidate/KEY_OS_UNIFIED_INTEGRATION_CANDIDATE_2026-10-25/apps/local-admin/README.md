# KEY OS Local Admin — UI и Backend-for-Frontend

**Статус:** `INTERNAL_ONLY`. Это интерфейс и локальный BFF для внутреннего кандидата KEY OS. Не production-приложение.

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

## Важный незакрытый интеграционный разрыв

В `src/event-core-auth-proxy.mjs` есть allowlist для `/api/crm/catalog/*`, а `public/app.js` уже вызывает эти endpoints. Но текущий route gate в `src/server.mjs` формирует `crmRoute` только для `/api/crm/me`, `/api/crm/agents`, `/api/crm/leads*` и `/api/crm/tasks*`. Каталог не передаётся в proxy. Поэтому UI каталога и Event Core API существуют, но сквозной запрос через Local Admin сейчас заблокирован на BFF. Не создавать каталог заново — исправить точный allowlist/routing gap и покрыть тестами.

Также текущий BFF router не проксирует отдельный `/api/crm/contacts` path. Наличие contact repository в Event Core не означает наличие полноценного contacts UI/API.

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

Обе переменные обязательны вместе. Event Core URL ограничен loopback; upstream origin проверяется отдельно. В proxy mode demo API отключается. Использовать только локальную тестовую среду с synthetic data и тестовыми credentials. Не публиковать Local Admin через tunnel или reverse proxy.

## Проверки и ограничения

- Тесты Local Admin находятся в `tests/`.
- Тесты проверяют application service, BFF, auth UI contract, request sequences и отдельные PostgreSQL contracts.
- Наличие тестовых файлов не означает, что они выполнены на текущем main commit.
- Полный браузерный сценарий, PostgreSQL acceptance, security review, backup/restore и deployment rehearsal не подтверждены.
- Не использовать Local JSON mode для реальных клиентских данных.

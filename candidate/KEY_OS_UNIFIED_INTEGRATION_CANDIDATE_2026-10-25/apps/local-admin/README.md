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

Обе переменные обязательны вместе. Event Core URL ограничен loopback; upstream origin проверяется отдельно. В proxy mode demo API отключается. Использовать только локальную тестовую среду с synthetic data и тестовыми credentials. Не публиковать Local Admin через tunnel или reverse proxy.

## Проверки и ограничения

- Тесты Local Admin находятся в `tests/`.
- Тесты проверяют application service, BFF, auth UI contract, request sequences и отдельные PostgreSQL contracts.
- Наличие тестовых файлов не означает, что они выполнены на текущем main commit.
- Полный браузерный сценарий, PostgreSQL acceptance, security review, backup/restore и deployment rehearsal не подтверждены.
- Не использовать Local JSON mode для реальных клиентских данных.

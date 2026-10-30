# KEY OS Local Admin — аудит бэкенда и админки (архив `KEY_OS_BACKEND_REFACTOR_2026-10-23.zip`)

Дата аудита: 24.10.2026. Объект: `KEY_OS_LOCAL_ADMIN` (версия `0.1.0-internal`): HTTP-сервер на Node.js, слой приложения, локальный JSON-репозиторий, адаптер PostgreSQL (не подключён к серверу), SQL-черновики, скрипты миграции и приёмки, интерфейс админки (`public/`). Статус остаётся `INTERNAL_ONLY`.

Методика: `skill_tester.md` (проверка на деле, статусы доказательств, серьёзность и приоритет отдельно) и `skills-main` (воспроизводимый цикл проверки, ревью по осям «стандарты» и «соответствие заданию», словарь модулей и швов). Идентификаторы нового аудита: BA-xx.

## 0. Правила для исполнителя

1. Исправлять только перечисленное. Работать в отдельной ветке.
2. До исправления добавить регрессионный тест, который падает на текущем коде (скрипты воспроизведения в приложениях).
3. Не менять публичный API без записи в `docs/REPOSITORY_CONTRACT.md`.
4. Для каждого пункта в отчёте указать «исправлено / не исправлено / не проверено» и приложить вывод запуска. Не утверждать, что тест запускался, если он не запускался.
5. Живой PostgreSQL использовать только одноразовый (`key_os_test`), как требует `scripts/run-postgres-acceptance.sh`.

## 1. Сводка

**Что проверено фактически:**
- Прочитаны построчно: `src/server.mjs`, `src/store.mjs`, `src/application/key-os-service.mjs`, оба репозитория, SQL 001 и 002, все скрипты в `scripts/`, CI-файл, `compose.postgres-test.yml`, `public/app.js`; разметка и стили проверены поиском по шаблонам.
- Запущено: `npm test` (40 тестов: 38 прошли, 0 упало, 2 пропущено, это закрытые флагом приёмочные наборы для PostgreSQL). Реальный сервер на временных данных проверен 40+ запросами (приложение А). PostgreSQL-адаптер проверен на имитации пула (приложение Б). Устойчивость: обрыв загрузки, повреждённый файл, два экземпляра на один файл (приложение В).

**Не проверено:** живая PostgreSQL (в моём окружении нет `psql` и Docker, миграции 001 и 002 не выполнялись, синтаксис SQL проверен только чтением); интерфейс в браузере (клики, вёрстка, доступность проверены статически); `run-local.cmd` на Windows; реальные нагрузки; аутентификация (она не реализована).

**Итог:** подтверждено 8 дефектов работающего кода и выпуска (BA-01…BA-07, BA-14), 4 дефекта подготовленного, но не подключённого PostgreSQL-адаптера (BA-08…BA-10, BA-17), 3 замечания к тестам и проекту аутентификации (BA-15, BA-16, BA-18). Критических нет. Работающий локальный сервер аккуратен (защита от подмены хоста и источника, лимит тела, оптимистичная блокировка, устойчивость к обрывам, корректный отказ на повреждённом файле). Главные риски: журнал аудита стирается потоком повторных событий (BA-01), привязка события к лиду теряется (BA-02), у миграционного скрипта нет защиты цели (BA-03), а CI не запускает основные тесты (BA-04).

## 2. Сильные стороны (проверено)

- Защита от DNS-rebinding: запрос с `Host: evil.example.com` получает 403. Чужой `Origin`, `Origin: null` и порт-подмена: 403.
- Лимит тела 64 КБ, тип только `application/json` (иначе 415), обрыв загрузки не роняет процесс (в отличие от основного сервера V46.8, D-01).
- Оптимистичная блокировка: из 20 параллельных запросов с одной версией прошёл 1, остальные 19 получили 409.
- Повреждённый файл данных: сервер не стартует (код 1) и не затирает файл.
- Интерфейс: все данные пользователя в шаблонах проходят через `esc()`; в разметке нет inline-скриптов; строгая CSP.
- PostgreSQL: все запросы содержат `organization_id`, внешние ключи составные (`(organization_id, …)`), миграции атомарны вместе с записью истории, скрипт приёмки имеет защиту цели (loopback и имя `key_os_test`).

## 3. Реестр дефектов

| ID | Область | Проблема | Статус | Серьёзность | Приоритет |
|---|---|---|---|---|---|
| BA-01 | сервер, аудит | 550 повторов события полностью вытесняют журнал аудита | Confirmed | Medium | P1 |
| BA-02 | событие ↔ лид | Привязка события к лиду теряется при повторе; неверный тип `leadId` молча отбрасывается | Confirmed | Medium | P1 |
| BA-03 | `migrate-postgres.mjs` | Нет защиты цели (хост, имя базы), нет контрольных сумм миграций | Confirmed (по коду) | Medium | P1 |
| BA-04 | CI | Основные тесты не запускаются при изменении сервера, сервиса и интерфейса | Confirmed | Medium | P2 |
| BA-05 | локальное хранилище | Два экземпляра на один файл теряют записи (7 из 20) | Confirmed | Medium | P2 |
| BA-06 | ввод | Слабая проверка: `dueAt` `0`/`false`, телефон, невидимые символы, любые переходы статусов | Confirmed | Low | P3 |
| BA-07 | сервер | Некорректная `%`-последовательность в URL даёт 500 вместо 400 | Confirmed | Low | P3 |
| BA-08 | PG-адаптер | Ошибки доступа превращаются в HTTP 500 | Confirmed (имитация) | Medium | P2 |
| BA-09 | PG-адаптер, UI | Несовместимость контракта: имена вместо UUID, роль `viewer`, права агента, список урезан до 200 | Confirmed (имитация) | Medium | P2 |
| BA-10 | PG-адаптер, SQL | `updated_at` задач не обновляется, `request_id` не пишется, аудит не защищён от изменения | Confirmed | Medium | P2 |
| BA-11 | PG | Лишние обращения к БД и возможные недостающие индексы | Hypothesis | Low | P3 |
| BA-12 | UI | Нет закрытия по Escape, технические коды ошибок, всё-или-ничего при загрузке | Confirmed | Low | P3 |
| BA-13 | документация | Устаревшие и противоречивые утверждения | Confirmed | Info | P3 |
| BA-14 | аудит | Нет прежнего ответственного и различия переназначения в журнале (нарушен пункт 4 политики доступа) | Confirmed | Medium | P1 |
| BA-15 | проект аутентификации | Организация сессии, время ответа, `last_seen`, IP за прокси, события безопасности, токены | Hypothesis | Medium | P2 |
| BA-16 | тесты PostgreSQL | Нет тестов задач, ролей, suspended; тихая очистка | Confirmed | Medium | P2 |
| BA-17 | PG-адаптер | Неверный формат id даёт ошибку базы и 500, нарушен контракт «не найдено» | Likely | Medium | P2 |
| BA-18 | тесты | Тесты проверяют текст кода и имитацию, пропустили BA-02, BA-10, BA-14, BA-17 | Confirmed | Low | P3 |

## 4. Карточки дефектов

### BA-01 (Medium, P1) Журнал аудита стирается потоком повторных событий

- **Файлы:** `src/store.mjs`, `audit()`: `draft.audit = draft.audit.slice(0, 500)`. `src/application/key-os-service.mjs`, `ingestEvent`: каждая повторная доставка пишет запись `event.duplicate`.
- **Статус:** Confirmed, воспроизведено (приложение А, блок 5).
- **Результат:** после 550 запросов `POST /api/events/ingest` с одним и тем же событием в файле данных 500 записей аудита, из них 100 % `event.duplicate`. Запись `lead.created` вытеснена. Без аутентификации любой локальный процесс может стереть историю аудита.
- **Влияние:** журнал, предназначенный для расследований, не хранит историю. Одинаковое поведение по смыслу ожидается и от PostgreSQL-варианта (там записи не удаляются, но таблица раздувается одним сообщением на каждую доставку).
- **Что сделать:**
  1. Не обрезать журнал молча. Вариант для локального режима: дописывать записи в отдельный файл `audit.ndjson` (только добавление), а в `dev-store.json` держать только последние N для интерфейса. Если усечение остаётся, фиксировать факт («журнал усечён, потеряно N записей») отдельной записью.
  2. Повторную доставку события учитывать счётчиком `deliveryCount` и `lastSeenAt` (уже есть), а отдельную запись аудита писать не на каждый повтор: первый повтор и затем раз в N повторов, либо агрегировать.
  3. Тест: 550 повторов не уменьшают число записей типа `lead.created` и не заполняют журнал на 100 %.
- **Критерии приёмки:** блок 5 скрипта А показывает, что запись `lead.created` сохранилась, а доля `event.duplicate` ниже 50 %.

### BA-02 (Medium, P1) Связь события с лидом теряется, неверный `leadId` молча отбрасывается

- **Файлы:** `key-os-service.mjs` (`ingestEvent`, строка с `cleanText(body.leadId, 100)`), `local-json-repository.mjs` (`upsertEvent`), `postgres-repository.mjs` (`ON CONFLICT … DO UPDATE SET delivery_count=…, last_seen_at=…`).
- **Статус:** Confirmed, воспроизведено на локальном сервере; для PostgreSQL подтверждено по SQL и имитации (приложение Б, блок B).
- **Результаты:**
  - Событие с `leadId: 123` (число) принято со статусом 202 и `leadId: null`. Ошибки нет, лид не привязан.
  - Событие без лида, затем то же событие с настоящим `leadId`: ответ 200 `duplicate: true`, `leadId` остаётся `null`. Привязка не обновляется ни локально, ни в SQL (`DO UPDATE` не трогает `lead_id`).
- **Влияние:** провайдер, который сначала присылает событие без лида и потом дополняет данные, никогда не получит привязку. События «висят» без лида, отчёты и права агента (видимость по лиду) работают неверно.
- **Что сделать:**
  1. В сервисе: если `leadId` передан, но не строка (или не UUID для PostgreSQL-режима), возвращать 422 `invalid_leadId`, а не отбрасывать.
  2. При повторе: если у записи `leadId` пуст, а в повторе есть, проставить (`COALESCE(ledger.lead_id, EXCLUDED.lead_id)` в SQL и аналог в локальном репозитории). Если оба заданы и различаются, вернуть 409 `lead_conflict` без изменения записи.
  3. Один контрактный тест на оба адаптера.
- **Критерии приёмки:** строки сценария из скрипта А дают 422 для числа, а повтор с настоящим `leadId` привязывает лид; конфликт двух разных лидов даёт 409; тест выполняется для локального репозитория и (через имитацию) для PostgreSQL-адаптера.

### BA-03 (Medium, P1) Скрипт миграции не проверяет, на какую базу он направлен

- **Файлы:** `scripts/migrate-postgres.mjs`, `package.json` (`db:migrate:internal`).
- **Статус:** Confirmed по коду.
- **Проблема:**
  - Единственная защита: переменная `KEY_ALLOW_INTERNAL_MIGRATIONS=1`. Проверки хоста и имени базы (`key_os_test`, loopback) есть только в `scripts/run-postgres-acceptance.sh`. Команда `npm run db:migrate:internal` с любой `KEY_DATABASE_URL` и этим флагом применит черновые миграции (`DESIGN ARTIFACT ONLY`) к любой базе, в том числе к рабочей. В тексте ошибки сказано «Never point this tool at production», но это только слова.
  - История миграций хранит только имя файла. Если применённый файл изменили, повторный запуск его пропустит (`SKIP … already recorded`). Из-за `CREATE TABLE IF NOT EXISTS` расхождение схемы тоже не обнаруживается.
- **Что сделать:** перенести проверку цели из `run-postgres-acceptance.sh` в общий модуль (например `scripts/target-guard.mjs`) и вызывать в обоих местах. По умолчанию разрешать только loopback и базу `key_os_test`; остальное только через два явных флага. В `key_os_schema_migrations` добавить колонку `sha256` и при повторном запуске сравнивать: при расхождении завершаться с ошибкой.
- **Критерии приёмки:** запуск `KEY_ALLOW_INTERNAL_MIGRATIONS=1 KEY_DATABASE_URL=postgres://u:p@db.example.com/prod node scripts/migrate-postgres.mjs` завершается отказом до любого запроса к базе (проверить тестом без реальной БД); изменённый применённый файл вызывает ошибку.

### BA-04 (Medium, P2) CI не запускает основные тесты

- **Файл:** `.github/workflows/postgres-acceptance.yml` (единственный workflow).
- **Статус:** Confirmed.
- **Проблема:** запуск только по `workflow_dispatch` и по `push` с фильтром путей: `docs/db/migrations/**`, `scripts/**`, `src/repositories/postgres-repository.mjs`, `tests/**`, `package.json`. Изменения в `src/application/key-os-service.mjs`, `src/server.mjs`, `src/store.mjs`, `public/**` не запускают ничего. Запросов на слияние (pull request) нет вообще. `npm install` без файла блокировки зависимостей (`package-lock.json` отсутствует), `actions/checkout@v4` и `setup-node@v4` указаны по тегам.
- **Что сделать:** добавить `ci.yml`: `push` и `pull_request` без фильтра путей, `npm ci`, `npm test` на Node 20 и 22. Добавить `package-lock.json`. Закрепить действия по SHA.
- **Критерии приёмки:** изменение только в `public/app.js` запускает `npm test` в CI.

### BA-05 (Medium, P2) Два экземпляра на один файл теряют данные

- **Файлы:** `src/store.mjs`, `src/server.mjs` (путь к файлу из `KEY_LOCAL_DATA_FILE`).
- **Статус:** Confirmed (приложение В).
- **Результат:** два сервера (порты 4191 и 4192) на один файл, по 10 лидов в каждый поочерёдно: создано 20, в файле 13. Потеряно 7 (35 %), ошибок клиенту не возвращается. Комментарий в `local-json-repository.mjs` честно пишет «not multi-process safe», но защиты нет, а `PORT=... npm start` даёт второй экземпляр одной командой.
- **Что сделать:** при старте создавать файл блокировки `store.json.lock` (эксклюзивное создание с PID), при существующем живом PID отказываться запускаться с понятным сообщением; снимать блокировку при остановке; устаревший файл блокировки (процесса нет) удалять.
- **Критерии приёмки:** скрипт В выводит «второй экземпляр отказался стартовать» вместо потери данных.

### BA-06 (Low, P3) Слабая проверка входных данных

- **Файл:** `src/application/key-os-service.mjs`.
- **Статус:** Confirmed (приложение А, блок 3).
- **Результаты:**
  - `dueAt: 0` и `dueAt: false` при создании задачи принимаются как «без срока» (`body.dueAt ? … : null`), ошибки нет. `dueAt` без часового пояса отклоняется корректно.
  - Телефон принимается любым текстом (`abc`, `12`, `<script>…`); в интерфейсе он экранируется, но данные остаются мусорными.
  - Имя с управляющим символом направления текста `U+202E` и нулевой ширины сохраняется без изменений (подмена отображения в таблице).
  - Статусы лида и задачи меняются без ограничений (`closed → new`, `done → open`).
- **Что сделать:** `dueAt` принимать только `undefined`, `null`, пустую строку или корректную строку даты; остальные типы 422. Телефон: после нормализации (по тому же правилу, что в V46.8, D-05) минимум 10 цифр, иначе 422. Удалять из текстовых полей символы `U+200B–U+200F`, `U+202A–U+202E`, `U+2066–U+2069`. Переходы статусов вынести в таблицу допустимых; правила согласовать с владельцем (до согласования оставить текущее поведение и записать в `REPOSITORY_CONTRACT.md`).

### BA-07 (Low, P3) Некорректный URL даёт 500

- **Файл:** `src/server.mjs`, `decodeURIComponent(url.pathname)` (статика) и в обработчиках `/api/leads/:id`.
- **Статус:** Confirmed: `GET /%E0%A4%A` → `500 Internal Server Error`.
- **Что сделать:** оборачивать декодирование, при `URIError` отвечать 400 `invalid_url`. Тест на `GET /%E0%A4%A`, `PATCH /api/leads/%E0%A4%A`.

### BA-08 (Medium, P2, латентно) Ошибки доступа в PostgreSQL-адаптере становятся HTTP 500

- **Файл:** `src/repositories/postgres-repository.mjs`: `requireRole`, `assertActiveOrganization`, `assertActiveMembership`, `requireUuid`.
- **Статус:** Confirmed на имитации пула (приложение Б, блок A); адаптер пока не подключён к серверу. В `docs/security/ROLE_AUTHORIZATION_DRAFT.md` это названо открытым блокером № 3 (сопоставление `role_not_authorized:*` с 403 не сделано), то есть не новое, а подтверждённое открытое.
- **Проблема:** все эти проверки бросают обычный `Error` без свойства `status`, а `server.mjs` превращает такие ошибки в 500 `internal_error`. Агент, которому запрещено создавать задачи, получит 500 вместо 403; неактивная организация или неактивный участник тоже 500.
- **Что сделать:** вводить класс ошибки с кодом и статусом (`403 forbidden`, `422 invalid_assignee`) и использовать его во всех проверках; тест на каждую проверку.

### BA-09 (Medium, P2, латентно) Контракт адаптеров и интерфейса не совпадает

- **Статус:** Confirmed на имитации; требует решений владельца.
- **Расхождения:**
  1. Интерфейс предлагает ответственных из зашитого списка `Не назначен / Агент 01 / Агент 02 / Агент 03` (`public/app.js`, строка 57). Локальный репозиторий принимает любую строку, PostgreSQL-адаптер требует UUID пользователя. Назначение лида из интерфейса в режиме PostgreSQL даёт `assignedToUserId_must_be_uuid` и 500.
  2. Роль `viewer` есть в схеме, но `requireReadableRole` её не пускает. Это намеренное «закрыто по умолчанию» (`ROLE_AUTHORIZATION_DRAFT.md`), пока владелец не утвердит права; дефектом не считаю, но решение нужно принять (вопрос 1 ниже).
  3. Агент в PostgreSQL-адаптере не может создавать и менять задачи и лиды (документ: «Deny until task permissions are decided»). В основном сервере V46.8 агент меняет статус своей задачи. Тоже решение владельца, а не ошибка кода; важно, чтобы обе подсистемы пришли к одной политике (вопрос 2 ниже).
  4. Список ограничен 200 записями без указателя страницы и без признака усечения; счётчики на панели считают все записи, список показывает 200.
  5. Идентификаторы демо-данных (`lead_demo_001`) не UUID: перенос локальных данных в PostgreSQL невозможен без отображения идентификаторов.
- **Что сделать:** (1) выдавать список ответственных с сервера (`GET /api/assignees`) и передавать UUID; (2) после решения по `viewer` отразить его в матрице прав; (3) согласовать матрицу в `docs/security/ROLE_AUTHORIZATION_DRAFT.md` с `AUTHORIZATION_DECISION_REGISTER_V46_8.md`; (4) пагинация с составным курсором (см. R-04 из раунда 2: курсор с микросекундами); (5) демо-данные с UUID. Один набор контрактных тестов выполнять и над локальным репозиторием, и над PostgreSQL-адаптером.

### BA-10 (Medium, P2) Недочёты SQL и адаптера PostgreSQL

- **Файлы:** `postgres-repository.mjs`, `001_team_scaling_schema_draft.sql`.
- **Статус:** Confirmed.
- **Проблемы:**
  1. `UPDATE tasks SET status=…, updated_by_user_id=…, version=version+1 …` не обновляет `updated_at`, триггера нет: время последнего изменения задачи устаревает. (У лидов `updated_at` обновляется через `changes.updatedAt` с часов приложения, а не БД.)
  2. `audit_log.request_id` существует, но `recordAudit` его не заполняет: сопоставить запись аудита с запросом нельзя.
  3. Журнал аудита не защищён от изменения: триггеров `UPDATE`/`DELETE`/`TRUNCATE` нет, права на таблицу не описаны (в комментарии схемы это признано). В основном проекте это уже решено миграцией `006_audit_append_only.sql` (V46.8).
  4. `UNIQUE (organization_id, user_id, role)` и составные ключи сделаны, но активность участника проверяется только кодом (признано в комментарии).
- **Что сделать:** обновлять `updated_at = now()` в `UPDATE tasks` и `UPDATE leads` (и/или триггер); принимать `requestId` из контекста и писать его в аудит; добавить миграцию с защитой аудита от `UPDATE`, `DELETE`, `TRUNCATE` по образцу V46.8; тесты в `postgres-auth-schema.integration.test.mjs`.
- **Критерии приёмки:** интеграционный тест (на одноразовой PostgreSQL): `updated_at` задачи растёт после смены статуса; `UPDATE audit_log` и `DELETE FROM audit_log` отклоняются.

### BA-11 (Low, P3, Hypothesis) Число запросов к БД и индексы

- На один просмотр списка адаптер делает 5 обращений (`BEGIN`, проверка организации, проверка участника, сам запрос, `COMMIT`), на создание лида 7 (измерено на имитации). Проверка организации выполняется дважды (отдельно и в составе проверки участника).
- В схеме нет индекса под `ORDER BY updated_at DESC, id` по организации без фильтра статуса (`leads_org_status_updated_idx` начинается с `status`) и под `ORDER BY created_at DESC, id` задач по организации.
- **Что сделать:** объединить проверки в один запрос; снять `EXPLAIN (ANALYZE, BUFFERS)` на тестовых данных (например 100 тыс. лидов) и добавить индексы только по результатам измерения. Приложить числа.

### BA-12 (Low, P3) Интерфейс админки

- **Статус:** Confirmed по коду; в браузере не запускалось.
- Модальное окно не закрывается клавишей Escape и не удерживает фокус (в `app.js` нет обработчика `keydown`, есть `role="dialog"` и `aria-modal`); закрытие кликом по фону теряет введённые данные без предупреждения.
- Пользователь видит технические коды (`stale_version`, `no_changes`, `HTTP 500`).
- `loadAll` ждёт все шесть запросов через `Promise.all`: сбой любого (например 403 на `/api/audit` у агента в режиме PostgreSQL) делает всю панель «Backend недоступен».
- Срок задачи вводится через `prompt()`.
- Нет `prefers-reduced-motion` в стилях.
- **Что сделать:** Escape и возврат фокуса; перевод кодов ошибок в понятные сообщения (таблица кодов на клиенте, неизвестный код выводится общим текстом); `Promise.allSettled` с частичной отрисовкой и отдельным сообщением по каждому разделу; поле даты вместо `prompt()`.

### BA-13 (Info) Документация

- `README.md`: «No `npm install` is needed: runtime uses only Node.js built-in modules» противоречит `package.json` (`pg` нужен для адаптера PostgreSQL, миграций и интеграционных тестов). Пример команды `cd KEY_OS_LOCAL_ADMIN_2026-10-22` не совпадает с именем папки в архиве.
- `KEY_OS_BACKEND_REFACTOR_REPORT_2026-10-23.md` сообщает, что итоговый прогон записан в приложенном выводе. В `evidence/STATIC_TEST_OUTPUT_2026-10-23.txt` результат старого прогона: 38 тестов, 36 прошли, 2 пропущено. Мой прогон текущего кода: 40 тестов, 38 прошли, 2 пропущено. Обновить файл вывода.
- Отчёты честно указывают ограничения (нет аутентификации, PostgreSQL не подключён и не проверен); это стоит сохранить.

### BA-14 (Medium, P1) Аудит переназначения не содержит прежнего ответственного

- **Файлы:** `src/application/key-os-service.mjs`, `updateLead`: `recordAudit('lead.updated', 'lead', lead.id, { status, assignedTo, version })`; то же в обоих репозиториях.
- **Источник требования:** `docs/decisions/ACCESS_POLICY_PRELIMINARY.md`, пункт 4: переназначение должно оставлять запись аудита с тем, кто выполнил действие, когда, какой лид, **прежний и новый ответственный**.
- **Статус:** Confirmed, воспроизведено (приложение Г).
- **Результат:** после смены ответственного `Агент 01 → Агент 02` и затем статуса `new → qualified` в аудите две записи `lead.updated` с содержимым `{"status":"new","assignedTo":"Агент 02","version":2}` и `{"status":"qualified","assignedTo":"Агент 02","version":3}`. Прежнего значения нет, нельзя отличить переназначение от смены статуса, в локальном режиме нет и поля актора (в PostgreSQL актор пишется в `actor_user_id`).
- **Влияние:** требование политики доступа не выполнено; по журналу нельзя восстановить, у кого был лид до переназначения.
- **Что сделать:** добавить в репозитории возврат прежних значений (например `{ kind: 'updated', item, previous: { status, assignedTo } }`), писать в аудит `previousStatus`, `previousAssignedTo`, `changedFields`; для переназначения использовать отдельное действие `lead.reassigned`. Для PostgreSQL получить прежние значения тем же запросом (`UPDATE … RETURNING` с подзапросом по `FOR UPDATE` или предварительный `SELECT … FOR UPDATE` в той же транзакции).
- **Критерии приёмки:** тест из приложения Г печатает «да» для прежнего ответственного; тест на оба адаптера; запись содержит `previousAssignedTo`, `assignedTo`, `actorUserId` (в PostgreSQL).

### BA-15 (Medium, P2, проект) Пробелы в проекте аутентификации

- **Файлы:** `docs/security/AUTHENTICATION_ARCHITECTURE_DRAFT.md`, `docs/db/migrations/002_auth_credentials_sessions_draft.sql`, `001_team_scaling_schema_draft.sql`.
- **Статус:** Hypothesis (это проектные замечания; кода аутентификации нет). Остальное в проекте продумано хорошо: хеш токена, отдельная защита CSRF, Argon2id, одинаковый ответ при ошибке входа, отзыв сессий при смене роли.
- **Пробелы:**
  1. **Несколько организаций.** Участие в организации задаётся парой (организация, пользователь), пользователь может состоять в нескольких, а `AuthContext` содержит одну `organizationId`. В `auth_sessions` нет `organization_id`, в документе не сказано, как выбирается активная организация и как происходит её смена. Нужно: хранить активную организацию в сессии, проверять членство на каждом запросе, при смене организации выдавать новую сессию.
  2. **Время ответа при входе.** Для несуществующего email не описана фиктивная проверка хеша, поэтому по времени ответа можно перечислять учётные записи, несмотря на одинаковый текст ошибки.
  3. **Обновление `last_seen_at`.** Скользящий таймаут простоя требует записи, но не сказано, как часто. Запись на каждый запрос создаёт горячие строки; нужно обновлять не чаще раза в минуту.
  4. **IP клиента для ограничения частоты.** Лимит «по IP», но нет правила определения IP за обратным прокси (подмена `X-Forwarded-For` обходит лимит; та же ошибка, что для голосового маршрута V46.8).
  5. **События безопасности.** `audit_log.organization_id` обязателен, а внешний ключ актора составной с членством. Неудачный вход, неизвестный email, блокировка, отзыв сессии не вписываются в эту таблицу. Нужна отдельная таблица событий аутентификации (`user_id` может быть пустым, хеш email, IP или его хеш, результат, время) с ограничением срока хранения.
  6. **Токены приглашения и сброса.** Описаны в тексте (хеши, одноразовость, срок), но таблицы в миграции 002 нет; добавить в той же миграции или следующей.
- **Что сделать:** дополнить документ и схему перед реализацией; пункты 2–4 перенести в `AUTHENTICATION_ACCEPTANCE_CHECKLIST.md` как проверяемые требования с тестами.

### BA-16 (Medium, P2) Пробелы в интеграционных тестах PostgreSQL и очистка

- **Файлы:** `tests/postgres.integration.test.mjs`, `tests/postgres-auth-schema.integration.test.mjs`.
- **Статус:** Confirmed (чтение; наборы не запускались, они закрыты флагом).
- **Что не покрыто:** задачи (создание, смена статуса, конфликт версий, внешний ключ на лид), роль `agent` (видимость только назначенных лидов, запрет переназначения, чужие объекты), роль `manager`, организация в статусе `suspended`, событие с лидом другой организации, `updated_at`, курсор и пагинация. Запросы агента и задач только проверяются на имитации пула в `postgres-repository.contract.test.mjs`, а не на реальной базе. «Открытые блокеры» в `POSTGRES_ACCEPTANCE_BLOCKER_REPORT.md` как раз про видимость агента и авторизацию, но тестов под них нет.
- **Очистка:** `finally` удаляет строки через `DELETE` с `.catch(() => {})`. Если в рамках BA-10 появятся триггеры, запрещающие `DELETE` в `audit_log`, очистка тихо перестанет работать, и тестовые данные останутся в базе без сообщения об ошибке.
- **Что сделать:** добавить тесты на перечисленное; для изоляции создавать отдельную схему (`CREATE SCHEMA test_<uuid>`) или базу на каждый прогон и удалять её целиком; ошибки очистки не глушить, а выводить предупреждением.

### BA-17 (Medium, P2, латентно) Некорректный идентификатор даёт ошибку базы и HTTP 500 вместо «не найдено»

- **Файлы:** `src/repositories/postgres-repository.mjs`: `getLead`, `getTask`, `updateLead`, `updateTask`, `insertTask` (`lead_id`), `upsertEvent` (`lead_id`) передают идентификаторы в SQL без проверки формата. Проверка UUID есть только для `organizationId`, `actorUserId` и ответственного.
- **Статус:** Likely. Адаптер подтверждённо отправляет значение вида `lead_demo_001` в запрос (приложение Д). Что PostgreSQL ответит на неверный UUID ошибкой с кодом `22P02` — известное поведение базы, но на живой базе я это не проверял (в моём прогоне базу имитирует заглушка, воспроизводящая этот код).
- **Нарушение контракта:** `docs/REPOSITORY_CONTRACT.md` требует «Unknown ID returns not-found». Локальный репозиторий возвращает 404 на любой неизвестный id. PostgreSQL-адаптер на строку, не являющуюся UUID, выбросит ошибку без `status`, и сервер ответит 500. Демо-данные используют идентификаторы вида `lead_demo_001`, интерфейс с ними будет получать 500.
- **Что сделать:** в начале каждой операции проверять `UUID.test(id)`; для `getLead`/`getTask` возвращать `null`, для `updateLead`/`updateTask` `{ kind: 'not_found' }`, для `createTask` и `ingestEvent` ошибку 422 `invalid_leadId` (см. BA-02). Контрактный тест, общий для обоих адаптеров.
- **Критерии приёмки:** скрипт Д показывает 404/422 вместо исключений; интеграционный тест на живой базе подтверждает отсутствие `22P02`.

### BA-18 (Low, P3) Часть тестов проверяет текст кода, а не поведение

- **Файлы:** `tests/migration-contract.test.mjs`, `tests/postgres-repository.contract.test.mjs`.
- **Статус:** Confirmed (чтение).
- **Наблюдение:** `migration-contract.test.mjs` читает исходник `migrate-postgres.mjs` и проверяет регулярным выражением порядок строк `BEGIN … INSERT INTO key_os_schema_migrations … COMMIT`. В контрактных тестах адаптера 23 из 57 проверок смотрят на текст SQL, остальные работают с имитацией пула. Такие тесты проходят при корректной «форме» кода и не ловят логические ошибки: BA-02 (привязка события), BA-10 (`updated_at`), BA-17 (идентификаторы) и BA-14 (прежний ответственный) все проходят все 40 тестов.
- **Что сделать:** оставить эти тесты как быстрые дымовые, но запрещать считать их подтверждением корректности. Поведение проверять на одноразовой PostgreSQL (BA-16) и общим набором контрактных тестов для обоих адаптеров. В отчётах разделять «проверено на имитации» и «проверено на базе».

## 4a. Сверка `docs/REPOSITORY_CONTRACT.md` с реализацией

| Заявление контракта | Результат |
|---|---|
| Успешное обновление увеличивает `version` ровно на 1 | Подтверждено на локальном сервере (20 параллельных запросов: один успех, 19 конфликтов 409) |
| Конфликт версии не создаёт запись аудита | Подтверждено тестами |
| PATCH без изменяемого поля даёт `422 no_changes`, неизвестные поля `422 unsupported_fields` | Подтверждено (в том числе `__proto__` в сыром JSON) |
| Запись аудита и изменение в одной транзакции, при сбое аудита откат | Подтверждено в тесте на имитации; на базе не проверено |
| Создание задачи проверяет лид внутри организации | Подтверждено по коду (`getLead` с фильтром организации) |
| Идемпотентность события через `ON CONFLICT` | Подтверждено по коду; привязка лида при повторе теряется (BA-02) |
| Неизвестный id возвращает «не найдено» | Локально да; в PostgreSQL для неверного формата id нет (BA-17) |
| Пример SQL обновляет `updated_at = now()` | Реальный адаптер: у задач `updated_at` не обновляется, у лидов берётся время приложения (BA-10) |
| Локальный и PostgreSQL-адаптеры дают одинаковое наблюдаемое поведение | Нет: различаются порядок списков (новые первыми по вставке против `updated_at DESC`), лимит (без лимита против 200), значение ответственного (строка против UUID), реакция на неверный id, привязка события к лиду |

## 5. Порядок работ

1. BA-03 (защита цели миграций), BA-01, BA-02, BA-14.
2. BA-04 (CI), BA-05, BA-08, BA-10, BA-16, BA-17.
3. BA-09 (после решений владельца о ролях и назначении ответственных), BA-15 (до реализации аутентификации), BA-06, BA-07.
4. BA-11, BA-12, BA-13, BA-18.

## 6. Вопросы владельцу

1. Какие права у роли `viewer` и кто назначает ответственных за лиды (связано с AUTH-15 из V46.8)?
2. Может ли агент создавать задачи и менять статус своих задач (в основном сервере может, в адаптере нет)?
3. Нужно ли хранить аудит бессрочно в локальном режиме или допустимо усечение с явной записью об усечении?

---

## Приложение А. `probe_runtime.mjs` (BA-01, BA-02, BA-06, BA-07)

Положить в корень `KEY_OS_LOCAL_ADMIN`, запускать `node probe_runtime.mjs`. Скрипт сам запускает сервер на порту 4199 с временным файлом данных `/tmp/probe/store.json`.

```js
import net from 'node:net';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
const PORT=4199, BASE=`http://127.0.0.1:${PORT}`;
fs.rmSync('/tmp/probe',{recursive:true,force:true}); fs.mkdirSync('/tmp/probe');
const srv=spawn('node',['src/server.mjs'],{env:{...process.env,PORT:String(PORT),HOST:'127.0.0.1',KEY_LOCAL_DATA_FILE:'/tmp/probe/store.json'},stdio:['ignore','pipe','pipe']});
let log='';srv.stdout.on('data',d=>log+=d);srv.stderr.on('data',d=>log+=d);let exited=null;srv.on('exit',c=>exited=c);
await new Promise(r=>setTimeout(r,800));
const J={'content-type':'application/json'};
const post=(p,b,h={})=>fetch(BASE+p,{method:'POST',headers:{...J,...h},body:JSON.stringify(b)});
const jr=async r=>{let b;try{b=await r.json();}catch{b=null;}return {s:r.status,b};};
const raw=(req)=>new Promise(res=>{const s=net.connect(PORT,'127.0.0.1',()=>s.write(req));let d='';s.on('data',x=>d+=x);s.on('close',()=>res(d));setTimeout(()=>{s.destroy();res(d);},700);});
const line=(l,v)=>console.log(l.padEnd(58),v);

console.log('=== 1. сеть и заголовки ===');
let r=await fetch(BASE+'/api/health',{headers:{host:`127.0.0.1:${PORT}`}}); line('health',r.status);
let t=await raw(`GET /api/leads HTTP/1.1\r\nHost: evil.example.com\r\n\r\n`); line('Host: evil.example.com (DNS rebinding)',t.split('\r\n')[0]);
t=await raw(`GET /api/leads HTTP/1.1\r\nHost: localhost:${PORT}\r\nOrigin: http://evil.example.com\r\n\r\n`); line('Origin: чужой сайт',t.split('\r\n')[0]);
t=await raw(`GET /api/leads HTTP/1.1\r\nHost: localhost:${PORT}\r\nOrigin: null\r\n\r\n`); line('Origin: null',t.split('\r\n')[0]);
t=await raw(`GET /api/leads HTTP/1.1\r\nHost: localhost:9999\r\nOrigin: http://localhost:9999\r\n\r\n`); line('Origin: localhost, другой порт',t.split('\r\n')[0]);
t=await raw(`GET /api/leads HTTP/1.1\r\nHost: localhost:${PORT}\r\n\r\n`); line('запрос без Origin (curl, другая программа)',t.split('\r\n')[0]);

console.log('\n=== 2. пути и ошибки разбора ===');
for (const p of ['/%E0%A4%A','/..%2f..%2fsrc/server.mjs','/%2e%2e/src/server.mjs','/../package.json','/%00','/data/seed.json','/app.js']) {
  t=await raw(`GET ${p} HTTP/1.1\r\nHost: localhost:${PORT}\r\n\r\n`); line('GET '+p,t.split('\r\n')[0]);
}
r=await fetch(BASE+'/',{method:'HEAD'}); line('HEAD /',r.status);
r=await fetch(BASE+'/api/leads',{method:'DELETE'}); line('DELETE /api/leads',r.status);
r=await fetch(BASE+'/api/leads',{method:'POST',headers:{'content-type':'text/plain'},body:'{}'}); line('POST text/plain',r.status);
r=await fetch(BASE+'/',{method:'POST',headers:J,body:'{}'}); line('POST / (статика)',r.status);

console.log('\n=== 3. ввод ===');
const mk=async(b)=>jr(await post('/api/leads',b));
let x=await mk({name:'Тест',email:'a@b.ru',__proto__:{status:'closed'}}); line('__proto__ через объект JS',JSON.stringify(x));
r=await fetch(BASE+'/api/leads',{method:'POST',headers:J,body:'{"name":"Т","email":"a@b.ru","__proto__":{"status":"closed"}}'}); line('__proto__ в сыром JSON',(await jr(r)).s+' '+JSON.stringify((await jr(r)).b));
x=await mk({name:'\u202eмоя\u200bтест',phone:'<script>alert(1)</script>'}); line('bidi/zero-width/теги в имени и телефоне',JSON.stringify({s:x.s,name:JSON.stringify(x.b?.item?.name),phone:x.b?.item?.phone}));
x=await mk({name:'Тест',phone:'abc'}); line('телефон "abc"',x.s);
x=await mk({name:'Тест',phone:'12'}); line('телефон "12"',x.s);
const lead=(await mk({name:'База',phone:'+7 900 000-00-00'})).b.item;
for (const d of [0,false,null,'', 'garbage', '2026-13-45T00:00:00Z', '2026-10-25T10:30:00']) { const y=await jr(await post('/api/tasks',{leadId:lead.id,title:'T',dueAt:d})); line('создание задачи dueAt='+JSON.stringify(d),y.s+' '+(y.b?.error||('unscheduled='+y.b?.item?.unscheduled))); }
let ev=await jr(await post('/api/events/ingest',{provider:'p',externalEventId:'e1',type:'t',leadId:123})); line('событие с leadId=123 (число)',ev.s+' leadId='+JSON.stringify(ev.b?.item?.leadId));
ev=await jr(await post('/api/events/ingest',{provider:'p',externalEventId:'e1',type:'t',leadId:lead.id})); line('то же событие повторно, но с настоящим leadId',ev.s+' duplicate='+ev.b?.duplicate+' leadId='+JSON.stringify(ev.b?.item?.leadId));
let st=await jr(await post('/api/leads',{name:'Статусы',email:'s@s.ru',status:'closed'})); const sl=st.b.item;
const pa=await jr(await fetch(BASE+'/api/leads/'+sl.id,{method:'PATCH',headers:J,body:JSON.stringify({status:'new',expectedVersion:1})})); line('closed -> new (переход без ограничений)',pa.s+' status='+pa.b?.item?.status);
const pb=await jr(await fetch(BASE+'/api/tasks/'+encodeURIComponent('../x'),{method:'PATCH',headers:J,body:JSON.stringify({status:'done',expectedVersion:1})})); line('PATCH задачи с id "../x"',pb.s);

console.log('\n=== 4. конкурентность (20 параллельных PATCH с одной версией) ===');
const base=(await mk({name:'Гонка',email:'g@g.ru'})).b.item;
const res=await Promise.all(Array.from({length:20},(_, i)=>fetch(BASE+'/api/leads/'+base.id,{method:'PATCH',headers:J,body:JSON.stringify({assignedTo:'Агент '+i,expectedVersion:1})}).then(r=>r.status)));
line('результаты',JSON.stringify(res.reduce((a,s)=>(a[s]=(a[s]||0)+1,a),{})));

console.log('\n=== 5. журнал аудита: вытеснение дубликатами событий ===');
let before=(await (await fetch(BASE+'/api/audit')).json()).items; line('записей в /api/audit до (лимит выдачи 200)',before.length);
const firstId=before[before.length-1].id;
for(let i=0;i<550;i++) await post('/api/events/ingest',{provider:'flood',externalEventId:'same',type:'x'});
const store=JSON.parse(fs.readFileSync('/tmp/probe/store.json','utf8'));
line('записей аудита в файле после 550 повторов',store.audit.length);
line('самая ранняя запись аудита (создание лида) сохранилась?',store.audit.some(a=>a.action==='lead.created')?'да':'НЕТ, вытеснена');
line('доля записей event.duplicate в журнале',(store.audit.filter(a=>a.action==='event.duplicate').length/store.audit.length*100).toFixed(0)+'%');
console.log('\n=== 6. рост времени записи при увеличении данных ===');
const timing=[];
for (const target of [200,800,1600]) { const have=JSON.parse(fs.readFileSync('/tmp/probe/store.json','utf8')).leads.length; for(let i=have;i<target;i++) await post('/api/leads',{name:'Масс '+i,email:`m${i}@m.ru`});
  const t0=Date.now(); for(let k=0;k<20;k++) await post('/api/leads',{name:'Замер',email:`z${target}_${k}@m.ru`}); timing.push([target,((Date.now()-t0)/20).toFixed(1)]); }
timing.forEach(([n,ms])=>line(`лидов ≈ ${n}: среднее время создания лида`,ms+' мс'));
line('размер файла данных',(fs.statSync('/tmp/probe/store.json').size/1024).toFixed(0)+' КБ');
srv.kill(); console.log('\nпроцесс сервера завершился сам до конца проверки:',exited!==null);
```

Фактический результат (фрагменты): `GET /%E0%A4%A` → 500; `событие с leadId=123` → 202, `leadId=null`; повтор с настоящим `leadId` → 200, `duplicate=true`, `leadId=null`; 20 параллельных PATCH → `{"200":1,"409":19}`; после 550 повторов в файле 500 записей аудита, 100 % `event.duplicate`, `lead.created` вытеснена; создание лида: около 4 мс при 200 лидах, 6,5 мс при 800, 9,8 мс при 1600 (размер файла 765 КБ).

## Приложение Б. `probe_pg_adapter.mjs` (BA-02, BA-08, BA-09, BA-10, BA-11)

Запускать `node probe_pg_adapter.mjs` из корня. Имитация пула записывает SQL и возвращает заготовленные строки; это не заменяет проверку на живой PostgreSQL.

```js
import { PostgresRepository } from './src/repositories/postgres-repository.mjs';
import { KeyOsService } from './src/application/key-os-service.mjs';
const ORG='11111111-1111-4111-8111-111111111111', USER='22222222-2222-4222-8222-222222222222', USER2='33333333-3333-4333-8333-333333333333', LEAD='44444444-4444-4444-8444-444444444444';
function fake(role){
  const log=[];
  const q=async(sql,p=[])=>{ const s=String(sql).replace(/\s+/g,' ').trim(); log.push({s,p});
    if(/^BEGIN|^COMMIT|^ROLLBACK/.test(s)) return {rows:[],rowCount:0};
    if(/SELECT status FROM organizations/.test(s)) return {rows:[{status:'active'}],rowCount:1};
    if(/FROM organization_memberships m/.test(s)) return {rows:[{membership_status:'active',user_status:'active',organization_status:'active',role}],rowCount:1};
    if(/^UPDATE tasks/.test(s)) return {rows:[{id:'t',lead_id:LEAD,title:'x',status:'done',due_at:null,version:2,created_at:new Date()}],rowCount:1};
    if(/^SELECT \* FROM leads WHERE organization_id=\$1 AND id=\$2/.test(s)||/FROM leads WHERE organization_id=\$1 AND id=\$2/.test(s)) return {rows:[{id:LEAD,name:'L',status:'new',version:1,created_at:new Date(),updated_at:new Date()}],rowCount:1};
    if(/INSERT INTO external_event_ledger/.test(s)) return {rows:[{id:'e',provider:'p',external_event_id:'e1',event_type:'t',lead_id:null,status:'accepted',delivery_count:2,first_seen_at:new Date(),last_seen_at:new Date(),inserted:false}],rowCount:1};
    return {rows:[],rowCount:0}; };
  const client={query:q,release(){}};
  return {pool:{connect:async()=>client,query:q},log};
}
const line=(l,v)=>console.log(l.padEnd(62),v);
async function svc(role){ const f=fake(role); return {s:new KeyOsService(new PostgresRepository({pool:f.pool,organizationId:ORG,actorUserId:USER})),log:f.log}; }
const tryit=async(l,fn)=>{ try{ const r=await fn(); line(l,'OK '+JSON.stringify(r).slice(0,90)); }catch(e){ line(l,`ИСКЛЮЧЕНИЕ message=${e.message} | status=${e.status} (сервер ответит ${Number.isInteger(e.status)?e.status:500})`); } };

console.log('=== A. роли и коды ответов ===');
let a=await svc('agent'); await tryit('agent: смена статуса задачи',()=>a.s.updateTask(LEAD,{status:'done',expectedVersion:1}));
await tryit('agent: создание задачи по своему лиду',()=>a.s.createTask({leadId:LEAD,title:'T'}));
await tryit('agent: создание лида',()=>a.s.createLead({name:'N',email:'a@b.ru'}));
await tryit('agent: журнал аудита',()=>a.s.listAudit());
a=await svc('viewer'); await tryit('viewer: просмотр лидов',()=>a.s.listLeads());
a=await svc('manager'); await tryit('manager: назначить лид на имя «Агент 01» (так делает интерфейс)',()=>a.s.updateLead(LEAD,{assignedTo:'Агент 01',expectedVersion:1}));

console.log('\n=== B. SQL, который строит адаптер ===');
a=await svc('manager'); await a.s.updateTask(LEAD,{status:'done',expectedVersion:1});
const u=a.log.find(x=>/^UPDATE tasks/.test(x.s)); line('UPDATE задачи',u.s.slice(0,200)); line('  обновляется ли updated_at у задачи?',/updated_at/.test(u.s)?'да':'НЕТ');
a=await svc('manager'); await a.s.ingestEvent({provider:'p',externalEventId:'e1',type:'t',leadId:LEAD});
const e=a.log.find(x=>/INSERT INTO external_event_ledger/.test(x.s)); line('ON CONFLICT ... DO UPDATE SET',e.s.slice(e.s.indexOf('DO UPDATE'),e.s.indexOf('RETURNING')).trim()); line('  обновляется ли lead_id при повторе события?',/DO UPDATE SET[^R]*lead_id/.test(e.s)?'да':'НЕТ');
a=await svc('manager'); await a.s.listLeads(); line('лимит списка лидов (LIMIT $2)',JSON.stringify(a.log.find(x=>/FROM leads WHERE organization_id = \$1 ORDER/.test(x.s))?.p.slice(1)));
a=await svc('manager'); await a.s.getDashboard(); line('запросов к БД на один запрос дашборда',a.log.length+' (включая BEGIN/COMMIT и две проверки членства)');
a=await svc('manager'); await a.s.listLeads(); line('запросов к БД на один просмотр списка лидов',a.log.length);
a=await svc('manager'); await a.s.createLead({name:'N',email:'a@b.ru',assignedTo:USER2}); line('создание лида: запросов к БД',a.log.length);
console.log('\n=== C. audit_log.request_id ===');
a=await svc('manager'); await a.s.createLead({name:'N',email:'a@b.ru'}); const au=a.log.find(x=>/INSERT INTO audit_log/.test(x.s)); line('INSERT INTO audit_log содержит request_id?',/request_id/.test(au.s)?'да':'НЕТ');
```

Фактический результат (фрагменты): для `agent`, `viewer` и назначения по имени `Агент 01` исключения без свойства `status` (сервер ответит 500); `UPDATE tasks` не обновляет `updated_at`; `ON CONFLICT … DO UPDATE` не обновляет `lead_id`; лимит списка 200; 5 обращений к БД на просмотр списка, 7 на создание лида; `INSERT INTO audit_log` без `request_id`.

## Приложение В. `probe_resilience.mjs` (BA-05 и проверка устойчивости)

```js
import net from 'node:net'; import { spawn } from 'node:child_process'; import fs from 'node:fs';
const PORT=4198; fs.rmSync('/tmp/probe2',{recursive:true,force:true}); fs.mkdirSync('/tmp/probe2');
const srv=spawn('node',['src/server.mjs'],{env:{...process.env,PORT:String(PORT),KEY_LOCAL_DATA_FILE:'/tmp/probe2/store.json'},stdio:['ignore','pipe','pipe']});
let out='',exited=null;srv.stderr.on('data',d=>out+=d);srv.on('exit',c=>exited=c);
await new Promise(r=>setTimeout(r,700));
const health=()=>fetch(`http://127.0.0.1:${PORT}/api/health`).then(r=>r.status).catch(e=>'ERR');
const raw=(p,w=250)=>new Promise(res=>{const s=net.connect(PORT,'127.0.0.1',()=>{s.write(p);setTimeout(()=>{s.destroy();res();},w);});s.on('error',()=>{});});
await raw(`POST /api/leads HTTP/1.1\r\nHost: localhost:${PORT}\r\nContent-Type: application/json\r\nContent-Length: 500\r\n\r\n{"name":"x"`);
console.log('обрыв загрузки JSON -> health',await health(),'| процесс жив',exited===null);
await raw(`POST /api/leads HTTP/1.1\r\nHost: localhost:${PORT}\r\nContent-Type: application/json\r\nContent-Length: 70000\r\n\r\n`+'a'.repeat(1000));
console.log('тело больше 64 КБ + обрыв -> health',await health(),'| процесс жив',exited===null);
// повреждённый файл данных: сервер должен отказаться стартовать, не затирая файл
srv.kill(); await new Promise(r=>setTimeout(r,300));
fs.writeFileSync('/tmp/probe2/store.json','{"meta":{"schemaVersion":1},"leads":[');  // оборванный JSON
const s2=spawn('node',['src/server.mjs'],{env:{...process.env,PORT:String(PORT),KEY_LOCAL_DATA_FILE:'/tmp/probe2/store.json'},stdio:['ignore','pipe','pipe']});
let o2='';s2.stderr.on('data',d=>o2+=d); let c2=null; s2.on('exit',c=>c2=c);
await new Promise(r=>setTimeout(r,900));
console.log('старт с повреждённым файлом: код выхода',c2,'| файл не затёрт:',fs.readFileSync('/tmp/probe2/store.json','utf8').startsWith('{"meta"'),'| сообщение:',o2.split('\n').find(l=>/unreadable|Error/.test(l))?.slice(0,120));
s2.kill();
// запись в каталог без прав / переполнение: не проверяется; два процесса на один файл
fs.rmSync('/tmp/probe2/store.json');
const a=spawn('node',['src/server.mjs'],{env:{...process.env,PORT:'4191',KEY_LOCAL_DATA_FILE:'/tmp/probe2/store.json'},stdio:'ignore'});
const b=spawn('node',['src/server.mjs'],{env:{...process.env,PORT:'4192',KEY_LOCAL_DATA_FILE:'/tmp/probe2/store.json'},stdio:'ignore'});
await new Promise(r=>setTimeout(r,900));
const mk=(p,n)=>fetch(`http://127.0.0.1:${p}/api/leads`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({name:n,email:n+'@t.ru'})});
for(let i=0;i<10;i++){ await mk(4191,'A'+i); await mk(4192,'B'+i); }
const st=JSON.parse(fs.readFileSync('/tmp/probe2/store.json','utf8'));
console.log('два процесса, один файл: создано 20 лидов, в файле',st.leads.length,'(потеряно',20-st.leads.length+')');
a.kill();b.kill();
```

Фактический результат: обрыв загрузки (в том числе тела больше 64 КБ) процесс не роняет; повреждённый файл: код выхода 1, файл не затёрт; два экземпляра на один файл: создано 20 лидов, в файле 13 (потеряно 7).

## Приложение Г. `probe_audit_before_after.mjs` (BA-14)

Запускать из корня `KEY_OS_LOCAL_ADMIN`: `node probe_audit_before_after.mjs`.

```js
import { LocalJsonRepository } from './src/repositories/local-json-repository.mjs';
import { KeyOsService } from './src/application/key-os-service.mjs';
import fs from 'node:fs';
fs.rmSync('/tmp/probe3',{recursive:true,force:true});
const repo=new LocalJsonRepository({filePath:'/tmp/probe3/store.json',seedPath:'./data/seed.json'});
await repo.init(); const svc=new KeyOsService(repo);
const lead=await svc.createLead({name:'Аудит',email:'a@a.ru',assignedTo:'Агент 01',status:'new'});
await svc.updateLead(lead.id,{assignedTo:'Агент 02',expectedVersion:1});
await svc.updateLead(lead.id,{status:'qualified',expectedVersion:2});
const audit=await svc.listAudit();
for (const a of audit.filter(x=>x.entityId===lead.id).reverse()) console.log(a.action.padEnd(14),JSON.stringify(a.details));
console.log('\nесть ли в записях переназначения прежний ответственный (требование ACCESS_POLICY п.4)?',
  audit.filter(x=>x.entityId===lead.id&&x.action==='lead.updated').some(a=>'previousAssignedTo' in a.details||'before' in a.details||'from' in a.details)?'да':'НЕТ');
console.log('есть ли поле актора (кто выполнил)?',audit.some(a=>'actor' in a||'actorId' in a)?'да':'НЕТ');
```

Фактический результат:

```
lead.created   {"source":"Локальная админка","version":1}
lead.updated   {"status":"new","assignedTo":"Агент 02","version":2}
lead.updated   {"status":"qualified","assignedTo":"Агент 02","version":3}

есть ли в записях переназначения прежний ответственный (требование ACCESS_POLICY п.4)? НЕТ
есть ли поле актора (кто выполнил)? НЕТ
```

## Приложение Д. `probe_pg_ids.mjs` (BA-17)

Запускать из корня `KEY_OS_LOCAL_ADMIN`: `node probe_pg_ids.mjs`. Имитация пула воспроизводит ответ PostgreSQL `22P02` на строку, не являющуюся UUID; это допущение нужно подтвердить на одноразовой базе.

```js
import { PostgresRepository } from './src/repositories/postgres-repository.mjs';
import { KeyOsService } from './src/application/key-os-service.mjs';
const ORG='11111111-1111-4111-8111-111111111111', USER='22222222-2222-4222-8222-222222222222';
const seen=[];
const q=async(sql,p=[])=>{ const s=String(sql).replace(/\s+/g,' ').trim(); seen.push({s,p});
  if(/^BEGIN|^COMMIT|^ROLLBACK/.test(s)) return {rows:[],rowCount:0};
  if(/FROM organizations/.test(s)) return {rows:[{status:'active'}],rowCount:1};
  if(/FROM organization_memberships m/.test(s)) return {rows:[{membership_status:'active',user_status:'active',organization_status:'active',role:'manager'}],rowCount:1};
  // имитируем настоящую PostgreSQL: некорректный uuid в параметре для колонки uuid -> ошибка 22P02
  const bad=p.find(v=>typeof v==='string'&&!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&/\bid=\$|lead_id|\bid =/.test(s)&&v.length<100&&v!==undefined&&!/^(new|in_progress|qualified|closed|open|done|cancelled)$/.test(v)&&!/^\d{4}-/.test(v)&&!v.includes(' '));
  if(bad&&/WHERE organization_id=\$1 AND id=\$2|id=\$\d+ AND organization_id/.test(s)) throw Object.assign(new Error(`invalid input syntax for type uuid: "${bad}"`),{code:'22P02'});
  return {rows:[],rowCount:0}; };
const client={query:q,release(){}};
const svc=new KeyOsService(new PostgresRepository({pool:{connect:async()=>client,query:q},organizationId:ORG,actorUserId:USER}));
const line=(l,v)=>console.log(l.padEnd(52),v);
for (const [label,fn] of [
  ['PATCH лида с id "lead_demo_001"',()=>svc.updateLead('lead_demo_001',{status:'closed',expectedVersion:1})],
  ['создание задачи для лида "abc"',()=>svc.createTask({leadId:'abc',title:'T'})],
  ['событие с leadId "not-a-uuid"',()=>svc.ingestEvent({provider:'p',externalEventId:'e',type:'t',leadId:'not-a-uuid'})],
]) { try{ const r=await fn(); line(label,'ответ '+JSON.stringify(r)); } catch(e){ line(label,`исключение: ${e.message.slice(0,70)} | код БД ${e.code} | status=${e.status} → HTTP ${Number.isInteger(e.status)?e.status:500}`); } }
console.log('\nАдаптер передал в SQL идентификатор без проверки формата (значение "lead_demo_001" в параметрах):',seen.some(x=>x.p.includes('lead_demo_001')));
```

Фактический результат:

```
PATCH лида с id "lead_demo_001"       исключение: invalid input syntax for type uuid: "lead_demo_001" | код БД 22P02 | status=undefined → HTTP 500
создание задачи для лида "abc"         исключение: invalid input syntax for type uuid: "abc" | код БД 22P02 | status=undefined → HTTP 500
событие с leadId "not-a-uuid"          исключение: invalid input syntax for type uuid: "not-a-uuid" | код БД 22P02 | status=undefined → HTTP 500

Адаптер передал в SQL идентификатор без проверки формата (значение "lead_demo_001" в параметрах): true
```

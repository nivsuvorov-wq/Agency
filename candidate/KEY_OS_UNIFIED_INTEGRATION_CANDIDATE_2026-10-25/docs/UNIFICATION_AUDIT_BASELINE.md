# KEY OS — аудит объединения админки, backend и CRM

**Дата:** 2026-10-25  
**Статус:** архитектурный аудит завершён на уровне доступных исходников; код не объединялся.  
**Режим релиза:** `INTERNAL_ONLY` — без изменений.

## 1. Цель

Проверить фактические связи между Local Admin, Event Core V46.8 и backend-кандидатами; определить, можно ли их безопасно объединить и какой разрыв нужно закрыть первым.

## 2. Проверенные исходные артефакты

| Артефакт | SHA-256 | Роль |
|---|---|---|
| `KEY_OS_BACKEND_REFACTOR_2026-10-23.zip` | `f3e56952deb156f6832b7e37f509ec593b7af82af00ff4102653d201719fd34a` | Local Admin + backend/repository/schema draft |
| `KEY_OS_V46_8_AUDIT_FIX.zip` | `e7931e77fd68a1fb93f673f8305835fbedf069bbbdba3f18dc5ccf279ab6f012` | Event Core V46.8 + отдельный CRM/server candidate |

Архивы распакованы в отдельную рабочую папку `source_admin/` и `source_crm/`. Исходные архивы не изменялись. Это не production-копии и не доказательство идентичности с развернутой системой.

## 3. Фактическая карта компонентов

### A. Local Admin

- UI: `public/index.html`, `public/app.js`, `public/styles.css`.
- HTTP: `src/server.mjs`.
- Application service: `src/application/key-os-service.mjs`.
- Активный repository: `src/repositories/local-json-repository.mjs`.
- PostgreSQL repository: `src/repositories/postgres-repository.mjs`, но он **не импортируется** активным `src/server.mjs`.
- Текущие API: `GET /api/health`, `/api/dashboard`, `/api/leads`, `/api/tasks`, `/api/events`, `/api/audit`; `POST /api/leads`, `/api/tasks`, `/api/events/ingest`; `PATCH /api/leads/:id`, `/api/tasks/:id`.
- Рабочее хранилище по умолчанию: `data/dev-store.json`, начальные данные — `data/seed.json`.
- Сервер привязан к loopback; API явно маркирует режим `LOCAL_DEMO_ONLY`.
- В UI назначение лида выбирается из статических строк «Агент 01/02/03»; это не выбор реального пользователя по ID.
- HTTP-сервер не подключает session resolver, runtime authentication или эффективный RBAC.

### B. Event Core / CRM UI V46.8

- Основной интерфейс: `release/KEY_OS_Event_Core_v46_8_Cloud_Voice_Candidate.jsx`, собранный из `core/` и `semantic/`.
- Клиентские сущности и события в Event Core сохраняются через browser `localStorage`; данные клиентов/задач/звонков/событий не образуют одну серверную транзакцию.
- Cloud voice — отдельная возможность ввода аудио, требующая host-auth/CSRF, провайдерных секретов, privacy review и browser/device QA до включения.
- UI не подключён к Local Admin API как к своему источнику данных.

### C. CRM server candidate в V46.8

- `server/src/server.mjs` запускает внешний form-ingress и voice-transcription handler.
- Ingress пишет в `key_contacts` и `key_leads` PostgreSQL и обеспечивает транзакционный путь приёма внешней заявки в пределах этого workflow.
- `server/src/crm-http.mjs` содержит фабрику scoped CRM routes (`/api/crm/leads`, `/api/crm/tasks`, `/api/crm/contacts/...`), но текущий `server/src/server.mjs` её **не монтирует**.
- `server/src/authz.mjs` предоставляет fail-closed примитивы, но требует внедрённого trusted session resolver, authoritative user lookup и явной permission policy. Реальный host-session adapter в проверенной ветке не подключён.
- Scoped repositories существуют, но наличие файлов и unit-тестов не означает, что запросы реально доступны пользователям через запущенный сервер.

## 4. Главные архитектурные разрывы

### P0 — блокируют объединённый MVP

**P0-1. Два несовместимых источника данных.** Local Admin читает/пишет локальный JSON; CRM ingress пишет в PostgreSQL. Новый лид из формы не обязан появиться в Local Admin, а данные из Event Core остаются в `localStorage`.

**P0-2. Две разные модели домена.** Admin JSON и его PostgreSQL draft используют `leads`, `tasks`, `events`, `audit_log`, `assignedTo`/`assigned_to_user_id`, организации и membership. CRM использует `key_contacts`, `key_leads`, `key_lead_events`, `key_interactions`, `key_tasks`, `key_audit_events`, attribution-поля и `responsible_user_id`. Эти схемы не являются взаимозаменяемыми.

**P0-3. Идентичность пользователя не проходит сквозным путём.** В админке нет runtime-аутентификации; PostgreSQL adapter требует actor/organization context; CRM route factory требует trusted principal. Эти требования не соединены единым рабочим session boundary.

**P0-4. CRM API не подключён к серверу.** Наличие route factory и тестов не означает, что текущий сервер принимает эти маршруты. Они намеренно оставлены выключенными до реальной аутентификации и утверждённой политики доступа.

**P0-5. UI агента не использует серверную CRM-персистентность.** Event Core остаётся localStorage-прототипом. Это исключает безопасную совместную работу нескольких агентов и единый актуальный экран руководителя.

**P0-6. PostgreSQL acceptance не подтверждён живой БД.** Тесты контрактов/поддельного pool не подтверждают миграции, ограничения, блокировки, rollback и конкуренцию на реальном PostgreSQL. В админской ветке два DB-теста пропущены; CRM root suite не заменяет live DB acceptance.

### P1 — нужно решить до первого сквозного пилота

- В Admin назначение ответственного — строка, в CRM — UUID реального пользователя и ограничения по active membership/role.
- Admin и CRM используют разные сущности аудита: `audit_log` и `key_audit_events`; нельзя оставить два независимых «источника истины» по истории действий.
- Admin pagination контракт `{ items, page }` отличается от интерфейсов/репозиториев CRM, у которых собственные scoped-list contracts.
- Admin не моделирует контакт как отдельную сущность с историей касаний и маркетинговой атрибуцией, тогда как CRM уже это делает.
- Не утверждены все полномочия manager/admin/operations, видимость команды, экспорт/удаление персональных данных и правила обработки конфликтов контактов.

## 5. Текущие API-контракты не образуют интеграцию

| Сценарий | Что сейчас вызывается/используется | Фактический источник | Статус |
|---|---|---|---|
| Админ смотрит лиды | `GET /api/leads` | Local JSON repository | Работает в demo-контуре |
| Форма присылает лид | webhook/ingress handler | PostgreSQL `key_contacts` + `key_leads` | Отдельный серверный контур |
| Агент ведёт карточку | Event Core state/localStorage | Браузерное хранилище | Прототип, не shared |
| CRM scoped read API | `/api/crm/...` в route factory | PostgreSQL scoped repositories | Не смонтирован в server entrypoint |
| Админ назначает агента | статические подписи «Агент 01/02/03» | Строковое поле demo-модели | Не связано с пользователями/ролями |

Следствие: «объединить меню» или проксировать URL недостаточно. Сначала необходимо свести доменную модель, identity и repository contract.

## 6. Рекомендуемая целевая архитектура (предложение, не утверждённое решение)

1. **Один серверный backend и один доверенный auth boundary.** Вся identity берётся из проверенной сессии; никаких пользовательских `userId`/`role` из body/query/непроверенного заголовка.
2. **Один PostgreSQL как источник истины.** Local JSON оставить только для локальных синтетических тестов, не для параллельной рабочей системы.
3. **Единый доменный слой** с понятными модулями: `contacts`, `leads`, `interactions`, `tasks`, `external events`, `audit`, `users/organizations/memberships`.
4. **Один набор правил доступа на сервере.** Agent — назначенные лиды и связанные сущности; supervisor/manager — только утверждённая область команды; admin/operations — только явно утверждённые permissions. Deny-by-default.
5. **Один журнал аудита.** Append-only журнал с actor, organization, action, entity, timestamp и минимально необходимыми деталями; чувствительные данные не копировать без нужды.
6. **Один UI shell, разные рабочие пространства.** CRM для агента и Admin для руководителя — разделы одного приложения, но разные действия/права. Не сливать компоненты в один монолитный файл.
7. **Сохранить rich CRM domain.** Контакты, источники, UTM/атрибуция и история взаимодействий должны остаться в модели. Организации, membership, роли и сессии должны стать общим каркасом. Нужна отдельная миграционная спецификация; не создавать вторую таблицу лидов рядом с первой.

## 7. Последовательность безопасной интеграции

**Шаг 1 — заморозить границы и утвердить канонический контракт.** Согласовать canonical entities/IDs, роли, назначение, видимость, аудит, контактные конфликты и владение данными. Пока это не сделано — никаких массовых переносов схем.

**Шаг 2 — интеграционный vertical slice на синтетических данных.** Приём внешнего лида → появление в общем списке руководителя → назначение реальному `agent` UUID → агент открывает свой лид → фиксирует interaction/result → создаёт следующую задачу → руководитель видит результат и audit. Все операции идут через единый PostgreSQL и проверенную серверную identity.

**Шаг 3 — сквозная приёмка PostgreSQL.** На disposable PostgreSQL 16 выполнить все миграции, миграцию с collision preflight, повторный запуск, rollback при ошибке SQL и записи migration history, конкурирующие запросы/дубликаты, транзакцию interaction+task+audit, запрет cross-agent и cross-organization.

**Шаг 4 — подключить UI.** Перевести один сценарий Event Core с localStorage на серверный API с review-before-save и понятным состоянием ошибок. Остальные коллекции мигрировать только после проверки сценария. LocalStorage не считать источником истины; не переносить автоматически его данные в production.

**Шаг 5 — объединить навигацию.** После стабильного API объединить Admin и CRM в общий UI shell. Не делать до этого шага косметическую переклейку меню.

**Шаг 6 — ограниченный пилот.** Только после успешной проверки прав, восстановления, privacy/retention, browser/device QA и согласования операционных процедур. До этого `INTERNAL_ONLY`.

## 8. Проверки, выполненные в этой сессии

- Admin `npm test`: **55 passed, 0 failed, 2 skipped** (57 total). Два теста требуют живой PostgreSQL и не считаются пройденными.
- CRM/Event Core root `npm test`: **62 passed, 0 failed, 0 skipped**.
- Эти результаты подтверждают только запущенные тестовые наборы в этой среде. Они не подтверждают live PostgreSQL acceptance, runtime authentication/RBAC, browser/host integration или production readiness.
- Реальная PostgreSQL БД, host-session resolver и production-среда не использовались.

## 9. Решение по текущему этапу

**Не сливать ветки физически прямо сейчас.** Первый конкретный инженерный deliverable — утвердить единый доменный/API контракт и подготовить отдельную интеграционную ветку, в которой CRM schema и organization/auth foundation будут согласованы, а Local Admin перестанет читать отдельный JSON для рабочего сценария. Существующие исходные архивы и `INTERNAL_ONLY` оставить нетронутыми.

### Критерий приёмки следующего этапа

На одной disposable PostgreSQL и с двумя тестовыми агентами можно полностью пройти основной цикл; агент A не может читать/менять данные агента B; менеджер видит только утверждённую область; повторная доставка формы не создаёт дубль; изменение задачи, interaction и audit атомарно; UI показывает результат сохранения и безопасно обрабатывает отказ сервера.

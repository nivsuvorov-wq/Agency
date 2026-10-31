# KEY OS — каноническая модель данных и CI acceptance plan

**Статус:** DRAFT / INTERNAL_ONLY  
**Дата:** 2026-10-31  
**Назначение:** зафиксировать целевой контракт данных и требования к PostgreSQL acceptance до реализации миграций.  
**Важно:** документ не является утверждённой схемой БД и не разрешает production deployment или перенос реальных клиентских данных.

## 1. Архитектурная граница и статус решений

KEY OS должна иметь один канонический backend-контракт и один источник истины для бизнес-данных. **D-01 owner-approved:** Event Core — единственный CRM backend/API/persistence owner; Local Admin — клиент/интерфейс и не должен самостоятельно записывать CRM-данные. Это решение определяет владельца записей, но не утверждает полную production-схему, identity provider или готовность к запуску.

**Обязательное owner-решение от 2026-10-31:** KEY OS обслуживает одно агентство через одно юридическое лицо; multi-tenant/SaaS и несколько организаций не входят в текущую модель. `organization_id`, `organizations`, `memberships` и cross-tenant composite keys не являются обязательными сущностями целевой схемы. Граница доступа — единое агентство плюс серверные роли, permissions и resource scope. Это решение не означает, что все сотрудники видят все записи.

## 2. Канонические сущности

| Сущность | Назначение | Обязательная граница |
|---|---|---|
| `users` | Учётная запись сотрудника | Уникальный user ID; без бизнес-данных клиента |
| `roles` / `permissions` | Ролевые назначения и разрешения | Роль и permissions назначаются сотруднику в едином агентстве; resource scope проверяется отдельно |
| `sessions` | Серверные сессии | Привязка к user; хеш токена, срок, отзыв |
| `contacts` | Единая карточка клиента/контактного лица | Собственный ID; без organization scope |
| `leads` | Обращение/покупательский запрос и его жизненный цикл | ссылка на contact |
| `lead_assignments` | История назначения ответственных | lead, previous/new user, actor, reason, timestamp; append-only |
| `task_assignments` | История смены исполнителя задачи | task, previous/new user, actor, timestamp; append-only; схема предложена |
| `command_receipts` | Идемпотентность команд с изменением состояния | actor, command type, request key, payload hash, result; retention policy OPEN |
| `activities` | Звонки, встречи, сообщения и другие взаимодействия | lead/contact |
| `tasks` | Следующие действия и контроль сроков | lead, assignee; proposed monotonic `row_version` for concurrency |
| `audit_events` | Неизменяемый журнал значимых действий | actor, event type, timestamp |
| `external_events` | Входящие события интеграций и идемпотентность | source, external key |
| `developments` / `properties` | Застройщики, ЖК и предложения — отдельный доменный модуль | Явно утверждённый справочник рынка |

Сущности `contacts` и `leads` не следует сливать: один контакт может иметь несколько обращений/сценариев покупки. История назначений, действий и аудита не должна теряться при обновлении текущего состояния.

## 3. Обязательные инварианты схемы

1. Все бизнес-таблицы принадлежат единому агентству; не добавлять `organization_id` ради гипотетического SaaS-сценария.
2. Внешние ключи обеспечивают целостность ссылок; cross-tenant composite FK не требуются.
3. Совпадение нормализованных телефона/email вызывает предупреждение и ручную проверку; автоматическое объединение запрещено. Совпадающие значения могут быть общими (например, семейный телефон/email), поэтому жёсткая уникальность каждого значения не является утверждённым бизнес-правилом.
4. Один contact может иметь несколько leads, назначенных разным agents. Агент читает shared contact только если хотя бы один связанный lead назначен ему; это не даёт доступа к чужим leads, их activities или tasks.
5. Каждый запрос получает actor и разрешённый resource scope из доверенного серверного контекста, а не из client payload.
6. Проверка роли и permissions выполняется сервером на каждом защищённом маршруте. UI-скрытие кнопок не является контролем доступа.
7. Смена ответственного, статуса, критичных полей и прав фиксируется в audit trail с actor, target, operation, timestamp и безопасным diff.
8. Повторная доставка внешнего события идемпотентна и не должна вытеснять значимые audit events.
9. Удаление и архивирование контактов/лидов регулируются отдельной политикой хранения и юридической проверкой; hard delete не вводить по умолчанию.
10. RLS может быть дополнительной защитой, но не заменяет обязательную проверку scope в приложении.
11. Секреты, пароли и bearer-токены не хранятся в открытом виде; в БД хранится только безопасный хеш/идентификатор сессии.

## 4. Контракт авторизации

Доверенный контекст запроса должен формироваться сервером после проверки сессии и содержать как минимум:

- `user_id`;
- роль и permissions, загруженные сервером;
- разрешённый resource scope;
- идентификатор сессии и её состояние;
- request ID для аудита и корреляции.

Запрещено принимать `user_id`, `role` или `is_admin` из клиентского payload как доказательство полномочий. Неавторизованный запрос должен завершаться отказом до обращения к бизнес-данным.

Предлагаемые роли (не утверждены): агент, руководитель, администратор, системный администратор. Матрицу полномочий необходимо согласовать отдельно по действиям, а не только по названиям ролей.

## 5. Границы интеграции приложений

- Event Core — единственный CRM backend/API/persistence owner по D-01; он владеет доменными правилами, авторизацией, транзакциями, аудитом и persistence.
- Local Admin — клиентский административный интерфейс; не отдельная параллельная CRM-БД и не самостоятельный CRM write path.
- PostgreSQL — целевой источник истины для shared business data.
- Browser localStorage/JSON допускается только для несекретных UI-настроек или изолированных тестовых fixtures, но не для реальных клиентских персональных данных.

## 6. План PostgreSQL acceptance в GitHub Actions

При наличии исходного дерева в репозитории CI должен запускать отдельную job на одноразовом PostgreSQL 16 service container. Использовать только синтетические данные и read-only GitHub token permissions.

Обязательные этапы job:

1. Checkout точного PR SHA.
2. Установка зафиксированной версии Node.js и зависимостей по lockfile (`npm ci`/эквивалент; не плавающий `npm install` в CI).
3. Статические проверки миграций и safety guard до подключения к БД.
4. Создание пустой disposable БД PostgreSQL 16.
5. Применение миграций с нуля; проверка схемы, индексов, FK, ограничений и migration history.
6. Повторный запуск migration command — ожидаемое безопасное поведение должно быть документировано и проверено.
7. Интеграционные тесты repository и HTTP wiring.
8. Проверки разграничения доступа между agent/manager и другими ролями, включая IDOR и попытки доступа к чужим лидам/задачам.
9. Проверки конкурентных обновлений, идемпотентности повторной доставки, rollback и восстановления после ошибки.
10. Сбор sanitised test report; никаких секретов, клиентских данных или production connection strings в artifacts/logs.

### Защита от опасных запусков

- Destructive acceptance разрешён только при явно заданном `KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1` и тестовом URL.
- Runner должен проверять имя БД/окружение и отказываться от localhost/production-like/неизвестных URL.
- В workflow используется только ephemeral service DB; secrets для production не нужны и не должны быть доступны PR job.
- Не запускать миграции против внешней/постоянной БД из CI.
- `pull_request` workflow имеет минимальные `permissions: contents: read`.
- `workflow_dispatch` полезен для ручной повторной приёмки, но автоматический dispatch через текущий GitHub connector недоступен; PR-triggered workflow запускается GitHub при открытии/обновлении PR.

## 7. Критерии допуска

PostgreSQL acceptance считается пройденной только если:

- все миграции применены на чистой PostgreSQL 16;
- нет непредусмотренного destructive side effect;
- тесты проходят без пропусков по причине отсутствующей БД;
- role/resource-scope negative tests проходят;
- серверная авторизация обязательна для защищённых endpoint;
- конкурентные и повторные операции не теряют данные;
- audit trail сохраняет все обязательные события;
- rollback/recovery подтверждены отдельными тестами;
- отчёт привязан к commit SHA и workflow run URL.

Успешная CI job не является production approval. Production gate остаётся закрытым до отдельной проверки privacy/security, backup/restore, мониторинга, эксплуатации и решения владельца.

## 8. Фактическое состояние CI и source candidate на 2026-10-31

В `main` уже находится committed candidate source tree `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/` и normalized internal ZIP `releases/internal/KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED_2026-10-31.zip`.

- Исторические acceptance runs #41147866081, #41146096928 и #41146804586 подтверждают отдельные этапы импорта и усиления source tree.
- Последний проверенный source-tree CI на main: [run #41208718954](https://github.com/nivsuvorov-wq/Agency/actions/runs/41208718954) — SUCCESS, все 4 jobs PASS: source integrity/unit/build, Event Core PostgreSQL 16, Local Admin PostgreSQL 16 и opaque-session resolver tests.
- Этот run привязан к source commit `9d36001144f97771f4373fca348f73e789c5d70a`.
- PR #43 triggered the full source-tree workflow on its then-current head `8c190caba23a1f3a3e57cf41f62f4085b8b7d679`; [run #41216335331](https://github.com/nivsuvorov-wq/Agency/actions/runs/41216335331) completed SUCCESS with 4/4 jobs. It validates the committed candidate source and disposable PostgreSQL acceptance alongside this documentation PR; it does not validate proposed migrations because none were added.
- PR #4 и source import PR #5 уже merged в main. Текущий технический статус и release gates находятся в `docs/architecture/REPOSITORY_STATUS.md`.

Эти прогоны подтверждают только явно выполненные проверки на disposable PostgreSQL 16 и synthetic fixtures. Они не доказывают единую runtime архитектуру, production authentication, полную role/resource-scope isolation, privacy/legal readiness или production readiness.
## 9. Фактические границы приложений, обнаруженные после получения исходников

Подробности зафиксированы в `docs/audits/KEY_OS_RUNTIME_BOUNDARY_AUDIT_2026-10-31.md` в PR #4. Ключевые выводы для канонической модели:

- Event Core клиентский интерфейс содержит prototype/localStorage сценарии; CRM PostgreSQL server modules и fail-closed authorization primitives существуют в candidate, но CRM HTTP handler не подключён к активному HTTP server. Production CRM routes отсутствуют.
- Event Core SQL не содержит `organizations`, `organization_memberships` или `organization_id`; его контакты, лиды, пользователи, задачи и аудит соответствуют single-agency модели.
- Local Admin active server напрямую создаёт `LocalJsonRepository`; PostgreSQL repository adapter и organization/authentication migrations являются отдельным draft path.
- Local Admin и Event Core содержат несовпадающие доменные схемы leads/tasks/audit и разные identity contracts. Их нельзя объединять простым копированием таблиц.
- В Local Admin live acceptance тестируются draft migrations на disposable PostgreSQL 16; тесты создают две организации и проверяют cross-org read/assignment isolation. Это подтверждает только отдельный multi-tenant Local Admin draft repository/schema; не делает его active runtime schema или целевой моделью KEY OS.
- В актуальном workflow зависимости Event Core устанавливаются через `npm ci` по committed lockfiles; Node.js `22.23.4`, GitHub Actions закреплены по commit SHA, PostgreSQL 16.15 image закреплён по digest. Не повторять устаревшее утверждение об отсутствующих lockfiles или floating PostgreSQL image.

**Архитектурное следствие (2026-10-31):** владелец утвердил Event Core единственным backend/API/persistence owner для CRM writes; Local Admin — только клиент и не должен самостоятельно записывать CRM-данные (D-01). Single-agency boundary также утверждена; tenant/membership drafts не переносить в целевую схему. Identity provider не выбран: D-03 остаётся OPEN, D-04 trusted-principal contract — PROPOSED. Provider-neutral контракт находится в `docs/security/KEY_OS_IDENTITY_SESSION_TRUSTED_PRINCIPAL_CONTRACT_DRAFT_2026-10-31.md`. Это не утверждает полную каноническую схему и не разрешает production migrations/deployment; предложенные сущности и ограничения остаются DRAFT до отдельной приёмки.


Дополнительно: актуальный workflow закрепляет Node v22.23.4, GitHub Actions по полным commit SHA и PostgreSQL 16.15 image по immutable digest; `cancel-in-progress: false` предотвращает отмену выполняющегося acceptance новым commit.

PR #4 и source import PR #5 merged в main. D-01 (Event Core sole CRM backend/write owner) и single-agency boundary — OWNER-DECIDED; D-03 остаётся OPEN, D-04 PROPOSED, D-05 partially decided, а полная каноническая схема и production gates остаются DRAFT/OPEN. Публикация исходников и CI не меняют `INTERNAL_ONLY` и не являются production approval.


## Owner-approved contact and task invariants (2026-10-31)

- A contact is a shared identity record; it may be linked to multiple leads and agents may serve the same client through distinct leads/deals.
- Agent contact read is allowed only when at least one linked lead is currently assigned to that agent. Contact sharing does not grant access to other agents' leads, activities or tasks. Manager-wide lead read does not grant contact details.
- Task visibility is `task assignee OR current responsible agent of linked lead`. Task assignee may differ from lead owner; task access alone does not grant unrestricted lead/contact context.
- During lead reassignment, manager selects the recipient of every open task individually. No automatic bulk transfer. Each handoff choice must be persisted and audited.
- A normalized phone/email collision creates a warning/manual-review candidate. Contacts merge only through an explicit manual, audited operation; never automatically.

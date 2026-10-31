# KEY OS — каноническая модель данных и CI acceptance plan

**Статус:** DRAFT / INTERNAL_ONLY  
**Дата:** 2026-10-31  
**Назначение:** зафиксировать целевой контракт данных и требования к PostgreSQL acceptance до реализации миграций.  
**Важно:** документ не является утверждённой схемой БД и не разрешает production deployment или перенос реальных клиентских данных.

## 1. Архитектурное решение, предлагаемое к согласованию

KEY OS должна иметь один канонический backend-контракт и один источник истины для бизнес-данных. Event Core и Local Admin могут оставаться разными приложениями/клиентами, но не должны независимо владеть конкурирующими моделями контактов, лидов, назначений и аудита.

**Обязательное owner-решение от 2026-10-31:** KEY OS обслуживает одно агентство через одно юридическое лицо; multi-tenant/SaaS и несколько организаций не входят в текущую модель. Поэтому (без `organization_id` в текущей single-agency модели), `organizations`, `memberships` и cross-tenant composite keys не являются обязательными полями/таблицами целевой схемы. Граница доступа — единое агентство плюс серверные роли, permissions и resource scope. Это решение не означает, что все сотрудники видят все записи.

## 2. Канонические сущности

| Сущность | Назначение | Обязательная граница |
|---|---|---|
| `organizations` | Организация/рабочее пространство | PK |
| `users` | Учётная запись человека | Глобальная идентичность; без бизнес-данных клиента |
| `memberships` | Членство пользователя в организации | `organization_id + user_id` |
| `roles` / `permissions` | Ролевые назначения и разрешения | Роль назначается в рамках membership |
| `sessions` | Серверные сессии | Привязка к user и membership; хеш токена, срок, отзыв |
| `contacts` | Единая карточка клиента/контактного лица | (без `organization_id` в текущей single-agency модели) |
| `leads` | Обращение/покупательский запрос и его жизненный цикл | (без `organization_id` в текущей single-agency модели), ссылка на contact |
| `lead_assignments` | История назначения ответственных | (без `organization_id` в текущей single-agency модели), lead, user; история не затирается |
| `activities` | Звонки, встречи, сообщения и другие взаимодействия | (без `organization_id` в текущей single-agency модели), lead/contact |
| `tasks` | Следующие действия и контроль сроков | (без `organization_id` в текущей single-agency модели), lead, assignee |
| `audit_events` | Неизменяемый журнал значимых действий | (без `organization_id` в текущей single-agency модели), actor, event type, timestamp |
| `external_events` | Входящие события интеграций и идемпотентность | (без `organization_id` в текущей single-agency модели), source, external key |
| `developments` / `properties` | Застройщики, ЖК и предложения — отдельный доменный модуль | (без `organization_id` в текущей single-agency модели) либо явно утверждённый справочник рынка |

Сущности `contacts` и `leads` не следует сливать: один контакт может иметь несколько обращений/сценариев покупки. История назначений, действий и аудита не должна теряться при обновлении текущего состояния.

## 3. Обязательные инварианты схемы

1. Все tenant-owned таблицы содержат `organization_id NOT NULL`.
2. Внешние ключи между tenant-owned сущностями включают (без `organization_id` в текущей single-agency модели) (составные FK), чтобы нельзя было связать запись одной организации с записью другой.
3. Уникальность телефонов/email и внешних ключей определяется явно на уровне организации и нормализованного ключа; глобальную уникальность контактов не предполагать.
4. Любой запрос к бизнес-данным получает organization scope из доверенного серверного контекста, а не из произвольного поля тела запроса.
5. Проверка роли и membership выполняется сервером на каждом защищённом маршруте. UI-скрытие кнопок не является контролем доступа.
6. Смена ответственного, статуса, критичных полей и прав фиксируется в audit trail с actor, organization, target, operation, timestamp и безопасным diff.
7. Повторная доставка внешнего события идемпотентна и не должна вытеснять значимые audit events.
8. Удаление и архивирование контактов/лидов регулируются отдельной политикой хранения и юридической проверкой; hard delete не вводить по умолчанию.
9. RLS может быть дополнительной защитой, но не заменяет обязательную проверку scope в приложении.
10. Секреты, пароли и bearer-токены не хранятся в открытом виде; в БД хранится только безопасный хеш/идентификатор сессии.

## 4. Контракт авторизации

Доверенный контекст запроса должен формироваться сервером после проверки сессии и membership и содержать как минимум:

- `user_id`;
- (без `organization_id` в текущей single-agency модели);
- `membership_id`;
- набор разрешений/роль;
- идентификатор сессии и её состояние.

Запрещено принимать `user_id`, `role` или `is_admin` из клиентского payload как доказательство полномочий. Неавторизованный запрос должен завершаться отказом до обращения к tenant-owned данным.

Предлагаемые роли (не утверждены): агент, руководитель, администратор организации, системный администратор. Матрицу полномочий необходимо согласовать отдельно по действиям, а не только по названиям ролей.

## 5. Границы интеграции приложений

- Event Core — клиентское рабочее место и пользовательские сценарии; не самостоятельный источник истины для общих бизнес-данных.
- Local Admin — административный интерфейс/операционные сценарии; не отдельная параллельная CRM-БД.
- Backend — единственный владелец доменных правил, авторизации, транзакций, аудита и persistence.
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
8. Проверки изоляции: два organizations, пользователи разных memberships, попытки IDOR/cross-tenant read/write должны быть отклонены.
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

- Normalized ZIP SHA-256: `e60e5b74dafb59719410e235a4e5fcd115b45adbbd049f99a6713ab3e8279414`.
- Committed source-tree parity, lockfile checksums, byte-reproducible archive, unit/build and PostgreSQL 16 acceptance без patch overlay: [refresh acceptance run #1](https://github.com/nivsuvorov-wq/Agency/actions/runs/41147866081) — SUCCESS.
- Полный CI после включения source tree в acceptance branch: [run #47](https://github.com/nivsuvorov-wq/Agency/actions/runs/41146096928) — SUCCESS; все три jobs PASS.
- Последний refresh acceptance с loopback-only voice proxy guard: [run #3](https://github.com/nivsuvorov-wq/Agency/actions/runs/41146804586) — SUCCESS.
- PR #4 и source import PR #5 уже merged в main. Текущий технический статус и release gates находятся в `docs/architecture/REPOSITORY_STATUS.md`.

Эти прогоны подтверждают только явно выполненные проверки на disposable PostgreSQL 16 и synthetic fixtures. Они не доказывают единую runtime архитектуру, production authentication, полную role/resource-scope isolation, privacy/legal readiness или production readiness.
## 9. Фактические границы приложений, обнаруженные после получения исходников

Подробности зафиксированы в `docs/audits/KEY_OS_RUNTIME_BOUNDARY_AUDIT_2026-10-31.md` в PR #4. Ключевые выводы для канонической модели:

- Event Core V46.8 использует prototype-only localStorage на клиентской стороне; его CRM PostgreSQL server modules и fail-closed authorization primitives не подключены к активному серверному entrypoint.
- Event Core SQL не содержит `organizations`, `organization_memberships` или (без `organization_id` в текущей single-agency модели); его контакты, лиды, пользователи, задачи и аудит не tenant-scoped.
- Local Admin active server напрямую создаёт `LocalJsonRepository`; PostgreSQL repository adapter и organization/authentication migrations являются отдельным draft path.
- Local Admin и Event Core содержат несовпадающие доменные схемы leads/tasks/audit и разные identity contracts. Их нельзя объединять простым копированием таблиц.
- В Local Admin live acceptance тестируются draft migrations на disposable PostgreSQL 16; тесты создают две организации и проверяют cross-org read/assignment isolation. Это подтверждает draft repository/schema, но не делает их active runtime schema.
- Workflow #26 прошёл, но dependency lockfiles отсутствуют; текущая CI установка pg/TypeScript фиксирована явно как временный мост. Lockfiles, exact runtime/action/container pinning остаются отдельным hardening gate.

**Архитектурное следствие:** прежде чем утверждать таблицы и миграции канонической модели, требуется выбрать единственного владельца backend/domain writes и identity/session provider. Single-agency boundary уже утверждена владельцем; tenant/membership drafts не переносить в целевую схему. До этого все предложенные сущности и ограничения в документе остаются DRAFT.


Дополнительно: CI теперь закрепляет Node v22.23.4 и GitHub Actions по полным commit SHA; в workflow установлено `cancel-in-progress: false`, чтобы новый commit не отменял выполняющийся acceptance. PostgreSQL image `postgres:16-alpine` пока остаётся tag reference и должен быть закреплён по immutable digest до строгого reproducibility gate.

PR #4 и source import PR #5 merged в main. Архитектурные решения остаются DRAFT / OPEN; публикация исходников и CI не утверждает canonical backend и не меняет `INTERNAL_ONLY`.

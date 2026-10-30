# KEY OS — каноническая модель данных и CI acceptance plan

**Статус:** DRAFT / INTERNAL_ONLY  
**Дата:** 2026-10-31  
**Назначение:** зафиксировать целевой контракт данных и требования к PostgreSQL acceptance до реализации миграций.  
**Важно:** документ не является утверждённой схемой БД и не разрешает production deployment или перенос реальных клиентских данных.

## 1. Архитектурное решение, предлагаемое к согласованию

KEY OS должна иметь один канонический backend-контракт и один источник истины для бизнес-данных. Event Core и Local Admin могут оставаться разными приложениями/клиентами, но не должны независимо владеть конкурирующими моделями контактов, лидов, назначений и аудита.

Рекомендуемая граница данных — организация (tenant/workspace). Даже если на первом этапе работает одна организация KEY, бизнес-записи должны быть явно привязаны к `organization_id`. Это снижает стоимость будущего разделения доступа и делает tenant isolation проверяемым. Фактическую коммерческую multi-tenant модель и возможность нескольких организаций необходимо отдельно утвердить.

## 2. Канонические сущности

| Сущность | Назначение | Обязательная граница |
|---|---|---|
| `organizations` | Организация/рабочее пространство | PK |
| `users` | Учётная запись человека | Глобальная идентичность; без бизнес-данных клиента |
| `memberships` | Членство пользователя в организации | `organization_id + user_id` |
| `roles` / `permissions` | Ролевые назначения и разрешения | Роль назначается в рамках membership |
| `sessions` | Серверные сессии | Привязка к user и membership; хеш токена, срок, отзыв |
| `contacts` | Единая карточка клиента/контактного лица | `organization_id` |
| `leads` | Обращение/покупательский запрос и его жизненный цикл | `organization_id`, ссылка на contact |
| `lead_assignments` | История назначения ответственных | `organization_id`, lead, user; история не затирается |
| `activities` | Звонки, встречи, сообщения и другие взаимодействия | `organization_id`, lead/contact |
| `tasks` | Следующие действия и контроль сроков | `organization_id`, lead, assignee |
| `audit_events` | Неизменяемый журнал значимых действий | `organization_id`, actor, event type, timestamp |
| `external_events` | Входящие события интеграций и идемпотентность | `organization_id`, source, external key |
| `developments` / `properties` | Застройщики, ЖК и предложения — отдельный доменный модуль | `organization_id` либо явно утверждённый справочник рынка |

Сущности `contacts` и `leads` не следует сливать: один контакт может иметь несколько обращений/сценариев покупки. История назначений, действий и аудита не должна теряться при обновлении текущего состояния.

## 3. Обязательные инварианты схемы

1. Все tenant-owned таблицы содержат `organization_id NOT NULL`.
2. Внешние ключи между tenant-owned сущностями включают `organization_id` (составные FK), чтобы нельзя было связать запись одной организации с записью другой.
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
- `organization_id`;
- `membership_id`;
- набор разрешений/роль;
- идентификатор сессии и её состояние.

Запрещено принимать `user_id`, `organization_id`, `role` или `is_admin` из клиентского payload как доказательство полномочий. Неавторизованный запрос должен завершаться отказом до обращения к tenant-owned данным.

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
- cross-tenant read/write тесты отрицательные;
- серверная авторизация обязательна для защищённых endpoint;
- конкурентные и повторные операции не теряют данные;
- audit trail сохраняет все обязательные события;
- rollback/recovery подтверждены отдельными тестами;
- отчёт привязан к commit SHA и workflow run URL.

Успешная CI job не является production approval. Production gate остаётся закрытым до отдельной проверки privacy/security, backup/restore, мониторинга, эксплуатации и решения владельца.

## 8. Фактическое состояние CI и source candidate на 2026-10-31

В `main` исходный кандидат остаётся неизменённым ZIP. В отдельной feature branch PR #5 source tree уже распакован в `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/`, а внутренний normalized ZIP сохранён в `releases/internal/`.

PR #4: [GitHub Actions run #44](https://github.com/nivsuvorov-wq/Agency/actions/runs/41145671318), commit `381bbfe6672c2c0adda57c873183c626d42b25cf`: static/unit/build, Local Admin PostgreSQL 16 acceptance и Event Core PostgreSQL 16 acceptance — PASS. Artifact `KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED-44` (ID `13021110746`); envelope SHA-256 `42b1913b41c894f8ffd8d4588f8bb1a1dfb5093a17b0b8eaf19e841890a40cfb`; внутренний ZIP SHA-256 `284346e22d495541bbd15a5246c47ac146c307fad5598a222d94c2ddda4fd721`.

PR #5: committed source tree повторно прошёл CI **без patch overlay** — [run #12](https://github.com/nivsuvorov-wq/Agency/actions/runs/41145564970), все три jobs PASS. Release ZIP в feature branch: `releases/internal/KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED_2026-10-31.zip`, SHA-256 `e154e07f380c851adedbfecfb7641c040dddde2d5827853a0ee87973e7f6a7f5`.

Таким образом, исправления acceptance harness уже внесены в maintained candidate source в PR #5; исходный ZIP в `main` сохранён. Пройденная приёмка подтверждает конкретный кандидат и выбранные тесты, но не единый runtime, production authentication или cross-tenant isolation.


## 9. Фактические границы приложений, обнаруженные после получения исходников

Подробности зафиксированы в `docs/audits/KEY_OS_RUNTIME_BOUNDARY_AUDIT_2026-10-31.md` в PR #4. Ключевые выводы для канонической модели:

- Event Core V46.8 использует prototype-only localStorage на клиентской стороне; его CRM PostgreSQL server modules и fail-closed authorization primitives не подключены к активному серверному entrypoint.
- Event Core SQL не содержит `organizations`, `organization_memberships` или `organization_id`; его контакты, лиды, пользователи, задачи и аудит не tenant-scoped.
- Local Admin active server напрямую создаёт `LocalJsonRepository`; PostgreSQL repository adapter и organization/authentication migrations являются отдельным draft path.
- Local Admin и Event Core содержат несовпадающие доменные схемы leads/tasks/audit и разные identity contracts. Их нельзя объединять простым копированием таблиц.
- В Local Admin live acceptance тестируются draft migrations на disposable PostgreSQL 16; тесты создают две организации и проверяют cross-org read/assignment isolation. Это подтверждает draft repository/schema, но не делает их active runtime schema.
- Workflow #26 прошёл, но dependency lockfiles отсутствуют; текущая CI установка pg/TypeScript фиксирована явно как временный мост. Lockfiles, exact runtime/action/container pinning остаются отдельным hardening gate.

**Архитектурное следствие:** прежде чем утверждать таблицы и миграции канонической модели, требуется выбрать единственного владельца backend/domain writes, identity/session provider и tenant boundary. До этого все предложенные сущности и ограничения в документе остаются DRAFT.


Дополнительно: CI теперь закрепляет Node v22.23.4 и GitHub Actions по полным commit SHA; в workflow установлено `cancel-in-progress: false`, чтобы новый commit не отменял выполняющийся acceptance. PostgreSQL image `postgres:16-alpine` пока остаётся tag reference и должен быть закреплён по immutable digest до строгого reproducibility gate.

PR #5 (`source/import-normalized-candidate-2026-10-31`) содержит source-tree import и internal release ZIP; он основан на PR #4 и остаётся отдельным Draft до review.

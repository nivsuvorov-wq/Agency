# KEY OS — подготовка безопасного PostgreSQL 16 vertical slice

**Дата:** 2026-10-26  
**Статус:** `PREPARED; LIVE_POSTGRES_ACCEPTANCE_NOT_RUN`  
**Релиз:** `INTERNAL_ONLY`

## Что сделано

1. Добавлен `apps/event-core/server/src/postgres-test-safety.mjs` — fail-closed проверка конфигурации цели для одноразового acceptance.
2. Добавлен `apps/event-core/server/scripts/run-postgres16-acceptance.mjs` — runner проверяет до запуска тестов:
   - явное подтверждение `KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1`;
   - PostgreSQL URL и loopback host;
   - точное имя БД `keyos_test` и пользователя `keyos_test`;
   - фактическую версию сервера PostgreSQL 16;
   - пустую схему `public`;
   - отсутствие оставшихся схем `keyos_it_*` от предыдущего аварийного запуска.
3. Добавлено 6 unit-тестов защитных отказов/разрешений для runner.
4. Добавлена команда `npm run test:postgres:safe`; README направляет на неё вместо прямого запуска acceptance harness.
5. Зафиксированы логи тестов в `evidence/`.

## Что доказано в текущем окружении

- Event Core server unit/contract tests: **69 passed, 0 failed, 0 skipped** (включая 6 тестов preflight guard).
- Runner без явного destructive opt-in корректно отказывается запускаться с exit code 2 до импорта драйвера и подключения к БД.
- Ранее повторно выполненные тесты Event Core: **63/63 passed**; сборка: PASS, размер 524781 байт, SHA-256 `fd7a6697be93565d1e57853b274ba38f6cb8a737e46a54fe1405f60fa31183e9`.
- Local Admin: **58 passed, 0 failed, 2 skipped**; пропуски зависят от PostgreSQL и не засчитаны как acceptance.

## Что НЕ доказано

- В текущем окружении нет `docker`, `podman`, `psql`, `postgres`, `initdb`, `pg_ctl`; пакет `pg` не установлен локально. Поэтому live PostgreSQL 16, SQL migrations, transaction/concurrency acceptance и проверки реальной изоляции данных **не выполнялись**.
- Runner не заменяет проверку кода/миграций и не делает систему единой. Он снижает риск случайно запустить destructive acceptance не на той БД.
- Не реализованы единая доверенная пользовательская сессия, общий сервер CRM/Admin и подключение CRM UI к серверному API.
- Не утверждены все решения по canonical schema, identity owner, контактной дедупликации, статусам и полномочиям admin/operations. Эти решения нельзя зашивать в миграции без согласования.

## Запуск в подходящей среде

Из `apps/event-core/server`:

```bash
npm install
docker compose -f docker-compose.postgres-test.yml up -d --wait
KEY_OS_TEST_DATABASE_URL='postgres://keyos_test:keyos_test_local_only@127.0.0.1:55432/keyos_test' \
KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1 PGSSL=disable npm run test:postgres:safe
docker compose -f docker-compose.postgres-test.yml down -v
```

Не менять URL на production/staging или БД с реальными данными. Runner разрешает только loopback и конкретную тестовую БД. Если acceptance прервался и оставил `keyos_it_*`, он откажется продолжать; сначала пересоздать одноразовую БД, а не удалять схемы наугад.

## Следующий обязательный шаг

1. Запустить указанный набор в среде с Docker и установить `pg` из `package.json`.
2. Сохранить полный лог и проверить, что acceptance прошёл на настоящем PostgreSQL 16.
3. Отдельно пройти Local Admin PostgreSQL acceptance; это другой набор схем и миграций, он не покрывается Event Core harness.
4. После live DB acceptance вернуться к owner decisions и только затем реализовывать общий principal/session boundary и CRM vertical slice.

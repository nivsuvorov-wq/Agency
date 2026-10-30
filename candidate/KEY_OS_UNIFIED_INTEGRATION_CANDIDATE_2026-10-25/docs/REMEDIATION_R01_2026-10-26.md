# KEY OS — устранение R-01: рабочий ingress использует hardened repository

**Дата:** 2026-10-26  
**Статус:** `IMPLEMENTED_IN_ISOLATED_CANDIDATE; LIVE_POSTGRES_ACCEPTANCE_PENDING`  
**Релиз:** `INTERNAL_ONLY`

## Что изменено

- `apps/event-core/server/src/server.mjs` больше не содержит отдельную inline-реализацию `acceptLead`.
- Рабочий ingress теперь создаёт repository через `createLeadRepository(pool)` из `src/repository.mjs`.
- Добавлен `server/tests/server-wiring.test.mjs`, который не позволяет незаметно вернуть inline-реализацию и проверяет, что сервер импортирует и подключает hardened repository.

## Почему это важно

До исправления рабочий HTTP-сервер обходил существующий repository, в котором реализованы нормализация телефонного ключа, транзакционные advisory locks, защита от перезаписи заполненных контактных полей и регистрация конфликтов контакта для review. Поэтому unit-тесты repository не доказывали, что эти правила применяются на рабочем пути.

## Что доказано

- Статический regression test проверяет композицию `server.mjs`.
- Существующие unit-тесты repository проверяют часть правил самого repository.

## Что НЕ доказано

- PostgreSQL 16 не запущен в текущем окружении; миграции и `postgres-acceptance.mjs` не выполнены на реальной БД.
- Совместимость нормализации с `phone_key` требует применения миграции `007_phone_key_ru_normalization.sql` только после read-only preflight и проверки на одноразовой PostgreSQL 16. Миграцию в рамках этого изменения не запускали.
- Исправление R-01 не создаёт единую CRM/Local Admin систему, не подключает CRM UI routes и не реализует доверенную пользовательскую сессию.
- Исправление не разрешает использовать реальные клиентские данные.

## Следующий обязательный шаг

На одноразовой PostgreSQL 16 выполнить read-only preflight для миграции 007, затем прогнать миграции и `postgres-acceptance.mjs`; отдельно проверить нормализацию вариантов `+7`, `7`, `8` и гонку двух одновременных заявок с одинаковым submission ID. Не применять миграции к production.

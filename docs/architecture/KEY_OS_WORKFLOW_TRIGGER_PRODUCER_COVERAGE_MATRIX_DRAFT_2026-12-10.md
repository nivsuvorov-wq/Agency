# KEY OS — Workflow Trigger Producer Coverage Matrix

**Дата:** 2026-12-10  
**Статус:** SOURCE AUDIT / COVERAGE DRAFT / PUBLIC repository / INTERNAL_PRODUCT / NOT_PRODUCTION_READY (feature-branch evidence; current-main G125 correction below)  
**Рабочая ветка:** `feature/key-os-twenty-workspace-foundation`

## 1. Вывод

Все пять trigger types из текущего `WORKFLOW_TRIGGER_REGISTRY` имеют найденный producer в Event Core и соответствующую запись в `key_audit_events`. Для каждой найденной записи audit insert выполняется в той же PostgreSQL transaction, что и canonical domain mutation.

Это подтверждало producer coverage на уровне исходного аудита. Subsequent implementation section below records that all five currently registered trigger paths now write to PostgreSQL Outbox in the same producer transaction. Dispatcher/worker, activation resolution and automatic workflow execution are still not wired.

## 2. Матрица покрытия

| Trigger | Producer | Domain write | Audit write | Transaction / idempotency | Coverage |
|---|---|---|---|---|---|
| `lead.created.manual` | `manual-lead-repository.mjs:createLead` | contact (если новый) + lead | `lead.created.manual`, entity `lead` | одна transaction; advisory lock по manual request ID; duplicate возвращает прежний lead без нового audit | SOURCE_CONFIRMED |
| `lead.assigned` | `lead-assignment-repository.mjs:assignLead` | responsible user + assignment history | `lead.assigned`, entity `lead` | одна transaction; command idempotency по actor/request ID; initial assignment определяется отсутствием expected current assignee | SOURCE_CONFIRMED |
| `lead.reassigned` | `lead-assignment-repository.mjs:assignLead` | responsible user + assignment history; возможны task handoffs | `lead.reassigned`, entity `lead` | та же транзакция; reassignment требует expected current assignee, reason и concurrency version; duplicate не пишет повторный audit | SOURCE_CONFIRMED |
| `interaction.recorded` | `crm-repository.mjs` interaction command | interaction + required follow-up task | `interaction.recorded`, entity `interaction` | одна transaction с task creation и обеими audit rows; idempotency keyed by actor/request; повтор не создаёт вторую пару | SOURCE_CONFIRMED |
| `task.created` | `crm-repository.mjs` interaction command | follow-up task, связанная с interaction | `task.created`, entity `task` | та же transaction, что interaction; task audit payload включает relation identifiers и operational fields | SOURCE_CONFIRMED |

## 3. Producer-specific semantics

### 3.1 Manual lead creation

Файл: `apps/event-core/server/src/manual-lead-repository.mjs`.

- Lead создаётся после contact resolution/creation.
- Audit event создаётся после domain insert и до commit.
- Audit payload содержит `contactId`, `source`, `status`.
- Request idempotency проверяется до повторного создания lead; duplicate path делает commit без второй audit row.
- Это trigger только для manual lead creation; не доказывает покрытие будущих import/API/provider ingestion paths.

### 3.2 Lead assignment and reassignment

Файл: `apps/event-core/server/src/lead-assignment-repository.mjs`.

- Одна команда `assignLead` публикует один из двух типов: initial assignment или reassignment.
- Событие фиксируется после изменения lead и записи assignment history, до commit.
- При reassignment в той же transaction могут появиться дополнительные `task.reassigned` audit events. Они не входят в текущий workflow trigger registry.
- Idempotent replay возвращает сохранённый результат и не повторяет audit insert.
- No-op assignment не создаёт lead assignment event.
- Не выводить `lead.assigned`/ `lead.reassigned` из простого изменения поля в обход этой команды.

### 3.3 Interaction and follow-up task

Файл: `apps/event-core/server/src/crm-repository.mjs`.

- Одна команда создаёт interaction и обязательную follow-up task.
- Затем вставляет две audit rows: сначала `interaction.recorded`, затем `task.created`.
- Обе rows относятся к одной domain transaction и одному request idempotency key.
- Это два самостоятельных occurrence, с разными entity types/IDs, хотя команда и transaction общие.
- Payload interaction содержит contact/lead IDs, channel, direction и task ID.
- Payload task содержит contact/lead/interaction IDs и параметры задачи, включая assignment/due/priority/status.
- Producer-комментарий исключает notes, contact PII, task title и task description из audit payload.
- Поскольку payload task содержит operational metadata, Outbox не должен расширять его автоматически полным row snapshot.

## 4. Cross-cutting constraints

1. `key_audit_events.id` — PostgreSQL `bigserial`, не использовать JS Number для occurrence identity; передавать decimal string.
2. `actor_id` — обязательный FK на `key_users(id)`. Технический worker/service actor contract не определён. Outbox producer event создаётся внутри user command и может наследовать её actor, но worker не должен притворяться пользователем.
3. `occurred_at` используется в audit rows; для двух событий interaction/task порядок вставки известен, но sequence ID не является надёжным глобальным commit-order cursor.
4. Audit ledger immutable; delivery status хранить отдельно.
5. Outbox row должна вставляться в ту же transaction, что domain mutation и audit event. Вставлять её постфактум отдельным процессом нельзя.
6. Для одной исходной команды допускается несколько occurrences. Не использовать request ID как единственный occurrence key.
7. Outbox event payload должен быть минимальным, versioned и проверяться по fingerprint; не копировать полные domain records.
8. Текущие producer события не создают автоматический workflow execution: workflow engine остаётся явным manager API process.

## 5. Implemented Outbox instrumentation

В текущей feature branch producer wiring теперь реализован:
- manual lead audit insert возвращает canonical row и атомарно вызывает Outbox repository;
- lead assignment/reassignment audit insert атомарно создаёт одну Outbox occurrence только для registered lead event;
- interaction command атомарно создаёт две Outbox occurrence для interaction и follow-up task;
- task.reassigned audit events намеренно остаются вне trigger registry;
- repository проверяет persisted audit row через `INSERT ... SELECT`, поэтому Outbox не может получить произвольный envelope, не совпадающий с audit ledger;
- PostgreSQL DDL ограничивает `event_type` текущими пятью registered trigger types и проверяет допустимую пару `event_type/entity_type`; event payload immutable, delivery допускает только `pending -> enqueued`;
- idempotent replay/no-op не достигает нового audit/outbox insert.

Добавлены unit mock assertions и guarded PostgreSQL acceptance checks для producer linkage/rollback. Они не запускались.

## 6. Remaining coverage and owner/engineering gates

- Current manual lead producer covers only manual creation; import/provider ingestion paths are not confirmed.
- The standalone task-create producer remains unconfirmed; current `task.created` comes from interaction + required follow-up task.
- All five registered triggers are instrumented in three Event Core repositories. The `task.reassigned` audit event is deliberately excluded from the current trigger registry.
- Producer integration uses the canonical audit event ID; repository re-reads the immutable audit row in the same transaction and derives the outbox envelope from persisted fields.
- Unit/mock tests and guarded PostgreSQL acceptance assertions exist, including rollback on Outbox insertion failure for manual lead, lead reassignment and CRM interaction/task commands; test execution remains pending.
- Dispatcher scheduling, queue worker handler, workflow activation resolution and execution creation remain out of scope until activation and historical compiler/registry compatibility gates are closed.
- Retention/deletion, privacy classification, per-entity ordering and worker service identity remain owner/engineering gates.

## 7. Gaps and owner/engineering gates

- `lead.created.manual` не покрывает импорт, интеграции и другие источники создания лида.
- `task.created` пока найден в follow-up task creation; отдельный самостоятельный task-create producer не подтверждён.
- `interaction.recorded` и `task.created` разделяют одну команду, но не occurrence identity.
- Audit event timestamp uses `now()`/default transaction timestamp; это occurrence timestamp semantics, не commit timestamp.
- Exact current event schema v1 and producer payloads are implemented; future schema evolution, retention/deletion, privacy classification, per-entity ordering and operational cleanup remain owner-gated.
- Immutable payload and delivery-state transition enforcement are implemented in PostgreSQL; DELETE/TRUNCATE are blocked pending owner-approved retention policy, without choosing a retention duration or cleanup schedule.
- Текущий Trigger Dispatch Contract ожидает UUID entity ID и audit event source; это совпадает с текущей audit schema, но должно быть зафиксировано integration tests.
- Нельзя включать dispatcher/worker или создавать execution до Activation policy и historical compiler/registry compatibility gates.

## 8. Acceptance matrix

- Каждый trigger создаётся только canonical producer command.
- Domain write + audit + outbox insert атомарны.
- Idempotent replay не создаёт duplicate outbox row.
- One request can create multiple distinct occurrence rows without collision.
- Rollback любого шага откатывает всю команду.
- Outbox occurrence references exact source audit event ID.
- Outbox payload содержит только утверждённые поля.
- No sequence-ID polling/cursor correctness assumption.
- No duplicate queue, audit or scheduler subsystem.

**Статус:** all five current trigger producers instrumented in Event Core source; migration/repository and guarded PostgreSQL assertions added; tests not run and migration not applied. Retention duration and cleanup schedule are not hard-coded; DELETE/TRUNCATE remain blocked until owner policy is approved. No dispatcher runtime/worker or workflow execution wiring. Manual lead/import and standalone task producer coverage remain incomplete.

## Current-main correction — 2026-12-24 (G125)

This draft's `SOURCE_CONFIRMED` rows establish domain audit-event writes only; they do **not** establish transactional outbox append. Direct current-main source re-read:

| Registry event | Domain audit write | Outbox append in producer transaction | Current-main status |
|---|---|---|---|
| `lead.created.manual` | `manual-lead-repository.mjs` | Not found | AUDIT_ONLY |
| `lead.assigned` / `lead.reassigned` | `lead-assignment-repository.mjs` | Not found | AUDIT_ONLY |
| `interaction.recorded` / `task.created` | `crm-repository.mjs` | Not found | AUDIT_ONLY |
| `task.reassigned` | `lead-assignment-repository.mjs` | Not registered / no outbox | AUDIT_ONLY; intentionally outside registry |

The only current source outbox append call site found outside the outbox repository/tests is `crm-showing-feedback-repository.mjs`; it is not composed by current first-slice runtime and requires deferred migrations 040/064. The active migration manifest is 001–025; migration 040 is deferred. This matrix must not be used to claim trigger dispatch or end-to-end automation.

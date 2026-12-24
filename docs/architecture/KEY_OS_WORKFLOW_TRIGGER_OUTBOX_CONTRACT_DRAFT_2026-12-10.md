# KEY OS — Workflow Trigger Outbox Contract

**Дата:** 2026-12-10  
**Статус:** IMPLEMENTATION DRAFT / INTERNAL_ONLY / ACCEPTANCE_PENDING  
**Рабочая ветка:** `feature/key-os-twenty-workspace-foundation`

## 1. Назначение и границы

Документ определяет безопасный контракт доставки событий Event Core в существующую durable background queue для дальнейшего Workflow Trigger Dispatch. Текущие пять зарегистрированных trigger producer paths уже инструментированы в Event Core и атомарно пишут в Outbox; этот документ фиксирует именно handoff contract, а не утверждает готовность dispatcher/worker или workflow execution.

Единственный canonical write owner — Event Core и его PostgreSQL repositories. Local Admin остаётся клиентом. Новый queue, scheduler, audit ledger или независимый CRM backend не создаются.

## 2. Подтверждённое текущее состояние

- `key_audit_events` — append-only журнал чувствительных CRM-изменений; `id` — PostgreSQL `bigserial`, actor — обязательный `key_users.id`.
- Пять текущих registered trigger producer paths покрыты в трёх Event Core repository modules; подробная матрица и оставшиеся ingestion gaps находятся в Producer Coverage Matrix.
- Audit ledger запрещает UPDATE/DELETE/TRUNCATE триггерами. Его нельзя использовать как mutable delivery-state table.
- `key_background_jobs` уже предоставляет durable queue и unique `(job_type,idempotency_key)`. `createBackgroundJobRepository().enqueue()` принимает transaction-scoped `queryable`, поэтому queue row можно создать через тот же PostgreSQL transaction client.
- Queue payload ограничен 32 KiB. Повторный enqueue с тем же ключом сравнивает payload и payload version, несовпадение приводит к idempotency conflict.
- Существующий workflow engine пока обрабатывает audit events отдельным явным manager API вызовом; автоматическая event subscription не подтверждена.

## 3. Целевой transaction boundary

### 3.1 Producer transaction

В одной транзакции конкретной CRM-команды должны фиксироваться:
1. canonical domain mutation;
2. соответствующая append-only audit event;
3. immutable workflow outbox event (только если событие явно включено в producer contract).

Если любой шаг завершается ошибкой, откатываются все три записи. Нельзя восстанавливать событие позже сканированием максимального audit ID: sequence IDs выделяются до commit и не задают commit order.

Outbox не должен автоматически копировать все audit events. Producer allowlist и event semantics должны быть проверены по каждому trigger type, включая точный момент occurrence, entity identity и минимальный immutable payload.

### 3.2 Outbox data separation

Логически разделяются:
- immutable event envelope: occurrence identity, source audit event ID, schema version, event type, entity identity, occurred-at, payload snapshot, fingerprint;
- delivery metadata: enqueue timestamp, linked queue job ID, delivery marker.

Append-only audit ledger не изменяется. Для outbox delivery metadata допускается отдельное ограниченное mutable состояние; immutable payload не должен редактироваться после insert. Физическая модель реализована в additive DDL. Immutable event columns защищены DB trigger; delivery state допускает только `pending -> enqueued`. DELETE/TRUNCATE заблокированы DB trigger до утверждения retention/cleanup policy; конкретный срок хранения и автоматическая очистка не определены и остаются owner-gated.

## 4. Dispatch transaction

Dispatcher выбирает ограниченную порцию pending outbox rows с row locking и `FOR UPDATE SKIP LOCKED`. Для каждой строки в одной транзакции:
1. блокирует и повторно читает outbox row;
2. проверяет immutable event fingerprint;
3. формирует детерминированный queue job;
4. вызывает существующий background-job repository с тем же transaction queryable;
5. проверяет payload/version при idempotent conflict;
6. фиксирует delivery marker и queue job ID;
7. commit.

Queue insertion и delivery marker должны commit/rollback вместе. Не создавать отдельный lease subsystem для outbox: краткая row lock + транзакция достаточно для enqueue handoff. Если транзакция падает, row остаётся pending и будет повторно подобрана.

## 5. Idempotency and identity

- Occurrence identity: `audit_event:<decimal-bigint-id>`; BIGINT остаётся decimal string в JavaScript.
- Event fingerprint: SHA-256 от canonical JSON occurrence; ключи JSON сортируются рекурсивно.
- Queue job type: `crm.workflow.trigger.dispatch.v1`.
- Queue idempotency key: `workflow-trigger:<occurrenceId>`.
- Queue payload содержит schema version, occurrence ID, fingerprint и immutable occurrence snapshot.
- Повторная доставка того же occurrence и того же payload безопасна; тот же idempotency key с другим payload — hard conflict, не overwrite.
- Не использовать queue job ID, worker attempt, wall-clock timestamp или порядок sequence ID как occurrence identity.

## 6. Failure semantics

| Сбой | Требуемое поведение |
|---|---|
| Domain/audit/outbox insert fails | Вся producer transaction rollback |
| Queue enqueue fails | Dispatcher transaction rollback; outbox остаётся pending |
| Duplicate queue key, identical payload | Считать handoff идемпотентным; закрепить существующий queue job ID |
| Duplicate queue key, different payload | Conflict; не менять существующую job |
| Dispatcher process crashes before commit | Transaction rollback; row будет доступна повторно |
| Dispatcher crashes after commit | Outbox уже отмечен; durable queue job остаётся |
| Queue worker fails later | Повтор/terminal handling выполняет существующая queue policy |

Outbox отвечает только за атомарную передачу события в очередь. Он не подтверждает, что workflow найден, активирован или успешно исполнен.

## 7. PostgreSQL persistence and producer integration

Добавлены:
- migration `apps/event-core/server/sql/040_workflow_trigger_outbox.sql`;
- `crm-workflow-trigger-outbox-repository.mjs` с `appendAuditOccurrence()` и bounded `enqueuePending()`;
- immutable event payload/fingerprint/source identity and explicit `event_schema_version=1`, FK на audit event, unique source occurrence, отдельные delivery metadata;
- repository requires an explicit transaction queryable and fails closed on missing transaction client; it re-reads the canonical audit row by ID and formats its timestamp in UTC in SQL before fingerprinting; relay checks persisted schema version and queue payload size;
- DB trigger запрещает изменение immutable event columns и переход `enqueued` назад; retention/delete policy не закрепляется до решения владельца.
- queue handoff использует существующий `background-job-repository.enqueue()` с тем же transaction client; outbox marker и queue job атомарны.

Подключены producer paths:
- `manual-lead-repository.mjs`: `lead.created.manual`;
- `lead-assignment-repository.mjs`: `lead.assigned` / `lead.reassigned` (`task.reassigned` не включён в trigger registry);
- `crm-repository.mjs`: два occurrence — `interaction.recorded` и `task.created`.

Каждый producer получает audit event ID из `INSERT ... RETURNING`; repository повторно читает canonical audit row по ID в той же транзакции и выполняет `INSERT ... SELECT` из persisted row, проверяя event type/entity/payload. Idempotent replay/no-op пути не создают новую Outbox запись. Сохраняется минимальный audit after_state, не копируются notes/contact PII/task title/description.

`enqueuePending()` блокирует bounded batch через `FOR UPDATE SKIP LOCKED`, сверяет fingerprint, вызывает существующую очередь через тот же transaction client и переводит row только в terminal `enqueued`. Метод пока не вызван runtime/worker.

## 8. Pure contract implementation

Добавлен `crm-workflow-trigger-outbox-contract.mjs`:
- нормализует event через Trigger Dispatch Contract;
- вычисляет стабильный event fingerprint;
- строит детерминированную queue job identity;
- проверяет повторную целостность fingerprint;
- формирует declarative transaction steps для использования существующего queue repository;
- отклоняет queue payload больше 32 KiB.

Это pure contract. Он не пишет в PostgreSQL, не выбирает outbox rows, не меняет migrations и не создаёт queue jobs.

В предыдущем Trigger Dispatch Contract также исправлена ISO timestamp regex и восстановлен корректный исходный текст тестов: в двух тестовых файлах ранее присутствовали ошибочные буквальные escape-последовательности.

## 9. Открытые решения и следующие этапы

1. Запустить Node unit tests и guarded PostgreSQL 16 acceptance; текущие GitHub Actions runner allocation failures не дают test evidence.
2. Выполнить уже добавленные producer-specific PostgreSQL assertions для всех пяти trigger types; расширить только недостающие rollback/idempotency cases по результатам запуска.
3. Утвердить retention/deletion, per-entity ordering и worker service identity.
4. Подключать bounded dispatcher только после acceptance и проверки worker/service identity; activation resolver и execution остаются отдельно заблокированы.
5. Только после утверждения Activation policy и historical compiler compatibility подключать workflow resolution и execution worker.

## 10. Открытые решения и gates

- Пять текущих registered producer paths покрыты; будущие import/provider/standalone task paths требуют отдельного producer contract до подключения.
- Текущие payloads используют минимальные audit after_state; новые поля допускаются только после privacy/size review.
- Retention duration/cleanup schedule и возможные дополнительные персональные/контактные поля остаются owner decisions; до утверждения DELETE/TRUNCATE заблокированы.
- Outbox row/event retention и operational cleanup policy.
- Физическая таблица уже разделяет immutable event columns и delivery metadata; дальнейшие schema-version compatibility rules требуют отдельного review.
- Queue payload ограничен 32 KiB; превышение fail-closed.
- Порядок событий для одного entity: требуется ли per-entity ordering или допускается concurrent processing.
- Права DB role и audit/security policy для технического dispatcher.
- Recovery/monitoring и dead-letter policy для нарушенных данных.

## 11. Acceptance criteria

- Producer mutation, audit event и outbox event атомарны.
- Ни одно событие не теряется из-за commit-order/sequence-ID race.
- Два dispatcher workers не создают разные queue jobs для одного occurrence.
- Queue job и delivery marker атомарны.
- Повтор идентичного события безопасен; fingerprint mismatch останавливает доставку.
- Queue payload всегда укладывается в установленный лимит.
- Append-only audit ledger не мутируется.
- Нет второй очереди или второго scheduler.
- Интеграционные тесты используют PostgreSQL и проверяют concurrent dispatch/crash rollback.
- Никакие activation/execution semantics не выводятся из этого outbox contract.

**Статус реализации:** SQL migration + repository + producer wiring + unit/PG acceptance assertions added; canonical audit row is re-read by ID and UTC timestamp is formatted in SQL before fingerprinting; tests and PostgreSQL acceptance not run; migration not applied outside guarded test harness; no dispatcher schedule/worker, activation resolution, execution creation, deployment or production acceptance.


## Current-main producer, dispatch and retention reconciliation — 2026-12-24

This addendum supersedes any earlier draft wording that could be read as a completed dispatch service.

- The five currently registered producer paths are present and statically traced: manual lead creation; lead assignment; lead reassignment; interaction recording; and task creation. They append canonical audit and outbox occurrence data within the producer transaction.
- The outbox repository exposes bounded `enqueuePending()`, which uses the existing background-job queue and a caller-owned transaction. **No active runtime caller/dispatcher loop invokes it.** A producer write therefore does not mean that a trigger job is dispatched.
- The worker does not register `crm.workflow.trigger.dispatch.v1` or `crm.workflow.execute.v1`. Trigger dispatch and workflow execution are distinct missing runtime layers.
- Outbox immutable event rows and delivery metadata are distinct. DELETE/TRUNCATE are blocked pending a retention decision. No owner-approved retention duration, archive/export procedure, purge schedule, legal-hold behavior or outbox cleanup operator runbook was found.
- Per-entity ordering and dispatcher DB service identity remain owner-gated. Queue service identity, dead-letter/alert operations and retention cleanup are not accepted.
- The generic job scheduler is a separate process and does not act as the outbox relay. The API package does not provide a worker/scheduler start script or accepted supervisor contract.
- No outbox dispatcher, queue worker, scheduler, database, migration, test, Actions or deployment was executed.

**Disposition:** KEEP the outbox contract and producer coverage matrix as design/source evidence. Status is PRODUCERS_SOURCE_WIRED / DISPATCH_NOT_WIRED / RETENTION_POLICY_UNDECIDED / ACCEPTANCE_PENDING. No generic workflow feature is enabled.

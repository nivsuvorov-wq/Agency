# KEY OS — Workflow Execution Contract (Draft)

**Дата:** 2026-12-10  
**Статус:** ARCHITECTURE DRAFT / INTERNAL_ONLY / NOT APPROVED FOR RUNTIME  
**Рабочая ветка:** `feature/key-os-twenty-workspace-foundation`  
**Область:** идентичность запуска, закрепление версии плана, состояния execution/step, идемпотентность, retry, delay, audit и интеграция с существующей Event Core Background Job Queue.

> Этот документ определяет целевой контракт и ограничения для последующей реализации. Он не добавляет таблицы, миграции, API, worker handlers, permissions или исполняемый runtime. Ни одно новое бизнес-правило не считается утверждённым только из-за включения в draft.

## 1. Краткое решение архитектурного уровня

Workflow Execution — отдельная доменная модель поверх уже существующих Event Core capabilities, но не отдельная инфраструктура очередей.

- Event Core остаётся единственным canonical CRM backend, persistence owner и command boundary.
- Workflow Definition/Version и Execution/Step state принадлежат Event Core.
- Существующая `key_background_jobs` и её worker/lease/retry lifecycle остаются единственной durable job queue.
- Существующий Job Scheduler остаётся единственным механизмом материализации отложенных/периодических продолжений.
- Workflow orchestration не создаёт вторую очередь, scheduler, lease manager, notification store или audit ledger.
- Local Admin остаётся клиентом: может инициировать разрешённые команды и показывать состояния, но не исполняет шаги и не пишет execution state напрямую.
- Compiled plan — декларативный и immutable input для execution; compiler сам по себе ничего не запускает.

## 2. Проверенное текущее состояние и разрыв

### 2.1 Workflow Definition / Engine

В текущем коде:
- `crm-workflow-definition-contract.mjs` содержит trigger/action/condition registries и pure normalizers.
- `crm-workflow-graph-validator.mjs`, `crm-workflow-graph-normalizer.mjs`, `crm-workflow-graph-compiler.mjs` реализуют pure graph validation, canonicalization, fingerprinting и descriptive plan compilation.
- Graph v1 поддерживает линейную цепочку: один trigger, ноль или более condition nodes, один terminal action.
- Legacy `key_crm_workflows` хранит плоское определение и integer `version`; update изменяет текущую строку и увеличивает version. Immutable historical definition/graph snapshots в этом пути не подтверждены.
- `key_crm_workflow_runs` сейчас допускает только `completed` и `skipped`, имеет unique `(workflow_id, source_event_id)`; step history отсутствует.
- `crm-workflow-engine-repository.mjs` обрабатывает audit events через явный `process()` вызов; автоматическая event-consumer интеграция не подтверждена.
- `minEventAgeMinutes` в legacy processor может отложить событие в рамках текущего вызова, но durable waiting continuation для него не создаётся.
- Workflow API/route доступен manager-пути; полноценная fine-grained action capability matrix для каждой workflow операции не доказана.

### 2.2 Background Job Queue / Scheduler

Подтверждённый код:
- `background-job-repository.mjs` поддерживает enqueue с idempotency key, payload version, bounded payload, claim через `FOR UPDATE SKIP LOCKED`, lease/heartbeat, completion, retry_wait/dead, expired lease recovery и cancel для незапущенных jobs.
- `background-worker.mjs` регистрирует handlers по allowlist job type; в проверенной версии видны `system.noop.v1` и `calendar.meeting_reminder.v1`. Workflow execution handler не обнаружен.
- Worker использует bounded retries/backoff и завершает job при permanent failure или исчерпании попыток.
- `job-scheduler-repository.mjs` материализует due schedules в ту же очередь, поддерживает one-shot/recurring schedule и coalesces missed ticks.
- Это инфраструктура доставки/повторной попытки, а не workflow execution state machine.

### 2.3 Следствие

Нельзя считать, что существующий workflow run уже умеет resume, retry по шагам, immutable plan pinning или compensation. Нельзя расширять старую таблицу runs до нового жизненного цикла без отдельного миграционного/совместимого контракта и acceptance plan.

## 3. Термины и разделение ответственности

- **Definition draft** — редактируемое определение; не является исполняемой версией.
- **Immutable workflow version** — зафиксированный snapshot графа, нормализованного definition, compiler version, registry fingerprint и compiled plan.
- **Trigger occurrence** — конкретное принятое Event Core событие с доверенной идентичностью и временем.
- **Execution** — один запуск конкретной immutable workflow version для одного trigger occurrence или явно утверждённого manual/scheduled start.
- **Step execution** — попытка выполнить один узел плана в рамках execution.
- **Queue job** — инфраструктурная доставка команды worker-у. Не является самим execution или step.
- **Continuation** — durable команда возобновить execution после ожидания/задержки.
- **Action effect** — внешне наблюдаемое изменение, выполняемое только через canonical Event Core action/repository path.

Execution state и queue job state не должны сливаться. Одна execution может иметь несколько queue jobs/attempts на протяжении жизни, а одна queue job может быть повторно доставлена после потери lease.

## 4. Immutable version pinning

При старте execution должны быть зафиксированы:
- workflow ID;
- immutable workflow version ID и human-readable version number;
- canonical graph snapshot;
- graph fingerprint;
- compiled plan snapshot и plan fingerprint;
- compiler schema/version;
- registry fingerprint;
- trigger event identity/type/schema version;
- execution correlation/causation context.

Worker не должен читать текущий mutable draft, чтобы определить шаги уже начатого execution. Изменение/публикация workflow после старта не меняет план текущего execution.

Текущая legacy row с полем `version` не является достаточным доказательством immutable snapshot. До runtime необходимо определить способ сохранения и чтения version snapshot и правила активации. Graph Compiler уже создаёт fingerprints, но не сохраняет их и не назначает workflow version.

## 5. Execution identity и идемпотентность

### 5.1 Идентичность

Для event-triggered execution предлагается детерминированный logical key из:
- workflow ID;
- immutable workflow version ID;
- canonical trigger occurrence identity;
- trigger registration/activation identity, если владелец решит, что повторная активация должна допускать новый запуск на то же событие.

Не использовать timestamp текущего worker-а, случайный UUID или queue job ID как единственный deduplication key.

Для manual/scheduled execution отдельный trusted request/occurrence ID должен быть создан на canonical Event Core boundary. Его формат и право инициирования требуют отдельной авторизации.

### 5.2 Unique constraints / replay

Ожидаемый invariant: один logical execution на комбинацию утверждённых identity components. Повторная доставка того же события или queue job возвращает/продолжает уже существующий execution, а не создаёт второй.

Для каждого side-effecting step требуется отдельный стабильный effect key, производный от execution identity + node ID + target/recipient identity + action contract version. Повторный запуск шага должен безопасно возвращать ранее зафиксированный результат или продолжать reconciliation, а не дублировать действие.

Exactly-once для внешних эффектов не обещается. Гарантия строится как at-least-once delivery + idempotent canonical command + durable step record/outbox boundary там, где он необходим.

## 6. State machines

### 6.1 Предлагаемые состояния execution

| State | Значение |
|---|---|
| `queued` | Execution принят и ожидает первой/следующей queue delivery |
| `running` | Владелец execution lease выполняет orchestration |
| `waiting` | Execution ожидает времени/внешнего сигнала и не держит worker lease |
| `retry_wait` | Продолжение ожидает разрешённой повторной попытки |
| `completed` | Все обязательные шаги успешно завершены |
| `skipped` | Утверждённое условие/политика завершили execution без действия |
| `failed` | Неисправимая ошибка или исчерпание retry policy |
| `cancelled` | Execution отменён уполномоченной командой |
| `dead_letter` | Execution направлен в операционный разбор после окончательной ошибки, если владелец утвердит отдельный статус поверх failed |

`dead_letter` может быть состоянием операционной очереди, а не вторым terminal state execution. Это решение нужно согласовать с тем, как Event Core показывает окончательно неуспешные исполнения. Нельзя дублировать очередь dead-letter, если достаточно статуса execution + существующего job status `dead`.

### 6.2 Предлагаемые состояния step

`pending`, `running`, `waiting`, `retry_wait`, `completed`, `skipped`, `failed`, `cancelled`.

Каждый переход должен быть проверен server-side под concurrency control. Нельзя позволять позднему worker-у с потерянным lease перезаписывать результат нового владельца.

### 6.3 Разделение с job statuses

Существующая очередь использует инфраструктурные состояния `queued`, `running`, `retry_wait`, `succeeded`, `dead`, `cancelled`. Они остаются queue-owned. Mapping queue completion в execution/step transition выполняется отдельной транзакционной orchestration boundary с проверкой execution/step lease и idempotency.

## 7. Retry, failure и compensation

- Повторять только классифицированные transient failures.
- Validation, unsupported action/registry, authorization denial, invalid immutable snapshot и policy violation не должны бесконечно повторяться.
- Использовать существующие bounded queue attempts/backoff/lease recovery, не вводить второй retry scheduler.
- При retry step сохраняет тот же effect idempotency key; attempt number меняется, logical effect identity — нет.
- Ошибка должна сохранять safe error code, attempt, timestamps и correlation IDs. Не писать секреты, персональные данные или полные provider payloads в error text.
- Не продолжать следующие шаги после failed обязательного шага, пока для данного action contract не утверждено явное правило.
- Compensation не является автоматическим rollback внешнего действия. Для каждого compensatable action должны быть отдельно определены обратная команда, authorization, idempotency, возможная необратимость и audit. До этого — остановка/операционный разбор, не выдуманная компенсация.

## 8. Delay / waiting / continuation

- Delay освобождает worker и переводит execution/step в durable `waiting`.
- Возобновление материализуется через существующий Job Scheduler в существующую Background Job Queue.
- Continuation payload содержит только минимальные идентификаторы: execution ID, immutable version ID, ожидаемый step ID, continuation generation/token и schema version. Не передавать туда копию изменяемого workflow definition.
- Idempotency key continuation должен быть стабильным для конкретной generation; повторная материализация не создаёт несколько действующих продолжений.
- Resume повторно проверяет execution state, immutable version, cancellation, expected step и continuation generation.
- Scheduler materialization не должна сама выполнять workflow business logic.
- Event wait / external callback требует отдельного trusted event correlation contract; не считать произвольный входящий HTTP callback доверенным сигналом.

## 9. Транзакционные границы и race conditions

Критические invariants:
1. Создание execution и первичная enqueue-команда должны быть атомарны либо соединены через подтверждённый transactional outbox.
2. Создание step attempt/claim и проверка актуального execution lease должны исключать двух активных владельцев одного шага.
3. Запись canonical CRM action и отметка шага должны иметь безопасную idempotency boundary. Если они не могут быть одной транзакцией, нужен outbox/inbox или эквивалентный reconciliation design.
4. Queue job completion не означает автоматически execution completion; orchestration должна записать terminal state отдельно.
5. Lost lease запрещает старому worker-у финализировать execution/step.
6. Cancellation и resume должны сериализоваться через version/state check.
7. Изменение workflow draft/activation не должно менять pinned version текущего execution.

Нельзя объявлять транзакционную гарантию до выбора конкретного SQL/transaction design и тестов на конкурентные транзакции.

## 10. Audit и observability

Audit должен фиксировать:
- создание/активацию immutable version;
- старт execution и источник trigger;
- каждый state transition;
- step start/finish/skip/failure/retry/wait/resume;
- безопасный error code и attempt number;
- queue job/correlation identity;
- cancellation и ручное операционное вмешательство;
- action effect identity и canonical command reference.

Audit actor берётся из trusted Event Core principal/service identity, а не из payload клиента. Для system-triggered execution нужна отдельная service identity и её ограниченный набор capabilities. Текущая audit таблица существует, но policy ownership, retention, actor semantics и immutable version model ещё не полностью утверждены.

Metrics должны различать queue latency, execution duration, step duration, retry rate, waiting age, failure/dead count и duplicate suppression. Нельзя использовать смешанный queue/execution counter как «число успешных workflow».

## 11. Authorization и доверенная среда

До любого runtime:
- утвердить trusted principal/service identity для background worker;
- определить отдельные capabilities для definition create/update/activate, manual run, cancel, inspect run, retry/replay и action execution;
- проверять разрешения на уровне каждой action и целевой записи;
- для user-triggered commands применять существующий trusted principal resolver, mutation integrity verifier, CSRF/Origin controls и canonical Event Core routes;
- Local Admin не может назначить actor, workflow version, execution status, recipient или action capability через payload;
- worker не получает универсальный manager principal и не обходит record visibility/action policy;
- service identity не должна наследовать интерактивные права manager автоматически.

## 12. Failure handling / operational recovery

Нужны защищённые и аудируемые операции:
- inspect execution/step timeline;
- inspect queue job attempts и lease recovery;
- retry только по разрешённой policy и с явным новым retry command identity;
- cancel queued/waiting execution;
- pause workflow activation без переписывания уже pinned executions;
- reconcile зависшие execution/step с queue job state;
- manual replay trigger — только отдельное право и с явным указанием, создаёт ли он новый execution generation.

Нельзя удалять или переписывать историю для «починки» статуса. Recovery должен быть append-only и объяснимым.

## 13. Совместимость с legacy workflow v1

Legacy processor сейчас:
- сканирует `key_audit_events` по trigger event type;
- создаёт notification side effects;
- фиксирует run в статусе `completed/skipped`;
- уникализирует workflow/source event;
- запускается явным API вызовом.

Нельзя одновременно запускать legacy processor и новый execution path на одном workflow/event без единого deduplication boundary: это может породить дубли уведомлений. Миграционный режим должен определить owner для каждого workflow/version и явно выбрать legacy или graph execution path.

Не менять смысл старого `key_crm_workflow_runs` незаметно. Нужен migration/compatibility proposal, который сохраняет исторические rows и не выдаёт legacy run за step-level execution.

## 14. Предлагаемая последовательность реализации

1. **Pure execution contract** — schemas/enums, identity builders, state transition validator, idempotency-key builders; без I/O.
2. **Contract tests** — valid/invalid transitions, terminal states, stale lease, duplicate occurrence, retry same effect key, version pinning, continuation generation, cancellation race fixtures.
3. **Persistence design** — отдельный migration proposal после согласования schema ownership, FK, unique constraints, retention и backfill.
4. **Repository layer** — transactional create/claim/transition/step ledger и queue enqueue integration; Event Core only.
5. **Queue handler** — allowlisted workflow job type и trusted worker capability, без новых queue tables.
6. **Action adapter** — сначала только уже существующая in-app notification через canonical repository; каждый следующий action отдельно.
7. **Scheduler continuation** — только после durable waiting/continuation contract.
8. **Local Admin read surfaces** — timeline, status, safe failure detail; mutation controls только после authz.
9. **Synthetic integration acceptance** — duplicate delivery, concurrent workers, lease expiry, retry, scheduler replay, cancel race, immutable version pinning, no duplicate side effects.
10. Отдельное owner approval и release gates до любых реальных данных/production.

## 15. Owner decisions required

Не принимать молча следующие решения:
- какие workflow можно активировать и кто имеет это право;
- нужна ли публикация/activation отдельно от save;
- допускается ли несколько активных versions одного workflow и когда именно выбирается version для event;
- является ли повторная активация новым generation для deduplication;
- какие manual/scheduled triggers разрешены;
- какие действия являются mandatory/optional и какие ошибки можно пропускать;
- retry budgets и максимальный возраст waiting execution;
- cancellation semantics для running step;
- разрешены ли replay и ручное восстановление, кем и с каким аудитом;
- нужна ли отдельная `dead_letter` execution state или достаточно `failed` + queue `dead`;
- какие действия compensatable и кто утверждает компенсацию;
- retention execution/step/audit payloads;
- service identity, capability matrix и dual approval для опасных действий;
- когда можно мигрировать с legacy notification processor.

## 16. Acceptance gates

Перед runtime implementation:
- [ ] Owner decisions из раздела 15 записаны в decision register.
- [ ] Immutable version storage и activation semantics определены.
- [ ] Event occurrence identity и replay generation определены.
- [ ] Execution/step state machine и legal transitions утверждены.
- [ ] Transaction/outbox boundary доказана тестами.
- [ ] Action registry содержит versioned input/output, idempotency, authorization, retry classification и compensation metadata.
- [ ] Worker service identity и least-privilege capabilities утверждены.
- [ ] Queue/Execution status mapping документирован и tested.
- [ ] Legacy/graph coexistence and deduplication plan утверждён.
- [ ] Synthetic concurrency/retry/recovery acceptance проходит.
- [ ] Audit, privacy, retention и operational recovery приняты.
- [ ] Отдельное разрешение владельца на runtime integration; production остаётся запрещённым до закрытия release gates.

## 17. Что этот draft НЕ делает

- Не создаёт execution/step tables или migrations.
- Не расширяет legacy status constraint.
- Не добавляет workflow job handler в `background-worker.mjs`.
- Не запускает event consumer, scheduler или автоматическое исполнение.
- Не добавляет API routes, UI, permissions или service principal.
- Не активирует workflows и не отправляет уведомления.
- Не меняет CRM write path и не затрагивает main.
- Не утверждает business policies и не разрешает production use.

**Статус:** `SPECIFICATION_ONLY / OWNER_DECISIONS_REQUIRED / INTERNAL_ONLY`.

## Current-main provenance note — 2026-12-24

The `INTERNAL_ONLY` token above is the original document's product/release label, not current repository visibility. The repository is `PUBLIC`; the product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. This document remains a specification draft, not an execution contract authorized for runtime. Current main contains partial durable execution/step/effect persistence foundations, but workflow migration 053 is deferred outside active manifest 001–025; `crm.workflow.execute.v1` has no registered worker handler; orchestration, safe action-effect recovery and provider dispatch remain incomplete. No routes, permissions or production workflow execution are authorized. Use Release Control, Main Implementation Catalog and Source Manifest for current status. No tests, database, migrations or runtime were executed.

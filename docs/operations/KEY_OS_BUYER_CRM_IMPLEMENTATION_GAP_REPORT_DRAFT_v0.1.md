# KEY OS — buyer CRM implementation gap report (single-agency model)

**Версия:** 0.3  
**Статус:** SOURCE REVIEW / PROPOSAL / INTERNAL_ONLY  
**Дата сверки:** 2026-10-31  
**Базовая ветка:** `main`  
**Scope:** одно агентство и одно юридическое лицо. Multi-tenant/SaaS не проектируется.

> Этот документ описывает разрыв между buyer operating process и подтверждённым состоянием репозитория. Наличие контракта, теста или candidate-кода не означает готовность production CRM. Статусы ниже относятся к проверенному `main`, если явно не указано иное.

## 1. Итог

Технический фундамент buyer CRM частично собран и проверен, но сквозная операционная CRM ещё не реализована и не готова к production.

В `main` уже подтверждены:
- отдельные контакты и лиды, входящий provider attribution/idempotency;
- ограничение чтения лидов для агента и менеджера;
- безопасная видимость задач в рамках утверждённого правила;
- relational integrity для проверяемых сценариев;
- атомарная запись interaction + next task + двух audit events, включая replay/conflict и rollback acceptance.

Ключевые отсутствующие части:
- production authentication/session lifecycle и подключение CRM HTTP routes;
- каноническое назначение/переназначение лидов и история назначений;
- полный buyer lifecycle, SLA и обмен неактивных лидов;
- duplicate-review/manual-merge workflow;
- полноценный интерфейс менеджера и агента, реальные интеграции и операционная аналитика;
- production security, audit governance, backup/restore, monitoring и release gates.

**Не следует начинать с новых AI-ассистентов, сложной аналитики или масштабных интеграций.** Следующий разумный шаг — закрыть базовые контракты и сделать воспроизводимыми основные операции и показатели.

## 2. Источники и способ сверки

Основные документы:
- `docs/operations/KEY_OS_BUYER_OPERATING_PROCESS_DRAFT_v0.1.md` — клиентский процесс покупателя.
- `docs/operations/KEY_OS_BUYER_CRM_LIFECYCLE_CONTRACT_DRAFT_v0.1.md` — lifecycle и CRM-контракт.
- `docs/architecture/REPOSITORY_STATUS.md` — технический baseline.
- `docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md` — открытые и утверждённые решения.
- `docs/architecture/KEY_OS_LEAD_ASSIGNMENT_COMMAND_CONTRACT_DRAFT_v0.1.md` — назначение и handoff.
- `docs/architecture/KEY_OS_ROLE_PERMISSION_RECORD_SCOPE_MATRIX_DRAFT_v0.1.md` — границы доступа.
- `docs/architecture/KEY_OS_CONTACT_IDENTITY_REVIEW_DESIGN_DRAFT_2026-10-31.md` — collisions и ручная проверка.
- `docs/audits/KEY_OS_RUNTIME_BOUNDARY_AUDIT_2026-10-31.md` и `docs/audits/KEY_OS_CANONICAL_SOURCE_MAPPING_2026-10-31.md` — runtime и source boundaries.

Состояние кода сверено по merged PR #15 и #35–#39, а также текущему `main`. Исторические описания candidate PR #29/#30 и PR #15 как ещё не влитых больше не являются актуальным статусом.

## 3. Подтверждено в main

| Область | Подтверждённое состояние | Что это НЕ означает |
|---|---|---|
| Contacts и leads | Раздельные сущности; один контакт может быть связан с несколькими лидами | Нет готового duplicate-review и merge workflow |
| Inbound | Provider/source attribution и idempotent inbound acceptance присутствуют | Нет подключённых production-каналов и provider credential governance |
| Lead reads | Агент читает назначенные ему лиды; менеджер — все лиды агентства, включая неназначенные (PR #37) | Нет manager assignment/reassignment command; manager lead-read не открывает автоматически контакты или задачи |
| Task reads | Исполнитель ИЛИ текущий ответственный связанного лида; standalone tasks исключены (PR #35) | Чтение задачи не даёт права менять её или читать связанный лид/контакт |
| Shared contact scope | PostgreSQL acceptance проверяет двух агентов, два лида и общий контакт; доступ к чужому лиду/контакту не наследуется | Это не готовый полноценный contact search/list UI |
| Relational integrity | Migration 009 и прямые SQL acceptance/preflight rollback влиты (PR #15; повторно проверены в PR #38) | Не доказывает production migration/recovery readiness |
| Interaction + next task + audit | Одна транзакция; два audit events; exact replay, same-key conflict и rollback проверены (PR #38) | Нет полного activity lifecycle/UI и production audit governance |
| Session resolver | Изолированный opaque-session proof проверяет hash-only token storage, expiry/revocation/inactive user (PR #36) | Не production login/session issuance, rotation, logout, cookie middleware или active server wiring |
| CI | Main CI run #41208718954 прошёл 4/4 jobs для source baseline PR #38 | Последующие docs-only commits PR #39 не запускали CI; это не security certification и не production acceptance |

PR #39 исправил документацию по фактическому task read scope. Issue #32 закрыта после реализации и проверки; её не следует возвращать в список открытых задач.

## 4. Buyer operating process: покрытие

Процесс покупателя описан как последовательность этапов. Для каждого этапа в целевой системе должны быть определены действия агента, обязательные данные CRM, результат, условие перехода, следующий шаг и ответственный.

| Этап процесса | Требуемый результат | Текущее покрытие |
|---|---|---|
| 1. Новый лид из канала | Зафиксирован источник, событие не создаёт дубль при повторной доставке | Частично: ingress primitives есть; production channel integrations отсутствуют |
| 2. Первый контакт | Зафиксирована попытка/результат; соблюдается SLA первого ответа | Частично: interaction write foundation есть; SLA timer, breach tracking и операционный контроль не реализованы |
| 3. Выявление потребностей | Структурированный buyer brief и подтверждённые критерии | Не подтверждено как сквозной workflow |
| 4. Подбор вариантов | Короткий список с объяснением соответствия и компромиссов | Не реализовано как CRM workflow; property catalog открыт |
| 5. Презентация/просмотр | Зафиксированы показы, обратная связь и следующий шаг | Interaction/task foundation есть; end-to-end stage workflow отсутствует |
| 6. Решение | Зафиксированы решение, возражения и дальнейшее действие | Не реализовано как проверяемый lifecycle |
| 7. Бронирование | Контроль статуса, сроков и ответственных | Не реализовано |
| 8. Сделка | Контроль этапов и документов без потери истории | Не реализовано |
| 9. Завершение и сопровождение | Закрытие процесса и запланированный follow-up | Не реализовано |

### Lifecycle и правила, которые ещё предстоит реализовать

В lifecycle contract описаны состояния лида: `unassigned`, `active`, `paused`, `inactive_exchange`, `closed`, `completed`, а также девять этапов buyer journey. Наличие этих значений в документации не означает, что они уже являются исполняемой моделью в backend.

Требуется:
- формализовать допустимые переходы статусов и этапов, причины и обязательные поля;
- реализовать первый контакт и контроль целевого ответа в течение 5 минут в рабочее время — согласно operating process draft;
- реализовать правило отсутствия ответа после попыток связи в течение трёх различных календарных дней, с корректной локальной датой/часовым поясом;
- реализовать release в `inactive_exchange`, безопасную очередь обмена и атомарный claim: первый успешный claim выигрывает;
- определить доступные поля preview до claim; видимость очереди сама по себе не даёт доступ к PII и полной истории.

## 5. Утверждённые правила владельца и статус реализации

Эти правила считаются утверждённой политикой. Это не утверждение, что весь соответствующий runtime уже готов.

| Правило | Утверждённая политика | Реализация |
|---|---|---|
| Один бизнес-контур | Одно агентство, одно юридическое лицо; multi-tenant исключён (D-02) | Учтено в целевом scope |
| Общий контакт | Контакт может иметь несколько лидов разных агентов; агент видит контакт только при наличии хотя бы одного назначенного ему связанного лида | Базовый SQL/acceptance proof есть; duplicate workflow и полный UI отсутствуют |
| Несколько агентов на клиента | Допускаются по разным лидам/сделкам; ответственный назначается на лид, не на контакт | Модель доступа частично проверена |
| Видимость задачи | Исполнитель задачи ИЛИ текущий ответственный связанного лида | Реализовано и проверено для чтения; standalone tasks исключены |
| Переназначение лида | Менеджер выбирает получателя каждой открытой задачи отдельно; массовый автоматический перенос запрещён | Не реализовано |
| Причина назначения | При первом назначении необязательна; при переназначении обязательна | Требует серверной валидации и history |
| Повторное назначение тому же агенту | No-op без новых history/audit records | Требует command и теста |
| Дубли телефона/email | Предупреждение и ручная проверка; merge только вручную и с аудитом | Дизайн есть; runtime/schema workflow отсутствует |

## 6. Критические архитектурные решения и блокеры

Открытые решения из decision register нельзя считать утверждёнными рекомендациями.

| Решение | Состояние | Почему блокирует |
|---|---|---|
| D-01 Canonical backend/domain-write owner | OWNER-DECIDED: Event Core — единственный CRM backend/API/persistence owner; Local Admin — клиент | Нельзя создавать независимый CRM write path в Local Admin; protected routes всё ещё заблокированы identity/authorization gates |
| D-03/D-04 Identity, session authority и trusted principal | D-03 OPEN; D-04 PROPOSED CONTRACT. Есть изолированный session proof и provider-neutral design proposal; provider не выбран | Нельзя защищать production CRM routes до выбора authority, реализации session lifecycle, CSRF/Origin и HTTP-level acceptance |
| D-05 Полная role/action permission matrix | PARTIALLY DECIDED | Недостаточно определить доступ только по названию роли |
| D-06 Lead assignment lifecycle | Политика частично утверждена; runtime/history отсутствуют | Нет безопасной маршрутизации лидов |
| D-07 Task handoff | Бизнес-правило утверждено; детали eligibility/atomic protocol открыты | Переназначение не должно оставлять частично переданные задачи |
| D-08 Contact identity | Политика утверждена; normalization/review/merge procedure открыты | Текущие hard-unique phone/email constraints не реализуют ручную проверку |
| D-09/D-10 Activity, external event, audit governance | OPEN | Нужны отдельные контракты, права, retention и recovery |
| D-11 Property catalog | OPEN | Нельзя строить надёжный каталог и аналитику на неканонических free-text identifiers |
| D-13 Provider credential mapping | OPEN | Входящий webhook не должен сам выбирать владельца данных/сотрудника |

Дополнительный технический блокер: legacy `key_leads.responsible_id` и `responsible_user_id` пока не имеют доказанного единого ongoing invariant. Перед write command необходимо определить canonical field, backfill/compatibility strategy и исключить расхождение значений.

Также остаются открытыми:
- idempotency retention/result replay contract для команд;
- production DB grants и разделение migration/app/audit roles;
- audit reader, retention/export/deletion и безопасный payload allowlist;
- backup/restore rehearsal и recovery objectives;
- поведение задач при exchange claim и точный список допустимых получателей handoff.

## 7. Последовательность реализации

Порядок ниже — рекомендуемая зависимостями последовательность, а не обещание сроков.

### Шаг 1. Зафиксировать архитектурные контракты до write implementation
1. D-01 уже утверждён: Event Core — единственный backend/write owner; Local Admin остаётся клиентом.
2. Закрыть D-03/D-04: выбрать фактический identity/session authority и утвердить trusted-principal contract. Provider-neutral proposal: `docs/security/KEY_OS_IDENTITY_SESSION_TRUSTED_PRINCIPAL_CONTRACT_DRAFT_2026-10-31.md` (в PR #43, не считать слитым до merge).
3. Закрыть необходимые части D-05: action permissions для lead/contact/task/activity/audit.
4. Определить canonical assignee field и invariant между legacy `responsible_id` и `responsible_user_id`.
5. Уточнить task recipient eligibility, handoff protocol и idempotency semantics.
6. Уточнить contact collision/manual review/merge lifecycle до изменения уникальных индексов.

**Критерий готовности:** решения записаны в decision register; API contract, authorization matrix и acceptance scenarios непротиворечивы. Никаких production migrations на этом шаге.

### Шаг 2. Завершить безопасные базовые команды
1. Initial lead assignment + append-only assignment history.
2. Reassignment с обязательной причиной.
3. Per-task recipient selection для каждой открытой задачи.
4. Одна транзакция для lead owner + task handoffs + history + audit; stale version/task set даёт conflict и требует повторного решения менеджера.
5. Contact collision warning/manual review; ручное объединение только после отдельного безопасного design и audit.
6. Командная idempotency/replay/conflict.

**Критерий готовности:** PostgreSQL acceptance доказывает atomicity, rollback, no-op same-agent, stale conflict, cross-agent isolation и отсутствие автоматического bulk handoff.

### Шаг 3. Реализовать buyer lifecycle
1. Статусы и девять этапов с разрешёнными переходами.
2. Activities и outcomes, включая квалифицирующие no-answer attempts.
3. SLA первого ответа и измерение breach.
4. Три различных календарных дня без ответа.
5. Inactive exchange и атомарный claim.
6. Полная история и audit для каждого значимого перехода.

**Критерий готовности:** тесты на граничные даты/часовые пояса, повторы событий, конкурентные claim и запрещённые переходы; все действия имеют owner и next task.

### Шаг 4. Подключить интерфейс
- manager queue/unassigned leads;
- agent assigned leads;
- buyer card, contact scope и activity timeline;
- task list и per-task handoff;
- lifecycle/stage controls;
- exchange preview/claim;
- явные loading, empty, conflict, validation и error states.

**Критерий готовности:** интерфейс не обходит API policy; доступы и ошибки подтверждены end-to-end тестами.

### Шаг 5. Интеграции и базовые показатели
- подключать Yandex Direct, landing pages, CIAN и Avito по одному после определения provider ownership, credential mapping, idempotency и retry;
- сначала считать проверяемые операционные показатели: входящие лиды, скорость первого ответа, доля контакта, назначение, просроченные задачи, переходы и причины потерь;
- KPI, атрибуцию и прогнозы строить только после проверки качества исходных данных.

**Критерий готовности:** повторная доставка не создаёт дублей; ошибки интеграций видимы и повторяемы; цифры сверяются с первичными событиями.

### Шаг 6. Production readiness и ограниченный пилот
Только после закрытия предыдущих шагов:
- production authentication/session lifecycle, CSRF/Origin и секреты;
- DB role grants, audit immutability/retention и PII policy;
- backup/restore rehearsal, monitoring, alerting и incident runbook;
- end-to-end, load/performance и security tests;
- отдельное решение владельца о пилоте/релизе с лимитами и stop conditions.

## 8. Что не делать сейчас

- Не активировать CRM HTTP routes до trusted auth/session и resource-scope tests.
- Не создавать второй writable CRM/backend и не переносить одновременно writes в Event Core и Local Admin.
- Не менять production schema/indexes до contact identity и assignee invariants.
- Не запускать реальные provider webhooks без server-side credential mapping.
- Не помещать реальные клиентские PII в тесты, candidate snapshots или публичные артефакты.
- Не переносить Local Admin organizations/memberships и tenant constraints в canonical single-agency model.
- Не строить сложную AI-аналитику поверх непроверенных данных и не автоматизировать неустойчивые процессы.
- Не трактовать PR #26 как утверждённую бизнес-модель, финансовый план или техническую спецификацию: он остаётся draft.

## 9. Release status и доказательства

**Release status: `INTERNAL_ONLY`. Production use запрещён до отдельного решения владельца и закрытия release gates.**

Подтверждённые merged changes:
- PR #15 — relational integrity / migration 009 acceptance.
- PR #35 — task read visibility.
- PR #36 — isolated opaque-session resolver proof.
- PR #37 — manager-wide lead reads and auth error distinction.
- PR #38 — atomic interaction + next task + audit.
- PR #39 — documentation reconciliation.

CI run #41208718954: 4/4 jobs на соответствующем source baseline. PR #39 содержал документационные изменения; из-за path filters CI не запускался на docs-only commits. Успешный CI не означает production readiness.

Открытые связанные задачи:
- [Issue #33 — contact identity collisions / manual review](https://github.com/nivsuvorov-wq/Agency/issues/33)
- [Issue #34 — manager lead assignment and per-task handoff](https://github.com/nivsuvorov-wq/Agency/issues/34)
- [PR #26 — high-performance agency operating model (draft, unapproved)](https://github.com/nivsuvorov-wq/Agency/pull/26)

---

## 10. Краткий контрольный вывод

**Готово:** ограниченная техническая основа contacts/leads, ingress idempotency, базовые read scopes, task visibility, relational integrity и атомарная запись interaction/task/audit — подтверждены в main и acceptance tests.

**Частично:** auth/session proof, контактный доступ, inbound integrations, audit и activity foundation. Каждый из этих пунктов имеет существенные production ограничения.

**Не готово:** полноценный buyer CRM lifecycle, назначение и переназначение лидов, exchange, duplicate-review, интерфейсы, production security/operations и сквозной клиентский процесс.

Следующий безопасный технический приоритет — закрыть D-03/D-04/D-05 и legacy assignee invariant, затем реализовать назначение лида и атомарный handoff. D-01 уже решён; он не должен повторно блокировать архитектурную работу. До этого source/schema changes, активирование routes и production use не выполнять.

# KEY OS — проект модели обязательства по агентскому вознаграждению и распределения выплат

**Версия:** 0.1  
**Дата:** 2026-12-13  
**Статус:** DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR SCHEMA OR RUNTIME  
**Связанные документы:** `AGENT_COMPENSATION_POLICY.md`; `KEY_OS_COMMISSION_RECOGNITION_AND_AGENT_ACCRUAL_POLICY_DRAFT_2026-12-13.md`; `KEY_OS_MONTH_END_AGENT_COMPENSATION_CLOSE_DRAFT_2026-12-13.md`; `CFO_COCKPIT_DATA_CONTRACT.md`

## 1. Цель и главный архитектурный вывод

Этот документ определяет, как связать утверждённый снимок месячного расчёта агента, обязательство агентства и фактические банковские выплаты, не создавая второй реестр кредиторской задолженности.

**Рекомендация:** не создавать отдельную таблицу-реестр агентских начислений, параллельную `key_finance_expenses`. Сначала требуется отдельное решение владельца о расширении существующего canonical obligation/expense register либо о его общей модели обязательств. До этого агентское начисление может существовать только как часть draft/approved calculation snapshot и не должно объявляться полноценной записью payable в CFO.

Это проект архитектуры, а не разрешение на миграцию или production accrual.

## 2. Что подтверждено чтением текущего source

В активной ветке найдено следующее:

1. `key_finance_expenses` — существующий реестр planned/accrued/cancelled обязательств, классифицируемых как `fixed/variable` и `direct_deal_cost/company_overhead`. Платёжное состояние выводится из связанных фактических движений. В текущем контракте это expense register, а не универсальный payable register.
2. `key_finance_movements` хранит неизменяемые денежные движения; для `agent_payout` предусмотрены `agent_id` и `compensation_month`.
3. Текущая payout-модель требует deal reference для `agent_payout`; это не позволяет чисто выразить одну выплату за месяц без искусственного выбора одной сделки, а также не моделирует одно движение, покрывающее несколько начислений.
4. `key_finance_agent_commission_allocations` — распределение агента/ставки по сделке. Это не месячное начисление и не payable.
5. Read model умеет собирать агентские, сделочные и денежные факты, но отдельного canonical agent-compensation obligation с собственным статусом утверждения/погашения в проверенных source paths не найдено.
6. Текущий movement schema не содержит полноценной allocation-связи payout movement → one or more compensation obligations.

Эти выводы относятся к чтению исходников активной ветки и не являются runtime/DB verification.

## 3. Не смешивать четыре уровня

- **Calculation snapshot** — воспроизводимый расчёт по receipt-month, cutoff, policy version и algorithm version. Он содержит входы, доказательства, ставки, формулы, причины review и результат.
- **Approval** — управленческое решение уполномоченного лица по конкретной версии snapshot. Само по себе не означает, что банковская выплата произведена.
- **Obligation/accrual** — признанное обязательство агентства перед конкретным агентом за конкретный compensation month. Должно быть отражено в едином canonical register обязательств.
- **Payout movement** — фактический outflow из банковской выписки, импортированный и reconciled. Это денежное движение, а не команда системы.

Статусы `approved`, `accrued`, `partially_paid` и `paid` не должны быть одним полем, которое пользователь может выставить вручную. Approval фиксирует решение; accrual создаёт/подтверждает obligation; settlement вычисляется из payout allocations к reconciled movements.

## 4. Предлагаемая модель данных — только после отдельного owner approval

### 4.1. Month-close snapshot

Использовать отдельную append-only сущность снимка закрытия, не банковское движение и не payable register. Минимальный состав:
- `snapshot_id`, `agent_id`, `compensation_month`, `currency`;
- `snapshot_version`, `cutoff_at`, `algorithm_version`, `policy_version`;
- список входных reconciled receipt movement IDs и deal IDs;
- уникальный paid-deal count, список own-client deals, применённая стандартная ступень;
- расчётная база, переменная сумма, guarantee eligibility/month/floor и итог;
- evidence references, blocking checks, review reasons;
- created_by/created_at, approved_by/approved_at, approval note;
- hash/canonical digest входного набора и результата для обнаружения расхождений.

Snapshot immutable. Повторный запуск создаёт новую версию. Approved snapshot нельзя автоматически заменить поздними данными или новым запуском. Процедура пересмотра approved версии требует отдельного owner-approved governance и не должна переписывать исходный snapshot или банковские движения.

### 4.2. Canonical obligation register

Не добавлять `agent_compensation_accruals` как второй независимый payable ledger.

Вариант для отдельного решения владельца: расширить существующий canonical obligation register типом обязательства `agent_compensation` и ссылками на `agent_id`, `compensation_month`, `approved_snapshot_id`, `due_date`, `currency`, `amount`, `status`, evidence/audit metadata. Текущая таблица `key_finance_expenses` не поддерживает это напрямую: её классификация и проверки завязаны на deal direct cost или company overhead. Поэтому простое добавление строки через текущий expense API некорректно.

До утверждения схемного решения:
- не помещать агентское начисление в `key_finance_expenses` с фиктивным deal_id или cost_class;
- не считать snapshot самостоятельным payable;
- не показывать начисление как уже созданное обязательство;
- не создавать параллельный реестр.

Если владелец выберет расширение `key_finance_expenses`, потребуется аккуратная версия схемы с типом обязательства, agent identity и snapshot reference, отдельными ограничениями и сохранением старых expense semantics. Если будет выбрана общая таблица obligations, это должно быть контролируемое расширение/миграция canonical register, а не второй ledger.

### 4.3. Payout allocation bridge

После определения canonical obligation потребуется append-only allocation bridge между reconciled payout movement и obligation:
- `movement_id`;
- `obligation_id`;
- `allocated_amount`, `currency`;
- `created_by`, `created_at`, `idempotency_key`, `evidence_ref`.

Правила:
- только reconciled `agent_payout` outflow может погашать agent-compensation obligation;
- agent_id и currency должны совпадать;
- `compensation_month` obligation должен совпадать с целевым обязательством;
- сумма allocations не превышает ни сумму payout movement, ни непогашенный остаток obligation;
- один payout может быть распределён между несколькими obligations только через явные allocation rows;
- одно obligation может погашаться несколькими payout movements;
- повторный импорт/повторная команда идемпотентны;
- allocations append-only; ошибочная связь не исправляется редактированием или удалением. Процедура исправления — отдельный owner-approved процесс, до него конфликт остаётся review_required.

Нельзя автоматически сопоставлять по совпадению суммы, имени, даты или текста назначения. Нельзя считать unreconciled movement выплатой.

### 4.4. Движение без deal_id

Текущая модель требует deal_id для agent_payout, хотя фактическая выплата часто относится к месячному обязательству агента, а не к одной сделке. Предлагается пересмотреть инвариант: agent_payout должен требовать agent_id + compensation_month + payee/evidence, а deal_id может быть nullable/legacy context. Суммы по сделкам связываются через snapshot detail или allocation bridge, а не через фиктивный единственный deal_id.

Это изменение требует миграционного анализа старых строк, SQL constraints, repository validation, read models, Local Admin формы и тестовых fixtures. Не менять текущую схему до отдельного решения и миграционной стратегии.

## 5. Вычисляемое состояние расчёта и погашения

Для одного obligation и одной валюты:
- `approved_amount` — сумма утверждённого начисления;
- `allocated_paid_amount` — сумма allocations к reconciled payout movements, фактическая дата которых не позже as-of cutoff;
- `outstanding_amount = approved_amount - allocated_paid_amount`, только если все проверки прошли.

Состояния:
- `not_created` — snapshot не утверждён или obligation ещё не создан;
- `awaiting_accrual` — snapshot approved, но canonical obligation ещё не отражён;
- `unpaid` — obligation существует, reconciled payout allocation отсутствует;
- `partially_paid` — есть валидные allocations, но остаток положительный;
- `paid` — allocations полностью покрывают obligation;
- `review_required` — mismatch валюты/агента/месяца, превышение суммы, неоднозначная связь или неполные данные.

Переплата не превращается автоматически в долг агента и не уменьшает другое начисление. Она остаётся отдельной review exception. Будущие по дате выплаты не включаются в as-of balance до наступления даты и reconciliation.

## 6. ДДС, P&L и маркетинговая аналитика

- Начисление относится к management accrual на основании approved policy и snapshot, а не к ДДС.
- ДДС включает payout только по фактическому reconciled банковскому движению и фактической дате.
- P&L учитывает agent compensation accrual один раз по утверждённой recognition policy; payout не вычитается второй раз.
- Campaign/deal allocation должна опираться на окончательный snapshot detail и отдельную утверждённую политику распределения guarantee floor.
- Пока guarantee floor нельзя обоснованно распределить по сделкам/кампаниям, он остаётся на уровне agent-month/company; campaign contribution, требующая точной доли, — `not_calculated`.
- Никакие суммы не агрегируются между валютами без утверждённой FX policy.

## 7. Инварианты неизменяемости и границы банковской системы

- KEY OS не инициирует, не утверждает и не исполняет банковские переводы.
- Банковская выписка и reconciliation подтверждают payout movement.
- Проведённое движение не редактируется, не удаляется, не сторнируется, не отменяется и не возвращается.
- Последующее реальное движение денег — отдельный immutable movement на фактическую дату.
- Reconciliation — только одностороннее подтверждение исходного движения с доказательством и аудиторской атрибуцией.
- Snapshot, approval, obligation и payout movement — разные записи с разными жизненными циклами.
- Никакого автоматического долга агента, clawback или автоматического удержания.

## 8. Решения владельца до проектирования миграции

1. Утвердить ли расширение текущего `key_finance_expenses` как canonical obligations register для agent compensation, либо сначала спроектировать контролируемую общую модель обязательств.
2. Подтвердить ли, что payout movement может не иметь deal_id, но обязан иметь agent_id и compensation_month.
3. Утвердить, допускается ли один банковский payout на несколько месячных obligations и несколько payouts на одно obligation (предлагается поддержать оба через явный allocation bridge).
4. Назначить роли separation-of-duties для snapshot preparation, approval и payout reconciliation.
5. Утвердить порядок работы с поздними данными после approved snapshot; без решения система должна блокировать пересмотр, а не переписывать расчёт.
6. Утвердить, где отражается guarantee floor в управленческой марже, если его нельзя доказуемо распределить на сделки.

## 9. Статус и запрещённые действия

Этот документ не меняет утверждённую коммерческую политику агентов и не создаёт новое право на выплату. Он не разрешает:
- новую таблицу второго payable ledger;
- миграцию или изменение SQL constraints;
- запись agent compensation в текущий expense register до расширения его модели;
- создание реальных начислений или закрытие месяца;
- изменение или распределение уже проведённых банковских движений;
- payment initiation/integration;
- пересмотр утверждённых snapshots без governance.

Допустимы только дальнейшая документация и статические source-level изменения после отдельного согласования. Миграции, тесты, Actions, PostgreSQL, runtime, browser и deployment не запускались.

## 10. Уточнение по фактическому контракту текущего source и рекомендуемое направление

Повторное чтение migration 012 и текущего `finance-repository.mjs` уточняет один важный момент: SQL constraint `key_finance_movement_agent_payout_check` требует `agent_id` и месячный `compensation_month`, но сам по себе не требует `deal_id`. Обязательность `deal_id` сейчас вводится application-level validation в `recordMovement` для `agent_payout`, а repository затем использует deal-specific commission allocation для проверки. Следовательно, проблема находится в repository/domain contract и payout validation path, а не только в SQL constraint. Перед будущим изменением нужно отдельно проверить все HTTP schemas, Local Admin формы, audit payloads и legacy movement fixtures.

### 10.1 Рекомендуемое целевое решение

Рекомендую не создавать отдельный параллельный agent payable ledger и не расширять `key_finance_expenses` одной дополнительной строкой без пересмотра модели. Целевое направление — **один canonical obligations register** с типизированными обязательствами и явными предметными ссылками:
- `expense` — расходы агентства с текущими direct-deal/company-overhead правилами;
- `agent_compensation` — утверждённое месячное обязательство перед агентом;
- будущие типы — только после отдельного owner approval.

Это не означает немедленно создавать новую таблицу. На этапе миграционного проектирования следует сравнить два безопасных варианта:
1. эволюция `key_finance_expenses` в общий obligation register с явным `obligation_kind`, nullable deal link и отдельными типизированными constraints; существующие expense semantics сохраняются;
2. контролируемая замена внутренней модели canonical obligations с миграцией существующих expenses и совместимым read interface, чтобы приложения не получили два независимых реестра.

В обоих вариантах должен существовать ровно один source of truth для обязательств. Не допускается временное двойное ведение одних и тех же expense/payable записей без формального периода cutover, reconciliation и запрета двойного учёта. Предпочтителен вариант с наименьшим объёмом разрушительных изменений и доказуемой обратной совместимостью; решение выбирается после полного schema/API impact map, а не по удобству одной формы.

### 10.2 Рекомендуемые сущности и связи

- `agent_month_close_snapshot`: неизменяемая версия расчёта (не обязательство и не cash movement).
- `canonical_obligation`: одна запись утверждённого обязательства, с типом, контрагентом/payee, валютой, суммой, датой возникновения/сроком, source snapshot reference, статусом и audit metadata.
- `obligation_settlement_allocation`: append-only явная связь между обязательством и reconciled bank movement с суммой и валютой.
- `key_finance_movements`: остаётся неизменяемым фактом банковского движения; allocation не изменяет movement.

Это логические роли, не утверждённые имена SQL-таблиц. Allocation должен быть уникальным/idempotent по источнику команды, сериализовать лимиты и запрещать суммарное распределение выше доступной суммы движения или остатка обязательства. Переплата/конфликт не создаёт отрицательное обязательство и не становится долгом агента автоматически.

### 10.3 Обязательные read-model поля

Для каждой записи обязательства CFO должен отдельно показывать:
- тип обязательства, получателя, compensation month (для agent compensation), валюту;
- исходный approved snapshot / expense evidence reference;
- первоначальную утверждённую сумму и дату возникновения;
- срок выплаты и overdue days, если due date определён;
- фактически распределённую сумму по reconciled payout movements as-of cutoff;
- непогашенный остаток только при полной валидности allocation chain;
- статусы: `not_created`, `awaiting_accrual`, `unpaid`, `partially_paid`, `paid`, `review_required`;
- раздельные review reasons и audit trail.

Нельзя сводить accrual status и settlement status в один редактируемый флаг. Нельзя считать due date доказательством платежа. Неизвестный срок — null, не искусственно назначенная дата.

### 10.4 Последовательность будущей реализации

1. Утвердить owner decisions из раздела 8.
2. Выполнить schema/API impact map: migration 012 + последующие finance migrations, repository, route validators, BFF allowlists, Local Admin forms, CFO read model, snapshot parser, reports, audit, historical data.
3. Подготовить миграционный план с baseline counts, duplicate/orphan detection, rollback/forward-recovery strategy и проверкой неизменности всех исторических movement IDs/amount/date/direction/account.
4. Реализовать obligation model и allocation bridge в source, но не применять migration до отдельного разрешения.
5. Добавить тесты как файлы; запускать только после отдельного разрешения пользователя.
6. Отдельно получить разрешение на миграцию/runtime acceptance; до этого всё остаётся candidate source.

## 11. Bank statement import and reconciliation dependency

The bank statement import/reconciliation design is documented in `KEY_OS_BANK_STATEMENT_IMPORT_AND_RECONCILIATION_DESIGN_DRAFT_2026-12-13.md`. It must precede production use of imported bank data and settlement allocations. The current movement repository can record and one-way reconcile individual movements, but does not yet provide batch/line staging, stable bank transaction identity, duplicate-export protection, completeness attestation or statement-line provenance. Do not treat file parsing as reconciliation. Raw statements require protected storage; no real banking data belongs in Git or CI. Implementation remains blocked pending owner approval of bank formats, access roles, evidence storage, matching policy, batch close and provenance model.

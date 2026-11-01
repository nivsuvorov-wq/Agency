# CFO Cockpit — канонический контракт финансовых реестров

**Версия:** 0.1  
**Статус:** технический контракт для тестов и будущего импорта; не утверждённая бухгалтерская методика и не разрешение загружать реальные персональные/банковские данные.  
**Связанные материалы:** `CFO_COCKPIT_REBUILD_SPEC.md`, `MINIMUM_DEAL_AND_CASH_REGISTER_SPEC.md`.

## 1. Принципы

1. Один источник истины на каждый факт: сделка, денежное движение, расход/обязательство.
2. Стабильные неизменяемые ID; связи только по ID, не по ФИО, названию проекта или совпадению суммы.
3. Даты договора, возникновения обязательства, денежного движения и срока оплаты хранятся раздельно.
4. Неизвестное/неподтверждённое не превращается в ноль, подтверждение или догадку.
5. Все денежные суммы положительные; направление определяется типом события.
6. Валюты не суммируются без отдельно утверждённой FX-методики.
7. Реальные персональные и банковские данные не коммитить в Git. Использовать псевдонимизированные ссылки и защищённое хранилище документов.

## 2. Реестр сделок — одна запись на сделку/основание комиссии

| Поле | Тип | Правило |
|---|---|---|
| `deal_id` | string | Обязательный неизменяемый ID |
| `agent_id` | string/null | Внутренний ID агента; не ФИО |
| `deal_type` | enum | `standard` / `own_client`; обязателен |
| `currency` | string | Обязательная валюта |
| `expected_commission` | number/null | Сумма по подтверждённым условиям, не денежное поступление |
| `expected_commission_confirmed` | boolean | Только true при проверенном основании; по умолчанию false |
| `evidence_refs` | string[] | Ссылки/ID документов; для подтверждения комиссии массив не пуст |
| `booking_date`, `ddu_date`, `act_date` | date/null | Разные события, не заменяют дату поступления |
| `project_id`, `partner_id`, `partner_terms_version_id` | string/null | Связь с проектом и версией условий |
| `lead_source_id`, `client_ref`, `status` | string/null | Только при наличии источника; client_ref псевдонимизирован |

Подтверждённая комиссия допускается в дебиторку и агентский расчёт только при `expected_commission_confirmed=true` и наличии `evidence_refs`. Сам флаг не создаёт документ и не подтверждает деньги.

## 3. Реестр движения денег — одна строка на фактическую операцию

| Поле | Тип | Правило |
|---|---|---|
| `movement_id` | string | Обязательный уникальный ID операции |
| `date` | YYYY-MM-DD | Дата операции/зачисления по согласованному правилу |
| `type` | enum | См. ниже |
| `amount` | positive number | Сумма положительная; не использовать отрицательные суммы |
| `currency` | string | Обязательная валюта |
| `deal_id` | string/null | Для комиссии/возврата при установимой связи |
| `expense_id` | string/null | Для оплаты расхода |
| `agent_id` | string/null | Для выплаты агенту |
| `compensation_month` | YYYY-MM/null | Для выплаты агенту; обязателен для расчёта остатка выплаты |
| `counterparty`, `purpose`, `account_ref` | string/null | Контрагент, назначение, псевдоним счёта |
| `evidence_ref` | string/null | ID банковской строки/кассового документа в защищённом хранилище |
| `reconciliation_status` | enum | `reconciled` / `unreconciled`; пропуск трактуется как unreconciled |
| `reconciled_by` | string/null | Внутренний ID проверившего |

Типы:
- `commission_receipt`, `commission_refund`;
- `agent_payout`, `expense_payment`, `tax_payment`, `owner_distribution`;
- `internal_transfer`, `other_inflow`, `other_outflow`.

Неизвестный тип или неизвестный статус сверки отклоняется. Неразнесённая операция остаётся в исключениях; нельзя назначать ей сделку/расход/агента по похожей сумме.

## 4. Реестр расходов — одна запись на обязательство/расход

| Поле | Тип | Правило |
|---|---|---|
| `expense_id` | string | Обязательный уникальный ID |
| `status` | enum | `planned` / `accrued` / `paid` / `cancelled` |
| `amount`, `currency` | positive number, string | Обязательны |
| `category` | string | Обязательная статья расхода |
| `incurred_date` | date/null | Обязательна для accrued/paid |
| `planned_date` | date/null | Обязательна для planned |
| `due_date` | date/null | Срок оплаты, если применим |
| `cost_type` | enum | `fixed` / `variable` |
| `cost_class` | enum | `direct_deal_cost` / `company_overhead` |
| `deal_id` | string/null | Обязателен для direct_deal_cost |
| `counterparty`, `description`, `approved_by` | string/null | Дополнительный контекст |
| `evidence_ref` | string/null | Документ-основание; без него accrued/paid не входит в подтверждённый долг |

Фактическая оплата связывается через `movement.expense_id` на одну или несколько операций `expense_payment`. Не хранить единственный movement_id как единственное поле связи: допускаются частичные оплаты. Статус `paid` без достаточной сверенной суммы — исключение, не подтверждённая оплата.

## 5. Техническое отображение в ядро

Модуль `src/finance/cfoCockpitAdapters.mjs` выполняет явное отображение snake_case → camelCase:
- `mapDealRecord`;
- `mapMovementRecord`;
- `mapExpenseRecord`;
- `mapFinanceRegisters`.

Неизвестные поля игнорируются; неизвестные enum-значения отклоняются. Отсутствующий статус сверки консервативно становится `unreconciled`. `expected_commission_confirmed` подтверждается только явным boolean true. Адаптер не выводит ставку комиссии, не ищет документ, не угадывает связи и не конвертирует валюты.

| Каноническое поле | Поле ядра |
|---|---|
| `deal_id` | `dealId` |
| `agent_id` | `agentId` |
| `expected_commission` | `expectedCommission` |
| `expected_commission_confirmed` | `expectedCommissionConfirmed` |
| `evidence_refs` | `evidenceRefs` |
| `movement_id` | `movementId` |
| `reconciliation_status` | `reconciliationStatus` |
| `expense_id` | `expenseId` |
| `incurred_date` | `incurredDate` |
| `planned_date` | `plannedDate` |
| `due_date` | `dueDate` |
| `cost_type` | `costType` |
| `cost_class` | `costClass` |

## 6. Ограничения и допуск к реальному импорту

- Контракт и адаптер не обеспечивают хранение файлов, разграничение доступа, аудит изменений, резервное копирование или банковскую синхронизацию.
- Перед реальным импортом нужен отдельный защищённый источник документов и реестров, владелец сверки, правила исправления/сторно и журнал изменений.
- Требуется ручная сверка тестового периода с первичными документами и выпиской.
- Не включать P&L/налог и не считать этот контракт бухгалтерской методикой.
- Нельзя помещать реальные клиентские, банковские, паспортные или иные персональные данные в репозиторий, тесты или CI.

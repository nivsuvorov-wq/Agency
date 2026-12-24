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
| `expected_commission` | decimal string/null | Сумма по подтверждённым условиям, не денежное поступление |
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
| `amount` | positive decimal string | Сумма положительная; не использовать отрицательные суммы |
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
| `status` | enum | `planned` / `accrued` / `cancelled`; settlement is derived from actual linked movement rows |
| `amount`, `currency` | positive decimal string, string | Обязательны |
| `category` | string | Обязательная статья расхода |
| `incurred_date` | date/null | Обязательна для accrued/paid |
| `planned_date` | date/null | Обязательна для planned |
| `due_date` | date/null | Срок оплаты, если применим |
| `cost_type` | enum | `fixed` / `variable` |
| `cost_class` | enum | `direct_deal_cost` / `company_overhead` |
| `deal_id` | string/null | Обязателен для direct_deal_cost |
| `counterparty`, `description`, `approved_by` | string/null | Дополнительный контекст |
| `evidence_ref` | string/null | Документ-основание; без него accrued/paid не входит в подтверждённый долг |

Фактическая оплата связывается через `movement.expense_id` на одну или несколько операций `expense_payment`. Не хранить единственный movement_id как единственное поле связи: допускаются частичные оплаты. Состояние оплаты рассчитывается по сумме связанных фактических движений и их сверке; его нельзя вручную записывать в статус обязательства. Частичная/неполная/несверенная оплата остаётся исключением.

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



**Важно о текущем состоянии адаптера:** этот раздел описывает целевой persistence/API contract. Текущий `src/finance/cfoCockpitAdapters.mjs` пока принимает денежные поля как JavaScript `number`; строковые значения из PostgreSQL нельзя передавать ему напрямую. Миграция адаптера и ядра ещё не выполнена. До её завершения finance read-model остаётся отдельным candidate-контуром, не подключённым к CFO UI.

## 6. Ограничения и допуск к реальному импорту

- Контракт и адаптер не обеспечивают хранение файлов, разграничение доступа, аудит изменений, резервное копирование или банковскую синхронизацию.
- Перед реальным импортом нужен отдельный защищённый источник документов и реестров, владелец сверки, правила исправления/сторно и журнал изменений.
- Требуется ручная сверка тестового периода с первичными документами и выпиской.
- Не включать P&L/налог и не считать этот контракт бухгалтерской методикой.
- Нельзя помещать реальные клиентские, банковские, паспортные или иные персональные данные в репозиторий, тесты или CI.

### Проверки целостности перед расчётом

Перед передачей реестров в view-model адаптер проверяет уникальность `deal_id`, `movement_id`, `expense_id` в пределах каждого полного набора. Повтор ID отклоняет весь набор: расчёт не должен молча выбирать одну из конфликтующих записей.

Если связь указана, она должна разрешаться:
- `movement.deal_id` должен существовать в наборе сделок;
- `movement.expense_id` должен существовать в наборе расходов;
- `expense.deal_id` должен существовать в наборе сделок.

Отсутствующая связь для commission receipt/refund допустима и остаётся неразнесённой операцией. Это не то же самое, что ссылка на несуществующую запись: последняя блокирует загрузку. Подтверждённая ожидаемая комиссия требует одновременно положительную сумму и `evidence_refs`; одного boolean-флага недостаточно.



## 7. Версионированный файл обмена для тестовой загрузки

Для обезличенной ручной проверки введён формат `cfo-register-snapshot/v1`:
- JSON Schema: `docs/finance/schemas/cfo-register-snapshot-v1.schema.json`;
- пустой пример: `docs/finance/templates/cfo-register-snapshot-v1.empty.json` (даты в нём демонстрационные, их нужно заменить);
- парсер: `src/finance/cfoCockpitSnapshot.mjs`;
- тесты: `tests/finance/cfoCockpitSnapshot.test.mjs`.

Конверт содержит версию схемы, UTC-время формирования, период `from/to`, дату среза `as_of`, валюту, начальный остаток и три массива реестров. Начальный остаток — сумма непосредственно перед началом периода; если она неизвестна, передаётся `null`, а конечный остаток не рассчитывается.

Парсер ограничивает размер файла 2 MiB, проверяет версию, даты, валюту, структуру и затем передаёт записи через канонический адаптер. Он только валидирует данные в памяти: не сохраняет, не отправляет и не синхронизирует их. Это технический формат для обезличенного тестового обмена, не production-канал и не разрешение импортировать персональные или банковские данные.


Дополнительное ограничение: snapshot v1 не содержит заверения об полноте выгрузки и не удостоверяет, что банковская выписка/реестр сверены до конца периода. Поэтому UI явно помечает расчёт как выборку переданных строк. Для production-версии потребуется отдельный контроль полноты источника и аттестация сверки с автором/датой.


## 8. Точная денежная граница repository

Команды finance repository принимают суммы только как десятичные строки, соответствующие `NUMERIC(24,6)`. JavaScript `Number` отклоняется: преобразование уже могло потерять точность до вызова repository. Пример допустимого значения: `"125000.250000"`; недопустимо: `125000.25` как Number, экспоненциальная запись, отрицательная сумма или более шести дробных знаков.

Read-model сохраняет PostgreSQL NUMERIC как строки. До согласованной миграции kernel/adapters не преобразовывать эти строки в Number и не подключать finance read-model к старому числовому ядру. Для арифметики требуется точное decimal/minor-unit представление и явный валютный контракт; валюты не суммируются между собой.


## 9. Current-main adapter precision and wiring status — 2026-12-24

The decimal-string boundary in §8 is not yet satisfied by the current CFO view-model path: `cfoCockpitAdapters.mjs` converts amounts to JavaScript `Number`, and `cfoCockpitKernel.mjs` uses `Math.round`, floating-point tolerances and Number arithmetic. The isolated `rubMoney.mjs` primitive is not imported by the kernel/adapters. Keep PostgreSQL NUMERIC values as strings until the exact-money integration is completed; do not connect the current Number-based view-model to finance read-model/API data.

Finance repository/read-model modules are source-present but are not imported by Event Core `server.mjs`, exposed through HTTP, or proxied by Local Admin. Current Local Admin `app.js` has no Finance view; the separate CFO Cockpit UI is a localStorage prototype, not an operational UI. No tests or runtime acceptance were performed.

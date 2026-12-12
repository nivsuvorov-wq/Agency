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
| `deal_id` | string/null | Для поступления комиссии при установимой связи |
| `expense_id` | string/null | Для оплаты расхода |
| `agent_id` | string/null | Для выплаты агенту |
| `compensation_month` | YYYY-MM/null | Для выплаты агенту; обязателен для расчёта остатка выплаты |
| `counterparty`, `purpose`, `account_ref` | string/null | Контрагент, назначение, псевдоним счёта |
| `evidence_ref` | string/null | ID банковской строки/кассового документа в защищённом хранилище |
| `reconciliation_status` | enum | `reconciled` / `unreconciled`; пропуск трактуется как unreconciled |
| `reconciled_by` | string/null | Внутренний ID проверившего |

Типы:
- `commission_receipt`;
- `agent_payout`, `expense_payment`, `tax_payment`, `owner_distribution`;
- `internal_transfer`, `other_inflow`, `other_outflow`.

`commission_refund` is a retired legacy type and must not be used for new records. A later real outflow is recorded as an independent `other_outflow` with its actual date and evidence; it never reduces a prior commission receipt or agent payout. Legacy rows remain visible for historical review.

Неизвестный тип или неизвестный статус сверки отклоняется. Неразнесённая операция остаётся в исключениях; нельзя назначать ей сделку/расход/агента по похожей сумме.

## 3.1. Счета и начальные остатки (Event Core migration 061)

- `account_ref` — стабильный псевдоним счёта; реквизиты банка/карты в этот реестр не помещаются.
- Счёт имеет одну валюту. Начальный остаток — неотрицательная сумма на дату с обязательной ссылкой на подтверждающий документ.
- Начальная база неизменяема после создания и аудируется; исправление требует отдельного компенсирующего процесса, а не UPDATE.
- Само наличие начального остатка не означает текущий/доступный остаток и не является банковской сверкой.

Внутренний перевод — не доход и не расход. Он обязан состоять из двух строк одного `transfer_group_id`: один outflow и один inflow, равные по сумме/валюте/дате/инициатору/назначению, с разными счетами и взаимными `counterparty_ref`. Репозиторий создаёт обе строки одной транзакцией; PostgreSQL отклоняет неполную или несогласованную пару отложенным ограничением. Обе стороны должны быть сверены прежде, чем перевод может участвовать в расчёте подтверждённого остатка.

Доступный остаток пока не определяется этим контрактом. Для него потребуется read-model по каждому счёту и валюте, начальный остаток плюс только подтверждённые движения, а внутренние переводы должны учитываться парой без изменения общего остатка. Несверенные операции, резервы обязательств и начисления агентам должны оставаться отдельными показателями, а не смешиваться с фактическим cash balance.

## 4. Реестр расходов — одна запись на обязательство/расход

| Поле | Тип | Правило |
|---|---|---|
| `expense_id` | string | Обязательный уникальный ID |
| `status` | enum | `planned` / `accrued` / `cancelled`; settlement is derived from actual linked movement rows |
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

## 6. Ограничения и допуск к реальному импорту

- Контракт и адаптер не обеспечивают хранение файлов, разграничение доступа, аудит изменений, резервное копирование или банковскую синхронизацию.
- Перед реальным импортом нужен отдельный защищённый источник документов и реестров, владелец сверки, правила неизменяемости зарегистрированных денежных фактов и журнал изменений.
- Требуется ручная сверка тестового периода с первичными документами и выпиской.
- Не включать P&L/налог и не считать этот контракт бухгалтерской методикой.
- Нельзя помещать реальные клиентские, банковские, паспортные или иные персональные данные в репозиторий, тесты или CI.

### Проверки целостности перед расчётом

Перед передачей реестров в view-model адаптер проверяет уникальность `deal_id`, `movement_id`, `expense_id` в пределах каждого полного набора. Повтор ID отклоняет весь набор: расчёт не должен молча выбирать одну из конфликтующих записей.

Если связь указана, она должна разрешаться:
- `movement.deal_id` должен существовать в наборе сделок;
- `movement.expense_id` должен существовать в наборе расходов;
- `expense.deal_id` должен существовать в наборе сделок.

Отсутствующая связь для commission receipt допустима и остаётся неразнесённой операцией. Исторические строки retired legacy type не допускаются в новый snapshot v1. Это не то же самое, что ссылка на несуществующую запись: последняя блокирует загрузку. Подтверждённая ожидаемая комиссия требует одновременно положительную сумму и `evidence_refs`; одного boolean-флага недостаточно.



## 7. Версионированный файл обмена для тестовой загрузки

Для обезличенной ручной проверки введён формат `cfo-register-snapshot/v1`:
- JSON Schema: `docs/finance/schemas/cfo-register-snapshot-v1.schema.json`;
- пустой пример: `docs/finance/templates/cfo-register-snapshot-v1.empty.json` (даты в нём демонстрационные, их нужно заменить);
- парсер: `src/finance/cfoCockpitSnapshot.mjs`;
- тесты: `tests/finance/cfoCockpitSnapshot.test.mjs`.

Конверт содержит версию схемы, UTC-время формирования, период `from/to`, дату среза `as_of`, валюту, начальный остаток и три массива реестров. Начальный остаток — сумма непосредственно перед началом периода; если она неизвестна, передаётся `null`, а конечный остаток не рассчитывается.

Парсер ограничивает размер файла 2 MiB, проверяет версию, даты, валюту, структуру и затем передаёт записи через канонический адаптер. Он только валидирует данные в памяти: не сохраняет, не отправляет и не синхронизирует их. Это технический формат для обезличенного тестового обмена, не production-канал и не разрешение импортировать персональные или банковские данные.


Дополнительное ограничение: snapshot v1 не содержит заверения об полноте выгрузки и не удостоверяет, что банковская выписка/реестр сверены до конца периода. Поэтому UI явно помечает расчёт как выборку переданных строк. Для production-версии потребуется отдельный контроль полноты источника и аттестация сверки с автором/датой.


## Реестр агентов CFO (snapshot v1, optional)
- Snapshot v1 может содержать дополнительный массив `registers.agents`; поле необязательно для обратной совместимости со старыми snapshot.
- Минимальная запись: `agent_id` (идентификатор канонического пользователя с ролью agent). Допустимые отображаемые поля: `display_name` или `name`; `currency` (по умолчанию RUB в адаптере).
- `guarantee_eligible` принимается только как явный boolean, но не выводится из даты регистрации автоматически. Его бизнес-значение не меняет расчёт до отдельного утверждения и реализации гарантийной политики.
- Пустой массив или отсутствие реестра означает, что накопительный баланс недоступен; нельзя подставлять тестовых агентов или синтетические суммы.
- Реестр должен быть получен из доверенного backend/export и передан в `financeRegisters`. Snapshot parser остаётся валидатором в памяти, не является загрузчиком, хранилищем или API.


## Canonical agent directory read path
- Finance agent identities are sourced from `key_users.id`, not a second CFO-side directory.
- The finance read model includes current `role='agent'` users and historical payees referenced by agent commission allocations or `agent_payout` movements. This preserves old compensation history when a user's current role changes or account becomes inactive.
- The new read-only endpoint `GET /api/crm/finance/agents` is manager-only under the existing `finance.read` permission and supports bounded pagination. It returns stable `agent_id`, display name, active flag and current role; it does not create or mutate users.
- The endpoint does not assert guarantee eligibility and does not infer a compensation currency. The CFO adapter's existing currency fallback remains a display/calculation default, not a persisted employee attribute; multi-currency or missing-allocation cases must remain subject to CFO review.
- This route is part of the isolated Event Core candidate and remains unavailable until the approved authenticated runtime is enabled and accepted. It is not a production connection or permission to expose the endpoint through an unauthenticated server.


## CFO unified read snapshot (WP-0.4bf)
- Endpoint: `GET /api/crm/finance/cfo-snapshot?from=YYYY-MM-DD&to=YYYY-MM-DD&asOf=YYYY-MM-DD&currency=RUB`.
- Manager-only under `finance.read`, routed through the authenticated Local Admin BFF allowlist.
- All source collections are read in one `REPEATABLE READ READ ONLY` transaction; full cumulative history is returned to avoid truncating lifetime agent balances. Requested dates scope the CFO view, not the underlying cumulative source collections.
- Opening balance is null; no opening cash balance is fabricated. Collections exceeding 20,000 rows fail closed with HTTP 413.
- Deals without a commission basis have null type/currency and no expected commission. References to such deals are retained without creating fictitious commission basis.
- This is a read-only path and does not mutate financial movements.

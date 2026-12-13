# KEY OS — проект единого реестра обязательств

**Версия:** 0.1  
**Дата:** 2026-12-13  
**Статус:** DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR SCHEMA OR RUNTIME

## 1. Решение

Рекомендуемый путь — развивать существующий `key_finance_expenses` как единственный operational obligation register, сохранив таблицу и её историческую семантику, но расширив классификацию обязательств и добавив строго типизированные атрибуты для новых видов обязательств.

Не создавать параллельные таблицы `key_finance_payables`, `key_finance_agent_accruals`, `key_finance_supplier_bills` или отдельный tax payable ledger с повторяющимися суммой, валютой, датой и settlement status.

При этом реестр обязательств не заменяет:
- `key_finance_movements` — фактические банковские/кассовые движения;
- month-close snapshots — воспроизводимые расчёты агента;
- commission bases — ожидаемую/подтверждённую договорную комиссию;
- budget/forecast — плановые суммы;
- accounting/management recognition policy — основание признания расхода в P&L.

Это проектное предложение. Оно не разрешает изменение схемы или перенос исторических данных.

## 2. Основание в текущей схеме

Статически прочитана миграция `012_finance_core.sql` и связанные finance repository/adapters/contracts.

Текущая `key_finance_expenses` уже содержит:
- одну запись на сумму обязательства;
- `planned/accrued/cancelled` lifecycle;
- валюту, категорию, даты incurred/planned/due;
- fixed/variable и direct-deal/company-overhead классификацию;
- `deal_id`, `counterparty_ref`, описание, approval/evidence;
- audit/version/idempotency metadata.

Платёжное состояние выводится по фактическим movement rows. Это хорошая основа единого реестра, но текущая модель ограничена двумя cost classes, direct costs требуют deal ID, а отдельного типа agent compensation/tax/vendor payable нет.

`key_finance_movements.expense_id` сейчас связывает движение с одной записью обязательства. Несколько платежей к одному обязательству возможны, но одно банковское движение, покрывающее несколько обязательств, требует явного allocation bridge. Не следует искусственно дублировать банковское движение на несколько строк.

## 3. Семантическая модель

Единая запись обязательства описывает, кому/чему, на каком основании, сколько и когда агентство должно или планирует выплатить. Она не доказывает, что деньги уже ушли.

Предлагаемые обязательные измерения:

1. **obligation_type** — экономическая природа обязательства:
   - `operating_expense` — аренда, связь, ПО, маркетинг, административные расходы;
   - `direct_deal_cost` — затраты, прямо относимые к конкретной сделке;
   - `agent_compensation` — утверждённое начисление агенту за compensation month;
   - `tax_liability` — налоговое обязательство;
   - `supplier_payable` — обязательство перед поставщиком/подрядчиком, если оно ещё не классифицировано как конкретный расход;
   - `other_payable` — прочее одобренное обязательство с обязательным пояснением и review.
2. **accounting_treatment** — `pnl_expense`, `balance_sheet_liability`, `owner_equity_or_distribution`, `not_yet_recognized`. Не выводить это автоматически из типа обязательства; конкретное правило должно быть утверждено.
3. **counterparty_type** — `agent`, `supplier`, `tax_authority`, `landlord`, `partner`, `other`.
4. **counterparty_ref** — ссылка на canonical identity или контролируемый внешний справочник. Не использовать свободный текст как identity.
5. **obligation_period** — период, к которому относится обязательство (например, compensation month), отдельно от incurred date, due date и payment date.
6. **recognition/evidence basis** — документ/основание, author, approved by, event date, policy version.
7. **settlement** — вычисляемый результат allocations к reconciled cash movements, а не ручной status.

Сумма и валюта обязательства задаются один раз. Внутренние компоненты/распределения не должны повторно создавать общую сумму.

## 4. Как сосуществуют основные виды

| Вид | Obligation type | Контрагент | Deal link | Accounting treatment |
|---|---|---|---|---|
| Аренда офиса | operating_expense | landlord | нет | обычно P&L expense по утверждённой политике |
| Реклама/маркетинг | operating_expense | supplier/platform | campaign/spend link отдельно | recognized marketing expense после evidence/policy |
| Прямые расходы сделки | direct_deal_cost | supplier/partner | обязателен | deal cost |
| Вознаграждение агента | agent_compensation | canonical agent user | нет обязательной прямой связи | accrued agent compensation |
| Налог к уплате | tax_liability | tax authority | обычно нет | tax liability; налоговый расход отдельно по policy |
| Счёт подрядчика | supplier_payable или operating_expense | supplier | опционально | зависит от того, является ли это уже расходом или только обязательством |
| Распределение собственнику | не обычное payable | owner | нет | equity/distribution; не P&L expense |

Важное правило: тип документа и экономический смысл не тождественны. Счёт поставщика может подтверждать расход, предоплату или только будущую услугу. Не делать P&L recognition только по факту наличия счёта или платежа.

`supplier_payable` не должен создавать вторую запись рядом с уже зарегистрированным `operating_expense` на ту же сумму. Выбирается один canonical obligation, а поставщик — его counterparty.

## 5. Agent compensation

Создавать obligation только из утверждённой версии month-close snapshot:
- `obligation_type=agent_compensation`;
- `counterparty_type=agent`;
- `counterparty_ref=key_users.id`;
- `agent_id` как явная ссылка на canonical user;
- `obligation_period=compensation_month`;
- `source_snapshot_id` — точная approved snapshot version;
- amount/currency/due_date/evidence/approval metadata.

Один агент + один compensation month + одна валюта + одна approved snapshot должны порождать не более одного canonical obligation. Несколько выплат могут погашать его частями. Если позднее разрешён новый approved snapshot, governance должен определить отдельную incremental adjustment запись или новую версию obligation; никогда не переписывать уже проведённые выплаты и исходный snapshot. До такого решения пересмотр блокируется.

Гарантийный минимум остаётся компонентом расчёта агента. Если его распределение по сделкам/кампаниям не утверждено, он относится к agent-month/company level, а campaign margin остаётся `not_calculated` для случаев, где точное распределение обязательно.

## 6. Bank movement и allocation bridge

`key_finance_movements` остаётся одной строкой на одну фактическую банковскую операцию. Импорт и reconciliation подтверждают факт, но не меняют сумму, дату, валюту, направление, счёт или source identity.

Предлагается единый append-only bridge `key_finance_movement_obligation_allocations` для распределения outflow movement на одно или несколько обязательств:
- `movement_id`;
- `obligation_id` (ссылка на существующую запись `key_finance_expenses`);
- `allocated_amount`, `currency`;
- actor/time/idempotency/evidence/audit metadata.

Ограничения:
- только reconciled outflow может участвовать в paid settlement;
- тип движения должен соответствовать типу обязательства: например, `agent_payout` → `agent_compensation`, `tax_payment` → `tax_liability`, `expense_payment` → допустимые expense/payable types;
- совпадают валюта и контрагент; для agent payout совпадают agent_id и compensation month;
- сумма allocations не выше исходного movement и непогашенного остатка обязательства;
- один movement может иметь несколько allocation rows; одно обязательство может погашаться несколькими movements;
- общая сумма allocations не может превышать сумму движения или обязательства;
- allocations append-only; никаких UPDATE/DELETE и автоматического подбора по сумме/дате/назначению.

Существующий `movement.expense_id` остаётся legacy/single-target compatibility link на переходный период. После включения bridge нельзя считать одну и ту же сумму одновременно через `expense_id` и allocation rows. Нужна однозначная precedence/version rule и migration preflight для всех исторических строк. Не удалять и не переписывать старые ссылки без отдельного плана.

## 7. Статусы обязательства

Хранить в obligation только его lifecycle:
- `planned` — намерение/бюджетное обязательство, ещё не начислено;
- `accrued` — признанное обязательство с основанием;
- `cancelled` — допустимо только для непроведённого обязательства согласно существующей политике, не для движения денег.

Settlement — вычисляемое поле:
- `unpaid`;
- `partially_paid`;
- `paid`;
- `overpaid_review_required`;
- `unreconciled_payment_present`;
- `unmatched`.

Не хранить `paid` как свободно редактируемый lifecycle status. Он выводится только из reconciled allocation sums as-of date. Несверенные движения показываются отдельно и не уменьшают outstanding amount.

Никакое отрицательное обязательство, автоматический долг агента, clawback или автоматическое удержание не создаются.

## 8. P&L, ДДС и аналитика

- ДДС: фактические reconciled movements по банковской дате, счёту и валюте.
- Outstanding obligations: accrued obligations минус reconciled allocations, на дату среза.
- P&L: только обязательства с утверждённым `accounting_treatment=pnl_expense` и признанием по отдельной policy. Не каждый payable является расходом периода.
- Налоговая задолженность/платёж — отдельный tax view; налоговая выплата не становится расходом повторно, если налоговое обязательство уже признано.
- Agent compensation accrual входит в P&L один раз по approved basis; фактическая выплата — только cash outflow, не второй расход.
- Owner distribution не включается в operating expense.
- Marketing expense остаётся в том же obligation register; campaign allocation связывается с canonical expense, а reconciled cash cost — через payout movement allocations.
- Все суммы разделяются по валютам; FX conversion только по утверждённой политике.

## 9. Предлагаемая эволюция схемы (не миграция)

Порядок проектирования после owner approval:

1. Утвердить taxonomy `obligation_type`, `accounting_treatment`, counterparty identity model и период.
2. Выполнить inventory всех repository commands/read models/adapters/UI, использующих `cost_class`, `expense_id`, `status`, `movement_type`.
3. Спроектировать backward-compatible nullable columns и constraints на существующей `key_finance_expenses`; старые строки трактовать как legacy `operating_expense`/direct-deal cost согласно доказуемой текущей классификации, не массово угадывать.
4. Определить отдельный payout-to-obligation allocation bridge и правила совместимости с legacy `movement.expense_id`.
5. Определить idempotency, append-only, audit events, concurrency locking и access policies.
6. Подготовить migration preflight: дубли, несоответствия типов, currency mismatch, missing counterparty/evidence, existing movement links, partial settlements.
7. Написать тесты и acceptance scenarios, но не запускать их до отдельного разрешения.
8. Только после этого запросить разрешение на миграцию в изолированном тестовом окружении; production/runtime activation — отдельный gate.

Не делать rename таблицы в первой версии. Это создаёт избыточный риск и не добавляет предметной ценности.

## 10. Owner decisions

1. Утвердить ли `key_finance_expenses` как canonical obligations register, сохраняя физическое имя таблицы на первом этапе? **Рекомендация: да.**
2. Утвердить ли перечисленные `obligation_type`? Особенно разграничить `operating_expense` и `supplier_payable`, чтобы не создавать двойные записи. **Рекомендация: supplier — тип контрагента, а не отдельный obligation type, если это обычный расход.**
3. Утвердить ли `accounting_treatment` как отдельную обязательную ось? **Рекомендация: да; не выводить P&L из payable type.**
4. Утвердить ли единый movement-allocation bridge для всех типов outflow, вместо прямого одиночного `expense_id`? **Рекомендация: да, с backward compatibility и preflight.**
5. Разрешить ли payout movement без deal_id при обязательных agent_id + compensation_month + reconciled evidence? **Рекомендация: да.**
6. Кто может готовить обязательство, утверждать его и сверять оплату? Нужна separation of duties; одна роль не должна незаметно создавать, утверждать и закрывать собственное обязательство.

## 11. Неизменяемость и статус

- Проведённые денежные движения неизменяемы: не отменять, не возвращать, не сторнировать, не удалять и не редактировать.
- Реальное обратное движение денег — новая независимая запись с фактической датой.
- Reconciliation — одностороннее подтверждение с доказательством и аудиторской атрибуцией.
- Обязательство можно отменить только до фактического движения и только по утверждённой процедуре; это не меняет историю денег.
- Никаких банковских payment rails или payment initiation в KEY OS.
- Не создавать второй payable ledger и не дублировать сумму в нескольких obligation rows.
- Этот draft не является утверждённой бухгалтерской/налоговой политикой.

Документирование выполнено без source/schema/runtime изменений. Миграции не создавались и не применялись; тесты, Actions, PostgreSQL, браузер, сервер и deployment не запускались.

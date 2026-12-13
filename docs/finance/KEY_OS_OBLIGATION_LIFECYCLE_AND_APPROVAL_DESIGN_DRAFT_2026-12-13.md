# KEY OS — жизненный цикл обязательства, подтверждение и закрытие

**Версия:** 0.1  
**Дата:** 2026-12-13  
**Статус:** DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR SCHEMA OR RUNTIME  
**Связанные документы:** `KEY_OS_UNIFIED_OBLIGATION_REGISTER_DESIGN_DRAFT_2026-12-13.md`, `KEY_OS_AGENT_COMPENSATION_OBLIGATION_AND_PAYOUT_ALLOCATION_DESIGN_DRAFT_2026-12-13.md`, `CFO_COCKPIT_DATA_CONTRACT.md`

## 1. Цель и вывод source review

Определить жизненный цикл одной записи обязательства от планирования до полного расчёта, не смешивая:
- план и бюджет;
- подтверждённое основание;
- управленческое утверждение;
- признанное обязательство;
- фактическое банковское движение;
- распределение платежа и остаток.

Статически прочитаны `012_finance_core.sql` и `finance-repository.mjs` в isolated candidate tree.

Текущее состояние:
- `key_finance_expenses.status` допускает только `planned`, `accrued`, `cancelled`;
- `planned` требует planned_date; `accrued` требует incurred_date;
- таблица содержит `approved_by`, `evidence_ref`, `created_by/updated_by`, version/reason/request metadata;
- `recordExpense` принимает начальный status непосредственно, вызывает одну policy `authorizeRecordExpense`, но не реализует отдельные команды submit/approve/accrue/cancel и не показывает в проверенном участке полноценную approval transition;
- `recordMovement` допускает `expense_payment` только для accrued expense, а значит planned obligation не может быть погашено через этот путь;
- платежное состояние вычисляется по движениям, а не хранится как paid status;
- отдельного append-only lifecycle event log для обязательства в просмотренной схеме не найдено.

Следовательно, текущая модель ещё не поддерживает полностью контролируемый lifecycle. Нельзя считать наличие поля `approved_by` полноценным workflow утверждения.

## 2. Предлагаемые состояния

Рекомендуемая машина состояний:

1. `draft` — черновик, не является подтверждённым обязательством и не участвует в outstanding/payables.
2. `planned` — намерение/план с суммой, валютой, плановой датой и владельцем записи; не является accrued liability.
3. `submitted` — отправлено на проверку; данные и evidence комплектны, но не утверждены.
4. `approved` — уполномоченный руководитель подтвердил основание, сумму, контрагента, валюту, срок и accounting treatment. Это управленческое approval, ещё не обязательно признание P&L или наступившее обязательство.
5. `accrued` — обязательство признано на основании события/договора/закрытия периода и утверждённой recognition policy. Только этот статус входит в outstanding obligations.
6. `cancelled` — отменено до начисления и до каких-либо связанных фактических движений, с причиной и отдельным полномочием.
7. `superseded` — только для planned/draft/submitted версии, заменённой новой записью до accrual; старая остаётся видимой. Не использовать для исправления уже accrued obligation.

Текущие `planned/accrued/cancelled` могут быть сохранены как compatibility values на переходном этапе. Новые состояния не добавлять в БД до отдельного owner approval и backward-compatibility анализа.

### 2.1. Approval не равен accrual

- Approved planned purchase order может ещё не быть расходом периода.
- Подтверждённый акт/оказанная услуга может создать основание для accrual.
- Агентское начисление появляется только из approved month-close snapshot.
- Налоговое обязательство — по утверждённому налоговому основанию/расчёту, а не из банковской оплаты.
- Маркетинговое обязательство и факт маркетинговой оплаты — разные события.

Не переводить автоматически все approved записи в accrued.

## 3. Переходы

| Из | В | Условие |
|---|---|---|
| draft | planned | заполнены тип, сумма, валюта, владелец, плановая дата |
| draft/planned | submitted | указан контрагент, основание, evidence refs, due date, accounting treatment и проверены обязательные поля типа |
| submitted | approved | независимый approver проверил сумму, основание, валюту, контрагента, срок и полномочия |
| approved | accrued | наступило документированное recognition event по утверждённой политике |
| draft/planned/submitted | cancelled | нет accrual и нет связанного фактического движения; указана причина |
| draft/planned/submitted | superseded | создана новая запись, ссылка на замену, причина; нет accrual/движений |
| accrued | — | нельзя отменять, удалять, редактировать сумму/валюту/основание задним числом; изменения требуют отдельной owner-approved correction policy, пока отсутствующей |

`approved` не является оплатой. `accrued` не является оплатой. Settlement вычисляется отдельно.

## 4. Обязательные поля и evidence gate

### 4.1. Общие поля

До submit:
- obligation type и cost class compatibility;
- сумма > 0, валюта ISO 4217;
- counterparty canonical reference;
- planned/incurred/due dates раздельно;
- описание назначения;
- obligation period, если относится к конкретному периоду;
- accounting treatment и policy version;
- owner/creator и request/idempotency metadata.

До approval:
- документальное основание;
- подтверждённая идентичность контрагента;
- подтверждение суммы и валюты;
- срок и условия расчёта;
- подтверждение отсутствия дубля;
- независимый approver;
- audit event с before/after, actor, timestamp, request ID, reason.

До accrual:
- конкретное recognition event и его дата;
- evidence reference, доступность и целостность документа;
- утверждённая recognition policy;
- отсутствие duplicate recognition;
- для direct deal cost — canonical deal link;
- для agent compensation — approved immutable month-close snapshot + agent ID + compensation month;
- для tax liability — утверждённое основание/период/вид налога;
- для marketing expense — canonical expense link to campaign allocation; сама запись spend не является payment evidence.

Невыполненный gate даёт `review_required`, не фиктивный ноль и не автоматическое начисление.

### 4.2. Разделение ролей

Рекомендуемая separation of duties:
- preparer — создаёт/дополняет черновик и прикладывает доказательства;
- approver — независимо утверждает основание/сумму;
- accrual authority — фиксирует recognition event в пределах полномочий;
- bank reconciler — сверяет фактическое движение;
- allocation reviewer — проверяет распределение движения на обязательства.

Один пользователь может совмещать роли только по утверждённой матрице полномочий; creator не должен единолично утверждать собственное обязательство и сверять его оплату. Система должна сохранять фактического actor каждого действия.

## 5. Settlement — отдельная вычисляемая проекция

Settlement не является lifecycle status и не переводит accrued obligation в paid через ручную кнопку.

Для accrued obligation на cutoff:
- `accrued_amount` — неизменяемая признанная сумма;
- `reconciled_allocated_amount` — сумма валидных allocation rows к reconciled outflow movements с movement_date <= cutoff;
- `outstanding_amount = accrued_amount - reconciled_allocated_amount`, только если проверки валидны.

Проекция:
- `unpaid` — валидных allocation нет;
- `partially_paid` — часть суммы погашена;
- `paid` — сумма полностью покрыта;
- `overpaid_review_required` — allocations больше obligation;
- `unreconciled_payment_present` — существует похожее/связанное, но не подтверждённое движение; оно не уменьшает остаток;
- `allocation_review_required` — несоответствие типа, контрагента, агента, месяца, валюты или evidence;
- `not_applicable` — draft/planned/submitted/cancelled/superseded.

Не считать `approved` оплачиваемым остатком до accrual. Не смешивать валюты. Будущая дата платежа исключается из as-of расчёта.

## 6. После accrual: никаких редактирований задним числом

Для accrued obligation:
- сумма, валюта, counterparty, recognition date, source evidence и accounting treatment фиксируются;
- нельзя удалять, отменять, понижать обратно в planned или менять amount;
- изменение срока оплаты допускается только как отдельное датированное событие, с причиной и аудитом, если это не меняет историческое основание;
- изменение фактического контрагента или суммы требует отдельного correction workflow, который сейчас не утверждён;
- нельзя использовать отмену obligation для сокрытия проведённого банковского движения;
- банковское движение неизменно и не подлежит refund/reversal/cancel/edit/delete;
- последующий реальный денежный поток регистрируется отдельным независимым movement;
- reconciliation — одностороннее подтверждение с evidence.

Если найдено ошибочное начисление, не создавать отрицательное обязательство и не корректировать его молча. Оставить `review_required` до утверждения отдельного append-only correction design.

## 7. Просрочка и контроль срока

Просрочка — вычисляемый атрибут accrued obligation:
- due_date < as_of_date;
- outstanding_amount > 0;
- нет валидного полного settlement.

Показывать:
- срок оплаты;
- дней просрочки;
- сумму остатка;
- контрагента;
- тип и obligation period;
- причину review;
- наличие несверенных/неразнесённых движений.

Planned/approved obligations отображаются отдельно как forecast/commitments, не как overdue payable. Due date не запускает банковский перевод, напоминание или автосписание.

## 8. P&L, ДДС, бюджет и управленческие обязательства

- Budget/forecast — planned amounts, не обязательства.
- Approved — управленческое решение, не автоматически расход.
- Accrued — обязательство по approved recognition policy.
- P&L — только если accounting treatment/policy признаёт сумму расходом в соответствующем периоде.
- ДДС — только фактические reconciled bank movements.
- Settlement — распределение cash movement на obligation.
- Не включать один факт дважды: accrual в P&L, payout в ДДС.
- Налоговые платежи и налоговый расход раздельны.
- Agent compensation accrual учитывается один раз, выплаты не вычитаются повторно из маржи.
- Internal transfers исключаются из consolidated inflow/outflow.

## 9. UI / CFO Cockpit

Для каждой записи показывать независимые панели/колонки:

**Lifecycle:** Draft → Planned → Submitted → Approved → Accrued (или Cancelled/Superseded).

**Settlement:** Not applicable / Unpaid / Partially paid / Paid / Review required.

**Evidence:** Missing / Pending verification / Verified / Revoked or unavailable.

**Recognition:** Not recognized / Recognized / Not applicable / Review required.

**Dates:** planned, incurred/recognition, due, actual payment separately.

Карточка обязательства должна показывать:
- первоначальную сумму и валюту;
- остаток и оплачено (по reconciled allocations);
- контрагента и canonical identity;
- obligation type, period, accounting treatment;
- source snapshot/document/contract;
- creator, approver, accrual actor;
- историю событий;
- связанные movement IDs и allocation details;
- все blockers и review reasons.

Кнопки не должны создавать банковские платежи. Действия интерфейса — draft/submit/approve/accrue/cancel (в рамках полномочий), импорт/сверка фактических движений и явное распределение уже проведённых платежей.

## 10. Acceptance scenarios (только для будущих тестов; NOT RUN)

1. Planned obligation не попадает в accrued payables и P&L.
2. Submitted не может быть утверждён без evidence/контрагента/суммы/валюты.
3. Creator не может единолично approve own obligation без специального policy exception.
4. Approved не считается accrued или paid.
5. Accrual невозможен без recognition event/policy/evidence.
6. Agent compensation невозможно accrue без approved month-close snapshot.
7. Planned/approved obligation не может быть settled через reconciled expense payment до accrual.
8. Частичные reconciled allocations уменьшают outstanding только в пределах валюты/типа/контрагента.
9. Unreconciled movement не уменьшает outstanding.
10. Paid status вычисляется; ручная установка запрещена.
11. Due date + outstanding создают overdue projection; не запускают payment.
12. Accrued obligation не отменяется и не редактируется задним числом.
13. Duplicate bank import/idempotency не создаёт второе движение/settlement.
14. Internal transfer не считается погашением обязательства без допустимого типа движения.
15. Overpayment остаётся review exception, не превращается в долг контрагента/агента.

## 11. Owner decisions

1. Утвердить ли lifecycle Draft → Planned → Submitted → Approved → Accrued и отдельные Cancelled/Superseded? Рекомендация: да.
2. Должен ли approval быть независимым от creator? Рекомендация: да, с матрицей полномочий.
3. Какие документы/события являются recognition evidence для каждого obligation type? Требуется отдельная политика.
4. Кто уполномочен ставить accrual event и какие пороги требуют второго approver?
5. Допускается ли изменение due date после accrual как отдельное аудируемое событие? Рекомендация: да, без изменения исходной даты/суммы/основания.
6. Кто выполняет bank reconciliation и payout allocation; может ли это быть creator/approver? Рекомендация: отдельная роль.
7. Какой срок хранения evidence и где защищённо хранятся оригиналы? Не коммитить банковские/персональные документы в Git.

## 12. Статус и запреты

Документ — проект процесса, не утверждённая бухгалтерская/налоговая политика и не разрешение на изменение схемы.

Не запускать миграции, SQL, тесты, Actions, PostgreSQL, runtime, browser или deployment без отдельного разрешения. Не менять source behavior. Не создавать payment rails. Не менять, отменять, удалять, возвращать или сторнировать проведённые денежные движения. Не создавать второй payable ledger. Не придумывать автоматический долг агента.


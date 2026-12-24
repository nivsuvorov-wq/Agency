# KEY OS — проект импорта банковских выписок и сверки денежных движений

**Версия:** 0.1  
**Дата:** 2026-12-13  
**Статус:** DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR REAL BANK DATA OR RUNTIME  
**Связанные документы:** `CFO_COCKPIT_DATA_CONTRACT.md`; `KEY_OS_AGENT_COMPENSATION_OBLIGATION_AND_PAYOUT_ALLOCATION_DESIGN_DRAFT_2026-12-13.md`; `KEY_OS_MONTH_END_AGENT_COMPENSATION_CLOSE_DRAFT_2026-12-13.md`.

## 1. Назначение и границы

KEY OS получает банковские данные только для управленческого учёта, подтверждения фактических движений, сверки и аналитики. Банк остаётся единственным местом, где выполняются переводы и платежи.

Импорт:
- не открывает банковскую сессию и не получает полномочия распоряжаться счётом;
- не инициирует, не планирует, не утверждает и не отправляет платежи;
- не меняет банковскую операцию;
- не считает выписку поручением на перевод;
- не превращает прогноз, начисление или обязательство в денежное движение;
- не меняет и не переписывает уже проведённые движения KEY OS.

В первой версии рассматривается контролируемая загрузка экспортированной пользователем выписки/файла. Прямые банковские API, Open Banking, web scraping, автоматическая авторизация в банке и получение учётных данных не входят в объём. Конкретные форматы файлов и банковские адаптеры должны быть выбраны отдельно; нельзя объявлять CSV/OFX/MT940/CAMT поддержанными до разработки и проверки соответствующих парсеров.

## 2. Что подтверждено текущим source

По чтению candidate source на текущей ветке:
- `key_finance_movements` — канонический реестр денежных движений; новая запись начинается как `unreconciled`, а единственный разрешённый UPDATE — односторонняя reconciliation с доказательством и audit metadata.
- `financeRepository.recordMovement` создаёт движение с idempotency key и бизнес-связями; текущий код требует `deal_id` для `commission_receipt`, `expense_id` для `expense_payment`, `agent_id + deal_id + compensation_month` для `agent_payout`.
- `financeRepository.reconcileMovement` принимает существующий movement ID, evidence reference и request ID; после проверки разрешения переводит его в reconciled. Уже reconciled движение не может получить другое evidence reference.
- Текущий `key_finance_accounts` содержит псевдоним счёта, валюту и неизменяемый opening balance с evidence reference; он не является банковской интеграцией и не подтверждает полноту выписки.
- Текущая модель не предоставляет полноценный bank statement import batch, statement line staging, provider transaction identity, duplicate-file registry, line-to-movement provenance link или statement completeness attestation.

Это описание candidate source, не утверждение о включённом production runtime.

## 3. Целевой поток обработки

1. Уполномоченный пользователь получает выписку в банковской системе и самостоятельно экспортирует её.
2. Пользователь загружает файл в защищённый импортный контур KEY OS, выбирает заранее зарегистрированный псевдоним счёта и период.
3. Система сохраняет неизменяемый исходный файл в защищённом документном хранилище, вычисляет криптографический digest и создаёт import batch.
4. Парсер конкретного формата создаёт staging statement lines; оригинальный файл не переписывается.
5. Система выполняет структурную, арифметическую и дубликатную проверку и показывает полноту/ошибки импорта.
6. Каждая строка классифицируется как candidate match, unmatched, duplicate, ambiguous, excluded/pending или invalid.
7. Уполномоченный пользователь проверяет предложения сопоставления. Никакого автоматического fuzzy matching по имени, сумме, дате или назначению.
8. Для уникального подтверждённого совпадения строка связывается с существующим unreconciled movement и передаётся на reconciliation с доказательством исходной строки.
9. Если движение отсутствует, пользователь сначала проверяет бизнес-смысл и создаёт отдельную запись движения из факта выписки с уникальным idempotency key; затем отдельным действием выполняет reconciliation. Импорт сам по себе не должен молча создавать и подтверждать движение.
10. Неразрешённые строки остаются в очереди исключений; batch может быть частично обработан, но не получает статус complete/reconciled, пока не выполнены критерии полноты.

## 4. Логические сущности (не утверждённые имена SQL-таблиц)

### 4.1. Statement import batch

Минимальные атрибуты:
- `batch_id`, `account_ref`, `currency`;
- `source_format`, `parser_name`, `parser_version`, `schema_version`;
- `statement_period_from`, `statement_period_to`;
- `opening_balance`, `closing_balance`, `total_inflows`, `total_outflows` как суммы в валюте счёта, если они присутствуют в оригинале;
- `source_file_ref`, `source_file_sha256`, `uploaded_by`, `uploaded_at`;
- `source_statement_id` и source account fingerprint только если их действительно предоставляет банк; хранить без раскрытия реквизитов;
- `line_count`, `parsed_line_count`, `duplicate_line_count`, `invalid_line_count`, `unmatched_line_count`;
- состояние обработки, validation results, review reasons, audit metadata.

Исходный файл и его digest неизменяемы. Повторная загрузка того же файла не создаёт новый набор движений. Новый экспорт с теми же транзакциями, но другим файлом, должен быть распознан на уровне банковских transaction IDs/line IDs или устойчивого transaction fingerprint.

### 4.2. Staged statement line

Минимальные атрибуты:
- `statement_line_id`, `batch_id`, ordinal/source row reference;
- bank transaction ID, bank entry/reference ID, end-to-end ID — nullable, только если присутствуют в источнике;
- booking date, value date (раздельно), timestamp/timezone если банк их предоставляет;
- amount (положительное число), currency, direction;
- counterparty display/reference, remittance text/reference — только в защищённом хранилище и с ограничением доступа;
- account reference/fingerprint, bank status (booked/pending/reversed etc. согласно конкретному формату);
- raw row digest и normalized record digest;
- proposed movement type/links — как предложения, не как подтверждённые факты;
- match status, matched movement ID (nullable), evidence/document reference;
- review reasons и actor/time для ручного решения.

Строки выписки — staging evidence, не самостоятельный canonical cash movement до прохождения validation/acceptance. Pending/authorized-but-not-booked строки не входят в ДДС и не подтверждают фактическое движение.

### 4.3. Statement-to-movement provenance

Нужна отдельная неизменяемая связь statement line ↔ canonical movement:
- `statement_line_id`, `movement_id`;
- `link_type` (matched_existing / created_from_statement);
- `linked_by`, `linked_at`, `evidence_ref`, `idempotency_key`;
- exact match fields/digest and validation outcome.

Одна фактическая банковская строка не может подтверждать два движения. Одно canonical movement не должно подтверждаться двумя разными строками без специального документированного банковского объяснения (например, split/aggregate posting); в таком случае требуется отдельная модель составного сопоставления и review, не обходной дубль.

## 5. Идемпотентность и дубликаты

Проверки выполняются слоями, потому что digest файла и идентичность банковской операции — разные вещи.

1. **Файл:** SHA-256 исходных байтов + account_ref. Повтор того же файла для того же счёта обнаруживается до создания новых staged lines.
2. **Идентификатор банка:** если банк предоставляет устойчивый transaction/entry ID, ключ строится из bank/provider namespace + account fingerprint + transaction ID. Уникальность — в рамках провайдера и счёта.
3. **Fallback fingerprint:** если устойчивого ID нет, использовать canonical normalized tuple: account_ref, booking/value date (оба отдельно), direction, amount, currency, bank reference, counterparty/reference, normalized remittance reference и source row identity, если стабильна. Fingerprint не является абсолютным доказательством уникальности.
4. Если fallback tuple совпадает у двух легитимных одинаковых платежей, система не склеивает их автоматически. Она показывает duplicate candidate и требует проверки по исходному документу/банковской reference.
5. Если один bank transaction ID пришёл с разными суммами/валютами/датами, это конфликт источника и блокирующая ошибка, не новая операция.
6. Повторный импорт и повторное нажатие reconciliation должны быть идемпотентными. Повторная команда с другим payload по тому же ключу — conflict.

Никакая проверка дубликатов не может удалять или менять ранее проведённое движение.

## 6. Matching policy

### 6.1. Допустимые кандидаты

Для автоматического предложения кандидата обязательны точные совпадения:
- account_ref;
- currency;
- direction;
- amount;
- booking date по явно выбранному bank mapping;
- доступная банковская transaction reference, если она присутствует у обеих сторон.

Counterparty/remittance и business link используются как дополнительные доказательства. Если по строгим признакам найдено 0 кандидатов — unmatched; 1 кандидат — proposed exact match; больше 1 — ambiguous.

Разница booking date/value date, банковская комиссия, split posting, batch payroll payout, агрегированная комиссия, FX или различие amount не исправляются допуском в несколько дней/копеек. Это отдельная review queue и явное решение пользователя.

### 6.2. Запрещённые автоматические действия

- сопоставление только по сумме;
- fuzzy match по имени агента/контрагента;
- присвоение сделки по названию ЖК, тексту назначения или близкой дате;
- автоматическое превращение неизвестной строки в commission receipt, expense payment или agent payout;
- автоматическое объединение двух одинаковых платежей;
- автоматическое закрытие всех строк после загрузки файла;
- автоматическая reconciliation при импорте без подтверждения пользователя и проверки обязательных business evidence.

## 7. Reconciliation и создание движений

Текущий source ожидает, что движение уже существует, а reconciliation получает `movementId`, `evidenceRef` и `requestId`. Поэтому рекомендуемый безопасный workflow:

- **Matched existing:** пользователь подтверждает exact candidate; система связывает statement line с существующим unreconciled movement и запускает текущий one-way reconciliation с evidence reference на конкретную statement line.
- **Unmatched booked line:** пользователь выбирает тип движения и необходимые business links; система создаёт новый movement через canonical repository как unreconciled, с idempotency key, account_ref и ссылкой на statement evidence. После проверки движения выполняется reconciliation.
- **Unknown/ambiguous:** движение не создаётся и не reconciles; строка остаётся exception.
- **Already reconciled:** если movement уже reconciled с другим evidence_ref, импорт не меняет evidence и не делает повторное reconciliation. Строка получает статус already_reconciled_needs_provenance_review; исходное подтверждение остаётся неизменным.
- **Potential duplicate:** запрещено создавать второй movement до разрешения конфликта.

В текущем repository у movement только один evidence_ref и нет statement line provenance. Для полноценной поддержки нескольких источников доказательств нельзя заменять исходный evidence_ref. Требуется отдельный append-only provenance/evidence link. Сама reconciliation остаётся одноразовым переходом unreconciled → reconciled.

## 8. Полнота выписки и арифметическая сверка

Import batch должен отличать «файл прочитан» от «период полностью сверён».

Проверки:
- валидность account_ref и совпадение валюты с зарегистрированным счётом;
- непротиворечивость периода from/to;
- последовательность строк и уникальность source IDs;
- контрольные opening/closing balances, если они предоставлены;
- расчёт: opening balance + inflows − outflows = closing balance в валюте счёта, с учётом правил конкретного формата и отдельно отражённых bank fees;
- line count / debit-credit totals против итогов банка, если доступны;
- overlapping statement periods и gaps между последовательными выписками;
- pending vs booked, reversal/correction indicator в банковском документе;
- внутренние переводы: подтверждение обеих сторон на соответствующих счетах, валюта и сумма совпадают.

Если opening balance отсутствует или неизвестен — null, не ноль. Если выписка не покрывает полный период или контрольные итоги отсутствуют, batch не получает complete status; UI показывает coverage_partial / completeness_not_attested. Отдельная операция не объявляется отсутствующей только потому, что её нет в частичной выписке.

Банковская комиссия, удержанная банком отдельной строкой, — самостоятельный реальный outflow. Если комиссия уже включена в net settlement, нельзя создавать второй fee movement без банковского подтверждения.

## 9. Статусы batch и строк

Предлагаемые статусы batch:
- `uploaded` — исходный файл принят и сохранён;
- `parsed` — формат распознан, строки извлечены;
- `validation_failed` — структурная/арифметическая ошибка;
- `review_required` — есть неоднозначности или конфликты;
- `partially_reconciled` — часть строк сопоставлена и подтверждена;
- `reconciled` — все in-scope booked строки разрешены, контроль полноты пройден;
- `closed_with_exceptions` — владелец сверки явно закрыл batch с перечисленными исключениями, не заявляя полного reconciliation.

Предлагаемые статусы строки:
- `pending_excluded`;
- `unmatched`;
- `candidate_exact_match`;
- `ambiguous`;
- `duplicate_candidate`;
- `invalid`;
- `matched_reconciled`;
- `created_and_reconciled`;
- `already_reconciled_needs_provenance_review`;
- `excluded_with_reason`.

Исключение не исчезает при закрытии batch. Закрытие с исключениями сохраняет все причины, суммы и ответственное лицо.

## 10. Доступ, безопасность и защита данных

- Импорт и reconciliation доступны только ролям с явными отдельными permissions: finance statement import, finance movement reconciliation, finance exception review.
- Разделение обязанностей предпочтительно: uploader/parser не должен единолично подтверждать неоднозначные строки и закрывать собственный batch без независимой проверки.
- Реальные банковские файлы, номера счетов, карты, имена контрагентов, назначения, персональные данные и выписки запрещено коммитить в Git, тестовые fixtures, CI artifacts или логи.
- Файлы хранятся в защищённом document storage с шифрованием, ограничением доступа, retention policy, backup и audit access log.
- В БД и UI использовать псевдонимизированный account_ref и ограниченный набор полей; raw file и чувствительные строки не выводить в общий audit payload.
- Digest файла и normalized digest не заменяют исходный документ и не должны раскрывать чувствительные данные.
- Требуются антивирусная проверка/контроль типа и размера файла, защита от malformed/polyglot files, лимиты строк и времени парсинга.
- Не использовать банковские логины, пароли, SMS/OTP, токены с правом платежа или полномочия распоряжения счётом.

## 11. CFO Cockpit и управленческие отчёты

Отдельно отображать:
- число/сумму строк выписки по валюте;
- число exact matches, новых движений, unmatched, ambiguous, duplicate candidates, pending excluded;
- фактические inflows/outflows по reconciled movements;
- reconciliation coverage: reconciled in-scope booked lines / total in-scope booked lines;
- completeness status и даты покрытия;
- bank statement totals vs KEY OS totals по счёту/валюте/периоду;
- расхождения и возраст неразрешённых исключений;
- внутренние переводы — отдельно, без включения в консолидированные income/expense;
- opening/closing balances — только если они подтверждены источником и период непрерывен.

Нельзя выводить единый статус «всё сверено», если хотя бы одна in-scope строка остаётся unresolved или completeness не подтверждён. Частичная сверка должна быть явно обозначена.

## 12. Решения владельца до реализации

1. Какие банки/счета и форматы выписок нужны первыми; конкретные форматы и банковские поля подтвердить на обезличенных sample files вне Git.
2. Где размещать raw statement files и какой retention/access policy применять.
3. Кто может загружать, сопоставлять, подтверждать reconciliation и закрывать batch; требуется ли обязательный второй согласующий.
4. Допускается ли закрытие batch с исключениями, кто его утверждает и каковы SLA по unmatched lines.
5. Какие bank/provider identifiers гарантированно стабильны для выбранных форматов; fallback fingerprint остаётся только кандидатом.
6. Как отображать bank value date и booking date в cash-flow policy для каждого банка.
7. Как подтверждать составные/агрегированные движения, банковские удержания и обе стороны внутренних переводов.
8. Утвердить ли отдельный append-only provenance link, не меняющий существующий evidence_ref у reconciled movement.
9. Утвердить модель прав доступа, audit access log, шифрование, резервирование и retention.

## 13. Implementation gates

До owner approval:
- только этот design draft и статическое чтение source;
- не загружать реальные банковские выписки;
- не создавать staging tables, endpoints, upload UI, parser или bank connector;
- не менять reconciliation semantics и не создавать новые движения;
- не применять миграции, не подключать runtime и не запускать тесты/Actions;
- не считать текущий candidate runtime доступным для production.

После owner approval потребуется: schema/API impact map, выбор банковских форматов, threat/privacy review, миграционный план, source implementation, authored regression tests и отдельное разрешение на их запуск и runtime acceptance.

## Relationship to the unified financial journal

The unified journal design is documented in `KEY_OS_UNIFIED_FINANCIAL_JOURNAL_AND_TRACEABILITY_DESIGN_DRAFT_2026-12-13.md`. Bank statement batches/lines and provenance are source evidence in the bank-account timeline; only explicitly accepted and reconciled canonical movements enter cash reporting. Statement rows must not become a second cash ledger. The journal projection must preserve the original bank evidence reference, distinguish statement booking/value dates, and expose import coverage/completeness. This relationship does not authorize implementation or real bank data import.
## 14. WP-0.4cc — existing movement-to-account traceability (2026-12-13)

**Status:** SOURCE IMPLEMENTED / TESTS AUTHORED-NOT-RUN / NOT RUNTIME VERIFIED. This is a safe read-only readiness slice, not bank statement import.

The current canonical schema contains account aliases and opening-balance evidence in `key_finance_accounts`, plus `account_ref`, `movement_date`, `direction`, `amount`, `currency`, `evidence_ref` and one-way reconciliation state in `key_finance_movements`. It contains no statement batch, statement line, provider transaction ID or movement-to-statement-line provenance record. Therefore no statement-to-movement match can truthfully be exposed yet.

The journal now returns `bank_movement_traceability`, a bounded (maximum 200 groups, plus has-more signal) aggregation of existing movement records by account reference and currency for the requested date/currency scope. It separates reconciled and unreconciled inflow/outflow amounts, counts evidence references and missing evidence references, and classifies account linkage as linked, missing account reference, unknown account reference or currency mismatch. This is movement/account hygiene only; evidence_ref is an opaque reference and is not presumed to identify a bank statement line.

The response explicitly sets `statement_provenance_status=not_available` and explains that this diagnostic does not prove a bank statement was imported or matched. It is not a reconciliation coverage metric and cannot support a claim that the bank account statement is fully reconciled.

No new table, migration, parser, upload endpoint, connector, file storage, raw bank data handling, or movement mutation was added. Actual statement batch/line ingestion and append-only provenance linkage remain blocked by the owner decisions in §12, especially bank format/storage/access choices and approval of a separate provenance link. Existing reconciled movement facts remain immutable.

## 15. WP-0.4cd — owner decision pack and proposed safe defaults (2026-12-13)

**Status:** DECISION PROPOSAL / NOT APPROVED BY OWNER / DESIGN-ONLY. This section does not authorize schema, API, parser, upload UI, storage integration, migration or runtime work.

The following defaults are proposed to close the nine owner decisions in §12. They remain proposals until the owner explicitly approves or changes them.

| # | Owner decision | Proposed initial default | Gate before implementation |
|---|---|---|---|
| 1 | Banks/accounts and formats | Start with one bank account and one export format selected from a real anonymized sample supplied outside Git. Do not claim generic CSV/OFX/MT940/CAMT support. | Owner names first bank/account alias and supplies a redacted sample through an approved secure channel. |
| 2 | Raw file storage and retention | Use an existing approved encrypted document store only if it supports private object access, immutable/versioned retention, access audit, backup and deletion/retention policy. If no such store exists, block upload implementation; do not store raw statements in Git, app logs or an unreviewed database blob. | Owner/security approval of named storage, region, encryption, retention duration, backup and access-log policy. |
| 3 | Roles and separation of duties | Separate finance.statement.import, finance.statement.match, finance.movement.reconcile and finance.statement.close. Uploader cannot independently approve their own ambiguous matches or close their own batch. Require a second approver for exception closure and any non-exact match. | Owner approves role mapping, second-approver requirement and audit accountability. |
| 4 | Closing batches with exceptions | Permit closed_with_exceptions only as an explicit manager action with reason, unresolved line count/amount, currency, exception IDs and named approver. Never label it reconciled or complete. Default SLA: no automatic expiry/closure; unresolved exceptions remain visible until resolved or explicitly accepted. | Owner approves who may close, whether second approval is mandatory, and operational SLA. |
| 5 | Stable bank identifiers | Prefer bank-provided transaction/entry IDs namespaced by bank/provider and account fingerprint. If absent, use a normalized fingerprint only to identify duplicate candidates; never as proof or auto-merge key. Conflicting reuse of a provider ID blocks the row for review. | Confirm identifier semantics from the chosen bank's anonymized sample and format documentation. |
| 6 | Booking date vs value date | Preserve both independently. Default cash-flow effective date is booking date for booked transactions; value date remains a separate informational field. Pending/authorized entries are excluded from cash movement. Do not silently substitute value date when booking date is absent; mark review-required until a bank-specific mapping is approved. | Owner approves bank-specific date mapping and its consistency with the existing movement_date policy. |
| 7 | Aggregates, fees and internal transfers | No fuzzy tolerance and no automatic split/merge. Bank fee is a separate movement only when a distinct booked fee line exists. Net settlement with embedded fee requires documented bank evidence and review. Internal transfer requires exact two-sided evidence; one-sided rows remain unresolved and are excluded from consolidated income/expense. | Owner approves evidence rules for split/aggregate postings, payroll batches, net settlements, fees and both sides of transfers. |
| 8 | Append-only provenance link | Approve a separate append-only relation between statement line and canonical movement; preserve the existing movement evidence_ref unchanged, especially after reconciliation. Enforce one statement line → at most one movement and one movement → at most one statement line in v1; composite/split/aggregate matching stays blocked for a later approved model. | Owner explicitly approves the separate provenance relation, cardinality and prohibition on replacing original evidence. |
| 9 | Security and privacy controls | Least-privilege roles; encryption in transit/at rest; malware/type/size/row-count limits; no credentials or payment tokens; raw sensitive values excluded from logs/audit payloads; access audit, backup/restore and retention/deletion process required before accepting real statements. | Security/privacy review approves threat model, storage controls, access log, incident handling, backup and retention. |

### 15.1. Proposed non-negotiable invariants

1. A bank statement line is evidence/staging, never a second cash ledger.
2. Only a booked bank line that passed validation and explicit review may be linked to an existing canonical movement or used as source evidence for a new unreconciled movement.
3. Reconciliation remains the existing one-way transition unreconciled → reconciled; no second reconciliation, evidence replacement, reversal, deletion or mutation of the posted amount/date/direction/account.
4. A statement import never initiates, approves, schedules or executes a bank payment.
5. Exact matching may propose one candidate; ambiguous, duplicate, split, aggregate, date-mismatch, amount-mismatch and unknown-business-purpose rows remain in review.
6. Partial statement coverage never implies missing transactions; absent opening/closing controls remain null, not zero.
7. No cross-currency totals without an approved FX policy.
8. closed_with_exceptions is a visible management acknowledgement of unresolved facts, not a financial reconciliation success state.

### 15.2. Approval record template

No approval is implied by this document. Before implementation, record each decision with:
- decision number and exact approved value;
- approver identity/role and timestamp;
- evidence reviewed (format documentation/sample reference, never raw sensitive content in Git);
- policy/design version;
- any exception and its expiry/review owner.

Unapproved or partially approved decisions remain blockers. Implementation may proceed only for the specifically approved scope; approval of one item does not imply approval of the remaining items.

### 15.3. Current execution boundary

WP-0.4cd is documentation-only. No bank/provider was selected, no real or sample bank file was received, no storage provider was assumed, and no role permissions were added. No SQL table, migration, parser, upload endpoint, connector, UI, movement mutation, tests execution, Actions, database, runtime or deployment is authorized by this decision pack.
## 16. Candidate provider profile — Tochka Bank (owner indication, 2026-12-13)

**Status:** CANDIDATE / OWNER SAID “MOST LIKELY” / NOT A FINAL PROVIDER APPROVAL. No credentials, account IDs, bank connection or sample statement have been received.

The owner indicated Tochka Bank as the likely first provider. Official Tochka API documentation confirms a read-only account statement flow:
- statement access requires the `ReadStatements` permission;
- `Init Statement` requests a statement for an `accountId` and date range and returns a `statementId`;
- generation is asynchronous; the caller subsequently retrieves the statement using `Get Statement` (or lists available statements);
- the JSON statement includes opening/closing balances and transactions;
- only transactions in final `Ready` status are included;
- a generated statement is available for retrieval for 24 hours;
- transaction `amount` is in account currency, `amountNat` is a RUB-converted amount, and `creditDebitIndicator` distinguishes credit/inflow from debit/outflow.

Official references: Tochka API overview and statement-method documentation (see external links in implementation research record). This provider profile is based on public documentation, not a live account test.

### 16.1. Proposed first adapter boundary

1. Start with a single-company internal integration, subject to owner confirmation. The bank documentation describes JWT for an integration for personal use and OAuth 2.0 for a service integrating multiple Tochka customers. Do not select OAuth or multi-tenant onboarding unless KEY OS scope changes.
2. Request only `ReadStatements` and the minimum account/statement read scopes required by the actual methods. Do not request payment creation, payment signing, bulk payment, SBP refund or other execution permissions.
3. Treat statement generation as asynchronous. Persist the provider statement ID, requested period, account identity, retrieval timestamps and adapter version; retrieve promptly within the documented 24-hour availability window.
4. Preserve both `amount` and `amountNat` as separate source fields. Use `amount` with the account currency for movement matching. Do not use `amountNat` for consolidated reporting until an owner-approved FX policy defines rate source, date and rounding.
5. Map `creditDebitIndicator=credit` to candidate inflow and `debit` to candidate outflow only after checking the exact response schema and transaction status. Do not ingest non-final/pending/authorized transactions as cash.
6. Do not assume `transactionTypeCode` is a payment order in every case; the bank documentation notes that a memorial order may represent a transfer still progressing through bank statuses. Keep bank transaction type/status as source evidence and do not infer settlement prematurely.
7. Do not use webhooks as a replacement for statements. If later approved, they may be a notification/refresh trigger; the statement remains the authoritative source for period opening/closing controls and booked transactions.
8. Keep the existing manual redacted sample path as a schema-validation fallback. A real sample must be supplied through an approved secure channel, never committed to Git.

### 16.2. Open owner confirmations specific to Tochka

- Confirm this is the bank holding the agency operating account and identify the account alias/currency; do not put account numbers or tokens in Git.
- Confirm whether KEY OS should use an internal JWT integration for this one company or whether multi-customer OAuth is genuinely required.
- Approve the exact read-only scopes and the secret-management location before implementation.
- Confirm the statement period/date fields and how the bank's booking date/value date map to canonical `movement_date`.
- Approve secure storage/retention, role separation, exception closure and append-only statement-line provenance as defined in §15.

### 16.3. Execution boundary

This is a provider-specific design profile only. No API credentials were requested or stored; no connection, statement request, sample download, parser, adapter, webhook, schema, migration, endpoint, UI or runtime change was made. Payment-creation/signing capabilities documented by the bank are explicitly out of scope for KEY OS.


## 16.3. Owner-confirmed initial account scope — one account

**Owner decision:** The first KEY OS bank integration is intended for **one Tochka Bank settlement account**. This confirms a single-account first release, not a multi-account or multi-company banking platform.

Initial adapter constraints:
1. Bind the integration to one explicitly configured Tochka `accountId` and one corresponding KEY OS finance account alias/currency. The binding must be reviewed before activation; do not infer it from the first imported statement.
2. Do not expose an account switcher, account discovery workflow, multi-account import orchestration or multi-tenant customer onboarding in the first slice.
3. Keep provider account identity, legal account owner/company identity, KEY OS account alias and currency as distinct validated configuration fields. The owner has confirmed one account, but the exact account ID, legal owner identity and currency have not been supplied; those remain activation prerequisites.
4. Use only the provider authorization flow supported for the confirmed account-owner/use-case. A one-account scope removes the need for multi-customer OAuth onboarding, but does not by itself prove which authentication mode Tochka will issue for this legal owner. JWT remains a candidate only if the official provider flow confirms it is valid for this integration.
5. Request statement-read permissions only. No payment creation, signing, transfer, refund, or write scopes.
6. Preserve a forward-compatible provider/account namespace in source identities so later accounts can be added without changing existing movement IDs or duplicating the cash ledger. Multi-account support is a later owner-approved phase.

**Still not approved:** exact account selection/ID, legal account owner details, currency, authentication mode, credential storage, sample statement, secure storage provider, and permission separation. This owner decision does not authorize connection, credentials, ingestion code, schema, migration or runtime activation.



## 17. WP-0.4cf — Tochka adapter scaffold in Event Core (2026-12-13)

Implemented a disabled-by-default `createTochkaBankStatementAdapter` in the isolated Event Core candidate and composed it into `createFirstSliceCrmRuntime().bankIntegrations.tochka`. This is a genuine adapter boundary, not a live bank connection.

The scaffold:
- fixes the initial scope to one configured Tochka `accountId`;
- defines the asynchronous transport seam (`initStatement`, `getStatement`) corresponding to the provider statement lifecycle;
- strictly validates statement ID, configured account identity, final `Ready` status, statement currency, opening/closing balances, unique provider transaction IDs, booking/value dates, positive decimal amounts, direction and transaction currency;
- normalizes source transaction identity as `tochka:<accountId>:<transactionId>` and retains booking date and value date separately;
- preserves `amount` and `amountNat` separately; `amountNat` is source-reference-only pending approved FX policy;
- labels every normalized row `import_candidate_not_reconciled` and returns `cashMovementCreated=false`; no DB writes, canonical movement creation, reconciliation, file storage or payment methods exist;
- exposes status as `awaiting_account_and_api_transport` until exact account ID and API transport are supplied.

The transport does not yet implement HTTP endpoints, JWT/token acquisition, secret storage, retries/rate limits or exact raw-Tochka-JSON mapping. Those remain API/auth integration tasks after account credentials and a safe secret store exist. The strict normalized envelope is an internal adapter contract, not a claim that raw provider JSON already matches it. Tests authored, NOT_RUN. No Actions, DB, migration, runtime deployment, live bank request or bank data handling.


## 18. WP-0.4cg — private immutable statement archive scaffold

Added a disabled-by-default S3-compatible archive adapter in the isolated Event Core candidate. It accepts bounded JSON bytes, derives opaque deterministic object keys from SHA-256(account ID, statement ID), requests server-side encryption and conditional create-only writes, records a content digest, and exposes only put/head/server-side read. It has no list, public URL, delete, overwrite, database, or finance-movement method. Event Core composes it as bankIntegrations.tochkaStatementArchive; no bucket, credentials or SDK are configured.

The storage design is documented in docs/finance/KEY_OS_BANK_STATEMENT_ARCHIVE_STORAGE_DESIGN_DRAFT_2026-12-13.md. Before enablement, owner/security must approve region/data residency, encryption/key ownership, private bucket and TLS policy, IAM denial of delete/overwrite, retention/Object Lock, backup/audit and credential separation. A deterministic key plus conditional write prevents silent replacement but does not prove authenticity. Append-only batch/line metadata and statement-line-to-movement provenance remain future schema work. Tests AUTHORED / NOT_RUN. No live object storage, raw bank data, DB, migration, import API, bank API, Actions, runtime deployment or payment operation.


## 19. WP-0.4ch — Tochka statement import pipeline

Added a read-only orchestration module in the isolated Event Core candidate. The Tochka transport can now preserve original response bytes alongside the normalized envelope; the pipeline requires those bytes and archives them before producing review candidates. It supports exact source-identity duplicate lookup and an injected exact-only movement matcher. A single exact movement candidate remains review-required; multiple candidates are ambiguous; no candidate remains unmatched. A decimal-safe statement balance check compares opening balance plus inflows less outflows with reported closing balance. Existing immutable archive conflicts stop processing for identity review. Results are in-memory only. No import-batch/line persistence, API endpoint, scheduler, raw Tochka JSON mapper, JWT, credentials, bank API or movement mutation was added. Tests AUTHORED / NOT_RUN.


WP-0.4ch runtime follow-up: Event Core composition now exposes explicit future injection points for the fixed Tochka account ID, read-only transport, private archive storage, exact identity lookup and exact movement matcher. Defaults remain disabled. No bank API client, credentials, DB persistence, reconciliation or deployment was introduced.


WP-0.4ch validation follow-up: pipeline validates the requested period, statement identity, account/currency, each line's source identity, currency, direction, booking/value dates and positive amount before archiving/matching. Statement opening and closing balances accept signed decimal values (overdraft/negative balances) and are calculated with integer micros, not floating-point arithmetic; transaction amounts remain strictly positive. This is source-level validation only; tests AUTHORED / NOT_RUN.


WP-0.4ch idempotency and enablement refinement: the pipeline is disabled unless both read-only exact lookup contracts are injected (provider source-identity duplicate lookup and canonical movement exact matcher). The archive adapter now handles a conditional-create conflict by reading only object metadata: identical SHA-256 content is treated as an idempotent retry; different or unverifiable content returns `TOCHKA_STATEMENT_ARCHIVE_IDENTITY_CONFLICT` and stops for manual identity review. Signed opening/closing balance fields are validated before archive write, so malformed balances cannot leave an artifact that looks like a completed import. This remains source-level only; no tests executed.


## WP-0.4ci — statement registry and append-only provenance draft

Created `docs/finance/KEY_OS_BANK_STATEMENT_REGISTRY_AND_PROVENANCE_SCHEMA_DRAFT_2026-12-13.md`. It defines immutable statement-import batch metadata, per-statement line occurrences, account-wide provider transaction identity handling for overlapping statements, and append-only movement provenance decisions. Provider identifiers are represented by deployment-keyed HMAC fingerprints; raw bank payload and counterparty/purpose fields remain in private archive storage. A provenance candidate/confirmation is not itself reconciliation and cannot alter a posted movement. Cardinality, HMAC lifecycle, account mapping, retention, access separation and review policy remain owner/security decisions. No migration or persistence implementation is approved.

Added `tochka-statement-registry-contract.mjs`, a pure metadata draft builder. It requires an injected fingerprint function, validates the prepared import and candidate references, emits version-1 immutable-shaped batch/line records and normalized line SHA-256, redacts raw provider identifiers, and explicitly returns `not_persisted` with no provenance links or cash/reconciliation changes. Tests are authored, NOT_RUN. No SQL migration, DB/repository writes, API, scheduler or runtime activation.


WP-0.4ci runtime composition follow-up: Event Core exposes the pure draft builder as `bankIntegrations.tochkaStatementRegistry.buildDraft`. No HMAC key is configured by default, no durable records are written, and bank import/reconciliation remain disabled.


WP-0.4cj: documented the persistence transaction contract, including sorted advisory locks, immutable batch/line/observation inserts, digest conflict semantics, rollback and candidate-only provenance. Added a pure non-executable transaction-plan builder and a `.sql.draft` artifact outside migration discovery. Fingerprint key version is explicit; key rotation and cross-version identity remain unresolved. Tests AUTHORED / NOT_RUN. No database writer, migration, endpoint or runtime activation.


WP-0.4cj integrity follow-through: the pure transaction planner revalidates the batch and every line, recomputes normalized line SHA-256 against the keyed provider transaction fingerprint, checks account/key-version/currency consistency and UUID candidate references, and rejects actor mismatch or pre-confirmed provenance. Tests added for tampered digest and immutable draft cases; AUTHORED / NOT_RUN.


## 20. Working Product First priority correction — WP-0.4ck

WP-0.4ck pauses further bank statement persistence infrastructure after WP-0.4cj. The product is an agency operating system with management finance control, not a banking system. Current Local Admin finance UI, Event Core finance repository/read model/routes and campaign financial components are retained as the working foundation. Priority is P0 daily finance usability and correct balances/cash-flow/obligations/agent compensation, P1 minimal one-account read-only Tochka import with manual exceptions, and P2 governed P&L/ROMI/budget/forecast. Root CFO Cockpit is not assumed integrated. Statement registry writer, migration 080, HMAC lifecycle and extended provenance are parked. Payment/transfer UI wording clarifies that KEY OS only records already executed bank/cash movements. Test AUTHORED / NOT_RUN; no runtime/DB/migration/browser/bank/storage acceptance. Product remains INTERNAL_ONLY / NOT_RELEASE_READY.


## Current-main availability and bank-import execution boundary — 2026-12-24

The WP-0.4cf through WP-0.4cj sections above record source scaffolding and draft-only artifacts from a historical candidate branch. WP-0.4ck's statement that a current Local Admin Finance UI and Event Core Finance routes are retained as the working foundation is **not true of current main**.

- Current Event Core `first-slice-crm-runtime.mjs` blob `c86e4663618bb48519ed4fb0397c5236093d2d3e` does not compose Finance or bank-import modules; `crm-http.mjs` blob `78342539c6dfb989189b54251260a24f052ea433` has no Finance/bank-import route family.
- Current Local Admin BFF `event-core-auth-proxy.mjs` blob `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da` has no Finance route allowlist; current `public/app.js` blob `6d307723149e45587b94b9a38478612254d819e3` has no Finance workspace.
- The Tochka adapter/import pipeline and registry planner remain source/draft artifacts. The registry SQL is a `.sql.draft` under `sql/deferred/pr154/drafts/`, not an active migration; the current active manifest remains 001–025. No durable statement batch/line records, provider import route, scheduler or operational bank connection is accepted.
- The pure registry draft builder explicitly returns `not_persisted`; it does not create provenance links or change cash/reconciliation state. No HMAC key lifecycle or persistent writer is configured.
- The root CFO Cockpit remains isolated and is not connected to Event Core Finance. No real bank statement, credential, provider account or payment capability is approved.

**Correct current-main status:** bank statement import = **SOURCE / DRAFT ARTIFACTS ONLY / NOT PERSISTED / NOT MOUNTED / NOT ACCEPTED**. WP-0.4ck's priority text remains historical owner direction, not a current operational Finance UI or route inventory. Product remains `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

No bank, storage, database, migration, test, Actions, runtime, browser, payment or deployment operation was performed. No schema, source, route, credential or financial record changed.

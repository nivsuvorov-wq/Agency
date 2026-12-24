# KEY OS — карта финансовых источников, таблиц, репозиториев и API

**Пакет:** WP-0.4bz  
**Версия:** 0.1  
**Дата:** 2026-12-13  
**Статус:** STATIC SOURCE INVENTORY / DESIGN INPUT / NOT A PRODUCTION READINESS CERTIFICATION  
**Репозиторий:** `nivsuvorov-wq/Agency`  
**Ветка:** `feature/key-os-phase2-won-milestone-ui`  
**Исходный HEAD на момент инвентаризации:** `8512df7aff507a84615f8cbaefe72b48ea88128b`

## 1. Назначение и границы

Документ фиксирует фактическую карту финансового контура по чтению candidate source:
- canonical tables и миграции;
- Event Core repositories/read models;
- HTTP endpoints;
- Local Admin BFF allowlist;
- маркетинговые и агентские связи;
- разрывы между существующей реализацией и целевым unified journal.

Это статическая инвентаризация конкретных просмотренных файлов isolated candidate tree, не подтверждение production deployment, runtime wiring, применённых миграций или полноты всего репозитория. Непросмотренные frontend screens, route composition, migrations outside listed paths and DB state не считаются проверенными.

Никаких source/API/schema/UI изменений этот пакет не выполняет.

## 2. Архитектурная карта верхнего уровня

```text
CRM / key_deals / key_leads / key_users
              |
              +--> commission basis + evidence
              |        |
              |        +--> reconciled commission_receipt movement
              |                    |
              |                    +--> agent allocation (deal-level)
              |                    +--> agent compensation read model
              |
              +--> key_finance_expenses (planned/accrued)
              |        |
              |        +--> expense_payment movement(s)
              |
              +--> key_marketing_campaigns
              |        |
              |        +--> reviewed exact UTM mapping --> lead cohort --> deal
              |        +--> key_marketing_spend_entries
              |                    |
              |                    +--> spend-to-expense allocation
              |                                |
              |                                +--> key_finance_expenses
              |                                            |
              |                                            +--> reconciled expense payment
              |
              +--> key_finance_accounts
              |        |
              |        +--> account-linked movements / transfer pairs
              |
              +--> key_finance_movements
                       |
                       +--> one-way reconciliation + evidence
                       +--> CFO / cash / deal / agent read models

Future / not yet present in inspected paths:
  bank statement batches + staged lines + provenance
  immutable approved agent month-close snapshots
  canonical agent-compensation obligation + settlement allocation
  unified journal projection + entity timelines
  approved P&L recognition / campaign attribution / FX policies
  budgets and forecast snapshots connected to journal
```

**Главный принцип:** `key_finance_movements` — канонический регистр фактических денежных движений. Journal — будущая read-only проекция source IDs и событий, не новая таблица-копия и не платёжная система.

## 3. Таблицы и миграции — фактически найденные источники

Пути ниже относятся к:
`candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/`.

| Таблица | Миграция | Назначение / связи | Граница |
|---|---|---|---|
| `key_finance_commission_bases` | `012_finance_core.sql` | Один commission basis на deal; currency, expected commission, confirmation, partner terms/version, DDU/ACT dates | Не банковское поступление и не признанная P&L выручка |
| `key_finance_commission_basis_evidence` | `012_finance_core.sql` | Связь commission basis с CRM attachment | Доказательство проверяется через attachment state/scan/checksum и revocation |
| `key_finance_commission_basis_evidence_revocations` | `012_finance_core.sql` | Отзыв evidence link с audit/idempotency | Не удаляет исходное вложение |
| `key_finance_expenses` | `012_finance_core.sql` | Planned/accrued expense, amount/currency, cost class, deal link, evidence, due/incurred/planned dates | Сейчас expense-specific; целевой общий obligation register ещё не реализован |
| `key_finance_movements` | `012_finance_core.sql` | Денежные inflow/outflow; deal/expense/agent/account links; reconciliation metadata; transfer group | Не obligation, не accrual, не P&L event |
| `key_finance_agent_commission_allocations` | `028_agent_commission_allocations.sql` | Deal → agent + rate + currency | Deal-level allocation, не approved month-close snapshot |
| `key_finance_accounts` | `061_finance_accounts_transfers.sql` | Account ref, display name, currency, evidence-backed opening balance | Нет statement import / bank transaction IDs |
| `key_marketing_spend_entries` | `027_marketing_spend_ledger.sql` | Recorded marketing spend, source/channel/campaign, amount/currency/date | Не доказательство оплаты |
| `key_marketing_campaigns` | `078_marketing_campaign_identity.sql` | Canonical campaign identity | Campaign master |
| `key_marketing_campaign_external_ids` | `078_marketing_campaign_identity.sql` | External platform identifiers → canonical campaign | Не UTM attribution |
| `key_marketing_campaign_utm_mappings` | `079_marketing_utm_campaign_review_mapping.sql` | Exact reviewed UTM tuple → campaign, effective-dated | Не first/last/multi-touch attribution |
| `key_marketing_spend_expense_allocations` | `077_marketing_spend_expense_allocations.sql` | Marketing spend → canonical expense allocation | Не payment; не второй payable ledger |
| `key_audit_events` | Shared audit infrastructure | Actor, event type, entity, before/after, request ID, timestamp | Audit history, не финансовый ledger |

Вспомогательные CRM tables, на которые ссылаются финансовые модели:
- `key_deals`, `key_leads`, `key_contacts`, `key_users`;
- `key_crm_attachments`;
- `key_deal_lifecycle_events`;
- campaign/marketing source tables above.

### 3.1. Денежные и бизнес-связи

- Commission basis: `key_finance_commission_bases.deal_id → key_deals.id` (unique).
- Receipt movement: `key_finance_movements.deal_id → key_deals.id`; `movement_type='commission_receipt'`.
- Expense: `key_finance_expenses.deal_id → key_deals.id` for direct deal costs; overhead has no deal.
- Expense payment: `key_finance_movements.expense_id → key_finance_expenses.id`; `movement_type='expense_payment'`.
- Agent allocation: `key_finance_agent_commission_allocations.deal_id → key_deals.id`; agent is `key_users.id`.
- Agent payout: `key_finance_movements.agent_id`, `compensation_month`, and currently also deal-specific in repository/API contract.
- Account: `key_finance_movements.account_ref → key_finance_accounts.account_ref` logically; migration validates account currency and transfer account references.
- Internal transfer: two immutable movement rows sharing `transfer_group_id`, opposite directions, equal amount/currency, different accounts; both sides required.
- Marketing: `key_marketing_spend_entries.campaign_id → key_marketing_campaigns.id`; allocation links spend entry to `key_finance_expenses.id`.
- Campaign attribution: exact reviewed UTM tuple maps to campaign; analytics connects campaign cohort leads to deals.

No statement import batch/line, bank transaction ID, obligation settlement allocation, approved month-close snapshot, journal item, revenue-recognition event, or campaign attribution event table was found in the reviewed SQL paths.

## 4. Event Core repositories and read models

Paths are under:
`candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/`.

| File / factory | Main responsibilities | Current source entities |
|---|---|---|
| `finance-repository.mjs` / `createFinanceRepository` | Write commission basis/evidence, agent commission allocation, expenses, accounts, movements, internal transfers, one-way reconciliation | Finance tables + CRM attachment/deal/user |
| `finance-read-model.mjs` / `createFinanceReadModel` | Overview, CFO snapshot, agent list, deal finance, agent compensation, monthly summary, expenses, account balances, movement history, unreconciled queue | Finance tables + CRM deals/users/contacts |
| `crm-marketing-campaign-repository.mjs` | Campaign list/create, external IDs, observed UTM, reviewed UTM mappings | Campaign/UTM tables + leads |
| `crm-marketing-spend-repository.mjs` | Record/list marketing spend; allocate spend to canonical expense; show payment totals | Spend, spend-expense allocations, expenses, movements |
| `crm-marketing-analytics-repository.mjs` | Campaign funnel and financial component read model; contribution/ROMI blockers | Leads, lifecycle events, deals, campaigns, UTM, spend, expense, movements, agent allocations |

### 4.1. Finance write boundary

`finance-repository.mjs` owns write operations:
- `recordCommissionBasis`;
- `addCommissionBasisEvidence`;
- `revokeCommissionBasisEvidence`;
- `recordAgentCommissionAllocation`;
- `recordExpense`;
- `createAccount`;
- `recordMovement`;
- `recordInternalTransfer`;
- `reconcileMovement`.

The repository uses transaction/idempotency handling and audit records. `reconcileMovement` changes the existing movement's reconciliation metadata and evidence; it does not represent a new bank import subsystem.

The current candidate SQL still has legacy `commission_refund` / `reversal_of_id` columns and checks in migration 012. Later policy/migration packages in the project constrain new operations and retain legacy history. Do not infer the effective production schema from this initial migration alone; inspect the full migration chain before any implementation.

### 4.2. Finance read boundary

`finance-read-model.mjs` methods:
- `getOverview`: movements grouped by currency/direction/reconciliation status; expenses by currency/status/cost class; commission basis confirmation/evidence groups.
- `getCfoSnapshot`: exports agents, deals, movements and expenses (schema v1; optional agents were added later in the chain).
- `listAgents`: canonical `key_users.id` for current agents and historical finance payees.
- `listDeals` / `getDealFinance`: deal-level finance and evidence.
- `listAgentCompensation` / `listAgentCompensationSummary`: deal-based commission shares and payout/movement summaries.
- `listExpenses`: expense register plus registered/reconciled/pending payments and outstanding.
- `getAccountBalances`: opening balance + eligible reconciled movements, with unallocated movements separately.
- `listMovements`: movement register with filters.
- `listUnreconciledMovements`: reconciliation queue.

### 4.3. Marketing repositories

- Campaign repository maintains canonical campaign identity and reviewed exact UTM mapping.
- Spend repository maintains marketing spend and append-only allocation to canonical expense.
- Analytics repository joins campaign cohort → leads → deals → reconciled commission receipts, accrued direct costs, derived agent share, and reconciled marketing payment components.
- Contribution margin and ROMI are still `not_calculated` under the current owner-approval gates.

## 5. HTTP API inventory — Event Core

File:
`apps/event-core/server/src/crm-http.mjs`, handler `createCrmHttpHandler`.

The following handlers were found by static source inspection:

| Endpoint | Method | Read/write owner | Purpose |
|---|---|---|---|
| `/api/crm/finance/overview` | GET | financeReadModel | Summary by movement/expense/commission basis |
| `/api/crm/finance/cfo-snapshot` | GET | financeReadModel | CFO register snapshot |
| `/api/crm/finance/agents` | GET | financeReadModel | Canonical agent identities |
| `/api/crm/finance/deals` | GET | financeReadModel | Finance deal list |
| `/api/crm/finance/deals/:id` | GET | financeReadModel | Deal financial detail |
| `/api/crm/finance/expenses` | GET / POST | read model / repository | Expense register and expense accrual/plan records |
| `/api/crm/finance/expenses/:id/payments` | POST | financeRepository | Record expense-payment movement |
| `/api/crm/finance/agent-compensation` | GET | financeReadModel | Agent compensation view |
| `/api/crm/finance/agent-compensation/summary` | GET | financeReadModel | Period summary |
| `/api/crm/finance/agent-compensation/allocations` | POST | financeRepository | Deal-level agent rate allocation |
| `/api/crm/finance/agent-compensation/payouts` | POST | financeRepository | Record agent payout movement |
| `/api/crm/finance/commission-bases` | POST | financeRepository | Record expected commission basis |
| `/api/crm/finance/commission-basis-evidence/add` | POST | financeRepository | Attach commission evidence |
| `/api/crm/finance/commission-basis-evidence/revoke` | POST | financeRepository | Revoke evidence link |
| `/api/crm/finance/movements` | POST | financeRepository | Record a movement |
| `/api/crm/finance/movements/reconcile` | POST | financeRepository | One-way reconciliation |
| `/api/crm/finance/movements/history` | GET | financeReadModel | Filtered movement history |
| `/api/crm/finance/unreconciled-movements` | GET | financeReadModel | Unreconciled queue |
| `/api/crm/finance/accounts` | GET / POST | read model/repository | Account register and opening balance |
| `/api/crm/finance/accounts/balances` | GET | financeReadModel | Account balances as-of date |
| `/api/crm/finance/transfers` | POST | financeRepository | Paired internal transfer |
| `/api/crm/analytics/marketing` | GET | marketingAnalyticsRepository | Campaign performance components |
| `/api/crm/marketing/campaigns` | GET / POST | marketingCampaignRepository | Campaign registry |
| `/api/crm/marketing/campaigns/utm-observations` | GET | marketingCampaignRepository | Observed UTM tuples |
| `/api/crm/marketing/campaigns/utm-mappings` | GET / POST | marketingCampaignRepository | Reviewed exact mapping |
| `/api/crm/marketing/spend` | GET / POST | marketingSpendRepository | Marketing spend register |
| `/api/crm/marketing/spend/:id/expense-allocations` | POST | marketingSpendRepository | Allocate spend to canonical expense |

Mutation endpoints in Event Core apply manager/action checks and mutation-request verification in the inspected handlers. Read endpoints call finance/marketing read authorization. This table describes handler contracts, not actual user-visible availability through every client.

## 6. Local Admin BFF allowlist comparison

File:
`apps/local-admin/src/event-core-auth-proxy.mjs`.

The inspected allowlist includes a subset of finance and marketing routes. Important mismatches to resolve before a future unified journal UI is connected:

1. Event Core has `GET /api/crm/finance/accounts/balances`; the inspected BFF allowlist does not include it.
2. Event Core has `GET /api/crm/finance/movements/history`; the inspected BFF allowlist does not include it.
3. Event Core has `GET/POST /api/crm/finance/accounts` and `POST /api/crm/finance/transfers`; the inspected BFF allowlist does not include these paths.
4. Event Core has `POST /api/crm/marketing/spend`; the inspected BFF allowlist exposes GET only.
5. The inspected BFF allowlist still contains `POST /api/crm/finance/agent-compensation/payout-reversals`, while the inspected current `crm-http.mjs` handler inventory does not expose a matching route. This is a stale/legacy allowlist entry requiring explicit cleanup and regression coverage under the no-reversal policy; it is not permission to reintroduce a reversal command.
6. Both duplicated allowlist sections in the proxy file must be reconciled together; changing only one would leave inconsistent routing behavior.

These are source-level discrepancies only. No BFF route was changed in this package.

## 7. Data and reporting gaps that block a unified journal

### 7.1. Cross-register journal

Not found:
- common read-only journal projection;
- stable source event identity and event layer/basis contract;
- cross-entity provenance graph;
- cursor-paginated timeline API;
- unified completeness/quality response across source repositories.

### 7.2. Deal 360

Current `getDealFinance` returns commission basis/evidence, expenses linked by deal, and movements linked by deal or those expenses. It does not provide a complete graph for campaign attribution, campaign spend allocations, agent month-close/obligation, all payout allocations, bank statement evidence, or company-wide overhead.

### 7.3. Agent compensation

Current repository/API remains deal-centric:
- agent allocation is one row per deal;
- payout route requires `dealId` and uses `key_finance_movements`;
- current read model calculates a deal-level rate share from reconciled receipts;
- no approved immutable agent month-close snapshot or canonical agent-compensation obligation/settlement allocation is exposed by the inspected paths.

This does not satisfy the planned monthly compensation lifecycle by itself. Do not fabricate a deal ID for a monthly obligation or payout.

### 7.4. Marketing and campaign

Campaign analytics already returns separated campaign/currency components. However:
- reviewed UTM cohort mapping is not an approved multi-touch attribution model;
- agent share derived from a deal rate is not final month-close compensation;
- campaign contribution and ROMI are correctly blocked until recognition, attribution, agent compensation, cost completeness, period maturity and FX policies are approved;
- shared marketing and overhead remain unallocated without an approved driver.

### 7.5. CFO snapshot / date and completeness semantics

Static review identified important limitations:
- `getOverview` explicitly reports commission basis totals as an all-deals snapshot, not filtered by movement/expense period.
- `getCfoSnapshot` accepts from/to/asOf and currency, but the inspected query blocks for agents/deals/movements/expenses are not uniformly period/as-of filtered; it has a fixed 20,000-row cap and returns `tooLarge` rather than cursor pagination.
- The snapshot's `opening_balance` is null; it is not a bank balance statement.
- Account balance model depends on the existing evidence-backed non-null opening balance in `key_finance_accounts`; the target policy for unknown opening balance needs a migration/model decision before statement import.
- The expense read model exposes registered paid total, reconciled paid total, pending payment total and outstanding as separate fields; downstream journal must not silently collapse these into one settled balance.
- Agent compensation read model includes pending payout movements in some registered-paid aggregates; any final payable/outstanding calculation must use the approved month-close + valid reconciled settlement allocation, not infer from that legacy view.

### 7.6. Bank statement import

No statement batch/line/provenance tables, provider transaction ID constraints, file hash registry, statement completeness API or bank parser was found in the inspected source paths. See bank statement design draft.

### 7.7. P&L / margin / ROMI

No approved revenue recognition event or complete management P&L projection is present in the inspected paths. Cash receipt is not automatically recognized revenue. Keep contribution margin, operating profit and ROMI `not_calculated` until owner-approved policy and complete evidence.

## 8. Proposed integration architecture — no new duplicate ledger

1. Keep all existing domain repositories as canonical writers.
2. Add a dedicated read-only `financial-journal-query` module only after owner approval; it composes domain read models/source queries and returns stable source references, not copied mutable records.
3. Keep journal projection versioned and cursor-paginated; do not materialize duplicate amounts/statuses into a new mutable table.
4. Expose one Event Core GET endpoint after authorization design; Local Admin BFF allowlist must be updated in lockstep.
5. Every linked object must be independently authorized server-side before returning amount, name, bank evidence or compensation data.
6. Add typed source references and completeness reasons. Missing source collection or truncated data must be visible, not interpreted as zero.
7. Implement Deal 360 and CFO overview first; campaign, agent, obligation and bank-account timelines only after their canonical lifecycle/provenance models exist.
8. Keep commands in owning repositories; journal endpoint is read-only and cannot create, edit, approve, reconcile, allocate or pay.

## 9. Recommended implementation order after approval

**Gate A — semantics and owner approvals**
- approve journal-as-projection definition;
- approve first-release screens and data scope;
- approve effective-date/basis/as-of contracts;
- approve access matrix and export rules.

**Gate B — close existing source gaps**
- resolve BFF allowlist mismatches and stale payout-reversal rule;
- define canonical agent month-close and obligation/settlement models;
- approve unknown opening-balance representation and bank statement provenance;
- approve campaign attribution, revenue recognition, overhead and FX policy.

**Gate C — read-only journal**
- implement source identity registry and normalized journal item contract;
- compose Deal/CFO read model with stable pagination;
- add completeness and no-double-count controls;
- connect Local Admin through explicit allowlist.

**Gate D — entity timelines**
- Deal 360;
- CFO overview;
- Agent 360 after month-close/obligation approval;
- Campaign 360 after attribution and cost policy;
- Bank Account timeline after statement import/reconciliation.

**Gate E — controlled verification**
- author regression tests for joins, access isolation, duplicate prevention, date/basis separation and currency aggregation;
- tests remain `AUTHORED / NOT_RUN` until explicit run approval;
- separate approval required for migrations, database, runtime, browser, deployment and real bank data.

## 10. Explicit non-goals and invariants

- No new duplicate financial ledger or generic event store.
- No payment execution or bank credential integration.
- No modification, deletion, cancellation, refund, reversal or overwrite of a posted movement.
- No overwriting of original reconciliation evidence.
- No automatic fuzzy matching or inferred financial relationships.
- No automatic agent debt.
- No cross-currency totals without approved FX.
- No cash-to-profit substitution.
- No ROMI/contribution margin until owner-approved policies and evidence gates are met.
- No tests, GitHub Actions, SQL execution, PostgreSQL, migration, server, browser, runtime, deployment or real bank statement import performed in WP-0.4bz.


## Current-main reconciliation — 2026-12-24

The original inventory above was captured from `feature/key-os-phase2-won-milestone-ui` at HEAD `8512df7aff507a84615f8cbaefe72b48ea88128b`. Its listed finance/marketing HTTP routes, BFF forwarding and UI references are **not evidence of current-main runtime availability**.

Direct current-main recheck against:
- `KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md` §§4.8–4.11 and its current-main reconciliation;
- `first-slice-crm-runtime.mjs` blob `c86e4663618bb48519ed4fb0397c5236093d2d3e`;
- `crm-http.mjs` blob `78342539c6dfb989189b54251260a24f052ea433`;
- Local Admin BFF `event-core-auth-proxy.mjs` blob `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da`;

confirms:

1. Current first-slice runtime does not compose `createFinanceRepository`, `createFinanceReadModel`, marketing repositories, sales analytics or KPI repositories.
2. Current CRM HTTP handler has no finance, marketing, analytics or KPI route families.
3. Current Local Admin BFF allowlist does not expose the finance/marketing route families described in the historical branch snapshot.
4. Finance schema/repository/read-model source remains present, but not mounted in the current first-slice application. Marketing and analytics modules likewise remain source-only/partial and do not form an accepted campaign → lead → reconciled receipt → ROMI path.
5. Root CFO Cockpit is a separate isolated application/kernel and is not connected to the Event Core ledger or live agency data.

**Correct current-main status:** FINANCE CORE = SOURCE + SCHEMA PRIMITIVES / NOT MOUNTED; MARKETING = SOURCE ONLY / NOT END-TO-END; SALES ANALYTICS/KPI = SOURCE ONLY / NOT MOUNTED; CFO COCKPIT = ISOLATED / NOT LEDGER-CONNECTED. The route tables above remain historical candidate-source documentation, not current API contracts.

No route, UI, repository composition, SQL, migration, ledger, financial data, test, Actions, runtime, browser or deployment was changed or executed.

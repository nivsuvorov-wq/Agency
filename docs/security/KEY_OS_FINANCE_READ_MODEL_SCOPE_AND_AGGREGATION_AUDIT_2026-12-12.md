# KEY OS — Finance read-model scope and aggregation audit

**Date:** 2026-12-12  
**Branch:** \`feature/key-os-phase2-won-milestone-ui\`  
**Status:** STATIC SQL / UI PROJECTION TRACE  
**Product:** \`INTERNAL_ONLY\`

## 1. Evidence

- Finance read model \`finance-read-model.mjs\`: \`9dffb12d7c3738e34a74d848c84eaee511cfa81a\`.
- Event Core HTTP adapter \`crm-http.mjs\`: \`cecc871419edb29c2d40a892471c4c13aee14c93\`.
- Runtime composition \`first-slice-crm-runtime.mjs\`: \`159b82f3a8dc46e4f16caac1b4a9e96deae5d73c\`.
- Local Admin \`public/app.js\`: \`a7461fd8f06150096c36c814623e885009e70962\`.
- Existing \`tests/finance-read-model.test.mjs\`: \`147a2438782dccee62582264225efe61190564e4\` (authored, NOT_RUN).

## 2. Authorization and consistency

- Read model requires explicit injected policies; it does not grant role visibility itself.
- Runtime composition's \`authorizeReadFinance\` rejects non-managers and calls named \`finance.read\` authorization.
- Deal-specific finance policy is separately injected and currently manager-only.
- Each read operation uses \`BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY\`, active actor check, policy check and transaction rollback on denial/error.
- Finance HTTP routes also enforce manager role on overview, deal picker, expenses, compensation and reconciliation queue. The read repository repeats the policy check.
- No agent-facing finance read path was identified in this first-slice UI.

## 3. Aggregate semantics confirmed

- Overview groups movements by currency, direction and reconciliation state; expenses by currency/status/cost class; commission basis totals by currency/confirmation state.
- The overview's commission basis aggregation is intentionally a current all-deals snapshot and is not filtered by the requested movement/expense date period. The read model includes a limitation string explaining this.
- Overview explicitly states it is not a cash balance (no opening balances), unreconciled movements are not verified bank cash, expected commission is not received cash, and this is not statutory P&L/tax/accounting.
- Compensation earned uses reconciled commission receipts less reconciled refunds and the canonical per-deal agent allocation. Payouts reduce available balance immediately, including unreconciled payouts, reserving the amount against duplicate payment.
- Monthly compensation uses movement date for commission receipt/refund and selected compensation month for payout. Currency remains separated.
- Expense outstanding subtracts all registered expense-payment movements; this reserves amounts once payment is entered, before bank reconciliation.
- Refund reconciliation has a repository guard to prevent reconciled refunds from reducing agent-earned commission below amounts already paid.

## 4. UI projection and pagination gaps

### FIN-READ-UI-01 / P1 — API limitations are not rendered

The overview returns \`report.limitations\`, but Local Admin does not render this array. Static helper text explains some caveats, but the UI does not clearly surface that commission basis totals are all-deals/current snapshot while the heading shows a selected period. This can make the commission table appear period-filtered when it is not.

**Acceptance:** render the limitation/caveat text near the relevant finance tables and label commission basis as an all-time/current snapshot.

### FIN-READ-UI-02 / P1 — capped lists can silently omit records

Current UI loads:
- reconciliation queue: limit 100;
- expenses: limit 200;
- agent compensation/deal register: limit 200;
- deal picker: Event Core route hardcodes limit 200;
- payout history: read model independently returns latest 200.

The corresponding UI does not send offsets or expose next-page controls. The read model/HTTP responses do not provide a complete count/hasMore signal for all these lists. At or above these caps, older records may be absent from the workspace and deal pickers without an explicit truncation indicator.

**Acceptance:** add cursor/offset pagination and total/hasMore metadata, or explicitly surface a capped/truncated state and provide a safe search path for selecting older deals. Do not silently treat loaded row count as total count.

### FIN-READ-UI-03 / P1 — deal-specific read method is not exposed

\`financeReadModel.getDealFinance\` exists and has a separate deal-read policy, but no matching \`/api/crm/finance/deals/:dealId\` route was found in \`crm-http.mjs\`. No Local Admin caller was found. Decide whether this is intentionally unused code or a missing required deal-finance detail capability; do not expose it without an explicit UI requirement and authorization contract.

### FIN-READ-UI-04 / P1 — totals and period labels need clear separation

The compensation summary returns period-filtered monthly rows plus a separate all-time/current totals aggregation. The UI displays both, with a static hint for cumulative totals. Keep this distinction explicit in labels and tests; do not sum monthly rows as if they were all-time totals.

## 5. Existing tests and coverage boundaries

Existing finance read-model unit tests cover:
- transaction-capable pool and explicit policies;
- invalid dates/pagination rejected before DB access;
- repeatable-read read-only snapshot;
- denial/rollback behavior;
- deal finance includes expense-linked movements;
- bounded unreconciled pagination.

The test file does not establish real PostgreSQL query semantics, production-scale cardinality, UI pagination or end-to-end rendering. Tests are authored, **NOT_RUN**.

## 6. Follow-up IDs

1. FIN-READ-UI-01 / P1 — render finance caveats and all-time commission snapshot semantics.
2. FIN-READ-UI-02 / P1 — pagination/truncation for reconciliation, expenses, deal picker, compensation and payout history.
3. FIN-READ-UI-03 / P1 policy decision — decide whether deal-specific finance detail endpoint is required.
4. FIN-READ-UI-04 / P1 — preserve period-vs-cumulative distinction in labels and tests.
5. FIN-READ-ACCEPT-01 / P0 acceptance — PostgreSQL aggregate, refund/payout race, large dataset and browser acceptance remain NOT_RUN.

## 7. Verification boundaries

- Static SQL and UI projection review only.
- Existing tests: authored, **NOT_RUN**.
- No CI/GitHub Actions launched or rerun.
- No PostgreSQL, migrations, browser acceptance, deployment or real data.
- No claim of production readiness or runtime acceptance.

## 8. Finance UI capped-list and caveat visibility follow-up — 2026-12-12

**Status:** `SOURCE_FIXED / STATIC_SOURCE_CHECKED / RUNTIME_NOT_VERIFIED`.

The Local Admin finance panel now derives cap indicators for the existing response limits (100 reconciliation items; up to 200 expenses, deal-picker entries, compensation rows and payout-history rows). When a returned list reaches its configured cap, the UI warns that the list may be incomplete and that next-page loading is not yet available. The reconciliation queue no longer describes an empty rendered list as proof that all receipts are reconciled when the returned list is at its cap. The UI also renders the read model's `report.limitations` and explicitly labels commission-basis totals as a current all-deals snapshot rather than a selected-period total.

Changed source: `apps/local-admin/public/app.js` blob `1ba3ae38213b07dd5baf58a32bb1a7002498ea2d`; commit `ad8f827e682979a9eb653b24e86e1cd0565a1e0e`.

This is a visibility/safety improvement, not pagination. At-cap lists can still omit older records, and there is no count/hasMore signal. No automated test was added or run for this UI-only change. No CI, PostgreSQL, browser acceptance, migration or deployment was performed. FIN-READ-UI-02 remains open for actual pagination and safe selection of older deals; FIN-READ-ACCEPT-01 remains NOT_RUN.

## 9. Finance register pagination — source implementation — 2026-12-12

Implemented bounded offset pagination with a one-row lookahead for the manager finance deal picker, unreconciled movement queue, expenses, agent-compensation register and payout history. Read-model responses expose `limit`, `offset`, and collection-specific `hasMore` flags; lookahead rows are removed from returned items. Compensation and payout history have independent continuation flags while sharing the existing endpoint and read snapshot.

Event Core now accepts only unique `limit` and `offset` query keys on `GET /api/crm/finance/deals`, validates integer bounds (limit 1–200; offset 0–100000), and forwards the values to the read model. Local Admin BFF allowlist now permits exactly those two query keys. Finance UI initializes each list at offset zero, appends requested pages, and renders per-list “load more” controls. The deal-picker page is shared by the existing finance forms; no separate search endpoint or deal-finance detail endpoint was introduced.

Regression coverage was authored for stable deal pagination, lookahead-row exclusion, expenses/reconciliation pagination, independent compensation/payout continuation, Event Core query validation/forwarding and BFF allowlist forwarding/rejection. All tests remain **NOT_RUN**. This is source-wired pagination, not runtime-verified behavior. Offset pagination can shift under concurrent inserts/deletes; a stable cursor/count contract remains a future consideration if live data volume or concurrent updates justify it. No CI, test runner, PostgreSQL, browser, migration or deployment acceptance was performed.

**Status:** `SOURCE_WIRED / CONTRACT_TESTS_AUTHORED_NOT_RUN / RUNTIME_NOT_VERIFIED / BROWSER_ACCEPTANCE_NOT_RUN`. FIN-READ-UI-02 is implemented in source; release acceptance remains open.

# KEY OS — Management Analytics Integration Audit

Date: 2026-12-12  
Status: STATIC SOURCE AUDIT COMPLETE / INTEGRATION CONTRACT RECORDED / NO CROSS-DOMAIN KPI OR FINANCE AGGREGATION ADDED  
Branch: `feature/key-os-workflow-steps-integrated`

## 1. Decision

KEY OS already has four distinct management data contours:
1. Sales + marketing analytics, composed by the existing Widget Aggregation read model.
2. Operational showing analytics, now projected by Sales Analytics and passed through Widget Aggregation.
3. Monthly agent plans and actuals, owned by Agent KPI repository.
4. Financial management records and summaries, owned by Finance repository/read model and protected by finance-specific authorization.

**Do not create a second management dashboard repository, a duplicate KPI store, or a single SQL query that joins CRM, KPI and Finance tables.** The current boundaries are appropriate. The next integration step is a shared metric dictionary and consistent navigation/drill-down, not a new cross-domain source of truth.

## 2. Existing ownership and sources of truth

| Contour | Canonical source | Current reporting | Period semantics | Access |
|---|---|---|---|---|
| Sales | `key_leads`, `key_deals`, lifecycle events, `key_interactions`, `key_tasks` | `crm-sales-analytics-repository.mjs` | Lead-received cohort for funnel; booking date for deal cohort; interaction/task event timestamps for activity | Active manager |
| Marketing | Lead source/channel, UTM context, `key_marketing_spend_entries` | `crm-marketing-analytics-repository.mjs` | Lead-received cohort; spend-date rows and source/campaign reconciliation | Active manager |
| Showings | `key_calendar_events`, event-time `responsible_agent_id`, event-linked `key_tasks` | Showing projection inside Sales Analytics | Appointment `starts_at` cohort | Active manager via Sales Analytics |
| Agent KPI | Immutable monthly `key_agent_kpi_plans` + targets and repository-calculated actuals | `agent-kpi-repository.mjs`, Local Admin KPI panel | Calendar month, with metric-specific event dates/attribution | Manager only |
| Finance | `key_finance_commission_bases`, `key_finance_movements`, `key_finance_expenses`, allocations and payout records | `finance-repository.mjs` + `finance-read-model.mjs` | Movements by movement date; expenses by incurred/planned date; commission basis is current all-deals snapshot | Manager plus explicit `finance.read` permission |

Widget Aggregation currently composes Sales Analytics and Marketing Analytics. It does not compose Agent KPI or Finance. Local Admin places the KPI panel alongside sales/marketing/operations sections, while Finance remains a separate manager-only workspace. This separation is intentional and should remain.

## 3. Metric semantics that must not be collapsed

### Sales and marketing
- Sales funnel counts leads by `received_at`; deals are selected by `booked_at`. Completion status is a lifecycle outcome observed for that booking cohort, not necessarily a deal completed during the selected period.
- Marketing source/campaign rows are lead cohorts and use the same lead-to-booking outcome association. They are not a cash-revenue cohort.
- Marketing spend is separately recorded and reconciled against source/channel or UTM campaign dimensions. The current report returns spend rows and reconciliation rows; it does not produce a verified campaign profit/ROMI result.
- Showing counts use appointment `starts_at`, not lead `received_at`. They are operational event counts and must remain outside the lead conversion funnel unless a separately approved observational cohort contract is introduced.

### Agent activity and KPI
Current monthly KPI metrics are:
`leads_received`, `first_responses`, `average_first_response_hours`, `meetings_logged`, `bookings`, `completed_deals`, `completed_tasks`.

Their current actual sources differ:
- Lead count: lead `responsible_user_id` for leads received in the month (current stored responsible-user field; not a verified historical assignment snapshot).
- First response: actor of the first qualifying outbound interaction for a lead cohort.
- `meetings_logged`: outbound interactions with `channel='meeting'`; it is not a calendar showing or a held showing.
- Bookings: `booking_agent_id` and `booked_at`.
- Completed deals: booking agent, with completion lifecycle timestamp in the month.
- Completed tasks: task `assigned_to` and task `updated_at` in the month.

Sales Analytics separately reports activity by interaction `actor_id`, bookings by `booking_agent_id`, and showing outcomes by event-time `responsible_agent_id`. These are three different attribution facts. Do not merge them into one agent conversion score or infer historical ownership from the current lead owner.

**No new held-showing KPI is added.** Preserve historical KPI plan versions and the meaning of `meetings_logged`. If a held-showing target is later justified, add it as a new versioned metric only after source coverage and a baseline period are established.

### Finance
- Expected commission, confirmed commission basis, recorded money movement, reconciled receipt/refund, agent accrual and payout remain distinct.
- Finance overview returns movements grouped by currency/direction/reconciliation status and expenses grouped by currency/status/cost class. Expected commission totals are an all-deals snapshot, not restricted to the movement/expense date filter.
- There are no opening cash balances; the report is not a cash balance.
- Unreconciled movements are not verified bank cash.
- The finance read model explicitly describes itself as operational management reporting, not statutory P&L, tax or accounting reporting.
- Finance access is narrower than general CRM manager access: the route requires manager role and the `finance.read` action. Do not leak finance totals into the general sales/marketing Widget Aggregation response.

## 4. Integration boundaries and recommended management view

Keep four panels/workspaces as views over their existing owners:
1. **Sales performance:** lead cohort, booking outcomes, lifecycle bottlenecks and response speed.
2. **Showing operations:** appointment cohort, explicit attendance outcomes and next-action coverage.
3. **Team execution:** monthly versioned targets and metric-specific actuals; operations overview remains a live workload/attention view, not a quality score.
4. **Financial control:** expected/confirmed commission, receipts/refunds, reconciliation, expenses/obligations and agent compensation.

Use navigation and contextual drill-down between these panels; do not copy finance values into sales analytics or reimplement KPI formulas in the dashboard. If a future executive landing page is approved, it should compose authorized read-model summaries from these sources and label each metric's period and denominator. Finance summary must only be fetched after the finance permission gate; a failed/denied finance request must not be bypassed through another endpoint.

## 5. Confirmed gaps — no implementation until definitions are resolved

1. **No verified agency profit/ROMI:** marketing spend reconciliation is not campaign-level net profit. Requires trusted completed commission receipts, attributable spend, currency policy, refunds, direct costs, attribution window and small-sample handling.
2. **No unified agent productivity/conversion metric:** lead assignment, first-response actor, booking agent, showing responsible agent and task assignee are distinct attribution roles.
3. **No held-showing KPI baseline:** migrations 054/055 are unapplied; historical showings are not backfilled. The new showing projection cannot yet supply deployed data.
4. **No common period selector across all domains:** lead cohort, appointment cohort, KPI calendar month, finance movement date, expense date and current commission snapshot have different meanings. A shared date picker without metric-specific cohort labels would mislead.
5. **No cash balance or P&L:** opening balances and accounting scope are absent. Do not label the finance overview as revenue/profit/cash balance.

## 6. Next implementation order

1. Keep current data ownership and report endpoints unchanged.
2. Publish/maintain a compact metric dictionary: name, source table/field, cohort timestamp, attribution owner, denominator, permission and known limitations.
3. Add contextual navigation/drill-down only where it reduces operator effort; no new aggregation layer is required for this.
4. Once migrations 054/055 are applied and data coverage is observed, consider a separately versioned held-showing KPI with a baseline; do not alter `meetings_logged`.
5. Only after finance reconciliation and attribution rules are proven, design campaign economics/ROMI. Never infer received commission from CRM deal status.

## 7. Verification boundary

Static inspection of the current working branch only. No tests, Actions, browser/runtime checks, database access, migrations or deployment were run. Finance, KPI, sales and marketing source code is present in the branch; that does not imply the complete CRM runtime is deployed or operationally accepted.

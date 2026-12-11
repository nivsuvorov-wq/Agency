# KEY OS — Management Metric Dictionary

Date: 2026-12-12  
Status: SOURCE-ALIGNED CONTRACT / DOCUMENTATION ONLY  
Branch: `feature/key-os-workflow-steps-integrated`

## Purpose

This dictionary defines how existing management indicators must be interpreted. It creates no metric store, endpoint, dashboard, KPI plan or cross-domain aggregation. Existing repositories remain the owners of calculations.

## 1. Sales

| Indicator | Source and cohort | Attribution | Interpretation |
|---|---|---|---|
| Leads received | `key_leads.received_at` | Stored `responsible_user_id` | Leads received in selected range; current owner field is not a historical assignment snapshot |
| Leads with first response / response time | Lead cohort joined to first qualifying outbound `key_interactions.occurred_at` | First-response `actor_id` | Rate denominator is leads received; response actor may differ from lead owner |
| Bookings | `key_deals.booked_at` | `booking_agent_id` | Commercial booking event, not signed contract |
| Completed deals | First `key_deal_lifecycle_events.created_at` for `to_status='completed'`, observed for booking cohort | `booking_agent_id` | Completion may occur outside the booking period |
| Booking conversion | Leads with booking / leads received | Lead-level association | Not a showing conversion rate and not causal attribution |

## 2. Showing operations

| Indicator | Source and cohort | Attribution | Interpretation |
|---|---|---|---|
| Appointments | `key_calendar_events`, purpose=showing, by `starts_at` | Event-time `responsible_agent_id` | Includes cancelled appointments in total |
| Upcoming | Scheduled showing with future `starts_at` inside selected range | Event-time responsible agent | Not a rolling horizon outside selected range |
| Awaiting result | `ends_at` passed, not cancelled, attendance result null | Event-time responsible agent | Includes past scheduled events not yet completed and completed events awaiting explicit outcome |
| Held / buyer no-show / other not held | Explicit `attendance_result` | Event-time responsible agent | Do not infer from calendar `completed` status |
| Cancelled | Calendar `status='cancelled'` | Event-time responsible agent | Scheduling state, not attendance result |
| Held follow-up coverage | Held event with ≥1 linked task not cancelled / all held events | Event-time responsible agent | Descriptive coverage, not a mandatory task policy |
| No-show recontact coverage | Buyer-no-show event with ≥1 linked task not cancelled / all buyer no-shows | Event-time responsible agent | Follows approved recontact rule |
| Overdue showing tasks | Event-linked task `status='open'`, `due_at < now()` | Task assignee for execution | Count scoped to the showing appointment cohort |

Showing measures use appointment dates, not lead-received dates. They remain outside the lead conversion funnel. No direct event-to-booking attribution is currently reported.

## 3. Marketing

| Indicator | Source and cohort | Interpretation |
|---|---|---|
| Source/campaign leads | Lead source/channel and UTM fields; lead `received_at` | Lead cohort; missing UTM does not prove no marketing influence |
| Bookings/completions by source | Lead cohort joined to deal outcomes | Outcome association, not cash revenue |
| Recorded spend | `key_marketing_spend_entries.spend_date` | Sum by source/channel/campaign and currency; never combine currencies without an approved FX policy |
| Spend reconciliation | Spend dimensions matched to source/channel and/or UTM campaign | Diagnostic match status, not verified CAC, ROI, ROMI or profit |

Campaign economics require reconciled cash receipts/refunds, attributable spend, direct costs, attribution window, currency rules and cohort maturity.

## 4. Agent KPI

Monthly plans are immutable and versioned by agent/month. Current metric keys and actual sources:

| KPI key | Actual source / attribution | Caveat |
|---|---|---|
| `leads_received` | Lead `received_at`; stored `responsible_user_id` | Not a historical assignment snapshot |
| `first_responses` | First qualifying outbound interaction; `actor_id` | Actor may differ from lead owner |
| `average_first_response_hours` | Lead receipt to first qualifying response | Lower is better |
| `meetings_logged` | Outbound interaction with `channel='meeting'`; `actor_id` | Legacy activity, not calendar appointments or held showings |
| `bookings` | Deal `booked_at`; `booking_agent_id` | Booking event |
| `completed_deals` | Lifecycle completion timestamp; `booking_agent_id` | Different timestamp from booking |
| `completed_tasks` | Completed task `updated_at`; `assigned_to` | Task execution, not sales outcome |

Do not rewrite historical plan versions or change `meetings_logged`. A held-showing KPI requires deployed migrations 054/055, measured data coverage, verified event-time accountability and a baseline before it can be introduced as a new versioned metric.

## 5. Finance

| Indicator | Source and period basis | Interpretation |
|---|---|---|
| Money movements | `key_finance_movements.movement_date`, grouped by currency/direction/reconciliation status | Unreconciled movement is not verified bank cash |
| Expenses | `key_finance_expenses.COALESCE(incurred_date, planned_date)`, grouped by currency/status/cost class | Planned and incurred dates have different meanings |
| Expected commission | `key_finance_commission_bases`, current all-deals snapshot | Not cash received; not filtered by movement/expense date |
| Cash balance / statutory profit | Not supported by current overview | No opening cash balance; overview is not statutory P&L, tax or accounting reporting |

Finance remains a separate bounded context. General overview requires manager role and explicit `finance.read` permission. Never expose finance totals through general Sales/Marketing Widget Aggregation or another less-restricted endpoint.

## 6. Cross-domain invariants

1. Do not combine lead-received, appointment-date, calendar-month KPI, finance movement-date and expense-date cohorts into one unlabeled funnel.
2. Keep `actor_id`, lead `responsible_user_id`, `booking_agent_id`, event-time `responsible_agent_id` and task `assigned_to` distinct.
3. Do not infer cash receipts from CRM status or expected commission.
4. Do not call spend reconciliation campaign ROI/ROMI or profit.
5. Every rate must expose numerator, denominator and cohort; zero denominator remains unavailable, not fabricated as 0%.
6. Keep currencies separate absent an approved FX source, valuation timestamp and conversion policy.
7. Shared date controls are presentation only: each panel must label its own period basis.
8. Finance authorization is enforced at the Finance read-model boundary and must not be bypassed by another endpoint.

## 7. Existing UI ownership

- Sales, Marketing and Showing Operations: existing Sales Analytics / Widget Aggregation.
- Monthly target and attainment: existing Agent KPI panel/repository.
- Financial control: existing Finance workspace and separately authorized Finance read model.
- Prefer navigation and contextual drill-down to the owning panel/source records. Do not duplicate calculations or copy data into a universal reporting table.

## 8. Deferred metrics

- Held-showing KPI: after migrations 054/055 and baseline coverage.
- Qualification-to-showing timing: after canonical qualification timestamp and assignment semantics.
- Inventory/project performance: after typed event-to-inventory association.
- Showing-to-booking: only a separately defined same-lead observational cohort with window and maturity; never causal by default.
- Campaign CAC/ROMI: after cash, cost, currency and attribution evidence is complete.
- Agency profit/cash position/statutory reporting: requires accounting-grade balances and reconciliation.

## 9. Verification boundary

Static source alignment only. No tests, Actions, browser/runtime checks, database access, migrations or deployment were run. This document does not claim deployed availability or data coverage.

## 10. Won vs operational completion — signed-contract milestone

- **Won deal:** a deal with an append-only lifecycle event `to_status='contract_signed'`. The win is counted from the manager-confirmation event's `created_at`; `signed_at` preserves the date/time written in the contract and is not substituted for the CRM confirmation timestamp.
- **Completed deal:** a deal whose current lifecycle status is `completed`. This is a later operational/registration completion measure, not the sales win definition.
- A booking/reservation, document upload, attachment technical scan, registration or payment/commission receipt alone does not create `won`.
- The Sales Analytics cohort now exposes `won_deals` / `leads_won` and agent `won` counts from the signed-contract milestone, independently of `completed_deals`. A deal that later advances to registration/completed remains won because the append-only signed-contract event remains in its history.
- No separate won status, deal aggregate, table or duplicated analytics subsystem was added. Existing stage counts continue to report the current lifecycle status.


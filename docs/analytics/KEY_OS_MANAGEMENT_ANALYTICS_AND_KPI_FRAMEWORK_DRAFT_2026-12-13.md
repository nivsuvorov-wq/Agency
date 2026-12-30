# KEY OS — управленческая аналитика и KPI агентства

**Версия:** 0.1  
**Дата:** 2026-12-13  
**Статус:** DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR NEW SCHEMA OR RUNTIME

## 1. Цель и архитектурный принцип

Свести существующие read models CRM sales analytics, agent KPI и marketing analytics в согласованный управленческий слой. Не создавать параллельный analytics engine, второй CRM event store или дублирующие KPI repositories. Сначала закрепить семантику показателей, источники, права доступа и completeness; затем переиспользовать существующие read models и dashboard infrastructure.

Аналитика должна отвечать на вопросы:
- сколько входящих обращений получает агентство и откуда;
- как быстро и качественно они обрабатываются;
- где лиды теряются в воронке и сколько времени застревают на этапах;
- сколько показов, броней, подписанных и завершённых сделок создаётся;
- какова эффективность агентов и команд с учётом распределения лидов и зрелости когорт;
- сколько денег фактически поступило и какие признанные результаты можно связать с продажами;
- какие маркетинговые источники дают качественные сделки и contribution, а не просто дешёвые лиды.

Главный принцип: **операционная активность ≠ коммерческий результат ≠ финансовый результат**. Звонки, сообщения и задачи показывают активность; подписанные сделки — результат продаж; признанная маржа — финансовый результат по утверждённой политике.

## 2. Существующие источники в candidate tree

Статически прочитаны:
- apps/event-core/server/src/crm-sales-analytics-repository.mjs: sales funnel, booking/won/completed, stage bottlenecks/durations/transitions, first response, agent activity, showings.
- apps/event-core/server/src/agent-kpi-repository.mjs: monthly agent KPI plans/targets and actuals for leads, first responses, response hours, meetings, bookings, completed deals and completed tasks.
- apps/event-core/server/src/crm-marketing-analytics-repository.mjs: marketing funnel/source/campaign metrics and finance-linked campaign components.
- MARKETING_ANALYTICS_INTEGRATION_SPEC.md: inbound UTM, first-touch/last-paid-touch candidate data contract.

These are isolated candidate source paths, not proof of active production integration. The current KPI plan supports a limited metric set and manager-scoped access. The sales analytics repository uses manager authorization and bounded date ranges. Existing source semantics from roadmap WP-6S distinguish lead-cohort response reporting from calendar-month agent first-response activity.

Do not infer that every read model is wired into the live UI or runtime. Do not label candidate data as production truth.

## 3. KPI taxonomy

### 3.1 Agency acquisition and lead quality

| Metric | Definition | Required basis / guard |
|---|---|---|
| Leads received | Distinct canonical leads by received_at in selected period | Count canonical lead IDs; exclude duplicate submissions already resolved by identity policy |
| Leads by source/channel/campaign | Lead cohort grouped by reviewed source dimensions | Raw UTM observations remain unverified until reviewed mapping |
| First-response coverage | Share of lead cohort that ever received a first outbound response | Cohort anchored to received_at; response may occur after period end; label as as-of snapshot |
| Median / average first-response latency | Receipt timestamp to first-ever outbound interaction | Show both; average alone is skew-sensitive; exclude future events |
| Qualified leads | Cohort leads with explicit qualified outcome | Blocked until qualification state has an approved write lifecycle; operational lead status is not a substitute |
| Disqualified leads and reasons | Explicit disqualification event/reason | Reason required; distinguish no-contact, duplicate and not-fit outcomes only after owner-approved taxonomy |

### 3.2 Sales funnel and deal outcomes

Canonical stage names must come from the CRM lifecycle event contract, not hardcoded labels in dashboard components. Show both counts and conversion with the denominator named.

- Lead → booking: distinct leads with at least one booking / eligible lead cohort.
- Booking → signed: booking/deal cohort with signed-contract milestone / eligible booking cohort.
- Signed → completed: completed deals / signed cohort.
- Lead → signed: distinct leads with at least one signed deal / eligible lead cohort.
- Booking count and distinct leads with booking are separate; one lead can have multiple bookings/deals.
- Won (contract signed) and operational completed are separate milestones. Booking, uploaded file, verbal promise or payment expectation alone never creates won.
- Cancellation and loss are separate outcomes, with reason taxonomy required before loss-reason analysis.
- Funnel rates are cohort metrics. Do not divide this month's wins by this month's newly received leads and call it a conversion rate unless explicitly labeled as period activity ratio.

Cohort maturity must be visible. Recent cohorts may not have had enough time to progress. Show age/maturity bands or a configured observation window; immature cohorts are provisional, not directly ranked against mature cohorts.

### 3.3 Agent operational scorecard

Separate metric families:

**Outcomes**
- signed deals / won deals;
- completed deals;
- bookings;
- lead-to-booking and booking-to-signed conversion on comparable cohorts;
- attributable earned commission only after approved recognition policy;
- reconciled commission receipts separately from earned commission.

**Service quality**
- first-response median and p90;
- response coverage / SLA attainment;
- lead inactivity and overdue task counts;
- showing attendance and follow-up coverage;
- buyer feedback only if captured through a governed source.

**Activity**
- outbound interactions;
- first responses performed in month;
- meetings/showings logged;
- completed tasks;
- follow-up completion.

Activity metrics are diagnostic leading indicators, not revenue proxies. Avoid rewarding raw message/call volume without quality/outcome guardrails.

### 3.4 Team and manager effectiveness

Team metrics aggregate canonical events for the manager's authorized scope:
- incoming lead volume and distribution;
- response coverage and latency;
- funnel stage conversion and aging;
- signed/completed outcomes;
- workload distribution and overdue follow-up;
- team plan attainment, if approved targets exist;
- data completeness and unassigned lead backlog.

Manager scorecard may include process health, coaching cadence or SLA review only when those actions are recorded as canonical events. Do not infer leadership quality from team revenue alone, because lead allocation, tenure, territory and inventory mix affect outcomes.

### 3.5 Financial result

Keep four separate layers:
1. forecast pipeline / expected commission;
2. signed/earned commission under approved recognition policy;
3. reconciled bank receipts;
4. recognized contribution margin / operating result under approved management policy.

Agent earned compensation and actual payout remain separate. A payout is not a second P&L cost. Cash receipts are not automatically P&L revenue. Campaign cash cost and accrued recognized marketing expense are distinct.

No financial KPI is trusted until source completeness, attribution, recognition policy, direct costs, agent compensation, currency and period are all valid. Otherwise show not_calculated with reasons.

## 4. Metric contract and formula rules

Every KPI definition must store/declare:
- stable metric key and human-readable label;
- owner and intended decision;
- numerator, denominator and unit;
- event/source fields and attribution rule;
- time basis: event-time, cohort-time, accrual-time or cash-time;
- period/timezone/cutoff;
- deduplication rule;
- inclusion/exclusion and cancellation rules;
- currency and aggregation rule;
- cohort maturity requirement;
- completeness and freshness status;
- allowed roles and row-level scope;
- version/effective date of definition.

Ratios must be recomputed from aggregate numerator and denominator. Never average per-agent percentages to get an agency conversion rate. For weighted response time, aggregate event-level durations or weighted sums/counts; never average team averages.

No denominator, zero denominator, missing source, ambiguous ownership, unapproved attribution, incomparable currency or immature cohort must produce not_calculated, not_comparable or provisional with explanation. Missing data is not zero.

## 5. Attribution and ownership rules

- Lead intake source is based on canonical received event and preserved attribution fields.
- First-touch is write-once; last-paid-touch is separate; raw UTM tuple is an observation until exact reviewed campaign mapping exists.
- Cohort conversion attributes outcomes to the lead/deal cohort, not the month the outcome happened.
- Monthly activity attributes an event to the calendar period when it occurred.
- Agent ownership at time of event must be used for fair historical attribution. Current responsible_user_id can change after reassignment; without assignment history or immutable owner-at-event evidence, historical agent-level lead conversion must be flagged as limited/unavailable rather than silently restated under current owner.
- Booking agent and current lead owner are different roles and must not be conflated.
- First response is credited to the actor who performed the first outbound interaction; response coverage belongs to the lead cohort. These are different views.
- A lead contributes once to first-response metrics, even if it has many later outbound interactions.
- A lead with multiple bookings contributes once to lead conversion and multiple times to deal/bookings counts.

## 6. Known data and implementation gates

Static reading identified the following limitations to carry forward:
1. Agent KPI monthly plan supports a small metric allowlist: leads_received, first_responses, average_first_response_hours, meetings_logged, bookings, completed_deals, completed_tasks. It is not a universal KPI definition registry.
2. Current agent KPI plan selection uses the latest version for agent/month. Historical plan-version comparison and approved-vs-draft lifecycle need explicit governance before treating target attainment as an immutable close.
3. Monthly lead actuals are grouped by current responsible_user_id; reassignment history must be available before using these figures for historical individual conversion/lead ownership fairness.
4. Monthly first response is actor-attributed, while cohort response is lead-cohort based. Preserve this distinction.
5. The KPI actual for completed tasks uses task status/update timestamp; this must not be represented as a verified completion timestamp until task lifecycle event semantics are confirmed.
6. Sales funnel has distinct won/signed and completed milestones; dashboards must retain both.
7. Qualification status is a separate field with an identified unwired lifecycle gap (roadmap WP-6T); do not infer qualified from generic operational lead status.
8. Marketing attribution is partial: reviewed UTM mapping is not a complete first-touch/last-touch/multi-touch attribution model.
9. Existing campaign financial components are separated by currency and do not yet establish complete contribution margin/ROMI.
10. Candidate repositories and endpoints are not evidence of production runtime wiring or acceptance.

These are design gates, not permission to change schema. Each source gap needs a bounded owner decision and acceptance contract before implementation.

## 7. Dashboard information architecture

### Founder / CEO overview
- lead flow and source mix;
- response coverage and latency;
- funnel conversion by mature cohort;
- signed and completed deals;
- agent/team distribution and workload;
- plan vs actual (from approved budget and KPI plans);
- cash receipts, earned commission and recognized margin shown separately;
- top bottlenecks, overdue items, data-quality warnings.

Top overview should remain small and decision-oriented; drilldowns expose detail. Do not create a single opaque composite agency score.

### Sales director
- funnel by stage, cohort and age;
- signed/completed outcomes;
- stage aging and stalled deals;
- agent scorecards with lead mix and tenure context;
- workload, reassignment and follow-up gaps;
- target attainment with plan version and completeness.

### Team lead
- authorized team only;
- agent workload and SLA;
- active deals requiring action;
- response and showing follow-up;
- weekly coaching/review notes only if recorded.

### Agent
- own leads and own performance;
- personal target and progress;
- follow-up and SLA queue;
- own booked/signed/completed milestones;
- no visibility into other agents' compensation or private scorecards.

### Marketing
- reviewed campaign/source mapping;
- lead quality and mature cohort conversion;
- recorded spend, accrued expense, reconciled cash;
- cost per lead with spend basis;
- contribution/ROMI only when gates pass.

### CFO
- budget plan/fact;
- cash movement and obligations;
- earned commission and agent accrual;
- contribution margin only when policy gates pass.

## 8. Targets, ranking and fairness

- Targets are versioned by agent/team/period and approved by an authorized manager.
- A plan version used for a closed period is immutable; corrections/revisions create a new version and preserve prior comparisons.
- No universal target or ranking is assumed. Targets depend on role, working days, tenure, lead volume/quality, inventory and territory.
- Compare agents only on comparable cohort definitions and opportunity mix.
- Display absolute counts alongside rates and sample sizes.
- Suppress or mark rates provisional when denominator/sample is too small; threshold is owner-configured, not invented.
- Do not use a composite score or weighted rating until the owner approves metric weights, exclusions and anti-gaming rules.
- Targets must not encourage fake tasks/interactions, duplicate leads, premature booking or status manipulation. Use audit events and canonical milestones.

## 9. Data quality, freshness and governance

Every dashboard panel displays:
- selected period and timezone;
- as-of timestamp / refresh cutoff;
- source and metric-definition version;
- completeness state;
- exclusions and warnings;
- cohort maturity;
- currency and accounting basis where applicable.

Metric corrections must be traceable. Do not mutate historical CRM/financial events to make charts look consistent. If an event is corrected through an approved append-only process, recompute a new report snapshot/version and preserve previous published results.

RBAC is enforced at API/read-model level, not just by hiding UI. Manager/team scopes must be consistent across list/detail/search/count/analytics. Compensation and sensitive HR metrics are field-level restricted. Agents see own data only.

## 10. Acceptance scenarios (future tests; NOT RUN)

1. A first response after month-end improves the original lead cohort's response coverage but counts as monthly agent activity in the month it occurred.
2. A lead already answered in an earlier month does not count as a new first response.
3. A future-dated interaction never improves response metrics.
4. Reassigned lead does not silently rewrite prior agent ownership attribution.
5. Booking agent and current lead owner remain separately represented.
6. One lead with multiple bookings counts once in lead conversion and multiple times in booking count.
7. Contract-signed/won is not inferred from booking, payment expectation or file upload.
8. Completed is not merged with signed/won.
9. A recent immature cohort is marked provisional.
10. Agency conversion is calculated from aggregate numerator/denominator, not average agent percentages.
11. Missing qualification lifecycle does not produce qualified lead KPI.
12. Task completion metric uses verified completion event timestamp or is labeled with its weaker source basis.
13. Missing denominator/zero denominator returns not_calculated.
14. Unreviewed UTM mapping is not presented as confirmed campaign attribution.
15. Agent commission receipts are not presented as earned revenue or profit without policy.
16. Agent payout is not double-counted as a second expense.
17. Different currencies are not aggregated without approved FX.
18. Agent cannot access another agent's private scorecard or compensation.
19. Manager cannot view outside authorized team/agency scope.
20. KPI target revision preserves the prior approved version.
21. Activity growth without outcome improvement is not shown as sales performance growth.
22. Data freshness and cohort cutoff are visible and reproducible.

## 11. Owner decisions

1. Approve core agency KPI set for CEO, sales director, team lead, agent and marketing.
2. Approve lead qualification and loss/disqualification taxonomy.
3. Approve the authoritative agent ownership-at-event history source.
4. Approve cohort maturity windows for lead-to-booking, booking-to-signed and signed-to-completed.
5. Approve SLA targets and response-time percentiles.
6. Approve whether showings, meetings and tasks are counted as activity or outcome measures and their canonical event definitions.
7. Approve target-setting authority, plan lifecycle, revision and closed-period policy.
8. Approve sample-size thresholds and fairness dimensions for agent comparisons.
9. Approve whether composite score exists; default is no composite score.
10. Approve role-level visibility for compensation and individual performance.
11. Approve marketing attribution model and campaign maturity window.
12. Approve financial recognition and contribution margin policies before financial performance scoring.

## 12. Status

This document is a management analytics design draft. It does not activate candidate repositories or assert production readiness. No new schema, migration, API, UI, KPI target, scoring weights, ranking or automated performance action is approved. Reuse existing read models after source semantics, ownership history, permissions and acceptance are approved.

No tests, GitHub Actions, PostgreSQL, browser, server, runtime, migrations or deployment were run for this package.


## 13. Qualification and loss reason alignment (WP-0.4bw)

Qualification, operational lifecycle, journey stage, lead close reason and deal loss are independent dimensions. Use the proposed `pending/qualified/disqualified` qualification states only after the dedicated qualification lifecycle is approved and wired. Do not infer qualification from lifecycle status, stage, calls, bookings or free-text notes.

Lead close reasons reuse the buyer CRM lifecycle contract. Disqualification reasons require a separate controlled taxonomy. Deal loss belongs to the canonical deal outcome. An unreachable lead remains pending and follows the inactive-exchange rule; do-not-contact is a lead close outcome and must never enter exchange. A qualified lead later closed as buyer_declined remains historically qualified.

Disqualification, lead close and deal loss analytics must use their own event dates and denominators. Missing qualification event/reason, immature cohort or ambiguous owner produces not_calculated/not_comparable/provisional, not zero. See `docs/operations/KEY_OS_LEAD_QUALIFICATION_AND_LOSS_REASON_DESIGN_DRAFT_2026-12-13.md`.


## 14. Manager dispatch and workload metrics (WP-0.4bx)

See `docs/operations/KEY_OS_MANAGER_LEAD_DISPATCH_AND_CAPACITY_DESIGN_DRAFT_2026-12-13.md`.

Operational dispatch measures include unassigned inventory/age, assignment delay, first-response SLA state, active leads by current owner/stage, open and overdue tasks, leads without next action, paused follow-ups and inactive-exchange routing. Assignment delay (CRM receipt to owner assignment) is distinct from first-response delay (CRM receipt to qualifying outbound attempt).

Workload panels use factual counts with an explicit as-of cutoff. They are not an agent quality/productivity score, not a capacity-equivalence model and not a basis for automatic distribution. Historical agent comparisons require assignment-at-event history and cohort maturity; current owner must not rewrite earlier ownership. Missing calendar/event/denominator yields unknown or not_comparable, not zero.

No composite capacity score, round-robin or AI lead scoring is enabled by this design.


## Current-main integration status — 2026-12-24

This document remains a design draft. Its source inventory and proposed management metrics do not establish that the analytics/KPI modules are mounted in the current first-slice application.

Current-main implementation catalog §4.9–4.10 and source composition recheck classify:
- sales analytics and agent KPI repositories as source-only/not mounted;
- marketing campaign/spend/analytics repositories as source-only/partial, without an accepted end-to-end attribution and financial reconciliation path;
- root CFO Cockpit as a separate isolated UI/calculation kernel, not connected to Event Core finance or live CRM data.

The proposed metric dictionary, cohort ownership-at-event history, qualification/loss reason lifecycle, plan approval/version governance, compensation and contribution calculations remain owner-review design inputs. Do not expose a manager scorecard, agent ranking, campaign ROI/ROMI, forecast or automated performance action from these drafts. Missing/incomparable data must remain explicitly unknown/provisional, not zero.

No schema, migration, route, repository composition, KPI target, scoring rule, ranking, UI, financial calculation or operational process was changed or approved. No tests, Actions, PostgreSQL, browser, runtime or deployment was executed.
\n\n## Clarification — round-robin is separate from analytics/capacity models — 2026-12-30\n\nThe statement that workload panels and capacity metrics are not a basis for automatic distribution remains in force. The owner separately approved an equal-turn deterministic round-robin for newly accepted inbound leads. The merged implementation currently applies only to signed_provider_webhook leads, using active-agent eligibility and a persistent cursor; whether manager-created/manual intake is included remains OPEN pending explicit owner scope. It does not consume workload, quality, performance, value, source or property metrics. See Release Control MVP-06 and PR #479 (merge commit `1e25cfb73952530d5a1d50e90dabac4ed5e6b71f`).\n
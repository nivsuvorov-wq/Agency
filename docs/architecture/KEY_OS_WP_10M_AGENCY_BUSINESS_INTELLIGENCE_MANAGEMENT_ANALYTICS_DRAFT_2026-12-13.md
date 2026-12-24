# KEY OS — WP-10M Agency Business Intelligence & Management Analytics

**Status:** DOCUMENTATION-ONLY TARGET CONTRACT / OWNER REVIEW REQUIRED / INTERNAL_ONLY.  
**Date:** 2026-12-13.  
**Repository:** `nivsuvorov-wq/Agency`.  
**Parent architecture:** WP-10H Goals & Strategic Planning; WP-10I Client Experience; WP-10J Marketing Operations; WP-10K Partner Relationship Management; WP-10L Business Development; CRM/Event Core; Finance Core; Marketing Attribution Engine and Query Engine; Decision Center; Tasks/Calendar; canonical catalogue.  
**Purpose:** provide a coherent management-facing analytical and decision-support layer over authorized canonical domain outputs.  
**Boundary:** WP-10M is not a new data warehouse by default, not a second attribution engine, not a CRM analytics clone, not a financial ledger, and not an autonomous management agent.

## 98.1 Executive purpose

WP-10M turns distributed, permissioned operating facts into consistent management views. It helps the agency owner and authorized managers answer:
- What is happening in the business now, and how fresh is the evidence?
- Which parts of the sales and service process are improving or deteriorating?
- Where are leads, deals, campaigns, partner relationships and strategic initiatives blocked?
- Which results are supported by reconciled facts, and which remain estimates or hypotheses?
- What decision or operational intervention is required, by whom and by when?
- Are approved goals and key results on track under their versioned definitions?

The core product is a **Management Insight**: a reproducible observation with metric definition, source lineage, time window, cohort, freshness, coverage, confidence/quality state and (where appropriate) a linked decision or action. A dashboard tile without provenance is not an authoritative insight.

## 98.2 Scope and non-goals

**In scope**
1. Unified management navigation across existing analytical domains.
2. Versioned metric catalogue and semantic definitions.
3. Executive, sales, agent/team, marketing, service, partner and strategic-goal views.
4. Drill-down to authorized canonical records and evidence.
5. Period comparison, cohort analysis and trend context where definitions are compatible.
6. Data freshness, completeness, reconciliation and quality disclosure.
7. Forecast and scenario presentation only when assumptions and model validation are explicit.
8. Exception detection and threshold-based alerts as decision-support, not autonomous action.
9. Management review packs and reproducible snapshots.
10. Links from insights to Decision Center, Tasks, Calendar and relevant source records.
11. Role- and record-scope-aware aggregation, export and audit.
12. Metric ownership, definition lifecycle and deprecation governance.

**Explicitly out of scope**
- Reimplementing CRM, sales pipeline, lead assignment, deal lifecycle or booking logic.
- Reimplementing Marketing Attribution Engine or its Query Engine.
- Reimplementing Finance Core, CFO Cockpit, agent financial statements, payroll, commissions, cash ledger, payments or reconciliation.
- A separate partner score/health engine (WP-10K) or business-development pipeline (WP-10L).
- A duplicate goals/OKR engine (WP-10H).
- A new generic BI warehouse, ETL platform or arbitrary SQL/report builder in the first release.
- Automatic changes to budgets, lead routing, prices, commissions, partner terms, employee status or operational records.
- Autonomous recommendations that execute actions or make personnel decisions.
- Unsupported causal claims, predictive guarantees or fabricated zero values for missing data.

**Agent finance remains DEFERRED.** WP-10M may show agency-level financial indicators only when they are already approved, available from canonical Finance Core/CFO Cockpit outputs, permissioned and reconciled. It must not add per-agent finance functionality or create a substitute financial model.

## 98.3 Canonical source and ownership map

| Management question | Canonical source | WP-10M responsibility |
|---|---|---|
| Leads, assignments, stages, interactions and deals | CRM / Event Core | Read authorized aggregates and drill-down links; no lifecycle mutation |
| Booking and inventory availability | Booking domain / Real Estate Catalog | Display canonical states and timestamps; no inventory write |
| Agent/team activity | Canonical Tasks, Calendar, Interactions and CRM events | Use event definitions; distinguish activity from outcomes |
| Campaigns and lead acquisition | WP-10J | Show operational status and source references |
| Attribution, channel cohorts and spend reconciliation | Marketing Attribution Engine | Consume its versioned outputs; do not recalculate attribution |
| Strategic goals and key results | WP-10H | Display approved goal/metric versions and progress |
| Client experience and complaints | WP-10I | Consume authorized service indicators; no second complaint store |
| Developer/partner relationship health and terms | WP-10K | Display approved summaries and source links; no duplicate scoring |
| Growth opportunities and conversion | WP-10L | Display portfolio outcomes and handoff status |
| Property supply and project facts | Real Estate Catalog | Consume canonical catalogue facts |
| Agency finance | Finance Core / CFO Cockpit | Display only approved, reconciled, authorized aggregates |
| Agent finance | DEFERRED | No scope in WP-10M first release |
| Approvals and management decisions | Decision Center | Link insight to decision request/outcome; no shadow approval |
| Work execution and reminders | Tasks / Calendar | Link/create only through canonical commands where separately authorized |
| Procedures and metric definitions | Knowledge Base / approved metric catalogue | Link current approved definitions |

If a source is absent, unavailable, stale or not authorized, the interface must say so. WP-10M must never fill a gap with copied shadow data or silently substitute another domain's metric.

## 98.4 Management information architecture

The management workspace is organized around questions, not around duplicated domain modules:

1. **Executive Overview** — approved goals, core operating pulse, material exceptions, source freshness and pending decisions.
2. **Sales Performance** — lead inflow, funnel progression, speed, conversion and deal outcomes using canonical CRM definitions.
3. **Agent & Team Operations** — workload, response/service process and outcome context using approved scope and fair denominators.
4. **Marketing Performance** — campaign delivery and attribution outputs from WP-10J/Attribution Engine with reconciliation status visible.
5. **Client Experience** — service quality, feedback and complaint indicators from WP-10I.
6. **Partner & Supply** — partner portfolio and supply context from WP-10K and canonical catalogue.
7. **Business Development** — WP-10L opportunity portfolio, stage aging, conversion and strategic coverage.
8. **Strategy & Goals** — WP-10H goals, key results, initiatives and review status.
9. **Agency Finance Summary** — limited agency-level, approved Finance Core/CFO Cockpit outputs; agent finance excluded.
10. **Data Quality & Governance** — metric versions, source health, freshness, reconciliation, access and known limitations.

Navigation must preserve the user's authorized scope across pages and drill-downs. A visible aggregate does not imply permission to inspect every underlying record.

## 98.5 Metric catalogue and semantic contract

Every metric must have a governed definition:
- stable metric ID and display name;
- business question and intended use;
- owner/steward and approval status;
- canonical source domain and source fields/events;
- numerator, denominator and inclusion/exclusion rules;
- event clock and date semantics (created, received, occurred, completed, booked, signed, paid, etc.);
- cohort definition and grain;
- dimensions and allowed filters;
- currency and unit, where relevant;
- null, unknown, not-applicable and zero semantics;
- deduplication and identity rules;
- calculation/query version and effective period;
- freshness SLA and last successful refresh;
- reconciliation/coverage state;
- known limitations and prohibited interpretations;
- access classification and export policy.

Metrics are versioned and immutable once used in a published management snapshot. A definition change creates a new version and, where needed, a restated series explicitly labelled. Historical reports must remain reproducible under the version used at publication.

A metric is not approved merely because it appears in a dashboard. Unapproved metrics are labelled exploratory and cannot drive formal target evaluation, compensation, ranking or external claims.

## 98.6 Core management metric families

Metric families are candidates, not pre-approved KPI definitions:

**Agency pulse**
- new qualified leads, active opportunities, active deals and completed outcomes;
- pipeline value only where canonical value semantics and currency are valid;
- overdue operational work and blocked stages;
- approved goal/key-result progress.

**Sales funnel**
- lead-to-contact, contact-to-showing, showing-to-booking and booking-to-completion where canonical stage definitions exist;
- stage conversion by cohort, source and period;
- time-to-first-response and stage aging;
- cancellation/no-show/rework rates with explicit denominators;
- completed outcomes and cycle time.

**Agent/team operations**
- assigned workload and workload age;
- response-time distribution and overdue follow-up rate;
- completed showings/interactions and next-action completion;
- conversion outcomes with minimum sample sizes and role/scope context;
- team capacity indicators without unsupported productivity rankings.

Activity volume is not equivalent to sales quality or value. Raw calls, messages or tasks must not be used as standalone performance or compensation measures.

**Marketing**
- campaign status, planned/actual delivery and spend reconciliation;
- CPL/cost-per-booking/cost-per-completed-deal only as defined by Attribution Engine;
- raw, mapped, unmatched and ambiguous source coverage;
- cohort timing and attribution model version;
- no causal ROI claim unless the underlying approved methodology supports it.

**Client experience**
- feedback coverage, complaint categories, resolution time and recurrence;
- survey response rate and sample-size context;
- distinguish complaint incidence from complaint capture/recording rate.

**Partner and supply**
- active cooperation profiles, coverage by segment/project, freshness of supply data;
- partner response/commitment indicators only when WP-10K defines them;
- do not create an unapproved universal partner rating.

**Business development**
- opportunities by stage/type/priority and aging;
- qualification completeness and evidence freshness;
- engagement-to-proposal and proposal-to-handoff outcomes using WP-10L definitions;
- distinguish first-time partner acquisition from existing-partner expansion.

**Agency finance summary**
- only canonical agency-level measures approved in Finance Core/CFO Cockpit;
- display accounting/cash/accrual basis, currency, period and reconciliation state;
- no locally calculated profit, margin, agent payout, commission payable or ROI.

## 98.7 Cohorts, comparisons and denominators

Comparison is permitted only when metric versions, event clocks, cohort grain and inclusion rules are compatible. The interface must disclose when a comparison is not like-for-like.

Rules:
- separate lead-created/received cohorts from spend-date or deal-completion period totals;
- do not divide a period's completed deals by a different period's lead inflow and call it a conversion rate without a defined cohort method;
- separate new partner acquisition from partner expansion;
- distinguish agent-owned, team-owned and agency-wide populations;
- show sample size and suppress or qualify unstable small samples;
- avoid comparing different role scopes, tenure bands or opportunity mixes without context;
- timezone and business-day rules must be explicit;
- missing events are not assumed not to have happened unless source completeness is established.

## 98.8 Drill-down, lineage and reproducibility

Every dashboard number supports a lineage panel with:
- metric ID/version and plain-language definition;
- source domain(s), query/attribution version and cutoff timestamp;
- cohort, filters, date basis, timezone and currency;
- numerator/denominator and record count where permitted;
- data freshness, completeness and reconciliation state;
- known exclusions, unresolved mappings and caveats;
- links to authorized source records or domain reports.

A management snapshot stores the query/metric versions, parameter set, source cutoffs and result fingerprint. It does not need to copy restricted source records into a new store. Re-running a snapshot should either reproduce the same result under the same immutable source/version conditions or explain why source history/retention prevents exact reproduction.

## 98.9 Forecasting and scenario analysis

Forecasts are optional decision-support, not facts. A forecast must identify:
- target metric and horizon;
- model/version and owner;
- training/observation window and source coverage;
- assumptions, seasonality and known structural changes;
- confidence interval or scenario range where statistically justified;
- baseline, optimistic and downside scenario definitions;
- backtest method, error measures and last validation date;
- known blind spots and conditions that invalidate the forecast.

For the first release, prefer transparent run-rate or scenario calculations only where denominators and historical coverage are valid. No opaque AI forecast, guaranteed result, automatic target adjustment or autonomous resource/budget allocation. If data is insufficient, show **forecast unavailable**.

## 98.10 Alerts, exceptions and management actions

An alert is a signal requiring review, not a command. Each alert definition includes owner, source metric/version, threshold, evaluation cadence, suppression/deduplication, severity, recipients, expiry and escalation policy.

Examples:
- material deterioration in response-time distribution;
- stage aging beyond approved service threshold;
- campaign spend reconciliation exception;
- stale catalogue/project evidence;
- unresolved client complaint or repeated issue;
- strategic key result outside approved tolerance;
- material source outage or freshness breach.

Alert workflow:
1. evaluate an approved metric/condition;
2. create or update an alert instance with evidence and deduplication key;
3. notify only authorized recipients;
4. allow acknowledge, assign review owner, link decision or create canonical task;
5. close with reason and outcome reference.

Alerts cannot reassign leads, pause campaigns, change budgets, alter partner terms, alter employee status or trigger external communication automatically.

## 98.11 Decision support and review packs

A Management Insight may propose a review question and candidate next step, but any material decision belongs in Decision Center. A review pack contains:
- reporting period and snapshot timestamp;
- executive summary with confidence/limitations;
- goal progress and key exceptions;
- sales/marketing/service/partner/business-development sections;
- finance summary only if approved and reconciled;
- decisions pending and previous decision outcomes;
- actions with canonical Task/Calendar references;
- metric/source versions and data quality appendix.

Meeting notes and action owners remain in canonical meeting/task sources. WP-10M stores references and reproducible snapshot metadata, not a parallel action tracker.

## 98.12 Permissions, privacy and fair use

Capabilities are separated:
- view executive aggregate;
- view domain aggregate within scope;
- drill down to permitted records;
- view restricted finance aggregate;
- view agent/team performance aggregate;
- view metric definitions and lineage;
- create/manage metric definitions;
- publish a metric version;
- create/manage alert definitions;
- acknowledge/assign/close alert;
- generate management snapshot;
- export approved aggregate;
- administer dashboards and access policy.

Record and field scope are enforced at query time and drill-down time. Aggregates must not leak restricted records through small-group filters, differencing or repeated exports. Apply minimum cohort thresholds/suppression rules where needed. Sensitive client, employee, partner and finance details remain in their canonical permission domains.

Agent-level comparisons require an approved purpose, transparent denominator, minimum sample size and review for role/tenure/opportunity-mix bias. No automated hiring, firing, compensation, disciplinary or employee ranking decisions may be based on WP-10M outputs. Export is permission-checked, minimized and audited. Unknown policy fails closed.

## 98.13 Reliability and data quality

Every data panel exposes one of:
- **fresh** — within the approved source SLA;
- **delayed** — source is available but outside normal freshness;
- **partial** — one or more sources or dimensions are missing;
- **unreconciled** — source totals/identities do not reconcile under the approved rule;
- **stale** — beyond the permitted freshness window;
- **unavailable** — no trustworthy result can be produced;
- **exploratory** — metric or definition is not formally approved.

Zero is displayed only when the source confirms zero under a complete and valid query. Null, missing, unknown, not applicable and zero remain distinct.

Data quality checks cover duplicate identities, missing dimensions, invalid timestamps, currency mismatch, source version drift, incomplete cohorts, late-arriving events and broken lineage links. WP-10M reports these conditions; source domains remain responsible for correcting source records.

## 98.14 Architecture and integration boundaries

WP-10M should initially be a read-model/orchestration layer over existing domain query APIs and specialized engines. It must not directly read or write domain tables across bounded contexts.

Integration principles:
- use supported, permission-aware query contracts;
- consume Attribution Engine outputs instead of rebuilding attribution;
- consume WP-10H metric/goal definitions rather than maintaining another OKR model;
- use Finance Core/CFO Cockpit approved summaries only;
- keep canonical source events and identities;
- use a governed metric catalogue as semantic metadata, not a duplicate fact store;
- cache only with explicit freshness, permission and invalidation semantics;
- use snapshot metadata and result fingerprints for reproducibility;
- do not assume an API, event or provider exists until verified in source audit.

No schema, API route, materialized view, warehouse, queue, provider or migration is authorized by this document.

## 98.15 Operational governance and ownership

- Agency owner: approves executive metric set, strategic thresholds, sensitive use and publication policy.
- Metric owner: accountable for definition, interpretation and business use.
- Data/source steward: accountable for canonical source quality and correction.
- Analytics steward: maintains metric catalogue, query versions, lineage and dashboard consistency.
- Domain owner: validates domain semantics and access boundaries.
- Manager: reviews scoped insights and routes decisions/actions through canonical systems.

Metric lifecycle: proposed → reviewed → approved → active → deprecated → retired. Approval records include owner, version, effective date, scope, limitations and review date. Threshold changes and restatements are versioned. A dashboard owner cannot unilaterally change a canonical domain definition.

## 98.16 Release slices

**Slice 0 — evidence and semantic inventory**
- inventory existing analytics/query APIs and metric definitions;
- map each proposed KPI to a canonical owner and source;
- identify duplicates, missing denominators, event-clock mismatches and access gaps;
- no new UI or data persistence.

**Slice 1 — management overview**
- read-only executive overview;
- approved goals from WP-10H;
- selected CRM/sales funnel metrics from canonical sources;
- data freshness/coverage indicators;
- links to existing domain screens and Decision Center;
- no agent finance, forecasting or autonomous alerts.

**Slice 2 — domain management views**
- sales/team operations, marketing attribution, client experience, partner/supply and business-development views;
- all reuse canonical query contracts;
- permission-aware drill-down and snapshot metadata.

**Slice 3 — governance and review**
- metric catalogue lifecycle, reproducible review packs, approved alert definitions and quality exceptions;
- alert acknowledgment and canonical task/decision references.

**Slice 4 — validated scenarios**
- optional forecasting/scenario analysis only after historical coverage, backtesting and owner approval;
- no automated operational execution.

## 98.17 Implementation backlog

| ID | Priority | Work item | Exit evidence |
|---|---|---|---|
| MBI-01 | P0 | Inventory existing analytics endpoints, reports and specialized engines | Source-to-metric inventory |
| MBI-02 | P0 | Define canonical domain ownership for every executive metric | Ownership matrix |
| MBI-03 | P0 | Create versioned metric definition schema and lifecycle | Metric catalogue contract |
| MBI-04 | P0 | Define cohort, event-clock, timezone and denominator conventions | Semantic rules |
| MBI-05 | P0 | Define null/zero/unknown/partial and freshness semantics | Data-state contract |
| MBI-06 | P0 | Define permission and aggregation-suppression model | Access/privacy matrix |
| MBI-07 | P0 | Map WP-10H goal/key-result references to metric versions | Goal-metric contract |
| MBI-08 | P0 | Reuse CRM/Event Core sales analytics and verify metric semantics | CRM metric evidence |
| MBI-09 | P0 | Reuse Attribution Engine outputs and reconciliation states | Attribution integration contract |
| MBI-10 | P0 | Define agency finance summary boundary; keep agent finance deferred | Finance scope decision |
| MBI-11 | P1 | Design Executive Overview and freshness/coverage panel | UX and read-model spec |
| MBI-12 | P1 | Define sales funnel and stage-aging views | Sales dashboard contract |
| MBI-13 | P1 | Define fair agent/team operations measures and minimum samples | Fair-use metric policy |
| MBI-14 | P1 | Integrate WP-10I client-experience and complaint indicators | Service metric mapping |
| MBI-15 | P1 | Integrate WP-10K partner/supply and WP-10L growth portfolio views | Partner/growth mapping |
| MBI-16 | P1 | Define snapshot, lineage and reproducibility contract | Snapshot specification |
| MBI-17 | P1 | Define alert lifecycle, deduplication and escalation governance | Alert contract |
| MBI-18 | P2 | Define management review packs and canonical action/decision links | Review-pack specification |
| MBI-19 | P2 | Evaluate forecasting readiness and backtesting requirements | Forecast validation report |
| MBI-20 | P2 | Define export, retention, audit and dashboard administration | Governance acceptance pack |

## 98.18 Acceptance scenarios

Specification only; NOT RUN.

1. Every published metric has a stable ID, owner, version and approved status.
2. Every metric exposes numerator, denominator, cohort, grain, event clock and inclusion rules.
3. A metric without an approved definition is labelled exploratory and excluded from formal goal evaluation.
4. A changed definition creates a new immutable version.
5. A historical snapshot retains the metric/query versions and parameter set used.
6. Missing source data is not displayed as zero.
7. Zero is shown only when source completeness supports a true zero.
8. Null, unknown, not-applicable, partial and zero remain distinguishable.
9. Every panel displays source freshness and coverage/reconciliation state.
10. A stale source is visibly labelled and does not silently appear current.
11. Cross-period comparisons reject or qualify incompatible metric versions/cohorts.
12. Lead cohorts and spend-date totals are not mixed into an unsupported conversion/ROI metric.
13. Currency and timezone semantics are explicit wherever relevant.
14. Drill-down enforces record and field scope independently of aggregate visibility.
15. Small-group filters cannot reveal restricted individual records through differencing.
16. Export applies the same or stricter permission and suppression rules as on-screen views.
17. Sales funnel values come from canonical CRM/Event Core sources.
18. WP-10M does not mutate lead, booking, showing, deal or inventory state.
19. Marketing performance reuses Attribution Engine outputs and does not calculate a second attribution result.
20. Attribution reconciliation exceptions and unmatched dimensions remain visible.
21. Agent/team measures use approved denominators, minimum sample sizes and role-scope context.
22. Activity counts are not presented as standalone measures of sales quality or employee value.
23. No automated personnel decision is made from WP-10M metrics.
24. Client-experience measures link to WP-10I canonical records and do not create a duplicate complaint database.
25. Partner health and terms remain owned by WP-10K.
26. Business-development pipeline and qualification remain owned by WP-10L.
27. Goal progress references the approved WP-10H goal and metric versions.
28. Agency finance indicators are shown only from authorized, approved and reconciled Finance Core/CFO Cockpit outputs.
29. Agent finance remains absent/deferred in the first release.
30. No local ledger, commission, payout, payroll, cash or payment model is created.
31. A forecast discloses model, horizon, data coverage, assumptions, validation and uncertainty.
32. Forecast is unavailable when historical coverage or validation is insufficient.
33. An alert is a review signal and cannot execute an operational mutation.
34. Alert deduplication, owner, severity, expiry and closure reason are recorded.
35. A management insight links to a Decision Center decision or canonical Task where appropriate.
36. WP-10M does not create a parallel task, calendar or approval tracker.
37. A management snapshot records cutoff, filters, query versions and result fingerprint.
38. Broken or unauthorized lineage links show unavailable rather than copied restricted content.
39. Metric deprecation preserves historical snapshots and explains replacement mapping.
40. WP-10M does not create a second CRM, attribution engine, finance system, goals engine, partner system or generic BI warehouse by default.

## 98.19 Open owner decisions

1. Which 8–12 metrics constitute the first executive overview, and which are explicitly excluded?
2. Who is the accountable owner for each executive metric and its business interpretation?
3. Which existing Event Core analytics endpoints are authoritative for each sales-funnel stage?
4. Which cohort and event-clock conventions are mandatory across management reports?
5. What freshness SLAs apply to CRM, catalogue, campaign, partner, service and finance data?
6. What minimum sample thresholds apply to agent/team comparisons and small-group suppression?
7. Which agent/team metrics may managers see, and for what approved operational purpose?
8. Which metrics are prohibited from compensation, ranking or disciplinary use?
9. Which WP-10H goals and key results should appear on the first executive overview?
10. Which Attribution Engine outputs are sufficiently approved for management use, given its current draft status?
11. Which agency-level Finance Core/CFO Cockpit indicators are approved for display, and on what accounting/cash basis?
12. Confirm agent finance remains deferred from WP-10M first release.
13. Who may approve, publish, restate and deprecate metric definitions?
14. Which thresholds justify management alerts, and who owns escalation?
15. Should management snapshots be weekly, monthly, or both, and what retention applies?
16. Which forecast use cases, if any, have enough historical data and a measurable validation target?
17. Which data quality issues block publication versus permit a qualified/partial view?
18. Which exports are permitted, for which roles, and with what audit/retention controls?
19. Which dashboards belong to agency-wide management versus team-scoped managers?
20. What is the first-release scope: executive overview only, or executive overview plus sales funnel?

## 98.20 Readiness conclusion and next sequence

**Verdict: WP-10M is a target architecture contract, not an implemented analytics product.** The safest first release is not a giant dashboard. It is a small executive overview built from a verified metric inventory, approved definitions, canonical CRM analytics, WP-10H goals and explicit freshness/permission states.

Recommended sequence:
1. Complete MBI-01..MBI-10 as a source and semantic audit before designing new storage or APIs.
2. Resolve owner decisions 1–13, especially metric ownership, cohorts, fair-use rules and finance boundary.
3. Verify current Event Core and Attribution Engine outputs against their actual source implementations and tests; do not infer runtime readiness from draft contracts.
4. Publish a minimal metric catalogue and select the first 8–12 executive indicators.
5. Implement a read-only overview using existing authorized query paths; prove scope enforcement and source freshness.
6. Add domain dashboards only where they materially improve management decisions and cannot be served by existing screens.
7. Add snapshots, alerts and forecasting only after reproducibility, governance and validation gates pass.

**Release boundary:** documentation only. No code, schema, migration, route, permission, UI, query, materialized view, warehouse, source event, metric definition, dashboard, alert, task, decision, finance event, payment, agent financial feature, employee evaluation, provider, credential, test, CI, runtime, browser, database, environment, export or deployment change is made. All 40 scenarios are NOT RUN. Agent finance remains DEFERRED. Existing specialized analytics remain canonical. WP-09P/Q/R gates remain open, Gate B remains closed, release remains INTERNAL_ONLY / NOT_RELEASE_READY, and `main` is untouched.


## Current-main availability reconciliation — 2026-12-24

This WP-10M document remains a target architecture / owner-review draft, not an implemented management analytics product. The current-main implementation catalog and source manifest are authoritative for source and runtime availability. Sales analytics, KPI, operations, marketing analytics/spend and workflow foundations must not be treated as mounted management reporting merely because repositories, query contracts, UI fragments or candidate-branch routes exist.

Current first-slice runtime composition does not mount a management analytics dashboard or the broader sales/KPI/marketing/operations read models. The root CFO Cockpit remains a separate local application and is not a canonical Event Core Finance or live CRM reporting source. Finance Core is not mounted. No metric catalogue, metric owner/versioning process, cohort/freshness/coverage publication contract, approved agent-comparison policy, management snapshot retention policy or export permission model is accepted as a production reporting control.

The WP-10M recommendations and its owner questions remain proposals. Do not create a warehouse, snapshot store, alerting system, forecasts, employee ranking, compensation/disciplinary metric or financial KPI on the basis of this draft. First reconcile each proposed metric to a mounted canonical source, define its formula/denominator/time basis/coverage/freshness and access policy, and obtain owner approval. Static documentation reconciliation only; no source, schema, query, UI, metric, policy, test, database or deployment change was made.

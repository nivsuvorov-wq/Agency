# KEY OS — showing management analytics contract (2026-12-12)

## Status

**METRIC CONTRACT + BRANCH IMPLEMENTATION. NOT DEPLOYED OR RUNTIME-VERIFIED.** The operational showing read model is implemented in the existing Sales Analytics → Widget Aggregation → Local Admin path on the working branch. This does not authorize KPI targets, incentives, direct showing-to-booking attribution or changes to legacy `meetings_logged`.

## 1. Management principles

1. A scheduled calendar event is not a held showing.
2. Count one client appointment once, regardless of how many projects or apartments it contains.
3. Separate scheduled, resolved, held, cancelled and no-show populations. Never combine them into a single "meeting count".
4. Show counts and rates with their denominators, date cohort, data coverage and unresolved count.
5. Separate agent-controlled execution from inventory availability, lead-source quality and buyer decisions.
6. Do not rank agents or attach compensation to a metric until assignment/ownership and event attribution are reliable.
7. Do not infer causation from chronology. A booking after a showing is not automatically caused by that showing.

## 2. Three management layers

### A. Daily operational control (team lead / manager)

| Metric | Definition | Management use |
|---|---|---|
| Upcoming showings | Distinct showing-purpose events scheduled in selected horizon | Workload and readiness |
| Unconfirmed client appointments | Upcoming events without a recorded buyer confirmation | Prompt agent follow-up; only after confirmation capture exists |
| Events awaiting result | Past appointments with no explicit attendance outcome | Data hygiene and manager follow-up |
| Held today / period | Distinct events explicitly marked `held` | Actual activity volume |
| Buyer no-shows | Explicit `buyer_no_show` events | Understand attendance friction |
| Cancelled / rescheduled | Cancelled original events; reschedule is a separate new event | Distinguish cancellation from no-show |
| Follow-up coverage | Held events with a linked next-step task / all held events | Ensure client work continues |
| Overdue follow-ups | Open tasks past due that belong to showing outcome interactions | Operational discipline |

Do not label an appointment "unconfirmed" based on employee attendee responses. Until buyer confirmation is a first-class capture, show this metric as unavailable rather than infer it.

### B. Sales execution and conversion

| Metric | Definition | Caveat |
|---|---|---|
| Held showings per lead | Count distinct held appointments per lead | Repeated visits remain separate events |
| Qualification → first held showing | Elapsed time from verified qualification timestamp to first held event | Requires reliable qualification timestamp |
| Held showing → booking conversion | Leads with at least one held showing in cohort that later book within defined window / eligible leads in that cohort | Lead-level association, not causal attribution |
| Time from first held showing to booking | Median elapsed time among cohort leads that book | Report non-converted cohort separately |
| Repeat showing rate | Leads with 2+ held events / leads with ≥1 held event | May signal careful consideration or friction; not inherently good/bad |
| Post-showing next-step coverage | Held events with an explicit next-step task / held events | Do not count unrelated tasks |
| Client reaction distribution | Counts by controlled reaction after held showing | Use as descriptive feedback, not AI sentiment or purchase probability |

Conversion cohort proposal: cohort by date of the first held showing. Observe bookings for a documented 60-day window initially as a reporting convention, not a business truth or universal attribution rule. Display cohort maturity: immature cohorts must not be compared to fully observed cohorts. The 60-day window can be revised after actual agency sales-cycle evidence. A deal must be tied to the same lead; a booking for another lead is not conversion.

### C. Inventory and management diagnosis

| Metric | Definition | Why it matters |
|---|---|---|
| Showings by project / property | Distinct held events associated with each referenced project/unit | Identify actual client interest, not just listing views |
| Project interest after showing | Client reaction by project/property | Distinguish popular inventory from low-fit inventory |
| No-show / cancellation by project and time slot | Rates with denominator and minimum sample size | Detect access, logistics or scheduling friction |
| Held → booking by project | Lead cohort conversion, clearly labelled observational | Compare inventory performance with source/price context |
| No suitable inventory feedback | Explicit result reason where the buyer's request could not be served | Expose supply gaps; do not blame agent automatically |
| Agent workload and outcomes | Events by accountable agent only when ownership at event time is recorded | Avoid attributing manager-created events to the wrong agent |

Do not publish tiny-sample project or agent rankings. Show counts and confidence/context before percentages.

## 3. Outcome vocabulary needed for trustworthy reports

Attendance result (one mutually exclusive value):
- `held` — client-facing showing actually took place;
- `buyer_no_show` — buyer did not attend;
- `other_not_held` — did not take place for another reason;
- unresolved — no result yet; not a fourth stored result if null can represent it.

Cancellation remains the calendar event's scheduling status and is excluded from no-show denominator. Rescheduling retains the cancelled original event and creates a new event. Never silently convert a cancelled event to no-show.

Post-showing client reaction (separate from attendance):
- `interested`
- `considering`
- `not_interested`
- `wants_another_showing`
- `no_feedback_yet` (prefer null/unresolved rather than forcing an answer)

Reason when not held / not suitable (optional, controlled only if operationally useful): buyer unavailable, agent unavailable, access/logistics, inventory unavailable, other. Keep factual notes optional. Do not overload client reaction with operational failure reason.

## 4. Critical attribution gaps in current source

Static inspection of `crm-sales-analytics-repository.mjs`, `agent-kpi-repository.mjs`, `crm-calendar-event-repository.mjs`, migrations 003, 029 and 035 found:

- Current sales analytics `meetings_logged` counts outbound interactions with `channel='meeting'`; it is not calendar appointments and not verified held showings.
- Existing monthly agent KPI plans permit `meetings_logged`; it must not be renamed to "held showings" or used as a showing KPI without a new evidence source.
- Calendar events have lead/contact, creator, staff attendees and schedule status, but no explicit purpose, attendance result, buyer RSVP or accountable agent field.
- Calendar creator is not a reliable accountable-agent field: a manager or coordinator may create an event for an agent.
- Staff attendee responses are not buyer confirmation.
- Interactions are not linked to calendar events. Tasks link to interactions, but without an event link they cannot reliably be counted as showing follow-ups.
- Booking records link to leads and canonical project/property; they do not carry a showing-event reference or explicit showing attribution.
- Lead responsible user may change over time; current lead owner is not necessarily the agent who conducted an earlier showing.

Consequently, a reliable per-agent held-showing KPI and event-to-booking attribution cannot be produced from current data. Do not substitute `created_by`, current lead owner, free-text event title, all meeting interactions or chronological proximity.

## 5. Minimum data prerequisites (candidate, not implementation approval)

1. Explicit event purpose (showing vs generic meeting) so ordinary meetings are excluded.
2. Explicit accountable agent on the event, distinct from creator and staff attendees, with audit/history.
3. Explicit attendance result, separate from calendar scheduling status.
4. Typed event-to-inventory association (one appointment may include multiple projects/properties).
5. Nullable event reference on the post-showing interaction; follow-up task remains linked to that interaction.
6. Client confirmation only if the product introduces a real confirmation channel; otherwise do not show confirmation coverage as if known.
7. Qualification timestamp/source and event time-zone policy before cycle-time metrics.
8. Booking attribution rule: lead-cohort association for observational conversion; explicit event/deal link only if management later needs direct attribution and agents can capture it without friction.

Do not add all prerequisites pre-emptively. Deliver them in the smallest slices required for the first useful reports.

## 6. Recommended dashboard order

**First release (operationally useful):**
- Upcoming appointments
- Past appointments awaiting outcome
- Held / buyer no-show / other-not-held / cancelled
- Follow-up task coverage and overdue follow-ups
- Breakdown by date and team; by agent only after accountable-agent data exists.

**Second release (after cohort integrity):**
- Held showings per lead
- Qualification-to-first-held-showing time
- First-held-showing cohort conversion to booking within the defined window
- Time to booking and repeat-showing rate
- Project/property interest distribution.

**Later, only with evidence:**
- Agent performance comparison and KPI plans
- Project effectiveness ranking
- Compensation-linked targets
- Predictive scores or AI recommendations.

## 7. KPI policy

No numeric target is proposed here. First collect a stable baseline over several complete cohorts and segment by lead source, project/inventory availability and cohort maturity. Do not compare agents with materially different lead volume or inventory access without normalization. Do not reward raw appointment volume, raw no-show counts, or meeting log volume.

The existing `meetings_logged` KPI should be treated as a legacy activity metric until replaced through a separately reviewed KPI-plan versioning/migration strategy. Do not silently reinterpret old plans.

## 8. Evidence and limits

Static source files inspected:
- `src/crm-sales-analytics-repository.mjs`
- `src/agent-kpi-repository.mjs`
- `src/crm-calendar-event-repository.mjs`
- `src/crm-calendar-repository.mjs`
- `sql/003_crm_interactions_tasks.sql`
- `sql/029_agent_kpi_plans.sql`
- `sql/035_crm_calendar_events.sql`

No tests, Actions, runtime, production DB, deployment or provider calls were performed. This is a source-based design proposal, not verification of deployed database state.


## 9. Existing KEY OS analytics — source audit (2026-12-12)

**Conclusion: extend the existing analytics workspace; do not create a separate showing dashboard or parallel BI repository.** The current branch already contains a manager-facing analytics stack and Local Admin panels.

### Existing capabilities found

1. **Sales Analytics** — `crm-sales-analytics-repository.mjs`, exposed as `GET /api/crm/analytics/sales` and consumed by the Local Admin Sales Analytics panel:
   - lead cohort by `received_at`;
   - leads with bookings, booking count, completed/cancelled/active bookings;
   - booking lifecycle stage distribution and bottlenecks (average/median/max age and aging buckets);
   - lifecycle stage duration and stage-transition rates;
   - first outbound response count and average/median response time;
   - agent outbound interactions, legacy `meetings_logged`, completed tasks and overdue open tasks;
   - booking outcomes by immutable `booking_agent_id`.

2. **Widget Aggregation / management dashboard** — `crm-widget-aggregation-repository.mjs`, exposed as `GET /api/crm/analytics/widgets`:
   - composes Sales Analytics and Marketing Analytics instead of duplicating their SQL;
   - normalized metric cards and a simple lead → leads with booking → completed leads funnel;
   - source/campaign rows, agent activity/outcomes, stage counts/durations/transitions;
   - optional equal-length previous-period comparison with null-safe rates and deltas.
   - This funnel is not the full buyer journey: it does not yet include qualification or held showing.

3. **Marketing Analytics** — `crm-marketing-analytics-repository.mjs`, exposed as `GET /api/crm/analytics/marketing`:
   - lead source/channel and UTM campaign cohorts;
   - booking and completed-deal outcomes, cancellation/completion rates;
   - first response times by source;
   - recorded marketing spend and source/campaign reconciliation;
   - spend per lead/booking/completed deal where currency and matched denominators are available. This is not a complete profit/ROMI model.

4. **Agent KPI plans and actuals** — `agent-kpi-repository.mjs`, exposed through `/api/crm/kpi/*` and the Local Admin “Планы и KPI агентов” panel:
   - immutable monthly plan versions and actual-vs-target calculation;
   - supported metrics include leads, first responses, average response time, `meetings_logged`, bookings, completed deals and completed tasks.
   - UI label for `meetings_logged` is “Встречи”, but source calculation is outbound interactions with `channel='meeting'`; it is not a calendar showing and must not be renamed or repurposed.

5. **Operations and finance** — manager operations overview, finance read model and finance UI are also present as separate existing contours. They should remain separate domain views, not be duplicated inside a showing report.

### What changed after showing migrations 054/055

The earlier sections 4–5 describe the original pre-implementation data gaps. The current branch now has source-level fields and links for:
- event purpose (`meeting|showing`);
- event-time responsible agent;
- attendance result (`held|buyer_no_show|other_not_held`);
- interaction → calendar event link;
- task → calendar event link for the no-show recontact task and held-showing follow-up.

Therefore the first operational showing indicators can now be derived inside the existing Sales Analytics / widget aggregation read model, without a new showing aggregate:
- distinct showing appointments by schedule state and attendance result;
- past completed showings awaiting attendance result;
- buyer no-shows and other-not-held, separately;
- held showings;
- event-linked follow-up/recontact task coverage and overdue status.

These are still **source-derived candidate indicators**, not implemented report fields. Migrations 054/055 are not applied, so no database or deployed-data coverage is verified. Existing events default to `meeting`; do not backfill historical showings by guessing.

### Remaining limitations before trustworthy extended metrics

- Qualification timestamp: no verified canonical timestamp/source for the combined qualification process was established; qualification → showing cycle time remains blocked.
- Inventory attribution: no typed event → project/property association is implemented; project/property reporting remains blocked.
- Booking attribution: deal is linked to lead and inventory, not directly to a showing event. A lead-level cohort association may later be reported as observational, not as direct or causal showing conversion.
- Buyer confirmation: no client RSVP channel; confirmation coverage remains unavailable.
- Event-time responsible agent exists in the showing extension, so showing workload/outcomes can be grouped by that field after migration deployment and coverage verification. Do not use current lead owner or event creator.
- Existing agent KPI metric catalogue and immutable historical plans still contain `meetings_logged`; do not silently change its meaning. A new held-showing KPI would require a separately versioned metric and baseline decision.

### Recommended integration, not a new analytics product

1. First add operational showing measures to the existing Sales Analytics report contract and its current dashboard composition: held / no-show / other-not-held / unresolved / cancelled, plus event-linked next-step coverage.
2. Keep the existing date filter, manager authorization, previous-period comparison and Local Admin analytics navigation.
3. Add denominators and coverage counts; distinguish appointment-period counts from event-cohort conversion.
4. Only later consider lead-level held-showing → booking cohort conversion after a documented observation window and same-lead rule. Clearly label it observational.
5. Defer qualification cycle time, inventory effectiveness, buyer confirmation and showing-specific agent KPI until their source data exists and is deployed.

No new code, schema, API or UI was added during this audit. Static source inspection only; no tests, Actions, browser/runtime checks, migration execution, database access or deployment.


## 10. First operational showing analytics slice — implemented on branch (2026-12-12)

The existing Sales Analytics read model now includes a `showings` projection, using existing calendar and task tables; Widget Aggregation passes it through and builds equal-length previous-period count comparisons; the existing Local Admin Sales Analytics panel renders it. No separate endpoint, repository, table, aggregate, dashboard or KPI metric was introduced.

### Report semantics

- Cohort is based on appointment `starts_at` within the selected UTC date range. It is not the lead-received cohort used by the existing deal funnel. The two populations are intentionally not merged into a conversion funnel.
- `appointments`: all showing-purpose calendar events in the appointment-date cohort, including cancelled events.
- `upcoming`: scheduled appointments whose `starts_at` is at or after database `now()`.
- `awaiting_result`: appointments whose `ends_at` has passed, which are not cancelled and have no attendance result. This includes past scheduled events not yet marked completed as well as completed events awaiting an explicit attendance result.
- `held`, `buyer_no_show`, `other_not_held`: counts from explicit attendance results only.
- `cancelled`: calendar status only; excluded from awaiting-result and attendance-result counts.
- Held follow-up coverage: held events with at least one event-linked task whose status is not cancelled, divided by held events.
- Buyer-no-show recontact coverage: no-show events with at least one event-linked task whose status is not cancelled, divided by buyer no-shows.
- Overdue showing follow-ups: event-linked tasks in `open` status whose `due_at` is before database `now()`, for showing events in the selected appointment-date cohort.
- Agent breakdown uses `responsible_agent_id` recorded on the showing event, not event creator, current lead owner, or interaction actor.

### UI and comparison

- Rendered inside the existing Sales Analytics panel with its existing 30/90-day range controls and refresh behavior.
- Shows operational counts, held follow-up coverage, no-show recontact coverage, overdue tasks, and responsible-agent breakdown.
- The previous-period comparison uses the same appointment-date cohort definition and equal-length date range.
- The showing section is deliberately separate from the deal funnel: it is an operational event cohort, not a lead conversion denominator. No causal showing → booking conversion is displayed.

### Dependencies and limits

- Query depends on columns introduced by migrations 054/055. Those migrations remain unapplied; the report is not available against a database that has not received them.
- No historical showing backfill or inference is performed; old calendar events retain the default purpose `meeting`.
- No qualification-to-showing timing, buyer confirmation, inventory/project analysis, or direct event-to-booking attribution is reported.
- No showing-specific agent KPI or compensation target is created. Legacy `meetings_logged` remains unchanged.
- Static source review only. No tests, Actions, browser/runtime checks, migration execution, database access or deployment.


Implementation refinement: the task rollup is restricted to showing events inside the selected appointment-date cohort rather than aggregating every event-linked task in the database. Upcoming means scheduled starts within the selected date range that have not yet started; it is not a rolling future-horizon count. Held follow-up coverage is a descriptive ratio (held events with an event-linked non-cancelled task / all held events), not a newly imposed rule that every held showing must always create a task. The UI labels its denominator accordingly.

# KEY OS — Marketing Attribution Engine

**Status:** DRAFT / OWNER_DECISIONS_REQUIRED / INTERNAL_ONLY  
**Date:** 2026-12-10

## 1. Purpose

The Marketing Attribution Engine is a deterministic read/compute layer. It consumes raw lead and UTM observations, approved directory mappings (when they exist), the existing spend ledger and approved outcome facts. It must explain what matched, what did not, which rule/version was used and what each metric measures.

It is not a fuzzy matching engine. It must never mutate raw leads, UTM metadata, booking/deal lifecycle history or the existing spend ledger.

## 2. Current baseline and limitations

Current Event Core Marketing Analytics already:
- groups lead cohorts by raw lead source/channel and UTM source/medium/campaign;
- evaluates lead, booking and completed-deal outcomes and timing;
- groups append-only spend entries by spend date, source, channel, campaign and currency;
- exposes period unit-cost proxies (CPL, cost per booking, cost per completed deal);
- exposes spend reconciliation states based on exact source/channel and exact UTM tuple comparisons.

These comparisons are diagnostic conventions. They do not prove that a particular spend entry caused or is individually attributable to particular leads/deals. Spend-date totals and lead-received-date cohorts use different event clocks. A partial text match is not complete attribution. Current data does not establish a validated spend-to-lead or spend-to-revenue allocation key.

## 3. Logical engine stages

1. Input snapshot: select report period, cohort definition, spend window, currency scope and data cutoff.
2. Raw dimension extraction: preserve exact lead fields, UTM values, spend labels, provenance and null/empty distinctions.
3. Directory resolution: if an approved mapping version is selected, resolve exact aliases in their own namespace and valid-time interval. Otherwise leave dimensions raw/unmapped.
4. Cross-domain attribution: apply only an explicitly approved attribution-rule version defining joins between namespaces and domains. Aliases alone never join spend to leads.
5. Outcome enrichment: attach booking/completion outcomes using existing canonical CRM relations and documented cohort semantics.
6. Spend reconciliation: report exact, partial, unmatched and ambiguous groups with explicit evidence and denominators.
7. Metric calculation: compute only metrics whose numerator, denominator, cohort, time basis and currency are defined.
8. Reconciliation and diagnostics: prove raw totals equal resolved + unresolved + ambiguous totals; expose coverage and exclusions.
9. Report manifest: return rule versions, mapping version, query window, data cutoff, cohort basis and calculation definitions for reproducibility.

The engine should be deterministic for a fixed input snapshot and version set.

## 4. Input and output contract

### Request

A future report request may specify:
- period: inclusive start and exclusive end, with timezone explicitly declared;
- cohort basis: lead_received_at, spend_date, booking_date or another explicitly supported event clock;
- spend window, separately declared when different from the lead cohort window;
- mapping version: explicit immutable snapshot or raw_only;
- attribution-rule version: explicit approved rule or none;
- effective-time policy: as_known_then or corrected_history, only after owner selection;
- data_as_of: immutable cutoff for late-arriving facts;
- currency scope: one currency or an explicitly approved conversion policy;
- dimensions and grouping levels from a server-side allowlist.

The client cannot supply SQL, table/column names, actor identity, role, arbitrary join expressions or unapproved rule definitions.

### Response

Return:
- report manifest and version identifiers;
- raw and resolved dimensions side by side;
- resolution status: resolved, unmapped, ambiguous, not_applicable;
- attribution status: attributed, partial, unmatched, ambiguous, not_applicable;
- source evidence counts and separately labelled lead/booking/deal counts;
- metric values plus definitions, units and denominator counts;
- currency per amount and unit-cost result;
- exclusions, null-denominator reasons and data-quality warnings;
- raw/resolved reconciliation totals.

Do not expose contact PII or unnecessary row-level client data in aggregate reports.

## 5. Resolution contract

For each field:
1. derive its namespace from a trusted schema/provider contract;
2. retain the exact raw value;
3. apply the selected immutable mapping version and valid-time policy;
4. resolve only one approved exact alias within that namespace;
5. leave zero matches unresolved;
6. mark multiple or conflicting matches ambiguous;
7. never fall back silently to lowercasing, trimming, fuzzy matching or cross-namespace equality.

Technical normalization may generate review candidates only. It is not a production resolver unless separately approved.

Every resolved row/group carries mapping version and resolution status. A report without an approved mapping version explicitly identifies itself as raw-value reporting.

## 6. Attribution contract

A cross-domain rule must explicitly identify:
- source and target domains (for example, spend entry to campaign cohort);
- namespaces and fields on each side;
- join cardinality and uniqueness requirements;
- required and optional dimensions;
- treatment of missing, empty and conflicting values;
- provider/account/property scope where relevant;
- event-time/effective-time policy;
- allocation policy when one spend group can match multiple cohorts;
- currency and tax/agency-fee treatment where applicable;
- rule version, approval reference and effective interval.

A spend row matching several cohorts cannot be duplicated into each cohort as if the full amount belonged to all of them. Until an approved allocation policy exists, report it as shared/unallocated or period-level spend; do not allocate by guess, equal split or lead count.

A partial match must not be promoted to attributed. An exact string match is evidence of matching keys under the current rule, not proof of causal marketing impact.

## 7. Metric catalogue and definitions

Every metric publishes numerator, denominator, cohort basis, event clock, unit and null behavior.

| Metric | Proposed definition | Preconditions / limits |
|---|---|---|
| Leads | Distinct leads received in selected lead cohort | State cohort timestamp and data cutoff |
| Booked leads | Distinct cohort leads with at least one qualifying booking | Booking definition and observation window explicit |
| Completed leads | Distinct cohort leads with a qualifying completed outcome | Do not confuse with completed booking count |
| Spend | Sum of ledger amounts in selected spend-date window | Group by currency; no implicit FX |
| Period CPL | Spend in spend-date window / leads in selected lead cohort | Period efficiency proxy only; not cohort-attributed CAC |
| Period cost per booking | Spend in spend-date window / bookings attributed by declared cohort rule | If cohort linkage is not proven, label as period proxy |
| Period cost per completed deal | Spend in spend-date window / completed outcomes in declared cohort | Not true CAC without spend-to-deal attribution |
| Attributed CPL/CPB/CPD | Attributed spend / corresponding cohort outcome | Requires approved attribution and allocation rule |
| CAC | Approved acquisition cost attributable to a defined acquired customer/deal / defined acquired customers/deals | Owner must define cost scope, customer/deal identity, period and allocation; current proxy is not CAC |
| Revenue | Recognized agency revenue under an approved accounting source and event definition | Gross property price is not agency revenue |
| ROAS | Attributed advertising revenue / attributed advertising spend | Requires reliable revenue and spend attribution; distinguish gross revenue from agency commission |
| ROMI | (Incremental attributable marketing contribution − marketing investment) / marketing investment | Requires approved contribution margin, baseline/causal method and cost scope; not derivable from current fields |

Zero denominator returns null with a reason, never zero or division by one. Negative/credit spend entries must follow an approved ledger policy and remain traceable. Rates use distinct-lead denominators unless explicitly labelled otherwise. Booking counts and lead counts must not be interchanged.

## 8. Cohorts, observation windows and censoring

- A lead cohort is keyed by lead receipt time; a spend cohort is keyed by spend date. They are separate unless a rule links them.
- Booking and completion outcomes use explicit observation windows and event cutoffs.
- Recently received leads have less time to convert. Report cohort maturity or censoring; do not treat not-yet-converted leads as failures.
- Late-arriving spend, UTM corrections and lifecycle events use a declared data_as_of cutoff.
- Compare periods only when cohort definitions, observation windows, currency scope and maturity are comparable.
- Do not silently use the latest deal state to rewrite an earlier period without a stated event-time rule.

## 9. Currency and financial controls

- Keep currencies separate by default.
- Any FX conversion requires approved provider, rate timestamp/date, base currency, rounding and missing-rate behavior.
- Do not aggregate nominal amounts across currencies.
- Define whether spend is gross/net of VAT, refunds, agency fees and platform credits before financial ROI metrics.
- Revenue source must represent agency-recognized revenue/commission, not property transaction value unless owner explicitly chooses and labels otherwise.
- No ROI/ROAS/ROMI output while revenue and attribution policies are unapproved.

## 10. Quality, coverage and reconciliation

Required diagnostics:
- raw group totals;
- resolved totals;
- unmapped totals;
- ambiguous totals;
- exact/partial/unmatched spend groups;
- spend amount by currency and attribution status;
- missing source/UTM fields;
- duplicate/colliding mapping candidates;
- rows excluded by invalid or conflicting rules;
- report-data freshness and cutoff.

Acceptance invariant for each additive fact domain:
raw_total = resolved_total + unmapped_total + ambiguous_total
with intentionally excluded/not_applicable rows separately explained. Lead, booking, deal and spend totals reconcile independently; never add unlike measures together.

For spend allocation, allocated + unallocated amounts must equal eligible ledger spend per currency and report window. Allocation cannot duplicate money.

## 11. Security and ownership

- Event Core is the only future canonical backend, query and persistence owner.
- Local Admin is a client and must not compute authoritative attribution or write mappings.
- Protected routes remain unavailable until trusted principal, role/action authorization, resource scope, CSRF/Origin controls and security tests are complete.
- The server selects approved rule/mapping versions; client input is validated against allowlists.
- No arbitrary query construction from user-provided dimensions.
- Aggregate response respects employee access scope and avoids leaking restricted lead/contact data.
- Any future mapping write and audit append must be atomic, versioned and idempotent.
- No production data migration, deployment or external marketing-platform integration is authorized by this draft.

## 12. Performance and caching

- Cache keys include period bounds, timezone, cohort basis, spend window, data cutoff, mapping version, attribution-rule version, currency policy and all query dimensions.
- Invalidate or version caches when source facts, mapping versions or attribution rules change.
- Use bounded query windows, allowlisted dimensions, server-side pagination/aggregation and SQL-level limits.
- Do not fetch unbounded raw event histories for dashboard widgets.
- A cache hit must never cross authorization scope or report-version boundaries.

## 13. Owner decisions required

1. Which source/UTM/spend namespaces exist, and what is their exact field ownership?
2. Which spend fields map to which lead/UTM fields, if any?
3. What is the approved campaign identity and join cardinality?
4. Is spend attribution one-to-one, many-to-one, shared or allocated? What allocation policy is acceptable?
5. Which event clock defines each report and each period comparison?
6. What observation window and maturity rule define conversion?
7. Do historical reports use as-known-then or corrected-history?
8. What counts as an acquired customer/deal for CAC?
9. What is agency revenue: commission, net commission, fee, or another recognized amount?
10. Which costs belong in CPL/CAC/ROMI (platform spend only, agency fees, staff costs, VAT, refunds)?
11. What currency conversion source and policy are approved?
12. Who approves attribution rules, historical restatements and financial metric definitions?
13. What freshness and late-arrival policy applies?

Until these decisions are approved, retain current raw cohort and period-proxy reports. Do not claim campaign-level CAC, ROI, ROAS or ROMI.

## 14. Implementation sequence after approval

1. Freeze namespace, campaign identity and attribution policy.
2. Build synthetic fixtures covering exact, partial, unmatched, ambiguous, multi-cohort and multi-currency cases.
3. Implement a pure deterministic resolver with explicit mapping/rule versions; no DB writes.
4. Implement read-only Event Core query contracts and bounded SQL aggregation.
5. Prove reconciliation invariants and historical reproducibility.
6. Add protected routes only after auth/RBAC/CSRF/audit gates close.
7. Add Local Admin visualizations as a presentation of server-computed aggregates.
8. Execute full tests and CI; only then consider a separately approved synthetic pilot.
9. Any real-data migration, financial reporting enablement or production deployment requires a new owner decision.

**Current implementation status:** conceptual engine contract only. No engine code, schema, migrations, attribution writes, new financial metrics, permissions or production behavior have been added.


## 15.1 Stable campaign identity implementation boundary

A narrow identity foundation has been approved and authored in candidate migration 078. Internal campaign UUID is the stable KEY OS identity; external platform IDs are scoped by provider and provider account. New marketing spend records can carry an explicit canonical `campaign_id`, and spend aggregates expose it separately from raw source/channel/campaign labels.

This does not resolve raw UTM values to campaigns. There is no implicit text join, alias matching, fuzzy matching, backfill or historical rewrite. Leads remain grouped by observed UTM values until an explicit reviewed attribution rule is approved. The identity layer alone cannot support attributed CAC, ROAS or ROMI.


### 15.2 Registry API boundary

A manager-only Event Core campaign registry API is authored for bounded listing and idempotent, audited creation. Optional provider identity is accepted only as a complete provider + provider account key + external campaign ID tuple. Spend registration accepts an explicit canonical campaign UUID and reporting preserves that UUID as a separate field. The Local Admin BFF allowlist is updated. This does not resolve UTM values or enable lead/deal attribution.


### 15.3 Exact reviewed UTM association — source-level implementation

Candidate migration 079 and the campaign repository/API now support exact manager-reviewed mapping of a complete UTM tuple (`utm_source`, `utm_medium`, `utm_campaign`) to a canonical campaign UUID. Mappings are append-only, idempotent and effective-dated. The review queue groups observed complete UTM tuples by lead count and first/last observation date; it does not auto-assign campaigns. The authenticated routes are `GET /api/crm/marketing/campaigns/utm-observations?from=...&to=...`, `GET /api/crm/marketing/campaigns/utm-mappings`, and guarded `POST /api/crm/marketing/campaigns/utm-mappings`.

Marketing analytics now emits a separate canonical campaign cohort only for exact mapped tuples and leads received on/after the mapping's UTC effective date. Spend reconciliation joins by the canonical campaign UUID only; prior source/channel/free-text campaign matching is removed from this spend reconciliation. Raw UTM campaign rows remain available as observations.

This is not a first/last-touch attribution model and does not prove that the campaign was the sole cause of a deal. No lead or spend history is rewritten. ROMI remains `not_calculated` until reconciled marketing cash cost and attributed contribution margin are available.


Compatibility note: the legacy summary field `utm_attributed_leads` is retained temporarily for existing consumers, but it counts leads with observed UTM values only. New consumers should use `utm_observed_leads`; neither field represents reviewed campaign association. The canonical campaign cohort is exposed separately.


### 15.4 Campaign-linked finance components — source-level implementation

The canonical campaign cohort now also builds distinct campaign → lead → deal links and reports finance components in a separate `canonicalCampaignFinancials` collection, by campaign and currency:
- reconciled `commission_receipt` movements linked to those deals, within the requested movement-date period;
- accrued `direct_deal_cost` obligations linked to those deals, within the requested incurred-date period;
- derived agent commission share calculated from reconciled receipt movements and the immutable per-deal agent allocation rate, with an explicit completeness status.

These are deliberately separate measures. Reconciled commission receipts are cash inflows, accrued direct deal costs are recognized operational obligations, and the derived agent share is a calculated compensation basis; none alone or together is asserted to be contribution margin or profit. Missing agent allocations are surfaced rather than silently treated as a complete zero. Legacy commission-refund history is not netted against receipts. Internal or unreconciled movements are not treated as reconciled commission cash.

Marketing spend remains a separate recorded-spend / expense-allocation / bank-reconciliation chain. ROMI stays `not_calculated` until the contribution-margin recognition policy, complete cost allocation and reconciled marketing cash basis are established.


### 15.5 Campaign-allocated marketing cash cost

The campaign finance read model now includes the marketing-expense allocation bridge. It follows the existing canonical chain: marketing spend entry → append-only allocation → canonical expense obligation → bank movement. It does not create a second payable register or payment action.

For each campaign/currency and requested period, the model reports:
- recorded marketing spend allocation amount;
- allocated amount whose canonical expense is accrued;
- reconciled marketing cash cost allocated to the campaign;
- unreconciled payment amount shown separately;
- expense-allocation count and overpaid-expense review count/status.

The cash allocation is proportional: allocated amount / canonical expense amount × the portion of the expense obligation settled by reconciled expense-payment movements during the reporting period. To avoid attributing the same obligation twice across periods, period settlement is calculated as the change between capped cumulative reconciled payments before the period and through the period end. The cumulative settled amount is capped at the expense obligation; any excess is surfaced as `overpaid_expense_review_required`, not counted as marketing cost. Unreconciled movements are never included in the reconciled cash cost.

This is an allocation of bank-confirmed expense settlement to campaign management reporting, not a payment, refund, or change to the original movement. It relies on the manager-created spend-to-expense allocation and does not infer a campaign from text. Marketing spend records without canonical campaign IDs or explicit expense allocations remain outside campaign cash-cost attribution.

ROMI remains `not_calculated`: the system still needs an approved contribution-margin recognition policy, complete campaign cost coverage (including relevant overhead/tax treatment where applicable), and an approved attribution model before presenting a return ratio.


Spend reconciliation also exposes the portion of recorded campaign spend allocated to canonical expenses and the remaining unallocated recorded spend, with `no_expense_allocation`, `partially_allocated` or `fully_allocated` status. This prevents a spend row from appearing fully evidenced merely because it has a campaign ID. Allocated-to-expense is not proof of payment; only the separate reconciled cash-cost field is.

### 15.4 Local Admin review workspace

The candidate Local Admin marketing workspace now renders the canonical campaign registry, observed UTM combinations with review status, explicit campaign creation, exact UTM mapping form/history and spend association by Campaign ID. A row action pre-fills the exact observed tuple and first-seen date; the manager still explicitly selects the campaign and confirms the effective date. The raw UTM observation table and canonical reviewed campaign cohort are displayed separately. UI contract test authored / NOT_RUN. Mapping correction/reassignment remains a separate open workflow.


### 15.6 Financial attribution completeness diagnostics

The campaign analytics response now exposes separate completeness datasets rather than converting missing evidence into zero-value assumptions:

- `campaignDealCompleteness`: canonical deals in the reviewed campaign cohort, deals with a reconciled commission receipt inside the selected period, deals without such a receipt in that period, and receipt-bearing deals with a missing agent allocation for at least one receipt currency.
- `campaignSpendCoverage`: canonical campaigns with cohort leads, spend-entry count and amount in the selected spend-date period, linked expense-allocation count, and a status distinguishing no spend entries, spend without expense allocation, partial allocation and spend entries present.
- `unassignedMarketingSpend`: spend entries with no canonical campaign ID, grouped by currency.
- `unattributedDirectExpenses`: accrued direct-deal expenses in the period for deals belonging to the selected lead cohort but absent from the reviewed canonical campaign-deal mapping, grouped by currency.

These are evidence-completeness signals, not automatic receivables, payment failures, agent debts or proof that a campaign did not generate business. In particular, "no reconciled receipt in period" is a period-scoped observation only; the receipt may exist outside the selected period or be pending reconciliation. Missing campaign/spend links remain visible and are not auto-assigned. No historical records are rewritten and no financial movement is created.


### 15.7 Unified campaign performance read model

A unified `campaignPerformanceRows` read model now combines the reviewed campaign cohort funnel with spend and finance evidence on a campaign/currency key. It reports leads, leads with bookings, leads with completed deals, bookings, completed deals, cancellation/completion funnel rates, recorded marketing spend, allocated and unallocated spend, reconciled marketing cash cost, unreconciled payments, reconciled commission receipts, accrued direct-deal costs, derived agent commission share, deal/receipt completeness warnings, recorded spend per lead and reconciled cash cost per lead.

Spend and finance amounts remain separated by currency; they are never summed across currencies. Funnel counts are repeated on each currency row as campaign-level denominators, not partitioned currency outcomes. Cost-per-lead labels identify the numerator basis: recorded spend per lead is not paid cash cost, while reconciled cash cost per lead uses only the allocated reconciled settlement.

Campaign budget is explicitly unavailable because no canonical campaign-budget register/field is currently present in the inspected schema and repository. The model returns `campaign_budget: null` and `budget_status: not_available_no_campaign_budget_register`; it does not treat missing budget as zero. Contribution margin and ROMI remain `not_calculated`: the recognition policy, complete cost coverage and approved attribution model are not yet in place. The read model is management reporting only and does not create financial postings or execute payments.


### 15.8. Contribution margin and ROMI policy gate

The proposed recognition/margin method is in docs/finance/KEY_OS_MANAGEMENT_MARGIN_AND_ROMI_POLICY_DRAFT_2026-12-13.md (DRAFT / NOT APPROVED). Campaign cash receipts are not automatically earned revenue. Deal contribution before marketing requires earned commission backed by an approved recognition event, eligible accrued direct deal costs, and agent compensation accrued under the approved agent policy. Campaign contribution after marketing additionally requires recognized marketing expenses explicitly allocated to the canonical campaign. ROMI remains not_calculated until attribution model, recognition policy, cost completeness and cohort/period maturity rules are approved. Company overhead is not allocated to campaigns without a governed driver.


### 15.9. Agent compensation allocation gate

Campaign contribution must use the final closed agent-month accrual, not a per-receipt static percentage. The approved commercial policy retroactively changes the standard rate across all standard deals in the calendar receipt-month (30/35/40%); own-client deals use 45% only when CRM criteria are evidenced; eligible agents may have a monthly 30,000 RUB guarantee floor for their first three guarantee months. Guarantee allocation to individual deals/campaigns is not defined, so campaign contribution remains not_calculated for affected agent-months until a governed allocation method exists. See docs/finance/KEY_OS_COMMISSION_RECOGNITION_AND_AGENT_ACCRUAL_POLICY_DRAFT_2026-12-13.md.


# KEY OS — Marketing Attribution Query Engine

**Status:** DRAFT / OWNER_DECISIONS_REQUIRED / INTERNAL_ONLY  
**Date:** 2026-12-10  
**Depends on:** Marketing Directory Review Workflow, Marketing Directory Data Model, Marketing Attribution Engine contract.

## 1. Purpose and boundary

This document specifies a future read-only query execution layer for marketing analytics. It turns a constrained report request into a deterministic, bounded Event Core query plan and an explainable response.

It is a technical contract, not an implementation approval. It adds no SQL, repository, API route, cache, snapshot table, permission or production behavior. Event Core remains the only canonical query/backend owner; Local Admin remains a presentation client.

The engine must not infer business equivalence, attribution causality, revenue, commission, allocation or historical correction policy. Those require explicit owner-approved rules.

## 2. Current implementation facts and constraints

Repository inspection of the current Event Core marketing analytics and spend repositories establishes:

- Marketing analytics is manager-authorized at repository level and validates date inputs before querying.
- The current analytics query builds lead cohorts from `received_at`, joins booking/deal outcomes through lead identity and evaluates lifecycle state before the selected exclusive upper bound.
- Lead source/channel and UTM values are currently extracted with trimming/empty-to-null behavior in SQL. Therefore current report output is not a byte-for-byte raw observation store; this proposal must not claim otherwise. A future raw-preserving resolver needs a separately reviewed extraction contract and fixtures.
- Spend is read from the existing append-only `key_marketing_spend_entries` ledger, grouped by spend date and currency. Spend repository reads are bounded and manager-authorized.
- Existing report period and spend period are not proof of spend-to-lead allocation. Current CPL/booking/completed-deal unit costs remain period proxies.
- Existing marketing query uses fixed SQL and bounded date inputs. No arbitrary client-selected table, field, join or SQL fragment is exposed.

Any implementation must preserve these boundaries and first reconcile the proposed contract with the actual SQL semantics and current tests.

## 3. Logical architecture

1. **Request Validator** — validates period, timezone, cohort basis, data cutoff, currency scope and dimension allowlists.
2. **Query Planner** — creates a typed logical plan from the validated request.
3. **Dimension Resolver** — resolves only approved namespace/version mappings; raw-only mode remains supported.
4. **Attribution Rule Resolver** — selects an approved immutable rule version or explicitly reports that no cross-domain attribution rule is active.
5. **Query Compiler** — compiles the typed plan to fixed, parameterized SQL fragments selected from server-owned templates.
6. **Execution Guard** — enforces authorization scope, date range, row/aggregation budgets, statement timeout and cancellation.
7. **Aggregation & Reconciliation** — computes measures and proves domain-specific totals and allocation invariants.
8. **Manifest Builder** — records the exact semantic inputs needed to explain and reproduce the report.
9. **Cache Adapter** — caches only completed, authorized aggregate results under a complete versioned key.

No stage is allowed to bypass Event Core or become an independent Local Admin data source.

## 4. Request contract

A future request is a declarative object, not SQL. Proposed fields:

- `report_type`: server-registered report identifier;
- `period.from`, `period.until`: ISO calendar dates, with exclusive upper bound;
- `timezone`: explicit IANA timezone from a server allowlist;
- `cohort_basis`: a supported enumerated event clock;
- `spend_window`: separately bounded interval when required;
- `dimensions[]`: registered dimension identifiers;
- `measures[]`: registered measure identifiers;
- `filters[]`: typed predicates on registered dimensions only;
- `mapping_version`: immutable approved version or `raw_only`;
- `attribution_rule_version`: immutable approved version or `none`;
- `effective_time_policy`: only an owner-approved enumerated policy;
- `data_as_of`: explicit cutoff for late-arriving facts;
- `currency_policy`: one currency or an approved conversion policy;
- `comparison`: optional comparable prior interval with identical semantics.

The client cannot provide SQL, identifiers, expressions, arbitrary joins, actor/role, authorization scope, mapping content, allocation formula or financial definitions. Actor and access scope come from the trusted Event Core principal.

Validation rejects unknown fields, unsupported dimensions/measures, invalid dates/timezones, excessive ranges, duplicate dimensions, incompatible filters and unapproved version IDs. Invalid input fails closed; it is not silently weakened.

## 5. Typed logical plan

The planner emits an internal immutable plan with these conceptual nodes:

- `CohortScan`: one registered fact domain and event clock;
- `DimensionProject`: server-registered dimension extraction;
- `ResolveDimension`: namespace + mapping version + effective-time policy;
- `JoinOutcomes`: approved CRM relationship with declared cardinality;
- `ApplyAttributionRule`: approved rule/version and allocation mode;
- `SpendScan`: existing ledger, spend-date bounds, currency partition;
- `Aggregate`: registered measures and grouping keys;
- `ComparePeriods`: semantically equivalent comparison windows;
- `Reconcile`: raw/resolved/unmapped/ambiguous and allocation totals;
- `Limit`: server-enforced output bound.

Each node declares input/output types, expected cardinality, required indexes, null behavior, provenance and whether it is additive. The planner rejects a plan whose joins can multiply spend or whose measure is aggregated at an incompatible grain.

## 6. Compiler and SQL safety

- Compile only known plan-node combinations to reviewed SQL templates.
- All values are bound parameters. Identifiers are selected from static server allowlists, never interpolated from client strings.
- No arbitrary expression language, dynamic function names, raw SQL fragments or user-provided join predicates.
- Keep one fact grain per aggregation branch. Aggregate facts before joining domains where possible; join pre-aggregated outputs only on declared unique keys.
- Enforce date bounds, maximum range, statement timeout, result row cap and cancellation.
- Use explicit UTC instants derived from the declared timezone and date-boundary policy; do not silently assume browser timezone.
- Query plan output should include a safe diagnostic plan summary, not raw SQL or sensitive query parameters.

## 7. Fact grain and double-counting controls

Every measure declares its grain and identity:

| Fact | Grain | Safe identity / caveat |
|---|---|---|
| Leads | one lead | distinct lead ID |
| Bookings | one booking/deal record | deal ID; not interchangeable with lead count |
| Lifecycle transitions | one transition event | event ID/sequence; event history is not a deal count |
| Spend | one ledger entry | spend entry ID and currency |
| Revenue | unavailable until approved source | recognized agency revenue, not property price |

Spend must never be joined directly to raw leads on a non-unique text key and then summed. If one spend group maps to multiple cohorts, it remains shared/unallocated unless a reviewed allocation policy exists. Every allocation plan must prove that allocated plus unallocated amounts equal eligible ledger spend by currency and window, without duplication.

## 8. Dimension and rule resolution

- Namespaces remain distinct: lead source, lead channel, UTM source, UTM medium, UTM campaign, spend source/channel/campaign, unless the owner explicitly approves a relationship.
- Mapping resolution is exact within one namespace and one immutable mapping version.
- Zero matches => unmapped; multiple/conflicting matches => ambiguous; one approved match => resolved.
- Technical normalization may create review candidates only; it is not a resolver.
- Cross-domain attribution is a separate approved rule, not a side effect of alias resolution.
- Each output group carries mapping/rule version and evidence path.

## 9. Metrics and semantic compatibility

A measure registry must define numerator, denominator, grain, cohort basis, event clock, currency, null behavior, maturity/censoring and label.

Initially safe outputs are existing lead/booking/completion counts, descriptive timing, spend totals by currency, reconciliation coverage and explicitly labelled period cost proxies. Do not relabel period CPL/CPB/CPD as attributed CAC.

CAC, ROAS and ROMI remain unavailable until agency revenue, cost scope, acquisition identity, allocation, FX, refund/credit and causal/incremental methodology are approved. Gross property transaction value is not agency revenue.

Comparisons are permitted only when dimensions, measures, cohort basis, timezone, observation window, currency policy, mapping/rule versions and data cutoff are compatible. Otherwise return a validation error or a clearly separated non-comparable result, never a misleading delta.

## 10. Report manifest and reproducibility

Every successful response includes a manifest containing:

- report type and schema version;
- normalized request (excluding secrets/PII);
- period, timezone and cohort/spend clocks;
- data cutoff and generation timestamp;
- mapping and attribution-rule versions;
- measure-definition version;
- currency policy;
- query/compiler version;
- source fact domains and exclusions;
- reconciliation counters and warnings;
- freshness/late-arrival indicators.

A manifest describes how a report was computed; it does not guarantee historical reproducibility if source facts are mutable. True immutable snapshots require a separate approved persistence design. Until then, reports are reproducible only to the extent source events and versioned rules remain stable.

## 11. Cache contract

Cache key must include every semantic and security dimension:

- tenant is not introduced; current single-agency model applies;
- principal authorization scope / role-derived visibility fingerprint;
- report type and schema version;
- normalized filters, dimensions and measures;
- period bounds, timezone, cohort basis and spend window;
- data cutoff;
- mapping/rule/measure-definition versions;
- currency policy and comparison window;
- compiler/query version.

Never share a cache entry across different access scopes. Cache only aggregate results, use bounded TTL, and invalidate/version on relevant source facts or rule changes. A cache hit must return the original manifest. Cache is an optimization, not a source of truth.

## 12. Failure and observability contract

Use stable machine-readable error codes for invalid period, unsupported dimension/measure, incompatible plan, missing/unapproved version, authorization denial, query timeout, budget exceeded, unavailable source and reconciliation failure.

Log correlation ID, report type, plan fingerprint, duration, rows/aggregates processed, cache outcome and error code. Do not log contact PII, raw UTM values, secrets or unrestricted SQL parameters. Operational telemetry must not expose marketing data to unauthorized users.

Reconciliation failure must fail the report or mark the affected measure unavailable; it must not silently return partial totals as complete.

## 13. Security and ownership gates

- Event Core owns validation, planning, SQL, authorization, cache scope and report manifests.
- Local Admin sends declarative requests and renders server-produced aggregates only.
- Existing trusted principal and manager authorization remain authoritative. Do not expose a new route or broaden roles until trusted principal, action/resource authorization, CSRF/Origin controls and security tests are complete.
- No client-supplied actor identity or access scope.
- No write path for mappings, rules or spend is part of this query engine.
- No production data migration, external ad-platform integration or production deployment is authorized.

## 14. Synthetic acceptance matrix

Before runtime implementation, build deterministic synthetic fixtures for:

1. raw-only report with no directory;
2. one exact alias and one unmapped label;
3. two conflicting aliases producing ambiguous status;
4. channel and UTM medium with identical text but separate namespaces;
5. one spend group matching multiple cohorts (must not duplicate spend);
6. partial source/channel match without campaign attribution;
7. multiple currencies with no implicit conversion;
8. zero denominator returning null + reason;
9. late-arriving event excluded/included by data cutoff;
10. cohort maturity/censoring;
11. comparison windows with incompatible semantics rejected;
12. cache separation by authorization and mapping/rule versions;
13. query timeout and output budget rejection;
14. reconciliation invariant failure.

Tests must cover planner, compiler contract, repository SQL, API validation, authorization scope, cache key and response manifest. CI and integration acceptance are separate from source-level test presence.

## 15. Owner decisions still required

The engine cannot choose business policy. Owner decisions remain required for namespace taxonomy, spend-to-lead field relationships, campaign identity/cardinality, allocation policy, cohort/observation windows, historical effective-time mode, agency revenue definition, cost scope, FX, CAC customer/deal identity, approval roles, report retention and immutable snapshot needs.

## 16. Implementation sequence

1. Resolve owner decisions and update the decision register.
2. Reconcile this draft against current SQL extraction semantics and all existing marketing tests.
3. Define typed request/plan/response schemas and measure registry as pure modules.
4. Build synthetic fixtures and pure planner/resolver tests.
5. Implement fixed SQL compilation and repository-level bounded execution.
6. Add report manifests and reconciliation invariants.
7. Add cache only after authorization-scope tests.
8. Wire a protected Event Core route only after security gates close.
9. Add Local Admin presentation and end-to-end/CI evidence.
10. Consider snapshots, external integrations or production only under separate approval.

**Current implementation status:** specification only. No planner, compiler, cache, snapshot persistence, API route, migration, test or production behavior has been added.


## Current-main and product-status precedence — 2026-12-24

This remains a design-only query-engine specification, not an implemented service. The original `INTERNAL_ONLY` label is historical; current repository visibility is `PUBLIC`, while product status is `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

Current Implementation Catalog §§4.9–4.10 and the current-main source manifest classify marketing campaign/spend/analytics modules as source-only/partial and not mounted into the first-slice CRM runtime. There is no accepted campaign → lead → reconciled commission receipt → ROMI path. This draft's query planner/compiler/cache/route sequence remains proposed only; no engine, route, cache, migration or UI implementation is implied.

CAC/ROAS/ROMI and contribution metrics remain unavailable until owner-approved agency-revenue, cost-scope, attribution, cohort maturity, FX, refund/credit and causal/incremental methodology is established. No metric, target, ranking or automated action is approved by this document.

No source, schema, route, cache, UI, KPI or financial calculation changed. No tests, Actions, database, runtime, browser or deployment were executed.

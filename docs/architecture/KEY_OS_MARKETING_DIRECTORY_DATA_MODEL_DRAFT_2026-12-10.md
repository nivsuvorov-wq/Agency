# KEY OS — Marketing Directory Data Model

**Status:** DRAFT / OWNER_DECISIONS_REQUIRED / INTERNAL_ONLY  
**Date:** 2026-12-10  
**Scope:** conceptual model for marketing source/channel/campaign identity, aliases, temporal mapping and analytics attribution.  
**Not approved:** canonical taxonomy, uniqueness rules, reviewer permissions, persistence schema, historical remapping or production use.

## 1. Design goals and non-goals

The directory must give the agency stable internal identities while preserving every raw value received from lead providers and entered in spend records.

Goals:
- preserve source provenance and raw values;
- keep distinct semantic dimensions separate;
- allow an explicitly reviewed alias to resolve to one canonical entity in its own dimension;
- represent time-bounded mappings without rewriting source records;
- make reporting reproducible and explain which mapping version was used;
- detect collisions and ambiguous mappings before they affect analytics.

Non-goals:
- automatically infer business equivalence from similar strings;
- overwrite raw lead metadata or spend ledger entries;
- assume that lead channel equals UTM medium;
- assume a campaign name is globally unique;
- introduce multi-tenancy or organization tables;
- calculate ROI/ROAS without approved financial attribution and revenue/cost policy.

## 2. Current observed data contract

The current marketing analytics query reads:
- lead source and channel;
- UTM source, medium, campaign, content and term from raw metadata;
- spend ledger source, channel, campaign, currency, amount and spend date.

The current spend reconciliation compares spend source/channel to lead source/channel, and spend source/channel/campaign to UTM source/medium/campaign. This is a diagnostic convention, not a confirmed business rule. The future model must not silently turn this convention into a canonical identity rule.

## 3. Conceptual entities

The following are proposed logical entities, not migration-ready table definitions.

### 3.1 Directory namespace

Represents a distinct identity dimension, for example:
- lead source;
- lead channel;
- UTM source;
- UTM medium;
- UTM campaign;
- UTM content;
- UTM term;
- spend source/channel/campaign labels, if the owner decides these need their own identities.

Do not merge namespaces merely because two fields contain the same text. Whether spend fields reuse lead/UTM namespaces or have their own namespaces is an owner decision.

### 3.2 Canonical directory entry

Represents one stable internal identity within exactly one approved namespace.

Proposed attributes:
- immutable internal ID;
- namespace ID;
- stable machine key (format and uniqueness scope TBD);
- display name;
- optional description;
- lifecycle state (active / retired proposal);
- created/updated metadata.

A canonical entry is not the raw label. Display-name changes must not change its identity. Retired entries remain addressable for historical reporting and must not be silently reused.

### 3.3 Raw observed value

Preserves the exact source value as observed, associated with:
- namespace/context;
- raw string including case and whitespace;
- source system/provider or manual-entry origin where known;
- observation timestamp and business-effective timestamp where available;
- source record reference and field path;
- ingestion/request correlation ID.

Raw values are evidence, not aliases by themselves. Do not normalize destructively. A normalized comparison key may be computed for diagnostics only, with its algorithm/version recorded.

### 3.4 Alias / reviewed label mapping

Represents a human-approved relationship between one raw label in one namespace and one canonical entry in that same namespace.

Proposed attributes:
- alias ID and namespace;
- exact raw label (or a separately approved matching rule);
- canonical target ID;
- review decision reference;
- valid-from / valid-until interval;
- recorded-at timestamp and mapping version;
- status and correction/supersession reference.

Initial safe default: exact raw-value matching only. Case/whitespace normalization can produce review candidates but must not be used as a matching rule until explicitly approved. Fuzzy matching is out of scope.

### 3.5 Campaign identity and dimensions

Campaign should not be modelled as a single free-floating name unless the owner approves its identity scope. Candidate identity dimensions include platform/provider, UTM source, UTM medium, campaign value, account/property scope and effective period. Which dimensions are mandatory, optional or irrelevant is unresolved.

A campaign may have separate provider IDs and human-readable names. Those should be separate identifiers/labels with provenance, not conflated into one key.

### 3.6 Attribution rule / mapping set

A versioned, explicitly approved rule that explains how observed lead dimensions and spend dimensions are related for a report. It must state:
- input namespaces and fields;
- join dimensions and null handling;
- effective-time policy;
- currency treatment;
- rule version and approval reference.

This is distinct from aliases. An alias says two labels in one namespace refer to one entity; an attribution rule says how records from different domains are related. Do not encode cross-namespace equivalence as an alias.

### 3.7 Review decision and audit event

The review workflow draft remains the source for proposed review states and decision history. A directory mapping must reference an approved decision. Audit events record who performed a sensitive change; they are not a substitute for the current mapping state or review record.

## 4. Relationship outline

Conceptually:
- one namespace has many canonical entries;
- one namespace has many observed raw values;
- one canonical entry may have many reviewed aliases;
- each active exact alias maps to at most one canonical entry within its namespace and effective interval;
- one review decision may authorize one or more mapping changes, but bulk scope must be explicit;
- one attribution rule version may reference several namespace mappings;
- raw lead/spend records remain unchanged and can be re-resolved against a selected mapping version.

No relationship above authorizes a particular SQL table, key type, index, or uniqueness constraint yet.

## 5. Temporal and historical semantics

Separate three notions of time:
- observed/occurred time: when the source record or label was observed;
- valid time: when the mapping is intended to apply to business data;
- recorded time: when KEY OS learned and approved the mapping.

A report must declare which mapping version and valid-time policy it uses. Two reporting modes are possible and require owner choice:
1. as-known-then: use only mappings recorded by the report's historical cutoff;
2. corrected-history: apply later approved mappings to earlier raw observations within an explicitly approved valid-time interval.

Do not default to corrected-history. Until selected, preserve current raw-value reporting and label it as unmapped/raw. Corrections create new mapping versions and audit events; they do not erase prior versions.

## 6. Resolution and conflict rules

Proposed safe resolution order:
1. identify the field's namespace from an explicit schema/provider contract;
2. retain the exact raw value;
3. look for one approved exact alias valid at the selected effective time and mapping version;
4. if exactly one exists, resolve to its canonical ID;
5. if none exists, keep the value unresolved;
6. if more than one exists or intervals conflict, mark ambiguous and exclude it from canonical attribution until resolved.

Never fall back silently to normalized or fuzzy matching. Empty, null, whitespace-only and missing values must remain distinguishable in raw evidence even if a report groups them for display.

Cross-namespace matching must be expressed only through an approved attribution rule. No implicit source = UTM source or channel = UTM medium equivalence.

## 7. Data integrity and lifecycle

Future persistence should enforce, after owner approval:
- canonical IDs never change;
- alias targets belong to the same namespace;
- no overlapping active exact-match intervals for the same namespace/raw value;
- no self-referential or cyclic alias chains (prefer direct alias-to-canonical target, not alias chains);
- retired canonical entries cannot receive new mappings unless explicitly reactivated;
- mapping corrections are append/version operations, not destructive edits;
- references from historical reports remain reproducible.

Deletion of canonical entries should be avoided; use retirement. Deleting raw evidence or audit history is not part of this model.

## 8. Analytics integration

The analytics pipeline should expose both raw and resolved dimensions during a controlled transition:
- raw value and provenance;
- resolved canonical ID/display name, if uniquely resolved;
- mapping version and attribution-rule version;
- resolution status: resolved / unmapped / ambiguous / not_applicable.

Unresolved and ambiguous values must remain visible in coverage diagnostics. Never drop them silently. Totals must reconcile between raw and resolved views; canonicalization must not create or remove leads, bookings, spend, or currency amounts.

Spend and lead cohort definitions must remain explicit. A mapping does not by itself establish cost attribution, campaign ROI, CAC or ROAS. Currency remains separated unless an approved FX source/date policy exists.

## 9. Security, audit and operational boundaries

- Event Core is the only future persistence/API owner.
- Local Admin remains client-only.
- No review or mapping writes until trusted principal, action authorization, protected route wiring, CSRF/Origin controls and audit acceptance are complete.
- The actor is derived from the verified server-side session.
- Mapping mutations and audit append must be atomic.
- Use optimistic version checks and idempotency keys.
- Audit payloads are allowlisted and contain no credentials, session tokens or unnecessary contact PII.
- The app DB role must not own or mutate the append-only audit ledger; retention, backup and restore policy must be approved and tested.
- No real client data, production migration or deployment is authorized by this draft.

## 10. Owner decisions required

Before turning this model into a schema, decide explicitly:

1. Which namespaces are canonical, and which raw fields belong to each?
2. Are spend source/channel/campaign fields their own namespaces, or should some reuse lead/UTM identities?
3. Is channel semantically distinct from UTM medium? The system must assume yes until told otherwise.
4. What is the uniqueness scope for source, channel and campaign: global within the agency, provider/account, property, or another scope?
5. What constitutes campaign identity: provider campaign ID, UTM tuple, account, dates, or a combination?
6. Are aliases exact-only? Is case/whitespace-insensitive matching ever allowed after approval?
7. Can one raw label map differently by provider, account, property or time?
8. Which time model governs reports: as-known-then or corrected-history? Who may approve historical correction?
9. How are null/empty values, renamed campaigns, deleted provider campaigns and provider migrations treated?
10. Who owns canonical display names and lifecycle state?
11. Which roles can propose, review, approve and reverse mappings? Is dual approval required?
12. What retention and audit/backup requirements apply?

Until these decisions are approved, no canonical directory tables, alias tables, constraints, API writes or migration files should be created.

## 11. Implementation sequence after approval

1. Freeze the namespace and identity contract.
2. Write migration design and collision analysis against synthetic fixtures; do not migrate production data.
3. Implement read-only resolution against synthetic fixtures.
4. Add Event Core command contracts, authorization and atomic audit only after auth/RBAC/audit gates close.
5. Add review UI driven by server-provided allowed actions.
6. Run reconciliation tests: raw totals = resolved + unresolved + ambiguous; no cross-currency aggregation; no duplicate resolution; historical version reproducibility.
7. Pilot only with synthetic data until a separate owner decision authorizes any real-data use.

**Current implementation status:** conceptual model only. No schema, migrations, aliases, mapping records, APIs, permissions or production behavior have been added.


## 12. Narrow implementation decision — stable internal campaign identity

The owner approved the need for a stable internal campaign ID so campaign reporting does not depend on free-text spelling. A narrow identity foundation is now authored in candidate migration 078:

- `key_marketing_campaigns.id` is the stable internal UUID; display name is descriptive, not identity.
- `key_marketing_campaign_external_ids` stores provider-scoped identifiers. Uniqueness is scoped to the tuple `provider + provider_account_key + external_campaign_id`; the same external ID in another provider/account is not assumed to be the same campaign.
- Marketing spend entries gain nullable `campaign_id`. New spend records may explicitly reference an existing canonical campaign. Existing historical spend rows remain NULL; migration does not guess or backfill identity.
- The raw `source`, `channel`, `campaign` and UTM values remain preserved as entered/observed. No case folding, fuzzy matching, aliasing or implicit spend-to-UTM join is introduced.
- Spend analytics exposes the stable campaign ID as a separate dimension while retaining raw labels. This identifies recorded spend, but does not yet attribute leads or revenue to that campaign.

This is deliberately not the full directory/review workflow. UTM-to-campaign resolution, historical remapping, alias namespaces, attribution rules and reviewer permissions remain unapproved. No campaign-level CAC/ROMI is enabled by this identity foundation. Migration 078 is authored but NOT_APPLIED.


### 12.1 Source-level registry and explicit spend association

The candidate Event Core implementation now includes a manager-only campaign registry repository and authenticated `GET/POST /api/crm/marketing/campaigns` route, passed through the Local Admin authenticated BFF. Campaign creation is idempotent and audited; provider identifiers must be supplied as a complete provider/account/external-ID tuple. Provider/account/external-ID uniqueness is enforced by the database. Registry listing returns bounded aggregate spend-entry counts without exposing lead PII.

The spend creation API accepts optional `campaignId`; the server stores it as an explicit FK and includes it in spend list/analytics aggregates. It never infers this ID from the free-text campaign field. Historical rows remain unassigned. The campaign registry is intentionally not an alias/review system and currently does not resolve lead UTM values.


### 12.2 Reviewed exact-UTM mapping workflow

Candidate migration 079 adds `key_marketing_campaign_utm_mappings`: an append-only manager-reviewed association between one canonical campaign and one exact, complete `utm_source + utm_medium + utm_campaign` tuple. Each mapping has an explicit `effective_from` date, creator and idempotency key. A tuple can be mapped only once; a repeated/conflicting tuple is rejected rather than silently reassigned.

Event Core exposes:
- bounded observed-UTM discovery for a requested date range (maximum 365 days; at most 500 tuples), with lead counts and first/last observation dates;
- listing of reviewed mappings;
- guarded manager POST to create a mapping, requiring campaign ID, all three raw UTM values, effective date and idempotency key.

The mapping is exact and case-sensitive. No lowercasing, fuzzy matching, aliasing, source/channel inference or campaign-name matching is used. Mapping decisions do not rewrite lead raw metadata or financial records. The effective date is interpreted in UTC; only leads received on/after that date enter the canonical campaign cohort. A mapping created today does not silently attribute earlier leads unless the manager explicitly chooses an earlier effective date.

This is an observed-UTM campaign association, NOT first-touch, last-touch, last-non-direct or multi-touch attribution. Those models require a separate touchpoint/event history and explicit policy. A lead with UTM values is merely observed until a manager approves an exact mapping.


The analytics summary exposes `utm_observed_leads`. Legacy `utm_attributed_leads` remains as a compatibility alias only and must not be interpreted as verified campaign attribution. The separate canonical campaign cohort contains only leads matched through an approved exact tuple and its effective date.


### 12.3 Campaign finance read model

A separate `canonicalCampaignFinancials` response collection joins approved campaign cohort leads to canonical deals, then reports by campaign and currency: reconciled commission receipt cash in the requested movement-date window, accrued direct-deal expense obligations in the incurred-date window, and derived agent commission share based on the immutable allocation rate and reconciled receipts. Completeness of agent allocations is explicit. These are components, not a profit calculation. Unreconciled receipts are excluded; historical `commission_refund` rows are not netted against receipts. ROMI remains `not_calculated`.


### 12.4 Campaign marketing cash-cost allocation

The finance read model now reports campaign/currency marketing cost components from the existing append-only spend → expense allocation → canonical expense → bank movement chain. It distinguishes recorded/allocated spend, accrued allocated expense, reconciled cash settlement allocated pro-rata to the campaign, unreconciled payments and overpaid expense review. The cash amount is only the period's incremental settled portion, computed from cumulative reconciled payments before and through period end and capped at the expense obligation. No unreconciled amount is counted as paid marketing cash. This is management allocation, not payment execution or modification of bank movements. Unassigned campaigns and spend without expense allocation are not silently attributed.


Campaign spend reconciliation includes `allocated_to_expense`, `unallocated_recorded_spend` and an explicit expense-allocation coverage status. This exposes gaps between recorded marketing spend and canonical expense obligations; it must not be interpreted as cash settlement.


### 12.5 Financial attribution completeness response

The analytics read model adds `campaignDealCompleteness`, `campaignSpendCoverage`, `unassignedMarketingSpend` and `unattributedDirectExpenses`. These report period-scoped gaps between reviewed campaign/deal cohorts, reconciled commission receipts, currency-matched agent allocations, recorded spend and canonical expense allocations. "No reconciled receipt in period" is not a receivable or proof of non-payment. Unassigned spend and unattributed direct costs are surfaced, never guessed into a campaign. These diagnostics do not create agent debt or mutate financial history.


### 12.6 Unified campaign performance response

The API response adds `campaignPerformanceRows`, keyed by canonical campaign and currency, combining reviewed cohort funnel counts/rates with recorded spend, expense allocation coverage, reconciled marketing cash cost, unreconciled payment amount, reconciled commission receipts, accrued direct deal costs, derived agent share, completeness warnings and separately labelled spend-per-lead metrics. Currency rows are not consolidated across currencies. Funnel denominators are campaign-level and may repeat across a campaign's currency rows.

Budget fields remain null with `not_available_no_campaign_budget_register` until a canonical budget model exists. Contribution margin and ROMI remain not calculated until recognition, cost coverage and attribution policies are approved.


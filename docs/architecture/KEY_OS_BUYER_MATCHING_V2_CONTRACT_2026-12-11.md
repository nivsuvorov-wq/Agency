# KEY OS — Buyer Matching v2 contract

**Дата:** 2026-12-11  
**Ветка:** `feature/key-os-phase2-won-milestone-ui`  
**Статус:** DESIGN CONTRACT / NOT IMPLEMENTED / NO RUNTIME ACCEPTANCE

## 1. Purpose

Evolve the existing buyer-matching implementation into a deterministic, explainable and data-quality-aware ranking contract. This is an extension of the existing buyer-matching repository, explainer, canonical property catalogue and shortlist. It is not a second matching engine.

The contract must answer four separate questions:
1. Does a property satisfy mandatory buyer constraints?
2. How well does it satisfy buyer preferences?
3. How complete and trustworthy is the evidence?
4. Why is the property ranked at this position?

## 2. Core design principles

- One canonical inventory source: `key_properties` joined to project/developer records.
- One evaluation contract shared by candidate selection, scoring, sorting and explanation.
- Missing data is never a positive match.
- Unsupported criteria are never silently treated as satisfied or as hard filters.
- Hard constraints and preferences have different semantics.
- Match score, coverage and data confidence are separate measures.
- Deterministic ordering, including stable final tie-breaker by property ID.
- Every displayed reason must be traceable to a criterion result and the source attribute.
- Preserve repository-level lead scope, role checks, row locks, transactional audit and shortlist uniqueness.
- Backward-compatible API evolution; no breaking change to existing routes in the first rollout.

## 3. Requirement model

### 3.1 Existing fields retained

Keep the existing requirement columns and API field names during migration:
- property_type
- city
- districts
- budget_min / budget_max
- rooms_min / rooms_max
- area_min_sqm / area_max_sqm
- payment_methods
- mortgage_preferred
- desired_move_in
- notes
- status

### 3.2 Explicitness

The current SQL default `property_type='apartment'` destroys the distinction between an explicit buyer choice and a database default. V2 must introduce explicitness metadata for defaulted values.

Proposed additive migration:
- `property_type_explicit boolean NOT NULL DEFAULT false`.

Write semantics:
- If a new API payload explicitly contains `propertyType`, persist the value and set explicit=true.
- If the field is omitted on an existing requirement, preserve current value and explicitness.
- Existing rows default to explicit=false because historical intent cannot be reconstructed reliably.
- Do not display or evaluate default apartment as buyer intent when explicit=false.

No destructive rewrite and no inference from legacy value.

### 3.3 Criterion importance

V2 criterion result carries `importance: 'required' | 'preferred' | 'informational'`.

Initial policy:
- Explicit city, budget bounds, rooms bounds, area bounds and explicitly selected property type default to `preferred` until the user explicitly marks them required.
- Districts, payment methods, mortgage preference and move-in timing default to preferred/informational depending on whether canonical inventory data exists.
- Do not infer a hard constraint from the mere presence of a value.
- Required criteria are only those explicitly marked required by a user/agent through a validated requirement policy.
- Unknown required criterion is not a pass. It produces `needs_review` and prevents `qualified` status.
- Mismatch on required criterion excludes the candidate from qualified matches, but the result may remain visible in a separate near-match/review group with a clear reason.

Storage decision for implementation:
- Additive JSONB policy map keyed by stable criterion keys, or a normalized child table if existing project conventions favour relational records. Choose only after inspecting migration conventions and API/UI patterns.
- Never store duplicated copies of inventory attributes in buyer requirements.

## 4. Evaluation contract

Each criterion evaluation returns a stable structure:

```json
{
  "key": "budget",
  "label": "Бюджет",
  "importance": "required",
  "status": "match",
  "buyerValue": {"min": 5000000, "max": 8000000, "currency": "RUB"},
  "propertyValue": {"amount": 7200000, "currency": "RUB"},
  "reasonCode": "price_within_budget",
  "explanation": "Цена объекта находится в заданном бюджете.",
  "evidence": {
    "entity": "property",
    "field": "price",
    "observedAt": null,
    "quality": "catalogue"
  }
}
```

Allowed statuses:
- `match`: comparable evidence confirms the criterion.
- `mismatch`: comparable evidence contradicts the criterion.
- `unknown`: criterion is applicable, but required evidence is missing or stale.
- `unsupported`: current catalogue/domain cannot evaluate the criterion.
- `not_applicable`: criterion was not explicitly provided or does not apply.

Allowed importance:
- `required`
- `preferred`
- `informational`

Important: unsupported and not_applicable are not evaluated matches. Unknown is not a mismatch, but it is a visible data-quality gap.

## 5. Candidate classification

Each candidate receives a separate disposition:
- `qualified`: no required criterion mismatch or unknown; at least one evaluable criterion; required evidence complete.
- `near_match`: at least one required criterion mismatch, but candidate is retained for transparent alternative presentation where product policy allows.
- `needs_review`: a required criterion is unknown/unsupported, or no meaningful criteria can currently be evaluated.
- `insufficient_criteria`: buyer has no searchable/evaluable criteria.
- `excluded`: candidate fails a hard inventory eligibility rule (unavailable property, inactive developer, ineligible project, already shortlisted).

Hard inventory eligibility remains distinct from buyer-fit constraints.

No candidate is labelled qualified based only on preferred criteria when required criteria are unknown.

## 6. Scoring and ranking

### 6.1 Separate metrics

Return:
- `preferenceScore`: weighted score across evaluable preferred criteria only (0–100).
- `requiredCriteriaPassed`: boolean/null when required evidence is incomplete.
- `matchedCount`, `mismatchedCount`, `unknownCount`, `unsupportedCount`, `notApplicableCount`.
- `evaluatedCount`, `applicableCount`, `coveragePercent`.
- `dataConfidence`: `high | medium | low | insufficient`, derived from coverage and evidence quality, not from match score.
- `scoreVersion`: `buyer-fit-v2`.

Required criteria do not contribute to preferenceScore; they determine candidate disposition. This prevents a high preference score from compensating for failure of a mandatory condition.

### 6.2 Initial weights

Until product owner configures criterion weights, all preferred criteria have weight 1. No hidden or inferred weights. A future configuration may set explicit weights, but must be versioned and returned with the evaluation.

`preferenceScore = round(100 * sum(weight for preferred match) / sum(weight for evaluated preferred criteria))`.

If no preferred criteria are evaluable, preferenceScore is null.

### 6.3 Canonical deterministic ordering

One canonical comparator is used after evaluation:
1. inventory eligibility (eligible first; ineligible never enters normal suggestions);
2. disposition: qualified → needs_review → near_match (product decision may change this ordering);
3. required criteria completeness/pass;
4. preferenceScore descending, null last;
5. coveragePercent descending;
6. dataConfidence high → medium → low → insufficient;
7. price ascending, null last;
8. updated_at descending;
9. property UUID ascending.

The SQL candidate LIMIT must not run using a different approximate score. Either:
- evaluate and rank all eligible candidates before applying limit using a query/CTE that exactly implements the same contract; or
- use keyset/partitioned candidate retrieval with a provably equivalent ordering.
Do not fetch an arbitrary oversized sample and sort it in JavaScript.

For initial implementation, inspect inventory cardinality/indexes and PostgreSQL capabilities before selecting query strategy. The comparator contract is authoritative regardless of implementation.

## 7. Geography contract

Current substring matching against free-text address is not a verified district match.

V2:
- If structured district identifiers exist, compare stable IDs.
- If only free-text address exists, return `unknown` or a distinct `text_hint` evidence type; never call it confirmed district membership.
- Do not create a new geography taxonomy without identifying the canonical source and import/maintenance process.
- UI copy must distinguish “текстовая подсказка в адресе” from “район подтверждён”.

## 8. Result envelope

Backward-compatible suggestion response should add a `matching` metadata object and richer per-item evaluation while preserving existing fields for existing clients during rollout.

```json
{
  "requirement": {},
  "matching": {
    "contractVersion": "buyer-matching-v2",
    "scoreVersion": "buyer-fit-v2",
    "status": "ready",
    "searchableCriteriaCount": 3,
    "unsupportedCriteria": ["paymentMethods"],
    "warnings": []
  },
  "items": [
    {
      "id": "property-uuid",
      "disposition": "qualified",
      "preferenceScore": 85,
      "requiredCriteriaPassed": true,
      "coveragePercent": 100,
      "dataConfidence": "high",
      "evaluation": {}
    }
  ]
}
```

If no searchable criteria exist, return an explicit `matching.status='insufficient_criteria'` with explanatory metadata, not an indistinguishable empty list.

## 9. Shortlist lifecycle

Current status allowlist: proposed, presented, interested, rejected, removed. Before enforcing a transition graph, product owner must approve transition semantics.

Proposed default transition matrix for review:
- proposed → presented | rejected | removed
- presented → interested | rejected | removed
- interested → rejected | removed
- rejected → proposed | removed (explicit reopen)
- removed → proposed (restore; preserve row identity and audit history)

A transition to `presented` should require a recorded presentation event or explicit confirmation. Do not equate shortlist status with booking/deal lifecycle. Booking remains a separate transactional domain.

Before implementation, verify whether product workflow already defines these transitions elsewhere; reuse it if present.

## 10. Audit and privacy

- Requirement changes must record which fields changed.
- Notes must not be copied as unrestricted plaintext into broadly readable audit payloads.
- Record `notesChanged: true|false` and, if required, a protected/dedicated history mechanism with appropriate access controls.
- Preserve requestId and actor identity.
- Shortlist status changes record before/after status and transition reason.
- Audit writes remain in the same transaction as domain mutations.

## 11. API compatibility

- Preserve current endpoints and existing top-level response fields during first rollout.
- Add contractVersion, disposition, preferenceScore, coverage, confidence and evaluation fields.
- Keep `match_score` as a deprecated alias only during a controlled compatibility window; document its v1 semantics and never silently repurpose it as v2.
- Existing clients must not interpret null score as zero.
- Strict payload validation remains; unknown fields rejected.

## 12. Rollout and implementation sequence

1. Confirm canonical inventory fields and data provenance for property type, payment methods, mortgage and move-in timing.
2. Confirm existing workflow/state definitions and UI rendering contract.
3. Add migration for explicitness and criterion policy (additive, backfillable without guessing).
4. Implement pure v2 evaluator with unit tests and fixtures.
5. Implement a single deterministic candidate ordering strategy; prove SQL/application comparator equivalence.
6. Extend repository response while retaining v1 compatibility.
7. Add focused repository, HTTP, migration and BFF tests.
8. Update Local Admin UI with required/preferred distinctions, disposition, score, coverage, confidence and reasons.
9. Add end-to-end buyer → suggestions → shortlist → booking acceptance when runtime approval is available.
10. Update architecture baseline and readiness status from actual evidence.

## 13. Decisions requiring product confirmation

The implementation must not silently decide:
- Whether each existing field is mandatory or preferred for a given buyer.
- Whether near matches appear in the same list or a separate section.
- Whether unknown required criteria block qualification (this contract proposes yes).
- Exact shortlist transition policy and whether presentation requires an interaction record.
- Authoritative source of structured district IDs and property attributes.
- Whether weights should remain equal or be configurable by agency.

Until confirmed, use safe defaults in this contract and expose policy explicitly.

## 14. Non-goals

- No second matching engine or copied inventory.
- No speculative external geo provider.
- No hidden scoring weights.
- No treating missing/unsupported data as a match.
- No automatic mortgage approval/affordability claims.
- No booking/deal state mutation from matching.
- No production-readiness claim before full acceptance.

## 15. Status

**Design:** drafted and recorded.  
**Code implementation:** not started.  
**Tests/runtime acceptance:** not run.  
**Product status:** INTERNAL_ONLY.


## 16. Source implementation checkpoint — 2026-12-11

The first implementation slice is now present in source:

- Added pure `buyer-matching-v2-evaluator.mjs`.
- Added evaluator unit tests for preferred score vs coverage, required mismatch, unknown required evidence, legacy default property type, explicit unsupported property type, district text hints, unsupported payment/mortgage/move-in fields, non-RUB price and deterministic comparator.
- Added additive migration `062_buyer_matching_v2_requirement_metadata.sql`: `property_type_explicit` and `criterion_importance`. Existing rows default to `property_type_explicit=false`; no historical intent is guessed.
- Repository validates the new explicitness and criterion-importance payload, evaluates candidates with v2, returns a versioned `matching` envelope and ranks the full eligible result set before slicing to the requested limit. This removes the prior incorrect SQL pre-LIMIT truncation.
- Local Admin exposes an explicit confirmation checkbox for property type, importance selectors for city/district/budget/rooms/area, v2 disposition, preference score, coverage, confidence and per-criterion evidence.
- District text matches are now only `unknown` with `text_hint` evidence; they are not treated as confirmed matches by v2.
- Existing v1 fields remain in the item response for compatibility.

### Important limitations — do not call this complete

1. **Unbounded candidate read:** to guarantee that v2's canonical comparator runs before limit, the current source fetches all eligible inventory rows and sorts them in application memory. This is correct for ranking semantics but may be expensive for a large inventory. A database-side implementation proven equivalent to the pure comparator, with suitable indexes and tests, is required before production-scale use.
2. **Migration application:** migration 062 is only a SQL asset. There is no verified general-purpose Event Core production migration runner, and the PostgreSQL acceptance harness does not yet apply the buyer matching migrations in its fresh-schema path.
3. **No runtime verification:** evaluator tests are authored but not executed. No PostgreSQL, HTTP integration, browser or Actions acceptance was run.
4. **No structured geography/property type:** the catalogue still lacks canonical district IDs and property type/payment/mortgage/availability attributes. V2 correctly surfaces these as unknown/unsupported, not matches.
5. **Shortlist transition policy:** status transition graph remains unimplemented pending product policy confirmation.

**Status:** partial source implementation; not runtime-accepted; not production-ready.

### 16.1 PostgreSQL migration assertion wired

A dedicated `buyer-matching-v2-postgres-assertions.mjs` helper is now imported and called by the existing isolated PostgreSQL acceptance harness. It applies the prerequisite SQL assets in a dedicated schema, creates a pre-062 legacy requirement, applies migration 062 and asserts the default/backfill and JSON-object constraint.

This assertion is authored and wired but **not executed**. Migration 062 remains unapplied to any persistent environment.

### 16.2 Evidence and importance UI refinement

The v2 evaluator now returns evidence field identifiers for catalogue-backed criteria (`city`, `address`, `price`, `rooms`, `area_sqm`) and an explicit `observedAt: null` where the catalogue does not yet retain freshness timestamps. The UI describes the confidence value as data completeness, not verified freshness.

Local Admin importance controls now cover searchable and currently unsupported buyer criteria. Unsupported criteria can therefore be explicitly marked required; the evaluator will place such candidates in `needs_review` rather than silently passing them.

### 16.3 Database-side canonical ranking implemented in source

The repository suggestion query now computes the v2 ordering metrics in PostgreSQL using a criteria CTE and applies the canonical ordering before `LIMIT`. It no longer reads every eligible property into Node.js and sorts the entire inventory in application memory.

The SQL comparator mirrors the pure evaluator's current order:
1. disposition: qualified → needs_review → near_match;
2. passed required criteria first;
3. preference score descending;
4. coverage descending;
5. data completeness descending;
6. price ascending, null last;
7. updated_at descending;
8. property UUID ascending.

The pure evaluator remains responsible for detailed, human-readable criterion explanations for the limited result page. SQL computes only the fields needed to choose the page. District text remains unknown (never a confirmed match) in both paths. Migration 062 now also constrains importance values to `required | preferred | informational`.

A comparator defect was caught during source review: the pure JS comparator previously placed passed required criteria after unconfirmed ones. It is corrected to match SQL, and a focused regression test already exists.

**Verification boundary:** this is source-level alignment, not proven database equivalence. Unit and PostgreSQL tests have not been run. City normalization still needs parity tests across Unicode normalization and locale edge cases. No query-plan/index performance acceptance has been performed.

### 16.4 SQL/JS parity guard and edge-case coverage

City normalization was aligned across SQL and JavaScript: trim, collapse whitespace, lowercase, and normalize Russian `ё` to `е`. SQL performs the `ё` replacement after lowercasing so uppercase `Ё` follows the same rule. The explicit property-type SQL check now trims whitespace before deciding whether the criterion is present.

Evaluator coverage has been expanded for uppercase/lowercase `ё`, whitespace normalization, mixed required mismatch + unknown, unsupported required criteria, inclusive numeric range boundaries, and coverage when required unsupported criteria exist.

A source-level SQL parity guard test now asserts the canonical ORDER BY dimensions and order, SQL LIMIT placement, required unknown/mismatch handling, and normalization expressions. This is a static source contract guard; it does not execute PostgreSQL or prove runtime result equivalence. Both test files remain NOT_RUN.

### 16.5 PostgreSQL repository-order fixture (implemented, not executed)

The repository no longer re-sorts the SQL-limited candidate page in JavaScript. SQL is now the sole authority for candidate ordering; the JS evaluator enriches each returned row with criterion-level explanations without changing row order.

The PostgreSQL acceptance helper now seeds four canonical inventory cases through the real catalogue tables and calls `createBuyerMatchingRepository().suggest()`: a fully matching preferred budget, a preferred-budget mismatch, an unknown budget value, and a required-city near match in a separate project. It asserts the returned IDs, dispositions and preference scores in canonical order. This exercises the actual SQL query and repository mapping rather than a copied SQL fragment.

The harness is wired into `tests/postgres-acceptance.mjs`, but has NOT_RUN. Until explicitly authorized and executed against a disposable PostgreSQL database, no runtime SQL-vs-evaluator parity claim is accepted. The static source guard remains complementary.

### 16.6 Full SQL-to-evaluator metric parity assertions

The PostgreSQL repository fixture now imports the production `evaluateBuyerPropertyMatchV2` and compares its independent result with the actual repository response for every seeded property. The asserted projection includes disposition, required pass, matched/mismatched/unknown/unsupported counts, evaluated/applicable counts, coverage, preference score and data confidence. This closes the previous gap where only ordering, disposition and score were checked.

The fixture also has a static guard ensuring each metric remains covered. It is still NOT_RUN. The source inspection identified likely query-plan pressure points: candidate selection spans available properties, joins projects/developers, computes per-candidate criteria metrics and globally sorts before LIMIT. Existing indexes include property status/updated and project/status/price paths, but no measured plan or workload supports adding further indexes yet. Do not add speculative covering indexes before EXPLAIN (ANALYZE, BUFFERS) on representative catalogue volumes.


The PostgreSQL fixture also creates a second lead with city + budget + payment-method criteria all marked required. The four inventory fixtures exercise a mixed required mismatch together with unsupported required evidence, as well as unsupported-required cases without a mismatch. The same full SQL/JS metric projection is compared for this second requirement. This broadens source-level acceptance coverage; it remains NOT_RUN.


### 16.7 Independent SQL metric projection (correction to 16.6)

A source review found that the earlier parity assertion compared the JS evaluator with `matchingV2`, which is itself produced by that evaluator. That was tautological and did not prove SQL metric parity. Corrected: the repository now exposes a separate `matchingV2SqlMetrics` projection directly from SQL aggregates/ranking columns, including matched, mismatched, unknown and unsupported counts. PostgreSQL fixture comparisons now use that SQL projection against the independent JS evaluator. This is the actual parity test; prior 16.6 wording should be interpreted as fixture coverage intent, not proof before this correction. Still NOT_RUN.

Additional SQL/JS edge fixes: nullable currency uses `IS DISTINCT FROM 'RUB'` so NULL currency is unknown, and city blank detection collapses whitespace before testing emptiness. The seeded unknown-budget case now uses a non-null price with NULL currency. Static guards cover both.


### 16.8 Search eligibility normalization

The early `searchableCriteriaCount` gate now trims city before treating it as searchable. Whitespace-only city no longer launches a meaningless candidate scan; the evaluator already treats it as absent. Added evaluator and source-level regression coverage. NOT_RUN.

### 16.9 Shortlist presentation eligibility guard — source implemented, not runtime-verified

The repository PATCH path now revalidates the live buyer requirement and canonical inventory before allowing a shortlist item to enter `presented` or `interested`:

- The requirement row is locked before the shortlist row, preserving the same requirement-first lock order used by `addProperty`.
- The requirement must still be `active`.
- The property must still be `available`; its project must be `active` or `completed`; its developer must be `active`.
- The property, project and developer rows are share-locked during the eligibility check to prevent a concurrent inventory-state change before the shortlist update transaction completes.
- Other shortlist edits and terminal/status updates are not blocked by this new eligibility gate.

This is deliberately **not** a shortlist transition graph. The allowed status values remain validated, but source inspection confirms that arbitrary transitions between those values are still possible. The proposed transition matrix and the requirement for a presentation interaction/event remain product decisions requiring owner confirmation.

A PostgreSQL acceptance fixture now exercises successful presentation, rejection when the requirement is paused, and rejection when the property is reserved. The fixture is wired but **NOT_RUN**. Runtime concurrency, SQL behavior and HTTP error mapping remain unverified.

Fixture correction during review: catalogue schema migration 023 declares `key_properties.currency NOT NULL`; therefore the unknown-currency parity row uses `USD`, not NULL. The SQL still uses `IS DISTINCT FROM 'RUB'` for safe null semantics, but a NULL currency cannot be seeded against the current schema without changing that schema.

### 16.10 Buyer shortlist ↔ calendar showing ↔ interaction reconciliation

Source inspection confirms the operational chain and its remaining boundaries:

1. Local Admin can create a calendar event with purpose `showing` and attach up to 20 canonical property IDs.
2. Attendance can be recorded only for a completed showing after its scheduled end; the attendance result is audited.
3. The UI offers buyer-feedback capture only for a `held` showing assigned to the current responsible agent. The feedback command creates one event-linked interaction, a next task, audit events and workflow outbox records transactionally.
4. The interaction repository previously trusted the UI gate and checked only event/lead/contact identity plus agent role. It now enforces server-side: event purpose is showing, status is completed, attendance is held, scheduled window has ended, and actor is the responsible agent.
5. A shortlist item can now enter `presented` only when a completed `held` showing exists for the same lead and canonical property through `key_calendar_event_properties`. The UI explains this rule. This is historical evidence; current inventory availability is not required for the `presented` transition.
6. `interested` remains a manual per-item status and still requires active requirement/current eligible inventory. The current feedback interaction outcome is event-level, not property-level; a showing can contain multiple properties, so mapping one global reaction to every item would be incorrect.

Residual gaps / decisions:
- Calendar showing creation accepts canonical property IDs without requiring them to already be in the buyer shortlist. Decide whether this is intentional (showing may introduce an unsaved property) or whether the UI should require shortlist membership.
- Feedback is one outcome per event. If the event contains multiple properties, per-property reactions require a dedicated data contract/UI, not automatic fan-out of the event-level outcome.
- The status transition graph remains unapproved and unenforced; `interested` can still be set directly under current validation. Presentation evidence is now required for `presented`, but this is not a complete transition graph.
- Existing Buyer Matching PostgreSQL fixture does not install calendar-event schema; positive presentation integration coverage must be added to a calendar/CRM integrated PostgreSQL acceptance fixture. New CRM repository unit cases and static guards are authored but NOT_RUN.

### 16.11 Per-property showing feedback — source audit and target contract

The current source model is explicitly event-level:

- Local Admin renders one feedback form per held showing and submits one `outcome` plus one free-text `notes` value to `POST /api/crm/leads/:leadId/interactions`.
- The HTTP route accepts one of the existing reaction vocabulary values: `interested`, `considering`, `not_interested`, `wants_another_showing`.
- `crm-repository.mjs` persists that reaction as one `key_interactions` row linked to the calendar event and creates one follow-up task.
- Migration 054 creates the partial unique index `key_interactions_one_event_reaction_uq`, so a showing can have at most one event-linked interaction.
- Migration 057 deliberately permits one showing event to reference multiple canonical properties (up to 20 in the repository validator) through `key_calendar_event_properties`.

Therefore the existing event-level interaction cannot safely represent independent buyer reactions to multiple properties. The global reaction and notes must remain a lead-level showing summary; do not fan them out to each property.

**Target contract for the next implementation slice (source design, not yet implemented):**

1. Add a dedicated child record per `(event_id, property_id)`, constrained by a composite foreign key to `key_calendar_event_properties(event_id, property_id)`. This prevents feedback for an object that was not actually attached to that showing.
2. Reuse the existing reaction vocabulary initially: `interested`, `considering`, `not_interested`, `wants_another_showing`. Do not add a new semantic value until product vocabulary is approved.
3. Each child record carries the actor, per-property notes, an idempotency/request key and timestamps. Enforce one current feedback record per event/property; corrections must be explicit, auditable and reasoned rather than silently overwriting history.
4. The command must lock and revalidate the event: same lead, purpose showing, completed, attendance held, scheduled window ended, responsible agent is actor. The event/property junction row must be locked/read consistently. Existing event-level feedback and its task remain a distinct aggregate; property feedback must not create one fake interaction/task per property.
5. The property feedback endpoint must use the existing lead action authorization and mutation-request verification, and must derive actor identity from the trusted principal. No actor/contact IDs from request JSON.
6. UI must render the event's canonical property list and collect a separate reaction/notes per property. It must not infer per-property outcomes from the existing global reaction/notes.
7. Shortlist status synchronization is a separate policy decision. A property reaction of `interested` may propose a transition to shortlist `interested`, but should not mutate the shortlist automatically until the transition graph and correction semantics are approved. `presented` remains driven by held-showing evidence.
8. Tests must cover multiple properties with different reactions, duplicate/replay behavior, foreign/unlinked property rejection, wrong lead/event/actor, non-held or incomplete events, audit/correction behavior and transaction rollback. PostgreSQL integration must use the calendar + catalogue + buyer matching schema together.

**Known design boundary:** calendar showing creation currently permits any valid canonical property, whether or not it is already in the buyer shortlist. The per-property feedback table should bind to the showing junction, not require shortlist membership. Whether creating a showing should auto-add a proposed shortlist item or remain independent is a separate product decision; do not silently couple these workflows.

Status: contract drafted from current source evidence; implementation and acceptance are outstanding.

### 16.12 Per-property feedback — first implementation slice

Source implementation is now present:

- Migration 063 creates `key_calendar_event_property_feedback`, keyed by event/property/version, with a composite FK to the exact `key_calendar_event_properties` association. A held-showing trigger guards inserts; an append-only trigger prevents rewriting/deleting feedback history. Migration 064 extends the canonical workflow outbox event-type/entity constraints for the two new audit event types without rewriting migration 040.
- `crm-showing-feedback-repository.mjs` exposes a scoped list and record command. It locks the showing, verifies same lead, showing purpose, completed + held + ended state, responsible-agent identity, and locks the exact event/property association.
- Existing reaction vocabulary is reused. First feedback is version 1; later corrections append a new version and require a correction reason. Actor + idempotency key is unique; replay must match the original payload.
- Audit events exclude per-property notes and correction free text; workflow outbox event types are registered for recorded/corrected feedback.
- Runtime composition, Event Core HTTP GET/POST endpoints and the Local Admin BFF explicit route/method allowlist are wired. Local Admin now loads the attached property list, renders independent reactions/comments and requires a reason for corrections. Existing event-level summary/next-task remains separate and is not copied to property rows.
- A database trigger prevents changing a showing away from `showing` + `completed` + `held` after property feedback exists; the calendar repository also rejects attendance correction when property feedback is present.

Tests authored: repository unit tests, static integration/source guards, BFF allowlist/CSRF route test, workflow trigger registry expectation and an integrated PostgreSQL fixture wired into `postgres-acceptance.mjs` (migrations 001/003/005/006/020/023/024/035/040/054/057/062/063/064). All remain **NOT_RUN**. No PostgreSQL migration, browser, Actions or runtime acceptance was executed. Multi-property UI submissions are sequential per-property commands, not one all-or-nothing batch; each item is independently transactional/idempotent and a retry can continue after a partial save. Browser acceptance remains required.

Shortlist status synchronization remains intentionally absent. No automatic `interested` status transition is inferred from per-property feedback.


### 16.12 Current source reconciliation — 2026-12-11

A fresh read of the active branch confirms that the v2 implementation is already integrated through the existing vertical; this work must continue as audit/acceptance and targeted gap closure, not as a new evaluator or UI rewrite.

**Confirmed in current source:**

- `buyer-matching-repository.mjs` imports and invokes `evaluateBuyerPropertyMatchV2` for every SQL-selected candidate.
- PostgreSQL computes the candidate-page metrics and canonical ordering before `LIMIT`; the repository exposes a separate `matchingV2SqlMetrics` projection from SQL columns. The JS evaluator enriches the selected page with criterion-level evidence and explanations without reordering it.
- `buyer-matching-v2-evaluator.test.mjs` contains pure evaluator and comparator regression cases.
- `buyer-matching-v2-postgres-assertions.mjs` applies migrations 001, 003, 005, 020, 023, 024 and 062 in an isolated schema, seeds canonical catalogue/lead records, invokes the production repository and compares SQL metric projection against the independent pure evaluator. It also covers shortlist presentation eligibility cases.
- `tests/postgres-acceptance.mjs` imports and invokes that assertion helper behind the explicit disposable-database consent guard.
- Local Admin renders v2 disposition, preference score, coverage, data completeness, per-criterion importance and explanations. The UI does not use the legacy `match_score` field for the v2 recommendation display.
- Event Core and BFF route coverage for buyer requirements, suggestions and shortlist is recorded in the catalogue/buyer contract audit.

**Correct status:**

| Layer | Status |
|---|---|
| Requirement metadata and validation | SOURCE_PRESENT |
| Pure v2 evaluator and deterministic comparator | SOURCE_PRESENT |
| SQL ranking before LIMIT | SOURCE_PRESENT |
| Independent SQL ↔ JS metric fixture | WIRED / NOT_RUN |
| Migration 062 isolated-schema assertion | WIRED / NOT_RUN |
| Event Core + BFF + Local Admin v2 path | SOURCE_PRESENT / STATICALLY_TRACED |
| Full buyer → shortlist → showing → booking browser journey | NOT_ACCEPTED |
| Persistent migration deployment / production migration process | NOT_ESTABLISHED |
| Production-scale query plan and index evidence | NOT_VERIFIED |

**Do not regress or duplicate:**

- Do not restore application-side sorting after SQL LIMIT.
- Do not reintroduce a second matching repository/evaluator.
- Do not reinterpret legacy v1 fields as v2 scores. Keep compatibility fields explicitly legacy until a separately reviewed removal window.
- Do not promote district text hints to confirmed geographic matches.
- Do not infer property type from the legacy `apartment` database default.
- Do not equate data completeness with data freshness; inventory freshness timestamps are not present in the current evidence model.

**Remaining work, in order:**

1. Obtain approved disposable PostgreSQL/runtime capacity and execute the already-wired evaluator, repository, migration and SQL/JS parity fixtures; record exact commit and results. Do not apply migration 062 to a persistent database.
2. Run representative `EXPLAIN (ANALYZE, BUFFERS)` against synthetic catalogue volumes after the isolated acceptance environment is approved. Decide on indexes only from measured plans.
3. Reconcile the buyer-matching response and v2 evidence with the full Local Admin → BFF → Event Core → showing → booking browser journey using synthetic agent/manager accounts.
4. Resolve the product-policy question for shortlist transition graph and whether showing creation may include properties not already in shortlist. Keep the current explicit guards; do not invent transitions.
5. Define per-property showing feedback only after deciding how a multi-property showing should capture distinct reactions. The existing event-level interaction must not be copied to every property.
6. Add structured district/property-type/payment/mortgage/availability attributes only after identifying canonical data sources and maintenance/import ownership.

**Audit boundary:** this reconciliation is based on current source and test wiring only. No tests, PostgreSQL, EXPLAIN, browser, Actions, migrations, deployment or production access were executed. Product remains INTERNAL_ONLY.


## 16.13 Current buyer journey reconciliation — per-property feedback and shortlist policy — 2026-12-11

The active branch source has advanced beyond the earlier target-only description in sections 16.10–16.11. The implemented source slice is recorded in roadmap sections 6Z.14–6Z.16 and baseline sections 17–19:

- Per-property feedback is persisted per `(event_id, property_id)` and is constrained to a property linked to that showing. Recording requires an active responsible agent and a completed, held showing whose scheduled window has ended.
- Feedback corrections append immutable versions with a required correction reason. Idempotency replay is accepted only for an identical payload. Audit and workflow outbox records are written in the same transaction.
- The buyer shortlist projection exposes latest reaction and cross-showing immutable history for the same lead/property, limited to completed held showings. It omits free-text notes, correction rationale and actor identifiers; detailed history remains in the responsible-agent calendar view.
- The integrated PostgreSQL fixture exercises multi-property independence, correction/version behavior, second-showing history, cross-lead isolation and buyer projection minimization. Fixture is wired but **NOT_RUN**.
- `updateItem` does not implement a complete shortlist transition graph. It validates status vocabulary, requires held-showing evidence for `presented`, and checks current active/available eligibility for `interested`; other transitions remain unconstrained by predecessor state. This is a known product-policy gap already reserved for owner approval. Do not invent a transition matrix or trigger state changes from buyer reactions.

The next source audit must trace showing creation and property attachment, then booking command transaction/concurrency/availability. Runtime acceptance and PostgreSQL execution remain separate gates and require an explicitly approved disposable database. No tests, DB, browser, Actions or migrations were executed during this reconciliation.


## 16.14 Showing creation and canonical booking integration — 2026-12-11

The active Event Core runtime composition confirms the canonical booking command is wired, rather than only existing as an isolated repository:
- `server.mjs` creates `createFirstSliceCrmRuntime` and mounts its CRM handler.
- `first-slice-crm-runtime.mjs` creates `dealCommandRepository` with a fail-closed policy requiring a manager actor and the lead's current responsible agent as booking agent, then passes it to `createCrmHttpHandler`.
- The lead/deals POST handler is manager-only and verifies mutation integrity.
- `deal-repository.mjs` serializes actor/idempotency-key retries, locks the lead and canonical property/project, checks availability/bookability, creates the canonical deal, updates inventory `available → reserved`, and appends property history/audit in the same transaction.

Showing creation is also wired in the same runtime. It validates canonical property existence and links up to 20 properties transactionally, but does not require shortlist membership or availability. Whether a showing may introduce a not-yet-shortlisted property remains an owner policy decision.

The current deal PostgreSQL fixture does not exercise `propertyId` booking or two distinct commands racing for one property; its concurrency assertion covers identical idempotency retries. Add a property-level competing-booking acceptance case before claiming booking concurrency accepted. No runtime, DB, browser, test or migration execution was performed.


## 16.15 Canonical booking UI route and race acceptance gate — 2026-12-11

The active Local Admin source provides a manager-only booking form that submits the canonical property ID to same-origin `POST /api/crm/leads/:leadId/deals` with a CSRF token and generated idempotency key. Event Core verifies manager role and mutation request, derives the actor from the trusted principal, and delegates to the canonical repository whose runtime policy requires the lead's current responsible agent as booking agent.

The PostgreSQL fixture now authors a true competing-booking case: two independent leads and different idempotency keys race for one canonical property. Expected invariant: one success, one 409, one deal and deal audit, inventory reserved, one property history/audit entry. Fixture is **NOT_RUN**. Browser acceptance and real PostgreSQL concurrency remain unverified; do not promote the status to accepted before approved disposable DB execution.


## 16.16 Booking HTTP route regression coverage — 2026-12-11

The Event Core HTTP unit fixture now covers the canonical deal creation route: agent denial, mutation integrity failure, missing verifier fail-closed behavior, unknown payload field rejection, invalid lead UUID, successful 201, duplicate 200, query-string rejection, 409 conflict propagation, and exact trusted identity/canonical-property argument forwarding. This is authored but **NOT_RUN**. It is separate from the PostgreSQL property-level concurrency fixture, also **NOT_RUN**; neither source test alone establishes runtime acceptance.


## 16.17 Runtime booking-beneficiary policy regression — 2026-12-11

A runtime-level test now sends requests through the actual Node HTTP server, `createFirstSliceCrmRuntime` and canonical deal repository using a fake transaction pool. It asserts manager booking on behalf of a non-responsible active agent is rejected before deal insertion, while booking on behalf of the lead's current responsible agent is accepted and forwarded unchanged. Origin/CSRF checks and JSON body parsing are exercised. Test is **NOT_RUN**; fake-pool evidence does not establish PostgreSQL concurrency or browser acceptance.


## 16.18 Unit-test CI status and package-lock discrepancy — 2026-12-11

The Node 22 Event Core unit-test workflow has been added. GitHub run `48849757130` and retry ended with `failure`, but GitHub exposed no job steps/logs; therefore test execution is **NOT_VERIFIED**, not a test assertion failure. The package manifest also declares two AWS SDK dependencies absent from the lockfile root dependency list. Regenerate the lockfile before treating CI as reproducible; PostgreSQL race acceptance remains independently **NOT_RUN**.


## 16.19 Static source/test review: booking path and SQL/evaluator ranking parity — 2026-12-11

Static comparison covered the active Event Core booking route, runtime policy, canonical repository, three booking fixtures, Buyer Matching v2 SQL ranking, pure evaluator, and comparator. The booking route forwards the trusted principal identity and strict allowlisted payload; runtime policy requires manager role and current responsible-agent beneficiary; canonical inventory booking serializes on the property/project rows and keeps deal/reservation/history/audit writes transactional. No confirmed source-level mismatch was found in the reviewed fixture contracts.

Buyer Matching v2 SQL and evaluator agree on reviewed disposition, required-criteria, preference score, coverage, confidence, and deterministic tie-break ordering. SQL owns order before `LIMIT`; JS does not re-sort the limited result. Static review only: unit tests and PostgreSQL fixtures remain **NOT_RUN**, concurrency is not accepted, and browser buyer-journey acceptance remains **NOT_RUN**. Project operating rule: no CI/GitHub Actions launch or rerun while runner limits are exhausted; do not treat a workflow run as the next gate unless the user explicitly reauthorizes it.


## 16.20 Requirement freshness and shortlist transition-policy gap — 2026-12-11

The matching repository reads the canonical requirement row under the lead lock and recomputes SQL-ranked suggestions per request. Requirement `save()` and `suggest()` serialize on the same lead row; the reviewed code contains no persisted suggestion snapshot/cache. Existing non-removed shortlist items are excluded from subsequent suggestions, preserving explicit shortlist decisions when criteria change.

Shortlist status values are constrained to the known vocabulary, but transition legality is incomplete: `presented` requires a completed held showing and `interested` requires active requirements plus current property availability; no full predecessor-state matrix protects the other transitions. The contract must not imply a complete workflow state machine. Product decision required before implementation. This is static source evidence only; tests, PostgreSQL and browser acceptance remain **NOT_RUN**.

## 16.21 Shortlist availability is distinct from match freshness — 2026-12-11

The shortlist read query selects `p.status AS property_status`; Local Admin displays this value alongside the shortlist entry. Shortlist entries are not filtered out when the underlying property becomes unavailable, which preserves the historical buyer decision and feedback context. The write guard for `interested` rechecks current property/project/developer availability and rejects an unavailable property.

This does not yet provide a dedicated UI warning that the shortlisted property is no longer available. Separately, catalogue verification timestamps are not stored, so `coveragePercent` and `dataConfidence` describe criterion evidence coverage, not data freshness. Keep these concepts separate in API/UI contracts. Recommended non-destructive UI label can use the existing `property_status`; do not auto-remove entries or rewrite buyer reactions without product approval. Full status transition matrix remains **POLICY_DECISION_REQUIRED**. No tests, CI, PostgreSQL or browser acceptance were run.

## 16.22 Unavailable shortlist presentation contract — 2026-12-11

Local Admin displays a non-destructive warning when shortlist `property_status` is anything other than `available`; known catalog statuses `reserved`, `sold`, and `off_market` are labeled explicitly. Missing/unknown status fails closed. Historical shortlist entry and feedback remain visible. UI disables selecting `interested` for unavailable properties, while Event Core's existing repository check remains the authoritative write guard. This is presentation hardening only: no automatic removal, buyer-reaction rewrite, or expanded transition matrix. Source commit `76724d9f866284e218887581819b036d65c8a5b1`. Browser acceptance/tests NOT_RUN; CI not launched.

## 16.23 Showing property availability versus feedback eligibility — 2026-12-11

Showing creation/relink currently verifies only that linked property IDs exist. It does not check current availability or project/developer bookability; no selected-property row lock protects against a concurrent status change. Existing scheduled showings are not automatically flagged when a linked property's status later changes.

This is separate from feedback eligibility, which is fail-closed: only the responsible active agent can record per-property feedback, only for the matching lead, after a completed showing with `held` attendance and an elapsed event window, and only for a property linked to that event. No feedback for cancelled, scheduled, incomplete, buyer-no-show or other-not-held events. Corrections require reason and are versioned/idempotent/audited.

Product decision required: reject unavailable property at scheduling/relink, and define non-destructive handling if availability changes after scheduling. Do not auto-cancel events or rewrite attendance without approval. Tests, PostgreSQL and browser acceptance NOT_RUN; CI not launched.

## 16.24 Calendar warning for stale showing availability — 2026-12-11

The Local Admin calendar now displays a warning on scheduled showings when one or more linked properties are not explicitly `available`; known reserved/sold/off-market statuses are labelled and unknown/missing status also warns. This is intentionally non-destructive: no event cancellation, attendance mutation, or feedback deletion. The warning supports agent revalidation but is not a transactional guard at scheduling/relink time. Browser acceptance NOT_RUN; CI not launched.

## 16.25 Transactional inventory validation for scheduled showings — 2026-12-11

Event Core validates property and project availability under row locks before creating a showing. For scheduled-showing relinks and date/window/status reschedules it revalidates the new or existing linked property set inside the event transaction. Property must be `available`; project must be `active` or `completed`, aligned with canonical deal booking. Locks are acquired in stable `(project_id, property_id)` order to reduce deadlock risk and serialize with canonical booking/status updates. Unavailable inventory/project returns 409. This is prospective protection only; previously scheduled showings are not auto-cancelled and remain subject to the calendar revalidation warning. Regression fixture authored NOT_RUN; CI/PostgreSQL/browser acceptance NOT_RUN.

## Current-main reconciliation — 2026-12-24

The Buyer Matching V2 core contract remains relevant as a design/evidence record, but this document's branch-specific showing/calendar appendices must not be read as current-main runtime status. Main has Buyer Matching source and active migrations 024/025; the current main runtime composes Buyer Matching, but tests and PostgreSQL/browser acceptance remain NOT_RUN. #192 is the open consolidated V2 eligibility/consistency hardening candidate. #209 is the open named lead-read/projection candidate; its catalogue repository blob is corrupted and must not be used.

The showing-feedback appendices describing migrations 063/064 and the branch-local calendar UI/runtime are not active on main. Main's active manifest remains 001–025. The current preferred calendar/showing candidate is #187, which contains both overall reaction/next task and append-only per-property feedback; #196 overlaps and is BLOCKED / DIRTY. AP-01 migration deferral is tracked by #204; no calendar/showing runtime or schema has been merged.

Historical product labels inside this branch snapshot use INTERNAL_ONLY. Current repository/product label is PUBLIC repository / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No tests, PostgreSQL, Actions, browser, migrations or deployment acceptance is claimed by this addendum.

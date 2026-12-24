# KEY OS — Buyer Matching Explainability Audit and Contract

Date: 2026-12-11
Status: source audit complete; first explainability slice is source-present in this branch snapshot; runtime acceptance NOT_RUN.

> **Current-main status (2026-12-24):** Buyer Matching source, evaluator and HTTP/BFF/UI composition are present on main, with active migrations 024/025. This document's 2026-12-11 branch audit and source findings are historical evidence, not the current implementation inventory. Tests, PostgreSQL, browser and end-to-end acceptance remain NOT_RUN; Buyer Matching V2 hardening PR #192 remains a Draft candidate. Use the Main Implementation Catalog, Source Manifest and Release Control for current status.

## 1. Scope and source trace

Audited the active candidate branch across:
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/buyer-matching-repository.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/real-estate-catalog-repository.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/023_real_estate_catalog.sql`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/024_buyer_matching.sql`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-http.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/first-slice-crm-runtime.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/src/event-core-auth-proxy.mjs`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/public/app.js`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/tests/real-estate-catalog-repository.test.mjs`

The buyer-matching repository is composed into the canonical first-slice runtime. HTTP exposes requirement read/write, suggestions, and shortlist add/update routes. The BFF allowlist forwards these routes. Local Admin loads the requirement and a separate suggestions response, then renders suggested properties and a manually maintained shortlist.

## 2. What already exists

- One buyer requirement profile per lead in `key_buyer_requirements`.
- Requirement fields: property type, city, districts, budget range, rooms range, area range, payment methods, mortgage preference, desired move-in date, notes and lifecycle status.
- Canonical catalogue hierarchy: developers → projects → properties.
- Property attributes include rooms, area, floor, price/currency, finishing, layout URL and inventory status.
- Shortlist entries reference canonical property IDs and have proposed/presented/interested/rejected/removed states.
- Repository locks and scopes the lead before reading or mutating the buyer profile/shortlist.
- Requirement and shortlist mutations write audit events.
- Suggestions are sorted by a computed integer match score, then matched count, price, recency and ID.
- UI already warns that matching currently covers only city, district, budget, rooms and area, and does not infer solvency, mortgage approval or probability of purchase.

## 3. Confirmed gaps and correctness risks

### M1 — The score is not explainable

The SQL returns `matched_criteria`, `total_criteria` and `match_score`, but no per-criterion result, compared values, reason, or evidence/source. UI shows only “N из M параметров”. An agent cannot tell which exact fields matched or failed.

### M2 — Unknown data is collapsed into a failed match

For range criteria, a missing property value produces false in the CASE expression and therefore contributes to a non-match. The system does not distinguish:
- matched;
- mismatched;
- unknown because the inventory field is empty;
- not applicable / unsupported.

This can unfairly lower a property score and conceal inventory-data quality issues.

### M3 — Buyer criteria and inventory attributes are not aligned

The requirement schema captures `property_type`, `payment_methods`, `mortgage_preferred` and `desired_move_in`; the property/project catalogue has no corresponding property-type, payment-method, mortgage-program or availability-date attributes. These fields are stored but not used in suggestions. UI text acknowledges only some of this.

### M4 — District matching is a substring against free-text address

Districts are compared with `lower(pr.address) LIKE '%' || lower(district) || '%'`. This is not a normalized district identity; partial overlaps, abbreviations, spelling variants and address formatting can produce false positives or false negatives.

### M5 — The configured ranges are preferences in code, not explicit hard constraints

Budget, rooms and area ranges increase/decrease the score but do not exclude an object. The SQL can return available objects with zero matched criteria whenever at least one buyer criterion exists. The UI can consequently label low- or zero-match inventory as recommendations. There is no per-criterion required/optional flag or buyer-approved flexibility.

### M6 — Equal-weight scoring hides materiality

Each of the five currently supported criterion groups contributes one point. City and a narrow budget ceiling have the same influence as a broad area preference. No importance/priority or must-have semantics are captured.

### M7 — Suggestions are bounded but not continuable

The endpoint accepts limit 1–50 (UI requests 20) and has no cursor/offset continuation. There is no total, no “more results” state, and no explanation of why the candidate window ended. This is separate from the recently implemented calendar pagination.

### M8 — No focused buyer-matching repository tests were found in the candidate server test directory

The directory contains catalogue repository tests but no dedicated buyer-matching repository test file. This is a source inventory observation, not a statement that no coverage exists elsewhere in the repository. Runtime/test execution remains frozen.

## 4. Recommended explainability model

Do not replace the canonical buyer requirement or shortlist subsystems. Extend the existing matching repository response.

Each suggested property should carry an ordered `criteria` array with:
- `key`: stable criterion identifier;
- `label`: human-readable name;
- `status`: `match`, `mismatch`, `unknown`, or `unsupported`;
- `importance`: `required` or `preferred` only when explicitly configured;
- `buyerValue`: normalized requirement value, when present;
- `propertyValue`: actual catalogue value, when present;
- `reasonCode`: stable machine-readable reason;
- `explanation`: short agent-facing explanation.

Also return:
- `matchedCount`, `mismatchedCount`, `unknownCount`, `unsupportedCount`;
- `evaluatedCount` and `coveragePercent`;
- `score` and `scoreVersion`, with score computed only from evaluable criteria and clearly labelled as a fit indicator, not conversion probability or financing approval;
- `dataQualityWarnings` for missing catalogue values;
- `ranking` metadata and whether the candidate list is complete or truncated.

Unknown/unsupported criteria must never be silently counted as mismatches. Missing catalogue data must not be presented as evidence that the buyer's criterion is unmet.

## 5. Safe v1 implementation sequence

1. Preserve existing route and repository; add a pure deterministic evaluator module, independent from SQL and UI.
2. Keep SQL candidate selection bounded and tenant/lead-scoped. Do not claim hard filtering until must-have semantics are explicitly captured.
3. Return per-criterion evidence for the five currently evaluated groups: city, districts, budget, rooms, area. Mark unsupported buyer fields explicitly.
4. Distinguish missing property values from actual mismatches. A null price/rooms/area is unknown, not a negative match.
5. Keep legacy fields `matched_criteria`, `total_criteria`, `match_score` during migration, but define them as compatibility fields and add a versioned explainability result.
6. Make ranking deterministic. Avoid returning zero-fit objects as positive recommendations; either label them “low/no confirmed fit” or separate them from positive matches. The product decision on a zero-fit fallback must be explicit.
7. Add explicit required/preferred criterion semantics only through a reviewed schema/UI contract. Do not infer must-have from a non-empty range.
8. Add keyset pagination only after defining the stable inventory ordering and cursor scope; do not introduce a second arbitrary offset cap.
9. UI should show matches, mismatches, unknowns, unsupported criteria, and missing-data warnings per property, with expandable details. Keep shortlist mutations unchanged.

## 6. Acceptance criteria

- For each suggestion, the agent can identify every evaluated buyer criterion and the compared values.
- A null inventory value is shown as unknown, never as mismatch.
- Unsupported buyer requirements are visible and not included in the score denominator.
- A zero-match property is not presented as an ordinary recommended match.
- Score and coverage are separate, versioned and labelled; score is never described as purchase probability.
- No unsupported mortgage, affordability or legal claims are generated.
- Lead access, authorization, transaction boundaries, audit events and shortlist semantics remain unchanged.
- Requirement changes refresh the suggestion explanation; stale suggestions are not displayed as current.
- Candidate-list truncation is explicit and the user can continue or refine the search.

## 7. Verification boundary

This document records static source inspection only. No tests, PostgreSQL, GitHub Actions, browser automation, workers or deployment were run. Matching explainability remains NOT_ACCEPTED until implementation and end-to-end verification.

## 8. Source implementation status (2026-12-11)

A first explainability slice is now implemented in source:
- Added pure `buyer-matching-explainer.mjs`, returning per-criterion status, buyer/property values, reason codes and human-readable explanations.
- Implemented `match`, `mismatch`, `unknown`, `unsupported` states.
- Unknown inventory values are excluded from the fit-score denominator; unsupported criteria are disclosed but excluded from the score.
- Added versioned `buyer-fit-v1` score, evaluated count, coverage percentage and data-quality warnings.
- Updated SQL pre-ranking so missing city/address/price/rooms/area do not count as negative matches; RUB-only budget comparisons remain explicit.
- Repository maps the explanation into each suggestion and sorts the bounded result window by the transparent score.
- Local Admin now shows the score, coverage, matched/mismatched/unknown/unsupported counts and expandable per-criterion reasons. Zero-evaluated-match suggestions are explicitly labelled as not recommendations.
- Added focused pure evaluator unit tests. They were authored but not executed.

Remaining limitations:
- District identity is still inferred from free-text address substring, not a canonical district ID.
- Property type, payment terms, mortgage-program compatibility and availability/hand-over date remain unsupported because the inventory schema lacks corresponding attributes.
- Existing buyer criteria do not yet have explicit required/preferred semantics or per-criterion weights; current values remain preferences, not hard filters.
- Suggestion results still have a bounded 20-row UI window / 50-row API maximum and no cursor continuation. This is not yet a complete inventory search.
- SQL candidate selection is bounded before application-level explanation; score ordering is aligned for the five supported dimensions, but there is no snapshot or continuation guarantee across requests.

This is source implementation only. No tests, PostgreSQL, Actions, browser automation, workers or deployment were run. Matching explainability remains NOT_ACCEPTED.

# KEY OS — buyer matching and explainability deep audit

**Дата:** 2026-12-11  
**Ветка:** `feature/key-os-phase2-won-milestone-ui`  
**Scope:** static source audit of buyer-matching repository, explainer, SQL migration 024, Event Core HTTP routes, runtime composition, BFF/UI path evidence and existing architecture register.  
**Статус:** SOURCE AUDIT / FINDINGS RECORDED / NO RUNTIME ACCEPTANCE

> Этот документ фиксирует выводы чтения исходников. Тесты, PostgreSQL, server, browser и GitHub Actions не запускались. Не является подтверждением runtime-работоспособности.

## 1. Executive summary

Buyer matching уже реализован как вертикальный source path: Local Admin UI → BFF → Event Core HTTP → buyer-matching repository → canonical real-estate inventory. Runtime composition создаёт `createBuyerMatchingRepository(pool)` и передаёт его в CRM HTTP handler. Существуют отдельные endpoints для чтения/сохранения требований, suggestions и shortlist.

**Не создавать второй matching engine.** Следующий этап — устранить расхождения ранжирования/объяснения и закрыть тестовые пробелы.

Основной архитектурный вывод: текущая реализация является рабочей source foundation, но не принятым пользовательским сценарием. В inspected test inventory отсутствуют focused repository tests, buyer matching HTTP route tests и PostgreSQL acceptance для migration 024.

## 2. Подтверждённая цепочка

- SQL migration `024_buyer_matching.sql`: `key_buyer_requirements` (один профиль на lead) и `key_buyer_shortlist_items` (unique requirement/property).
- `buyer-matching-repository.mjs`: get, save, suggest, addProperty, updateItem.
- `buyer-matching-explainer.mjs`: per-criterion match/mismatch/unknown/unsupported, counts, score, coverage and warnings.
- `first-slice-crm-runtime.mjs`: создаёт repository и injects в `createCrmHttpHandler`.
- `crm-http.mjs`:
  - GET/PUT `/api/crm/leads/:leadId/buyer-matching`
  - GET `/api/crm/leads/:leadId/buyer-matching/suggestions?limit=`
  - POST `/api/crm/leads/:leadId/shortlist`
  - PATCH `/api/crm/leads/:leadId/shortlist/:itemId`
- Architecture audit 2026-12-11 подтверждает matching UI/BFF/Event Core paths статически matched.

## 3. Findings

### BM-01 — candidate LIMIT is applied before final application ranking
**Severity:** P1 / ranking correctness.

The SQL suggestion query applies `ORDER BY match_score DESC, matched_criteria DESC, price ASC, updated_at DESC, id LIMIT $10`. After the database has already truncated candidates, JavaScript recomputes explanations and sorts by score, matchedCount, coveragePercent, price, updatedAt and id.

The final ordering therefore contains a criterion (`coveragePercent`) that is not part of the pre-LIMIT SQL order. A candidate with better coverage can be excluded before the application sort sees it.

**Required direction:** define one canonical ranking tuple and apply it before pagination/limit. Prefer a shared normalized candidate evaluation or SQL projection that matches the explainer contract. Do not fetch an arbitrary large candidate set as a workaround.

### BM-02 — accepted requirements are not all actionable in candidate discovery
**Severity:** P1 / functional correctness.

Requirement schema and validator accept `property_type`, `payment_methods`, `mortgage_preferred` and `desired_move_in`. The explainer labels these criteria `unsupported`. The suggestion query's `hasCriteria` only checks city, districts, budget, rooms and area. If a buyer supplies only unsupported criteria, suggestions return an empty list rather than explicitly reporting that no criteria are currently searchable.

Additionally, `property_type` has SQL default `'apartment'`; absent an explicit user choice, the explainer still receives a truthy value and emits an `unsupported` criterion for every requirement.

**Required direction:** distinguish explicit buyer input from schema defaults; distinguish hard constraints, preferences and informational/unsupported criteria; return a clear no-searchable-criteria state instead of an indistinguishable empty result. Do not silently treat unsupported criteria as filters.

### BM-03 — district matching uses substring search against free-text address
**Severity:** P1/P2 / data correctness.

Both SQL and explainer compare requested district strings against project address text. This can produce false positives and false negatives. The explanation accurately says text was found, but the user-facing label "Район" can be interpreted as verified geographic membership.

**Required direction:** use a canonical structured district/location identifier or geospatial mapping. Until available, label the result as textual address hint, not confirmed district match. Unknown geography must remain unknown.

### BM-04 — score requires visible coverage and confidence context
**Severity:** P1 / explainability.

`buyer-fit-v1` score is matched / evaluated; unknown and unsupported criteria are excluded from the denominator. This avoids treating missing values as matches, but a high score can be mistaken for high confidence where few criteria were actually evaluated.

**Required direction:** show score together with evaluated/total, coverage, match/mismatch/unknown/unsupported counts. Keep score and data completeness separate; do not silently change score semantics without a version bump.

### BM-05 — requirement audit omits notes from before/after state
**Severity:** P2 / audit completeness.

In `save()`, audit projection explicitly removes `notes` from both before and after snapshots. A change to buyer notes therefore does not appear in the audit diff.

**Required direction:** decide whether notes are auditable business data. If yes, store a safe bounded diff or explicit notes-changed marker; avoid leaking sensitive free text into broad audit readers. Preserve privacy and access policy.

### BM-06 — shortlist update transition semantics are not enforced
**Severity:** P2 / lifecycle integrity.

`updateItem()` validates allowed status values, position and note, but source inspection does not show a transition graph or requirement-active/property-availability recheck on status changes. This may permit semantically surprising transitions (for example, removed → interested) and updates after the requirement is paused/closed.

**Required direction:** define allowed shortlist state transitions and decide which transitions require active requirement / available inventory. Add transactional tests before changing behavior.

## 4. Controls already present — preserve them

- Active principal and role validation for agent/manager.
- Lead row lock and repository-level agent ownership / manager scope.
- Candidate inventory only includes available properties, active/completed projects and active developers.
- Suggestion query excludes non-removed shortlist entries.
- Shortlist add locks lead and requirement, requires active requirement, checks property availability under `FOR SHARE`, uses unique requirement/property identity and transactionally writes audit.
- HTTP mutation routes require request-integrity verification; BFF source path has CSRF checks.
- No speculative new action permissions should be introduced without product-policy decision; existing audit says buyer matching currently uses active agent/manager principal plus lead scope.

## 5. Acceptance gaps confirmed by existing repository audit

- No focused `buyer-matching-repository.test.mjs` found in inspected test inventory.
- No buyer-matching route-specific tests in `crm-http.test.mjs`.
- Migration 024 is not explicitly applied by inspected PostgreSQL acceptance harness.
- UI/BFF/Event Core route presence is statically matched, but no browser acceptance.
- Full catalogue → buyer requirements → suggestions → shortlist → booking journey is not accepted.
- No runtime processes or tests were run in this audit.

## 6. Proposed implementation order

1. BM-01 canonical ranking tuple and deterministic candidate ordering.
2. BM-02 explicit-vs-default requirement semantics and no-searchable-criteria response.
3. BM-03 structured geography contract or honest text-hint labeling.
4. BM-04 UI score/coverage/data-quality presentation.
5. BM-05 audit treatment of notes.
6. BM-06 shortlist transition policy.
7. Focused repository tests, HTTP/BFF tests, migration 024 PostgreSQL acceptance and browser journey acceptance — only under the project's runtime-testing approval gate.

## 7. Non-goals

- Do not create a second matching engine.
- Do not copy inventory into a parallel matching table.
- Do not make unsupported attributes appear supported.
- Do not use missing data as a positive match.
- Do not claim production readiness.
- Do not run PostgreSQL, tests, browser, server or Actions without the separate runtime approval.

## 8. Status

**Source audit:** completed for repository/explainer/SQL/HTTP/runtime composition and existing audit evidence.  
**Implementation:** not started.  
**Runtime acceptance:** not run.  
**Product status:** INTERNAL_ONLY.


## 9. Reconciliation with the earlier Explainability Contract

A subsequent cross-check of `docs/architecture/KEY_OS_BUYER_MATCHING_EXPLAINABILITY_CONTRACT_2026-12-11.md` corrected the evidence boundary:

- The pure `buyer-matching-explainer.mjs` exists and is composed into suggestions.
- Earlier source audit records UI rendering of score, coverage, criterion counts and expandable reasons, plus a warning that zero-evaluated matches are not recommendations.
- Pure evaluator unit tests were authored. They were not executed.
- This does **not** mean focused buyer-matching repository tests, HTTP route tests or migration-024 PostgreSQL acceptance exist; those remain gaps in the inspected inventory.
- The current implementation is therefore more complete than a bare source foundation: explainability v1 is source-implemented, but not runtime-accepted.

The ranking defect in BM-01 remains: SQL applies LIMIT before the final JavaScript comparator, and coveragePercent is part of the final comparator but not the SQL pre-limit ordering. The earlier contract also records that bounded candidate selection has no snapshot/continuation guarantee.

This reconciliation supersedes any reading of this document that suggests the explainability UI/evaluator were absent. V2 contract is an additive next design, not a claim that v1 was never implemented.


## 11. V2 partial implementation checkpoint

See `KEY_OS_BUYER_MATCHING_V2_CONTRACT_2026-12-11.md` for the detailed contract and current status. V2 evaluator, evaluator tests, migration 062, repository integration and Local Admin rendering are now source-present. SQL pre-LIMIT truncation has been removed; all eligible rows are currently evaluated/sorted in memory before applying the UI/API limit.

This removes the ranking correctness defect for the returned window, but introduces an unbounded inventory read. It is an interim correctness-first implementation, not a production-scale query strategy. Database-side comparator equivalence and indexes remain P1.

Migration 062 has not been applied or wired into the PostgreSQL acceptance harness. Tests have not been executed. No runtime acceptance was run.

### 11.1 PostgreSQL migration assertion wiring update

The dedicated migration assertion is now wired into the isolated PostgreSQL acceptance harness. It remains NOT_RUN. The earlier note that it was not wired is superseded; it is now wired but not executed.

### 11.2 SQL ranking follow-up

The earlier interim implementation that fetched all eligible inventory and sorted in Node.js has been superseded. Source now calculates applicability, evaluation counts, required pass/mismatch/unknown counts, preference score, coverage and confidence in PostgreSQL, orders by the v2 comparator, and applies the result limit in SQL. Detailed explanations are still generated by the pure evaluator for the selected page.

The pure comparator's required-pass direction was corrected and its existing regression test now expresses the intended order. This remains source-only: no tests, PostgreSQL, query-plan, performance, HTTP or browser verification has been run.

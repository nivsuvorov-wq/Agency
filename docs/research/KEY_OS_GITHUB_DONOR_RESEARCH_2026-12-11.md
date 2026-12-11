# KEY OS — external GitHub donor research (2026-12-11)

## Purpose and scope

Compare public real-estate CRM projects with KEY OS and identify capabilities or implementation patterns that can save engineering time. This is a source-level static review, not a production-readiness certification. No third-party code was copied and no KEY OS runtime code was changed as part of this research.

Product constraints retained:
- KEY OS is the only product; Twenty and Topnlab remain donor/reference systems, not runtime dependencies.
- Developer owns apartment inventory status and reservation confirmation. KEY OS does not reserve, hold, block, or book apartment inventory.
- A showing always has at least one concrete apartment/lot. Multiple lots across multiple ЖК are supported and encouraged.
- No tests, CI, PostgreSQL or browser acceptance were run for this research.

## Executive verdict

**Do not replace or rewrite KEY OS Matching Engine from any reviewed repository.** The current KEY OS Buyer Matching v2 is materially more careful than the most directly comparable public implementation (Keystone): it separates required/preferred/informational criteria, distinguishes match/mismatch/unknown/unsupported, measures evidence coverage, produces explanations, and ranks candidates in SQL before applying the page limit.

No reviewed repository is a ready-made drop-in replacement for KEY OS. The strongest external value is a set of bounded workflow and architecture patterns, not a complete product.

## Repository comparison

| Repository | Domain / useful areas | Technical and maturity observations | License / reuse decision |
|---|---|---|---|
| [CRM-Proptech/crm (Keystone)](https://github.com/CRM-Proptech/crm) | Closest small property-native CRM: buyer requirements, inventory, matching, shortlist, pipeline, visits, tasks, lead routing | Next.js/Prisma/SQLite. Repo metadata: created 2026-09-12, last pushed 2026-09-16, 0 stars, 1 fork, no issues. README describes phases 1–2 as complete, but repository tree has no matching-specific test; only sales-policy tests. Matching loads all eligible units and sequentially upserts each result. | GitHub metadata reports no license; no LICENSE file found. **Do not copy code.** Treat as a low-maturity idea/reference source. |
| [stemAGH/openestate](https://github.com/stemAGH/openestate) | Developer-side real-estate CRM: inventory hierarchy, configurable lead stages, pre-sales, follow-ups, role/tenant scoping, audit, PostgreSQL RLS, real-browser acceptance | NestJS + React + PostgreSQL + Redis. README says v0.8.5 and describes a first-pilot workflow, while explicitly listing known gaps and several past security fixes. Repo metadata at review: 5 stars, 11 open issues, pushed 2026-11-28. | AGPL-3.0. **Architecture and test-design reference only; no source port without explicit legal review.** Booking/inventory ownership conflicts with KEY OS product boundary. |
| [InsulaCRM/InsulaCRM](https://github.com/InsulaCRM/InsulaCRM) | Wholesaler/agency CRM: buyer database, simple buyer-to-deal scoring, buyer reliability, lead routing, outreach state, audit, webhooks | Laravel 12 + MySQL/Redis. MIT project; README roadmap says v1.1.0 released 2026-08-29 and main contains unreleased work. Its buyer match service scores a buyer against a deal/property, not an apartment request against unit inventory. | MIT. Code reuse is legally more permissive subject to retaining notices, but **matching algorithm is not a fit**. Useful only for narrow ideas after checking KEY OS parity. |
| [nurpeisovnurbolofficial/realty-crm](https://github.com/nurpeisovnurbolofficial/realty-crm) | Agency CRM: client/deal pipeline, property catalog, tasks, viewing rules, team scope, QA portfolio | Django + PostgreSQL + React. README claims 73 backend PostgreSQL tests and 25 frontend tests, plus a public demo and QA artifacts. Repo metadata: 0 stars, last pushed 2026-10-29. Its viewing/contract workflow reserves and sells property, which is not KEY OS policy. | No repository license identified in metadata. **Do not copy code.** QA scenarios may be used as a checklist/reference only. |
| [mallyav/CRM](https://github.com/mallyav/CRM) | Developer sales lifecycle: campaign → lead → account → opportunity → site visit → quotation → booking; routing and audit | Node/TypeScript + PostgreSQL + Redis + Prisma. README describes a real-Postgres embedded integration-test setup and a cross-module lifecycle test. Repo metadata: 1 star, last pushed 2026-06-23. It is a developer booking system, not an agency buyer CRM. | No repository license identified in metadata. **Do not copy code.** Use only as a workflow/QA reference. |
| [NasehFaraj/real-estate](https://github.com/NasehFaraj/real-estate) | Small API for offers, buyer requests and matching | Node/Express/MongoDB; tests and matching utility exist, but repository is small and not a close fit to KEY OS's PostgreSQL relational inventory model. | ISC license reported by GitHub metadata. Low value versus current KEY OS v2; no port proposed. |

## Deep dive: Keystone vs KEY OS Buyer Matching v2

### Keystone source behavior

Reviewed `lib/matching.ts`, `prisma/schema.prisma`, `actions/matches.ts`, `actions/requirements.ts`, `actions/visits.ts`, `actions/leads.ts`, `actions/pipeline.ts`, `actions/tasks.ts`, `actions/deals.ts`, `lib/sales-policy.ts`, validators and match UI.

Keystone uses a fixed 0–110 weighted score:
- city +25; different city returns score 0 immediately;
- locality +15 when a substring matches;
- unit type +25;
- budget +25 in range or +12 within a 10% cushion;
- AVAILABLE +10;
- possession +10.

The algorithm returns simple reason strings. `runMatching()` fetches every AVAILABLE or HELD unit with nested project data, loops over all units, and performs one `upsert` per qualifying unit. There is no SQL candidate ranking/pagination, no per-criterion unknown/unsupported state, no required/preferred policy, and no data-coverage metric. Existing rows are upserted but the reviewed function does not reconcile stale matches that are no longer candidates. The UI query reads stored matches by score, so stale rows are a lifecycle risk unless another path cleans them up.

Other source-level risks/mismatches:
- `actions/matches.ts` calls `requireUser()` but the reviewed action does not check whether the user owns the customer/opportunity before changing match status.
- A visit has one project and an optional single unit. KEY OS owner policy requires one or more concrete lots and supports multiple lots across ЖК.
- Keystone treats HELD as a matchable unit and includes a booking/hold workflow. KEY OS must not adopt inventory holds or reservation side effects.
- SQLite deployment notes explicitly require a single instance and a persistent writable volume; the README recommends migration to a shared transactional database before horizontal scaling.
- Repository metadata reports `license: null`; no LICENSE file was found.

### KEY OS source behavior

Reviewed current branch `feature/key-os-phase2-won-milestone-ui`, including:
- `apps/event-core/server/src/buyer-matching-repository.mjs`
- `apps/event-core/server/src/buyer-matching-v2-evaluator.mjs`
- `apps/event-core/server/src/buyer-matching-explainer.mjs`

Current KEY OS behavior already includes:
- canonical requirement normalization and bounded validation;
- criterion importance: required / preferred / informational;
- per-criterion outcomes: match / mismatch / unknown / unsupported;
- hard required-criterion evaluation and disposition: qualified / needs_review / near_match;
- preference score, evidence coverage, and data-confidence classification;
- human-readable explanations and data-quality warnings;
- candidate SQL computes metrics and canonical ordering before LIMIT;
- deterministic tie-breaking (disposition, required criteria, preference score, coverage, confidence, price, updated timestamp, ID);
- existing shortlist items are excluded from fresh suggestions, preserving agent/buyer decisions;
- suggestions are computed from current canonical requirement and current catalogue state on request, not from a stale persisted match snapshot.

### Existing KEY OS acceptance gap (already documented)

The separate catalogue/Matching Engine contract audit dated 2026-12-11 independently found no focused catalogue repository tests, buyer-matching repository tests, Event Core HTTP route tests, or PostgreSQL acceptance path for migration 024. This donor review does not duplicate that audit or claim runtime acceptance. Reference: `docs/architecture/KEY_OS_CATALOGUE_AND_BUYER_MATCHING_CONTRACT_AUDIT_2026-12-11.md`.

### Actual KEY OS follow-up candidate

The evaluator sets evidence `observedAt: null` and labels confidence basis as `coverage_only_no_inventory_freshness_metadata`. Follow-up inspection of `real-estate-catalog-repository.mjs` and migration `023_real_estate_catalog.sql` confirms that the current catalogue contract exposes only local `created_at` / `updated_at` timestamps. The property record has no developer/provider source timestamp, last-confirmed timestamp, source identity, or import watermark. The existing catalogue donor audit also explicitly defers parser/import integrations.

**Finding confirmed: source freshness cannot currently be calculated from canonical catalogue data.** Generic local `updated_at` must not be presented as the developer's last-confirmed inventory time. This is not a UI-only missing label; the source-ingestion contract and provenance fields do not yet exist.

Recommended future slice (requires an explicit product/source decision): define a provider-neutral inventory observation contract with source identity, source-observed timestamp, ingestion timestamp, and per-property last-confirmed timestamp; then display freshness independently from match fit and availability. If there is no authoritative source observation, show freshness as unknown. Do not invent a timestamp or silently introduce an import integration.

Do not import Keystone's numeric weights, 40-point threshold, availability bonus, HELD matching, full-table loop, or persisted-match lifecycle.

## Other reusable patterns (ideas, not wholesale code ports)

### OpenEstate
- A dedicated lead-stage transition service centralizes stage validation and writes history from the initial assignment onward. It explicitly validates that a caller-supplied stage belongs to the current tenant, because an ordinary foreign key does not prove tenant ownership.
- Follow-up service checks parent inquiry visibility before listing or mutating child follow-ups; this prevents an ID-based child endpoint from bypassing the parent's record scope.
- Active inquiries require a next follow-up time, preventing an active lead from silently becoming idle. This is a product-policy pattern, not a rule to impose on KEY OS without approval.
- Its race-test design uses a controllable PostgreSQL lock barrier to force interleavings and assert exactly-one-winner behavior. This is a useful acceptance-test pattern for future KEY OS concurrency work, but no such test was run here.
- The repository README documents prior authorization, portal and audit coverage regressions. Treat its own changelog and known-gaps list as part of any future review, not as evidence of defect-free production readiness.

### InsulaCRM
- `DealBuyerMatch` separates match score from outreach fields (notified, responded, outreach status, notes, last contacted). This is conceptually useful for a buyer-disposition workflow, but KEY OS already has shortlist status, interaction outcomes, tasks and feedback history. Do not duplicate those aggregates without a demonstrated gap.
- Buyer reliability scoring uses transaction history, proof-of-funds verification, close speed and recency. This is a wholesale cash-buyer concept; it should not be confused with matching a homebuyer's requirements to apartment lots.
- The match service loads all tenant buyers, computes fixed scores in memory and upserts matches. It is not a scalable or evidence-rich replacement for KEY OS v2.

### Realty CRM and mallyav/CRM
- Useful as checklists for cross-module lifecycle acceptance: lead → qualification/conversion → property → viewing → negotiation → close, with permissions, history, tasks and reporting verified through the HTTP surface.
- Both repos' examples include reservation/booking or property-state changes. These are explicitly excluded from KEY OS's product scope.
- Their README test claims are project claims; they were not independently executed or validated in this review.

## Decisions

1. **Keep KEY OS Matching v2. No rewrite and no Keystone code port.**
2. Do not add a generic matching score just because another CRM has one. Preserve explicit criterion outcomes and explainability.
3. The inventory contract audit is now complete: no authoritative source timestamp/provenance exists. Treat freshness as unknown until a provider-neutral observation/import contract is explicitly designed and approved.
4. Keep shortlist, buyer feedback and interaction aggregates as existing KEY OS concepts; compare donor ideas against them before adding anything.
5. For future workflow audits, use OpenEstate/Realty CRM test cases as reference checklists, but derive actual rules from KEY OS owner decisions and existing source.
6. Treat licenses as a hard gate: no code copying from projects with missing license metadata or AGPL projects without explicit legal approval.
7. No product source changes were made in this research step. No tests/CI/PostgreSQL/browser acceptance were run.

## Source snapshot

Research date: 2026-12-11.
KEY OS branch: `feature/key-os-phase2-won-milestone-ui`.
Keystone default branch tree snapshot: `feee1b090fd6be65d62149f8a035fbb78dc60c16`.
OpenEstate default branch: `master`; license AGPL-3.0.
InsulaCRM license: MIT; roadmap identifies v1.1.0 (2026-08-29) as latest release at time of reviewed README.

# KEY OS — Project State

**Purpose:** compact operational context for each new work session. Read this first; follow links only as needed.
**Last reconciled:** 2026-12-27 (D-11 and Buyer Matching GET authorization approved; PR #241 exact current/tested head `04e70b52027d3e782c6b63aa3f6da7913d3166a4`; focused PostgreSQL 16 + Chromium Buyer Matching journey PASS; broad legacy suites remain red). **Repository:** `nivsuvorov-wq/Agency`.
**Product:** internal real-estate agency operating system; initial target is one agency / 10 agents. **Status: INTERNAL_PRODUCT / NOT_PRODUCTION_READY.**

## Product and architecture invariants
- End-to-end agency workflow: inquiry → qualification → buyer requirements/matching → shortlist → showing/feedback → developer-confirmed booking → deal/contract → management/finance.
- KEY OS records agency work and evidence; it does not own developer inventory or independently reserve apartments.
- Treat the Implementation Catalog, current source, and active Release Control evidence as authoritative for runtime ownership; verify wiring and contracts before making architecture claims. This summary does not duplicate detailed ownership assertions.
- Server-side authorization and data-integrity rules are mandatory. Never use real client data or production migrations/deployment without separate authorization.
- Employee credentials: admin issues temporary password; employee sets a private permanent password at first login.

## Authority map — one source per concern
| Concern | Canonical source |
|---|---|
| Work order, current task, gates, blockers, release status | [Release Control](releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md) |
| Current source paths and wiring | [Implementation Catalog](architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) |
| Machine-readable source inventory | [Source Manifest](architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json) |
| Owner-approved architecture decisions and unresolved decisions | [Architecture Decision Register](decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md), plus the canonical domain decisions listed in [Documentation Index](INDEX.md) |
| Product principles and release boundaries | [Product Guardrails](product/KEY_OS_PRODUCT_GUARDRAILS.md) and [Project Context Passport](PROJECT_CONTEXT_PASSPORT.md) |
| Owner delegation and approval boundaries | [Working Agreement](WORKING_AGREEMENT.md) |
| Engineering workflow | [Engineering Guide](development/KEY_OS_ENGINEERING_GUIDE.md) |
| Business/owner background | [Project Context Passport](PROJECT_CONTEXT_PASSPORT.md) |
| Navigation and document classification | [Documentation Index](INDEX.md) and the per-file register in [Repository Cleanup Inventory](audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md) |

## Architecture authority and design documents

Architecture is governed in three separate layers; do not merge them into one oversized specification:

1. **Approved decisions / product boundaries:** the Architecture Decision Register and its linked canonical domain decisions. D-01 explicitly assigns canonical CRM API, domain writes and persistence to Event Core; Local Admin is the client/UI+BFF. D-02 fixes the single-agency / single-legal-entity boundary. These are approved design decisions, not proof that every capability is wired or accepted.
2. **Current implementation reality:** the [Implementation Catalog](architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) is the human-readable source/wiring map; the [Source Manifest](architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json) mirrors it. Use exact current source and acceptance evidence before claiming runtime behavior.
3. **Specialist designs and audits:** domain contracts, proposals and audits are supporting references. Their authority is determined per document and decision status; a draft, audit or PR description does not override an approved decision or the current catalog. The [Documentation Index](INDEX.md) is the curated entry point; the [Repository Cleanup Inventory](audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md) carries the per-file disposition.

Canonical domain decisions currently include the single-agency boundary, CRM deal/transaction model, first-release real-estate request/property scope and finance-domain direction. Read only the domain relevant to the active task.

## Mandatory development rules
- Read this file, then the current Release Control operational summary/task and only relevant specialist evidence. Do not read the entire historical Release Control or every architecture document by default.
- Release Control is the only backlog and permits one active item. Up to five independent sub-workstreams may execute under one integrator when boundaries are isolated; no speculative features or duplicate plans.
- Contract-first; implement real vertical slices. Tests must reflect production contracts, never invented mock-only behavior.
- One integrator; up to five genuinely independent workstreams; isolated branches/worktrees, explicit contracts and file ownership. Parallel tool calls alone are not multi-agent development; disclose when an agent runtime is unavailable.
- Up to ten isolated test lanes; run relevant tests in parallel only when state/resources are isolated.
- Execute relevant L0–L2 local checks for active work; L3 full regression/security gates at control points. Up to ten test lanes only with proven isolation. GitHub Actions remain subject to quota and no-manual-dispatch/check-run restrictions. Never weaken or misreport checks.
- Review complete diff; diagnose root causes; after two failed diagnostic attempts stop speculative edits.
- Record exact SHA, observed test results, NOT_RUN items, blockers, and one next action in Release Control.
- Merge any PR that meets the standing readiness criteria in Release Control; no per-PR approval. No deployment, production migration, branch deletion or real-data use by inference.

## Current repository/release pointers

- **Active item:** MVP-04 — Core buyer workflow. Current main at candidate creation is `932f7ec6904b72190ccaf3aa123b8f8f7de5ec35`; verify the existing Buyer Matching vertical slice, do not reimplement PR #178.
- **Completed:** MVP-03 employee provisioning and first-login. PR #235 merged at `fe4287751e82ba40a59a7daff91689a179d951a9`; focused L0–L2 evidence and migration 027 disposable-PostgreSQL boundary are recorded in Release Control.
- **PR #241:** OPEN / DRAFT candidate aligning Buyer Matching with approved D-11 external-observation contract; includes repository, UI, PostgreSQL fixture, SQL/JS parity, route authorization and guarded Chromium harness changes. Exact current and tested PR head `04e70b52027d3e782c6b63aa3f6da7913d3166a4`; base `932f7ec6904b72190ccaf3aa123b8f8f7de5ec35`. On this exact head: Local Admin auth proxy/UI PASS; lead-record URL/BFF/UI and Event Core scoped-read contracts PASS; focused Event Core + disposable PostgreSQL 16 + Chromium acceptance PASS, explicitly proving Buyer Matching requirements → explainable external-availability suggestion → persisted shortlist. Event Core PostgreSQL 16 acceptance PASS on Node 22/24/26; opaque session resolver PostgreSQL tests and native Argon2id PASS on all three. Two auth-to-CRM defects were fixed: missing `keyos:authenticated` dispatch and hidden `.app-shell`; tests assert event wiring and shell visibility. Broad Source Tree unit/regression/build and Local Admin PostgreSQL suites remain FAIL on inherited finance/deal/marketing/loader, record-page, calendar/showing/attachment, feedback and legacy contracts. The Buyer Matching focused slice and its route/repository/SQL assertions pass; preserve broad failures and do not weaken tests. Release Control has exact run/job evidence and the normal merge-gate boundary. Documentation checkpoint commits after this tested source SHA require fresh automatic verification.
- **PR #239:** CLOSED / UNMERGED; superseded by PR #241 after its schema assertions were transferred into the consolidated candidate.
- **D-11:** CLOSED / OWNER APPROVED 2026-12-27. Use `key_properties.external_availability` only as an external observation; match only last-known `available` with `availability_checked_at`; display source and timestamp. No internal lifecycle field, freshness TTL, reservation or guarantee.
- **Buyer Matching read authorization:** OWNER APPROVED / SOURCE IMPLEMENTED in PR #241. Agents use `lead.read.assigned`; managers use `lead.read.agency`. No new `buyer_matching.read` grant. The route fails closed before repository access when the action is missing, denied or throws; repository lead scope remains independent. Focused positive/negative route contracts PASS on the exact current head.
- **Shortlist lifecycle:** accepted status vocabulary and held-showing guard exist; full predecessor-state transition graph and append-only feedback history are not approved/implemented. Do not invent them.
- **MVP-04 scope:** purchase-only buyer requirements → explainable matching → shortlist for agent and manager. Verify migrations 024–025 on disposable PostgreSQL 16, SQL/JS parity, ranking-before-LIMIT, role/resource scope, shortlist guards and Local Admin browser acceptance. Calendar/showing migrations and deal workflow remain out of scope.
- **Migration boundary:** migrations may be exercised only in isolated disposable test databases for the active slice. No production/shared database migration, deployment or real client data.
- **Next:** PR #241 exact tested head `04e70b52027d3e782c6b63aa3f6da7913d3166a4` passes focused L0–L2 and Chromium persisted-shortlist acceptance; Source Tree Event Core PostgreSQL and native Argon2id pass on Node 22/24/26. Broad inherited suites remain red outside the active Buyer Matching slice. RC/Project State documentation has since been synchronized; verify automatic checks for the latest docs head, then use only the normal GitHub merge gate. Combined status has no contexts and branch-protection details are unavailable; do not infer missing required checks or bypass any. Keep shortlist predecessor-state policy deferred.
- **QA support:** PR #223 remains a separate QA/CI support candidate. Do not weaken inherited tests to make unrelated legacy workflows green.
- **Roadmap:** Release Control's MVP fast track supersedes former Gate 0–5 sequencing. RC-0.4/0.5 remain non-blocking unless a concrete active slice requires a decision or migration review.
- **Authority:** Release Control remains the sole backlog and status source. This file is a compact pointer, not a second plan.

## Do not load by default
Historical audits, branch inventories, CI logs, donor research, skill manuals, detailed API/security matrices, full source manifest, and historical decision rationale. Retrieve only the exact item needed for the active task.

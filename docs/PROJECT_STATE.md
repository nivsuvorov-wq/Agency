# KEY OS — Project State

**Purpose:** compact operational context for each new work session. Read this first; follow links only as needed.
**Last reconciled:** 2026-12-27 (PR #241 merged at `f3e8090da03be7ec255e8303bdf4d5880facde9d`; MVP-04 focused PostgreSQL 16 + SQL/JS + Chromium buyer journey accepted; MVP-05 CRM vertical slice is active; broad legacy suites remain red). **Repository:** `nivsuvorov-wq/Agency`.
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

- **Active item:** MVP-05 — Core CRM integration and manager operations. Current main: `f3e8090da03be7ec255e8303bdf4d5880facde9d`.
- **Completed:** MVP-03 employee provisioning and first-login. PR #235 merged at `fe4287751e82ba40a59a7daff91689a179d951a9`; focused L0–L2 evidence and migration 027 disposable-PostgreSQL boundary are recorded in Release Control.
- **PR #241:** MERGED at `f3e8090da03be7ec255e8303bdf4d5880facde9d` from exact tested head `d191d0139b4af4a1e8968516d74bf76f8ea1b6bb`. The approved D-11 external-observation contract is implemented; suggestion, manual shortlist add and update guards require last-known `available` plus a non-null check timestamp and expose source/time. Exact-head workflows passed Local Admin auth proxy/UI, lead-record URL/BFF/UI and Event Core scoped-read contracts, lead operational status slice, and focused Event Core + disposable PostgreSQL 16 + Chromium acceptance proving requirements → explainable external-availability suggestion → persisted shortlist. Event Core PostgreSQL 16, opaque-session PostgreSQL tests and native Argon2id passed on Node 22/24/26. Broad Source Tree unit/regression/build and Local Admin PostgreSQL suites remain failed on inherited legacy contracts; preserve failures. This is focused L0–L2 acceptance, not full L3 or production readiness.
- **PR #239:** CLOSED / UNMERGED; superseded by PR #241 after its schema assertions were transferred into the consolidated candidate.
- **D-11:** CLOSED / OWNER APPROVED 2026-12-27. Use `key_properties.external_availability` only as an external observation; match only last-known `available` with `availability_checked_at`; display source and timestamp. No internal lifecycle field, freshness TTL, reservation or guarantee.
- **Buyer Matching read authorization:** OWNER APPROVED / SOURCE IMPLEMENTED in PR #241. Agents use `lead.read.assigned`; managers use `lead.read.agency`. No new `buyer_matching.read` grant. The route fails closed before repository access when the action is missing, denied or throws; repository lead scope remains independent. Focused positive/negative route contracts PASS on the exact current head.
- **Shortlist lifecycle:** accepted status vocabulary and held-showing guard exist; full predecessor-state transition graph and append-only feedback history are not approved/implemented. Do not invent them.
- **MVP-04 outcome:** DONE_SOURCE / FOCUSED L0–L2 PASS for purchase-only buyer requirements → explainable matching → persisted shortlist. D-11 and Buyer Matching GET authorization are approved and implemented. `presented` remains fail-closed without calendar-property evidence and a completed held showing. The richer shortlist predecessor-state graph and append-only feedback history remain deferred; calendar/showing positive path, deal workflow and production migrations remain out of scope.
- **Migration boundary:** migrations may be exercised only in isolated disposable test databases for the active slice. No production/shared database migration, deployment or real client data.
- **MVP-05 first vertical slice:** manager assigns/reassigns a purchase lead → assigned agent reads and updates it within role/resource scope → agent records an interaction and creates a follow-up task → manager verifies outcome and audit evidence. Prove named-action authorization, record scope, idempotency, transactional integrity and browser behavior. CRM runtime composes lead/task/contact/assignment repositories, but `GET /api/crm/contacts` currently returns 404; do not claim a contacts workspace. D-09 history semantics remain OPEN; do not invent event/retention policy. The next action is to inspect only the exact current-main assignment/task/interaction routes, BFF allowlists and focused tests, then implement the smallest missing end-to-end slice.
- **QA support:** PR #223 remains a separate QA/CI support candidate. Do not weaken inherited tests to make unrelated legacy workflows green.
- **Roadmap:** Release Control's MVP fast track supersedes former Gate 0–5 sequencing. RC-0.4/0.5 remain non-blocking unless a concrete active slice requires a decision or migration review.
- **Authority:** Release Control remains the sole backlog and status source. This file is a compact pointer, not a second plan.

## Do not load by default
Historical audits, branch inventories, CI logs, donor research, skill manuals, detailed API/security matrices, full source manifest, and historical decision rationale. Retrieve only the exact item needed for the active task.

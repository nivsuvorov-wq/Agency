# KEY OS — Project State

**Purpose:** compact operational context for each new work session. Read this first; follow links only as needed.
**Last reconciled:** 2026-12-27 (PR #259 manager activity read merged to `main` at `36d6b9c3016d32cc7ac46653758e68f341be920b`; PR #261 assignment-preview action alignment merged to `main` at `aed6b5329b0946f8233a7cbb965eb1ecfc0a6849`; PR #252 contact identity convergence remains merged at `7b9fbbbf31a71d86e5ca27f51e419d341eac7c0c`; D-09A approved, broader D-09 remains partially open; MVP-05 remains sole ACTIVE workstream). **Repository:** `nivsuvorov-wq/Agency`.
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

- **Active item:** MVP-05 — Core CRM integration and manager operations. Follow the single active Release Control action; do not reactivate MVP-04 or reimplement Buyer Matching.
- **MVP-05 current blocker:** Issue #33 is complete and PR #252 is merged at `7b9fbbbf31a71d86e5ca27f51e419d341eac7c0c`; exact tested application/test head `3c4ac921a63b717bb62b0ca9497ab73434039222`. Focused Event Core unit/contracts, PostgreSQL 16 Node 22/24/26, Local Admin BFF/UI, lead-record workspace, first CRM cycle and Chromium manager collision-review/merge/unmerge/PII-free audit acceptance pass. Broad Source Tree and Local Admin PostgreSQL suites remain red on inherited unrelated contracts; contact-identity-specific tests pass. Manager activity read is now owner-approved under D-09A; D-09 remains partially open for external events and broader activity/audit retention. PR #245 is CLOSED / UNMERGED as superseded by #259; its 40-ahead / 146-behind branch remains read-only donor provenance (do not merge/rebase/transplant). PR #259 is MERGED into `main` at `36d6b9c3016d32cc7ac46653758e68f341be920b` (PR head `5e2739f4354db5dba4012a452ba6faa80a0dbc6e`; tested source/test snapshot `4d877703a48868737691651f7d84905ef09ed297`). Eleven source/test files implement the owner-approved manager-only `lead.activity.read.agency` action, six-event allowlisted audit projection, independent repository lead scope, field minimization and manager UI. Focused Event Core tests 75/75 and Local Admin tests 20/20 passed; focused route/UI, PostgreSQL 16 projection and Chromium manager activity privacy acceptance passed. Event Core PostgreSQL 16 passed on Node 22/24/26. Broad Source Tree CI remains red on inherited legacy/deferred contracts; no full regression or production readiness is claimed. PR #245 is closed unmerged as superseded; its branch remains donor provenance. PR #219 remains a stale 996-commit donor with a migration-026 numbering conflict.
- **Completed:** MVP-03 employee provisioning and first-login (PR #235, `fe4287751e82ba40a59a7daff91689a179d951a9`) and MVP-04 core buyer workflow (PR #241, `f3e8090da03be7ec255e8303bdf4d5880facde9d`).
- **MVP-04 focused evidence:** Agent purchase requirements → explainable external-availability match → persisted shortlist on disposable PostgreSQL 16 + Chromium. SQL/JS parity, role/resource scope and held-showing fail-closed guard passed. Exact tested application/test head: `04e70b52027d3e782c6b63aa3f6da7913d3166a4`. Event Core PostgreSQL acceptance and native Argon2id runtime passed on Node 22/24/26.
- **MVP-04 boundaries:** external availability is an observation, not a reservation. Agent/manager GET actions are `lead.read.assigned` / `lead.read.agency`, with repository scope independently enforced. Showing/feedback lifecycle, complete shortlist predecessor-state graph and append-only feedback history remain unapproved/unaccepted. Broad legacy Source Tree and Local Admin PostgreSQL suites remain failed and visible; focused slice PASS does not mean full regression or production readiness.
- **PR #239:** CLOSED / UNMERGED; superseded by PR #241.
- **Migration boundary:** migrations may be exercised only in isolated disposable test databases for the active slice. No production/shared database migration, deployment or real client data.
- **MVP-05 completed vertical:** contact identity convergence (Issue #33), implemented by PR #252. Versioned contact points, shared transactional provider/manual intake, manager-only review, non-destructive alias merge, compensating unmerge and canonical readers are integrated on main. Generic contact list/detail workspace remains out of scope; legacy unique indexes remain in place.
- **MVP-05 latest vertical:** PR #261 is merged at `aed6b5329b0946f8233a7cbb965eb1ecfc0a6849` from head `4915b2951f675437b485fb5555c8ec3b97b14774`. Initial assignment preview now authorizes `lead.assign` when the lead is unassigned and `lead.reassign` otherwise; permission denial precedes task reads. Focused Event Core/PostgreSQL 16/Local Admin acceptance and related Chromium journeys passed. Broad Source Tree remains red on inherited legacy/deferred tests; PR #261 changed no files named in the broad failure list. The exact diagnosis and counts are in the canonical Release Control. Continue MVP-05 from the next smallest missing end-to-end manager/agent workflow. Keep PR #245 donor-only. No production/shared DB, real-client data, deployment or legacy-index retirement.
- **MVP-05 manager workload:** PR #263 merged by squash into `main` at `de7f59bd51fea9d0fbf2449d33985b44a14611b6` from validated code head `c123b7e4019165b7abe771d54bc98591f213c12c`. Manager-only workload aggregate is wired through Event Core HTTP, Local Admin BFF and UI. Focused Event Core/PostgreSQL 16/Local Admin + Chromium acceptance, scoped route/UI contracts and Local Admin auth proxy/UI tests pass; Event Core PostgreSQL 16 acceptance passes on Node 22/24/26. Broad Source Tree remains red on inherited legacy Local Admin source-contract/Finance and deferred Event Core suites; no workload failure identified. Post-merge verification confirms `main` is exactly the merge commit. See Release Control for evidence and next active action. PR #219 remains donor-only.
- **MVP-05 manager initial assignment:** PR #265 merged by squash into `main` at `724eaa5a5f89f52379cf7426692f4d13e2f9180a` from validated code head `c290ccd846d0fa4ab7e1fb0b80f8bd8347801967`. Chromium/PostgreSQL 16 acceptance, lead-record UI contracts and Local Admin auth proxy/UI tests pass. Browser evidence confirms preview, null expected assignee, assignment-version increment, persisted responsible agent and one `lead.assigned` audit event. Test-only; no application code changes. Post-merge verification confirms `main` equals the merge commit. See Release Control for evidence and next active action.
- **QA support:** PR #223 remains a separate QA/CI support candidate. Do not weaken inherited tests to make unrelated legacy workflows green.
- **Roadmap:** Release Control's MVP fast track supersedes former Gate 0–5 sequencing. RC-0.4/0.5 remain non-blocking unless a concrete active slice requires a decision or migration review.
- **Authority:** Release Control remains the sole backlog and status source. This file is a compact pointer, not a second plan.

## Do not load by default
Historical audits, branch inventories, CI logs, donor research, skill manuals, detailed API/security matrices, full source manifest, and historical decision rationale. Retrieve only the exact item needed for the active task.

- **MVP-05 agent task completion:** PR #267 (`test/mvp05-agent-task-completion-2026-12-27`) validates manager assignment → agent task list → agent completion → audited status/version update → refreshed manager workload aggregate. Validated code head `4114d452a370fa74ba522d081a4c36fa2a1b7035`: focused Chromium/PostgreSQL 16 acceptance, lead-record UI contracts (37/37) and Local Admin auth proxy/UI tests pass. Test-only; no application code changes. Broad Source Tree remains red on inherited legacy Local Admin and deferred Event Core failures. See Release Control for exact evidence.
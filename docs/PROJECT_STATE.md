# KEY OS — Project State

**Purpose:** compact operational context for each new work session. Read this first; follow links only as needed.
**Last reconciled:** 2026-12-26. **Repository:** `nivsuvorov-wq/Agency`.
**Product:** internal real-estate agency operating system; initial target is one agency / 10 agents. **Status: INTERNAL_PRODUCT / NOT_PRODUCTION_READY.**

## Product and architecture invariants
- End-to-end agency workflow: inquiry → qualification → buyer requirements/matching → shortlist → showing/feedback → developer-confirmed booking → deal/contract → management/finance.
- KEY OS records agency work and evidence; it does not own developer inventory or independently reserve apartments.
- Event Core is the sole CRM API, domain/business-logic, authorization, repository, and PostgreSQL write owner.
- Local Admin is UI/BFF, not an independent business-logic or persistence authority.
- Server-side authorization and data-integrity rules are mandatory. Never use real client data or production migrations/deployment without separate authorization.
- Employee credentials: admin issues temporary password; employee sets a private permanent password at first login.

## Authority map — one source per concern
| Concern | Canonical source |
|---|---|
| Work order, current task, gates, blockers, release status | [Release Control](releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md) |
| Current source paths and wiring | [Implementation Catalog](architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) |
| Machine-readable source inventory | [Source Manifest](architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json) |
| Owner decisions and open decisions | [Architecture Decision Register](decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md) |
| Product principles and boundaries | [Product Guardrails](product/KEY_OS_PRODUCT_GUARDRAILS.md) |
| Owner delegation and approval boundaries | [Working Agreement](WORKING_AGREEMENT.md) |
| Engineering workflow | [Engineering Guide](development/KEY_OS_ENGINEERING_GUIDE.md) |
| Business/owner background | [Project Context Passport](PROJECT_CONTEXT_PASSPORT.md) |
| Navigation | [Documentation Index](INDEX.md) |

## Mandatory development rules
- Read this file, then the current Release Control operational summary/task and only relevant specialist evidence. Do not read the entire historical Release Control or every architecture document by default.
- Release Control is the only backlog. One authorized workstream at a time; no speculative features or duplicate plans.
- Contract-first; implement real vertical slices. Tests must reflect production contracts, never invented mock-only behavior.
- One integrator; up to five independent workstreams; isolated branches/worktrees and file ownership.
- Up to ten isolated test lanes; run relevant tests in parallel only when state/resources are isolated.
- L0–L2 local/focused checks as available; L3 full CI/regression/security gates at control points. Never weaken or misreport checks.
- Review complete diff; diagnose root causes; after two failed diagnostic attempts stop speculative edits.
- Record exact SHA, observed test results, NOT_RUN items, blockers, and one next action in Release Control.
- Keep main unchanged and PRs unmerged unless separately authorized. No deployment, production migration, or real-data use by inference.

## Current repository/release pointers
- PR #219 is OPEN / DRAFT / UNMERGED on `feat/agent-provisioning-clean-main`. Its head changes as documentation and implementation commits land; always refresh live PR metadata and exact head/base SHAs before work.
- Buyer Matching work added to browser acceptance without sufficiently verifying production UI/API contracts. Treat its readiness as UNPROVEN; inspect actual implementation and exact current diff before retaining or extending those changes.
- Main-first development is a product workstream, not authorization to bypass the current process gate. G419 documentation reconciliation is the active owner-requested task; resume product work only when Release Control explicitly names the next product item and its gate.
- Current documentation simplification is a process-maintenance task requested by the owner; it does not authorize product-code changes, merge, or deployment.

## Do not load by default
Historical audits, branch inventories, CI logs, donor research, skill manuals, detailed API/security matrices, full source manifest, and historical decision rationale. Retrieve only the exact item needed for the active task.

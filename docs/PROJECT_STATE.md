# KEY OS — Project State

**Purpose:** compact product context and authority map. This is navigation, not a task list or status tracker.
**Repository:** `nivsuvorov-wq/Agency`.
**Product:** internal real-estate agency operating system; first target is one agency / 10 agents.
**Status:** `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Refresh the live `main` ref; do not trust a SHA copied into this file.

## Product invariants

- Core journey: inquiry → qualification → buyer requirements → property matching → shortlist → showing/feedback → developer-confirmed booking → deal/contract → agency operations.
- KEY OS records agency work and evidence. It does not own developer inventory, independently guarantee availability or reserve apartments.
- Event Core owns canonical CRM business rules, authorization and persistence. Local Admin is the authenticated UI/BFF; verify current wiring in source before asserting a route or capability is live.
- Server-side authorization, independent repository record scope, privacy minimization, transactional integrity and auditability are required.
- Employee credentials: admin issues a temporary password; employee sets a private permanent password at first login.
- Deferred domains stay deferred unless Release Control and required owner decisions explicitly activate them. Do not implement dormant modules merely to satisfy stale tests.

## Authority map

| Concern | Canonical source |
|---|---|
| Active task, order, blockers, gates, release status and delegated actions | [Release Control](releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md) |
| Current source paths and runtime wiring | Live source + exact-SHA checks recorded in Release Control |
| Historical source inventory snapshots | Implementation Catalog and Source Manifest; archival orientation only, never current capability/status truth |
| Approved and unresolved architecture decisions | [Architecture Decision Register](decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md) and explicitly canonical domain decisions |
| Product scope and non-goals | [Product Guardrails](product/KEY_OS_PRODUCT_GUARDRAILS.md) |
| Business/owner context | [Project Context Passport](PROJECT_CONTEXT_PASSPORT.md) |
| Owner delegation and approval boundaries | [Working Agreement](WORKING_AGREEMENT.md) |
| Engineering execution and verification | [Engineering Guide](development/KEY_OS_ENGINEERING_GUIDE.md) |
| Document navigation | [Documentation Index](INDEX.md) |

## Session loading policy

1. Start with the compact operational snapshot and the one active item in Release Control.
2. Refresh live GitHub state before making claims or writes.
3. Read only the exact source, contract, test and CI evidence needed for that item. Treat dated catalogs/manifests and archived plans as provenance, not live status.
4. Do not load all architecture documents, historical audits, skill research, donor plans, CI logs or archived checkpoints by default.
5. Never treat a proposal, draft, old roadmap, PR description or test-authored status as an approved decision or accepted runtime behavior.

The Release Control is intentionally the only active work queue. This file must remain short and must not duplicate its milestones, PR history, CI counts or next actions.

# KEY OS — Engineering Guide

**Status:** canonical engineering operating standard. **Authority:** subordinate to Release Control for task order, scope, blockers and release gates.  
**Binding rule:** the integrator must apply this guide on every KOS task. If an action conflicts with this guide or Release Control, stop and reconcile before acting.

## Objective

Deliver a reliable, usable KOS CRM for one agency and 10 agents. Optimize verified end-to-end business capabilities accepted per unit of elapsed time and cost. Commits, branches, PR count, lines of code, documents, research volume, token consumption and raw test count are not progress by themselves. Spend analysis and compute where uncertainty or failure cost is high; keep routine edits proportionate. Never trade away correctness, security, privacy, data integrity or release confidence.

## Mandatory execution loop

1. Read the live Release Control in `main`. Resume its single active authorized item and next action; do not create a competing backlog or restart completed audits.
2. Inspect only current source, contracts, tests, CI evidence and open PRs relevant to that item. Reuse exact-SHA evidence; do not repeat broad audits without a specific evidence gap.
3. Define/reconcile the contract before implementation: actors, roles, permissions, API, validation, state transitions, errors, persistence, audit/idempotency and acceptance scenarios.
4. Select the smallest complete vertical slice that advances the active item's exit criteria.
5. Assign explicit file/module ownership and dependencies. Parallelize only independent work; one integrator owns task selection, contracts, integration, final diff review and Release Control.
6. Implement and integrate continuously. Prefer existing branch/PR when scope and ownership match.
7. Run the risk-selected checks below, diagnose failures against exact-SHA baseline, fix root causes, and wait for relevant CI to finish before drawing conclusions.
8. Review the complete diff, authorization/privacy/data-integrity impact, migration/rollback implications and exact-head checks.
9. Merge only when permanent Release Control merge criteria are met; verify GitHub's resulting state and SHA.
10. Update only the affected canonical Release Control/evidence record. Continue with its next action without asking for progress confirmation unless a genuine owner decision or blocker is reached.

## Work decomposition and parallelism

- Default to **2–3 independent workstreams**. Use **4–5 maximum** only when independence is demonstrated by separate file ownership, stable contracts and low integration coupling. Never create parallel work just to fill a quota.
- A single integrator is accountable for task packets, shared contracts, integration order, acceptance evidence and Release Control.
- Research/read-only inspection and isolated tests may run concurrently. Parallel tool calls are not independent agents; never claim agent execution unless separate execution capacity actually exists.
- Define file ownership, interface contracts, test data, database/schema, ports, services and cleanup before concurrent execution. No concurrent writers to the same files or shared mutable state.
- Serialize when isolation or independence cannot be proven. Do not parallelize dependent implementation steps.

## Branch and PR discipline

- One independently reviewable functional vertical slice normally maps to one short-lived branch and one PR, containing its related source, contracts, tests and necessary documentation.
- Do not create branches/PRs per file, test, tiny fix or intermediate step. Extend the active candidate when the change belongs to the same slice and ownership boundary.
- Before creating a branch, inspect the active Release Control item and open PRs/branches for overlap; reuse a suitable candidate. Create a new branch only for a genuinely distinct, independently reviewable slice.
- Keep PRs small enough to review but do not split a coherent vertical slice merely to reduce diff size. Do not combine unrelated work merely to reduce PR count.
- Avoid docs-only PRs unless they correct a real governance, decision, contract or evidence defect.
- Do not delete branches or rewrite history where Release Control prohibits it.

## Risk-based verification — select tests by change impact

The objective is not fewer tests at any cost; it is the fewest **relevant** checks that preserve the required assurance, with broader suites at explicit control points.

- **L0 — every change:** syntax, formatting/lint/type/schema checks where configured, changed-file validation, secret/dependency checks where applicable, and the narrowest relevant unit/contract tests.
- **L1 — every functional PR:** affected component unit/integration tests, changed API/schema/UI contracts, authorization and privacy-negative cases, and directly adjacent regression tests.
- **L2 — impact-selected:** integration paths for changed boundaries (BFF/Event Core, PostgreSQL, migrations in disposable DBs, Chromium/browser, supported runtime matrix, concurrency or failure recovery). Select via an explicit change-impact/dependency map; do not run unrelated stacks by habit.
- **L3 — defined release/pilot gates:** broad regression, security/privacy, recovery/restore, operational readiness, build/package and agreed end-to-end pilot acceptance. Run at the Release Control-defined points, not on every tiny commit.
- Security, authentication, authorization, privacy, migrations and data-integrity changes always retain their relevant negative and integration tests.
- Never delete, weaken, skip, quarantine or relabel a failing test to obtain green CI. Risk-based selection determines what to run, not what failures may be hidden.
- Do not rerun an unchanged failing workflow without a new code SHA or concrete transient/infrastructure evidence. Respect Release Control prohibitions on manual Actions dispatch/reruns and quota restrictions.
- Wait for in-flight required jobs to finish. A pending workflow is neither a pass nor a failure; do not infer acceptance from a different workflow.
- Unknown impact fails safe: run the smallest additional check needed to resolve uncertainty, then update the impact map.

## Dependency-aware CI and feedback optimization

- Maintain or derive a dependency/change-impact map from package boundaries, imports, public API/schema contracts, workflows and test ownership. Changed files select affected checks; shared foundations fan out to dependent suites.
- Prefer fast, high-signal checks first (L0 → L1 → relevant L2). Run independent jobs concurrently only when their resources are isolated.
- Use package-manager, build and browser caches; avoid rebuilding unchanged dependencies. Shard long independent suites only when deterministic and isolated.
- Cancel superseded in-progress CI runs when repository workflow policy supports it and doing so cannot cancel required evidence for the current head.
- Do not add a new CI tool/workflow when existing scripts or GitHub Actions already provide the assurance. Keep GitHub Actions as authoritative remote CI; local results are useful feedback, not a substitute for required Actions checks.
- Track queue wait separately from execution duration to distinguish runner scarcity from slow tests. Optimize the measured bottleneck, not the most visible one.

## CI failure diagnosis — mandatory compact protocol

For each relevant failed run, first retrieve workflow/job/step summaries and only the failure excerpts. Do not download or reread full logs by default. Extract full logs only for a specific unresolved new failure.

A diagnostic record must include: tested SHA; workflow/job/runtime; failing test identity; source/test file and line when available; assertion/error and relevant stack trace; command; baseline SHA; exact comparison result.

Classify each failure as **new**, **pre-existing**, **resolved**, **infrastructure/transient**, or **unclassified**. Compare exact failing test identities against the latest valid baseline for the same workflow/job/runtime. Subsystem names or intuition are not sufficient. Preserve unclassified failures as blockers to affected claims. Cache/reuse complete diagnostics for the same run and SHA. Avoid speculative edit/retry loops; after two unsuccessful diagnostic iterations, stop and investigate the root cause before changing more code.

## Contract-first vertical delivery

The primary delivery unit is one user-visible journey across UI → BFF/API → Event Core/domain → repository/PostgreSQL → audit/event trail → acceptance boundary. Define the real production contract before fixtures or mocks. Test doubles derive from that contract and cannot invent routes, roles, selectors or persistence semantics. Label mock-only evidence as mock-boundary evidence; it does not prove runtime integration. Source presence without actual wiring is not delivery.

## Open-source and skills use

Search for mature, maintained and compatible components or task-specific skills only when they materially reduce effort or risk for the active slice. Verify canonical source, license, maintenance, security, dependencies, permissions and operational cost. Prototype in isolation; record Adopt / Adapt / Reject with evidence. Do not copy donor repositories wholesale or run opaque skill scripts. Discovery is not installation; installation is not proof of use. Skills and external guidance never override project policy.

## Documentation, evidence and metrics

- Release Control is the sole work queue and status authority. Supporting architecture/contract docs define behavior; evidence belongs in existing registers/RC.
- Do not create parallel plans, duplicate summaries, recurring audits, inventories or checkpoints unless the active item requires them. Update the canonical artifact only.
- For each completed vertical slice, track lead time, rework rate, first-pass acceptance, CI queue/execution/feedback time, diagnosis time, reruns, escaped defects and cost per accepted slice (CI billable minutes and engineering/tool time; model-token usage only when actually available).
- Establish the initial baseline from the next three completed vertical slices. Do not fabricate or backfill metrics without source evidence.
- Evaluate improvements by before/after evidence and sample size. Retain only repeatable gains that preserve quality; otherwise revert. Do not promise multiplicative speedups before measurement.

## Quality, merge and safety invariants

A PR is merge-ready only when its exact current diff/head is reviewed; base and dependencies are reconciled; scope is authorized by Release Control; implementation is complete; no blocking correctness/security/privacy/data-integrity issue remains; and all applicable required checks passed on that exact head SHA. Missing, stale, skipped or failed checks are not passes. Follow the permanent merge delegation in Release Control; do not request per-PR approval when its criteria are met.

No optimization authorizes production access, real-client data, production migrations/deployment, paid resources, manual Actions reruns, branch deletion or history rewriting beyond the explicit permissions and boundaries recorded in Release Control. Fail closed on uncertain permissions or data integrity. Product status remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY` until exact-SHA release evidence and applicable decisions establish otherwise.

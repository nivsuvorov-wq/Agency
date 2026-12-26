# KEY OS — Engineering Guide

**Status:** canonical operating standard. **Authority:** subordinate to Release Control for task order, scope and release gates.

## Objective and success metric

Deliver a reliable, usable KOS CRM for one agency and 10 agents. Optimize **verified end-to-end business scenarios accepted into the MVP per unit of elapsed time**. Commits, PR count, lines of code, documents, research volume and raw test count are not product progress by themselves. Prefer the smallest complete and secure implementation over idealized architecture for hypothetical scale.

## Non-negotiable delivery principles

1. **Contract-first.** Before implementation, define actors, roles, permissions, API/request/response contracts, data model, validation, state transitions, error behavior, audit effects and acceptance scenarios. Reconcile existing owner decisions; never ask the same question again because a document is stale.
2. **Vertical slices.** Deliver complete user-visible flows across UI → BFF/API → domain/Event Core → persistence → audit. Prefer one end-to-end scenario over polishing isolated layers. Source presence without runtime wiring is not delivery.
3. **Open-source first.** Search for mature, maintained, compatible solutions before building. Evaluate code, architecture, tests, security, maintenance, dependencies and license. Record Adopt / Adapt / Reject with evidence. Prototype promising components in isolation; integrate only when a pilot demonstrates an advantage. Never copy a donor wholesale.
4. **Skills-driven execution.** Before specialist work, search skills.sh and relevant installed skill sources for task-specific procedures (architecture, API design, security, testing, CI diagnosis, performance). Verify source, maintainer, license, permissions, scripts and supply-chain risk. Pin/version and record the exact skill used and its contribution. Do not claim installation or use unless verified. Skills do not override project policy.
5. **Parallel engineering.** Use up to five genuinely independent workstreams: (1) CRM/donor research, (2) backend/contracts/data, (3) frontend/user flows, (4) QA/security, (5) DevEx/architecture/automation. One integrator owns task boundaries, contracts, integration, final diff review and Release Control. Each workstream needs a deliverable, isolated branch/worktree or read-only boundary, explicit file ownership and dependency contract. Parallel tool calls alone are not multi-agent development. If an actual agent/subagent runtime is unavailable, disclose it; do not misrepresent parallel research as agents.
6. **Parallel testing.** Use up to ten test lanes only when databases, schemas, fixtures, ports, filesystem, services, credentials and external resources are isolated. Otherwise serialize. Test breadth matters as much as concurrency: cover roles, state transitions, negative paths, boundaries, concurrency and failure recovery.
7. **Automated feedback.** Automate changed-file impact, contracts, types, lint, unit/integration suites, security and CI failure classification where practical. Diagnose from exact logs and SHA; avoid repetitive manual retry cycles.
8. **Release Control.** It is the only task queue and status authority. Parallel workstreams are sub-assignments of one authorized item, never competing backlogs.
9. **Quality is not negotiable.** No fake production mocks, invented contracts, weakened/deleted/skipped tests, hidden failures or claims unsupported by observed output. Preserve privacy, authorization and data-integrity controls.
10. **Exact-SHA evidence.** Every completion claim identifies exact commit SHA, checks actually run and results, runtime/wiring evidence, unverified areas and blockers.

## Execution loop

1. Read live Release Control and resume its one active authorized item.
2. Select the smallest user-visible vertical slice that advances that item's exit criteria.
3. Inspect only relevant current source, tests, contracts, dependencies and overlapping PRs. Reuse verified work; do not repeat broad audits.
4. Load relevant skills and run donor comparison in parallel when they materially reduce effort or risk.
5. Confirm the contract and acceptance examples before coding.
6. Split independent work across workstreams only with clear boundaries; keep one integrator.
7. Implement the vertical slice; integrate continuously.
8. Run L0, then relevant L1/L2 suites; use up to ten isolated lanes. Run L3 regression/security gates at defined control points and before acceptance.
9. Review the complete diff, threat/privacy impact, migrations and rollback implications. Fix root causes.
10. Merge every PR that satisfies permanent merge-delegation criteria; do not request per-PR approval. Update Release Control with resulting SHA and evidence.

## Donor evaluation

Known candidates include Twenty CRM, Atomic CRM, NextCRM and Topnlab, plus task-specific alternatives. These are candidates, not endorsements or approved dependencies. For each relevant donor: verify canonical source, license and compatibility; inspect the exact component; assess maintenance, security, tests and dependencies; compare cost and migration risk; record Adopt / Adapt / Reject, rationale and source version; run an isolated proof of concept where needed. Donor research must serve an active vertical slice and stop when evidence is sufficient.

## Skills governance

Use only task-relevant skills. Inspect contents before execution; do not run opaque scripts, grant broad credentials or expose secrets/client data. Prefer pinned versions and least privilege. Record skill name, source, version/commit, task and useful procedure. Discovery is not installation; installation is not proof of use.

## Test strategy

- **L0 — fast static:** formatting, lint, type/syntax checks, changed-file validation, dependency and contract consistency.
- **L1 — focused:** unit, component, schema/serialization, contract and UI behavior tests.
- **L2 — integrated:** disposable PostgreSQL, migrations in isolated test DBs, auth/permission matrix, BFF/Event Core integration, API contracts and browser end-to-end flows.
- **L3 — release confidence:** full regression, security/privacy, concurrency and failure-path suites, build/package checks and required CI gates.

Run the fastest relevant checks first, then broaden. Maintain coverage by actor/role, scenario, state, positive/negative path and boundary. Local results are not GitHub Actions results; authored tests are not executed tests. Unknown test impact fails safe.

Local tests may run for an authorized active item in isolated non-production environments. GitHub Actions must not be manually dispatched, rerun or queried for check-run metadata where Release Control prohibits it; use normal PR-triggered workflows when available and respect quota/outage restrictions. No production/shared DB, real client data, production migration or deployment without separate authorization.

## Parallelism and diagnosis

Parallelize independent work, not shared mutable state. Define file ownership, APIs, fixtures, DB/schema names, ports, endpoints and cleanup before starting lanes. If isolation cannot be proven, serialize. Classify failures (product, test, environment/runner, dependency, flaky/race, contract drift), reproduce the smallest case, preserve logs and exact SHA, then fix the narrowest responsible layer. After two failed diagnostic iterations, stop speculative edits and investigate root cause.

## Documentation and measurement

Documentation records contracts, decisions, operating rules and exact evidence. Do not create documents, audits, inventories, trackers or checkpoints unless an active item needs them. Prefer updating the canonical artifact. Documentation-only PRs are justified only to correct a real governance/decision/evidence defect; they are not MVP progress.

Track accepted vertical slices, lead time, feedback time, first-pass rate, rework, escaped defects, test coverage by scenario/role, CI queue/execution time and diagnosis time. Establish a baseline; do not claim speed gains without measurements.

## Permanent PR merge delegation

The owner has permanently delegated merge decisions to the integrator for every PR the integrator independently determines is merge-ready. **Do not request separate approval for an individual PR.** This remains in force unless the owner explicitly revokes or changes it.

A PR is ready only when its exact current diff/head is reviewed; base and dependencies are reconciled; it is within authorized Release Control scope; implementation is complete; no blocking correctness, security, privacy or data-integrity issue remains; and all applicable required checks passed on that exact head SHA. Missing, stale, skipped or failed required checks are not passes. Draft status may change only after readiness is established. Use an expected-head guard and verify the resulting merge SHA.

This delegation does not authorize work outside the active item, deferred scope, migration activation, production access, deployment, real-data use, branch deletion or history rewriting. Preserve all quality gates.

## Safety and product status

No fake production mocks, weakened checks, secrets in source, real client data in development, production/shared DB, production migrations or deployment without applicable authorization. Fail closed on uncertain permissions or data integrity. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY until exact-SHA release evidence and the applicable owner decision establish otherwise.

# KEY OS — Engineering Transformation Plan

**Status:** Active engineering strategy; subordinate to Release Control.  
**Purpose:** reduce the time and risk required to deliver verified capabilities through mature component reuse, validated engineering skills and measured recursive improvement.

## 1. Authority

This is an engineering strategy, not a competing backlog. Release Control remains the sole authority for task order, active work, product status, blockers, acceptance gates and release decisions. The Implementation Catalog remains the source map for implementation and runtime wiring. The Developer Feedback Loop remains the detailed standard for test tiers, CI and failure diagnosis.

Every implementation task arising from this strategy must be authorized and sequenced through the existing Release Control. This plan cannot override product scope, security policy, data policy, migration policy or owner decisions.

## 2. Outcomes

1. Deliver the first-agency 10-agent MVP safely; do not prematurely expand to 50/150 agents.
2. Avoid rebuilding commodity infrastructure where a mature, compatible and supportable component exists.
3. Reuse packages, protocols, architecture patterns and workflows only after evidence-based evaluation.
4. Improve throughput without reducing security, data integrity, test coverage or review quality.
5. Turn recurring engineering work into versioned, tested and auditable skills and automation.
6. Measure improvements; do not claim unbounded or guaranteed exponential self-improvement.

## 3. Operating principles

- Reuse before build: inspect the canonical implementation and external options before creating a subsystem.
- Evidence before adoption: popularity and demos do not prove suitability.
- Adapter before fork: prefer maintained dependencies and isolated adapters over copying entire repositories.
- Small reversible experiments: prototype outside canonical runtime paths; preserve rollback.
- One domain owner: each capability has one canonical source of truth.
- No big-bang replacement: migrate vertical slices behind stable contracts.
- Security and licensing first: reject incompatible licenses, unsafe supply chains and unclear provenance.
- MVP before platform expansion: do not build speculative finance, calendar or workflow infrastructure.
- No silent policy invention: business rules, financial semantics, access policy and production actions require appropriate approval.
- Exact evidence only: tie results to exact commits and actual jobs.

## 4. Workstreams

### W0 — Product delivery and release integrity
Continue the currently authorized Release Control item and first-agency MVP. Preserve PR/main discipline. Resolve broad regression failures through evidence-based ownership and repair, never suppression.

### W1 — Donor discovery and due diligence
Research GitHub repositories, official documentation, package registries and standards for identity/access, CRM, workflow, tasks/Kanban, finance/ledger, documents, backend/API, security, testing and observability. Record findings in the Donor Evaluation Register.

### W2 — Skills discovery and governance
Discover skills from skills.sh and trusted sources. Treat every skill as untrusted guidance until its source, instructions, tool requirements, permissions and behavior are reviewed. Maintain a local catalogue with provenance, version, tests and rollback.

### W3 — Architecture and integration
Map each capability to its canonical owner, data model, API contract, runtime wiring, migration and tests. Prefer modular-monolith boundaries for the current scale. Adopt external services only when the operational and security case is demonstrated.

### W4 — Engineering system optimization
Use the existing Developer Feedback Loop. Measure lead time, queue wait, test feedback, diagnosis time, reruns, recurrence, change failure rate and duplicate execution. Improve the bottleneck shown by data; do not duplicate existing scripts or workflows.

### W5 — Recursive improvement
After each bounded delivery, inspect the engineering process, identify one evidenced bottleneck, propose a small improvement, test it on a representative task, compare before/after metrics, then adopt or revert.

## 5. Donor evaluation pipeline

1. Discover candidates for an evidenced requirement.
2. Verify upstream identity, maintainers, release cadence, license, security policy and advisories.
3. Inspect architecture, threat model, data handling, extension points, tests, migration model and operational needs.
4. Compare functional fit, security, maturity, compatibility, maintainability, total cost and reversibility.
5. Prototype in an isolated branch or harness.
6. Validate contracts, negative paths, migration, performance and recovery as appropriate.
7. Decide adopt, adapt, defer or reject with rationale.
8. Integrate through an adapter or vertical slice with migration and rollback.
9. Track upstream changes, CVEs, license changes and local divergence.

Do not copy code without preserving notices and satisfying its license. Never import secrets, test credentials, personal data or unsafe install scripts.

## 6. Capability research priorities

| Priority | Capability | Initial research question |
|---|---|---|
| P0 | Identity, sessions, MFA, authorization | Can current flows be strengthened or simplified safely? |
| P0 | CRM core and data access | Which patterns improve ownership, relations, auditability and role-scoped queries? |
| P0 | Security and supply chain | Which controls close evidenced gaps in auth, secrets, API and runtime? |
| P1 | Workflow and task management | What supports reliable transitions, handoff, idempotency and audit? |
| P1 | Documents and files | Which storage/versioning/authorization component fits actual requirements? |
| P2 | Finance and ledger | Which double-entry patterns fit only after financial semantics are approved? |
| P2 | Analytics and observability | Which low-overhead metrics and tracing materially improve operations? |

Priority does not authorize implementation. Release Control determines when a capability can change.

## 7. Architecture decision rules

- Event Core remains the canonical owner of CRM business rules and protected data unless an explicit architecture decision changes that ownership.
- Local Admin remains UI/BFF; business rules and authorization are not duplicated in the browser.
- Prefer a modular monolith for current scale; introduce a service only for a demonstrated isolation, scaling, security or operational need.
- Keep PostgreSQL as transactional source of truth unless measured requirements justify a change.
- Evaluate external identity/workflow/finance services for residency, availability, tenancy, operational burden, exit cost and degraded behavior.
- Do not introduce a workflow engine or ledger as speculative abstraction.
- Every adopted component needs an owner, supported version, update policy, security monitoring, data export/exit strategy and rollback.

## 8. Recursive improvement loop

1. Capture actual elapsed time, queue time, diagnosis time, test feedback, reruns and outcome.
2. Identify the largest evidenced source of waste or risk.
3. Form one falsifiable improvement hypothesis.
4. Design the smallest experiment with baseline, success metric, safety constraints and rollback.
5. Run it on an isolated representative task.
6. Compare correctness, security, quality and time; account for sample size and confounders.
7. Adopt only if benefit is repeatable and quality is preserved; otherwise revise or revert.
8. Update the relevant skill, instruction or tool with provenance and a regression check.
9. Record effects in the existing Release Control when they affect active work or release evidence.

The loop is bounded by compute, review, test duration, integration complexity and diminishing returns. No system may rewrite its own governing permissions, security policy, release gates or owner-approved business rules.

## 9. Metrics

Establish a measured baseline before setting targets.

- Delivery: lead time, cycle time, cost per accepted capability.
- Quality: change failure rate, escaped defects, regression recurrence, rollback rate.
- Debugging: time to first useful signal, classification time, root-cause time, fix-to-pass time.
- Verification: tier duration, queue wait, flaky rate, reruns, affected-contract coverage.
- Reuse: adoption success, integration/upgrades effort, local divergence, total cost of ownership.
- Skills: task success, time saved, reviewer corrections, unsafe findings, version drift.
- Operations: dependency vulnerabilities, recovery time, backup/restore proof and runtime health.

Do not optimize one metric in isolation. Faster tests that miss defects or reuse that increases maintenance cost are regressions.

## 10. Explicit non-goals

- Rewriting the whole product because an external project looks more complete.
- Mass copying repositories or importing full dependency trees.
- Microservices by default.
- Autonomous production deployment, real-data migration or financial execution.
- Unreviewed self-modifying code, skills or CI workflows.
- Removing, skipping, filtering, quarantining or weakening tests to obtain green CI.
- Building a general-purpose AI engineering platform before the 10-agent MVP is accepted.

## 11. Phase gates

| Phase | Deliverable | Exit condition |
|---|---|---|
| A. Baseline | Existing source/workflow map and metrics snapshot | Reuse current evidence; state gaps and unknowns |
| B. Discovery | Donor and skill shortlists with provenance | Candidates are traceable and license/security checked |
| C. Evaluation | Comparative scorecards and PoC proposals | Adopt/adapt/defer/reject decisions justified |
| D. Pilot | One bounded integration or process improvement | Exact-SHA tests pass; rollback and compatibility proven |
| E. Scale | Repeatable playbook and maintained catalogue | Owner, update policy and evidence exist |
| F. Recursive operation | Continuous measured improvement loop | Repeatable net benefit without quality loss |

## 12. Current execution boundary

The first-agency MVP and PR #219 remain the immediate product context. This plan initially authorizes research, documentation and isolated evaluation only. Source-code integration or scope changes must be explicitly placed into the active Release Control sequence. Main remains unchanged; no PR is merged by this plan.

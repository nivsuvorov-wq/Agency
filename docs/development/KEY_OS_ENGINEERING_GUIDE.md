# KEY OS — Engineering Guide

**Status:** canonical concise engineering-process guide. **Authority:** subordinate to Release Control; does not create backlog or change product gates.

## Objective
Maximize the rate of verified product capability without reducing correctness, security, or release assurance. Optimize elapsed time to accepted functionality, not lines of code, commits, token count, or raw test count.

## Operating model
- One integrator owns task selection, contracts, integration, final diff review, and Release Control updates.
- Up to five independent workstreams may research or implement concurrently when boundaries are explicit.
- Code work uses isolated branches/worktrees and explicit file ownership. Never allow concurrent writes to the same files without coordination.
- Up to ten test lanes may run concurrently only when database, ports, fixtures, filesystem, services, and external resources are isolated. Otherwise serialize.
- Release Control is the sole work-order and priority source. No parallel backlog or process tracker.

## Delivery sequence
1. Select one authorized Release Control item.
2. Inspect only the relevant implementation, tests, interfaces, dependencies, and overlapping PRs; reuse verified work.
3. Establish the real production contract: actors, permissions, request/response, validation, state transitions, persistence, errors, audit effects, and acceptance scenarios.
4. Implement a bounded vertical slice across the required layers. Do not invent business rules or fake production behavior in tests.
5. Run the smallest relevant checks first, then the full risk-appropriate integration and regression gates.
6. Review the complete diff for unintended scope, mock-only implementations, secrets, duplicated rules/styles, and untested behavior.
7. Record exact commit SHA, executed checks/results, unverified areas, blockers, and one next action in the existing Release Control.

## Test tiers
- **L0:** syntax, formatting, static checks, changed-file sanity.
- **L1:** focused unit, contract, and UI tests.
- **L2:** isolated PostgreSQL, auth/permission, integration, and browser acceptance.
- **L3:** required full CI/regression/security/release gates at control points.
Local green is not GitHub Actions green; focused green is not full-suite green. Keep all required gates. Never remove, skip, quarantine, weaken, or misreport tests to improve status. Test impact selection must fail safe when impact is unknown.

## Parallelism and diagnosis
Parallelize independent work, not shared mutable state. Prefer independent research, read-only review, and isolated test lanes. Integrate centrally. Classify failures, reproduce the smallest case, inspect exact logs and diff, and fix the narrowest responsible layer. After two failed diagnostic iterations, stop speculative edits and investigate root cause.

## Tool policy
- Use a local terminal/worktree for full-repository search, diffs, local execution, and parallel development when an actual environment is available.
- Use GitHub MCP for repository, PR, commit, and CI operations and targeted file changes; it is not a substitute for local execution.
- Reuse existing scripts, workflows, containers, and skills. Add tools only when a demonstrated gap exists.
- Load only task-relevant skills and donor references. Record adopted conclusions and provenance; do not copy large third-party manuals into project docs.
- Never claim a command or test ran unless its output was observed on the stated SHA.

## Measures
Track comparable vertical slices using lead time, feedback time, first-pass rate, rework, escaped defects, CI queue/execution time, diagnosis time, and reruns. Establish a baseline before claiming improvement. No promised speed multiplier.

## Safety and authority

### Permanent PR merge delegation
The owner has permanently delegated merge decisions to the integrator for every PR the integrator independently determines is merge-ready. **Do not request separate approval for an individual PR.** This rule persists across sessions unless the owner explicitly revokes or changes it.

A PR is ready only when its exact current diff/head has been reviewed; its base and dependencies are reconciled; it is within the active Release Control scope; implementation is complete; no blocking correctness, security, privacy or data-integrity issue remains; and all applicable required checks passed on that exact head SHA. For changes where tests/checks are genuinely inapplicable (such as a documentation-only correction), record why and what was reviewed. Missing, stale, skipped or failed required checks are not passes.

Neither the mergeable flag, a green subset of checks, nor a Draft/Ready label proves readiness. A Draft PR that passes the full readiness review may be marked Ready and merged. If it does not pass, fix it when safely in scope or leave it blocked with a precise reason. Use an expected-head guard where supported, then verify GitHub's merged state and resulting commit SHA and update Release Control.

This delegation supersedes generic per-PR approval wording. It does not authorize work outside the active Release Control scope, activate deferred work, waive acceptance/security gates, or permit tests, migrations, deployment, production-data access, branch deletion or history rewriting where those actions remain separately restricted.

No production deployment, migration activation, real-client-data use, or permission expansion without the applicable authorization. Preserve security, privacy, negative-path, and data-integrity checks. Product remains NOT_PRODUCTION_READY until release evidence and owner decision say otherwise.

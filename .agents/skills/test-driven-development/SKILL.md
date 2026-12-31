---
name: key-os-test-driven-development
description: Use before implementing a feature, bug fix, refactor or any change to observable behavior or persisted invariants in KEY OS.
---

# KEY OS test-driven development

## Purpose

Prove that a test detects the missing or incorrect behavior before changing production code. Keep the feedback loop small and evidence-backed.

## When to apply

Required for:
- New user-visible or API behavior.
- Bug fixes and regressions.
- Authorization, privacy, audit, persistence and state-transition changes.
- Refactors that may alter behavior or invariants.
- Test/process-contract changes that introduce or strengthen an enforceable guard.

Not required for prose-only documentation, formatting-only changes or generated artifacts that do not alter behavior. If unsure whether behavior changes, treat it as behavior-changing.

## RED — specify and prove the gap

1. Identify one observable behavior and its owning boundary. State the expected outcome, actor, permissions, relevant state and negative cases.
2. Write the smallest test that would fail if the required behavior were absent or incorrect. Prefer the real mounted path; use mocks only at unavoidable external boundaries.
3. Run the focused test before production implementation.
4. Confirm that it fails for the expected reason: the failure must be the expected assertion. A syntax/import error, broken fixture, setup failure, timeout or unrelated assertion is not valid RED evidence.
5. If the test passes immediately, inspect whether the behavior already exists or the test oracle is weak. Do not introduce artificial failures.
6. Record the exact command, runtime and candidate SHA with the observed failure.

## GREEN — implement the minimum

1. Make the minimal implementation that satisfies the failing test, changing only the owning layer(s) needed.
2. Preserve existing API, permission, privacy, audit, transaction and migration contracts unless the approved task explicitly changes them.
3. Run the focused test and confirm it passes.
4. Run directly affected L0/L1 and impact-required L2 checks. Pending, skipped or unavailable checks are not passes.
5. Do not add speculative abstractions, unrelated cleanup or extra behavior.

## REFACTOR — improve without changing behavior

1. Refactor only after the focused test is green.
2. Remove duplication and improve names or boundaries only where this reduces measured complexity.
3. Keep the focused and impact-required checks green.
4. Review adjacent negative cases, failure handling, idempotency, concurrency and rollback where relevant.

## Test quality

- Assert externally observable behavior or persisted invariants, not private implementation details.
- Ensure arrange/setup actually creates the scenario the test claims to exercise.
- Keep one primary behavior per test; use descriptive names.
- Prefer deterministic fixtures and isolated resources. Never share a mutable database, port, filesystem path or account between concurrent tests without isolation.
- Do not let mocks replace the contract of the real KOS boundary.
- Preserve all existing tests. The required rule is: **must not delete, skip, weaken, quarantine or relabel tests** to make a run green.

## KEY OS constraints

- Event Core remains the sole owner of CRM domain/API/auth/repository/PostgreSQL behavior; Local Admin is UI and BFF.
- PostgreSQL tests use disposable synthetic databases only. New migrations follow the current Release Control and manifest rules; never edit historical migrations.
- Respect the change-impact map. The planner is observation-only and never grants permission to skip or conditionally omit a check.
- Compare failures by exact test identity, workflow, job, suite and runtime against a valid baseline. A baseline match remains a failed check.
- If execution is unavailable, report `AUTHORED_NOT_RUN` or `NOT_RUN`. Do not claim RED/GREEN or runtime acceptance without evidence.

## Required PR evidence

- Behavior and test oracle.
- RED command, runtime, exact SHA and expected failure signature.
- GREEN command, runtime, exact SHA and pass result.
- Refactor/adjacent checks actually run.
- Any unrun checks and residual uncertainty.

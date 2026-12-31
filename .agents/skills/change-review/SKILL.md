---
name: key-os-change-review
description: Use before declaring a KEY OS change ready for PR or merge. Reviews the exact diff independently against the requested behavior and repository engineering standards.
---

# KEY OS two-axis change review

## Trigger
Use after implementation is complete and before PR readiness/merge. Also use after a substantial refactor or security-sensitive change. For small documentation-only corrections, use a proportionate review of authority, links and scope.

## Inputs
- Exact base SHA and candidate head SHA.
- Active Release Control item and its acceptance contract.
- Complete candidate diff.
- Relevant AGENTS.md, Engineering Guide, approved architecture/domain contracts and test evidence.

Do not review from the author's summary alone. Do not use stale branch snapshots or a diff from another SHA.

## Review axis A — specification compliance
1. Translate the acceptance contract into a finite checklist of required behaviors and negative cases.
2. For each requirement, point to the exact changed path/test/evidence that implements or proves it.
3. Identify missing behavior, incomplete states, wrong actor scope, incorrect persistence/audit effects, and untested failure paths.
4. Identify scope creep, unrequested behavior, hidden assumptions and accidental changes to deferred domains.
5. Classify each finding as BLOCKER, HIGH, MEDIUM or LOW; include exact file/line and evidence.

## Review axis B — engineering standards
1. Check canonical ownership and architecture boundaries (Event Core domain/auth/persistence; Local Admin UI/BFF).
2. Check server-side authorization, record scope, privacy minimization, audit attribution, input validation and safe error behavior.
3. Check transactionality, concurrency, idempotency, retries, migration ordering/manifest/grants and rollback where relevant.
4. Check test quality, valid RED/GREEN evidence, adjacent regressions, runtime compatibility and failure-baseline treatment.
5. Check maintainability, duplication, unnecessary dependencies, observability and operational/recovery implications.
6. Classify each finding as BLOCKER, HIGH, MEDIUM or LOW; include exact file/line and evidence.

## Reviewer independence
- Prefer a genuinely separate reviewer/agent for high-risk changes when the runtime provides independent execution capacity.
- Give that reviewer the exact diff, acceptance contract and standards only; do not prime it with the author's defense or conclusions.
- If no independent reviewer is actually available, the integrator must perform a separate review pass after implementation, re-reading the contract and diff from the two axes above. Label it INTEGRATOR_SELF_REVIEW, never INDEPENDENT_REVIEW.
- Parallel tool calls or multiple prompts in one session do not constitute independent agents.

## Completion rule
- Any BLOCKER or HIGH finding blocks readiness until fixed and re-reviewed on a new exact head.
- MEDIUM/LOW findings are either fixed or explicitly documented with rationale and follow-up in Release Control.
- A clean review means only that no findings were identified within the reviewed scope; it is not proof of production readiness.
- Record both axes, findings/severity, reviewer mode, exact base/head SHAs and unresolved limitations in the PR/Release Control.
- The integrator retains responsibility for integration, CI evidence, Release Control and merge criteria.

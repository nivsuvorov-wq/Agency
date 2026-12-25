# KEY OS — Development Process 2.0

**Status:** OWNER-APPROVED / MANDATORY PROJECT WORKING STANDARD  
**Approved:** 2026-12-25  
**Applies to:** all subsequent KEY OS / KOS CRM development  
**Product target:** operational MVP for 10 agents working buyer purchase enquiries with developer-owned supply.

This document governs *how* approved product work is executed. The Release Control remains the sole authority for product scope, ordered backlog, active workstream and release gates. This standard does not authorize scope expansion, bypass security/acceptance gates, or override an explicit owner decision.

## 1. Non-negotiable objective

Optimize for verified, usable user workflows delivered per unit of elapsed time and engineering effort. Do not optimize for commit count, document count, branch count, test count, or architectural completeness.

Every active task must identify the user-visible workflow it enables and its acceptance conditions. Prefer a working end-to-end increment over isolated layers or speculative infrastructure.

## 2. Work selection and scope

1. The Release Control is the single source of truth for active work order and backlog. Do not create parallel roadmaps, duplicate status trackers, or competing task lists.
2. At most one product workstream is ACTIVE. Finish or explicitly block it before selecting another.
3. Work in vertical slices: UI/API → authorization → domain logic → persistence/audit → user-visible result, as applicable.
4. Implement only what the current MVP workflow requires. Defer speculative abstractions, future-scale infrastructure, unrelated refactors, and features outside approved buyer-only scope.
5. Existing owner decisions remain binding until explicitly changed. Do not reopen settled decisions merely because another design is possible.
6. Make reversible, low-risk implementation choices autonomously when they fit the approved contract. Escalate only irreversible, scope-changing, security-sensitive, data-destructive, or genuinely ambiguous decisions.

## 3. Repository and branch discipline

1. Do not perform repository-wide inventories, branch enumerations, PR archaeology, or broad synchronization as routine startup work.
2. Reopen source/inventory review only on a concrete trigger: a changed dependency, contradictory evidence, a failed check, a merge conflict, a security concern, or an explicit owner request.
3. Reuse the canonical active branch for the current workstream. Do not create a branch for each fix, test, documentation edit, or subtask.
4. At most one active feature branch/workstream at a time unless the Release Control explicitly records a necessary dependency split.
5. Keep changes narrowly scoped and integrate as soon as the repository's PR/release gates permit. Never bypass an active PR-creation, review, test, or merge gate to make branch counts look smaller.
6. Preserve unique historical work. Do not bulk-delete, force-update, or abandon branches without confirming provenance and safe disposition.
7. Do not create a new document when an existing canonical document can be updated. Avoid duplicate inventories, repeated commit reports, and documentation that merely restates another source of truth.

## 4. Verification policy — risk-based, not test-count-based

Use the smallest test set that gives meaningful confidence for the change, then expand coverage where risk or defects justify it.

- **Critical controls:** authentication, authorization, tenant/agent scope, data mutation, lifecycle transitions, concurrency, idempotency, audit integrity, migrations and financial/commercial calculations require focused negative and positive tests plus relevant integration/acceptance evidence.
- **Ordinary behavior:** validate changed domain logic and affected contracts; do not rerun unrelated suites without a dependency or regression reason.
- **Presentation-only changes:** use focused contract/UI checks and representative manual/browser verification at the appropriate release boundary.
- **Cross-component workflows:** execute an integration test for the actual boundary; add end-to-end coverage for a small set of high-value user journeys, not every UI detail.

A test must protect a named requirement, boundary, failure mode, or regression. Remove or consolidate redundant tests only when equivalent coverage is demonstrable; never reduce critical security/data-integrity coverage merely to save time.

### Test evidence labels

Always distinguish:
- `AUTHORED_NOT_RUN` — test exists, not executed;
- `RUN_FAILED` — executed and failed;
- `RUN_PASSED` — executed successfully on the exact candidate revision/environment;
- `ACCEPTANCE_PENDING` — required integration, browser, database, operational or owner acceptance remains outstanding.

Static review is not test execution. A passing unit suite is not PostgreSQL, browser, production or release acceptance. Never infer one from another.

Run fast focused checks during implementation when an executable environment is available. Run broader relevant suites at the functional-slice boundary. Run critical end-to-end and operational acceptance before release. If the required environment is unavailable, record the exact blocker and proceed with safe source work; do not fabricate results or repeatedly author more tests that cannot be run.

## 5. Engineering loop

Use one compact loop:

1. **Select:** take the next item from Release Control.
2. **Specify:** state user outcome, business rules, affected boundaries and acceptance checks in a few lines.
3. **Implement:** make the smallest coherent vertical slice.
4. **Verify:** run the risk-proportionate checks available for the exact revision.
5. **Correct:** fix failures and rerun only affected checks plus necessary regression coverage.
6. **Record:** update the existing Release Control with outcome, exact revision, evidence labels, blockers and one next action.
7. **Continue:** move to the next user-visible workflow; do not restart broad audits.

Do not pause after every small reversible action for owner confirmation. Work autonomously within the approved scope and report meaningful milestones, blockers, and decisions.

## 6. Documentation and token efficiency

- Read only the relevant source files and the smallest necessary context.
- Prefer targeted file/line retrieval over printing entire large documents or histories.
- Do not repeat facts already present in the current authoritative record.
- Update the existing Release Control once per meaningful milestone, not after every micro-edit.
- Keep architecture documents focused on durable contracts, not chronological activity logs.
- Avoid lengthy progress narration. Report changed files, revision, checks actually run, unresolved risks and next step.
- Do not claim a percentage or multiplier of time/token savings without measurement. Track elapsed time, number of tool calls/retrieval volume where available, and verified workflows completed.

## 7. Definition of done for a functional slice

A slice is complete only when:
1. the approved user workflow works through the relevant application boundaries;
2. authorization and business rules are enforced server-side;
3. persistence, concurrency and audit behavior are correct where applicable;
4. risk-proportionate tests have actually run, or the remaining environment/acceptance blocker is explicitly recorded;
5. the Release Control records exact source revision and evidence status;
6. no prohibited scope, migration, deployment or release gate was bypassed.

Source-only completion must be labelled source-only. It is not operational readiness.

## 8. Explicit anti-patterns

The following are prohibited as routine work:
- repeated full-repository or full-branch audits without a trigger;
- parallel roadmaps or duplicate authoritative documents;
- long speculative architecture phases before a user workflow is delivered;
- accumulating large batches of unexecuted tests instead of closing the execution loop;
- test duplication without distinct requirement/risk coverage;
- branches created for each small change;
- broad refactors bundled with a focused feature;
- repeated re-discussion of settled decisions;
- claiming completion based on code presence, static inspection, or authored-but-unrun tests.

## 9. Current application

The first active workstream remains the existing lead operational-status slice on `feat/lead-operational-status-lifecycle`. Do not create a replacement branch. Its authored tests remain `AUTHORED_NOT_RUN` until executed. Continue with the next focused verification step when a suitable Node 22 checkout/environment is available; preserve the existing December 2026 PR-creation gate and all database/release acceptance requirements.

**Owner approval:** this standard is binding for subsequent project work. Any proposed exception must identify the concrete reason, risk and limited scope, and must be recorded in the Release Control before proceeding.

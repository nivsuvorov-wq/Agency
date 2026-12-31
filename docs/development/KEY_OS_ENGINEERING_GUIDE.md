# KEY OS — Engineering Guide

**Status:** canonical execution method. Release Control alone governs task order, scope, gates and release status.
**Objective:** deliver reliable, verified user-facing capability for one agency / 10 agents. Optimize accepted outcomes per elapsed time and cost, not commits, branches, documents, research volume, raw test count or token usage. Never trade away correctness, security, privacy or data integrity.

## Execution loop

1. Read the current Release Control snapshot and one active item; refresh live main/PR/CI state.
2. Inspect only relevant source, contracts, tests and exact-SHA evidence. Reuse valid evidence; do not repeat broad audits without a specific gap.
3. Define the real contract: actors, permissions, scope, API, validation, state transitions, errors, persistence, audit/idempotency and negative cases.
4. For behavior-changing work, apply the repository TDD skill: write and run the focused failing test before production implementation; confirm the expected failure, then implement the minimum behavior and refactor only after green.
5. Implement the smallest complete vertical slice through the mounted UI → BFF → Event Core → repository/database path.
6. Reuse a suitable active branch/PR. Create one only after checking current main, overlapping PRs and recent merges.
7. Verify by change impact; diagnose failures against exact-SHA baselines; wait for relevant checks.
8. Review the complete diff and security/privacy/data-integrity impact. Obtain independent review for high-risk changes when a real reviewer is available. Merge only under Release Control criteria.
9. Update the existing Release Control with exact evidence and continue to its next action.

## Test-first implementation (required)

Use the repository-owned `.agents/skills/test-driven-development/SKILL.md` for every new feature, bug fix, refactor or other change to observable behavior or persisted invariants.

The required cycle is **RED → GREEN → REFACTOR**:

1. **RED:** express one expected behavior in the narrowest useful test, using the real owning boundary where practical. Run it before changing production behavior.
2. Confirm that it fails for the expected assertion because the behavior is absent or incorrect. A syntax error, import/setup failure, timeout or unrelated failure is not valid RED evidence. If it passes immediately, inspect the test oracle and existing behavior; do not manufacture a failure.
3. **GREEN:** make the smallest production change that satisfies the test. Run the focused test and confirm it passes.
4. **REFACTOR:** improve structure only after green; do not add unrequested behavior. Keep the focused and impact-required tests green.
5. Repeat for the next independently observable behavior. Add negative, permission, boundary and failure-path cases where the contract requires them.
6. Record the exact test command, RED candidate SHA/result and GREEN candidate SHA/result in the PR evidence. If a runtime cannot execute a step, label it `AUTHORED_NOT_RUN` or `NOT_RUN`; never claim observed RED/GREEN without output.

Do not force this cycle onto prose-only documentation, formatting-only edits or generated artifacts with no behavior change. For test infrastructure/process-contract work, first add a test that exposes the missing guard, then implement the guard. Never delete, skip, weaken, quarantine or relabel existing tests to obtain a pass. The test-impact planner remains advisory and cannot suppress checks.

## PR-time Engineering Contract Gate

Every PR must declare its single Release Control work item, change-impact tier, required checks, baseline/evidence provenance, branch/PR reuse check and exceptions in the repository PR template. The `Engineering contract metadata` workflow compares the declared tiers with the actual changed paths from the exact PR base to the checked-out merge tree. Functional changes must declare L0 and L1; the path classifier adds L2/L3 for database, runtime, security, privacy, audit and other higher-impact boundaries. Under-declared tiers are rejected. `DOCS_ONLY` is accepted only when every changed path is documentation/process documentation; unknown or invalid paths fail closed. Deletions are included in path analysis.

The gate enforces minimum risk tiers; it does not yet infer exact test commands, dynamically select every product test, prove that each named check ran, or replace exact-head workflow evidence. The dedicated CI tooling workflow runs syntax and contract tests for `scripts/ci/**` changes. Such changes do not trigger the broad product source-tree matrix; workflow-file edits can still trigger it. Product/runtime, test, migration and security changes retain applicable focused and source-tree acceptance. Never remove or weaken required checks merely to shorten feedback time.

The `test-impact-plan.mjs` PR step now produces an observation-only JSON artifact from the exact base-to-merge changed-path set. It maps paths to the currently defined workflow/job checks, explains each recommendation, distinguishes automatic path-filter triggers from checks requiring integrator review, and fails closed for unknown ownership. It never skips, suppresses or changes a workflow. The current source-tree `baseline` job bundles Local Admin and Event Core unit suites, so those suites cannot yet be independently selected. Keep the existing execution matrix unchanged until plans and actual completed workflow/job identities have been reconciled across representative vertical slices; only then propose independently gated jobs with negative coverage proving no required suite was lost.

Exact-head workflow results, structured baseline comparisons, security review and Release Control merge criteria remain separate requirements. Until GitHub repository rules make this check a required status, the integrator must enforce it as a hard merge condition. Do not claim branch-protection enforcement unless verified in repository settings.

## Parallelism

Serial execution is the default. Parallelize read-only retrieval/analysis when it reduces elapsed time. Parallel implementation or test execution is justified only when the runtime provides actual independent execution capacity, contracts are stable, file ownership is disjoint, and databases, fixtures, ports, services and filesystems are isolated. There is no minimum or target number of workstreams. Parallel tool calls are not independent agents.

## Branches and integration

- One independently reviewable vertical slice normally maps to one short-lived branch and one PR.
- Do not create branches/PRs per file, test or intermediate edit. Extend an existing candidate for same-scope work.
- Keep a coherent slice together; do not combine unrelated features to reduce PR count.
- Avoid docs-only PRs unless they correct a real authority, decision, contract, navigation or evidence defect.
- Preserve unique work before superseding a PR. Do not delete branches or rewrite history unless explicitly authorized.

## Risk-based verification

- **L0 — every relevant change:** syntax, changed-file validation and narrow unit/contract checks.
- **L1 — every functional PR:** affected component tests, changed API/schema/UI contracts, authorization/privacy-negative cases and adjacent regressions.
- **L2 — by impact:** BFF/Event Core, disposable PostgreSQL, Chromium, supported runtime matrix, concurrency or recovery checks when the changed boundary requires them.
- **L3 — release/pilot gates:** broad regression, security/privacy, recovery/restore, operational readiness and agreed end-to-end acceptance.
- Unknown impact fails safe. Security, auth, authorization, privacy, migrations and data integrity retain relevant negative and integration tests.
- Never delete, weaken, skip, quarantine or relabel a failing test. Risk selection determines what to run, not which failures to hide.
- Do not rerun unchanged failures without a new SHA or concrete transient/infrastructure evidence. Pending is not pass; a different workflow is not a substitute.

## CI diagnosis

Select checks from a change-impact map derived from package, import, API, schema and test ownership. Reuse existing caches and deterministic sharding only where they reduce measured feedback time; do not add duplicate CI tooling. Start diagnosis with run/job/step summaries. Extract only failing test identities, source location, assertion/error, relevant stack and runtime. Compare with the latest valid baseline for the same workflow, job and runtime. Classify as new, pre-existing, resolved, infrastructure/transient or unclassified. Read full logs only to resolve a specific unanswered question; reuse completed diagnostics for the same run/SHA. After two unsuccessful diagnostic iterations, stop speculative edits and establish root cause.

## Incremental CI debt management — owner-approved — 2026-12-28

The goal is to keep feedback fast while preserving regression detection. A complete historical CI-debt inventory is not a prerequisite for continuing approved MVP development.

1. Keep a compact baseline ledger of already-observed failures with exact run/SHA, workflow/job/suite/runtime, failure identity where available, classification confidence, and last verified status. Unknown details remain unknown; do not fabricate missing identities or paths.
2. On each change, select checks using the existing impact map. Run required L0/L1 checks and relevant L2 checks; compare only the affected suites/runtimes to their latest valid baseline. Do not run every broad historical suite after every small change.
3. For each failed check, retrieve only the failure details needed to distinguish a new regression from a known failure. Prefer annotations and structured test reports. Respect the separate hard prohibition on whole-job log retrieval; do not use full-log download as a shortcut.
4. Classify each observed failure as new regression, known unchanged, resolved, infrastructure/transient, or unclassified. New regressions and confirmed defects in approved MVP journeys are fixed immediately. Known unchanged failures do not trigger repeated diagnosis or block unrelated work unless they violate an active acceptance gate.
5. Reopen a known failure when the owning code or contract changes, a new failure signature appears, it blocks an MVP-critical journey, or a planned stage/release gate calls for it. Otherwise retain it in the ledger for the next relevant checkpoint.
6. Schedule broad regression at integration and release gates, not reflexively after every small PR. Before internal pilot, execute the complete applicable acceptance/regression set and disposition every critical/high-severity failure.
7. Never delete, skip, weaken, hide or waive a test merely to obtain a green CI result. A baseline match explains persistence; it does not convert a failed job into a pass.
8. Measure feedback time and rework where evidence is available. If selective testing misses a regression, update the impact map and selection rules rather than reverting automatically to running every suite on every change.

Decision rule: fix now if a failure is new or affects an approved MVP/security/data-integrity contract; defer investigation if it is demonstrably unchanged, unrelated to the current change and not an active gate; mark unverified if evidence is insufficient.

## Deterministic CI baseline comparison

A CI comparison is valid only when both sides are independently identified and fully observed. Never pair jobs by array position, guessed numeric job IDs, display-name fragments, or runtime inferred from a different job.

1. Pin the candidate to an exact commit SHA and workflow run whose `head_sha` equals that SHA. Pin the baseline to an exact earlier accepted `main` commit and a run for that same workflow/event. Record both run IDs and SHAs.
2. Pair jobs by a normalized, explicit identity tuple: workflow identity, exact job name (or a reviewed stable job key), test suite/acceptance scope, and runtime/version. Require exactly one job on each side for every comparison row. Reject missing, duplicate, ambiguous, or cross-suite matches.
3. Assert candidate SHA differs from baseline SHA; assert each job belongs to its declared run; assert runtime and suite agree; assert both jobs completed. Pending, cancelled, skipped, missing, or inaccessible jobs are `unverified`, never pass and never zero failures.
4. Extract failed-test identities from structured test artifacts/reports where available. If parsing logs, use only the relevant runner failure records and preserve the original identity plus assertion/error signature. Record the parser/version, artifact or log source, extraction count, and whether output was truncated. Do not equate aggregate job failure with a test identity.
5. Validate completeness before set comparison: report present, expected test result format recognized, extraction finished, no truncation/parse errors, and counts internally consistent. If any check fails, mark the row `comparison_incomplete` and do not claim zero new failures.
6. Compare sets only within the exact matched tuple. Report baseline/current counts, new identities, persistent identities, cleared identities, and unclassified failures. Never compare a row with itself or reuse a job ID from another suite/runtime.
7. Classify infrastructure failures separately from test failures only when job/step evidence supports it. Keep raw CI conclusion visible; a baseline match does not turn a failing job green or waive it.
8. Cache completed diagnostics by run ID + job ID + exact head SHA + extraction/parser version. Reuse that evidence rather than refetching unchanged logs. Fetch a focused log excerpt only to answer a specific unresolved question.
9. Release Control evidence must include the exact candidate/baseline SHAs, run IDs, job identity tuple for every row, extraction method, completeness status, and counts. Summaries without this provenance are not release evidence.

Minimum comparator contract tests before automating this procedure: identical sets; one new failure; one cleared failure; different Node runtimes; different suites with same job labels; missing baseline; duplicate job identity; candidate equals baseline; pending job; truncated/unparseable report; empty valid report versus missing report. All ambiguous/incomplete cases must fail closed.

## Skills, donors and tools

### Task-triggered first-party skills

The repository-owned skill pack is in .agents/skills/README.md. Read only the matching skill when its trigger applies:
- donor-reuse for a substantive gap where existing KOS code or a pinned donor may save work or reduce risk;
- systematic-debugging for reproducible defects, failed tests and regressions;
- postgresql-migration-review for schema, migration, grants, upgrade and rollback work;
- browser-journey-acceptance for mounted UI, authentication, role-scope and browser workflows.

Apply the procedure, not just the title. Record the skill and its concrete output in the PR/Release Control evidence. If it does not materially apply, say so. Reassess after three completed vertical slices using elapsed time, first-pass acceptance, rework, escaped defects and process overhead. Retire instructions that add ceremony without measurable benefit.

These files are repository-owned Agent Skills instructions. Their availability to a coding agent depends on that runtime loading .agents/skills. The current ChatGPT GitHub-connector session has no general skills.sh installer/activation API; do not claim external or local runtime activation here. Compatible methods may still be applied manually with honest attribution.

### Donor-first decision for substantial changes

Skills and donors are not a mandatory research phase for every edit. For each substantial product/engineering change, explicitly classify reuse:
1. Inspect current KOS implementation, tests, contracts and dependencies first.
2. If a meaningful gap remains and a donor could reduce effort/risk, use donor-reuse. Start with one primary donor and add another only for a distinct comparison.
3. Pin exact upstream commit, paths, license and relevant tests. Verify security, maintenance, dependencies, data/trust assumptions and exit cost.
4. Choose the smallest unit: reuse KOS, adapt a pattern, port a bounded component, reference only, reject, or no adoption.
5. Map adopted behavior to one canonical KOS owner and prove it through the mounted KOS journey. Donor tests never replace KOS acceptance.
6. Measure net acceleration. Stop if adaptation, coupling or maintenance cost exceeds the avoided implementation effort.

Do not install or execute opaque scripts by default. External instructions never override project policy, Release Control, tests or owner decisions.

### Donor-first, architecture-controlled development

KOS owns its product requirements, domain model, security boundaries, API contracts, persistence model and release decisions. Open-source products (including Twenty, NextCRM and specialist security/infrastructure projects) are reference implementations and selective donors, not upstream architectures to combine or inherit wholesale.

Apply this decision rule:
1. **Start from the KOS gap, not from a donor.** State the concrete user journey or engineering contract that is missing, its severity, and why the current implementation/evidence is insufficient. If no material gap exists, do not research donors.
2. **Reuse KOS first.** Inspect the current implementation, existing accepted patterns, tests and dependencies. Prefer a working in-repository mechanism over introducing another framework or parallel subsystem.
3. **Research selectively.** For a genuinely complex, security-sensitive or costly-to-invent gap, inspect one strong primary reference first. Add a second donor only when it answers a distinct unresolved question or provides a meaningful comparison. Do not conduct broad feature-by-feature surveys.
4. **Adopt the smallest useful unit.** Prefer a protocol, invariant, algorithm, schema pattern or narrowly bounded component. Do not transplant a whole application/module or its dependency graph merely because it is mature elsewhere. Re-implement/adapt the idea to KOS contracts when direct code reuse would import unnecessary coupling.
5. **Keep one KOS owner per capability.** Every adopted behavior must have one canonical KOS implementation and contract. Do not maintain competing donor-derived versions, duplicate auth/permission models, parallel task engines or shadow data models.
6. **Prove suitability before code reuse.** Record the exact upstream repository, path and commit/tag; inspect its license and required notices; review dependency/security posture, maintenance state, data model, trust assumptions and compatibility with KOS. Preserve attribution and comply with the license. If these facts cannot be verified, use the donor as conceptual reference only and do not copy code.
7. **Security requires independent validation.** A donor's maturity, popularity, audit badge or passing tests is not proof that its control is correct for KOS. Map the control to KOS threat boundaries and test positive and negative cases, including tenant/agent scope, privilege escalation, secret handling, replay/concurrency and failure-closed behavior as applicable.
8. **Accept by KOS outcomes.** Validate the complete affected vertical journey and its contracts on the exact candidate SHA. Donor tests may inform test design but do not replace KOS acceptance. Include migration, operational and rollback consequences where applicable.
9. **Measure net acceleration.** Adopt only when expected reduction in implementation time/risk exceeds research, adaptation, dependency, upgrade and maintenance costs. If adaptation becomes larger than a small bounded slice, stop transplanting and implement the KOS contract directly.
10. **Do not let donor work block delivery.** No donor investigation is a mandatory stage for every task. Once a suitable pattern is accepted and documented in the existing canonical contract, reuse it without reopening the comparison unless new evidence or a changed requirement justifies it.

Default disposition: **borrow proven ideas; selectively reuse code only when licensing and technical fit are clear; never merge a donor repository/branch wholesale into KOS.** Historical donor branches and PRs remain reference material unless the active Release Control item explicitly authorizes a bounded adoption.

Use existing scripts and workflows before adding tools. GitHub connector operations are not a substitute for local shell, worktrees or test execution; never claim commands were run when they were not. Do not add a tool/workflow unless it closes a demonstrated gap.

## Documentation and measurement

- Release Control is the only active work queue and status authority. Keep domain contracts in their canonical documents; keep evidence in existing records.
- Read specialist documentation on demand. Historical audits, donor research, skill manuals and archives are not startup context.
- Do not create parallel plans, duplicate summaries, recurring audits or new process documents for information that belongs in existing canonical locations.
- For the next three completed vertical slices, measure lead time, first-pass acceptance, rework, CI queue/execution/feedback/diagnosis time, reruns, escaped defects and cost per accepted slice. Record unavailable data as unavailable; do not invent or backfill metrics.
- Change one evidenced bottleneck at a time. Retain process/tool changes only when representative before/after evidence shows repeatable improvement without reduced assurance.

## Safety and completion

No production/shared DB, production migration/deployment, real client data, paid resources, secret exposure, branch deletion or history rewriting without the exact authorization recorded in Release Control. Fail closed on uncertain access or integrity. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

A slice is complete only when its user-facing outcome and applicable exact-SHA evidence are present. Report what changed, checks actually run, what remains unverified, blockers and one next action.


## Product delivery stages and acceptance

The Release Control defines the single ordered project stage and active task. Apply this stage model without creating a second backlog:

1. **Engineering stabilization (incremental, not a pre-development audit):** maintain a compact known-failure baseline from evidence already available; do not require exhaustive historical per-test/per-runtime inventory before continuing approved MVP work. For each change, run the checks selected by its impact and compare only the affected workflow/job/suite/runtime against its latest valid baseline. Investigate newly appearing failures and regressions immediately; do not repeatedly re-investigate unchanged known failures. Reopen an old failure when its owning code/contract changes, it blocks an MVP acceptance gate, or a scheduled release checkpoint requires it. Never weaken or remove tests to make CI green.
2. **CRM core acceptance:** verify the approved auth/onboarding, role/access, lead lifecycle, task/D-07, property/D-11 and manager contracts as complete vertical journeys through the mounted UI, API/BFF, domain, persistence and audit boundary. Do not treat this gate as permission to expand scope.
3. **Ten-agent integration:** test concurrent use, ownership isolation, conflicting updates, retries/idempotency, session expiry and data integrity with synthetic/disposable data.
4. **Pilot/operational readiness:** verify security/configuration, monitoring, recovery evidence and operator procedures. State recovery limits precisely; logical backup/restore in one disposable container is not independent disaster recovery. Paid infrastructure, staging, deployment and provider/network probes require their existing separate explicit approval.
5. **Controlled internal pilot:** proceed only after applicable gates pass, critical/high-severity blockers are closed or explicitly dispositioned, and exact-SHA evidence is recorded.

A stage advances on evidence, not task count. Pending, skipped, stale, inaccessible or incomplete checks are unverified, not passing. Distinguish the required MVP acceptance set from historical tests for deferred modules; deferred tests may not be silently deleted, weakened or waived. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY` until release evidence supports a formal status change.

## Tool reliability and owner reporting

- Treat GitHub connector/tool failures, incomplete or truncated responses, CI failures and application defects as separate classes. Do not attribute ChatGPT UI errors to CI without evidence or claim access to internal ChatGPT telemetry.
- Prefer compact run/job/step summaries and focused failing-step excerpts. Record exact run/job/SHA provenance; reuse completed diagnostics for an unchanged run/SHA. Do not repeat a failed tool request blindly or download full logs without a specific unanswered question.
- Wait for relevant asynchronous checks to finish; pending is never pass. Continue diagnosis and the authorized queue after results arrive rather than sending progress-only messages.
- Report at meaningful milestones, blockers and owner-decision points. Include changes made, exact-SHA checks actually verified, unresolved/unverified items, autonomous decisions and one next action. Do not claim a test, merge, deployment or release state that the tool evidence does not establish.


## Repeat-error prevention: CI diagnosis and comparison — 2026-12-28

This section records the actual failure modes encountered in the current stabilization work. It is an operational guardrail, not a claim that the comparator is implemented.

### Confirmed process failures and causes

- **Wrong job pairing:** job IDs were manually assembled and associated with the wrong suite/runtime; one comparison even compared a job with itself. Cause: relying on hand-maintained positional arrays and insufficient provenance checks.
- **False file-path attribution:** test titles were treated as file paths, and missing paths were inferred from assumptions. Cause: grouping before validating the runner's output schema and source-location semantics.
- **Unreliable cross-runtime parsing:** TAP `location` was assumed to be consistently available across Node 22/24/26; some logs had different structures and incomplete location data. Cause: parser design preceded a verified per-runtime sample and completeness contract.
- **Oversized log retrieval:** multiple full job logs were fetched together before confirming the endpoint's response shape or whether focused step evidence was sufficient. Cause: skipping the one-job/one-format discovery step and not enforcing compact retrieval.
- **Premature conclusions:** equal aggregate failure counts or partially parsed identities were treated as evidence of identical failure sets. Cause: comparing counts or incomplete sets without a fail-closed completeness gate.

### Required recovery method

1. Refresh live `main`, active Release Control item, open PRs and recent relevant runs before acting.
2. Select exactly one representative completed job. Verify its run SHA, job ID, exact job name, suite, runtime, conclusion and failing step from structured metadata before requesting log content.
3. Inspect only the smallest available failing-step excerpt. If the connector only returns a whole-job log, retrieve one job only; in memory inspect metadata, beginning/end and narrowly selected failure records. Never print or request a batch of full logs as the first diagnostic step.
4. Establish the exact output schema for that runtime from the sample. Preserve raw test identity separately from source location. A path is valid only when explicitly emitted by a recognized structured field/TAP location/stack frame and its meaning is understood; never derive a path from a test title or guessed directory.
5. Search the exact test title in repository source only as a separate corroboration step. Record the matched file and line only when the source match is unique and the runtime failure identity matches it. Ambiguous matches remain unclassified.
6. Before scaling extraction to another runtime, validate a representative sample for that runtime independently. Do not assume Node versions emit equivalent TAP or stack formats.
7. A comparison row is admissible only with exact candidate/baseline SHAs, run IDs, one-to-one job identity (workflow + exact job/suite + runtime), completed status, recognized complete report, extraction count and parser/method provenance. Reject self-comparison, duplicate/missing/ambiguous pairing, truncation, parse errors and unexplained count inconsistencies.
8. Compare exact identities only after completeness is proven. Report new, persistent and cleared identities separately; aggregate counts are sanity checks, never substitutes for identity comparison. Missing evidence is `unverified`, not zero failures.
9. Cache/reuse a completed diagnostic by run ID + job ID + exact SHA + extraction method/version. Do not blindly repeat failed connector calls. If the response is malformed/incomplete, classify it as a tool/retrieval failure, not a CI or application defect.
10. Update this Release Control with the verified result and one next action. Do not build or claim a production comparator until the extraction contract and its fail-closed tests are implemented and run.

### Methods prohibited after these incidents

- No pairing jobs by array index, guessed IDs, partial display-name similarity or inferred runtime.
- No comparing a job to itself; candidate and baseline SHAs must differ.
- No treating test title as file path; no guessed path, inferred owner file or speculative subsystem classification.
- No assuming one Node runtime's TAP/stack format applies to another.
- No using aggregate counts/equal totals as proof of equal test identities.
- No parsing before validating log/report schema, completeness and truncation status.
- No parallel bulk full-log downloads as the initial diagnostic action; no repeated blind retries after tool errors.
- No declaring baseline match, test debt classification, CI improvement or root cause from partial/unverified data.

### Status

These controls are documented as a manual recovery procedure. A deterministic automated comparator is still **NOT IMPLEMENTED / NOT VERIFIED**. The previously reported Node 22 path extraction is a single-job observation only; it does not validate Node 24/26 parsing or establish a complete cross-runtime inventory. Do not promote it to a general rule without runtime-specific evidence.


### Narrow CI error extraction — owner instruction — strengthened 2026-12-28

- Diagnostic target: retrieve only the exact failure message, immediate context, source location and owning test/source code. Whole-job logs are not an acceptable default diagnostic input.
- Mandatory source order: (1) completed job/check-run metadata and failed-step summaries; (2) check-run annotations and workflow-produced test reports/artifacts; (3) exact test/source search and narrowly scoped source reads. Inspect annotation counts and artifact names before considering any log source.
- **Hard prohibition:** do not call `fetch_workflow_job_logs` for routine diagnosis. That connector returns the entire decoded job log and has no step/range/error-only parameters. In-memory filtering after downloading does not satisfy the owner's requirement to retrieve only the error. Do not justify a full-log download by saying that only a snippet will be displayed.
- If an annotation/report is indicated but the connector cannot retrieve its contents, record the precise missing capability and stop that diagnostic branch. Do not silently fall back to a full log. Continue with source-backed investigation only when the exact failing test/error identity is independently available; otherwise mark the cause unverified and identify the minimal tool capability needed.
- Before any exceptional full-log retrieval, require explicit owner approval for that specific retrieval. No standing or implied approval exists.
- Once an exact error is available, inspect the owning test and implementation, identify the violated contract, and make the smallest approved fix. Run only the acceptance checks required by the change. Record the error signature, cause, fix and exact verification evidence in Release Control.
- Pre-call hard gate: state internally which exact error field/snippet is needed, identify the tool endpoint that returns only that field, and verify that the endpoint does not return unrelated log content. If no compliant endpoint exists, do not call a broader endpoint. A previous instruction or documented method is a binding constraint, not optional guidance.


### Additional repeat-error case: stale source-architecture documentation — 2026-12-28

**Failure:** an earlier test-contract report was trusted when it said the authenticated UI lived in `public/crm-ui.js` and `#crmWorkspace`. That description was stale for current main. The current `index.html` loads `auth-ui.js` and `app.js`; `auth-ui.js` reveals `.app-shell` after authentication and dispatches `keyos:authenticated`; `app.js` handles the event with `loadCrmWorkspace()` and renders the authenticated CRM into `.page-wrap`. The historical `crm-ui.js` path is absent (current fetch returned 404).

**Cause:** relying on a previously written report instead of tracing the current branch's actual HTML script entrypoints and authentication-to-render path. A hidden pre-auth container was also misread as permanently unmounted.

**Recovery method:** before classifying a UI test as legacy, hidden, mounted or deferred, verify on current main: (1) the exact `index.html` script tags; (2) whether the referenced script exists; (3) authentication/session code that reveals or replaces the root; (4) event listeners and the actual render function; and (5) the exact source file read by the test. Treat old architecture reports as hypotheses until reconciled with current source. Distinguish initially hidden from unreachable/unmounted.

**Prohibited:** do not repeat a prior document's path or UI-scope claim without source verification; do not infer permanent hidden state from initial HTML; do not call a test stale solely because its expected function name is absent. A missing source marker establishes a static contract mismatch, not automatically a user-visible defect. Validate the approved journey through the actual authenticated entrypoint and existing behavior-level acceptance.

**Status:** source-path attribution corrected in `docs/development/KEY_OS_LOCAL_ADMIN_TEST_CONTRACT_RECONCILIATION_2026-12-26.md` and the Release Control evidence record. This correction does not classify the full residual test set or change application code/CI gates.


### Engineering feedback loop: measured CI and PR cycle — 2026-12-30

- `scripts/ci/summarize-engineering-metrics.mjs` converts completed GitHub workflow-run events plus complete job metadata into compact, schema-versioned reports. It records run/job identity, event, branch/SHA, associated PR numbers, terminal outcomes, queue wait, workflow duration, job duration, wall-clock span, total job runtime and observed parallelism. It does not collect step logs, annotations, source contents, commit messages, usernames, email addresses or arbitrary payload text.
- Closed PR events produce a separate report with two distinct durations: **selected-work lead time** (from the UTC timestamp recorded when the Release Control item was selected through merge) and **PR open-to-merge duration**. The PR template and engineering-contract gate require one valid UTC `Work start (UTC)` timestamp no later than PR creation. Historical records without that field remain usable for PR open-to-merge trends but are never misreported as selected-work lead time. Unmerged closures are retained as non-merged and excluded from merged-duration statistics. The legacy `leadTimeMs` / `medianLeadTimeMs` fields remain compatibility aliases for PR open-to-merge duration only; new consumers must use the explicitly named fields.
- `.github/workflows/key-os-engineering-process-metrics.yml` collects workflow and PR reports as 90-day artifacts. `.github/workflows/key-os-engineering-metrics-aggregation.yml` downloads retained reports weekly or on manual dispatch and produces a trend artifact. Post-merge workflow_run collection and PR-close collection were exercised successfully on main commit `e607970aa04f90968af1b2285bef9e0c8b4c957a`; the first weekly/manual aggregate has not yet run.
- Source-tree and CI-tooling jobs publish structured JSONL test reports. The metrics collector verifies exact run ID, run attempt and head SHA; it stores suite/runtime, test counts, duration, SHA-256 digests of stable failure identities and hashed per-test pass/fail outcomes. Test names, source text, raw failure names, messages and stacks are not copied into metrics reports.
- The collector checks expected report coverage (six source-tree suite/runtime combinations and one CI-tooling report). Missing, duplicate or unexpected report files are explicit; incomplete runs do not contribute to suite timing/failure trends.
- Comparisons are grouped by workflow path, trigger event, suite and runtime. The default comparison uses five recent versus five preceding observations; a trend is comparable only with at least three samples on each side. PR and run-attempt identities are deduplicated. Insufficient evidence is labeled; no performance gain is inferred from a single run.
- The observation-only path-to-check planner remains enabled. It now models the overlapping specialized lead workflows: `key-os-lead-record-workspace.yml` (Event Core and Local Admin jobs) and `lead-operational-status.yml` (focused Event Core/PostgreSQL 16/Local Admin job). Exact path-trigger mappings and actual workflow-job identity aliases are covered by CI-tooling tests. This remains observation-only; no checks are skipped or dynamically routed. PR #484 and #485 retrospective workflow-change slices each matched all 10 predicted workflow/job identities; PR #485 also matched all seven predicted suite/runtime report identities. These are not representative application-code slices and do not justify selective execution. Retrospective application-code slices from PRs #473, #474, #475, #477, #479 and #481 are now encoded as regression tests against the workflows actually observed in completed CI. These cover mixed auth, Local Admin-only, Event Core CRM, Event Core-only, migration/round-robin and mixed manual-lead paths. The test compares specialized workflow identities while excluding the later-added universal engineering gate, which did not exist when those PRs ran. The planner now emits explicit report-only component-to-test-file targets for CI tooling, Local Admin authentication/lead workspace, Event Core authorization/CRM HTTP/repositories and migrations. Full-suite telemetry carries the executed test-file inventory, and aggregation reports target-file presence, missing targets, candidate subset ratio and potential file-count reduction. This is inventory validation and an estimated scope ratio, not proof that the target map has complete dependency recall or that selective execution is safe. The planner measures precision/recall and overcoverage but does not skip, suppress or reroute checks. Mandatory security/authentication, database/schema and integration acceptance remains unchanged.
- The current source-tree observation (run `52807875343`) had 0 new failure identities across all six suite/runtime pairs; Local Admin 48→46 and Event Core 79→71. Single-run median suite times were approximately 2.24s and 6.70s respectively. These are baseline observations, not speedup claims; the broad source-tree unit suites remain baseline-red.
- Dynamic test selection stays disabled until multiple representative vertical slices establish reliable precision/recall, negative coverage tests prove no mandatory suite is lost, and aggregated workflow durations show a material reduction without weakening assurance. No check is skipped by this instrumentation.


## Engineering Efficiency v2 — 2026-12-31

The owner-approved target architecture, rollout gates and repository-cleanup policy live in the [Release Control](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md#engineering-efficiency-v2--owner-approved-2026-12-31). This section is the execution summary; it must not become a second plan.

- Organize CI by five logical responsibilities: PR Gate, Risk-Based Acceptance, Main Regression, Engineering Telemetry and shadow-mode Optimization Engine. Keep separate workflow files when triggers or acceptance boundaries differ; consolidate duplicated implementation through reusable workflows only after exact test-set and trigger equivalence is proven.
- Keep the path planner observation-only. Unknown or unclassified paths use the full applicable checks. Do not enable selective execution until the Release Control's historical replay, 100% mandatory-check recall, zero missed L3 and adversarial fail-closed gates are met.
- Do not reduce the three-Node matrix until compatibility evidence supports the exact proposed change. No manually dispatched or rerun Actions where prohibited.
- Measure queue wait, workflow/job duration, wall-clock, runner minutes, planner precision/recall, overcoverage, selected-work and PR open-to-merge lead times separately. Add flaky, rerun, branch-age, rework, escaped-defect, mutation and duplicate-execution metrics only from stable source events; absent evidence is unavailable, not zero.
- Keep the EOE in shadow mode. It may recommend and prepare bounded PRs, but cannot change quality gates, suppress tests, self-approve/merge, close blockers or authorize infrastructure/data access.
- The weekly aggregation workflow now runs `scripts/ci/recommend-engineering-optimizations.mjs` and retains a separate 90-day recommendation artifact. It is a shadow-only evaluator: it reports evidence-qualified review candidates, never edits workflows/tests or changes release decisions.
- Keep one active process authority. Delete pointer-only or superseded documents only after confirming their sole content is preserved and inbound references are updated. Preserve unique decisions, source evidence and historical provenance.
- Branches outside main and relevant open PRs are read-only provenance. Do not bulk-delete branches; verify merged status, unique commits, tags and references first. If deletion is unavailable through the authorized tool, record candidates instead of claiming cleanup.


## Pull-request contract metadata

The repository engineering-contract gate validates PR metadata before other checks. Every PR must contain one concrete value for each field in the PR template: `Release Control item`, `Work start (UTC)`, `Change impact`, `Required checks`, `Baseline/evidence`, `Existing branch/PR reuse` and `Exceptions`.

- Record Work start as a valid UTC ISO-8601 timestamp no later than PR creation. Do not backdate work to make a field pass.
- Use `DOCS_ONLY` only when every changed path is documentation/process documentation. State `NOT_APPLICABLE:` with a reason for executable checks that genuinely do not apply; the engineering contract gate itself still runs.
- Functional changes declare all impact tiers returned by changed-path classification, including L0/L1 and any required L2/L3. Identify the exact checks; use `AUTHORED_NOT_RUN` for checks not yet executed, never imply they passed.
- Baseline/evidence includes the exact full base SHA or `NOT_APPLICABLE:` with a concrete reason. Branch/PR reuse starts with `checked`, `none` or `not applicable`.
- A failed metadata gate is a real blocker. Correct the PR body, then make a meaningful synchronization update if the platform does not emit a new validation event for a metadata-only edit. Never rerun Actions manually where Release Control prohibits it.


## CI topology consolidation procedure

The active workflow inventory and current consolidation decision are recorded in the single Release Control. This section defines how to validate and implement the next step; it is not a second roadmap.

For each workflow, capture: event and branch filters; changed-path filters; job IDs and display names; exact test commands and discovered test files; Node/OS/PostgreSQL/browser versions; service and role topology; artifacts and structured report identities; and whether the check is a required merge/release signal or advisory telemetry.

A candidate duplicate is removable only when the exact tested behavior is equivalent across command, suite inventory, runtime, database role, browser coverage, fixtures, report completeness and failure semantics. Shared path filters, similar job labels or overlapping test filenames are insufficient. Preserve separate checks where they cover different runtime or security boundaries.

Before changing triggers or job topology:
1. Build the workflow → path → job → command/test → runtime/fixture → artifact/check mapping from the workflow files and recent exact-head runs.
2. Replay representative historical PRs by change class in shadow mode; compare planned versus actual workflow/job/test identities.
3. Prove 100% recall for mandatory jobs and zero missed L3; unknown or unmapped paths must select the full conservative fallback.
4. Quantify duplicate execution, queue wait, wall-clock duration and runner minutes across comparable cohorts. Do not claim savings from a single sample or from job-count reduction alone.
5. Make one bounded topology change in one PR, retain the previous aggregate check contract, and compare exact-head results with the baseline.
6. Revert if any required job is omitted, report inventories become incomplete, failure identity coverage changes unexpectedly, or measured savings are not established.

The optimizer remains advisory. It cannot alter workflow files, tests, required checks, release gates, branch protection or release status. No selective skipping or matrix reduction is authorized by a recommendation alone.

# KEY OS — developer feedback loop

**Status:** SPECIALIST REFERENCE; the concise [Engineering Guide](KEY_OS_ENGINEERING_GUIDE.md) is the default operational standard.  
**Scope:** detailed local fast-feedback commands, CI topology and diagnostic implementation for the canonical Event Core server and Local Admin source tree. Read only when changing or operating this tooling; it does not create a second backlog or alter product acceptance.

## Reproducible workspace

Open the repository in GitHub Codespaces or VS Code Dev Containers. The root `.devcontainer/` definition selects Node.js 24 and installs the native build prerequisites used by the locked Event Core dependencies.

The post-create step runs `npm ci` independently in these three projects:

- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server`
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin`

Each project retains its own lockfile and dependency boundary. There is intentionally no synthetic root package.json or shared dependency tree.

## Fast feedback commands

Run from the repository root after workspace dependencies have been installed:

```bash
bash scripts/dev/test-fast.sh crm
bash scripts/dev/test-fast.sh provisioning
bash scripts/dev/test-fast.sh all
```

The `all` scope runs CRM UI/BFF contracts and employee provisioning contracts concurrently. Each lane reports its own output and exit status. A failing lane makes the combined command fail.

The CRM lane mirrors the focused test commands in the CI workflow. The provisioning lane mirrors the focused credential lifecycle, repository, schema, runtime and password-policy tests. The CI workflow first classifies changed paths: Local Admin-only changes select the CRM lane; Event Core server changes select both CRM and provisioning because they can affect the protected API contract; developer-tooling changes select both lanes plus configuration validation. Unknown paths or diff-detection errors fail safe by selecting every fast lane.

## What fast feedback does not prove

The fast runner does not replace:

- PostgreSQL 16 acceptance against a fresh disposable `keyos_test` database;
- Chromium browser journeys;
- the full Event Core and Local Admin test suites;
- Node-version compatibility outside the version used locally;
- security review or product/user acceptance.

Those remain separate CI/release gates. Never point destructive acceptance tests at a shared, production or real-data database. The Event Core safety guard requires the exact disposable database/user and verifies the live PostgreSQL server before running.

## CI topology

`.github/workflows/key-os-fast-feedback.yml` runs the CRM and provisioning lanes independently across Node 22, 24 and 26, with fail-fast disabled. A separate Node 24 job executes the combined `all` scope to verify that both lanes really run concurrently and that a failure in either lane fails the combined command. This provides an early result while the broader source-tree workflow continues its full regression matrix. The developer-container job validates the JSON and shell setup files; it does not claim that a Codespaces image was actually built.

A green fast lane is a focused signal, not a release approval. The full workflow and exact Release Control acceptance criteria remain authoritative.

## Automatic CI failure analysis

When the full source-tree baseline fails, the `failure-analysis` job retrieves the three Node-version diagnostic artifacts from that same workflow run using the GitHub Actions API. It publishes a compact Markdown report as both a job summary and a 14-day artifact.

The analyzer supports both Node test-runner TAP output and the spec reporter used by newer Node versions. It extracts test totals, failing test names, source locations and error signatures; groups repeated signatures; and retains the Node-version artifact label so version-specific regressions remain distinguishable.

Input is bounded per log: files up to 10 MiB are read in full; larger files are sampled from the first 8 MiB and last 2 MiB, with the report marking the input as bounded. Artifact ZIP paths are checked before extraction. If artifacts are unavailable, the report explicitly says that evidence is incomplete rather than treating missing logs as passing tests.

Failure clusters are triage hints, not automatic root-cause decisions. The report never edits source, skips tests, suppresses failures or changes release gates. Always inspect the original job step before making a code change.

## Historical detailed engineering delivery guidance

The concise Engineering Guide now owns the current operating rules. The detailed guidance below is retained as supporting rationale and implementation detail; do not treat it as a second mandatory policy source. It does not create a second backlog or weaken product/release gates.

### Delivery objectives

Optimize end-to-end lead time from defect/change detection to verified result, not typing speed. Prefer early, cheap, high-signal feedback; preserve deterministic evidence and full regression coverage. Serial execution is the default; parallelize only with actual independent capacity, stable contracts, disjoint ownership and isolated resources. Spend deeper analysis effort on high-risk or ambiguous changes (authentication, provisioning, authorization, migrations, transactionality, data integrity and security), not on trivial edits.

### Test and verification tiers

1. **L0 — static/local preflight:** syntax, configuration/schema validation, lint/format checks where configured, shell validation and diff/safety checks. Run after each relevant edit.
2. **L1 — focused tests:** unit and contract tests selected from changed modules and their consumers. Run after every code change.
3. **L2 — integration acceptance:** HTTP/BFF, PostgreSQL, browser and cross-module tests for affected boundaries. Mandatory for changes crossing those boundaries; critical security/data paths require negative-path and integrity coverage.
4. **L3 — full regression:** complete Event Core and Local Admin suites, supported Node matrix (22/24/26), browser and required acceptance lanes at release gates and scheduled/control checkpoints. L3 is never deleted, weakened, skipped, filtered or quarantined to obtain a green result.

Test Impact Analysis may select L0–L2 for routine iteration only when dependency classification is complete and fail-safe. Unknown paths, classifier errors, workflow/config changes, shared contracts and uncertain impact must expand to all relevant lanes. Critical-path rules override narrow selection. A focused pass is not full-suite or release acceptance.

### Parallel execution and isolation

Run independent test lanes concurrently (target ceiling: 10 independent lanes, subject to available resources and safe isolation). Parallelism is allowed only with isolated databases/schemas, unique fixtures and identities, separate temp paths/ports/processes, and deterministic cleanup. Never parallelize destructive tests against shared state. Preserve each lane's exit status and exact commit SHA. Fail-fast stays disabled for independent diagnostic lanes when collecting all failures is more useful than stopping at the first one.

### CI topology and queue discipline

Reuse the existing fast-feedback workflow, impact classifier, combined parallel runner, source-tree CI and failure-analysis job before creating new tooling. Audit overlapping workflows for duplicate execution; deduplicate repeated work only when the same required assurance remains represented by a named required gate or reusable workflow. Do not remove independent security, PostgreSQL, browser, Node compatibility or full-regression coverage.

Use concurrency cancellation only for superseded, non-authoritative fast runs where a newer commit provides the same signal. Do not cancel the only full-regression/release evidence run or any run needed to preserve a gate result. Do not manually dispatch Actions or create commits solely to trigger CI. If Actions are unavailable/queued, continue safe local/static work and report the wait as an infrastructure constraint, not a product test result.

### Failure diagnosis and repair

Classify every failure before editing: PRODUCT_DEFECT, TEST_DEFECT, INFRASTRUCTURE_DEFECT, CONTRACT_MISMATCH or UNKNOWN. Use the existing Failure Analyzer as a triage aid: compare exact-run artifacts, group signatures, identify the first failing step and source location, and link to original logs. Clusters are hypotheses, not root-cause proof. Reproduce the smallest failure, state competing hypotheses, change the narrowest responsible layer, then run focused, adjacent and risk-based integration tests. After two unsuccessful diagnostic iterations, stop speculative edits and perform a dedicated root-cause analysis. Every fixed bug receives a regression test unless a documented technical reason makes that impossible.

### Change and review discipline

Keep changes small, coherent and independently attributable. Avoid combining unrelated product, migration, test-infrastructure and documentation changes. Before editing, inspect current source, relevant tests, exact PR head and overlapping work; reuse completed evidence instead of repeating audits. Do not modify main, merge a PR, or change owner/business/security policy without the required authorization.

### Evidence, metrics and context retention

For each bounded change record: problem/classification, root cause, paths, commit SHA, focused and integration checks actually run, exact results, unverified gates, blocker and one next action in the existing Release Control. Tests not run remain AUTHORED_NOT_RUN/NOT_RUN; a missing job/log is not PASS. Preserve old broad-suite failures as a baseline until resolved; never relabel them as new regressions without comparison.

Measure at least: queue wait, workflow/job duration, time to first useful failure, diagnosis time, fix-to-focused-pass time, fix-to-integration-pass time, rerun count, duplicate execution, failure recurrence and change failure rate. Establish a baseline before setting hard SLOs. Initial working targets (not guarantees): fast feedback p50 ≤5 minutes; typical defect classification/diagnosis ≤10 minutes; focused verification p50 ≤10 minutes. Revisit targets using observed data.

### Implementation sequence

A. Baseline workflow/job timings and duplicate test execution. B. Improve analyzer output and failure classification. C. Isolate parallel PostgreSQL/browser lanes and scale safe concurrency. D. Extend and validate dependency-to-test mapping, including fail-safe unknown handling. E. Automate evidence capture into the existing Release Control and report delivery metrics. Product MVP work continues in parallel; process optimization must not become a new open-ended project.

### Current repository capability boundary

Already present at this review: scripts/dev/test-fast.sh, scripts/dev/detect-test-impact.mjs, scripts/dev/test-impact.test.mjs, scripts/dev/analyze-test-diagnostics.mjs, scripts/dev/analyze-test-diagnostics.test.mjs, scripts/dev/collect-ci-diagnostics.sh, .github/workflows/key-os-fast-feedback.yml, source-tree CI and its failure-analysis lane. These provide focused CRM/provisioning lanes, changed-path classification, a combined parallel fast runner and bounded artifact analysis. Their presence does not prove complete dependency coverage, isolated parallel PostgreSQL capacity, queue optimization, metrics collection or automatic Release Control updates. Validate each gap before adding a replacement; do not duplicate existing scripts/workflows.

## Risk-first differential review (donor skill methodology adapted)

Before reviewing a change, classify risk by behavior and data sensitivity, not diff size. Treat authentication, session lifecycle, authorization, cryptography, secrets, financial/value movement, external calls, file access, migrations, data export and validation removal as HIGH risk until evidence supports a lower classification.

For HIGH-risk changes, the review must:
1. Pin base and head SHAs and inspect the exact diff plus relevant history/blame.
2. Identify changed invariants, entry points, callers, trust boundaries and transitive blast radius.
3. Trace attacker-controlled data and sensitive data through the changed paths.
4. Map changed behavior to positive, negative, boundary and regression tests; record missing coverage.
5. Consider concrete abuse paths and failure modes, not only style or intended behavior.
6. Have an independent review pass where the runtime supports it; otherwise perform a separate adversarial pass and clearly state that it is not an independent reviewer.
7. Record findings with path/line, evidence, severity, confidence, exploit/precondition and remediation.

A clean diff review is not proof of correctness. A review without access to required files, history or runtime evidence must state its coverage limits.

## Post-patch proof for security and integrity fixes

For high-risk fixes, pin an immutable baseline and patched revision. Where feasible, preserve a reproducible baseline failure, verify the patched behavior, and confirm the same regression is detected again on a fully reverted patch. Also test root-cause variants and behavior that must remain unchanged. Keep raw logs, exact commands, test IDs, SHAs and artifact manifests outside the tracked target tree when required.

Do not execute untrusted repository code, PoCs or test commands without authorization and isolation. This protocol supplements, not replaces, L0–L3 and the required CI gates. A three-arm proof is not mandatory for every comment/UI-only change; apply it proportionately to security, auth, finance, migration and data-integrity risks.

## Dependency and donor supply-chain review

Before adding or upgrading a third-party dependency or donor component:
- inventory direct and transitive versions from the actual supported lockfiles;
- check version-matched advisories and upstream maintenance/archive status;
- inspect license, publisher/provenance signals and install-time scripts;
- identify unsupported lockfile/ecosystem coverage explicitly;
- distinguish measured-clean, measured-flagged and unassessable results;
- never treat missing data as a clean result;
- record the exact revision and evidence in the Donor Evaluation Register.

Do not infer dependency health from stars, download counts, search snippets or memory. If the selected audit method cannot parse a lockfile used by this repository, report the gap and use a compatible scanner rather than silently skipping it.

## External skill use

If external skill use is justified by an active-task gap, consult Skills Governance before importing or installing it. Skills may contribute review methods and checklists, but their tool requirements, license, source provenance and runtime compatibility must be verified. Claude-specific dynamic workflows are not assumed to run in this ChatGPT/GitHub connector environment. Port useful concepts into first-party procedures rather than claiming unsupported installation or activation.



## Owner-approved execution refinements — 2026-12-26

Historical execution refinements from 2026-12-26. Apply only where consistent with the current Engineering Guide and Release Control; superseded parallelism limits above are not active policy. These notes do not weaken L0–L3 gates or authorize product changes.

### Workstream parallelism

- Serial execution is the default. Do not target a number of workstreams or test lanes. Parallel implementation/tests are justified only with real independent execution capacity, stable contracts, disjoint file ownership and isolated databases, fixtures, ports, services and filesystems.
- Parallel read-only retrieval/analysis is acceptable when it reduces elapsed time. Parallel tool calls are not independent agents. One integrator owns contracts, integration, evidence and Release Control.
- If isolation is uncertain or the work shares mutable state, serialize it. Preserve per-run logs, exit codes, exact SHA and cleanup evidence for any justified concurrent test execution.

### Contract-first acceptance

Before adding or extending a mock, fixture or browser scenario, trace the real production path from UI through BFF/proxy and Event Core authorization to repository and PostgreSQL. Derive fixture routes, payloads, response fields, permission behavior and selectors from that contract. A fake upstream can prove browser behavior only at the mocked boundary; it cannot prove real API wiring or persistence. Label evidence precisely and add real HTTP/PostgreSQL acceptance for critical persistence and authorization paths.

### Local feedback and CI division

Use the existing Dev Container and scripts/dev/test-fast.sh as the first local feedback path when the environment is available. Run L0/L1 after relevant edits, then affected L2 acceptance; preserve L3 full regression and exact-head GitHub Actions evidence at release/control points. Local green is not GitHub CI green, and focused green is not full-suite green. Do not create commits solely to trigger workflows or duplicate assurance already provided by existing lanes.

### Failure and review discipline

Classify failures before editing; reproduce the smallest failing case; inspect the original log and exact diff; fix the narrowest responsible layer. After two unsuccessful diagnostic iterations, stop speculative changes and perform root-cause analysis. Before integration, review the complete diff for accidental fixture-only implementations, invented contracts, duplicate CSS/rules, untracked files, secret leakage and unrelated scope. Every accepted fix needs a regression proof proportionate to risk.

### Measurement

Record task start and accepted completion, local feedback duration, CI queue/execution duration, first-pass result, reruns, diagnosis/fix time, rework and escaped defects. Compare like-for-like vertical slices. No speedup target is considered achieved without observed data; never optimize throughput by reducing coverage, negative-path assertions or release gates.

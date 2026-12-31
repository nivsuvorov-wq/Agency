# CI failure reports and deterministic comparison

The committed source-tree workflow emits compact JSONL failure reports for the Local Admin and Event Core server `node:test` suites on each supported Node runtime. Reports contain only failed-test identities, source locations, sanitized error summaries/stacks, run/job/runtime metadata, including both the source branch head SHA and exact tested commit/PR merge SHA, and final test counts. Passing-test names and full runner logs are not uploaded. Artifacts are retained for 30 days.

## Artifacts

Each source-tree run can produce six artifacts:

- `ci-test-report-local-admin-22.23.4`, `ci-test-report-local-admin-24`, `ci-test-report-local-admin-26`
- `ci-test-report-event-core-22.23.4`, `ci-test-report-event-core-24`, `ci-test-report-event-core-26`

A dedicated validation job downloads the six artifacts from the same workflow run and verifies exact suite/runtime pairing, metadata consistency, final counts and cross-runtime overlap. A missing report, missing final summary, cancelled test, duplicate/ambiguous identity, or count mismatch is incomplete evidence; it is never interpreted as zero failures. The validation job does not convert test failures into a passing test result.

## Compare two exact runs

Download all six artifacts from the candidate run into one directory and all six from the baseline run into another. Preserve the artifact subdirectories; the comparator searches recursively.

```sh
node scripts/ci/compare-test-reports.mjs validate ./candidate-reports
node scripts/ci/compare-test-reports.mjs ./candidate-reports ./baseline-reports
```

The comparator pairs reports by workflow file/name, job key/name, suite and runtime label. It accepts a patch-version difference only when the runtime label is a major-only label (for example `26`) and both reports share the same Node major and minor. Exact-version labels (for example `22.23.4`) still require an exact `process.version` match; major/minor drift is rejected. Reports retain both the source head SHA and tested SHA (for pull requests, the merge commit), so the tested code state is unambiguous. The workflow runs report-set validation automatically. It rejects mismatched jobs/runtimes, missing or duplicate reports, incomplete reports, same-run/same-SHA comparisons, and candidate run IDs that are not later than the baseline. It does not pair by list order or infer identity from a test title alone.

For patch-version drift, the comparator still treats any candidate-only failure identity as new (and the command exits non-zero). Baseline-only identities are placed in `unverifiedCleared`, not `cleared`, because a patch change alone cannot prove a fix. The result is marked `compared_with_runtime_patch_drift`. Such pairs are valid only for conservative failure-identity regression; they are not exact-runtime performance samples and must not feed EOE duration/flaky comparability. Exact Node versions remain required for performance trends.

Output includes new, persistent, and cleared failures for exact-version pairs, plus unverified-cleared identities for patch-drift pairs, and cross-runtime intersection, union, partial overlap, and runtime-only failures for both runs. Exit codes: `0` no new failures; `1` at least one new failure; `2` incomplete, ambiguous, or mismatched evidence.

The reports are scoped to the two unit/contract suites named above. PostgreSQL acceptance, browser acceptance, build checks, and non-`node:test` regression scripts remain represented by their existing workflow job/step results; this report format does not replace those gates.


The Node test reporter also emits a privacy-minimized inventory of test file paths observed in each full-suite run. This inventory is carried into workflow telemetry to support report-only test-target coverage analysis. Older reports without file inventory remain readable for baseline failure comparisons; they are marked as legacy/inventory-unavailable rather than treated as complete file-level evidence.


## Focused lead-assignment overlap telemetry

The lead-assignment unit suite is invoked by both the first-CRM-cycle integration workflow and the standalone lead-assignment workflow. Both invocations emit the same privacy-minimized JSONL report contract under `ci-test-report-lead-assignment-*`: source/tested SHA, event/run/job/runtime metadata, hashed test identities and a complete test-file inventory. Passing test names and runner logs are not uploaded. The workflow-run metrics collector consumes these reports and marks either workflow's report coverage incomplete when its expected report is absent. This instrumentation measures repeated suite inventories; it does not authorize removal of either workflow or its PostgreSQL acceptance boundary.

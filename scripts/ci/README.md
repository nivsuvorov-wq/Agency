# CI failure reports and deterministic comparison

The committed source-tree workflow emits compact JSONL failure reports for the Local Admin and Event Core server `node:test` suites on each supported Node runtime. Reports contain only failed-test identities, source locations, sanitized error summaries/stacks, run/job/runtime metadata, and final test counts. Passing-test names and full runner logs are not uploaded. Artifacts are retained for 30 days.

## Artifacts

Each source-tree run can produce six artifacts:

- `ci-test-report-local-admin-22.23.4`, `ci-test-report-local-admin-24`, `ci-test-report-local-admin-26`
- `ci-test-report-event-core-22.23.4`, `ci-test-report-event-core-24`, `ci-test-report-event-core-26`

A missing report, missing final summary, cancelled test, duplicate/ambiguous identity, or count mismatch is incomplete evidence; it is never interpreted as zero failures.

## Compare two exact runs

Download all six artifacts from the candidate run into one directory and all six from the baseline run into another. Preserve the artifact subdirectories; the comparator searches recursively.

```sh
node scripts/ci/compare-test-reports.mjs ./candidate-reports ./baseline-reports
```

The comparator pairs reports by workflow file/name, event, ref, job key/name, suite, runtime label, and exact `process.version`. It rejects mismatched jobs/runtimes, missing or duplicate reports, incomplete reports, same-run/same-SHA comparisons, and candidate run IDs that are not later than the baseline. It does not pair by list order or infer identity from a test title alone.

Output includes new, persistent, and cleared failures for each exact suite/runtime pair, plus cross-runtime intersection, union, partial overlap, and runtime-only failures for both runs. Exit codes: `0` no new failures; `1` at least one new failure; `2` incomplete, ambiguous, or mismatched evidence.

The reports are scoped to the two unit/contract suites named above. PostgreSQL acceptance, browser acceptance, build checks, and non-`node:test` regression scripts remain represented by their existing workflow job/step results; this report format does not replace those gates.

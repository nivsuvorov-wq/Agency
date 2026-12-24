# Changelog

> **Current status (2026-12-24):** repository visibility is `PUBLIC`; product status is `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Historical visibility labels and file counts below describe earlier snapshots only. The current tree snapshot is 917 tracked files (559 candidate, 252 docs, 30 archive, 36 spikes, 12 internal release files); see the current source manifest and Repository Cleanup Inventory for authoritative counts.

## Unreleased
- Establish private repository foundation and working conventions.
- Add repository map, security defaults and source-package provenance notes.
- Preserve KEY OS release boundary as INTERNAL_ONLY.
- Harden Event Core voice provider responses with streamed size limits, cancellation, timeout/configuration guards and bounded process-local limiting.
- Remove forced test-process exit so Event Core/server tests must shut down naturally.
- Add MVP readiness and code-health audit; preserve the INTERNAL_ONLY release boundary.
- Reconcile candidate snapshot documentation with the current Event Core / Local Admin ownership boundary and later PostgreSQL 16 CI evidence.
- Align candidate package and lockfile Node engine declarations at `>=22`; refresh and verify the lockfile integrity manifest.

- Audit the complete main tree inventory (905 tracked files) and add a current source/wiring catalog plus machine-readable manifest for the 2026-12-14 main snapshot.
- Refresh root README, repository index, agent instructions, Local Admin README/manifest and technical status; mark pre-integration source baselines as historical.
- Record the current BFF catalogue routing gap and distinguish mounted source from modules that are present but not runtime-wired.
- Correct the inventory to 905 tracked files (241 docs, 556 candidate files, 7 workflows plus the PR template) and record the 15 automatic checks that failed before runner/steps started; no code-test result is inferred.

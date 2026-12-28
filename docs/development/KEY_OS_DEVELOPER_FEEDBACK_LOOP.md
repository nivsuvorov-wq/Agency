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

## Policy authority

Current execution, risk-based test selection, parallelism, CI diagnosis, security review, skills use and measurement are defined only by the [Engineering Guide](KEY_OS_ENGINEERING_GUIDE.md) and the active [Release Control](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). Older delivery recipes were removed from this specialist reference because they duplicated or contradicted current policy. Consult the task-specific security/contract documents when the active change requires deeper review.

This file documents the existing developer-tooling surface; it does not authorize new workflows, extra test lanes, Actions reruns, infrastructure or product scope.

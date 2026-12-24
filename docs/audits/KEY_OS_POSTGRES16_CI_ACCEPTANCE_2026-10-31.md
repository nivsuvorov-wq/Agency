# KEY OS — PostgreSQL 16 CI acceptance evidence

**Recorded:** 2026-10-31  
**Workflow run:** [#28](https://github.com/nivsuvorov-wq/Agency/actions/runs/41144097150)  
**Commit:** `a35e39b548021daf5677860d14a29270c037e001`  
**Status:** `INTERNAL_ONLY` — this evidence is not production approval.

## Result

All three jobs completed successfully:

| Job | Result | Evidence |
|---|---:|---|
| Static, unit tests and build | PASS | Local Admin 58 passed / 2 skipped in baseline suite; Event Core 69 passed / 0 skipped; build integrity PASS |
| Local Admin PostgreSQL 16 acceptance | PASS | Fail-closed runner completed against isolated PostgreSQL 16; migration and rollback checks passed |
| Event Core PostgreSQL 16 acceptance | PASS | Preflight confirmed PostgreSQL 16, database `keyos_test`, loopback `127.0.0.1`, empty `public`; acceptance PASS |

Local Admin baseline also ran two PostgreSQL-dependent test groups separately: 8/8 and 8/8 passed. The two skipped cases in its ordinary baseline suite are not counted as acceptance passes; the live PostgreSQL job is the evidence for those DB checks.

Event Core regression suite: 69 tests, 69 passed, 0 failed, 0 skipped. Build output: 524,781 bytes; SHA-256 `fd7a6697be93565d1e57853b274ba38f6cb8a737e46a54fe1405f60fa31183e9`; component and release integrity PASS.

## Source and normalized candidate integrity

The uploaded source archive was verified before extraction:

- Source archive: `KEY_OS_POSTGRES16_VERTICAL_SLICE_PREP_2026-10-26 (1).zip`
- Source SHA-256: `1bfa83f56df22e3a88212ee39cfd5b9496a520590c94234e3b1e9dbadedd0dbc`

The Event Core PostgreSQL acceptance harness requires three narrowly scoped test fixes. They are maintained in `ci/patches/event-core-postgres-acceptance.patch` and applied in the CI workspace only:
1. Normalize PostgreSQL loopback address using `host(inet_server_addr())`, retaining the strict loopback check.
2. Give UUID and text SQL parameters distinct, explicit bindings in two fixtures.
3. Add a query-capable wrapper to the scoped test pool and always release its connection.

The normalized candidate ZIP was generated after applying this patch and before PostgreSQL acceptance. It was uploaded as a workflow artifact:

- Artifact: `KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED-28`
- Artifact ID: `13020173130`
- Artifact ZIP digest: `sha256:0f3afdb693591d5bc66bd9a50463a82adcefb508171df60155d53b7d7126b2fc`
- Inner normalized source ZIP SHA-256: `537e333c24d141e5a05ed0ddce3ec9637b8d65bc23f23437b052140abeee6740`
- Retention: until 2026-11-13 (14 days from upload)

This is a CI-generated candidate artifact, not yet a canonical replacement for the source ZIP in the repository. The original ZIP remains unchanged. The patch must be merged into the maintained source tree and the source archive re-issued as a versioned candidate before treating it as the canonical baseline.

## Scope and limitations

Proven by this run:
- The two candidate components' isolated unit/build suites pass in the CI environment.
- Both separate PostgreSQL acceptance harnesses can execute successfully on disposable PostgreSQL 16 instances.
- The tested migrations, transaction paths, idempotency/concurrency checks, audit checks and scope-isolation cases included in those harnesses pass.

Not proven:
- The candidate is not yet a unified application/runtime.
- The run does not establish a trusted shared identity/session boundary between Local Admin and Event Core.
- It does not prove deployment, production observability, backup/restore, load/performance, secrets rotation, incident response, data retention, privacy compliance or real-client-data safety.
- It does not approve production migrations, production DB connectivity, or enabling routes.

## Next engineering gates

1. Promote the reviewed acceptance fixes from CI overlay into the candidate source and create a versioned immutable source archive with updated manifest/checksums.
2. Re-run the full CI against that canonical archive without any overlay patch.
3. Complete static security review of authentication/session handling, authorization scope, audit immutability, migrations and error handling.
4. Implement and test the shared trusted principal/session boundary only after the canonical domain and identity ownership decisions are resolved.
5. Build the first integrated synthetic-data vertical slice: external lead ingestion → supervisor visibility/assignment → agent-scoped access → atomic interaction/task/audit → supervisor verification.
6. Keep production blocked until all explicit release gates and owner approval are satisfied.

## Operational warnings

The run emitted upstream Node.js action-runtime deprecation warnings for the current action major versions and a Node `punycode` deprecation warning. They did not fail the jobs, but should be cleaned up in a separate CI maintenance change after verifying supported action versions and compatibility.


## Current-main evidence boundary — 2026-12-24 (G158)

The PASS results above belong exclusively to workflow run #28 and commit `a35e39b548021daf5677860d14a29270c037e001`. They are valid historical evidence for that exact candidate and are not current-main CI, migration-runner, PostgreSQL, browser, or release acceptance.

- Current main has an active manifest sequence 001–025 and a source-present migration runner. The current PostgreSQL 16 acceptance harness has a known stale assertion set relative to the 25-entry manifest, documented in `KEY_OS_EVENT_CORE_MIGRATION_RUNNER_2026-12-14.md`; it remains unexecuted and unrepaired.
- Current migration application state is UNKNOWN / NOT VERIFIED. No target database ledger or checksum was inspected.
- Current Node tests, PostgreSQL acceptance, browser/E2E, GitHub Actions, production runtime and deployment remain NOT_RUN / NOT_ACCESSED unless a separate exact-SHA record is added to Release Control.
- **Disposition: KEEP** the historical run evidence. Do not reuse its PASS status as a current gate result or rerun/repair the current harness without explicit owner authorization.

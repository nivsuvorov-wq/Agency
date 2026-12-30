<!-- Current main reconciliation — 2026-12-31: this directory is the preserved source workspace integrated into main. For current repository/product status use the root README and the single Release Control. The dated implementation catalog and archived Repository Status are historical provenance only. -->

# KEY OS — Unified Integration Candidate

**Created:** 2026-10-25  
**Repository visibility:** `PUBLIC`  
**Product status:** `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`  
**Purpose:** preserved source workspace for the Event Core and Local Admin application candidates.

## Current safety and architecture boundary

This directory is a preserved candidate source workspace, not a unified production deployment and not approved for real client or employee data.

The current owner-approved architecture decision supersedes the original 2026-10-25 integration proposal:

- **Event Core is the sole canonical CRM backend, API and persistence owner.**
- **Local Admin is client/interface-only** and must not maintain an independent CRM write backend or source of truth.
- The two application snapshots remain separate; this does not mean a single deployable runtime already exists.
- Current Event Core `server.mjs` composes employee login and first-slice CRM runtimes over the canonical PostgreSQL pool and injects their handlers into the HTTP server. The reserved MFA route seam is mounted but returns `mfa_deferred`; MFA is deferred for all first-slice roles.
- This is source-level composition only. It does not establish that the server was started, that protected browser/HTTP/PostgreSQL acceptance passed, or that the system is approved for production.
- Local Admin's JSON server and its PostgreSQL/authentication design artifacts are not the canonical CRM backend. Its local JSON mode is a synthetic-data-only development harness.

See the [root README](../../../README.md), the authoritative [Release Control](../../../docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md), the [historical main implementation catalog](../../../docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md), and the [archived Repository Status snapshot](../../../docs/architecture/archive/REPOSITORY_STATUS_2026-12-24.md), [MVP readiness and code health audit](../../../docs/audits/KEY_OS_MVP_READINESS_AND_CODE_HEALTH_AUDIT_2026-11-01.md), and the [architecture decision register](../../../docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md).

## Current verification status

The original `BRANCH_MANIFEST.json` records an **October 26, 2026 snapshot**. Its PostgreSQL acceptance field describes that historical environment and must not be read as the current repository status.

A recorded main-branch source-tree CI run [#41285356326](https://github.com/nivsuvorov-wq/Agency/actions/runs/41285356326) completed 12/12 jobs on the Node 22.23.4, 24.x and 26.x matrix (2026-11-01). This is historical evidence for the exact commit and jobs in that run, not a claim that current main has been freshly tested or that the product is production-ready.

Candidate Local Admin and Event Core server package metadata declare Node `>=22`; their lockfile root metadata is synchronized with those package manifests. The root Event Core UI package separately pins TypeScript `5.6.3`. These package declarations do not establish that every optional runtime provider dependency is installed or provisioned.

## Directory layout

- `apps/event-core/` — Event Core candidate UI, Node.js server, PostgreSQL repository, SQL migrations and tests.
- `apps/local-admin/` — Local Admin localhost UI/BFF prototype and separate draft PostgreSQL artifacts.
- `docs/` — historical candidate design, audit and acceptance documents; check dates and current decision records before relying on them.
- `BRANCH_MANIFEST.json` — original source archive and candidate file-tree hashes plus a pointer to later verification.
- `scripts/verify-baselines.sh` — original snapshot verification script; it is not a replacement for the current root CI.

## What must not be inferred

- A passing test suite does not mean the CRM lifecycle is complete.
- PostgreSQL acceptance does not mean production authentication, protected routes or user acceptance are ready.
- A PostgreSQL adapter or migration draft in Local Admin does not make Local Admin a canonical backend.
- Historical organization/tenant wording in original candidate documents does not override the owner-approved single-agency, single-legal-entity scope.
- Prototype UI or localStorage/JSON persistence must not be used with real client PII.
- Presence of a source module, migration or workflow does not prove runtime wiring, migration application or current acceptance.

## Current first CRM MVP direction

The narrow MVP remains a single-agency CRM vertical slice built on Event Core:

1. Trusted employee identity, credentials and server-side sessions.
2. Explicit fail-closed manager/agent action permissions and resource scopes.
3. Collision-safe contact identity with a reviewed normalization and migration/cutover plan.
4. Manager lead assignment and per-open-task handoff with history, idempotency and concurrency protection.
5. Interaction plus follow-up task writes that revalidate current lead ownership in the same transaction.
6. One UI connected to the canonical Event Core API; no parallel Local Admin CRM write path.
7. Synthetic-data end-to-end acceptance, operational controls and a controlled internal pilot.

Assignment, contact-identity and first-cycle integration proofs remain isolated under `spikes/`. PR #54 and #55 merged evidence/source updates, but this did not promote the spike repositories, migrations or routes into the canonical runtime. See Release Control and the current repository status for their exact boundaries.

## Historical note

The initial cross-organization acceptance wording in the original first-slice proposal is superseded. The selected scope is one agency and one legal entity; do not add multi-tenant or cross-organization behavior unless the owner explicitly changes that decision.

This candidate remains an internal product source workspace in a **public repository**. Do not deploy it or enter real client data.


## Candidate evidence files — historical scope clarification (2026-12-24, G164)

Files under evidence/ and the dated TEST_OUTPUT_*.txt / TESTS_INDIVIDUAL_FINAL.txt records are preserved outputs from the 2026-10-23/26 V46.8 candidate workspace, not current-main execution evidence. Their unit/build PASS summaries apply only to the exact candidate snapshot and environment that produced them. POSTGRES16_RUNNER_UNIT_TESTS and POSTGRES16_SAFETY_TESTS are unit/guard tests, not live PostgreSQL acceptance; POSTGRES16_RUNNER_FAIL_CLOSED_CHECK and POSTGRES_ACCEPTANCE_NOT_RUN record deliberate refusal because disposable-target confirmation/connection was absent. The timeout/retry files are partial historical run logs, not current failures or passes. Preserve every file as provenance; do not rerun scripts or overwrite outputs as part of inventory.

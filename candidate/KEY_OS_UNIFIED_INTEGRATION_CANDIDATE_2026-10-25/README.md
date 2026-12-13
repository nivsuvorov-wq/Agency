<!-- Current main baseline notice (2026-12-14): this directory is the preserved source workspace now integrated into main. The active source/runtime status is documented in ../../../docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md. Older claims below about unmounted CRM routes, donor-only catalogue, or historical PR state are superseded by that catalog. INTERNAL_ONLY remains in force. -->

# KEY OS — Unified Integration Candidate

**Created:** 2026-10-25  
**Current release status:** `INTERNAL_ONLY`  
**Purpose:** preserved source workspace for the Event Core and Local Admin application candidates.

## Current safety and architecture boundary

This directory is a preserved candidate snapshot, not a unified production runtime and not approved for real client or employee data.

The current owner-approved architecture decision supersedes the original 2026-10-25 integration proposal:

- **Event Core is the sole canonical CRM backend, API and persistence owner.**
- **Local Admin is client/interface-only** and must not maintain an independent CRM write backend or source of truth.
- The two application snapshots remain separate; this does not mean a single deployable runtime already exists.
- Event Core CRM HTTP routes remain intentionally unmounted. Trusted employee authentication, session lifecycle, action permissions, resource authorization, CSRF/Origin controls and operational release gates are incomplete.
- Local Admin's JSON server and its PostgreSQL/authentication design drafts are not the canonical CRM backend. Its local JSON mode is a synthetic-data-only development harness.

See the current [repository status](../../../docs/architecture/REPOSITORY_STATUS.md), [MVP readiness and code health audit](../../../docs/audits/KEY_OS_MVP_READINESS_AND_CODE_HEALTH_AUDIT_2026-11-01.md), [architecture decision register](../../../docs/architecture/KEY_OS_NATIVE_EMPLOYEE_AUTH_DECISION_2026-10-31.md), and the linked decision records in `docs/architecture/`.

## Current verification status

The original manifest below records an **October 26, 2026 snapshot**. Its PostgreSQL acceptance field accurately describes that historical environment and must not be read as the current repository status.

Subsequent main-branch CI has executed disposable PostgreSQL 16 acceptance for Event Core and Local Admin and passed the current source-tree workflow on Node 22.23.4, 24.x and 26.x. The latest recorded post-merge source run is [#41285356326](https://github.com/nivsuvorov-wq/Agency/actions/runs/41285356326), 12/12 jobs successful (2026-11-01). Candidate Local Admin and Event Core server package metadata now declare Node `>=22`, matching the verified Node 22.23.4, 24.x and 26.x matrix; their lockfile root metadata and SHA-256 manifest are synchronized. This proves only the checks run by that workflow; it is not production/security certification, full user acceptance or authorization to deploy.

## Directory layout

- `apps/event-core/` — Event Core candidate UI, Node.js server, PostgreSQL repository, SQL migrations and tests.
- `apps/local-admin/` — Local Admin localhost UI/API prototype and separate draft PostgreSQL artifacts.
- `docs/` — historical candidate design, audit and acceptance documents; check dates and current decision records before relying on them.
- `BRANCH_MANIFEST.json` — original source archive and candidate file-tree hashes plus a pointer to later verification.
- `scripts/verify-baselines.sh` — original snapshot verification script; it is not a replacement for the current root CI.

## What must not be inferred

- A passing test suite does not mean the CRM lifecycle is complete.
- PostgreSQL acceptance does not mean production authentication or protected routes are ready.
- A PostgreSQL adapter or migration draft in Local Admin does not make Local Admin a canonical backend.
- Historical organization/tenant wording in the original candidate documents does not override the owner-approved single-agency, single-legal-entity scope.
- Prototype UI or localStorage/JSON persistence must not be used with real client PII.

## Current first CRM MVP direction

The narrow MVP remains a single-agency CRM vertical slice built on Event Core:

1. Trusted employee identity, credentials and server-side sessions.
2. Explicit fail-closed manager/agent action permissions and resource scopes.
3. Collision-safe contact identity with a reviewed normalization and migration/cutover plan.
4. Manager lead assignment and per-open-task handoff with history, idempotency and concurrency protection.
5. Interaction plus follow-up task writes that revalidate current lead ownership in the same transaction.
6. One UI connected to the canonical Event Core API; no parallel Local Admin CRM write path.
7. Synthetic-data end-to-end acceptance, operational controls and a controlled internal pilot.

The assignment and contact-identity implementations currently exist as isolated technical proofs under draft pull requests, not as canonical runtime features. See PRs #51, #52, #54 and #55 and the current repository status for their precise boundaries.

## Historical note

The initial cross-organization acceptance wording in the original first-slice proposal is superseded. The selected scope is one agency and one legal entity; do not add multi-tenant or cross-organization behavior unless the owner explicitly changes that decision.

This candidate remains `INTERNAL_ONLY` even when CI passes. Do not deploy it or enter real client data.

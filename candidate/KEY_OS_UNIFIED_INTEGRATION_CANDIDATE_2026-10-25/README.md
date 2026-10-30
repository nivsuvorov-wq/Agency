# KEY OS — Unified Integration Candidate

**Created:** 2026-10-25  
**Release status:** `INTERNAL_ONLY`  
**Purpose:** isolated integration workspace for the Local Admin, Event Core CRM UI, and CRM/PostgreSQL backend candidates.

## Safety boundary

This candidate is a workspace assembled from verified local source archives. It is **not** a unified runtime and is **not** approved for real client data. R-01 was addressed in the isolated candidate on 2026-10-26: the live ingress now wires `createLeadRepository(pool)`; PostgreSQL acceptance remains pending. No routes are enabled by this step. No production database is contacted. No source archive was overwritten.

## Layout

- `apps/local-admin/` — Local Admin/backend refactor candidate, including its existing tests and PostgreSQL adapter.
- `apps/event-core/` — Event Core V46.8 candidate, including the CRM server candidate and its existing tests.
- `docs/UNIFICATION_AUDIT_BASELINE.md` — factual component inventory and integration gaps.
- `docs/UNIFIED_DOMAIN_API_CONTRACT_DRAFT.md` — proposed canonical domain/API contract; proposals are not owner-approved decisions.
- `docs/INTEGRATION_GATE_MATRIX.md` — implementation sequence and release gates.
- `BRANCH_MANIFEST.json` — source archive hashes and candidate file-tree hashes.
- `scripts/verify-baselines.sh` — reruns isolated baseline tests and build checks.

## Current architecture decision

Keep both application snapshots separate until identity, canonical entities, role/scope policy, and live PostgreSQL acceptance are proven. The first integration slice must use one PostgreSQL instance and trusted server-side principal resolution; do not use client-supplied user IDs/roles, and do not enable routes with a stub identity provider.

## First vertical slice

1. Ingest a synthetic external lead idempotently.
2. Supervisor sees the lead in the shared PostgreSQL-backed list and can see all leads in the active organization (owner-approved 2026-10-25), including unassigned and other agents’ leads.
3. Supervisor assigns a real active agent UUID in the same organization.
4. Only that agent can read the lead and related contact.
5. Agent records an interaction/result and optional next task atomically with audit.
6. Supervisor sees the updated status and audit event.
7. Negative tests prove cross-agent and cross-organization access is denied.

## How to run

See `docs/INTEGRATION_GATE_MATRIX.md`. This candidate remains `INTERNAL_ONLY` even if its local tests pass.

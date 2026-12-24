# Implementation status — 2026-10-25

## Delivered in this step

- Created isolated candidate workspace with both source snapshots in `apps/local-admin` and `apps/event-core`.
- Preserved the two application trees as separate modules; no mass merge or route activation was attempted.
- Added unified domain/API contract draft, decision register, integration gate matrix, and baseline verification script.
- Rebuilt the Event Core release artifact using its own build script.
- Ran Local Admin and Event Core baseline tests inside the candidate and saved outputs under `evidence/`.

## Verification results

- Local Admin: 57 tests total; 55 passed, 0 failed, 2 skipped. The two PostgreSQL-dependent tests remain unaccepted because no disposable PostgreSQL database was configured.
- Event Core: 62 passed, 0 failed, 0 skipped.
- Event Core build: PASS; release integrity PASS; output size 524,781 bytes; SHA-256 `fd7a6697be93565d1e57853b274ba38f6cb8a737e46a54fe1405f60fa31183e9`.
- No production database was contacted.
- No real client data was used.

## Not delivered yet

- No shared runtime/backend has been activated.
- No CRM route factory has been mounted into a server entrypoint.
- No trusted session adapter has been implemented; doing so requires the real host/session contract.
- No canonical-schema migration has been applied or finalized.
- No PostgreSQL 16 acceptance has been run.
- No browser-level cross-user test has been run.

## Decision

This is an **integration workspace / baseline candidate**, not an integrated CRM MVP. Keep `INTERNAL_ONLY`. The next code change must be the canonical schema + trusted identity boundary and a disposable PostgreSQL vertical slice, after the open policy decisions are approved.


## Owner decision recorded — 2026-10-25

- Manager/supervisor visibility is company-wide **within the active organization**.
- Agents remain restricted to leads assigned to their authenticated user.
- Cross-organization access remains denied regardless of role.
- The Local Admin PostgreSQL repository already applies the organization predicate for manager/admin list and direct reads; agent list/read paths add the assignee predicate. Regression tests have been added to make these rules explicit.
- This decision does not approve the remaining permission matrix, trusted-session integration, live PostgreSQL acceptance, or enabling CRM routes. Release status remains `INTERNAL_ONLY`.


## Follow-up on 2026-10-26 — audit R-01

The isolated candidate now wires the live Event Core ingress to `createLeadRepository(pool)` and adds `server-wiring.test.mjs` as a regression guard. Details: `docs/REMEDIATION_R01_2026-10-26.md`. This does not establish live PostgreSQL compatibility: migration 007 and PostgreSQL acceptance remain unrun; status stays `INTERNAL_ONLY`.


## Follow-up on 2026-10-26 — PostgreSQL 16 acceptance preparation

Added a fail-closed PostgreSQL 16 acceptance runner and six tests for target validation. Event Core server tests now pass 69/69; runner refuses to proceed without explicit destructive-test opt-in. The current execution environment has no PostgreSQL server/container runtime and no local `pg` package, so **live PostgreSQL acceptance was not run**. Details and the reproducible command are in `docs/POSTGRES16_VERTICAL_SLICE_PREPARATION_2026-10-26.md`. No schema was applied, no database was contacted, and no real client data was used. Release remains `INTERNAL_ONLY`.


## Current-main precedence — 2026-12-24 (G162)

This file is a dated 2026-10-25 candidate baseline and its test counts, INTERNAL_ONLY labels, next-step sequence and implementation statements are historical. It is not the current implementation or release tracker. Current repository/product status is PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Use the Main Implementation Catalog for source/wiring, Source Manifest for the dated machine-readable snapshot, Repository Status for current technical reconciliations and Release Control §3C for active work order. Current Node/Actions/PostgreSQL/browser/runtime/deployment acceptance remains NOT_RUN unless exact-SHA evidence is separately recorded. Do not execute this document's old next-step list or apply its historical migrations.

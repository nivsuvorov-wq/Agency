# Integration Gate Matrix — KEY OS Unified Candidate

## Gate 0 — Baseline preservation (this workspace)

- [x] Create isolated workspace; preserve source archives.
- [x] Keep Admin and Event Core in separate application directories.
- [x] Capture original archive SHA-256 values.
- [ ] Re-run both baseline test suites in this candidate and store exact outputs.
- [ ] Re-run Event Core build and verify manifest/release integrity.

**Acceptance:** all runnable baseline tests pass; skipped database tests are explicitly marked not accepted; source archive hashes remain unchanged.

## Gate 1 — Decisions before schema integration

- [ ] Approve canonical table/entity mapping; prohibit parallel duplicate lead/task/audit sources.
- [ ] Approve identity owner and trusted session resolver contract.
- [x] Approve manager scope: all leads in the active organization; agent scope remains assigned leads only.
- [ ] Approve remaining admin/operations permissions.
- [ ] Approve assignment policy and unassigned-lead triage behavior.
- [ ] Approve canonical lead statuses and allowed transitions.
- [ ] Approve contact dedupe/conflict review and PII retention rules.
- [ ] Approve audit fields, readers, and append-only enforcement.

**Acceptance:** explicit decision register signed off by project owner; no implicit business-policy decisions in code.

## Gate 2 — Disposable PostgreSQL 16 acceptance

- [ ] Apply all migrations on a disposable empty database.
- [ ] Verify migration history, repeat-run behavior, and rollback behavior.
- [ ] Run phone-normalization collision preflight; resolve collisions manually before applying uniqueness constraints.
- [ ] Verify external lead idempotency under duplicate/concurrent deliveries.
- [ ] Verify interaction + optional next task + audit are atomic.
- [ ] Verify append-only audit permissions/triggers and runtime DB role grants.
- [ ] Verify two organizations and two agents with positive and negative access tests.

**Acceptance:** every required DB assertion passes against real PostgreSQL 16; no skipped DB test is counted as pass.

## Gate 3 — Backend vertical slice

- [ ] One server entry point and one trusted session boundary.
- [ ] Canonical repositories and scoped query contracts.
- [ ] Supervisor list + real UUID assignment.
- [ ] Agent read/update + interaction/task transaction.
- [ ] Request IDs, idempotency, expected-version conflict behavior, safe errors.
- [ ] No client-supplied actor/role/org trusted by backend.

**Acceptance:** API contract tests and live PostgreSQL tests pass; all cross-scope attempts are denied.

## Gate 4 — UI connection

- [ ] Move only the lead-first workflow from localStorage to server API.
- [ ] Review-before-save for voice-derived notes and fields.
- [ ] Loading/error/empty/stale-version states are usable and tested.
- [ ] No silent fallback to localStorage as a source of truth.
- [ ] Admin and agent screens share server state without duplicate domain stores.

**Acceptance:** browser-level tests show the same lead state in supervisor and agent views after server-confirmed writes.

## Gate 5 — Pilot approval

- [ ] Browser/device QA; microphone and voice provider QA separately gated.
- [ ] Session, CSRF/Origin, cookie, secrets, rate limit, and privacy review.
- [ ] Backup/restore drill and operational runbook.
- [ ] Data retention/deletion/export policy and access audit approved.
- [ ] Incident rollback and pilot stop criteria approved.

**Until every required gate is approved:** `INTERNAL_ONLY`; synthetic data only.

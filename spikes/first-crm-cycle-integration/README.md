# KEY OS first CRM cycle — integration compatibility audit

INTERNAL_ONLY technical integration proof. This directory does not authorize a production migration, route mount, data import, merge, deployment or release.

## Why this exists

PR #51 (transactional lead assignment) and PR #52 (contact identity review) passed isolated PostgreSQL 16 tests. This integration branch composes both isolated proofs with canonical Event Core migrations 001–009 and exercises the canonical interaction writer plus the proposed assignment/contact-review repositories. It does not copy the interaction writer into a second implementation.

## What the PostgreSQL 16 test does

1. Exercises the complete first CRM cycle with synthetic data: provider intake creates an unassigned lead; a manager assigns it; the assigned agent records an interaction and follow-up task; an identical retry returns the same records while a changed payload conflicts; the agent completes the task; a manager then reassigns the lead without transferring the completed task.
2. Creates a uniquely named disposable schema in the explicitly supplied test database.
3. Applies canonical Event Core migrations 001–009 in order.
4. Applies the assignment proof migration and contact-review proof DDL on top of that canonical schema.
5. Confirms the old global phone/email unique indexes remain and the contact proof DDL does not backfill existing contacts.
6. Sends the same synthetic phone/email identity through the new contact-point writer and legacy ingress writer. It confirms that the two paths can resolve the identity to different contact rows while the legacy contact point has not been backfilled.
7. Injects failures at task insertion and task-audit insertion and verifies interaction, task and audit writes all roll back.
8. Changes a task recipient's authoritative role concurrently with a handoff. The command waits for the user-row lock and rejects after the role change commits, without partial lead/task updates. The active-agent eligibility callback is only a test fixture; Issue #48 remains unapproved.
9. Uses PostgreSQL advisory-lock barriers to test both serial orders for the proposed interaction/assignment lock protocol:
   - interaction wins the lead lock; a stale empty task preview conflicts; a fresh preview allows an atomic lead/task handoff;
   - reassignment wins first; the former owner is denied before another interaction/task write.
10. Tests task-status mutation against lead/task handoff in both serial orders:
   - status update wins the task lock; stale handoff preview conflicts; a fresh preview permits lead reassignment while the completed task remains with its previous assignee;
   - handoff wins first; the former assignee's status update rechecks the assignee predicate, returns no resource and writes no audit event.

The contact identity `CONFIRMED GAP` is an expected finding. The interaction/assignment and task-status/handoff checks are positive acceptance assertions against isolated proposals and existing candidate repositories. They do not mean all business policy is approved or the CRM is release-ready.

## Run safely

Use only a disposable PostgreSQL 16 database with synthetic data:

```sh
npm ci --ignore-scripts --no-audit --no-fund
KEY_OS_TEST_DATABASE_URL='postgres://…/disposable_test' \
KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1 PGSSL=disable npm run test:postgres
```

The script refuses to connect unless both the database URL and explicit destructive-test consent are set. It creates and drops only its uniquely named test schema; the operator remains responsible for selecting a disposable database.

## Current boundary

- Canonical Event Core source, SQL migrations, release archive and runtime wiring remain unchanged in this PR.
- The canonical `crm-repository.mjs` is exercised directly; this branch does not maintain a duplicate interaction repository.
- Task status tests instantiate the candidate repository with its narrow `task_assignee` scope and a synthetic `open → completed` transition callback solely to test locking/assignee revalidation. The callback is an acceptance fixture, not an owner-approved D-05 policy or transition graph. This does not authorize route mounting.
- No production database or client data is used.
- Contact normalization policy, migration/backfill, writer cutover and rollback remain open.
- D-03/D-04/D-05, task lifecycle, recipient eligibility, buyer lifecycle, exchange claim and external `responsible_id` gates remain open.
- The tested shared lock protocols require review before any canonical source promotion or route wiring.

## Files under test

- `../../lead-assignment` — PR #51 assignment proof
- `../../contact-identity-review` — PR #52 contact identity proof
- `../src/proposed-crm-repository.mjs` — isolated proposed interaction writer
- `../../../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server` — canonical Event Core schema and task repository


## Current-main status precedence — 2026-12-24 (G161)

This directory remains an isolated integration compatibility proof, not the active Event Core runtime or an approved integration package. Its INTERNAL_ONLY label refers to the proof's intended internal scope, not repository visibility; the repository is PUBLIC and product INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Current main has since integrated native login/CRM HTTP and manager assignment source, but this spike's contact-point schema, test callbacks and proposed lock/recipient policies have not been promoted as a whole. Current source/wiring and open policy gaps are defined by the Implementation Catalog, authorization matrix and Release Control. Preserve the spike and synthetic tests; do not run against real data or mount its repositories.

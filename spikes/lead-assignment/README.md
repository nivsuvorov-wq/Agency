# KEY OS — lead assignment command spike

**Status:** INTERNAL_ONLY / isolated proof / not wired to HTTP or production runtime.

This spike implements the owner-decided lead assignment invariants in an isolated package so they can be exercised against PostgreSQL 16 without modifying the canonical candidate source tree or its checksum-controlled release archive. See [DESIGN.md](./DESIGN.md) for the transaction contract, lock order, concurrency model and integration blockers.

## Included behavior

- Initial assignment of an unassigned lead to an active agent; reason optional.
- Manager-only actor check plus an injected, fail-closed action authorization policy.
- Reassignment requires a non-blank reason and an expected current assignee/version.
- Same-agent assignment is an idempotent no-op with no assignment-history or audit row.
- A real reassignment requires an exact, explicit recipient choice for every currently open task.
- Task-recipient eligibility is injected and mandatory; the spike does not select an unresolved owner policy.
- Lead, task recipient changes, assignment histories, audit events and idempotency receipt commit in one transaction.
- Monotonic lead/task assignment versions and optimistic concurrency.
- Stable sorted actor/recipient row SHARE locks before lead/task locks. SHARE blocks role/active-state changes but remains compatible with foreign-key KEY SHARE locks used by audit writes, avoiding an actor/task lock inversion.
- Legacy `responsible_id` is never read or modified.
- Audit/history payloads contain identifiers and workflow metadata only, never contact PII or task notes.

## Integration blockers before any runtime wiring

- The current CRM interaction/follow-up writer must lock and revalidate the lead's current owner in the same transaction before it creates a task. Otherwise a request that began under the old owner could create a task after reassignment commits.
- Every task/lead mutation that participates in optimistic concurrency must increment the shared row version and follow the same lock-order contract. The current status-transition policy remains gated by Issue #47.
- A lead-scoped repository handoff preview now exists and returns only task ID, executor ID, due date, priority and version. This is a proposed minimum field allowlist; it still needs owner review and a protected HTTP route. No manager task list/detail access is added.
- The host must supply the accepted D-03/D-04 session principal and explicit D-05 action policy. The callbacks in this package are testable seams, not production authorization.
- The task-recipient eligibility callback intentionally has no default. Issue #48 remains open; active-agent-only is not silently selected.
- Legacy `responsible_id` is untouched. External BI/report/export compatibility remains tracked by Issue #45.

## Deliberate boundaries

- No HTTP route, UI, login/session issuance, cookie or CSRF implementation.
- No provider or production identity authority selection.
- No default permission or task-recipient policy. Both are injected and missing policies deny.
- No production migration, deployment, real client data or archive replacement.
- Idempotency receipts are retained indefinitely in this proof; production retention/cleanup policy remains open.
- The package is a technical proof, not an approval to mount the command.

## Run locally

```sh
npm ci
npm test
KEY_OS_TEST_DATABASE_URL=postgres://... KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1 npm run test:postgres
```

The PostgreSQL test refuses to run unless both an explicit disposable database URL and the destructive-test opt-in are supplied.

## Current-main precedence — 2026-12-24 (G161)

This package remains an isolated historical proof and is not itself wired into the canonical runtime. Its INTERNAL_ONLY label describes the proof's scope, not repository visibility; the repository is PUBLIC and product INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Current main separately contains active migration 017 and a manager lead-assignment preview/command route in Event Core, allowlisted by Local Admin BFF. That canonical route does not mean every policy question in this spike is resolved: task-recipient eligibility and task lifecycle remain gated, and assignment acceptance is not established. Use the Implementation Catalog and Release Control for current behavior. Keep the spike for provenance; do not mount or deploy this package.

# KEY OS CRM interaction/task audit candidate import — 2026-10-31

## Status
- Release status: INTERNAL_ONLY
- Branch: `integration/crm-interaction-audit-2026-10-31`
- Base: current main with relational-integrity migration, task visibility, manager lead read, and isolated session proof.
- New versioned ZIP and SHA-256 manifest; earlier archives remain preserved.

## Owner-approved scope reflected
- CRM interaction and follow-up task are lead-linked; the command requires a valid lead belonging to the same contact.
- Initial task creation assigns the task to the acting agent only. Cross-user task delegation is not enabled by this command; manager per-task reassignment is a separate workflow tracked in issue #34.
- Task read visibility is the owner-approved `task assignee OR current responsible agent of linked lead` predicate implemented by PR #35. This read predicate does not grant task mutation rights or unrestricted access to the linked lead/contact/history.
- During a lead reassignment, the manager must choose each open-task recipient individually; no automatic bulk transfer is permitted. The atomic handoff command is not implemented by this candidate.
- Standalone tasks remain excluded from the first-slice scope.
- UUIDs are normalized before identity comparisons and persistence.
- The interaction, follow-up task, and their two audit events are written in one database transaction.

## Atomic audit behavior
- One `interaction.recorded` event and one `task.created` event are appended in the same transaction as the domain writes.
- Audit payloads contain workflow identifiers and bounded metadata only; they exclude free-text notes, outcomes, task titles/descriptions and contact PII.
- A replay is accepted only if the existing interaction/task payload matches exactly and the expected audit pair exists exactly once.
- Same idempotency key with a different payload returns a conflict without writes.
- Missing/duplicate audit events or persisted relationship drift fail closed.
- Failure during either audit append rolls back the interaction, task and any earlier audit append.

## Relational integrity acceptance restored
This candidate keeps migration `009_relational_integrity_constraints.sql` in the disposable PostgreSQL 16 acceptance path. It verifies:
- interaction/task lead and contact relationships;
- identifier-only preflight diagnostics;
- mismatch migration rollback without changing source rows;
- no partial constraints after a failed migration.

## Additional tests
- Unit tests cover transactional order, audit privacy, audit append failure, exact replay, payload conflict, relationship drift, and unapproved cross-user assignment.
- PostgreSQL 16 acceptance exercises audit completeness, unrelated audit events sharing a request ID, partial/corrupt audit state, failure rollback and relational constraints.
- Existing two-agent lead isolation, manager lead read, shared-contact, task visibility, standalone-task exclusion and append-only audit tests remain in the same acceptance suite.

## Boundaries
- Candidate only; no CRM routes are mounted.
- No production data, production migrations, real client PII, deployment or live traffic.
- **D-01 owner-approved:** Event Core is the sole CRM backend/API/persistence owner; Local Admin is client-only. This architecture selection does not make Event Core production-ready or authorize deployment.
- Production login/session lifecycle, CSRF/Origin protection and full permission matrix remain open.
- Task recipient eligibility and manager per-task handoff remain separate open gates; this command does not implement them.
- Phone/email collision warning and manual merge workflow remains tracked in issue #33.

The exact archive SHA-256 is stored in `KEY_OS_CANDIDATE_CRM_AUDIT_2026-10-31.sha256`.

# KEY OS repository contract — PostgreSQL preparation

**Status:** internal design baseline; a PostgreSQL adapter draft now exists, but it is not wired into the HTTP runtime and has not been tested against a live PostgreSQL instance. `INTERNAL_ONLY`.

## Purpose

Keep application use cases independent from storage without pretending that a local JSON snapshot is a database. `KeyOsService` uses entity-specific operations inside a repository transaction. The Local JSON adapter serializes one-process writes; a future PostgreSQL adapter must implement the same observable behavior with SQL and a real transaction.

## Contract used by application services

Read operations:
- `list('leads' | 'tasks' | 'events' | 'audit', options?)`
- `getDashboardSummary()`

Transaction context:
- `getLead(id)` / `getTask(id)`
- `upsertEvent(event)` — atomically inserts or increments a duplicate delivery and returns `{ event, duplicate }`
- `insertLead(lead)` / `insertTask(task)`
- `updateLead(id, expectedVersion, changes)` / `updateTask(id, expectedVersion, changes)`
- `recordAudit(action, entityType, entityId, details)`

Update methods return one of:
- `{ kind: 'not_found' }`
- `{ kind: 'conflict', currentVersion }`
- `{ kind: 'updated', item }`

The application service maps a stale version to HTTP `409 stale_version`; missing `expectedVersion` is `428 expectedVersion_required`. Successful updates increment `version` exactly once. A failed conflict must not create an audit entry.
PATCH requests must contain at least one supported mutable field in addition to `expectedVersion`; a no-op patch returns `422 no_changes` and must not increment the record version or write an audit entry. Request bodies reject unknown fields with `422 unsupported_fields` so typos and unexpected properties are not silently ignored. This strict allowlist applies to the local prototype API contract and should be preserved or deliberately versioned when new fields are introduced.

## Required transaction boundaries in PostgreSQL

1. **Update lead/task:** execute a conditional update using both `id` and `version`; increment the version in SQL; write the audit row in the same transaction. If no row was updated, distinguish not-found from version conflict without allowing a stale write.
2. **Create lead/task:** insert the business row and audit row in one transaction. Task creation must verify the referenced lead within the same organization and rely on a foreign key as a final integrity guard.
3. **Ingest external event:** use a unique constraint on `(organization_id, provider, external_event_id, event_type)`. Insert or increment duplicate-delivery metadata under concurrency-safe SQL semantics; audit must commit or roll back with the event operation.
4. **Any audit failure:** roll back the business mutation. Never commit a business write if its required audit write failed.

## SQL implementation guidance (not yet executed)

For optimistic concurrency, a PostgreSQL update should follow this shape:

```sql
UPDATE leads
SET status = $1,
    version = version + 1,
    updated_at = now()
WHERE id = $2
  AND organization_id = $3
  AND version = $4
RETURNING *;
```

This is illustrative only. The real adapter must use parameterized queries, actor/org scope from authenticated server context, and a transaction that includes the audit insert. If zero rows are returned, query only within the authorized organization to distinguish missing row from stale version; do not reveal another organization's record.

For event idempotency, enforce the unique key in PostgreSQL. A pre-insert `SELECT` alone is insufficient because two requests can race. The implementation should use `INSERT ... ON CONFLICT` or an equivalent transaction-safe approach and test simultaneous duplicate deliveries against a real disposable database.

## Local adapter limitations

- It still clones, mutates, validates, and rewrites the whole JSON document.
- It is suitable only for a single local process with synthetic data.
- It is not safe for multiple processes and does not provide SQL row locks, database constraints, or a durable audit boundary.
- Do not use this adapter as evidence that concurrent PostgreSQL operations work.

## Acceptance tests before PostgreSQL prototype can be considered complete

- Conditional update with matching version increments version once.
- Conditional update with stale version returns conflict, leaves the row unchanged, and writes no audit.
- Unknown ID returns not-found.
- Business mutation and audit insert roll back together if audit insert fails.
- Concurrent duplicate event deliveries produce one ledger row and the correct delivery count.
- Foreign-key and organization constraints reject invalid/cross-organization references.
- Migrations run on an empty database and on an already migrated database without destructive reset.
- Tests execute against a disposable PostgreSQL instance; fakes and static inspection do not satisfy this gate.


## PostgreSQL adapter draft (2026-10-23)

`src/repositories/postgres-repository.mjs` implements the repository operations using a `pg.Pool`-compatible pool, parameterized SQL, an explicit `BEGIN`/`COMMIT`/`ROLLBACK` transaction, organization-scoped reads/writes, conditional version updates, audit inserts in the same transaction, and an atomic `INSERT ... ON CONFLICT DO UPDATE` event delivery operation. The application service now awaits transaction operations so either the local or PostgreSQL adapter can satisfy the contract.

`PostgresRepository` requires trusted `organizationId` and `actorUserId` at construction. Do not source either value from a request body or query string. Shared use requires both to come from a verified session and active organization membership. The adapter draft now enforces role-specific read/write restrictions, but this remains unconnected to the HTTP runtime; see `docs/security/ROLE_AUTHORIZATION_DRAFT.md`. The HTTP server is deliberately still wired only to `LocalJsonRepository`.

The PostgreSQL schema currently models assignees as stable membership user UUIDs. The local demo still has a free-text `assignedTo` field for compatibility; the PostgreSQL adapter rejects non-UUID assignee values other than `Не назначен`. A UI/user-directory mapping and identity/session integration must precede connecting this adapter to the live application.

The migration helper `npm run db:migrate:internal` requires `KEY_DATABASE_URL`, an installed `pg` dependency, and explicit `KEY_ALLOW_INTERNAL_MIGRATIONS=1`. It is guarded against accidental invocation, but this is not a production migration system; never point it at a production database. Migration execution and schema acceptance have not been run in this environment.

Tests for the adapter currently use a fake pool to check transaction rollback and SQL scoping. These tests are contract-level only and do not replace disposable-database tests for actual constraints, concurrent event ingestion, migration repeatability, or PostgreSQL behavior.

## Assignment target role rule (approved 2026-10-23)

The PostgreSQL adapter draft only permits a lead to be assigned or reassigned to a user with an active `agent` membership in the same active organization. Active `manager` and `admin` members may perform assignment operations where authorized, but are not assignment targets under the current rule. Tasks do not have an independent assignee field in the current schema: operational responsibility and agent visibility follow the task's lead. Adding independent task assignment requires a separate schema and product decision. This contract is implemented only in the disconnected PostgreSQL adapter draft, not in the Local JSON runtime.

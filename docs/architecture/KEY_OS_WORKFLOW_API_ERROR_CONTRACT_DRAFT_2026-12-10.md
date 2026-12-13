# KEY OS Workflow API Error Contract — Draft

Status: source-backed contract draft; internal-only. This document describes the existing Event Core workflow API boundary and the compatibility behavior added in this slice. It does not authorize production exposure or define new workflow capabilities.

## Ownership and boundary

- Event Core remains the only canonical workflow API, persistence and authorization boundary.
- Local Admin is a client/presentation surface and must not interpret repository internals as a second API.
- HTTP responses use the existing envelope `{ "error": "<stable-code>" }` for failures and `{ "item": ... }` / `{ "items": ... }` for successful resource operations.
- SQL messages, connection details, stack traces and raw database errors must not be exposed.

## Workflow endpoints and success behavior

| Endpoint | Method | Success |
|---|---|---|
| `/api/crm/automation/workflows` | GET | 200 with `{ items }` |
| `/api/crm/automation/workflows` | POST | 201 for a new definition; 200 for an identical idempotent replay; both return `{ item }` |
| `/api/crm/automation/workflows/:id` | PUT | 200 with `{ item }`; 404 when absent |
| `/api/crm/automation/run` | POST | 200 with `{ result }` |
| `/api/crm/automation/notifications` | GET | 200 with `{ items }` |

POST idempotency is keyed by the existing requestId field. Replays return the original persisted item; reuse with different definition content returns 409. No new idempotency store is introduced.

## Failure mapping

| Condition | HTTP | Public error |
|---|---:|---|
| malformed workflow definition / invalid condition / invalid workflow ID | 400 | repository validation code, e.g. `invalid_workflow_definition` |
| unauthenticated principal | 401 | `unauthorized` |
| inactive/non-manager principal | 403 | `forbidden` |
| missing mutation verifier | 403 | `mutation_protection_not_configured` |
| mutation verifier rejects request | 403 | `mutation_request_rejected` |
| workflow or repository unavailable by configured route | 404 | `not_found` |
| workflow update target absent | 404 | `not_found` |
| idempotency key reused with different content | 409 | `workflow_idempotency_conflict` |
| idempotency conflict followed by no visible prior row | 409 | `workflow_idempotency_record_missing` |
| unexpected repository/database/dependency failure | 503 | `crm_temporarily_unavailable` |

The repository's explicit 400/403/404/409 status and message are mapped by the shared HTTP handler. Unexpected errors are deliberately masked as 503. The public contract does not expose raw PostgreSQL error text.

## Transaction guarantees

- Workflow definition writes and their audit records are committed in the same transaction.
- If the audit write fails, the transaction is rolled back; the definition must not remain committed without its audit record.
- PostgreSQL write errors propagate to the HTTP boundary and are masked there as a generic 503.
- Missing idempotency lookup rows after an insert conflict produce a controlled 409 and rollback, not a dereference error.
- These guarantees require PostgreSQL integration/concurrency acceptance; deterministic mocks alone do not prove database isolation or race behavior.

## Authorization and request integrity

- Trusted principal resolution occurs before route execution.
- Workflow repository operations enforce active manager principal checks.
- Mutating routes require the configured request-integrity verifier before repository calls.
- Current workflow routes do not establish a separate fine-grained workflow action permission model. Do not infer one from manager-role checks.
- A missing verifier or rejected request is a 403; verifier/dependency outages with status 503 are surfaced as service unavailable.
- The API contract remains internal-only while trusted auth, fine-grained authorization decisions and protected route wiring remain incomplete.

## Compatibility and acceptance

- Existing persisted workflow shape and requestId idempotency envelope remain unchanged.
- Identical create replay now returns HTTP 200 instead of 201, reflecting that no new resource was created.
- Error codes are stable identifiers, not user-facing prose. Local Admin should map known codes to localized explanatory messages and preserve unknown codes as generic errors.
- Unit tests should cover success/replay, validation, authorization, request integrity, not-found, conflict, dependency masking and transaction rollback.
- PostgreSQL integration tests must additionally verify atomic audit/write behavior and concurrent idempotent requests.
- Tests added in this slice have not been executed in this environment. No migrations, deployment or production enablement are included.

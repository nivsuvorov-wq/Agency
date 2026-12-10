# KEY OS — Action Executor Contract

## Purpose

This contract defines the authorization envelope and result semantics for a future provider executor. It deliberately does not call external systems. The durable Action Effect repository remains the source of truth for dispatch state.

## Required order

1. Claim the action step using the existing workflow execution queue lease.
2. Persist the immutable action request with `prepareEffect` in a caller-owned PostgreSQL transaction.
3. Persist `prepared -> dispatching` with `beginDispatch` in a second caller-owned transaction. This increments the attempt counter and execution revision.
4. Only after that transaction commits, build the dispatch authorization envelope from the refreshed execution revision, current lease, running step and dispatching effect.
5. The adapter may perform one provider call using the exact pinned adapter identity, immutable request payload and stable effect idempotency key.
6. Persist the adapter result through `recordOutcome` using the current lease and refreshed execution revision.
7. A timeout, connection loss or ambiguous response is `unknown`; it is never converted to `failed` or `not_executed`. Only signed provider reconciliation may resolve it.

## Dispatch authorization

`buildWorkflowActionDispatchCommand` is a pure function. It verifies:
- execution ID/key, running status and exact expected revision;
- lease execution identity, queue job, worker and attempt generation;
- action step is running and matches the effect key;
- effect is already durably `dispatching`, and its attempt count is positive;
- execution registry revision/fingerprint match the immutable snapshot;
- step action type resolves to the same provider/operation as the effect;
- the provider is enabled and its operation has a pinned execution adapter;
- adapter key, version and contract fingerprint match the pinned operation;
- effect request fingerprint recomputes from the persisted payload;
- provider idempotency capability and stable idempotency key match the trusted registry/effect.

The returned envelope contains no database client, signing key or credentials. It contains only the minimum provider identity, request, idempotency key, execution/step/effect identity, registry pin and queue fence needed by the adapter.

## Result semantics

The adapter result is normalized to `succeeded`, `failed` or `unknown`. An unknown result cannot carry a provider reference or response payload that implies a definitive result. A transport exception must be mapped to unknown. The normalizer does not persist results or retry calls.

## Safety boundary

- No second queue or effect ledger is introduced.
- No provider call is made by this contract.
- No automatic retry is authorized. A retry from unknown requires the existing signed, authoritative reconciliation flow and preserves the same idempotency key.
- The adapter must be deployed separately with narrowly scoped credentials and must enforce its pinned adapter contract.
- The database transaction that records `dispatching` must commit before the adapter call; the outcome write must use a fresh lease/revision after the call.
- Exactly-once execution is not claimed. A crash after provider acceptance and before outcome persistence remains an unknown outcome to reconcile.

## Release gates not included here

Provider adapter implementations, credential isolation, worker orchestration, network timeouts/circuit breakers, rate limits, adapter health, dead-letter operations, production tests and deployment are not implemented by this contract.

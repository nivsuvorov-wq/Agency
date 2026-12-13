# KEY OS — Signing Key Management Control Plane

## Scope

This document defines the application-side administrative contract for signing-key lifecycle operations. It is not a KMS implementation and does not store key material.

## Trust boundaries

- The KMS owns key generation, private-key custody, versioning, activation, retirement, revocation, backup and recovery.
- The signer may request signatures only for an exact registry-pinned `keyId + keyVersion`.
- Event Core receives public verification material and lifecycle metadata only.
- The control-plane contract emits an approved command and an audit event. A KMS adapter must execute the command and return metadata matching the exact approved identity and target status.
- Private key bytes, secret aliases and exportable key material are forbidden in command results, application logs, receipts and Event Core persistence.

## Lifecycle

Allowed transitions are `pending -> active`, `pending -> revoked`, `active -> verify_only`, `active -> revoked`, and `verify_only -> revoked`. Revocation is terminal. A revoked key cannot be reactivated; replacement requires a new key ID/version and a new immutable Provider Registry revision.

Every administrative change requires two distinct principals, a reason and a unique change ID. Revocation additionally requires an incident ID. The command carries an expected prior status so the KMS adapter can use compare-and-set semantics and reject stale administration requests.

`verify_only` keys may verify evidence from historical executions while the KMS reports them as non-revoked and within policy. Revocation is an explicit trust break: after revocation, verification fails closed, including for historical evidence. This behavior must be acknowledged in incident response and recovery procedures; the system does not silently reinterpret revoked evidence as valid.

## Recovery

Recovery never restores or reactivates a compromised key. The operator revokes the compromised version, creates a replacement key version, updates the trusted signer configuration, publishes a new Provider Registry revision, and lets new executions pin that revision. Existing executions retain their old identity and remain blocked from reconciliation if their key is revoked. Any manual business recovery must use a separately authorized incident workflow; it must not bypass signature verification.

## Audit

The caller must persist the returned audit event before reporting an administrative operation as complete. The KMS result is accepted only when key ID, immutable version, target status, public-key fingerprint and change timestamp match the approved command. Audit records must not include private material or raw provider idempotency keys.

## Implementation boundary

The current change provides pure validation contracts only. It does not execute KMS commands, provide dual-control identity authentication, persist administrative audit events, rotate keys automatically, or prove KMS backup/recovery. Those require a concrete KMS adapter, identity provider and durable audit sink. No production key operation is enabled by this contract.

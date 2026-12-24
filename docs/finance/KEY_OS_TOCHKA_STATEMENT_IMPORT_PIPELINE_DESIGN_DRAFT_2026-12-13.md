# KEY OS — Tochka statement import pipeline design

**Version:** 0.1  
**Date:** 2026-12-13  
**Status:** SOURCE SCAFFOLD / OWNER REVIEW REQUIRED / NO PERSISTENCE OR LIVE BANK ACCESS  
**Scope:** One Tochka settlement account; statement-read only.

## 1. Purpose

Prepare a deterministic, auditable path from a bank statement response to reviewable import candidates. The pipeline is not a payment system, a bank integration runtime, a canonical financial ledger, or an automatic reconciliation engine.

## 2. Implemented source components

- Tochka adapter accepts an injected transport and validates the normalized statement envelope. The transport may return `{ envelope, rawBody }` or `{ envelope, rawBytes }`; the original bytes are preserved without reconstructing JSON from normalized rows.
- Private archive storage writes the original JSON bytes to a deterministic opaque object key with content SHA-256 metadata, server-side encryption request and conditional create-only semantics.
- `tochka-statement-import-pipeline.mjs` orchestrates fetch, archive, exact source-identity duplicate lookup, exact movement-candidate lookup and an in-memory review result.
- Event Core runtime composes the pipeline as `bankIntegrations.tochkaImportPipeline`; it remains disabled because both the account/API transport and archive storage are unconfigured/disabled.

## 3. Processing sequence

1. Validate date range and fetch one fixed account statement through the read-only adapter.
2. Require original provider response bytes. A normalized object alone is not sufficient evidence and must not be reserialized and misrepresented as the original bank response.
3. Archive the original JSON bytes before exposing candidate rows.
4. Use conditional object creation. A precondition conflict returns `existing_archive_requires_identity_review`; do not overwrite or continue automatically.
5. Build provider identity `tochka:<accountId>:<transactionId>` and reject duplicate identities inside one statement.
6. Optionally query an exact-identity lookup. No fuzzy fingerprint is used to establish identity.
7. Optionally ask a read-only matcher for exact movement candidates. One exact candidate is still review-required; multiple exact candidates are ambiguous. The pipeline never selects or reconciles automatically.
8. Check statement arithmetic using decimal integer scaling: opening balance plus inflows less outflows must equal reported closing balance. A mismatch is `review_required`, never silently corrected.
9. Return an in-memory review result with archive digest/key, balance check, per-line duplicate/match statuses and explicit no-persistence/no-cash-movement flags.

## 4. Status semantics

- `duplicate_source_identity`: exact provider transaction identity already exists in the future canonical import registry.
- `exact_movement_candidate_review_required`: exactly one existing movement was returned by the exact matcher; human-authorized reconciliation remains separate.
- `ambiguous_exact_movement_candidates`: multiple exact candidates; manual investigation required.
- `unmatched_review_required`: no exact candidate found.
- `existing_archive_requires_identity_review`: conditional archive create found an existing object; compare immutable content digest and import metadata before deciding duplicate vs identity collision.
- `balanceCheck.status=matched|review_required`: arithmetic only; a matched balance does not prove that all lines were imported or reconciled.

## 5. Boundaries

The current pipeline has no database repository, import-batch/statement-line tables, endpoint, scheduler, UI, parser for raw Tochka JSON, JWT, API client, credentials, or live storage client. Optional identity lookup and movement matcher are read-only injected interfaces. There is no candidate persistence or canonical movement creation.

A future append-only persistence slice must be separately approved and include import batch, statement line, source identity uniqueness, artifact provenance, parser version, actor/service identity, exact line-to-movement link, idempotency, access control, and audit. Reconciliation remains the existing one-way audited operation. It must not edit, reverse, delete or rewrite a posted movement. Actual opposite money movement is a separate immutable entry.

## 6. Financial reporting constraints

Bank statement rows are evidence of external cash movements, not profit. Cash flow uses reconciled movements only. Internal transfers are excluded from consolidated income/expense. Amount and amountNat remain separate until an approved FX policy exists. Unknown opening balance is null, not zero. No P&L, contribution margin or ROMI is calculated by this pipeline.

## 7. Verification and release gate

Regression tests have been authored and are NOT_RUN. No Actions, database, migration, live bank request, storage bucket, raw bank file, runtime deployment or payment operation was performed. Product remains PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY.


## Runtime configuration seam clarification

`createFirstSliceCrmRuntime` now accepts explicit future injection points for the fixed Tochka account ID, read-only transport, private statement archive storage, exact source-identity lookup and exact movement matcher. Defaults remain unconfigured/disabled. The seams do not create an API client, load secrets, open a bank connection, persist import records or perform reconciliation. The active server entrypoint remains subject to existing explicit-auth and release gates.

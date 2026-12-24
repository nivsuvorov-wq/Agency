# KEY OS — bank statement registry and provenance schema draft

**Version:** 0.1  
**Date:** 2026-12-13  
**Status:** DESIGN DRAFT / OWNER + SECURITY REVIEW REQUIRED / NOT APPROVED FOR MIGRATION  
**Work package:** WP-0.4ci  
**Scope:** One Tochka Bank settlement account in the first slice; provider namespace remains extensible.

## 1. Purpose

Define durable metadata for original statement imports and individual statement-line occurrences, plus a future append-only link to existing canonical cash movements. This is a provenance subsystem, not another financial ledger.

Canonical cash facts remain in `key_finance_movements`. Existing expense/obligation, commission and marketing records remain their own canonical registers. Statement records provide source evidence and import history only.

## 2. Non-negotiable invariants

- A statement import or statement line never creates, edits, reverses, deletes or reconciles a cash movement.
- A posted movement remains immutable. Reconciliation remains the existing one-way evidence-backed transition.
- A provenance link is not itself a cash movement, payment, settlement or reconciliation.
- Re-importing the same statement identity and same original content is idempotent.
- Same provider statement identity with a different or unverifiable content digest is a hard conflict requiring review; never overwrite the archive object or historical import record.
- Repeated transaction identity in overlapping statements is retained as another statement-line occurrence but is not treated as a new bank transaction.
- Provider identifiers and sensitive account identifiers are not stored in plaintext. Store keyed HMAC fingerprints generated with a deployment-managed secret; no secret is kept in source, DB, logs or test fixtures.
- Raw counterparty, purpose, payer/payee names and unbounded bank payloads stay in private archive storage; broad operational tables and audit events hold metadata only.
- Currency is explicit per batch and line; no cross-currency totals or inferred FX.
- No null-to-zero conversion for balances. Signed opening/closing balances are supported.
- Import completeness and statement arithmetic are diagnostics; a balance mismatch never changes a movement.

## 3. Proposed logical records

### 3.1 Statement import batch

Proposed table: `key_finance_bank_statement_imports`.

One immutable row per provider statement identity:
- primary key;
- provider (first value `tochka`);
- canonical KEY OS `account_ref` (FK/unique mapping decision to be approved);
- keyed `provider_account_fingerprint`;
- keyed `provider_statement_fingerprint`;
- requested period from/to;
- statement currency;
- signed opening and reported closing balances;
- calculated closing balance and arithmetic status;
- private archive object key and original content SHA-256;
- parser and adapter version;
- imported_at, created_by/service principal, request/idempotency identity;
- immutable record version 1.

Uniqueness: provider + canonical account_ref + provider statement fingerprint. Same identity with a different content SHA-256 is an identity conflict, not an update. The archive object key is opaque and private.

### 3.2 Statement line occurrence

Proposed table: `key_finance_bank_statement_lines`.

One immutable row per line occurrence within one imported statement:
- primary key and statement import FK;
- line index;
- keyed provider transaction fingerprint;
- booking date and value date kept separately;
- positive amount, optional positive amountNat, currency and direction;
- normalized-line SHA-256;
- first-seen/duplicate classification metadata as an observation, not a financial decision;
- created_at and record version 1.

Uniqueness within a batch: statement import + line index; and statement import + provider transaction fingerprint. The same provider transaction fingerprint may appear in a later overlapping statement batch, creating another occurrence rather than mutating the first.

A separate identity index/registry may be needed for account-wide duplicate detection across batches. It must identify the first observed line and later occurrences without dropping source evidence. Exact uniqueness and concurrency behavior must be settled before migration.

### 3.3 Append-only movement provenance

Proposed table: `key_finance_statement_movement_provenance`.

An append-only decision/event linking a statement line occurrence to a canonical `key_finance_movements.id`:
- statement line ID;
- movement ID;
- decision: candidate / confirmed / rejected;
- match basis and evidence reference;
- actor/service principal, request ID, created_at;
- optional supersedes/decision-chain reference, without UPDATE/DELETE.

A candidate is only a suggestion. Confirmation requires an authorized human review or a separately approved exact-match policy. Rejection is another event, never mutation of the earlier candidate event. No provenance event may alter movement amount, date, direction, account, evidence or reconciliation status.

The relationship cardinality (one line ↔ one movement, one line ↔ multiple split movements, or multiple lines ↔ one movement) is deliberately not fixed in this draft. No uniqueness constraint should be added until the owner approves split/aggregation rules. The safe initial policy is no automatic confirmation.

## 4. Idempotency and transaction boundary

- Batch identity uses provider + canonical account + keyed statement fingerprint.
- Original content SHA-256 is immutable evidence; SHA-256 alone is not proof of authenticity.
- Batch insert, line occurrence inserts and account-wide identity observation updates must be atomic in one DB transaction after the original archive write succeeds.
- Retry with same batch identity and same content digest returns the existing batch and its lines without duplicating them.
- Retry with same identity and different digest returns conflict and preserves both the original archive and import record; the new artifact is held in quarantine/review according to approved storage policy, not written over the original key.
- Concurrent imports serialize by a stable advisory-lock key or equivalent unique constraint/retry strategy.
- Partial batch insertion is rolled back; the already archived original remains an orphaned evidence object eligible for controlled retry, not silently deleted.
- Candidate movement matching is read-only and occurs only after batch/line metadata persistence; any result is stored as a candidate event only if that event model is approved.

## 5. Append-only enforcement and audit

Proposed DB guards:
- BEFORE UPDATE OR DELETE triggers reject changes to batch, line and provenance event rows.
- BEFORE TRUNCATE guards reject bulk deletion.
- No cascade delete from account, movement, batch or line records.
- FK delete behavior is RESTRICT.
- INSERT audit events record metadata IDs, fingerprints, amount/currency/dates and decision; never raw statement JSON, counterparty names or free-text purpose.
- Unique idempotency keys and source identity constraints must be transactionally enforced.
- Corrections are not implemented here. A future correction must be a new, separately approved event; no record rewriting.

## 6. Read model and CFO journal

Future read-only fields:
- imported statement count and covered period;
- imported line count and unique transaction identity count;
- repeated observations/duplicate identity count;
- archived original count and digest verification status;
- lines with no candidate, one exact candidate, multiple candidates;
- confirmed provenance links and rejected decisions;
- movements without statement provenance;
- batch balance arithmetic mismatches;
- latest successful import and last failed attempt.

These are coverage/control metrics, not P&L, income, expense or reconciliation completeness by themselves. A provenance link is not sufficient to mark a movement reconciled; existing reconciliation command remains authoritative.

## 7. Security and retention gates

Before any migration or persistence implementation, approve:
1. HMAC key generation, storage, rotation and versioning for account/statement/transaction fingerprints.
2. Mapping of the fixed Tochka provider account ID to canonical KEY OS account_ref.
3. Storage region/data residency, encryption, retention/Object Lock, backup and access audit from the archive design.
4. Import service principal and manager/reviewer permissions; separation of import from reconciliation.
5. Statement-line ↔ movement cardinality and split/aggregation rules.
6. Retry, quarantine and conflict retention policy.
7. Whether a statement line can ever be considered sufficient reconciliation evidence and what explicit review action is required.
8. Data minimization and audit retention.

## 8. Implementation boundary in WP-0.4ci

Added a pure source-level contract builder in `tochka-statement-registry-contract.mjs`. It transforms a prepared in-memory import into immutable-shaped batch/line metadata drafts, requires an injected fingerprint function, stores only keyed fingerprints rather than provider account/statement/transaction IDs, validates dates/amounts/currency/direction/archive reference/candidate IDs, and computes a normalized line digest.

The builder returns `persistenceStatus: not_persisted`, an empty provenance-link list, and explicit false movement/reconciliation flags. It performs no DB query, write, archive operation or finance mutation.

No SQL migration, repository persistence, HTTP endpoint, scheduler, movement link writer, database index, trigger or runtime activation is included. This is deliberate until the decisions above are approved.

## 9. Acceptance criteria for a future migration

- Baseline row counts and orphan/duplicate diagnostics from current finance tables are recorded.
- New tables are additive and do not alter any historical finance row.
- Append-only constraints and concurrency/idempotency behavior have DB-level tests.
- Exact provider identity and HMAC key rotation are tested without exposing raw identifiers.
- Overlapping statements retain occurrences without duplicate cash movements.
- Movement provenance can be added/rejected without changing movement facts or reconciliation state.
- Roll-forward/rollback strategy is documented; rollback must not delete imported evidence or rewrite financial history.
- All tests are run in an explicitly authorized environment before any deployment.


### Runtime composition note

The isolated Event Core runtime now exposes this pure builder at `bankIntegrations.tochkaStatementRegistry.buildDraft`. This is a source-level composition seam only. It has no fingerprint key configured by default, does not persist records and does not enable bank import or reconciliation.


## WP-0.4cj — persistence transaction contract

Added `docs/finance/KEY_OS_BANK_STATEMENT_REGISTRY_PERSISTENCE_CONTRACT_DRAFT_2026-12-13.md`, a transaction contract for deterministic advisory-lock ordering, same-identity/same-digest idempotent replay, different/unverifiable-digest conflict, atomic batch+line+observation writes, and candidate-only provenance events. Added a pure `tochka-statement-registry-persistence-contract.mjs` planner; it has no database client and returns `persistenceEnabled: false`. Added non-runnable SQL artifact `sql/drafts/080_tochka_statement_registry.sql.draft` for four append-only record sets and update/delete/truncate guards. It is outside migration discovery and is not to be applied. Fingerprint key version is now explicit in the metadata contract; rotation/cross-version identity remains an owner/security gate. Tests are AUTHORED / NOT_RUN. No runtime writer, migration, database or API.


### Persistence contract refinement

The future transaction plan revalidates batch/line integrity, including the keyed transaction fingerprint inside each line digest, line-to-batch account and fingerprint-version consistency, date/amount/currency/direction rules and UUID candidate movement references. It rejects actor mismatch and any pre-confirmed provenance link. Fingerprint key version is mandatory and remains part of identity uniqueness.


## Current-main deferred SQL path and persistence boundary — 2026-12-24

The WP-0.4cj reference to sql/drafts/080_tochka_statement_registry.sql.draft is stale. The exact current-main file is candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/deferred/pr154/drafts/080_tochka_statement_registry.sql.draft (blob ad481320619e880462ca84d1e8dfd032484e091c). It is explicitly a design draft, outside migration discovery and not part of active manifest 001–025.

The pure registry builders are not persistent writers; the transaction planner has no DB client and returns persistenceEnabled=false. Event Core/Local Admin do not mount Finance or bank-import routes, and no provider credentials, HMAC key lifecycle, storage, statement persistence, scheduler or reconciliation integration is accepted. This remains future design material only. No SQL, source, migration, provider or data was changed.

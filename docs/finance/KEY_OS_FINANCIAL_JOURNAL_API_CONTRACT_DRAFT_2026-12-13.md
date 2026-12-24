# KEY OS — unified financial journal API contract draft

**Package:** WP-0.4ca  
**Version:** 0.1  
**Date:** 2026-12-13  
**Status:** DESIGN DRAFT / OWNER REVIEW REQUIRED / NOT APPROVED FOR JOURNAL ENDPOINT IMPLEMENTATION

## 1. Purpose

Define the future read-only API contract for a unified financial journal, and record the implemented Local Admin BFF route-parity corrections in WP-0.4ca.

KEY OS remains a management-accounting and control system. Banks/payment providers execute real transfers. The journal only projects canonical KEY OS records and their provenance. It is not a payment endpoint, a second ledger, a mutable event store, or an accounting policy.

## 2. BFF route parity changes made in WP-0.4ca

File: `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/src/event-core-auth-proxy.mjs`.

The explicit BFF allowlist now forwards only the methods implemented by the inspected Event Core handler:

| Route | Allowed BFF method | Query allowlist | Event Core contract |
|---|---|---|---|
| `/api/crm/finance/accounts/balances` | GET | `asOf` | finance.read; as-of account balances |
| `/api/crm/finance/movements/history` | GET | `from,to,type,direction,currency,status,dealId,limit,offset` | finance.read; bounded movement history |
| `/api/crm/finance/accounts` | POST | none | manager + mutation verification + finance.movement.record |
| `/api/crm/finance/transfers` | POST | none | manager + mutation verification + finance.movement.record |
| `/api/crm/marketing/spend` | GET / POST | GET: `from,to`; POST: no query | Event Core spend repository; POST mutation verification |

The BFF no longer allowlists `POST /api/crm/finance/agent-compensation/payout-reversals`. The inspected Event Core handler has no matching route, and the domain policy forbids reversal/refund/cancellation of posted movements. A later real opposite-direction money flow is a separate immutable movement, never a reversal command.

All mutation requests remain subject to the BFF session/CSRF checks and the Event Core handler's own authorization/action/mutation verification. The BFF allowlist does not grant business permission by itself.

The existing finance mutation routes were not broadened. In particular, `/api/crm/finance/accounts` is POST-only in the inspected Event Core handler; no GET route was invented.

## 3. Future journal endpoint — proposed only

**Proposed route:** `GET /api/crm/finance/journal`

**Method:** GET only. No POST/PATCH/PUT/DELETE command variants.

**Authorization:** existing finance-read authorization, followed by server-side authorization of every linked entity and sensitive field. A journal row must not reveal a deal, agent, bank account, counterparty or evidence reference merely because another linked row was readable.

### 3.1 Query contract

| Parameter | Meaning | Rule |
|---|---|---|
| `from` | Inclusive effective-date start | ISO date; required with `to` for bounded range |
| `to` | Inclusive effective-date end | ISO date; required with `from` |
| `currency` | Optional exact currency filter | Never sum currencies together |
| `layer` | Optional semantic event layer | Exact enum; no fuzzy values |
| `entityType` | Optional linked entity type | Exact enum |
| `entityId` | Optional linked canonical entity ID | Requires `entityType` |
| `limit` | Page size | Default 100; maximum 200 |
| `offset` | Page offset | Integer 0–100,000; stable ordering; bounded maximum page size 200 |

Unknown, repeated, malformed or method-inappropriate query parameters return `400 invalid_query`. Missing or unauthorized resources do not leak existence through journal rows. The first implemented slice uses bounded offset pagination; cursor pagination is deferred.

### 3.2 Response envelope

```json
{
  "schema_version": 1,
  "range": { "from": "YYYY-MM-DD", "to": "YYYY-MM-DD" },
  "items": [],
  "page": { "limit": 100, "offset": 0, "hasMore": false },
  "completeness": {
    "status": "complete | partial | not_available",
    "missing_sources": [],
    "warnings": []
  }
}
```

A missing source, unsupported layer, incomplete pagination or inaccessible linked source must be surfaced in `completeness`; it must never be silently represented as zero or as a complete timeline.

### 3.3 Journal item envelope

Every item is a read-only projection with these semantic fields:

- `item_id`: stable namespaced identity derived from canonical source type and source ID; never a new random event ID on each request.
- `source`: canonical source type, table/repository key and source record ID.
- `event_type` and `layer`: typed event meaning and semantic layer.
- `effective_date` and `recorded_at`: business-effective date and system-recorded timestamp, separately.
- `period`: optional compensation/reporting/recognition period; not inferred from movement date.
- `amount`, `currency`, `direction`, `basis`: included only when meaningful for that source event.
- `entities`: typed canonical references to deal, lead, campaign, agent, obligation, expense and/or account.
- `evidence`: source evidence/provenance references subject to authorization.
- `quality`: status and explicit reasons; no fabricated completeness.
- `policy_version` and `projection_version`: where a policy or projection governs interpretation.

The journal may expose multiple rows for one business process because accrual, bank movement, reconciliation and settlement are different facts. This is intentional and must be visually distinguished. An allocation is a relationship, not another cash movement.

## 4. Semantic layer enum — proposed

- `operational`: CRM deal/lead lifecycle facts and recorded marketing-spend entries (not proof of payment).
- `contractual_basis`: commission basis and evidence.
- `forecast`: expected future values.
- `budget`: approved budget version/line.
- `commitment`: approved obligation/commitment.
- `accrual`: recognized management expense or income event under approved policy.
- `cash`: immutable bank-reconciled movement.
- `settlement`: allocation of a cash movement to an obligation; does not create cash.
- `attribution`: reviewed campaign/lead/deal attribution under an approved model.
- `management_result`: contribution margin, P&L or ROMI only under approved recognition/attribution/FX policy.
- `control`: reconciliation, evidence, completeness or review status.

Do not expose a proposed future layer as populated when its canonical model or policy is absent. Return explicit `not_available`/partial completeness instead.

## 5. Canonical-source mapping

| Journal layer | Canonical source of truth | Not a substitute for |
|---|---|---|
| Contractual commission basis | `key_finance_commission_bases` + evidence | Receipt or recognized revenue |
| Cash | `key_finance_movements` | Expense accrual, profit or obligation |
| Expense accrual | `key_finance_expenses` under approved recognition policy | Bank payment |
| Agent commission basis | `key_finance_agent_commission_allocations` + approved agent policy | Immutable monthly close |
| Marketing spend | `key_marketing_spend_entries` | Payment evidence |
| Marketing expense allocation | `key_marketing_spend_expense_allocations` → canonical expense | Separate payable register |
| Campaign identity | `key_marketing_campaigns` and reviewed UTM mappings | Multi-touch attribution |
| Account balance | `key_finance_accounts` + eligible reconciled movements | Imported bank statement balance |

Future bank statement provenance, approved agent month-close, canonical typed obligations, settlement allocations, attribution events and P&L recognition events are not yet present in the inspected implementation paths. They must be added only through separately approved designs and migrations.

## 6. Join and aggregation safety

- Use source primary keys and explicit foreign-key/approved relationship paths only.
- Pre-aggregate one-to-many sources before joining. Never join raw movement rows to multiple evidence/UTM/allocation rows and then sum amounts.
- A deal can have many commission receipts; a receipt can have a separate agent-compensation consequence. Do not duplicate commission cash by joining both into a flat amount sum.
- Expense payments and their expense are different layers. Show registered/accrued amount, reconciled cash paid and outstanding separately.
- Marketing spend, spend-to-expense allocation, expense accrual and reconciled expense payment are four distinct facts.
- Agent month-close/obligation/payout allocation is not equivalent to current deal-level rate calculation. Do not manufacture a deal ID for a monthly payout.
- Internal transfer pair rows are excluded from consolidated inflow/outflow; show them separately.
- Do not aggregate across currencies without an approved FX policy and conversion evidence.
- Null/unknown opening balance remains null/unknown, never zero.
- Reconciliation is a one-way confirmation. Posted movements are immutable. No reversal, refund, delete, cancellation, edit or overwrite.

## 7. Implementation gates

1. Owner approves this read-only API envelope, semantic layers, access model and first-release query scope.
2. Canonical agent month-close/obligation/settlement and bank statement provenance designs are approved before those layers are exposed as complete.
3. Event Core implements a read-only query module over canonical sources, with stable IDs, pre-aggregated joins, bounded cursor pagination and completeness reasons.
4. Event Core adds one explicit GET handler and Local Admin adds the exact corresponding GET allowlist entry in the same change.
5. Tests are authored for query allowlist, role/field access, pagination stability, one-to-many duplicate prevention, date/as-of behavior, currency separation and immutable movement boundaries.
6. Tests remain `AUTHORED / NOT_RUN` until explicit run approval. No migration, DB, Actions, runtime, browser or deployment is implied.

## 8. WP-0.4ca implementation record

Source change:
- Local Admin BFF allowlist now forwards account balances GET, movement history GET, account creation POST, internal transfers POST and marketing spend POST with the exact handler-supported methods and query scope.
- Stale payout-reversal route removed.

Regression test source change:
- Added coverage for account balances and movement history query scopes.
- Added account and transfer mutation forwarding coverage.
- Added explicit rejection coverage for the obsolete payout-reversal route.
- Marketing spend POST is now expected to forward with CSRF and reject without CSRF.

These tests are authored but not executed. No Actions, database, migrations, runtime, browser, deployment or real bank operations were run.


## 9. WP-0.4cb — first implemented journal slice (2026-12-13)

**Status:** SOURCE IMPLEMENTED / TESTS AUTHORED-NOT-RUN / NOT RUNTIME VERIFIED.

Implemented read-only endpoint: `GET /api/crm/finance/journal`.

Initial query parameters: `from`, `to`, `currency`, `layer`, `entityType`, `entityId`, `limit`, `offset`. There is deliberately no `asOf` parameter in this slice: current reconciliation state is not historized sufficiently to reconstruct a true historical knowledge-state snapshot. There is also no cursor yet; ordering is deterministic by effective date, source type and source record ID, with bounded offset pagination.

The Event Core read model uses one `UNION ALL` branch per canonical source and no cross-register one-to-many joins:
- `key_finance_movements` → `cash` only when reconciled; unreconciled movement rows are `control` layer and are not presented as confirmed cash;
- `key_finance_expenses` → `accrual` when accrued, `commitment` when planned, `control` when cancelled;
- `key_finance_commission_bases` → `contractual_basis`; its displayed date is the record-created date because no contract-effective date is present in the source table, and this limitation is emitted as a quality warning;
- `key_marketing_spend_entries` → `operational`, explicitly marked `recorded_not_reconciled_cash`.

Every row has a stable namespaced source identity, source type/record ID, event type, effective date, recorded timestamp, amount/currency, typed entity references, evidence references, basis and quality diagnostics. Reconciled movements alone enter the `cash` layer; unreconciled movements enter `control`. Cancelled expenses also enter `control`. Commission basis dates are explicitly marked as record-created dates, not contract-effective dates. Expense/commission/marketing rows do not pretend to be cash movements. Missing bank statement provenance, agent month-close/obligation, settlement allocation, approved attribution/recognition events, budgets and forecasts are reported in `completeness.status=partial` with explicit missing-source and warning lists.

The endpoint is manager/finance.read protected, GET-only, validates an explicit query allowlist, and calls the existing finance read model. Local Admin BFF forwards the exact GET route and query allowlist. No write route, payment execution, new ledger, schema migration or new table was added.

The response exposes current reconciliation status, not historical status as-of a prior date. The projection is not a full financial journal yet and must not be used to calculate P&L, contribution margin or ROMI. Tests have been authored for source isolation, validation, authorization, HTTP query scope and BFF forwarding; they remain `AUTHORED / NOT_RUN`.
## 10. WP-0.4cc — bank movement traceability diagnostic

The journal response now includes `bank_movement_traceability`, scoped by the request's date range and currency. It groups existing canonical movement rows by `account_ref` and currency, bounded to 200 groups, and reports account-link status, movement count, reconciled/unreconciled count, evidence-ref/missing-evidence-ref count, and reconciled/unreconciled inflow/outflow totals. It is not a bank statement register and does not change the journal's canonical source model.

`statement_provenance_status` is always `not_available` in this slice. An existing `evidence_ref` is opaque evidence metadata; it is not interpreted as a statement line ID. The diagnostic does not report statement coverage, matching success or bank reconciliation completeness. Actual statement ingestion/provenance remains gated by owner approval of bank formats, secure file storage, access separation and append-only provenance design. The query is read-only and has a hard 200-group bound with a has-more flag.

## 11. Tochka Bank candidate source boundary

Tochka Bank is the likely first statement provider per owner indication, not yet a final provider approval. Its public API documents an asynchronous JSON statement flow with `Init Statement` followed by retrieval by `statementId`, `ReadStatements` permission, opening/closing balances, transactions in final `Ready` status, a 24-hour retrieval window, account-currency `amount`, RUB-converted `amountNat`, and credit/debit direction. The future adapter must preserve both amount fields and provider status, use account-currency amount for matching, and must not treat amountNat as an approved FX basis. The journal remains read-only. Payment creation/signing and payment execution permissions are explicitly excluded. See the bank statement design §16 for the source-specific implementation boundary and open owner confirmations.


## Current-main availability correction — 2026-12-24

The WP-0.4cb/cc sections above record implementation on a historical candidate branch/source snapshot. They must not be interpreted as an endpoint available on current `main`.

Current-main verification:
- `first-slice-crm-runtime.mjs` blob `c86e4663618bb48519ed4fb0397c5236093d2d3e` does not compose the finance read model/repository.
- `crm-http.mjs` blob `78342539c6dfb989189b54251260a24f052ea433` contains no `/api/crm/finance/journal` route or finance route family.
- Local Admin BFF `event-core-auth-proxy.mjs` blob `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da` has no finance journal allowlist entry.
- The current-main implementation catalog §4.8 classifies Finance Core as source/schema primitives not mounted; §4.11 classifies CFO Cockpit as isolated and not ledger-connected.

**Corrected status:** journal API implementation described in WP-0.4cb/cc is candidate-branch provenance, not current-main source wiring. The journal contract remains useful design material, but the endpoint is NOT_MOUNTED / NOT_AVAILABLE on current main; its tests and PostgreSQL assertions are not current-main acceptance evidence. Do not connect a UI, claim a live financial journal, or use these historical routes as an implementation instruction without a separately authorized current-main integration plan.

No finance route, BFF allowlist, UI, schema, migration, ledger or financial record was changed. No test, Actions, database, runtime, browser or deployment was executed.

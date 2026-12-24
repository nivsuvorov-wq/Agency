# KEY OS — immutable financial movement policy

Date: 2026-12-12
Status: Accepted business rule; implementation alignment required.

## Decision

A financial movement that has been recorded is an immutable fact. A recorded movement is never returned, reversed, cancelled, deleted, edited, or rewritten in place.

The only permitted state transition on a movement is the existing one-way reconciliation transition from `unreconciled` to `reconciled`, with evidence, actor, timestamp, and request attribution. Reconciliation confirms the recorded fact; it does not change its amount, date, direction, type, account, or business links.

## Corrections and subsequent cash movements

Two different events must not be conflated:

1. **Accounting/data correction.** If the original record was entered incorrectly, preserve it. Any future correction workflow must append a separately identified correcting record with a reason, author, evidence, and an explicit link to the original. It must not mutate the original or silently rewrite historical periods. This workflow is not authorized by this decision and must not be implemented implicitly as a reversal.
2. **A subsequent real-world cash movement.** If money later moves in the opposite direction, record that actual movement as a new independent cash movement on its actual date, direction, account, and with its own evidence/reconciliation. It is not a reversal of the earlier record and must not reduce, cancel, or rewrite that earlier movement.

## Consequences for KEY OS

- Do not use `reversal_of_id` to model cash received after an agent payout, expense payment, or other outflow.
- Do not use `commission_refund` as a mechanism for undoing a recorded commission receipt. A real later outflow is a new outflow event and requires its own explicit business classification.
- Do not subtract later inflows from historical payout totals or expense-payment totals merely because they relate to the same deal, expense, or counterparty.
- Do not reserve or cap a later independent cash movement against the amount of an earlier movement as if the earlier movement were being undone.
- Do not automatically create an agent debt, receivable, or negative payout from a later incoming payment.
- Preserve separate reporting dimensions: historical recorded obligations/payouts, actual cash movements by movement date, and any separately approved correction/receivable workflow.
- Internal transfers remain two independent cash movements paired by their transfer group; they are not reversals.

## Implementation boundary

This policy is accepted. Source-level first alignment exists in the finance repository commands, schema triggers and read-model modules; however, current main has no mounted Finance HTTP/API path or Local Admin Finance UI, and the separate CFO Cockpit is an isolated localStorage prototype. Do not describe the policy as implemented end-to-end across Local Admin/CFO Cockpit. Historical rows and the original base migration remain unchanged; tests are authored/not-run and runtime acceptance remains outstanding.

Do not apply migrations, rewrite historical records, or claim runtime correctness as part of the policy decision. Reversal-oriented tests and SQL acceptance assertions have been replaced with immutable-movement assertions. They are authored but have not been run.


## Current-main implementation boundary — 2026-12-24

The immutable-movement business rule remains accepted. The repository and SQL trigger source provide partial implementation guards, but the finance repository/read-model are not composed by Event Core `server.mjs`, no Finance HTTP/BFF route is exposed, and current Local Admin has no Finance UI. The separate CFO Cockpit prototype is not a live ledger client. No real financial movement can be entered/reconciled through a current supported app workflow on this evidence alone. Preserve this distinction between an approved policy and an operationally accepted implementation.

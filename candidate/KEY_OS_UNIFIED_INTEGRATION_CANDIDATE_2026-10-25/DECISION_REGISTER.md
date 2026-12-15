# KEY OS Integration Decision Register

Status labels: `OPEN` = requires owner decision; `PROPOSED` = safe draft, not approved; `PARTIALLY APPROVED` = only the explicitly recorded scope is approved; remaining details stay gated; `BLOCKED` = implementation must not proceed until resolved.

| ID | Decision | Status | Proposed default | Why it matters |
|---|---|---|---|---|
| D-INT-01 | Canonical lead/contact/task/audit entities | BLOCKED | One canonical entity/table per concept; migrate rather than duplicate | Prevent split-brain records and divergent histories |
| D-INT-02 | Session/authentication owner | BLOCKED | Trusted host session resolver + authoritative user lookup | No CRM routes without trustworthy principal |
| D-INT-03 | Manager visibility | APPROVED (2026-10-25) | All leads within the manager's active organization; never across organizations | Explicit owner decision: company-wide visibility is required; tenant isolation remains mandatory |
| D-INT-04 | Agent visibility | PROPOSED | Assigned leads and explicitly related entities only | Reduce cross-agent PII exposure |
| D-INT-05 | Assignment | OPEN | Active agent membership in same organization; authorized supervisor only | Prevent assignment to arbitrary/inactive user IDs |
| D-INT-06 | Lead lifecycle dimensions and transitions | PARTIALLY APPROVED (2026-12-12) | Owner approved five conceptual dimensions and the high-level funnel `Заявка → Квалификация (КЭВ + финансовый контекст) → Встреча/показ → Бронирование → Сделка`. Commercial outcome design values `open / won / lost` and close-reason keys `buyer_declined`, `request_no_longer_relevant`, `chose_alternative`, `budget_or_financing_unavailable`, `no_matching_inventory`, `service_scope_mismatch`, `duplicate_request`, `invalid_contact`, `do_not_contact` are approved as a vocabulary baseline only; `won` requires verified signed-contract evidence. Exact schema/field mapping, eight-stage dictionary, transition graph, qualification outcomes/reasons, work-state persistence/derivation, contact restriction, reopen/correction rules, permissions, legacy mapping and mutation contract remain OPEN/PROPOSED. No lifecycle migration/mutation until remaining gates and legacy inventory are approved. | Prevent one overloaded status from conflating sales progress, work availability, qualification and ownership. See lifecycle proposal, decision reconciliation brief and closure/work-state proposal. |
| D-INT-07 | Contact dedupe/conflicts | PROPOSED | Org-scoped matching; do not overwrite conflicting populated values without review | Preserve trusted client data |
| D-INT-08 | Interaction + task + audit atomicity | PROPOSED | One transaction when created as one workflow | Avoid incomplete history / lost next step |
| D-INT-09 | Audit readers and fields | OPEN | Append-only; minimal necessary metadata; separate permissions | Audit is sensitive data too |
| D-INT-10 | Data retention/export/deletion | BLOCKED | No production PII until policy approved | Legal/privacy/operational risk |
| D-INT-11 | Voice processing consent and provider | BLOCKED for real data | Explicit consent; secrets server-side; separate browser/device gate | Audio/transcripts can contain sensitive PII |

No row is considered approved without explicit owner confirmation.

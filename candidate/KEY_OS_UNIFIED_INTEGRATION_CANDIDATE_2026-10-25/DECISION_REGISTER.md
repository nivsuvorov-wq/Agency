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


## D-INT-06 qualification proposal corrected against company philosophy (2026-12-12)

**PROPOSED — NOT OWNER-APPROVED.** Source of business scope: `docs/strategy/source/Выжимка_KEY.md`. Company focus is new-builds and developer cooperation, not secondary-market transactions or private sellers. The agent performs qualification, KЭВ discovery and financial qualification as part of the buyer journey; developers remain authoritative for product, pricing and official commercial terms.

Financial qualification is part of discovery, not a minimum-budget gate. No hard budget, income, down-payment or monthly-payment threshold is stated. Voronezh is the target city but no formal hard geographic exclusion rule is stated.

Proposed outcomes: `pending / qualified / disqualified`. Candidate reason keys (not approved): `secondary_market_request`, `private_seller_request`, `unsupported_transaction_type`, `other_company_scope_mismatch` (written explanation + manager review). No current matching inventory is not itself disqualification. The earlier speculative keys `outside_service_area`, `unsupported_property_type` and `below_minimum_budget` are withdrawn.

Qualification must not infer sales stage, commercial closure, work state or assignment. Reuse existing `qualification_status` and `disqualification_reason`; no new qualification aggregate or duplicate fields. No implementation is authorized pending owner decision, service-scope policy confirmation and read-only legacy inventory. Financial qualification is a separate PROPOSED service standard, not owner-approved: progressively record buyer-stated purchase range, funding route, own contribution when relevant, mortgage process/status when applicable, comfortable payment constraints when useful and timing dependencies. No minimum budget, income, down-payment or monthly-payment threshold; no score/readiness grade or separate finance aggregate. Unknown and “prefer not to disclose” remain valid; never infer income, funds, approval or readiness. Reuse existing `key_buyer_requirements` fields where their semantics fit; `mortgage_preferred` is not mortgage approval.

## D-INT-06 financial qualification UI copy — APPROVED (2026-12-12)

**APPROVED SCOPE: copy-only clarification in the existing lead → «Подбор» buyer-requirement panel.** Clarify that purchase range is buyer-stated search criteria, not verified affordability or an admission threshold; label payment methods as planned funding route; label mortgage as a buyer preference, not application/approval; add provenance/privacy guidance to notes; and label matching percentages as search-criteria/preference coverage, not financial readiness or purchase probability.

The current-main implementation is `apps/local-admin/public/app.js`, `renderBuyerMatchingPanel`, commits `7c3ed3e0a20f784ddc50bdafc3b33577b0d9a79f` and `33e7a2cbf0d95ddf7b6082aeb60d0c2ce1d57e60`. It preserves existing form field names, schema, API, persistence and matching logic. This approval does **not** approve financial qualification outcomes/reasons, a minimum budget, score/readiness grade, new fields/aggregate, additional tab, API mutation, workflow automation or production data collection. The broader financial qualification design remains PROPOSED and requires separate owner/privacy/field-contract approval. Tests/Actions were not run for this copy-only change.
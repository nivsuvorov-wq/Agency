# SUPERSEDED — Buyer Journey end-to-end traceability matrix

**Date:** 2026-12-13  
**Status:** SUPERSEDED HISTORICAL MATRIX; retained for provenance only. Use `KEY_OS_BUYER_TO_COMMISSION_TRACEABILITY_MATRIX_2026-12-13.md` as the single current source of truth.  
**Business scope:** buyer purchase requests for developer inventory only.  
**Target operating scale:** first agency team up to 10 people.  
**Release:** INTERNAL_ONLY / NOT PRODUCTION APPROVED.

## 1. Purpose and reading rules

> Supersession note (2026-12-13): this earlier matrix was reconciled into the current buyer-to-commission matrix. Its additional role-boundary, acceptance-gate and finance-policy details were carried forward. Do not update or use this file as the active matrix.

This matrix connects each business step in `KEY_OS_BUYER_JOURNEY_TO_COMMISSION_E2E_CONTRACT_2026-12-13.md` to the current documented implementation baseline, canonical data owner, operational responsibility, commands/read-write operations, dependencies and missing acceptance.

It deliberately separates:
- **business process owner** — who performs or controls the work;
- **canonical data owner** — which module/database owns the fact;
- **source presence** — source code or a documented implementation exists;
- **runtime acceptance** — the behavior has actually passed runtime/DB/browser tests.

`SOURCE_PRESENT` never means accepted. Where exact authorization or responsibility is not owner-approved, this matrix says so rather than inventing a permission rule.

## 2. Canonical architecture boundary

- **CRM and domain persistence:** Event Core / PostgreSQL is the canonical backend. Local Admin is the authenticated workspace/BFF client, not a second database.
- **Buyer supply:** developer → project/residential complex → property/unit. The developer/provider remains authoritative for availability and reservation.
- **Buyer work:** lead + contact + buyer requirements + shortlist + activities/tasks + calendar showing.
- **Transaction:** confirmed developer booking is recorded as a CRM deal; KEY OS does not reserve, hold, lock or mutate developer inventory.
- **Commercial outcome:** signed-contract confirmation is the agency's `won` milestone; the developer/legal team owns legal preparation and processing.
- **Finance:** commission basis, cash movements, reconciliation, agent allocation and payout are distinct finance facts and explicit manager operations. Deal lifecycle does not automatically create cash or compensation.
- **No seller-side model:** no owner requests, seller-owned property, owner mandates, secondary-market intake or owner publication in this first release. Request type is `purchase` only; investment is a purchase purpose.

## 3. End-to-end traceability

| # | Business step | Canonical module / source of truth | Operational owner | Required operation / data write | Dependencies | Current source status | Missing acceptance / gap |
|---:|---|---|---|---|---|---|---|
| 1 | Inbound buyer request | Event Core CRM lead/contact; provider ingress/source attribution | Integration or employee; manager owns unassigned queue | Create one lead, preserve source/channel/provider identity and received time; associate contact; keep request type purchase | Authenticated CRM command, contact identity rules, idempotency, provider mapping | SOURCE_PRESENT / PARTIAL | End-to-end ingress and duplicate-provider delivery; identity collision/manual review; no blind contact merge; unknown request stays unresolved |
| 2 | Manager assignment | Event Core lead assignment repository/history; lead owner projection | Manager | Assign eligible active agent; append history; version and audit; explicit task handoff on reassignment | Trusted manager session, recipient eligibility policy, shared lead/task concurrency, idempotency | SOURCE_PRESENT / PARTIAL | Verify implementation against the owner-approved active-employee/agent-only recipient rule (Issue #48); current ownership locking across all writers; full HTTP/browser and PostgreSQL handoff acceptance |
| 3 | First contact | Event Core interaction/timeline + task aggregate | Responsible agent | Record call/message outcome and time; create/update next task atomically; preserve next action | Lead ownership check under transaction; interaction idempotency; task transition/assignee rules | SOURCE_PRESENT / PARTIAL | Prove stale-owner rejection, atomic activity+follow-up, retries and role scope; verify configured working-hours SLA in UI/reporting |
| 4 | Needs discovery / qualification | Buyer requirement profile linked to lead; lifecycle/qualification dimensions | Responsible agent; manager resolves exceptions | Capture purchase purpose, location, budget/currency, rooms, area, payment/mortgage, timing and must-haves progressively; unknown remains unknown | Purchase-only request contract; approved qualification checklist/reasons; buyer profile schema | SOURCE_PRESENT / PARTIAL; qualification policy remains DESIGN | Owner approval of checklist, reason codes, corrections/requalification, field visibility and qualification action permissions; do not auto-disqualify unsupported/unresolved requests |
| 5 | Developer inventory search | Event Core developer/project/property catalogue | Agent searches; manager maintains catalogue | Read active developer, project and unit records; maintain price/availability/source freshness and change history | Canonical catalogue; manager write access; source/provenance and update workflow | SOURCE_PRESENT / PARTIAL | Verify current developer data, source timestamp/freshness, price update workflow, manager write controls and stale inventory handling |
| 6 | Matching and shortlist | Buyer Matching v2: requirement profile, SQL ranking, Event Core, BFF and Local Admin | Responsible agent | Evaluate supported criteria; create/update shortlist and record proposed/presented/interested/rejected/removed feedback | Catalogue + buyer profile; migration 062; SQL/JS parity; supported criterion definitions | SOURCE_PRESENT / PARTIAL / ACCEPTANCE NOT RUN | Execute synthetic acceptance for SQL/JS parity, explainability, shortlist invariants, missing/unsupported criteria and stale units; no predictive/AI claims |
| 7 | Presentation / showing | Existing Calendar Event aggregate + linked property IDs; timeline interaction | Responsible agent | Create calendar event, link selected properties; record completion, attendance, overall reaction, per-property feedback and next task | Calendar event repository/routes; property-link migration 057; interaction/task writer; event ownership policy | SOURCE_PRESENT / PARTIAL | Fix acceptance migration dependencies; verify held / buyer_no_show / other_not_held, multi-property feedback, atomic event outcome + next task, retries and no duplicate showing system |
| 8 | Buyer decision | Lead timeline, shortlist and tasks | Responsible agent | Record buyer feedback, objections, explicit choice and next action; refresh requirements/shortlist when criteria change | Requirement history; shortlist states; current developer offer details | SOURCE_PRESENT / PARTIAL (process mainly uses existing CRM primitives) | Verify complete journey trace and that preference is not interpreted as booking; stale price/availability reconfirmation before booking request |
| 9 | Developer-confirmed booking | Event Core deal command; canonical project/property reference; immutable deal insert audit | Agent records confirmation; manager oversight per current manager route | Record already confirmed booking against selected canonical unit; create one deal per booking; preserve lead/contact and booked-agent snapshot | Developer confirmation received outside KEY OS; deal idempotency; canonical property/project IDs; migrations 011/025/026/061 | SOURCE_PRESENT / PARTIAL | Confirm transaction, idempotency, audit, rollback and canonical references in disposable PostgreSQL; current command has no dedicated developer confirmation reference/evidence artifact; owner decision remains open |
| 10 | Deal follow-through / signing | Deal lifecycle repository + append-only lifecycle events; secure attachment pipeline | Responsible agent coordinates; manager confirms signed-contract milestone | Record agency-side milestones; `contract_signed` requires signed date; optional clean attachment may be linked; developer legal work remains external | Lifecycle graph; manager action authorization; migrations 026/056/060/061; attachment scan/review | SOURCE_PRESENT / PARTIAL | Verify lifecycle transitions, append-only events, permissions, rollback and browser UX; no mandatory signed-copy gate; no developer legal processing or universal document checklist |
| 11 | Commercial outcome / lead closure | Deal lifecycle + separate lead operational status | Manager/authorized actor under approved command policy | Signed contract is `won`; failed commercial opportunity is `lost`; lead `closed` means agency work ended, independent of outcome | Deal lifecycle event and lead lifecycle semantics kept separate | SOURCE_PRESENT / PARTIAL | Verify that booking, handoff or document upload cannot mark won; reconcile lead closure vs deal outcome; final lead transition command/permission gaps remain |
| 12 | Commission basis | Event Core Finance commission-basis repository and evidence references | Manager / finance operator | Register partner terms, expected amount, currency and supporting evidence; explicitly confirm basis before receipt | Confirmed deal; developer/partner terms; repository-level decimal-string validation (PR #165); evidence access | SOURCE_PRESENT / PARTIAL | Verify evidence validity and amount/currency rules, correction/revocation paths and role authorization. PR #165 hardens the Finance repository input boundary, but exact decimal semantics are not yet wired end-to-end through CFO kernel/adapters/snapshot/view-model/UI; do not treat this as complete exact-money acceptance |
| 13 | Commission receipt and reconciliation | Event Core Finance movement ledger + reconciliation | Manager / finance operator | Record actual receipt as separate movement; reconcile to source; preserve unreconciled exceptions; distinguish expected from cash | Confirmed commission basis; Finance movement ledger; repository decimal-string guard; idempotency/audit; account attribution | SOURCE_PRESENT / PARTIAL | Latest owner-approved rule: no receipt without confirmed documentary basis. Verify ledger invariants, partial receipts, duplicate protection, reconciliation and cash balances; prove Finance Core and manager CFO Cockpit share one source of truth (their UI integration is not verified). Bank import/opening balance/statutory accounting are not Phase A |
| 14 | Agent allocation and payout | Finance agent allocation + compensation read model + payout commands | Manager / finance operator; agent receives statement | Allocate eligible deal to booked agent; calculate under compensation policy; record payout separately from accrual | Confirmed basis, reconciled net receipts, immutable allocation, compensation month, owner-approved policy | SOURCE_PRESENT / PARTIAL | Verify month attribution, tier calculation, own-client classification, payout capacity, return/reversal behavior and monthly report semantics; partial commission receipts across months remain a policy ambiguity; refund/reversal HTTP/UI is deferred |

## 4. Responsibility and permission boundary

The roles below describe the operating process, not a newly granted authorization matrix.

| Role | Business responsibility | Current boundary |
|---|---|---|
| Agent | First contact, needs discovery, search, shortlist, presentation/showing, buyer follow-up, developer communication, booking confirmation capture and deal follow-through | Reads/writes only own assigned CRM scope where current authorization enforces it; catalogue reads exist; no blanket finance access |
| Manager | Intake queue, assignment/reassignment, catalogue maintenance, exception review, booking/deal oversight, signed-contract confirmation and finance operations | Several manager commands/source guards exist; verify full session, route, scope and browser acceptance before pilot |
| Finance operator | Commission basis, receipts, reconciliation, allocations, payouts and expenses | Current finance path is manager-mounted; exact employee assignment/segregation of duties is not finalized |
| Developer | Authoritative source for inventory availability, reservation and legal processing; supplies commission terms/payment | External counterparty; KEY OS records confirmed facts and does not mutate developer systems |
| System / integration | Preserve ingress, deduplicate idempotently, notify/queue where explicitly implemented | No general workflow engine or provider automation is assumed operational |

Do not infer that an agent can perform manager-only booking, lifecycle or finance commands merely because the process table lists the agent as operational owner of the customer relationship.

## 5. Cross-cutting dependencies and release gates

| Gate | Blocks | Required evidence before pilot |
|---|---|---|
| Migration chain / release runner | All persisted domains | Unique ordered migration registry, checksums/history, dependency/preflight, database identity guard and full disposable PostgreSQL chain acceptance |
| Authentication and session lifecycle | All protected operations | Login/MFA/bootstrap/recovery/logout, cookies, CSRF/Origin, rate limits, trusted proxy, fail-closed config and session revocation |
| CRM authorization and ownership | Lead, assignment, interaction, tasks, showing | Role × action × record-scope negative tests; ownership revalidation under transaction; no cross-agent PII leaks |
| Shared concurrency/idempotency | Lead, tasks, booking/deal, finance | Stable request keys, row/advisory locks where required, rollback, replay semantics and race tests |
| Developer inventory provenance | Catalogue, matching, booking | Source owner, last-confirmed timestamp, stale-data treatment and no KEY OS inventory reservation |
| Buyer matching correctness | Search and shortlist | Migration 062, SQL/JS parity, synthetic fixtures, missing-vs-mismatch semantics and shortlist lifecycle |
| Showing lifecycle | Presentation and follow-up | Calendar/property links, attendance outcomes, per-property feedback, atomic overall outcome + next task |
| Deal lifecycle | Booking through signed contract | Deal insert audit, append-only events, signed milestone, no inventory mutation, lifecycle transition acceptance |
| Finance correctness | Commission and payout | One canonical ledger; exact decimal path; confirmed basis before receipt; reconciliation; immutable allocations; payout limits and monthly semantics |
| UI / BFF / Event Core composition | Every employee workflow | Actual browser flows against Event Core only; response contracts, loading/error/stale states, role scope and no local/demo fallback in authenticated mode |
| Operational safety | Real customer data | Backups/restore exercise, monitoring, secrets, TLS/proxy, attachment scanning/retention, incident and access-review procedures |

## 6. Important corrected product rules

1. **Developer owns inventory and reservation.** KEY OS must not hold, lock, reserve, release or mark developer inventory as sold.
2. **Showing is not booking.** Calendar events and their outcomes do not mutate inventory.
3. **Deal is an agency record of a developer-confirmed booking.** One confirmed booking creates one deal; lead may produce multiple deals.
4. **No mandatory booking attachment.** A separate link or uploaded document is not required merely to record the developer's confirmation. Current source still lacks a dedicated confirmation-reference artifact; do not invent one in UI.
5. **Signed contract is the commercial success milestone.** Developer legal preparation/processing stays outside KEY OS; signed-copy attachment is optional under current owner-approved rule.
6. **Finance is independent of deal lifecycle.** A signed contract does not automatically create commission basis, cash receipt, reconciliation, allocation or payout.
7. **No receipt without confirmed documentary commission basis.** This is the latest owner-approved Finance rule and supersedes the older roadmap note that allowed receipt against an unconfirmed basis.
8. **Refunds/reversals are deferred for the first release.** Their domain semantics are documented, but no first-release refund/reversal HTTP/UI workflow is claimed.
9. **Expected, received, reconciled, allocated and paid are different states/facts.**
10. **Investment is purchase purpose.** Seller-side and secondary-market intake are excluded; rental is deferred and unresolved inquiries go to manager review/referral under a separately approved policy.

## 7. Priority execution queue

### P0-A — prove the existing core, do not rebuild it
- Reconcile and accept the migration runner and full schema chain.
- Complete authenticated browser flow for lead creation, assignment, interaction, task and role isolation.
- Complete catalogue freshness/provenance and buyer matching synthetic acceptance.
- Complete showing lifecycle acceptance on the existing Calendar Event aggregate.

### P0-B — accept the buyer-to-deal transaction
- Complete developer-confirmed booking → idempotent deal creation.
- Verify canonical project/unit references and prove inventory is not mutated.
- Accept lifecycle events through signed contract / `won`, with developer legal work outside the system.

### P0-C — accept actual money and payout
- Confirm one canonical Finance Core ledger and manager UI integration.
- Accept confirmed commission basis → receipt → reconciliation → allocation → payout.
- Verify exact-money handling and policy calculations; do not enable real payouts before finance acceptance.

### P0-D — pilot operations
- Verify access, backup/restore, monitoring, document handling, source freshness and exception ownership.
- Only then authorize synthetic pilot / controlled real-data pilot under a separate owner release decision.

No new generic workflow engine, secondary market, seller workflow, agent-facing Finance Agent, bank import, full legal operations or 50-person hierarchy is required to complete the first agency loop.

## 8. Evidence references

- `docs/operations/KEY_OS_BUYER_JOURNEY_TO_COMMISSION_E2E_CONTRACT_2026-12-13.md` — business sequence and semantic boundaries.
- `docs/audits/KEY_OS_PHASE_A_MVP_READINESS_AUDIT_2026-12-13.md` — domain status and P0 readiness gaps.
- `docs/audits/KEY_OS_PR_1_151_FIRST_TECHNICAL_RECONCILIATION_2026-12-13.md` — PR integration baseline, donor supersession and current main/source distinctions.
- `docs/audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` — authenticated workspace/BFF/Event Core route contracts; static review only.
- `docs/architecture/KEY_OS_DONOR_IMPLEMENTATION_MASTER_ROADMAP_2026-12-12.md` — source-level traces for assignment, showing, deal lifecycle, signed contract and finance.
- `docs/architecture/KEY_OS_CRM_DEAL_ENTITY_CONTRACT_DRAFT_2026-11-01.md` — one deal per confirmed booking and CRM/Finance boundary.
- `docs/finance/AGENT_COMPENSATION_POLICY.md` — owner-approved compensation rules and unresolved partial-payment/refund questions.
- `docs/finance/CFO_COCKPIT_DATA_CONTRACT.md` — expected commission, cash movements, reconciliation and payout data.
- `docs/finance/MINIMUM_DEAL_AND_CASH_REGISTER_SPEC.md` — operating cash register and monthly-close controls.

## 9. Verification status

This matrix is a documentation reconciliation based on existing source/audit records, not a fresh execution of the product. No code, schema, migration, API, UI, permissions or finance calculations were changed. No tests, GitHub Actions, PostgreSQL, browser, deployment or production-data acceptance were run by this work.

**Disposition:** traceability baseline complete; all P0 gates remain subject to evidence-based acceptance. INTERNAL_ONLY / NOT PRODUCTION APPROVED.

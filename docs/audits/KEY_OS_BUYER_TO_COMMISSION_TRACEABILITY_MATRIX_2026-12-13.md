# KEY OS — Buyer-to-commission traceability matrix

**Date:** 2026-12-13  
**Status:** STATIC SOURCE / DOCUMENT TRACEABILITY REVIEW; ACCEPTANCE NOT RUN  
**Scope:** first-release buyer journey for an agency working with developer inventory; operating scale up to 10 people.  
**Release boundary:** INTERNAL_ONLY / NOT PRODUCTION APPROVED.

## 1. Purpose and interpretation

This matrix connects each step of the owner-confirmed buyer-to-commission process to the current source of truth, canonical records, roles, operations, dependencies, implementation evidence and acceptance gaps.

It is deliberately conservative. A module is not called implemented merely because a draft contract, donor branch, PR, migration file or UI mock exists. "Main-integrated" means the current repository reconciliation identifies the capability in the main source baseline; it does **not** mean runtime, database or browser acceptance has passed.

### Status vocabulary

| Status | Meaning |
|---|---|
| **MAIN-INTEGRATED / PARTIAL** | Current main baseline contains the capability, but required behavior or acceptance remains incomplete. |
| **MAIN-INTEGRATED / NOT VERIFIED** | Source is present in main; runtime, security, migration or browser acceptance is not established. |
| **DONOR-ONLY** | Evidence exists on a donor/continuation branch or open PR, not proven integrated into main. |
| **DOCS-ONLY** | Process, domain or acceptance contract exists; corresponding operational implementation is absent or not established. |
| **MISSING / NOT FOUND** | Reviewed baseline explicitly lacks the required command, field or surface. |
| **UNKNOWN** | Available evidence does not establish the fact. |

A test marked AUTHORED / NOT_RUN is not test evidence of passing behavior. A migration file is not proof that the migration was applied.

## 2. Source-of-truth boundaries

| Domain | Canonical owner | Must not be treated as |
|---|---|---|
| Buyer identity | Contact | A request or a deal |
| Buyer purchase request and agency work | Lead | A property, booking or financial record |
| Search criteria | Buyer requirement profile linked to lead | Seller intake or property details |
| Supply | Developer → project/residential complex → unit/property | Owner-owned stock, listing feed or lead |
| Candidate selection | Shortlist linked to canonical units | Reservation or availability guarantee |
| Visit / consultation | Existing CRM calendar event with showing purpose and linked units | A second showing/calendar aggregate |
| Confirmed reservation / transaction identity | Booking and canonical CRM deal | A lead status or cash receipt |
| Commercial outcome | Deal lifecycle; `won` only after signed-contract confirmation | Booking or lead `closed` |
| Expected commission and basis | Finance Core commission-basis record | Actual money |
| Cash | Immutable receipt/refund/payout movements and reconciliation | Expected commission or accrued agent compensation |
| Agent entitlement | Compensation/allocation calculation under approved policy | Actual payout |

**Business boundary:** first-release `request_type = purchase` only. Investment is a purchase purpose. Seller/owner intake, secondary market and rental workflow are excluded. Rental or unrecognized requests remain unresolved / manager review; they are not silently converted to purchase or auto-disqualified.

## 3. End-to-end traceability

| # / stage | Canonical module / source of truth | Entities / data | Responsible role | Required operation / event | Dependencies | Implementation status / provenance | Test / acceptance evidence | Gap and next action |
|---|---|---|---|---|---|---|---|---|
| 1. Inbound buyer request | Event Core CRM lead-ingress path; `key_leads` + contact identity | Contact, lead, source/channel, provider event identity, received-at, buyer request type/details | Integration or employee; manager owns unassigned queue | Create one buyer purchase lead; preserve source and provider identity; deduplicate exact retries | Trusted server/runtime, contact resolution, request contract, idempotency store | **MAIN-INTEGRATED / PARTIAL** for CRM ingress foundations; no dedicated canonical `request_type` in inspected base schema. Manual and external ingress still carry legacy `interest_type` / `interest`. PR #163/#164 merged to main (CRM/auth runtime); exact provider-specific mapping remains unknown. | Lead-ingress and idempotency patterns documented; no current end-to-end provider duplicate-delivery acceptance run. | Add/approve separate purchase discriminator and provider mapping; preserve legacy values; define stable identity collision/manual-review policy; test duplicate deliveries, changed-payload key reuse and cross-channel identity collisions. |
| 2. Lead assignment | CRM assignment repository / action policy; `key_leads.responsible_user_id`, assignment version/history | Lead, current owner, assignment version, assignment history, actor, reason | Manager; assigned agent receives work | Assign/reassign active lead; require reason for reassignment; hand off tasks explicitly | Authenticated principal, role policy, active employee/agent roster, task ownership | **MAIN-INTEGRATED / PARTIAL**. PR #163/#164 merged; assignment and manager/agent scope foundations documented. Owner-approved recipient policy: active employees with authoritative role `agent` only (Issue #48, Option A). | Static route/role contracts and concurrency specs exist; runtime/browser and concurrent reassignment acceptance NOT_RUN. | Verify manager assignment route, active-agent filtering, stale assignment version conflict, history, task disposition and notification/queue behavior. Do not silently bulk-transfer tasks. |
| 3. First contact and activity | Event Core interactions + tasks + timeline | Interaction, channel, outcome, timestamp, actor, next task/due date | Responsible agent | Record first attempt/result and next action; keep interaction, task and audit atomic | Lead assignment, current access scope, task repository, audit/idempotency | **MAIN-INTEGRATED / PARTIAL**. CRM activity/task foundation is in main; PR #163/#164 integrated the first runtime slice. | Source-level contracts and prior authored PostgreSQL tests exist; tests NOT_RUN. | Accept agent own-lead access, manager PII minimization, interaction+task+audit rollback, idempotent retry and first-contact SLA clock/working-hours semantics. |
| 4. Needs discovery / qualification | Lead + buyer requirement profile; lifecycle semantics contract | Purchase intent, purpose (own use/investment), location, budget/currency, rooms, area, payment/mortgage, horizon, must-have/preferred, unknown values | Responsible agent; manager correction subject to policy | Progressively capture requirements; record qualification separately from work status and commercial outcome | Request type contract, buyer profile schema, qualification command, audit/versioning | **PARTIAL / mixed**. Buyer requirements/matching source is identified in current baseline; however the inspected main lead schema lacks a dedicated `request_type`. Dedicated qualification command/audit and archive command are explicitly not found in reviewed CRM surface. Detailed qualification transition policy remains draft. | Domain matrix and lifecycle contract define semantics; no complete buyer profile → qualification acceptance run. | Approve exact purchase field/detail allowlist and qualification policy; preserve unknowns; no seller fields; add dedicated audited qualification command only after approval. Keep `closed`, `disqualified`, `won` and `archived` distinct. |
| 5. Developer catalogue and inventory | Canonical developer → project → property/unit catalogue | Developer, project/complex, unit, price/currency, rooms, area, floor, external availability observation, source/freshness/history | Manager / catalogue operator; agent reads and searches | Create/update canonical catalogue records; check current availability and material terms against developer source | Catalogue schema, permissions, source provenance, unit identity, freshness timestamps | **DONOR-ONLY / MISSING FROM MAIN** for the dedicated developer/project/unit catalogue repository and migration. PR #168 is an open draft with 020 catalogue migration and repository/routes; current main has no `real-estate-catalog-repository.mjs`. | PR #168 source paths and candidate tests; its PostgreSQL acceptance is explicitly NOT_RUN. | Resolve migration 020 collision first; then selectively integrate the catalogue slice, preserve developer authority and exact-decimal price strings, add source/checked-at and stale-state behavior. No inventory update is accepted until PostgreSQL/API/browser gates pass. |
| 6. Matching and shortlist | Buyer Matching v2 evaluator + SQL ranking + Event Core/BFF/Local Admin; shortlist records | Buyer requirement snapshot, candidate unit IDs, criterion result, score/explanation, unknown/unsupported criteria, shortlist status/feedback | Responsible agent | Evaluate supported criteria; show evaluated vs unknown/unsupported; add/remove shortlist candidates; refresh after requirement changes | Canonical catalogue, requirement profile, SQL/JS parity, current availability, scoped access | **DONOR-ONLY / MISSING FROM MAIN.** `buyer-matching-repository.mjs`, v2 evaluator, migration 062+ and UI/route integration are not present in the inspected main paths. Candidate implementation is on `feature/key-os-phase2-won-milestone-ui` and related donor branches. | Donor source/docs only; no main acceptance evidence. | First integrate and accept canonical catalogue; then reconcile the buyer-matching donor path and SQL/JS parity. Preserve unknown/unsupported semantics and avoid treating missing criteria as mismatch or positive match. |
| 7. Presentation / showing / feedback | Existing CRM calendar event as canonical showing; event-property links; showing feedback | Calendar event, buyer/lead, responsible agent, one or more canonical project/unit links, attendance/result, feedback versions, follow-up task | Responsible agent | Schedule showing; link selected units; record attendance/result/feedback and next action | Calendar, unit catalogue, lead access, event-property relation, feedback history, task creation | **DONOR-ONLY / NOT ESTABLISHED IN MAIN** for the showing/property-link extension. PR #151 contains migration 057 and calendar-event repository changes; its base is the PR #145 donor and the branch is highly divergent. | PR #151 source and migration only; no main/browser acceptance. | After catalogue and buyer profile/matching are accepted, selectively extend the existing calendar event. Do not create a parallel showing aggregate or import the generic workflow engine. |
| 8. Buyer decision and booking confirmation | Developer confirmation record linked to canonical unit | Lead/contact, selected canonical unit, developer, confirmation actor/time, known reservation terms/deadline/payment condition | Responsible agent; manager oversight according to approved permissions | Record confirmation received from developer for a specific unit; do not treat verbal preference or shortlist as booking | Accepted catalogue, developer confirmation, future booking identity/command, role policy, concurrency/transaction integrity | **DOCS-ONLY / MISSING FROM MAIN.** No dedicated developer booking repository/command is established in the inspected main source. The main `key_deals` table is a CRM deal identity, not proof that a booking workflow is mounted. | E2E process contract only; no main booking command or acceptance run. | Build/accept the booking record and command only after catalogue and CRM prerequisites. No mandatory link/upload for booking confirmation; no external stock mutation. |
| 9. Deal registration | Canonical CRM `key_deals` plus future booking→deal linkage | Deal, lead/contact, booked-agent snapshot, recorder identity, booking time; optional project/property refs | Authorized CRM command; manager oversight | Create deal record from a confirmed booking; preserve booked agent independently of later lead reassignment | Lead/contact, booking command, unique booking relation, transaction/idempotency, CRM authorization | **MAIN-INTEGRATED / PARTIAL** only for schema and an internal create-command primitive. Migration 011 and `deal-repository.mjs` exist, but the main README says no deal HTTP route, read/list route or lifecycle/cancellation command is mounted. Booking workflow and catalogue linkage are not complete. | Source/contract only; no HTTP/PostgreSQL/browser acceptance run. | Do not equate `key_deals` with a complete deal workflow. First implement/accept developer booking; then expose an authorized, idempotent deal command and preserve booked-agent snapshot. |
| 10. Transaction milestones and signed contract | Append-only deal lifecycle + signed-contract milestone/evidence | Deal lifecycle events, contract-signed event/time/actor, external developer handoff milestones | Responsible agent; manager confirms signed-contract milestone | Track agency transaction milestones; record signed contract separately from booking, upload and developer handoff | Deal record, allowed transition graph, actor scope, evidence policy, immutable lifecycle/audit | **MAIN-INTEGRATED / PARTIAL** for canonical lifecycle baseline per reconciliation; signed-contract evidence refinements are documented in donor branch migrations 067–073. Current audit says `contract_signed = won` is the required milestone, but acceptance remains open. | Lifecycle/contract design and readiness audit; signed-contract end-to-end acceptance NOT_RUN. | Verify exact main route, allowed actor, event immutability and signed-contract evidence semantics. Developer legal preparation/registration remains external; do not model upload or handoff as signed contract. |
| 11. Commercial outcome and lead closure | Deal lifecycle for `won/lost`; lead work status for `closed`; qualification separate | Deal outcome, lead work status, qualification status, reason/evidence, actor/time | Manager-confirmed commercial milestone; agent operates lead | Set `won` only on signed contract; `lost` only under approved loss decision; close lead work independently | Signed-contract event, lifecycle transition policy, qualification policy, audit | **MIXED / PARTIAL**. Owner semantics are approved and current lead/deal baseline exists. Dedicated qualification and archive commands are missing; full transition graph and loss evidence policy remain draft. | Lifecycle contract and readiness audit; no complete role-aware browser acceptance. | Preserve four dimensions: work status, qualification, commercial outcome and archive. Verify no booking→won, no closed→lost, no disqualified→lost and no automatic archive. Rental/unrecognized requests remain unresolved / manager review. |
| 12. Commission basis and expected receivable | Finance Core commission-basis repository; partner terms/version and evidence | Deal, partner/developer, terms version, expected amount/currency, evidence refs, confirmation flag | Finance process owner / authorized manager | Record expected commission; confirm basis only after verified partner terms/evidence | Signed deal/booking, partner terms, evidence references, exact decimal/currency handling, access/audit | **SOURCE PRESENT / NOT OPERATIONAL**. Migration 012 and internal finance repository/read-model files exist in the candidate tree, but the main server runtime does not wire them to HTTP routes or UI. | Schema/repository source only; no finance route/UI/PostgreSQL acceptance. | Mounting finance commands/read models requires separate authorization and role/evidence review. No commission basis is operationally recordable in the current UI/runtime on this evidence. |
| 13. Actual commission receipt / refunds | Finance Core immutable cash movements | Receipt movement, amount/currency/date, deal link, source evidence, partial receipts; refund/reversal if separately approved | Finance process owner | Record each actual receipt separately; reconcile to source; do not overwrite prior movements | Confirmed commission basis, exact money, idempotency, bank/source evidence, movement invariants | **SOURCE PRESENT / NOT OPERATIONAL**. Finance movement schema and internal repository commands exist, but Event Core runtime does not mount finance routes and no live finance UI/receipt flow is wired. | Source-level schema/repository only; no HTTP/PostgreSQL/browser acceptance. | Do not treat a finance table or command primitive as an operational receipt register. Finance runtime/API/UI integration and acceptance remain future work. Refund/clawback remains deferred. |
| 14. Reconciliation, agent compensation and payout | Finance Core reconciliation, agent allocation/compensation and payout ledger; owner-approved compensation policy | Reconciliation status, receipt allocation, documented direct deductions, compensation month, agent allocation/accrual, payout movement | Finance process owner / manager | Reconcile actual cash; calculate entitlement using approved rules; record payout as separate cash movement | Actual receipts, evidence, allocation policy, agent identity snapshot, period semantics, exact money | **DOCS-ONLY / NOT OPERATIONAL** for agent compensation and payout. Finance policy and some schema primitives exist, but there is no mounted compensation calculator, agent allocation workflow, payout route or live UI established by main source. | Policy/source docs only; no finance acceptance. | Keep compensation/payout outside current operational readiness. Build only after finance ledger is mounted and the approved compensation rules are translated into tested commands. |

## 4. Responsibility and permission boundary

The roles below describe operating responsibility; they do not independently grant authorization. The current action policy and server-side scope remain authoritative.

| Role | Operating responsibility | Authorization boundary / acceptance |
|---|---|---|
| Agent | First contact, needs discovery, search, shortlist, presentation/showing, buyer follow-up, developer communication, capture developer booking confirmation and deal follow-through | Must be scoped to assigned leads and linked contact/task records; no implied manager booking, lifecycle or finance permissions. Verify guessed-ID, list/search/task and reassignment behavior. |
| Manager | Intake queue, assignment/reassignment, catalogue maintenance, exception review, booking/deal oversight, signed-contract confirmation and finance operations | Manager-wide lead visibility must not leak unnecessary contact PII; verify each manager command and audit route. |
| Finance operator | Commission basis, receipts, reconciliation, allocation, payout and expenses | Current finance operations are manager-mounted in the documented source; distinct finance role/segregation of duties is not finalized. Do not invent a separate role. |
| Developer | Authoritative source for inventory availability, reservation and legal processing; supplies commission terms/payment | External counterparty. KEY OS records confirmed facts and does not reserve, hold, release or mutate developer inventory. |
| System / integration | Preserve ingress, deduplicate idempotently and queue unresolved requests | No general workflow engine or provider automation is assumed operational. |

## 5. Cross-cutting acceptance gates

These are required before Phase A can be called operationally accepted. "Specified" below does not mean passed.

| Gate | Required proof | Current disposition |
|---|---|---|
| G-01 Duplicate inbound lead / idempotency | Repeated provider delivery creates one lead; exact retry returns original result; changed payload under same key conflicts; ambiguous identity collision goes to review | Foundation/source present; end-to-end provider acceptance NOT_RUN; dedicated request type missing |
| G-02 Manager assignment | Only active authoritative agents are assignable; manager action is audited; stale assignment version conflicts; task handoff explicit | Main CRM foundation; concurrency/runtime acceptance NOT_RUN |
| G-03 Role-based CRM access / PII minimization | Agent sees only assigned lead/contact/task scope; manager list/read avoids unnecessary contact PII; guessed IDs and alternate routes cannot bypass scope | Main auth/CRM source integrated via PR #163/#164; full route/browser/security acceptance NOT_RUN |
| G-04 Buyer profile and developer catalogue | Purchase-only intake; sparse buyer profile; canonical developer→project→unit; source/freshness; no seller fields | Dedicated catalogue repository and migration are donor-only in PR #168; buyer profile/matching also donor-only. Migration 020 collision blocks import |
| G-05 Matching semantics | Evaluated/unknown/unsupported shown distinctly; no unsupported positive match; RUB-only budget behavior explicit; current availability only | Buyer Matching v2 donor-only; no main evaluator/repository established. SQL/JS/PG/browser acceptance NOT_RUN |
| G-06 Showing/calendar | One canonical calendar event; one or more selected canonical units; attendance/result/feedback/follow-up; no duplicate showing aggregate | Calendar base present; property-link extension donor-only under open PR #151 until integrated |
| G-07 Developer booking confirmation | Confirmed by developer for specific unit; actor/time/known terms recorded; no mandatory link/upload; no external stock mutation | Process contract only; no main booking command/repository established |
| G-08 One deal per confirmed booking | Unique booking identity; idempotent retry; same lead/contact/unit; separate recorder and booked agent | Main has deal schema and internal create primitive only; no mounted deal HTTP route or booking workflow; acceptance NOT_RUN |
| G-09 Immutable booked-agent snapshot | Lead reassignment after booking does not rewrite booking agent or historical compensation attribution | Contract/source requirements present; reassignment/finance integration acceptance NOT_RUN |
| G-10 Signed-contract outcome | Only manager-confirmed signed contract yields `won`; booking/upload/handoff do not; lead `closed` is independent | Semantic contract approved; route/runtime acceptance NOT_RUN |
| G-11 Finance separation | Expected commission ≠ confirmed basis ≠ actual receipt ≠ agent accrual ≠ payout | Finance schema/repository/read-model source exists but is not mounted to runtime/API/UI; no operational ledger workflow |
| G-12 Partial receipts / refunds / reconciliation | Each partial receipt separate; receipt allowed only against confirmed documentary basis; unmatched receipts remain unreconciled; no guessed allocation; refund/reversal remains deferred until policy approval | Finance schema/repository primitives not mounted; operational receipt/reconciliation path absent; refund/clawback deferred |
| G-13 Agent compensation | Approved receipt-month policy, allowed documented deductions, separate accrual and payout, payout idempotency | Policy documentation exists; operational compensation/allocation/payout workflow not established in main |
| G-14 Unknown/rental request handling | Unrecognized or rental inquiry remains unresolved / manager review; no silent purchase conversion or auto-disqualification | Contract/domain rule documented; implementation/routing acceptance not established |
| G-15 Migration safety | Unique migration identity/order, explicit dependencies, fresh-install and upgrade paths, guarded preflight, checksums and fail-closed unknown history | Migration runner improvements documented; PostgreSQL execution and schema adoption NOT VERIFIED |
| G-16 Full browser journey | Manager + at least two agents complete synthetic buyer journey without demo stores/local JSON bypasses | NOT RUN |
| G-17 Operational rehearsal | Secrets, TLS/proxy, logging, backup/restore, rollback, incident runbook and staging rehearsal | NOT RUN |

## 6. Provenance register and branch discipline

| Evidence | Provenance | How it is treated here |
|---|---|---|
| First CRM/auth runtime slice | PR #163, merged to `main`; merge commit `2ae9af9202454729c7fe17d299d456d93033dd69` | Main-integrated source; not runtime accepted |
| Manager MFA / Local Admin CRM workflow | PR #164, merged to `main`; merge commit `c01d2d46c0339437d46e44a5a0efdb644898a3cd` | Main-integrated source; MFA was separately deferred by owner for all roles; no MFA gate assumed here |
| Exact finance decimal inputs | PR #165, merged to `main`; merge commit `b8b3470f826c480e7f90895f6d3c64d6a225fc0c` | Main-integrated guard; does not prove complete Finance Core acceptance |
| Argon2id checkpoint / infra docs | PR #166/#167 merged to `main` | Documentation/source checkpoint only; no effect on buyer domain completeness |
| PR #151 workflow/showing/signed-provider work | PR #151 remains OPEN; base `feature/key-os-twenty-workspace-foundation`, head `feature/key-os-workflow-steps-integrated` | Donor/open-PR only; not treated as main-integrated |
| Later buyer/catalogue/showing/lifecycle source | `feature/key-os-phase2-won-milestone-ui` and candidate Event Core paths; donor roadmap and extraction map | Donor evidence where not independently identified in main; no blind merge or migration copy |
| PR #145 extraction map | `feature/key-os-twenty-workspace-foundation`; divergent cumulative donor branch | Inventory/reference only; do not merge wholesale |
| Buyer-to-commission process contract | `docs/operations/KEY_OS_BUYER_JOURNEY_TO_COMMISSION_E2E_CONTRACT_2026-12-13.md` | Process/domain contract only; not source implementation evidence |
| Phase A readiness audit and PR reconciliation | `docs/audits/KEY_OS_PHASE_A_MVP_READINESS_AUDIT_2026-12-13.md`; `docs/audits/KEY_OS_PR_1_151_FIRST_TECHNICAL_RECONCILIATION_2026-12-13.md` | Current documented baseline; source presence and acceptance remain distinct |

**AP-00 correction (2026-12-13):** direct main-path and runtime review confirms the dedicated developer catalogue, Buyer Matching v2, deal lifecycle and showing/property-link repositories are not present in main. Main contains a CRM/auth candidate runtime, deal schema/internal create primitive and Finance schema/repository/read-model primitives, but deal and Finance routes are not mounted; Finance is not an operational UI workflow. PR #168 is the catalogue donor and has a blocking migration-020 collision; PR #151 is a highly divergent workflow/showing donor. See `KEY_OS_AP00_BASELINE_PROVENANCE_FREEZE_2026-12-13.md` for exact SHA/path/PR evidence. This AP-00 finding supersedes the earlier broad source-status wording in this matrix.

## 7. Recommended implementation order (no code authorized by this audit)

1. **Close request and qualification semantics:** approve purchase discriminator, legacy handling, buyer detail allowlist and qualification command policy.
2. **Prove current main CRM foundation:** duplicate ingress, assignment, role scope/PII, interaction/task/audit and lifecycle separation.
3. **Accept catalogue and Buyer Matching v2:** source/freshness, SQL/JS parity, unknown/unsupported semantics, shortlist and availability.
4. **Reconcile showing extension:** inspect exact main state and PR #151 donor dependencies; selectively integrate only the required calendar-event property links and feedback behavior.
5. **Accept booking → deal → signed contract:** idempotency, unique booking/deal relation, immutable booked-agent snapshot, concurrency, rollback and `contract_signed = won`.
6. **Accept Finance Core as a separate controlled slice:** commission basis/evidence, partial receipts, reconciliation, allocation, compensation and payout; resolve report period semantics. Refund/clawback remains deferred pending policy.
7. **Run complete browser E2E and operational rehearsal:** synthetic data, manager plus two agents, database/migration, security, backup/restore and rollback.

Do not rebuild modules already present. Do not merge a cumulative donor branch. Do not apply donor migrations before unique migration ordering, dependency, fresh-install and upgrade reconciliation. Do not add a separate agent-facing Finance Agent to Phase A.

## 8. Explicit non-goals and unresolved decisions

- No seller/owner-side request, owner-owned property, secondary-market, rental, publication or Avito owner-listing workflow.
- No separate Finance Agent / agent self-service finance module in this first release.
- No automated developer inventory write/reservation.
- No mandatory attachment/link for recording developer booking confirmation.
- No refund/clawback automation until owner-approved policy exists.
- No speculative generic workflow engine expansion.
- No assumptions about legal/accounting/tax treatment, FX conversion, bank sync or developer-specific integration.
- No production release approval.

## 9. AP-00 baseline freeze and AP-01 migration proposal

AP-00 froze the source baseline and corrected main-vs-donor status. AP-01 preparation has produced `KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md`, a static design proposal for a bounded, collision-free Phase A migration sequence. It preserves main migration 020, inventories all main SQL blob SHAs, selects only required donor capabilities and records donor provenance.

**Open blockers:** catalogue/matching availability semantics (`external_availability` vs legacy donor `key_properties.status`), purchase-only `request_type` migration/backfill, full SQL dependency/constraint review, unknown applied DB history, and unavailable disposable PostgreSQL acceptance. The proposal is not an executable registry and does not authorize SQL changes.

## 10. Acceptance execution plan

The AP-00…AP-08 sequence is defined in `KEY_OS_BUYER_TO_COMMISSION_ACCEPTANCE_EXECUTION_PLAN_2026-12-13.md`. AP-00 is static review complete. AP-01 is **PREPARATION IN PROGRESS / EXECUTION BLOCKED**. The next permitted slice is static schema/dependency reconciliation only; no code or migration changes are authorized.

## 11. Disposition

This matrix is a static traceability artifact. It changes no source code, schema, migration, API, UI, permissions or financial calculations. It does not claim that any test passed. CI is not run because the monthly runner quota is exhausted; no PostgreSQL, browser, deployment or staging acceptance was run.

**Release status remains: INTERNAL_ONLY / NOT PRODUCTION APPROVED.**

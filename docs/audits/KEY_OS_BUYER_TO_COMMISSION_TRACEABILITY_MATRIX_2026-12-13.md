> **CURRENT-STATE NOTICE (2026-12-14):** Историческая traceability matrix до последних интеграций. Статусы donor-only/missing могут быть устаревшими. Для текущего main source/wiring status использовать [каталог реализации main](../architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md); бизнес-семантика buyer-to-commission остаётся применимой, если не противоречит более позднему решению владельца.

# KEY OS — Buyer-to-commission traceability matrix

**Date:** 2026-12-13  
**Status:** STATIC SOURCE / DOCUMENT TRACEABILITY REVIEW; ACCEPTANCE NOT RUN  
**Scope:** first-release buyer journey for an agency working with developer inventory; operating scale up to 10 people.  
**Release boundary at 2026-12-13 snapshot:** INTERNAL_ONLY / NOT PRODUCTION APPROVED (historical label; current product status is PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY).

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
| 1. Inbound buyer request | Event Core CRM lead-ingress path; `key_leads` + contact identity | Contact, lead, source/channel, provider event identity, received-at, buyer request type/details | Integration or employee; manager owns unassigned queue | Create one buyer purchase lead; preserve source and provider identity; deduplicate exact retries | Trusted server/runtime, contact resolution, request contract, idempotency store | **MAIN-INTEGRATED / PARTIAL** for CRM ingress foundations; no dedicated canonical `request_type` in inspected base schema. Manual and external ingress still carry legacy `interest_type` / `interest`. PR #163/#164 merged to main (CRM/auth runtime); exact provider-specific mapping remains unknown. | Lead-ingress and idempotency patterns documented; no current end-to-end provider duplicate-delivery acceptance run. | Add/approve separate purchase discriminator and provider mapping; preserve legacy values; define stable identity collision/manual-review policy; test duplicate deliveries, changed-payload key reuse and cross-channel identity collisions. Once 022 exists, buyer requirement profiles must also reject non-purchase/unresolved leads. |
| 2. Lead assignment | CRM assignment repository / action policy; `key_leads.responsible_user_id`, assignment version/history | Lead, current owner, assignment version, assignment history, actor, reason | Manager; assigned agent receives work | Assign/reassign active lead; require reason for reassignment; hand off tasks explicitly | Authenticated principal, role policy, active employee/agent roster, task ownership | **MAIN-INTEGRATED / PARTIAL**. PR #163/#164 merged; assignment and manager/agent scope foundations documented. Owner-approved recipient policy: active employees with authoritative role `agent` only (Issue #48, Option A). | Static route/role contracts and concurrency specs exist; runtime/browser and concurrent reassignment acceptance NOT_RUN. | Verify manager assignment route, active-agent filtering, stale assignment version conflict, history, task disposition and notification/queue behavior. Do not silently bulk-transfer tasks. |
| 3. First contact and activity | Event Core interactions + tasks + timeline | Interaction, channel, outcome, timestamp, actor, next task/due date | Responsible agent | Record first attempt/result and next action; keep interaction, task and audit atomic | Lead assignment, current access scope, task repository, audit/idempotency | **MAIN-INTEGRATED / PARTIAL**. CRM activity/task foundation is in main; PR #163/#164 integrated the first runtime slice. | Source-level contracts and prior authored PostgreSQL tests exist; tests NOT_RUN. | Accept agent own-lead access, manager PII minimization, interaction+task+audit rollback, idempotent retry and first-contact SLA clock/working-hours semantics. |
| 4. Needs discovery / qualification | Lead + buyer requirement profile; lifecycle semantics contract | Purchase intent, purpose (own use/investment), location, budget/currency, rooms, area, payment/mortgage, horizon, must-have/preferred, unknown values | Responsible agent; manager correction subject to policy | Progressively capture requirements; record qualification separately from work status and commercial outcome | Request type contract, buyer profile schema, qualification command, audit/versioning | **PARTIAL / mixed**. Buyer requirements/matching source is identified in current baseline; however the inspected main lead schema lacks a dedicated `request_type`. Dedicated qualification command/audit and archive command are explicitly not found in reviewed CRM surface. Detailed qualification transition policy remains draft. | Domain matrix and lifecycle contract define semantics; no complete buyer profile → qualification acceptance run. | Approve exact purchase field/detail allowlist and qualification policy; preserve unknowns; no seller fields; add dedicated audited qualification command only after approval. Keep `closed`, `disqualified`, `won` and `archived` distinct. |
| 5. Developer catalogue and inventory | Canonical developer → project → property/unit catalogue | Developer, project/complex, unit, price/currency, rooms, area, floor, external availability observation, source/freshness/history | Manager / catalogue operator; agent reads and searches | Create/update canonical catalogue records; check current availability and material terms against developer source | Catalogue schema, permissions, source provenance, unit identity, freshness timestamps | **DONOR-ONLY / MISSING FROM MAIN** for the dedicated developer/project/unit catalogue repository and migration. PR #168 is an open draft with 020 catalogue migration and repository/routes; current main has no `real-estate-catalog-repository.mjs`. | PR #168 source paths and candidate tests; its PostgreSQL acceptance is explicitly NOT_RUN. | Resolve migration 020 collision first; then selectively integrate the catalogue slice, preserve developer authority and exact-decimal price strings. `key_properties` has no `status`; use `external_availability` + `availability_checked_at`. Add DB checks for availability/price timestamps. No freshness threshold is approved, so values are last-reported observations and require manual/developer reconfirmation before a client-facing promise. |
| 6. Matching and shortlist | Buyer Matching v2 evaluator + SQL ranking + Event Core/BFF/Local Admin; shortlist records | Buyer requirement snapshot, candidate unit IDs, criterion result, score/explanation, unknown/unsupported criteria, shortlist status/feedback | Responsible agent | Evaluate supported criteria; show evaluated vs unknown/unsupported; add/remove shortlist candidates; refresh after requirement changes | Canonical catalogue, requirement profile, SQL/JS parity, current availability, scoped access | **DONOR-ONLY / MISSING FROM MAIN.** `buyer-matching-repository.mjs`, v2 evaluator, migration 062+ and UI/route integration are not present in the inspected main paths. Candidate implementation is on `feature/key-os-phase2-won-milestone-ui` and related donor branches. | Donor source/docs only; no main acceptance evidence. | First integrate and accept canonical catalogue; then adapt all property-status reads to `external_availability` + `availability_checked_at`. The exact repository requires timestamps for non-unknown availability and non-null prices; canonical SQL must enforce the same. Do not treat source observations as live inventory; until freshness policy is approved, require reconfirmation before client promises. Preserve unknown/unsupported criteria and SQL/JS parity. |
| 7. Presentation / showing / feedback | Existing CRM calendar event as canonical showing; event-property links; showing feedback | Calendar event, buyer/lead, responsible agent, one or more canonical project/unit links, attendance/result, feedback versions, follow-up task | Responsible agent | Schedule showing; link selected units; record attendance/result/feedback and next action | Calendar, unit catalogue, lead access, event-property relation, feedback history, task creation | **DONOR-ONLY / NOT ESTABLISHED IN MAIN** for the showing/property-link extension. PR #151 contains migration 057 and calendar-event repository changes; its base is the PR #145 donor and the branch is highly divergent. | PR #151 source and migration only; no main/browser acceptance. | After catalogue and buyer profile/matching are accepted, selectively extend the existing calendar event. Replace property `status` reads with external availability observations, add the composite lead/contact FK using main migration 009, and prove agent/time-window checks. Add TRUNCATE protection to feedback history; direct-SQL actor/end-time enforcement remains a specific acceptance decision. Do not create a parallel showing aggregate or import the generic workflow engine. |
| 8. Buyer decision and booking confirmation | Developer confirmation record linked to canonical unit | Lead/contact, selected canonical unit, developer, confirmation actor/time, known reservation terms/deadline/payment condition | Responsible agent; manager oversight according to approved permissions | Record confirmation received from developer for a specific unit; do not treat verbal preference or shortlist as booking | Accepted catalogue, developer confirmation, future booking identity/command, role policy, concurrency/transaction integrity | **DOCS-ONLY / MISSING FROM MAIN.** No dedicated developer booking repository/command is established in the inspected main source. The main `key_deals` table is a CRM deal identity, not proof that a booking workflow is mounted. | E2E process contract only; no main booking command or acceptance run. | Build/accept the booking record and command only after catalogue and CRM prerequisites. No mandatory link/upload for booking confirmation; no external stock mutation. |
| 9. Deal registration | Canonical CRM `key_deals` plus future booking→deal linkage | Deal, lead/contact, booked-agent snapshot, recorder identity, booking time; optional project/property refs | Authorized CRM command; manager oversight | Create deal record from a confirmed booking; preserve booked agent independently of later lead reassignment | Lead/contact, booking command, unique booking relation, transaction/idempotency, CRM authorization | **MAIN-INTEGRATED / PARTIAL** only for schema and an internal create-command primitive. Migration 011 and `deal-repository.mjs` exist, but the main README says no deal HTTP route, read/list route or lifecycle/cancellation command is mounted. Booking workflow and catalogue linkage are not complete. | Source/contract only; no HTTP/PostgreSQL/browser acceptance run. | Do not equate `key_deals` with a complete deal workflow. First implement/accept developer booking; then expose an authorized, idempotent deal command and preserve booked-agent snapshot. |
| 10. Transaction milestones and signed contract | Append-only deal lifecycle + signed-contract milestone/evidence | Deal lifecycle events, contract-signed event/time/actor, external developer handoff milestones | Responsible agent; manager confirms signed-contract milestone | Track agency transaction milestones; record signed contract separately from booking, upload and developer handoff | Deal record, allowed transition graph, actor scope, evidence policy, immutable lifecycle/audit | **DONOR-ONLY / MISSING FROM MAIN.** Main has a deal schema and internal create primitive, but no lifecycle repository/route or signed-contract milestone command. Lifecycle migrations 026 and 071–073 remain donor-only. | Donor source/contracts only; no main route, PostgreSQL or browser acceptance. | Integrate a manager-confirmed `contract_signed` event with required `signed_at`; attachment evidence remains optional. Developer legal preparation/registration remains external. Expose `won` as a derived commercial read-model outcome from the manager-confirmed `contract_signed` event; do not write it into operational `key_leads.status` or duplicate it as a writable field without separate approval. |
| 11. Commercial outcome and lead closure | Deal lifecycle for `won/lost`; lead work status for `closed`; qualification separate | Deal outcome, lead work status, qualification status, reason/evidence, actor/time | Manager-confirmed commercial milestone; agent operates lead | Set `won` only on signed contract; `lost` only under approved loss decision; close lead work independently | Signed-contract event, lifecycle transition policy, qualification policy, audit | **PARTIAL / NOT OPERATIONAL END-TO-END.** Lead/deal schema exists, but no main lifecycle route is mounted. Static donor review found that `deal-lifecycle-repository` appends `contract_signed` and deal audit events; main has no persisted `commercial_outcome` field, so the derived read-model contract must be explicit. | Static donor source review; no main lifecycle route or derived commercial-outcome read model in main; browser acceptance NOT_RUN. | Preserve four independent dimensions: work status, qualification, commercial outcome and archive. Derive `won` only from manager-confirmed `contract_signed`; never overload operational status. `lost` awaits an approved reason/evidence policy. Verify no booking→won, no closed→lost, no disqualified→lost and no automatic archive. Rental/unrecognized requests remain unresolved / manager review. |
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
| G-10 Signed-contract outcome | Only manager-confirmed signed contract yields `won`; booking/upload/handoff do not; lead `closed` is independent | Semantic contract approved; lifecycle donor-only; `contract_signed` does not currently sync the lead outcome; route/runtime acceptance NOT_RUN |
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

AP-00 froze the source baseline and corrected main-vs-donor status. AP-01 preparation has produced `KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md`, a static design proposal for a bounded Phase A migration sequence. The donor lifecycle repository also does not synchronize `contract_signed` to lead `won`; this is an AP-05 integration gate. It preserves main migration 020, inventories all main SQL blob SHAs, selects only required donor capabilities and records donor provenance.

**Open blockers:** catalogue/matching/calendar availability semantics (`external_availability` vs donor property `status` references); checked-timestamp DB constraints and unapproved freshness window; calendar lead/contact pair integrity and showing actor/time-window enforcement; purchase-only `request_type` migration/backfill plus AP-02 ingress contract; derived `won` read model/no writable commercial outcome field; SQL transaction/idempotency and PostgreSQL-version review; unknown applied DB history; unavailable disposable PostgreSQL acceptance. The proposal is not an executable registry and does not authorize SQL changes.

## 10. Acceptance execution plan

The AP-00…AP-08 sequence is defined in `KEY_OS_BUYER_TO_COMMISSION_ACCEPTANCE_EXECUTION_PLAN_2026-12-13.md`. AP-00 is static review complete. AP-01 is **PREPARATION IN PROGRESS / EXECUTION BLOCKED**. The next permitted slice is static schema/dependency reconciliation only; no code or migration changes are authorized.

## 11. Disposition

This matrix is a static traceability artifact. It changes no source code, schema, migration, API, UI, permissions or financial calculations. It does not claim that any test passed. CI is not run because the monthly runner quota is exhausted; no PostgreSQL, browser, deployment or staging acceptance was run.

**Historical 2026-12-13 release label:** INTERNAL_ONLY / NOT PRODUCTION APPROVED. Current product status is PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY, as recorded in the current-main correction below.


### AP-01 second-pass SQL review update (2026-12-13)

The 021–040 donor SQL files have now been inspected individually against main 001/003/005/009/011/020 foundations. Additional blockers: 025 has unguarded unique/FK constraints and needs property→project consistency; 027 and 033 lack explicit transaction wrappers; 033 and 035 lack TRUNCATE protection despite immutable-history intent; 026 status constraints do not enforce the full transition graph; 036 requires preflight of existing outbox event/entity pairs; 038 validates historical status values but leaves signed-evidence check NOT VALID; 034 requires PostgreSQL 12+ JSONPath. The 031 no-show recontact migration remains conditional pending first-release scope confirmation. See AP-01 proposal §12 for per-file dependency findings. No migration executed.

### AP-01 runner-boundary reconciliation (2026-12-13)

Migration safety is not yet operationally established. Event Core has a PostgreSQL 16 acceptance harness that applies SQL files explicitly inside tests, but no manifest-backed Event Core migration runner/history/checksum mechanism was found in the inspected server package. The Local Admin checksum migrator is separate and must not be used for Event Core; its own runner does not enforce the acceptance wrapper's host/database target guard before connecting.

AP-01 therefore also requires an Event Core-specific explicit manifest/runner, pre-connection target guard, advisory serialization, transactional DDL+history checksum, fail-closed history handling, and fresh-install plus known-baseline upgrade acceptance. PostgreSQL 16 is the current candidate test target. Source presence and static test contracts do not count as executed migration acceptance.

### AP-01 owner decisions (2026-12-13)

The migration allowlist remains draft pending the owner/security choices recorded in proposal §14: migration 031 first-release scope; DB guards for showing actor/end-time and lifecycle transitions; attachment actor FK/retention; treatment of historical signed-evidence rows; availability freshness SLA; and project-only booking validity. Technical preflights (pair mismatches, lifecycle seed coverage, outbox event types, historical status/request intent) remain mandatory regardless of those choices. No schema or runtime changes have been applied.

### AP-01 canonical manifest provenance (2026-12-13)

The proposed canonical migration slots 021–040 now have a source identity inventory in AP-01 proposal §15. Every donor-backed slot is tied to an exact source ref and Git blob SHA; 022 is custom. These are provenance identifiers, not SHA-256 content checksums. Required rewrites are 023, 025, 028, 033 and 035. Migration 031 is deferred from first-release allowlist pending owner decision. Main baseline anchors 001, 009, 011 and protected 020 are recorded. No SQL has been authored/applied; no migration is approved by inventory completion alone.
### AP-01 main migration dependency correction (2026-12-13)

The base dependency graph is now object-level rather than shorthand. Main 003 creates key_users/interactions/tasks; 004 adds responsible_user_id and depends on 003; 005 creates key_audit_events and explicitly requires 003 + 004; 009 creates the lead/contact composite key; 011 creates key_deals and its insert trigger writes key_audit_events, therefore requiring 003/005/009. Main 020 remains protected. Proposed 022 requires 001 leads only (not users); 023 requires 003; 025 requires 005/011/023; 029 requires 005/021. Full edges and blob provenance are in proposal §§15.3–15.4.

The proposed donor sequence remains static review only; fresh install requires the existing main chain through 020, while upgrade requires independently verified applied history. No SQL changes or execution occurred.
### AP-01 migration atomicity reconciliation (2026-12-13)

Canonical migration atomicity requires the Event Core runner to own each transaction, execute the canonical SQL body, write the migration ID/checksum history row, then commit once. Donor 034 attachments and 074 calendar idempotency have no explicit BEGIN/COMMIT; the other 17 donor files do. Canonical rewrites must strip donor transaction controls so no embedded COMMIT can split DDL from the history insert. Runner must wrap all 20 proposed slots uniformly.

Donor 025 unguarded constraint additions and donor 026 lifecycle seed backfill remain mandatory preflight/rewrite gates. See proposal §15.5. No migration was executed.
### AP-01 append-only enforcement gaps (2026-12-13)

Append-only enforcement must cover UPDATE, DELETE and TRUNCATE. Donor 074/slot 033 and 063/slot 035 block UPDATE/DELETE but lack TRUNCATE guards; canonical rewrites must add them. Donor 057/slot 032 has an insert/showing guard but no update/delete/truncate policy for event-property links. Donor 035/slot 028 calendar events are operationally mutable and have no dedicated TRUNCATE guard; application roles must be denied TRUNCATE and cascade behavior tested. Detailed table-level review is in proposal §15.6.
### AP-01 database role/grant evidence gap (2026-12-13)

No CREATE ROLE, GRANT, REVOKE or ALTER DEFAULT PRIVILEGES statements were found in the inspected main foundation or selected donor SQL. The Event Core server source uses one DATABASE_URL for the application pool; a separate migration identity is not evidenced. Effective deployment grants are therefore UNKNOWN, not assumed safe or unsafe.

AP-01 requires a restricted migration role separate from a non-owner runtime role; runtime cannot perform DDL, disable triggers, escalate privileges or TRUNCATE; append-only tables deny UPDATE/DELETE/TRUNCATE. Acceptance must inspect actual role memberships, schema/table/sequence/function/default privileges and prove both allowed operations and denied escalation/mutation paths. See proposal §15.7.

## Current-main buyer-to-commission source and policy correction — 2026-12-24

The 2026-12-13 matrix remains a historical process/source trace. Its current-state notice directs readers to the Implementation Catalog, and the following specific rows are now superseded by current main:

- **Buyer Matching:** it is not donor-only/missing. Current main contains Buyer Matching V1/V2 source and migrations 024/025 in the active 001–025 manifest; the first-slice runtime and CRM HTTP/BFF have the bounded Buyer Matching composition. This is source/runtime wiring evidence only; tests, PostgreSQL and browser acceptance remain NOT_RUN. Migration 062 and the proposed 021–040 donor sequence are not active.
- **Calendar/showing:** the showing/calendar and feedback capability in #187 remains an OPEN / DRAFT candidate, not an active first-slice route/runtime. Do not mark the showing, multi-property event or feedback steps accepted.
- **Deal lifecycle / booking:** a deal-lifecycle repository exists as source, but the deal/booking HTTP/runtime/UI path is not mounted. The owner-approved boundary is that the developer owns inventory availability and reservation confirmation; KEY OS records developer-confirmed booking evidence and agency-side deal progress. No KEY OS reservation, hold, lock, release or inventory mutation is permitted.
- **Attachments:** source-only; storage/scanner composition, HTTP/UI, active schema and provider provisioning remain absent/deferred. Upload is unavailable.
- **Finance:** Finance repositories, read models, calculation/UI components and some schema are source-present, but the current Event Core server/first-slice runtime, CRM HTTP and Local Admin BFF do not mount a Finance API/workspace. The matrix's older statement that Finance operations are manager-mounted is stale. No finance role or segregation-of-duties rule is inferred.
- **General workflow:** outbox, scheduler and execution foundations do not establish an operational dispatcher/step runner; see current Implementation Catalog and §§13.1G103/G106.

Current product status is PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. The buyer-to-commission business sequence remains a process contract, not an accepted application journey. Keep expected commission, actual cash receipt, reconciliation, agent accrual and payout as distinct events. No source, schema, permission, route, finance policy or business rule is changed by this correction.

# KEY OS — Buyer-to-commission acceptance execution plan

**Date:** 2026-12-13  
**Status:** AP-00 STATIC BASELINE FROZEN; AP-01 BLOCKED BY MIGRATION ID COLLISION / NOT AN IMPLEMENTATION AUTHORIZATION  
**Release boundary at 2026-12-13 snapshot:** INTERNAL_ONLY / NOT PRODUCTION APPROVED (historical label; current product status is PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY)  
**Scope:** first agency team up to 10 people; buyer purchase requests and developer inventory only.

## 1. Objective

Turn the Buyer-to-Commission Traceability Matrix into a dependency-ordered acceptance program. The objective is to prove the existing main-integrated foundation, selectively reconcile donor-only extensions, and then accept the complete buyer-to-commission journey.

This plan does not authorize code, schema, migration, API, UI, permission, finance-policy or production changes. Each implementation package requires a separate explicit authorization after its acceptance prerequisites and exact source provenance are confirmed.

## 2. Governing documents

- `KEY_OS_BUYER_TO_COMMISSION_TRACEABILITY_MATRIX_2026-12-13.md` — canonical stage-by-stage source and gap map.
- `KEY_OS_BUYER_JOURNEY_TO_COMMISSION_E2E_CONTRACT_2026-12-13.md` — business semantics and 14-stage journey.
- `KEY_OS_PHASE_A_MVP_READINESS_AUDIT_2026-12-13.md` — Phase A readiness and existing acceptance gaps.
- `KEY_OS_PR_1_151_FIRST_TECHNICAL_RECONCILIATION_2026-12-13.md` — PR/source provenance and main-vs-donor distinction.
- `KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md` — route, role, PII, idempotency and concurrency contracts.
- `KEY_OS_DONOR_IMPLEMENTATION_MASTER_ROADMAP_2026-12-12.md` — donor source inventory and extraction dependencies.
- `AGENT_COMPENSATION_POLICY.md` and `CFO_COCKPIT_DATA_CONTRACT.md` — Finance Core and agent compensation policy.

If documents conflict, explicit owner decisions and the current canonical traceability matrix take precedence over older donor roadmap wording. Historical matrix `KEY_OS_BUYER_JOURNEY_TRACEABILITY_MATRIX_2026-12-13.md` is superseded and must not be used as the active execution map.

## 3. Execution rules

1. **Main first:** prove what is already in `main` before considering donor code.
2. **No blind merges:** do not merge cumulative donor branches or whole PRs as a shortcut. Extract only bounded capabilities after file-level comparison.
3. **No migration guessing:** inspect current main migration registry, checksums, dependencies, fresh-install and upgrade paths before any donor migration is considered.
4. **No test claims without evidence:** source inspection, authored tests, executed tests and accepted behavior are four different states.
5. **No CI claim:** monthly GitHub Actions quota is exhausted. CI remains unavailable until quota resets or a separately approved runner is configured.
6. **Synthetic data only:** no real customer PII or production database in acceptance.
7. **Fail closed:** unresolved identity collisions, unknown criteria, stale inventory, unauthorized actions and unmatched cash remain explicit exceptions, not guessed success.
8. **One source of truth:** Event Core/PostgreSQL owns canonical CRM and Finance data; Local Admin/BFF is a client/workspace, not a second database.
9. **Business scope stays fixed:** purchase only; developer-owned supply; no seller intake, secondary market, rental workflow or separate agent-facing Finance Agent.
10. **Release remains blocked** until all required gates pass and the owner explicitly approves the next release stage.

## 4. Dependency-ordered work packages

### AP-00 — Baseline and provenance freeze

**Purpose:** ensure every acceptance run refers to the same source baseline.

**Prerequisites:** none.

**Work:**
- Record exact `main` HEAD, repository state and relevant PR merge commits.
- Reconcile current source paths for CRM, catalogue, matching, calendar, booking/deal, lifecycle and Finance Core.
- Record each candidate donor branch, commit and changed-file list; mark open PR #151 donor-only unless independently merged.
- Verify canonical migration registry, applied migration history assumptions, checksums and duplicate migration IDs without applying anything.
- Identify any stale documentation links and superseded source maps.

**Exit criteria:**
- One immutable baseline SHA is recorded.
- Each capability has a verified main path or explicit donor-only/missing status.
- No unresolved claim that donor code is already integrated.
- Migration dependency inventory is complete enough to design a safe disposable-database test.

**Evidence:** `KEY_OS_AP00_BASELINE_PROVENANCE_FREEZE_2026-12-13.md` records main HEAD `8b287a5b06002e3e1d3d249955182b2cf49341cc`, PR/branch provenance, main-vs-donor paths and migration order.

**Gate:** AP-00 static baseline freeze is complete. Migration uniqueness is **not** complete: main owns `020_crm_history_integrity.sql`, while PR #168 proposes `020_real_estate_catalog.sql` and its registry omits the main 020. Therefore AP-01 is BLOCKED until a unique registry/dependency plan is reviewed. No migration execution is authorized.

### AP-01 — Database and migration chain acceptance

**Purpose:** prove the persistence substrate before testing business workflows.

**Prerequisites:** AP-00 static freeze complete; a reviewed unique migration registry preserving main 020 and explicit donor dependencies; disposable PostgreSQL environment available.

**Work:**
- Reconcile the bounded migration proposal in `KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md`; it is a design document, not an executable allowlist.
- Preserve main migrations and blob identities, especially `020_crm_history_integrity.sql`; do not apply PR #168's registry as written.
- Align Buyer Matching, Calendar and Showing Feedback to the selected catalogue: `key_properties` has `external_availability` + `availability_checked_at` and has no `status` column; `status` belongs only to developers/projects.
- Add database CHECK constraints matching the catalogue repository: unknown availability has no checked timestamp; available/unavailable require one; non-null price requires `price_checked_at`.
- No numeric availability freshness window is approved. Treat values as last-reported observations; require manual/developer reconfirmation before any client-facing availability promise until an explicit freshness policy is approved.
- Add calendar `(lead_id, contact_id)` composite FK to main migration 009's `key_leads_lead_contact_uq`, after mismatch preflight.
- Design the purchase-only `request_type` migration with explicit legacy preflight/backfill rules; ambiguous/rental/unsupported records remain NULL/unresolved. API/form/provider/read-model changes belong to AP-02.
- Reconcile exact dependencies for queue/outbox, calendar/showing, buyer matching, booking/deal lifecycle and optional signed-contract evidence; exclude the generic workflow engine and Finance Agent.
- Validate ordered migration IDs, checksums, SQL references, constraint idempotency, preflight rules and migration-history strategy.
- Rewrite 023 to add database timestamp consistency checks; rewrite 025 with guarded constraints and property-requires-project CHECK; rewrite 028 with the composite lead/contact FK.
- Harden 033 and 035 with TRUNCATE guards; wrap 027 and 033 in the migration runner transaction and ledger boundary.
- Preflight 026 lifecycle seed coverage/status values, 036 outbox event/entity pairs, 038 historical lifecycle status values, and all existing calendar/deal references.
- Decide whether 031 no-show recontact tasks belong in the first-release executable allowlist; keep it conditional until the operational scope is confirmed.
- Add purchase-only enforcement for buyer requirement profiles after 022, not just for intake creation.
- Review showing actor/time-window enforcement at repository and database boundaries, explicit transaction wrappers, append-only/truncate behavior and pinned PostgreSQL version.
- Run a fresh database installation from zero.
- Run supported upgrade path from the documented baseline.
- Verify constraints, indexes, foreign keys, transaction rollback and migration idempotency expectations.
- Verify unknown/modified migration history fails safely.
- Do not use production or personal data.

**Exit criteria:**
- Fresh install and supported upgrade both finish cleanly.
- Schema invariants and required constraints are verified.
- Invalid database identity/history and checksum drift fail closed.
- A repeat run behaves according to the migration contract without duplicate effects.

**Evidence:** reviewed registry and provenance manifest, sanitized logs, schema snapshots, migration history, SQL assertions, failure-case results. Current design proposal: `KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md`.

**Gate:** no CRM, booking or finance acceptance against a database whose migration chain is not proven.

### AP-02 — CRM ingress, assignment and activity

**Purpose:** accept the first employee workflow on main-integrated CRM.

**Prerequisites:** AP-01 passed; authenticated Event Core and Local Admin test environment.

**Work:**
- Test inbound lead creation and provider retry/idempotency.
- Test exact duplicate retry, changed payload under same idempotency key and ambiguous contact identity collision.
- Implement `request_type='purchase'` in the manual form, HTTP validation, manual repository, trusted provider/webhook normalization and lead read models; preserve `interest_type`/`interest` as enquiry details.
- Remove caller-supplied operational `status` from lead creation; server initializes work status `new` and qualification `pending`.
- Keep `request_details` buyer-only; do not add seller/owner fields. Legacy and unrecognized records remain NULL/unresolved unless structured source evidence proves purchase.
- Test manager assignment to active employees with authoritative role `agent` only.
- Test reassignment history, optimistic version conflict and explicit task handoff.
- Test agent record scope, manager PII minimization, guessed IDs and alternate route access.
- Test interaction + next task + audit atomicity and retry behavior.
- Verify `closed`, `disqualified`, `won` and `archived` remain distinct dimensions; `won` is derived from signed-contract lifecycle, never written into operational `key_leads.status`.
- Prevent buyer requirement profiles/shortlists from attaching to rental, unknown or otherwise unresolved leads.

**Exit criteria:**
- Duplicate delivery creates no duplicate lead.
- Ambiguous identity is not silently merged.
- Only eligible agents can be assigned.
- Cross-agent PII access is denied.
- Reassignment preserves history and tasks are explicitly handled.
- Interaction/task/audit operations are atomic and retry-safe.
- Unrecognized/rental requests remain unresolved / manager review.

**Evidence:** API tests, PostgreSQL concurrency tests, role × action × scope negative tests, browser walkthrough.

**Gate:** do not proceed to full buyer workflow if identity, ownership or PII scope is unsafe.

### AP-03 — Developer catalogue, buyer requirements and matching

**Purpose:** prove buyer-to-supply matching without inventing inventory facts.

**Prerequisites:** AP-01 passed; AP-02 lead/contact scope accepted.

**Work:**
- Verify canonical developer → project/complex → unit identifiers and relationships.
- Verify source attribution, last-confirmed timestamp, stale-data handling and price/availability update permissions.
- Verify buyer purchase requirement profile and progressive updates.
- Verify matching v2 SQL/JS parity, supported criteria, deterministic ranking and explanation.
- Verify missing, unknown and unsupported criteria remain distinct from mismatch.
- Verify RUB-only budget behavior and supported location/rooms/area constraints.
- Verify shortlist lifecycle and that stale/unavailable units cannot be presented as currently available without reconfirmation.

**Exit criteria:**
- Catalogue records have traceable source/freshness.
- Buyer profile contains only approved purchase criteria; no seller details.
- SQL and JS evaluator results agree for fixtures.
- Unknown/unsupported criteria never become false positive matches.
- Shortlist preserves canonical unit IDs and user/agent feedback.
- Availability is always treated as developer-authoritative.

**Evidence:** catalogue fixtures, SQL/JS parity report, synthetic matching dataset, API/browser tests.

**Gate:** no showing/booking test using stale or untraceable inventory.

### AP-04 — Calendar showing and feedback

**Purpose:** complete presentation and visit workflow on the existing Calendar Event aggregate.

**Prerequisites:** AP-01 through AP-03 passed.

**Work:**
- Confirm current main calendar event contract and property-link schema.
- Reconcile donor-only property-link/showing changes file by file, including PR #151 and migration dependencies.
- Ensure one calendar event can reference multiple canonical units.
- Verify event outcomes (held, buyer no-show, other not held), attendance, overall reaction and per-unit feedback.
- Verify event outcome, timeline interaction and follow-up task are atomic and idempotent.
- Verify reschedule/cancel and ownership behavior.

**Exit criteria:**
- No duplicate showing aggregate is introduced.
- One showing can link multiple selected units.
- Attendance and per-unit feedback persist correctly.
- Follow-up task is created exactly once.
- Calendar retries do not duplicate events or interactions.
- Donor migration dependencies are reconciled and safe for fresh install and upgrade.

**Evidence:** migration dependency report, browser walkthrough, API and concurrency tests.

**Gate:** do not import PR #151 wholesale; if the bounded property-link extension cannot be isolated safely, record blocker and redesign extraction.

### AP-05 — Developer-confirmed booking, deal and signed contract

**Purpose:** prove the agency transaction record while keeping inventory authority with the developer.

**Prerequisites:** AP-01 through AP-04 passed.

**Work:**
- Verify exact main booking/deal command and fields.
- Confirm developer confirmation can be recorded without mandatory link/upload.
- Integrate the donor lifecycle command only after its schema chain is accepted; require manager-confirmed `contract_signed` and `signed_at`, with optional attachment evidence.
- Expose commercial outcome in the read model from the canonical deal lifecycle: manager-confirmed `contract_signed` derives `won`; do not add a second writable lead outcome or write `won` to operational `key_leads.status` without separate approval. `lost` remains deferred until its reason/evidence policy is approved.
- Prove booking alone never yields `won`; lead `closed` remains independent.
- Confirm the selected canonical unit and known reservation terms are recorded; no external inventory mutation occurs.
- Verify one deal per distinct confirmed booking, unique booking relation and idempotent retry.
- Verify booked-agent snapshot is immutable after lead reassignment.
- Verify separate recorder identity and booked-agent identity.
- Verify deal lifecycle events are append-only and actor-authorized.
- Verify booking, handoff and document upload cannot mark deal `won`.
- Verify only signed-contract confirmation yields `won`; lead `closed` remains independent.

**Exit criteria:**
- Repeated booking/deal command creates exactly one deal.
- Distinct confirmed bookings may create distinct deals from one lead.
- Deal links correct lead/contact/developer/project/unit.
- Reassignment does not alter historical booked agent.
- KEY OS does not reserve/hold/release or mark developer stock.
- `won` requires signed-contract milestone.
- Booking confirmation does not require uploaded proof; finance basis rules remain separate.

**Evidence:** PostgreSQL unique/concurrency/rollback tests, role-aware API tests, complete browser transaction walkthrough.

**Gate:** no commission acceptance until booking/deal and signed-contract semantics pass.

### AP-06 — Finance Core: commission basis to payout

**Purpose:** prove financial facts remain separate, immutable and reconcilable.

**Prerequisites:** AP-05 passed; finance policy and data contract reconciled.

**Work:**
- Verify partner terms/version and evidence required to confirm commission basis.
- Verify expected commission is not cash.
- Enforce no receipt without confirmed documentary commission basis.
- Verify exact decimal path through repository, kernel/adapters, snapshot/view-model and manager UI; PR #165 alone is not end-to-end proof.
- Verify partial receipts as separate immutable movements, duplicate protection and source reconciliation.
- Keep unmatched receipts unreconciled; no guessed allocation.
- Verify agent allocation uses immutable booked-agent identity and owner-approved compensation policy.
- Verify receipt month, compensation month, own-client classification, documented direct deductions and post-departure receipt entitlement.
- Verify payout is a separate movement from accrual and is idempotent.
- Keep refund/reversal/clawback routes disabled/deferred until owner-approved policy exists.

**Exit criteria:**
- Commission basis is confirmed only with verified terms/evidence.
- No receipt is accepted against an unconfirmed basis.
- Partial receipts and corrections are immutable and traceable.
- Reconciliation ties receipts to commission basis without silently changing source movements.
- Allocation and payout follow approved policy and period semantics.
- Finance Core and manager CFO Cockpit share one proven source of truth.
- No agent-facing Finance Agent is added to Phase A.

**Evidence:** finance fixture suite, exact-money boundary tests, ledger invariants, reconciliation reports, role-aware browser walkthrough.

**Gate:** no real payouts or financial production data before explicit finance acceptance.

### AP-07 — Full buyer-to-commission browser E2E

**Purpose:** prove the journey works for actual employee roles, not just isolated APIs.

**Prerequisites:** AP-01 through AP-06 passed.

**Work:**
- Use synthetic developer, project, units, buyer contacts and test employees.
- Run one manager and at least two agents through separate lead ownership scopes.
- Complete ingress → assignment → first contact → needs → catalogue/matching → shortlist → showing → developer-confirmed booking → deal → signed contract → commission basis → partial receipt(s) → reconciliation → allocation → payout.
- Exercise negative paths: duplicate ingress, reassignment, stale inventory, unknown matching criteria, no-show, booking retry, missing commission evidence, unmatched receipt and unauthorized finance access.
- Confirm no local/demo JSON fallback is used in authenticated mode.

**Exit criteria:**
- All required happy paths and negative paths pass.
- No cross-agent PII leaks.
- No duplicate records or money movements.
- Every state change has attributable audit history.
- Browser, BFF and Event Core use the same canonical source of truth.

**Evidence:** test run IDs, screenshots/video where appropriate, sanitized logs, database assertions, defect list and sign-off.

### AP-08 — Operational rehearsal and controlled pilot decision

**Purpose:** ensure the system can be operated safely before any real-data pilot.

**Prerequisites:** AP-07 passed.

**Work:**
- Verify secrets handling, TLS/proxy, session controls, rate limits and logging.
- Exercise backup and restore, rollback and recovery runbooks.
- Verify attachment scanning/retention where attachments are supported.
- Verify monitoring, alerting, access review and incident response.
- Train manager and agents on exception queues and unresolved requests.
- Review data retention, privacy and legal/accounting boundaries with appropriate owners.
- Produce a release decision record.

**Exit criteria:**
- Restore and rollback are demonstrated.
- Critical operational/security defects are closed.
- Role access and audit review are signed off.
- Owner explicitly authorizes controlled pilot.
- Production approval is recorded separately; this plan itself never grants it.

## 5. Priority and dependency graph

```text
AP-00 Baseline / provenance
  └── AP-01 Database / migrations
       └── AP-02 CRM ingress / assignment / activity
            └── AP-03 Developer catalogue / buyer profile / matching
                 └── AP-04 Calendar showing / feedback
                      └── AP-05 Booking / deal / signed contract
                           └── AP-06 Finance Core / commission / payout
                                └── AP-07 Full browser E2E
                                     └── AP-08 Operational rehearsal / pilot decision
```

Some work can be prepared in parallel as documentation-only review, but acceptance gates remain sequential. Finance policy clarification may proceed during AP-03/AP-04, but financial acceptance cannot pass before AP-05.

## 6. Immediate next execution slice

AP-00 static review is complete. AP-01 migration design is recorded in `KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md` against main HEAD `e2d0af977bd4e9735fad2c7fb65dc56a346029a3`. The next safe slice is **static dependency reconciliation only**:
1. Resolve the catalogue↔matching/calendar availability contract (`external_availability` vs donor `status`) across Matching, Calendar and Showing Feedback.
2. Review calendar lead/contact composite integrity, showing actor/time-window checks, transaction wrappers, idempotency and PostgreSQL version requirements.
3. Review every proposed SQL statement for dependencies, constraint collisions, data preflights, rollback and idempotency.
4. Confirm purchase-only `request_type` migration/backfill semantics without reclassifying ambiguous records.
5. Freeze a reviewed allowlist and fresh-install/upgrade plans.
6. Re-fetch current main before any integration branch; obtain explicit approval before editing SQL/source.

AP-01 execution remains BLOCKED: no applied migration history, disposable PostgreSQL environment or executable test path has been verified. CI quota exhaustion does not waive acceptance.

## 7. Release blockers and non-goals

- CI monthly quota is exhausted; no CI result is available.
- No PostgreSQL, browser, deployment or staging acceptance is claimed by this plan.
- No seller/owner-side requests, secondary-market workflows or rental workflow.
- No separate agent-facing Finance Agent.
- No automated developer inventory mutation.
- No mandatory attachment/link for recording developer booking confirmation.
- No refund/clawback automation without owner-approved policy.
- No production data, real customer PII or real payouts in acceptance.
- No code, schema, migration, API, UI, permissions or finance calculation changes authorized.

## 8. Plan status

This is a dependency-ordered acceptance plan, not evidence that any package has passed. AP-00 is **STATIC REVIEW COMPLETE**. AP-01 is **PREPARATION IN PROGRESS / EXECUTION BLOCKED**; the registry proposal is not yet approved or executable. AP-02 through AP-08 are **NOT STARTED / NOT ACCEPTED** unless separate execution evidence is linked. Current release remains:

**Historical 2026-12-13 release label:** INTERNAL_ONLY / NOT PRODUCTION APPROVED. Current product status is PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY, as recorded in the current-main correction below.

### AP-01 runner-boundary reconciliation (2026-12-13)

A second-pass review found that the current Event Core PostgreSQL acceptance script is not a migration runner. It validates a disposable PostgreSQL 16 target and then invokes tests that explicitly read/apply SQL files; there is no Event Core manifest-backed db:migrate command or canonical migration-history/checksum registry in the inspected server package. Selected migrations are repeated in test code, but this is not full-chain upgrade/rerun acceptance.

The Local Admin draft migrator is a separate tool for Local Admin docs/db/migrations, not Event Core server/sql. It has advisory locking, per-file transaction and SHA-256 history, but its own executable target guard only checks KEY_ALLOW_INTERNAL_MIGRATIONS and URL presence; host/database validation is in the acceptance wrapper, not the migrator. Do not reuse it as a deployment/Event Core runner.

**New AP-01 blocker:** design and implement an Event Core-specific explicit immutable manifest + runner with a target guard before database connection, serialized execution, per-migration atomic history/checksum, fail-closed unknown history, and separate fresh-install/known-baseline upgrade modes. Pin PostgreSQL 16 as the current candidate acceptance target. No runner/source/SQL code was changed. AP-01 remains preparation-only / execution-blocked; no PostgreSQL or CI tests were run.
### AP-01 owner-decision register (2026-12-13)

The migration proposal now records unresolved owner choices separately from technical preflights: whether no-show recontact migration 031 belongs in first release; whether showing feedback actor/end-time and lifecycle transition graph must be DB-enforced as well as API-enforced; attachment actor FK/retention semantics; historical signed-evidence validation; availability freshness threshold; and whether project-only booking references are valid. Conservative defaults are documented but not treated as approvals. See §14 of KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md.

Do not finalize the executable allowlist until these decisions are resolved or explicitly deferred. No source/SQL changes or migrations were performed.
### AP-01 canonical source identity inventory (2026-12-13)

The 021–040 inventory has now been reconciled to exact donor Git blob SHAs and source refs, with 022 marked custom and 023/025/028/033/035 marked for rewrite/hardening. The main foundation anchors 001, 009, 011 and the protected 020 history-integrity migration are also recorded. These values are provenance identifiers, not SHA-256 runner checksums. The future runner must hash the exact canonical bytes after approved rewrites. Migration 031 remains deferred from the first executable allowlist pending owner scope decision. See AP-01 proposal §15.

This closes source inventory/provenance only; it does not approve any migration. The executable allowlist remains draft pending owner decisions, preflights, Event Core runner implementation, and PostgreSQL 16 fresh/upgrade evidence.
### AP-01 dependency graph correction: main 003–011 (2026-12-13)

A direct SQL-header/DDL pass refined the manifest's base chain. Main 003 creates key_users/interactions/tasks; 004 adds lead responsible_user_id and explicitly depends on 003; 005 creates key_audit_events and its own header requires both 003 and 004; 009 supplies the lead/contact composite integrity key; 011 creates key_deals and its insert-audit trigger writes to key_audit_events, so it requires 003/005/009. Existing 020 remains protected and unchanged.

The manifest dependency table has been corrected: 022 alters key_leads and does not require key_users; 023 does require 003; 025 requires 023 + 011 + 005; 029 requires 021 + 005; other actor/user references explicitly depend on 003. Fresh install must begin the proposed 021–040 sequence only after the approved existing main chain through 020. Upgrade must verify actual applied history/checksums. See AP-01 proposal §§15.3–15.4.

This is static dependency review only; no migration was applied or executed.
### AP-01 canonical transaction boundary (2026-12-13)

The donor DDL pass found that 034_crm_attachments.sql and 074_calendar_event_command_idempotency.sql have no explicit BEGIN/COMMIT; the other 17 donor files do. The canonical runner must own one transaction per migration and commit DDL + migration-history ID/checksum atomically. Canonical SQL must therefore be normalized without donor transaction-control statements; runner must wrap every canonical file, including the two unwrapped donors. This avoids a donor COMMIT prematurely committing DDL before the history row.

Donor 025 adds constraints without existence guards and needs a strict preflight/ledger-controlled one-time application; donor 026 seeds lifecycle events for existing deals and needs seed/sequence collision preflight. See AP-01 proposal §15.5. No SQL or runner implementation was changed; no database execution occurred.
### AP-01 append-only TRUNCATE guard gates (2026-12-13)

The donor trigger scan found two append-only tables whose UPDATE/DELETE protections do not block TRUNCATE: key_calendar_event_command_idempotency (slot 033) and key_calendar_event_property_feedback (slot 035). Canonical rewrites must add TRUNCATE guards and direct-SQL refusal tests. Calendar event properties (032) have an insert/showing guard but no donor update/delete/truncate policy; key_calendar_events (028) is operationally mutable and has no dedicated truncate guard. Before release, define least-privilege app-role TRUNCATE denial and clarify whether event-property links can be changed before feedback exists. Do not label mutable calendar events append-only. See proposal §15.6.
### AP-01 database role separation and least privilege (2026-12-13)

The AP-01 review found no CREATE ROLE/GRANT/REVOKE/ALTER DEFAULT PRIVILEGES in the inspected main foundation or selected donor SQL. Event Core's inspected server entrypoint uses one DATABASE_URL for its application pool; a distinct migration identity is not evidenced in that composition. This does not prove the configured runtime credential is privileged, but effective grants remain unknown.

Before migration acceptance, define and test separate non-owner runtime and restricted migration roles. Runtime must not own business/audit tables, run DDL, disable triggers, escalate roles or TRUNCATE; append-only tables allow only required INSERT/SELECT. The migration runner must use a separate credential unavailable to the HTTP process. Test actual role memberships, inherited/default privileges and positive/negative table/schema/sequence/function operations with both credentials. Detailed contract and probes: AP-01 proposal §15.7. No roles, grants, credentials or SQL were changed.
### AP-01 separation of employee permissions and PostgreSQL service identity (2026-12-13)

`key_users.role` (agent/manager/admin/operations) is the employee application identity used by D-05 action authorization and repository record-scope predicates. PostgreSQL's runtime login role is the shared service identity used by the Event Core pool; it is not an employee identity and must not be derived from client fields. These are independent security layers: DB least privilege limits the service's maximum capability but does not replace per-employee authorization; D-05 does not protect against an over-privileged database credential. Test both independently. Do not write a blanket GRANT script from the current preliminary table groups; exact column/table permissions require a complete accepted repository query inventory. See AP-01 proposal §15.7.


## Current-main runner and AP-01 status correction — 2026-12-24

The plan's original header and early AP-01 notes are a 2026-12-13 planning snapshot. Their statement that the main migration registry/runner is absent, or that PR #168's catalogue migration still collides at slot 020, is superseded by the current-main reconciliation below. Preserve the historical analysis; do not use its old blocker wording as the current implementation state.

- Current `sql/migrations.manifest.json` blob: `9656df2ba9514deec38ba4bfa5d6ba17945ec453`. It registers a contiguous ordered sequence `001_init.sql` through `025_buyer_matching_v2_requirement_metadata.sql`; catalogue schema is `023_real_estate_catalog.sql`, while `020_crm_history_integrity.sql` remains the CRM history migration.
- Current `src/migration-runner.mjs` blob: `5047cf5c413094a6c487e6f6573d59c265fee8e5`; Event Core `package.json` blob: `d407ca49e56e169a0174d76f748d4348edbcf04f` exposes `npm run migrate` and the separate PostgreSQL 16 migration acceptance script.
- The runner uses `DATABASE_MIGRATION_URL`, requires explicit environment/database/role confirmations and separates migration credentials from `DATABASE_URL`; it checks ordered manifest and migration history/checksums and wraps each migration transactionally. This is source-level behavior only, not evidence that the runner was executed or any migration applied.
- **AP-00:** static baseline/provenance freeze remains complete as documentation/source review only. **AP-01:** preparation remains blocked / not accepted. The missing-runner and missing-main-registry reasons are obsolete; current blockers are applied-ledger/checksum reconciliation against the actual target, migration/dependency and owner-decision gates, verified non-owner runtime vs restricted migration database roles/effective grants, and separately authorized PostgreSQL 16 fresh-install/upgrade acceptance.
- Migration application state remains UNKNOWN / NOT VERIFIED. No target database ledger was queried; no test, Actions, runtime, browser, migration or deployment operation was run. The presence of a manifest and runner is not evidence of applied schema or safe upgrade.
- The AP-01 migration-registry proposal and AP-00 freeze already carry current-main corrections and remain provenance/design documents. The Phase A readiness audit and Railway staging audit also have current-main addenda; their historical baseline tables are not to be rewritten.
- Buyer journey E2E contract remains a process/domain draft; its current boundary correctly distinguishes PUBLIC repository visibility from INTERNAL_PRODUCT / NOT_PRODUCTION_READY. The older Buyer Journey Traceability Matrix is explicitly SUPERSEDED and should remain unchanged.

**Disposition:** KEEP this plan as the acceptance sequence and historical provenance, with this status-precedence correction. Do not execute AP-01, modify SQL/manifest/runner, inspect or mutate a database, or deploy by inference. Product remains `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; active Release Control §3C remains the only work-order authority.

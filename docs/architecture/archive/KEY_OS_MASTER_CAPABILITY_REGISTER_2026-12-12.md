> **CURRENT-STATE NOTICE (2026-12-14):** Исторический capability snapshot на ветке feature/key-os-phase2-won-milestone-ui, не current main. Перед новой разработкой сверять source paths и wiring с [каталогом реализации main](../KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md).

# KEY OS — master capability register

**Snapshot date:** 2026-12-12  
**Repository:** `nivsuvorov-wq/Agency`  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Register status:** INITIAL CONSOLIDATION — not an exhaustive audit and not a release certificate.  
**Product:** `INTERNAL_ONLY`.

## 1. Purpose

This is the single deduplicated register of capabilities required for the first single-agency CRM release. It consolidates the current implementation baseline, donor coverage matrix, PR #151 inventory, repository-wide audit and specialist contracts.

Every row has a stable ID, priority, evidence path, current source-level status and a concrete next gate. Rows marked `NOT_AUDITED` are intentionally not inferred from the presence of adjacent modules.

### Status definitions

- `VERIFIED_PRESENT` — exact current source inspected; existence and stated behavior are supported by evidence. Does not imply runtime acceptance.
- `PARTIALLY_IMPLEMENTED` — meaningful source exists but scope, lifecycle, UI wiring or required evidence is incomplete.
- `MISSING` — required capability not found in inspected canonical composition.
- `NOT_AUDITED` — no sufficient current source trace yet.
- `POLICY_DECISION_REQUIRED` — implementation depends on an owner-approved business/security decision.
- `CONTRACT_ONLY` — specification/schema/pure contract exists without operational runtime proof.
- `DEFERRED` — excluded from the first release unless explicitly reopened.
- `NOT_VERIFIED_RUNTIME` — source is present but runtime/browser/database acceptance has not been performed.

A row may carry multiple statuses. Priority: **P0** first-release blocker; **P1** important after the core daily workflow; **P2** later/conditional.

## 2. CRM foundation, identity and access

| ID | Capability | Priority | Status | Current evidence | Gap / acceptance gate |
|---|---|---:|---|---|---|
| ID-01 | Employee login, session, MFA and logout | P0 | SOURCE_WIRED; LOGOUT_SOURCE_WIRED; REGRESSION_TESTS_AUTHORED_NOT_RUN; NOT_VERIFIED_RUNTIME | `employee-login-runtime.mjs`, trusted principal resolver, session-bound CSRF verifier, `employee-logout-http.mjs`, Event Core HTTP route, Local Admin BFF and sign-out UI; logout revokes only the current session and clears the HttpOnly cookie | Browser acceptance must verify live-session reload, expired/revoked-session reload and old-cookie replay after logout; recovery, expiry, rate-limit and secret-rotation acceptance remain open |
| ID-02 | Trusted principal and mutation integrity | P0 | VERIFIED_PRESENT; NOT_VERIFIED_RUNTIME | `authz.mjs`, mutation verifier, exact HTTPS Origin allowlist, session-bound CSRF; repository-wide audit §16 | Full negative HTTP tests and deployment/proxy trust acceptance |
| ID-03 | Role/action authorization | P0 | PARTIALLY_IMPLEMENTED; STATIC_ROUTE_MATRIX_CREATED; NEGATIVE_TEST_INVENTORY_CREATED; POLICY_DECISIONS_OPEN | 26 named action keys; route × method × role × action/read-policy inventory and explicit negative-test inventory; repository scope trace | Complete per-route query/body/response contracts, repository predicate proof and executable test coverage; resolve five remaining attachment/contact/booking visibility decisions; admin/operations remain ungranted |
| ID-04 | Record ownership and resource scope | P0 | PARTIALLY_IMPLEMENTED; CONTACT_AND_CATALOG_READ_SCOPE_STATIC_TRACED; TEST_AUTHORED_NOT_RUN | Contact agent scope is currently-assigned-lead; manager generic-record scope is active-manager agency-wide; catalogue reads agent/manager, writes manager-only; other resource scopes remain in route-scope trace | Finish remaining route/resource wrong-agent/wrong-parent negative-test inventory; contact-leads widget is capped at 100 without continuation; runtime tests not run |
| ID-05 | Field visibility/editability and sensitive data | P0 | PARTIALLY_IMPLEMENTED; NATIVE_FIELD_CLASSIFICATION_CREATED; SELECTED_ATTACHMENT_PROJECTION_HARDENED; CONTACT_PROJECTION_TRACED; POLICY_DECISIONS_OPEN; TEST_AUTHORED_NOT_RUN | Contact PII fixed projection and role scope traced; developer phone/email are returned and rendered to agents; agent attachment list omits reviewer/uploader/internal verification identifiers while retaining review feedback | Resolve developer-contact visibility, property attachment, historical booking-agent and cross-uploader deletion; manager dedicated contact-detail UX/API; complete every response projection/write allowlist and runtime acceptance |
| ID-06 | Audit trail and atomic mutation history | P0 | VERIFIED_PRESENT; PARTIALLY_IMPLEMENTED | `key_audit_events`, append-only DB guard, repository audit writes; specialist repository contracts | Audit all critical mutations, before/after minimization, actor attribution, retention/read access and transactional rollback |
| ID-07 | Employee/team administration and role provisioning | P0 | PARTIALLY_IMPLEMENTED; POLICY_DECISION_REQUIRED | User/session principal model; manager bootstrap and role checks | Approve initial role set, provisioning/deactivation/password reset and manager ownership policy |
| ID-08 | Multi-tenant organization/membership model | P2 | DEFERRED / NOT_REQUIRED | Single-agency boundary is owner-approved; no SaaS tenant scope | Do not implement tenant memberships or tenant isolation unless product scope changes |

## 3. Lead, contact and daily CRM operations

| ID | Capability | Priority | Status | Current evidence | Gap / acceptance gate |
|---|---|---:|---|---|---|
| CRM-01 | Lead intake and canonical lead record | P0 | VERIFIED_PRESENT; PARTIALLY_IMPLEMENTED | `lead-scope-repository.mjs`, lead command/detail services, CRM HTTP and Local Admin workspace | Complete ingress, validation, duplicate/review semantics and end-to-end intake acceptance |
| CRM-02 | Lead ownership, assignment and reassignment | P0 | VERIFIED_PRESENT; NOT_VERIFIED_RUNTIME | `lead-assignment-repository.mjs`, assignment history/outbox/audit and scoped reads | Positive/negative role/owner tests; claim/reassignment conflict and notification semantics |
| CRM-03 | Lead lifecycle and close/archive reasons | P0 | PARTIALLY_IMPLEMENTED; POLICY_DECISION_REQUIRED | Lifecycle command contract draft and operating-process draft | Approve canonical transition graph, required reasons, reopen and do-not-contact semantics; then enforce/test |
| CRM-04 | Contacts and contact identity | P0 | PARTIALLY_IMPLEMENTED; CONTACT_ROLE_SCOPE_AND_PROJECTION_TRACED; POLICY_DECISION_REQUIRED; TEST_AUTHORED_NOT_RUN | `key_contacts`, fixed native projection `id,name,phone,email,created_at,updated_at`, agent currently-assigned-lead scope, manager generic-record agency scope, contact-leads widget | Resolve duplicate/family/shared phone/email behavior; manager direct contact-detail endpoint remains UX/API decision; contact-leads widget is summary-only (100-row repository cap, default 10 rendered) |
| CRM-05 | Tasks and assignee workflow | P0 | VERIFIED_PRESENT; PARTIALLY_IMPLEMENTED | `key_tasks`, assignee/lead-owner scope, task commands/read, table/Kanban/calendar UI | Verify complete state graph, ownership, orphan tasks and callback policy; browser acceptance |
| CRM-06 | Interactions and timeline | P0 | VERIFIED_PRESENT; PARTIALLY_IMPLEMENTED | `key_interactions`, scoped read/write, lead timeline and record-page widgets | Decide whether interactions need saved views; verify ordering, pagination and field privacy |
| CRM-07 | Global search and navigation | P0 | VERIFIED_PRESENT; NOT_VERIFIED_RUNTIME | Source-level search spans CRM and catalogue families | Permission parity, ranking, pagination, deep links, browser history and empty/error states |
| CRM-08 | Saved views, filters, sort, columns, grouping | P0 | PARTIALLY_IMPLEMENTED | Leads/contacts/tasks/deals with differing contracts; interactions excluded; property catalogue separate | Object-by-object query/view contract, permissions, legacy DTO compatibility and SQL safety |
| CRM-09 | Record pages, tabs, widgets and relations | P0 | PARTIALLY_IMPLEMENTED; STATIC_WRITE_PAYLOADS_MATCHED | Page layout and widget config use manager-only optimistic-version writes; custom values typed/visibility validated and scoped to assigned leads for agents | Clarify uiEditable enforcement, custom-value last-write-wins/idempotency and structured multi-select/JSON editing; complete object coverage and browser acceptance; see `KEY_OS_METADATA_WRITE_CONTRACT_TRACE_2026-12-12.md` |
| CRM-10 | CRM UI → BFF → Event Core route mapping | P0 | SOURCE_WIRED; STATIC_TRACE_PARTIAL; NOT_VERIFIED_RUNTIME | Local Admin dual-mode switch, same-origin BFF, 81 CRM allowlist patterns, Event Core CRM handler mounted in server entrypoint; 100+ UI call-site occurrences grouped and statically matched by route family in `KEY_OS_UI_BFF_EVENT_CORE_CALLER_MATRIX_2026-12-12.md` | Exact caller × method × query × JSON body × response projection mapping; injected repository/policy and SQL scope per caller; close logout/session bootstrap gaps; route-by-route contract tests and runtime acceptance. Selected P0 payload compatibility is recorded in `KEY_OS_P0_UI_PAYLOAD_CONTRACT_TRACE_2026-12-12.md`. |
| CRM-11 | Notifications and reminder delivery | P0 | PARTIALLY_IMPLEMENTED; NOT_AUDITED | Calendar reminder handler and notification receipt foundations | Map all producers, channels, dedup/idempotency, delivery retries, permissions and user-visible preferences |

## 4. Buyer journey, catalogue and deal lifecycle

| ID | Capability | Priority | Status | Current evidence | Gap / acceptance gate |
|---|---|---:|---|---|---|
| BUY-01 | Buyer requirements and qualification | P0 | PARTIALLY_IMPLEMENTED; STATIC_PAYLOAD_MATCHED; IDEMPOTENCY_POLICY_OPEN | UI buyer-requirement form fields statically match repository normalization; `requestId` currently reaches audit but is not used as a save idempotency key; see `KEY_OS_P0_UI_PAYLOAD_CONTRACT_TRACE_2026-12-12.md` | Decide requirement-save retry/idempotency semantics; complete provenance, unknown vs confirmed values, edit history and response contract |
| BUY-02 | Buyer matching v2 | P0 | VERIFIED_PRESENT; NOT_VERIFIED_RUNTIME | `buyer-matching-repository.mjs`, SQL ranking before LIMIT, pure evaluator, migration 062 and parity fixtures | Run unit/PostgreSQL parity and performance acceptance when authorized; browser end-to-end |
| BUY-03 | Shortlist and decision lifecycle | P0 | PARTIALLY_IMPLEMENTED; POLICY_DECISION_REQUIRED; STATIC_PAYLOAD_MATCHED | UI add/update payloads match repository allowlists; add path requires active buyer requirement and available canonical property | Approve complete predecessor/transition matrix; test evidence/availability guards and confirm no automatic status transition from showing reactions |
| BUY-04 | Developers/projects/properties catalogue | P0 | PARTIALLY_IMPLEMENTED | `real-estate-catalog-repository.mjs`, canonical `key_properties`, dedicated API/UI, history/audit | Typed filters, stable count/pagination, allowed sorts, project filter BFF parity and browser acceptance |
| BUY-05 | Property availability and inventory integrity | P0 | PARTIALLY_IMPLEMENTED | Canonical availability and booking conditional update; property history | Full lifecycle invariants across edits, booking, release/cancel, project status and competing updates |
| BUY-06 | Calendar events and multi-property showings | P0 | VERIFIED_PRESENT; PARTIALLY_IMPLEMENTED; STATIC_PAYLOAD_MATCHED | UI attendance payload matches repository contract; completed/ended showing, responsible-agent scope, optimistic version and manager correction safeguards; calendar event writes/reminders transactional | Runtime acceptance for create/edit/cancel/complete, property eligibility policy, timezone behavior and attendance downstream-effect conflicts; see `KEY_OS_SHOWING_ATTACHMENT_FINANCE_CONTRACT_TRACE_2026-12-12.md` |
| BUY-07 | Per-property showing feedback/history | P0 | VERIFIED_PRESENT; STATIC_PAYLOAD_MATCHED; NOT_VERIFIED_RUNTIME | UI and HTTP/repository payloads match; immutable per-property corrections, responsible-agent scope and idempotent same-payload replay; UI submits event summary and property feedback as separate commands | Accept partial-completion/recovery UX; isolated PostgreSQL assertions, browser flow and privacy/actor-scope review; see `KEY_OS_SHOWING_ATTACHMENT_FINANCE_CONTRACT_TRACE_2026-12-12.md` |
| BUY-08 | Follow-up and no-show recontact | P0 | PARTIALLY_IMPLEMENTED | Event-linked task/recontact foundations and buyer journey audit | Validate trigger rules, idempotency, cancellation and ownership transitions |
| BUY-09 | Canonical booking | P0 | VERIFIED_PRESENT; NOT_VERIFIED_RUNTIME | Manager-only HTTP command; canonical deal repository locks lead/property/project, rechecks availability, inserts deal, reserves property and audits transactionally | Execute competing-lead PostgreSQL race, rollback and browser acceptance |
| BUY-10 | Deal lifecycle and developer handoff | P0 | SOURCE_PRESENT; PARTIALLY_IMPLEMENTED; TEST_AUTHORED_NOT_RUN; NOT_VERIFIED_RUNTIME | Local Admin deal-card checklist; BFF route allowlist (85 patterns); Event Core HTTP/runtime/repository; migration 061 lifecycle + migration 066 document items/events; clean deal-attachment links; states needed → requested → received → handed_off → acknowledged | Full lifecycle + document-item authorization and browser/PostgreSQL acceptance; migration release process; clarify per-document responsible-agent assignment policy; no templates or lifecycle blocking in V1 |
| BUY-11 | Signed contract as commercial won milestone | P0 | VERIFIED_PRESENT; NOT_VERIFIED_RUNTIME | Manager-only `deal.contract.confirm_signed`, signed_at required, optional verified attachment; analytics derives won from event | End-to-end lifecycle and analytics reconciliation; legal team remains owner of legal processing |
| BUY-12 | Registration/completion milestones | P1 | PARTIALLY_IMPLEMENTED; NOT_AUDITED | Later lifecycle concepts documented | Confirm actual agency reporting need and approved state transitions before extending |

## 5. Finance, KPI and analytics

| ID | Capability | Priority | Status | Current evidence | Gap / acceptance gate |
|---|---|---:|---|---|---|
| FIN-01 | Finance API, BFF and workspace | P0 | VERIFIED_PRESENT; STATIC_WRITE_PAYLOADS_MATCHED; FINANCE_REGISTER_PAGINATION_SOURCE_WIRED; CONTRACT_TESTS_AUTHORED_NOT_RUN; NOT_VERIFIED_RUNTIME | Manager finance reads use explicit finance.read policy and REPEATABLE READ snapshots; capped deal, reconciliation, expense, compensation and payout lists now expose bounded offset/hasMore pagination through Event Core, BFF and UI | Browser/API authorization and PostgreSQL aggregate acceptance; concurrent-write pagination behavior; decide deal-specific finance detail endpoint; reconcile root CFO Cockpit boundary |
| FIN-02 | Commission basis, allocations, payouts | P0 | PARTIALLY_IMPLEMENTED; STATIC_WRITE_PAYLOADS_MATCHED; READ_AGGREGATES_STATICALLY_TRACED | Commission basis, allocation and payout payloads match validators; payout capped by reconciled net commission; monthly vs all-time totals semantics documented | Decimal precision, calculation rules, multi-agent allocations, payout lifecycle and ledger invariants; retry policy across reload; pagination and aggregate acceptance; see `KEY_OS_FINANCE_READ_MODEL_SCOPE_AND_AGGREGATION_AUDIT_2026-12-12.md` |
| FIN-03 | Expenses, cash movements and reconciliation | P0 | PARTIALLY_IMPLEMENTED; STATIC_WRITE_PAYLOADS_MATCHED; READ_AGGREGATES_STATICALLY_TRACED | Expense/payment/receipt/reconcile payloads match validators; payment ceiling and reconciliation locks present; overview caveats and expense outstanding semantics traced | Reconcile source evidence, duplicate prevention, reversals, cash semantics, audit, read-model pagination/truncation and retry policy across reload; see `KEY_OS_FINANCE_READ_MODEL_SCOPE_AND_AGGREGATION_AUDIT_2026-12-12.md` |
| FIN-04 | Sales funnel and won reporting | P0 | PARTIALLY_IMPLEMENTED | Sales analytics uses canonical lead/deal lifecycle events | Cohort/attribution, boundary dates, booking vs signed won vs completed semantics |
| FIN-05 | Showing operations analytics | P1 | PARTIALLY_IMPLEMENTED | Dedicated showing analytics and metric dictionary | Verify appointment-date cohort, event-time responsible agent, tasks and denominators |
| FIN-06 | Marketing spend and ROMI | P1 | PARTIALLY_IMPLEMENTED; STATIC_PAYLOAD_MATCHED; DECIMAL_VALIDATION_FIXED; IDEMPOTENCY_GAP | UI payload matches repository; decimal validation changed to string-based two-decimal normalization; see `KEY_OS_KPI_MARKETING_AUTOMATION_CONTRACT_TRACE_2026-12-12.md` | Add durable command idempotency/unique key; reconcile spend to evidence and analytics; define ROMI denominator/source semantics |
| FIN-07 | Agent KPI plans and actuals | P1 | PARTIALLY_IMPLEMENTED; STATIC_PAYLOAD_MATCHED; IDEMPOTENCY_FIXED_IN_SOURCE | Versioned plans and UI; duplicate command now compares the complete target metric/value set and rejects changed-payload reuse with 409; test authored/not run | Plan version, period boundaries, actor attribution, performance SQL/cohorts and finance independence; see `KEY_OS_KPI_MARKETING_AUTOMATION_CONTRACT_TRACE_2026-12-12.md` |
| FIN-08 | Root CFO Cockpit integration | P1 | NOT_AUDITED; POLICY_DECISION_REQUIRED | Separate root `apps/`, `src/`, `tests/` component | Decide whether to retire, embed as client or integrate via Event Core; prevent second financial source of truth |

## 6. Communication, automation and data operations

| ID | Capability | Priority | Status | Current evidence | Gap / acceptance gate |
|---|---|---:|---|---|---|
| OPS-01 | Calendar reminders and background jobs | P0 | PARTIALLY_IMPLEMENTED | Separate worker/scheduler, reminder handler, leases/recovery primitives | Map producers to handlers, process supervision, missed-job recovery and delivery acceptance |
| OPS-02 | Generic workflow automation runtime | P2 | CONTRACT_ONLY / PARTIALLY_IMPLEMENTED; DEFERRED; STATIC_UI_PAYLOAD_MATCHED | Inspected Local Admin create/update/run payloads match Event Core definition/policy/process contracts; manager enforced in repositories; run deduplicates workflow/source-event pairs | Worker does not register general workflow handlers; policy requestId is audit-only; freeze expansion pending concrete use case and owner decision; see `KEY_OS_KPI_MARKETING_AUTOMATION_CONTRACT_TRACE_2026-12-12.md` |
| OPS-03 | Outbox dispatch and event delivery | P1 | PARTIALLY_IMPLEMENTED | Transactional outbox producers and enqueue primitives | Complete producer coverage and dispatcher loop/handler integration; do not assume end-to-end |
| OPS-04 | Attachments, private storage and malware scan | P0 if file feature enabled | PARTIALLY_IMPLEMENTED; NOT_VERIFIED_RUNTIME | Attachment repository, S3-compatible adapter, ClamAV stream scan, quarantine, validation and migrations 058/059 | S3/ClamAV private staging, CORS, orphan cleanup, signed URL scope, retention and end-to-end acceptance; storage disabled by default |
| OPS-05 | Import/export and deduplication | P1 | MISSING in inspected canonical scope; NOT_AUDITED beyond initial inventory | No general-purpose controlled import/export platform established | Select first real source, mapping, preview, dedup/merge, row errors, provenance and scoped export |
| OPS-06 | Avito/publication channels | P2 | DEFERRED | Publication/channel concepts only; Avito explicitly deferred | No implementation until provider/account, source of inventory and business scope approved |
| OPS-07 | PBX/telephony and call history | P2 | DEFERRED / POLICY_DECISION_REQUIRED | No provider selected; Topnlab domain audit identifies call distinctions | Select provider and consent/retention policy before schema/integration |
| OPS-08 | Service requests/cases | P2 | DEFERRED / POLICY_DECISION_REQUIRED | Conditional Topnlab domain concept, not established first-release requirement | Confirm recurring agency workflow and ownership before modeling |
| OPS-09 | Email/calendar provider synchronization | P2 | DEFERRED | No approved provider integration | Select provider and define source-of-truth, OAuth, sync conflict and retention |

## 7. Administration, security and operations

| ID | Capability | Priority | Status | Current evidence | Gap / acceptance gate |
|---|---|---:|---|---|---|
| ADM-01 | Metadata/object capability registry | P1 | PARTIALLY_IMPLEMENTED; CONTRACT_ONLY; METADATA_WRITE_STATIC_TRACE | Custom field create/presentation/value and page layout/widget config payloads statically match HTTP/repository contracts; see `KEY_OS_METADATA_WRITE_CONTRACT_TRACE_2026-12-12.md` | Decide supported object capability contract and wire only needed UI projections; clarify uiEditable, record-value concurrency and create retry semantics |
| ADM-02 | Configuration and user preferences | P1 | NOT_AUDITED | Saved-view defaults and metadata configuration assets exist | Audit defaults, localization, timezone, personal/team settings and admin controls |
| SEC-01 | Sensitive data privacy and retention | P0 | PARTIALLY_IMPLEMENTED; NATIVE_FIELD_CLASSIFICATION_CREATED; SELECTED_ATTACHMENT_PROJECTION_HARDENED; TEST_AUTHORED_NOT_RUN; NOT_RUNTIME_VERIFIED | Agent attachment list projection minimizes internal reviewer/uploader fields; actionable review feedback retained; scan/review pipeline source traced | Resolve property attachment and cross-uploader deletion policy; audit retention/deletion, export/logs, least-privilege projections and runtime acceptance |
| SEC-02 | Database migration orchestration | P0 | MISSING in inspected Event Core server package | Numbered SQL assets, 69-file inventory and dependency map; duplicate prefixes 020–023 | Owner-approved unique ordered manifest, preflight separation, checksums, guarded runner, backup/rollback and empty/upgrade acceptance |
| SEC-03 | Backup and restore | P0 | NOT_AUDITED | Infrastructure design describes recovery goals; no live restore evidence | Approve provider/topology; prove backup integrity, restore, RPO/RTO with synthetic DB |
| SEC-04 | Observability and alerting | P0 | NOT_AUDITED | Process logging/polling source exists | Define structured logs, metrics, request IDs, health/readiness, alerts and incident runbooks |
| SEC-05 | Runtime deployment and supervision | P0 | PARTIALLY_IMPLEMENTED; NOT_VERIFIED_RUNTIME | API, worker and scheduler process scripts; graceful shutdown and bounded polling | Approved topology, process supervisor, readiness/liveness, secret management, network/proxy and staging smoke |
| SEC-06 | Security review and threat model | P0 | PARTIALLY_IMPLEMENTED; STATIC_TRACE_PARTIAL | Role/action and repository-scope traces plus BFF caller matrix; attachment parent-scope, private upload/scan/promote, manager review and signed-download checks statically traced; logout/session-bootstrap gaps remain | Complete field/data classification, exact BFF caller parity, logout/session lifecycle, negative tests, secrets/proxy/storage/dependency and operational threat review |
| SEC-07 | Data migration from legacy CRM | P1 | NOT_AUDITED | No approved source dataset/mapping in current first-release plan | Decide whether migration is required; profile source and reconciliation before implementation |

## 8. Acceptance and release control

| ID | Capability | Priority | Status | Required evidence |
|---|---|---:|---|---|
| REL-01 | Unit/repository/HTTP regression suite | P0 | TEST_AUTHORED_NOT_RUN / NOT_VERIFIED_RUNTIME | Actual approved test output on exact release commit |
| REL-02 | PostgreSQL acceptance and migration chain | P0 | TEST_AUTHORED_NOT_RUN / NOT_VERIFIED_RUNTIME | Approved disposable DB; fresh + upgrade path; race/idempotency/rollback assertions |
| REL-03 | Browser acceptance | P0 | NOT_AUDITED / NOT_VERIFIED_RUNTIME | Agent and manager journeys on exact release candidate |
| REL-04 | End-to-end buyer-to-won journey | P0 | PARTIALLY_IMPLEMENTED; NOT_VERIFIED_RUNTIME | Intake → qualification → matching → shortlist → showing → booking → developer handoff → signed won |
| REL-05 | Release candidate and operational sign-off | P0 | MISSING | Exact commit, migration plan, security evidence, backup/restore, runbooks and owner acceptance |

## 9. Priority summary and current work order

### P0 — first release blockers

1. ID-03/04/05: complete authorization, record-scope and field-policy audit.
2. CRM-03/04/10: settle lifecycle/contact policy and finish UI/BFF/Event Core coverage.
3. BUY-01/03/04/05/06/07/09/10/11: accept the complete buyer-to-won sales journey.
4. FIN-01/02/03/04: reconcile finance and sales read models to canonical records.
5. SEC-02/03/04/05/06: migration release process, backup/restore, observability, deployment and security gates.
6. REL-01/02/03/04/05: approved exact-commit acceptance and owner sign-off.

### P1 — after the daily core is stable

Saved-view and metadata completeness, showing analytics, marketing spend/ROMI, KPI plans, controlled import/export, legacy data migration if needed, configuration/preferences and CFO Cockpit decision.

### P2 — conditional or deferred

Generic workflow runtime expansion, Avito, PBX, service requests, provider synchronization, legal-party extensions, AI/OCR and multi-tenant SaaS.

## 10. Rules for updating this register

- Each implementation commit must update the affected row with new status, exact source evidence and acceptance evidence.
- A status may move from source-present to runtime-accepted only with a real test/browser/DB result on the exact commit.
- If a product rule is unknown, keep `POLICY_DECISION_REQUIRED`; do not invent behavior.
- Do not use CI while the user has prohibited it. No workflow rerun, workaround or replacement workflow.
- Do not run PostgreSQL destructive acceptance or migrations without an approved disposable DB and explicit authorization.
- Do not create a second subsystem to satisfy donor parity. Event Core owns domain/API/persistence; Local Admin is the client/BFF.
- Historical PR snapshots and older audit documents remain historical evidence; current branch source must be rechecked before a claim is promoted.

## 11. Evidence sources

- `docs/architecture/KEY_OS_CURRENT_IMPLEMENTATION_BASELINE_2026-12-11.md` — current source-level domain map and gaps.
- `docs/audits/KEY_OS_REPOSITORY_WIDE_AUDIT_AND_IMPLEMENTATION_REGISTER_2026-12-11.md` — repository-wide security, migration, workflow and operational evidence.
- `docs/research/KEY_OS_MASTER_DONOR_COVERAGE_MATRIX_2026-12-12.md` — Twenty/Topnlab coverage and donor strategy.
- `docs/research/KEY_OS_PR151_IMPLEMENTATION_INVENTORY_AND_ACCEPTANCE_MATRIX_2026-12-12.md` — PR #151 disposition and acceptance gaps.
- `docs/research/KEY_OS_TWENTY_OBJECT_BY_OBJECT_COVERAGE_AUDIT_2026-12-12.md` — object-level UI/query/view coverage.
- `docs/architecture/KEY_OS_POSTGRESQL_MIGRATION_DEPENDENCY_MAP_2026-12-11.md` — SQL dependency and acceptance coverage.
- `docs/architecture/KEY_OS_WORKFLOW_RUNTIME_END_TO_END_AUDIT_2026-12-11.md` — workflow runtime status.
- `docs/architecture/KEY_OS_FINANCE_UI_BFF_EVENT_CORE_CONTRACT_AUDIT_2026-12-11.md` — finance integration.
- `docs/architecture/KEY_OS_BUYER_MATCHING_V2_CONTRACT_2026-12-11.md` — buyer matching contract.
- `docs/security/KEY_OS_AUTHORIZATION_MATRIX_AUDIT_2026-12-12.md` — initial role/action policy and authorization gap matrix.
- `docs/security/KEY_OS_AUTHORIZATION_ROUTE_SCOPE_TRACE_2026-12-12.md` — route-family to repository and SQL resource-scope trace.
- `docs/security/KEY_OS_CRM_ROUTE_ROLE_ACTION_MATRIX_2026-12-12.md` — current CRM route × method × role × named action/read-policy inventory.
- `docs/security/KEY_OS_NATIVE_FIELD_DATA_CLASSIFICATION_2026-12-12.md` — native field and attachment metadata classification.
- `docs/security/KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md` — existing authorization test coverage and prioritized negative-test gaps.
- `docs/security/KEY_OS_LOCAL_ADMIN_EVENT_CORE_INTEGRATION_AUDIT_2026-12-12.md` — Local Admin dual-mode, BFF, UI route-family parity and session lifecycle gaps.
- `docs/security/KEY_OS_UI_BFF_EVENT_CORE_CALLER_MATRIX_2026-12-12.md` — detailed UI caller source-line inventory and route-family crosswalk.
- `docs/security/KEY_OS_P0_UI_PAYLOAD_CONTRACT_TRACE_2026-12-12.md` — selected P0 buyer-journey mutation payload and repository contract trace.
- `docs/security/KEY_OS_SHOWING_ATTACHMENT_FINANCE_CONTRACT_TRACE_2026-12-12.md` — showing, attachment and finance command contract trace, including partial-completion and retry gaps.
- `docs/security/KEY_OS_KPI_MARKETING_AUTOMATION_CONTRACT_TRACE_2026-12-12.md` — KPI, marketing and automation payload trace; two source fixes and tests authored/not run.
- `docs/security/KEY_OS_FINANCE_READ_MODEL_SCOPE_AND_AGGREGATION_AUDIT_2026-12-12.md` — finance read authorization, aggregate semantics, unrendered caveats and capped-list pagination gaps.
- `docs/security/KEY_OS_METADATA_WRITE_CONTRACT_TRACE_2026-12-12.md` — custom-field, record-value, page-layout and widget-config write contracts.
- `docs/architecture/KEY_OS_MASTER_READINESS_AND_IMPLEMENTATION_CONTROL_2026-12-12.md` — program sequence and release gates.

**Important:** this register is an initial consolidated index. It does not claim that every route, field, role, migration or browser workflow has been audited. `NOT_AUDITED` remains an explicit and actionable status.


New security evidence: `docs/security/KEY_OS_NATIVE_FIELD_DATA_CLASSIFICATION_2026-12-12.md`.


**ID-01 update — 2026-12-12:** The earlier gap statement is superseded for source implementation: `POST /api/auth/logout` is now wired end-to-end. Regression tests are authored but not run. Do not mark logout runtime-verified until browser cookie-replay acceptance is complete.


**ID-01 session restore update — 2026-12-12:** The browser now restores the in-memory synchronizer token from a host-only `__Host-key_os_csrf` cookie only after the existing authenticated `GET /api/crm/me` succeeds. The session cookie remains HttpOnly; the CSRF cookie is Secure, SameSite=Strict, Path=/, and has no Domain. Static contract assertions are authored/not run; browser/runtime acceptance remains open.

**WP-0.4o update — 2026-12-12:** Repaired truncated real-estate catalogue `listPage()` and restored standalone `count()`; added contact agent/manager scope and projection regression tests. Tests authored/updated, NOT_RUN. Developer phone/email are rendered to agents; visibility remains unresolved FIELD-05 and was not changed. See Native Field Classification, Route Role Matrix and Caller Matrix addenda.

**WP-0.4p update — 2026-12-12:** Real-estate catalogue UI now protects against stale asynchronous responses during rapid category/filter/page changes by snapshotting request inputs and sequence-guarding primary and dependent reads. Static regression test authored, NOT_RUN. Runtime/browser acceptance remains NOT_VERIFIED; WP-0.4 remains open.

**WP-0.4q update — 2026-12-12:** Primary CRM lead-list loading is sequence-guarded against stale asynchronous responses; group and offset inputs are snapshotted. Static regression test authored, NOT_RUN. Runtime verification remains open.

**WP-0.4r update — 2026-12-12:** Finance overview refresh/range loading now uses request sequencing and workspace ownership checks to prevent stale responses replacing current data. Static regression test authored, NOT_RUN. Runtime/browser acceptance remains open.


## Current-main security, retention and automation reconciliation — 2026-12-24

This section supersedes contradictory historical row text and later branch-era addenda above. The register remains an initial historical taxonomy, not the active Release Control or an exhaustive release certificate.

### Identity and employee lifecycle

- **ID-01 logout:** the historical row and its 2026-12-12 addendum incorrectly claim `LOGOUT_SOURCE_WIRED`. Current-main identity contract §13 explicitly records that `employee-logout-http.mjs` is isolated: login runtime does not compose it; Event Core server/HTTP dispatch does not expose it; Local Admin BFF allowlist and server do not allow it; browser auth UI has no sign-out action. Current status: **LOGIN SOURCE-MOUNTED / LOGOUT NOT_WIRED / SESSION RESTORE NOT_WIRED / RUNTIME ACCEPTANCE PENDING**.
- **Session/account lifecycle:** opaque server-side sessions and repository primitives for current-session revocation, all-session revocation, password-reset/deactivation revocation exist. However, the identity contract confirms those methods are not exposed through the current HTTP surface; `revokeAllSessions()` lacks an injected authorization callback in current runtime configuration. Do not claim working logout, admin revoke-all, offboarding, account suspension, password-reset HTTP flow or session rehydration.
- **MFA:** deferred for all first-slice roles; do not retain the old manager/admin mandatory-MFA requirement as current behavior.
- **ID-07:** employee credential repository source includes provisioning/activation/reset/deactivation and audit/session-revocation logic, but repository-level methods are not equivalent to a complete employee administration API or accepted offboarding workflow.

### Privacy, retention and audit

- **SEC-01:** field classification and selected response-projection hardening are useful source evidence, not a complete privacy lifecycle. No approved general retention schedule, legal-hold policy, automatic purge schedule, deletion SLA, export/erasure procedure or complete audit-log retention/read-access policy was established in the reviewed current-main evidence.
- **Audit trail:** append-only `key_audit_events` and repository audit writes are present. Append-only integrity does not itself define lawful retention, minimization, access, export, archival or deletion policy. Do not infer that audit history is retained forever by an approved policy.
- **Attachments:** current-main attachment repository, S3 adapter, content validator and ClamAV scanner sources are dormant/unwired. Attachment routes/runtime/UI are absent; attachment migrations 034/056/058/059/060 remain deferred; AWS SDK dependencies and provider/clamd provisioning are absent. Uploads remain unavailable.
- Attachment delete source uses a soft-delete tombstone and best-effort object deletion; a failed cleanup can remain pending. A signed-contract evidence reference blocks deletion, but no general retention period or active cleanup/reconciliation worker is established. Deferred PR #154 commission-evidence constraints are not current active-schema behavior. Do not collect highly sensitive identity/financial files without a separately approved purpose, lawful basis, scope and retention decision.

### Workflow and background operations

- **OPS-03 outbox:** producer/outbox repository source exists and selected registered triggers are transactionally emitted. `enqueuePending()` has no active runtime dispatcher caller. Outbox rows do not autonomously become queue jobs.
- **OPS-02 workflow runtime:** worker registers only `system.noop.v1` and `calendar.meeting_reminder.v1`. Neither `crm.workflow.trigger.dispatch.v1` nor `crm.workflow.execute.v1` is registered. Workflow execution/wake/step/effect repositories remain source foundations; handler orchestration, safe action recovery, provider adapters and operational wake scheduling remain incomplete. Workflow migrations 040 and 052/053 remain outside the active 001–025 manifest.
- **OPS-01 scheduler/worker:** generic queue leases, retries, expired-lease recovery and reminder handler are not proof of generic workflow execution or a supervised operational service. API package metadata has no worker/scheduler start script; deployment/supervision remains a separate gate.
- Generic workflow expansion remains deferred. No success-shaped placeholder handler or new generic automation should be introduced.

### Migration and deployment status corrections

- **SEC-02:** the old row's "MISSING in inspected Event Core server package" is superseded. Current Event Core package exposes a manifest-backed migration runner. AP-01 remains blocked by migration ID/dependency reconciliation, owner decisions, database-role separation and unexecuted PostgreSQL acceptance. Source presence is not migration acceptance.
- **SEC-03/04/05:** backup/restore, RPO/RTO, structured observability/alerting and approved process supervision remain unaccepted. Railway is a candidate only; no staging/production resources or recovery drill are evidenced.
- **Product status:** `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. This addendum changes no owner policy and authorizes no tests, Actions, runtime, browser, database, migrations, storage, backup, provider, or deployment activity.


## Current-main finance, analytics and marketing status correction — 2026-12-24

This section supersedes earlier branch-era capability rows and route assertions above where they imply that Finance, Marketing or Analytics are mounted in the current first-slice application.

| Capability | Current-main status | Evidence / boundary |
|---|---|---|
| FIN-01 Finance API/workspace | **SOURCE + SCHEMA PRIMITIVES / NOT MOUNTED** | Current-main catalog §4.8; first-slice runtime does not compose finance repositories/read model; CRM HTTP and Local Admin BFF have no finance route family. Historical Finance UI/BFF/API maps describe candidate-branch state only. |
| FIN-02 Commission basis/allocation/payout | **SOURCE ONLY / NOT_OPERATIONAL** | Repository/schema primitives and policy drafts exist; no mounted finance HTTP/UI path or accepted commission evidence → receipt → agent accrual → payout flow. Recognition and agent-month close remain owner-review drafts, not statutory accounting policy. |
| FIN-03 Expenses/cash/reconciliation | **SOURCE ONLY / NOT_OPERATIONAL** | Finance source contains movement/expense/reconciliation primitives; no current mounted route or operational ledger acceptance. No bank statement import, reconciled statement provenance or production financial data flow is accepted. |
| FIN-04/05 Sales and showing analytics | **SOURCE ONLY / NOT_MOUNTED** | Analytics repositories/designs exist but are not composed into current first-slice runtime. |
| FIN-06 Marketing spend/ROMI | **SOURCE ONLY / NOT_END_TO_END** | Campaign/spend/analytics modules exist, but there is no mounted route chain or accepted campaign → lead → reconciled receipt → ROMI attribution. |
| FIN-07 Agent KPI | **SOURCE ONLY / NOT_MOUNTED** | KPI repository and metric design exist; target governance, historical ownership-at-event, period closure and runtime acceptance remain open. |
| FIN-08 CFO Cockpit | **ISOLATED / NOT_LEDGER_CONNECTED** | Root UI/kernel/adapters are separate from Event Core and are not a canonical live finance dashboard. |

### Corrective evidence

- `KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md` §§4.8–4.11 and current-main reconciliation classify Finance Core as source/schema primitives not mounted, Marketing and Analytics as source-only/partial, and CFO Cockpit as isolated.
- Current `first-slice-crm-runtime.mjs` blob `c86e4663618bb48519ed4fb0397c5236093d2d3e` contains no finance/marketing/analytics/KPI composition.
- Current `crm-http.mjs` blob `78342539c6dfb989189b54251260a24f052ea433` contains no finance/marketing/analytics/KPI route family.
- Current Local Admin BFF `event-core-auth-proxy.mjs` blob `56fc3efcce0e95c8d10be3f33fcdbaaaef4208da` contains no finance/marketing route allowlist.

The financial source-to-API map and journal API contract have current-main addenda identifying their endpoint lists and WP-0.4cb/cc implementation records as historical candidate-branch provenance, not current-main availability. The management analytics and marketing attribution documents are design-only. Do not revive a stale route list or integrate a parallel CFO ledger from those documents.

**No new policy is approved.** Commission recognition event, agent-month close, payout allocation, campaign attribution, ROMI denominator/cost scope, FX, bank provenance and target/KPI governance require explicit owner decisions. No financial operation, schema, migration, API, UI, target, scoring rule, test, Actions, runtime, browser or deployment was changed or executed.

## Current-main notification capability correction — 2026-12-24

This correction supersedes the initial CRM-11 and OPS-01 status rows above wherever they imply a current first-slice inbox or accepted reminder delivery.

| Capability | Current-main status | Evidence / boundary |
|---|---|---|
| CRM-11 Notifications and reminder delivery | **SOURCE PRESENT / NOT COMPOSED / NOT ROUTED / NOT ACCEPTED** | `crm-notification-repository.mjs` and `meeting-reminder-handler.mjs` exist, but current first-slice runtime does not inject the notification repository; CRM HTTP and Local Admin BFF expose no notification route; current UI has no notification caller. Calendar/reminder schema is outside active manifest 001–025. |
| OPS-01 Calendar reminders and background jobs | **QUEUE + WORKER SOURCE PRESENT / CALENDAR PRODUCER NOT MOUNTED / NOT DEPLOYED** | Worker allowlists `calendar.meeting_reminder.v1`, but calendar repository/routes are not composed in the current first slice; reminder schema migration is absent/deferred. No process supervisor, health/readiness, metrics/alerting or deployment acceptance. |
| OPS-03 Outbox dispatch and event delivery | **OUTBOX PRIMITIVES + SELECTED PRODUCERS / NO ACTIVE DISPATCHER** | Existing correction remains: `enqueuePending()` has no active runtime dispatcher caller; outbox rows do not autonomously become queue jobs. |

### Notification and reminder semantics

- The notification repository is a derived in-app inbox read model, not an external messaging service. It combines source facts and per-actor read receipts; its source does not establish a mounted HTTP/UI surface.
- The meeting reminder handler conditionally inserts an in-app notification row after re-reading event version and attendee state. It does not deliver email, push, SMS or messenger messages.
- Current `crm-calendar-event-repository.mjs` contains queue enqueue code but is not constructed by current `first-slice-crm-runtime.mjs`; calendar routes are absent from current `crm-http.mjs` and BFF. The repository does not implement the previously proposed `scheduleReminders` constructor option.
- The active migration manifest remains 001–025. Calendar and reminder schema is deferred; the historical `036_calendar_reminder_notifications.sql` path is not present on current main.

**Disposition:** preserve notification, reminder and queue code as source provenance; do not mark CRM-11 or OPS-01 operational, do not expose historical notification routes, and do not infer external delivery. Static inspection only; no tests, Actions, database, migration, worker, scheduler, browser, provider or deployment was run.


## Current-main CRM-11 notification capability correction — 2026-12-24

The original CRM-11 row's PARTIALLY_IMPLEMENTED label is too broad if read as a current user-facing notification capability. Current main status is:

- `crm-notification-repository.mjs` is SOURCE_PRESENT only; it is not composed by `first-slice-crm-runtime.mjs`.
- Current `crm-http.mjs` has no notification read/receipt route; Local Admin BFF/server/app have no notification route or inbox UI.
- Its query set references tables outside active manifest 001–025: calendar event/attendee and reminder tables are deferred (035/036), workflow notification schema is deferred (032), and `key_notification_receipts` has no definition in the active migration set.
- `calendar.meeting_reminder.v1` is registered in worker source, but its handler writes only an in-app row to deferred migration 036; the calendar event producer/runtime is not composed, and no email/push/provider adapter exists.
- **Correct CRM-11 status:** SOURCE_PRESENT / NOT_MOUNTED / SCHEMA_NOT_ACTIVE / NO_USER_FACING_INBOX / NO_EXTERNAL_DELIVERY / NOT_ACCEPTED.

Do not infer notification delivery or user-facing inbox availability from the worker handler or repository source. No source, schema, route, BFF, UI or policy was changed.

## Current-main workflow and notification capability evidence correction — 2026-12-24 (G125)

- **Workflow trigger coverage:** the five registry event types have audit-row writes, but manual lead, CRM interaction/task and lead-assignment repositories do not append transactional outbox rows. Set trigger delivery to **AUDIT_EVENT_SOURCE_PRESENT / OUTBOX_APPEND_NOT_WIRED**. The only other source outbox call is in unmounted showing-feedback code, dependent on deferred migrations 040/064. No current runtime calls `enqueuePending`; no workflow dispatch/execute handler is registered.
- **Notification inbox:** source projection covers assignment/task, workflow, calendar, SLA and showing signals, but executes all query branches together and references deferred schema 030/031/032/035/036/054. It is not composed, routed or UI-wired. Status remains **SOURCE_PRESENT / NOT_MOUNTED / SCHEMA_INCOMPLETE / NOT_ACCEPTED**.
- **Calendar reminders:** calendar repository contains direct queue enqueue on create/update for 24h/1h reminders, but current first-slice runtime does not compose it and HTTP/BFF do not expose calendar routes. Worker handler only writes deduplicated in-app rows against deferred 035/036 schema; external delivery is **NOT_IMPLEMENTED**.

Active migration manifest remains 001–025. These are source-evidence corrections, not approvals to mount routes, apply deferred migrations or deploy processes. No source, schema, policy, test, Actions, database or runtime was changed or executed.


## Current-main import/export and data portability correction — 2026-12-24

The OPS-05 and SEC-07 rows remain open gaps, not evidence that a narrow export/import workflow exists.

- Current Event Core `crm-http.mjs` exposes no general CSV/XLSX import, export, bulk-export or data-portability route. Current `first-slice-crm-runtime.mjs` has no import/export repository composition; Local Admin BFF and app.js expose no import/export UI or endpoint.
- Current CRM list/read endpoints are scoped operational reads, not a controlled export product: no export job, field/row export policy, generated file, download lifecycle, provenance receipt or export audit workflow was found.
- No general CSV mapping/staging/preview/validation/deduplication/merge/error-report/commit pipeline was found. Bank statement import is a separate finance-specific source/draft pipeline and remains unmounted; it is not a CRM import platform.
- Attachment download code is a separate dormant candidate subsystem, not a current data-export path.
- The legacy `responsible_id` external-consumer worksheet remains an unfilled collection template. Repository search cannot establish that BI, scheduled reports, spreadsheets, ad-hoc SQL, integrations or operator procedures do not consume it. Preserve the legacy column unchanged until the real-world consumer inventory and compatibility review are complete.
- SEC-07 legacy CRM migration remains NOT_AUDITED: no approved source dataset, field mapping, canonical ID strategy, reconciliation rules or migration owner has been accepted.

**Correct current-main status:** OPS-05 general import/export = **NOT_IMPLEMENTED / NO CURRENT ROUTE OR UI / EXTERNAL CONSUMERS NOT_AUDITED**; SEC-07 legacy data migration = **NOT_AUDITED / NO APPROVED SOURCE OR MAPPING**. Keep the donor references as future design guidance only. Do not create a bulk endpoint or export file, import real records, alter legacy identifiers or infer consent/retention policy.

No source, schema, route, BFF, UI, permission, export, import, test, Actions, database, migration or deployment was changed or executed.

## Current-main import/export and data-portability reconciliation — 2026-12-24 (G127)

**Current result:** OPS-05 remains **MISSING in the current first-slice API/BFF/UI**. No general CRM import/export implementation is established in the inspected Event Core and Local Admin source.

- Event Core `crm-http.mjs` exposes the current CRM route families for principal/agents, leads, tasks, contacts/catalogue and buyer matching/shortlist. No CSV/XLSX import, export job, file-generation, bulk mutation, data-package or portability route exists in this handler.
- Local Admin `src/event-core-auth-proxy.mjs` has 15 explicit CRM route patterns. None is import/export or attachment download. The proxy parses upstream responses as JSON and has a bounded 262,144-byte response limit; it is not a binary/streaming export transport.
- Local Admin `public/app.js` contains no import/export workflow, CSV/XLSX controls or export UI. The local demo API's leads/tasks/events/audit endpoints return paginated JSON; they are not file export endpoints. The authenticated proxy mode does not turn the demo JSON store into a canonical data export.
- No CSV parser, spreadsheet import pipeline, staging/preview/field mapping, duplicate review/merge queue, row-error report, import job history, idempotent batch commit or rollback/replay workflow was found in the inspected app source.
- The attachment validator accepts XLSX as an attachment file type, but that is content validation only; it does not parse spreadsheet rows or import CRM records.
- `crm-attachment-repository.mjs::createDownload` is a narrow source primitive: it checks parent scope and `available` state, asks a storage adapter for a short-lived URL and writes a `download_authorized` audit row. It is not constructed by current `first-slice-crm-runtime.mjs`, has no current CRM HTTP route or Local Admin BFF allowlist entry, and the S3-compatible adapter is disabled by default. It is not a current user-facing download endpoint and is not a general export facility.
- The current form webhook ingress is a provider-specific single-submission path; it is not a CSV/bulk import pipeline. The property catalogue's CRUD/search API is not a Yandex Realty/feed importer.
- Infrastructure design §9 describes provider portability through containerized services, standard PostgreSQL/migrations and an S3-compatible adapter; the backup design also recommends an independent copy/export outside the hosting provider. These are architecture/operational design constraints, not an implemented user-level export, restore or exit workflow. No recovery/portability drill is evidenced here.

### Authorization, privacy and provenance gates

A future import/export capability must not be implemented as unrestricted SQL or raw database dump:

1. Name the first real source and business purpose. Define canonical external IDs, mapping/versioning, staging, preview, validation, duplicate detection, idempotent commit and row-level error/replay semantics. Existing contact identity collisions require explicit review; never auto-merge contacts or silently attach imported leads to an existing identity.
2. Export must apply the same server-side row scope and field projection as normal reads (agent assignment scope vs manager scope), with explicit allowlisted datasets and fields. Do not expose `raw_metadata`, credentials, session material, storage keys, private URLs or unrestricted audit payloads.
3. Record who imported/exported, scope, selected fields, time, source/job identity and result; protect generated artifacts with short-lived access, access audit, encryption and approved retention/deletion.
4. Free-text fields and native PII projections still need explicit classification; no general retention/legal-hold/export/erasure policy is approved. Do not infer consent or lawful basis from a user-visible export control.
5. The legacy `responsible_id` external-consumer inventory (BI, spreadsheets, scheduled reports, integrations and operator SQL) remains a separate unresolved compatibility gate. The absence of an in-product exporter does not prove there are no external consumers.

**Disposition:** KEEP donor/roadmap materials as future design references; classify OPS-05 as **MISSING / NOT_IMPLEMENTED / NOT_AUTHORIZED**. Do not add a generic ETL platform, bulk importer or raw export during inventory. Static source/document review only; no source, schema, route, UI, data, provider or policy changed. No tests, Actions, runtime, browser, database, migration, import, export or deployment was run.


## Current-main CRM-04 contact capability correction — 2026-12-24

The historical CRM-04 row's generic contact browser/contact-leads widget description is not current-main UI availability.

- Contact-scope repository is composed; its only mounted route is direct Event Core `GET /api/crm/contacts/:id`, guarded by active-agent validation and SQL EXISTS scope through an assigned lead. It returns minimized contact fields only.
- Contact collection list/search returns 404; no contact-leads widget or generic record list/detail route is mounted.
- Local Admin BFF does not allowlist contact/generic-record routes; current Local Admin app has no contact workspace. Contact fields are shown only inside the assigned agent's lead detail; manager views withhold them.
- No manager contact-detail endpoint exists. The direct Event Core route does not explicitly invoke the named D-05 `contact.read.via_assigned_lead` action; retain this as an authorization-wiring gap for reconciliation.

**Correct CRM-04 status:** REPOSITORY_COMPOSED / AGENT_ASSIGNED_LEAD_DETAIL_ONLY / NO_CONTACT_LIST_OR_SEARCH / NO_LOCAL_ADMIN_WORKSPACE / NO_MANAGER_DETAIL / D-05_ACTION_GAP / NOT_A_COMPLETE_CONTACT_WORKSPACE.

### CRM-04 contact identity status correction — 2026-12-24 (G131)

CRM-04 remains **PARTIALLY_IMPLEMENTED / INCONSISTENT_ACROSS_WRITERS / NOT_RELEASE_ACCEPTED**. Provider ingress uses migration-007-compatible Russian phone normalization but auto-attaches to one matched contact and places field conflicts (including submitted/existing PII) in lead `raw_metadata`; cross-contact phone/email matches return 409 without a durable review case. Manual purchase intake rejects any matching phone/email with 409 and creates no provisional contact/review case. The isolated `spikes/contact-identity-review` proof supports provisional contacts and all-candidate review but is not mounted, does not backfill/alter canonical indexes, and its normalizers are not production-approved. The source-only contact update method is not composed/routed. Preserve global unique indexes and current schema until one versioned normalizer, all-writer inventory, preflight, additive migration, single-writer cutover, review permissions/privacy and rollback are approved. Never auto-merge or silently attach.


### ADM-01 current-main implementation correction — 2026-12-24

ADM-01 remains **SOURCE_PRESENT / CONTRACT_ONLY / NOT_MOUNTED / NOT_RELEASE_ACCEPTED**. The earlier metadata-write MATCHED trace is a feature-branch static trace, not current-main availability.

- Current first-slice runtime does not compose the object-field metadata, record-page layout or widget-config repositories.
- Current CRM HTTP has no metadata/custom-value/page-layout/widget-config route family; Local Admin BFF and app.js have no matching allowlist or UI.
- Object Capability Registry v1 and v2 plus the v2 client-safe projection are source-present, but neither registry is selected as canonical or consumed by current runtime/UI. The projection is not an HTTP endpoint.
- Registry capability declarations are UI metadata only. They contain no role grants, record scope or authorization decisions and must not be used as permission.
- The branch-level metadata write trace remains useful for payload and validation review, but its `uiEditable` enforcement, record-value concurrency/idempotency and multi-select/JSON editor gaps remain unresolved. Its listed tests were authored but NOT_RUN.

**Current-main disposition:** KEEP registry versions and metadata repositories as dormant source; KEEP the write-contract trace as historical provenance with its new current-main correction. Do not mount metadata APIs or a metadata editor until one registry version is selected, adapter parity and permission/field-policy contracts are reconciled, and explicit acceptance is authorized.

### CRM-07 global search current-main status correction — 2026-12-24 (G137)

CRM-07 remains **SOURCE_PRESENT / NOT_MOUNTED / NOT_BFF_OR_UI_WIRED / NOT_RELEASE_ACCEPTED**. The search repository spans CRM and catalogue source tables, but first-slice runtime does not compose it; Event Core HTTP, Local Admin BFF and current UI do not expose/call `/api/crm/search`. Dormant manager SQL is unfiltered across CRM contacts/tasks/interactions/deals and would exceed current role policy; interaction result subtitle includes notes; developer phone/email search matching remains a FIELD-05 discovery side channel. Preserve the existing Source Manifest `SOURCE_ONLY_NOT_MOUNTED` status. Required closure: role/action/row scope, result-field minimization, free-text policy, FIELD-05 searchability, ranking/pagination, UI/BFF parity and acceptance.


## Current repository/product status clarification — 2026-12-24

This is a historical capability snapshot from the named feature branch, not the live main capability register or release certificate. The `INTERNAL_ONLY` product label in the snapshot is historical. Repository visibility is PUBLIC; product status remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Current implementation truth is the Main Implementation Catalog and Source Manifest; Release Control remains the sole active work order.
# KEY OS — сквозной архитектурный аудит buyer-to-commission

> **REFERENCE ONLY — NOT THE ACTIVE WORK PLAN.** This is a static architecture evidence snapshot, not a backlog, readiness tracker or authorization to execute tests, migrations or feature work. The sole current task order and gate status are in [Release Control](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). Its Gate A–E sequence is historical technical guidance only. Code baseline `f725d9b932b00126ba36fc9d2db1870830186aaf` is unchanged in application source through current main/control snapshot `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc`; subsequent main commits changed control/documentation only. Current PR/branch state is in [Repository Stabilization Inventory](REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md).

**Дата:** 2026-12-14  
**Репозиторий:** `nivsuvorov-wq/Agency`  
**Проверенный кодовый baseline:** `f725d9b932b00126ba36fc9d2db1870830186aaf`  
**База документационной ветки:** `chore/repository-cleanup-governance-2026-12-14`  
**Статус продукта:** `INTERNAL_ONLY / NOT PRODUCTION APPROVED`  
**Метод:** GitHub tree, точные файлы main, runtime composition, HTTP handler, Local Admin BFF/UI, migration manifest, PR #178 и candidate PR stack #180–#204.  
**Ограничение:** статический source audit. Node, PostgreSQL, browser/E2E, CI и deployment acceptance в рамках этого аудита не запускались.



> **Authority reconciliation (2026-12-14):** this audit is a bounded architecture-evidence snapshot, not the current capability register and not a work plan. For current per-capability source/wiring state, use [Implementation Catalog](../architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) and its machine mirror [Source Manifest](../architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json). For task order and current blockers, use [Release Control](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). For acceptance, use [Gate A Acceptance Matrix](KEY_OS_GATE_A_ACCEPTANCE_MATRIX_2026-12-14.md). The audit's code baseline `f725d9b932b00126ba36fc9d2db1870830186aaf` is historical evidence; the catalog's application-source baseline `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc` supersedes it for the current source map. Do not copy the audit's old PR counts or baseline claims as current status.

## 1. Краткий вывод

KEY OS не требуется переписывать. В main уже присутствует и частично подключена основа buyer workflow:

- employee authentication/session runtime;
- CRM leads, assignment, tasks, interactions;
- purchase-only manual lead intake;
- developer/project/property catalogue;
- Buyer Matching V2, объединённый PR #178.

При этом сквозной путь не завершён. Calendar/showing находится в открытом stacked PR-пакете #180–#187; booking/deal lifecycle и Finance Core имеют исходники, но не подключены к текущему first-slice runtime/HTTP/BFF/UI пути.

Главный текущий дефицит — не отсутствие доменных файлов, а доказательная приёмка текущего main, безопасная миграционная цепочка и последовательное подключение существующих модулей.

## 2. Baseline и каноническая архитектура

Текущий main на момент аудита:

`f725d9b932b00126ba36fc9d2db1870830186aaf`

GitHub recursive tree на кодовом baseline: 911 tracked files, `truncated=false`. По актуальному cleanup inventory: Event Core — 467 файлов, Local Admin — 74, docs — 242, archive — 30, spikes — 36, internal releases — 12. В Event Core инвентаризированы 130 server source modules, 147 test files и 102 SQL files; исполняемый manifest содержит 25 миграций.

Архитектурные границы:

1. Event Core — единственный владелец canonical CRM API, domain logic, authorization, repositories и PostgreSQL.
2. Local Admin — UI и loopback-only BFF. Его Local JSON mode — synthetic demo, не второй backend.
3. Одна агентская компания/одно юридическое лицо; multi-tenant SaaS не входит в текущий релиз.
4. Root CFO Cockpit — отдельный финансовый UI/calculation kernel; он пока не подключён к Event Core finance ledger.
5. Наличие исходника, теста, миграции или PR не означает, что функция принята или доступна пользователю.

## 3. Сквозная карта возможностей

| Этап | Текущее состояние в main | Что уже существует | Что блокирует приёмку |
|---|---|---|---|
| Employee login/session | SOURCE + MOUNTED / NOT VERIFIED | Employee login runtime, trusted principal, session store, CSRF/mutation integrity, Argon2id | Реальный запуск, негативные HTTP/security tests, PostgreSQL/browser acceptance |
| Buyer intake | SOURCE + MOUNTED / PARTIAL | Manual purchase lead creation, contact identity normalization, request idempotency, CRM ingress primitives | Provider/webhook E2E, duplicate delivery, completeness of source/channel/external identity/consent |
| Assignment and activity | SOURCE + MOUNTED / PARTIAL | Manager assignment, agent scope, task and interaction repositories, audit | Full multi-role HTTP/browser acceptance, operational SLA and exception review |
| Developer catalogue | EVENT CORE + BFF + UI SOURCE WIRED / NOT ACCEPTED | Migration 023 in manifest; developer → project → property model; source provenance and availability observations | Disposable PostgreSQL, route/UI acceptance, data freshness/price verification process |
| Buyer requirements and matching | MAIN SOURCE WIRED after PR #178 / NOT ACCEPTED | Buyer Matching repository, V2 evaluator, SQL ranking/metrics before LIMIT, BFF allowlist, UI, shortlist | Node tests, SQL/JS parity on disposable PostgreSQL, migrations 024–025 application in disposable DB, browser acceptance |
| Calendar and showings | SOURCE ONLY / NOT MOUNTED in current first-slice runtime; PR stack remains Draft | Calendar/showing repositories, event/property relationships, feedback source and dependent PR candidates #180–#187, #201–#204 | Common-base/dependency reconciliation, owner/product scope, deferred migration chain, runtime/HTTP/BFF/UI wiring and later acceptance. No PR is accepted or merged into main. |
| Developer-confirmed booking record | PARTIAL SOURCE / NOT MOUNTED | Base deal schema/repository primitives; product rule permits recording external developer confirmation without mandatory link/attachment | No accepted booking workflow, route/UI lifecycle, or evidence policy acceptance. KEY OS does not reserve inventory. |
| Signed contract → won | PARTIAL SOURCE / NOT MOUNTED | Deal lifecycle/document repository primitives | No accepted signed-contract workflow; `won` remains manager-confirmed signed contract only. |
| Commission basis / agent payout | SCHEMA + SOURCE / NOT MOUNTED | Finance schema/repository/read model, decimal money guards, CFO kernel/UI | No operational finance API/workflow; commission basis requires documentary evidence; no reconciled payout acceptance. |
| Background jobs | SOURCE + SEPARATE WORKER ENTRYPOINTS | Queue migration 021, worker/scheduler primitives | Worker deployment/registration, delivery/idempotency/retry acceptance; reminders remain disabled |
| Management reporting / CFO Cockpit | ISOLATED SOURCE; NOT LEDGER-CONNECTED | UI, calculation core, adapters and snapshot parser; sales analytics/KPI modules exist as isolated source | Canonical finance ledger connection, definitions of metrics, reconciled source data and acceptance |

### 3.1 Employee auth, CRM and buyer intake

The active Event Core entrypoint creates one PostgreSQL pool, configures employee auth runtime and composes `createFirstSliceCrmRuntime`. The current first-slice runtime composes lead scope, CRM, assignment, task scope, contact scope, manual lead, employee directory, catalogue and Buyer Matching repositories.

CRM routes are mounted through Event Core. Record scope is enforced in repositories; the BFF uses an explicit route/method/query allowlist. Local Admin disables its demo API when Event Core proxy mode is enabled.

The contact repository is composed, but `GET /api/crm/contacts` is not a supported full contacts workspace/API; the current handler returns not found for that surface. Do not infer a complete standalone contacts module.

Manual intake is purchase-only. Provider ingress and the employee-entered purchase request are distinct paths; provider delivery/idempotency and consent/source completeness still need E2E proof.

### 3.2 Developer catalogue and Buyer Matching

Catalogue is mounted in Event Core and exposed through the Local Admin BFF/UI. Migration 023 is in the active manifest. Availability is an externally sourced observation with provenance and check timestamps, not a reservation command or a guarantee to the buyer.

PR #178 is merged. Buyer Matching repository is now composed in `first-slice-crm-runtime.mjs`; CRM HTTP routes, Local Admin allowlist and UI are present. Owner-approved capabilities are:

- `buyer_requirement.update`
- `buyer_shortlist.add`
- `buyer_shortlist.update`

The agent scope is assigned leads; manager scope is agency-wide purchase leads; other roles are denied. V2 SQL calculates criterion metrics/disposition and applies canonical ranking before LIMIT; JavaScript is retained for explainability, not page re-sorting.

The merge was intentionally accepted before tests due Actions capacity. This is merged source wiring, not runtime acceptance. Migrations 024–025 are in the manifest but have not been proven applied to a disposable database. Positive shortlist `presented` requires a completed held showing for the same lead/property; until the calendar-property schema is installed, this guard fails closed. Therefore the complete buyer requirements → matching → shortlist → presented path is not yet accepted.

### 3.3 Calendar/showing PR stack

Current main does not compose `createCrmCalendarEventRepository`, does not pass calendar repositories into `createCrmHttpHandler`, and the current Local Admin BFF allowlist has no calendar routes. The main calendar repositories are source-only. Candidate stack #180–#187 remains unmerged.

Open PR dependency structure:

- #180 — sparse migration ledger support; prerequisite for reserved sparse migration IDs.
- #181 — canonical calendar/showing migrations 028/030/032 and idempotency migration 033 plus repository foundations; stacked on #180.
- #182 — runtime composition and protected Event Core HTTP routes; stacked on #181.
- #183 — narrow Local Admin BFF allowlist; stacked on #182.
- #184 — user-facing Local Admin calendar workspace; stacked on #183.
- #185 — closed as superseded; its distinct event-level reaction + next-task slice is preserved in PR #196.
- #186 — shortlist-to-showing handoff; sibling follow-up on #184.
- #187 — per-property feedback history and correction semantics; stacked on #186, adds deferred migration 035.

#187 contains two complementary feedback grains: overall showing reaction plus next task through the existing atomic interaction/task command linked to calendarEventId, and append-only versioned feedback for each exact property. These are not duplicates. #185 is superseded by #187. #196 is BLOCKED / DIRTY and overlaps the same event-level interaction and property-feedback files; preserve its unique UI contract test and reconcile only unique behavior/tests against #187. #186 carries the chosen shortlist property into the showing form; #187 builds on that path.

PRs #180–#187 and #196/#201/#202/#204 remain Draft candidates. Node, PostgreSQL, browser/E2E and CI acceptance are not established. Do not merge intermediate migration states independently; #204 carries the attachment-first AP-01 disposition and keeps 028/029 plus dependent candidates deferred.

### 3.4 Booking, deal lifecycle and finance

The current main `first-slice-crm-runtime.mjs` does not instantiate `createDealRepository`, `createDealLifecycleRepository`, `createDealDocumentRegisterRepository`, `createFinanceRepository` or `createFinanceReadModel`. The current main CRM HTTP handler does not receive these repositories. The current BFF allowlist has no deal/lifecycle/finance routes.

The repositories and supporting SQL/source files exist, but that is not an executable buyer-to-commission path. Some older December 11–12 audit documents describe deal/finance routes as mounted. Their statements do not match the current main composition and must be treated as stale until reconciled against the exact current commit. In particular, do not implement from those old route maps without re-fetching source.

Business boundary remains:
- Booking is recorded only after developer confirmation; KEY OS does not reserve or mutate developer inventory.
- Deal creation is distinct from lead and shortlist.
- `won` means manager-confirmed signed contract, not booking or document upload.
- Expected commission, actual cash receipt, reconciliation, agent compensation and payout are distinct financial facts.
- Finance API/UI and CFO Cockpit must not invent or infer actual receipts from expected commission.

## 4. Database and migration gate

The current main manifest contains migrations 001–025. No database application/acceptance is confirmed by this audit. The migration runner requires explicit database/environment/role confirmation, verifies migration checksums and ledger history, and is not automatically run by server startup.

The final AP-01 candidate in PR #204 proposes 028 attachments, 029 calendar, 030 showing integrity, 031 no-show recontact, 032 event/property links, 033 calendar idempotency and 035 per-property feedback. All remain deferred/unregistered; active manifest stays 001–025. No AP-01 ID may be activated or applied until:
1. #180 runner tests pass;
2. full schema/repository diffs are reviewed in dependency order;
3. a fresh disposable PostgreSQL 16 install and supported upgrade are both tested;
4. idempotency, concurrent retry, rollback, actor isolation and immutable history acceptance pass;
5. exact migration checksums and ledger rows are verified.

Do not infer that missing numeric IDs are no-op gaps or allocate them to another feature without checking the AP-01 registry proposal and migration dependency map.

## 5. Cross-cutting blockers and risks

### P0 — acceptance evidence missing

No current evidence in this audit establishes passing Node tests, PostgreSQL 16 acceptance, browser/E2E acceptance or deployment acceptance for the integrated system. Existing test files are authored checks, not test results. Historical Actions jobs that failed before runner assignment are not evidence of code test failure or success.

### P0 — migration chain not proven

Manifest membership is not proof of database application. No production or personal data may be used. Keep migration activation and production use blocked until disposable database gates pass.

### P1 — source wiring is uneven

Buyer Matching and catalogue are source-wired through main; calendar is not. Deal/lifecycle and Finance Core are not mounted in the current first-slice composition. Avoid building a parallel API or duplicating repositories.

### P1 — docs have multiple generations

The application-source baseline is `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc`. The Dec 14 repository-stabilization snapshot `d8dc9f046cadc7d5aaf95fe93c70063ba01c6e19` contains 915 tracked files / 250 docs / 559 candidate / 465 Event Core / 74 Local Admin; the older source-baseline inventory was 911 / 242 / 561 / 467 / 74 respectively. A later complete current-main tree snapshot, commit `61335b66846b5f31e3b340d62eecc0e7f08200ed` (2026-12-24), contains 917 tracked files / 252 docs / 559 candidate / 465 Event Core / 74 Local Admin / 29 archive. These are dated inventory snapshots, not competing source baselines. The canonical current per-capability source/wiring state is in the Implementation Catalog and machine-readable Source Manifest. Older route/wiring audits from Dec 11–12 are provenance only unless explicitly refreshed.

### P1 — shortlist cannot complete its intended lifecycle

Buyer Matching's `presented` transition requires held-showing evidence, but calendar schema and runtime are not yet integrated in main. This is a safe fail-closed dependency, not a reason to weaken the guard.

### P1 — reminders and automation

Calendar PRs keep reminder enqueue disabled. Do not enable reminders until migration, worker registration, delivery, retry/dead-letter and duplicate-delivery behavior are accepted. Generic workflow modules do not prove an active workflow path.

## 6. Technical delivery reference (not the active work order)

The following is a historical technical acceptance sequence only. It does not override Release Control or authorize current work.

### Gate A — accept the current main baseline

1. Preserve exact baseline SHA and refreshed source manifest.
2. Run existing Event Core and Local Admin Node test suites when an execution environment is available.
3. Run migrations 001–025 on disposable PostgreSQL 16 from a clean database.
4. Exercise employee login, manager + two-agent scope, purchase lead intake, assignment, interactions/tasks, catalogue and Buyer Matching in actual HTTP/browser paths.
5. Verify SQL/JS Buyer Matching parity, unknown/unsupported criteria, shortlist scope and fail-closed held-showing guard.
6. Fix failures before extending the feature surface.

### Gate B — integrate calendar/showing

1. Accept #180 only after migration runner tests.
2. Accept #181 only after full schema review and PostgreSQL 16 acceptance.
3. Accept #182 after runtime/authz/HTTP negative-path tests.
4. Accept #183 after BFF allowlist, query/method and CSRF tests.
5. Accept #184 after browser acceptance for date overlap, meeting creation, multi-property showing, completion/cancellation and attendee responses.
6. Reconcile #185 and #186→#187 as a combined integration plan; retain their distinct semantics and resolve shared-file conflicts before merge.
7. Test held showing, event-level buyer reaction + next task, shortlist handoff, per-property feedback, correction append-only behavior and replay/conflict behavior.
8. Keep reminders disabled until a separate worker/delivery acceptance.

### Gate C — booking and deal lifecycle

1. Re-audit exact current main deal repository, lifecycle repository, document register and SQL dependencies.
2. Confirm one canonical booking/deal identity and immutable booked-agent snapshot.
3. Mount only the required repositories through Event Core runtime and protected HTTP handlers.
4. Add exact BFF allowlist and minimal UI.
5. Test manager confirmation, agent scope, idempotency, booking/deal linking, lifecycle transitions, signed-contract timestamp/evidence, and audit atomicity.
6. Do not enable `won` before the owner-approved signed-contract rule is enforced.

### Gate D — Finance Core and CFO

1. Re-audit finance repository/read model and current schema against the deal lifecycle.
2. Define exact permission matrix and source/evidence requirements before exposing finance routes.
3. Connect commission basis only to eligible confirmed deals and documented partner terms.
4. Keep expected receivable separate from actual receipts/refunds, reconciliation and agent payout.
5. Mount the minimum manager finance read/write surface and connect CFO Cockpit to canonical Event Core ledger; do not make Local Admin or CFO Cockpit a second source of truth.
6. Test decimal precision, idempotency, reversals, reconciliation and audit rollback.

### Gate E — internal pilot readiness

Only after all required gates pass: run a synthetic-data operational rehearsal for manager and agents, validate backup/restore and access offboarding, document support/incident handling, and request a separate explicit release decision. Product status remains INTERNAL_ONLY until then.

## 7. Decisions and boundaries not to infer

No new owner decision is created by this audit. Existing business constraints remain unchanged: one agency, purchase-only buyer flow, developer inventory, no seller/secondary/rental workflow, no inventory reservation by KEY OS, signed contract as `won`, and explicit separation of expected commission and actual cash.

Any unresolved role/field visibility, commission formula, contractual promise, retention period, production data access or external integration requires the relevant owner decision. Technical autonomy does not authorize changing these policies.

## 8. Test execution map and CI routing

The repository already has executable test entrypoints; no new test framework is required for Gate A.

### Local commands (run from the stated package directory)

**Event Core legacy regression/build package** — `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/`:

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm test
npm run build
```

**Canonical Event Core server** — `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/`:

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm test
```

Guarded PostgreSQL 16 acceptance is a separate step and must target only a disposable database:

```bash
KEY_OS_TEST_DATABASE_URL='postgres://<disposable-user>:<password>@127.0.0.1:5432/<disposable-db>' \
KEY_OS_ALLOW_DESTRUCTIVE_TESTS=1 PGSSL=disable npm run test:postgres:safe
```

Migration-runner PostgreSQL acceptance is a separate script: `npm run test:migrations:postgres`. Do not substitute it for the full Event Core acceptance harness.

**Local Admin** — `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/`:

```bash
npm ci --ignore-scripts --no-audit --no-fund
npm test
```

Local Admin PostgreSQL acceptance is separate and uses its own guarded script/environment. Do not point it at a shared or production database.

### GitHub Actions routing

- `.github/workflows/key-os-source-tree-ci.yml` is the broad PR/push workflow for changes under `candidate/**`. It runs a 3-version Node matrix (22.23.4, 24, 26) across source/build, Local Admin, Event Core PostgreSQL, session-resolver and Argon2id jobs. The matrix expands to 15 jobs before considering other workflows.
- `.github/workflows/local-admin-auth-ui.yml` separately runs Local Admin syntax and Node tests for Local Admin PR changes.
- `.github/workflows/event-core-unit-tests.yml` is not a general pull_request workflow: it is configured for pushes to the legacy feature branch `feature/key-os-phase2-won-milestone-ui` and manual dispatch. Do not assume it automatically runs for every PR.
- The broad source-tree workflow includes a PostgreSQL 16 disposable target and a separate Local Admin PostgreSQL acceptance path. It does not replace explicit review of the calendar PR stack's additional migrations and showing/feedback acceptance cases.

### Capacity-aware execution order

When Actions capacity is available, do not trigger repeated full matrices for each stacked calendar PR. First run the relevant local package tests and static diff review, then run one controlled acceptance cycle against the consolidated candidate. The final CI run must target the exact consolidated head SHA and all required jobs must actually execute. A job that fails before runner assignment, has no steps, or has no usable logs is `NOT RUN / UNKNOWN`, never PASS.

No command above was executed during this audit. The commands are a prepared runbook, not test evidence.

## 9. Evidence reviewed

- Current main commit and recursive Git tree: `f725d9b932b00126ba36fc9d2db1870830186aaf`.
- `server.mjs`, `first-slice-crm-runtime.mjs`, `crm-http.mjs`, `authz.mjs`.
- Local Admin `event-core-auth-proxy.mjs`, `server.mjs`, `public/app.js`.
- Migration manifest `server/sql/migrations.manifest.json`.
- Buyer Matching repository and PR #178 merge description.
- PR #180–#204 metadata, dependency descriptions and acceptance boundaries; 15 open PRs remain Draft at this snapshot.
- Refreshed catalog and source manifest in cleanup branch `chore/repository-cleanup-governance-2026-12-14`.
- `docs/WORKING_AGREEMENT.md`, `docs/product/KEY_OS_PRODUCT_GUARDRAILS.md`, buyer-to-commission contract and acceptance plan.

## 10. Final status

**Architecture:** coherent single-Event-Core target; incomplete vertical integration.  
**Source:** substantial existing implementation; no need to rebuild CRM, catalogue or Buyer Matching.  
**Runtime:** auth/CRM/catalogue/Buyer Matching source-wired; calendar/deal/finance integration incomplete.  
**Database:** manifest 001–025; application not verified.  
**Tests:** authored coverage exists; execution/acceptance not established here.  
**Release:** `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

Current next action and gate authorization are defined only in Release Control. This audit does not authorize Gate A execution or calendar feature work.

## Current-main reconciliation — 2026-12-24 (repository inventory and migration acceptance boundary)

This section supplements the dated historical audit above; it does not change its reference-only status or become an execution plan.

- Current repository tree baseline is `97e4b8e91ecd13a058a4f54a9223581036359200`, 917 tracked blobs, `truncated=false`. Current per-capability/source counts are maintained in the Implementation Catalog and Source Manifest. The 911 / 242 / 467 / 102 figures in the historical opening inventory describe the earlier source snapshot and must not be presented as current counts.
- Active migration manifest on current main is 001–025. No database application is verified; migrations remain registered, not proven applied.
- The current-main PostgreSQL acceptance harness is explicitly stale against that manifest. The migration-runner audit records the concrete mismatch: rollback fixture and expected ledger logic still treat 023 as the final migration, expect only one migration after rollback, and treat version 024 as unknown although 024–025 are registered. The harness must remain NOT RUN / NOT VALIDATED as acceptance until its assertions are reconciled and separately authorized. Do not execute it as part of this inventory.
- PR #199/#203/#204 contain candidate corrections, but candidate PR content is not current-main implementation or acceptance evidence. Do not copy candidate fixes without a separately authorized review and integration decision.
- No test, Actions workflow, package installation, runtime, browser, database, migration, S3, ClamAV or deployment operation was performed in this reconciliation.


### Current-main external form ingress detail — 2026-12-24

The current Event Core entrypoint separately mounts a signed external-form webhook and the manager-only purchase intake route. They are not interchangeable:

- `POST /webhooks/forms/:provider` uses HMAC-SHA256 over the exact raw body and writes through `createLeadRepository(pool)` to canonical `key_leads`. The provider ID is route-derived; the current composition supplies one `FORM_PROVIDER_ID` and one `FORM_WEBHOOK_SECRET`.
- `POST /internal/leads` is explicitly disabled and returns `410 direct_ingress_disabled`; the reserved `INTERNAL_API_TOKEN` does not enable it.
- Provider/submission idempotency is enforced in the repository with a transaction advisory lock and unique `(provider, submission_id)` key. This is source-level behavior, not provider-specific duplicate-delivery acceptance.
- The external normalizer/persistence does not set `request_type` or record consent. Migration 022 permits NULL for unresolved external/legacy leads and only allows non-null `purchase`. External leads must remain unresolved until a trusted structured classification is supplied; do not infer purchase from `interest_type`, property, free text or UTM.
- Provider-specific signature/envelope/retry behavior, signed timestamp/replay window, webhook rate limiting, source/channel allowlists, consent/legal-basis record, retention/deletion and end-to-end staging acceptance remain open. Generic HTTP body limit is 256 KiB.
- The actual provider remains unidentified. Event Core is the canonical CRM owner; no third-party CRM synchronization is implemented.

**Status:** source-mounted HMAC webhook / partial provider contract / request type unresolved / consent and operational acceptance open. No provider, real form, real client data, test, Actions, runtime, database, migration or deployment was used in this review.


## Current-main snapshot refresh — 2026-12-25 (G227–G229)

This is a dated repository/source-tree refresh. It supplements the 2026-12-24 reconciliation above; it does not upgrade runtime or acceptance status.

- Current main tree used for the inventory refresh: `d6e221d95d0f0259f3b806511582cde7df32eb9b`; recursive tree is complete (`truncated=false)): **918 tracked blobs / 253 docs / 559 candidate / 465 Event Core / 74 Local Admin / 29 archive / 36 spikes / 12 internal release artifacts**. Event Core server source/tests/SQL remain 130/147/100; Local Admin source/tests remain 8/20.
- Source Manifest and Implementation Catalog counts were refreshed to 918/253. The application-source baseline `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc` remains distinct from the repository inventory snapshot; the count increase is documentation/repository inventory, not a new product feature baseline.
- PR #213's existing AP-01 candidate was reconstructed against current main with three-way blob comparison. Fifty-seven candidate-only paths were preserved; main-only paths and current-main control documents were retained; a candidate deletion of the Buyer Matching V2 PostgreSQL assertion donor was not applied. The branch is synchronized with current main at the latest G227/G229 checkpoint: 42 ahead / 0 behind / 57 changed paths. PR remains Draft/open/unmerged.
- AP-01 migrations 028/029/030/032/033/035 remain deferred and unregistered. The active migration manifest remains 001–025. No SQL or migration was executed.
- Product status remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. No unit tests, GitHub Actions, PostgreSQL, runtime, browser, security, production-data or deployment acceptance was executed.



## Current-main snapshot refresh — 2026-12-25 (G231)

- Verified current main: `c151e9a8661bbc8a24cd621efba2b1a18184443f`; recursive Git tree contains 918 blobs, not truncated, including 253 docs.
- Since prior inventory baseline `2d22d148842ffa9f86fa688593b2339d0bc7a018`, main advanced by five commits affecting only CHANGELOG and four governance/control documents. No application-source, SQL, workflow or runtime configuration paths changed.
- This refresh does not change application-source baseline or acceptance status. AP-01 remains deferred; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No tests, Actions, PostgreSQL, runtime, browser or deployment acceptance.

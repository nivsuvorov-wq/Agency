# KEY OS — сквозной архитектурный аудит buyer-to-commission

**Дата:** 2026-12-14  
**Репозиторий:** `nivsuvorov-wq/Agency`  
**Проверенный кодовый baseline:** `f725d9b932b00126ba36fc9d2db1870830186aaf`  
**База документационной ветки:** `chore/repository-cleanup-governance-2026-12-14`  
**Статус продукта:** `INTERNAL_ONLY / NOT PRODUCTION APPROVED`  
**Метод:** GitHub tree, точные файлы main, runtime composition, HTTP handler, Local Admin BFF/UI, migration manifest, PR #178 и открытые PR #180–#188.  
**Ограничение:** статический source audit. Node, PostgreSQL, browser/E2E, CI и deployment acceptance в рамках этого аудита не запускались.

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

GitHub recursive tree: 910 tracked files, `truncated=false`. По актуальному cleanup inventory: Event Core — 467 файлов, Local Admin — 74, docs — 241, archive — 30, spikes — 36, internal releases — 12. В Event Core инвентаризированы 130 server source modules, 147 test files и 102 SQL files; исполняемый manifest содержит 25 миграций.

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
| Calendar and showings | SOURCE ONLY in main; integration in open PR stack | Calendar/event repositories, showing semantics, multi-property schema proposals, feedback repositories | Migrations 028/030/032/033/035, runtime/HTTP/BFF/UI wiring, tests and browser acceptance |
| Booking and deal lifecycle | PARTIAL SOURCE / NOT MOUNTED in current first-slice composition | Base deal migration 011, deal repository, lifecycle/document repositories | Current runtime composition, HTTP/BFF/UI routes, full migration chain, policy and acceptance |
| Finance / commission | SCHEMA + SOURCE / NOT MOUNTED | Finance schema 012, finance repository/read model, decimal money guards, CFO kernel/UI | Runtime/API/BFF/UI, link to accepted signed contract and evidence, reconciliation and payout acceptance |
| Background jobs | SOURCE + SEPARATE WORKER ENTRYPOINTS | Queue migration 021, worker/scheduler primitives | Worker deployment/registration, delivery/idempotency/retry acceptance; reminders remain disabled |
| CFO Cockpit | ISOLATED SOURCE | UI, calculation core, adapters and snapshot parser | Canonical ledger connection and reconciled real/synthetic data acceptance |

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

Current main does not compose `createCrmCalendarEventRepository`, does not pass calendar repositories into `createCrmHttpHandler`, and the current Local Admin BFF allowlist has no calendar routes. The main calendar repositories are source-only.

Open PR dependency structure:

- #180 — sparse migration ledger support; prerequisite for reserved sparse migration IDs.
- #181 — canonical calendar/showing migrations 028/030/032 and idempotency migration 033 plus repository foundations; stacked on #180.
- #182 — runtime composition and protected Event Core HTTP routes; stacked on #181.
- #183 — narrow Local Admin BFF allowlist; stacked on #182.
- #184 — user-facing Local Admin calendar workspace; stacked on #183.
- #185 — event-level buyer reaction linked to existing interaction + required next-task transaction; sibling follow-up on #184.
- #186 — shortlist-to-showing handoff; sibling follow-up on #184.
- #187 — per-property feedback history and correction semantics; stacked on #186, adds deferred migration 035.

#185 and #187 are not equivalent implementations: #185 records the buyer's overall reaction and creates the next task atomically with the interaction; #187 records versioned feedback for each property in a held showing. They overlap in integration files and require a final combined diff review, but their domain outcomes are complementary. #186 carries the chosen shortlist property into the showing form; #187 builds on that path.

All PRs #180–#187 explicitly state that Node, PostgreSQL, browser/E2E and CI acceptance have not run. Do not merge this chain merely because PR metadata says mergeable.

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

Calendar PR stack proposes sparse IDs 028, 030, 032, 033 and 035. PR #180 only changes migration-runner sequencing; it does not activate the new migrations. PR #181 adds schema/repository source; PR #187 adds deferred 035. These IDs must not be added to the active manifest or applied until:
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

The main catalog/source manifest in the cleanup branch has been refreshed to baseline f725d9b and tree counts 910/561/467/74. Several older route/wiring audits from Dec 11–12 contain claims that do not match the current first-slice runtime. Prefer exact current source and the refreshed main catalog; mark old route maps historical or reconcile them before using them as implementation instructions.

### P1 — shortlist cannot complete its intended lifecycle

Buyer Matching's `presented` transition requires held-showing evidence, but calendar schema and runtime are not yet integrated in main. This is a safe fail-closed dependency, not a reason to weaken the guard.

### P1 — reminders and automation

Calendar PRs keep reminder enqueue disabled. Do not enable reminders until migration, worker registration, delivery, retry/dead-letter and duplicate-delivery behavior are accepted. Generic workflow modules do not prove an active workflow path.

## 6. Recommended execution order

The following is a technical delivery order, not a new business-policy approval.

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
- PR #180–#188 metadata, dependency descriptions and acceptance boundaries.
- Refreshed catalog and source manifest in cleanup branch `chore/repository-cleanup-governance-2026-12-14`.
- `docs/WORKING_AGREEMENT.md`, `docs/product/KEY_OS_PRODUCT_GUARDRAILS.md`, buyer-to-commission contract and acceptance plan.

## 10. Final status

**Architecture:** coherent single-Event-Core target; incomplete vertical integration.  
**Source:** substantial existing implementation; no need to rebuild CRM, catalogue or Buyer Matching.  
**Runtime:** auth/CRM/catalogue/Buyer Matching source-wired; calendar/deal/finance integration incomplete.  
**Database:** manifest 001–025; application not verified.  
**Tests:** authored coverage exists; execution/acceptance not established here.  
**Release:** `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

Next action: complete Gate A acceptance on the exact current main baseline before enabling the calendar stack.
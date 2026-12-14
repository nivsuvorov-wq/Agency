# KEY OS — Development Control

**Purpose:** единственная краткая точка управления текущей разработкой. Этот файл не заменяет архитектурный каталог, manifest, технические контракты или тестовую документацию.

## Product target

Довести KEY OS до первой внутренней версии, пригодной для ежедневной работы агентства из 10 сотрудников. Приоритет — один сквозной бизнес-процесс, а не одновременная готовность всех подсистем.

**Release boundary:** `INTERNAL_ONLY`. До отдельного security/deployment acceptance запрещены реальные клиентские данные и production-подключение.

## Baseline

- Repository: `nivsuvorov-wq/Agency`
- Working base: `main`
- Main baseline at control-file creation: `f725d9b932b00126ba36fc9d2db1870830186aaf`
- Canonical technical status: [Repository Status](architecture/REPOSITORY_STATUS.md)
- Canonical source inventory: [Main Implementation Catalog](architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md)
- Canonical source manifest: [Main Source Manifest](architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json)
- Mandatory delivery rules: [Working Agreement](WORKING_AGREEMENT.md)

## Phase A — first operational contour

Target user journey:

1. Employee signs in; server creates an opaque session.
2. Manager creates or receives a purchase lead and assigns it to an active agent.
3. Agent sees only assigned leads and permitted tasks.
4. Agent records an interaction and a follow-up task.
5. Manager sees agency-wide lead progress and can reassign work.
6. Employee can read the developer/project/property catalogue through the canonical Event Core API.

Do not add calendar, deal lifecycle, finance, CFO, marketing automation, generic workflow engine, or unrelated CRM platform features to this phase.

## Current task — A-01: accept the existing Auth + CRM + catalogue slice

**Status:** `SOURCE_MOUNTED / ACCEPTANCE_PENDING`

**Why this is the next task:** the relevant runtime composition, HTTP handlers, Local Admin auth/BFF path, UI request flows, and focused tests already exist. The immediate gap is evidence of integrated operation, not a missing architecture or a reason to rewrite these modules.

**Scope:**
- Event Core employee login/session + first-slice CRM runtime.
- Manager/agent authorization and lead/task scope.
- Lead assignment and interaction + follow-up transaction.
- Local Admin password login and authenticated CRM workspace.
- Developer/project/property catalogue request path through Local Admin BFF.

**Acceptance criteria:**
- Existing Event Core unit/contract suite passes on the exact candidate commit.
- Existing Local Admin unit/BFF/UI contract suite passes on the same candidate commit.
- Disposable PostgreSQL 16 acceptance applies only the reviewed active migration manifest and verifies auth, CRM reads/writes, assignment, transaction/audit integrity, and catalogue repositories.
- HTTP integration verifies the real Local Admin BFF → Event Core path, including session cookie, CSRF/Origin, allowed routes, and rejection of unknown routes.
- Browser walkthrough with synthetic records: manager login → create/assign purchase lead → agent login → assigned lead visibility → record interaction/follow-up task → manager verifies agency-wide state → catalogue read.
- Negative authorization checks prove that an agent cannot read another agent's lead and that manager-only operations remain denied to agents.
- Every result is tied to the exact tested commit SHA.

**Existing evidence to reuse (do not recreate):**
- Event Core: `server/src/server.mjs`, `first-slice-crm-runtime.mjs`, `crm-http.mjs`, employee login runtime and existing server tests.
- Local Admin: `public/auth-ui.js`, `public/app.js`, `src/event-core-auth-proxy.mjs`, `src/server.mjs`.
- Focused Local Admin tests include `auth-proxy-mode.integration.test.mjs`, `catalogue-bff-http-integration.test.mjs`, `crm-ui-request-sequence.test.mjs`, and `event-core-auth-proxy.test.mjs`.
- Event Core acceptance entrypoints are documented in `apps/event-core/server/ACCEPTANCE_TESTS.md` and the existing PostgreSQL 16 scripts.

**Execution constraint:** previous owner instruction was to defer GitHub Actions test runs until the quota refresh. Do not trigger Actions or run migrations against any shared/production database before explicit authorization. No test result is implied by the presence of test files.

**Completion rule:** if all criteria pass, mark A-01 accepted and move to the next single task. If a check fails, create one narrowly scoped fix task from the observed failure; do not restart a repository-wide audit.


## A-01 execution note — 2026-12-14

- Current `main` remains `f725d9b932b00126ba36fc9d2db1870830186aaf`.
- Its commit message explicitly states that runtime tests, disposable PostgreSQL parity, and browser acceptance were deferred. These are therefore open acceptance items, not passed checks.
- The latest recorded source-tree CI run on `main` (`49249740254`) ended in `failure`; its 15 check-runs failed at initialization within seconds and job logs were unavailable. This is **unclassified CI evidence**, not proof that application tests failed or passed.
- A subsequent documentation PR run (`49275661008`) showed the same immediate check-run failure pattern. No new workflow was manually dispatched in this step.
- Existing workflow coverage is fragmented: Event Core unit tests are configured for a feature-branch push/manual dispatch; Local Admin tests run on PRs touching Local Admin; the first CRM integration workflow covers spike/contact/assignment paths. There is no single required PR workflow that proves the complete Auth → CRM → Local Admin BFF → catalogue journey.
- No tests or migrations were executed during this step. The previous owner constraint to defer GitHub Actions until the quota refresh remains in force. No database or production system was contacted.

**A-01 remains `SOURCE_MOUNTED / ACCEPTANCE_PENDING`.** Do not downgrade this status based on source presence or unclassified CI failures. Resume with the existing suites when Actions capacity is available; run PostgreSQL only on a verified disposable database; then perform the synthetic browser walkthrough.

## Next queue (not active until A-01 is accepted)

1. **A-02 — Buyer Matching acceptance:** verify the existing requirement → matching → shortlist path against its approved role scope, migrations 024–025, SQL/JS parity and held-showing guard. Reuse the existing evaluator and repositories; no second matching engine.
2. **A-03 — Calendar/showing integration:** wire existing repositories and contracts into the accepted runtime only after A-02 dependencies are clear.
3. **A-04 — Booking → signed contract → documents:** connect existing deal/lifecycle/document modules; `won` remains manager-confirmed signed contract only.
4. **A-05 — Finance Core:** connect documentary commission basis and actual receipts to the existing finance source; keep commission, receipt, accrual and payout distinct.

This queue is deliberately short. Reprioritize only when acceptance evidence or a concrete business requirement requires it.

## Current change policy

- One active task: A-01 only.
- No new architecture audit, broad refactor, repository cleanup, or parallel feature work during A-01.
- Reuse the existing code and tests; do not duplicate modules.
- Non-blocking findings go to the relevant existing backlog and do not interrupt A-01.
- Do not claim runtime, PostgreSQL, browser, security, or production readiness without corresponding evidence.
- After A-01, record only the tested SHA, checks passed/failed, unverified layers, blockers, and the one next task.

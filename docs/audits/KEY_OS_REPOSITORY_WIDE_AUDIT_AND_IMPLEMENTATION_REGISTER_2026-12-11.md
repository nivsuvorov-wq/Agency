> **CURRENT-STATE NOTICE (2026-12-24):** This is a historical audit of feature/key-os-phase2-won-milestone-ui at the 2026-12-11 source snapshot. Its 448-candidate-file / five-workflow / old SQL counts and branch-level implementation claims are not a current-main inventory. Current repository visibility is PUBLIC; product status is INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Use the current-main Implementation Catalog, Source Manifest, Repository Cleanup Inventory and Release Control §3C for present status. Sections 27.x preserve later donor-branch implementation evidence; source presence there is not proof that those features are in current main or runtime-accepted.

# KEY OS — Repository-wide audit baseline and implementation register

**Audit snapshot:** 2026-12-11  
**Repository:** `nivsuvorov-wq/Agency`  
**Audited ref:** `feature/key-os-phase2-won-milestone-ui`  
**Source commit before this register update:** `7bd558a515ea08f3e1e0872a419874311d72a843`  
**Status:** BASELINE INVENTORY COMPLETE; DEEP SOURCE/BEHAVIOUR AUDIT IN PROGRESS  
**Release status:** INTERNAL_ONLY. No production approval.

> This document is a source-tree inventory and audit control register, not a claim that every file or user journey has passed review. Source presence, unit tests, historical CI evidence and current runtime acceptance are separate evidence classes.

## 1. Executive conclusion

The repository already contains a substantial KEY OS implementation. It is incorrect to plan new implementations merely because a feature has not yet been verified end-to-end. Work must begin by locating the existing implementation and recording its exact evidence.

The active product candidate is the Event Core + Local Admin source tree under:
`candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/`.

The root-level CFO Cockpit is a separate application/kernel and must not be mistaken for the Event Core finance domain. `spikes/`, `archive/`, `releases/internal/` and historical documents are provenance or experiments, not automatically active product paths.

The current candidate has source-level composition of employee login/MFA, CRM HTTP handler, CRM repositories, finance, real-estate catalogue, buyer matching, analytics, workflow components and attachment storage/scanning. It also contains substantial PostgreSQL schema and test assets. This does not establish production readiness.

## 2. Reproducible repository inventory

Recursive Git tree was read from the audited ref. GitHub returned 688 tracked blob files and `truncated=false`.

| Area | Files | Interpretation |
|---|---:|---|
| `candidate/` | 448 | Main preserved integration candidate and evidence |
| `docs/` | 139 | Architecture, decisions, audits, research and operating material |
| `archive/` | 30 | Historical material and preserved bootstrap artefacts |
| `spikes/` | 36 | Isolated proofs and experiments, not canonical runtime |
| `releases/internal/` | 12 | Internal snapshots and checksums |
| Root `apps/` | 4 | Separate CFO Cockpit UI |
| Root `src/` | 4 | CFO kernel/adapters and object capability registry |
| Root `tests/` | 4 | Root CFO tests |
| `.github/workflows/` | 5 | Workflow definitions; do not run before owner authorization |

Other tree-level observations:
- 428 files belong to the candidate `apps/` tree: 365 Event Core and 63 Local Admin.
- Event Core server has 107 source modules and 103 test/acceptance files in its `src/` and `tests/` directories.
- Event Core contains SQL assets numbered through migration 061, plus preflight SQL. This is a source inventory only; migration ordering/application and schema acceptance still require dedicated validation.
- Repository extension counts include 259 `.mjs`, 74 `.sql`, 224 `.md`, 26 `.json`, 14 `.zip`, and 13 workflow `.yml` files (including archived workflow assets).
- The repository contains both current implementation and extensive drafts/research. Document existence does not imply owner approval.

## 3. Canonical product boundaries already established

1. Event Core is the single CRM backend/API/persistence owner.
2. Local Admin is the authenticated client/BFF interface; it must not become a second CRM write owner.
3. The product serves one own agency. Do not introduce multi-tenant SaaS, billing, marketplace or a second legal system.
4. The developer's legal team performs legal document preparation, signing arrangements and registration. KEY OS records agency-side request/receipt/handoff and relevant commercial lifecycle milestones.
5. The signed contract is a commercial `won` milestone; later registration/completion are distinct subsequent states.
6. No generic EAV rewrite, duplicate file store or parallel workflow engine should be introduced.
7. Property availability is a domain state, distinct from channel publication state; booking remains transactional.
8. Avito provider integration remains deferred.
9. GitHub Actions remain prohibited until the user separately authorizes them after quota restoration. Do not run workflows, rerun jobs, open PRs or trigger CI as part of this audit.

## 4. Functional inventory — source presence confirmed

The following capabilities are present in the candidate composition and/or dedicated repositories. They are marked **SOURCE PRESENT / NOT YET ACCEPTED END-TO-END**, not “production ready”.

| Domain | Source evidence | Current audit classification |
|---|---|---|
| Employee authentication | `employee-login-runtime.mjs`, credential/session/MFA services, auth HTTP handlers | Implemented source; operational/security acceptance outstanding |
| CRM HTTP/API | `crm-http.mjs`, `first-slice-crm-runtime.mjs`, `server.mjs` | Mounted in current candidate composition; route/permission matrix needs full audit |
| Leads and assignment | lead scope, manual lead, lead details, assignment repositories | Source present; lifecycle and all scope/write paths require acceptance |
| Contacts and tasks | scoped repositories and CRM record query/command adapters | Source present; verify role × resource scope × action |
| Interactions/timeline | timeline repository and interaction APIs | Source present; verify UI/API and access consistency |
| Deals and lifecycle | deal repository, lifecycle repository, migrations 011/026 and later lifecycle evidence | Source present; booking/signature/handoff acceptance required |
| Real-estate catalogue | `real-estate-catalog-repository.mjs`, migration 023 | Source present; catalogue UI/API and inventory invariants require acceptance |
| Buyer matching | `buyer-matching-repository.mjs`, migration 024 | Source present; matching quality and workflow acceptance required |
| Booking/inventory | migration 025 and deal command integration | Source present; transactional concurrency and availability transitions need acceptance |
| Finance | finance read model/repository, migrations 012 and 027–030, UI/API | Source present; accounting invariants and permission matrix need audit |
| KPI/analytics/operations | sales analytics, agent KPI, operations, marketing analytics/spend, widget aggregation | Source present; metric semantics and UI/API consistency need audit |
| Workflow automation | policies, engine, condition, trigger/outbox, version, activation, execution, steps and effects modules; migrations 031–053 | Large source foundation present; do not equate contracts/repositories with fully operational automation |
| Calendar/showings | calendar repositories and migrations 035–036, 054–057 | Source present; route and end-to-end showing/recontact behaviour require acceptance |
| Attachments | attachment repository, S3-compatible storage, scanner, scan recovery, migrations 034/058/059 | Source present; secure production storage, scanning and recovery acceptance outstanding |
| Object metadata / Twenty patterns | field/relation metadata, saved views, record layouts/widgets, global search, capability registry | Source present; object-by-object coverage is uneven and registry metadata is not the same as authorization |
| CFO Cockpit | root `apps/cfo-cockpit`, `src/finance`, root tests | Separate finance dashboard/kernel; reconcile with Event Core finance domain before claiming unified integration |

## 5. Important evidence distinctions

Use these labels throughout the follow-up audit:

- **SOURCE_PRESENT** — implementation file/module exists and is referenced by current composition.
- **CONTRACT_ONLY** — types, pure contracts, design docs or validators exist; operational runtime is not proven.
- **PARTIAL** — a slice is implemented but known dimensions or scenarios are missing.
- **TEST_AUTHORED_NOT_RUN** — test exists, but no current execution evidence.
- **HISTORICAL_TEST_EVIDENCE** — prior output/CI result exists for a different commit or historical source snapshot.
- **CURRENT_TEST_PASS** — exact audited commit has current passing test evidence. Do not use this label without actually running/reading evidence tied to the exact commit.
- **RUNTIME_ACCEPTED** — exact current candidate passed browser + API + PostgreSQL end-to-end acceptance.
- **MISSING** — required capability has no implementation after checking current source and all relevant modules.
- **NOT_REQUIRED** — excluded by approved product boundary.

## 6. Confirmed repository hygiene / documentation risks

1. `docs/architecture/REPOSITORY_STATUS.md` still contains historical claims that CRM routes are not mounted and that the CRM runtime is not composed. The current audited candidate's `server.mjs` visibly composes employee login/MFA and `createFirstSliceCrmRuntime`, then passes `crmRuntime.handleCrmRequest` into the HTTP server. The status document must be reconciled, preserving historical chronology rather than silently rewriting history.
2. Candidate `README.md`, `BRANCH_MANIFEST.json`, old implementation status and root status docs describe different historical snapshots. They must be tagged as historical or updated with a current-ref addendum.
3. The repo has 5 active root workflow definitions plus archived workflows. The workflow count is not permission to run them.
4. Open draft PR stack exists, including PR #151 (workflow execution/effects) and PR #152 (developer handoff). Their source changes must be reconciled with the audited branch and must not be double-counted or cherry-picked blindly.
5. Root CFO Cockpit is separate from Event Core finance. The product architecture should explicitly map shared data contracts and avoid treating the root prototype as the canonical live finance UI.

## 7. High-priority audit queue

No new feature implementation should begin until the following audit slices are completed.

| Priority | Audit slice | Required evidence / output |
|---|---|---|
| P0 | Current-ref / PR / commit topology | Exact graph of branch, PR #151/#152 stack, current main and source lineage; identify which commits are included where |
| P0 | Authentication and trusted HTTP boundary | Login/MFA/session lifecycle, cookies, CSRF/Origin, proxy trust, rate limiting, secrets/config fail-closed behaviour |
| P0 | Authorization matrix | Every route × HTTP method × action permission × role × record scope × field policy; negative tests and resource ownership |
| P0 | PostgreSQL/migrations | Full ordered migration chain, duplicate numeric prefixes, preflight scripts, idempotency, rollback, constraints, grants, transaction semantics |
| P0 | Runtime/deployment topology | Process composition, worker/scheduler, health/shutdown, environment validation, secrets, storage, backup/restore and deployment path |
| P1 | Complete UI → BFF → Event Core route matrix | Static extraction of every app.js/auth-ui.js API call, including dynamic paths, methods, body/query and server match |
| P1 | Agent/manager journeys | Lead intake → assignment → contact → interaction/task → showing → booking → signed contract/handoff → won → finance reporting |
| P1 | Finance correctness | Exact decimal arithmetic, ledger invariants, commission basis/allocation/payout/reconciliation, audit/idempotency and CFO Cockpit boundary |
| P1 | Workflow automation runtime | Trigger producer coverage, outbox, scheduler/worker, retries, lease fencing, action effects, reconciliation, idempotency and dead-letter/recovery |
| P1 | Attachments and privacy | S3 storage, presigned URLs, scanner fail-closed, quarantines, retention, access checks, no duplicate legal document system |
| P2 | Twenty parity | Reconcile implemented features against current donor audit and object-by-object matrix; no duplicate implementation |
| P2 | Topnlab domain parity | Keep evidence-bounded domain concepts; implement only agency-relevant gaps, not wholesale clone |
| P2 | Observability/performance/accessibility | Structured logs, request IDs, metrics, alerting, pagination/indexes, browser/device QA |

## 8. First source-level findings requiring focused review

- `first-slice-crm-runtime.mjs` composes many repositories and wires finance, CRM, catalogue, matching, analytics, workflow and attachment services. This is a real source integration seam and must be treated as such.
- The task repository is composed with a status transition policy callback that currently returns `true`; inspect whether the repository's own immutable transition graph and authorization are sufficient, and whether this callback is intended as a placeholder. Do not call it a vulnerability without tracing its call path.
- Finance repository has explicit manager/action authorization callbacks for allocation, commission basis, expense, movement, payout and reconciliation. Verify all corresponding HTTP routes and read models use these guards.
- Deal lifecycle has a manager-only signed-contract authorization callback. Verify every transition and legacy path, including developer handoff milestones, remains consistent.
- Attachment runtime refuses enabled private storage if no scanner is configured. Verify production storage/scanner configuration, access isolation and failure recovery.
- Workflow source spans many pure contracts, repositories, SQL migrations and worker/scheduler files. Verify what is actually mounted and running; do not infer full automation from module count.
- Catalogue and other object capability declarations are intentionally uneven. Preserve dedicated domain repositories; do not force every entity into generic CRUD or saved views.

## 9. Audit execution protocol

For every feature row, record:
1. Current source paths and symbols.
2. Whether it is imported by the active runtime composition.
3. UI entry points and exact API route/method/body/query.
4. HTTP handler and permission callback.
5. Repository, SQL tables and migration dependencies.
6. Existing tests and their exact commit/evidence date.
7. Known gaps, severity and reproduction/acceptance criterion.
8. Final status label from section 5.

Never infer “missing” from a search result alone. Follow imports, route dispatch, repository calls, SQL and UI usage. Never infer “working” from a file, test name or historical CI badge alone.

## 10. Verification and change restrictions

- This inventory used GitHub tree/file read operations only.
- No tests, builds, PostgreSQL, browser, deployment or Actions workflows were run in this audit step.
- No schema, lockfile, application code, workflow or runtime configuration was changed.
- No PR was opened.
- Continue to honor the user's prohibition on GitHub Actions until separately authorized after January quota restoration.
- Any future code change must cite the relevant row in this register and update its status only with evidence from the exact commit.

## 11. Next action

Continue the P0 audit in this order: (1) commit/PR topology and current-source lineage, (2) auth/session/HTTP boundary, (3) route-by-route authorization/resource-scope matrix, (4) migration and PostgreSQL acceptance chain. Then complete UI route matrix and user journeys. Only after the register shows a confirmed gap should implementation begin.


## 12. P0 audit update — auth composition and branch topology

### 12.1 Current branch and open integration stack

The audited branch tip at inventory time was `8219161b8378e4b84511932254273c9e722af796`. It is not the head of the open PR #151/#152 stack. The open PR chain currently observed from GitHub is:

`feature/key-os-twenty-workspace-foundation` → PR #151 head `a264226d51da2dca69623a38fe184e0d147af0f0` → PR #152 head `3d9f864cac6615f40558bb72307dba025be628ca`.

The audited branch is a separate ref. Do not assume it includes the PR #152 developer handoff commit or every commit in PR #151 without an explicit ancestry/compare check. Reconcile this before producing a definitive release manifest. PR #151 and #152 are draft and stacked; do not merge or cherry-pick either independently.

### 12.2 Authentication/runtime composition — source-level confirmation

The current Event Core `server.mjs` explicitly:
- creates a PostgreSQL pool;
- reads the fail-closed first-slice runtime configuration;
- composes `createEmployeeLoginRuntime`;
- composes `createFirstSliceCrmRuntime` with that auth runtime;
- mounts login, MFA and `crmRuntime.handleCrmRequest` into `createKeyHttpServer`;
- configures attachment storage and refuses enabled private storage without a scanner.

The HTTP server dispatches `/api/crm` requests only when the explicit CRM handler is supplied. Therefore, the older `authz.mjs` module comment saying no CRM route is wired is stale relative to this audited candidate. This is a documentation defect, not proof of a runtime defect.

The auth runtime requires explicit allowed origins, Argon2id parameters, rate-limit policy, session lifetimes, MFA encryption key and TOTP policy. Runtime config rejects malformed origins/keys and does not default these security-sensitive values. The configured trusted client key is derived from the TCP socket peer; forwarding headers are not trusted by this resolver.

### 12.3 Authorization review — preliminary, not complete

- `createPrincipalResolver` resolves a server-side session and reloads the active user from `key_users`; dependency failures map to 503 and invalid/inactive principals fail closed.
- `createFirstSliceActionAuthorizer` is a role/action capability check only. The source explicitly delegates record ownership, field policy and transactional invariants to repositories.
- The named action policy currently defines 26 action keys, mainly for `agent` and `manager`. `admin` and `operations` are accepted role identifiers by principal validation but are not generally granted these first-slice actions. This appears fail-closed; whether those roles are intentionally dormant or require an owner-approved capability matrix remains to be confirmed.
- Static extraction found 17 literal `authorizeAction` call sites in `crm-http.mjs` and no literal call-site action missing from the current policy map. Ten policy keys do not appear as literal calls in that file; some may be used through computed action names or other modules. This is a review index, not proof that every route is authorized.
- `requireResourceAccess` is a fail-closed helper, but the complete route-by-route use of repository scopes must still be traced.
- Task status mutation is configured with `statusMutationPolicy: 'task_assignee'` and an additional callback that returns `true`. The repository itself applies the hard-coded `open → completed/cancelled` transition graph, assignee SQL predicate under row lock, optimistic assignment version, and audit transaction. The unconditional callback therefore does not bypass those checks in the inspected implementation, but it is redundant and should be reviewed for clarity rather than treated as an established vulnerability.
- Finance repositories receive explicit manager/action callbacks for commission basis, allocations, expense, movements, payouts and reconciliation. The complete route-to-callback mapping remains outstanding.
- Deal lifecycle receives a manager-only `deal.contract.confirm_signed` callback. The full lifecycle transition and handoff policy still requires a route/repository audit.

### 12.4 Confirmed stale documentation to reconcile

The current `authz.mjs` module header says CRM HTTP routes are not wired. The audited `server.mjs` contradicts that statement. Update the comment and the historical repository status only with a dated addendum that preserves the earlier chronology. Do not rewrite historical audit conclusions as if they were wrong at the time they were written.

### 12.5 Updated P0 status

| Slice | Status | Next evidence |
|---|---|---|
| Source tree inventory | BASELINE_COMPLETE | Re-run inventory only when audited ref changes |
| Current branch vs PR ancestry | PARTIAL | Exact ancestry/compare of audited branch, main and PR #151/#152 |
| Runtime auth composition | SOURCE_PRESENT | Runtime startup and login/MFA acceptance on exact candidate |
| Trusted HTTP/CSRF boundary | PARTIAL_REVIEW | Full cookie attributes, Origin/CSRF checks, proxy and Local Admin forwarding trace |
| Named action map | PARTIAL_REVIEW | All 26 keys mapped to route/repository; explicit admin/operations decision |
| Resource scope and field policy | NOT_YET_AUDITED | Every read/write route and repository predicate, positive/negative scope tests |
| Migration chain | NOT_YET_AUDITED | Runner ordering, preflight exclusion, duplicate numeric prefixes, all migrations on disposable PostgreSQL |
| Worker/scheduler | SOURCE_PRESENT | Runtime orchestration, handler registry coverage, process supervision and recovery acceptance |



## 13. P0 audit update — migration/deployment boundary

### 13.1 Event Core schema assets

The current Event Core candidate contains SQL schema assets `001_init.sql` through `061_deal_developer_document_handoff.sql`, with several separate preflight SQL files. Numeric prefixes are not a safe basis for a naive lexicographic migration runner: some prefixes have both schema and preflight files, and some feature migrations depend on specific prior schema slices.

The Event Core server startup file does not apply migrations. The Event Core package exposes PostgreSQL acceptance commands, but no general-purpose production migration command was found in the inspected server package scripts or its listed server scripts. The PostgreSQL acceptance harness creates isolated schemas and applies selected SQL files explicitly for each assertion group; this is valuable test evidence but is not a production migration orchestration strategy.

### 13.2 Do not confuse Local Admin migration code with Event Core

Local Admin has a separate `scripts/migrate-postgres.mjs` that reads `apps/local-admin/docs/db/migrations`, requires `KEY_ALLOW_INTERNAL_MIGRATIONS=1`, checks checksums and uses an advisory lock. Those are Local Admin internal draft migrations, not the Event Core canonical schema chain. The Local Admin package and README describe a local/JSON-oriented sandbox. It must not be used to apply Event Core SQL or treated as the canonical production migrator.

### 13.3 P0 deployment implication

Before any deployment, KEY OS needs an owner-approved Event Core schema release process that:
- defines the authoritative ordered migration manifest and distinguishes preflight/manual reconciliation scripts from migrations;
- validates checksums and previously applied history;
- executes each migration transactionally where supported, with explicit handling for non-transactional operations;
- takes/validates backup and rollback or forward-recovery strategy;
- checks the target database identity and version and refuses unknown/production targets by default;
- supports dry-run/plan output and records migration result/version;
- is tested from empty database and from the actual previous schema version against disposable PostgreSQL;
- is part of the release artifact, not a second schema owner in Local Admin.

This is a **confirmed missing operational capability in the inspected Event Core server package**, not a claim that schema SQL is missing. Do not write a migration runner until the current PR stack and all migration assets are reconciled and the owner-approved release approach is recorded.

### 13.4 Deployment/runtime topology

The Event Core package has separate `start`, `start:worker` and `start:scheduler` scripts. The API server composes login/MFA and CRM; worker and scheduler are separate Node processes. The inspected worker has only `system.noop.v1` and `calendar.meeting_reminder.v1` registered in its handler map, plus attachment scan recovery. This is a material distinction from the large workflow engine source surface: the worker source does not currently register a generic CRM workflow execution handler. Workflow contracts/repositories and migrations therefore must not be described as a fully active general workflow runtime.

The worker and scheduler have bounded polling/lease/concurrency settings and graceful signal handling in source. Production supervision, deployment manifests, liveness/readiness semantics, alerting and recovery runbooks were not established by this static review.

### 13.5 Updated P0 status

| Slice | Status | Next evidence |
|---|---|---|
| Event Core SQL schema assets | SOURCE_PRESENT | Complete dependency graph and authoritative migration manifest |
| Event Core migration orchestration | MISSING_IN_INSPECTED_SERVER_PACKAGE | Owner-approved release process, then safe implementation and disposable PostgreSQL acceptance |
| Local Admin draft migration tool | SOURCE_PRESENT / NOT_CANONICAL | Keep separate; do not use for Event Core |
| PostgreSQL acceptance harness | SOURCE_PRESENT | Verify exact audited commit after Actions quota restored / authorized local run |
| Workflow worker handler coverage | PARTIAL | Compare workflow execution job types with actual worker registry and producers |
| API/worker/scheduler deployment | PARTIAL | Add approved deployment topology, process supervision, monitoring and restore drill |


## 14. P1 audit update — authenticated UI route and finance exposure

- Static inspection of current `apps/local-admin/public/app.js` found 111 `crmRequest(...)` call sites and 62 distinct literal route expressions, plus dynamic resource paths.
- The authenticated request wrapper uses same-origin credentials and requires a CSRF token for non-GET calls.
- The BFF `CRM_ROUTES` allowlist explicitly covers the reviewed route families, including finance. Finance is not a missing BFF subsystem on this ref: overview, deals, unreconciled movements, expenses, expense payments, compensation, allocations, payouts, commission bases, movements and reconciliation have explicit method/query rules.
- `event-core-auth-proxy.test.mjs` contains 16 test cases, including a dedicated finance test covering allowed GET/POST routes, method/query restrictions, CSRF rejection and unknown finance path rejection. All remain **authored, not run**.
- Event Core finance HTTP branches inspected enforce manager role and named action permissions on mutations; finance read model uses `finance.read`. This is source-level authorization evidence, not proof of correct financial accounting or runtime behavior.
- The prior statement in this register that finance routes remain unexposed is superseded for the audited ref. Finance business logic/accounting correctness remains an open P1 audit.
- Open role design question: the UI supports only `agent` and `manager`, while auth principal validation recognizes additional roles such as `admin` and `operations`; first-slice action grants currently focus on agent/manager. Owner decision required before exposing more roles.
- The exhaustive generated UI path + method + query-key comparison against BFF and Event Core remains incomplete. No tests or browser/runtime were run.



## 15. P0 audit update — exact SQL migration inventory

The Event Core `server/sql/` directory contains 69 SQL files. Numeric prefixes extend through 061, but four actual migration prefix collisions exist:
- 020: background job queue / object field metadata;
- 021: custom field values / job scheduler;
- 022: CRM saved views / object relation metadata;
- 023: real-estate catalogue / record relations.

There are also preflight companions for prefixes 004, 007 and 009, plus a lifecycle inventory preflight. A numeric prefix is therefore not a unique migration ID, and simple filename sorting is unsafe.

The current Event Core package exposes PostgreSQL acceptance scripts but no production migration command. The acceptance harness applies selected SQL files explicitly across isolated schema scenarios and targeted assertions; it is not one canonical all-migrations manifest. `postgres-test-safety.mjs` protects destructive acceptance with explicit acknowledgement and a dedicated test DB URL.

**Confirmed P0 gap refined:** before designing a migration runner, build a read-only dependency map for every SQL file (objects changed, dependencies, data preconditions, transactional/destructive/re-runnable properties, and preflight/manual classification). Do not rename/resequence migrations until history and external references are understood. No PostgreSQL test or migration was run.



## 16. P0 audit update — authentication/session/mutation boundary

Source inspection confirms opaque 32-byte random session tokens, SHA-256 token and CSRF hashes stored in PostgreSQL, strict `__Host-key_os_session` cookie parsing, active-user/revocation/idle-expiry/absolute-expiry checks, capped idle extension, transactional session rotation and audit events. Principal resolution reloads the active user and does not trust a client-supplied role.

The Event Core mutation verifier requires a configured exact HTTPS Origin allowlist, JSON content type, session-bound CSRF token hash and constant-time comparison. The BFF's shape check is only an early filter; Event Core is authoritative. Auth runtime fails closed if Argon2 parameters, rate-limit policy, session lifetimes, HTTPS origins, MFA encryption key or trusted-client resolver are missing. Trusted client address is taken from the TCP socket peer; forwarding headers are ignored.

**Open deployment dependency:** reverse proxy/network must preserve the socket-peer trust assumption or use a separately reviewed trusted-proxy resolver. Production TLS/cookie flags, secret rotation, rate-limit concurrency, MFA/session browser acceptance and all negative resource-scope tests remain unverified.

Role note refined: session store recognizes agent/manager/admin/operations; manager MFA self-management policy includes manager/admin, but the CRM workspace itself supports only agent/manager and the first-slice action policy currently grants actions only to agent/manager. This is an explicit product-role decision, not a reason to grant broader permissions automatically.

No tests, browser, runtime or PostgreSQL were run.



## 17. P0 migration dependency audit — first full static map

Created `docs/architecture/KEY_OS_POSTGRESQL_MIGRATION_DEPENDENCY_MAP_2026-12-11.md` with a per-file dependency proposal for all 65 numbered schema/change scripts and separate treatment of the four preflight/inventory assets.

Newly recorded:
- 69 SQL assets total; 65 numbered scripts + four preflight/inventory scripts.
- Duplicate numeric prefixes 020, 021, 022, 023 make filename sorting unsafe.
- Dependency clusters now mapped: bootstrap/CRM, audit, phone normalization, finance/deals, metadata, queue/scheduler, catalogue/booking/matching, calendar/showings, workflow execution/effects, attachment scanning/review and contract handoff.
- 004, 007 and 009 are data-dependent and require human-reviewed preflights.
- 002/007 rebuild phone_key; 039 performs a widget instance ID backfill; 056 is deliberately superseded in policy by 060; 061 extends lifecycle status constraints.
- 058 and 059 have no explicit transaction boundaries while dropping/replacing constraints. A runner must wrap them atomically or a separately reviewed migration correction is required.
- Idempotency is mixed; a subset of migrations are one-time and unguarded. Use unique migration IDs/checksums; never blind-rerun.
- The map is a source-derived partial order, not a verified production sequence. Current DB migration history remains unknown.

Next P0: validate inferred dependency edges against full SQL bodies, migration references in code/docs and actual environment history (when access is available); then produce a canonical unique-ID manifest proposal. Do not implement or execute a runner yet. No tests/PostgreSQL/Actions were run.



## 18. PostgreSQL acceptance coverage cross-check

Inspected `postgres-acceptance.mjs` plus its imported PostgreSQL assertion modules. Together they explicitly reference 47 of 65 numbered SQL scripts. The harness creates separate isolated schemas for fresh CRM, legacy migrations, queue, outbox, workflow version/activation/execution, scheduler and attachment scan. It does not apply every migration in one canonical sequence.

18 numbered files are not explicitly referenced by this harness: 022 saved views, 023 real-estate catalogue, 024 buyer matching, 025 canonical booking inventory, 026 deal lifecycle, 027 marketing spend, 028 commission allocations, 029 KPI plans, 030 notification receipts, 031 workflow policies, 033 workflow conditions, 044 saved-view defaults, 052 workflow wake receipts, 053 step claim fencing, 054 showing integrity, 055 showing recontact tasks, 057 calendar event properties and 061 developer document handoff. This does not rule out unit/static tests elsewhere; it only records absence from this PostgreSQL harness's SQL application path.

The main fresh-schema path deliberately applies 010 and 011–019 twice. Dedicated PostgreSQL paths cover 002/007 rollback and phone normalization, 004 responsible-user mapping, 009 relational mismatch preflight, 040/041/042/043/045–051 workflow persistence and effects, 056/060 contract evidence, 058/059 attachment scanning/review, 035/036 calendar reminders, 037–039 record-page configuration.

**Audit conclusion:** PostgreSQL coverage is meaningful and broad, not absent; remaining weakness is lack of a single complete migration-chain acceptance scenario and explicit SQL application coverage for 18 numbered migrations. Static source only; tests not run.



## 19. Cross-layer test coverage for the 18 migrations outside PostgreSQL acceptance

A second static pass checked relevant unit, repository-contract, HTTP and schema tests. The earlier count of 18 means "not explicitly applied in the PostgreSQL acceptance harness", not "untested application feature".

Confirmed partial application-level coverage:
- Saved-view record workspace filtering/related columns: `crm-http.test.mjs`.
- Catalogue navigation: `crm-catalog-navigation.test.mjs` (browser navigation only, not catalogue repository persistence).
- Deal booking input: `deal-repository.test.mjs`; lifecycle transitions: `deal-lifecycle-repository.test.mjs` and `crm-http.test.mjs`.
- Workflow condition-node graph structure: `crm-workflow-graph-validator.test.mjs`; workflow engine persistence contract: `crm-workflow-engine-repository.test.mjs`.
- Calendar multi-property junction contract: `crm-calendar-event-properties.test.mjs`.
- Workflow step fencing at contract level: `crm-workflow-execution-repository-contract.test.mjs`.
- Developer handoff: `deal-lifecycle-repository.test.mjs` plus static SQL assertion in `schema.test.mjs`.
- Finance repository tests cover commission basis, expenses, movements and reconciliation, but not the separate commission allocation migration.

No focused tests were found in the inspected server test inventory for buyer matching (024), marketing spend ledger persistence (027), agent commission allocations (028), KPI plan/target persistence (029), notification receipt persistence (030), workflow policy table (031), saved-view default precedence (044), wake receipt persistence (052), showing recontact task uniqueness (055). Catalogue repository persistence (023), booking FK/concurrency constraints (025), migration 054 DB-level showing constraints and DB application of 057 also lack focused PostgreSQL acceptance in the inspected harness.

The detailed 18-row coverage matrix and proposed missing tests are in migration map section 9. These are source inventory findings, not test execution results.



## 20. P0 Workflow runtime integration audit

Created `docs/architecture/KEY_OS_WORKFLOW_RUNTIME_END_TO_END_AUDIT_2026-12-11.md`.

Critical finding: the Workflow feature is not an end-to-end operational runtime yet. Definition/graph/version/activation, selective transactional outbox producers, outbox repository, queue repository, execution repository, effect repository and provider/reconciliation contracts exist. The runtime wiring is incomplete:
- Outbox producer call sites confirmed in `crm-repository.mjs` and `lead-assignment-repository.mjs`, but only a subset of domain events.
- `enqueuePending` exists, but no dispatcher loop/caller was found in inspected runtime entry points.
- `first-slice-crm-runtime.mjs` composes only workflow automation/definition repositories, not execution/effect/provider runtime.
- `background-worker.mjs` has handlers only for `system.noop.v1` and `calendar.meeting_reminder.v1`; no `crm.workflow.execute.v1` handler. Unknown job types are permanent failures.
- Executor contract is deliberately pure/no-I/O and expects a separately deployed adapter.
- Scheduler materializes recurring schedules but is not the outbox dispatcher or workflow step executor.

The component-level PostgreSQL assertion source is substantial and directly constructs repositories, but does not prove a supervised production chain from domain event through provider outcome. Full Workflow runtime status set to NOT_OPERATIONAL_AS_A_GENERAL_RUNTIME / NOT_ACCEPTED. Next implementation order is in the architecture audit document; do not expand action catalogue before completing the chain.

No tests or runtime services were run.



## 21. Workflow producer coverage correction and two-stage queue flow

Follow-up source trace found a missed producer: `manual-lead-repository.mjs` also writes the audit event and appends the outbox row in the same transaction. The current five enabled trigger types are all covered by explicit producer call sites:
- manual lead creation;
- lead assignment/reassignment;
- interaction recorded;
- task created (including buyer-no-show recontact).

This does not make all domain audit events triggers; booking, deal lifecycle, catalogue, buyer matching, marketing spend, KPI and generic task status remain outside the enabled registry.

**Important job-type correction:** outbox dispatch enqueues `crm.workflow.trigger.dispatch.v1`; execution repository later enqueues `crm.workflow.execute.v1`. The worker registers neither. The runtime gap is therefore two missing worker stages, in addition to the missing outbox dispatcher loop. The dedicated workflow runtime audit has been corrected accordingly.


## 22. Finance HTTP integration audit — current route status and missing acceptance layer

Created `docs/architecture/KEY_OS_FINANCE_UI_BFF_EVENT_CORE_CONTRACT_AUDIT_2026-12-11.md`.

Correction: Finance routes are **already present** in the current BFF allowlist (overview, deals, unreconciled movements, expenses/payments, agent compensation/summary, allocations/payouts, commission bases, movements/reconciliation). The authenticated Local Admin Finance UI paths match these explicit routes. BFF tests exercise six reads and seven mutations, including method/query/CSRF rejection. Do not re-add or broaden this allowlist.

Event Core route handlers include manager checks, strict query/body validation, CSRF/Origin verification and named action checks on every Finance mutation. `authz.mjs` contains manager-only Finance action keys. Runtime composition injects `finance.read` policies into the read model and named write policies into the Finance repository; both recheck the active DB actor and fail closed. Finance repository/read-model unit tests and PostgreSQL assertion source exist.

**New P1 test gap:** no Finance-specific route test was found in `crm-http.test.mjs`, and `first-slice-crm-runtime.test.mjs` has no composed Finance route or actual Node HTTP scenario. Proxy tests use a mocked upstream; Finance unit/PG tests bypass HTTP. Add manager/agent read denial, CSRF/action denial before writes, composed runtime policy wiring and actual HTTP boundary acceptance. This is not a discovered authorization bypass; runtime acceptance remains unverified.


## 23. Catalogue and buyer-matching domain audit

Created `docs/architecture/KEY_OS_CATALOGUE_AND_BUYER_MATCHING_CONTRACT_AUDIT_2026-12-11.md`.

Confirmed source controls:
- Catalogue list permits active agent/manager; create/update are manager-only at HTTP and repository layers, with CSRF and strict field validation. Parent developer/project state is checked before linking. Property history and audit writes share the transaction.
- Buyer matching repository enforces active agent/manager and assigned-lead scope for agents under row lock. Suggestions filter available properties, active/completed projects and active developers. Shortlist add locks lead/requirement, requires active requirement, checks current property status `available` under `FOR SHARE`, and uses unique requirement/property identity for duplicate semantics.
- These catalogue and buyer-matching routes are explicitly present in the BFF allowlist.

Material evidence gap:
- No focused catalogue or buyer-matching repository test files found.
- No catalogue or buyer-matching route-specific tests in `crm-http.test.mjs`.
- No migration 024 PostgreSQL acceptance in the inspected harness.
- The similarly named catalogue navigation test is UI navigation only.
- The full end-to-end real-estate path through suggestions, shortlist and booking is not accepted.

Catalogue and buyer matching currently rely on manager-only role checks (catalogue mutations) and active agent/manager + record scope (buyer matching), not separate named action keys. This should remain an explicit policy decision; do not add new permissions speculatively.


## 24. Booking and deal lifecycle acceptance audit

Created `docs/architecture/KEY_OS_BOOKING_AND_DEAL_LIFECYCLE_ACCEPTANCE_AUDIT_2026-12-11.md`.

Confirmed source controls: manager-only booking on behalf of assigned lead agent; trusted actor and lead-derived contact; active user validation; locked property/project availability; atomic deal insert + property reservation + history + audit; idempotency lock/replay; append-only lifecycle; record scope; signed-contract manager/action gate; optional clean evidence; completion/cancellation inventory status updates.

**P1 acceptance defect:** PostgreSQL acceptance harness calls `assertCanonicalDealEntity` but skips migrations 025 (canonical inventory columns/FKs/audit trigger), 026 (lifecycle table, seed and append-only guards), and 061 (developer handoff status constraints). The fixture then attempts `documents_preparation → contract_preparation`, which the current state graph rejects because document request/receipt and developer handoff are required. The fixture cannot currently validate the intended lifecycle against the fresh schema/machine. Static finding only; no PostgreSQL execution.

Required order: add migrations to the isolated harness; update fixture to follow the current graph; add booking same-property concurrency and rollback tests; add actual Event Core HTTP route tests. Do not weaken the production state graph. No source code/tests were modified or run.


## 25. Calendar, showings and reminder audit

Created `docs/architecture/KEY_OS_CALENDAR_SHOWINGS_AND_REMINDERS_ACCEPTANCE_AUDIT_2026-12-11.md`.

Source controls confirmed: canonical event aggregate, lead-derived contact, transactional event/attendee/property/audit/job creation and update, responsible-agent enforcement, optimistic version, showing freeze and terminal rules, attendance outcome and manager correction guard, attendee-only response, no-show follow-up task with event lock and one-active-task index, version-fenced/deduplicated reminder worker.

**P1 acceptance defect:** `assertMeetingReminderEngine` applies only 020/035/036, then calls the current event repository. Repository INSERT requires 054 columns; every create/update response reads the 057 property junction; 057 depends on `key_properties` from 023. The fresh schema does not apply 023/054/057. Migration 055 is absent for recontact-task constraints. Calendar reminder PG acceptance is invalid as currently wired.

Coverage correction: `crm-calendar-event-properties.test.mjs` is static regex/source inspection, not a transactional repository or HTTP test. `timeline-calendar-event-projection.test.mjs` is also static. No focused showing attendance/response/recontact repository or Event Core HTTP test found. No tests or SQL were run.


## 26. Post-show follow-up and lead progression audit

Created `docs/architecture/KEY_OS_POST_SHOW_FOLLOWUP_AND_LEAD_PROGRESS_CONTRACT_AUDIT_2026-12-11.md`.

Confirmed safeguards:
- Held showing interaction + next task is transactional, lead/event scope is rechecked under lock, only the responsible active agent may record a showing-linked interaction, and audit/outbox writes are in the same transaction. Repository tests cover replay, payload conflict, audit integrity and rollback; HTTP tests cover CSRF/action and trusted identity.
- Buyer no-show creates an event-linked recontact task only after completed no-show and elapsed showing window; responsible active agent is revalidated; event advisory lock and migration-055 uniqueness prevent duplicate non-cancelled tasks. No interaction is fabricated.

New functional gaps:
- **P1 — lead status progression missing on active surface:** manual creation accepts an initial status, but lead details command does not mutate status; no lead status transition route or UI request was found in the inspected active handler/workspace. Define a dedicated state machine/command before treating lead lifecycle as complete.
- **P2 — no-show follow-up completion is split:** generic interaction command only links to a `held` showing. A later call after `buyer_no_show` can be logged as a lead interaction without the showing link, and the original recontact task is completed separately. There is no atomic interaction-to-recontact-task completion/next-task command. This is a traceability gap, not evidence of duplicate writes.
- No focused no-show repository/HTTP tests or composed no-show → actual call → task completion acceptance scenario were found. The calendar PG helper defect from section 25 remains open.

No tests, PostgreSQL, browser or GitHub Actions were run. No production code, SQL, migrations or test files were changed.


## 27. Lead lifecycle command contract draft

Created `docs/architecture/KEY_OS_LEAD_LIFECYCLE_COMMAND_CONTRACT_2026-12-11.md`.
- Dedicated `POST /api/crm/leads/:leadId/status-transitions` proposed; do not overload lead details PATCH or task status route.
- Existing status enum is `new`, `in_progress`, `qualified`, `closed`; `qualification_status` remains separate.
- Contract proposes assignment-version concurrency, actor-scoped idempotency, row-level assignment scope, manager reopen with reason, structured closure reason, immutable audit + same-transaction workflow outbox.
- Transition graph/meanings are marked draft and require explicit owner policy approval before implementation. Need verify every lead writer increments the shared version before relying on `assignment_version`.
- No production code/SQL/tests changed. No tests, PG or Actions run.


## 28. Lead version schema mismatch — confirmed source-level blocker

- Active `lead-details-command-repository.mjs` and `lead-assignment-repository.mjs` read/increment `key_leads.assignment_version`.
- Assignment runtime is composed in `first-slice-crm-runtime.mjs` and passed to the CRM HTTP handler.
- Canonical Event Core migration chain does not add `key_leads.assignment_version`; migration 010 adds the task version only.
- Only located lead-version DDL is isolated `spikes/lead-assignment/sql/001_lead_assignment.sql`, explicitly non-production and outside the canonical source archive; it includes additional assignment history/command tables.
- This is a confirmed source/schema contract mismatch and a likely SQL runtime failure on a DB built strictly from canonical migrations. Actual DB state is unverified.
- **Do not implement Lead Lifecycle yet.** First reconcile the assignment spike schema into reviewed canonical migration(s), preserve data, and repair PostgreSQL acceptance. Then use the single lead version consistently across details, assignment and status transitions.
- No migrations/tests/Actions were run or changed.


## 29. Lead Assignment canonical source/schema reconciliation

- Assignment repository is already in canonical Event Core source and composed in `first-slice-crm-runtime.mjs`; it is not exposed through a dedicated HTTP assignment route.
- Canonical SQL through 061 lacks lead `assignment_version` and assignment history/idempotency tables required by the active repository. Migration 010 supplies only task version. Isolated spike DDL is explicitly non-production.
- Lead details writer also reads/increments the absent canonical lead version. Inbound/manual writers insert; details/assignment are the only active application lead updates found in bounded search; interaction/follow-up and deal commands lock/read.
- Runtime injects active-agent-only task recipient callback. Issue #48 includes an owner-decision comment accepting Option A, but issue body/state and later comments retain a decision-record conflict. Do not equate current code behavior with clean gate closure.
- Preserve `responsible_id` under open Issue #45; D-03/D-04/D-05, Issue #47, preview-field approval, idempotency retention and Issue #34 gates remain.
- Reconciliation report: `docs/architecture/KEY_OS_LEAD_ASSIGNMENT_CANONICAL_SCHEMA_RECONCILIATION_2026-12-11.md`.
- No schema migration, tests, PostgreSQL, Actions or PR performed.


## 30. Correction — migration 017 already supplies canonical Lead Assignment schema

The prior Sections 28–29 incorrectly claimed canonical migration DDL was absent. The canonical Event Core file `sql/017_lead_assignment.sql` adds `key_leads.assignment_version`, creates `key_lead_assignments`, `key_task_assignments`, `key_lead_assignment_commands`, and installs append-only/receipt triggers. PostgreSQL acceptance applies it twice and invokes `assertLeadAssignmentAtomicity()`.

Do not create a duplicate migration. The existing shared version is suitable for Lead Lifecycle after product transition semantics are approved. Remaining gaps: policy decision reconciliation (Issue #48), assignment HTTP route/BFF/UI, security/release gates, receipt retention and review of task-history task↔lead referential integrity. The README migration list is stale and should be refreshed separately. Detailed corrected review: `KEY_OS_LEAD_ASSIGNMENT_MIGRATION_017_REVIEW_2026-12-11.md`. Acceptance remains unexecuted.


## 25. Buyer matching explainability deep audit — 2026-12-11

Detailed findings and implementation order: [KEY_OS_BUYER_MATCHING_EXPLAINABILITY_DEEP_AUDIT_2026-12-11.md](../architecture/KEY_OS_BUYER_MATCHING_EXPLAINABILITY_DEEP_AUDIT_2026-12-11.md).

New source-level findings:
- P1: SQL candidate LIMIT is applied before the final JS ranking, while coveragePercent participates only in the latter; candidate truncation can therefore disagree with final ranking.
- P1: property_type/payment_methods/mortgage_preferred/desired_move_in are accepted and persisted but are not searchable; a profile containing only these fields produces no suggestions. property_type defaults to apartment and can be presented as an unsupported criterion without an explicit buyer choice.
- P1/P2: district matching is substring matching against free-text address, not structured geography.
- P1: score must be shown with coverage and match/mismatch/unknown/unsupported counts.
- P2: requirement audit projection removes notes, so note edits are not represented in before/after state.
- P2: shortlist status allowlist exists, but transition graph and state revalidation during updates are not confirmed.

Preserve current repository-level agent lead scope, manager scope, active principal checks, available-inventory filters, row locks, transactional audit and unique shortlist identity.

Acceptance remains NOT_VERIFIED: no focused buyer-matching repository tests, buyer-matching Event Core route tests or migration 024 PostgreSQL acceptance were found in the inspected inventory. Full catalogue → requirements → suggestions → shortlist → booking browser journey remains NOT_ACCEPTED. No tests, database, browser, server or Actions were run.


## 26. Buyer Matching v2 design recorded — 2026-12-11

Design contract: `docs/architecture/KEY_OS_BUYER_MATCHING_V2_CONTRACT_2026-12-11.md`.

Evidence reconciliation: explainability v1 evaluator/UI and pure evaluator unit tests are already source-present/authored as recorded in `KEY_OS_BUYER_MATCHING_EXPLAINABILITY_CONTRACT_2026-12-11.md`. These tests have not been executed. Do not duplicate v1.

V2 is a proposed additive contract only. It defines explicit-vs-default requirement semantics, required/preferred/informational criteria, candidate dispositions, separate preference score/coverage/data confidence, deterministic ranking before SQL limit, honest geography evidence, backward-compatible response evolution and shortlist transition review.

Implementation not started. Product decisions are explicitly listed in the contract. Acceptance gaps remain focused repository/HTTP tests, migration 024 PostgreSQL coverage and end-to-end buyer → shortlist → booking acceptance. Runtime remains unverified.


## 27. Buyer Matching v2 — partial source implementation

Implementation checkpoint and limitations are recorded in [Buyer Matching v2 Contract](../architecture/KEY_OS_BUYER_MATCHING_V2_CONTRACT_2026-12-11.md).

Source changes:
- Pure evaluator module and dedicated evaluator tests authored.
- Migration 062 adds explicit property-type intent and JSONB criterion importance; legacy rows remain non-explicit.
- Repository integrates v2 result envelope and canonical comparator; SQL pre-LIMIT truncation removed.
- Local Admin exposes required/preferred controls, explicit type confirmation and v2 evidence/disposition UI.
- District text is treated as an unverified hint, never a confirmed district match.

Not accepted: candidate ranking currently requires an unbounded inventory read/sort in memory; no database-equivalent ordering/index strategy yet. Migration 062 not applied or included in PostgreSQL harness. Tests authored but not run. No runtime, HTTP, browser or Actions acceptance. Do not mark ready for production.

### 27.1 Migration test harness update

The buyer matching migration assertion is now wired into the Event Core PostgreSQL acceptance harness through a dedicated schema. It remains NOT_RUN. The earlier note that it was not wired is superseded; it is now wired but not executed.

### 27.2 Database-side ranking source update

The previous unbounded in-memory inventory ranking has been replaced in source by PostgreSQL criteria aggregation, canonical ORDER BY and LIMIT. The JS evaluator is retained for detailed explanations on the returned page. The JS comparator required-pass precedence was corrected to match SQL. Migration 062 now constrains criterion importance values.

This closes the source-level scalability design gap, but NOT acceptance: evaluator/SQL parity tests and PostgreSQL harness remain NOT_RUN; no EXPLAIN/ANALYZE, index review under realistic volume, HTTP or browser acceptance has been performed.

### 27.3 SQL/JS parity source guard

The evaluator test suite now covers city normalization edge cases, mixed required mismatch/unknown, unsupported required criteria, inclusive range boundaries and coverage. A new static SQL parity guard checks that the SQL comparator dimensions are ordered consistently with the JS comparator and that LIMIT follows ORDER BY. This is source-level protection only; PostgreSQL execution and actual SQL-vs-JS fixture parity remain NOT_RUN.

### 27.4 Real repository SQL ordering fixture

The repository now preserves SQL order after LIMIT; JavaScript only enriches returned candidates with evaluator explanations. PostgreSQL acceptance setup seeds four catalog properties across Voronezh and Lipetsk projects, invokes the real repository suggestion method, and asserts canonical result order, dispositions and scores. Wired in the isolated buyer-matching schema, NOT_RUN. No runtime acceptance is claimed.

### 27.5 Complete metric parity and query-plan risk

PostgreSQL acceptance fixture now compares production JS evaluator output against the real repository SQL response across the full ranking metric projection, not only order/disposition/score. The fixture and static metric-coverage guard are wired but NOT_RUN. Query plan remains an open risk: available inventory candidates are evaluated and globally sorted before LIMIT; current indexes have not been validated against representative-volume EXPLAIN/ANALYZE. No new indexes were added without measured evidence.


The parity fixture now covers both a simple city/budget profile and a mixed profile with city, budget and unsupported payment methods all required, including mismatch-plus-unsupported and needs-review outcomes. Both profiles compare the complete metric projection. NOT_RUN.


### 27.6 Parity-test validity correction and SQL edge cases

Audit correction: the previous fixture compared JS evaluator output with itself, not SQL metrics. This invalidated the earlier claim of SQL/JS parity verification. Corrected implementation returns a distinct SQL-derived metric projection and compares it against JS in the PostgreSQL fixture. Added NULL-currency and whitespace-only-city guards/fixture. Source coverage now exists; runtime remains NOT_RUN.


Additional edge correction: whitespace-only city is excluded from searchable criteria before SQL candidate scanning, matching evaluator behavior. Regression coverage added; NOT_RUN.

## 27.7 Buyer Matching shortlist PATCH revalidation — 2026-12-11

**Finding:** `updateItem` previously updated a shortlist row after locking the lead and shortlist item, without locking/rechecking the buyer requirement or canonical inventory state. This allowed `presented` / `interested` updates after a requirement was paused/closed or the property/project/developer became ineligible.

**Source fix:** requirement-first lock order; target states `presented` and `interested` now require an active requirement and an eligible canonical property/project/developer. Inventory rows are share-locked until transaction completion.

**Coverage authored:** PostgreSQL repository fixture for valid presentation, paused requirement rejection and reserved property rejection; static source guard. **NOT_RUN**. No PostgreSQL/runtime/HTTP acceptance claim.

**Residual product decision:** the allowlisted statuses still have no enforced transition graph. The proposed transition matrix and whether presentation must create an interaction record require explicit owner approval. Do not silently invent or claim the graph.

## 27.8 Buyer journey showing evidence and feedback enforcement — 2026-12-11

**Finding:** shortlist status `presented` was an unqualified manual dropdown update; calendar showing attendance and property associations existed separately. The interaction command accepted a linked calendar event after checking only lead/contact identity and actor role, relying on UI gating for completed/held/responsible-agent constraints.

**Fixes:** `buyer-matching-repository.mjs` now requires a same-lead, same-property completed showing with `attendance_result='held'` before `presented`; current availability is not required for this historical state. `crm-repository.mjs` now enforces showing purpose, completed/held state, ended time window and responsible-agent identity before recording linked feedback. Local Admin explains the presentation evidence requirement.

**Coverage authored:** CRM repository unit cases for accepted held showing and rejected meeting/scheduled/no-show/wrong-agent events; Buyer Matching static source guard. **NOT_RUN**. Positive PG integration fixture for calendar + shortlist remains outstanding.

**Residual:** showing event properties are not constrained to existing shortlist entries; one feedback outcome applies to an entire event, so per-property reactions are not represented; `interested` remains manually settable and the full transition graph is not implemented. These require explicit product decisions.

## 27.9 Per-property showing feedback — confirmed data-model gap

**Source evidence:**
- `key_calendar_event_properties` (migration 057) supports multiple canonical properties on one showing event.
- Local Admin currently renders one feedback form per event and submits one reaction plus one notes field.
- `crm-http.mjs` validates one event-level reaction from the existing vocabulary.
- `crm-repository.mjs` stores one event-linked interaction and one next task.
- Migration 054's `key_interactions_one_event_reaction_uq` enforces at most one linked interaction per event.

**Finding:** per-property buyer reactions cannot be represented by the current event-level interaction. Relaxing the unique index or copying one global reaction to every property would corrupt the domain model.

**Target:** add a dedicated per-event/per-property feedback child record constrained to the exact `key_calendar_event_properties` pair, using existing reaction vocabulary, responsible-agent identity, per-property notes, idempotency and explicit audited correction semantics. Keep the existing event-level interaction/task as the lead-level summary/follow-up. Render one independent reaction control per property. Do not automatically mutate shortlist status until the transition graph is approved.

**Boundary:** showing properties need not already be in the shortlist; current event-property linkage is the evidence of what was shown. Whether to auto-add new showing properties to shortlist remains a separate product decision.

**Status:** GAP_CONFIRMED / CONTRACT_DRAFTED / IMPLEMENTATION_PENDING. No tests or runtime verification performed. Next slice: inspect migration dependency and repository composition, then implement migration, repository command, HTTP route, UI and integrated PostgreSQL fixture without changing the existing one-interaction-per-event invariant.

## 27.10 Per-property showing feedback — source implementation

**Implemented:** migration 063 adds versioned append-only feedback rows constrained to the exact `key_calendar_event_properties` pair; held-showing trigger; actor/idempotency uniqueness; correction reason requirement. Migration 064 expands the SQL outbox event/entity allowlist for the registered feedback audit events. New repository verifies same lead, completed/held/ended showing, responsible agent and exact event/property association under locks. It appends audit + registered workflow outbox occurrence without storing feedback notes in audit. HTTP GET/POST, runtime composition, BFF explicit allowlist and Local Admin per-property controls are wired. Existing event-level interaction/next-task stays separate. A database trigger and calendar repository guard prevent attendance/event-state correction from invalidating the held-showing evidence after property feedback exists.

**Coverage authored:** repository tests for initial save, idempotent replay, payload conflict, correction versioning, unlinked property and invalid event/actor; static integration guard; BFF allowlist/CSRF route test; workflow registry expected list updated; integrated PostgreSQL fixture wired through the acceptance runner. **NOT_RUN**.

**Acceptance gaps:** migrations not applied; no PostgreSQL, browser, Actions or runtime acceptance. UI submits per-property commands sequentially; partial success is possible but each row is independently idempotent and resumable. Integrated PostgreSQL fixture is wired but NOT_RUN; browser acceptance remains required. Shortlist status synchronization remains deliberately absent.


## 27.11 Per-property feedback surfaced in buyer shortlist — source implementation

**Finding:** per-property feedback was persisted and visible in the calendar feedback panel, but the buyer-matching read model did not expose it on shortlist items. Agents had to leave the buyer workspace and reopen the showing to recover the property's latest reaction.

**Source fix:** buyer-matching repository read now uses a lead/property-scoped lateral lookup across linked calendar events and returns the latest feedback reaction, timestamp and source event ID for each shortlist property. The lookup orders by feedback creation time, version and ID to choose a deterministic latest record. Feedback free text is not added to the shortlist response.

**UI fix:** Local Admin shortlist cards show the latest buyer reaction and a non-mutating next-step prompt for all four reaction types. Missing feedback is explicitly labelled. These prompts do not change shortlist status, create interactions or create tasks. Event-level summary/follow-up remains a separate command.

**Coverage authored:** the per-property feedback static integration test now asserts repository query scoping/order and UI reaction/next-action rendering. **NOT_RUN**. No PostgreSQL, browser, server, Actions or runtime acceptance was run. Migrations 063/064 remain unapplied in any persistent environment.

**Residual gaps:** no dedicated per-property feedback history UI; latest reaction is a read-model projection only. The status transition graph remains unapproved/unimplemented. No automatic shortlist progression or task fan-out. A full integrated PostgreSQL fixture covering calendar event, per-property feedback and buyer shortlist is still required and has not been executed.

**Status:** SOURCE_PRESENT / NOT_RUNTIME_VERIFIED / INTERNAL_ONLY.


## 27.12 Per-property feedback version history — source implementation

**Source change:** the existing per-showing feedback GET projection now includes all immutable versions for each linked property, newest-first, including reaction, notes, timestamp, actor ID and correction rationale. Local Admin displays the history in a collapsed per-property section. New corrections append versions; no historical row is rewritten.

**Authorization boundary:** the existing endpoint continues to require the responsible agent for the showing. This change does not broaden history access to managers or other agents; a team-wide history view would require a separately reviewed authorization contract.

**Coverage authored:** static source guard for SQL aggregation/UI history; integrated PostgreSQL fixture now exercises `repository.list()` after an initial save and correction, asserting two versions in newest-first order and the correction reason. **NOT_RUN**. No DB migration/runtime/browser/Actions acceptance.

**Residual:** the calendar showing panel exposes history for that showing. Buyer shortlist shows only the latest reaction across showings; a unified cross-showing buyer feedback timeline is not yet available. Product remains INTERNAL_ONLY.


## 27.13 Cross-showing feedback history in buyer shortlist — source implementation

**Source change:** buyer-matching read now returns an ordered per-property feedback history across completed, held showing events for the same lead. Each entry contains event ID/title/start, feedback version/reaction and creation time. The Local Admin shortlist card renders the history in a collapsed section.

**Data minimization:** unlike the responsible-agent calendar feedback panel, the buyer shortlist projection deliberately omits free-text notes, correction rationale and actor IDs. The lookup is constrained to the authorized lead and the exact shortlisted property; the repository first locks/checks lead scope (assigned agent or manager scope). No new manager/team history route or permission was added.

**Coverage authored:** static source assertions cover lead/property/event-state scoping, ordering, omission of free text and UI rendering. The disposable-PostgreSQL fixture now exercises two showings for one lead/property, correction-version ordering, another lead's use of the same canonical property, and the buyer projection's data minimization. **NOT_RUN**. Query-plan/index review and execution remain open. No DB/runtime/browser/Actions acceptance. Product remains INTERNAL_ONLY.


## 27.14 Buyer feedback history lookup index — migration 065

**Source change:** added a property-leading composite index (property_id,event_id,created_at DESC,version DESC,id DESC) for the correlated buyer shortlist history and latest-reaction lookups. The existing event-leading (event_id,property_id,version DESC) index remains for showing-panel reads and event/property integrity paths.

**Harness wiring:** the disposable PostgreSQL acceptance scenario references migration 065 after 063/064; a static source assertion checks the index definition. **NOT_RUN**. No EXPLAIN/ANALYZE or representative-volume benchmark has been run. Treat planner selection and write amplification as open validation gates; migration remains unapplied and product INTERNAL_ONLY.

## Current-main reconciliation — 2026-12-24

This audit remains useful as historical provenance and as a record of source-level findings, but it must not be used as the current implementation register or backlog.

- Current main tree contains 917 tracked blobs (559 candidate, 252 docs, 29 archive, 36 spikes, 12 release artifacts; seven workflow files plus PR template). The earlier 448 candidate / five workflow counts describe the audited feature branch and are superseded.
- The repository is PUBLIC; the product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. The original INTERNAL_ONLY label describes the product release boundary at that time, not repository visibility.
- Current main has the contiguous active Event Core migration manifest 001–025 and a manifest-backed migration runner. The old audit's 001–061 feature-branch SQL inventory, duplicate numeric prefixes and source-only migration claims are historical; later donor SQL remains deferred unless explicitly listed in the active manifest.
- PR #160 and #168 are CLOSED / MERGED into main through the recorded octopus integration. PR #151 is CLOSED / UNMERGED by PR metadata, but its head/PR #152 merge commit is in current main ancestry; only selected source/docs are retained. Migration 061 remains under sql/deferred/pr151/ and is not active; deal lifecycle has no mounted HTTP/runtime route.
- The current main implementation catalog and source manifest distinguish source presence, composition, tests, runtime, browser, database and deployment acceptance. No test/Actions/PostgreSQL/browser/runtime/deployment acceptance is claimed by this addendum.
- Calendar/showing and attachment donor migrations remain deferred under the current AP-01/Release Control boundary. Do not infer activation from old sections 27.x or from branch-only migration assets.

**Disposition:** KEEP this audit as dated historical source/provenance evidence. Do not treat its old status tables as current; no source or migration change is authorized by this addendum.

## Current-main correction — worker/scheduler package scripts (2026-12-24)

The historical §13.4 statement that the Event Core package has `start:worker` and `start:scheduler` scripts is stale. Current-main `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/package.json` defines the HTTP `start` command and test/migration/bootstrap scripts, but no worker/scheduler npm scripts. The separate source entrypoints are `src/background-worker.mjs` and `src/job-scheduler.mjs`; they are not automatically launched by the HTTP server. Direct Node invocation is not evidence of deployment, process supervision or runtime acceptance.

The worker registers only `system.noop.v1` and `calendar.meeting_reminder.v1`, with attachment scan recovery as a separate periodic routine. It does not register the workflow trigger-dispatch or workflow-execute handlers. The scheduler materializes recurring schedules and is not an outbox dispatcher or workflow step runner. Production supervision, readiness/liveness, metrics, alerting and recovery acceptance remain open. This dated correction supersedes the package-script claim without rewriting the historical audit chronology.

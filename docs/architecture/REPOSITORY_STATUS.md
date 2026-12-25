# KEY OS — состояние репозитория и техническая инвентаризация

> **Статус на 2026-12-15:** этот файл сохранён как историческая техническая сводка с последовательными снимками. Его старые количества файлов, номера миграций, PR-статусы и отдельные source-baseline утверждения не являются текущей инвентаризацией. Для актуального состояния дерева, документов, PR, веток и истории используйте docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md и Release Control; для текущего наличия и wiring исходников — KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md и KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json. Исторические разделы ниже не удаляются и не должны использоваться как активный план работ.


**Дата обновления:** 2026-12-24 (current repository visibility/status clarification; historical technical snapshots retained)  
**Текущая базовая ветка:** `main`  
**Repository visibility:** `PUBLIC`. **Product status:** `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Login and CRM handlers are source-mounted in the internal Event Core candidate under explicit owner authorization dated 2026-12-13; the reserved MFA route seam is mounted but returns `mfa_deferred`. Runtime/HTTP/PostgreSQL acceptance and production approval remain outstanding. Historical `INTERNAL_ONLY` references below describe the release boundary at the time those dated entries were written; they are not current repository-visibility metadata.

**Latest auth/CRM source integration:** `server.mjs` composes employee login and first-slice CRM runtimes over one canonical PostgreSQL pool and injects their handlers plus a disabled MFA route seam into the HTTP server. This supersedes the 2026-12-12 source-containment note for the internal candidate only. It does not authorize real customer data or production migrations; the repository itself is public, while the product remains internal and not production-ready. First-slice MFA policy is deferred for every role: valid password login issues a normal session for agent, manager, admin and operations, without an MFA challenge. MFA cryptographic/storage/enrollment modules are deferred and are not login prerequisites.

**Verification:** source files and documentation were committed to `main`; no local Node tests, CI, PostgreSQL, HTTP/browser, deployment or network acceptance were run for this update. GitHub Actions monthly quota remains exhausted.


**Candidate hardening branch:** `security/voice-proxy-boundary-2026-10-31`; normalized archive refreshed from source commit `e1a6b9fe6108cda10ec1a60e5c951cfe5d8e525a`.

**Merged relational-integrity baseline:** Event Core migration 009, identifier-only preflight and PostgreSQL direct-SQL acceptance are now in `main` via PR #15. Main push CI run [#41206946260](https://github.com/nivsuvorov-wq/Agency/actions/runs/41206946260) passed all 3 jobs. The prior normalized archive remains preserved; the versioned relational-integrity archive is retained as provenance.

**Merged task visibility baseline:** PR #35 is merged into `main`; main push CI run [#41207586905](https://github.com/nivsuvorov-wq/Agency/actions/runs/41207586905) passed all 3 jobs. Agent task read is executor OR current responsible lead owner; standalone tasks remain excluded and read does not imply write.

**Merged opaque-session proof:** PR #36 is merged into `main`; main push CI run [#41207806494](https://github.com/nivsuvorov-wq/Agency/actions/runs/41207806494) passed all 4 jobs, including the isolated PostgreSQL session-resolver unit and acceptance suite. This is a proof only, not a production login system or route wiring.

**Merged manager lead-read/auth baseline:** PR #37 is merged into `main`; main push CI run [#41208281694](https://github.com/nivsuvorov-wq/Agency/actions/runs/41208281694) passed all 4 jobs. Managers can read all agency leads, including unassigned leads; agents remain scoped to assigned leads; auth dependency outages return generic 503 while invalid sessions remain 401. General manager task/contact access and CRM writes remain denied.

**Merged CRM audit atomicity baseline:** PR #38 is merged into `main`; main push CI run [#41208718954](https://github.com/nivsuvorov-wq/Agency/actions/runs/41208718954) passed all 4 jobs. PostgreSQL acceptance applies migration 009 and verifies relational constraints/preflight rollback; CRM interaction, follow-up task and both audit events commit atomically; exact idempotent replay and audit rollback are tested. See `KEY_OS_CRM_AUDIT_CANDIDATE_IMPORT_2026-10-31.md`.

**Merged voice response hardening:** PR #59 is merged into `main`; post-merge CI run [#41246025122](https://github.com/nivsuvorov-wq/Agency/actions/runs/41246025122) passed 12/12 jobs across Node 22.23.4, 24.x and 26.x, including Event Core and Local Admin PostgreSQL 16 acceptance plus the opaque-session resolver suite. Event Core voice provider JSON is now streamed with a 64 KiB cap; oversized/unneeded bodies are cancelled; provider stream timeouts remain 504; handler timeout/limiter configuration is validated; the process-local limiter has a 10,000-principal ceiling with expiry pruning. Deterministic source ZIP SHA-256: `1e99b5597a060de33a29c3c43e8942c462232d83328407a55d80313f691c637f`; identical ZIP artifacts were uploaded for all three Node lines (30-day retention).

**Merged natural test shutdown:** PR #61 is merged into `main`; post-merge CI run [#41246338819](https://github.com/nivsuvorov-wq/Agency/actions/runs/41246338819) passed 12/12 jobs on Node 22.23.4, 24.x and 26.x after removing `--test-force-exit` from Event Core and server test scripts. The test runner now has to close naturally; this removes a mechanism that could conceal leaked timers/sockets/handles.

## 1. Что изменилось с первоначальной инвентаризации

Первоначальная инвентаризация была выполнена до восстановления исходного дерева кандидата. После неё в `main` добавлены:
- исходное дерево `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/`;
- нормализованный внутренний ZIP в `releases/internal/`;
- root GitHub Actions workflows для source integrity, unit/build и PostgreSQL 16 acceptance;
- CI lockfiles и проверяемые checksum manifests.

Исходный кандидат содержит отдельные приложения Event Core и Local Admin. Это **не** означает, что они уже объединены в единый runtime или что одна из систем утверждена как production backend.

## 2. Подтверждённая source baseline

| Артефакт | Значение | Статус |
|---|---|---|
| Candidate directory | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/` | Сохранён в Git |
| Normalized ZIP | `releases/internal/KEY_OS_CANDIDATE_POSTGRES16_NORMALIZED_2026-10-31.zip` | Internal artifact |
| ZIP SHA-256 | `e60e5b74dafb59719410e235a4e5fcd115b45adbbd049f99a6713ab3e8279414` | Проверен в CI |
| Relational integrity ZIP | `releases/internal/KEY_OS_CANDIDATE_RELATIONAL_INTEGRITY_2026-10-31.zip` | Merged; SHA-256 `61e3bb1cf7ec91be525f89370e9c4054c93dff3f8d138bc9ebcfc4c3d4f9d88c` |
| Task visibility ZIP | `releases/internal/KEY_OS_CANDIDATE_TASK_VISIBILITY_2026-10-31.zip` | Merged; SHA-256 `34918c9697c4529c978b7af5e7defd2ccac7b8685d8e4e9b3e7063fa9721ef3d` |
| Manager lead-read ZIP | `releases/internal/KEY_OS_CANDIDATE_MANAGER_LEAD_READ_2026-10-31.zip` | Merged; SHA-256 `d71d7df821ab3c0d0078f3de4e9a4a627ac74a2cda05d5c6e218d40394723993` |
| CRM audit atomicity ZIP | `releases/internal/KEY_OS_CANDIDATE_CRM_AUDIT_2026-10-31.zip` | Merged; SHA-256 `4cda3b6a641ec95ab18217b8a55f77ae1409ee47f98c9ee1af548d98b8aba43f` |
| Lockfile checksum manifest | `releases/internal/KEY_OS_CANDIDATE_POSTGRES16_LOCKFILES_2026-10-31.sha256` | 3 lockfiles проверены |
| Dependency pins | TypeScript `5.6.3`; pg `8.16.3` | Exact versions in candidate CI |
| CI run | [main push run #19](https://github.com/nivsuvorov-wq/Agency/actions/runs/41147077464) | SUCCESS |
| Refresh acceptance | [run #1](https://github.com/nivsuvorov-wq/Agency/actions/runs/41147866081) | SUCCESS |

Run #47 проверил один commit и завершил успешно:
- Static, unit tests and build;
- Local Admin PostgreSQL 16 acceptance;
- Event Core PostgreSQL 16 acceptance.

Run #12 отдельно проверил уже закоммиченное source tree, ZIP/source parity, lockfile checksums и обе PostgreSQL 16 acceptance suites без временного patch overlay.

Это подтверждает воспроизводимость именно перечисленных CI-проверок на disposable PostgreSQL 16 с синтетическими тестовыми данными. Это не security certification, не нагрузочное тестирование и не production acceptance.

## 3. Состав и границы кандидата

### 3.1 Event Core
В source tree находятся:
- клиентская Event Core сборка и legacy/deferred modules;
- Node.js server, PostgreSQL repository, SQL migrations и unit/contract/acceptance tests;
- lead ingress, scoped lead/task/contact repositories, CRM handler primitives и voice transcription handler.

Критические ограничения:
- CRM HTTP handler намеренно не подключён в `server.mjs`;
- `authz.mjs` ожидает trusted server-session resolver и authoritative user lookup;
- manager/admin/operations visibility не выводится из названия роли; отсутствующая policy должна закрывать доступ;
- agent task read visibility is implemented as task executor OR current linked-lead owner, with standalone tasks excluded; merged PR #35 and PostgreSQL acceptance cover the two-agent/two-lead shared-contact case. Read visibility does not grant task mutation or linked lead/contact access;
- multi-tenant/organization scoping отсутствует в Event Core SQL; это соответствует owner-approved single-agency scope; remaining agent/manager resource authorization and protected route wiring are separate open gates;
- при `VOICE_TRUST_PROXY_AUTH=true` startup guard разрешает только loopback bind (`127.0.0.1`, `::1`, `localhost`); это поддерживает same-host proxy, но не доказывает доверенность proxy и не заменяет header stripping, session validation и CSRF/Origin;
- rate limiting в voice handler хранится в памяти процесса и не является распределённым/устойчивым механизмом.

Следствие: Event Core CRM API не готов к включению в пользовательский runtime без trusted auth, утверждённой agent/manager resource policy, CSRF/mutation protection, безопасной маршрутизации и отдельной приёмки. Multi-tenant слой не требуется.

### 3.2 Local Admin
В source tree сохранены Local Admin server, JSON/local repository, PostgreSQL adapter, migration runner, SQL design artifacts и tests.

Критические ограничения:
- текущий Local Admin runtime остаётся local/JSON-oriented; PostgreSQL migration/auth design не следует считать действующим runtime path;
- `001_team_scaling_schema_draft.sql` и `002_auth_credentials_sessions_draft.sql` — design drafts; acceptance runner проверяет, что они пропускаются, а не внедряет их в production;
- draft organization/tenant модель не входит в утверждённый scope; session ownership, credential enrollment/reset, permissions и data retention требуют завершённого решения и отдельной реализации;
- локальный JSON prototype не предназначен для хранения реальных клиентских PII в многопользовательском production.

### 3.3 Отдельность кандидатов
Event Core и Local Admin остаются разными кандидатами. Нельзя:
- параллельно назначать двум системам владельца одних и тех же leads/tasks/audit;
- считать Local Admin migrations действующим PostgreSQL backend только потому, что их SQL файлы существуют;
- подключать Event Core CRM routes без host-owned identity/session resolver;
- применять draft migrations в production.

## 4. Архитектурные решения и открытые вопросы

В `docs/architecture/` находятся draft canonical data model, source-to-canonical mapping и backend decision register. Они сохраняют статусы OPEN/PROPOSED/BLOCKED и не являются утверждённой архитектурой.

Архитектурные решения и блокирующие вопросы:
- **D-01 OWNER-DECIDED:** Event Core — единственный CRM backend/API/persistence owner; Local Admin — client/interface only, без независимых CRM writes.
- Внутренняя граница доступа: правила manager/agent visibility и resource scope в едином агентстве.
- **D-03 OWNER-DECIDED:** native KEY OS employee accounts with individual logins/passwords; Event Core owns credential verification and opaque server-side sessions; no initial SSO dependency. Login identifier and credential lifecycle remain open in this historical paragraph; see owner-approved D-03/D-04 addenda in sections 11.11–11.12.
- CRM lifecycle/status mapping и разрешённые переходы.
- Lead assignment, task ownership/visibility и reassignment policy; отдельные command-level permission gates.
- Audit readers, минимизация PII в audit metadata, retention/export/deletion.
- Voice ingress, consent, provider policy, rate limiting, retention and access controls.
- Миграционный путь от Local Admin JSON и Event Core schema к единой канонической модели без потери истории.

D-01 закрывает только вопрос владельца backend. Остальные gates остаются открыты; source tree остаётся INTERNAL_ONLY.

## 5. CI and test scope

Active GitHub Actions inventory (current main, statically reviewed 2026-12-24): seven workflow files are present under `.github/workflows/`. The broad candidate workflow is `key-os-source-tree-ci.yml`; specialist workflows are `key-os-lead-assignment-spike.yml`, `key-os-first-crm-cycle-integration.yml`, `local-admin-auth-ui.yml`, `finance-repository-contract.yml` and `cfo-cockpit-finance-kernel.yml`. `event-core-unit-tests.yml` is a legacy feature-branch-scoped workflow and is not a general pull-request check.

- `key-os-source-tree-ci.yml` is the broad candidate PR/push workflow plus manual dispatch. It uses read-only contents permission, a Node 22.23.4/24/26 matrix and five job groups across the matrix (15 jobs). Its authored checks cover source/release integrity, lockfile checksums, unit/build and disposable PostgreSQL acceptance; it also uploads a 30-day source-tree artifact. A workflow definition is not evidence that the current commit passed.
- The five specialist workflows cover isolated lead-assignment and first-cycle proofs, Local Admin auth/UI checks, Event Core finance repository contracts and the separate CFO Cockpit finance-kernel demo. They do not imply those spike/finance surfaces are mounted in the first-slice CRM runtime.
- The legacy `event-core-unit-tests.yml` is scoped to pushes on `feature/key-os-phase2-won-milestone-ui` plus manual dispatch; it is not a general PR check. It uses version tags for checkout/setup-node rather than full commit-SHA pins. Keep it classified as legacy until its purpose is explicitly retired.
- Six of the seven current workflows use full commit-SHA action pins where reviewed; the legacy feature-branch workflow is the exception. All seven declare read-only contents permissions in the reviewed definitions; no deployment job or repository-write permission was identified.
- Historical full main verification run [#41285356326](https://github.com/nivsuvorov-wq/Agency/actions/runs/41285356326) recorded 12/12 jobs successful on its exact commit and matrix. It is historical evidence only, not a fresh run of the current seven-workflow inventory. No Actions were triggered for the 2026-12-24 inventory.

Historical bootstrap assets (archive-overlay, materialization and refresh workflows, temporary patches and lockfiles) are preserved in `archive/ci-bootstrap/` for provenance and are not active workflows.

Acceptance workflows use disposable PostgreSQL and synthetic credentials/data; they do not deploy, connect to production databases or run production migrations. Passing CI is evidence only for the commands actually run.

## 6. Historical audit evidence

Historical V46.8 and Local Admin audits remain relevant as provenance, but their statuses must be revalidated against this exact source snapshot. Previously reported issues include:
- Event Core server path bypassing repository logic;
- microphone release lifecycle;
- localStorage corruption/data-loss handling;
- composite cursor precision;
- unmeasured task index effectiveness;
- duplicated PII in raw metadata;
- Local Admin audit event loss/replay association;
- unsafe migration target handling;
- incomplete CI and concurrent JSON write hazards;
- auth/contract/SQL issues.

The source import and PostgreSQL acceptance runs do not by themselves prove that every historical issue is resolved. Use `docs/audits/KEY_OS_RUNTIME_BOUNDARY_AUDIT_2026-10-31.md` and source mapping documents for the current cross-component view.

## 7. Repository archives

Original audit and reference ZIPs remain preserved under `archive/`. Their Git blob identity is retained where moved. Duplicate blobs are documented and must not be deleted solely because names differ or match.

The versioned ZIPs under `releases/internal/` are immutable historical snapshots with committed SHA-256 manifests; do not overwrite them or compare current source against an older snapshot. For each candidate-source CI run, the workflow deterministically rebuilds a ZIP from the exact committed source tree, verifies ZIP integrity, records SHA-256, and uploads it as a 30-day GitHub Actions artifact named by commit and Node line. Promote an accepted source snapshot into a new versioned internal release archive only after its CI acceptance is green; preserve the historical archives and manifests.

## 8. Release gate

Status remains `INTERNAL_ONLY`. Before any production use, require at minimum:
- canonical backend ownership is already owner-decided (Event Core only); the remaining domain lifecycle and operational contracts must be approved and tested;
- trusted authentication/session integration and authorization policy;
- agent/manager resource-scope tests across protected reads/writes and roles;
- reviewed migration plan, backup/restore rehearsal and rollback evidence;
- privacy/consent/retention/deletion rules, especially for voice and audit data;
- secrets management, logging/monitoring/alerting and incident procedures;
- end-to-end client workflow tests, load/performance checks and operational runbook;
- explicit owner release decision.

No production DB, real client PII, production secrets, deployment or production migration was used in the CI acceptance described above.


## 9. Owner-approved task visibility/shared-contact implementation closure

Issue #32 was implemented by merged PR #35 and verified again in the merged current-main baseline (PR #38; main CI run #41208718954). The executable PostgreSQL acceptance now covers two agents, two leads linked to one contact, executor-versus-lead-owner task visibility, unrelated-agent denial, no inherited lead/contact history access, and standalone-task exclusion. Issue #32 can be closed as completed. Remaining task handoff and lead assignment work is separately tracked in issue #34; this closure does not claim that workflow is implemented.


## 10. Remaining work after the 2026-10-31 integration batch

- **Issue #33 — contact identity collisions:** the design proposal is committed at `KEY_OS_CONTACT_IDENTITY_REVIEW_DESIGN_DRAFT_2026-10-31.md`. Draft PR #52 adds an isolated collision-safe intake/review-case proof; its latest CI run [#41231087495](https://github.com/nivsuvorov-wq/Agency/actions/runs/41231087495) passed unit and disposable PostgreSQL 16 acceptance. The spike is not in the canonical candidate, has no reviewer queue/merge workflow and does not change canonical indexes; issue remains open.
- **Issue #34 — manager assignment and task handoff:** isolated technical proof is in draft PR #51; its latest reported CI run [#41229616112](https://github.com/nivsuvorov-wq/Agency/actions/runs/41229616112) passed 12/12 unit tests and disposable PostgreSQL 16 acceptance. It is not part of the canonical candidate or production runtime. D-01 is owner-decided (Event Core only); D-04 trusted principal/HTTP wiring/CSRF, D-05 action policy, legacy assignee-field invariant, audit grants/retention, idempotency retention and task-recipient eligibility remain gates.
- **PR #26 — high-performance agency operating model:** remains draft and explicitly unapproved; do not treat the strategy concept as final business model or financial plan.
- **D-01 owner decision (2026-10-31):** Event Core is the sole canonical CRM backend/API/persistence owner; Local Admin is client-only and must not write CRM data independently. This selects architectural ownership, not production readiness. CRM routes remain unwired; do not create a third backend or activate protected routes before D-04/D-05 and the remaining release gates are closed.

The architecture/status/matrix documents were updated after main CI run #41208718954. Those commits are documentation-only; the workflow is scoped to source/release/workflow paths and was not re-run for the documentation changes. No runtime source, schema, migration, deployment or production data changed in those documentation commits.


## 11. First-cycle integration evidence and canonical next work (2026-11-01)

This section is the current integration snapshot. Earlier sections remain useful as dated history where their status is explicitly tied to the earlier commit or date.

### 11.1 Isolated proofs — demonstrated behavior, not shipped features

- **PR #51 — lead assignment and per-task handoff:** isolated PostgreSQL 16 proof for manager-only assignment/reassignment, explicit recipients for open tasks, version checks, idempotency, transactional history/audit and bounded lead-scoped preview. It is not wired into the canonical Event Core runtime or HTTP routes.
- **PR #52 — contact identity intake/review:** isolated proof creates a provisional contact for new provider submissions and records matching contacts as review candidates. It does not auto-attach or auto-merge contacts. Phone/email normalization is injected and is not yet an approved Russian production normalization contract.
- **PR #54 — legacy identity preflight:** read-only synthetic preflight demonstrates that legacy raw-digit phone and lower(email) indexes can miss collisions under application normalization. It does not backfill, alter indexes or touch canonical source.
- **PR #55 — combined first-cycle integration audit:** combines assignment/contact proofs with canonical migrations 001–009 in disposable PostgreSQL 16. Its acceptance exercises synthetic intake → assignment → interaction/follow-up → task completion → reassignment, idempotent replay, injected rollback, interaction/assignment race in both serial orders, task status/handoff race in both serial orders, and wrong-owner denial. It deliberately reproduces the remaining contact split-writer gap. The proposed owner-lock repository and domain proofs remain under `spikes/`; canonical Event Core source, migration chain, release archive and route wiring are unchanged.

These are valuable acceptance proofs, not canonical CRM runtime implementation. Do not merge spike directories wholesale.

### 11.2 Additional blockers before canonical integration

1. **Manager lead-read scope is owner-approved agency-wide.** Issue #34 records manager visibility of all leads in the active agency, and Issue #50 explicitly clarifies that this owner-approved scope remains in force for all leads. The older AUTH-06/team-scope recommendation is superseded for this specific read action; it must not be treated as an unresolved blocker to manager lead list/detail. This does not grant general manager task access, broad contact access, inactive-exchange preview/claim permissions, or any additional mutation capabilities. Those remain separately gated.
2. Freeze the D-05 action/resource permission matrix for lead read, task read, task status, interaction/task creation and lead assignment. Existing role checks and request-integrity callbacks do not substitute for named action authorization.
3. Implement the owner-approved native employee authentication model in Event Core: credential provisioning/reset, secure password hashing, session issue/rotate/revoke/expiry, trusted-principal integration, CSRF/Origin enforcement and abuse controls. D-03 is decided; the login identifier and credential/session lifecycle details remain open.
4. Define legal task status transitions and enforce them under row lock; enum validation alone is insufficient.
5. Decide shared-contact visibility and the idempotency-replay contract after lead reassignment. The isolated interaction proof can return minimal prior resource IDs on exact replay before rechecking current ownership; this is a documented policy gap.
6. Freeze versioned phone/email normalization with Russian and international test vectors; inventory every legacy writer and reader; design additive idempotent backfill, shadow verification, all-writer cutover and rollback. Never auto-merge shared identifiers.
7. Integrate assignment/handoff into the canonical Event Core repository only after a shared row-version/lock contract applies to every relevant lead/task writer and the contact split-writer gap is resolved.
8. Integrate the lead ownership guard into the canonical interaction/follow-up writer, with atomic audit and idempotency.
9. Mount only minimum protected routes after authentication, CSRF/Origin, permission and SQL resource-scope acceptance passes.
10. Connect one UI to Event Core as the only CRM API; keep Local Admin JSON/PostgreSQL drafts isolated from CRM use.
11. Run browser-level E2E acceptance with synthetic manager + at least two agents, including direct-ID/list/search/cursor denial, session revocation, stale retries, concurrency, rollback and PII-safe errors/logs.
12. Complete staging, TLS/proxy, secrets, shared rate limiting, monitoring, backup/restore rehearsal, retention/deletion and rollback runbooks before an internal pilot.

### 11.3 Sequencing and release boundary

Do not add AI scoring, advanced analytics, marketing integrations, broad manager task access or production voice workflows during the first CRM slice. First complete identity and authorization, contact identity, assignment/handoff, ownership-safe interaction writes and one connected UI. Preserve `INTERNAL_ONLY` until all release gates pass and the owner explicitly approves a release.

### 11.4 Verification boundary

Main source-tree workflow [#41246338819](https://github.com/nivsuvorov-wq/Agency/actions/runs/41246338819) passed 12/12 jobs across Node 22.23.4, 24.x and 26.x, including disposable PostgreSQL 16 acceptance. PR #55's combined integration proof is separate evidence and does not alter canonical source. No real client data, production credentials, production database, deployment or production migration was used or approved.


### 11.5 Correction to the 2026-10-31 HTTP authorization audit — manager lead-read

The draft source audit in PR #55 described manager agency-wide lead-read as conflicting with AUTH-06's older team-scope recommendation because the audit did not find the owner approval in the reviewed decision register. Subsequent cross-check of the owner decision trackers resolves that narrow discrepancy: Issue #34 records the owner-approved manager view of all leads in the active agency, and Issue #50 explicitly confirms that this agency-wide manager lead-read remains in force for all leads.

Accordingly, agency-wide manager lead list/detail is **not** an open policy decision for the first slice. The earlier team-scope recommendation is superseded for this specific read action. Do not generalize this approval: manager task list/detail, shared-contact access, inactive-exchange preview/claim fields, and mutations remain separate authorization decisions and must stay least-privilege.


### 11.6 Runtime declaration and post-merge verification update (2026-11-01)

The Local Admin package and Event Core server package previously declared Node `>=20`, while the maintained CI matrix validates Node 22.23.4, 24.x and 26.x. PR #66 aligned both `package.json` declarations and their corresponding `package-lock.json` root engine metadata to `>=22`; the lockfile SHA-256 manifest was refreshed without changing dependency versions.

- PR #66: [Node engine and lockfile metadata alignment](https://github.com/nivsuvorov-wq/Agency/pull/66) — merged.
- Pull-request source-tree CI [#41285100703](https://github.com/nivsuvorov-wq/Agency/actions/runs/41285100703) — 12/12 jobs successful.
- Post-merge main CI [#41285356326](https://github.com/nivsuvorov-wq/Agency/actions/runs/41285356326) — 12/12 jobs successful, including source integrity, unit/build, Event Core PostgreSQL 16, Local Admin PostgreSQL 16 and opaque-session resolver tests. This supersedes the earlier post-PR #66 run #41285183241.

This is a supported-runtime declaration correction, not evidence of a new CRM capability or production readiness. Release remains `INTERNAL_ONLY`.


### 11.7 D-03 native employee-account decision reconciliation (2026-11-01)

The architecture decision register records D-03 as **OWNER-DECIDED (2026-10-31)**: use native KEY OS employee accounts with an individual login and password; Event Core owns credential verification and opaque server-side sessions. An external SSO/managed identity provider is not a dependency for the initial model.

This decision does not close the implementation contract. The following remain explicit open items and must not be inferred:
- login identifier: email or separately assigned username;
- invitation/bootstrap and credential enrollment/reset ownership and flow;
- password policy and secure password-hashing parameters;
- MFA decision and recovery procedure;
- idle/absolute session lifetimes, rotation and revoke-all behavior;
- login abuse controls and their thresholds;
- delivery/service dependencies for invitations and password recovery.

D-04 trusted-principal and protected HTTP integration remain open, as do the D-05 action/resource permission details. Therefore D-03 approval does **not** authorize mounting CRM routes or changing the INTERNAL_ONLY release boundary.

The older wording in Issues #34 and #46 that describes identity/session authority as undecided or calls for selecting an external provider is superseded for the provider/model choice by the decision register. Those issue descriptions still contain valid implementation gates and should be read with this clarification.


### 11.8 D-03 tracker and draft-PR reconciliation (2026-11-01)

After confirming the owner-approved D-03 native employee-account model, the remaining stale tracker/draft wording was corrected:
- Issue #46 title/body now distinguish the decided D-03 model from its still-open credential lifecycle details, D-04 trusted-principal/HTTP boundary and partial D-05 action permissions.
- Issue #34's older “D-03 open / no provider selected” statement is explicitly superseded; assignment/handoff remains blocked by the independent D-04/D-05, recipient, compatibility and acceptance gates.
- Draft PR #43 is explicitly marked in its description/comment as not mergeable as-is until its 22-document set is reconciled with the current D-03 decision. It remains draft.
- Draft PR #55 now records D-03 as decided, D-04 open, D-05 partial, and the approved manager agency-wide lead-read scope. It remains an isolated spike, is behind the current default-branch tip and must be rebased/retested before any merge consideration.
- The 2026-11-01 MVP readiness audit now includes a post-audit D-03 correction section (commit `777281dbdbd4b8e054533ee1f1232c4dc28225cb`).
- Candidate README and `BRANCH_MANIFEST.json` now point to the latest post-merge main CI run [#41285356326](https://github.com/nivsuvorov-wq/Agency/actions/runs/41285356326). The README's recorded byte count/SHA-256 entry was refreshed so the manifest still verifies the edited file.

These are decision-record and project-control corrections only. No application source, SQL, migration, route, archive or release boundary changed. No CI workflow was associated with the audit-only commit; the latest recorded full main verification remains post-merge run #41285356326 (12/12), as recorded in section 11.6. Release remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

### 11.9 Interaction ownership guard, task action enforcement and D-04 proposal (2026-11-01)

**PR #69 — current lead ownership before interaction writes — MERGED**
- Merge commit: `95905934a2d07476c10737b70ca2e06dde1c9b86` (2026-11-01 11:53:50 UTC).
- Adds an exact lead/contact `FOR UPDATE` lock in the interaction transaction and verifies `responsible_user_id = actorId` before contact access or interaction/task/audit writes.
- A former owner is rejected with a generic 403; a missing lead is rejected before writes. Legacy `responsible_id` is unchanged.
- Post-merge main CI [#41303913580](https://github.com/nivsuvorov-wq/Agency/actions/runs/41303913580) passed 12/12 jobs.

**PR #71 — explicit action and task-transition enforcement seam — MERGED**
- Rebased onto main, preserving #69's PostgreSQL acceptance changes; merge commit: `1f1c57ba84b8741809c422535cb8909ce9e1b0cd` (2026-11-01 12:05:54 UTC).
- The HTTP handler requires an explicit server-injected action authorizer for `task.status.complete` and `task.status.cancel`; CSRF/Origin request-integrity remains a separate gate.
- The task repository requires a separate transition policy, evaluated only after locking the current task row inside the transaction. Missing, throwing or denying policy fails closed before update/audit. Generic PATCH cannot reopen/restore a task.
- PR-head CI [#41304705265](https://github.com/nivsuvorov-wq/Agency/actions/runs/41304705265) passed 12/12 jobs; post-merge main CI [#41304836989](https://github.com/nivsuvorov-wq/Agency/actions/runs/41304836989) also passed 12/12 jobs.
- The acceptance callback is synthetic and verifies transaction mechanics only. It is not an owner-approved transition graph or role grant. Issue #47 and D-05 remain open; no policy is wired into the active server and CRM routes remain unmounted.

**PR #70 — D-04 trusted principal and HTTP boundary proposal**
- Draft PR: https://github.com/nivsuvorov-wq/Agency/pull/70
- Documentation-only proposal covering principal provenance, authoritative role refresh, 401/403/503 semantics, session/cookie boundary, Origin/CSRF, reverse-proxy trust and actual-HTTP acceptance requirements.
- At the time of this 2026-11-01 snapshot, `server-session`, assurance metadata, cookie attributes, CSRF mechanism and proxy topology were still proposed. Owner decisions and the subsequent implementation slice are recorded in sections 11.11–11.12.

At the time of this 11.9 snapshot, D-04 and D-05 remained open/partial. Owner approvals and the first implementation slice are now recorded in 11.11–11.12. D-03 credential lifecycle, session issuance/rotation/logout, actual TLS/proxy configuration, shared task version and production release gates remain incomplete; protected CRM routes must stay unmounted and release remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

### 11.10 Текущая очередь PR и интеграционный маршрут (актуализировано 2026-11-01)

**Контрольный снимок:** `main = c0889588f0e90e31b846804014c1c05b8a6a1193`. Post-merge CI [#41308224626](https://github.com/nivsuvorov-wq/Agency/actions/runs/41308224626) завершился успешно: 12/12 jobs. Снимок отражает состояние после PR #86 и #87; SHA и CI необходимо перепроверять перед следующей операцией.

#### Технические PR

| PR | Состояние | Содержание и решение |
|---|---|---|
| [#69](https://github.com/nivsuvorov-wq/Agency/pull/69) | **Merged** | Lead/contact ownership lock перед interaction/task/audit writes. Уже в candidate; повторно не переносить. |
| [#71](https://github.com/nivsuvorov-wq/Agency/pull/71) | **Merged** | Fail-closed action authorization seam и locked task-transition policy. Это не утверждённая role policy и не разрешение маршрутов. |
| [#55](https://github.com/nivsuvorov-wq/Agency/pull/55) | **Merged** — `ca7a43dbbd85b92d6d2874e3aac1a7b9e96c365c` | Объединённый изолированный evidence corpus assignment/handoff, contact identity и first-cycle integration. PostgreSQL 16 acceptance прошёл; код остаётся в `spikes/`, не переносить spike repository целиком в Event Core. |
| [#54](https://github.com/nivsuvorov-wq/Agency/pull/54) | **Merged** — `8fc01a9763ba69a430cb9fa5ec1bc81ea0366b3a` | Privacy-safe in-memory legacy identity preflight + synthetic PostgreSQL acceptance. Не operational scanner: нет live DB read, snapshot/pagination или persistent report. |
| [#51](https://github.com/nivsuvorov-wq/Agency/pull/51), [#52](https://github.com/nivsuvorov-wq/Agency/pull/52) | **Closed, not merged** | Дублирующие самостоятельные spike-пути заменены объединённым набором #55. Не открывать повторно без новой причины. |
| [#85](https://github.com/nivsuvorov-wq/Agency/pull/85) | **Merged** — `29ac87b01396af52b958cb75adec4546d85f2468` | Static source-wiring guard: CRM HTTP routes остаются unmounted до закрытия identity, D-04 и D-05. Один тестовый файл. |
| [#87](https://github.com/nivsuvorov-wq/Agency/pull/87) | **Merged** — `c0889588f0e90e31b846804014c1c05b8a6a1193` | Actual loopback HTTP negative test: lead-read/task-status CRM paths отвечают 404, не попадают в ingress; исправлено устаревшее описание 401/503 в session spike README. Runtime не менялся. |
| [#70](https://github.com/nivsuvorov-wq/Agency/pull/70) | Open draft; 1 ahead / 0 behind на контрольном main | Узкий D-04 trusted-principal/HTTP boundary proposal. Документация; не owner-approved. Cookie/CSRF/proxy/authMethod/assurance решения остаются открытыми. |
| [#43](https://github.com/nivsuvorov-wq/Agency/pull/43) | Open draft; 134 ahead / 60 behind, diverged | Широкий пакет из 28 файлов. Не rebase/merge целиком: устаревшая формулировка D-03 о выборе identity provider, пересечение с #70 и независимые D-05/assignment/task drafts. Извлекать только уникальные актуальные материалы по одному. |

#### Подтверждённые пересечения и CI

1. **#51/#52/#55:** общие spike paths assignment/contact identity объединены в #55; #51 и #52 закрыты как superseded, не merged. Combined PostgreSQL 16 workflow #41306629543 прошёл.
2. **#54:** read-only preflight реализован как pure in-memory summarizer и synthetic PostgreSQL acceptance. Workflow #41307213753 прошёл; production scanner не реализован.
3. **#85/#87:** #85 запрещает случайное подключение CRM handler на уровне source wiring; #87 проверяет фактический HTTP response. PR CI #41307568797 и #41308139223 прошли по 12/12 jobs; main CI #41308224626 прошёл 12/12.
4. **#86:** документационный PR удалил дублирующий второй экземпляр section 10 в `WORKING_AGREEMENT.md` и обновил PR map; merge commit `a085ebefdcebaf47afaf67b1f6c92db96b9ccb76`.
5. **#70/#43:** пересекаются по identity/session/trusted-principal. #70 — узкий актуализируемый D-04 proposal; #43 — широкий устаревший пакет, по которому оставлен комментарий о противоречии с утверждённой D-03 native-account model.
6. **#81/#73/#26:** финансовая и бизнес-операционная документация агентства, отдельная от технической интеграции KEY OS. Относительно контрольного main: #81 — 3 ahead / 8 behind; #73 — 2 ahead / 22 behind; #26 — 24 ahead / 76 behind. Не включать в технический integration batch.

#### D-04 source-to-contract recheck

Проверены candidate `server.mjs`, `http-server.mjs`, `authz.mjs`, `crm-http.mjs`, `task-scope-repository.mjs`, их unit/HTTP tests и изолированный `spikes/postgres-session-resolver/`.

- **Trusted principal primitive:** `createPrincipalResolver` требует injected session resolver и authoritative user loader; сверяет UUID/ID, active state и допустимую роль; principal immutable; browser identity headers не являются источником identity. Invalid session → 401; session/user-store dependency failure → 503. Это покрыто `tests/authz.test.mjs`.
- **Semantic label:** Before PR #90, candidate emitted `authMethod: 'host-session'`; owner selected `server-session`, and PR #90 changed the canonical principal label with unit and PostgreSQL integration coverage.
- **Session proof:** isolated resolver разбирает cookie `__Host-key_os_session` с 32-byte base64url token; хранит SHA-256 hashes session/CSRF; проверяет absolute + idle expiry, revocation и active KEY user; обновляет `last_seen_at` и sliding idle expiry, не превышая absolute expiry. Не реализованы login/password, issuance/rotation, logout/revoke-all, cookie-setting/attributes, live CSRF/Origin wiring, rate limiting, recovery/MFA и production wiring. Это не часть active server composition.
- **Active HTTP composition:** `server.mjs` создаёт ingress/webhook/health/voice server; CRM handler и session resolver не подключены. `http-server.mjs` не парсит CRM session cookie и не применяет CRM Origin/CSRF.
- **Mutation controls:** `crm-http.mjs` требует injected `verifyMutationRequest` и `authorizeAction` для task status PATCH; `task-scope-repository.mjs` требует injected mutation scope и transition policy после row lock. В active server нет ни одной production policy wiring; synthetic callbacks не являются утверждёнными role grants/state graph.
- **Proxy boundary:** `VOICE_TRUST_PROXY_AUTH` относится только к voice endpoint и ограничен loopback bind guard. Это не CRM principal transport и не доказательство реальной proxy header stripping/network boundary.
- **HTTP evidence:** #85 и #87 доказывают, что CRM routes сейчас отсутствуют. #87 не доказывает работоспособность будущей authenticated CRM route, реальной cookie, Origin/CSRF, proxy или положительных/отрицательных authorization flows через mounted HTTP server.

#### Следующий маршрут

**A. D-04 / D-03 security boundary**
- Сверить PR #70 с source и Issue #46; закрыть owner decisions по semantic `authMethod`, assurance need, cookie attributes, session lifecycle, CSRF design и реальной TLS/proxy topology.
- До этих решений допустимы source audits, test scaffolding и isolated proofs; нельзя выбирать значения за владельца или подключать CRM routes.

**B. D-05**
- First-slice action decisions and task transition graph are owner-approved in Issues #46/#47/#48. The canonical runtime injects named action authorization separately from Origin/CSRF request-integrity validation; task transition graph remains enforced in the repository.
- The full permission matrix beyond first-slice actions (search/export/admin/operations and broader CRM actions) remains out of scope and deny-by-default. Actual HTTP/PostgreSQL acceptance is still required; source composition is not release acceptance.

**C. Assignment/handoff**
- Canonical Event Core assignment repository/runtime is now source-integrated. Issue #48 Option A (active agents only) was owner-approved on 2026-12-12 and is injected explicitly; authoritative user rows are revalidated under UUID-sorted locks. Lead/task versions, exact open-task set, idempotency, append-only history and atomic audit are implemented in source. Remaining gates are actual Node/PostgreSQL acceptance (including both task-status ↔ handoff race orders), legacy `responsible_id` consumer inventory, retention/grants and deployment review.

**D. Contact identity**
- Использовать #52/#54/#55 как evidence split-writer collisions. До production path определить versioned RU/international normalization, all ingress/read/write consumers, operational read-only preflight, idempotent backfill, shadow verification, all-writer cutover и rollback/index-retirement gate. Shared identifiers — только manual review; auto-merge запрещён.

#### Стоп-факторы

- KEY OS остаётся `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.
- Ни один merge не разрешает production deployment, production migration, real client PII или CRM route mounting.
- D-03 native employee-account model is approved; credential lifecycle and environment-specific D-04 deployment values remain gated. First-slice D-05 actions are owner-approved and source-integrated; broader permissions remain deny-by-default.
- CI подтверждает только конкретный commit SHA и выполненные jobs, не production readiness.
- Synthetic callbacks и spikes не являются owner-approved policies или production implementations.


### 11.11 Owner approval of D-03 / D-04 / D-05 first-slice security policy (2026-11-01)

The owner explicitly accepted the consolidated decision package recorded in Issue #46 and confirmed the task transition and recipient decisions in Issues #47 and #48.

**D-03 approved:** native KEY OS employee accounts; immutable assigned username; administrator provisioning + one-time employee activation; Argon2id with deployment-hardware benchmark; recommended minimum passphrase length 12 and common/compromised-password block; MFA deferred for every role in the first slice; admin-triggered reset without administrator visibility of final password; offboarding revokes all sessions. Exact abuse-control thresholds and numeric idle/absolute session durations remain open.

**D-04 approved:** canonical `authMethod=server-session`; no assurance metadata in first slice; `__Host-key_os_session` cookie with Secure, HttpOnly, Path=/, SameSite=Lax and no Domain; exact configured Origin allowlist + session-bound synchronizer CSRF token + JSON content-type validation; no implicit proxy trust or proxy-supplied identity. Actual allowed Origin values and TLS/proxy topology remain environment-specific gates.

**D-05 approved first-slice actions:** explicit agent assigned-lead read and manager agency-wide lead read; agent-only interaction + self-assigned follow-up on a currently assigned lead; current task assignee only may complete/cancel an open task, with completed/cancelled terminal in ordinary commands. Manager-only lead assignment/reassignment remains under its prior business approval; each open task recipient is selected individually and atomically, and recipient must be an active agent. Contact/task read visibility retains its separate D-08/D-07 decision provenance and is not a blanket D-05 grant.

**Implementation is not yet complete.** Numeric session lifetimes, exact origin values, real TLS/proxy topology, password-hash parameters after benchmark, login abuse thresholds and remaining operational release gates are still open. Do not mount CRM routes or change `INTERNAL_ONLY / NOT PRODUCTION APPROVED` until the actual HTTP boundary, named permission wiring, locked repository invariants, PostgreSQL acceptance and end-to-end security tests pass.

### 11.12 Owner-approved security policy implementation update (2026-11-01)

**Current main:** `4d7b6b9859cad297de495b11d5cba14a157a37e7`.

- **PR #89 — merged** (`dac80bcccc3465f377f65cbafb1c00aca5d6f99e`): records the owner's D-03/D-04/D-05 decisions, reconciles the first-slice permission matrix, approves the task terminal-state graph and active-agent-only handoff recipients.
- **PR #90 — merged** (`4d7b6b9859cad297de495b11d5cba14a157a37e7`): canonical principal label is now `server-session`; explicit least-privilege first-slice action-role map and task transition predicate are in candidate code; a dependency-injected exact-Origin / JSON / session-bound CSRF verifier was added; request-integrity dependency outage remains 503.
- The isolated PostgreSQL session proof now uses `__Host-key_os_session`, stores only session and CSRF token hashes, requires an explicit idle-timeout configuration, slides idle expiry without exceeding absolute expiry, and rejects revoked/expired/inactive-user sessions.
- PR #90 head CI [#41310270446](https://github.com/nivsuvorov-wq/Agency/actions/runs/41310270446) passed 12/12 jobs; post-merge main CI [#41310424268](https://github.com/nivsuvorov-wq/Agency/actions/runs/41310424268) passed 12/12 jobs across Node 22.23.4, 24.x and 26.x, including both disposable PostgreSQL 16 suites and the session resolver PostgreSQL 16 suite.

**Still not implemented / still blocked:**
- No credential provisioning/login/password verification or Argon2id dependency/schema yet.
- No session issuance, rotation, logout/revoke-all HTTP endpoint or cookie-setting response.
- No real allowed-Origin values, live CSRF/session-store wiring, TLS termination or reverse-proxy topology.
- No numeric idle/absolute expiry values; the resolver requires a deployment-supplied idle timeout and does not choose one.
- MFA enrollment/recovery is deferred for every role in the first slice and is not a login prerequisite.
- The approved task transition predicate is not wired into active HTTP/server composition; shared task-version increment and handoff concurrency contract remain open.
- CRM routes remain unmounted. Release remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

These changes establish policy and testable primitives only; passing CI is not production security acceptance.

### 11.13 Actual HTTP boundary and shared task-version implementation (2026-11-01)

**Current main:** `f11da0c85d00d27b5e87c3290b2ba10cc8e49d5b`.

- **PR #92 — merged** (`3ea4afa5ecf76f64b264992a11948003dba9429d`): introduced an optional CRM handler injection seam in `http-server.mjs` for actual loopback HTTP acceptance. The active `server.mjs` still supplies no CRM handler; default CRM paths remain generic 404. Acceptance covers a positive authenticated agent task-complete request, trusted principal over forged identity headers/body, exact HTTPS Origin + session-bound CSRF, rejection before authorization/writes, manager mutation denial, invalid-session 401 and default-unmounted 404. PR CI #41311089950 passed 12/12; post-merge main CI #41311230667 passed 12/12.
- **PR #93 — merged** (`f11da0c85d00d27b5e87c3290b2ba10cc8e49d5b`): migration `010_task_assignment_version.sql` adds the shared task `assignment_version`; status mutation now locks and compare-and-increments the version, includes before/after version in audit, and atomically rolls back status + version on audit failure. The owner-approved hard graph is enforced in the repository itself: agent-only `open → completed` / `open → cancelled`; terminal reopen/cross-transition is rejected even if an injected policy callback is permissive. Same-state retry remains a no-op.
- PR #93 CI #41311906917 passed 12/12 jobs across Node 22/24/26 and disposable PostgreSQL 16; canonical Event Core/contact/assignment proof workflow #41311906985 passed. Post-merge main CI #41312030758 passed 12/12; canonical Event Core/contact/assignment workflow #41312030913 passed.
- **Meaning of `assignment_version`:** the field name is retained for compatibility with the isolated handoff proof. Its canonical semantics now cover all task mutations that can change handoff eligibility, assignment or lifecycle. A status update invalidates an older handoff preview even if another later operation could otherwise restore a prior visible state.

**Updated gate status:**
- D-01 backend ownership, D-03 account model, D-04 principal/cookie/CSRF design, D-05 first-slice role/action decisions, task transition graph and active-agent-only handoff recipient policy are owner-decided.
- Actual positive/negative HTTP acceptance exists through an injected test handler, but the active server still has no CRM handler, employee login, session cookie issuance or live CSRF/session-store wiring.
- Shared task version + status increment are implemented; the manager lead assignment/handoff command is still not ported into Event Core.
- The external consumer inventory for legacy `responsible_id` remains unavailable; preserve the legacy column unchanged. Assignment idempotency receipt scope/retention still needs explicit closure before porting the manager command.
- Credential provisioning, Argon2id implementation/benchmark, MFA enrollment/recovery, session issuance/rotation/logout, numeric idle/absolute lifetimes, abuse thresholds, real Origin values and TLS/proxy topology remain incomplete.
- OWASP review identified a material password-minimum correction because agents are not MFA-enforced in the first slice: recommended 15 characters for agents without MFA and 12 for managers/admins with mandatory MFA, plus a maximum of at least 64 and no silent truncation. This correction is recorded on Issue #46 but is **not owner-approved**; do not implement the credential policy until resolved.
- CRM routes remain unmounted. No production migration or client PII was used. Release remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

**Next safe sequence:** (1) resolve the password-policy correction before credential implementation; (2) close manager-command idempotency semantics/retention and verify the external `responsible_id` consumers; (3) port the isolated assignment/handoff repository into Event Core with active-agent recipient revalidation and the common lock order; (4) complete account/session lifecycle and environment-specific boundary checks; (5) only then run full mounted-route acceptance review.

### 11.14 Unified CRM + Finance foundation in canonical Event Core (2026-11-01)

**Current main after this milestone:** `bd81647eb8774ba4ee655dc365df514795b5fe43`.

- **PR #119 — merged** (`54355cae9c8758bfdf1bd69089d40e1d83b98427`): first guarded canonical CRM deal-creation command. A booking is a separate immutable deal linked to the canonical lead/contact and booking agent; it uses an explicit fail-closed authorization policy, transactional idempotency and shared audit. No route is mounted.
- **PR #120 — merged** (`d169088953d217e12795a259597a4ec52b51dcae`): migration `012_finance_core.sql` adds commission basis, expense/obligation and actual cash-movement tables in the same Event Core PostgreSQL database. All reference canonical CRM deal/user IDs; finance writes append to the existing audit ledger. Movement facts are immutable except for one-way evidence-backed reconciliation; reversals are linked and amount-bounded.
- **PR #121 — merged** (`0aa07371b2893c3991e3161b6235b1409b3e44a5`): fail-closed Finance commands for commission basis, expenses, cash movements and reconciliation. Four explicit host authorization policies are required. Expense settlement is derived from cash movements; an expense cannot be manually marked paid. No route/server wiring.
- **PR #122 — merged** (`bd81647eb8774ba4ee655dc365df514795b5fe43`): read-only repeatable-read Finance views for operational overview, deal-linked financial history and unreconciled movement queue. Read access requires explicit host policies. Overview deliberately does not claim cash balance, statutory P&L or tax values.
- PR #120 PostgreSQL 16 acceptance initially caught a deal truncate test that conflicted with new foreign keys; the test was corrected to exercise the trigger with `TRUNCATE ... CASCADE`. A later review also removed the manually writable `paid` expense status because it could contradict the cash ledger. PR #120 CI passed 12/12; PR #121 CI passed 12/12 after correcting decimal/date regexes and array-value idempotency comparison; PR #122 CI passed 12/12. All three include PostgreSQL 16 acceptance across Node 22.23.4, 24 and 26.
- The migration and modules remain under the dated integration-candidate source tree. They are **not production-applied**, not mounted to HTTP routes and not connected to the browser UI. No real client/bank data was used.

**Architecture outcome:** CRM and Finance now share one canonical Event Core persistence owner and IDs. This is the first coherent data/write/read foundation, not yet a working user-facing unified cockpit.

**Still blocked / not implemented:**
- Active trusted employee session/login lifecycle, production CSRF/origin wiring, complete resource authorization and audited role policies. Existing CRM routes remain unmounted; Finance routes must remain unmounted too.
- Finance commands/read models are not composed into `server.mjs`; no HTTP contract or browser UI integration exists.
- No controlled document storage or evidence upload; `evidence_ref` values are references only.
- No opening cash balance/account model, paired internal-transfer command, bank import/reconciliation workflow, or cash-balance read model.
- No agent compensation calculation/payout liability command. Existing policy specification remains separate from cash movement facts.
- No approved accounting/tax methodology, statutory P&L, FX conversion, or marketing ROI.
- No deployment/backup/restore/release approval; repository remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

**Next safe sequence:** (1) close trusted principal/session, CSRF and named Finance/CRM read-write authorization gates; (2) define the minimum protected evidence-document reference contract and reconciliation workflow; (3) add an opening-balance/account model and paired internal-transfer command before displaying cash balances; (4) connect the Finance read model to a CFO tab inside the existing Local Admin shell only after the same authenticated Event Core API boundary is approved; (5) implement the approved agent-compensation calculation as a separate derived command/read model with manual review gates; (6) only then conduct a synthetic-data end-to-end pilot. Do not activate production routes or migrations as part of this candidate milestone.


### 11.15 Employee session and credential lifecycle foundation (2026-11-01)

**Current main:** `6e1fc43697a61374532ff393b6dfcf9f80afd1d0`. This section supersedes earlier 11.13 statements that described D-03 identity and session implementation as wholly incomplete; protected HTTP wiring remains blocked.

- **PR #124 — merged** (`d8a394d8c816b1cdca37cc80b95839d7c3d7ebc3`): migration `013_employee_sessions.sql` and `src/auth-session-store.mjs` add canonical Event Core opaque sessions. Only SHA-256 hashes of session/CSRF tokens are stored. Session issue, resolve, CSRF lookup, rotation, logout and policy-gated revoke-all append to the shared audit ledger. Idle/absolute expiry are required configuration; numeric values remain open. No server or route wiring.
- **PR #125 — merged** (`6e1fc43697a61374532ff393b6dfcf9f80afd1d0`): migration `014_employee_credentials.sql` and `src/employee-credential-repository.mjs` add immutable assigned usernames, optional work email, admin-provisioned accounts, one-time activation/reset tokens, employee-set password activation/reset and offboarding. Only one-way token hashes are stored. Reset/deactivation revoke sessions; deactivation also revokes outstanding tokens. Credential/token changes append to the shared audit ledger.
- PR #125 CI passed 12/12 jobs across Node 22.23.4, 24 and 26, including Event Core PostgreSQL 16 acceptance. The compatibility audit passed. PostgreSQL tests use an injected test hasher returning a PHC-shaped string; they do **not** prove a real Argon2 implementation or benchmark production parameters.
- Password hashing and password policy are mandatory injected dependencies. The Argon2id package/provider, cost parameters and minimum length are not selected in runtime. The 2026-12-12 owner decision sets a 12-character minimum for every role; MFA is deferred for all roles in the first slice.
- The employee/session modules are not composed into active `server.mjs`. No login/password verification endpoint, cookie response middleware, token delivery provider, TOTP MFA, shared login rate limiter, numeric session lifetimes, real Origin/TLS/proxy configuration or protected HTTP route is enabled.
- MFA is deferred for all roles; access to real CRM data remains blocked by the separate session, authorization, privacy and production release gates. Migrations 013/014 are not production-applied. Release remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

**Next safe sequence:** (1) select and pin a maintained Argon2id provider and benchmark on the actual deployment host; (2) resolve the password-length policy conflict; (3) implement and test password verification, login abuse controls, MFA and one-time token delivery; (4) close numeric session lifetime and actual TLS/Origin/proxy configuration; (5) compose the principal/session/CSRF/authorization chain into Event Core and test through the actual HTTP server; (6) only then consider mounting CRM and Finance routes. Do not use test-only hash adapters in a deployed environment.


### 11.16 Current Event Core login/CRM source integration and MFA disposition (2026-12-13)

This addendum supersedes earlier historical snapshots in this file that state login/CRM routes are unmounted or that managers/admins require MFA:

- The active candidate `server.mjs` now composes employee login and first-slice CRM runtimes over the canonical PostgreSQL pool and injects login, MFA-seam and CRM handlers into `createKeyHttpServer()`. This source mounting is explicitly authorized by the owner on 2026-12-13 for the INTERNAL_ONLY candidate.
- MFA is deferred for every role. Successful password verification creates the normal opaque server-side session for agent, manager, admin and operations. Login ignores legacy MFA state and does not issue enrollment or TOTP challenges.
- `employee-login-runtime.mjs` does not initialize MFA storage, challenge, TOTP or key-provider modules. The reserved MFA handler returns `404 { error: 'mfa_deferred' }`; MFA environment variables are not startup requirements. MFA is not an enabled/operational feature in this release.
- The password-login service tests cover all four roles with both null and legacy `enabled` MFA state. Runtime acceptance asserts the disabled MFA route; runtime-config tests use no MFA variables. These are test specifications, not executed results.
- No local test runner, CI, PostgreSQL, actual-server HTTP/browser, deployment or network acceptance was run for these changes. GitHub Actions monthly quota remains exhausted.
- No production exposure, real client data, production migration or release is authorized. `INTERNAL_ONLY / NOT PRODUCTION APPROVED` remains in force.


### 2026-12-13 — Event Core HTTP/PostgreSQL acceptance harness

The mounted internal Event Core candidate now has an authored end-to-end acceptance helper
(`tests/event-core-http-postgres-acceptance.mjs`) invoked by the existing disposable-PostgreSQL
acceptance harness. It exercises the real Node HTTP server, password login/session runtime, CRM
runtime, role/record scopes, manager lead assignment, agent interaction/task lifecycle, CSRF/Origin
denials and audit request IDs. CRM requests now receive a server-generated request UUID so task
status audit events are attributable.

This is **AUTHORED / NOT_RUN**: no local test, real PostgreSQL, HTTP, browser or CI execution has
occurred for this follow-up. Run only through the guarded `npm run test:postgres:safe` flow against
the dedicated disposable PostgreSQL 16 database. CI remains unavailable due to the exhausted
monthly GitHub Actions quota. The candidate remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.


### 2026-12-13 — PostgreSQL acceptance target guard hardened

The acceptance harness now independently enforces the disposable PostgreSQL target, even
when invoked directly. The safe runner and harness share a live check for exact database/user,
PostgreSQL 16, loopback URL plus loopback/RFC1918-private TCP server and client addresses (including the documented Docker bridge), empty public schema objects (relations, routines, types,
extensions), and absence of stale `keyos_it_*` schemas. Both npm PostgreSQL scripts use the
same guarded runner. Unit tests for the live guard were added.

Schema lifecycle review confirms the suite creates random per-run schemas, applies migrations
with a schema-scoped search path, and drops only schemas recorded as created by that run.
A cleanup failure is non-zero and leaves stale schemas that block the next run pending manual
inspection.

**AUTHORED / NOT RUN:** no Node test or PostgreSQL acceptance command was executed. No DB
was contacted or changed. CI remains unavailable due to exhausted monthly Actions quota.
Production remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

### 2026-12-13 — interaction/reassignment concurrency acceptance authored

The canonical PostgreSQL acceptance helper `assertCrmInteractionReassignmentRace()` now exercises both lock orders with the actual Event Core interaction and manager-assignment repositories. Test-only advisory-lock trigger barriers establish deterministic ordering:

- Manager reassignment first: the former owner's waiting interaction fails its locked ownership recheck and writes no interaction, follow-up task or audit.
- Agent interaction first: interaction + follow-up + both audit events commit; the waiting manager command detects the newly changed exact open-task set and conflicts. The lead remains with the original agent until the manager refreshes the preview and explicitly hands off the new task.

Fixtures use distinct contact identities and a real manager principal with the owner-approved active-agent recipient policy. These PostgreSQL acceptance cases are **AUTHORED / NOT RUN**. No DB, Node runner, actual HTTP, browser or CI acceptance was executed. CI quota remains exhausted. No production data/migrations were touched; release remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

### 2026-12-13 — CRM interaction idempotency acceptance authored

The canonical PostgreSQL acceptance helper `assertCrmInteractionTaskAtomicity()` now specifies three distinct retry cases:

- **Concurrent identical submissions:** deterministic trigger/advisory-lock barrier proves the second command waits behind the first command-key lock, then returns the same interaction/task IDs. Assertions require one interaction, one follow-up task and exactly two audit events.
- **Lost-response retry:** after commit, a second call with the same stable key and unchanged payload returns the original IDs as a duplicate, without appending audit events.
- **Changed-payload reuse:** the same actor/key with a changed outcome returns `KEY_CRM_IDEMPOTENCY_CONFLICT`; postconditions assert the original one interaction, one task and two audit events remain unchanged.

Existing incomplete-audit and audit-failure rollback specifications remain. These cases are **AUTHORED / NOT RUN**; no PostgreSQL, Node test runner, live HTTP, browser or CI acceptance was performed. CI quota remains exhausted. No database or production data was touched. Release remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.


### 2026-12-13 — CRM history integrity migration 020 authored

The maintained Event Core candidate already applies migration 009 for composite contact/lead consistency. A further static review found that `key_task_assignments.task_id` and `lead_id` were independently valid FKs, so the history row could name a lead different from the referenced task.

Added migration `020_crm_history_integrity.sql` and identifier-only preflight `020_crm_history_integrity_preflight.sql`:
- composite task/lead FK for task-assignment history;
- interaction/task composite lead/contact FKs changed from `ON DELETE SET NULL` to `ON DELETE RESTRICT`;
- removal of the older single-column lead FKs that performed nullification;
- no new archive state or route.

This prevents hard deletion from silently detaching an interaction or leaving an open task as a hidden standalone row. Contact deletion remains restricted by existing references. The current slice has **no archive lifecycle**; any future archive command must be a separate soft-state operation with an explicit open-task policy.

The guarded PostgreSQL acceptance harness now applies migration 020 twice and includes direct-SQL mismatch, delete-restriction and isolated preflight-rollback specifications. These are **AUTHORED / NOT RUN**. No Node test, PostgreSQL, HTTP, browser or CI run was performed. No production data was contacted or changed. CI quota remains exhausted. Status: `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.


### 2026-12-13 — Lead lifecycle contract drafted; implementation deliberately gated

A source audit confirmed four distinct lead lifecycle dimensions:
- operational `key_leads.status` (current manual-create allowlist: `new`, `in_progress`, `qualified`, `closed`);
- qualification `qualification_status` (schema default `pending`) and `disqualification_reason`;
- commercial outcome, whose `won` milestone is tied to manager-confirmed signed contract in the deal lifecycle, not booking or lead status;
- archive state, for which no canonical field/command is implemented in this slice.

Created `docs/architecture/KEY_OS_LEAD_LIFECYCLE_CONTRACT_DRAFT_2026-12-13.md`. It defines candidate qualification commands, transactional/audit/idempotency requirements, status/qualification/outcome/archive separation, and the owner decisions needed before implementation. The roadmap's §6T and `docs/INDEX.md` link to the draft.

No lifecycle mutation route, action permission, UI control, state constraint or archive migration was added. The candidate transition graph, meaning of operational `closed`, qualification correction policy, open-task behavior during archive and restore rules remain owner decisions. Existing `assignment_version` is not repurposed as a general lifecycle version.

A static review also caught a malformed PL/pgSQL dollar delimiter in the just-authored migration 020; corrected the DO block and re-fetched the file to verify it now opens/closes with `$$`. This is source-level correction only, not a SQL execution result.

No Node tests, PostgreSQL, HTTP, browser or CI acceptance was run. CI quota remains exhausted. No production database/data was contacted or changed. Status remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.


### 2026-12-13 — Owner approves lead lifecycle semantic separation

The owner approved the conceptual lifecycle model recorded in `KEY_OS_LEAD_LIFECYCLE_CONTRACT_DRAFT_2026-12-13.md`:
- `closed` means agency work on the lead is finished, regardless of commercial result;
- `won` / `lost` are commercial outcomes in the canonical deal lifecycle, not lead operational statuses;
- `disqualified` is a qualification result, not a synonym for `closed` or `lost`;
- `archived` is a separate soft-state that preserves history, not a delete/status shortcut.

The roadmap and lifecycle contract now reflect this owner decision. Detailed operational transitions, legacy `status='qualified'` compatibility/migration, qualification permissions/corrections, loss reasons/evidence, archive open-task policy, visibility and restore behavior remain unresolved. No lifecycle migration, route, UI, action permission or workflow trigger was added. Existing `assignment_version` remains scoped to assignment/handoff concurrency.

This is an owner-approved semantic decision, not implementation or production authorization. No Node tests, PostgreSQL, HTTP, browser or CI acceptance was run. CI quota remains exhausted; no production database/data was contacted or changed. Status remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.


## 12. Lead lifecycle transition and compatibility review (2026-12-13)

Reviewed the current lead schema, manual lead creation repository, CRM HTTP adapter, scoped lead reads and first-slice runtime. Confirmed that `status` and `qualification_status` are separate persisted dimensions. The current manual-create path accepts caller-supplied `new`, `in_progress`, `qualified`, or `closed`, which can bypass any future transition graph. No dedicated lifecycle mutation command, named lifecycle action permission or `lifecycle_version` exists in the reviewed runtime.

A design-only recommendation is recorded in `KEY_OS_LEAD_LIFECYCLE_CONTRACT_DRAFT_2026-12-13.md`: minimal operational graph `new → in_progress → closed`, manager-only reopen with reason, and no new operational use of `qualified`. Existing `status='qualified'` rows must remain unchanged until a row-count/data-consumer inventory supports a safe mapping. New lead creation should default to `new` and must not accept an arbitrary operational status once the command is implemented.

**Status:** DESIGN REVIEW RECORDED / NOT OWNER-APPROVED FOR IMPLEMENTATION. No source, schema, permission, UI or data changes were made. No tests or CI were run for this documentation-only update. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## 13. Lead qualification model review (2026-12-13)

Confirmed from source and roadmap: `key_leads.qualification_status` defaults to `pending`; `disqualification_reason` exists; scoped lead reads expose both fields. The manual lead create path does not set qualification, the manager lead update payload does not allow qualification fields, and the Local Admin workspace has no qualification control. No qualification mutation command or qualification-decision audit event is implemented in the reviewed first-slice runtime.

Added a design-only proposal to the lead lifecycle contract:
- minimal qualification states `pending / qualified / disqualified`, independent from operational work status and commercial deal outcome;
- evidence-based, request-type-aware checklist;
- closed disqualification reason taxonomy, with no-response and opt-out explicitly kept separate;
- manager-reviewed corrections/requalification;
- transactional, idempotent, append-only qualification decision history and a dedicated version;
- explicit owner decisions required before any implementation.

**Status:** DESIGN REVIEW RECORDED / NOT OWNER-APPROVED. No source, schema, permission, UI or data changes were made. No tests or CI were run for this documentation-only update. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## 14. First-release lead request-type scope proposal (2026-12-13)

Recommended first-release scope for the 10-person agency: buyer-side purchase (new-build and secondary market) plus owner-side sale. Investment acquisition is treated as a purchase intent attribute rather than a separate pipeline. Rental/tenant-landlord workflow is deferred because it needs distinct supply, viewing, response and contract operations. Out-of-scope rental requests must not be automatically disqualified; keep pending and route for manager review/referral under a separately approved disposition.

Request-type-specific qualification prompts are documented in the lifecycle contract. Existing `interest_type` / `interest` fields must not be repurposed or constrained until a compatibility inventory is complete.

**Status:** RECOMMENDATION / OWNER CONFIRMATION REQUIRED. No source, schema, action policy, UI or data migration changes. No tests or CI run. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


### 2026-12-13 — Owner approves first-release lead request types

Owner approved the first-release business scope: purchase requests (new-build and secondary market) and owner-side sale requests. Investment acquisition is an intent/subtype within purchase, not a separate pipeline. Rental tenant/landlord workflows are deferred; rental enquiries must not be automatically disqualified solely due to the deferred workflow and remain pending for manager review/referral under a future explicit policy.

This is business-scope approval only. It does not authorize qualification schema, data mapping/backfill, checklist enforcement, reason-code taxonomy, actor permissions, API, action grants or UI. Existing `interest_type` / `interest` values require inventory before any mapping. No source, schema or data changes were made. No tests or CI run. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## 15. Existing lead request-field compatibility inventory (2026-12-13)

Static review of `001_init.sql`, `manual-lead-repository.mjs`, `adapter.mjs`, external ingress `repository.mjs`, and `lead-scope-repository.mjs` confirms there is no dedicated request-direction field. Existing `interest_type` / `interest` are carried through manual and external ingestion and are used for narrower enquiry topics (including `interest_type='price'` in an existing integration example). They must not be repurposed as buyer/seller direction.

Recommended future representation: a separate `request_type` field for `purchase` / `sale`, preserving current interest fields. Investment intent should be a separate optional subtype/intent under purchase after its contract is defined. Existing external submissions without a reliable request type remain unresolved; do not infer from free text, interest type, property code or campaign. Historical rows must not be guessed/backfilled. Actual distinct-value counts require a guarded disposable PostgreSQL inventory and have not been obtained.

**Status:** STATIC SOURCE INVENTORY COMPLETE / IMPLEMENTATION DESIGN PENDING. No code, schema, API, UI, permissions or data changed. No tests/CI/PostgreSQL run. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## 16. Lead request data contract design (2026-12-13)

Static review also inspected the current Local Admin manual lead form. It has a free-text “Тип интереса” input whose placeholder combines purchase/sale/rent; the manual API persists this as `interest_type`. This is semantically incorrect for the owner-approved request-type model and includes rental as if it were an active first-release type.

A separate data-contract draft now proposes `request_type` (`purchase` / `sale`), preserves `interest_type` / `interest` as narrower enquiry topic and free-text, keeps legacy/unverified provider submissions unresolved, and defines optional type-specific details plus a purchase-purpose subtype. It includes a nullable additive migration plan, manual-create and webhook payload examples, UI guidance, rollout sequence and acceptance criteria.

**No implementation is authorized yet.** Physical field names, exact investment-purpose values, detail allowlists, provider mapping, API/UI and migration require separate approval. No code/schema/API/UI/data changed. No tests, PostgreSQL or CI run. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## 17. Real-estate property/request domain matrix (2026-12-13)

A new domain matrix compares the existing developer/project/property catalogue, buyer requirement profile and Buyer Matching v2 evaluator. It distinguishes buyer requirements from seller-owned property intake and from owned inventory, publication listing, partner inventory and parser/comparable.

Current matching can evaluate city, RUB budget, rooms and area; district remains unknown and property type, payment methods, mortgage preference and desired move-in are unsupported by current canonical property evidence. The current property catalogue requires a project and therefore must not be used as a general seller-owned property record.

Recommendation: separate progressive buyer and seller intake. Seller first-release handling is lead intake + qualification and basic property facts only; full owned-property mandate/management and per-channel publication remain separate future contexts. No schema/API/UI/source changes approved by this review. Topnlab field-level schema was not directly inspected; only documented domain distinctions were applied.

See `KEY_OS_REAL_ESTATE_REQUEST_AND_PROPERTY_DOMAIN_MATRIX_2026-12-13.md`.


## 18. Owner clarification — agency supply and request boundary (2026-12-13)

Owner clarified: the agency works with developers. Correct product flow is buyer lead → contact → buyer requirements → developer/project/unit catalogue → matching/shortlist → showing → booking → deal → signed contract → commission.

The first-release request type is purchase only. Seller/owner-side sale intake, seller-owned property, owner mandates, secondary-market workflow and Avito owner listings are out of scope and must not appear in schema/API/UI/roadmap. Investment is a purchase purpose. Rental is deferred and not to be silently relabelled as purchase. The earlier sale/secondary-market scope in the lead request contract and property matrix is superseded and corrected.

Corrected documents: `KEY_OS_LEAD_REQUEST_DATA_CONTRACT_DRAFT_2026-12-13.md` and `KEY_OS_REAL_ESTATE_REQUEST_AND_PROPERTY_DOMAIN_MATRIX_2026-12-13.md`. This is a business-scope correction; no source, schema, migration, API or UI changed. No tests/DB/browser/CI acceptance. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## 19. Buyer-to-commission process contract (2026-12-13)

Added `docs/operations/KEY_OS_BUYER_JOURNEY_TO_COMMISSION_E2E_CONTRACT_2026-12-13.md`, connecting buyer intake through developer inventory, matching, showing, booking, signed contract, commission basis, actual receipt, reconciliation and agent payout. It preserves the buyer-only/developer-inventory boundary, the one-deal-per-confirmed-booking model, signed-contract `won`, and the distinction between expected commission and cash received. Booking confirmation does not require a separate uploaded link/document; finance commission basis still requires verified terms/evidence. Documentation only; no source/schema/API/UI/finance calculation changed and no acceptance tests were run.


## 20. Buyer journey traceability matrix (2026-12-13)

Added `docs/audits/KEY_OS_BUYER_TO_COMMISSION_TRACEABILITY_MATRIX_2026-12-13.md`. It maps all 14 buyer-to-commission steps to canonical modules/data owners, operational owners, required writes, dependencies, current source status and missing acceptance. The matrix explicitly distinguishes the main-integrated CRM and matching baseline from the donor-only/open-PR #151 showing refinements; it also records Finance Core as present but only partially accepted. It distinguishes source presence from runtime acceptance and records the corrected developer-owned inventory/booking boundary, signed-contract milestone, and independent Finance Core operations.

The matrix is a reconciliation of existing source/audit evidence, not a fresh execution. It does not authorize code/schema/API/UI/permission or finance-policy changes. CI quota remains exhausted; no tests, PostgreSQL, browser, deployment or production-data acceptance were run. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## 21. Buyer-to-commission acceptance execution plan (2026-12-13)

Added `docs/audits/KEY_OS_BUYER_TO_COMMISSION_ACCEPTANCE_EXECUTION_PLAN_2026-12-13.md`. It sequences acceptance from AP-00 provenance freeze and AP-01 database/migrations through CRM, catalogue/matching, showing, booking/deal, Finance Core, browser E2E and operational rehearsal. The immediate next slice is AP-00 only. This is documentation-only; no source, schema, migration, API, UI, permission or finance-policy change was made. No CI/DB/browser/deployment acceptance was run. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## 22. AP-00 baseline freeze and migration blocker (2026-12-13)

AP-00 static source review is recorded in `docs/audits/KEY_OS_AP00_BASELINE_PROVENANCE_FREEZE_2026-12-13.md`. The frozen main HEAD is `8b287a5b06002e3e1d3d249955182b2cf49341cc`.

The review confirms PR #163/#164 are ancestors of main and contribute the internal Event Core CRM/auth candidate runtime. It also corrects the buyer-domain status: dedicated developer catalogue, Buyer Matching v2, deal lifecycle and showing/property-link repositories are not present in the inspected main paths. Main has deal and Finance persistence primitives, but no mounted deal HTTP/lifecycle or Finance HTTP/UI workflow. Local Admin still defaults to local JSON and a full CRM API bridge is not established by the current main server source.

**AP-01 BLOCKER:** main contains `020_crm_history_integrity.sql`; PR #168 proposes `020_real_estate_catalog.sql` and a registry that omits main's 020. Do not apply or import that registry/migration as written. A unique migration registry and explicit dependency plan must be reviewed before disposable PostgreSQL acceptance. AP-00 is static only; no tests, DB, browser or deployment acceptance were run. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## 23. AP-01 migration registry design proposal (2026-12-13)

AP-01 preparation created `docs/audits/KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md`. It inventories the current main SQL directory with exact Git blob SHAs at planning HEAD `e2d0af977bd4e9735fad2c7fb65dc56a346029a3`, preserves main 020, records selected donor migration provenance, and proposes a bounded 021–040 Phase A sequence. This is a static proposal only; proposed IDs are not committed SQL filenames or an executable runner allowlist.

New blockers identified: the Phase2 Buyer Matching repository, Calendar repository and Showing Feedback repository read `key_properties.status`, while the selected PR #168 catalogue schema records developer-sourced `external_availability` and source/check timestamps without a property `status` column. All three read paths must be reconciled before source integration. A purchase-only `request_type` migration is also required, with ambiguous legacy records left unresolved. The booking command records developer confirmation but must not mutate developer stock; signed-contract evidence remains optional, with manager confirmation and `signed_at` required. Generic workflow engine, scheduler and Finance Agent migrations are excluded from Phase A.

AP-01 is **PREPARATION IN PROGRESS / EXECUTION BLOCKED**. Applied migration history is unknown; no disposable PostgreSQL environment or executed migration tests are available. No SQL, source, API, UI, permissions or finance policy was changed. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


### AP-01 additional static DDL findings

The deeper migration review recorded further design gates in `KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md`: attachment and calendar idempotency donor migrations lack explicit transaction wrappers; calendar event schema has separate lead/contact FKs without a composite pair guarantee; showing feedback's actor/time-window checks currently rely on repository logic rather than equivalent DB guards; calendar idempotency has no truncate guard; Buyer Matching v2 uses JSONPath and therefore requires a pinned/tested PostgreSQL major version. These findings are static only. AP-01 remains preparation-only; no SQL changes or DB tests were performed.


### AP-01 source-contract reconciliation (2026-12-13)

Deeper static inspection has resolved the exact catalogue mismatch: PR #168's `key_properties` has **no `status` column**. Availability is `external_availability` plus `availability_checked_at`; `status` applies only to developer/project records. Donor Buyer Matching, Calendar and Showing Feedback contain property `p.status` reads/filters and must be adapted. The catalogue repository validates checked timestamps, but the selected SQL schema lacks matching CHECK constraints for availability and price timestamps. No numeric freshness window is approved; treat values as last-reported observations and require manual/developer reconfirmation before client-facing availability promises.

Calendar migration must enforce the existing main 009 lead/contact composite identity via `key_leads_lead_contact_uq`. Showing Feedback's agent ownership and showing-window checks are enforced in the repository and need direct-SQL boundary review/acceptance.

Main lead schema has no `request_type`, `request_details` or persisted `commercial_outcome`; manual ingress still accepts legacy interest fields and caller-supplied operational `status`. AP-01 migration design must be paired with AP-02 ingress/form/read-model changes; new supported requests are purchase-only and buyer-detail-only. Legacy unknown requests remain unresolved. The donor lifecycle's `contract_signed` event should yield a derived `won` read-model outcome; do not write `won` to operational lead status or add a duplicate writable outcome field without approval. `lost` remains deferred pending reason/evidence policy.

Historical roadmap/status statements that included seller-side `sale` or secondary-market requests are superseded by the later owner clarification and the corrected buyer-only request-data contract. They are provenance only, not current requirements.

No source, SQL, migration, API, UI or policy was changed. No tests or database execution occurred. AP-01 remains preparation-only / execution-blocked. INTERNAL_ONLY / NOT PRODUCTION APPROVED.


### AP-01 second-pass migration review (2026-12-13)

The exact donor SQL blobs for proposed migrations 021–040 were inspected against main foundations 001/003/005/009/011/020. The review found further required canonical rewrites/guards: 023 availability/price timestamp CHECK constraints; 025 guarded constraints plus property-requires-project consistency; 028 composite lead/contact FK; 033 and 035 TRUNCATE protection; 027 and 033 transaction wrapping; 026 lifecycle transition-graph boundary; 036 outbox event/entity preflight; 038 historical status preflight and explicit treatment of NOT VALID signed-evidence check. Migration 034 uses JSONPath and sets PostgreSQL minimum to 12 pending exact major pin. Migration 031 no-show recontact remains conditional, not yet approved as first-release scope.

The buyer requirement table in 024 currently accepts any lead; after 022, both API and database boundary must prevent profiles/shortlists for rental, unknown or unresolved leads. The purchase-only discriminator must be enforced beyond intake.

No SQL or runtime source was changed, no migration applied, and no PostgreSQL/CI test was run. AP-01 remains preparation-only / execution-blocked. INTERNAL_ONLY / NOT PRODUCTION APPROVED.

## 24. AP-01 migration runner boundary (2026-12-13)

A further source review distinguished the two migration mechanisms in the candidate tree:

- Event Core has a PostgreSQL 16 acceptance harness (server package scripts → run-postgres16-acceptance.mjs → tests/postgres-acceptance.mjs). The test file applies explicitly named SQL assets; it is not a manifest-backed migration runner and does not maintain a canonical applied-migration/checksum registry for Event Core.
- Local Admin has a separate draft migrator for apps/local-admin/docs/db/migrations. It uses advisory locking, per-file transactions and SHA-256 history, but it does not apply Event Core server/sql. Its runner checks only the internal opt-in flag and URL presence; host/database target validation exists in the separate acceptance wrapper, not before the runner's connection. Do not reuse it as an Event Core/deployment command without redesign and independent safety tests.
- Event Core's current acceptance target is PostgreSQL 16. AP-01 should use that exact major unless separately changed by an owner-approved architecture decision.

**New AP-01 blocker:** an Event Core-specific explicit immutable manifest/runner is required, with a pre-connection target guard, serialized execution, transactional migration+history/checksum, fail-closed handling of unknown/changed history, and separate fresh-install and known-baseline upgrade paths. The detailed static contract is in KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md §13.

No source, SQL, runner, API, UI, permissions or database was changed. No PostgreSQL/CI/API/browser tests were run. AP-01 remains PREPARATION IN PROGRESS / EXECUTION BLOCKED. INTERNAL_ONLY / NOT PRODUCTION APPROVED.
## 25. AP-01 owner-decision register (2026-12-13)

The AP-01 proposal §14 separates owner decisions from technical preflight requirements. Unresolved decisions: first-release scope for no-show recontact migration 031; DB-level enforcement of showing actor/end-time and deal transition graph; attachment actor FK/retention semantics; historical signed-evidence validation; availability freshness SLA; and project-only booking validity. Conservative defaults are recommendations only, not owner approvals. Until these are resolved or explicitly deferred, the 021–040 proposal remains DRAFT / NOT APPROVED.

No source/SQL/runner/database changes, no migration execution, and no PostgreSQL/CI/API/browser tests occurred. INTERNAL_ONLY / NOT PRODUCTION APPROVED.
## 26. AP-01 canonical migration source inventory (2026-12-13)

AP-01 proposal §15 now contains a 021–040 source identity inventory: exact donor refs and Git blob SHAs, custom 022, main foundation anchors 001/009/011, protected main 020, and dispositions for every slot. Required rewrites/hardening are 023, 025, 028, 033 and 035. Migration 031 is deferred from first-release allowlist pending owner decision. Git blob SHAs are provenance IDs, not SHA-256 migration checksums.

Inventory/provenance review is complete for this pass; executable manifest and migration allowlist are still DRAFT / NOT APPROVED. No SQL or runtime source was changed, no migration was applied, and no PostgreSQL/CI/API/browser tests were run. INTERNAL_ONLY / NOT PRODUCTION APPROVED.
## 27. AP-01 main migration prerequisite graph correction (2026-12-13)

The AP-01 static dependency graph was refined against actual main SQL. Relevant foundation order: 001 (contacts/leads/pgcrypto) → 003 (users/interactions/tasks) → 004 (responsible_user_id FK; requires 003) → 005 (audit events; header requires 003 + 004) → 009 (lead/contact composite integrity) → 011 (deals; insert audit trigger writes key_audit_events, so requires 003/005/009) → 020 (protected existing history-integrity migration).

The proposed 021–040 rows now explicitly identify these object dependencies. In particular 022 alters key_leads and does not need key_users; 023 does; 025 requires 005 + 011 + 023; 029 requires 005 + 021. See AP-01 proposal §§15.3–15.4.

This remains static source review. No SQL/runtime change, migration execution, PostgreSQL test or CI run occurred. AP-01 remains PREPARATION IN PROGRESS / EXECUTION BLOCKED; INTERNAL_ONLY / NOT PRODUCTION APPROVED.
## 28. AP-01 donor transaction and DDL idempotency review (2026-12-13)

Static review of the proposed donor SQL found 034_crm_attachments.sql and 074_calendar_event_command_idempotency.sql without explicit BEGIN/COMMIT; the other 17 donor files include explicit transaction boundaries. The future Event Core runner must own each migration transaction and atomically commit canonical DDL plus migration ID/SHA-256 history. Canonical SQL must not embed transaction-control statements; all donor wrappers must be removed before the runner executes them.

Additional gates: 025 adds unguarded unique/FK constraints and requires strict preflight plus ledger-controlled one-time application; 026 seeds lifecycle events for existing deals and requires existing-row/sequence collision preflight. Detailed inventory is in AP-01 proposal §15.5.

No SQL/runtime/runner changes, migration execution or PostgreSQL/CI tests occurred. AP-01 remains PREPARATION IN PROGRESS / EXECUTION BLOCKED; INTERNAL_ONLY / NOT PRODUCTION APPROVED.
## 29. AP-01 append-only/TRUNCATE boundary review (2026-12-13)

Static donor review identified missing TRUNCATE protection on append-only calendar command idempotency (slot 033 / donor 074) and showing property feedback (slot 035 / donor 063), even though UPDATE/DELETE are blocked. Canonical rewrites must add TRUNCATE guards and direct SQL refusal tests. Calendar event-property links (032 / donor 057) have an insert/showing guard but no complete mutation policy; calendar events (028 / donor 035) are operationally mutable and require app-role TRUNCATE denial and cascade tests, not an invented append-only contract. See AP-01 proposal §15.6.

No source/SQL/grant changes, migrations or PostgreSQL/CI tests occurred. AP-01 remains PREPARATION IN PROGRESS / EXECUTION BLOCKED; INTERNAL_ONLY / NOT PRODUCTION APPROVED.
## 30. AP-01 database role separation and least-privilege review (2026-12-13)

Static review of the inspected main foundation and selected donor SQL found no CREATE ROLE, GRANT, REVOKE or ALTER DEFAULT PRIVILEGES statements. The Event Core server entrypoint creates its application pool from one DATABASE_URL; a distinct migration credential is not evidenced in that composition. Effective deployment grants remain unknown; absence of grants in migrations does not prove default privileges are safe.

AP-01 now requires an explicit restricted migration role separate from a non-owner runtime role. The HTTP process must not receive migration credentials. Runtime role must not own business/audit tables, perform DDL, disable triggers, escalate privileges or TRUNCATE; append-only tables permit only required INSERT/SELECT. Acceptance must inspect effective/inherited/default privileges and run positive/negative probes with actual credentials. Detailed contract: AP-01 proposal §15.7.

No roles, grants, credentials, SQL or runtime source changed. No database or PostgreSQL acceptance ran. AP-01 remains PREPARATION IN PROGRESS / EXECUTION BLOCKED; INTERNAL_ONLY / NOT PRODUCTION APPROVED.


## 31. Current main source reconciliation — 2026-12-14

**Audited ref:** `main` at `b58277e42836f669461fa6c50ea3736522f10b89`. The recursive Git tree returned 905 tracked blobs without truncation. The machine-readable inventory is `KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json`; the authoritative capability/source/wiring map is `KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md`.

This update supersedes earlier main/donor classifications written before the recent integration commits. The preserved `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/` folder is not merely an external donor: its source is present in main. It contains 464 Event Core files and 72 Local Admin files. Event Core currently has 130 server source modules, 146 server test files and 100 SQL files (including deferred/preflight); the active migration manifest contains 001–023 only.

### Confirmed current source wiring

- Event Core `server.mjs` creates the canonical PostgreSQL pool, employee login runtime and first-slice CRM runtime; it passes employee login, MFA seam, CRM handler and voice transcription handler to the HTTP server.
- First-slice CRM composition mounts lead scope, CRM repository, assignment runtime, task/contact scopes, manager manual purchase intake, employee directory and developer catalogue repositories.
- Manual lead creation requires `requestType = purchase`; migration 022 adds a nullable discriminator and does not infer legacy rows.
- Developer → project → property catalogue source is mounted in Event Core and migration 023 is in the active manifest.
- Buyer matching, calendar/showing, deal lifecycle/document and Finance Core modules are present in the main source tree but are not all mounted into the current CRM HTTP composition. Their exact statuses and paths are in the current implementation catalog.
- Local Admin has an authenticated BFF proxy and CRM/catalogue UI source. A specific wiring gap remains: `apps/local-admin/src/server.mjs` does not include `/api/crm/catalog/*` in its `crmRoute` forwarding condition, although the proxy module allowlist and browser UI callsites include those paths. The catalogue UI is therefore not end-to-end connected through the current Local Admin server.
- Root CFO Cockpit UI/kernel/adapters remain a separate isolated financial surface, not a live Event Core ledger integration.

### Migration runner status

Event Core now has `src/migration-runner.mjs` and an explicit `server/sql/migrations.manifest.json` for 001–023. The runner requires separate migration credentials, explicit environment/database/role confirmation, advisory serialization, SHA-256 ledger verification and transactional DDL+ledger writes. It is not invoked on server startup. No PostgreSQL migration execution is claimed by this source reconciliation.

### Verification boundary

This was a static Git tree and source inspection. The automatic push trigger created 15 GitHub check jobs; all failed after approximately three seconds with empty step arrays and no assigned runner (`runner_name` empty). One job-log request returned `BlobNotFound` 404. This is not evidence that application tests ran and failed; no test step started. No manual CI rerun, current Node suite, PostgreSQL connection, browser E2E, deployment or production database access occurred. Product status remains `INTERNAL_ONLY`.


## 32. Correction to main inventory and automated checks — 2026-12-14

The documentation-only reconciliation commit added two tracked documentation files to the previously audited source baseline. The current repository inventory at the reconciliation point is **905 tracked files**, including **241 docs files**, 556 candidate files, 464 Event Core files, 72 Local Admin files, 130 Event Core server source modules, 146 Event Core server test files, 100 SQL files (including preflight/deferred), 7 workflow definitions plus the pull-request template. The active migration manifest remains 001–023.

The runtime source baseline remains commit `b58277e42836f669461fa6c50ea3736522f10b89`; the following commits in this documentation reconciliation did not change application source. The detailed file inventory and capability map are in `KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json` and `KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md`.

The documentation push automatically triggered 15 GitHub check jobs. All 15 were marked failed within approximately three seconds; each job reported no steps and no runner name. A job-log request returned `BlobNotFound` 404. Therefore this is classified as **CI infrastructure / runner-start failure with no application test evidence**, not as a code-test failure and not as a pass. No manual rerun was performed because the monthly Actions quota had previously been exhausted.

Static source inspection confirms the current catalog BFF gap: Local Admin `src/server.mjs` forwards only `/api/crm/me`, agents, leads and tasks; it omits `/api/crm/catalog/*`, although the BFF proxy allowlist and browser UI include catalog endpoints. The Event Core handler also explicitly returns 404 for `GET /api/crm/contacts`. These are concrete implementation gaps; no runtime behavior was tested.

No application source, SQL migration, database, secret, credential, deployment or production resource was changed or accessed by this documentation reconciliation.


## Current-main correction — migration manifest and product status — 2026-12-24

This addendum supersedes the older §32 snapshot where it differs from current main:

- The active Event Core manifest is `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/migrations.manifest.json`, blob `9656df2ba9514deec38ba4bfa5d6ba17945ec453`, and contains exactly migrations **001–025**, not 001–023.
- Current Event Core `server.mjs`, blob `92da6c7c5535bd75a90c0d3ae30365bcc936d84a`, composes employee login, the deferred-MFA seam and first-slice CRM runtime. The startup banner describes the product as internal and not production-ready; the old `INTERNAL_ONLY` wording in this document is historical, not the current repository visibility or product-status label.
- Current repository visibility is `PUBLIC`; product status is `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Public repository visibility does not authorize production deployment or real customer data.
- The active Release Control and current Implementation Catalog remain authoritative for feature wiring and acceptance. Source composition and a manifest-backed runner do not prove tests, migration application, browser acceptance, deployment or production readiness.

No application source, SQL, manifest, runtime configuration, policy or data was changed by this correction.

## 33. Current-main assignment and legacy assignee compatibility reconciliation — 2026-12-24

This addendum supersedes older §31–§32 snapshots and any earlier rows in this history that describe assignment schema/route as absent or imply that assignment writes the legacy field.

- Active migration manifest is 001–025. Migration 017 is active and creates lead/task assignment versions, append-only assignment history and idempotency command receipts.
- Current first-slice runtime composes `createLeadAssignmentRuntime`; Event Core `server.mjs` mounts the CRM handler. CRM HTTP provides manager assignment preview/command at `/api/crm/leads/:id/assignment`; Local Admin's BFF allowlist includes GET/POST for that path.
- The assignment command updates `responsible_user_id` and task `assigned_to`, writes assignment history, command receipt and audit rows in one transaction. It does not update `responsible_id` and does not append a workflow outbox event. The old schema-reconciliation statement that migration 017/assignment tables were missing is superseded.
- Targeted current-main source search under Event Core `server/src` and Local Admin `src` returned no `responsible_id` references. Migration 001 defines the legacy text field; migration 004 preflight reads it and migration 004 performs the one-time valid-UUID-to-user backfill into `responsible_user_id` while preserving the original field.
- Issue #45 remains OPEN. External BI, scheduled reports, spreadsheets, exports, warehouse, integrations, scripts, ad-hoc SQL and operator procedures have not been verified by their owners. Repository search is not sufficient to close this compatibility gate.

**Disposition:** current assignment source/schema/route = SOURCE PRESENT AND COMPOSED / ACCEPTANCE NOT ESTABLISHED; legacy field = PRESERVE UNCHANGED / EXTERNAL CONSUMER INVENTORY OPEN. No migration, route, test, database, production data or deployment operation was run.

## 34. Current-main contact identity and deduplication reconciliation — 2026-12-24 (G131)

- Canonical schema remains one phone/email per contact with global unique indexes. Active migration 007 aligns phone key generation with provider code's Russian 10/11-digit leading 7/8 rule; no universal/international normalization contract is approved. Email app matching trims/lowercases, while DB unique index lowercases without trimming legacy stored values.
- Active provider ingress writer (`repository.mjs::acceptLead`) serializes submission and identity keys, but automatically attaches to a single matching contact. Phone/email matching different contacts returns 409 without a durable review case. Non-empty field conflicts are copied into lead `raw_metadata.contactConflicts` including contact values.
- Active manual purchase intake is composed and routed but rejects any existing phone/email match with 409 before creating a provisional contact or review case. Thus two composed writers implement different collision behavior.
- The safer `spikes/contact-identity-review` code is isolated, not composed, and does not migrate/backfill the canonical schema or remove global indexes. Its injected test normalizers are not production policy. The synthetic integration proof reproduced split-writer incompatibility.
- `crm-record-command-repository.mjs::updateContactDetails` exists but current first-slice runtime does not compose it and current CRM HTTP/BFF has no contact PATCH route. Do not count it as a shipped writer; reconcile it before any future exposure.
- Owner-approved no-silent-attachment/manual-review invariant is not consistently implemented. CRM-04 = PARTIAL / INCONSISTENT / NOT RELEASE ACCEPTED; A-19–A-22 NOT RUN. Preserve schema/indexes pending versioned normalizer, all-writer inventory, preflight, additive migration, single-writer cutover, review/permission/privacy decisions and rollback. No auto-merge or production migration is authorized.

## 35. Current-main generic record and relation runtime reconciliation — 2026-12-24 (G134)

- Current Event Core server mounts `createFirstSliceCrmRuntime`; that runtime composes only the approved first-slice repositories and does not compose generic record, lead-relations, record-relations, object/relation metadata, record-page layout/widget or generic filter-group repositories.
- Current `crm-http.mjs` has no `/api/crm/records`, lead-relations, record-relations or contact-leads dispatch. Current Local Admin BFF/UI has no matching route/caller. The only direct contact detail route remains agent-assigned-lead scoped and is not proxied by the BFF.
- Active manifest 001–025 excludes `022_object_relation_metadata.sql` and `023_record_relations.sql`; those files are under `sql/deferred/pr151/`. The active `023_real_estate_catalog.sql` is a different file sharing the numeric prefix. No relation tables are part of the active manifest.
- Dormant generic contact and relation projections include phone/email for manager principals under active-manager-wide predicates. This is not a live exposure, but it conflicts with the current manager lead projection boundary and blocks future route activation pending owner approval and field minimization.
- Dormant relation add/remove methods do not write append-only audit events. Link created_by/created_at does not retain removal history. Relation action/permission and audit policy remain open.
- Older route-role/action and feature-branch caller matrices that describe these paths as SOURCE_TRACED are historical, not current-main route availability. G134 explicitly supersedes them for current-main status.

**Disposition:** generic record/relation capabilities = SOURCE PRESENT / DEFERRED SCHEMA / NOT COMPOSED / NOT ROUTED / NOT ACCEPTED. Keep source and deferred SQL; do not delete or activate. No code, schema, route, BFF, UI, role policy, test, Actions, runtime, browser, database, migration, deployment or data was changed or executed.

## 37. Current-main infrastructure and recovery readiness reconciliation — 2026-12-24 (G149)

- Railway is an owner-preferred candidate only; no hosting provider/account, production topology, paid resource, DPA, independent backup provider, alternate compute or DNS/control-plane provider is selected or provisioned.
- Infrastructure Design and Provider Selection Matrix remain proposals. Railway Staging Readiness Audit's 2026-12-24 addendum supersedes its earlier ingress-only source snapshot: login/CRM handlers are source-mounted, but no runtime, browser, PostgreSQL, deployment-image, backup/restore or production acceptance is established.
- Disaster Recovery Runbook remains a draft/non-executable A/B/C scenario. No primary/standby/independent backup, replication/WAL/PITR, object/file copy, DNS switch, recovery compute, operational owner/on-call roster or restore/failover rehearsal exists. RPO ≤60 minutes and RTO ≤4 hours are proposed targets, not accepted SLOs.
- Current Event Core mounts password login and bounded CRM handlers but has only basic /health, not dependency readiness. Local Admin is loopback-only, defaults to LOCAL_DEMO_ONLY, and its optional Event Core BFF is not a public cloud topology. No production supervision, bounded shutdown, structured logs/metrics/alerts or worker/scheduler recovery is established.
- S3 storage is disabled/uncomposed; the storage factory is not instantiated and required AWS SDK dependencies are absent. No bucket/scanner/retention/backup or document retrieval route is accepted. Finance and attachment/document routes are not part of current first-slice HTTP surface.
- Runtime Configuration Contract's current addenda supersede historical MFA configuration entries: MFA is deferred for all first-slice roles and is not a runtime prerequisite. The active 15-variable login configuration has no production values provisioned; credential-mail relay variables are separate and unconfigured. Worker/scheduler supervision and rate-limit cleanup scheduling remain open.

**Disposition:** keep infrastructure/provider/DR/runtime configuration documents as design and source-derived inventories. Do not execute their checklists or provision providers, secrets, backup, storage, DNS, migration, restore or deployment. Static review only; no tests/Actions/runtime/browser/database/provider/backup/deployment operation was run.

## 38. Current-main calendar and deal lifecycle availability correction — 2026-12-24 (G156)

- The unified calendar pagination contract's historical GET /api/crm/calendar, BFF and UI claims describe a feature branch, not current main. Current first-slice runtime does not compose calendar repositories; current crm-http has no calendar route; Local Admin BFF/UI has no matching path. Reminder handler source registration is not a calendar producer/runtime.
- Active Event Core manifest remains 001–025. Migration 011 creates the base key_deals table and is active. Lifecycle base migration 026 and developer-handoff extension 061 remain deferred under sql/deferred/pr151/. Calendar event/reminder migrations 035/036 remain deferred. Deal document register migration 066 remains deferred under sql/deferred/pr154/.
- Deal/lifecycle/document repositories and calendar repositories are not composed into first-slice runtime or mounted as CRM HTTP/BFF/UI routes. Developer-confirmed booking, signed-contract→won, handoff, lifecycle transitions, document register and unified calendar are NOT_OPERATIONAL / NOT_ACCEPTED.
- Buyer-to-commission and workflow producer documents now distinguish their historical INTERNAL_ONLY labels from the current product status PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY.
- Current root workflow's 2026-11-01 lockfile sidecar is stale for apps/event-core/server/package-lock.json after commit a7f3b73: expected SHA-256 starts 5eba221a, current computed hash starts 3cbada53. Other two lockfiles match. Do not edit the sidecar or run Actions without an authorized CI window.

No source, schema, route, BFF, UI, business policy, migration, database or production data changed. No tests/Actions/runtime/browser/database/migration/deployment was run.

## 39. Current-main lead lifecycle and post-show follow-up boundary — 2026-12-24 (G157)

- Migration 017 is active in manifest 001–025 and supplies key_leads.assignment_version, assignment history and command receipts. The manager assignment preview/command route is mounted in Event Core and allowlisted in Local Admin BFF. Older lifecycle-contract text claiming no assignment route is superseded.
- Current main has no dedicated lead status-transition route or UI. Manual creation accepts an initial legacy status allowlist; descriptive lead PATCH does not change status. The owner-approved lifecycle dimensions and proposed transition graph remain a contract, not an accepted lifecycle workflow.
- Current main exposes generic POST /api/crm/leads/:id/interactions with interaction.record_and_followup, creating an interaction plus next task. It does not accept calendarEventId or verify a showing. Calendar event/showing/no-show recontact routes are absent; calendar migrations 035/036 remain deferred.
- Current CRM interaction repository writes audit but does not append workflow outbox. The showing-feedback repository is source-only and not composed; no general workflow dispatcher is active. The branch-specific post-show/no-show/recontact path is NOT_CURRENT_MAIN / NOT_ACCEPTED.
- Buyer request scope remains purchase-only. Request discriminator/details schema, provider mapping and qualification workflow remain design-only. Showing feedback remains a design contract; current main does not mount it.

No source, schema, route, policy, UI or workflow behavior changed. No tests/Actions/runtime/browser/database/migration/deployment was run.


## 40. Current-main audit-directory and historical evidence reconciliation — 2026-12-24 (G158)

- Release Control already contains G157 (lead lifecycle/post-show) and two G156 headings; G149 is also duplicated. G156 branch/root checkpoint is appended after G157. These are provenance/sequence-integrity issues, not permission to renumber or delete historical sections. G158 records this reconciliation; a dedicated sequence/index reconciliation remains open.
- October V46.8 and Local Admin audit reports are historical candidate-artifact evidence. Calendar and A1 catalogue static reviews preserve historical source/SQL findings with current-main addenda. AP-00 is a baseline freeze; AP-01 is a migration-registry proposal. None is a current implementation or authorization to execute embedded steps or apply SQL.
- PR Consolidation Register's 158-record totals remain its 2026-12-13 snapshot; current live counts are in GIT_BRANCH_INVENTORY_2026-12-14.md (199 PR records: 13 open/all Draft, 139 merged, 47 closed-unmerged). PR Preservation and Technical Reconciliation records correctly distinguish PR state, ancestry and selective path retention for #145/#151.
- Integration Recovery Checkpoint's #131/#137/#145 immediate action list is superseded by later integration and current Release Control. Twenty comparison remains PRELIMINARY / DECISION NOT MADE; no platform choice or migration is authorized.
- Gate A A-01–A-49 remains PREPARED / NOT EXECUTED / RELEASE BLOCKED. The historical PostgreSQL CI PASS applies only to run #28 / commit a35e39b548021daf5677860d14a29270c037e001. Current migration runner harness is stale against manifest 001–025 and NOT_RUN; applied database ledger remains UNKNOWN / NOT VERIFIED.
- Dispositions: KEEP historical audit and acceptance evidence; UPDATE only explicit status-precedence addenda; no MERGE or DELETE decision is made by this pass. Current source/wiring authority remains Implementation Catalog and Source Manifest; work-order authority remains Release Control §3C.

No source, schema, route, policy, permission, test, workflow, branch, ref, PR, database, runtime or deployment changed or was executed. RC-0.3 remains DEFERRED BY OWNER.


## 41. Root CI and package/configuration inventory — 2026-12-24 (G159)

- Seven root GitHub Actions workflows were reviewed. The root source-tree workflow is the primary multi-Node/PostgreSQL acceptance matrix; all seven declare read-only contents permissions. No workflow was dispatched or run.
- The root source-tree workflow's lockfile sidecar check remains blocked by the known Event Core server package-lock digest mismatch (sidecar expected 5eba221a..., current hash previously measured 3cbada53...). Its Event Core PostgreSQL acceptance harness also remains stale against the 001–025 manifest. Both are known static blockers; no repair or execution is authorized.
- The old Event Core unit workflow is scoped to the still-existing feature/key-os-phase2-won-milestone-ui branch and is not the main CI entry point. Other workflows remain path-scoped to finance, Local Admin auth UI, first-CRM-cycle and lead-assignment surfaces.
- Event Core frontend package is a historical localStorage prototype; Event Core server and Local Admin package manifests require Node >=22. Event Core server has no worker/scheduler start scripts. Environment examples contain placeholders and local-only values; no real secret/configuration was accessed. Local compose files use floating postgres:16-alpine tags while CI pins a PostgreSQL 16.15 digest; keep local-compose scope distinct from CI/deployment reproducibility.
- Disposition: KEEP workflows, package manifests, examples and compose files. Record blockers; do not modify workflows, lockfiles, sidecars, packages or secrets in this pass.

No Actions, Node/npm, package installation, Docker, PostgreSQL, tests, runtime, browser, secrets, database or deployment was accessed or run. No config/source changed.


## 42. Root documentation authority and navigation — 2026-12-24 (G160)

- README, AGENTS, docs/INDEX and Working Agreement consistently designate Release Control as the sole active work order, Implementation Catalog as source/wiring authority, Source Manifest as a dated machine-readable snapshot, and Repository Cleanup Inventory as repository/PR provenance. No competing backlog/control document was found in the reviewed set.
- All 36 internal links in docs/INDEX and all 9 README links resolve against the complete recursive main tree. Project Context Passport's 10 internal links resolve; business-plan/source/ is an existing empty directory, not a missing path. docs/INDEX is explicitly curated navigation, not a complete docs file list.
- README/docs/INDEX already clarify that Source Manifest is a dated snapshot, not an automatically refreshed live mirror. No manifest rewrite is required for documentation-only commits.
- Project Context Passport received a G160 clarification distinguishing module source presence from current runtime availability: calendar/showing routes are not mounted; deal lifecycle/document register remain deferred; Finance persistence primitives do not equal an API/workspace; CFO Cockpit is separate from Event Core.
- CONTRIBUTING recommends short-lived branches and PR review; AGENTS/Working Agreement require Release Control-first work and prohibit unapproved branch/ref manipulation. The current session's direct-main contents updates were documentation-only and follow the prior inventory workflow; reconcile this process guidance before future nontrivial changes.

Disposition: KEEP root documentation and curated index; UPDATE Passport status clarification only. No tests, Actions, runtime, browser, DB, migration, secrets or deployment were accessed.


## 43. Spikes, release snapshots and archive provenance — 2026-12-24 (G161)

- releases/internal contains 12 historical release artifacts: four dated candidate ZIPs and SHA-256 sidecars plus PostgreSQL/lockfile checksum manifests. They are referenced by root source-tree CI; preserve all. Do not refresh/delete sidecars because releases/internal changes trigger CI and the 2026-11-01 Event Core server lockfile hash is already stale.
- spikes contains four isolated packages (contact-identity-review, first-crm-cycle-integration, lead-assignment, postgres-session-resolver), 36 files total. Their code, SQL, tests and package manifests remain proof/proposal artifacts, not production migrations or active runtime dependencies.
- Current main separately contains migration 017 and mounted manager assignment preview/command, generic interaction/follow-up, and native login/session source. These canonical capabilities do not promote the isolated spikes wholesale. Contact identity remains partial/inconsistent; contact-point model/normalizer is not canonical; task-recipient eligibility and some action policies remain open.
- First-CRM-cycle authorization audit's old no-route statements describe its isolated PR #55 branch; current route availability and remaining action/scope gaps are documented in the Implementation Catalog and security route-scope trace.
- archive contains 29 files, including historical CI bootstrap workflows, patches, audit ZIPs, skills/reference ZIPs and legacy business material. Archive README correctly marks CI bootstrap assets as non-active. No ZIP was extracted or activated.
- INTERNAL_ONLY in spike documents refers to technical proof scope, not repository visibility. Repository PUBLIC; product INTERNAL_PRODUCT / NOT_PRODUCTION_READY.

Disposition: KEEP all release artifacts, spikes and archive files. Current-main/status addenda only; no promotion, merge, deletion, artifact refresh, tests, Actions, ZIP extraction, DB, runtime or deployment.


## 43. Candidate operational script and migration entry-point status — 2026-12-24 (G162)

- Canonical Event Core migration entry point is npm run migrate → src/migration-runner.mjs, using the 25-entry manifest 001–025 and separate migration/runtime roles. No migration was executed; applied DB ledger remains UNKNOWN / NOT VERIFIED.
- The package's test:migrations:postgres acceptance harness is stale: it hardcodes an expected 001–023 / 23-row ledger, while the current manifest contains 001–025 / 25 entries. Do not infer acceptance or run it until reconciled and authorized.
- scripts/migrate-event-core.mjs is a separate legacy runner with a separate history table and environment guard; it is not the package migration command and no active caller was found in the current code search. Preserve pending provenance review; do not invoke as an alternative migration path.
- Local Admin's db:migrate:internal directly invokes its draft migrator. That script checks only KEY_ALLOW_INTERNAL_MIGRATIONS=1 and presence of KEY_DATABASE_URL; loopback/database-name checks exist only in the separate acceptance shell wrapper. Direct package invocation bypasses those checks. This is not Event Core's canonical schema. Do not run this command or point it at any shared/production database.
- verify-baselines.sh runs tests/build and overwrites tracked evidence snapshots; the historical V46.8 builder writes a generated artifact. First-manager bootstrap performs a local DB write after interactive confirmation. These were inspected only, not executed.

No scripts, builds, tests, package installs, Actions, database, migrations, bootstrap, runtime, browser or deployment were executed. No source or configuration changed.


## 44. Candidate operational scripts and acceptance-path reconciliation — 2026-12-24 (G162)

- Canonical Event Core migration authority is the contiguous active manifest 001–025 and src/migration-runner.mjs / npm run migrate. It requires DATABASE_MIGRATION_URL and a distinct migration role, exact environment/database confirmation, checksum history and transaction control. No database application is verified.
- The legacy scripts/migrate-event-core.mjs uses an old history table and old environment contract, is not exposed by current package scripts, and is referenced only in historical Release Control archive text. Keep as legacy provenance; do not invoke.
- Root CI's Event Core PostgreSQL job runs run-postgres16-acceptance.mjs → tests/postgres-acceptance.mjs, which manually applies selected SQL only through 020, omits active manifest migrations 021–025 and does not exercise the canonical runner. Separate run-migration-runner-postgres16-acceptance.mjs is also stale: it assumes 023 is final and expects 22 ledger rows. Both are NOT_RUN and incomplete against the 25-entry manifest.
- Local Admin package still exposes db:migrate:internal, which runs the old Local Admin draft migrator. That migrator itself checks only KEY_ALLOW_INTERNAL_MIGRATIONS and KEY_DATABASE_URL; target host/database checks are in the shell acceptance wrapper, so direct npm script invocation bypasses those checks. Do not execute it. Local Admin is UI/BFF, not the Event Core schema owner.
- bootstrap-first-manager is local-only and guarded by production refusal plus interactive confirmation; verify-artifact checks a supplied artifact; verify-baselines is a historical test/evidence script. None was run.
- Candidate server, Local Admin, implementation status, gate matrix and lead-lifecycle proposal received G162 current-main/status precedence addenda. Old migration instructions and INTERNAL_ONLY labels are not current release authority.

No scripts, packages, SQL, manifest, workflow, lockfile, test, database, runtime or deployment were changed/executed.


## 45. Candidate Event Core documentation status reconciliation — 2026-12-24 (G163)

- V46.8 Authorization Decision Register is historical; its claim that CRM routes are not mounted is superseded by current limited auth/CRM composition. Current named-action/read-scope/Buyer Matching gaps remain, and MFA is deferred. Do not treat its old pre-mount gate list as current route status.
- V46 Release Decision records historical owner-reported QA for the localStorage prototype only; it is not current Event Core acceptance or release approval.
- Marketing Attribution Spec is a V46 app-side design; Event Core is current canonical backend owner. External provider contract and Yandex Metrica counter/configuration remain unverified; no live analytics connector is accepted.
- First Slice Local Runtime is static source composition, not runtime acceptance. G163 adds explicit NOT_RUN and current exclusions. Action Executor Contract is a pure future contract with no provider call/worker; ClamAV attachment document already records source-only/unwired status, deferred schema, missing AWS SDK and unprovisioned providers.
- Acceptance_TESTS is a checklist, not evidence of execution. Gate A remains PREPARED / NOT EXECUTED / RELEASE BLOCKED.

No source, route, policy, test, database, worker, provider or deployment changed or was executed.


## 46. Candidate evidence outputs and branch manifest provenance — 2026-12-24 (G164)

- BRANCH_MANIFEST.json explicitly describes an October 25/26 historical candidate snapshot; its hashes, INTERNAL_ONLY label and verification fields do not describe current main. It already points to current-main Catalog/Manifest. KEEP unchanged.
- Dated ADMIN_TEST_OUTPUT, CRM_BUILD_OUTPUT, CRM_TEST_OUTPUT, CRM_TEST_OUTPUT_R01 and TESTS_INDIVIDUAL_FINAL record V46.8 candidate test/build results only. PASS is scoped to the exact candidate snapshot and environment.
- POSTGRES16_RUNNER_UNIT_TESTS (69/69) and POSTGRES16_SAFETY_TESTS (6/6) are unit/guard evidence only. POSTGRES16_RUNNER_FAIL_CLOSED_CHECK and POSTGRES_ACCEPTANCE_NOT_RUN record refusal without disposable-target consent/connection; no live PostgreSQL acceptance is established.
- Timeout/retry output files are partial historical logs, not current main failures or passes. Candidate README now states this scope explicitly.

KEEP all manifests and evidence logs; no regeneration, deletion, rerun, archive rebuild, checksum update, test or deployment.


## 47. Exact recursive tree and source-manifest count reconciliation — 2026-12-24 (G165)

- Recursive Git tree at main eed6b01ac111b137192d99faffe593ad78affed0 was complete (truncated=false): 917 blobs; candidate 559 (Event Core 465, Local Admin 74); docs 252 (audits 44); archive 29; spikes 36; releases/internal 12; .github 8; root files 8.
- Candidate subcounts also match Source Manifest: Event Core server source 130, server tests 147, server SQL 100, Local Admin source 8 and tests 20.
- Source Manifest's audited_commit remains its dated snapshot SHA 29241533427ff03d88a3906ab22f3d7b5ca5c465. Its counts nevertheless still match the exact current tree; README/docs/INDEX explicitly identify it as a static snapshot. Do not rewrite snapshot provenance.
- Active Event Core manifest contains 25 unique contiguous migrations 001–025; all referenced SQL files exist. File presence/registration does not establish database application or acceptance.

No source, SQL, manifest, DB, test, runtime or deployment changed/executed.


## 44. Local Admin historical design and deferred SQL status — 2026-12-24 (G166)

- The Local Admin docs under candidate/apps/local-admin/docs are dated design artifacts for the earlier standalone Local JSON sandbox and disconnected PostgreSQL repository. Their old role, organization, authentication, API, schema and acceptance statements are not current implementation or authorization policy. Current Local Admin is a loopback UI/BFF; Event Core is canonical CRM/backend owner. The old multi-organization design does not override the current single-agency scope.
- Local Admin auth/session schema drafts and their PostgreSQL acceptance runbook are not the current Event Core auth/session implementation. The Local Admin db:migrate:internal command remains unsafe to invoke directly because its underlying draft migrator lacks host/database target validation; see G162. Do not execute it.
- Event Core action-executor and key-management files are pure contracts, not provider/KMS runtimes. Attachment scanner/storage source remains uncomposed; S3/ClamAV providers are absent and uploads unavailable. Current first-slice runtime source composition does not establish acceptance.
- There are 70 tracked deferred SQL/registry entries: PR150=1, PR151=45, PR154=22, PR168=2. They are donor/proposal provenance, not active migrations. Multiple numeric prefixes collide across donor paths; PR168's 020 catalogue migration is not active and was canonicalized as active 023, while active 020 is CRM history integrity. Do not flatten or glob deferred paths.
- The current manifest 001–025 is the sole active sequence. Its 25 file references exist; applied database ledger remains UNKNOWN / NOT VERIFIED. The PR168 registry is not adopted, and the 080 Tochka registry remains a .draft file.

No SQL, tests, Actions, Node/npm, package installation, database, migration, runtime, browser, provider, KMS, ClamAV, S3 or deployment was accessed or executed. No source/schema/configuration changed.


## 45. Event Core and Local Admin source/test composition — 2026-12-24 (G167)

- Current tree inventory: Event Core server src 130 modules / tests 147 files; Local Admin src 8 modules / tests 20 files. These counts match the Source Manifest snapshot.
- Event Core server composition mounts employee login/session, first-slice CRM, external-form ingress and server-side voice transcription. First-slice CRM composes lead/task/contact scope, interaction, lead assignment, manager manual lead intake, employee directory, catalogue and Buyer Matching. This is source-level composition only; no runtime/DB acceptance is established.
- CRM HTTP has scoped lead/task/assignment/interaction, agent directory, contact detail through an assigned lead, catalogue and Buyer Matching. Contact list remains 404. No lead status-transition route/UI, calendar/showing runtime, deal lifecycle route, Finance API/workspace or attachment upload route is mounted.
- Many additional Event Core modules remain source-only/dormant: workflow/action effects, worker/scheduler, notifications/global search/operations, calendar/showing, deal/document lifecycle, Finance/marketing, attachment storage/scanning, generic metadata/relations/record pages, KPI and Tochka statement import. Consult the Implementation Catalog for exact per-capability status; source or test presence is not runtime availability.
- Login/session is composed; employee credential provisioning/issue/reset/email, logout flow and MFA are not a complete mounted employee lifecycle. MFA is deferred for all first-slice roles. Local Admin proxy exposes login only.
- Local Admin is loopback-only. When configured with Event Core URL/origin it uses the allowlisted BFF proxy and disables Local JSON demo APIs; without both it uses synthetic LocalJsonRepository/KeyOsService. Local Admin server does not construct its dormant PostgresRepository and is not a second canonical CRM writer.
- Event Core test inventory includes 122 *.test.mjs, 2 *.acceptance.mjs, 21 PostgreSQL assertion helpers and 2 PostgreSQL acceptance entry files. Default npm test selects *.test.mjs only; Argon2 and PostgreSQL acceptance use separate commands. Local Admin has 20 *.test.mjs files. These are authored tests, not evidence of a current passing run.

No tests/Actions, Node/npm, package installation, server, HTTP, browser, PostgreSQL, database, migration, worker, scheduler, provider or deployment was run. No source, schema, route, policy, package or workflow changed.


## 46. Dormant module composition and default-suite consistency — 2026-12-24 (G168)

- Event Core active composition remains limited to login/session, first-slice CRM (lead/task/contact scope, interaction, assignment, manual intake, employee directory, catalogue and Buyer Matching), external-form ingress and voice transcription. Local Admin is a loopback UI/BFF and synthetic Local JSON demo when unconfigured; its PostgresRepository is not constructed by server.mjs.
- Calendar/showing, deal lifecycle/document register, Finance, attachments/storage/scanner, global search, workflow/outbox/effect, metadata/relations/record pages, background worker/scheduler and credential lifecycle modules remain source-only/dormant unless the Implementation Catalog records a specific mounted surface. Do not infer runtime from tests or module existence.
- Several older route maps have current-main corrections: BUYER_JOURNEY_VERTICAL_TRACE (G154) and FINANCE_UI_BFF_EVENT_CORE_CONTRACT_AUDIT explicitly restrict old claims to their historical feature branch. MASTER_READINESS_AND_IMPLEMENTATION_CONTROL is marked superseded in docs/INDEX; its old credential-runtime composition claim is not current.
- Event Core default test script runs tests/*.test.mjs (122 files), and root source-tree CI invokes npm test across Node 22.23.4/24/26 after lockfile checks. Static tree/path review finds at least five included tests referencing deferred-only SQL at missing top-level paths and/or asserting unmounted calendar/showing/deal/finance wiring: crm-calendar-event-properties, crm-calendar-event-idempotency, crm-showing-feedback-source, crm-attachment-scan-gate, deal-assignment-finance-contract. This predicts failures if the tests are run; no tests were run.
- The known stale lockfile sidecar is an earlier CI blocker. If repaired, the default suite still contains the stale tests above. Do not move deferred SQL to active root or fake runtime composition to satisfy them; reconcile test intent to current capability status first.

No tests/Actions, Node/npm, package installation, server, HTTP, browser, PostgreSQL, database, migration, worker, scheduler, provider or deployment was run. No source/test/SQL/package/workflow changed.


## 47. Test evidence level and route-to-BFF consistency — 2026-12-24 (G169)

- server-wiring.test is a static source check. first-slice-crm-runtime.test exercises the handler/Node HTTP using fake pools and repositories. crm-http.test uses handler mocks. Local Admin event-core-bff-http-contract.test exercises a local BFF process against a synthetic Event Core HTTP server. These are source/contract/in-process evidence, not live PostgreSQL, browser, deployed-server or production acceptance.
- Calendar availability, showing feedback, deal lifecycle/document register, Finance, attachment and credential tests validate isolated modules with fake pools/pure dependencies. They do not prove server import, first-slice composition, CRM HTTP dispatch, BFF allowlist, UI exposure or live acceptance.
- crm-global-search-interactions.test checks repository SQL and UI patterns but no HTTP/BFF route; current global search is not mounted. employee-credential-runtime.test validates a pure object only; server.mjs does not instantiate it. employee-logout-http is unmounted. MFA remains deferred and proxy allowlist exposes login only.
- background-worker.mjs and job-scheduler.mjs are standalone process entrypoints without package start scripts or a current supervision contract. Worker attachment recovery is a stale-claim reset, not a file scanner.
- Current CRM HTTP/BFF share only the bounded first-slice route family. Neither exposes calendar/showing, deal/document, Finance, attachments, workflow or global search; BFF also excludes contact list/detail, logout and MFA. Contact list remains 404.

Test evidence must be classified by level; module presence or unit tests do not establish runtime capability. No tests, HTTP process, browser, PostgreSQL, DB, migration, worker, scheduler or deployment was run.


## 48. Named-action, route/BFF and process-entrypoint trace — 2026-12-24 (G170)

- authz.mjs contains 13 first-slice named actions. Lead create, assignment/reassignment, interaction/follow-up, task completion/cancellation, catalogue reads/writes and Buyer Requirement/shortlist writes have named-action checks (assignment delegates to the assignment runtime).
- Lead list/detail GET handlers do not call authorizeAction even though lead.read.assigned and lead.read.agency exist in the action map. Task list/detail GET handlers do not call authorizeAction; task.read.visible is absent from the action map. Contact detail has no named action; D-05 contact.read.via_assigned_lead is absent. Buyer Matching GET checks role/repository scope but has no named read action or approved mapping. Existing repository SQL scope remains independent; these are policy-to-code traceability gaps, not proof of unscoped reads.
- GET /api/crm/agents currently uses manager role + lead.assign action. No separate directory-read action exists.
- Local Admin BFF auth allowlist exposes POST login only; CRM allowlist is the bounded first-slice family. Contact list/detail, logout/MFA, calendar/showing, deal/document, Finance, attachments, workflow and global search are excluded. Event Core MFA handler is deliberately a 404 mfa_deferred seam; logout handler source is not mounted.
- Event Core package exposes start/migrate/tests/bootstrap commands. background-worker.mjs and job-scheduler.mjs are standalone process entrypoints without package start scripts or a current supervision contract.
- Existing Authorization Route Scope Trace already records the same read-action gaps and G134/G137 corrections; Authorization Matrix Audit remains partial, not certification. G170 is a current-source cross-check, not a replacement for specialist traces.

No new action grant, route, BFF, package or workflow change. No tests/Actions, Node/npm, HTTP, browser, PostgreSQL, DB, migration, worker, scheduler or deployment was run.


## 49. Native-field projection and specialist security-document reconciliation — 2026-12-24 (G171)

- Agent lead list/detail includes contact name/phone/email only for assigned leads; manager lead list/detail omits contact ID and contact PII. Direct contact detail is agent-only and assigned-lead scoped; no contact list/search or BFF proxy exists. Manager contact-detail remains an open UX/API decision.
- Agent task fields include contact_id/lead_id and free-text description, scoped to task assignee OR current lead owner; contact name/phone/email are not included. Interaction notes are free text and assigned-lead scoped. Manager task/interaction-note access is not a first-slice grant; free-text content/retention policy remains open.
- Catalogue reads currently return developer phone/email to both agents and managers. FIELD-05 remains an open owner decision. Dormant global search also matches these fields, but has no route/BFF/UI caller; do not treat as current exposure.
- Generic record and lead-relations sources are dormant; their manager projections include contact PII, interaction notes, task descriptions and deal metadata. They are NOT_APPROVED for route wiring without owner-approved field policy, endpoint scope, immutable mutation audit and negative acceptance.
- FIELD-01 attachment review feedback is resolved at source. FIELD-02 property attachment read scope and FIELD-03 former booking-agent read-only deal access are owner-approved/source-fixed, but related routes are not mounted or BFF-exposed on current main. FIELD-04 manager contact detail and FIELD-05 developer contact visibility remain open; non-uploader attachment deletion and free-text retention remain open.
- G171 updated current-main boundaries in the CRM Route Role Action Matrix and branch-specific Showing/Attachment/Finance trace. Native Field Classification, Route Scope Trace and Negative Test Inventory already contain current corrections.

No field, route, policy, permission, source, schema, test, database or deployment changed. No acceptance was executed.


## 50. Current Local Admin UI, BFF and specialist route-matrix correction — 2026-12-24 (G174)

- Current Local Admin app.js calls the same first-slice routes the BFF explicitly allows: lead list/create/detail, assignment GET/POST, interaction POST, task list/status, catalogue GET/POST/PATCH, Buyer Matching GET/requirement POST/shortlist POST/PATCH. Event Core crm-http implements the assignment and interaction handlers. These paths are source-mounted, BFF-exposed and UI-called; runtime/PostgreSQL/browser acceptance remains NOT_RUN.
- Assignment POST is manager-only with lead.assign/reassign, CSRF and transactional lead/task version/recipient checks. Interaction POST is agent-only on a currently assigned lead with interaction.record_and_followup, CSRF and atomic interaction/next-task/audit. No interaction GET route exists. Buyer Matching write actions were owner-accepted through PR #178; the separate Buyer Matching read-action gap from G170 remains.
- Four specialist docs had stale route statements (assignment POST absent, interaction POST absent, or Buyer Matching writes blocked/pre-PR178 open). G174 appended current-main corrections to CRM Route Role Action Matrix, Authorization Negative Test Inventory, Authorization Matrix Audit and UI/BFF/Event Core Caller Matrix. Local Admin Event Core Route Contract Matrix was already current.
- Local Admin auth UI retains hidden MFA enrollment/verify panels and an MFA footnote, but beginEnrollment has no caller and login immediately invokes showAuthenticated. BFF auth allowlist exposes POST login only; Event Core MFA endpoint is the intentional 404 mfa_deferred seam. These panels/labels are unreachable legacy UI scaffolding, not an enabled MFA flow. No logout UI/BFF route is mounted.
- In Event Core proxy mode, app.js replaces the page-wrap with the CRM workspace and CSS hides the legacy sidebar/topbar; old Local JSON demo views are not the authenticated CRM UI. Local JSON remains demo-only.

No UI, route, BFF, action, policy, source, test, database or deployment changed. No tests, HTTP, browser, PostgreSQL or runtime acceptance was executed.


## G256 — current-main source remediation state (2026-12-25)

This addendum supersedes earlier statements in this status file that logout is not mounted or manager reassignment UI is absent.

- Current-main source now mounts POST `/api/auth/logout` from employee auth runtime through Event Core HTTP and Local Admin BFF. Live-session logout verifies Origin/session-bound CSRF, revokes the current session and clears session plus CSRF cookies. Reload restoration reads a host-only session-bound CSRF bootstrap cookie and calls authenticated `/api/crm/me` before restoring the token in memory.
- D-05 lead list/detail reads enforce role-specific named actions before repository access. D-06/D-07/A-24 manager reassignment UI uses existing preview/command routes with required reason, explicit recipient per open task, expected versions, idempotency and stale-preview refresh.
- A-48 catalogue loads capture immutable request inputs and sequence ownership; workspace/search changes invalidate stale requests. The focused test now matches the current loader/renderer.
- Focused tests are authored but NOT RUN. Gate A A-01–A-49 remains NOT RUN. No Actions, PostgreSQL, SQL, runtime, browser, deployment or production acceptance is claimed. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.
- D-09, D-10, D-11, A-28 and package-lock checksum reconciliation remain outside the authorized source tranche. Employee provisioning/activation remains not mounted/accepted; MFA remains deferred.


## G257 — post-G256 current-main UI reconciliation (2026-12-25)

- Current-main source checkpoint reviewed: `fddd19701a41068b49a26817a152bf54bed7c2a2` before this status/document update; 32 commits ahead of the G256 source checkpoint `264d572ede2a8722f5fc7f4377e7b2d6ed9637f4`.
- Local Admin now renders logout inside both lead and catalogue workspace headers (`app.js` blob `45a50c4b01c8edc274a7b5bf62e00a65843832b9`). `auth-ui.js` delegates `[data-auth-logout]`, sends the CSRF-protected logout request, and restores a session only after authenticated `/api/crm/me` validates the user role (blob `343fe8b6466583cc62a453a8e5b874819764bfef`). `index.html` loads this UI and has no separate hidden logout control (blob `20a542c8feb50fe803cdbda385d6e4fcd87a1e5f`).
- Current UI contract test blob `233f84320ebe305e800ed07d4a2a0077a3f974ae` is authored, NOT RUN. No runtime or browser behavior is inferred.
- Gate A A-01–A-49 remains NOT RUN; product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY. No tests, Actions, PostgreSQL, browser, deployment or production access was performed.


## G258 — repository and source snapshot separation (2026-12-25)

- Repository/documentation snapshot at G258 start: `c6ef58d57b23cad9da498759f5e6de2fd9e210c9`. Compared with G257's source snapshot `fddd19701a41068b49a26817a152bf54bed7c2a2`, the delta is 15 commits / 10 documentation paths only; no application source or tests changed.
- Current branch census: 243 refs (242 non-main). Open PRs #213/#215/#216 remain Draft and unmerged; current comparisons at G258 start are #213 70/199/58, #215 1/199/8, #216 8/199/2 (ahead/behind/paths).
- The current implementation source baseline remains `fddd197...`; later G257/G258 commits in this interval are documentation-only. Do not confuse repository HEAD with a new application-source baseline.
- Focused tests remain NOT RUN; Gate A A-01–A-49 remains NOT RUN. No Actions, runtime, PostgreSQL, browser or deployment acceptance was performed.

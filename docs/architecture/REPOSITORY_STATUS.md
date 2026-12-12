# KEY OS — состояние репозитория и техническая инвентаризация

**Дата обновления:** 2026-11-01  
**Текущая базовая ветка:** `main`  
**Release status:** `INTERNAL_ONLY` — production запрещён до отдельного решения владельца и закрытия release gates.

> **Актуальность:** исторические записи ниже описывают состояние соответствующих прошлых commit/PR и не должны использоваться как описание текущей интеграционной ветки. Для текущей карты реализации см. [KEY OS — текущая архитектурная карта реализации](KEY_OS_CURRENT_IMPLEMENTATION_BASELINE_2026-12-11.md) и [реестр полного аудита](../audits/KEY_OS_REPOSITORY_WIDE_AUDIT_AND_IMPLEMENTATION_REGISTER_2026-12-11.md).

## Текущий срез интеграционного кандидата — 2026-12-11

Аудируемый ref: `feature/key-os-phase2-won-milestone-ui`, commit на момент фиксации карты: `0b13e13d7f234cda7fbe9e838770e50449973f3c` (документ архитектурной карты). Этот ref не следует автоматически отождествлять с `main` или открытыми draft PR #151/#152.

- В текущем candidate Event Core CRM runtime **подключён** в композиции `server.mjs`: employee login/MFA runtime и `createFirstSliceCrmRuntime` передаются в HTTP server. Старые утверждения ниже о неподключённом CRM HTTP handler относятся к историческому срезу и не описывают этот кандидат.
- Local Admin содержит authenticated CRM workspace; BFF имеет явный route allowlist. Статическая сверка путей UI → BFF завершена для наблюдавшихся `crmRequest()` вызовов: finance, analytics/KPI, operations, marketing, attachments и recontact-task включены; unmatched client path не выявлен. Полная contract-матрица method/query/body/response/role/scope и runtime/browser acceptance ещё не завершены.
- Finance, catalogue, buyer matching, booking, analytics, showings, attachment pipeline и значительная workflow foundation присутствуют в исходниках. Их runtime/permission/DB acceptance не следует считать завершёнными.
- Worker и scheduler запускаются отдельными процессами. Worker handler registry пока не подтверждает универсальное выполнение CRM workflows.
- Event Core содержит SQL migrations и PostgreSQL acceptance harness, но в просмотренном server package не найден общий production migration orchestrator. Local Admin migration script относится к его собственным внутренним миграциям, а не к Event Core.
- Root CFO Cockpit — отдельный компонент; интеграция с финансовым доменом Event Core требует отдельной сверки.
- Release остаётся `INTERNAL_ONLY`; текущий source audit не запускал тесты, PostgreSQL, браузер или deployment acceptance.

**Правило разрешения противоречий:** этот dated snapshot и текущая архитектурная карта описывают выбранную audited ветку. Исторические результаты main/старых PR сохраняются как исторические доказательства, но не переносятся автоматически на текущий ref. При смене audited ref обновлять карту и evidence register.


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

Active workflow:
- `.github/workflows/key-os-source-tree-ci.yml` — единственный канонический CI. Проверяет parity committed source tree и normalized ZIP, lockfile checksums, unit/build и обе PostgreSQL 16 acceptance suites. Запускается на pull request и push в main по изменениям candidate/release/workflow.
- Checkout/setup-node/upload-artifact actions закреплены полными commit SHA; Node compatibility matrix: 22.23.4, 24.x и 26.x; PostgreSQL 16.15 закреплён digest. Последний post-merge CI run [#41246338819](https://github.com/nivsuvorov-wq/Agency/actions/runs/41246338819) завершился SUCCESS: 12/12 jobs; он также подтвердил естественное завершение Event Core test runner без `--test-force-exit`. Source integrity/unit/build и обе PostgreSQL 16 acceptance suites проходят для всех трёх Node lines; точный ZIP текущего source tree пересобирается детерминированно и прикладывается как Actions artifact.
- Concurrency не отменяет уже выполняющиеся acceptance runs.

Historical bootstrap assets (archive-overlay, materialization and refresh workflows, temporary patches and lockfiles) сохранены в `archive/ci-bootstrap/` для provenance, но удалены из активного workflow path. Ни один из них не является действующим workflow.

Acceptance uses disposable PostgreSQL 16 and synthetic credentials/data. Workflows do not deploy, do not connect to production databases and do not run production migrations. Passing CI is evidence only for the commands actually run.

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
- Сначала утвердить минимальную first-slice action matrix и task transition graph (Issue #47), затем реализовать explicit policy и actual HTTP acceptance. CSRF/request integrity и action authorization остаются независимыми проверками.
- Не трактовать synthetic `open → completed` callback как утверждённую политику.

**C. Assignment/handoff**
- Использовать #55/#51 только как contract/test evidence. До Event Core implementation закрыть D-04/D-05, recipient eligibility (Issue #48), общий lock/version contract, legacy `responsible_id` consumers и idempotency/audit contract (Issue #34/#45).

**D. Contact identity**
- Использовать #52/#54/#55 как evidence split-writer collisions. До production path определить versioned RU/international normalization, all ingress/read/write consumers, operational read-only preflight, idempotent backfill, shadow verification, all-writer cutover и rollback/index-retirement gate. Shared identifiers — только manual review; auto-merge запрещён.

#### Стоп-факторы

- KEY OS остаётся `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.
- Ни один merge не разрешает production deployment, production migration, real client PII или CRM route mounting.
- D-03 native employee-account model утверждена; credential lifecycle открыт. D-04 открыт. D-05 частично закрыт только fail-closed seams, полной policy нет.
- CI подтверждает только конкретный commit SHA и выполненные jobs, не production readiness.
- Synthetic callbacks и spikes не являются owner-approved policies или production implementations.


### 11.11 Owner approval of D-03 / D-04 / D-05 first-slice security policy (2026-11-01)

The owner explicitly accepted the consolidated decision package recorded in Issue #46 and confirmed the task transition and recipient decisions in Issues #47 and #48.

**D-03 approved:** native KEY OS employee accounts; immutable assigned username; administrator provisioning + one-time employee activation; Argon2id with deployment-hardware benchmark; recommended minimum passphrase length 12 and common/compromised-password block; MFA mandatory for managers/admins before real CRM data, agents deferred; admin-triggered reset without administrator visibility of final password; offboarding revokes all sessions. Exact abuse-control thresholds and numeric idle/absolute session durations remain open.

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
- No TOTP enrollment/recovery implementation; manager/admin MFA must be enforced before any real CRM data.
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
- Password hashing and password policy are mandatory injected dependencies. The Argon2id package/provider, cost parameters and minimum length are not selected in runtime. The review recommendation of 15 characters for agents without MFA versus 12 for managers/admins with MFA remains not owner-approved.
- The employee/session modules are not composed into active `server.mjs`. No login/password verification endpoint, cookie response middleware, token delivery provider, TOTP MFA, shared login rate limiter, numeric session lifetimes, real Origin/TLS/proxy configuration or protected HTTP route is enabled.
- Managers/admins must not access real CRM data until MFA is implemented and enforced. Migrations 013/014 are not production-applied. Release remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

**Next safe sequence:** (1) select and pin a maintained Argon2id provider and benchmark on the actual deployment host; (2) resolve the password-length policy conflict; (3) implement and test password verification, login abuse controls, MFA and one-time token delivery; (4) close numeric session lifetime and actual TLS/Origin/proxy configuration; (5) compose the principal/session/CSRF/authorization chain into Event Core and test through the actual HTTP server; (6) only then consider mounting CRM and Finance routes. Do not use test-only hash adapters in a deployed environment.


## 12. Current December 2026 candidate reconciliation — source status supersedes older 11.x blockers

**Scope of this addendum:** current source on `feature/key-os-phase2-won-milestone-ui`, not `main`, and not a production release. This addendum supersedes older 11.13–11.15 statements that said employee login, MFA, CRM HTTP mounting, Finance composition and the authenticated workspace were entirely absent. It does not supersede the `INTERNAL_ONLY` release gate or authorize deployment, production migrations or real customer data.

### 12.1 What is now present in source

- Event Core `server.mjs` composes the employee-login runtime and first-slice CRM runtime, then mounts `crmRuntime.handleCrmRequest` into the HTTP server. The login and MFA handlers are mounted alongside the CRM handler.
- The employee runtime includes Argon2id adapter configuration, native employee credentials, opaque server-side sessions, MFA enrollment/verification, login rate limiting and explicit required runtime configuration. Missing or malformed security configuration prevents startup.
- A source-derived runtime configuration inventory now records all required Event Core auth variables, storage/scanner settings, worker/scheduler parameters, Local Admin BFF settings and bootstrap requirements without storing any secret values: `docs/operations/KEY_OS_RUNTIME_CONFIGURATION_CONTRACT_2026-12-11.md`.
- The first-slice CRM runtime composes the canonical CRM and Finance repositories/read models, domain commands, action authorization and scoped query adapters. CRM and Finance remain under Event Core as the sole backend/persistence owner.
- Local Admin's authenticated browser workspace is implemented in `public/app.js`. With Event Core proxy mode enabled, the local JSON demo API is disabled and the browser loads the authenticated CRM workspace after login.
- Local Admin's BFF uses an explicit path/method/query-key allowlist. The current source contains 79 exact route declarations, including agent/manager CRM workflows, Finance, analytics, KPI, operations, marketing spend, attachments and automation. Static review of the observed client URL templates found and fixed the missing agent recontact-task route; no broad `/api/crm/*` forwarding rule was introduced.
- Saved-view mutation forwarding now matches the Event Core contract: method-specific query keys for default assignment, update and deletion; bodyless DELETE is supported by both the BFF and Local Admin HTTP adapter.
- Local Admin's CSP now allows direct presigned upload requests only to exact HTTPS origins listed in `KEY_OS_ATTACHMENT_UPLOAD_ORIGINS`; wildcard HTTPS access is not enabled. The object-store bucket still requires a matching CORS rule for the browser origin, `PUT` and `content-type`.
- The object-capability registry v2 and safe client metadata projection exist as source-only foundations; the projection is not yet a public HTTP endpoint or a source of authorization.

### 12.2 What this evidence does not establish

- The branch is not merged into `main`; no PR is opened as part of this work.
- No tests, GitHub Actions, browser/runtime acceptance, PostgreSQL acceptance, migration execution, deployment or production-data exercise has been performed for the current candidate changes. Tests added to the source are authored only.
- Static route-path coverage does not prove request/response payload compatibility, every role/resource authorization outcome, transaction behavior, data isolation, browser UX or failure recovery.
- Local Admin remains loopback-oriented. Its local JSON mode is synthetic-data-only; authenticated proxy mode is a candidate integration path, not an approved public multi-user deployment. No public HTTPS origin, reverse-proxy topology, production secrets, backup/restore process or production operating runbook is approved here.
- A concrete multi-user proxy blocker is now documented: Event Core derives login rate-limit client identity from the TCP peer only, while a shared BFF/reverse proxy would make all employees share the same client bucket. Do not trust forwarding headers or enable public access until the edge/BFF-to-Event-Core client-key propagation and exact Origin contract are separately designed and tested. See `docs/audits/KEY_OS_TRUSTED_PROXY_AND_LOGIN_RATE_LIMITING_GAP_2026-12-11.md`.
- Private attachment storage requires its configured storage runtime and fail-closed malware scanning. No production bucket, ClamAV service or retention/restore policy has been provisioned or accepted.
- The bootstrap-first-manager utility's stale completion message has been corrected: password authentication yields only the MFA enrollment/login challenge, and a full manager session is issued only after the required MFA flow succeeds. This wording correction is not a substitute for operator runbook review or runtime acceptance.
- Employee credential lifecycle remains a material integration gap: the repository supports provisioning, one-time activation/reset and deactivation, but Event Core does not yet compose/mount those commands and Local Admin has no corresponding UI. The approved common/compromised-password block, token delivery and manager/admin MFA recovery method still need implementation decisions. See `docs/audits/KEY_OS_EMPLOYEE_ACCOUNT_LIFECYCLE_INTEGRATION_GAP_2026-12-11.md`.

### 12.3 Current release boundary and next gates

Release remains **`INTERNAL_ONLY / NOT PRODUCTION APPROVED`**. Keep synthetic data only. Do not apply migrations to a production database, expose the application publicly, or import real client/employee PII.

The next safe sequence is:
1. Complete static UI → BFF → Event Core request/response and role/action/scope reconciliation for the full agent and manager workflows.
2. Reconcile operator/bootstrap instructions and produce a complete non-secret environment/configuration inventory.
3. Review the migration chain, attachment storage/scanning, audit retention, backup/restore and operational recovery requirements without applying production migrations.
4. After the owner-authorized January 2027 CI window opens, run unit and disposable-PostgreSQL acceptance on the exact candidate commit; fix all failures before opening a PR.
5. Perform browser acceptance with synthetic manager and agent accounts, including denial, concurrency, retry, upload and recovery scenarios.
6. Only after those gates pass, prepare a separate owner decision for staging/public exposure and any controlled internal pilot.

**Execution constraint:** GitHub Actions and PR creation remain prohibited until January 2027 and separate owner authorization. Static source inspection and isolated documentation/code changes may continue on the feature branch.


### 12.4 Booking / deal lifecycle acceptance correction — 2026-12-11

Static comparison of the deal acceptance fixture with the actual migration sequence found a concrete invalid acceptance path:
- the fresh PostgreSQL harness invokes `assertCanonicalDealEntity` without applying migrations 025, 026 and 061, although the fixture requires canonical inventory columns/audit trigger, lifecycle event table/guards, and developer-handoff status constraints;
- the fixture attempts `documents_preparation → contract_preparation`, while the current state machine requires document request/receipt and developer handoff before contract preparation.

See `docs/architecture/KEY_OS_BOOKING_AND_DEAL_LIFECYCLE_ACCEPTANCE_AUDIT_2026-12-11.md`. This is a confirmed test-harness/fixture defect from static inspection; no PostgreSQL execution was performed. Production booking/lifecycle source has transactional safeguards, but the deal acceptance scenario remains **INVALID_AS_CURRENTLY_WIRED** until the harness and fixture are corrected and run.


### 12.5 Calendar / showing acceptance correction — 2026-12-11

See `docs/architecture/KEY_OS_CALENDAR_SHOWINGS_AND_REMINDERS_ACCEPTANCE_AUDIT_2026-12-11.md`.

The calendar event repository and HTTP routes include showing purpose, responsible agent, attendance outcome/correction, attendee response, multi-property links, event-linked buyer no-show recontact tasks and version-fenced meeting reminders. The worker explicitly registers the meeting reminder handler.

**Acceptance status is not green:** the PostgreSQL reminder helper applies only 020/035/036, then calls the current event repository, which requires columns from 054 and always reads the 057 property junction; 057 in turn requires catalogue table `key_properties` from 023. The fresh harness does not apply 023/054/057. Migration 055 is also absent for recontact-task schema acceptance. The calendar reminder PostgreSQL scenario is **INVALID_AS_CURRENTLY_WIRED** by static dependency comparison.

The property and timeline test files are static source-text assertions, not repository/HTTP transaction tests. No focused showing/recontact repository or HTTP tests were found. No PostgreSQL execution was performed.


### 12.6 Post-show follow-up and lead progression — 2026-12-11

Static trace: `docs/architecture/KEY_OS_POST_SHOW_FOLLOWUP_AND_LEAD_PROGRESS_CONTRACT_AUDIT_2026-12-11.md`.

- Held showing → interaction + next task is transactionally atomic, with responsible-agent/attendance checks, lead/event locking, audit and outbox. Focused repository and HTTP tests exist for this path, but were not run.
- Buyer no-show → event-linked recontact task is separately guarded by completed no-show, elapsed window, responsible active agent, advisory lock and one non-cancelled task per event. No focused repository/HTTP test was found.
- **P1 MISSING_ON_ACTIVE_SURFACE:** no lead status transition command is exposed in the inspected active Event Core HTTP handler or Local Admin workspace. Lead creation accepts an initial status; lead detail updates exclude status.
- **P2 PARTIAL:** actual recontact interaction and completion of the no-show task are separate actions. Calendar-linked interaction is deliberately limited to held showings; there is no atomic command linking a later no-show follow-up call to its original task and completing it.
- Full showing → no-show → recontact → call → task completion → next task is NOT_ACCEPTED. Existing calendar PostgreSQL acceptance remains INVALID_AS_CURRENTLY_WIRED pending migration 023/054/055/057 prerequisites.
- Static audit only; no tests, PostgreSQL, browser or Actions run.


### 12.7 Lead lifecycle command contract — draft 2026-12-11

- Dedicated status-transition command specified in `KEY_OS_LEAD_LIFECYCLE_COMMAND_CONTRACT_2026-12-11.md`; no generic PATCH or reuse of task status.
- Existing status enum confirmed from manual lead creation; `qualification_status` is separate and must not be conflated.
- Proposed graph and meanings are draft pending owner policy approval; closed-state reason and reopen semantics need approval.
- Transaction contract includes active actor reload, lead row lock, assignment scope, expected version, actor/idempotency lock, audit and outbox atomicity.
- No implementation or tests yet; no tests/PG/Actions run.


### 12.8 Lead concurrency version schema mismatch — SUPERSEDED

- Active lead-details and assignment repositories read/increment `key_leads.assignment_version`.
- Assignment runtime is composed into the CRM HTTP handler.
- **SUPERSEDED:** the initial search missed canonical migration `017_lead_assignment.sql`, which adds `key_leads.assignment_version` and assignment history/receipt tables.
- The isolated spike is not the only DDL source; migration 017 is canonical.
- Canonical source/schema contract is present; actual deployed DB state remains uninspected.
- No schema migration is required for the shared lead version. Lifecycle remains blocked by transition-policy and route/security acceptance gates.
- Updated contract: `KEY_OS_LEAD_LIFECYCLE_COMMAND_CONTRACT_2026-12-11.md`.


### 12.9 Lead Assignment canonical schema reconciliation — SUPERSEDED SCHEMA CONCLUSION

- Assignment repository exists in canonical Event Core source and is composed into the first-slice runtime; dedicated HTTP assignment/preview routes are absent.
- **SUPERSEDED:** canonical migration `017_lead_assignment.sql` supplies `key_leads.assignment_version`, assignment history and command receipts.
- Do not create a duplicate migration. See corrected migration 017 review.
- Runtime currently injects active-agent-only recipient policy; Issue #48's owner-decision comment and later open issue/decision-reconciliation comments conflict. Formal gate status remains unresolved.
- Lead details and assignment both rely on missing lead version; preserve legacy `responsible_id` under Issue #45.
- See `KEY_OS_LEAD_ASSIGNMENT_CANONICAL_SCHEMA_RECONCILIATION_2026-12-11.md`.


### 12.10 Correction — Lead Assignment migration 017 is canonical

- Canonical migration `017_lead_assignment.sql` already adds lead `assignment_version`, assignment history tables and idempotency receipts.
- PostgreSQL acceptance applies 017 twice and calls the transactional assignment acceptance function. This source coverage is not a test result; the harness has not been run.
- No new migration for lead version/history/idempotency is required.
- Lead Lifecycle must reuse `key_leads.assignment_version`.
- Remaining gates: Issue #48 decision record, missing assignment HTTP/BFF/UI path, security/release gates, receipt retention, task-history relational consistency review.
- Corrected review: `KEY_OS_LEAD_ASSIGNMENT_MIGRATION_017_REVIEW_2026-12-11.md`.


### 12.11 Donor strategy: Twenty + Topnlab

- Twenty — primary technical CRM donor; Topnlab — real-estate workflow/domain donor; KEY OS remains canonical product/data owner.
- No second writable CRM, no wholesale fork/import, no generic EAV rewrite, no MLS/multi-tenant scope.
- Detailed blueprint: `KEY_OS_TWENTY_TOPNLAB_DONOR_ADOPTION_BLUEPRINT_2026-12-11.md`.
- Initial feature register: `KEY_OS_DONOR_TO_IMPLEMENTATION_REGISTER_2026-12-11.md`.
- Topnlab evidence is bounded to public 2025 manual/product descriptions; proprietary implementation is not inspected. Twenty Enterprise/license gate remains.
\n\n### 12.11 Donor adoption strategy — Twenty + Topnlab\n\n- Twenty is the primary CRM platform/mechanism donor; Topnlab API/domain evidence informs real-estate workflows and integration semantics.\n- KEY OS remains the single-agency product and single writable source of truth.\n- Adoption map and phased implementation sequence: `KEY_OS_TWENTY_TOPNLAB_DONOR_ADOPTION_BLUEPRINT_2026-12-11.md`.\n


### 12.12 Twenty source-to-source adoption audit

- Сопоставлены pinned Twenty mechanisms с KEY OS: metadata, relations, saved views/query, record pages/widgets, layered permissions, workflows, APIs/webhooks/files.
- Принято: адаптировать UX/contracts; сохранять typed domain repositories и собственную security enforcement.
- Не переносить generic Twenty ORM/workspace DDL, Enterprise RLS code или arbitrary front-component runtime.
- Detailed audit: `KEY_OS_TWENTY_SOURCE_TO_SOURCE_ADOPTION_AUDIT_2026-12-11.md`.
- Tests/runtime/PG/Actions not run.


### 12.13 Topnlab domain workflow gap audit

- Публичные процессы Topnlab сопоставлены с KEY OS: buyer lifecycle, matching, calendar/showings, deal monitoring, telephony, catalogue/publication, analytics, organization and notifications.
- KEY OS already has substantial domain primitives; remaining work is vertical integration, unified agenda, buyer feedback/match rationale, property facets/presentation, metric definitions/report views and provider-backed telephony.
- One-agency scope preserved; MLS/rental/legal subsystem/chat/newsfeed and generic report SQL remain excluded/deferred.
- Detailed audit: `docs/audits/KEY_OS_TOPNLAB_DOMAIN_WORKFLOW_GAP_AUDIT_2026-12-11.md`.
- Tests/runtime/PG/Actions not run.


### 12.14 Buyer journey vertical source trace

- Подтверждена связность backend composition и UI/BFF paths для buyer matching, shortlist, calendar/showings, deal booking и lifecycle.
- First concrete integration gap: property catalogue is limited to 100 records in UI and BFF allowlist excludes Event Core-supported `offset`/`projectId`.
- Further gaps: showing-specific buyer feedback, calendar 500-item truncation UX, coarse/non-explainable match score.
- Detailed trace: `KEY_OS_BUYER_JOURNEY_VERTICAL_TRACE_2026-12-11.md`.
- No tests/Actions/PG/browser/deployment/migrations run.


### 12.15 Buyer journey — source implementation update (2026-12-11)

- Catalogue pagination is now wired through repository, Event Core HTTP, BFF and Local Admin; the main list uses 50-row pages and filtered totals.
- Buyer matching, deal booking and calendar showing share a 25-row remote property picker with search and append pagination.
- The main catalogue's project options remain initially bounded to 100; page/filter browser-history persistence remains open.
- Calendar displays the existing `truncated` warning at the 500-row combined-feed cap; pagination/range splitting remains open.
- Completed held showings now expose an agent-only buyer-feedback form linked to the showing. It reuses the existing interaction + next-task transaction, audit and outbox; no migration/new table.
- Feedback notes are free text, not structured per-property ratings. Match score rationale remains coarse.
- Contract: `KEY_OS_SHOWING_FEEDBACK_AND_NEXT_ACTION_CONTRACT_2026-12-11.md`; full trace: `docs/audits/KEY_OS_BUYER_JOURNEY_VERTICAL_TRACE_2026-12-11.md`.
- Source-only. No tests, Actions, PostgreSQL, browser/runtime, worker or deployment run. Buyer journey is NOT_ACCEPTED.


### 12.16 Unified calendar pagination — audit complete, implementation pending (2026-12-11)

Confirmed dual 500-row source caps plus a final merged 500-row cap, timestamp-only merge ordering, one-shot browser loading and no continuation control. The warning does not provide access to omitted records. Contract approved for a shared global keyset cursor `(starts_at,event_type,id)`, bounded 100/200 pages, BFF forwarding and UI append/dedupe/load-more. No code change in this step. Runtime verification freeze remains in force.

### 12.17 Unified calendar pagination — source implementation complete, runtime acceptance pending (2026-12-11)

Implemented global keyset pagination over `(starts_at,event_type,id)` across task/interaction/deal rows and calendar events. Both repositories accept the same cursor and bounded limit+1 window; Event Core validates a versioned cursor bound to date range and assignee, merges deterministically and returns nextCursor/hasMore. BFF forwards only the documented pagination allowlist. Local Admin loads 100-row pages with append, de-duplication, stable sorting, load-more and stale-request protection. SQL timestamp precision is normalized to milliseconds to match JavaScript Date cursors. The former 500-row caps are removed; the 42-day range and row-level authorization remain.

Contract: `KEY_OS_UNIFIED_CALENDAR_PAGINATION_CONTRACT_2026-12-11.md`; full trace: `KEY_OS_BUYER_JOURNEY_VERTICAL_TRACE_2026-12-11.md`.

Source-only implementation and static inspection. No tests, GitHub Actions, PostgreSQL, browser/runtime, workers or deployment run. Calendar and Buyer Journey remain NOT_ACCEPTED pending end-to-end verification.

### 12.18 Buyer matching explainability — audit complete, implementation pending (2026-12-11)

Confirmed source wiring exists across buyer-matching repository → canonical first-slice runtime → Event Core HTTP → authenticated BFF → Local Admin. Requirement and shortlist writes are transactional/audited. Current suggestions are not yet explainable: equal-weight aggregate score across five criteria only; no per-criterion reasons/values; null inventory fields count as failures; four buyer requirement fields are unsupported by catalogue; district matching uses free-text address substring; ranges are not hard filters; zero-match properties can still appear; no required/preferred semantics or suggestions pagination. Dedicated repository test file was not found in the candidate server test directory.

Next: pure deterministic explanation evaluator and versioned criterion evidence while preserving canonical requirement/shortlist domains. Unknown and unsupported must be separate from mismatch. Do not infer hard constraints or claim mortgage/affordability/purchase probability.

Contract: `KEY_OS_BUYER_MATCHING_EXPLAINABILITY_CONTRACT_2026-12-11.md`. Static audit only; no runtime/test verification. Matching explainability remains NOT_ACCEPTED.

### 12.19 Buyer matching explainability — first source slice implemented, acceptance pending (2026-12-11)

Added pure criterion evaluator and wired it into the existing buyer-matching repository and Local Admin UI. Suggestions include per-criterion values/status/reasons, unknown vs mismatch distinction, unsupported states, score version `buyer-fit-v1`, coverage and data-quality warnings. SQL pre-ranking excludes missing supported inventory values from negative-match counts. Zero-fit suggestions are visibly marked as not recommendations. Added focused evaluator unit tests (not executed).

Still open: canonical district identity, catalogue fields for type/payment/mortgage/availability, explicit required/preferred semantics and weights, suggestion pagination/continuation, runtime verification. Current UI window is 20 suggestions; API maximum 50. Matching remains NOT_ACCEPTED.

Contract: `KEY_OS_BUYER_MATCHING_EXPLAINABILITY_CONTRACT_2026-12-11.md`. No tests, Actions, PostgreSQL, browser/runtime, workers or deployment run.


### 12.20 Finance account opening and paired transfers — source slice implemented (2026-12-12)

- Added Event Core migration `061_finance_accounts_transfers.sql`: immutable account register, one-time opening baseline with mandatory evidence reference, account-open audit event, and deferred exact-pair constraint for internal transfers.
- Added repository commands for idempotent account opening and atomic paired transfer recording. The generic single-row movement command rejects internal transfers. Both commands use the existing injected finance movement authorization policy; no HTTP route is mounted.
- Added unit contracts and synthetic PostgreSQL acceptance assertions; acceptance runner now includes migration 061. Tests/Actions/PostgreSQL/browser/runtime/deployment were not run.
- This does not yet calculate verified or available balances. Transfers are not treated as confirmed cash until both sides are reconciled; finance remains INTERNAL_ONLY / NOT PRODUCTION APPROVED.

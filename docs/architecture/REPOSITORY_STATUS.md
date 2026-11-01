# KEY OS — состояние репозитория и техническая инвентаризация

**Дата обновления:** 2026-11-01  
**Текущая базовая ветка:** `main`  
**Release status:** `INTERNAL_ONLY` — production запрещён до отдельного решения владельца и закрытия release gates.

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
- `authz.mjs` ожидает trusted host session resolver и authoritative user lookup;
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
- **D-03 OWNER-DECIDED:** native KEY OS employee accounts with individual logins/passwords; Event Core owns credential verification and opaque server-side sessions; no initial SSO dependency. Login identifier and credential lifecycle remain open. **D-04 OPEN:** trusted principal contract, HTTP wiring and CSRF/Origin for cookie-authenticated mutations.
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
- `server-session` as canonical auth-method label, assurance metadata, cookie attributes, CSRF mechanism and proxy topology remain proposed or OWNER DECISION REQUIRED. No session behavior, cookie parsing, CSRF enforcement, proxy configuration, route, migration or application code changed.

The merged #69/#71 changes close narrow candidate gaps only. They do not authorize protected CRM route mounting or production use. D-04 and D-05 remain open/partial, D-03 credential lifecycle details remain open, and release remains `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.

### 11.10 Текущая очередь технических PR и маршрут интеграции (актуализировано 2026-11-01)

**Контрольный снимок:** `main = 29ac87b01396af52b958cb75adec4546d85f2468`. Полный post-merge CI [#41307670043](https://github.com/nivsuvorov-wq/Agency/actions/runs/41307670043) завершился успешно: 12/12 jobs. Снимок отражает состояние после интеграции PR #55, #54 и #85. Любые последующие действия требуют повторной проверки текущих SHA и CI.

#### Техническая очередь

| PR | Состояние | Содержание и решение |
|---|---|---|
| [#69](https://github.com/nivsuvorov-wq/Agency/pull/69) | **Merged** | Lead/contact ownership lock перед interaction/task/audit writes. Уже в canonical candidate; повторно не переносить. |
| [#71](https://github.com/nivsuvorov-wq/Agency/pull/71) | **Merged** | Fail-closed action authorization seam и locked task-transition policy. Не является утверждённой role policy и не разрешает mount маршрутов. |
| [#55](https://github.com/nivsuvorov-wq/Agency/pull/55) | **Merged** — `ca7a43dbbd85b92d6d2874e3aac1a7b9e96c365c` | Единый изолированный evidence corpus assignment/handoff + contact identity + first-cycle integration. PostgreSQL 16 acceptance прошёл. Код остаётся в `spikes/`; не переносить spike repository напрямую в Event Core. |
| [#54](https://github.com/nivsuvorov-wq/Agency/pull/54) | **Merged** — `8fc01a9763ba69a430cb9fa5ec1bc81ea0366b3a` | Privacy-safe in-memory legacy identity preflight и synthetic PostgreSQL acceptance. Это не operational scanner: нет подключения к production DB, snapshot/pagination или хранения отчёта. |
| [#51](https://github.com/nivsuvorov-wq/Agency/pull/51), [#52](https://github.com/nivsuvorov-wq/Agency/pull/52) | **Closed, not merged** | Самостоятельные дублирующие spike-пути заменены объединённым доказательным набором #55. Не открывать их повторно без новой причины. |
| [#85](https://github.com/nivsuvorov-wq/Agency/pull/85) | **Merged** — `29ac87b01396af52b958cb75adec4546d85f2468` | Регрессионный guard: CRM HTTP routes остаются unmounted до закрытия identity, D-04 и D-05 release gates. Изменён только server-wiring test. |
| [#70](https://github.com/nivsuvorov-wq/Agency/pull/70) | Open draft; branch rebased на контрольный main, 1 ahead / 0 behind | Узкий D-04 trusted-principal/HTTP boundary proposal. Только документация. Не owner-approved; authMethod label, assurance, cookie attributes, CSRF и proxy topology остаются открытыми решениями/предложениями. |
| [#43](https://github.com/nivsuvorov-wq/Agency/pull/43) | Open draft; 134 ahead / 58 behind, diverged | Широкий пакет из 28 файлов. Не rebase/merge целиком: включает устаревшую формулировку D-03 (provider не выбран), пересекается с #70 и содержит несколько независимых D-05/assignment/task drafts. Полезные уникальные документы извлекать по одному после проверки против main. |

#### Подтверждённые пересечения и CI

1. **#51/#52/#55:** одинаковые spike-пути assignment/contact identity сведены в #55. #51 и #52 закрыты как superseded, а не merged. Комбинированный PostgreSQL 16 integration workflow #41306629543 прошёл на head #55.
2. **#54:** добавлен поверх объединённого contact-identity proof; preflight — pure summarizer, а не live database scanner. Комбинированный workflow #41307213753 прошёл.
3. **#85:** изменяет один тестовый файл, не включает CRM HTTP routes и не меняет runtime. После перебазирования на main CI #41307568797 прошёл 12/12 jobs; post-merge main CI #41307670043 прошёл 12/12 jobs.
4. **#70/#43:** пересекаются в D-03/D-04. #70 — узкий D-04 proposal; #43 — широкий устаревший набор. В #43 оставлен review-комментарий о противоречии с owner-approved native employee-account model и о безопасном способе дальнейшего извлечения документов.
5. **#81/#73/#26:** финансовая и бизнес-операционная документация. Это отдельная очередь агентства, не техническая интеграция KEY OS; текущая работа их не меняет.

#### Следующий интеграционный маршрут

**A. D-04 / security boundary — следующий технический приоритет**
- Сверить proposal #70 с реальным candidate source: session resolver, principal resolver, active HTTP server composition, request-integrity guard, action authorizer и task repository policy.
- Разделить существующие тесты callback/handler-level и отсутствующие actual-server HTTP acceptance: реальная cookie/session extraction, Origin/CSRF, proxy/TLS boundary, 401/403/503 и no-write guarantees.
- Зафиксировать unresolved owner decisions; не выбирать за владельца cookie/CSRF/proxy/assurance details.
- Не подключать CRM routes, пока D-03 credential lifecycle, D-04 actual HTTP boundary и D-05 permissions/transition policy не закрыты и не протестированы.

**B. Assignment/handoff**
- Использовать #55 и #51 как test/contract evidence, не как готовый production repository.
- До реализации в Event Core закрыть D-04/D-05, task recipient eligibility, общую версию/lock стратегию для всех lead/task writers, legacy `responsible_id` consumer inventory и idempotency/audit contract.
- Затем реализовывать один canonical command path с транзакционным PostgreSQL acceptance; не переносить spike code целиком.

**C. Contact identity**
- Использовать #52/#54/#55 для сценариев и доказательства split-writer collision.
- До миграции определить версионированную RU/international phone/email normalization, все ingress/read/write consumers, operational read-only preflight, additive idempotent backfill, shadow verification, all-writer cutover и rollback/index-retirement gate.
- Shared identifiers остаются manual-review candidates; automatic merge запрещён. Не использовать реальные PII в spike/CI.

**D. Документы**
- #43 не интегрировать единым пакетом. Уникальные актуальные документы переносить в канонические файлы малыми тематическими PR.
- #70 оставить draft до source-to-contract review и owner decisions; сам факт наличия proposal не закрывает D-04.

#### Стоп-факторы

- KEY OS остаётся `INTERNAL_ONLY / NOT PRODUCTION APPROVED`.
- Успешный CI подтверждает только конкретный SHA и выполненные jobs, но не production readiness.
- Никакой merge из этой очереди не разрешает production deployment, production migration, обработку реальной клиентской PII или mount CRM routes.
- D-03 модель native employee accounts утверждена, но credential lifecycle открыт; D-04 открыт; D-05 частично закрыт только на уровне fail-closed seams, а не полной policy.
- Внедрённые synthetic callbacks не являются утверждёнными role grants или task transition graph.

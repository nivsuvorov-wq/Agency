# KEY OS — состояние репозитория и техническая инвентаризация

**Дата обновления:** 2026-10-31  
**Текущая базовая ветка:** `main`  
**Main commit:** `8e1ad7f454a231f975e0c423bc1f1e18e0dbd730`  
**Release status:** `INTERNAL_ONLY` — production запрещён до отдельного решения владельца и закрытия release gates.

**Последнее merged security-hardening изменение:** PR #10 merged в `main` 2026-10-31.  
**Текущая main normalized baseline:** SHA-256 `e60e5b74dafb59719410e235a4e5fcd115b45adbbd049f99a6713ab3e8279414`.  
**Proposed test follow-up:** PR #13 / `test/tenant-isolation-acceptance-2026-10-31` — ещё не merged; normalized ZIP SHA-256 `1f9f675caafac4c30b43d3051f09c574034699d8c1d177e77e5f87ed9659224d`. Candidate tree: 196 files / 4,627,737 bytes; normalized ZIP: 1,272,280 bytes.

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
| Lockfile checksum manifest | `releases/internal/KEY_OS_CANDIDATE_POSTGRES16_LOCKFILES_2026-10-31.sha256` | 3 lockfiles проверены |
| Dependency pins | TypeScript `5.6.3`; pg `8.16.3` | Exact versions in candidate CI |
| Main push acceptance | [run #35](https://github.com/nivsuvorov-wq/Agency/actions/runs/41148246827) | SUCCESS |
| Security PR acceptance | [PR #10 run #33](https://github.com/nivsuvorov-wq/Agency/actions/runs/41148142639) | SUCCESS |
| Refresh acceptance | [run #1](https://github.com/nivsuvorov-wq/Agency/actions/runs/41147866081) | SUCCESS |
| Proposed tenant-isolation PostgreSQL 16 acceptance | [run #17](https://github.com/nivsuvorov-wq/Agency/actions/runs/41149598894) | SUCCESS; feature branch only |
| Repeat tenant-isolation acceptance | [run #18](https://github.com/nivsuvorov-wq/Agency/actions/runs/41149608951) | SUCCESS; feature branch only |
| PR #13 final committed-source CI | [run #43](https://github.com/nivsuvorov-wq/Agency/actions/runs/41149862673) | SUCCESS; 3/3 jobs |

Main run #35 проверил текущий commit `8e1ad7f454a231f975e0c423bc1f1e18e0dbd730`:
- normalized ZIP/source parity и lockfile checksums;
- byte-for-byte воспроизводимость ZIP;
- Local Admin unit/contract tests;
- Event Core root regression tests и build;
- Event Core server unit/contract tests, включая фактическую проверку startup bind guard;
- Local Admin PostgreSQL 16 acceptance;
- Event Core PostgreSQL 16 acceptance.

PR #10 run #33 подтверждает тот же security candidate до merge в main. Refresh run #1 сформировал normalized ZIP из committed source и проверил его byte-for-byte воспроизводимость.

PR #13 feature-branch runs #17 and #18 additionally verified direct-ID isolation, task/audit/event scoping, cross-organization task FK, provider-event idempotency, forged organization context, and manager/agent visibility. Final committed-source run #43 passed all 3 jobs against the refreshed proposed ZIP. This artifact is not yet the main release.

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
- task visibility policy требует явного выбора и не должна приниматься молча;
- tenant/organization scoping не реализован как сквозная модель Event Core SQL;
- при `VOICE_TRUST_PROXY_AUTH=true` startup guard разрешает только loopback bind (`127.0.0.1`, `::1`, `localhost`); это поддерживает same-host proxy, но не доказывает доверенность proxy и не заменяет header stripping, session validation и CSRF/Origin;
- rate limiting в voice handler хранится в памяти процесса и не является распределённым/устойчивым механизмом.

Следствие: Event Core CRM API не готов к включению в пользовательский runtime без интеграции trusted auth, tenant/resource policy, CSRF/mutation protection, маршрутизации и отдельной приёмки.

### 3.2 Local Admin
В source tree сохранены Local Admin server, JSON/local repository, PostgreSQL adapter, migration runner, SQL design artifacts и tests.

Критические ограничения:
- текущий Local Admin runtime остаётся local/JSON-oriented; PostgreSQL migration/auth design не следует считать действующим runtime path;
- `001_team_scaling_schema_draft.sql` и `002_auth_credentials_sessions_draft.sql` — design drafts; acceptance runner проверяет, что они пропускаются, а не внедряет их в production;
- организация/tenant, session ownership, credential enrollment/reset, permissions и data retention требуют завершённого решения и отдельной реализации;
- локальный JSON prototype не предназначен для хранения реальных клиентских PII в многопользовательском production.

### 3.3 Отдельность кандидатов
Event Core и Local Admin остаются разными кандидатами. Нельзя:
- параллельно назначать двум системам владельца одних и тех же leads/tasks/audit;
- считать Local Admin migrations действующим PostgreSQL backend только потому, что их SQL файлы существуют;
- подключать Event Core CRM routes без host-owned identity/session resolver;
- применять draft migrations в production.

## 4. Архитектурные решения и открытые вопросы

В `docs/architecture/` находятся draft canonical data model, source-to-canonical mapping и backend decision register. Они сохраняют статусы OPEN/PROPOSED/BLOCKED и не являются утверждённой архитектурой.

Ключевые блокирующие решения:
1. Один authoritative owner для leads, contacts, tasks, activities и audit writes.
2. Tenant boundary и правила manager/agent visibility.
3. Identity provider, trusted session resolver, session lifecycle и CSRF protection.
4. CRM lifecycle/status mapping и разрешённые переходы.
5. Lead assignment, task ownership/visibility и reassignment policy.
6. Audit readers, минимизация PII в audit metadata, retention/export/deletion.
7. Voice ingress, consent, provider policy, rate limiting, retention and access controls.
8. Миграционный путь от Local Admin JSON и Event Core schema к единой канонической модели без потери истории.

Пока эти вопросы не закрыты, source tree остаётся internal candidate only.

## 5. CI and test scope

Active workflow:
- `.github/workflows/key-os-source-tree-ci.yml` — единственный канонический CI. Проверяет parity committed source tree и normalized ZIP, lockfile checksums, unit/build и обе PostgreSQL 16 acceptance suites. Запускается на pull request и push в main по изменениям candidate/release/workflow.
- Checkout/setup-node actions закреплены полными commit SHA; Node закреплён на 22.23.4; PostgreSQL закреплён digest.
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

The normalized candidate ZIP is a separate reproducible internal artifact. Its SHA-256 is checked in CI. Do not overwrite it in place; create a new versioned artifact for future source changes.

## 8. Release gate

Status remains `INTERNAL_ONLY`. Before any production use, require at minimum:
- owner-approved canonical backend/domain ownership and lifecycle;
- trusted authentication/session integration and authorization policy;
- tenant isolation tests across all reads/writes and roles;
- reviewed migration plan, backup/restore rehearsal and rollback evidence;
- privacy/consent/retention/deletion rules, especially for voice and audit data;
- secrets management, logging/monitoring/alerting and incident procedures;
- end-to-end client workflow tests, load/performance checks and operational runbook;
- explicit owner release decision.

No production DB, real client PII, production secrets, deployment or production migration was used in the CI acceptance described above.

# KEY OS — состояние репозитория и техническая инвентаризация

**Дата обновления:** 2026-10-31  
**Текущая базовая ветка:** `main`  
**Release status:** `INTERNAL_ONLY` — production запрещён до отдельного решения владельца и закрытия release gates.

**Candidate hardening branch:** `security/voice-proxy-boundary-2026-10-31`; normalized archive refreshed from source commit `e1a6b9fe6108cda10ec1a60e5c951cfe5d8e525a`.

**Merged relational-integrity baseline:** Event Core migration 009, identifier-only preflight and PostgreSQL direct-SQL acceptance are now in `main` via PR #15. Main push CI run [#41206946260](https://github.com/nivsuvorov-wq/Agency/actions/runs/41206946260) passed all 3 jobs. The prior normalized archive remains preserved; the versioned relational-integrity archive is retained as provenance.

**Merged task visibility baseline:** PR #35 is merged into `main`; main push CI run [#41207586905](https://github.com/nivsuvorov-wq/Agency/actions/runs/41207586905) passed all 3 jobs. Agent task read is executor OR current responsible lead owner; standalone tasks remain excluded and read does not imply write.

**Merged opaque-session proof:** PR #36 is merged into `main`; main push CI run [#41207806494](https://github.com/nivsuvorov-wq/Agency/actions/runs/41207806494) passed all 4 jobs, including the isolated PostgreSQL session-resolver unit and acceptance suite. This is a proof only, not a production login system or route wiring.

**Merged manager lead-read/auth baseline:** PR #37 is merged into `main`; main push CI run [#41208281694](https://github.com/nivsuvorov-wq/Agency/actions/runs/41208281694) passed all 4 jobs. Managers can read all agency leads, including unassigned leads; agents remain scoped to assigned leads; auth dependency outages return generic 503 while invalid sessions remain 401. General manager task/contact access and CRM writes remain denied.

**Merged CRM audit atomicity baseline:** PR #38 is merged into `main`; main push CI run [#41208718954](https://github.com/nivsuvorov-wq/Agency/actions/runs/41208718954) passed all 4 jobs. PostgreSQL acceptance applies migration 009 and verifies relational constraints/preflight rollback; CRM interaction, follow-up task and both audit events commit atomically; exact idempotent replay and audit rollback are tested. See `KEY_OS_CRM_AUDIT_CANDIDATE_IMPORT_2026-10-31.md`.

## 1. Что изменилось с первоначальной инвентаризации

**Owner decision D-01 (2026-10-31): Event Core утверждён единственным backend/API и владельцем persistence для всех CRM-записей. Local Admin — только клиент/интерфейс; самостоятельная запись CRM в Local Admin запрещена целевой архитектурой. Это архитектурный выбор, а не разрешение на production use. D-03/D-04 и защищённые маршруты остаются блокерами.**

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

В `docs/architecture/` находятся draft canonical data model, source-to-canonical mapping, backend decision register, role/permission matrix, lead assignment contract, assignment history/idempotency schema proposal, concurrency/versioning proposal, task-recipient eligibility proposal и Event Core assignment write-path audit. Эти документы сохраняют статусы OPEN/PROPOSED/BLOCKED и не являются утверждённой полной архитектурой.

Ключевые блокирующие решения и реализации:
1. **D-01 решён:** Event Core — единственный CRM backend/API/persistence owner; Local Admin — клиент и не пишет CRM независимо.
2. Внутренняя граница доступа: завершить D-05 action policy и HTTP-level agent/manager resource-scope tests в едином агентстве.
3. D-03/D-04: выбрать фактический identity provider, реализовать единую session authority, trusted principal, session lifecycle и CSRF/Origin protection. Provider-neutral proposal: `docs/security/KEY_OS_IDENTITY_SESSION_TRUSTED_PRINCIPAL_CONTRACT_DRAFT_2026-10-31.md`; sourced shortlist: `docs/security/KEY_OS_IDENTITY_PROVIDER_EVALUATION_DRAFT_2026-10-31.md`; D-03 остаётся OPEN, D-04 — PROPOSED.
4. CRM lifecycle/status mapping и разрешённые переходы.
5. Implement manager lead assignment/history and atomic per-task handoff; complete external-consumer check for legacy `responsible_id`; implement row-version/idempotency and recipient eligibility.
6. Audit readers, минимизация PII в audit metadata, DB grants, retention/export/deletion and backup/restore.
7. Voice ingress, consent, provider policy, rate limiting, retention and access controls.
8. Миграционный путь от Local Admin JSON и Event Core schema к единой канонической модели без потери истории.

Пока эти вопросы не закрыты, source tree остаётся internal candidate only.

## 5. CI and test scope

Active workflow:
- `.github/workflows/key-os-source-tree-ci.yml` — единственный канонический CI. Проверяет parity committed source tree и normalized ZIP, lockfile checksums, unit/build и обе PostgreSQL 16 acceptance suites. Запускается на pull request и push в `main` при изменениях `candidate/**`, `releases/internal/**`, session-resolver spike, самого workflow и ограниченного allowlist документов candidate-import/audit (точные пути — в `on.pull_request.paths` и `on.push.paths` workflow). Это не общий CI для любых Markdown-документов.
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
- agent/manager resource-scope tests across protected reads/writes and roles;
- reviewed migration plan, backup/restore rehearsal and rollback evidence;
- privacy/consent/retention/deletion rules, especially for voice and audit data;
- secrets management, logging/monitoring/alerting and incident procedures;
- end-to-end client workflow tests, load/performance checks and operational runbook;
- explicit owner release decision.

No production DB, real client PII, production secrets, deployment or production migration was used in the CI acceptance described above.


## 9. Owner-approved task visibility/shared-contact implementation closure

Issue #32 was implemented by merged PR #35 and verified again in the merged current-main baseline (PR #38; main CI run #41208718954). The four CI jobs on that source commit all passed, including Event Core PostgreSQL 16 acceptance, Local Admin PostgreSQL 16 acceptance, opaque-session resolver tests, and source integrity/unit/build checks. PR #43 triggered the full workflow at commit `840a6b9cd0591f87722bbdb2fea184f403b8f613`; run [#41217277348](https://github.com/nivsuvorov-wq/Agency/actions/runs/41217277348) completed SUCCESS with 4/4 jobs. Subsequent commits on the PR branch contain documentation-only corrections (section numbering and CI-status wording); they do not change the source tree, SQL, migrations or workflow. Earlier PR-head runs #41216335331 and #41216453041 also completed successfully on earlier commits. The executable PostgreSQL acceptance covers two agents, two leads linked to one contact, executor-versus-lead-owner task visibility, unrelated-agent denial, no inherited lead/contact history access, and standalone-task exclusion. Issue #32 can be closed as completed. Remaining task handoff and lead assignment work is separately tracked in issue #34; this closure does not claim that workflow is implemented.


## 10. Remaining work after the 2026-10-31 integration batch

- **Issue #33 — contact identity collisions:** design proposal is committed at `KEY_OS_CONTACT_IDENTITY_REVIEW_DESIGN_DRAFT_2026-10-31.md`. It documents the verified silent auto-attachment behavior and global phone/email uniqueness gap. No schema/index changes were made; issue remains open for policy approval and implementation.
- **Issue #34 — manager assignment and task handoff:** 41-file Event Core code/SQL inventory is complete (51 paths enumerated) in `docs/audits/KEY_OS_EVENT_CORE_ASSIGNMENT_WRITE_INVENTORY_2026-10-31.md`. No assignment/reassignment runtime command, manager handoff-preview route or assignment-history relation exists. The future preview must be scoped to one lead and expose only allowlisted open-task fields; no general manager task-list access. `responsible_user_id` is the technical candidate canonical assignee field; preserve legacy `responsible_id` byte-for-byte, with no read/write/dual-write/backfill/nulling, pending external BI/reporting/export consumer verification in Issue #45. Row-version, idempotency and task-recipient options remain proposals. Production identity/session/CSRF, D-05 action permissions, audit grants/retention, idempotency retention and recipient policy remain gates.
- **Issue #46 — identity/authorization:** a bounded source audit is documented in `docs/audits/KEY_OS_IDENTITY_AUTHORIZATION_WIRING_AUDIT_2026-10-31.md`. Candidate principal resolution has useful fail-closed primitives, but the opaque-session spike is not a complete session lifecycle and the CRM handler is unmounted. Canonical `host-session`/`server-session` semantics, assurance metadata, explicit HTTP action-permission wiring and browser security integration remain open.
- **Issue #47 — task status policy:** candidate code accepts transitions between all enum states, including reopening completed/cancelled tasks; this is not owner-approved policy. `docs/architecture/KEY_OS_TASK_STATUS_TRANSITION_POLICY_DRAFT_2026-10-31.md` compares conservative terminal states with explicit correction commands. Do not mount status mutation until the transition graph and per-transition D-05 permissions are approved and tested.
- **PR #26 — high-performance agency operating model:** remains draft and explicitly unapproved; do not treat the strategy concept as final business model or financial plan.
- **D-01 owner decision:** Event Core is the sole canonical CRM backend/API/persistence owner. Local Admin remains a client only and must not independently write CRM data. This does not make Event Core production-ready: CRM routes remain unwired; trusted identity/session and permissions remain open; the Event Core assignee write-path inventory is complete, but external BI/reporting/export consumers of legacy responsible_id, audit controls and release gates remain unverified/open. Do not create a third backend or enable protected CRM routes before those gates are closed.

The PR #43 documentation changes do not modify runtime source, SQL schema, migrations, archives or production configuration. Most documentation paths are intentionally outside the CI path allowlist; the PR updates the explicitly allowlisted CRM audit candidate-import document, so the full workflow ran at commit `840a6b9cd0591f87722bbdb2fea184f403b8f613` (run #41217277348). The subsequent documentation-only corrections were not re-tested by CI because their paths are outside the allowlist; they do not change executable source or workflow inputs. Passing the workflow validates the committed source/archive and disposable PostgreSQL acceptance suites; it does not execute proposed assignment migrations or validate business decisions. No production data or deployment was used.


## 11. Additional source-audit and policy gates (2026-10-31)

- The identity/authorization wiring audit is a bounded review of the listed candidate files, not a penetration test or production configuration review. It explicitly distinguishes repository-level `task_assignee` mutation guard from missing HTTP-level D-05 enforcement.
- Task read visibility (`executor OR current lead owner`), task recipient eligibility during reassignment, and task status mutation are three separate policy questions. Do not infer one permission from another.
- The manager handoff preview is a protected `lead.reassign` read scoped to one lead and its open tasks. Existing agent-scoped task reads are not a substitute; managers must not receive blanket task-list/detail access to support handoff.
- Contact identity collision handling remains design-only under Issue #33. Keep global unique indexes and intake behavior unchanged until provisional-contact, reviewer permission, merge/reversal and migration semantics are approved.
- Agency business model and financial assumptions remain unconfirmed. PR #26 now includes a project diagnostic register; no hiring, advertising, budget, KPI or segment commitment follows from that draft.

All above are documentation/design updates. No runtime source, SQL, schema, migration, active route, production configuration or production data was changed by this documentation batch.


## 12. D-05 action-policy refinement (2026-10-31)

The minimum action capability catalogue and route acceptance matrix are drafted in `docs/security/KEY_OS_D05_MINIMUM_ACTION_PERMISSION_POLICY_DRAFT_2026-10-31.md`; it is not owner-approved. A bounded review of `crm-repository.mjs` also found that interaction + follow-up creation checks active actor and matching lead/contact, but does not check current lead assignment to actor. The HTTP handler is unmounted; before exposing the action, actor identity must be principal-derived and lead assignment must be locked/rechecked in the same transaction with a race test against reassignment. No runtime source changed.


## 13. Task recipient eligibility gate (2026-10-31)

Issue #48 and `docs/architecture/KEY_OS_TASK_RECIPIENT_ELIGIBILITY_DECISION_DRAFT_2026-10-31.md` track the unresolved recipient role set for per-task lead handoff. Active agents only is the conservative recommendation, not owner-approved. The recipient may differ from the new lead owner; every open task requires an explicit selection; recipient active/role state must be revalidated inside the transaction. No handoff route or migration is implemented.


## 14. Buyer lifecycle and D-05 policy gates (2026-10-31)

The buyer lifecycle contract now reflects the owner-approved D-01 backend decision (Event Core only; Local Admin client-only). Lead status/stage transitions and lifecycle permissions are tracked separately in Issue #49; task status transitions in #47; task recipient eligibility in #48. The minimum D-05 action catalogue is drafted but not approved. Source review identified that `crm-repository.mjs::recordInteractionAndCreateTask` does not enforce current lead assignment to the actor; this must be fixed transactionally before any agent interaction route is exposed. All CRM writes remain unmounted/INTERNAL_ONLY.


## 15. Inactive exchange policy gate (2026-10-31)

Issue #50 and `docs/architecture/KEY_OS_INACTIVE_EXCHANGE_PREVIEW_AND_CLAIM_POLICY_DRAFT_2026-10-31.md` track pre-claim preview fields, claimant eligibility, former-owner reclaim, manager override and open-task behavior on exchange claim. The current recommendation is metadata-only preview and retaining task assignees, but neither is owner-approved. Do not interpret eligible agent as every active employee or extend manager per-task reassignment to exchange claim. No exchange release/preview/claim route is mounted.


### Handoff lock-order consistency correction

The task-recipient decision draft was reconciled with the assignment command's canonical proposed lock order: actor row → idempotency receipt → lead → sorted tasks → sorted recipients. This remains a proposal requiring inventory of all competing lock paths before implementation.


### Recipient role overlap / deadlock gate

The proposed assignment lock order assumes manager actors and task recipients are disjoint. Active-agent-only (Option A) satisfies that condition; broader Options B/C may allow cross-manager lock cycles. If selected, redesign/prove user-row locking and add cross-manager race tests before implementation. See assignment schema, command contract and Issue #48.


## Consolidated first-slice release gates (2026-10-31)

The cross-issue decision boundary and dependency order are now recorded in [`KEY_OS_CRM_FIRST_SLICE_RELEASE_GATE_REGISTER_2026-10-31.md`](KEY_OS_CRM_FIRST_SLICE_RELEASE_GATE_REGISTER_2026-10-31.md). It consolidates Issues #33, #34 and #45–#50, separates owner-approved invariants from unresolved policy, and defines stop conditions and command-level acceptance. This is documentation only: no routes, schema, migrations, runtime behavior or release status changed. In particular, the agent interaction repository still requires an in-transaction current-lead-owner check before any route can be enabled; task status, exchange claim and task recipient policies remain unapproved.


**2026-10-31 follow-up:** added `KEY_OS_CRM_FIRST_SLICE_RELEASE_GATE_REGISTER_2026-10-31.md` (G0–G10) and corrected the buyer lifecycle contract so manager inactive-exchange visibility is OPEN under Issue #50 rather than implicitly approved. Related issue trackers #33, #34, #45, #46 and #48 now cross-link the register; #49 and #50 record the cross-document correction. No runtime/schema/migration/production change. PR #43 remains Draft/open.


## CI and branch status — 2026-10-31

PR #43 head `61d848236e4c5fcee0884efe129d5b2c4ee7107a`: CI run [#41227633637](https://github.com/nivsuvorov-wq/Agency/actions/runs/41227633637) completed 4/4 jobs successfully (source integrity/unit/build; Event Core PG16; Local Admin PG16; opaque-session resolver unit/PG16). This is committed-source validation, not proof that proposed gates/features are implemented.

PR #26 head `06897aa1cea14110144266bd122bdafa39cc3013`: no workflow run was triggered for the documentation-only research files; branch comparison is 23 commits ahead / 22 behind `main`, and GitHub currently reports it unmergeable. Do not merge; synchronize and review conflicts separately first.

Both PRs remain open Draft/unmerged. No production changes.


## Latest isolated implementation proofs (2026-10-31)

Two additional candidate-only implementation proofs were developed after the source and authorization audit. Both are draft PRs from main, use synthetic data and disposable PostgreSQL 16, and are intentionally not merged or wired into Event Core runtime.

| Proof | PR | Latest CI | Result | Runtime status |
|---|---|---|---|---|
| Transactional manager lead assignment, exact open-task handoff and scoped preview | [#51](https://github.com/nivsuvorov-wq/Agency/pull/51) | [#41229616112](https://github.com/nivsuvorov-wq/Agency/actions/runs/41229616112) | 12/12 unit tests + PostgreSQL 16 acceptance PASS | INTERNAL_ONLY, unmounted |
| Collision-safe contact intake and manual-review candidates | [#52](https://github.com/nivsuvorov-wq/Agency/pull/52) | [#41230323236](https://github.com/nivsuvorov-wq/Agency/actions/runs/41230323236) | 6/6 unit tests + PostgreSQL 16 acceptance PASS | INTERNAL_ONLY, unmounted |

### PR #51 — assignment proof

- Uses responsible_user_id only; legacy responsible_id is not read or modified.
- Initial assignment, reassignment reason, same-agent no-op, per-task recipient map, assignment history, task history, audit and idempotency are implemented in an isolated package.
- Manager handoff preview is scoped to one lead and returns task ID, executor ID, due date, priority and task version only. This is a proposed minimum field allowlist, not a final owner-approved UI policy.
- Sorted user-row FOR SHARE locks are acquired before lead/task locks; this avoids actor/recipient lock inversion if managers are later approved as task recipients and remains compatible with audit foreign-key KEY SHARE locks.
- Action authorization and task-recipient eligibility are mandatory injected policies. Missing policies deny. No Option A/B/C recipient policy is selected.
- Integration blockers: D-03/D-04/D-05; task writer must lock/revalidate current lead owner; task lifecycle must share row-version/lock contract; external responsible_id consumers remain unverified under Issue #45.

### PR #52 — contact identity proof

- Phone/email are one-to-many contact points; uniqueness is only within one contact, so shared family identifiers remain representable.
- Every new provider submission creates its own provisional contact and lead.
- Any phone/email collision creates one review case with all matching contacts and matched key kinds; phone-to-A plus email-to-B preserves both candidates.
- No silent attach and no automatic merge.
- Normalizers are injected and mandatory; no national phone normalization policy is selected.
- Raw lead metadata and review summaries do not copy contact PII; advisory lock identifiers are opaque hashes.
- Exact provider/submission replay is idempotent; changed normalized payload under the same key conflicts.
- Integration blockers: reviewer permission and queue fields, manual merge/unmerge and survivor semantics, relationship reassignment, normalization versioning and contact-point retention/correction policy.

### Release and source integrity boundary

- Neither PR changes the canonical candidate source tree or checksum-controlled internal ZIP.
- No production migration, protected HTTP route, UI, real client data or deployment was added.
- Green spike CI proves only the isolated repository/schema behavior listed above; it does not close D-03/D-04/D-05 or production release gates.
- Keep both PRs draft until their architecture and policy dependencies are reconciled with the main CRM release-gate register.

# KEY OS — актуальный каталог реализации main

**Snapshot status:** `HISTORICAL / NOT CURRENT`. Inventory snapshot: 2026-12-25. Feature status was last reconciled 2026-12-28 at source/test main `190c2a60f19d8cdcf3eb6e04f21aec2406270720`; current source/test baseline is newer and contains 59 changed paths relative to that SHA, including runtime, tests and CI. Use this file only for path orientation; verify all capability status, wiring and counts against live source and Release Control.  
**Репозиторий:** `nivsuvorov-wq/Agency`  
**Application-source baseline:** `f70a8094ca0e18c2755ce65b504c9c53c90cd872` — original application-source baseline. **G257 inventory snapshot:** `098bed69bac05ae672cb38603c9106837f25790b`. Relative to that baseline, the G257 snapshot was 192 commits ahead / 0 behind / 42 changed paths: 12 runtime/BFF/UI source paths, 12 test paths and 18 documentation/control paths; no SQL migration, workflow or runtime configuration path changed in that historical comparison. **Test-source baseline:** `098bed69bac05ae672cb38603c9106837f25790b` (historical snapshot). **Repository inventory snapshot:** `c151e9a8661bbc8a24cd621efba2b1a18184443f` (918 tracked files / 253 docs); G257 historical tree counts are 1,039 entries / 919 blobs / 253 docs. **Current source/test main:** `190c2a60f19d8cdcf3eb6e04f21aec2406270720` (PR #359 synthetic ten-agent pilot acceptance merged; current inventory counts were not recomputed in this bounded update).  
**Статус репозитория:** `PUBLIC`. **Статус продукта:** `INTERNAL_PRODUCT / NOT_PRODUCTION_READY` — внутренняя система; production acceptance не подтверждён, реальные клиентские данные не разрешены.

> **Это исторический указатель путей, а не актуальная карта возможностей.** Перед созданием или изменением модуля проверяйте live source, runtime composition, migrations, tests и Release Control. Указанные ниже статусы не подтверждают текущее состояние после snapshot SHA.

## 0. Место каталога в единой модели проекта

Этот документ — **каноническая карта возможностей и реализации**: по каждой бизнес-функции он отвечает, какие исходники существуют, где они находятся, как подключены и чего не хватает до рабочего пути. Он не определяет очередь задач и не является доказательством приёмки.

| Вопрос | Единственный источник истины |
|---|---|
| Что делаем следующим, какие gates активны, что заблокировано | [Release Control](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md) |
| Что задумано и какие бизнес-ограничения утверждены | [Project Context Passport](../PROJECT_CONTEXT_PASSPORT.md), [Product Guardrails](../product/KEY_OS_PRODUCT_GUARDRAILS.md), актуальные owner-approved записи в Decision Register |
| Какие функции/компоненты существуют и как связаны | Этот Implementation Catalog |
| Машиночитаемые статусы и canonical paths | [Source Manifest](KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json); он зеркалит каталог, не вводит отдельную модель |
| Сквозные бизнес-потоки и архитектурные зависимости | [End-to-end Architecture Audit](../audits/KEY_OS_END_TO_END_ARCHITECTURE_AUDIT_2026-12-14.md), только как reference evidence |
| Какие проверки нужны, что реально запускалось и принято | [Gate A Acceptance Matrix](../audits/KEY_OS_GATE_A_ACCEPTANCE_MATRIX_2026-12-14.md) и specialist acceptance evidence; отсутствие запуска = NOT RUN |
| PR, ветки, сохранность и provenance | [Repository Cleanup Inventory](../audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md) и связанные branch inventories |
| Где найти документы | [docs/INDEX.md](../INDEX.md), curated navigation only |

**Обязательное разделение статусов:** product/owner decision ≠ source existence ≠ runtime wiring ≠ test authorship ≠ executed acceptance ≠ release approval. SOURCE или MOUNTED не означает ACCEPTED; AUTHORED_NOT_RUN не означает PASS; Draft PR не означает main implementation. Устаревший snapshot не переопределяет более поздний источник с тем же предметом.

## 1. Как читать этот аудит

Статусы намеренно разделены:

- **SOURCE + MOUNTED** — исходник присутствует и включён в текущую композицию приложения.
- **SOURCE ONLY** — полезный модуль есть, но он не включён в активный HTTP/runtime путь.
- **UI PRESENT / BFF GAP** — интерфейс вызывает функцию, но BFF или API не пропускает весь запрос.
- **SCHEMA PRESENT / NOT APPLIED** — SQL присутствует в manifest, но применение к базе не подтверждено.
- **CONTRACT / DOCS ONLY** — есть требования и проектирование, но нет доказанного рабочего пути.
- **NOT VERIFIED** — исходники есть, но acceptance на текущем commit не выполнен.
- **DEFERRED / NOT REQUIRED** — не входит в первый релиз.

Наличие файла, теста, старого CI-лога или PR само по себе не означает, что функция принята.

## 2. Что находится в main

**Два разных среза, не противоречие:** application-source baseline `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc` содержал 911 tracked files (`truncated=false`). Более поздний repository-stabilization snapshot `61335b66846b5f31e3b340d62eecc0e7f08200ed` содержит 917 tracked files и 252 docs; этот прирост относится к repository cleanup/documentation reconciliation, а не к новому application feature baseline.

| Зона | Файлов | Как трактовать |
|---|---:|---|
| `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/` | 559 (current inventory; 561 at source baseline) | Основной внутренний исходный кандидат; несмотря на историческое имя папки, это код, находящийся в main |
| └ Event Core | 465 (current inventory; 467 at source baseline) | Сервер, UI-артефакты, SQL, тесты и документы |
| └ Local Admin | 74 | Интерфейс, BFF, локальный demo adapter, тесты и документы |
| `docs/` | 252 (current inventory; 242 at source baseline) | Проектные решения, архитектура, аудит, финансы, операции, безопасность, стратегия и обучение |
| `archive/` | 29 (current inventory; 30 at source baseline) | Исторические материалы; не активный runtime |
| `spikes/` | 36 | Изолированные эксперименты; не считать автоматически частью продукта |
| `releases/internal/` | 12 | Внутренние архивы/контрольные суммы, не production release |
| root `apps/` | 4 | Отдельный CFO Cockpit UI |
| root `src/` | 4 direct root files; 5 finance source modules | Root finance calculation/adapters/snapshot; object capability registry is a separate source item and is not selected/mounted |
| root `tests/` | 5 | Тесты root finance/CFO слоёв |
| `.github/` | 8 (7 workflows + PR template) | Определения GitHub Actions |

В Event Core дополнительно обнаружено: **134 server source modules**, **156 файлов в server/tests**, **100 SQL-файлов** в current repository inventory. Последнее число включает preflight и deferred SQL. Исполняемый migration allowlist сейчас — 28 файлов из `server/sql/migrations.manifest.json` (snapshot после PR #252, main `7b9fbbbf31a71d86e5ca27f51e419d341eac7c0c`).

### Канонические пути

- Event Core server: `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/`
- Event Core composition: `.../server/src/server.mjs`
- CRM runtime composition: `.../server/src/first-slice-crm-runtime.mjs`
- CRM HTTP handlers: `.../server/src/crm-http.mjs`
- Local Admin/BFF: `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/`
- BFF allowlist/proxy: `.../apps/local-admin/src/event-core-auth-proxy.mjs`
- Local Admin HTTP router: `.../apps/local-admin/src/server.mjs`
- CRM UI and catalogue UI: `.../apps/local-admin/public/app.js`
- SQL manifest: `.../apps/event-core/server/sql/migrations.manifest.json`
- Event Core migration runner: `.../apps/event-core/server/src/migration-runner.mjs`
- CFO Cockpit: root `apps/cfo-cockpit/`, `src/finance/`, `tests/finance/`

## 3. Архитектура, которую уже нужно сохранять

1. **Одна агентская компания / одно юридическое лицо.** Multi-tenant SaaS модель не входит в текущий релиз.
2. **Event Core — единственный владелец CRM API, доменной логики, авторизации, repositories и PostgreSQL** (owner-approved Architecture Decision Register D-01). Это архитектурное назначение; фактическое состояние wiring и acceptance по каждой capability описано отдельно в этом каталоге.
3. **Local Admin — пользовательский интерфейс и BFF.** Его Local JSON mode — только synthetic demo. Не развивать второй CRM backend и не переносить в него canonical write model.
4. **Root CFO Cockpit — отдельная финансовая UI/расчётная наработка**, пока не подключённая к ledger Event Core.
5. Папки `archive/`, `spikes/`, `releases/internal/` и исторические файлы внутри candidate — не действующий runtime только из-за присутствия в Git.

## 4. Что уже реализовано в исходниках

### 4.1 Employee authentication / sessions

**SOURCE + MOUNTED / FOCUSED L0–L2 PASS; BROAD L3 PARTIAL**

Основные модули: `employee-login-runtime.mjs`, `employee-login-service.mjs`, `employee-credential-runtime.mjs`, `employee-credential-repository.mjs`, `employee-provision-http.mjs`, `employee-deactivation-http.mjs`, `employee-first-login-http.mjs`, `employee-first-login-repository.mjs`, `auth-session-store.mjs`, `authz.mjs`, `employee-login-http.mjs`, `employee-logout-http.mjs`, `login-rate-limiter.mjs`, Argon2id/password policy and mutation-integrity modules.

`server.mjs` composes login, employee credential provisioning, first-login and employee-deactivation runtimes over the canonical PostgreSQL pool; `http-server.mjs` dispatches admin-only provisioning/reissue/deactivation and employee first-login routes. Local Admin BFF exposes exact auth allowlists; `auth-ui.js` provides employee provisioning, temporary-password reissue and first-login password change. This was the pre-PR #473 snapshot; superseded 2026-12-30. PR #473 adds the admin-only agent directory UI and reuses the existing temporary-password reissue and CSRF-protected deactivation actions. The administrator receives only the temporary secret; the employee alone chooses the permanent password. Temporary credentials create a short-lived first-login challenge, never a normal session. Challenges are hash-only, single-use, expiry- and credential-version-bound. Argon2id, fail-closed Pwned Passwords k-anonymity (five-character SHA-1 prefix only), rate limits, audit and session revocation are wired. Migration 027 is registered in the source manifest and was exercised only on disposable PostgreSQL 16. PR #235 exact-head focused Event Core, PostgreSQL 16, Chromium, Local Admin BFF/UI, lead regressions and CRM compatibility checks passed. Broad legacy Source Tree/Local Admin finance-deal suites remain red; this is not full L3 or production acceptance. MFA remains deferred.


**Current-main L3 auth/session/privacy boundary review — 2026-12-28:** source re-read at source/test main `46cd05a11c046d436f8e65a30dacf8514bd2023a`. Current wiring confirms hash-only opaque sessions, authoritative active-user/role re-resolution, idle/absolute expiry and revocation checks, exact HTTPS Origin + JSON + session-bound CSRF, current-session logout through Event Core HTTP/BFF/UI, cookie clearing and browser CSRF restoration gated by `/api/crm/me`. Trusted edge client identity is restricted to configured proxy CIDRs and a request-bound HMAC assertion from loopback; this does not prove a production proxy topology. Existing tests: session store 13, mutation integrity 7, logout 4, authz 15, runtime acceptance 2, Local Admin auth UI 4, BFF proxy 19, proxy-mode integration 2 and real-HTTP BFF integration 1. Reused CI: PR #309 run `52165894521` passed Event Core PostgreSQL/Chromium, opaque session resolver PostgreSQL and native Argon2id jobs on Node 22/24/26; PR #325 run `52170454348` passed Local Admin auth proxy/UI and run `52170454360` passed focused Event Core/PostgreSQL/Local Admin acceptance. Broad suites remain red; no full L3 or production acceptance is claimed.

**Employee lifecycle boundary — updated 2026-12-28:** PR #355 exposes `POST /api/auth/employees/{employeeId}/deactivate` through Event Core HTTP and the Local Admin BFF. Owner decision: **admin-only deactivation approved**; the named action, HTTP handler and repository authorization adapter all independently deny non-admin roles before mutation/database access. The existing repository transaction disables the employee and revokes sessions, outstanding activation tokens and first-login challenges. PR #356 adds strict empty-JSON-object validation and the integrated Chromium → authenticated Local Admin BFF → Event Core → PostgreSQL → audit path. Activation-token issuance and password-reset routes remain unmounted. This was the pre-PR #473 snapshot; superseded 2026-12-30 by the owner-approved minimal admin agent directory. `TASK-FIELD-01` and `FIELD-05` remain open, separate privacy decisions. Production secrets/parameters, proxy/TLS topology, monitoring and recovery remain unverified.

### 4.2 CRM foundation: leads, contacts, tasks, interactions, assignment

**SOURCE + MOUNTED / CONTACT IDENTITY FOCUSED L0–L2 PASS / BROAD L3 PARTIAL**

`first-slice-crm-runtime.mjs` соединяет:
- lead scope repository;
- CRM repository;
- lead assignment runtime;
- task scope repository;
- contact scope repository;
- manual lead repository;
- employee directory repository;
- real-estate catalogue repository.

`crm-http.mjs` содержит handlers для identity `/api/crm/me`, assignable agents, leads, tasks, interactions/assignment, catalogue и отдельный manager-only contact identity review (`GET /api/crm/contact-identity/reviews`, merge, unmerge). Для review применяется server-side action `contact.identity.review.agency`; agents не могут перечислять review cases или candidate contacts. PR #252 focused Event Core/PostgreSQL 16/Chromium acceptance прошёл на exact tested head `3c4ac921a63b717bb62b0ca9497ab73434039222`.

Важная граница: `GET /api/crm/contacts` по-прежнему отвечает `404`; самостоятельный общий contacts list/detail workspace не реализован. Менеджер видит contact PII только в защищённом review case и только для участвующих в конкретном конфликте контактов.

### 4.2.1 Contact identity collision review — MVP-05 / Issue #33

**SOURCE + MOUNTED / FOCUSED L0–L2 PASS / BROAD L3 PARTIAL**

PR #252 merged to main at `7b9fbbbf31a71d86e5ca27f51e419d341eac7c0c`; tested application/test head `3c4ac921a63b717bb62b0ca9497ab73434039222`.

- Migration `028_contact_identity_review.sql` adds versioned contact points (`ru-v1`, `email-v1`), review cases/candidates, alias roots, merge/unmerge event history and canonical identity projections. It is registered after migrations 001–027; legacy unique indexes remain in place.
- Provider ingress and manager manual intake share `prepareContactIdentityIntake` and `createContactIdentityReviewCase` inside their write transactions. A phone/email match creates a provisional contact and review case; no silent attachment or automatic merge.
- Manager-only review/merge/unmerge routes enforce `contact.identity.review.agency`. Full phone/email is visible only for participants in the specific case. Agents cannot enumerate review cases or candidate contacts.
- Merge is non-destructive aliasing with explicit survivor selection. Unmerge is a compensating event for the exact alias relationship. Original contact rows and lead FKs are preserved; merge/unmerge audit events are append-only and exclude raw phone/email/name.
- Focused unit/contracts, disposable PostgreSQL 16 on Node 22/24/26, Local Admin BFF/UI, first CRM cycle and Chromium manager review → merge → FK preservation → unmerge → reopened case + PII-free audit all PASS. Broad Source Tree and Local Admin PostgreSQL suites remain red on unrelated inherited contracts; this is not full L3 or production acceptance.
- Retention/deletion/legal-erasure duration remains deferred. No production/shared database, real client data, index retirement or deployment.

### 4.3 Buyer purchase intake

**SOURCE + MOUNTED / PARTIAL**

`manual-lead-repository.mjs` и `POST /api/crm/leads` реализуют менеджерское создание заявки с обязательным `requestType = purchase`, контактом, источником, каналом и интересом. Внутри есть транзакция, idempotency по request ID, блокировки contact identity и общий transactional identity intake. Provider ingress использует ту же boundary; exact-head first CRM cycle compatibility audit прошёл на synthetic PostgreSQL 16.

SQL migration `022_lead_request_type_purchase.sql` добавляет discriminator `request_type`, допускающий только `purchase` или NULL для старых записей. Legacy-строки не конвертируются автоматически.

Это не означает, что все внешние формы/провайдеры уже подключены к этому purchase intake. Провайдерная интеграция и end-to-end duplicate delivery acceptance остаются отдельными задачами.

**Бизнес-модель первого релиза:** только покупатель недвижимости; застройщик — поставщик предложения. Не создавать заявки продавцов, объекты собственников, вторичный рынок или rental workflow.

### 4.4 Developer catalogue

**SOURCE + MOUNTED / BFF ROUTE WIRED / MANAGER UI + POSTGRESQL + CHROMIUM ACCEPTED IN PR #348**

Есть `real-estate-catalog-repository.mjs`, HTTP endpoints и SQL migration `023_real_estate_catalog.sql`. Модель: developer → project/residential complex → property/unit. Каталог хранит происхождение данных, отметки проверки цены/доступности, версию записи и историю. Внешняя доступность — наблюдение из источника, не команда бронирования и не гарантия наличия.

Local Admin содержит UI каталога. PR #175 добавил `/api/crm/catalog/*` в точный CRM route gate Local Admin и отдельный real-HTTP integration test: чтение каталога, защищённый POST и отказ неизвестному маршруту. PR #348 (MERGED at `b175d61d41cabc159dd203defaac8b19e308d49c`) закрывает runtime/browser gap: менеджер через authenticated CRM UI создаёт developer → project → property; PostgreSQL подтверждает parent links, manager authorship, price/area/rooms и external-availability source/check timestamps. Исправлен общий `catalogFormPayload`: числовые и timestamp-поля нормализуются только если присутствуют в конкретной форме, иначе API ранее получал лишние поля и возвращал `invalid_catalog_fields`. Browser acceptance ждёт завершения каждого initial catalogue list load до заполнения формы, исключая потерю draft при повторном render. Exact-head Event Core PostgreSQL 16 + Chromium acceptance прошёл на Node 22/24/26; no schema/migration changes. Broad Source Tree and Local Admin PostgreSQL failures remain inherited and unchanged versus run #4173; this is focused slice acceptance, not full L3 or production readiness.


**MVP-06 repository authorization evidence (PR #352):** exact tested head `9223c17b19730b39e2f650ae872a4a61f6692207`, squash merge/source-test main `46cd05a11c046d436f8e65a30dacf8514bd2023a`. Run #4184 passes the added repository test on Node 22.23.4/24/26: `create` and `update` reject `agent`, `admin` and `operations` with 403 before any database connection or query. Event Core PostgreSQL 16 acceptance, native Argon2id runtime and opaque session resolver PostgreSQL tests pass on all three Node versions. Source Tree failed-test identities remain 132/132 and Local Admin PostgreSQL 51/51 versus baseline run #4173, with no new/disappeared failures; broad suites remain red. Test-only; no runtime permission behavior, schema or migration changed. This closes the catalogue repository manager-only write-denial evidence gap, not full L3 or production acceptance.

### 4.5 Buyer requirements / matching

**FOCUSED AGENT/MANAGER VERTICAL SLICE ACCEPTED / PR #241 + MVP-06 CATALOG INTEGRATION ACCEPTED / PR #348**

Canonical source remains `buyer-matching-repository.mjs`, `buyer-matching-v2-evaluator.mjs` and the existing explainability source, mounted in `first-slice-crm-runtime`, exposed through Event Core HTTP routes and the Local Admin BFF/UI. Migrations `024_buyer_matching.sql` and `025_buyer_matching_v2_requirement_metadata.sql` are registered in the active migration manifest.

PR #241 merged at `f3e8090da03be7ec255e8303bdf4d5880facde9d` and reconciled the implementation with the approved D-11 external-observation contract:
- Eligibility requires last-known `external_availability='available'` and non-null `availability_checked_at`; active/completed project and active developer checks apply to suggestions and manual shortlist addition.
- Availability source and check timestamp are projected and shown in Local Admin with explicit non-reservation wording.
- SQL ranks before LIMIT and preserves SQL/JS metric semantics; the JS evaluator supplies explainability without re-sorting the limited page.
- Agent GET uses `lead.read.assigned`; manager GET uses `lead.read.agency`. Named action authorization fails closed before repository access; repository lead scope remains independently enforced.
- Shortlist `presented` requires completed held-showing evidence for the same lead/property. Missing calendar-property evidence fails closed; no calendar/showing migrations were activated.

**Acceptance evidence:** exact tested application/test head `04e70b52027d3e782c6b63aa3f6da7913d3166a4`; focused Local Admin auth proxy/UI, lead-record URL/BFF/UI, Event Core scoped-read/Buyer Matching authorization, SQL/JS parity, disposable PostgreSQL 16 acceptance and Chromium persisted-shortlist journey passed. Event Core PostgreSQL acceptance and native Argon2id runtime passed on Node 22/24/26. The browser log explicitly records the purchase-requirements → explainable external-availability suggestion → persisted-shortlist journey as PASS.

**MVP-06 integrated UI-created catalogue evidence (PR #348):** tested head `0fccdfb5d37d82a08b92e3cf58f4511d9eddd459`, squash merge/main `b175d61d41cabc159dd203defaac8b19e308d49c`. Run #4179 Event Core PostgreSQL 16 acceptance passed on Node 22.23.4/24/26. Chromium confirms manager-created catalogue hierarchy, agent requirements, explainable suggestion using that exact property, source label and check timestamp rendered with explicit non-reservation wording, and persisted shortlist. Focused Local Admin auth proxy/UI, scoped Event Core read-route, lead-record URL/BFF/UI and Event Core/PostgreSQL/Local Admin acceptance workflows also passed. Broad Source Tree failure identities are exactly the same 132 as baseline run #4173; Local Admin PostgreSQL failure identities are exactly the same 51. No new or disappeared failure identities; broad suites remain red.

**MVP-06 Buyer Matching repository role-scope evidence (PR #350):** tested head `99350908200ab5034d5d5c6b6bfdd23e9113f100`, squash merge/source-test main `d037d4a262dae0da42766f22493fbda5688f4421`. Run #4182 passes the two added repository tests on Node 22.23.4/24/26: all five Buyer Matching operations enforce assigned-lead scope before buyer/shortlist/property access, return no data for out-of-scope leads and roll back; unsupported admin/operations principals are rejected before database connection. No runtime source or permission behavior changed. Exact baseline comparison shows Source Tree 132/132 and Local Admin PostgreSQL 51/51 failed-test identities unchanged versus run #4173 on Node 22/24/26.

**Not accepted / deliberately deferred:** complete showing/feedback lifecycle, full predecessor-state transition graph and append-only feedback history; broad inherited Source Tree and Local Admin PostgreSQL regressions remain failed outside this focused slice. This is not full CRM regression or production readiness. Do not invent shortlist transitions or infer feedback policy from buyer reactions. External availability is not a reservation or guarantee.
 
### 4.6 Calendar / showings / feedback / reminders

**SOURCE ONLY / PARTIAL / NOT MOUNTED**

В source есть `crm-calendar-repository.mjs`, `crm-calendar-event-repository.mjs`, `crm-showing-feedback-repository.mjs`, `meeting-reminder-handler.mjs` и фоновые job primitives. Эти модули не включены в текущую CRM runtime composition и не представлены в проверенном BFF route allowlist. Полный сценарий календарь → показ → feedback → next action не подтверждён.

Не создавать календарь заново. Сначала проверить существующие repositories, SQL dependencies и контракт связки события с несколькими canonical properties.

### 4.7 Booking / deal lifecycle / documents

**PARTIAL SOURCE / NOT MOUNTED**

Есть `deal-repository.mjs`, `deal-lifecycle-repository.mjs`, `deal-document-register-repository.mjs` и базовая таблица сделок из migration `011_crm_deals.sql`. При этом deal lifecycle/document modules не подключены к `first-slice-crm-runtime.mjs` или CRM HTTP routes; в активном migration manifest нет полного набора donor lifecycle/document migrations. На 2026-12-24 `deal-lifecycle-repository.mjs` и его unit test присутствуют в main (источник из истории PR #151), но migration 061 сохранена только в `sql/deferred/pr151/`; Local Admin UI handoff из PR #151 в main не интегрирован. Это source presence, не рабочий handoff workflow.

Нельзя считать реализованными: developer booking confirmation, one-deal-per-booking, immutable booked-agent snapshot, signed-contract → `won`, document handoff и lifecycle transitions. Не писать их с нуля до проверки существующих modules и миграций.

### 4.8 Finance Core / commissions / agent payouts

**SOURCE + SCHEMA PRIMITIVES / NOT MOUNTED**

Есть `012_finance_core.sql`, `finance-repository.mjs`, `finance-read-model.mjs`, decimal-money guards и CFO Cockpit kernel/adapters/view-model. Finance repository/read model не подключены в `server.mjs`/CRM HTTP composition и не имеют подтверждённого operational finance UI/API path.

Отдельно существуют документы о комиссиях, документальном основании, cash receipts, reconciliation и выплатах агентам. Это не готовый финансовый workflow. Комиссия от застройщика, фактическое поступление, начисление агенту и выплата должны оставаться разными сущностями.

### 4.9 Background jobs / workflow / marketing / attachments / voice

- **Background queue:** migration `021_background_job_queue.sql`, repository/worker/scheduler source есть; worker и scheduler — отдельные entrypoints, не запускаются автоматически из основного Event Core server.
- **Workflow automation:** много contracts/repositories/graph/trigger/execution modules есть в source; не считать generic workflow engine включённым в пользовательский CRM runtime без конкретного route/worker wiring.
- **Marketing:** CRM marketing campaign/spend/analytics repositories и attribution contracts есть; полный campaign → lead → receipt/ROMI operational loop не подтверждён.
- **Attachments:** storage/scanning/ClamAV/S3 modules и contracts есть; полный user workflow, retention, route/role acceptance и operational storage не подтверждены.
- **Voice:** Event Core HTTP server подключает `/api/voice/transcribe`; это optional server-side transcription path. Provider credentials, privacy review и browser/device acceptance не подтверждены.


### 4.10 Дополнительные CRM-платформенные модули — уже есть, но не включены в первый runtime

**SOURCE ONLY / NOT MOUNTED / NOT ACCEPTED**

В Event Core source tree уже находятся следующие семейства. Они не подключены к текущему `first-slice-crm-runtime.mjs` и не должны разрабатываться заново без проверки конкретного gap:

- **Поиск и представления:** `crm-global-search-repository.mjs`, `crm-saved-view-repository.mjs`, `crm-filter-group.mjs`, `crm-filter-group-sql.mjs`.
- **Страницы записей и связи:** `record-page-layout-repository.mjs`, `record-page-widget-config-repository.mjs`, `record-page-widget-registry.mjs`, `record-relation-repository.mjs`, `object-field-metadata-repository.mjs`, `object-relation-metadata-repository.mjs`.
- **Object capability registry:** `object-capability-registry.mjs`, `object-capability-registry-v2.mjs`, `object-capability-client-metadata-v2.mjs`; отдельный root `src/object-capability-registry.mjs` также сохранён. Наличие нескольких версий не означает, что одна из них уже выбрана и включена в UI/runtime.
- **Панели и операции:** `crm-widget-aggregation-repository.mjs`, `crm-operations-repository.mjs`, `crm-notification-repository.mjs`.
- **Продажи и KPI:** `crm-sales-analytics-repository.mjs`, `agent-kpi-repository.mjs`.

Существуют также **marketing** модули: `crm-marketing-campaign-repository.mjs`, `crm-marketing-spend-repository.mjs`, `crm-marketing-analytics-repository.mjs`. Они не образуют принятую сквозную систему расходов → атрибуция → лид → поступившая комиссия → ROMI.

**Банковский импорт:** `tochka-bank-statement-adapter.mjs`, `tochka-statement-archive-storage.mjs`, `tochka-statement-import-pipeline.mjs` и registry contracts присутствуют в исходниках. Подключение к реальному банку, credentials, operational import, reconciliation и acceptance не подтверждены. Не считать это работающей банковской интеграцией.

**Вложения:** `crm-attachment-repository.mjs`, storage/scanner/ClamAV/S3 modules присутствуют; user-facing route, полноценный BFF workflow, storage deployment, retention и security acceptance не подтверждены. Их SQL находится среди deferred migration packages, а не в активном manifest 001–025.

**Local Admin:** `src/repositories/postgres-repository.mjs` присутствует, но текущий `src/server.mjs` в demo mode создаёт `LocalJsonRepository`, а в Event Core proxy mode отключает demo API. Не превращать Local Admin в параллельный canonical backend.

Правило для следующих этапов: прежде чем создавать «глобальный поиск», «сохранённые представления», «карточку объекта», «дашборд», «маркетинг», «банковскую загрузку», «вложения» или «workflow automation», сначала проверить перечисленные модули, их SQL в `deferred/`, UI callers и route wiring. Текущий первый релиз не должен ждать включения всех этих платформенных функций.

### 4.11 CFO Cockpit

**SOURCE PRESENT / ISOLATED**

Root `apps/cfo-cockpit/` и `src/finance/` содержат отдельный UI, расчётное ядро, adapters, snapshot parser и тесты. UI умеет отображать статус реестров и no-data state. Подключение к Event Core Finance ledger, банку, CRM и фактическим реестрам не подтверждено. Не считать его действующим бухгалтерским учётом или live CFO dashboard.

## 5. База данных и миграции

Канонический список Event Core находится в `server/sql/migrations.manifest.json`: 001–029. Важные последние миграции:
- 021 — durable background job queue;
- 022 — buyer purchase request discriminator;
- 023 — developer/project/property catalogue;
- 024 — buyer requirements и shortlist;
- 025 — Buyer Matching v2 metadata (`property_type_explicit`, `criterion_importance`);
- 026 — lead lifecycle versioning;
- 027 — employee temporary password and first-login challenge lifecycle;
- 028 — versioned contact points, manager-only identity review, alias merge/unmerge history and canonical contact identity projections;
- 029 — explicit `system.bootstrap` audit attribution for the one-time first-admin bootstrap; ordinary employee events remain employee-attributed.

`migration-runner.mjs`:
- требует отдельный `DATABASE_MIGRATION_URL`, не использует fallback на runtime `DATABASE_URL`;
- требует явное environment/database/role confirmation;
- отказывается от production-like targets, неподходящих ролей/версий PostgreSQL и неизвестной истории;
- сериализует миграции advisory lock;
- сверяет SHA-256 applied migrations;
- применяет DDL и ledger row в одной транзакции;
- не запускается автоматически при старте HTTP server.

**Ни одна миграция не считается применённой по факту наличия SQL.** Migration 028 была проверена на disposable PostgreSQL 16 (clean schema, legacy upgrade/backfill, collision/review/merge/unmerge/concurrency/idempotency and Chromium flow); это не подтверждает её применение к shared/production базе. Production не трогали. Отложенные SQL в `server/sql/deferred/` не входят в активный manifest и не должны исполняться автоматически.

## 6. Что реально готово, а что ещё нет

| Capability ID | Рабочий участок | Текущее состояние в main | Gate A checks | PR / provenance | Главный блокер / следующий gate |
|---|---|---|---|---|---|
| auth_sessions | Employee login/session | Login/logout, admin-only provisioning/reissue and employee-owned first-login are source-wired; focused L0–L2 PostgreSQL 16 + Chromium acceptance passed on PR #235 exact head; broad L3 and production acceptance remain incomplete | MVP-03 focused evidence: runs 52024975350, 52024975326, 52024975334, 52024975320, 52024975411 — focused PASS; broad legacy suites FAIL | #235 MERGED at fe4287751e82ba40a59a7daff91689a179d951a9 | Broad Source Tree/Local Admin finance-deal regression gaps; no production migration/deployment; MFA remains deferred |
| crm_leads_tasks_assignment_interactions | CRM leads/tasks/assignment/interactions | D-05 lead-read action and manager reassignment UI source-present; contacts repository composed, but `GET /api/crm/contacts` remains 404 | A-14–A-18, A-23–A-27, A-45, A-47 — NOT RUN | #209 CLOSED/UNMERGED donor; #215 OPEN/DRAFT interaction-history vertical slice; #216 OPEN/DRAFT superseded reassignment donor; #213 OPEN/DRAFT includes redundant D-05 hunk | Exact-SHA HTTP/browser acceptance; D-09 history remains deferred; legacy lead-list test markers are stale; contact workspace/API remains out of scope/404 |
| buyer_purchase_manual_intake | Buyer purchase manual intake | Source mounted / partial; provider E2E не принят | A-19–A-22, A-28, A-45 — NOT RUN | Отдельный текущий PR не зарегистрирован; source baseline | Provider/webhook ingress и duplicate-delivery E2E не приняты |
| developer_project_property_catalogue | Developer catalogue | Event Core mounted; Local Admin BFF route wired; acceptance pending | A-29–A-34 — NOT RUN | #175 MERGED — BFF catalogue route; runtime/browser acceptance не следует из merge | Catalogue provenance, staleness и role-scope acceptance |
| buyer_requirements_matching | Buyer matching | PR #178 merged: runtime/HTTP/BFF/UI source wired; owner-approved D-11 contract is external observation only; PR #241 candidate aligns repository, PostgreSQL fixtures/harness and Local Admin source/time display; acceptance pending | A-35–A-43, A-46, A-48 — NOT RUN | #178 MERGED; #241 OPEN/DRAFT current-main adaptation; #239 superseded by #241; #192/#209/#213 retained as donor provenance | D-11 CLOSED by owner 2026-12-27: use `external_availability` + `availability_checked_at`, expose source/time, no internal lifecycle or booking guarantee. Exact-head disposable PostgreSQL 16, SQL/JS parity and browser acceptance NOT RUN; held-showing positive path remains deferred with calendar |
| calendar_showings_feedback | Calendar/showings | Repositories source only; not mounted in current CRM runtime/BFF; runtime/UI AP-01 gate defaults disabled | A-42/A-43 test only the fail-closed Buyer Matching dependency; calendar itself outside Gate A | #180–#187, #196, #201–#204 CLOSED/UNMERGED donor stack; #213 OPEN/DRAFT is the consolidated AP-01 candidate. Keep all AP-01 migrations deferred. | At G244 comparison snapshot main f0b11980be3f1adf957733d3583a662ae609eac4, candidate was 70 ahead / 25 behind / 58 changed paths; runtime/BFF/UI candidate is not integrated; AP-01 migrations deferred; no feature acceptance |
| booking_deal_lifecycle_documents | Booking/deal lifecycle | Partial schema/repository primitives; not mounted | Outside Gate A | #151 CLOSED/UNMERGED historical provenance only | No accepted developer-confirmed booking, signed-contract→won or document workflow |
| finance_core | Finance Core / commission | Schema/repository/read-model primitives exist but are not mounted | Outside Gate A | No current PR mapped | No operational finance API/workflow; documentary commission basis and reconciled payout acceptance absent |
| background_jobs | Background queue | SQL/repository/worker/scheduler source exists; separate entrypoints, not automatically started with HTTP server | Outside Gate A | #151 CLOSED/UNMERGED historical workflow/worker provenance only | Worker registration, delivery, retry/dead-letter and duplicate-side-effect acceptance absent |
| cfo_cockpit | CFO Cockpit | Isolated UI/calculation kernel/adapters/snapshot; not ledger-connected; tests not executed | Outside Gate A | No current PR mapped | Canonical finance ledger connection and reconciled operational data absent |
| voice_transcription | Voice transcription | HTTP handler mounted; provider credentials, privacy and browser acceptance not verified | Outside Gate A | No current PR mapped | Provider/privacy/device acceptance absent |
| advanced_crm_search_saved_views_metadata_record_pages | Advanced CRM search / saved views / metadata / record pages | Source only; not mounted in current first-slice runtime | Outside Gate A | No current PR mapped | No selected/mounted runtime route/UI or accepted user workflow |
| object_capability_registry | Object capability registry | Multiple source versions exist; no canonical version selected or mounted | Outside Gate A | No current PR mapped | Select and reconcile one canonical version before any wiring; no parallel registry |
| marketing_campaign_spend_attribution_analytics | Marketing campaign / spend / attribution | Source only; no complete campaign→lead→receipt/ROMI loop | Outside Gate A | No current PR mapped | End-to-end attribution and financial reconciliation absent |
| crm_sales_analytics_agent_kpi | CRM sales analytics / agent KPI | Source only; not mounted in current first-slice runtime | Outside Gate A | No current PR mapped | Canonical metric definitions and reconciled data acceptance absent |
| attachments_storage_scanning | Attachments / storage / scanning | Source only; schema deferred; no accepted user workflow | Outside Gate A | #151/#202/#204 CLOSED/UNMERGED donors; consolidated PR #213 OPEN/DRAFT carries deferred AP-01 files. | User workflow, storage/retention/scanning security acceptance absent; AP-01 deferred and #213 not integrated |
| tochka_bank_statement_import | Tochka bank statement import | Source only; no live bank integration | Outside Gate A | No current PR mapped | Credentials, live bank connection, import and reconciliation acceptance absent |
| local_admin_postgres_repository_adapter | Local Admin PostgreSQL adapter | Source present but not used by current server entrypoint; Event Core remains canonical backend | A-34 only checks demo-backend isolation; it does not accept this adapter | No current PR mapped | Current Local Admin entrypoint uses LocalJson in demo mode; adapter not operationally selected |
| — | Full end-to-end buyer → commission | Not accepted; core buyer-to-matching is partially wired, downstream showing/deal/finance stages are not operational | Gate A does not cover complete lifecycle | See capability PRs above; open PRs remain candidates | End-to-end flow not accepted; Gate 0 and later gates remain incomplete |

## 7. Очередность разработки

Этот каталог отвечает только на вопрос «что присутствует в исходниках main, где лежит код и каков уровень wiring». Он не содержит собственного backlog и не назначает следующий этап. Единственная актуальная последовательность работ и критерии закрытия находятся в [Release Control](../releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md).

Не начинать заново Auth, CRM, developer catalogue или Buyer Matching. Не начинать calendar/showing, deal lifecycle или Finance по этому каталогу. Сначала выполнять только активный пункт Release Control; Draft PR остаются кандидатами, а не принятыми функциями.

## 8. Жёсткие бизнес-границы первого релиза

- Единственный тип заявки первого релиза: `request_type = purchase`.
- Клиент — покупатель. Застройщик — партнёр/поставщик объектов.
- Объект — квартира/юнит из каталога застройщика, а не собственность продавца.
- Rental и неизвестный запрос остаются unresolved / manager review, без автоматического превращения в purchase.
- `won` — только подтверждённый менеджером подписанный договор; `closed` — завершение работы агентства; не смешивать эти статусы.
- Подтверждение бронирования застройщиком можно зафиксировать без обязательной ссылки/вложения; документальное основание комиссии остаётся обязательным.
- Не создавать seller intake, secondary market, owner listings, rental workflow или Finance Agent в Phase A.

## 9. Проверки и ограничения аудита

- Tree inventory полный: 917 tracked blobs на audited main tree `97e4b8e91ecd13a058a4f54a9223581036359200`, GitHub tree не truncated (сверено в §13.1G85 Release Control).
- Проведена статическая инвентаризация/чтение исходников всех **130 Event Core server modules**, **8 Local Admin source modules** и **5 root finance/object-capability modules**; отдельно проверены entrypoints, runtime composition, CRM HTTP handler, BFF router/proxy, UI callsites и ключевые repositories.
- Прочитаны все **100 SQL-файлов** Event Core по текущему manifest; активный manifest содержит 25 зарегистрированных миграций (001–025), включая 024–025. Ни одна миграция не исполнялась.
- Проинвентаризированы все **147 Event Core server test files**, **20 Local Admin test files** и **5 root finance test files**; тесты не запускались. В них есть unit/contract и PostgreSQL assertion harnesses, но наличие теста не является результатом прохождения.
- Все **917 tracked paths** перечислены через полный Git tree. В текущем срезе `docs/` — 252 файла; `archive/` — 29, `releases/internal/` — 12, `spikes/` — 36. Ключевые актуальные документы прочитаны; архивы, внутренние release-артефакты и spikes не включены в current runtime.
- Исторический автоматический push-trigger после документационного коммита `ecc23b9` создал 15 GitHub check jobs, завершившихся до назначения runner (пустые steps и runner); это не является результатом тестирования приложения. В текущей инвентаризации GitHub Actions не запускались.
- PostgreSQL, browser, staging, deployment и production acceptance не выполнялись.
- Application-source baseline каталога: `5d7f4682fa7c494d106f892e41eb4dfa0f2fcadc`; repository-tree baseline: `97e4b8e91ecd13a058a4f54a9223581036359200` (917 blobs). Управляющие коммиты после source baseline не меняли application source. PR #175 объединён; BFF route gap каталога закрыт на уровне source. Миграции 024–025 зарегистрированы в manifest/runner, но не применялись к базе.

**Итог:** KEY OS не нужно начинать заново. В main уже лежит значительный объём Auth, CRM, buyer intake, developer catalogue, matching, calendar, deal, finance, jobs и CFO Cockpit кода. Главный незакрытый объём — не повторная разработка этих модулей, а правильное подключение существующих частей, устранение конкретных route/schema gaps и доказательная приёмка сквозного процесса.


## 9. Карта тестового покрытия в исходниках (инвентаризация 147 файлов)

В дереве `apps/event-core/server/tests/` обнаружено и пофайлово просмотрено **147 test/acceptance/assertion файлов**. Это карта написанных проверок, а не утверждение, что они выполняются или проходят.

### Покрытые исходными тестами области

- **Employee identity и security:** login/logout, session hash/expiry, Origin + CSRF, trusted principal, RBAC, rate limiting, credential provisioning/activation/reset, Argon2id, password policy, MFA/TOTP, bootstrap первого manager.
- **CRM first slice:** purchase-only manual lead intake, idempotency, контакты, lead assignment, scoped lead/task/contact access, interactions, task status, audit, HTTP/BFF boundaries.
- **Buyer matching:** v2 evaluator, explainability, SQL/JS parity, неизвестные и неподдерживаемые параметры, ранжирование.
- **Developer catalogue:** money precision, source freshness, developer/project/property repository, filters, HTTP permissions, availability semantics.
- **Calendar/showings:** multi-property links, event availability, idempotency, timeline projection, reminders/queue PostgreSQL assertions.
- **Deal lifecycle:** booking agent snapshot, reassignment, document register, lifecycle transition, signed date, developer handoff, scoped deal reads.
- **Finance Core:** schema, exact money, commission basis and documentary evidence, expenses, cash movements, reconciliation, finance read model, PostgreSQL assertions.
- **Workflow engine:** typed definitions, graph validation/normalization/compiler, version pinning, execution repository, queue/outbox, trigger dispatch, activation/deactivation and key-management contracts.
- **CRM platform:** global search, saved views, filter groups, object capability registry v1/v2, field/relation metadata, record page layout/widgets, marketing campaign/spend/analytics.
- **Attachments and bank statement ingestion:** MIME/OOXML validation, quarantine, ClamAV, S3-compatible private storage, Tochka read-only adapter, immutable archive, import/reconciliation contracts.
- **Migration/runtime safety:** active migration manifest 001–025, checksum/runner, PostgreSQL disposable-target safety, loopback and server wiring.

### Важные ограничения интерпретации

1. Часть файлов — unit/contract tests с mock/fake DB; часть — PostgreSQL assertion scripts, которым нужна специально созданная disposable PostgreSQL 16 database.
2. Наличие `*.postgres-assertions.mjs`, `postgres-acceptance.mjs` или `*-acceptance.mjs` не означает, что сценарий был запущен.
3. Текущие GitHub Actions не дали ни одного шага исполнения: 15 jobs завершились failure до назначения runner. Результат тестов неизвестен.
4. Поэтому текущий статус каждого тестового набора: **AUTHORED / NOT EXECUTED IN THIS AUDIT**, пока отдельный локальный прогон не даст доказательства.
5. Нельзя переписывать перечисленные подсистемы «с нуля». Сначала определить, является ли gap отсутствующим кодом, отсутствующим route/runtime wiring, миграцией или acceptance/deployment.

## 10. Практическое правило использования каталога

Для команды из 10 человек следующая работа должна быть не новым архитектурным проектом, а интеграцией уже существующих модулей в один путь:

`employee login → buyer lead → buyer needs → developer catalogue → matching → showing → booking → signed contract → commission basis → manager visibility`

Перед любой работой открыть Release Control и выполнить только его активный пункт. Этот каталог использовать как source map; он не разрешает создание модулей и не заменяет acceptance evidence.


## Current-main reconciliation addendum — 2026-12-24

**Audited main commit before this documentation update:** 6c1d21fc6ba54ae0da38f4f735f649796784866b. Current tree: 917 tracked blobs.

### PR #160 / PR #168 integration

PR #160 (336 commits / 87 changed paths) and PR #168 (43 commits / 14 changed paths) are CLOSED / MERGED through octopus merge b6681b8cfafb1d1744c2ad120d2dc7727b3cf848. Their branch refs remain as merged-head provenance; no deletion was performed. See repository inventory §13.1FN for merge ancestry and per-file blob comparison.

- Event Core main includes employee authentication, first-slice CRM runtime/HTTP, real-estate catalogue repository/routes and buyer-matching integration.
- Local Admin includes catalogue/buyer-matching workspace source and an explicit Event Core proxy allowlist. It still defaults to LocalJsonRepository when Event Core proxy configuration is absent.
- PR #168's catalogue migration is canonicalized as 023_real_estate_catalog.sql; 020_crm_history_integrity.sql remains the CRM migration. The old PR #168 020_real_estate_catalog.sql and standalone MIGRATION_REGISTRY.md are not current-main files.
- Main contains migrations.manifest.json (001–025), src/migration-runner.mjs and npm run migrate. The runner has explicit environment/database/role/manifest/checksum safeguards. The PostgreSQL 16 acceptance script is authored but NOT_RUN.
- Migration 023 is registered, not proven applied. No database or migration was touched.

### Current source and acceptance boundary

- Attachment storage/scanning modules remain source-only: server.mjs does not compose the storage factory or ClamAV scanner; AWS SDK dependencies are absent from package/lockfile; the environment sample and provider provisioning remain incomplete.
- Catalogue/auth/CRM source presence is not runtime acceptance. Node tests, PostgreSQL acceptance, browser/E2E, Actions, production runtime and deployment remain NOT_RUN / NOT_ACCESSED.
- Product status remains PUBLIC repository / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. Do not infer production readiness from merged PR status or source integration.

### Refreshed inventory counts

The repository inventory snapshot at `c151e9a8661bbc8a24cd621efba2b1a18184443f` contains 918 tracked files: 559 under candidate/, 465 Event Core files, 74 Local Admin files, 130 Event Core server source modules, 147 Event Core server test files, 100 Event Core SQL-directory files, 253 docs files, 29 archive files and 36 spike files. The recursive tree was complete (`truncated=false`). Main has advanced documentation-only commits since this inventory snapshot; the application-source baseline and these source-category counts remain unchanged. The machine-readable Source Manifest records the same counts and snapshot.


### Historical employee-auth runtime status — 2026-12-24 (superseded by G256)

This section is a historical snapshot of the pre-G256 source wiring and must not be used as the current status; see §6E G256.

The current Event Core `server.mjs` composes `createEmployeeLoginRuntime()` from required `first-slice-runtime-config` and mounts `employeeLoginHandler`, `employeeMfaHandler` and the CRM handler through `createKeyHttpServer()`. Password login and CRM are source-mounted. MFA is deferred for every role by the owner decision; `/api/auth/mfa/*` returns `404 mfa_deferred`. The `.env.example` values are local placeholders, not approved production parameters/secrets. No tests or runtime acceptance were run.


### Historical employee-auth lifecycle wiring — 2026-12-24 (superseded by G256)

This section is a historical snapshot of the pre-G256 source wiring and must not be used as the current status; see §6E G256.

The module list above is a source inventory, not proof that every module is composed. Current-main inspection confirms:

- Password login and the first-slice CRM handler are source-mounted by `server.mjs`; the MFA seam is mounted but deliberately returns `404 mfa_deferred` for every role.
- `employee-logout-http.mjs` and its unit test are present, but the runtime does not construct/return a logout handler, the Event Core HTTP server has no logout dispatch, and the Local Admin BFF/UI have no logout route/control. Current-session revocation is therefore a session-store primitive, not a connected logout flow.
- The browser CSRF token is held in memory only. The previously proposed `__Host-key_os_csrf` cookie restoration is absent from current `auth-ui.js`/ `app.js`; hard-reload session restoration is not wired.
- Session rotation and revoke-current primitives are source-present; revoke-all requires an injected policy callback not supplied by the current first-slice runtime.

These are source/wiring distinctions only. Do not mark logout, session restoration, offboarding or runtime acceptance as complete. No tests, Actions, server, browser, PostgreSQL, migration or deployment were run.


### Employee provisioning and credential lifecycle correction — 2026-12-24

Credential lifecycle modules are source-present, not mounted:

- `employee-credential-runtime.mjs`, `employee-provision-http.mjs`, `employee-credential-issue-http.mjs`, `employee-credential-public-http.mjs`, repository, email relay and delivery adapters have source/tests.
- Active `server.mjs` does not import the credential runtime; `http-server.mjs` has no provision, issue, activation or reset handler slots/routes. Local Admin BFF/UI has no employee-management panel or credential lifecycle endpoints.
- The public completion handler requires a mandatory rate-limit dependency; issue/delivery requires explicitly configured relay endpoint/token/public origin. No relay is provisioned.
- Migration 014 is present in the active manifest but unapplied/unaccepted. The local-only first-manager bootstrap was not executed.
- Thus owner-approved native employee accounts are a policy decision, not a delivered provisioning/activation/reset/offboarding workflow. Mark the lifecycle PARTIAL SOURCE / NOT MOUNTED / NOT ACCEPTED. No tests, mail relay, bootstrap, migration or deployment were run.


### Current-main worker/scheduler packaging and runtime boundary — 2026-12-24

The queue and scheduler source are separate entrypoints, not automatically started by Event Core HTTP. Current Event Core `package.json` has no `start:worker` or `start:scheduler` scripts; the entrypoint files are `src/background-worker.mjs` and `src/job-scheduler.mjs`. The worker registry contains only `system.noop.v1` and `calendar.meeting_reminder.v1`; attachment scan recovery is a separate periodic routine. Neither workflow trigger-dispatch nor workflow-execution handler is registered. The scheduler materializes recurring schedules only and does not dispatch the workflow outbox. No approved process supervisor, health/readiness, metrics/alerting or deployment acceptance is established. Treat background jobs as **SOURCE PRESENT / SEPARATE ENTRYPOINTS / NOT OPERATIONALLY DEPLOYED / GENERAL WORKFLOW NOT OPERATIONAL**.

### Current-main notification and reminder wiring correction — 2026-12-24

Notification and reminder modules are present in the candidate source tree but are not part of the current first-slice runtime surface:

- `crm-notification-repository.mjs` is not constructed/injected by `first-slice-crm-runtime.mjs`; `crm-http.mjs` has no notification route; the Local Admin BFF's 15 current CRM patterns and the 17 current authenticated-workspace callers contain no notification endpoint/caller.
- `meeting-reminder-handler.mjs` is registered by the separate background worker and persists only an in-app reminder row. It does not call an email, push, SMS or messenger provider.
- `crm-calendar-event-repository.mjs` contains queue enqueue logic but is not composed or routed by the current first slice. The previously proposed `scheduleReminders` option is not implemented by its current constructor.
- Active migration manifest remains 001–025; calendar/reminder schema is deferred and the historical `036_calendar_reminder_notifications.sql` path is absent from current main.

Classify notifications as **SOURCE PRESENT / NOT MOUNTED / NOT UI-WIRED / NOT ACCEPTED** and external-channel delivery as **NOT IMPLEMENTED**. Do not revive historical route matrices as current-main API evidence.


### Current-main notification inbox and reminder boundary — 2026-12-24

The presence of `crm-notification-repository.mjs` in the source tree is not a mounted inbox capability.

- Current `first-slice-crm-runtime.mjs` does not compose `crm-notification-repository.mjs`; current `crm-http.mjs` has no notification route; Local Admin BFF/server/app.js expose no notification route or inbox UI.
- The repository queries tables outside active manifest 001–025: `key_calendar_events` and `key_calendar_event_attendees` are deferred (035); `key_calendar_reminder_notifications` is deferred (036); workflow notification schema is deferred (032); `key_notification_receipts` has no definition in the active migration set.
- `background-worker.mjs` registers `calendar.meeting_reminder.v1`, but `meeting-reminder-handler.mjs` reads deferred calendar tables and inserts only into deferred `key_calendar_reminder_notifications`. The calendar event repository that enqueues jobs is not composed into first-slice runtime and has no current HTTP route.
- The handler creates an in-app notification row only. There is no email, push or external provider adapter; no current inbox route/UI consumes the row.
- Worker/scheduler are separate source entrypoints without package start scripts or accepted process supervision (see the preceding G103 addendum).

**Correct status:** notification repository = SOURCE_PRESENT / NOT_MOUNTED / ACTIVE_SCHEMA_INCOMPLETE; meeting reminder handler = SOURCE_REGISTERED / REQUIRED_SCHEMA_DEFERRED / NO_ACTIVE_PRODUCER; user-facing inbox = NOT_MOUNTED; external delivery = NOT_IMPLEMENTED; end-to-end acceptance = NOT_RUN. Do not mark CRM-11 delivered.


### Current-main notification and reminder availability — 2026-12-24

- `crm-notification-repository.mjs` is source-present but is not constructed/injected by `first-slice-crm-runtime.mjs`; current `crm-http.mjs` has no notification GET/mark-read route. Local Admin BFF and app.js have no inbox route/UI. Notification repository query/read-receipt code is therefore **SOURCE ONLY / NOT_MOUNTED**.
- `background-worker.mjs` does register `calendar.meeting_reminder.v1`. Its handler revalidates the event and attendee and writes an idempotent in-app row to `key_calendar_reminder_notifications`; it does not send email, push or external-provider messages.
- The handler depends on deferred calendar schema migration 035 and reminder table migration 036, both outside active manifest 001–025. Current first-slice runtime does not compose the calendar-event repository; current CRM HTTP/BFF/UI do not expose calendar routes.
- `key_notification_receipts` is not in active manifest 001–025. The notification repository also queries deferred workflow/calendar tables; its task-due and first-response projections are not a current-main user-facing inbox.
- Selected current CRM producers write audit events (e.g. lead assignment/reassignment, interaction/task creation and task status change), but there is no mounted notification read path. No current first-slice event producer is composed with the calendar repository to enqueue meeting-reminder jobs.

**Status:** notification inbox/read receipts = **NOT_MOUNTED**; calendar API/UI = **NOT_MOUNTED**; meeting-reminder handler = **SOURCE_REGISTERED / SCHEMA_PREREQUISITES_DEFERRED**; external delivery = **NOT_IMPLEMENTED**. This does not change the background worker's separate-entrypoint status or generic workflow runtime gates. No tests, Actions, worker, scheduler, database, migration, browser, provider, email, push or deployment were executed.

### Current-main workflow producer and notification dependency correction — 2026-12-24 (G125)

- The five enabled workflow trigger types have corresponding domain audit writes, but current `manual-lead-repository.mjs`, `crm-repository.mjs` and `lead-assignment-repository.mjs` do not call the outbox repository. Classify them as **AUDIT_EVENT_SOURCE_PRESENT / OUTBOX_APPEND_NOT_WIRED**, superseding older catalog/audit language that described all five as transactional outbox producers.
- The only outbox append call site found outside the outbox repository and tests is `crm-showing-feedback-repository.mjs`; it is not composed by current `first-slice-crm-runtime.mjs` and requires deferred migrations 040/064. Outbox `enqueuePending` has no runtime caller; worker registers neither workflow dispatch nor execution job types.
- `crm-notification-repository.mjs` is a derived 14-query inbox projection, not an event consumer. Its all-or-nothing `Promise.all` references deferred 030/031/032/035/036 and showing columns from 054, so active manifest 001–025 cannot satisfy it. It remains unmounted/unrouted.
- Calendar repository does contain direct 24h/1h queue enqueue on create/update, using the transaction client. It remains uncomposed/unrouted in current first-slice runtime. The registered reminder handler revalidates and writes only a deduplicated in-app row; it does not call external channels. Calendar schema is deferred (035/036/054/057; catalogue dependency 023).

**Current-main status:** generic workflow dispatch NOT_OPERATIONAL; notification inbox NOT_MOUNTED / SCHEMA_INCOMPLETE; calendar reminder producer NOT_REACHABLE_FROM_FIRST_SLICE; reminder handler SOURCE_REGISTERED / IN_APP_ONLY. No source, schema, route, policy or product boundary was changed. No tests, Actions, worker, scheduler, database, migration, browser, provider or deployment were run.


### Current-main import/export and data portability boundary — 2026-12-24

No general CRM import/export or data-portability capability is present in the inspected current-main application surface:

- `crm-http.mjs` has no CSV/XLSX import/export, bulk export or data-portability route; `first-slice-crm-runtime.mjs` composes no import/export service.
- Local Admin BFF and app.js have no import/export allowlist, UI, mapping/preview or generated-file download flow.
- No staging/preview/validation/deduplication/merge/error-report/commit pipeline or export job/field-row policy/audit receipt was found.
- Existing CRM list endpoints are scoped operational reads, not an export API. The Tochka statement pipeline is a separate unmounted finance-specific draft, and attachment download is a separate dormant candidate subsystem.
- The legacy `responsible_id` external-consumer worksheet is still a blank collection template; external BI, scheduled reports, spreadsheet, integration and operator consumers remain unaudited. Do not change the legacy column or claim compatibility closure.
- Legacy CRM data migration has no approved source dataset, mapping, canonical ID strategy or reconciliation policy.

**Status:** GENERAL_IMPORT_EXPORT = NOT_IMPLEMENTED / NO_ROUTE / NO_UI; LEGACY_DATA_MIGRATION = NOT_AUDITED / NO_APPROVED_SOURCE. No tests, Actions, data export/import, database, migration or deployment were executed.

### Current-main import/export and data-portability status — 2026-12-24 (G127)

OPS-05 is **MISSING / NOT_IMPLEMENTED / NOT_AUTHORIZED** in the current first-slice API/BFF/UI. Event Core CRM HTTP has no import/export, CSV/XLSX, bulk job, file-generation or portability route; Local Admin's 15-pattern BFF allowlist and authenticated UI have no such route/control. The BFF is JSON-only (upstream JSON parse, 262,144-byte response cap), not a streaming/binary export transport. No CSV parser, spreadsheet staging/preview/mapping, duplicate-review workflow, row-error report, import history or idempotent batch commit was found in app source. XLSX support in the attachment content validator is file-type validation, not spreadsheet import.

The attachment repository's `createDownload` method is a source-only narrow signed-URL primitive with parent-scope/availability checks and a download audit row; it is not composed in the current first-slice runtime, has no HTTP/BFF route and requires the disabled-by-default storage adapter. It is not a current download feature or a general data export. Form webhook ingress is a single provider-specific submission path, not bulk import; catalogue CRUD/search is not a property-feed importer.

Infrastructure portability design (containers, standard PostgreSQL/migrations, S3-compatible storage, independent backup/export copy) is architecture guidance, not an implemented user-level data export or verified exit/recovery process. External consumers of legacy `responsible_id` remain unverified. Any future import/export requires a named source/use case, canonical external IDs, staging/preview, explicit duplicate review, idempotency, scoped row/field projections, audit/provenance, retention and lawful-purpose decisions. No source, schema, route, UI, policy or data changed; no tests, Actions, import/export, database, migration, runtime, browser or deployment was run.

### Current-main lead assignment and legacy assignee status — 2026-12-24 (G128)

Migration 017 is active in manifest 001–025 and provides assignment versions, lead/task assignment history and command receipts. The first-slice runtime composes the manager assignment runtime; CRM HTTP and Local Admin BFF expose the assignment preview/command path. The command updates `responsible_user_id`, task `assigned_to`, history, receipt and audit transactionally; it does not write legacy `responsible_id` or workflow outbox. Targeted source search in Event Core `server/src` and Local Admin `src` found no runtime `responsible_id` reference. Migration 001 defines the legacy field; migration 004 preflight/backfill reads it once and preserves it. Issue #45 external consumer verification remains OPEN; no change to legacy field is authorized.


### Current-main voice transcription boundary — 2026-12-24

- Event Core `server.mjs` mounts `POST /api/voice/transcribe` through `http-server.mjs`; this is a separate optional server-side path, not part of the first-slice CRM runtime.
- Authentication accepts either a server-to-server `VOICE_API_TOKEN` bearer or `X-Authenticated-User` only when `VOICE_TRUST_PROXY_AUTH=true`. The latter is fail-closed to loopback binds by `assertSafeVoiceProxyBinding`; a trusted same-host proxy must strip client-supplied identity headers and inject the authenticated session identity. Remote/container proxy support is not established.
- The service-token path has no application-level source-IP allowlist; keep it private to trusted server-to-server callers and do not expose the token to a browser.
- Audio up to 20 MiB is sent to OpenAI Audio Transcriptions. The handler returns transcript/model metadata and intentionally does not persist or log audio/transcript content. The default per-principal limiter is process-local (12 requests / 60 seconds), timeout 45 seconds, provider response cap 64 KiB; these are not distributed production quotas.
- Current Local Admin BFF/server has no voice route and current app.js does not configure `window.KEYVoiceCloudConfig`; there is no current authenticated browser/device workflow.
- `OPENAI_API_KEY` is server-side configuration only; the checked-in `.env.example` contains a placeholder, not a credential. Provider readiness is not verified.
- Consent, lawful basis, purpose limitation, provider data-processing terms, retention/deletion, user disclosure, CSRF/Origin/session integration and device/browser acceptance remain open. D-12 remains OPEN.

**Status:** HTTP_HANDLER_MOUNTED / OPTIONAL_SERVER_SIDE_ONLY / NO_LOCAL_ADMIN_UI_OR_BFF / AUTH_AND_PROVIDER_NOT_ACCEPTED / PRIVACY_POLICY_OPEN. Do not treat route presence as a user-facing or production-ready transcription capability. No provider call, test, Actions, runtime, browser, source, secret or deployment was performed.


### Current-main contact API and Local Admin surface boundary — 2026-12-24

The contact repository is composed, but the current contact capability is narrower than the historical contact-browser/generic-record matrix suggests:

- Event Core exposes only `GET /api/crm/contacts/:id`. It calls `contactRepository.getContactForAssignedLead(principal, contactId)`; the repository requires an active `agent` principal and an EXISTS lead whose `responsible_user_id` equals that agent. It returns only `id,name,phone,email,created_at,updated_at`; attribution and raw metadata are excluded.
- `GET /api/crm/contacts` returns 404. There is no `GET /api/crm/contacts/:id/leads` route and no generic `/api/crm/records` list/detail route in current `crm-http.mjs`.
- The Local Admin BFF allowlist has no contact or generic-record route; current `app.js` has no contact-list/detail/widget caller. It shows contact fields inside an agent's lead detail; the manager lead view withholds them and displays the assigned-agent boundary.
- No manager contact-detail endpoint or contact search/list is mounted. The direct Event Core detail endpoint is not exposed through Local Admin.
- The HTTP route relies on repository-level active-agent and assigned-lead checks; it does not explicitly invoke a named `contact.read.via_assigned_lead` action. This is a D-05 action-matrix consistency gap, not evidence that the SQL assignment scope is absent.

**Correct status:** contact repository = COMPOSED; direct Event Core detail = AGENT_ONLY / ASSIGNED_LEAD_SCOPED / MINIMIZED; contact list/search = NOT_IMPLEMENTED; Local Admin contact workspace/BFF = NOT_MOUNTED; manager direct contact detail = NOT_AVAILABLE; named action wiring = GAP_REQUIRES_RECONCILIATION. Do not count the historical contact browser/widget as current capability.

### Contact identity / deduplication current-main reconciliation — historical snapshot 2026-12-24 (G131; superseded by PR #252)

**Historical note:** the following table records the pre-implementation gap on main as of 2026-12-24. It is not the current runtime state; see §4.2.1 for the merged implementation and acceptance.

| Surface | Current source state | Release interpretation |
|---|---|---|
| Provider ingress | Composed in `server.mjs`; auto-attaches to one existing phone/email match; cross-contact mismatch returns 409; no durable review case; differing field values enter `raw_metadata.contactConflicts`. | PARTIAL; violates no-silent-attachment review invariant. |
| Manual purchase intake | Composed in first-slice runtime and manager POST route; any phone/email match returns 409 before contact/lead insertion; no review case. | PARTIAL; no safe preserved enquiry/review path. |
| Normalization | Migration 007 and provider app use Russian 10/11-digit leading 7/8 phone key; not universal/international policy. Email application trims/lowercases, SQL unique index lowercases only. | POLICY / LEGACY DATA GAP. |
| Contact update | SQL update method exists in `crm-record-command-repository.mjs`; not composed/routed in current first slice; no shared collision review. | SOURCE ONLY / NOT MOUNTED. |
| Review spike | Provisional contact, multi-valued contact points and all-candidate review case; isolated proof, no canonical migration/writer cutover. | KEEP AS PROOF, NOT SHIPPED. |

Historical status as of 2026-12-24: CRM-04 = PARTIAL / INCONSISTENT / NOT RELEASE ACCEPTED. Superseded for the Issue #33 slice by PR #252. Legacy unique indexes remain; no production migration or index retirement is authorized.


### Current-main external form ingress boundary — 2026-12-24

The current Event Core server mounts a separate signed provider-ingress path; this is not the employee-entered purchase-only CRM route and is not a verified provider integration.

- `server.mjs` composes `createIngressHandler({ repository: createLeadRepository(pool), providerSecrets: { [FORM_PROVIDER_ID || 'external-form']: FORM_WEBHOOK_SECRET } })`. `http-server.mjs` mounts `POST /webhooks/forms/:provider`; `POST /internal/leads` returns `410 direct_ingress_disabled` even with the reserved internal bearer.
- The webhook verifies HMAC-SHA256 over the exact raw body using `X-Key-Signature` or `X-Webhook-Signature`, then normalizes selected fields and writes to canonical Event Core `key_leads`. New submission response is 202; duplicate provider/submission identity is 200; invalid signature is 401; contact identity conflict is 409; persistence failure is retryable 503.
- The repository uses a transaction-scoped advisory lock plus unique `(provider, submission_id)` key. This is source-level idempotency; provider retry semantics and real duplicate-delivery acceptance remain NOT_RUN.
- The normalizer does **not** set `request_type` or capture a consent record. The insert omits `request_type`; migration 022 allows NULL for unresolved historical/external leads and only permits non-null `purchase`. Never infer purchase from `interest_type`, property code, free text or UTM.
- Provider identity is taken from the route, but the configured provider map currently contains one `FORM_PROVIDER_ID` and one `FORM_WEBHOOK_SECRET` (default ID `external-form`). No actual provider-specific signature/event/retry contract is verified.
- No signed timestamp/replay window or application-level webhook rate limiter is present; request body is bounded by the generic 256 KiB JSON limit. Source/channel and interest fields are normalized strings, not a provider-specific allowlisted schema.
- The Event Core README's old statement that the final CRM is unidentified is historical: Event Core is now the canonical CRM owner. The external form provider remains unidentified, and no outbound sync to a third-party CRM is implemented.

**Status:** EXTERNAL_FORM_WEBHOOK = SOURCE_MOUNTED / HMAC_AUTHENTICATED / TRANSACTIONAL_IDEMPOTENCY_SOURCE_PRESENT / PROVIDER_E2E_NOT_ACCEPTED / REQUEST_TYPE_NULL_UNRESOLVED / CONSENT_AND_REPLAY_POLICY_OPEN. Manual purchase intake remains a distinct manager-only path requiring `requestType='purchase'`. No real provider, client data, tests, Actions, runtime, database or deployment was used in this review.


### Current-main contact route and workspace boundary — 2026-12-24

- Current Event Core CRM HTTP exposes only agent-scoped `GET /api/crm/contacts/:id`, backed by `contact-scope-repository.mjs::getContactForAssignedLead`. The repository requires an active agent and an assigned lead and returns a minimized contact projection.
- `GET /api/crm/contacts` returns 404; no contact collection/list/search route exists.
- Current Local Admin BFF allowlist and app.js have no contact-detail caller or dedicated contact workspace. The direct contact-detail endpoint is Event-Core-only, not a user-facing Local Admin path.
- The current UI displays contact fields within the agent's assigned lead detail. Manager lead list/detail projections intentionally omit contact ID and contact PII; no manager contact-detail route is available.
- `crm-record-command-repository.mjs::updateContactDetails` is source-only: it is not composed in `first-slice-crm-runtime.mjs`, and no contact PATCH route is mounted. Do not treat it as an active contact-edit capability.
- The route/role/UI matrix and caller matrix already record these boundaries; their earlier feature-branch contact search, contact-linked leads and generic record-page claims are not current-main capabilities.

**Status:** CONTACT_DETAIL = EVENT_CORE_AGENT_ONLY / NOT_IN_BFF / NO_STANDALONE_UI; CONTACT_LIST_SEARCH = NOT_IMPLEMENTED; CONTACT_EDIT = SOURCE_ONLY / NOT_MOUNTED; MANAGER_CONTACT_ACCESS = NOT_AVAILABLE. Preserve current least-privilege scope; do not broaden contact routes or BFF allowlists without an approved UX, role policy, projection and acceptance plan. No source, route, BFF, UI, permission, test, Actions, runtime, browser or database was changed or executed.


### Current-main metadata and object-capability registry boundary — 2026-12-24

- `object-field-metadata-repository.mjs`, `record-page-layout-repository.mjs`, `record-page-widget-config-repository.mjs`, `object-capability-registry.mjs`, `object-capability-registry-v2.mjs` and `object-capability-client-metadata-v2.mjs` are source-present.
- None is composed into `first-slice-crm-runtime.mjs`; current `crm-http.mjs` exposes no metadata/custom-value/page-layout/widget-config or capability-metadata route.
- Current Local Admin BFF and app.js expose no matching route, editor or record-page metadata consumer.
- V1 and v2 registries coexist; no canonical version is selected. V2 has no runtime consumer; the client-safe projection is a pure source helper, not an endpoint.
- Registry declarations deliberately contain no role grants, record scope or authorization. UI capability metadata cannot grant access or replace named server-side authorization.
- The 2026-12-12 Metadata Write Contract Trace is a branch-specific static trace using feature-branch SHAs. Its MATCHED payload rows do not describe current-main routes/UI; the current-main correction is appended to that trace.
- ADM-01 remains SOURCE_PRESENT / CONTRACT_ONLY / NOT_MOUNTED / NOT_RELEASE_ACCEPTED. Keep v1/v2 and write repositories as dormant source until one version is selected and its adapters, field policy, permission boundary and UI consumer are accepted.

No source, schema, route, BFF, UI, registry selection, permission, test, Actions, runtime, browser, database, migration or deployment was changed or executed.

### Current-main generic record and relation runtime boundary — 2026-12-24 (G134)

Generic record browsing and metadata-driven relations are SOURCE-PRESENT / DEFERRED-SCHEMA / NOT-COMPOSED / NOT-ROUTED / NOT-RELEASE-ACCEPTED.

- Active migration manifest is 001–025. It includes `023_real_estate_catalog.sql`; relation DDL `022_object_relation_metadata.sql` and `023_record_relations.sql` exists only under `sql/deferred/pr151/` and is not active. Relation tables referenced by dormant repositories are not part of the active schema.
- Current `server.mjs` mounts `createFirstSliceCrmRuntime`. That runtime does not compose `crm-record-scope-repository`, `lead-relations-scope-repository`, `record-relation-repository`, object/relation metadata, generic filter-group, record-page layout or widget repositories.
- Current `crm-http.mjs` has no generic `/api/crm/records`, lead-relations, record-relations or contact-leads routes. Local Admin BFF has no matching allowlist; current authenticated UI has no verified caller. Contact collection/search remains unavailable.
- Dormant generic contact projection includes name/phone/email for an active manager agency scope. Dormant lead/relation readers also return contact phone/email to manager principals. These are latent policy blockers, not active exposures. Current manager lead access does not imply contact PII access.
- Dormant relation `add/remove` source has no `key_audit_events` write; a `created_by/created_at` link row does not preserve removal history. Do not route it before relation mutation permission/audit policy is resolved.

Historical route/caller matrices that mark these routes SOURCE_TRACED refer to an earlier feature-branch surface. Current-main contact route correction and this G134 boundary supersede those claims. Keep source and deferred SQL; do not delete or activate. No source/schema/route/BFF/UI/policy change, migration, test, Actions, runtime, browser, DB or deployment was made.

### Contact relationships and linked-record PII projection — current-main reconciliation (2026-12-24, G134)

The active first-slice runtime composes only `contact-scope-repository.mjs` for direct contact detail. It does not compose `lead-relations-scope-repository.mjs` or `crm-record-scope-repository.mjs`; `crm-http.mjs` has no generic `/api/crm/records` route or contact-leads route. The only direct contact endpoint remains Event-Core-only `GET /api/crm/contacts/:id`, agent-only through at least one currently assigned lead, with the minimized contact projection. The BFF does not expose it.

Manager lead list/detail remains minimized and omits contact ID and direct contact PII. Agent task read includes `contact_id`/`lead_id` identifiers under the task-assignee OR current-lead-owner rule, but not contact name/phone/email; task visibility does not inherit contact/lead detail access. Treat contact IDs as linkable personal-data metadata.

**Dormant source risk:** `lead-relations-scope-repository.mjs` has a manager branch that returns contact PII, interaction notes and task descriptions for agency leads. `crm-record-scope-repository.mjs` has a manager-wide contact projection and contact-to-leads helper; related-field projections can also return contact name/phone/email, while task/interaction projections include free text. Neither repository is composed or routed in current main. These are not current reachable capabilities, but must not be wired as-is because they exceed the owner-approved manager lead/contact separation and leave native/free-text field policy open.

Migration manifest contains 009 and 020 relational-integrity entries; this is source-level schema evidence only, not proof of any target database's applied migration state. Contact-scope unit/PostgreSQL acceptance source includes shared-contact A/B visibility and unrelated-agent C denial, but tests remain NOT RUN.

**Disposition:** KEEP narrow contact scope and minimized manager lead projections; KEEP generic/relationship repositories as dormant source pending dependency review; do not mount, route, delete, or widen access without explicit policy, action mapping, field projection and scope acceptance. CRM contact relations = PARTIAL / SOURCE-ONLY BEYOND FIRST SLICE / NOT RELEASE ACCEPTED.

### Global search current-main boundary — 2026-12-24 (G137)

`crm-global-search-repository.mjs` and its interaction source-contract test remain in the tree, but the repository is not imported by `first-slice-crm-runtime.mjs`; current `crm-http.mjs` has no `/api/crm/search` branch; Local Admin BFF has no search allowlist pattern; and current `app.js` has no authenticated global-search caller/result navigation. Global search is therefore **SOURCE_ONLY / NOT_MOUNTED / NOT_BFF_OR_UI_WIRED / NOT_ACCEPTED**.

Dormant SQL scope for agents is per-object (assigned lead, contact linked to assigned lead, task assignee OR lead owner, interaction/deal current lead owner). The manager branch removes these CRM predicates and would return agency-wide contact PII, tasks and interaction history, conflicting with current manager lead/contact separation and agent-only task/private-interaction read boundaries. The result projection includes contact phone/email in contact subtitles and interaction notes in interaction subtitles; developer phone/email are searchable even though not returned, creating a FIELD-05 discovery side channel. Results are date-sorted, capped at 60 and have no continuation token.

The interaction test file expects result-label/navigation patterns absent from current `app.js`; source contract is mismatched and unrun. Main Source Manifest already records the advanced CRM search/saved views/metadata/record-pages bundle as SOURCE_ONLY_NOT_MOUNTED. CRM-07 should remain source-only, not VERIFIED_RUNTIME or release-accepted. Keep source/test as provenance; do not wire until manager/agent policy, named read action, field projection, free-text handling, FIELD-05 searchability, ranking/pagination and end-to-end acceptance are approved.

## 6A. Live PR and schema-drift refresh — G244 (2026-12-25)

At the G253 final synchronization review, live main was `72e5ef21f75249964b3e4886cd75f3002c5bab97`. Compared with the application-source baseline `f70a8094ca0e18c2755ce65b504c9c53c90cd872`, main is 100 commits ahead / 0 behind with 14 changed paths: two test-only fixture files and twelve documentation/control files. No application runtime/source module, SQL migration, workflow or runtime configuration changed. The complete recursive tree remains 1,038 entries / 918 blobs / 253 docs, not truncated. The test-only fixture corrections remain NOT RUN.

Live open Draft PRs:
- #213 — AP-01 consolidated candidate; head 413aeeca7bc896b12c6742e08c098a9ac8fed17b; 70 ahead / 25 behind / 58 changed paths at G244 comparison snapshot main f0b11980be3f1adf957733d3583a662ae609eac4; GitHub mergeable=false. Do not merge. Its broad candidate contains AP-01 and other donor changes.
- #215 — agent-scoped interaction-history candidate; head ae90513dbd09026f2fe93b0e625da2b9ce878ec9; 1 ahead / 25 behind / 8 changed paths at G244 comparison snapshot main f0b11980be3f1adf957733d3583a662ae609eac4; GitHub mergeable=false. Shares crm-http.mjs, public/app.js and BFF surface with other work; not integrated.
- #216 — manager reassignment UI candidate; head 77852b82781767c633c14209470b513eac8a6665; 8 ahead / 25 behind / 2 changed paths at G244 comparison snapshot main f0b11980be3f1adf957733d3583a662ae609eac4; GitHub mergeable=false. Shares public/app.js with #213/#215; full Local Admin suite has 64 failures and requires exact-base comparison; keep Draft.
- All three are OPEN / DRAFT / UNMERGED. GitHub now reports mergeable=false for all three; each candidate was diverged from the G244 comparison snapshot main with a 25-commit main-side delta. Do not merge.

Donor status refresh: #180, #181, #182, #183, #184, #186, #187, #192, #196, #201, #202, #204 and #209 are CLOSED / UNMERGED. Their branches and provenance remain preserved; closure does not mean their unique work was discarded.

Historical current-main blocker (superseded 2026-12-27): owner approved D-11 Option A for MVP-04. PR #241 adapts Buyer Matching repository and fixtures to migration 023 `external_availability`, requires `availability_checked_at`, and exposes source/check time in Local Admin. This is candidate source, not accepted runtime behavior; PostgreSQL 16, SQL/JS parity and browser acceptance remain NOT RUN.

No tests, GitHub Actions, PostgreSQL, runtime, browser or deployment acceptance were run for this refresh.
## 6B. Candidate CI evidence refresh — G246 (2026-12-25)

Exact PR-head check results: #213 6/17 success, #215 7/17 success, #216 6/16 success. All three are still OPEN/DRAFT and all have failing checks. Narrow Argon2id and opaque-session resolver checks pass; this does not accept Gate A auth/session behavior.

Shared candidate failures:
- Local Admin auth/UI suite: 64 failures on each candidate. `lead-list-request-sequence` and marketing UTM/campaign projection assertions are named examples. No base-main run exists, so pre-existing vs candidate-introduced remains unresolved.
- Source integrity: all three candidates fail the SHA-256 check for `apps/event-core/server/package-lock.json`. The lockfile blob is identical on main and all candidate heads, so this is a main-shared baseline checksum mismatch, not a change introduced by these PRs. Main itself has no check run.
- Event Core PostgreSQL acceptance: all three candidates fail at manual-lead creation because the fixture passes unsupported `property`, `interestType`, `status` and omits required `requestType='purchase'`. The repository source blob is identical on main and all three candidate heads. This is a shared source/test contract mismatch; do not weaken repository validation to accommodate the stale fixture.
- PR #213's separate spike proof fails on missing `i.calendar_event_id` in the legacy spike schema; PR #215's equivalent proof passes. This is not current first-slice runtime acceptance.

Gate A matrix remains NOT RUN on main. Candidate CI evidence is recorded separately from main acceptance. D-11 is now owner-resolved; PR #241 carries the bounded schema/repository/test/UI adaptation. Exact-head disposable PostgreSQL 16 and browser acceptance remain pending.

### Historical G249–G252 acceptance supplement — catalogue and Local Admin (superseded by G256)

This section is a historical snapshot of the pre-G256 source wiring and must not be used as the current status; see §6E G256.

The developer/project/property catalogue is source-wired through Event Core HTTP, Local Admin BFF and UI, but remains **NOT ACCEPTED**. Exact evidence and SHA references are in Release Control §§G249/G251 and Acceptance Matrix §12/§6C/§G252. All affected Gate A rows remain NOT RUN.

- Catalogue source tests are not limited to the five repository read/query tests. Separate contract tests cover decimal-text money, source/check timestamps, external-availability semantics, canonical parent identifiers and numeric bounds. Event Core HTTP tests cover authorized agent reads, manager-only writes, agent denial, optimistic version tokens, unknown-query rejection and fail-closed mutation checks. PostgreSQL assertion sources exist but have not been executed.
- The repository read-test fixture was corrected on main by test-only commit `3621a3d7330d53f635b8f899aa367306e732937b` to use `externalAvailability` rather than the unsupported property `status` filter. This is a fixture correction, not a test PASS.
- Local Admin has BFF route/CSRF tests, a catalogue BFF HTTP integration test using a stub upstream, and a proxy-mode integration test verifying demo JSON APIs are disabled when Event Core mode is active. These are authored contracts, not browser acceptance.
- The catalogue UI request-sequence test is source-drifted: it expects obsolete `renderRealEstateCatalogPanel` and request-sequence markers absent from current `renderRealEstateCatalogWorkspace` / `loadRealEstateCatalog`. The loader has no request-ownership guard; stale responses can overwrite newer catalogue state. Treat the test as AUTHORED_BUT_SOURCE_MISMATCH, not passing coverage. A-48 remains NOT RUN with an open implementation defect.
- The UI displays source/check metadata and explicitly avoids claiming reservation or guaranteed availability. It does not establish a freshness TTL and requests up to 100 records without UI page navigation.
- A-45 manager intake/inspection/initial assignment is source-present; reassignment with explicit task handoff remains only in PR #216. A-46 has no dedicated complete Buyer Matching UI contract test. A-47's role/tab test is stale against current URL-state functions; separate Agent A/Agent B browser evidence is absent.
- No tests, Actions, PostgreSQL, runtime or browser acceptance was run. No Gate A status is upgraded.

## 6D. D-05 lead-read authorization implementation — G255 (2026-12-25)

- Current `crm-http.mjs` blob `e4670d6472adf7686ddc0856ed75f70adf0ee569` adds `canReadLead`: manager requires `lead.read.agency`; agent requires `lead.read.assigned`. The check runs before both lead collection GET and lead detail repository access. Missing policy, false result or thrown policy fails closed with 403.
- `authz.mjs` action policy permits `lead.read.assigned` only for agent and `lead.read.agency` only for manager; `first-slice-crm-runtime.mjs` injects the action authorizer from the employee-auth runtime.
- Focused `crm-http.test.mjs` blob `44867db592dbd2031b43e240f87aaa487f22df92` covers manager/agent action selection and missing/false/throwing policy before repository calls. Commits: implementation `66e6aae4b2564fe62f6740de35f2c509735629b7`; focused tests `50f9e6d4a81af2b36d3d5bd703442ec271c117de`.
- Status: SOURCE_IMPLEMENTED / TESTS_AUTHORED_NOT_RUN / GATE_A_NOT_RUN. This closes the D-05 lead-list/detail source gap only; it does not prove browser/session/role acceptance. Contact detail remains Event-Core-only and outside the Local Admin first-slice route allowlist.
- PR #213's D-05 hunk is now overlapping/redundant with main and must be removed/reconciled before any future integration. PR #213 remains Draft for AP-01 and other candidate work; #215/#216 remain separate Draft candidates.


## 6E. G256 bounded source remediation — 2026-12-25

**A-12/A-44/A-49 — logout and session restoration**
- Current main wires `POST /api/auth/logout` through the canonical employee auth runtime, Event Core HTTP server and Local Admin BFF. A live session requires the existing exact-Origin/session-bound CSRF mutation check; only the current session is revoked. Both the HttpOnly session cookie and the CSRF bootstrap cookie are cleared. Missing/expired sessions are cleared idempotently.
- Login sets a host-only `__Host-key_os_csrf` cookie (`Secure; Path=/; SameSite=Strict`, no `Domain`, intentionally readable by same-origin UI) whose value is checked against the session-bound CSRF hash. The UI restores it into memory only after `GET /api/crm/me` confirms the server-side session and role. No persistent browser storage is used.
- The sign-out control is present in both authenticated CRM workspace headers; the legacy topbar is hidden in Event Core mode and is not the active logout surface.
- Source blobs: auth session store `76e3b556330cd4d8aa7a8cbee612f7525aeb26a9`; login service `d1fccf79924290a5a0f3433ccdf7dbc1cab5764f`; logout handler `5c2f0d5791c5c05f6bb660aec2f49454cb7f913c`; auth runtime `8f5aebdc6e5ed080074b7556e18bcbc60c301fac`; Event Core HTTP `ce8bc521519206579d753e18ea66163533695f25`; Local Admin BFF `ddced5ec6130e23b7bf8227d7b5285f00cb1f19a`; auth UI `f446316806aa0e396f76e52abbeeaf0b122f02f8`.
- Focused tests were added/updated across cookie serialization, login, logout, HTTP dispatch, BFF and UI restoration. Status: SOURCE_IMPLEMENTED / TESTS_AUTHORED_NOT_RUN / GATE_A_NOT_RUN.

**D-06/D-07/A-24 — manager reassignment UI**
- The UI portion of PR #216 was ported to current main without merging the PR. It uses the existing preview/command API and transactional Event Core behavior; no new API, repository, SQL or migration was added.
- Manager flow requires a reason, a different active lead assignee and an explicit recipient choice for every open task. It sends previewed lead/task versions plus an idempotency key; stale conflicts require preview refresh. Initial assignment remains unchanged.
- `app.js` blob `45a50c4b01c8edc274a7b5bf62e00a65843832b9`; focused test blob `4e990bc6f586ff5951d0f8b13887f58b8aae9068`. PR #216 remains OPEN/DRAFT/UNMERGED as donor provenance; do not merge. Browser/HTTP acceptance is outstanding.

**A-48 — catalogue request ownership**
- `loadRealEstateCatalog` now captures immutable request inputs and sequence ownership. Workspace and search changes invalidate prior requests; stale dependency/result/error/loading completions cannot publish into current state.
- The focused request-sequence test now matches the current loader and renderer rather than stale function names. `app.js` blob `45a50c4b01c8edc274a7b5bf62e00a65843832b9`; test blob `c7ead444f05a2d6f7a489e434ec7446cc1c8408d`.

**D-05 test strengthening**
- The source implementation from G255 remains in force. The focused test now asserts that `lead.read.agency` / `lead.read.assigned` authorization occurs before lead list/detail repository access. Test blob `4deda3d7856524f1a3f808ade5ec20e8c20d657f`.

**Evidence boundary:** all focused tests remain authored/not run. A-12/A-24/A-44/A-48/A-49 remain Gate A NOT RUN pending exact-SHA, HTTP and browser evidence. No tests, Actions, PostgreSQL, SQL, migrations, runtime or deployment were executed.

**D-03 credential lifecycle boundary — G256**
- Current Local Admin auth UI is password-only: no MFA/TOTP panels, no activation/reset token form, and no manager employee-provisioning panel. `auth-ui-contract.test.mjs` now asserts this boundary because MFA is owner-deferred and D-03 invitation/bootstrap, activation/reset, email delivery, rate-limit and credential-lifecycle details remain OPEN.
- Employee credential repository/runtime/issue/public HTTP modules remain isolated source modules and are not composed by Event Core `server.mjs`, mounted by `http-server.mjs`, or allowlisted by the Local Admin BFF. Do not expose their UI/routes until D-03 details and operational dependencies are decided.
- Current auth UI blob `f446316806aa0e396f76e52abbeeaf0b122f02f8`; index HTML blob `0040bcd0b1c99d67fea1499f8c61acec76985601`; auth UI contract test blob `7d228c71b9a4dfc57823c491301cb222fbc1a4b6`. Test remains AUTHORED_NOT_RUN.


## G257 — post-G256 current-main UI reconciliation (2026-12-25)

- Current-main `auth-ui.js` blob `343fe8b6466583cc62a453a8e5b874819764bfef` keeps the first-slice login password-only. MFA/TOTP and employee activation/reset/provisioning remain unexposed while their owner decisions are open. Reload restoration uses the host-only CSRF bootstrap cookie only after authenticated `GET /api/crm/me` confirms an allowed role. Logout calls the CSRF-protected `POST /api/auth/logout`.
- Current-main `app.js` blob `45a50c4b01c8edc274a7b5bf62e00a65843832b9` renders the logout action in both the lead workspace and catalogue workspace headers, bound through `[data-auth-logout]`. The same current file retains manager reassignment UI and catalogue request-sequence ownership.
- Current-main `index.html` blob `20a542c8feb50fe803cdbda385d6e4fcd87a1e5f` loads `auth-ui.js` and no longer contains a separate hidden `logoutBtn`; the logout action belongs to the visible authenticated workspace.
- Current auth UI boundary contract test blob `233f84320ebe305e800ed07d4a2a0077a3f974ae` asserts the no-MFA/no-credential-lifecycle boundary, safe reload restoration and visible workspace logout binding. Test authored, NOT RUN.
- This section supersedes the older G256 auth UI/app/index blob references for current-main navigation and logout-control placement. Historical G256 source checkpoint `264d572...` remains retained as provenance in the dated Source Manifest.
- No runtime or browser behavior is inferred from source inspection. Tests/Actions/PostgreSQL/browser/deployment remain NOT RUN; Gate A A-01–A-49 remains NOT RUN.


## G258 — repository snapshot and PR provenance refresh (2026-12-25)

- Current repository snapshot after G258 documentation updates: main advances by documentation-only commits from G257's source snapshot `fddd19701a41068b49a26817a152bf54bed7c2a2`. The G257→G258 delta contains no application source, tests, SQL/migrations, package files or workflows; current application source remains exactly the G257 source state.
- Live branch census at G258 start: 243 refs (242 non-main). Current open PR comparisons against the then-current main: #213 70 ahead / 199 behind / 58 paths; #215 1 / 199 / 8; #216 8 / 199 / 2. All remain OPEN/DRAFT/UNMERGED.
- Dispositions remain #213 KEEP DRAFT / REWORK-SPLIT; #215 PARK pending D-09; #216 KEEP DRAFT as donor provenance only. No PR or branch was changed or merged.
- The Source Manifest now distinguishes the repository documentation snapshot (`c6ef58d...`) from the unchanged application-source baseline (`fddd197...`).
- Acceptance remains unchanged: focused tests NOT RUN; Gate A A-01–A-49 NOT RUN; no CI, runtime, PostgreSQL, browser or deployment acceptance.

## Engineering delivery architecture

The engineering feedback system is part of the repository's delivery architecture, not a product runtime subsystem. Its canonical operating contract is Developer Feedback Loop (../development/KEY_OS_DEVELOPER_FEEDBACK_LOOP.md). It governs L0 static preflight, L1 focused contracts, L2 affected integration acceptance and L3 full regression; dependency-aware test selection; isolated parallel lanes; CI orchestration; failure classification/analysis; and evidence/metrics retention.

Existing implementation surfaces include scripts/dev/test-fast.sh, detect-test-impact.mjs, analyze-test-diagnostics.mjs, their contract tests, collect-ci-diagnostics.sh, .github/workflows/key-os-fast-feedback.yml and source-tree CI. Do not create competing runners or analyzers. The presence of these files is not proof that all dependencies are mapped or that all parallel test environments are isolated. Validate capability against current source and exact-run evidence. Process tooling must not become a second source of task order: Release Control remains authoritative. No change to CRM runtime boundaries, product scope, production status or release gates is implied by this engineering standard.


## 6G. MVP-05 manager activity read — owner-approved (2026-12-27)

- Manager-only, read-only action `lead.activity.read.agency` for agency leads.
- Allowlisted events: `lead.assigned`, `lead.reassigned`, `task.reassigned`, `interaction.recorded`, `task.created`, `task.status_changed`.
- Expose event type/title/time, actor display name, interaction channel/direction/outcome and task status only. Exclude free-text notes, contact PII, task titles/descriptions and raw audit before/after JSON. No mutation rights.
- Authorization before repository access; repository independently checks manager identity, lead scope and event/field allowlist. `interaction.read.agency` is superseded without alias.
- D-09 remains partially open: external events and broader activity/audit retention are not decided. PR #259 is MERGED into `main` at `36d6b9c3016d32cc7ac46653758e68f341be920b`; tested source/test snapshot `4d877703a48868737691651f7d84905ef09ed297`. Prior snapshot `9423a08a95829b8369dea818fd399e3af784940d`: focused route/UI contracts and PostgreSQL 16 projection acceptance PASS; Event Core PostgreSQL 16 passes on Node 22/24/26. Current snapshot `4d877703a48868737691651f7d84905ef09ed297`: focused route/UI contracts, PostgreSQL 16 projection acceptance and Chromium manager activity privacy scenario PASS; broad Source Tree CI remains RED on legacy/deferred suites. Broad Source Tree CI remains RED on unrelated legacy/deferred suites. Chromium manager activity timeline privacy acceptance PASS on source/test snapshot `4d877703a48868737691651f7d84905ef09ed297`.


**Employee deactivation integration acceptance — PR #355/#356 (2026-12-28):** owner-approved admin-only deactivation is mounted through Event Core HTTP and Local Admin BFF. PR #355 merge `8c6838644c8692b79f71a2b7ddf295a8fb484cc5`; PR #356 exact tested head `3ca215308feaa6c321d496475748dca933dd5090`, merge/current main `af7f988828edd15a74df9b08cd70bf9dd3c79655`. Run #4191 confirms Chromium admin offboarding through BFF → Event Core → PostgreSQL, inactive employee, session/token revocation, audit and immediate protected-route denial with stale cookie; Event Core PostgreSQL acceptance passes Node 22/24/26. Only literal `{}` accepted. Broad Source Tree and Local Admin PostgreSQL failure identity sets exactly match PR #355 baseline run #4188 (132/161/161 and 51/54/54 by Node 22/24/26); broad suites remain red. Activation-token issuance, password-reset routes and employee-directory UI remain unmounted/unimplemented. No schema/migration or production change.


## 6H. MVP-06 synthetic ten-agent pilot acceptance — 2026-12-28

- PR #359 adds a ten-agent synthetic acceptance journey to the existing `employee-first-login-chromium-acceptance.mjs` harness. It creates eight additional disposable active agent identities alongside the two existing agent browser identities, issues separate sessions, and seeds one synthetic lead and open task per pilot agent.
- Manager workload is checked through the authenticated BFF against independent PostgreSQL counts; the manager UI renders the active roster and each of the ten pilot-agent cards without exposing task titles. Each agent can read its own lead, receives 404 for all nine other pilot leads, and receives 403 for the manager workload endpoint.
- Exact tested head `b472b1365db0a02326f0623fdbaceb136b1235d3`; squash merge/current source-test main `190c2a60f19d8cdcf3eb6e04f21aec2406270720`. Run #4197: ten-agent Chromium/PostgreSQL scenario PASS on Node 22.23.4; Event Core PostgreSQL acceptance, native Argon2id runtime and opaque session resolver tests PASS on Node 22/24/26.
- Test-only change to one existing acceptance file. No runtime source, schema, migration, workflow, manifest path, secret, production data or deployment change. Repository inventory counts were not recomputed. Railway staging, backup/restore/failover and live 10-agent pilot remain blocked by operational gates; do not infer staging or production readiness from local synthetic acceptance.


## 6I. First administrator bootstrap — owner-approved implementation (2026-12-28)

- Owner decision: the one-time owner-operated local bootstrap creates the first active `role=admin` account. It refuses to run when any manager/admin already exists (including inactive accounts). No manager promotion, public registration or additional-admin route is introduced.
- The admin's password is entered twice through hidden interactive TTY input; it is not accepted through CLI arguments or environment variables. Existing local-only, loopback database, actual database identity, least-privileged database role and exact database confirmation guards remain mandatory.
- The initial admin provisions agent accounts through the existing admin-only flow. Manager provisioning remains a separate future product path and receives no new permissions from this decision.
- Migration 029 adds `key_audit_events.actor_type` with `employee` as the default. Only the two credential events in the one-time first-admin bootstrap use `actor_type=system.bootstrap` and `actor_id=NULL`. This constrained non-human audit subject is not a `key_users` row or login principal. Ordinary employee audit events retain non-null employee actor IDs.
- The bootstrap credential writes and trigger-generated audit rows commit in the same PostgreSQL transaction. Unit and disposable PostgreSQL assertions are added; exact PR-head CI acceptance is pending. No live database migration or bootstrap execution is authorized.
- Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.


## 6I. MVP-06 owner-approved admin employee directory — 2026-12-30

- PR #473 merged as `ca34cc7800017c5bfe3e1b005c54cb0aec3d271d`. Adds the authenticated admin directory for agent accounts and a minimal Event Core read projection.
- Active `server-session` admin principal and named action `auth.employee.directory.read` are required. The repository independently validates the principal and returns only `id, username, displayName, active, activatedAt` for agent rows, including inactive accounts.
- Local Admin BFF route is authenticated and read-only; deactivation action reuses the existing CSRF-protected atomic offboarding route. No email, phone, password hash, token, session or audit data is projected. No reactivation, role changes, deletion or admin/manager directory.
- Donor decision: NextCRM MIT at pinned commit `b3526aa76e131fe8fef21591b62799d55483f79f`, `ADAPT_PATTERN` only. No donor source/dependencies imported.
- Exact-head focused Event Core/PostgreSQL 16/Chromium/Local Admin acceptance `52756899557`, Local Admin auth UI `52756899695` and scoped read-route contracts `52756899598` passed. Source-tree broad suite remains baseline-red but structured comparison found zero new failure identities across six suite/runtime pairs. Post-merge main run `52757360706` passed Event Core PostgreSQL 16 and runtime-role least-privilege acceptance; structured comparison found zero new failure identities across all six suite/runtime pairs. Broad inherited failures remain.
- Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`; this feature does not close Gate A A-03/A-04 or external operational gates.


## 6J. Inbound lead round-robin assignment — 2026-12-30

- PR #479 merged to main as `1e25cfb73952530d5a1d50e90dabac4ed5e6b71f`. Newly accepted signed provider leads are assigned to active `role=agent` accounts in deterministic equal-turn order by a PostgreSQL-owned allocator; transaction-scoped advisory locking serializes concurrent intake, and the durable cursor wraps through the eligible agent IDs.
- The trigger is limited to the signed-provider acceptance path. Exact provider replay does not insert a new lead and therefore does not consume another turn; changed-payload replay remains a conflict. With no active eligible agent, the accepted lead remains unassigned for manager handling.
- Initial automated assignment, cursor movement, assignment history and minimized `system.automation` audit are atomic. Manager manual reassignment remains a separate protected employee-attributed command and does not change the round-robin cursor.
- PostgreSQL 16 acceptance covers sequential distribution, concurrent intake, 10-agent turns, replay/conflict, no-agent fallback, recipient role exclusions and manager override. Post-merge CI run `52781586350` passed compatibility audit; `52781586324` passed focused PG16/runtime-role/opaque-session/Argon2id checks on Node 22/24/26. Broad suites remain baseline-red with zero new failure identities; see Release Control for exact comparison.
- Explicitly excluded: first-contact task creation, task due time, notifications, SLA/escalation, consent inference, provider public ingress, staging, deployment, real client data and paid infrastructure. Product remains INTERNAL_PRODUCT / NOT_PRODUCTION_READY.


## 6K. Unified round-robin for manager-created manual leads — 2026-12-30

- PR #481 merged as `3b788c3ed077ad9c33ce78b226dee4c3da67751d`; migration 035 adds a manual-intake trigger that invokes the same database-owned allocator as signed provider ingress. There is one durable cursor, not separate provider/manual queues.
- Manager-created manual leads default to automatic equal-turn assignment among active `role=agent` accounts. The manager may select an active agent explicitly at creation; this requires existing `lead.create` and `lead.assign`, is recorded as an employee-attributed initial assignment, and does not read or advance the shared cursor.
- Lead/contact creation, automatic or explicit initial assignment, assignment history and minimized audit remain atomic. Exact manual replay returns the original assignment; changed payload/assignee under the same request ID conflicts. No eligible agent leaves the lead unassigned. Later manager reassignment retains existing protected semantics and does not change the cursor.
- Exact-head acceptance on Node 22.23.4/24/26: Event Core and Local Admin PG16 PASS; runtime-role least-privilege/full HTTP acceptance PASS; focused browser acceptance PASS. Broad suites remain baseline-red with 0 new failure identities against pinned baseline `52527629421` (8 Event Core and 2 Local Admin baseline failures cleared).
- Explicit exclusions remain: no first-contact task, notification, SLA, due-time policy, consent inference, provider public ingress, staging, deployment, live pilot or paid infrastructure. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

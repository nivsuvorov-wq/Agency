# KEY OS — актуальный каталог реализации main

**Срез:** 2026-12-14  
**Репозиторий:** `nivsuvorov-wq/Agency`  
**Кодовый baseline:** `f725d9b932b00126ba36fc9d2db1870830186aaf` (main после merge PR #178, 2026-12-14). Buyer Matching объединён в main: runtime/HTTP/BFF/UI source wiring присутствует. По решению владельца тесты и runtime acceptance отложены; функция merged, но runtime-unverified.  
**Статус продукта:** `INTERNAL_ONLY` — не production-ready и не разрешён для реальных клиентских данных.

> **Это главный рабочий указатель «что уже есть».** Перед созданием любого нового модуля сначала проверьте этот документ и конкретные файлы в нём. Документ описывает наличие исходников и их wiring; он не подменяет runtime, PostgreSQL, browser, security или production acceptance.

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

GitHub recursive tree на указанном commit вернул **905 tracked files**, `truncated=false`.

| Зона | Файлов | Как трактовать |
|---|---:|---|
| `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/` | 556 | Основной внутренний исходный кандидат; несмотря на историческое имя папки, это код, находящийся в main |
| └ Event Core | 464 | Сервер, UI-артефакты, SQL, тесты и документы |
| └ Local Admin | 72 | Интерфейс, BFF, локальный demo adapter, тесты и документы |
| `docs/` | 241 | Проектные решения, архитектура, аудит, финансы, операции, безопасность, стратегия и обучение |
| `archive/` | 30 | Исторические материалы; не активный runtime |
| `spikes/` | 36 | Изолированные эксперименты; не считать автоматически частью продукта |
| `releases/internal/` | 12 | Внутренние архивы/контрольные суммы, не production release |
| root `apps/` | 4 | Отдельный CFO Cockpit UI |
| root `src/` | 5 | CFO calculation/adapters/snapshot и object capability registry |
| root `tests/` | 5 | Тесты root finance/CFO слоёв |
| `.github/` | 8 (7 workflows + PR template) | Определения GitHub Actions |

В Event Core дополнительно обнаружено: **130 server source modules**, **146 файлов в server/tests** (инвентаризация до последних точечных добавлений), **100 SQL-файлов** в предыдущем полном аудите. Последнее число включает preflight и deferred SQL. Исполняемый migration allowlist сейчас — 25 файлов из `server/sql/migrations.manifest.json`.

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
2. **Event Core — единственный владелец CRM API, доменной логики, авторизации, repositories и PostgreSQL.**
3. **Local Admin — пользовательский интерфейс и BFF.** Его Local JSON mode — только synthetic demo. Не развивать второй CRM backend и не переносить в него canonical write model.
4. **Root CFO Cockpit — отдельная финансовая UI/расчётная наработка**, пока не подключённая к ledger Event Core.
5. Папки `archive/`, `spikes/`, `releases/internal/` и исторические файлы внутри candidate — не действующий runtime только из-за присутствия в Git.

## 4. Что уже реализовано в исходниках

### 4.1 Employee authentication / sessions

**SOURCE + MOUNTED / NOT VERIFIED**

Основные модули: `employee-login-runtime.mjs`, `employee-login-service.mjs`, `employee-credential-runtime.mjs`, `auth-session-store.mjs`, `authz.mjs`, `employee-login-http.mjs`, `employee-logout-http.mjs`, `login-rate-limiter.mjs`, password/Argon2id и mutation-integrity modules.

`server.mjs` создаёт один PostgreSQL pool, поднимает employee login runtime и передаёт login/MFA handlers в HTTP server. Владелец отложил MFA для всех ролей первого среза: наличие MFA modules не означает, что MFA является обязательным gate. Runtime/browser/security acceptance не выполнен.

### 4.2 CRM foundation: leads, contacts, tasks, interactions, assignment

**SOURCE + MOUNTED / PARTIAL / NOT VERIFIED**

`first-slice-crm-runtime.mjs` соединяет:
- lead scope repository;
- CRM repository;
- lead assignment runtime;
- task scope repository;
- contact scope repository;
- manual lead repository;
- employee directory repository;
- real-estate catalogue repository.

`crm-http.mjs` содержит handlers для identity `/api/crm/me`, assignable agents, leads, tasks, interactions/assignment и catalogue. Агентские и менеджерские scope/action checks реализованы в source, но не считать их принятыми без отрицательных HTTP/browser тестов на текущем commit.

Важная граница: contact repository присутствует в композиции, но текущий CRM HTTP handler явно отвечает `404` на `GET /api/crm/contacts`; самостоятельный полноценный contacts workspace/API не подтверждён.

### 4.3 Buyer purchase intake

**SOURCE + MOUNTED / PARTIAL**

`manual-lead-repository.mjs` и `POST /api/crm/leads` реализуют менеджерское создание заявки с обязательным `requestType = purchase`, контактом, источником, каналом и интересом. Внутри есть транзакция, idempotency по request ID, блокировки contact identity и защита от конфликтующего повторного запроса.

SQL migration `022_lead_request_type_purchase.sql` добавляет discriminator `request_type`, допускающий только `purchase` или NULL для старых записей. Legacy-строки не конвертируются автоматически.

Это не означает, что все внешние формы/провайдеры уже подключены к этому purchase intake. Провайдерная интеграция и end-to-end duplicate delivery acceptance остаются отдельными задачами.

**Бизнес-модель первого релиза:** только покупатель недвижимости; застройщик — поставщик предложения. Не создавать заявки продавцов, объекты собственников, вторичный рынок или rental workflow.

### 4.4 Developer catalogue

**SOURCE + MOUNTED IN EVENT CORE / BFF ROUTE WIRED / NOT ACCEPTED**

Есть `real-estate-catalog-repository.mjs`, HTTP endpoints и SQL migration `023_real_estate_catalog.sql`. Модель: developer → project/residential complex → property/unit. Каталог хранит происхождение данных, отметки проверки цены/доступности, версию записи и историю. Внешняя доступность — наблюдение из источника, не команда бронирования и не гарантия наличия.

Local Admin содержит UI каталога. PR #175 добавил `/api/crm/catalog/*` в точный CRM route gate Local Admin и отдельный real-HTTP integration test: чтение каталога, защищённый POST и отказ неизвестному маршруту. Proxy сохраняет более узкий allowlist методов и query keys. Тест добавлен, но не запускался; каталог теперь source-wired через BFF, но не принят runtime/browser проверкой.

### 4.5 Buyer requirements / matching

**SCHEMA ACTIVE / DOMAIN SOURCE PRESENT / NOT RUNTIME-WIRED / NOT VERIFIED**

Есть `buyer-matching-repository.mjs`, `buyer-matching-v2-evaluator.mjs` и explainability source. Миграции `024_buyer_matching.sql` и `025_buyer_matching_v2_requirement_metadata.sql` теперь включены в канонический manifest и allowlist migration runner. Они создают профиль требований покупателя, shortlist и metadata для v2 explicitness/importance.

В PR #178, объединённом в main commit `f725d9b932b00126ba36fc9d2db1870830186aaf`, существующий `createBuyerMatchingRepository` подключён к `first-slice-crm-runtime`; `crm-http.mjs` получил read/write endpoints; Local Admin BFF получил точный allowlist, а UI — форму buyer requirements, выбор важности критериев, explainable V2 suggestions и shortlist. Существующий V2 evaluator используется без второго движка. Owner-approved capabilities: `buyer_requirement.update`, `buyer_shortlist.add`, `buyer_shortlist.update`. Репозиторий повторно проверяет scope в транзакции: agent — только `responsible_user_id`, manager — agency-wide; остальные роли отклоняются. Добавлены repository scope/default tests и BFF route/CSRF tests, а также использованы существующие CRM HTTP tests. Тесты не запускались; PostgreSQL и browser acceptance не выполнены, миграции 024–025 не применялись. При статической приёмке обнаружен pre-existing baseline drift: `buyer-matching-v2-sql-parity.test.mjs` требует SQL V2 ranking/metrics (`ORDER BY CASE disposition`, `matchingV2SqlMetrics`) и миграцию `062` по старому пути `sql/deferred/pr154/`; её содержимое имеет тот же blob SHA, что и активная миграция `025`, поэтому это stale path reference, а не различие схемы. SQL V2 ranking/metrics теперь source-wired: критерии разворачиваются в SQL, независимо агрегируются matched/mismatched/unknown/unsupported, required pass, preference score, coverage и confidence; disposition и полный comparator применяются в SQL до `LIMIT`. JS evaluator остаётся источником explainability criteria, но больше не пересортировывает ограниченную страницу. Все проверенные source-level assertions из `buyer-matching-v2-sql-parity.test.mjs` и `buyer-matching-v2-postgres-assertions.mjs` совпадают с текущим source: SQL ordering до LIMIT, полный metric projection, normalization/currency semantics, отсутствие JS re-sort и held-showing guard. Это ручная статическая сверка исходников, не запуск Node tests и не PostgreSQL parity. Для shortlist добавлены повторные проверки active requirement и актуального inventory при переходах в `interested`/`presented`; переход в `presented` требует completed showing с `attendance_result='held'` для того же lead/property. Если deferred calendar-property schema ещё не установлена, команда явно отклоняется (`showing_evidence_unavailable`). Успешный сценарий всё ещё требует disposable PostgreSQL/browser acceptance. Ошибка fixture `firstShortlist` исправлена: результат первого `addProperty` теперь сохраняется и используется в проверке paused requirement. Остающиеся acceptance gaps: SQL/JS parity ещё не подтверждена реальным PostgreSQL тестом; positive held-showing acceptance зависит от deferred calendar migrations; тесты и browser acceptance не запускались. Это source-wired функция в main, но она не принята runtime-проверками и не готова для эксплуатации.

### 4.6 Calendar / showings / feedback / reminders

Static migration review: `docs/audits/CALENDAR_MIGRATION_STATIC_REVIEW_2026-12-14.md` records three additional blockers: migration runner accepts only contiguous 001–025 and assigns ledger versions by array index; current calendar repository selects nonexistent `key_properties.status` instead of canonical `external_availability`; and donor base migration must use the composite lead/contact FK available from main 009. Reminder enqueue is unconditional and must be explicitly disabled for MVP. No SQL, runner, manifest or runtime source was changed; no database was available.

Implementation contract: `docs/architecture/CALENDAR_SHOWING_MVP_IMPLEMENTATION_PLAN_2026-12-14.md` defines the 10-person calendar/showing MVP boundary, authorization, API contract, schema gate and acceptance criteria. Follow-up source inspection corrected the migration provenance: main has no base calendar migration; canonical AP-01 slots are 028/030/032, dependent on active 021/023. Calendar repository source exists but is not instantiated by the active CRM runtime; HTTP/BFF/UI wiring is absent. Reminder enqueue is currently unconditional in the repository and must be explicitly disabled for MVP until delivery is implemented. No runtime source or migrations changed.

**SOURCE ONLY / PARTIAL / NOT MOUNTED**

В main присутствуют `crm-calendar-repository.mjs` (агрегация задач/interactions/deals), `crm-calendar-event-repository.mjs` (события, attendees, meeting/showing, property links, attendance, responses, optimistic versioning и reminder enqueue) и `crm-showing-feedback-repository.mjs` (append-only buyer feedback по каждой квартире после held showing, audit и workflow outbox). Это существующая доменная модель поверх leads, contacts, users и developer properties — новый календарь не нужен.

Однако `first-slice-crm-runtime.mjs` не импортирует эти repositories; `crm-http.mjs` не содержит calendar/showing endpoints; Local Admin `app.js` и `event-core-auth-proxy.mjs` не содержат calendar/showing UI или route allowlist. Поэтому наличие repository source и отдельных тестов не даёт сотрудникам рабочего календаря.

Schema provenance: base donor `035_crm_calendar_events.sql` отсутствует в SQL-каталоге main (есть только на diverged Phase2 branch); showing `054` и property-link `057` находятся в deferred PR #151 source. По AP-01 proposal их canonical integration slots — `028_crm_calendar_events.sql`, `030_crm_showing_integrity.sql`, `032_calendar_event_properties.sql`. Active prerequisites `021_background_job_queue.sql` и `023_real_estate_catalog.sql` уже входят в main manifest. Ни одна из календарных миграций не добавлена в active manifest и не применялась. Later deferred capabilities: `036_calendar_reminder_notifications.sql`, `063_calendar_event_property_feedback.sql`, `064_workflow_outbox_property_feedback_events.sql`, `040_workflow_trigger_outbox.sql`, `055_crm_showing_recontact_tasks.sql`, `074_calendar_event_command_idempotency.sql`.

**Command idempotency gap:** event repository проверяет `requestId` и записывает его в audit, но статическая проверка не обнаружила использования `key_calendar_event_command_idempotency`. Миграция 074 пока не связана с кодом; повторный create/update/attendance/response не доказан как replay-safe.

**Reminder gap:** event repository enqueue-ит `calendar.meeting_reminder.v1` через background-job repository, а `meeting-reminder-handler.mjs` существует. Но notification migration 036 deferred; worker handler registration/runtime не подтверждён.

**Feedback automation gap:** feedback repository зависит от base outbox 040 и расширения event constraints 064; migration 063 зависит от 057 и 054. Отдельно 055 меняет task schema для no-show follow-up. Это карта зависимостей по исходникам, не утверждённый migration order.

**Source/test drift:** `crm-calendar-event-properties.test.mjs` ожидает HTTP/UI markers (`propertyIds`, multi-select), отсутствующие в текущих `crm-http.mjs` и Local Admin `app.js` при статической сверке main. Тест не запускался; его контракт требуется согласовать с фактическим source.

Для первой версии на 10 сотрудников разделить календарный MVP и автоматизацию. MVP: event CRUD/list, lead association, agent/manager visibility, showing purpose/responsible agent, property links, attendance и audit. Напоминания, per-property feedback/outbox и no-show follow-up включать отдельными этапами после проверки worker/outbox и replay guarantees.

Не создавать календарь заново. Сначала согласовать минимальный migration bundle и API/UI contract, затем подключить существующие repositories через runtime → CRM HTTP → BFF → UI.

### 4.7 Booking / deal lifecycle / documents

**PARTIAL SOURCE / NOT MOUNTED**

Есть `deal-repository.mjs`, `deal-lifecycle-repository.mjs`, `deal-document-register-repository.mjs` и базовая таблица сделок из migration `011_crm_deals.sql`. При этом deal lifecycle/document modules не подключены к `first-slice-crm-runtime.mjs` или CRM HTTP routes; в активном migration manifest нет полного набора donor lifecycle/document migrations.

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

**Вложения:** `crm-attachment-repository.mjs`, storage/scanner/ClamAV/S3 modules присутствуют; user-facing route, полноценный BFF workflow, storage deployment, retention и security acceptance не подтверждены. Их SQL находится среди deferred migration packages, а не в активном manifest 001–023.

**Local Admin:** `src/repositories/postgres-repository.mjs` присутствует, но текущий `src/server.mjs` в demo mode создаёт `LocalJsonRepository`, а в Event Core proxy mode отключает demo API. Не превращать Local Admin в параллельный canonical backend.

Правило для следующих этапов: прежде чем создавать «глобальный поиск», «сохранённые представления», «карточку объекта», «дашборд», «маркетинг», «банковскую загрузку», «вложения» или «workflow automation», сначала проверить перечисленные модули, их SQL в `deferred/`, UI callers и route wiring. Текущий первый релиз не должен ждать включения всех этих платформенных функций.

### 4.11 CFO Cockpit

**SOURCE PRESENT / ISOLATED**

Root `apps/cfo-cockpit/` и `src/finance/` содержат отдельный UI, расчётное ядро, adapters, snapshot parser и тесты. UI умеет отображать статус реестров и no-data state. Подключение к Event Core Finance ledger, банку, CRM и фактическим реестрам не подтверждено. Не считать его действующим бухгалтерским учётом или live CFO dashboard.

## 5. База данных и миграции

Канонический список Event Core находится в `server/sql/migrations.manifest.json`: 001–025. Важные последние миграции:
- 021 — durable background job queue;
- 022 — buyer purchase request discriminator;
- 023 — developer/project/property catalogue;
- 024 — buyer requirements и shortlist;
- 025 — Buyer Matching v2 metadata (`property_type_explicit`, `criterion_importance`).

`migration-runner.mjs`:
- требует отдельный `DATABASE_MIGRATION_URL`, не использует fallback на runtime `DATABASE_URL`;
- требует явное environment/database/role confirmation;
- отказывается от production-like targets, неподходящих ролей/версий PostgreSQL и неизвестной истории;
- сериализует миграции advisory lock;
- сверяет SHA-256 applied migrations;
- применяет DDL и ledger row в одной транзакции;
- не запускается автоматически при старте HTTP server.

**Ни одна миграция не считается применённой по факту наличия SQL.** На дату этого аудита нет подтверждения выполнения миграций на disposable PostgreSQL 16 или production; production не трогали. Отложенные SQL в `server/sql/deferred/` не входят в активный manifest и не должны исполняться автоматически.

## 6. Что реально готово, а что ещё нет

| Рабочий участок | Текущее состояние | Не начинать заново |
|---|---|---|
| Employee login/session | Source mounted; runtime acceptance отсутствует | Auth/session modules |
| CRM leads/tasks/assignment/interactions | Source mounted; acceptance отсутствует | CRM repositories и handlers |
| Buyer purchase manual intake | Source mounted; provider E2E не принят | Manual lead repository и purchase discriminator |
| Developer catalogue | Event Core + Local Admin BFF route wired; acceptance pending | Catalogue repository, SQL 023, UI |
| Buyer matching | **Merged in main (PR #178)**; runtime/HTTP/BFF/UI source wired; scoped repository + V2 SQL ranking/evaluator integrated; tests not run; migrations 024–025 not applied; PostgreSQL/browser acceptance pending | Existing matching domain/evaluator |
| Calendar/showings | Repositories source only | Calendar/showing modules |
| Booking/deal lifecycle | Partial repository/schema primitives | Deal/lifecycle/document repositories |
| Finance | Schema/repository/read-model primitives, not mounted | Finance schema/repository and CFO calculation core |
| Background queue | SQL/repository/worker/scheduler source | Queue primitives |
| CFO Cockpit | Isolated UI/calculation kernel/adapters/snapshot; test files exist, current execution not verified | Existing cockpit and finance kernel |
| Full end-to-end buyer → commission | Not accepted | Use existing components; close wiring and acceptance gaps |

## 7. P0/P1 следующий порядок — без нового большого аудита

1. **Сначала принять уже mounted CRM/Auth:** запустить доступные unit tests локально или в разрешённом CI, затем PostgreSQL 16 и browser acceptance с manager + двумя agents. Не переписывать CRM.
2. **Принять каталог через BFF:** PR #175 уже добавил точный route gate и real-HTTP test. Осталось выполнить тест и проверить сценарий на реальном Event Core с PostgreSQL.
3. **Принять Buyer Matching в main (PR #178 уже merged):** source wiring уже сделан с owner-approved capabilities и scope agent-assigned / manager-agency-wide. Проверить тесты на disposable PostgreSQL, применить миграции 024–025 только в тестовой среде, пройти browser acceptance требований → V2 matching → shortlist. До acceptance не считать функцию рабочей в эксплуатации. Не создавать второй evaluator.
4. **Подключить существующий calendar/showing path:** согласовать schema bundle, устранить idempotency/worker/test-contract gaps и подключить существующие repositories через runtime → HTTP → BFF → UI. Не создавать второй календарь.
5. **Завершить booking → deal → signed contract:** использовать существующие deal/lifecycle/document repositories; только manager-confirmed signed contract даёт `won`.
6. **После этого подключить Finance Core:** документальное основание комиссии → фактические поступления → сверка → начисление → выплата; использовать существующий ledger source и CFO core.
7. Полный browser journey и операционная репетиция на synthetic data. Затем отдельное решение о внутреннем пилоте.

Для агентства из 10 человек не строить multi-tenant, generic agent platform, отдельный Finance Agent или новую CRM ради абстрактного масштаба.

## 8. Жёсткие бизнес-границы первого релиза

- Единственный тип заявки первого релиза: `request_type = purchase`.
- Клиент — покупатель. Застройщик — партнёр/поставщик объектов.
- Объект — квартира/юнит из каталога застройщика, а не собственность продавца.
- Rental и неизвестный запрос остаются unresolved / manager review, без автоматического превращения в purchase.
- `won` — только подтверждённый менеджером подписанный договор; `closed` — завершение работы агентства; не смешивать эти статусы.
- Подтверждение бронирования застройщиком можно зафиксировать без обязательной ссылки/вложения; документальное основание комиссии остаётся обязательным.
- Не создавать seller intake, secondary market, owner listings, rental workflow или Finance Agent в Phase A.

## 9. Проверки и ограничения аудита

- Tree inventory полный: 905 tracked blobs, GitHub tree не truncated.
- Проведена статическая инвентаризация/чтение исходников всех **130 Event Core server modules**, **8 Local Admin source modules** и **5 root finance/object-capability modules**; отдельно проверены entrypoints, runtime composition, CRM HTTP handler, BFF router/proxy, UI callsites и ключевые repositories.
- Прочитаны все **100 SQL-файлов** Event Core в предыдущем полном аудите; актуальный manifest теперь содержит 25 активных миграций (001–025), включая 024–025. Ни одна миграция не исполнялась.
- Проинвентаризированы все **146 Event Core server test files**, **19 Local Admin test files** и **5 root finance test files**; тесты не запускались. В них есть unit/contract и PostgreSQL assertion harnesses, но наличие теста не является результатом прохождения.
- Все **905 tracked paths** перечислены через полный Git tree. Из 241 документов прочитаны ключевые актуальные документы; `archive/` (30), `releases/internal/` (12) и `spikes/` (36) проинвентаризированы, но не проходили построчную функциональную проверку и не включены в current runtime.
- Автоматический push-trigger после документационного коммита `ecc23b9` создал 15 GitHub check jobs; все завершились `failure` примерно за 3 секунды, при этом у всех `steps=[]` и `runner_name` пустой. Логи одного проверочного job недоступны (`BlobNotFound` 404). Это не доказывает провал тестов приложения: ни один шаг тестирования не стартовал. Повторный запуск CI не выполнялся из-за ранее исчерпанного месячного лимита.
- PostgreSQL, browser, staging, deployment и production acceptance не выполнялись.
- Текущий кодовый baseline: `f725d9b932b00126ba36fc9d2db1870830186aaf` (main после merge PR #178). PR #175 и PR #178 объединены; BFF route gap каталога и Buyer Matching source wiring находятся в main. Миграции 024–025 входят в manifest/runner, но не применялись к базе. Buyer Matching merged, runtime-unverified.

**Итог:** KEY OS не нужно начинать заново. В main уже лежит значительный объём Auth, CRM, buyer intake, developer catalogue, matching, calendar, deal, finance, jobs и CFO Cockpit кода. Главный незакрытый объём — не повторная разработка этих модулей, а правильное подключение существующих частей, устранение конкретных route/schema gaps и доказательная приёмка сквозного процесса.


## 8. Карта тестового покрытия в исходниках (инвентаризация 146 файлов)

В дереве `apps/event-core/server/tests/` обнаружено и пофайлово просмотрено **146 test/acceptance/assertion файлов**. Это карта написанных проверок, а не утверждение, что они выполняются или проходят.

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

## 9. Практическое правило продолжения разработки

Для команды из 10 человек следующая работа должна быть не новым архитектурным проектом, а интеграцией уже существующих модулей в один путь:

`employee login → buyer lead → buyer needs → developer catalogue → matching → showing → booking → signed contract → commission basis → manager visibility`

Перед созданием нового модуля проверить текущий каталог и существующие репозитории. Не включать Finance Agent, seller intake, secondary-market workflows или собственный фонд объектов без отдельного решения пользователя.

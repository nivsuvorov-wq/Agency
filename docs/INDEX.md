# Карта репозитория KEY / Agency

## Актуальная точка входа для разработки KEY OS

- [Repository Cleanup Inventory](audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md) — инвентаризация PR, ZIP, архивов и ход безопасной очистки.
- [Git Branch Inventory](audits/GIT_BRANCH_INVENTORY_2026-12-14.md) — полный список 213 веток, связи с 178 PR, 22 backup checkpoints и SHA-проверка кандидатов на удаление.
- [Unassociated Branch Semantic Review](audits/UNASSOCIATED_BRANCH_SEMANTIC_REVIEW_2026-12-14.md) — содержательная проверка 15 веток с уникальными коммитами: что уже в main, что сохранить, что требует отдельного решения.
- [Catalogue A1 static review (unverified)](audits/CATALOGUE_A1_STATIC_REVIEW_UNVERIFIED_2026-12-13.md) — сохранённая историческая заметка с явным предупреждением об ошибочной ссылке на PR #145; не является подтверждённым аудитом.

- [Сквозной архитектурный аудит KEY OS (2026-12-14)](audits/KEY_OS_END_TO_END_ARCHITECTURE_AUDIT_2026-12-14.md) — актуальная карта buyer-to-commission: runtime wiring, миграции, PR #180–#187, acceptance gates и реальные блокеры.
- [Gate A Acceptance Matrix (2026-12-14)](audits/KEY_OS_GATE_A_ACCEPTANCE_MATRIX_2026-12-14.md) — 49 проверок auth, CRM, каталога, Buyer Matching, PostgreSQL и Local Admin; команды, критерии PASS/FAIL, safety envelope и шаблон evidence. Подготовлено, тесты не запускались.
- **[Актуальный каталог реализации main (2026-12-14)](architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md)** — что есть в коде, что подключено, что частично, что ещё не принято; основной источник против повторной разработки.
- [Машиночитаемый manifest main](architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json) — SHA среза, количество файлов, canonical paths и capability statuses.
- Старые аудиты с датами 2026-12-11…13 являются историческими срезами. Если их выводы о main/donor расходятся с каталогом от 2026-12-14, использовать новый каталог и проверять код на текущем HEAD.

**Назначение:** быстрый и безопасный выбор актуального документа без чтения всего дерева.  
**Правило:** наличие файла в Git не означает, что его содержание утверждено. Смотрите статус внутри документа и реестр решений.

## Рекомендуемый порядок чтения

- [Канонический мигратор Event Core 001–023](audits/KEY_OS_EVENT_CORE_MIGRATION_RUNNER_2026-12-14.md) — контракт запуска, manifest/checksum ledger, защита от неизвестной истории и обязательные acceptance gates; не означает, что миграции применены.
- [Calendar & Showing MVP implementation plan](architecture/CALENDAR_SHOWING_MVP_IMPLEMENTATION_PLAN_2026-12-14.md) — целевой календарный workflow для 10 сотрудников, роли, API-контракт, schema gates и текущий статус PR #180–#187.
- [Calendar migration static review](audits/CALENDAR_MIGRATION_STATIC_REVIEW_2026-12-14.md) — исторический baseline review и статус исправлений, подготовленных в unmerged PR stack.


- [KEY OS PR Consolidation Register](audits/KEY_OS_PR_CONSOLIDATION_REGISTER_2026-12-13.md) — полный GitHub inventory PR и практическая последовательность сборки работающего релиза для 10 сотрудников; это delivery register, не архитектурный аудит.

- [PR #1–#151 First Technical Reconciliation](audits/KEY_OS_PR_1_151_FIRST_TECHNICAL_RECONCILIATION_2026-12-13.md) — проверенные merge ancestry, отсутствующие auth/CRM файлы, cumulative donor branches и draft PR #158.
- [PR #145 Phase A extraction decision](audits/KEY_OS_PR_1_151_FIRST_TECHNICAL_RECONCILIATION_2026-12-13.md#pr-145--phase-a-extraction-and-supersession-decision-2026-12-13) — карта функций PR #145, которые уже заменены текущими реализациями, и первый безопасный этап: acceptance вместо повторного импорта.

- [PR #1–#151 Preservation & Integration Register](audits/KEY_OS_PR_001_151_PRESERVATION_INTEGRATION_REGISTER_2026-12-13.md) — полный реестр PR, промежуточных базовых веток, пропущенных номеров и правил сохранения всех изменений.

- [Phase A MVP Readiness Audit](audits/KEY_OS_PHASE_A_MVP_READINESS_AUDIT_2026-12-13.md) — инвентаризация уже существующих модулей, критических P0 gaps и условий допуска к пилоту.

- [PR #145 Phase A Extraction Map](audits/KEY_OS_PR145_PHASE_A_EXTRACTION_MAP_2026-12-13.md) — выборочные пакеты каталога, buyer matching и deal lifecycle; migration collisions, зависимости и исключения из первого релиза.

- [KEY OS Product Strategy & Phased Architecture Roadmap](strategy/KEY_OS_PRODUCT_STRATEGY_AND_PHASED_ROADMAP_2026-12-13.md) — главный приоритетный документ: MVP до 10 человек, расширение до 50 и корпоративный уровень до 150.

- [Integration Inventory & Recovery Checkpoint](audits/KEY_OS_INTEGRATION_INVENTORY_RECOVERY_CHECKPOINT_2026-12-13.md) — verified PR dependency map, recovery branches, merge status and integration policy; not a release-readiness claim.

- [Local Admin ↔ Event Core HTTP Route Contract Matrix](audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md) — текущая матрица authenticated UI callers, BFF allowlist, Event Core handlers, auth/CSRF/Origin и границы доказательств.
- [Event Core Relational Integrity Review](audits/KEY_OS_EVENT_CORE_RELATIONAL_INTEGRITY_REVIEW_2026-10-31.md) — ограничения связей CRM, миграции 009/020, защита истории и границы ещё не реализованного архивирования.
- [Lead Lifecycle Contract Draft](architecture/KEY_OS_LEAD_LIFECYCLE_CONTRACT_DRAFT_2026-12-13.md) — разделение рабочего статуса, квалификации, коммерческого результата и архивирования; переходы и права требуют решения владельца.
- [Lead Request Data Contract Draft](architecture/KEY_OS_LEAD_REQUEST_DATA_CONTRACT_DRAFT_2026-12-13.md) — покупательская заявка на недвижимость от застройщиков, совместимость с legacy-полями и proposed API/webhook.
- [Real-Estate Request & Property Domain Matrix](architecture/KEY_OS_REAL_ESTATE_REQUEST_AND_PROPERTY_DOMAIN_MATRIX_2026-12-13.md) — покупательские потребности, каталог застройщиков и границы Buyer Matching v2.

- [Buyer Journey to Commission E2E Contract](operations/KEY_OS_BUYER_JOURNEY_TO_COMMISSION_E2E_CONTRACT_2026-12-13.md) — сквозной путь покупателя от входящей заявки до фактической комиссии, включая booking/deal, signed-contract won и Finance Core.
- [Buyer-to-Commission Traceability Matrix](audits/KEY_OS_BUYER_TO_COMMISSION_TRACEABILITY_MATRIX_2026-12-13.md) — 14 этапов пути покупателя, canonical source of truth, роли, зависимости, provenance main/donor, acceptance gates и конкретные gaps.
- [Buyer-to-Commission Acceptance Execution Plan](audits/KEY_OS_BUYER_TO_COMMISSION_ACCEPTANCE_EXECUTION_PLAN_2026-12-13.md) — последовательность AP-00…AP-08 с зависимостями, входами, критериями выхода и release blockers; не является разрешением на изменения кода.
- [AP-00 Baseline & Provenance Freeze](audits/KEY_OS_AP00_BASELINE_PROVENANCE_FREEZE_2026-12-13.md) — точный SHA `main`, main/donor source manifest, provenance PR #163/#164/#168/#160/#151 и блокирующая коллизия миграции 020.
- [AP-01 Migration Registry Proposal](audits/KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md) — полный main SQL inventory с blob SHA, ограниченный набор донорских миграций, proposed IDs, dependency graph и schema blockers; не является исполняемым реестром.

### Общие правила и стартовая точка

1. [Рабочее соглашение](WORKING_AGREEMENT.md) — обязательные правила взаимодействия, технической автономии, проверки и фиксации решений.
2. Для бизнес-контекста — [паспорт проекта](PROJECT_CONTEXT_PASSPORT.md); для технической работы — [технический статус](architecture/REPOSITORY_STATUS.md), [реестр архитектурных решений](decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md) и релевантный аудит.
3. Перед каждой сессией проверять актуальный main, открытые PR и CI. PR/spike/draft не считать реализованной функцией или утверждённым решением.

### Проект агентства — приоритет до возвращения к KEY OS

0. [Паспорт контекста и решений KEY](PROJECT_CONTEXT_PASSPORT.md) — прочитать первым: собственник, роль владельца, коммерческие и финансовые правила, решения и неизвестные.
1. [Диагностика проекта](strategy/AGENCY_PROJECT_DIAGNOSTIC_REGISTER_2026-10-31.md) — что известно, что требует подтверждения.
1a. [Архитектура операционных процессов агентства — рабочий проект](operations/AGENCY_OPERATING_PROCESS_ARCHITECTURE_DRAFT_2026-11-01.md) — нейтральная карта клиентского пути, ролей, исключений и минимального управления; DRAFT, не регламент и не утверждённая бизнес-модель.
2. [Стратегическая концепция](strategy/HIGH_PERFORMANCE_REAL_ESTATE_AGENCY.md) — направление развития; гипотезы не считать решениями.
3. [Исследование рынка Воронежа](strategy/VORONEZH_HOUSING_MARKET_EVIDENCE_NOTE_2026-10-31.md).
4. [Реестр предложения и доступа к объектам/застройщикам](strategy/VORONEZH_PROPERTY_SUPPLY_AND_AGENCY_ACCESS_EVIDENCE_REGISTER_2026-10-31.md).
5. [Бизнес-план и исходники](business-plan/source/) — исторические версии для аудита, не использовать как подтверждённый прогноз без пересчёта.
6. [Материалы Academy](academy/source/) — исходные версии; проверить актуальность и согласованность перед внедрением.
7. [Профессия агента](agent-profession/) — паспорт и матрица компетенций.
8. [Финансы и CFO Cockpit](finance/README.md) — выбранное направление дашборда, утверждённая политика агента, проект минимального учёта и спецификация восстановления Cockpit.

- [MVP Integration Register](integration/KEY_OS_MVP_INTEGRATION_REGISTER_2026-12-13.md)
- [Legacy `responsible_id` consumer inventory worksheet](audits/KEY_OS_LEGACY_RESPONSIBLE_ID_EXTERNAL_CONSUMER_INVENTORY_WORKSHEET_2026-10-31.md) — шаблон проверки внешних BI, отчётов, выгрузок и интеграций; не подтверждает завершение инвентаризации и не разрешает менять legacy-поле. — инвентаризация PR/веток, зависимости, первые решения по безопасной интеграции и release gates.

### KEY OS — только для отдельной технической работы

- [Продуктовые принципы и guardrails](product/KEY_OS_PRODUCT_GUARDRAILS.md) — обязательная проверка продуктового смысла, архитектурной соразмерности, данных, AI, безопасности и приёмки.
- Корневой [AGENTS.md](../AGENTS.md) — краткие инструкции для работы с репозиторием.

1. [Технический статус и инвентаризация](architecture/REPOSITORY_STATUS.md).
2. [Реестр архитектурных решений](decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md).
3. [Сравнительный аудит KEY OS vs Twenty](audits/KEY_OS_VS_TWENTY_COMPARATIVE_ARCHITECTURE_AUDIT_2026-12-09.md) — техническая база сравнения; актуальное продуктовое решение: Twenty используется как основной платформенный донор, Topnlab — как донор предметной области недвижимости; ни один из них не встраивается как runtime.
4. [Карта переиспользования MVP и первый вертикальный срез](audits/KEY_OS_MVP_REUSE_MAP_2026-12-09.md) — инвентаризация существующих компонентов, границы повторного использования и последовательность сборки первого рабочего CRM-контура.
5. [MVP readiness и code-health аудит](audits/KEY_OS_MVP_READINESS_AND_CODE_HEALTH_AUDIT_2026-11-01.md).
6. [Архитектура](architecture/).
7. [Операционные контракты и gap reports](operations/).
8. [Технические аудиты](audits/).
9. [Выбор Argon2id Node package](security/KEY_OS_ARGON2ID_NODE_PACKAGE_SELECTION_2026-11-01.md) — решение о библиотеке и текущий статус реализации; runtime acceptance и production approval остаются открытыми.
10. [Infrastructure Design v1](infrastructure/INFRASTRUCTURE_DESIGN_V1.md), [Provider Selection Matrix](infrastructure/PROVIDER_SELECTION_MATRIX.md), [Disaster Recovery Runbook](infrastructure/DISASTER_RECOVERY_RUNBOOK_V1.md) — черновые требования и сценарии; провайдер не выбран, RPO/RTO не подтверждены тестами.
9. [Кандидат и CI evidence](../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/), [внутренние релизы](../releases/internal/).

## Каталоги

| Каталог | Содержание | Как трактовать |
|---|---|---|
| `strategy/` | Диагностика, концепция, рынок, предложение | Рабочие документы; гипотезы отдельно от решений |
| `business-plan/source/` | PDF/PPTX исходники бизнес-планов | Источники для аудита, не финансовая истина |
| `academy/source/` | Концепция обучения, стандарты, ценности, учебные материалы | Исторические/исходные версии; проверить актуальность перед внедрением |
| `agent-profession/` | Паспорт профессии, компетенции | Рабочие профессиональные стандарты |
| `architecture/` | Технические контракты, модель данных, границы | Проекты и спецификации с собственными статусами |
| `decisions/` | Реестр решений владельца | Главная точка проверки статуса решений |
| `operations/` | Процессы и implementation gap reports | Проекты; не считать внедрёнными без подтверждения |
| `audits/` | Технические аудиты и acceptance evidence | Срез на указанную дату, не гарантия текущего состояния |
| `finance/` | CFO Cockpit, политика вознаграждения, учёт и финансовые модели | Проверять статус каждого документа отдельно |
| `archive/` | Исторические и справочные материалы | Не источник действующих требований |
| `candidate/`, `releases/internal/`, `spikes/` | Технические кандидаты, архивы, исследования | INTERNAL_ONLY; не production |

## Правила версионирования и качества

- В каждом документе важны дата, статус, авторитетность и связь с реестром решений.
- Если есть несколько версий, более новая дата сама по себе не доказывает, что версия утверждена или полнее.
- Точный дубликат по Git blob SHA не нужно хранить под несколькими активными путями; происхождение альтернативных имён фиксируется в архивном индексе.
- Исторические HTML/JSX/ZIP сохраняются в `archive/`; не использовать их как действующие приложения или модели без отдельного восстановления и проверки.
- При противоречии между черновиком и решением владельца приоритет имеет явное решение, внесённое в реестр решений.

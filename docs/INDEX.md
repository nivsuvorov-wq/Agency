# Карта репозитория KEY / Agency

**Назначение:** быстрый и безопасный выбор актуального документа без чтения всего дерева.  
**Правило:** наличие файла в Git не означает, что его содержание утверждено. Смотрите статус внутри документа и реестр решений.

## Рекомендуемый порядок чтения

### Общие правила и стартовая точка

1. [Рабочее соглашение](WORKING_AGREEMENT.md) — обязательные правила взаимодействия, технической автономии, проверки и фиксации решений.
2. Для бизнес-контекста — [паспорт проекта](PROJECT_CONTEXT_PASSPORT.md); для технической работы — [технический статус](architecture/REPOSITORY_STATUS.md), [реестр архитектурных решений](decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md) и релевантный аудит.
3. Перед каждой сессией проверять актуальный main, открытые PR и CI. PR/spike/draft не считать реализованной функцией или утверждённым решением.

### Проект агентства — приоритет до возвращения к KEY OS

- [KEY OS Product Strategy & Phased Architecture Roadmap](strategy/KEY_OS_PRODUCT_STRATEGY_AND_PHASED_ROADMAP_2026-12-13.md) — главный приоритетный документ: этап 0 (проверка модели), MVP до 10 человек, расширение до 50 и корпоративный уровень до 150; определяет, что внедрять сейчас, а что отложить.
- [Phase A MVP Readiness Audit](audits/KEY_OS_PHASE_A_MVP_READINESS_AUDIT_2026-12-13.md) — инвентаризация уже существующих модулей, критических P0 gaps, отложенных функций и условий допуска к внутреннему пилоту.


0. [Паспорт контекста и решений KEY](PROJECT_CONTEXT_PASSPORT.md) — прочитать первым: собственник, роль владельца, коммерческие и финансовые правила, решения и неизвестные.
1. [Диагностика проекта](strategy/AGENCY_PROJECT_DIAGNOSTIC_REGISTER_2026-10-31.md) — что известно, что требует подтверждения.
2. [Стратегическая концепция](strategy/HIGH_PERFORMANCE_REAL_ESTATE_AGENCY.md) — направление развития; гипотезы не считать решениями.
3. [Исследование рынка Воронежа](strategy/VORONEZH_HOUSING_MARKET_EVIDENCE_NOTE_2026-10-31.md).
4. [Реестр предложения и доступа к объектам/застройщикам](strategy/VORONEZH_PROPERTY_SUPPLY_AND_AGENCY_ACCESS_EVIDENCE_REGISTER_2026-10-31.md).
5. [Бизнес-план и исходники](business-plan/source/) — исторические версии для аудита, не использовать как подтверждённый прогноз без пересчёта.
6. [Материалы Academy](academy/source/) — исходные версии; проверить актуальность и согласованность перед внедрением.
7. [Профессия агента](agent-profession/) — паспорт и матрица компетенций.
8. [Финансы и CFO Cockpit](finance/README.md) — выбранное направление дашборда, утверждённая политика агента, проект минимального учёта и спецификация восстановления Cockpit.

### KEY OS — только для отдельной технической работы

**Перед любой разработкой обязательно открыть [текущую архитектурную карту реализации KEY OS](architecture/KEY_OS_CURRENT_IMPLEMENTATION_BASELINE_2026-12-11.md).** Это единая сводка того, что найдено в исходниках, что частично реализовано, что является только контрактом и что ещё не проверено. Подробные доказательства и открытые gap-ы — в [реестре полного аудита](audits/KEY_OS_REPOSITORY_WIDE_AUDIT_AND_IMPLEMENTATION_REGISTER_2026-12-11.md).

1. [Технический статус и инвентаризация](architecture/REPOSITORY_STATUS.md).
2. [Реестр архитектурных решений](decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md).
- [Аудит готовности пользовательских сценариев](audits/KEY_OS_USER_SCENARIO_READINESS_AUDIT_2026-12-11.md) — актуальная карта UI → BFF → Event Core и release gates.
4. [Аудит trusted proxy и login rate limiting](audits/KEY_OS_TRUSTED_PROXY_AND_LOGIN_RATE_LIMITING_GAP_2026-12-11.md) — блокер многопользовательского reverse-proxy topology.
- [Контракт runtime-конфигурации](operations/KEY_OS_RUNTIME_CONFIGURATION_CONTRACT_2026-12-11.md) — обязательные env-переменные и зависимости без секретных значений.
- [Аудит жизненного цикла учётных записей сотрудников](audits/KEY_OS_EMPLOYEE_ACCOUNT_LIFECYCLE_INTEGRATION_GAP_2026-12-11.md) — что уже есть в credential repository и чего не хватает для реального управления командой.
3. [MVP readiness и code-health аудит](audits/KEY_OS_MVP_READINESS_AND_CODE_HEALTH_AUDIT_2026-11-01.md).
- [Контракт прав CRM и интеграции цикла продаж](architecture/KEY_OS_CRM_PERMISSION_AND_SALES_WORKFLOW_INTEGRATION_CONTRACT_DRAFT_2026-12-13.md) — актуальная сверка ролей, record scope, Event Core, BFF и блокирующих write-route gaps; draft, без расширения прав.
- [WP-10H — Agency Goals, Strategic Planning & Execution Management](architecture/KEY_OS_CRM_PERMISSION_AND_SALES_WORKFLOW_INTEGRATION_CONTRACT_DRAFT_2026-12-13.md#93-wp-10h--agency-goals-strategic-planning--execution-management) — цели агентства, key results, версия метрик, инициативы, стратегические обзоры и контроль исполнения; спецификация, не реализация.
- [WP-10J — Agency Marketing, Campaigns & Lead Acquisition Operations](architecture/KEY_OS_CRM_PERMISSION_AND_SALES_WORKFLOW_INTEGRATION_CONTRACT_DRAFT_2026-12-13.md#95-wp-10j--agency-marketing-campaigns--lead-acquisition-operations) — кампании, контент, lead intake, бюджетные границы и связка с Attribution Engine; спецификация, не реализация.
- [WP-10K — Developer & Partner Relationship Management](architecture/KEY_OS_WP_10K_DEVELOPER_PARTNER_RELATIONSHIP_MANAGEMENT_DRAFT_2026-12-13.md) — отношения с застройщиками и партнёрами, cooperation profiles, версии коммерческих условий, подтверждающие источники и handoff в канонические CRM/Tasks/Calendar/Decision Center; отдельный target contract, не вторая CRM.
- [WP-10L — Agency Business Development, Strategic Partnerships & Growth Pipeline](architecture/KEY_OS_WP_10L_AGENCY_BUSINESS_DEVELOPMENT_STRATEGIC_PARTNERSHIPS_GROWTH_PIPELINE_DRAFT_2026-12-13.md) — стратегические возможности роста, поиск и квалификация новых партнёров, прозрачная воронка развития бизнеса, согласование предложений и передача утверждённого сотрудничества в WP-10K; не вторая CRM и не маркетинговый менеджер.
- [WP-10M — Agency Business Intelligence & Management Analytics](architecture/KEY_OS_WP_10M_AGENCY_BUSINESS_INTELLIGENCE_MANAGEMENT_ANALYTICS_DRAFT_2026-12-13.md) — единый управленческий аналитический слой над CRM, WP-10H–L, Attribution Engine и Finance Core: метрики, воронки, качество данных, управленческие обзоры и контроль доступа; не второй BI/CRM/финансовый движок, финансы агента отложены.
- [WP-10N — Agency People, Talent & Organizational Development](architecture/KEY_OS_WP_10N_AGENCY_PEOPLE_TALENT_ORGANIZATIONAL_DEVELOPMENT_DRAFT_2026-12-13.md) — организационная структура, роли, компетенции, адаптация, обучение, наставничество и развитие команды; опирается на каноническую идентичность сотрудников и не создаёт вторую HRIS, LMS или финансовую систему.
- [WP-10O — Agency Knowledge, Culture & Internal Communications](architecture/KEY_OS_WP_10O_AGENCY_KNOWLEDGE_CULTURE_INTERNAL_COMMUNICATIONS_DRAFT_2026-12-13.md) — официальный внутренний коммуникационный контур, публикация объявлений, распространение версий базы знаний WP-10D, управление изменениями, обратная связь и подтверждение ознакомления; не новый мессенджер и не дубликат базы знаний.
- [WP-10P — Agency Quality Management, Process Excellence & Continuous Improvement](architecture/KEY_OS_WP_10P_AGENCY_QUALITY_PROCESS_EXCELLENCE_CONTINUOUS_IMPROVEMENT_DRAFT_2026-12-13.md) — стандарты качества, наблюдения и findings, анализ первопричин, CAPA, улучшения процессов и проверка эффективности; не дублирует CRM, жалобы, BI, задачи или базу знаний.
- [WP-10Q — Agency Risk Management, Internal Controls & Business Continuity](architecture/KEY_OS_WP_10Q_AGENCY_RISK_INTERNAL_CONTROLS_BUSINESS_CONTINUITY_DRAFT_2026-12-13.md) — реестр рисков, внутренние контроли, контрольные проверки, критические зависимости, BIA, планы непрерывности и восстановления; не банковская GRC/SIEM-система и не дубликат incident/task/BI.
4. [Архитектура](architecture/).
5. [Черновик процесса согласования маркетингового справочника](architecture/KEY_OS_MARKETING_DIRECTORY_REVIEW_WORKFLOW_DRAFT_2026-12-10.md) — спецификация без утверждённых полномочий и write path.
6. [Концептуальная модель маркетингового справочника](architecture/KEY_OS_MARKETING_DIRECTORY_DATA_MODEL_DRAFT_2026-12-10.md) — пространства идентичности, aliases, временные версии и атрибуция; требует решений владельца.
7. [Контракт Marketing Attribution Engine](architecture/KEY_OS_MARKETING_ATTRIBUTION_ENGINE_DRAFT_2026-12-10.md) — разрешение измерений, атрибуция расходов, когорты, финансовые метрики и сверки; требует решений владельца.
8. [Контракт Marketing Attribution Query Engine](architecture/KEY_OS_MARKETING_ATTRIBUTION_QUERY_ENGINE_DRAFT_2026-12-10.md) — типизированное планирование и безопасная компиляция запросов, контроль зерна фактов, кэш и воспроизводимость; спецификация без runtime.
9. [Архитектура Workflow Automation Engine](architecture/KEY_OS_WORKFLOW_AUTOMATION_ENGINE_DRAFT_2026-12-10.md) — аудит существующих workflow/queue/scheduler, целевая архитектура автоматизаций, execution lifecycle и границы безопасности; спецификация без runtime.
10. [Контракт исполнения Workflow](architecture/KEY_OS_WORKFLOW_EXECUTION_CONTRACT_DRAFT_2026-12-10.md) — execution identity, immutable version pinning, execution/step lifecycle, idempotency, retry, delay и интеграция с существующей очередью; draft, без runtime.
11. [Контракт ошибок Workflow API](architecture/KEY_OS_WORKFLOW_API_ERROR_CONTRACT_DRAFT_2026-12-10.md) — HTTP success/error envelope, idempotency replay, auth/request-integrity и transaction guarantees; draft, INTERNAL_ONLY.
11. [Операционные контракты и gap reports](operations/).
12. [Технические аудиты](audits/).
13. [Кандидат и CI evidence](../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/), [внутренние релизы](../releases/internal/).

## Каталоги

| Каталог | Содержание | Как трактовать |
|---|---|---|
| `strategy/` | Диагностика, концепция, рынок, предложение | Рабочие документы; гипотезы отдельно от решений |
| `business-plan/source/` | PDF/PPTX исходники бизнес-планов | Источники для аудита, не финансовая истина |
| `academy/source/` | Концепция обучения, стандарты, ценности, учебные материалы | Исторические/исходные версии; перед применением нужна сверка |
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

13. [Контракт Workflow Execution Repository](architecture/KEY_OS_WORKFLOW_EXECUTION_REPOSITORY_CONTRACT_DRAFT_2026-12-10.md) — границы repository, атомарное создание execution и queue job, idempotency, lease fencing; pure contract, без persistence.
14. [Проект модели хранения Workflow Execution](architecture/KEY_OS_WORKFLOW_EXECUTION_PERSISTENCE_DESIGN_DRAFT_2026-12-10.md) — логическая модель immutable versions, executions, steps и execution history; проект без DDL и миграций.
15. [Контракт Workflow Version Repository](architecture/KEY_OS_WORKFLOW_VERSION_REPOSITORY_CONTRACT_DRAFT_2026-12-10.md) — создание immutable graph/plan snapshots, fingerprint integrity, version numbering, optimistic concurrency и границы activation; draft без persistence.
16. [Pure Workflow Version Contract](../candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/crm-workflow-version-contract.mjs) — canonical graph/plan artifact, fingerprint verification and declarative version-create command; source foundation, not persistence.
17. [Workflow Activation Contract](architecture/KEY_OS_WORKFLOW_ACTIVATION_CONTRACT_DRAFT_2026-12-10.md) — неизменяемые activation decisions, version selection, concurrency boundary и race protection; draft без runtime.
18. [Workflow Trigger Dispatch Engine](architecture/KEY_OS_WORKFLOW_TRIGGER_DISPATCH_ENGINE_DRAFT_2026-12-10.md) — transactional event capture, trigger matching, activation/version resolution, execution creation and reuse of the existing job queue; draft без runtime.

19. [Контракт Workflow Trigger Outbox](architecture/KEY_OS_WORKFLOW_TRIGGER_OUTBOX_CONTRACT_DRAFT_2026-12-10.md) — PostgreSQL Outbox, immutable event payload, producer instrumentation и атомарный handoff в существующую очередь; retention policy и runtime dispatcher пока не подключены.

20. [Матрица покрытия Workflow Trigger Producers](architecture/KEY_OS_WORKFLOW_TRIGGER_PRODUCER_COVERAGE_MATRIX_DRAFT_2026-12-10.md) — пять trigger types, три canonical producer modules, transaction/idempotency semantics и оставшиеся gaps; Outbox wiring добавлен.

21. [PostgreSQL Migration Dependency Map](architecture/KEY_OS_POSTGRESQL_MIGRATION_DEPENDENCY_MAP_2026-12-11.md) — инвентаризация 69 SQL assets, зависимости 65 миграций, preflight gates, дублирующиеся номера, транзакционные и rerun-риски; статическая карта, не production manifest.

22. [Workflow Runtime End-to-End Audit](architecture/KEY_OS_WORKFLOW_RUNTIME_END_TO_END_AUDIT_2026-12-11.md) — сквозная проверка outbox → queue → worker → execution → effect → provider; фиксирует отсутствие работающей общей runtime-связки при наличии значительной части контрактов и репозиториев.

23. [Finance UI → BFF → Event Core Contract Audit](architecture/KEY_OS_FINANCE_UI_BFF_EVENT_CORE_CONTRACT_AUDIT_2026-12-11.md) — подтверждённые Finance routes и authorization layers; фиксирует недостающие Event Core HTTP/runtime acceptance tests.

24. [Catalogue and Buyer Matching Contract Audit](architecture/KEY_OS_CATALOGUE_AND_BUYER_MATCHING_CONTRACT_AUDIT_2026-12-11.md) — проверка прав, lead scope, доступности объектов и transactional shortlist; фиксирует отсутствие специализированных repository/HTTP/PG acceptance tests.

25. [Booking and Deal Lifecycle Acceptance Audit](architecture/KEY_OS_BOOKING_AND_DEAL_LIFECYCLE_ACCEPTANCE_AUDIT_2026-12-11.md) — booking transaction, inventory locking, deal milestones и подтверждённые дефекты PostgreSQL acceptance sequence/state fixture.

26. [Calendar, Showings and Reminders Acceptance Audit](architecture/KEY_OS_CALENDAR_SHOWINGS_AND_REMINDERS_ACCEPTANCE_AUDIT_2026-12-11.md) — календарные маршруты, права, посещаемость, recontact, reminder worker и дефекты PostgreSQL acceptance prerequisites.

27. [Post-show Follow-up and Lead Progression Contract Audit](architecture/KEY_OS_POST_SHOW_FOLLOWUP_AND_LEAD_PROGRESS_AUDIT_2026-12-11.md) — сквозная проверка held/no-show paths, recontact task, atomic interaction/task, lead status lifecycle gap, idempotency and missing end-to-end acceptance.

28. [Lead Lifecycle Command Contract](architecture/KEY_OS_LEAD_LIFECYCLE_COMMAND_CONTRACT_2026-12-11.md) — proposed dedicated status-transition API, status semantics/graph, role and record scope, version/idempotency, audit/outbox, Local Admin and acceptance requirements. Transition graph remains draft pending approval.

29. [Lead Version Schema Mismatch — Blocking Finding — SUPERSEDED](architecture/KEY_OS_LEAD_LIFECYCLE_COMMAND_CONTRACT_2026-12-11.md#12-additional-source-audit--lead-version-schema-mismatch) — this initial finding missed canonical migration 017; see corrected migration review.

30. [Lead Assignment Canonical Schema Reconciliation — SUPERSEDED](architecture/KEY_OS_LEAD_ASSIGNMENT_CANONICAL_SCHEMA_RECONCILIATION_2026-12-11.md) — initial schema-gap conclusion was incorrect; migration 017 is canonical. Remaining policy and route gates are still relevant.

31. [Lead Assignment Migration 017 Review](architecture/KEY_OS_LEAD_ASSIGNMENT_MIGRATION_017_REVIEW_2026-12-11.md) — corrects the earlier schema-gap finding: canonical migration 017 already supplies the shared lead version, assignment history and command receipts; remaining work is policy, route/UI, retention and acceptance.

32. [Twenty + Topnlab Donor Adoption Blueprint](architecture/KEY_OS_TWENTY_TOPNLAB_DONOR_ADOPTION_BLUEPRINT_2026-12-11.md) — фиксирует двухдонорную стратегию: Twenty как техническая CRM-платформа, Topnlab как источник real-estate процессов; не является переходом на две системы.
33. [Donor-to-Implementation Register](architecture/KEY_OS_DONOR_TO_IMPLEMENTATION_REGISTER_2026-12-11.md) — начальная матрица функций доноров, текущих модулей KEY OS, зрелости, приоритетов и acceptance gaps.

34. [Property Catalogue Donor Transfer Audit — Twenty + Topnlab](research/KEY_OS_PROPERTY_CATALOG_TWENTY_TOPNLAB_TRANSFER_AUDIT_2026-12-11.md) — maps the first concrete property-inventory transfer, repairs catalogue pagination SQL and defines the next filters/views acceptance slice.

34. [Twenty Source-to-Source Adoption Audit](audits/KEY_OS_TWENTY_SOURCE_TO_SOURCE_ADOPTION_AUDIT_2026-12-11.md) — сопоставляет конкретные механизмы Twenty с существующими модулями KEY OS и определяет, что адаптировать, что оставить доменным и что не переносить.

35. [Topnlab Domain Workflow Gap Audit](audits/KEY_OS_TOPNLAB_DOMAIN_WORKFLOW_GAP_AUDIT_2026-12-11.md) — сопоставляет публично подтверждённые процессы Topnlab с конкретными доменными репозиториями KEY OS, фиксирует пробелы и порядок реализации.

36. [Buyer Journey Vertical Source Trace](audits/KEY_OS_BUYER_JOURNEY_VERTICAL_TRACE_2026-12-11.md) — сквозная статическая трассировка Local Admin → BFF → Event Core → repositories для buyer matching, shortlist, showings, booking и signed-contract handoff.

37. [Showing Feedback and Next-Action Contract](architecture/KEY_OS_SHOWING_FEEDBACK_AND_NEXT_ACTION_CONTRACT_2026-12-11.md) — defines the source-reuse contract for capturing buyer reaction, objections and the next task from a completed showing without adding a duplicate feedback subsystem.

38. [Unified Calendar Pagination Contract](architecture/KEY_OS_UNIFIED_CALENDAR_PAGINATION_CONTRACT_2026-12-11.md) — defines deterministic global keyset pagination across calendar tasks, interactions, deals and events, including BFF and UI continuation behavior.

39. [Buyer Matching Explainability Contract](architecture/KEY_OS_BUYER_MATCHING_EXPLAINABILITY_CONTRACT_2026-12-11.md) — records the source audit and a safe v1 contract for per-criterion match evidence, unknown/unsupported handling, score coverage, and candidate pagination.

40. [Buyer Matching v2 Contract](architecture/KEY_OS_BUYER_MATCHING_V2_CONTRACT_2026-12-11.md) — additive contract and source implementation status for required/preferred criteria, deterministic ranking, evidence quality and per-property showing feedback. Runtime acceptance remains pending.
41. [Buyer Matching Explainability Deep Audit](audits/KEY_OS_BUYER_MATCHING_EXPLAINABILITY_DEEP_AUDIT_2026-12-11.md) — reconciles v1 implementation evidence with remaining ranking, requirement semantics, audit and acceptance gaps.

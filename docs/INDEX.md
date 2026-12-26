# Карта документации KEY / Agency

> Начало рабочего сеанса: [Project State](PROJECT_STATE.md) → текущий пункт [Release Control](releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). Остальные материалы читать по необходимости, а не все подряд.

**Тип документа:** curated navigation, не полный список всех файлов в `docs/`. Состав репозитория и snapshot counts см. в [Repository Cleanup Inventory](audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md). Статус функций — в Implementation Catalog; порядок работы — только в Release Control.

## Единая модель источников истины

- **Release Control** — единственная очередь, активная задача, gates, блокировки и полномочия на действия.
- **Implementation Catalog** — каноническая capability/source/wiring карта.
- **Source Manifest** — машиночитаемое зеркало Catalog, без собственной очереди.
- **End-to-end Architecture Audit** — сквозные архитектурные связи и provenance, reference only.
- **Acceptance Matrix** — критерии и фактический статус проверок; подготовлено не значит выполнено.
- **Repository Cleanup Inventory** — состав репозитория, PR/ветки и provenance snapshot.
- **Project Context Passport / Product Guardrails / Decision Register** — бизнес-контекст, продуктовые ограничения и owner decisions; применять с учётом дат и статусов конкретных решений.

## Единственная точка управления

- [**KEY OS Release Control**](releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md) — единственный активный план работ, backlog, состояние gates, блокировки и критерии закрытия. Начинать любую сессию с него.
- [README](../README.md) и [AGENTS](../AGENTS.md) — границы репозитория и обязательные правила.
- [Каталог реализации main](architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) — source map: что находится в main, где лежит код и каков уровень wiring.
- [Машиночитаемый manifest main](architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json) — SHA среза, файловая инвентаризация, canonical paths и статусы.

**Эта карта — навигация, а не backlog.** Ни один документ ниже не может переопределить очередность Release Control.

## Продукт, решения и контекст

- [Паспорт контекста проекта](PROJECT_CONTEXT_PASSPORT.md) — подтверждённый бизнес-контекст и решения владельца.
- [Product Guardrails](product/KEY_OS_PRODUCT_GUARDRAILS.md) — продуктовые принципы и ограничения первого релиза.
- [Architecture Decision Register](decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md) — реестр owner-approved, частично решённых и открытых решений; статус фиксируется по каждому ID.
- [Манифест продукта](../Манифест.md) — стратегическое видение, не реестр готовности функций.
- [Рабочее соглашение](WORKING_AGREEMENT.md) — делегирование и границы решений владельца; не задаёт отдельную очередь задач.

## Канонические архитектурные основания

Эти документы задают утверждённые границы и доменные решения. Не путать их с картой фактической реализации:

- [Single agency / single legal entity](architecture/KEY_OS_SINGLE_AGENCY_SINGLE_LEGAL_ENTITY_DECISION_2026-10-31.md) — организационная граница; без multi-tenant модели.
- [CRM deal / transaction model](architecture/KEY_OS_CRM_DEAL_ENTITY_CONTRACT_DRAFT_2026-11-01.md) — каноническая доменная модель сделки; имя файла с DRAFT не отменяет owner-approved статус, зафиксированный в inventory.
- [Real-estate request and property domain](architecture/KEY_OS_REAL_ESTATE_REQUEST_AND_PROPERTY_DOMAIN_MATRIX_2026-12-13.md) — утверждённый scope заявки и недвижимости первого релиза.
- [Unified finance domain direction](architecture/KEY_OS_UNIFIED_FINANCE_DOMAIN_DECISION_AND_PLAN_2026-11-01.md) — утверждённое архитектурное направление Finance; не означает подключённый runtime.
- [Implementation Catalog](architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) — единственная человекочитаемая карта текущего source/wiring state.
- [Source Manifest](architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json) — машинное зеркало Catalog, не отдельный источник решений.

Пофайловая классификация main snapshot в [Repository Cleanup Inventory §12](audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md) охватывает 92 документа `docs/architecture/`: 6 canonical decisions/maps, 31 architecture reference to verify against Catalog, 34 design proposals that are not authority, 20 historical references and 1 historical snapshot. Текущая candidate-ветка содержит 93-й документ — [Contact Identity MVP Policy](architecture/KEY_OS_CONTACT_IDENTITY_MVP_POLICY_2026-12-26.md); это PROPOSED CANDIDATE POLICY / NOT OWNER-APPROVED, не каноническое решение. Все 22 candidate-only добавления к main snapshot отдельно перечислены и классифицированы в [Repository Cleanup Inventory §12A](audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md). Не продвигать reference или draft в canonical без явного решения владельца и обновления inventory.

## Инженерный процесс

- [Engineering Guide](development/KEY_OS_ENGINEERING_GUIDE.md) — краткий обязательный стандарт разработки и тестирования.
- [Developer Feedback Loop](development/KEY_OS_DEVELOPER_FEEDBACK_LOOP.md) — расширенные команды и диагностика; reference к Engineering Guide, читать только для конкретной процедуры.
- [Engineering Transformation Plan](development/KEY_OS_ENGINEERING_TRANSFORMATION_PLAN.md) — историческая стратегия и обоснование; reference-only, не обязательное стартовое чтение.

## Текущие технические evidence-материалы


- [CRM route × role × action matrix](security/KEY_OS_CRM_ROUTE_ROLE_ACTION_MATRIX_2026-12-12.md) — историческая статическая карта методов, ролей и named actions; текущие gaps и состояние main сверять с Release Control и Implementation Catalog.
- [D-05 minimum action-permission policy](security/KEY_OS_D05_MINIMUM_ACTION_PERMISSION_POLICY_DRAFT_2026-10-31.md) — owner-approved capabilities, role/resource scope and explicit deny-by-default boundaries.
- [Authorization negative-test inventory](security/KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md) — существующие положительные/отрицательные проверки; тесты без запуска не считаются пройденными.
- [Local Admin ↔ Event Core route contract matrix](audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md) — specialist static route snapshot; current PR dispositions and implementation status are governed by Release Control.
- [AP-01 migration registry proposal](audits/KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md) — provenance; актуальную последовательность и deferred status сверять с Release Control и PR #204.
- [Migration runner contract](audits/KEY_OS_EVENT_CORE_MIGRATION_RUNNER_2026-12-14.md) — safety contract; active manifest 001–025; PostgreSQL acceptance harness in main has stale 001–023 assertions and must not be run/cited as acceptance until separately reconciled.
- [Calendar migration static review](audits/CALENDAR_MIGRATION_STATIC_REVIEW_2026-12-14.md) — статические находки по calendar migration candidate.
- [Contact Identity MVP Policy](architecture/KEY_OS_CONTACT_IDENTITY_MVP_POLICY_2026-12-26.md) — candidate-branch proposal, NOT OWNER-APPROVED; only Issue #33 invariants are approved. Do not treat normalization, review or merge/unmerge details as canonical policy.

## Current PR supporting evidence

- [Gate A acceptance matrix](audits/KEY_OS_GATE_A_ACCEPTANCE_MATRIX_2026-12-14.md) — prepared checks only; execution requires explicit Release Control authorization.

- [PR #213 — AP-01 consolidated candidate](https://github.com/nivsuvorov-wq/Agency/pull/213) — OPEN/DRAFT, deferred migrations, diverged from current main with a stale base; mergeability is not asserted.
- [PR #215 — agent-scoped interaction history](https://github.com/nivsuvorov-wq/Agency/pull/215) — OPEN/DRAFT, API/BFF/UI candidate, not integrated.
- [PR #216 — manager reassignment UI](https://github.com/nivsuvorov-wq/Agency/pull/216) — OPEN/DRAFT, full Local Admin suite and browser acceptance unresolved.

All three PRs are candidates, not accepted main functionality. Current status and integration order are controlled only by Release Control.

- [End-to-end architecture audit](audits/KEY_OS_END_TO_END_ARCHITECTURE_AUDIT_2026-12-14.md) — supporting architecture evidence; subordinate to Release Control.

## Repository stabilization evidence

- [Repository cleanup inventory](audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md) — классификация файлов, PR и подтверждённых дубликатов.
- [Git branch inventory](audits/GIT_BRANCH_INVENTORY_2026-12-14.md) — branch refs, связи с PR и SHA snapshot.
- [Unassociated branch semantic review](audits/UNASSOCIATED_BRANCH_SEMANTIC_REVIEW_2026-12-14.md) — ветки без текущей связи с открытыми PR; уникальные изменения и решения по сохранению.
- [PR consolidation register](audits/KEY_OS_PR_CONSOLIDATION_REGISTER_2026-12-13.md) — historical PR #1–#168 inventory; original summary counts remain a snapshot. PR #169–#216 current dispositions are in Release Control and Repository Cleanup Inventory; PR #151 tree reconciliation is in §9.

## Устаревшие управляющие документы и исторические snapshots

- [Master readiness and implementation control, 2026-12-12](architecture/KEY_OS_MASTER_READINESS_AND_IMPLEMENTATION_CONTROL_2026-12-12.md) — superseded historical consolidation; не использовать как backlog или control.
- [Donor implementation master roadmap, 2026-12-12](architecture/KEY_OS_DONOR_IMPLEMENTATION_MASTER_ROADMAP_2026-12-12.md) — стратегическая donor-reference, не задаёт текущую очередь и фазы.
- [Master capability register, 2026-12-12](architecture/KEY_OS_MASTER_CAPABILITY_REGISTER_2026-12-12.md) — исторический snapshot старой ветки; current main смотреть в Implementation Catalog.
- [Current implementation baseline, 2026-12-11](architecture/KEY_OS_CURRENT_IMPLEMENTATION_BASELINE_2026-12-11.md) — historical source snapshot, superseded by current-main Catalog/Manifest.
- [Twenty implementation roadmap, 2026-12-10](architecture/KEY_OS_TWENTY_IMPLEMENTATION_ROADMAP_2026-12-10.md) — историческая техническая детализация, не активный план работ.

## Технические планы и исторические аудиты

- [Calendar & Showing MVP implementation reference](architecture/CALENDAR_SHOWING_MVP_IMPLEMENTATION_PLAN_2026-12-14.md) — технический scope reference. Не определяет активную задачу или последовательность реализации.
- [MVP readiness and code health audit](audits/KEY_OS_MVP_READINESS_AND_CODE_HEALTH_AUDIT_2026-11-01.md) — исторический аудит на 2026-11-01, не текущий release status.
- [First technical reconciliation PR #1–#151](audits/KEY_OS_PR_1_151_FIRST_TECHNICAL_RECONCILIATION_2026-12-13.md) — историческая provenance.
- [Preservation & integration register PR #1–#151](audits/KEY_OS_PR_001_151_PRESERVATION_INTEGRATION_REGISTER_2026-12-13.md) — историческая карта старых веток и изменений.
- [Phase A MVP readiness audit](audits/KEY_OS_PHASE_A_MVP_READINESS_AUDIT_2026-12-13.md) — историческая оценка; текущие gates определяет Release Control.
- [Product strategy and phased roadmap](strategy/KEY_OS_PRODUCT_STRATEGY_AND_PHASED_ROADMAP_2026-12-13.md) — стратегия, не текущая инженерная очередь.

## Архив

- [Archive README](../archive/README.md) — происхождение и назначение архивных материалов.
- [Release Control History Archive, 2026-12-26](releases/archive/KEY_OS_RELEASE_CONTROL_HISTORY_2026-12-26.md) — verbatim historical session checkpoints and G-task evidence moved out of the active Release Control; traceability only.
- Датированные документы и audit snapshots сохраняются для provenance. Старый статус, branch SHA или рекомендация не считаются текущими без сверки с Release Control и current `main`.


## Source inventory note

The Source Manifest is a dated machine-readable snapshot, not a live repository census. Use Release Control for active work and gates, and refresh the live repository before relying on any SHA, count, branch or PR state.

## Engineering transformation and reusable capabilities

- [Donor Evaluation Register](development/KEY_OS_DONOR_EVALUATION_REGISTER.md) — candidate provenance, license/security due diligence, scoring and adoption decisions.
- [Skills Governance](development/KEY_OS_SKILLS_GOVERNANCE.md) — safe discovery and validation of skills.sh and other external agent skills.
- [Recursive Engineering Playbook](development/KEY_OS_RECURSIVE_ENGINEERING_PLAYBOOK.md) — bounded experiments for improving engineering throughput without weakening quality.
- [Donor & Skills Execution Plan](development/KEY_OS_DONOR_SKILL_EXECUTION_PLAN_2026-12-26.md) — active sequence for NextCRM/Atomic CRM source reviews, skills evaluation and bounded pilots.
- [Manager Task Workload Pilot](development/KEY_OS_MANAGER_TASK_WORKLOAD_PILOT_2026-12-26.md) — completed third first-agency pilot specification; subordinate to Release Control.
- [Lead Status Transition Skills & Donor Research](development/KEY_OS_LEAD_STATUS_TRANSITION_SKILLS_DONOR_RESEARCH_2026-12-26.md) — source-backed next-gap research; operational status transitions remain owner-decision gated.
- [Contact Identity Skills & Donor Research](development/KEY_OS_CONTACT_IDENTITY_SKILLS_DONOR_RESEARCH_2026-12-26.md) — problem-specific skill and source-level donor comparison for contact identity preflight and migration safety; subordinate to Release Control.
- [Contact Identity Convergence Pilot](development/KEY_OS_CONTACT_IDENTITY_CONVERGENCE_PILOT_2026-12-26.md) — selected fourth first-agency pilot; source inventory and staged acceptance plan; subordinate to Release Control.


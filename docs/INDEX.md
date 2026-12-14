# Карта документации KEY / Agency

## Единственная точка управления

- [**KEY OS Release Control**](releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md) — единственный активный план работ, backlog, состояние gate, блокировки и критерии закрытия. Начинать любую сессию с него.
- [README](../README.md) и [AGENTS](../AGENTS.md) — краткие границы репозитория и обязательные правила.
- [Каталог реализации main](architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) — source map: что находится в main, где лежит код и каков уровень wiring.
- [Машиночитаемый manifest main](architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json) — SHA среза, файловая инвентаризация, canonical paths и статусы.

**Важно:** эта карта — навигация, а не backlog. Ни один документ ниже не может переопределить очередность Release Control.

## Продукт, решения и контекст

- [Паспорт контекста проекта](PROJECT_CONTEXT_PASSPORT.md) — бизнес-контекст, роли и ограничения.
- [Product Guardrails](product/KEY_OS_PRODUCT_GUARDRAILS.md) — границы первого релиза и условия PASS/WARN/BLOCK.
- [Architecture Decision Register](decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md) — решения и открытые архитектурные вопросы.
- [Манифест продукта](../Манифест.md) — стратегическое видение, не реестр готовности функций.
- [Рабочее соглашение](WORKING_AGREEMENT.md) — общие принципы взаимодействия; не задаёт отдельную очередь задач.

## Текущие технические evidence-материалы

- [End-to-end architecture audit](audits/KEY_OS_END_TO_END_ARCHITECTURE_AUDIT_2026-12-14.md) — static source architecture evidence; subordinate to Release Control, not a task queue.
- [Gate A acceptance matrix](audits/KEY_OS_GATE_A_ACCEPTANCE_MATRIX_2026-12-14.md) — 49-check prepared/not-executed reference; not the current Release Control gate or task sequence.
- [CRM route × role × action matrix](security/KEY_OS_CRM_ROUTE_ROLE_ACTION_MATRIX_2026-12-12.md) — статическая карта методов, ролей и named actions.
- [Authorization negative-test inventory](security/KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md) — существующие положительные/отрицательные проверки; тесты без запуска не считаются пройденными.
- [Local Admin ↔ Event Core route contract matrix](audits/KEY_OS_LOCAL_ADMIN_EVENT_CORE_ROUTE_CONTRACT_MATRIX_2026-12-13.md) — UI caller, BFF allowlist и Event Core handler.
- [AP-01 migration registry proposal](audits/KEY_OS_AP01_MIGRATION_REGISTRY_PROPOSAL_2026-12-13.md) — историческая provenance; текущая attachment-first последовательность и deferred status указаны в Release Control и PR #204 candidate.
- [Migration runner contract](audits/KEY_OS_EVENT_CORE_MIGRATION_RUNNER_2026-12-14.md) — safety contract; не означает применение миграций.
- [Calendar migration static review](audits/CALENDAR_MIGRATION_STATIC_REVIEW_2026-12-14.md) — статические находки по calendar migration candidate.

## Repository stabilization evidence

- [Repository cleanup inventory](audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md) — классификация файлов, PR и подтверждённых дубликатов.
- [Git branch inventory](audits/GIT_BRANCH_INVENTORY_2026-12-14.md) — 229 branch refs, связи с PR и SHA snapshot.
- [Unassociated branch semantic review](audits/UNASSOCIATED_BRANCH_SEMANTIC_REVIEW_2026-12-14.md) — 15 веток без текущей связи с открытыми PR; уникальные изменения и решения по сохранению.
- [PR consolidation register](audits/KEY_OS_PR_CONSOLIDATION_REGISTER_2026-12-13.md) — исторический снимок PR #1–#169; не использовать для текущего статуса PR.

## Технические планы и исторические аудиты

- [Calendar & Showing MVP implementation reference](architecture/CALENDAR_SHOWING_MVP_IMPLEMENTATION_PLAN_2026-12-14.md) — технический scope reference. Не определяет активную задачу или последовательность реализации.
- [MVP readiness and code health audit](audits/KEY_OS_MVP_READINESS_AND_CODE_HEALTH_AUDIT_2026-11-01.md) — исторический аудит на 2026-11-01, не текущий release status.
- [First technical reconciliation PR #1–#151](audits/KEY_OS_PR_1_151_FIRST_TECHNICAL_RECONCILIATION_2026-12-13.md) — историческая provenance по ранним PR.
- [Preservation & integration register PR #1–#151](audits/KEY_OS_PR_001_151_PRESERVATION_INTEGRATION_REGISTER_2026-12-13.md) — историческая карта старых веток и изменений.
- [Phase A MVP readiness audit](audits/KEY_OS_PHASE_A_MVP_READINESS_AUDIT_2026-12-13.md) — историческая оценка; текущие gates определяет Release Control.
- [Product strategy and phased roadmap](strategy/KEY_OS_PRODUCT_STRATEGY_AND_PHASED_ROADMAP_2026-12-13.md) — стратегический материал, не текущая инженерная очередь.

## Архив

- [Archive README](../archive/README.md) — происхождение и назначение архивных материалов.
- Датированные документы и audit snapshots сохраняются для provenance. Старый статус, branch SHA или рекомендация не считается текущим без сверки с Release Control и текущим `main`.

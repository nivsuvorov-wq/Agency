# Карта документации KEY / Agency

> Это навигация, не backlog и не обязательный список чтения. Для разработки начинай с оперативной сводки и одного активного пункта [Release Control](releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). Остальное открывай только по необходимости.

## Источники полномочий

- **[Release Control](releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md)** — единственная очередь работ, активная задача, gates, блокировки и release status.
- **[AGENTS.md](../AGENTS.md)** — краткие правила входа, безопасности и работы с репозиторием.
- **[Engineering Guide](development/KEY_OS_ENGINEERING_GUIDE.md)** — единственная инженерная процедура: реализация, CI, проверки, документация и измерение.
- **[Project State](PROJECT_STATE.md)** — компактная карта продукта и источников, не статус-трекер.
- **[Working Agreement](WORKING_AGREEMENT.md)** — делегирование и границы owner approval.
- **[Product Guardrails](product/KEY_OS_PRODUCT_GUARDRAILS.md) и [Decision Register](decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md)** — продуктовые ограничения и решения с индивидуальными статусами.

## Контекст владельца и продукта

- [Project Context Passport](PROJECT_CONTEXT_PASSPORT.md) — подтверждённые бизнес-факты и решения владельца; не источник текущего технического статуса.
- [Манифест продукта](../Манифест.md) — стратегическое видение, не реестр готовности функций.
- [Product strategy](strategy/KEY_OS_PRODUCT_STRATEGY_AND_PHASED_ROADMAP_2026-12-13.md) — долгосрочное направление, не очередь разработки.

## Архитектура и реализация

- [Implementation Catalog](architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) — датированный source/path snapshot. Последняя указанная reconciliation SHA: `190c2a60f19d8cdcf3eb6e04f21aec2406270720`; current source/test baseline в Release Control новее. Capability status и counts в Catalog не считать текущими до обновления.
- [Source Manifest](architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json) — датированный машинный snapshot; audited SHA `7b9fbbbf31a71d86e5ca27f51e419d341eac7c0c` также устарел. Не использовать counts/status как live.
- [Single agency / single legal entity](architecture/KEY_OS_SINGLE_AGENCY_SINGLE_LEGAL_ENTITY_DECISION_2026-10-31.md) — организационная граница.
- [CRM deal / transaction model](architecture/KEY_OS_CRM_DEAL_ENTITY_CONTRACT_DRAFT_2026-11-01.md) — доменная модель сделки; проверять owner-approved статус по реестру решений.
- [Real-estate request and property domain](architecture/KEY_OS_REAL_ESTATE_REQUEST_AND_PROPERTY_DOMAIN_MATRIX_2026-12-13.md) — scope заявки и недвижимости.
- [Unified finance domain direction](architecture/KEY_OS_UNIFIED_FINANCE_DOMAIN_DECISION_AND_PLAN_2026-11-01.md) — архитектурное направление, не доказательство подключённого runtime.

## Security, operations and specialist contracts

- [Native field data classification](security/KEY_OS_NATIVE_FIELD_DATA_CLASSIFICATION_2026-12-12.md) — privacy/field visibility.
- [D-05 action-permission policy](security/KEY_OS_D05_MINIMUM_ACTION_PERMISSION_POLICY_DRAFT_2026-10-31.md) — owner-approved first-slice action boundaries.
- [Authorization negative-test inventory](security/KEY_OS_AUTHORIZATION_NEGATIVE_TEST_INVENTORY_2026-12-12.md) — test inventory; written tests are not passed tests.
- [Disaster Recovery Runbook](infrastructure/DISASTER_RECOVERY_RUNBOOK_V1.md) — draft only; not approved, executable or exercised.
- [Migration runner contract](audits/KEY_OS_EVENT_CORE_MIGRATION_RUNNER_2026-12-14.md) — safety reference; validate against current source before use.
- [Contact Identity MVP Policy](architecture/KEY_OS_CONTACT_IDENTITY_MVP_POLICY_2026-12-26.md) — candidate proposal; only explicitly identified invariants are approved.

## Optional research and historical evidence

- [Developer Feedback Loop](development/KEY_OS_DEVELOPER_FEEDBACK_LOOP.md) — tooling reference only; Engineering Guide governs execution.
- [Skills Governance](development/KEY_OS_SKILLS_GOVERNANCE.md) and [Donor Evaluation Register](development/KEY_OS_DONOR_EVALUATION_REGISTER.md) — consult only when an active task has a demonstrated external-method/tool gap. No skill is a required workflow stage.
- Donor/skills execution plans, Twenty transfer roadmaps, recursive playbooks, dated audits, PR/branch inventories and research packs are historical/reference material. Do not load them at session start or treat them as current work instructions.
- [Archive README](../archive/README.md) — archive provenance and handling rules.

**Conflict rule:** Release Control governs task order and release status. Owner-approved decisions govern business/privacy constraints. Live source and exact-SHA tests establish implementation evidence. A filename, old roadmap, catalog snapshot, PR description or green unrelated workflow cannot override these authorities.

# KEY / Agency

Закрытый рабочий репозиторий проекта агентства недвижимости KEY и внутреннего технического продукта KEY OS.

> **KEY OS: INTERNAL_ONLY.** Наличие исходников, ZIP-релизов и успешных CI-проверок не означает готовность продукта к эксплуатации или разрешение использовать реальные данные клиентов.

## С чего начинать

0. [Паспорт контекста и решений KEY](docs/PROJECT_CONTEXT_PASSPORT.md) — обязательная точка сверки фактов, утверждённых решений и открытых вопросов перед вопросами владельцу и изменением бизнес-логики.
1. [Карта репозитория и порядок чтения](docs/INDEX.md).
2. [Соглашение о работе с репозиторием](docs/WORKING_AGREEMENT.md).
3. [Диагностика состояния проекта агентства](docs/strategy/AGENCY_PROJECT_DIAGNOSTIC_REGISTER_2026-10-31.md) — факты и неизвестные, которые нужно подтвердить.
4. [Стратегическая концепция агентства](docs/strategy/HIGH_PERFORMANCE_REAL_ESTATE_AGENCY.md) — рабочая гипотеза, не утверждённая бизнес-модель.
5. [Реестр архитектурных решений KEY OS](docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md) и [технический статус](docs/architecture/REPOSITORY_STATUS.md) — только если работа касается KEY OS.

## Карта

- `docs/strategy/` — стратегия, диагностика и исследование рынка.
- `docs/business-plan/` — бизнес-план и исходные версии документов.
- `docs/finance/` — финансовая модель, экономика и утверждённые финансовые правила (по мере проверки и переноса).
- `docs/academy/` — обучение, ценности и стандарты агентов.
- `docs/agent-profession/` — паспорт профессии и матрица компетенций.
- `docs/architecture/`, `docs/decisions/`, `docs/operations/`, `docs/audits/` — техническая архитектура, решения, процессы и аудиты KEY OS.
- `candidate/` — сохранённый внутренний исходный кандидат KEY OS.
- `releases/internal/` — внутренние архивы кандидатов и контрольные суммы.
- `spikes/` — изолированные технические исследования и прототипы.
- `archive/` — исторические исходники, справочные материалы и технические архивы, не являющиеся действующей спецификацией.

## Рабочие принципы

- Сначала структура и измеримые процессы, затем автоматизация и AI.
- Разделять проверенные факты, гипотезы, предложения и решения владельца.
- Не считать документ утверждённым только потому, что он находится в репозитории.
- Сохранять происхождение исходников; не перезаписывать исторические версии.
- Работать через ветки и Pull Request; не экспериментировать напрямую в `main`.
- Не добавлять секреты, реальные персональные данные клиентов, production-экспорты и дампы БД.
- Проверять ссылки, хеши и применимость CI к конкретному commit.

## Статус KEY OS

KEY OS остаётся **INTERNAL_ONLY**. Event Core — единственный backend/API/persistence owner CRM, Local Admin — клиентский интерфейс. На рабочей feature-ветке уже присутствуют source-level композиция employee auth + CRM/Finance runtime, authenticated CRM workspace и явный BFF allowlist; это ещё не означает, что ветка прошла runtime/browser acceptance, влита в `main` или стала единым production runtime. Незакрытыми остаются проверка полного набора role/action/resource scopes, миграционная и deployment readiness, browser/end-to-end acceptance, backup/restore, private attachment storage/scanning и release approval. Реальные клиентские данные и публичная эксплуатация запрещены до закрытия gates и отдельного решения владельца. Подробности — в [REPOSITORY_STATUS.md](docs/architecture/REPOSITORY_STATUS.md) и [current user-scenario readiness audit](docs/audits/KEY_OS_USER_SCENARIO_READINESS_AUDIT_2026-12-11.md).

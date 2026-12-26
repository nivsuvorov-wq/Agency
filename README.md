# KEY / Agency — KEY OS

Публичный Git-репозиторий агентства недвижимости KEY и внутренней операционной системы **KEY OS**.

**Статус репозитория и продукта:** `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Код в `main` — интегрированный внутренний кандидат, а не подтверждённая production-система. Не использовать реальные данные клиентов и не выполнять production migrations без отдельного допуска.

## Быстрый старт для нового рабочего сеанса

Прочитать [оперативное состояние проекта](docs/PROJECT_STATE.md), затем открыть только актуальный пункт [Release Control](docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). Не читать всю историческую документацию при каждом старте.

## Единственная точка управления

[**KEY OS Release Control**](docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md) — единственный источник очередности разработки, активных задач, блокировок и критериев закрытия. В начале сессии читать только его текущую оперативную сводку и активный пункт через [Project State](docs/PROJECT_STATE.md); исторические разделы загружать по необходимости. Другие документы, PR descriptions, ветки и аудиты не создают параллельный backlog.

## Карта исходников и состояния

1. [Каталог реализации main](docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) — что присутствует в исходниках, где расположен код и каков уровень wiring.
2. [Машиночитаемый manifest main](docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json) — SHA среза, файловая инвентаризация, canonical paths и capability status.
3. [Карта документации](docs/INDEX.md) — навигация по решениям, security evidence, миграциям и историческим материалам.
4. [Паспорт контекста проекта](docs/PROJECT_CONTEXT_PASSPORT.md), [product guardrails](docs/product/KEY_OS_PRODUCT_GUARDRAILS.md) и [architecture decision register](docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md) — контекст и утверждённые границы.
5. [Рабочее соглашение](docs/WORKING_AGREEMENT.md) и [AGENTS.md](AGENTS.md) — принципы и обязательная дисциплина работы.

## Цель KEY OS

Единая операционная система агентства недвижимости для сквозного процесса:

`обращение покупателя → квалификация → требования → подбор → shortlist → показ и обратная связь → подтверждённое застройщиком бронирование → договор → управленческая и финансовая отчётность`.

KEY OS фиксирует работу агентства и подтверждённые события. Система не владеет инвентарём застройщика, не меняет доступность квартир и не создаёт бронирование вместо застройщика.

## Канонические архитектурные зоны

- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/` — Event Core: единственный владелец CRM API, бизнес-логики, авторизации, repositories и PostgreSQL.
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/` — Local Admin UI и BFF.
- `apps/cfo-cockpit/`, `src/finance/`, `tests/finance/` — отдельная CFO/Finance наработка; не считать её подключённым финансовым runtime Event Core.
- `spikes/` — изолированные эксперименты, не production runtime.
- `archive/` и `releases/internal/` — исторические исходники и релизные артефакты, публично доступные в этом репозитории. Эти каталоги не ограничены правами доступа и не являются активной поставкой; не размещайте в них секреты или реальные данные клиентов.

Имя `candidate/` историческое: актуальные интегрированные исходники находятся там и присутствуют в `main`. Наличие модуля в каталоге не доказывает runtime wiring или acceptance.

## Правила проверки

- Различать source presence, runtime wiring, schema registration/application, test execution и user acceptance.
- Тесты, которые только написаны, имеют статус `AUTHORED_NOT_RUN`.
- Не запускать production/shared database, реальные клиентские данные или миграции без отдельного допуска.
- Не запускать GitHub Actions вручную и не создавать коммиты только ради CI.
- Не создавать дублирующие модули, backlog-документы, readiness trackers или PR.
- После каждого ограниченного этапа обновлять тот же Release Control: статус, точные SHA, выполненные проверки, непроверенное и один следующий шаг.

**Если README, индекс, каталог, PR или исторический документ расходится с Release Control, остановиться и сначала согласовать состояние в Release Control.**


## Примечание о машиночитаемом manifest — 2026-12-25

The Source Manifest was refreshed at G258. Its top-level `audited_commit` is `c6ef58d57b23cad9da498759f5e6de2fd9e210c9`; its `application_source_baseline` remains `fddd19701a41068b49a26817a152bf54bed7c2a2` because the G257→G258 delta contains documentation-only commits. The nested file-count inventory remains tied to its separately recorded historical inventory snapshot (`72e5ef21f75249964b3e4886cd75f3002c5bab97`), not a newly generated live tree census. G258 also records current branch/PR comparison metadata. The manifest is a dated snapshot, not a live generated view, and it does not record test execution or runtime/browser acceptance. For present task order use Release Control; for repository/PR provenance use Repository Cleanup Inventory and Branch Inventory; for current source wiring use Implementation Catalog and exact current-main reads.

- [Инженерный цикл разработки и тестирования](docs/development/KEY_OS_DEVELOPER_FEEDBACK_LOOP.md) — уровни проверок, параллельный CI, диагностика ошибок и метрики.

## Engineering workflow

The concise [Engineering Guide](docs/development/KEY_OS_ENGINEERING_GUIDE.md) is the operational standard for contract-first delivery, parallel work, testing and measurement. Detailed feedback-loop instructions, transformation plans, donor registers and skills governance are specialist references loaded only when relevant.


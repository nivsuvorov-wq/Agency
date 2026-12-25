# KEY / Agency — KEY OS

Публичный Git-репозиторий агентства недвижимости KEY и внутренней операционной системы **KEY OS**.

**Статус репозитория и продукта:** `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Код в `main` — интегрированный внутренний кандидат, а не подтверждённая production-система. Не использовать реальные данные клиентов и не выполнять production migrations без отдельного допуска.

## Единственная точка управления

[**KEY OS Release Control**](docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md) — единственный актуальный документ очередности разработки, состояния задач, блокировок и критериев закрытия. Перед любой работой сначала читать его. Другие документы, PR descriptions, ветки и исторические аудиты не создают параллельный backlog.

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

The file docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json is a dated source/repository snapshot, not a live generated view. Its embedded audited_commit is 264d572ede2a8722f5fc7f4377e7b2d6ed9637f4; its file counts and PR/branch metadata apply to that snapshot and may not include later documentation commits. This G256 snapshot includes the G250/G252 test-only fixture corrections, G255 D-05 lead-read source enforcement, and G256 logout/session restoration, manager reassignment UI and catalogue request-ownership source changes. It does not record test execution or runtime/browser acceptance. Preserve it as provenance. For present task order use Release Control; for later file/PR inventory updates use Repository Cleanup Inventory; for current source wiring use Implementation Catalog and exact current-main reads. Do not treat the JSON snapshot as an automatically synchronized index.

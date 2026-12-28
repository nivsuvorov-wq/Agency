# KEY / Agency — KEY OS

Публичный Git-репозиторий агентства недвижимости KEY и внутренней операционной системы **KEY OS**.

**Статус репозитория и продукта:** `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Код в `main` — интегрированный внутренний кандидат, а не подтверждённая production-система. Не использовать реальные данные клиентов и не выполнять production migrations без отдельного допуска.

## Быстрый старт для нового рабочего сеанса

Сначала открыть оперативную сводку и единственный активный пункт [Release Control](docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md). [Project State](docs/PROJECT_STATE.md) читать только если нужен дополнительный продуктовый контекст. Не читать всю историческую документацию при каждом старте.

## Единственная точка управления

[**KEY OS Release Control**](docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md) — единственный источник очередности разработки, активных задач, блокировок и критериев закрытия. В начале сессии читать его текущую оперативную сводку и активный пункт; [Project State](docs/PROJECT_STATE.md) использовать только как дополнительную навигацию/продуктовый контекст. Другие документы, PR descriptions, ветки и аудиты не создают параллельный backlog.

## Карта исходников и состояния

Ссылки ниже — справочная карта, а не обязательный список чтения при старте. Использовать только материалы, относящиеся к текущей задаче; краткий authority map находится в [Project State](docs/PROJECT_STATE.md).

1. [Каталог реализации](docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) и [Source Manifest](docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json) — датированные source/path snapshots. Использовать для ориентации; capability status и inventory counts считать текущими только при совпадении audited SHA с актуальным source/test baseline. Иначе сверять live source и Release Control.
3. [Карта документации](docs/INDEX.md) — навигация по решениям, security evidence, миграциям и историческим материалам.
4. [Паспорт контекста проекта](docs/PROJECT_CONTEXT_PASSPORT.md), [product guardrails](docs/product/KEY_OS_PRODUCT_GUARDRAILS.md) и [architecture decision register](docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md) — контекст и утверждённые границы.
5. [Рабочее соглашение](docs/WORKING_AGREEMENT.md) и [AGENTS.md](AGENTS.md) — принципы и обязательная дисциплина работы.

## Цель KEY OS

Единая операционная система агентства недвижимости для сквозного процесса:

`обращение покупателя → квалификация → требования → подбор → shortlist → показ и обратная связь → подтверждённое застройщиком бронирование → договор → управленческая и финансовая отчётность`.

KEY OS фиксирует работу агентства и подтверждённые события. Система не владеет инвентарём застройщика, не меняет доступность квартир и не создаёт бронирование вместо застройщика.

## Архитектурные границы и реализация

Утверждённые архитектурные решения:

- **Одна агентская компания / одно юридическое лицо**; multi-tenant SaaS не входит в текущий релиз.
- **Event Core** — единственный владелец canonical CRM API, доменной логики, авторизации, repositories и PostgreSQL (Architecture Decision Register D-01).
- **Local Admin** — клиентский UI и BFF; не создаёт независимый CRM backend или canonical write model.
- **CFO/Finance** (`apps/cfo-cockpit/`, `src/finance/`, `tests/finance/`) — отдельная финансовая наработка; не считать её подключённым к Event Core финансовым runtime.

Это архитектурные решения, а не утверждение о полной реализации или production acceptance. Фактическое состояние каждого capability, runtime wiring и SQL см. только в [Implementation Catalog](docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md) и его [Source Manifest](docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json). Имя `candidate/` историческое: актуальный интегрированный кандидат находится в `main`, но наличие файла не доказывает доступность функции пользователю.

- `spikes/` — изолированные эксперименты, не production runtime.
- `archive/` и `releases/internal/` — исторические исходники и релизные артефакты, публично доступные в этом репозитории. Эти каталоги не ограничены правами доступа и не являются активной поставкой; не размещайте в них секреты или реальные данные клиентов.

## Правила проверки

- Различать source presence, runtime wiring, schema registration/application, test execution и user acceptance.
- Для активной задачи выполнять релевантные L0–L2 проверки; L3 — на контрольных точках. Последовательное выполнение — по умолчанию. Параллельные тесты запускать только при доказанной независимости и изоляции ресурсов; количество потоков не является целью. Тесты, которые только написаны, имеют статус `AUTHORED_NOT_RUN`.
- Не запускать production/shared database, реальные клиентские данные или миграции без отдельного допуска.
- Не запускать GitHub Actions вручную, не делать rerun и не запрашивать запрещённые check-run metadata; использовать штатные PR workflows при доступности и учитывать квоты.
- Не создавать дублирующие модули, backlog-документы, readiness trackers или PR. Приоритет — завершённые вертикальные MVP-сценарии, а не документационная активность.
- После каждого ограниченного этапа обновлять тот же Release Control: статус, точные SHA, выполненные проверки, непроверенное и один следующий шаг.

**Если README, индекс, каталог, PR или исторический документ расходится с Release Control, остановиться и сначала согласовать состояние в Release Control.**



## Engineering workflow

The concise [Engineering Guide](docs/development/KEY_OS_ENGINEERING_GUIDE.md) is the operational standard for contract-first delivery, serial-first execution, risk-based testing and measurement. Detailed feedback-loop instructions, transformation plans, donor registers and skills governance are specialist references loaded only when relevant.


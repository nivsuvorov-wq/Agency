# KEY / Agency — KEY OS

Закрытый рабочий репозиторий агентства недвижимости KEY и внутренней операционной системы **KEY OS**.

<aside>
**Статус продукта: INTERNAL_ONLY.** Код в `main` — интегрированный внутренний кандидат, а не подтверждённая production-система. Не использовать реальные данные клиентов и не выполнять production migrations без отдельного допуска.
</aside>

## Начинать отсюда

0. [Инвентаризация очистки репозитория и безопасный план](docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md) — актуальные категории файлов, PR, веток и архивов; это план очистки, а не разрешение удалять всё старое.

1. **[Актуальный каталог реализации main](docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md)** — главный ответ на вопрос «что уже разработано, где лежит код, что подключено, что отсутствует и что делать дальше».
2. [Машиночитаемый manifest main](docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json) — commit, инвентарь файлов, canonical paths и capability status.
3. [Карта документации](docs/INDEX.md) — навигация по проекту.
4. [Паспорт контекста и решений](docs/PROJECT_CONTEXT_PASSPORT.md) — бизнес-контекст, решения владельца и открытые вопросы.
5. [Рабочее соглашение](docs/WORKING_AGREEMENT.md) и [AGENTS.md](AGENTS.md) — правила работы.
6. [Технический статус репозитория](docs/architecture/REPOSITORY_STATUS.md) — подробная история и технические ограничения.

## Что такое KEY OS сейчас

KEY OS строится как единая рабочая система агентства недвижимости на 10 сотрудников. Первая рабочая цель — buyer-to-commission: входящая заявка покупателя → квалификация → подбор объекта застройщика → показ → подтверждение бронирования → договор → комиссия и расчёт с агентом.

Бизнес-границы первого релиза:
- клиент — покупатель недвижимости;
- застройщик — партнёр и источник объектов;
- единственный тип заявки — `purchase`;
- продавцы-собственники, вторичный рынок и аренда не входят в первый релиз;
- `won` означает только подтверждённый менеджером подписанный договор.

## Архитектура и код

- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/` — Event Core: единственный владелец CRM API, бизнес-логики, авторизации, repositories и PostgreSQL.
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/` — интерфейс и BFF. Local JSON mode — только synthetic demo, не второй источник CRM-данных.
- `apps/cfo-cockpit/`, `src/finance/`, `tests/finance/` — отдельная UI/расчётная наработка CFO Cockpit, пока не подключённая к ledger Event Core.
- `docs/` — спецификации, решения, аудиты и рабочие реестры.
- `spikes/` — изолированные эксперименты.
- `archive/` и `releases/internal/` — исторические и внутренние артефакты, не production runtime.

Имя папки `candidate/` историческое. Её файлы находятся в `main` и включают актуальные интегрированные исходники. При этом не каждый модуль из этой папки уже подключён к runtime.

## Как не разрабатывать одно и то же повторно

Перед созданием новой функции:
1. Открыть актуальный [каталог реализации](docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md).
2. Найти существующий repository, handler, SQL migration, UI callsite и тест.
3. Проверить, подключён ли модуль в `server.mjs` / `first-slice-crm-runtime.mjs` и Local Admin BFF.
4. Если код уже есть, сначала закрывать wiring и acceptance gap, а не писать дубль.
5. Отмечать отдельно source presence, runtime wiring, database application и user acceptance.

## Рабочие правила

- Приоритет — работающая KEY OS для 10 человек, не идеальная архитектура.
- Не строить повторно существующие CRM, catalogue, matching, calendar, deal, finance или CFO компоненты.
- Не считать документ, тест или миграцию доказательством работающей функции.
- Не запускать миграции автоматически при старте приложения.
- Не добавлять секреты, реальные персональные данные, production-экспорты и дампы БД.
- Изменения выполнять через ветку и Pull Request; production не трогать без отдельного решения.

## Текущее состояние проверок

Последний source-аудит runtime-кода выполнен на `b58277e42836f669461fa6c50ea3736522f10b89`; последующий документационный коммит `ecc23b9c5ac5b27cbe8db4f7fecd78703f6a531e` не менял runtime source. На автоматическом push-trigger было создано 15 GitHub check jobs; все завершились `failure` примерно за 3 секунды, не получив runner и не выполнив ни одного шага (`steps=[]`, `runner_name` пустой). Логи недоступны (`BlobNotFound` 404), поэтому это не доказанный провал тестов кода, но и не успешная проверка. В рамках аудита Node, PostgreSQL, browser и deployment acceptance не запускались. Подробный перечень готового и gaps — в [каталоге реализации](docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md). В Event Core server tree инвентаризированы 146 файлов unit/contract/PostgreSQL acceptance tests. Они описывают значительное покрытие безопасности, CRM, buyer matching, каталога застройщика, календаря, сделок, Finance Core и workflow, но в этом аудите не запускались. Не считать их прохождение подтверждённым. Полная карта готового кода, текущих подключений и gaps: [каталог реализации](docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md); машинный inventory: [source manifest](docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json).

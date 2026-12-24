# Финансы агентства KEY

Раздел предназначен для проверенной экономики агентства: финансовой модели, юнит-экономики, движения денежных средств, налоговых допущений и утверждённых правил расчёта вознаграждений.

**Текущий статус:** полноценная проверенная финансовая модель и рабочая система учёта пока не введены.

## Финансовая модель агентства

- [Спецификация финансовой модели агентства](AGENCY_FINANCIAL_MODEL_SPEC.md) — структура юнит-экономики, помесячного планирования и сценариев. Это проект модели без выдуманных входных значений; фактические параметры заполняются только по источникам и решениям владельца.
- Финансовая модель планирования и CFO Cockpit не одно и то же: первая считает сценарии, второй должен показывать подтверждённые операционные факты и сверку.

## Основное направление — CFO Cockpit

- [План миграции на точные денежные значения](EXACT_MONEY_MIGRATION_PLAN.md) — поэтапная миграция repository → domain → kernel → snapshot/UI → защищённый runtime.
- [Точный денежный примитив RUB](RUB_DECIMAL_MONEY_CONTRACT.md) — изолированный BigInt/копейки parser и arithmetic contract; пока не подключён к kernel/repository/API.
- [CFO Cockpit — спецификация восстановления и развития](CFO_COCKPIT_REBUILD_SPEC.md) — выбранное направление развития существующей UI-наработки и статус этапов.
- [Рабочая копия CFO Cockpit](../../apps/cfo-cockpit/README.md) — изолированная UI-копия с панелью, подключённой к расчётному view-model; production-источник реестров пока не подключён.
- [Финансовое ядро v0.1](../../src/finance/cfoCockpitKernel.mjs), [адаптеры](../../src/finance/cfoCockpitAdapters.mjs) и [view-model CFO Cockpit](../../apps/cfo-cockpit/src/financeViewModel.mjs) — расчёты ДДС, комиссии/дебиторки, расходов/обязательств и агентского вознаграждения. Это не рабочая система учёта и не production-импорт. [Тесты ядра](../../tests/finance/cfoCockpitKernel.test.mjs), [адаптеров](../../tests/finance/cfoCockpitAdapters.test.mjs) и [view-model](../../tests/finance/cfoCockpitViewModel.test.mjs).
- [Канонический контракт реестров](CFO_COCKPIT_DATA_CONTRACT.md) — обязательные поля и enum для трёх источников. [Панель реестров](../../apps/cfo-cockpit/src/CFORegisterStatusPanel.jsx) показывает фактические суммы только после передачи проверенных записей.
- Исходный UI-прототип [KEYCFOCockpit-4.jsx](../../archive/legacy-business-materials/cfo-cockpit/source/KEYCFOCockpit-4.jsx) и [повторный аудит](../../archive/legacy-business-materials/cfo-cockpit/audits/KEY_CFO_Cockpit_reaudit.md) сохранены в архиве. Версия 4 — выбранный UI-референс, но она остаётся демонстрационным прототипом с неподтверждёнными параметрами и дефектами P1/P2. Реальные данные в неё не загружать.
- Рабочие материалы в Notion (статус страниц — unverified; это чек-листы, не подтверждение наличия фактических договоров/расходов): [контрольный реестр решений и пробелов](https://app.notion.com/p/40b6a1d2e97c81a5afebf2285a3e1f16), [12-месячный cash flow](https://app.notion.com/p/40b6a1d2e97c810bbb15cd6124b63bc4), [реестр расходов и подтверждений комиссий](https://app.notion.com/p/40b6a1d2e97c810cb30ce59d372d42bf), [шаблон карточки условий партнёра](https://app.notion.com/p/40b6a1d2e97c81b9beace1de036129ff).

## Действующие коммерческие правила

- [Правила вознаграждения агентов](AGENT_COMPENSATION_POLICY.md) — рабочая модель, утверждённая владельцем 2026-11-01; договорное оформление и юридические риски требуют отдельной проверки.

## Минимальный операционный учёт

- [Спецификация минимального реестра сделок и движения денег](MINIMUM_DEAL_AND_CASH_REGISTER_SPEC.md) — проект стандарта, НЕ утверждён владельцем. Описывает три листа: сделки, движение денег и расходы; ежемесячную сверку; контроль качества; открытые юридические и расчётные вопросы. Это не готовая рабочая таблица и не финансовая модель.

## Что уже известно

- Исторические бизнес-планы и исходники находятся в [business-plan/source](../business-plan/source/).
- Старые финансовые HTML и два поколения CFO Cockpit содержат демонстрационные данные и/или неподтверждённые вводные. Они не являются действующим финансовым учётом.
- Не использовать старые цифры как текущий бюджет, прогноз, основу кредитного решения или утверждённые нормы.

## Требования к модели

1. Отделять фактические данные, подтверждённые договорные условия и гипотезы.
2. Показывать движение денег по фактическим датам поступления комиссии и выплат.
3. Считать юнит-экономику сделки и постоянные расходы отдельно.
4. Явно показывать налоги, договорную модель, статус исполнителей и чувствительность к задержкам.
5. Не включать неподтверждённые ставки, конверсии, бюджеты и средний чек как базовые факты.
6. Хранить утверждённые правила с датой и ссылкой на решение владельца.

До проверки модели финансовые прогнозы и кредитные рекомендации не считаются готовыми.

- [Формат snapshot v1](CFO_COCKPIT_DATA_CONTRACT.md) — [JSON Schema](schemas/cfo-register-snapshot-v1.schema.json), [пустой пример](templates/cfo-register-snapshot-v1.empty.json), [парсер](../../src/finance/cfoCockpitSnapshot.mjs) и [тесты](../../tests/finance/cfoCockpitSnapshot.test.mjs). Только для обезличенного тестового обмена; не production-импорт.

- [Архитектурное решение и план интеграции CRM + Finance в KEY OS](../architecture/KEY_OS_UNIFIED_FINANCE_DOMAIN_DECISION_AND_PLAN_2026-11-01.md) — утверждённое владельцем направление единого продукта и Event Core finance bounded context; реализация и production-допуск остаются поэтапными.
- [Предыдущий проект решения об источнике финансовых данных](CFO_COCKPIT_DATA_SOURCE_DECISION_DRAFT_v0.1.md) — исторический DRAFT, superseded архитектурным решением от 2026-11-01; не использовать как актуальное описание выбранного направления.


## Current-main implementation boundary — 2026-12-24

- Current Local Admin `public/app.js` is CRM-only; it has no Finance workspace or Finance API request. The separate `apps/cfo-cockpit/src/CFOCockpit.jsx` is an isolated localStorage prototype with no package entrypoint or Local Admin route.
- Event Core finance repository/read-model modules and migration 012 are source-present, but `server.mjs` does not import the modules; Event Core HTTP/CRM and Local Admin BFF expose no Finance route.
- The CFO kernel/adapters still use JavaScript `Number`/floating-point rounding. `src/finance/rubMoney.mjs` is an exact BigInt/minor-unit primitive, but it is imported only by its unit test, not by the application kernel/adapters. The exact-money migration is therefore not complete.
- The repository's decimal-string contract and SQL NUMERIC read model must not be connected to the Number-based view-model. Finance API, bank import, automated payouts, accounting close and production data flow remain unimplemented/unaccepted.
- Owner-approved compensation rules remain a working commercial policy requiring legal review; their presence in an isolated calculation kernel is not an implemented payroll or payment workflow. Product status is `PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY`.

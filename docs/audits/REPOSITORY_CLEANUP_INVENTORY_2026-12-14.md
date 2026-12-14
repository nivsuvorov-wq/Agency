# KEY OS Repository Cleanup — инвентаризация и план безопасной очистки

**Срез:** 2026-12-14  
**Репозиторий:** `nivsuvorov-wq/Agency`  
**База аудита:** `main` = `f725d9b932b00126ba36fc9d2db1870830186aaf`  
**Статус:** inventory + controlled cleanup in branch `chore/repository-cleanup-governance-2026-12-14`; one exact duplicate ZIP and three exact duplicate source/migration copies removed in this branch. PR #173/#177 closed as superseded, PR #179 preserved by copying/updating its unique calendar documents. No branch refs deleted and no `main` files changed; cleanup is pending PR review/merge.

## 1. Вывод

Репозиторию нужна уборка, но основная проблема не в том, что всё старое бесполезно. В репозитории одновременно существуют:

- активный код, лежащий в исторически названном каталоге `candidate/`;
- архивные материалы и внутренние ZIP-снимки;
- множество веток-результатов отдельных этапов;
- открытые PR, часть которых уже пересекается с изменениями, попавшими в `main`;
- несколько поколений архитектурных и статусных документов.

**Нельзя удалять каталог `candidate/` целиком.** README прямо определяет его Event Core и Local Admin как канонические исходники. Имя каталога историческое, но файлы находятся в `main` и составляют основную реализацию.

Цель очистки: сократить число конкурирующих источников истины, не потеряв полезный код, историю решений и незавершённые функции.

## 2. Снимок репозитория

По GitHub API и recursive tree для `main`:

| Показатель | Наблюдение |
|---|---:|
| Tracked files в текущем дереве | 910 |
| Файлы в `candidate/` | 561 |
| Файлы в `docs/` | 241 |
| ZIP-файлы на исходном main | 14; в cleanup branch после удаления подтверждённого дубликата | 13 |
| Ветки | 200 (две страницы по 100) |
| Pull requests | 200 (две страницы по 100) |
| Открытые PR после закрытия #173/#177/#179 | 9 |
| Активные workflows в `.github/workflows/` | 7 |

Машиночитаемый manifest и каталог реализации от 2026-12-14 всё ещё указывают baseline commit `3760587e15ca8db8cb98ff754ed4184f6995c0c5`, тогда как текущий `main` — `f725d9b932b00126ba36fc9d2db1870830186aaf`. Manifest указывает 905 файлов и 556 файлов в candidate, тогда как текущий tree показывает 910 и 561 соответственно.

**Вывод:** сначала обновить baseline и машинный inventory; не считать старые числа и статусы автоматически актуальными.

Дополнительная детализация текущего tree: Event Core — 467 файлов (130 server source modules, 147 server test files, 102 SQL files); Local Admin — 74 файла (8 source modules, 20 test files). Внутри этих счётчиков учитываются все соответствующие файлы по путям, не только файлы, подтверждённые как исполняемые.

## 3. Что сохраняем как каноническое

| Путь | Классификация | Решение |
|---|---|---|
| `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/` | ACTIVE_CANONICAL | Сохранить. Это Event Core, владелец CRM API, бизнес-логики, авторизации, repositories и PostgreSQL. |
| `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/` | ACTIVE_CANONICAL | Сохранить. Это Local Admin UI/BFF. |
| `docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md` | ACTIVE_DOC_NEEDS_REFRESH | Оставить единой картой реализации, обновить baseline после аудита текущего main. |
| `docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json` | ACTIVE_MACHINE_MANIFEST_NEEDS_REFRESH | Оставить единым машинным manifest, пересчитать инвентарь и capability statuses. |
| `README.md`, `AGENTS.md`, `docs/INDEX.md` | ACTIVE_ENTRYPOINTS | Сохранить и синхронизировать ссылки и правила. |
| `Манифест.md` | PRODUCT_VISION | Сохранить как стратегическое видение, не использовать как реестр готовности функций. |
| `apps/cfo-cockpit/`, `src/finance/`, `tests/finance/` | SEPARATE_UNMOUNTED_WORK | Не удалять: код существует, хотя CFO/Finance не является текущим основным buyer-to-commission runtime. |
| `spikes/` | RESEARCH_OR_SPIKE | Не включать в runtime; каждый spike классифицировать отдельно перед возможным удалением. |
| `src/object-capability-registry.mjs` | DUPLICATE_UNMOUNTED_COPY | Удалён из cleanup branch: точный blob-дубликат канонического Event Core модуля; поиск импортов и тестов не выявил потребителей root-копии. Канонический файл и его тесты сохранены в `candidate/.../apps/event-core/server/`. |

## 4. Архивы и ZIP

В текущем tree обнаружено 14 ZIP-файлов:

- 3 технических audit/acceptance пакета в `archive/audit-packages/`;
- 5 внутренних release snapshots в `releases/internal/`;
- 5 справочных/учебных ZIP в `archive/reference-materials/` и подпапках;
- 1 пакет в `archive/skills/`.

Важная находка и выполненное действие: `archive/reference-materials/BUG_DIAGNOSTICS.zip` и `archive/skills/OPERATIONS_IMPROVEMENT_SKILL.zip` имели одинаковый Git blob SHA `b6bd5cf51b380029144f033d9b6a176dc1a43acb` и одинаковый размер 361277 байт. ZIP central directory проверен: 289 entries в `skills-main/`, включая engineering/productivity skills, README, LICENSE и package metadata. Канонический путь — `archive/skills/OPERATIONS_IMPROVEMENT_SKILL.zip`; вводящий в заблуждение duplicate `archive/reference-materials/BUG_DIAGNOSTICS.zip` удалён в этой cleanup-ветке. Git history сохраняет исходный blob. ZIP count в ветке теперь 13. Это точный бинарный дубликат под двумя именами.

Три audit ZIP и пять release snapshots сохраняются: они несут историческую provenance. Учебные библиотеки — материалы, а не исполняемый код; их удаление не даст пользы runtime. Один точный duplicate ZIP удалён в cleanup-ветке после проверки содержимого и ссылок; остальные ZIP сохранены.

### 4.1. Дубликаты исходников и миграций

В cleanup branch дополнительно удалены три файла, каждый из которых имел точный Git blob SHA-дубликат с каноническим файлом:

| Удалённый путь | Канонический файл, сохранённый в дереве | Причина |
|---|---|---|
| `src/object-capability-registry.mjs` | `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/object-capability-registry.mjs` | Один и тот же blob `ea0b5c77...`; root-копия не импортируется, тесты используют Event Core path. |
| `candidate/.../server/sql/deferred/pr151/024_buyer_matching.sql` | `candidate/.../server/sql/024_buyer_matching.sql` | Один и тот же blob `c6ac91a6...`; активный путь включён в migration manifest, deferred-копия не является отдельной схемой. |
| `candidate/.../server/sql/deferred/pr154/062_buyer_matching_v2_requirement_metadata.sql` | `candidate/.../server/sql/025_buyer_matching_v2_requirement_metadata.sql` | Один и тот же blob `4f374e15...`; canonical migration 025 остаётся активной, donor-name alias не нужен для выполнения. |

Удаления не затрагивают manifest, активные миграции, runtime imports или тестовые файлы. Содержимое исходных blobs сохраняется в Git history. В `archive/ci-bootstrap/` оставлена точная копия package-lock: это часть исторического CI-bootstrap набора и не смешивается с активной dependency tree.

## 5. Открытые PR и текущая очередь

Ниже — открытые PR, которые требуют решения; это не рекомендация закрыть их автоматически.

| PR | Смысл | Предварительная классификация |
|---|---|---|
| #180 | Sparse migration ledger | ACTIVE_DEPENDENCY — база цепочки календаря |
| #181 | Calendar/showing migrations 028/030/032 | ACTIVE_DEPENDENCY — stacked на #180 |
| #182 | Calendar runtime + HTTP | ACTIVE_DEPENDENCY — stacked на #181 |
| #183 | Calendar BFF allowlist | ACTIVE_DEPENDENCY — stacked на #182 |
| #184 | Calendar Local Admin UI | ACTIVE_DEPENDENCY — stacked на #183 |
| #186 | Shortlist → showing handoff | ACTIVE_DEPENDENCY — sibling к #185, базируется на #184; является базой #187 |
| #187 | Per-property showing feedback | ACTIVE_DEPENDENCY — stacked на #186; пересекается с #185, требуется интеграционное сравнение перед консолидацией |
| #185 | Held-showing feedback / next action | SIBLING_BRANCH_REVIEW — базируется на #184, пересекается с #186→#187 по `crm-http.mjs`, `crm-calendar-event-repository.mjs`, `app.js` и calendar tests; не закрывать до сравнения уникальной логики и сохранения полезных изменений |
| #179 | Sync implementation map after Buyer Matching merge | DOC_REVIEW — 16 commits ahead of main; помимо обновлений manifest/catalog добавляет отдельные calendar plan и migration review документы. После переноса полезных документов в актуальную структуру PR можно признать superseded |
| #177 | Buyer Matching V2 CRM workflow | SUPERSESSION_REVIEW — ветка diverged from main (22 ahead / 3 behind); содержит уникальные тесты и изменения runtime/UI поверх общих файлов. Не удалять до сохранения нужных отличий от merged #178 |
| #173 | Buyer requirements/catalogue matching first slice | SUPERSESSION_REVIEW — ветка diverged from main (21 commits ahead / 7 behind); меняет те же Buyer Matching files, но имеет уникальные изменения. Не удалять до сравнения с merged #178 |

PR #178 уже merged и его Buyer Matching source wiring находится в main. PR #173 и #177 закрыты как superseded после проверки исходников/тестов в main; их ветки пока сохранены. PR #179 закрыт после переноса уникальных календарных документов и обновления main-каталога в cleanup branch. PR #172 закрыт без merge и заменён #175. PR #176, #175 и #174 merged. Закрытые merged PR не требуют повторного аудита исходного кода только ради уборки.

Фактическая зависимость веток по GitHub: #180 → #181 → #182 → #183 → #184; от #184 ответвляются #185 и #186; #187 построен поверх #186. #185 и #186 — sibling branches. Сравнение #185 и #187 показывает diverged histories (28 commits ahead / 15 behind относительно друг друга) и пересекающиеся правки HTTP/UI/BFF/tests, поэтому нельзя просто закрыть #185 как дубликат: требуется семантический diff и перенос уникальных сценариев. Аналогично #173/#177 diverged from main и содержат уникальные изменения, несмотря на уже merged #178.

## 6. Ветки

GitHub возвращает 200 веток. В первой странице видны 22 ветки `backup/*`, созданные 2026-12-13 как контрольные точки интеграции. Это не мусор по умолчанию: они могут быть единственным простым способом восстановить состояние до конкретного объединения.

Правила:
1. `main` не удалять и не переименовывать.
2. Head-ветки открытых PR не удалять.
3. Base-ветки stacked PR не удалять до завершения всей цепочки.
4. Backup-ветки сначала сравнить с `main` по commit ancestry и содержимому; если они полностью достижимы из `main` либо сохранены в Git tags/другом проверенном checkpoint, включить в список удаления.
5. Ветки закрытых merged PR — кандидаты на удаление только после проверки, что они не используются как base/head другого открытого PR и не являются единственным сохранённым checkpoint.
6. Ветки незамёрженных closed PR проверять отдельно: часть может содержать уникальные изменения.

В текущем подключении доступен read-only inventory веток, но отдельная операция удаления refs не подтверждена. Поэтому ветки не удалялись.

## 7. Тесты, skills, документы и workflows

### Тесты
Не удалять тест только потому, что он старый, медленный или сейчас не запускается. Разделить:
- ACTIVE — тесты текущих runtime modules;
- ACCEPTANCE — PostgreSQL/browser/integration сценарии, возможно требующие отдельной среды;
- CONTRACT — статические проверки интерфейсов/маршрутов;
- LEGACY — тесты удалённых/заменённых модулей;
- DUPLICATE — точные копии или тесты одного и того же поведения без дополнительной ценности.

Текущая инвентаризация: 147 файлов в `event-core/server/tests/` и 20 в `local-admin/tests/`. По Git blob SHA точных дубликатов среди этих 167 файлов не обнаружено. В списке есть unit/contract tests и отдельные PostgreSQL/browser acceptance helpers; последние не являются дубликатами только потому, что не запускаются локально.

Любое удаление теста должно сопровождаться указанием, какой действующий тест покрывает его контракт, либо почему сценарий больше не является частью продукта.

### Skills
В текущем tree не обнаружено файлов `SKILL.md` и активного каталога skills, подключённого к Event Core/Local Admin runtime. Есть один архивный bundle `archive/skills/OPERATIONS_IMPROVEMENT_SKILL.zip` (289 entries, сторонний `skills-main/` набор) и два исторических файла в `archive/legacy-business-materials/skills/`. Это архивные материалы, а не загружаемые runtime skills. Удалять их только после отдельного решения о ценности/происхождении; не смешивать их с установленными ChatGPT/plugin skills.

### Документы
`docs/` содержит 241 файл. Старые аудиты нужны как история решений и provenance, но не должны участвовать в ежедневной навигации. Оставить один актуальный entrypoint и каталог; старые документы помечать как HISTORICAL/SUPERSEDED и исключать из основного маршрута чтения, не удаляя автоматически.

### Workflows
Сохранить семь активных workflow в `.github/workflows/`. Старые workflow под `archive/ci-bootstrap/` не активны. Не удалять активные workflow до восстановления CI и подтверждения, какие проверки действительно используются.

## 8. Безопасный порядок дальнейшей очистки

1. **Обновить source of truth:** актуальный main SHA, file counts, canonical paths и capability status в manifest/catalog; README/INDEX должны ссылаться на них.
2. **PR triage:** сравнить #173/#177 с #176/#178; #185 с #187; проверить #179.
3. **Branch triage:** сопоставить все 200 веток с открытыми PR, merged ancestry и backup checkpoint; составить отдельный точный список кандидатов на удаление.
4. **Archive deduplication:** проверить точный ZIP-дубликат и все ссылки; удалить только один путь, сохранить происхождение.
5. **Docs consolidation:** перенести актуальные указатели в `docs/INDEX.md`, маркировать старые аудиты как historical, не переписывая историю.
6. **Test/skill review:** только после проверки зависимостей.
7. **Final validation:** проверить ссылки, манифест, workflows и отсутствие потерянных исходников. Тесты запускать только когда Actions capacity и среда доступны.

## 9. Ограничения этого этапа

Содержательный разбор 15 diverged no-PR веток завершён и зафиксирован в `docs/audits/UNASSOCIATED_BRANCH_SEMANTIC_REVIEW_2026-12-14.md`. Важная находка: ветка contact identity warning содержит уникальную manual-review модель, но её migration 010 конфликтует с существующей `010_task_assignment_version.sql`; переносить как есть нельзя. Две ветки catalogue review содержат один и тот же документ, причём документ ошибочно атрибутирует PR #145; сохранена только одна копия с предупреждением об источнике.

- Проведён GitHub tree/branch/PR inventory и чтение ключевых entrypoint документов.
- Содержимое ZIP архивов не распаковывалось, за исключением одного duplicate skills bundle, у которого проверена центральная директория (289 entries).
- Все 213 branch refs и 178 PR records инвентаризированы. Составлена полная таблица связей и статусов в `docs/audits/GIT_BRANCH_INVENTORY_2026-12-14.md`. Для 22 backup refs и 19 не связанных с PR refs проверена достижимость/расхождение относительно main; 124 merged-PR head refs SHA-сопоставлены, 3 refs moved после merge. Семантический review всех diverged refs не завершён.
- Инвентаризированы 147 Event Core test files и 20 Local Admin test files; точных duplicate blobs нет. Полный semantic review каждого теста не выполнялся.
- 124 merged-PR branch refs имеют точное совпадение текущего SHA с merged PR head SHA и не являются базами открытых PR; это технические кандидаты на удаление, но refs не удалялись. 22 backup refs и 4 no-PR refs имеют ahead_by=0 относительно main; 15 no-PR refs diverged и сохранены.
- Тесты, PostgreSQL и browser acceptance не запускались.
- В cleanup-ветке удалён один подтверждённый дубликат ZIP и три точных дубликата исходника/миграций; PR #173/#177/#179 закрыты как superseded с комментариями. Ветки не удалялись; `main` не менялся. В cleanup branch сейчас 912 tracked files: исходные 910 минус 4 удалённых файла плюс 6 добавленных документов аудита/плана. `docs/` вырос с 241 до 247; `candidate/` уменьшается с 561 до 559, Event Core — с 467 до 465, SQL files — со 102 до 100. Это состояние ветки до merge, а не текущий размер main. Это состояние ветки до merge, а не текущий размер main.
- Production и базы данных не затрагивались.

**Критерий успеха очистки:** разработчик начинает работу с README → актуальный implementation catalog → manifest → только релевантные specialist docs. Архивы и исторические ветки не требуют повторного аудита без конкретной причины. Новая задача проверяет только затронутые модули и зависимости, а не весь репозиторий.


## 6. Второй проход: архивы, релизы, spikes и workflows

Повторная проверка выполнена по полному recursive tree cleanup branch (912 blobs, tree не truncated), manifest кандидата, archive README, workflow definitions, spike READMEs и GitHub code search. Результат — **дополнительных high-confidence deletions не найдено**. Ниже зафиксированы причины сохранения, чтобы повторные аудиты не предлагали их удалять без нового факта.

| Область | Проверенные кандидаты | Решение | Основание |
|---|---|---|---|
| Event Core release snapshots | v45.7, v45.8, v45.9, v46.0 Minimal, v46.7 Voice Candidate, v46.8 Cloud Voice Candidate | KEEP | Имена версий прямо встречаются в candidate branch manifest и аудитах/отчётах. Это исторические release snapshots и provenance, не disposable build cache. |
| Event Core audit reports | V45.7–V46.8 audits, agent-command audit/fix reports, red-team reproduction script | KEEP | Документы и воспроизводящий скрипт подтверждают историю решений и известных ограничений. Удаление лишило бы оснований для старых release/architecture claims. |
| Spikes | lead-assignment, contact-identity-review, first-crm-cycle-integration, postgres-session-resolver | KEEP | Их README явно маркируют isolated/internal-only proofs и фиксируют не закрытые production gates. Активные workflows ссылаются на spike paths; интеграционный workflow запускает их проверки. Не подключать к runtime, но сохранять до явной миграции доказательств и CI. |
| GitHub Actions | key-os-lead-assignment-spike.yml, key-os-first-crm-cycle-integration.yml, cfo-cockpit-finance-kernel.yml, finance-repository-contract.yml и остальные активные workflows | KEEP | Workflow paths и jobs ссылаются на реальные пакеты, тесты, PostgreSQL acceptance и finance contracts. Удаление ослабит проверяемость. Никаких workflow не удалено или отключено. |
| Legacy CFO / finance materials | CFO Cockpit JSX snapshots, audits, financial plans | KEEP | Архив содержит историю продукта и финансовой модели; активные CFO/finance source и tests также существуют отдельно. Архивная версия не является дублем активного runtime автоматически. |
| Legacy skills | Скилл_для_обучения.html и .md | KEEP | Это пара HTML/Markdown-представлений бизнес-материала, не доказанный byte-identical duplicate. Наличие двух форматов само по себе не доказывает ненужность; содержимое и provenance не удалялись. |
| Candidate test output artifacts | TEST_OUTPUT_ROOT_NPM_TEST_FINAL, TIMEOUT, TIMEOUT_RETRY и TESTS_INDIVIDUAL_FINAL | KEEP | Файлы являются диагностическими свидетельствами разных запусков, а не исполняемыми тестами или runtime artifacts. Не удалять без проверки ссылок из manifest и необходимости сохранить failure history. |
| Archived CI bootstrap | historical workflow, patches, scripts, lockfiles | KEEP | archive/README явно определяет каталог как provenance набора исторического CI bootstrap. Точная копия package-lock оставлена отдельно от active dependency tree. |
| Temporary/cache patterns | tracked .log/.tmp/.bak, node_modules, __pycache__, .DS_Store candidates | NONE FOUND | В полном tracked tree не обнаружены подходящие disposable tracked artifacts для безопасного удаления в этом проходе. |

### Workflow dependency check

- `.github/workflows/key-os-lead-assignment-spike.yml` запускает unit и PostgreSQL acceptance для `spikes/lead-assignment`.
- `.github/workflows/key-os-first-crm-cycle-integration.yml` запускает assignment, contact identity и first-cycle integration proofs; его path filters привязаны к spike и canonical Event Core source/SQL.
- CFO Cockpit и finance repository workflows привязаны к текущим source/test paths и не являются осиротевшими workflow.
- Никакой workflow не удалялся, не переименовывался и не отключался.

### Итог второго прохода

- Дополнительных файлов не удалено: все оставшиеся кандидаты имеют историческую, тестовую, manifest или workflow-связь либо требуют проверки содержимого/лицензий.
- Не удалять spikes до переноса их доказательств в canonical acceptance suite и изменения соответствующих workflow.
- Не удалять release snapshots и audit reports до явного решения о политике хранения provenance.
- Не удалять архивные навыки/книги по одному только названию или формату.
- Следующий допустимый этап — отдельный content-level archive review с проверкой ZIP contents, лицензий, актуальности и canonical ownership. Это не является основанием для автоматического удаления.

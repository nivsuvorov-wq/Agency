# Архив и исторические материалы KEY / Agency

Архив сохраняет происхождение исходников. Название файла или его нахождение здесь не означает, что содержимое проверено, актуально или разрешено к использованию в бизнес-процессах.

## Структура

- `audit-packages/` — исходные технические пакеты аудитов и acceptance.
- `ci-bootstrap/` — исторические CI workflow, патчи, скрипты и lockfiles; не активные workflow.
- `reference-materials/` — справочные ZIP-пакеты и внешние материалы.
- `reference-materials/library/` — книги, учебные библиотеки и навыки.
- `skills/` — исторические навыки/пакеты, сохранённые как есть.
- `legacy-business-materials/` — старые бизнес-документы, финансовые HTML и UI-прототипы.
- `legacy-business-materials/cfo-cockpit/` — исторические JSX-версии CFO Cockpit и аудиты.
- `legacy-business-materials/strategy/` — предыдущая версия стратегической концепции, сохранённая для сравнения.

## Технические пакеты аудитов

| Файл | Git blob SHA | Статус |
|---|---|---|
| `audit-packages/KEY_OS_TRANSACTIONAL_AUDIT_2026-10-22.zip` | `8c055267c90274f89456fef7f7481c3bf2c259db` | Сохранён; содержимое ZIP не распаковывалось в рамках структурного аудита |
| `audit-packages/KEY_OS_POSTGRES_ACCEPTANCE_HARNESS_CHECKPOINT_2026-10-23.zip` | `bb222ec80efd0dd5adc1c04d1b12960680e03d9e` | Сохранён |
| `audit-packages/KEY_OS_POSTGRES16_VERTICAL_SLICE_PREP_2026-10-26.zip` | `c24b953bbc8c392d728ba245eef530bf668fdab4` | Сохранён |

## Справочные ZIP и дубликаты

- `skills/OPERATIONS_IMPROVEMENT_SKILL.zip` — retained canonical copy; Git blob SHA `b6bd5cf51b380029144f033d9b6a176dc1a43acb`.
- `reference-materials/BUG_DIAGNOSTICS.zip` was byte-identical to the retained skills archive and is removed in cleanup PR #188. Git history preserves the former path and blob.
- `reference-materials/MOBILE_APP_DEVELOPMENT.zip` — retained; no exact duplicate disposition is approved.
- The duplicate CI-bootstrap lockfile remains historical provenance and is retained.
- Root aliases `Диагностика багов.zip` and `Разработка моб приложений.zip` were removed in earlier cleanup; Git history remains available.

## Правила

- Не изменять архивные blobs; для анализа распаковывать в отдельную рабочую копию.
- До использования проверять дату, версию, авторство, лицензии, состав и применимость.
- Точные дубликаты можно сводить к одному каноническому пути только после проверки blob SHA; исходные имена фиксировать здесь.
- Не помещать секреты, реальные персональные данные и production-дампы.

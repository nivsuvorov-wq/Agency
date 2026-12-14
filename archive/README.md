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

- `skills/OPERATIONS_IMPROVEMENT_SKILL.zip` — единственная сохранённая копия Git blob `b6bd5cf51b380029144f033d9b6a176dc1a43acb`. Проверка ZIP central directory: 289 entries; корневая папка `skills-main/`, присутствуют engineering/productivity skills, README, LICENSE и package metadata. Это общий набор навыков, а не отдельный BUG_DIAGNOSTICS пакет.
- `reference-materials/BUG_DIAGNOSTICS.zip` удалён как точный дубликат предыдущего blob с вводящим в заблуждение именем; Git history сохраняет исходный blob и commit.
- `reference-materials/MOBILE_APP_DEVELOPMENT.zip` — Git blob `a0f00afe8f770f0c37eca136bb8b6e6d1deac0cd`.
- Корневые aliases `Диагностика багов.zip` и `Разработка моб приложений.zip` удалены из текущего дерева как точные дубликаты уже архивированных blobs; история Git остаётся.
- `reference-materials/library/` содержит перенесённые `Книги по маркетингу.zip`, `Книги по обучению.zip` и `Навыки.zip`. Внутреннее содержимое и права/лицензии материалов отдельно не проверялись.

## Правила

- Не изменять архивные blobs; для анализа распаковывать в отдельную рабочую копию.
- До использования проверять дату, версию, авторство, лицензии, состав и применимость.
- Точные дубликаты можно сводить к одному каноническому пути только после проверки blob SHA; исходные имена фиксировать здесь.
- Не помещать секреты, реальные персональные данные и production-дампы.

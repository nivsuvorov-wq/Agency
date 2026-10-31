# Архив исходных пакетов KEY OS

Архивные пакеты сохраняются как неизменяемые источники. Их содержимое не считается проверенным только по названию файла.

## Пакеты аудитов и тестовой инфраструктуры

| Исходное имя | Размер | Git blob SHA | Статус |
|---|---:|---|---|
| `KEY_OS_TRANSACTIONAL_AUDIT_2026-10-22.zip` | 1 030 052 B | `8c055267c90274f89456fef7f7481c3bf2c259db` | Сохранён, бинарное содержимое ещё не распаковано |
| `KEY_OS_POSTGRES_ACCEPTANCE_HARNESS_CHECKPOINT_2026-10-23.zip` | 122 416 B | `bb222ec80efd0dd5adc1c04d1b12960680e03d9e` | Сохранён, бинарное содержимое ещё не распаковано |

## Исходный пакет PostgreSQL candidate

| Исходное имя | Размер | Git blob SHA | Статус |
|---|---:|---|---|
| `KEY_OS_POSTGRES16_VERTICAL_SLICE_PREP_2026-10-26 (1).zip` | 1 285 173 B | `c24b953bbc8c392d728ba245eef530bf668fdab4` | Оригинальный source package, сохранён без изменения в `archive/audit-packages/`; normalized source tree и ZIP проверяются отдельно |

## Историческая CI bootstrap инфраструктура

Сохранены в `archive/ci-bootstrap/` как provenance предыдущего archive-overlay workflow:
- workflows `key-os-candidate-ci.yml`, `materialize-key-os-candidate.yml`, `refresh-key-os-normalized-candidate.yml` и `refresh-voice-proxy-candidate.yml` (последний — одноразовый branch-scoped refresh);
- acceptance patch, dependency bootstrap script и временные lockfiles.

Они не являются активными workflows и не должны запускаться вручную как текущий CI. Каноническая проверка выполняется только через `.github/workflows/key-os-source-tree-ci.yml`.

## Справочные и методические материалы

| Исходное имя | Размер | Git blob SHA | Статус |
|---|---:|---|---|
| `Диагностика багов.zip` | 361 277 B | `b6bd5cf51b380029144f033d9b6a176dc1a43acb` | Сохранён |
| `Скил улучшение операционной.zip` | 361 277 B | `b6bd5cf51b380029144f033d9b6a176dc1a43acb` | Точный blob-дубликат предыдущего файла |
| `Разработка моб приложений.zip` | 267 093 B | `a0f00afe8f770f0c37eca136bb8b6e6d1deac0cd` | Сохранён |

## Правила

- Не перезаписывать архивы и не менять их внутренние файлы без отдельной рабочей копии.
- Не удалять дубликаты до проверки, что совпадение SHA действительно означает одинаковый пакет и что обе исходные ссылки не нужны для истории.
- После распаковки фиксировать список файлов, исходные SHA256, дату, версию и соответствие отчётам.
- Не помещать реальные персональные данные, секреты, ключи или дампы production-БД в репозиторий.

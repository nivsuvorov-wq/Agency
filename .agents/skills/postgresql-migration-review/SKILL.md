---
name: key-os-postgresql-migration-review
description: Use for PostgreSQL schema, migration, index, function, grant, data-retention, upgrade, rollback, or persistence changes.
---

# KEY OS PostgreSQL migration review

## Procedure
1. Identify the current migration manifest, migration runner semantics, supported PostgreSQL version and exact pre-migration schema.
2. Distinguish fresh-install and upgrade paths. Never invent a baseline schema; recover it from pinned migration history or mark the path blocked.
3. Classify DDL transaction behavior, lock duration, table rewrite risk, index build strategy, constraint validation and compatibility with currently deployed code.
4. Apply expand/contract where old and new application versions may overlap. Preserve backward compatibility until cutover is proven.
5. Review constraints, FK indexes, uniqueness, nullability, defaults, triggers, SECURITY DEFINER functions, fixed search_path and grants.
6. Preserve least privilege: runtime roles receive only required operations; no broad table grants as a shortcut.
7. Define rollback/forward-repair strategy and data-preservation invariants. A down migration is not assumed safe for lossy transformations.
8. Add tests for fresh install, upgrade from a pinned prior schema, preservation of synthetic rows/timestamps, constraints, role privileges and failure rollback.
9. Run disposable PostgreSQL acceptance only. Never use shared/live databases unless separately authorized.
10. Inspect exact migration SQL and manifest diff; verify exact-head checks before completion.

## Required output
Migration source and ordering; baseline provenance; lock/compatibility assessment; grants/security review; data-preservation oracle; rollback/repair; exact PostgreSQL version and test evidence.

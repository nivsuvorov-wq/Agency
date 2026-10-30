# KEY / Agency

Private working repository for KEY, KEY OS and related internal systems.

> **Release status: INTERNAL_ONLY.** No component is approved for production without an explicit release decision and evidence that all applicable gates have passed.

## Principles
- Client trust and accuracy before short-term conversion.
- Define processes and acceptance criteria before automating.
- Preserve source snapshots and provenance; never silently overwrite baselines.
- Separate verified facts, hypotheses, proposals and owner-approved decisions.
- Use synthetic fixtures; keep credentials and personal data out of Git.

## Repository map
- `apps/key-os/` — KEY OS source snapshots and application work.
- `apps/academy/`, `training/` — Academy and agent learning materials.
- `docs/` — architecture, decisions, audits, security and design references.
- `financial-models/` — restricted financial source models and reconciliations.
- `data/` — schemas and synthetic/reference data only.
- `packages/`, `scripts/`, `tests/` — shared components and engineering support.

## KEY OS safety boundary
KEY OS remains **INTERNAL_ONLY**. Browser/localStorage prototypes are not suitable for real client personal data. Passing local tests does not establish production readiness. Authentication, authorization, organization scoping, PostgreSQL acceptance, privacy, backup/restore, monitoring, operations and end-to-end QA require evidence before release.

V46.8 and the PostgreSQL vertical-slice package are separate candidate snapshots. Keep them separate until a documented integration decision is approved.

## Working rules
1. Read `docs/architecture/REPOSITORY_STATUS.md` and the source-package manifest first.
2. Use branches and pull requests; do not push experiments directly to `main`.
3. Preserve source archives and hashes. Mark proposals as proposals until explicitly approved.
4. Never commit secrets, production exports, database dumps, real client PII or local state.
5. Do not change release status or merge candidates without owner approval.

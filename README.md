# KEY / Agency

Private working repository for KEY, KEY OS and related internal systems.

> **Release status: INTERNAL_ONLY.** KEY OS is an internal candidate source snapshot. No component is approved for production.

## Principles
- Client trust and accuracy before short-term conversion.
- Define processes and acceptance criteria before automating.
- Preserve source snapshots and provenance; never silently overwrite baselines.
- Separate verified facts, hypotheses, proposals and owner-approved decisions.
- Use synthetic fixtures; keep credentials and personal data out of Git.
- A green CI run proves only the checks explicitly executed against that commit and environment.

## Start here
- [Repository map and reading order](docs/INDEX.md)
- [Working agreement](docs/WORKING_AGREEMENT.md)
- [Project diagnostic register](docs/strategy/AGENCY_PROJECT_DIAGNOSTIC_REGISTER_2026-10-31.md)
- [Agent compensation rules — owner-approved working model](docs/finance/AGENT_COMPENSATION_POLICY.md)
- [Repository status and technical inventory](docs/architecture/REPOSITORY_STATUS.md)
- [Architecture decision register](docs/decisions/KEY_OS_ARCHITECTURE_DECISION_REGISTER_2026-10-31.md)
- [Archive index](archive/README.md)

## Repository map
- `docs/strategy/` — strategy, project diagnostics and market evidence.
- `docs/business-plan/` — business-plan versions and source presentations.
- `docs/finance/` — financial model, cash flow, expenses and compensation rules.
- `docs/operations/` — buyer journey, operating process and CRM implementation requirements.
- `docs/agent-profession/` and `docs/academy/` — role, competencies, training and conduct standards.
- `docs/design-references/` — design and UX source references.
- `docs/architecture/`, `docs/decisions/`, `docs/audits/` — KEY OS technical documents.
- `candidate/` — preserved internal candidate source tree.
- `releases/internal/` — internal candidate archives and checksums.
- `archive/` — historical audit packages, legacy business materials and source archives.

## KEY OS safety boundary
KEY OS remains **INTERNAL_ONLY**. The normalized candidate is a source snapshot, not a production release or an approved unified runtime. CI acceptance does not prove production authentication, object-level authorization, migration safety, privacy, backup/restore, monitoring, operational readiness or end-to-end client workflows.

No real client personal data or production database was used. Do not use the candidate with real client data or deploy it.

## Working rules
1. Read [docs/INDEX.md](docs/INDEX.md), the working agreement, repository status and architecture decision register before material changes.
2. Use branches and pull requests; do not push experiments directly to `main`.
3. Preserve source archives and hashes. Mark proposals as proposals until explicitly approved.
4. Never commit secrets, production exports, database dumps, real client PII or local state.
5. Passing CI permits internal source maintenance only; it does not change `INTERNAL_ONLY` or authorize production migrations/deployment.

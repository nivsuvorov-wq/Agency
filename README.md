# KEY / Agency

Private working repository for KEY, KEY OS and related internal systems.

> **Release status: INTERNAL_ONLY.** The repository contains an internal candidate source snapshot and CI acceptance evidence. No component is approved for production.

## Principles
- Client trust and accuracy before short-term conversion.
- Define processes and acceptance criteria before automating.
- Preserve source snapshots and provenance; never silently overwrite baselines.
- Separate verified facts, hypotheses, proposals and owner-approved decisions.
- Use synthetic fixtures; keep credentials and personal data out of Git.
- A green CI run proves only the checks explicitly executed against that commit and environment.

## Repository map
- `docs/architecture/` — architecture, repository status, canonical data-model drafts and integration decisions.
- `docs/audits/` — readable technical audit reports and runtime-boundary review.
- [MVP readiness and code health audit (2026-11-01)](docs/audits/KEY_OS_MVP_READINESS_AND_CODE_HEALTH_AUDIT_2026-11-01.md) — delivery status, remaining gates, code-health findings and planning estimate.
- `docs/agent-profession/` — agent profession passport and competency matrix.
- `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/` — preserved internal candidate source tree; Event Core and Local Admin remain separate applications and are not yet one production runtime.
- `releases/internal/` — normalized internal candidate ZIP and SHA-256 manifests.
- `.github/workflows/key-os-source-tree-ci.yml` — единственный активный CI: source integrity, byte-reproducible ZIP, unit/build и disposable PostgreSQL 16 acceptance.
- `archive/ci-bootstrap/` — исторические workflow/patch/lockfile assets, не активная automation.
- `docs/decisions/` — архитектурный реестр открытых решений.
- [Single-agency / single-legal-entity owner decision](docs/architecture/KEY_OS_SINGLE_AGENCY_SINGLE_LEGAL_ENTITY_DECISION_2026-10-31.md) — no multi-tenant scope.
- `archive/` — original audit packages, reference materials and skills, preserved with provenance.
- `ci/` — CI support scripts and exact dependency lockfiles used to reproduce candidate checks.

See [repository status and technical inventory](docs/architecture/REPOSITORY_STATUS.md) and [archive index](archive/README.md).

## KEY OS safety boundary
KEY OS remains **INTERNAL_ONLY**. The normalized candidate is a source snapshot, not a production release or an approved unified runtime. The CI pipeline has passed static/unit/build checks and isolated PostgreSQL 16 acceptance for the committed candidate tree. These results do not prove production authentication, agent/manager resource authorization, migration safety, privacy, backup/restore, monitoring, operational readiness or end-to-end client workflows.

**D-01 owner decision (2026-10-31):** Event Core is the sole canonical CRM backend/API/persistence owner; Local Admin is client/interface only and must not write CRM data independently. They remain separate candidate applications, not one production runtime. Event Core CRM HTTP routes are not wired into the server runtime; trusted session ownership, D-05 action policy and approved object-level authorization remain integration gates. Local Admin PostgreSQL organization/auth migrations remain design drafts and are intentionally excluded from acceptance migration execution. See the architecture decision register for unresolved decisions.

No real client personal data or production database was used. Do not use the candidate with real client data or deploy it.

## Working rules
1. Read the repository status, architecture decision register and archive index before technical work.
2. Use branches and pull requests; do not push experiments directly to `main`.
3. Preserve source archives and hashes. Mark proposals as proposals until explicitly approved.
4. Never commit secrets, production exports, database dumps, real client PII or local state.
5. Passing CI permits internal source maintenance only; it does not change `INTERNAL_ONLY` or authorize production migrations/deployment.

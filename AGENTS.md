# Repository working instructions

Before material work, read:
1. `README.md`
2. `docs/INDEX.md`
3. `docs/WORKING_AGREEMENT.md`
4. `docs/PROJECT_CONTEXT_PASSPORT.md`
5. For KEY OS technical work: first read `docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md` and `docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json`; then `docs/architecture/REPOSITORY_STATUS.md`, the current architecture decision register and relevant specialist audit.
6. For product decisions: `Манифест.md` and `docs/product/KEY_OS_PRODUCT_GUARDRAILS.md`.

## Non-negotiable rules

- Work from the current `main`, inspect open PRs and relevant CI before changing shared behavior. Use a dedicated branch and PR; do not experiment directly on `main`.
- Preserve the distinction between confirmed facts, owner-approved decisions, proposals, hypotheses and unknowns. A file in Git is not automatically approved.
- Technical autonomy covers reversible implementation choices within agreed goals. It does not authorize inventing business rules, customer promises, compensation, legal/financial policy, access policy, real-data processing or production release.
- Business-first, evidence-first and simplicity-first. Do not build speculative platform layers, AI agents, deep BI or integrations without a concrete user problem, evidence, acceptance criteria and owner.
- Prefer existing contracts and sources of truth. Do not create duplicate models or parallel write paths.
- Protect secrets, credentials, real client personal data, production exports and database dumps. Use synthetic fixtures.
- For data, finance, authorization and security changes, include negative-path and integrity tests proportionate to the risk. Fail closed where access or integrity is uncertain.
- Never claim a feature is live because code exists: verify runtime wiring, configuration, permissions and tests.
- A CI result is valid only for the exact commit and jobs that actually ran. Missing logs or skipped jobs are not a pass.
- Keep KEY OS `INTERNAL_ONLY` unless a separate, explicit release decision changes that status. Do not deploy or process real client data by inference.
- Do not weaken existing safety gates to make a build green. Explain and resolve the underlying failure.

## Before a PR

Use `.github/pull_request_template.md`. Apply PASS / WARN / BLOCK from `docs/product/KEY_OS_PRODUCT_GUARDRAILS.md`. BLOCK means stop until the critical risk is resolved; WARN requires a documented, bounded assumption and follow-up. Keep documentation proportional to the change.


## Delivery discipline (mandatory)

- Keep exactly one active implementation task or one explicitly approved tightly coupled change set. Record its outcome, scope, acceptance criteria, and exclusions before editing.
- Do not expand scope, start adjacent refactors, cleanups, architecture rewrites, or new documentation initiatives without an explicit reason and owner approval when scope/priority changes.
- Research proportionally: inspect the canonical implementation catalog/manifest and only the relevant source, callers, tests, and overlapping PRs. Do not repeat repository-wide audits by default.
- Run a broad audit only when a concrete trigger exists (baseline/architecture change, unresolved cross-layer contradiction, unlocalizable defect, broad-impact migration/deletion/security/data change, or a specific readiness gate). Otherwise perform a focused check.
- Prefer reuse and the smallest sufficient diff. Log non-blocking findings in the existing backlog; do not abandon the current task for them.
- Do not create parallel plans, duplicate modules, competing branches/PRs, or a new “source of truth”. Continue an existing branch/PR when it already contains the relevant work.
- A task is done only against explicit acceptance criteria and evidence tied to the exact commit SHA. State unrun tests and unverified runtime/database/browser/production layers plainly.
- Every task report must contain: task; changed files/behavior; checks and results plus SHA; unverified items; blockers/risks; one next task.
- If implementation must leave the agreed scope, stop before making those changes, explain the concrete blocker, and propose the smallest safe adjustment.
- Treat architecture as stable by default. Prioritize a complete end-to-end working slice over parallel completion of every subsystem.

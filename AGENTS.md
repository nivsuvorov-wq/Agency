# Repository working instructions

## Mandatory starting point

Before any work, read in this order:

1. `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` — the sole active work order, current state, backlog and exit criteria.
2. `README.md` and `docs/INDEX.md` — repository boundaries and navigation.
3. `docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md` and `docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json` — current source map and inventory.
4. `docs/PROJECT_CONTEXT_PASSPORT.md`, `docs/product/KEY_OS_PRODUCT_GUARDRAILS.md`, `Манифест.md` and the current architecture decision register — approved context and constraints.
5. Only then, the specialist evidence directly relevant to the active Release Control item.

No other document, issue, PR description, branch name or chat message may establish a competing task order. Historical plans and audit snapshots are references only.

## Non-negotiable rules

- Work only on the exact active item named in Release Control. One bounded task/change set at a time.
- Before changing anything, inspect current `main`, the canonical source, relevant tests and all overlapping open PRs. Reuse existing work; do not repeat completed audits.
- **Branch discipline:** only `main` and branches explicitly listed as heads/bases of currently open PRs in Release Control are active development refs. Every other branch is read-only provenance, not a starting point for new work. Before creating a branch or PR, search the live branch inventory and all open/closed PR dispositions for the same scope; recover existing unique commits into the canonical candidate instead of recreating their work.
- No new feature development before the current Release Control gate authorizes it.
- Do not create parallel plans, master plans, readiness trackers, duplicate modules, competing source-of-truth documents or speculative PRs.
- Do not merge, close, delete branches, activate migrations or deploy unless the Release Control/user authorization and evidence support that exact action. Superseded PRs may be closed only after their unique changes are preserved and the disposition is recorded.
- Keep confirmed facts, owner-approved decisions, proposals, hypotheses and unknowns distinct. A file in Git is not automatically approved.
- Technical autonomy covers reversible implementation choices inside the agreed task. It does not authorize inventing business rules, customer promises, compensation, legal/financial policy, access policy, real-data processing or production release.
- Protect secrets, credentials, real client personal data, production exports and database dumps. Use synthetic fixtures only.
- For data, finance, authorization and security changes, include negative-path and integrity tests proportionate to risk. Fail closed when access or integrity is uncertain.
- Never claim a feature is live because code exists. Verify runtime wiring, configuration, permissions and required acceptance layers.
- A test is `AUTHORED_NOT_RUN` until it has actually executed. CI results are valid only for the exact commit and jobs that ran; missing logs, skipped jobs or runner failures are not passes.
- Do not manually dispatch GitHub Actions or create commits only to trigger CI. A substantive approved push may trigger workflows automatically; report only observed results.
- Repository visibility is `PUBLIC`; product lifecycle is `INTERNAL_PRODUCT / NOT_PRODUCTION_READY`. Public source visibility does not authorize production use.
- No production/shared DB, migration, deployment or real client data by inference. Real client data, production migrations and deployment remain prohibited without separate explicit owner approval.

## Before a PR or repository cleanup

- Check whether the work already exists in `main` or an open PR.
- Identify exact overlapping files and dependency/base branches.
- Preserve unique work before closing a superseded PR or removing a duplicate file.
- Keep diffs minimal and explain each deletion with evidence (identical blob, no references, or explicit supersession).
- Keep archives, spikes, tests, workflows and canonical `candidate/` source unless a separate evidence-backed disposition exists.
- Use `.github/pull_request_template.md` and product guardrails for acceptance boundaries.

## Completion protocol

A task is done only against explicit acceptance criteria and evidence tied to exact SHAs. Every report/update must state:
- active Release Control item;
- what changed and exact paths/commit SHAs;
- checks actually executed and results;
- what remains unverified (`NOT_RUN` / `AUTHORED_NOT_RUN`);
- blockers and risks;
- exactly one next action.

After each bounded work session, update the same Release Control. Do not append another dated essay or create another control document.

## Engineering delivery policy

Follow the canonical Developer Feedback Loop at docs/development/KEY_OS_DEVELOPER_FEEDBACK_LOOP.md for L0–L3 test tiers, Test Impact Analysis, safe parallel execution, CI queue discipline, failure classification, diagnostic iteration limits, metrics and evidence capture. Reuse existing scripts/workflows before adding tools. Never trade away tests or release gates for speed. Parallelize only isolated lanes; unknown impact fails safe. Keep main unchanged and PRs unmerged without explicit authorization. Record exact-SHA evidence and the next action in the existing Release Control; do not create a competing process tracker.

## Donor research and recursive engineering strategy

Use the following engineering standards when the active Release Control item or its authorized research scope calls for them:
- `docs/development/KEY_OS_ENGINEERING_TRANSFORMATION_PLAN.md` — strategy, workstreams, donor adoption gates and measurable outcomes.
- `docs/development/KEY_OS_DONOR_EVALUATION_REGISTER.md` — evidence register for external components; research only, not a backlog.
- `docs/development/KEY_OS_SKILLS_GOVERNANCE.md` — provenance, security review, sandbox validation and lifecycle for external skills.
- `docs/development/KEY_OS_RECURSIVE_ENGINEERING_PLAYBOOK.md` — bounded experiments for improving the engineering system.

These documents do not create a second task queue. Release Control remains the sole active work order. Donor/skill discovery does not authorize runtime integration, permission expansion, production use or changes to release gates. Preserve current working implementations unless an evidence-backed, reversible migration is explicitly authorized.


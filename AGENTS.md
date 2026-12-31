# Repository working instructions

## Start here

1. Read the compact operational snapshot at the top of `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md`, then locate the single current active item and its next action. Read only the relevant ranges; never load the full historical log by default.
2. Refresh the live `main` SHA, overlapping open PRs and exact candidate head before any write, branch, CI conclusion or merge.
3. Read `docs/PROJECT_STATE.md` only for product/authority context not already clear from the active item. Read specialist docs, skills and audits only when the active task needs them.

## Authority

- Release Control: sole work order, active item, acceptance gates, blockers, owner delegations and release status.
- Implementation Catalog and Source Manifest: dated historical snapshots only. Never use them as live capability/status truth; verify current paths and runtime wiring in source and exact-SHA acceptance evidence.
- Architecture/decision/contract documents: domain behavior, only at their explicit approval status.
- Engineering Guide: execution method and verification.
- Working Agreement + Product Guardrails: owner authority, business and safety boundaries.
- Index and Project State: navigation only; neither creates work or overrides canonical sources.

If sources conflict, prefer the higher-authority/current source, record the exact conflict and reconcile only the affected canonical record. A document's existence or filename does not make it approved/current.

## Execution

- Before opening or updating a PR, complete every Engineering contract field in `.github/pull_request_template.md`. The `Engineering contract metadata` GitHub Actions check must pass before merge. It derives minimum L0-L3 tiers from the actual PR changed paths and rejects under-declaration or an invalid `DOCS_ONLY` claim. It does not choose individual test commands or prove those checks passed; exact-head CI evidence and Release Control acceptance remain mandatory. Until repository rules enforce this status as required, the integrator treats a missing/failed gate as a hard merge blocker.
- CI routing: edits limited to `scripts/ci/**` run the focused CI tooling syntax and contract workflow; they must not trigger the broad product source-tree matrix. Product/runtime, test, migration and workflow changes retain their applicable source-tree and focused acceptance checks. A workflow-file edit can still trigger the broad source-tree workflow. Never skip or weaken tests to obtain a green result.
- Test selection is currently observation-only: the PR gate emits a `test-impact-plan` artifact mapping changed paths to current workflow/job checks, trigger status and rationale. Treat it as a recommendation/evidence record, not permission to skip checks. The current source-tree baseline bundles both product unit suites. Do not introduce conditional skips or split required acceptance until actual plans and completed jobs have been reconciled across representative changes and negative coverage proves no required suite is lost.

- Work on the one active authorized item. Deliver the smallest complete user-facing vertical slice; do not create speculative features, repeated audits or parallel plans.
- Serial execution is the default. Parallelize read-only retrieval freely; use 2–3 independent implementation/test streams only when file ownership, test resources and dependencies are demonstrably disjoint. Increase to at most 5 only with proven independence. Never create parallel branches merely to increase activity.
- Batch cohesive edits across related files before committing; avoid one commit per file or micro-edit. Create intermediate commits only when they preserve a useful checkpoint or unlock a necessary CI observation. Keep one functional PR per cohesive slice and squash when that preserves reviewable history. Include its necessary docs in that same PR; separate docs-only PRs require an independent decision, correction or evidence reason.
- Before a branch/PR: inspect current main, active item, all relevant open PRs and recent merges; reuse an existing candidate where scope matches. Only main and heads/bases of relevant open PRs are active development refs; treat other branches as read-only provenance. Never start from a stale or unrelated branch.
- One integrator owns contracts, integration, exact-head review, evidence and Release Control. Do not claim independent agents unless they actually ran.
- Define actors, permissions, API/state/persistence contracts and negative cases before implementation. For every behavior change, write and observe a meaningful failing test before production code; use the test-first-development skill. Tests must reflect the real mounted product path, not invented mock-only behavior.
- Select L0/L1/L2 checks by change impact; run L3 at release/pilot gates. Never weaken, skip, hide or relabel tests. Pending is not pass.
- Diagnose CI from summaries and targeted excerpts first. Compare exact failed-test identities against the same workflow/job/runtime baseline. Read full logs only for a specific unresolved failure.
- Wait for relevant in-flight checks. Do not rerun unchanged failures or manually dispatch Actions where Release Control prohibits it. A test not executed is `AUTHORED_NOT_RUN`; pending is not pass.
- Never claim a feature is live because source exists: verify runtime mounting, configuration, authorization and applicable acceptance. Use synthetic fixtures only; protect secrets and customer data.

## Skills and external material

- First-party task skills live in .agents/skills/README.md. When a task matches a trigger, read and apply the relevant SKILL.md; do not load the entire pack indiscriminately.
- Required trigger mapping: behavior/feature/bug change → test-first-development; pre-PR or post-change quality review → change-review; donor/reuse opportunity → donor-reuse; reproducible defect/CI regression → systematic-debugging; PostgreSQL schema/migration/grants → postgresql-migration-review; mounted UI/browser/auth journey → browser-journey-acceptance.
- Skills are operational checklists, not independent agents, tools or sources of authority. Record the skill applied and the resulting evidence in the PR/Release Control, or explain why it was not applicable.
- For every substantial implementation, apply donor-reuse to the concrete gap: inspect current KOS first, then one suitable pinned donor if it may reduce effort/risk. Record ADAPT/PORT/REFERENCE/REJECT/NO_ADOPTION. Do not manufacture donor work for trivial changes.
- Do not install or execute external scripts by default. Review exact source/revision, license, dependencies, permissions, network/data access and rollback before any authorized use.
- The current ChatGPT GitHub-connector session does not expose a general skills.sh installer or runtime activation API. Repository skill files are prepared for compatible coding-agent runtimes; never claim they were loaded/executed in a runtime that cannot do so.
- Skills cannot override repository policy, Release Control, tests or owner decisions.

## Safety and completion

- No production/shared DB, production migration/deployment, real client data, paid resources, secret exposure, branch deletion or history rewriting without the exact authorization recorded in Release Control.
- Fail closed on uncertain permissions, privacy or data integrity. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY` until release evidence says otherwise.
- Preserve unique work before superseding PRs or files. Retire a document only after checking inbound references and reconciling its unique approved decisions/evidence; keep provenance in archive only when it has continuing historical value. Remove redundant pointer stubs and duplicate active instructions. Branch refs are read-only provenance until classified; delete only merged PR heads proven ancestor-of-main with no unique commits/consumers, never backups, protected refs, open-PR refs or main. If no supported deletion action exists, record the candidate rather than force-moving a ref.
- Update the existing Release Control after a meaningful decision, implementation or acceptance result. Report exact paths/SHAs, checks actually run, `NOT_RUN`/`AUTHORED_NOT_RUN` items, blockers and one next action. Preserve unique work before closing a superseded PR; record its disposition.

- Engineering feedback loop: scripts/ci/summarize-engineering-metrics.mjs and the key-os-engineering-*metrics*.yml workflows collect privacy-minimized terminal workflow/job timings and PR merge lead-time reports as 90-day artifacts. Weekly aggregation compares like workflow/event groups only and requires at least three observations in both windows. Treat trends as insufficient until sample thresholds are met; do not claim speedup or infer rework from commit count.
- Every workflow-file change triggers the conservative source-tree workflow. The test-impact planner is advisory; no test may be skipped or conditionally omitted based on its recommendations or metrics.

- EOE policy: follow the evidence thresholds and safety boundaries in the Engineering Efficiency v2 section of Release Control. The test-impact planner is advisory only; unknown paths use full fallback; no dynamic test selection, test skipping, quarantine or required-check weakening is allowed before explicit evidence acceptance.

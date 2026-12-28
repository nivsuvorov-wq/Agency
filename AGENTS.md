# Repository working instructions

## Start here

1. Read the compact operational snapshot at the top of `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md`, then locate the single current active item and its next action. Read only the relevant ranges; never load the full historical log by default.
2. Refresh the live `main` SHA, overlapping open PRs and exact candidate head before any write, branch, CI conclusion or merge.
3. Read `docs/PROJECT_STATE.md` only for product/authority context not already clear from the active item. Read specialist docs, skills and audits only when the active task needs them.

## Authority

- Release Control: sole work order, active item, acceptance gates, blockers, owner delegations and release status.
- Implementation Catalog + current source: implementation paths and runtime wiring.
- Architecture/decision/contract documents: domain behavior, only at their explicit approval status.
- Engineering Guide: execution method and verification.
- Working Agreement + Product Guardrails: owner authority, business and safety boundaries.
- Index and Project State: navigation only; neither creates work or overrides canonical sources.

If sources conflict, prefer the higher-authority/current source, record the exact conflict and reconcile only the affected canonical record. A document's existence or filename does not make it approved/current.

## Execution

- Work on the one active authorized item. Deliver the smallest complete user-facing vertical slice; do not create speculative features, repeated audits or parallel plans.
- Prefer 2–3 genuinely independent workstreams when the task naturally decomposes; otherwise work serially. Use at most 5 only with proven independence. Parallelize implementation/tests only with real independent capacity, disjoint file ownership and isolated resources.
- Before a branch/PR: inspect current main, active item, all relevant open PRs and recent merges; reuse an existing candidate where scope matches. Never start from a stale or unrelated branch.
- Only `main` and branch refs explicitly serving as heads/bases of currently open PRs are active development refs. Treat all other branches as read-only provenance; recover unique work into a current candidate instead of branching from stale history.
- One integrator owns contracts, integration, exact-head review, evidence and Release Control. Do not claim independent agents unless they actually ran.
- Define actors, permissions, API/state/persistence contracts and negative cases before implementation. Tests must reflect the real mounted product path, not invented mock-only behavior.
- Select L0/L1/L2 checks by change impact; run L3 at release/pilot gates. Never weaken, skip, hide or relabel tests. Pending is not pass.
- Diagnose CI from summaries and targeted excerpts first. Compare exact failed-test identities against the same workflow/job/runtime baseline. Read full logs only for a specific unresolved failure.
- Wait for relevant in-flight checks. Do not rerun unchanged failures or manually dispatch Actions where Release Control prohibits it.

## Skills and external material

Skills are optional methods, not required ceremony. Use one only when it is available in the actual runtime and materially reduces work or risk for the active task. Do not install, execute or trust external scripts by default. Never spend a task researching skills/donors without an evidenced gap or explicit owner request. Skills cannot override repository policy, Release Control, tests or owner decisions.

## Safety and completion

- No production/shared DB, production migration/deployment, real client data, paid resources, secret exposure, branch deletion or history rewriting without the exact authorization recorded in Release Control.
- Fail closed on uncertain permissions, privacy or data integrity. Product remains `INTERNAL_PRODUCT / NOT_PRODUCTION_READY` until release evidence says otherwise.
- Preserve unique work before superseding PRs or files. Delete only with evidence of duplication, no references or explicit supersession.
- Update the existing Release Control after a meaningful decision, implementation or acceptance result. Report exact paths/SHAs, checks actually run, unverified items, blocker and one next action.

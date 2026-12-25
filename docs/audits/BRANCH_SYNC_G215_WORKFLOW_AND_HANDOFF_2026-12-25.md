# BRANCH-SYNC G215 — workflow execution and developer handoff donors

Date: 2026-12-25  
Repository: `nivsuvorov-wq/Agency`  
Compared against live `main`: `5ae78c2abe8c5a210e4b4bf102828a664e8234de`.

## Scope and evidence

This pass continues after G214. It statically compared the workflow execution/persistence and developer-handoff branch family against live `main`, then fetched the current-main and donor repository/test blobs. No source code, SQL, manifest, branch ref, or PR state was changed.

## Workflow execution family

| Branch | Ahead / behind main | Changed paths | Source blob | Disposition |
|---|---:|---:|---|---|
| `feature/key-os-workflow-execution-steps` | 16 / 6234 | 6 | `61411adbdb96a66b0dae665c6b869c10f36125de` | KEEP provenance; no wholesale transplant |
| `feature/key-os-workflow-execution-steps-v2` | 16 / 6234 | 6 | identical to above | KEEP provenance; duplicate source snapshot |
| `feature/key-os-workflow-execution-steps-v3` | 14 / 6234 | 6 | identical to above | KEEP provenance; test revision is older than main |
| `feature/key-os-workflow-step-persistence` | 21 / 6234 | 6 | `3e57ed592ae960d0742cbdf580f4ce7ac4cd101d` | KEEP provenance; older implementation variant |
| `feature/key-os-workflow-step-persistence-rebased` | 4 / 6234 | 4 | identical to persistence branch | KEEP provenance; same source snapshot |
| `feature/key-os-workflow-step-persistence-final` | 0 / 6223 | 0 | no tree delta | KEEP as ancestor/provenance |
| `feature/key-os-workflow-steps-integrated` | 0 / 5418 | 0 | no tree delta | KEEP as ancestor/provenance |

Current-main `crm-workflow-execution-repository.mjs` blob is `a01e1d59d99fee96cf0dcd6845468f8755aaea6e` (52,044 bytes), materially larger than the donor source snapshots (29,777 and 29,583 bytes). Static inspection confirms current main already persists and reads `key_crm_workflow_execution_steps`, applies step ordering/locking, updates step state, and checks unfinished steps before completion. The current-main PostgreSQL assertion file is 29,424 bytes; the donor variants are 15,967–17,874 bytes. The v3 test revision is not a newer replacement for the current-main test.

The older donor commits add SQL files `044_crm_workflow_execution_steps.sql` and `045_crm_workflow_execution_completion_guard.sql`. They are not imported or registered by this audit. Migration-number reuse, dependencies and the exact active manifest must be verified independently before considering any SQL from these branches. No SQL was executed.

## Developer handoff and workspace branches

| Branch | Ahead / behind main | Changed paths | Disposition |
|---|---:|---:|---|
| `feature/key-os-developer-handoff-v1-current` | 0 / 5419 | 0 | KEEP as ancestor/provenance |
| `feature/key-os-developer-handoff-v1` | 6 / 5450 | 6 | KEEP; review only if a concrete missing handoff delta is found |
| `feature/key-os-twenty-workspace-foundation` | 0 / 6123 | 0 | KEEP as ancestor/provenance |

The older developer-handoff branch adds deferred candidate migration 061, deal-lifecycle repository/test changes, schema test changes, a small Local Admin change, and a research document. This is a bounded donor, not a merge target. Do not register migration 061 or transplant the old source wholesale; first compare it against the current deal lifecycle contract and current schema/migration history.

## Decisions

- KEEP all reviewed branch refs; DELETE none.
- MERGE none; no branch ref update, rebase or force-push.
- Do not copy the older workflow source or test snapshots over current main.
- Do not activate workflow donor migrations 044/045 or developer-handoff migration 061.
- Retain the developer-handoff delta as a separate review candidate only if current implementation evidence shows a concrete gap.
- No tests, GitHub Actions, PostgreSQL, database, migrations, runtime, browser, provider or deployment acceptance were run.

## Current integration-candidate warning

Live comparison of `main` against PR #213 head `reconcile/ap01-stack-current-main-2026-12-25-g182` is diverged: 24 commits ahead / 65 behind / 60 changed paths. Main SHA is `5ae78c2abe8c5a210e4b4bf102828a664e8234de`; merge base remains `500890f642fe61dcf0f7a8f03a7862667e58911a`. PR #213 remains Draft and must not be merged until a real tree-level reconciliation and review gates are complete.

Next: continue the remaining feature/finance branch families, then reconcile their dispositions with the master branch inventory.
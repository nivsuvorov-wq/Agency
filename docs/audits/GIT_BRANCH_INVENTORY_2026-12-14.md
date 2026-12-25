# Git branch inventory — 2026-12-14

**Repository:** `nivsuvorov-wq/Agency`  
**Application-source baseline:** `f70a8094ca0e18c2755ce65b504c9c53c90cd872`  
**Latest live census snapshot main:** `8af826ec19c4a9f37d1bcd4bbdd111f8d104c9f9` (G253; final full census and PR comparison snapshot; later main commits are documentation-only)  
**Scope:** all Git branch refs and PR records returned by fully paginated GitHub REST API results.
> **Live comparison refresh (2026-12-14):** branch refs remain 233. Current main baseline for this comparison is `8676b02ae6925f8e8464b519fc1be147ab430b29`. The 13 open PRs were re-compared against their current declared base/head refs: #180 6/292; #181 25/0; #182 10/0; #183 7/0; #184 32/0; #186 5/0; #187 67/0; #192 5/292; #196 12/64; #201 4/0; #202 5/0; #204 63/0; #209 9/58 (ahead/behind). All remain Draft. Main-based candidates #180, #192 and #209 are diverged; stacked calendar/AP-01 PRs remain internally ahead-only. This branch-inventory commit itself is documentation-only; no branch ref other than main is changed.
> **Ref SHA and row-coverage revalidation (2026-12-15; immediately before this documentation update):** Re-fetched all 233 live branch refs across four API pages. The complete-reference table now has 233 unique rows, including PR #207 and #209. All 232 non-main branch SHAs match live refs; `main` is `b7d78df2212d1d89823ae5b67bae68825b7259fb` at this pre-update snapshot. Open-PR comparisons below were refreshed against live base/head branch SHAs at the same main snapshot. This documentation commit will itself advance `main`; re-fetch the ref before any subsequent comparison.

## Summary

- Branch refs: **243** (242 non-main; fully paginated across three API pages).
- PR records: **206** (**3 open**, 139 merged, 64 closed without merge).
- Branches used as open PR heads: **3**.
- Branches used as open PR bases: **1** (`main`).
- Branches used as merged PR heads: **132** (includes `main`, not a deletion candidate). Of these, **129** current branch SHAs exactly match a merged PR head SHA; **3** refs moved after their latest merged PR: `main`, `feature/key-os-twenty-workspace-foundation` (PR #145), and `security/voice-proxy-boundary-2026-10-31` (PR #10).
- Branches used as closed-unmerged PR heads: **64**.
- Backup refs: **22**.
- Branches with no current PR head/base association and not in backup namespace: **22**.

Counts overlap where a branch participates in more than one PR role. `main` is excluded from deletion candidates.

## Decision rules

1. **Keep** every open PR head and every branch used as a base by an open PR.
2. **Preserve** every closed-unmerged PR head until unique commits are reviewed; a closed PR is not proof its work is redundant.
3. **Merged PR head** is only a deletion candidate when the current branch SHA still matches the merged PR head SHA and no open PR uses it as a base/head. This inventory does not delete refs.
4. **Backup refs** are historical checkpoints. All 22 compare results showed `ahead_by=0` against main, meaning their tip commits are reachable from main. They may be removable after owner approval, but were not deleted.
5. For branches with no current PR association, compare results are recorded below. Any branch with `ahead_by>0` must be preserved pending content review.

## Open PR dependency chain

| PR | Head branch | Base branch | Status |
|---:|---|---|---|
| #213 | `reconcile/ap01-stack-current-main-2026-12-25-g182` | `main` | OPEN / DRAFT — consolidated AP-01 candidate |
| #215 | `feat/lead-interaction-history-main-first-v2-2026-12-25` | `main` | OPEN / DRAFT — agent-scoped interaction history |
| #216 | `fix/manager-lead-reassignment-ui-2026-12-25` | `main` | OPEN / DRAFT — manager reassignment UI |

The former #180–#204 AP-01 stack and the #192/#209 read-policy/Buyer Matching donor PRs are CLOSED / UNMERGED. Their branches remain preserved as provenance. #213 is the single consolidated AP-01 candidate; #215 and #216 are separate main-first CRM candidates. All three are diverged from current main and not mergeable at the G245 comparison snapshot. Do not merge intermediate donors or independently cherry-pick shared UI/BFF paths.

## Live delta after the 231-ref inventory capture

The complete live GitHub listing returned 233 unique refs. The only two branch names absent from the previous 231-ref table are:

| Branch | Current head SHA | PR | Current state | Comparison against live main | Disposition |
|---|---|---:|---|---|---|
| `fix/rc03-lead-read-action-enforcement-2026-12-14` | `9a62ad6f2f7e1b4287774ab88bfb586e9560d213` | #207 | CLOSED / UNMERGED | 24 ahead / 137 behind; diverged | 9 changed paths: two overlap #209 (`crm-http.mjs`, `crm-http.test.mjs`) and seven documentation paths absent from #209's changed-file set. Preserve pending semantic mapping; do not restart this branch. |
| `fix/rc03-lead-read-action-enforcement-v2-2026-12-14` | `39092d3fe46b01df102567e5f7e288f722eb6015` | #209 | OPEN / DRAFT | 9 ahead / 83 behind; diverged | Seven changed paths: five not changed by #207 and two shared code/test paths. Keep Draft; this is a candidate, not accepted runtime behavior. Tests NOT_RUN. |

PR #208 merged at `2026-12-14T16:14:49Z` and reused the existing `chore/post-stabilization-control-refresh-2026-12-14` branch, so it added no third ref.

### Live open-PR head/base comparison — 2026-12-15

The 13 currently open PRs were fetched individually and compared against the exact live base/head branch SHAs. Every PR remains Draft. Counts below are GitHub commit-ahead/behind values at the time of this check; `mergeable` is GitHub metadata, not acceptance evidence. This refresh used live `main` `b7d78df2212d1d89823ae5b67bae68825b7259fb`.

| PR | Head → base | Ahead | Behind | GitHub mergeable | Current disposition |
|---:|---|---:|---:|---|---|
| #209 | `fix/rc03-lead-read-action-enforcement-v2` → `main` | 9 | 83 | diverged | New v2 branch, distinct from closed #207 branch; named-action gates plus task, Buyer Matching and catalogue response minimization; Draft; tests NOT_RUN. |
| #204 | `fix/ap01-defer-calendar-chain` → `prep/ap01-attachment-migration-028` | 63 | 0 | yes | Final AP-01 deferral stack; keep parked and Draft. |
| #202 | `prep/ap01-attachment-migration-028` → `prep/ap01-calendar-migration-029` | 5 | 0 | yes | AP-01 stack dependency; keep parked and Draft. |
| #201 | `prep/ap01-calendar-migration-029` → `feat/showing-feedback-runtime-http-ui` | 4 | 0 | yes | AP-01 stack dependency; keep parked and Draft. |
| #187 | `feat/showing-feedback-runtime-http-ui` → `feat/shortlist-to-showing-handoff` | 67 | 0 | yes | Calendar/showing stack; keep parked and Draft. |
| #186 | `feat/shortlist-to-showing-handoff` → `feat/calendar-showing-local-admin-ui` | 5 | 0 | yes | Calendar/showing stack; keep parked and Draft. |
| #184 | `feat/calendar-showing-local-admin-ui` → `feat/calendar-showing-local-admin-bff` | 32 | 0 | yes | Calendar/showing stack; keep parked and Draft. |
| #183 | `feat/calendar-showing-local-admin-bff` → `feat/calendar-showing-runtime-http` | 7 | 0 | yes | Calendar/showing stack; keep parked and Draft. |
| #182 | `feat/calendar-showing-runtime-http` → `feat/calendar-showing-migrations-028-032` | 10 | 0 | yes | Calendar/showing stack; keep parked and Draft. |
| #181 | `feat/calendar-showing-migrations-028-032` → `fix/sparse-migration-version-ledger` | 25 | 0 | yes | Calendar/showing stack; keep parked and Draft. |
| #192 | `fix/buyer-matching-shortlist-inventory-eligibility` → `main` | 5 | 317 | diverged | Stale independent candidate; defer base refresh until Buyer Matching acceptance is active. |
| #180 | `fix/sparse-migration-version-ledger` → `main` | 6 | 317 | diverged | Stale migration-foundation candidate; defer until Gate 0 and migration inventory. |
| #196 | `integrate/showing-event-feedback-and-property-reactions` → `feat/showing-feedback-runtime-http-ui` | 12 | 64 | no | DIRTY and materially behind; preserve unique work, do not force-push or merge. |

**Interpretation:** #181–#187 and #201–#204 form a dependency stack, not 10 independent merge candidates. #180 is the base dependency for #181 and cannot be retired while that open chain exists. #192 is independent but stale against main. #196 is a separate, dirty branch with conflict risk. #209 alone is the active RC-0.3 code candidate.


Historical census at this point: 233 refs and 199 PR records (13 open, 139 merged, 47 closed-unmerged). Superseded by G245 below.

## Unassociated branch compare results against main

| Branch | Ahead | Behind | Result / action |
|---|---:|---:|---|
| `chore/repair-event-core-server-lockfile` | 1 | 3664 | diverged; unique lockfile commit; inspect before removal. |
| `docs/reconcile-key-os-policy-implementation-2026-10-31` | 0 | 6301 | behind; tip reachable from main. |
| `docs/reconcile-key-os-policy-implementation-v2-2026-10-31` | 4 | 6297 | diverged; preserve for semantic diff. |
| `docs/reconcile-key-os-policy-implementation-v3-2026-10-31` | 6 | 6294 | diverged; preserve for semantic diff. |
| `docs/record-http-acceptance-and-password-policy-review-2026-11-01` | 0 | 6228 | behind; tip reachable from main. |
| `feat/key-os-contact-identity-preflight-rebased-2026-11-01` | 5 | 6237 | diverged; preserve pending semantic review. |
| `feature/key-os-developer-handoff-v1` | 6 | 3673 | diverged; preserve pending semantic review. |
| `feature/key-os-phase2-won-milestone-ui` | 0 | 786 | behind; tip reachable from main. |
| `feature/key-os-workflow-step-persistence-rebased` | 4 | 4457 | diverged; preserve pending semantic review. |
| `finance/cfo-cockpit-ui-v5-2026-11-01` | 5 | 6223 | diverged; separate finance workstream; preserve. |
| `finance/cfo-movement-evidence-gate-2026-11-01` | 1 | 6214 | diverged; separate finance workstream; preserve. |
| `fix/contact-identity-warning-no-auto-merge-2026-10-31` | 8 | 6301 | diverged; preserve pending semantic review. |
| `fix/interaction-command-lead-owner-scope-2026-10-31` | 2 | 6293 | diverged; preserve pending semantic review. |
| `integration/pr145-phase-a-a1-catalogue-2026-12-13` | 3 | 6122 | diverged; preserve pending integration review. |
| `integration/pr145-phase-a-a1-catalogue-v2-2026-12-13` | 2 | 6111 | diverged; preserve pending integration review. |
| `integration/pr-1-151-preservation-2026-12-13` | 0 | 6024 | behind; tip reachable from main. |
| `ops/rebuild-normalized-archive-v1` | 31 | 6311 | diverged; 15 changed files; preserve. |
| `spike/opaque-session-proof-v3` | 10 | 6311 | diverged; 9 changed files; preserve security proof pending review. |
| `spike/postgres-trusted-session-resolver` | 9 | 6311 | diverged; 2 changed files; preserve security proof pending review. |

All 22 `backup/*` refs compare with `ahead_by=0`; their tips are already reachable from main. Their full list and SHA values appear in the table below.
| `feat/lead-interaction-history-main-first-2026-12-25` | 9 | 32 | diverged; superseded by v2 interaction-history branch; preserve provenance, no PR. |
| `reconcile/pr180-sparse-migration-ledger-2026-12-25` | 2 | 173 | diverged; alternate sparse-ledger variant; preserve; candidate #213 uses its runner source blob but a different test blob. |
| `reconcile/pr209-pr192-buyer-matching-2026-12-25` | 8 | 177 | diverged; combined Buyer Matching/read-projection donor reconstruction; preserve pending semantic review, no PR. |

## Complete branch reference list

| Branch | SHA at inventory capture (12 chars) | Classification | Related PR(s) |
|---|---|---|---|
| `architecture/align-single-agency-boundary-v1` | `0d90b037b39d` |MERGED PR HEAD — delete candidate; verify SHA |#27 merged |
| `architecture/canonical-data-model-and-ci-2026-10-31` | `1f230d6d820d` |CLOSED UNMERGED PR HEAD — preserve/review |#3 closed-unmerged |
| `architecture/canonical-data-model-drafts-2026-10-31` | `764a26af28c7` |MERGED PR HEAD — delete candidate; verify SHA |#6 merged |
| `architecture/canonical-source-mapping-2026-10-31` | `567051bec637` |CLOSED UNMERGED PR HEAD — preserve/review |#8 closed-unmerged |
| `architecture/canonical-source-mapping-main-2026-10-31` | `b572e1f41078` |CLOSED UNMERGED PR HEAD — preserve/review |#9 closed-unmerged |
| `architecture/repository-status-and-audit-refresh-2026-10-31` | `e9ce6a13bf71` |CLOSED UNMERGED PR HEAD — preserve/review |#11 closed-unmerged |
| `audit/event-core-relational-integrity-2026-10-31` | `2ff37d9ba3df` |CLOSED UNMERGED PR HEAD — preserve/review |#12 closed-unmerged |
| `audit/key-os-mvp-readiness-2026-11-01` | `412808a34396` |MERGED PR HEAD — delete candidate; verify SHA |#64 merged |
| `auth/argon2id-runtime-2026-11-01` | `d3f7cc349362` |MERGED PR HEAD — delete candidate; verify SHA |#131 merged |
| `auth/employee-login-service-2026-11-01` | `a1a14532ad62` |CLOSED UNMERGED PR HEAD — preserve/review |#130 closed-unmerged |
| `backup/final-integration-state-2026-12-13` | `c0aef5451220` |BACKUP — ancestor of main; owner decision |— |
| `backup/final-integration-state-2026-12-13-v2` | `a89fae5b5990` |BACKUP — ancestor of main; owner decision |— |
| `backup/post-auth-foundation-integration-2026-12-13` | `ee892fefa6dd` |BACKUP — ancestor of main; owner decision |— |
| `backup/post-ci-reconciliation-sync-2026-12-13` | `5083e01c28f5` |BACKUP — ancestor of main; owner decision |— |
| `backup/post-crm-api-bridge-integration-2026-12-13` | `cadd9524a5b4` |BACKUP — ancestor of main; owner decision |— |
| `backup/post-crm-mvp-vertical-slice-2026-12-13` | `5985d22c9572` |BACKUP — ancestor of main; owner decision |— |
| `backup/post-crm-runtime-integration-2026-12-13` | `32e5a4b263e4` |BACKUP — ancestor of main; owner decision |— |
| `backup/post-crm-workspace-integration-2026-12-13` | `ecace9b07039` |BACKUP — ancestor of main; owner decision |— |
| `backup/post-docs-mvp-reuse-map-2026-12-13` | `db848c9505bd` |BACKUP — ancestor of main; owner decision |— |
| `backup/post-lead-intake-integration-2026-12-13` | `60a00aff699f` |BACKUP — ancestor of main; owner decision |— |
| `backup/post-local-admin-auth-ui-integration-2026-12-13` | `092594ec9863` |BACKUP — ancestor of main; owner decision |— |
| `backup/post-mfa-challenge-integration-2026-12-13` | `a31de82a2850` |BACKUP — ancestor of main; owner decision |— |
| `backup/post-owner-bootstrap-integration-2026-12-13` | `71e9cb8d56ea` |BACKUP — ancestor of main; owner decision |— |
| `backup/post-phaseA-integration-ci-checkpoint-2026-12-13` | `bbfb8075a814` |BACKUP — ancestor of main; owner decision |— |
| `backup/pre-crm-runtime-integration-2026-12-13` | `ee892fefa6dd` |BACKUP — ancestor of main; owner decision |— |
| `backup/pre-integration-docs-branch-2026-12-13` | `7a1d21498d91` |BACKUP — ancestor of main; owner decision |— |
| `backup/pre-integration-main-2026-12-13` | `64b0bc7e0591` |BACKUP — ancestor of main; owner decision |— |
| `backup/pre-main-sync-integration-mvp-2026-12-13` | `897c22193676` |BACKUP — ancestor of main; owner decision |— |
| `backup/pre-mfa-bootstrap-integration-2026-12-13` | `b31841855de6` |BACKUP — ancestor of main; owner decision |— |
| `backup/pre-pr-preservation-register-sync-2026-12-13` | `790d01cc5ad3` |BACKUP — ancestor of main; owner decision |— |
| `backup/pre-runtime-config-reconciliation-sync-2026-12-13` | `f184eae029e8` |BACKUP — ancestor of main; owner decision |— |
| `backup/pre-technical-reconciliation-sync-2026-12-13` | `809adb2c7432` |BACKUP — ancestor of main; owner decision |— |
| `cfo-cockpit/demo-data-and-finance-labels-2026-11-01` | `87f16a8a46e5` |CLOSED UNMERGED PR HEAD — preserve/review |#98 closed-unmerged |
| `chore/ci-consolidation-2026-10-31` | `983ed3f5c4fb` |MERGED PR HEAD — delete candidate; verify SHA |#7 merged |
| `chore/key-os-repository-organization-2026-10-31` | `d00b04e84eff` |MERGED PR HEAD — delete candidate; verify SHA |#2 merged |
| `chore/node22-engine-support-2026-11-01` | `6616b6ba5137` |MERGED PR HEAD — delete candidate; verify SHA |#66 merged |
| `chore/post-stabilization-control-refresh-2026-12-14` | `e77746915712` |Current head matches merged PR #208; preserve, no deletion |#205 / #208 follow-up |
| `chore/repair-event-core-server-lockfile` | `ae297d9cff4d` |NO CURRENT PR — diverged, ahead 1; unique lockfile commit; inspect before removal. |— |
| `chore/repository-cleanup-governance-2026-12-14` | `82be8cb3da1f` |MERGED PR HEAD — retained as provenance; no deletion |#188 merged |
| `chore/repository-foundation-2026-10-31` | `b6617717f2a0` |MERGED PR HEAD — delete candidate; verify SHA |#1 merged |
| `ci/key-os-postgres16-acceptance-2026-10-31` | `919a037c424d` |MERGED PR HEAD — delete candidate; verify SHA |#4 merged |
| `ci/node-compatibility-matrix-2026-11-01` | `036b4d1085a5` |MERGED PR HEAD — delete candidate; verify SHA |#57 merged |
| `design/lead-assignment-command-contract-v0-1` | `4c038f4099f6` |MERGED PR HEAD — delete candidate; verify SHA |#28 merged |
| `docs-status-refresh-2026-11-01` | `b8c0296e0586` |MERGED PR HEAD — delete candidate; verify SHA |#65 merged |
| `docs/agency-operating-process-architecture-draft-2026-11-01` | `f3d436043625` |MERGED PR HEAD — delete candidate; verify SHA |#73 merged |
| `docs/align-single-agency-architecture-v1` | `6e1fdaeddcf6` |CLOSED UNMERGED PR HEAD — preserve/review |#31 closed-unmerged |
| `docs/ap01-migration-sequence-reconciliation-2026-12-14` | `2f4a33740c90` |CLOSED UNMERGED PR HEAD — superseded by #204; preserve provenance |#198 closed |
| `docs/approve-event-core-as-canonical-crm-backend` | `14763e0b8aa1` |CLOSED UNMERGED PR HEAD — preserve/review |#42 closed-unmerged |
| `docs/approved-d03-d04-d05-policy-2026-11-01` | `1ee40d88ab59` |MERGED PR HEAD — delete candidate; verify SHA |#89 merged |
| `docs/authorization-matrix-draft-v0-1` | `80c1381337ca` |MERGED PR HEAD — delete candidate; verify SHA |#23 merged |
| `docs/business-knowledge-base-2026-11-01` | `02b56e82658a` |CLOSED UNMERGED PR HEAD — preserve/review |#77 closed-unmerged |
| `docs/buyer-operations-process-v0-1` | `ea9e1965a59c` |MERGED PR HEAD — delete candidate; verify SHA |#17 merged |
| `docs/cfo-data-source-decision-draft-2026-11-01` | `6a5e6a59cefe` |MERGED PR HEAD — delete candidate; verify SHA |#115 merged |
| `docs/cfo-no-data-status-2026-11-01` | `4a7cfea202ad` |MERGED PR HEAD — delete candidate; verify SHA |#113 merged |
| `docs/cfo-register-integrity-status-2026-11-01` | `650d247ff80b` |MERGED PR HEAD — delete candidate; verify SHA |#109 merged |
| `docs/cfo-snapshot-v1-status-2026-11-01` | `65cfdbbb3b2a` |MERGED PR HEAD — delete candidate; verify SHA |#111 merged |
| `docs/clarify-manager-lead-scope-2026-11-01` | `b3689394a415` |MERGED PR HEAD — delete candidate; verify SHA |#67 merged |
| `docs/contact-identity-review-design` | `b24e65d59d32` |CLOSED UNMERGED PR HEAD — preserve/review |#44 closed-unmerged |
| `docs/d04-trusted-principal-contract-2026-11-01` | `8a07bd2865f6` |MERGED PR HEAD — delete candidate; verify SHA |#70 merged |
| `docs/decide-native-employee-auth-2026-10-31` | `7b48049419e4` |MERGED PR HEAD — delete candidate; verify SHA |#56 merged |
| `docs/engineering-session-context-and-pr-queue-2026-11-01` | `06497b5249df` |MERGED PR HEAD — delete candidate; verify SHA |#82 merged |
| `docs/engineering-session-context-and-pr-queue-v2-2026-11-01` | `045b9d4d32e3` |MERGED PR HEAD — delete candidate; verify SHA |#83 merged |
| `docs/finalize-policy-records-2026-10-31` | `3cf36642b86e` |CLOSED UNMERGED PR HEAD — preserve/review |#41 closed-unmerged |
| `docs/finance-model-evidence-alignment-2026-11-01` | `fa04f85e5f1a` |MERGED PR HEAD — delete candidate; verify SHA |#134 merged |
| `docs/finance-model-roadmap-correction-2026-11-01` | `dd13f6a1c2ff` |MERGED PR HEAD — delete candidate; verify SHA |#133 merged |
| `docs/high-performance-agency-operating-model-v1` | `ffc450469e52` |MERGED PR HEAD — delete candidate; verify SHA |#26 merged |
| `docs/identity-session-contract-d03-d04` | `38a7bb8bdb50` |MERGED PR HEAD — delete candidate; verify SHA |#43 merged |
| `docs/integrate-agent-compensation-policy` | `cbacfdb5d6e8` |MERGED PR HEAD — delete candidate; verify SHA |#79 merged |
| `docs/key-context-passport` | `dd7cb51a49a0` |MERGED PR HEAD — delete candidate; verify SHA |#80 merged |
| `docs/key-os-crm-deal-contract-2026-11-01` | `bf1a2114e7ea` |MERGED PR HEAD — delete candidate; verify SHA |#117 merged |
| `docs/key-os-crm-permission-sales-contract-2026-12-13` | `7a1d21498d91` |MERGED PR HEAD — delete candidate; verify SHA |#154 merged |
| `docs/key-os-employee-auth-status-2026-11-01` | `03607708a3ab` |MERGED PR HEAD — delete candidate; verify SHA |#126 merged |
| `docs/key-os-end-to-end-architecture-audit-2026-12-14` | `51d06c8e6475` |MERGED PR HEAD — retained as provenance; no deletion |#189 merged |
| `docs/key-os-finance-integration-status-2026-11-01` | `8abd407ec21b` |MERGED PR HEAD — delete candidate; verify SHA |#123 merged |
| `docs/key-os-gate-a-acceptance-matrix-2026-12-14` | `7a9021eb9922` |MERGED PR HEAD — retained as provenance; no deletion |#190 merged |
| `docs/key-os-product-guardrails-2026-11-01` | `08a7dcc4819a` |MERGED PR HEAD — delete candidate; verify SHA |#132 merged |
| `docs/keyos-status-after-http-and-task-version-acceptance-2026-11-01` | `1286c734bda9` |MERGED PR HEAD — delete candidate; verify SHA |#94 merged |
| `docs/local-development-environment` | `c52f4f412f77` |MERGED PR HEAD — delete candidate; verify SHA |#174 merged |
| `docs/main-repository-structure-audit-2026-11-01` | `7fd332f21534` |MERGED PR HEAD — delete candidate; verify SHA |#78 merged |
| `docs/main-source-of-truth-2026-12-14` | `86f0c1ceb858` |MERGED PR HEAD — delete candidate; verify SHA |#171 merged |
| `docs/mvp-reuse-map-2026-12-09` | `53bb1e9cd719` |MERGED PR HEAD — delete candidate; verify SHA |#136 merged |
| `docs/rc03-current-source-route-reconciliation-2026-12-14` | `7530e1baedca` |MERGED PR HEAD — retained as provenance; no deletion |#206 merged |
| `docs/reconcile-buyer-crm-gap-report-2026-10-31` | `7ef5032ffc39` |CLOSED UNMERGED PR HEAD — preserve/review |#40 closed-unmerged |
| `docs/reconcile-d01-owner-decision-2026-10-31` | `bdb832b8c7cc` |MERGED PR HEAD — delete candidate; verify SHA |#53 merged |
| `docs/reconcile-key-os-policy-implementation-2026-10-31` | `30cbb15833d2` |NO CURRENT PR — behind, ahead 0; tip reachable from main. |— |
| `docs/reconcile-key-os-policy-implementation-v2-2026-10-31` | `b963e2cd376f` |NO CURRENT PR — diverged, ahead 4; preserve for semantic diff. |— |
| `docs/reconcile-key-os-policy-implementation-v3-2026-10-31` | `49ebb12f383a` |NO CURRENT PR — diverged, ahead 6; preserve for semantic diff. |— |
| `docs/reconcile-task-visibility-status-2026-10-31` | `dc7348ee1429` |MERGED PR HEAD — delete candidate; verify SHA |#39 merged |
| `docs/record-http-acceptance-and-password-policy-review-2026-11-01` | `3ea4afa5ecf7` |NO CURRENT PR — behind, ahead 0; tip reachable from main. |— |
| `docs/record-natural-test-shutdown-2026-11-01` | `5057d174a79a` |MERGED PR HEAD — delete candidate; verify SHA |#62 merged |
| `docs/record-node-ci-matrix-2026-11-01` | `2a1e558d92d1` |MERGED PR HEAD — delete candidate; verify SHA |#58 merged |
| `docs/record-voice-hardening-2026-11-01` | `4232fb1d41e2` |MERGED PR HEAD — delete candidate; verify SHA |#60 merged |
| `docs/refresh-key-os-context-and-pr-map-2026-11-01` | `692388275d92` |MERGED PR HEAD — delete candidate; verify SHA |#86 merged |
| `docs/refresh-key-os-current-state-2026-11-01` | `c27e3a69e6eb` |MERGED PR HEAD — delete candidate; verify SHA |#88 merged |
| `docs/refresh-node22-verification-2026-11-01` | `438bddde00fb` |MERGED PR HEAD — delete candidate; verify SHA |#68 merged |
| `docs/single-agency-single-legal-entity-decision-2026-10-31` | `438d80380c4e` |MERGED PR HEAD — delete candidate; verify SHA |#16 merged |
| `docs/sync-main-after-buyer-matching-merge` | `ed96506bd5fe` |CLOSED UNMERGED PR HEAD — preserve/review |#179 closed-unmerged |
| `docs/update-current-source-zip-hash-2026-11-01` | `1706b2cb5cf5` |MERGED PR HEAD — delete candidate; verify SHA |#63 merged |
| `docs/update-security-policy-implementation-status-2026-11-01` | `568847dd57e2` |MERGED PR HEAD — delete candidate; verify SHA |#91 merged |
| `docs/working-agreement-operating-priority-2026-11-01` | `aedd7815535e` |MERGED PR HEAD — delete candidate; verify SHA |#72 merged |
| `feat/buyer-matching-crm-vertical-slice` | `5a399bc6df0b` |MERGED PR HEAD — delete candidate; verify SHA |#178 merged |
| `feat/calendar-showing-local-admin-bff` | `f1615e1fb336` |CLOSED UNMERGED PR HEAD — preserve/review — keep |#183 closed-unmerged |
| `feat/calendar-showing-local-admin-ui` | `d8064c432c20` |CLOSED UNMERGED PR HEAD — preserve/review — keep |#184 closed-unmerged |
| `feat/calendar-showing-migrations-028-032` | `aafa7f2de07f` |CLOSED UNMERGED PR HEAD — preserve/review — keep |#181 closed-unmerged |
| `feat/calendar-showing-runtime-http` | `937e85d625ec` |CLOSED UNMERGED PR HEAD — preserve/review — keep |#182 closed-unmerged |
| `feat/held-showing-feedback-command` | `1a36ca13a3d7` |CLOSED UNMERGED PR HEAD — superseded; preserve |#185 closed |
| `feat/key-os-contact-identity-preflight-2026-10-31` | `06989647cbec` |MERGED PR HEAD — delete candidate; verify SHA |#54 merged |
| `feat/key-os-contact-identity-preflight-rebased-2026-11-01` | `02350aee8e07` |NO CURRENT PR — diverged, ahead 5; preserve pending semantic review. |— |
| `feat/key-os-contact-identity-review-spike-2026-10-31` | `9707d8924a1e` |CLOSED UNMERGED PR HEAD — preserve/review |#52 closed-unmerged |
| `feat/key-os-deal-command-repository-2026-11-01` | `8c5733b5eac8` |MERGED PR HEAD — delete candidate; verify SHA |#119 merged |
| `feat/key-os-deal-entity-migration-011-2026-11-01` | `c368ea2c89b6` |MERGED PR HEAD — delete candidate; verify SHA |#118 merged |
| `feat/key-os-employee-credentials-2026-11-01` | `8b34c81e47d1` |MERGED PR HEAD — delete candidate; verify SHA |#125 merged |
| `feat/key-os-finance-commands-2026-11-01` | `1446eecd30af` |MERGED PR HEAD — delete candidate; verify SHA |#121 merged |
| `feat/key-os-finance-core-migration-012-2026-11-01` | `bbb4e934a57a` |MERGED PR HEAD — delete candidate; verify SHA |#120 merged |
| `feat/key-os-finance-read-model-2026-11-01` | `d9c6fdb6e8b7` |MERGED PR HEAD — delete candidate; verify SHA |#122 merged |
| `feat/key-os-first-crm-cycle-integration-audit-2026-10-31` | `6c06cdaff24b` |MERGED PR HEAD — delete candidate; verify SHA |#55 merged |
| `feat/key-os-lead-assignment-command-spike-2026-10-31` | `79d38af89cb2` |CLOSED UNMERGED PR HEAD — preserve/review |#51 closed-unmerged |
| `feat/key-os-session-store-2026-11-01` | `294530e4eba6` |MERGED PR HEAD — delete candidate; verify SHA |#124 merged |
| `feat/key-os-unified-finance-domain-2026-11-01` | `9d5653393aa3` |MERGED PR HEAD — delete candidate; verify SHA |#116 merged |
| `feat/lead-interaction-history-main-first-2026-12-25` | `18d154cfa59d` | UNASSOCIATED — 9 ahead / 32 behind; superseded by v2; preserve provenance | — |
| `feat/lead-interaction-history-main-first-v2-2026-12-25` | `ae90513dbd09` | OPEN PR HEAD — keep; 1 ahead / 30 behind; Draft #215 | #215 open |
| `feat/manager-lead-read-scope-v1` | `5ba9a8e3bf57` |CLOSED UNMERGED PR HEAD — preserve/review |#29 closed-unmerged |
| `feat/migration-runner-append-only-manifest-2026-12-14` | `ab41c6cdf37b` |CLOSED UNMERGED PR HEAD — superseded; preserve provenance |#200 closed |
| `feat/shortlist-to-showing-handoff` | `9301f89eef35` |CLOSED UNMERGED PR HEAD — preserve/review — keep |#186 closed-unmerged |
| `feat/showing-feedback-runtime-http-ui` | `46ac0477d9e0` |CLOSED UNMERGED PR HEAD — preserve/review — keep |#187 closed-unmerged |
| `feature/crm-interaction-http-vertical-slice` | `d511687dfaac` |MERGED PR HEAD — delete candidate; verify SHA |#158 merged, #137 merged |
| `feature/employee-mfa-enrollment-login` | `3446d445ee81` |MERGED PR HEAD — delete candidate; verify SHA |#139 merged |
| `feature/key-os-developer-handoff-v1` | `4e4e133f1e94` |NO CURRENT PR — diverged, ahead 6; preserve pending semantic review. |— |
| `feature/key-os-developer-handoff-v1-current` | `3d9f864cac66` |MERGED PR HEAD — delete candidate; verify SHA |#152 merged |
| `feature/key-os-phase2-won-milestone-ui` | `487d891af7f4` |NO CURRENT PR — behind, ahead 0; tip reachable from main. |— |
| `feature/key-os-twenty-workspace-foundation` | `3c7b016aace5` |MERGED PR HEAD — delete candidate; verify SHA |#145 merged |
| `feature/key-os-workflow-execution-steps` | `9ab9f021483b` |CLOSED UNMERGED PR HEAD — preserve/review |#146 closed-unmerged |
| `feature/key-os-workflow-execution-steps-v2` | `9cd3f548de67` |CLOSED UNMERGED PR HEAD — preserve/review |#147 closed-unmerged |
| `feature/key-os-workflow-execution-steps-v3` | `7c61f0c2656f` |CLOSED UNMERGED PR HEAD — preserve/review |#148 closed-unmerged |
| `feature/key-os-workflow-step-persistence` | `84e13aaee1e4` |CLOSED UNMERGED PR HEAD — preserve/review |#149 closed-unmerged |
| `feature/key-os-workflow-step-persistence-final` | `00734c3a7d82` |MERGED PR HEAD — delete candidate; verify SHA |#150 merged |
| `feature/key-os-workflow-step-persistence-rebased` | `21f4b1a28263` |NO CURRENT PR — diverged, ahead 4; preserve pending semantic review. |— |
| `feature/key-os-workflow-steps-integrated` | `1fa2084685d6` |CLOSED UNMERGED PR HEAD — preserve/review |#151 closed-unmerged |
| `feature/local-admin-auth-mfa-ui` | `6d91c1e7dc90` |MERGED PR HEAD — delete candidate; verify SHA |#140 merged |
| `feature/local-admin-crm-api-bridge` | `5f0a7d6f7cf2` |MERGED PR HEAD — delete candidate; verify SHA |#141 merged |
| `feature/local-admin-crm-workspace` | `78be3e0186b9` |MERGED PR HEAD — delete candidate; verify SHA |#142 merged |
| `feature/local-admin-lead-intake-assignment-ui` | `e78fb34e2cae` |MERGED PR HEAD — delete candidate; verify SHA |#143 merged |
| `feature/local-admin-task-status-actions` | `6942d8a799cf` |MERGED PR HEAD — delete candidate; verify SHA |#170 merged, #144 merged |
| `feature/owner-first-manager-bootstrap` | `be8e87036600` |MERGED PR HEAD — delete candidate; verify SHA |#138 merged |
| `finance/cfo-cockpit-ci-paths-cleanup-2026-11-01` | `6022ecc73178` |MERGED PR HEAD — delete candidate; verify SHA |#106 merged |
| `finance/cfo-cockpit-demo-metric-labels-2026-11-01` | `15fc1c245c2e` |MERGED PR HEAD — delete candidate; verify SHA |#104 merged |
| `finance/cfo-cockpit-foundation-2026-11-01` | `2f9c851b9cb3` |MERGED PR HEAD — delete candidate; verify SHA |#96 merged |
| `finance/cfo-cockpit-kernel-2026-11-01` | `893f4968e594` |MERGED PR HEAD — delete candidate; verify SHA |#97 merged |
| `finance/cfo-cockpit-register-integrity-2026-11-01` | `310e2be7a915` |MERGED PR HEAD — delete candidate; verify SHA |#108 merged |
| `finance/cfo-cockpit-register-status-panel-2026-11-01` | `d46bd1958a39` |MERGED PR HEAD — delete candidate; verify SHA |#105 merged |
| `finance/cfo-cockpit-spec-status-update-2026-11-01` | `4fe448cfed23` |MERGED PR HEAD — delete candidate; verify SHA |#107 merged |
| `finance/cfo-cockpit-ui-v5-2026-11-01` | `e95c68d0855a` |NO CURRENT PR — diverged, ahead 5; separate finance workstream; preserve. |— |
| `finance/cfo-cockpit-view-model-2026-11-01` | `0e1241a08ca5` |MERGED PR HEAD — delete candidate; verify SHA |#103 merged |
| `finance/cfo-cockpit-working-copy-2026-11-01` | `a474030236e2` |MERGED PR HEAD — delete candidate; verify SHA |#102 merged |
| `finance/cfo-expense-ledger-v01-2026-11-01` | `820c0d38867f` |MERGED PR HEAD — delete candidate; verify SHA |#100 merged |
| `finance/cfo-kernel-agent-isolation-and-unallocated-gates-2026-11-01` | `d4605818081d` |MERGED PR HEAD — delete candidate; verify SHA |#99 merged |
| `finance/cfo-movement-evidence-gate-2026-11-01` | `de9c77ad4793` |NO CURRENT PR — diverged, ahead 1; separate finance workstream; preserve. |— |
| `finance/cfo-no-data-states-2026-11-01` | `b454ed380a26` |MERGED PR HEAD — delete candidate; verify SHA |#112 merged |
| `finance/cfo-period-completeness-warning-2026-11-01` | `f8351b318d92` |MERGED PR HEAD — delete candidate; verify SHA |#114 merged |
| `finance/cfo-register-adapters-contract-2026-11-01` | `d8fd73ea6a8e` |MERGED PR HEAD — delete candidate; verify SHA |#101 merged |
| `finance/cfo-register-snapshot-v1-2026-11-01` | `cb29b79dd4a8` |MERGED PR HEAD — delete candidate; verify SHA |#110 merged |
| `finance/minimum-deal-cash-register` | `2e8658387474` |CLOSED UNMERGED PR HEAD — preserve/review |#81 closed-unmerged |
| `finance/minimum-deal-cash-register-rebased-2026-11-01` | `a9fd7aaf9d1f` |MERGED PR HEAD — delete candidate; verify SHA |#95 merged |
| `finance/rub-decimal-contract-2026-11-01` | `190c689f5699` |MERGED PR HEAD — delete candidate; verify SHA |#135 merged |
| `fix/ap01-defer-calendar-chain-until-028-029-ready-2026-12-14` | `c7ff22afe283` |CLOSED UNMERGED PR HEAD — preserve/review — final AP-01 deferred candidate |#204 closed-unmerged |
| `fix/auth-store-outage-status-v1` | `fdb8e59dadf2` |CLOSED UNMERGED PR HEAD — preserve/review |#24 closed-unmerged |
| `fix/buyer-matching-held-showing-ui-feedback-2026-12-14` | `8e78576c6bce` |CLOSED UNMERGED PR HEAD — superseded by #192 |#193 closed |
| `fix/buyer-matching-shortlist-inventory-eligibility-2026-12-14` | `3cf3d645c374` |CLOSED UNMERGED PR HEAD — preserve/review — consolidated Buyer Matching hardening |#192 closed-unmerged |
| `fix/buyer-matching-v2-acceptance-migration-path-2026-12-14` | `556ebbcceb40` |CLOSED UNMERGED PR HEAD — superseded by #192 |#191 closed |
| `fix/buyer-matching-v2-ui-evidence-display-2026-12-14` | `8c8c12c3b228` |CLOSED UNMERGED PR HEAD — superseded by #192 |#195 closed |
| `fix/catalogue-bff-route-current-main` | `65a689322240` |MERGED PR HEAD — delete candidate; verify SHA |#175 merged |
| `fix/contact-identity-warning-no-auto-merge-2026-10-31` | `fb319b8472a7` |NO CURRENT PR — diverged, ahead 8; preserve pending semantic review. |— |
| `fix/crm-http-explicit-action-authorization-2026-11-01` | `0340ad6bdb30` |MERGED PR HEAD — delete candidate; verify SHA |#71 merged |
| `fix/crm-interaction-audit-atomicity-v1` | `3093f774be18` |CLOSED UNMERGED PR HEAD — preserve/review |#30 closed-unmerged |
| `fix/crm-interaction-lead-owner-lock-2026-11-01` | `827d42df4329` |MERGED PR HEAD — delete candidate; verify SHA |#69 merged |
| `fix/crm-request-integrity-before-action-2026-11-01` | `1ecb5e1641e7` |MERGED PR HEAD — delete candidate; verify SHA |#84 merged |
| `fix/deal-lifecycle-developer-inventory-boundary-2026-12-14` | `5aecbe0d3249` |CLOSED UNMERGED PR HEAD — carried into #204 |#197 closed |
| `fix/event-core-relational-integrity-2026-10-31` | `f17755f363a7` |MERGED PR HEAD — delete candidate; verify SHA |#15 merged |
| `fix/interaction-command-lead-owner-scope-2026-10-31` | `ca3fd055cdfd` |NO CURRENT PR — diverged, ahead 2; preserve pending semantic review. |— |
| `fix/local-admin-catalog-bff-routing` | `d1870d5bb7ab` |CLOSED UNMERGED PR HEAD — preserve/review |#172 closed-unmerged |
| `fix/manager-lead-reassignment-ui-2026-12-25` | `77852b827817` | OPEN PR HEAD — keep; 8 ahead / 30 behind; Draft #216 | #216 open |
| `fix/migration-ledger-filename-version-acceptance-2026-12-14` | `fa394c7fa5d5` |CLOSED UNMERGED PR HEAD — carried into #204 |#203 closed |
| `fix/migration-postgres-acceptance-001-025-2026-12-14` | `33f4089900b0` |CLOSED UNMERGED PR HEAD — carried into #204 |#199 closed |
| `fix/rc03-lead-read-action-enforcement-2026-12-14` | `9a62ad6f2f7e` |CLOSED UNMERGED PR HEAD — preserve/review; diverged, unique changes not yet reconciled with #209 |#207 closed-unmerged |
| `fix/rc03-lead-read-action-enforcement-v2-2026-12-14` | `39092d3fe46b` |CLOSED UNMERGED PR HEAD — preserve/review — keep; Draft, 9 ahead / 78 behind live main; preserve pending semantic review |#209 closed-unmerged |
| `fix/sparse-migration-version-ledger` | `6663555eb02e` |CLOSED UNMERGED PR HEAD — preserve/review — keep |#180 closed-unmerged |
| `fix/task-visibility-owner-rule-2026-10-31` | `7c2b12239455` |MERGED PR HEAD — delete candidate; verify SHA |#35 merged |
| `infra/infrastructure-design-v1` | `6d3dee3dceba` |MERGED PR HEAD — delete candidate; verify SHA |#127 merged |
| `integrate/buyer-matching-schema-024-025` | `d9d5028c937a` |MERGED PR HEAD — delete candidate; verify SHA |#176 merged |
| `integrate/buyer-matching-v2-runtime` | `4e41e8dab34b` |CLOSED UNMERGED PR HEAD — preserve/review |#177 closed-unmerged |
| `integrate/showing-event-feedback-and-property-reactions-2026-12-14` | `22bb434f4048` |CLOSED UNMERGED PR HEAD — preserve/review — DIRTY; rebase/reconcile before review |#196 closed-unmerged |
| `integration/argon2id-decision-record-2026-12-13` | `862d44797569` |MERGED PR HEAD — delete candidate; verify SHA |#166 merged |
| `integration/buyer-matching-first-slice` | `82fd4c00128c` |CLOSED UNMERGED PR HEAD — preserve/review |#173 closed-unmerged |
| `integration/crm-first-slice-clean-import-2026-12-13` | `2de87fafbc29` |MERGED PR HEAD — delete candidate; verify SHA |#163 merged |
| `integration/crm-interaction-audit-2026-10-31` | `4bb41e0c9d69` |MERGED PR HEAD — delete candidate; verify SHA |#38 merged |
| `integration/finance-exact-money-boundary-2026-12-13` | `b93b2f5ae36c` |MERGED PR HEAD — delete candidate; verify SHA |#165 merged |
| `integration/infrastructure-and-recovery-docs-2026-12-13` | `bb2978dcde12` |MERGED PR HEAD — delete candidate; verify SHA |#167 merged |
| `integration/key-os-10p-catalogue` | `52a8a8aac699` |MERGED PR HEAD — delete candidate; verify SHA |#169 merged |
| `integration/manager-lead-read-auth-2026-10-31` | `9b0d11da35fa` |MERGED PR HEAD — delete candidate; verify SHA |#37 merged |
| `integration/manager-mfa-local-admin-slice-2026-12-13` | `376dd0b3f472` |MERGED PR HEAD — delete candidate; verify SHA |#164 merged |
| `integration/mvp-baseline-2026-12-13` | `3ddb611d5763` |MERGED PR HEAD — delete candidate; verify SHA |#155 merged |
| `integration/mvp-code-2026-12-13` | `a89fae5b5990` |MERGED PR HEAD — delete candidate; verify SHA |#160 merged |
| `integration/opaque-session-proof-2026-10-31` | `3b7b0200c9b7` |MERGED PR HEAD — delete candidate; verify SHA |#36 merged |
| `integration/pr-1-151-preservation-2026-12-13` | `ce83a7900f65` |NO CURRENT PR — behind, ahead 0; tip reachable from main. |— |
| `integration/pr145-phase-a-a1-catalogue-2026-12-13` | `dca86a6978d7` |NO CURRENT PR — diverged, ahead 3; preserve pending integration review. |— |
| `integration/pr145-phase-a-a1-catalogue-v2-2026-12-13` | `157c4e1a63b3` |NO CURRENT PR — diverged, ahead 2; preserve pending integration review. |— |
| `integration/pr145-phase-a-extraction-2026-12-13` | `6f4e7ca89b3f` |MERGED PR HEAD — delete candidate; verify SHA |#168 merged |
| `main` | `264d572ede2a` |MAIN — keep |main at G256 source-remediation snapshot; subsequent commits are documentation/control-only |
| `nivsuvorov-wq-patch-1` | `89f72b98709e` |MERGED PR HEAD — delete candidate; verify SHA |#18 merged |
| `nivsuvorov-wq-patch-2` | `3858e7921438` |MERGED PR HEAD — delete candidate; verify SHA |#74 merged |
| `nivsuvorov-wq-patch-3` | `2f6cfdf3e511` |MERGED PR HEAD — delete candidate; verify SHA |#75 merged |
| `nivsuvorov-wq-patch-4` | `1e45322bf410` |MERGED PR HEAD — delete candidate; verify SHA |#76 merged |
| `ops/rebuild-normalized-archive-v1` | `949b942a27b9` |NO CURRENT PR — diverged, ahead 31; 15 changed files; preserve. |— |
| `prep/ap01-attachment-migration-028-2026-12-14` | `1a9a4b2ff7e6` |CLOSED UNMERGED PR HEAD — preserve/review — deferred attachment migration 028 |#202 closed-unmerged |
| `prep/ap01-calendar-migration-029-2026-12-14` | `ccc5b8038841` |CLOSED UNMERGED PR HEAD — preserve/review — deferred calendar migration 029 |#201 closed-unmerged |
| `reconcile/ap01-calendar-showing-current-main-2026-12-25` | `bd7543eed562` | CLOSED UNMERGED PR HEAD — preserve; superseded by #213 | #214 closed-unmerged |
| `reconcile/ap01-stack-current-main-2026-12-25-g182` | `413aeeca7bc8` | OPEN PR HEAD — keep; 70 ahead / 95 behind; consolidated AP-01 Draft #213 | #213 open |
| `reconcile/pr180-sparse-ledger-current-main-2026-12-25` | `d0ec96754814` | CLOSED UNMERGED PR HEAD — preserve; superseded by #213 | #212 closed-unmerged |
| `reconcile/pr180-sparse-migration-ledger-2026-12-25` | `0689890c1b72` | UNASSOCIATED — 2 ahead / 173 behind; sibling sparse-ledger variant; preserve | — |
| `reconcile/pr192-buyer-matching-hardening-2026-12-25` | `d3a84113e6dd` | CLOSED UNMERGED PR HEAD — preserve; superseded by #213 | #211 closed-unmerged |
| `reconcile/pr209-approved-read-projections-2026-12-25` | `44f249aed1c4` | CLOSED UNMERGED PR HEAD — preserve; superseded by #213 | #210 closed-unmerged |
| `reconcile/pr209-pr192-buyer-matching-2026-12-25` | `3dfe6340e443` | UNASSOCIATED — 8 ahead / 177 behind; combined donor reconstruction; preserve | — |
| `security/approved-session-principal-policy-2026-11-01` | `b798a95543a3` |MERGED PR HEAD — delete candidate; verify SHA |#90 merged |
| `security/argon2id-package-selection-2026-11-01` | `3333489017b5` |MERGED PR HEAD — delete candidate; verify SHA |#129 merged |
| `security/shared-task-version-status-transition-2026-11-01` | `58b9334e6a03` |MERGED PR HEAD — delete candidate; verify SHA |#93 merged |
| `security/testable-crm-http-boundary-2026-11-01` | `56453c3c5830` |MERGED PR HEAD — delete candidate; verify SHA |#92 merged |
| `security/voice-proxy-boundary-2026-10-31` | `5f4f06587af9` |MERGED PR HEAD — delete candidate; verify SHA |#10 merged |
| `security/voice-response-bounds-2026-11-01` | `299107a033de` |MERGED PR HEAD — delete candidate; verify SHA |#59 merged |
| `source/import-normalized-candidate-2026-10-31` | `fbf181dfaccf` |MERGED PR HEAD — delete candidate; verify SHA |#5 merged |
| `spike/opaque-session-proof` | `572b73bfdbe7` |CLOSED UNMERGED PR HEAD — preserve/review |#19 closed-unmerged |
| `spike/opaque-session-proof-ci` | `f3762df9d836` |CLOSED UNMERGED PR HEAD — preserve/review |#21 closed-unmerged |
| `spike/opaque-session-proof-tests` | `aa07ae05a2f9` |CLOSED UNMERGED PR HEAD — preserve/review |#20 closed-unmerged |
| `spike/opaque-session-proof-v2` | `68e8e9736274` |CLOSED UNMERGED PR HEAD — preserve/review |#22 closed-unmerged |
| `spike/opaque-session-proof-v3` | `f5e95398f2b2` |NO CURRENT PR — diverged, ahead 10; 9 changed files; preserve security proof pending review. |— |
| `spike/postgres-trusted-session-resolver` | `c4221ff7d5ce` |NO CURRENT PR — diverged, ahead 9; 2 changed files; preserve security proof pending review. |— |
| `test/actual-http-crm-route-absence-2026-11-01` | `c4babb7200a7` |MERGED PR HEAD — delete candidate; verify SHA |#87 merged |
| `test/buyer-matching-cross-agent-scope-coverage-2026-12-14` | `1ca719d08801` |CLOSED UNMERGED PR HEAD — superseded by #192 |#194 closed |
| `test/crm-routes-remain-unmounted-2026-11-01` | `87722dfb6b58` |MERGED PR HEAD — delete candidate; verify SHA |#85 merged |
| `test/lead-scope-postgres-acceptance-v1` | `75af09a0d742` |CLOSED UNMERGED PR HEAD — preserve/review |#25 closed-unmerged |
| `test/pagination-scope-acceptance-2026-10-31` | `c80d937be075` |CLOSED UNMERGED PR HEAD — preserve/review |#14 closed-unmerged |
| `test/remove-forced-exit-2026-11-01` | `4ac3c4049c07` |MERGED PR HEAD — delete candidate; verify SHA |#61 merged |
| `test/tenant-isolation-acceptance-2026-10-31` | `887e1b3a155f` |CLOSED UNMERGED PR HEAD — preserve/review |#13 closed-unmerged |
| `validation/rc-0.3-proxy-contract-2026-12-12` | `8afca3c6c69c` |CLOSED UNMERGED PR HEAD — preserve/review |#153 closed-unmerged |

## Cleanup decision

**No branch refs were deleted.** The current GitHub connection does not expose a branch-delete operation. Closed PRs retain their branch refs; deletion candidates remain documented pending a supported deletion path. Also, the divergent no-PR branches and closed-unmerged PR heads require semantic preservation checks before any destructive cleanup.

Snapshot note: this file retains the historical 231-ref / 196-PR capture at main `d8dc9f046cadc7d5aaf95fe93c70063ba01c6e19`. The live reconciliation supersedes those counts: 233 branch refs and 199 PR records (13 open, 139 merged, 47 closed-unmerged), fully paginated across four branch pages and two PR search pages. PR #207 and #209 account for the two post-snapshot branch refs; PR #208 reused the existing #205 branch. No branch refs were deleted.

Deletion candidates are not an active task queue and are not authorized for removal. The 22 backup checkpoints, 4 behind-only unassociated refs, 15 divergent unassociated refs and merged-PR head refs remain preserved. Revisit only when a supported branch-delete operation is available and the owner authorizes the exact refs.


## Live revalidation — 2026-12-24 after PR #80 inventory checkpoint

**Current main:** `832992b1daa5bb91834abcac52c6adb599672220` at the compare baseline; a subsequent documentation-only Release Control checkpoint advanced main to `0701b0b23c1d860b83f49dd2ec75b39824e7186c`. All 233 branch names in this inventory remain present; no branch was added or removed. Apart from main, recorded branch heads remain unchanged.

**Current Compare API results against the compare baseline (ahead / behind):**

| Branch | Ahead | Behind | Disposition |
|---|---:|---:|---|
| `architecture/canonical-source-mapping-main-2026-10-31` | 27 | 7384 | Divergent; keep source/design evidence, reject wholesale replacement. |
| `chore/repair-event-core-server-lockfile` | 1 | 4733 | Divergent; privileged branch-only workflow, no lockfile change; blocked. |
| `docs/reconcile-key-os-policy-implementation-v2-2026-10-31` | 4 | 7366 | Divergent; documentation donor. |
| `docs/reconcile-key-os-policy-implementation-v3-2026-10-31` | 6 | 7363 | Divergent; overlapping later documentation donor. |
| `feat/key-os-contact-identity-preflight-rebased-2026-11-01` | 5 | 7306 | Divergent; preflight already represented in evolved main. |
| `feature/key-os-developer-handoff-v1` | 6 | 4742 | Divergent; deferred donor, migration 061 not registered. |
| `feature/key-os-workflow-step-persistence-rebased` | 4 | 5526 | Divergent; deferred workflow-engine donor, migration 044 not registered. |
| `finance/cfo-cockpit-ui-v5-2026-11-01` | 5 | 7292 | Divergent; separate historical finance UI donor. |
| `finance/cfo-movement-evidence-gate-2026-11-01` | 1 | 7283 | Divergent; finance-control donor, requires current-source reconciliation. |
| `fix/contact-identity-warning-no-auto-merge-2026-10-31` | 8 | 7370 | Divergent; manual-review donor; migration 010 collides with active history. |
| `fix/interaction-command-lead-owner-scope-2026-10-31` | 2 | 7362 | Divergent; owner-scope invariant already represented in main. |
| `integration/pr145-phase-a-a1-catalogue-2026-12-13` | 3 | 7191 | Divergent; static review evidence only. |
| `integration/pr145-phase-a-a1-catalogue-v2-2026-12-13` | 2 | 7180 | Divergent; duplicate review blob. |
| `ops/rebuild-normalized-archive-v1` | 31 | 7380 | Divergent; archive/session provenance, do not restore artifacts/workflows. |
| `security/voice-proxy-boundary-2026-10-31` | 33 | 7384 | Divergent; proxy guard already in main; archived privileged workflows remain archived. |
| `spike/opaque-session-proof-v3` | 10 | 7380 | Divergent; older isolated session spike, superseded by evolved main spike. |
| `spike/postgres-trusted-session-resolver` | 9 | 7380 | Divergent; alternative non-production resolver spike. |
| `docs/reconcile-key-os-policy-implementation-2026-10-31` | 0 | 7370 | Ancestor-only; provenance pointer. |
| `docs/record-http-acceptance-and-password-policy-review-2026-11-01` | 0 | 7297 | Ancestor-only; provenance pointer. |
| `feature/key-os-phase2-won-milestone-ui` | 0 | 1855 | Ancestor-only; provenance pointer. |
| `feature/key-os-twenty-workspace-foundation` | 0 | 5415 | Ancestor-only; provenance pointer. |
| `integration/pr-1-151-preservation-2026-12-13` | 0 | 7093 | Ancestor-only; provenance pointer. |

The 22 `backup/*` refs remain ancestor-only (21 unique head SHAs; no unique commits ahead of main). These refs and all other non-PR-head refs remain preserved. The comparison baseline is explicitly recorded above; do not treat these behind counts as a live measurement after further main advancement.

**Disposition:** no branch/ref changes or deletions. The branch-level security and content findings are recorded in §13.14 of the repository cleanup inventory.


## Live branch-ref reconciliation — 2026-12-24

**Current comparison baseline:** `db47223f524e34612c92b463e750248a73507e18` (`main` at start of this reconciliation).

The live GitHub REST API was re-read across all pages. This section supersedes earlier branch-count and unassociated-ref counts above; older tables remain historical snapshots.

| Measure | Live result |
|---|---:|
| Branch refs | 233 |
| PR records | 199 |
| Open / merged / closed-unmerged PRs | 13 / 139 / 47 |
| Distinct PR head refs | 192 |
| Distinct PR base refs | 22 |
| Refs with no current PR head/base association | 39 |
| `backup/*` refs among unassociated refs | 22 |
| Non-backup unassociated refs | 17 |
| Divergent non-backup unassociated refs | 15 |
| Behind-only non-backup unassociated refs | 2 |

### Current non-backup unassociated refs

**15 divergent refs** are covered by the branch-by-branch semantic dispositions in `UNASSOCIATED_BRANCH_SEMANTIC_REVIEW_2026-12-14.md`: the lockfile repair workflow; two policy-document branches; contact-identity preflight; developer handoff; workflow-step persistence; CFO Cockpit UI and CFO movement-evidence gate; contact-identity warning; interaction lead-owner scope; two duplicate PR145 catalogue-review branches; normalized-archive rebuild; and two session-resolver spikes.

**2 behind-only refs** remain in the live branch list:
- `docs/reconcile-key-os-policy-implementation-2026-10-31` — `30cbb15833d20178c621bb20904900575424a086`; Compare API: `ahead_by=0`, `behind_by=7404`.
- `docs/record-http-acceptance-and-password-policy-review-2026-11-01` — `3ea4afa5ecf76f64b264992a11948003dba9429d`; Compare API: `ahead_by=0`, `behind_by=7331`.

Both tips are ancestors of current main and contain no unique commits to port. **KEEP AS HISTORICAL REFS / NO RESTORE / NO MERGE.** The earlier four-behind-only count is stale: two previously listed refs are no longer live as unassociated refs; the workspace-foundation ref is a merged-PR head, not an unassociated ref, and the PR151 preservation ref is absent from the current branch list.

### Backup refs

The 22 live `backup/*` refs resolve to **21 unique head SHAs** (one SHA is shared by two backup refs). Each of the 21 unique SHAs was compared against the current main baseline and returned `ahead_by=0`; all backup tips are reachable from main. **KEEP AS PROVENANCE / NO RESTORE / NO MERGE.** The previous claim of 19 unique backup SHAs is stale. No branch deletion was performed or authorized.

### Branch disposition result

All 17 currently live non-backup unassociated refs now have a semantic disposition: 15 divergent refs are reviewed in the semantic-review document, and two behind-only refs are confirmed ancestors of main. The 22 backup refs are also confirmed ancestor-only. No branch content needs to be merged or restored from these unassociated sets. Preserve all refs unless the owner separately authorizes exact deletions.


## Live ref/PR refresh — 2026-12-24 (G156)

**Current main:** `3f71b3f5bbf681ca337667400c85b5d787d5548d`. The branch and PR APIs were fully paginated again after the G155 audit-document commits.

- Branch API pages: 100 + 100 + 33 + 0 = **233** refs; 233 unique branch names.
- PR API pages: 100 + 99 = **199** unique PR numbers; **13 open / 139 merged / 47 closed-unmerged**. All 13 open PRs are Draft.
- The 13 open PRs and their declared base/head refs are unchanged from the prior inventory. All stacked calendar/showing/AP-01 PRs remain dependent on their declared base branches; do not merge intermediate layers independently.
- Compared current main HEAD with the three main-based open candidates: PR #180 is **6 ahead / 1,572 behind**; PR #192 is **5 ahead / 1,572 behind**; PR #209 is **9 ahead / 1,338 behind**. All three are divergent and require explicit base refresh/reconciliation before review. The counts are commit-graph comparison results, not changed-file counts or acceptance results.
- Declared base/head comparisons for the stacked open PRs remain ahead-only at their recorded PR base snapshots: #181 25, #182 10, #183 7, #184 32, #186 5, #187 67, #196 12, #201 4, #202 5, #204 63 commits ahead respectively, zero behind. These are dependency-relative snapshots; do not compare them as if each were based directly on main.

**Disposition:** KEEP all 233 refs and all open PRs. No branch deletion, force-push, base refresh, PR edit/close/merge or code change was performed. Historical branch comparison tables above remain dated snapshots; this section is the current 2026-12-24 live refresh. Static GitHub metadata only; no tests, Actions, runtime, database or deployment.


## Live ref/PR refresh — 2026-12-24 (G175)

Exact current-main comparison baseline: bbb20b86db5649615782f5f117d944ff26fc7e5e. Paginated API refresh: 233 unique branch refs; 199 unique PR records; 13 open (all Draft), 139 merged, 47 closed-unmerged. The 22 backup refs still resolve to 21 unique commit SHAs.

Main-based open Draft PRs are all divergent from current main:

| PR | Head | Ahead | Behind | Current base |
|---|---|---:|---:|---|
| #180 | fix/sparse-migration-version-ledger | 6 | 1664 | main |
| #192 | fix/buyer-matching-shortlist-inventory-eligibility-2026-12-14 | 5 | 1664 | main |
| #209 | fix/rc03-lead-read-action-enforcement-v2-2026-12-14 | 9 | 1430 | main |

Declared-base comparison for the other stacked open Draft PRs remains ahead-only except #196. PRs #181, #182, #183, #184, #186, #187, #201, #202 and #204 are ahead of their current declared base tips with 0 behind (ahead counts respectively 25, 10, 7, 32, 5, 67, 4, 5, 63). PR #196 head remains 12 ahead / 0 behind its PR-declared base SHA 5f0a11e7982396900639e705b3b7581c93ce03bf, but that base branch has since advanced: relative to the current branch tip feat/showing-feedback-runtime-http-ui it is 12 ahead / 64 behind. Treat #196 as stale against its moving dependency base; do not merge it as a clean stack layer.

All 13 open PRs remain Draft. Counts are metadata, not acceptance. No PR, branch, ref, merge, close, force-push, deletion, base update or rebase was performed. Reconcile dependencies and exact current-main diff before any future review.


## Live ref/PR refresh — 2026-12-25 (G176)

**Exact current main:** bfef6bfaf934bdd956cce42bbeb80b236cc13721. Parent: bc48a3e9113947f67772ac09b362905afbe2ab1b. Three commits after the G175 branch snapshot are documentation-only; no application-source path changed.

### Complete branch-ref check

- Re-read all three GitHub branch API pages: 100 + 100 + 33 = 233 unique refs.
- All 233 live branch names occur in the complete reference table. All 232 non-main branch head SHAs match the recorded 12-character SHA exactly. Only main differs from the last complete per-ref SHA table (that table recorded b7d78df2212d; G175's later live refresh confirmed the 233-ref count but did not publish a new per-ref SHA table; current main at this comparison is bfef6bf). All 232 non-main live tips match the full-table SHA prefixes; no current live branch name is missing from the register.
- No branch was missing, renamed or newly created in this refresh. Existing classifications remain valid as provenance classifications; they do not imply that every historical branch should be rebased or moved to main.

### Current open PRs

All 13 open PRs remain Draft and their head SHAs match the live branch refs. PR inventory remains 199 total: 139 merged, 47 closed-unmerged, 13 open.

| PR | Head SHA | Base branch | Current disposition |
|---:|---|---|---|
| #209 | 39092d3fe46b01df102567e5f7e288f722eb6015 | main | BLOCK RAW MERGE. Head catalogue repository has five duplicate exported declarations; preserve six other security/projection donor paths for reconstruction. |
| #192 | 3cf3d645c3740c1e82610371075d03fb690b0284 | main | KEEP / REBASE-RECONCILE. Distinct Buyer Matching inventory-eligibility and cross-agent negative coverage; 5 ahead / 1,667 behind main; tests NOT RUN. |
| #180 | 6663555eb02ea5367760bbfea0358dee077df6ae | main | KEEP / POSTPONE. Sparse migration-ledger foundation; 6 ahead / 1,667 behind main; tests NOT RUN; not mergeable alone. |
| #181 | aafa7f2de07fe6604a221ca4841bd3de3585952f | #180 | KEEP as stack dependency; 25 ahead / 0 behind declared base. |
| #182 | 937e85d625ec9227d33ec930c91cbe91970de846 | #181 | KEEP as stack dependency; 10/0. |
| #183 | f1615e1fb336d5b235a0cbd77f5fcd38d3bda63a | #182 | KEEP as stack dependency; 7/0. |
| #184 | d8064c432c20067ba9574026b6f83593ed6f5dce | #183 | KEEP as stack dependency; 32/0. |
| #186 | 9301f89eef353dff551d00b3d21f3901a85ebb04 | #184 | KEEP as stack dependency; 5/0. |
| #187 | 46ac0477d9e039ab09196a54566a116ea48d295a | #186 | KEEP as stack dependency; 67/0. |
| #196 | 22bb434f40483f7e3779d371de961d10d7413e92 | #187 | BLOCKED / DIRTY; 12 ahead / 64 behind current #187 base. Preserve distinct event-level behavior and conflict notes. |
| #201 | ccc5b80388419752fab5d36e373048470dc8deee | #187 | KEEP as AP-01 preparation; 4/0. |
| #202 | 1a9a4b2ff7e6ec27c0f5de50e38b5b4c1c4f1e0b | #201 | KEEP as AP-01 preparation; 5/0. |
| #204 | c7ff22afe283654e3153607a6a588fc01f4af2e0 | #202 | KEEP as final AP-01 deferral candidate; 63/0 to declared base, 224/1,667 against main. Active migration manifest remains 001–025. |

### Main-based candidate comparison and merge boundary

| PR | Ahead | Behind | Changed files in main comparison | Decision |
|---:|---:|---:|---:|---|
| #209 | 9 | 1,433 | 7 | BLOCK RAW MERGE; five duplicate catalogue-repository declarations. |
| #192 | 5 | 1,667 | 8 | Preserve donor changes; reconcile from current main; tests NOT RUN. |
| #180 | 6 | 1,667 | 2 | Preserve as migration-runner prerequisite; tests NOT RUN. |
| #204 | 224 | 1,667 | 58 | Preserve entire dependent stack; AP-01 stays deferred. |
| #196 | 115 | 1,682 | 38 | Preserve separately; stale/dirty against moving base. |

The compare counts above are graph ancestry, not a measure of changed-file count or acceptance. #209's exact branch file was re-fetched: real-estate-catalog-repository.mjs is 4,611 lines and contains declarations at 889, 1774, 2679, 3564 and 4461; current main's file is 287 lines with one declaration at 137. This is a concrete static parse blocker, so the raw PR must not be merged.

### Unassociated and historical refs

- 22 backup/* refs still resolve to 21 unique SHAs; prior full comparison classified all 21 as ancestors of main. KEEP as provenance; no restore or merge.
- 15 divergent non-backup unassociated refs retain the semantic dispositions in UNASSOCIATED_BRANCH_SEMANTIC_REVIEW_2026-12-14.md; two behind-only refs are historical ancestors. No unassociated branch has newly appeared.
- 47 closed-unmerged PR heads remain preserved until their unique content is mapped. Merged-PR-head technical deletion candidates remain candidates only; no deletion was performed.

### G176 disposition

KEEP all 233 refs and all 13 open PRs in their present positions while unique changes are mapped. Do not force every branch to main: historical refs and stacked candidates have independent ancestry. Do not merge any candidate solely because GitHub reports mergeable. No branch/ref/PR operation, test, Actions, database, migration, runtime, browser or deployment was executed.

**Next:** reconstruct #209's six unaffected donor paths as a fresh current-main candidate without the duplicated catalogue file; then reconcile #192 and #180. Handle #181–#204 as a dependent stack and #196 as a separate conflict-resolution task. All candidate tests remain NOT RUN.


## Current-main compare refresh — 2026-12-25 (G177)

Exact baseline: main bfbfb8616c4b942c2bcbfc5791373603654f56d3, after five G176 documentation-only commits. No application-source path changed in those commits. Live counts remain 233 branch refs and 199 PRs (139 merged, 47 closed-unmerged, 13 open; all open PRs Draft). All 13 open PR heads match live branch tips; 232 non-main refs match the last complete per-ref SHA table.

| PR | Ahead of main | Behind main | Changed files | Status / disposition |
|---:|---:|---:|---:|---|
| #209 | 9 | 1,438 | 7 | Diverged; BLOCK RAW MERGE due five duplicate createRealEstateCatalogRepository declarations. |
| #192 | 5 | 1,672 | 8 | Diverged; preserve Buyer Matching hardening donor; tests NOT RUN. |
| #180 | 6 | 1,672 | 2 | Diverged; preserve sparse-ledger prerequisite; tests NOT RUN. |
| #204 | 224 | 1,672 | 58 | Diverged; preserve AP-01 dependency stack; all AP-01 SQL remains deferred. |
| #196 | 115 | 1,687 | 38 | Diverged; also 12 ahead / 64 behind current base #187; BLOCKED / DIRTY. |

These are main-relative graph counts, not acceptance. Stack-relative comparisons remain #181 25/0, #182 10/0, #183 7/0, #184 32/0, #186 5/0, #187 67/0, #201 4/0, #202 5/0 and #204 63/0 to their declared dependency bases.

No branch/ref/PR was changed. No candidate was merged or closed. No tests, Actions, runtime, browser, PostgreSQL, database, migrations or deployment were run. The next bounded action remains reconstruction of #209's intended donor changes from current main without the duplicated catalogue file; preserve its original head as provenance.


## 13.1G189 — remaining CRM and task-scope branch family (2026-12-25)

| PR / branch | Review result | Disposition |
|---|---|---|
| #207 `fix/rc03-lead-read-action-enforcement-2026-12-14` | Two code/test paths overlap #209/#213. Seven extra docs paths are present in current main with later blob versions. | KEEP as superseded provenance |
| #29 `feat/manager-lead-read-scope-v1` | Current main lead-scope repository is newer (5,108 vs 4,694 bytes); same ten test cases with stronger explicit contact-PII exclusion. Main CRM HTTP and PostgreSQL acceptance are much broader than donor snapshots. | KEEP as superseded provenance |
| #25 `test/lead-scope-postgres-acceptance-v1` | Old 27,598-byte PostgreSQL acceptance snapshot; current main is 107,634 bytes and contains expanded scope coverage. Workflow/archive changes are historical. | KEEP as superseded provenance |
| #14 `test/pagination-scope-acceptance-2026-10-31` | Unique `ci/key-os-pagination-scope-acceptance.test.mjs` (6,275 bytes) checks manager-issued cursor reuse cannot widen agent or organization visibility. Not present in main; not wired into current acceptance harness. | KEEP as unique test candidate; POSTPONE harness integration |
| #194 `test/buyer-matching-cross-agent-scope-coverage-2026-12-14` | Test-only branch superseded by #192; access-boundary coverage carried into later Buyer Matching tests/#213. | KEEP as superseded provenance |
| #40 `docs/reconcile-buyer-crm-gap-report` | Donor gap report superseded by the later PR #43 documentation package; current main contains the later report. | KEEP as historical provenance |
| #39, #55, #85, #87, #137/#158, #141, #142, #144/#170, #163, #178 | Merged CRM/task/Local Admin PR heads listed in the existing inventory. | KEEP; do not delete or force-update |

Only #14 yielded a concrete unique test artifact in this pass. It remains separate from #213 and is not run or integrated. Current snapshot: main `a2219317880464f9b6c26ffae748252cd604fd69`, PR #213 head `715d1e1ebae81ac92a0663b45cf98bdfb849961e`, compare 22 ahead / 9 behind / 60 changed paths. No refs changed and no tests/SQL executed.


## 13.1G190 — finance and workflow branch family (2026-12-25)

| Branch / PR | Evidence | Disposition |
|---|---|---|
| PR #150 `feature/key-os-workflow-step-persistence-final` | Merged head is an ancestor of main; migration 044 is present byte-identically at `sql/deferred/pr150/044_crm_workflow_execution_steps.sql`. | KEEP as historical; migration deferred |
| PR #151 `feature/key-os-workflow-steps-integrated` | Closed-unmerged head is an ancestor of main; workflow/action-effect migrations 045–061 are preserved under `sql/deferred/pr151/`. | KEEP as historical; all migrations deferred |
| PR #152 `feature/key-os-developer-handoff-v1-current` | Merged head is an ancestor of main; migration 061 is byte-identical to `sql/deferred/pr151/061_deal_developer_document_handoff.sql`. Current main repository/tests enforce handoff before contract preparation on new and legacy paths. | KEEP as historical; handoff source is current |
| Unlinked `feature/key-os-workflow-step-persistence-rebased` | Its 044 migration is byte-identical to deferred PR150; repository is older (29,583 bytes vs current main 52,044), docs are stale. | KEEP as superseded/deferred provenance |
| Unlinked `feature/key-os-developer-handoff-v1` | Its 061 migration is byte-identical to deferred PR151; source/test/docs are older than current main; current tests cover new and legacy paths. | KEEP as superseded/deferred provenance |
| Unlinked `finance/cfo-cockpit-ui-v5-2026-11-01` | Unique 263,106-byte `src/finance/cfoCockpit/KEYCFOCockpit.jsx` is absent from main. | KEEP as separate finance workstream; do not mix into CRM |
| Unlinked `finance/cfo-movement-evidence-gate-2026-11-01` | Donor adapter 7,802 bytes; current main adapter 8,841 bytes. | KEEP as historical; superseded by main |
| PR #98 `cfo-cockpit/demo-data-and-finance-labels-2026-11-01` | Closed unmerged; proposed archive JSX/data contract not adopted. Current direction is CFO rebuild spec/kernel. | KEEP as historical |
| PR #81 `finance/minimum-deal-cash-register` | Superseded by merged PR #95, which rebased/refined the finance specification. | KEEP as historical |
| PR #96–#115 and #135 | Finance kernel/register/data-source/status and decimal-contract family recorded as merged. | KEEP as provenance; no deletion |

Active manifest remains 001–025. Migrations 044 and 045–061 are deferred only. No SQL, tests or runtime operations executed.


## 13.1G191 — documentation, architecture, spikes and backup-ref verification (2026-12-25)

### Documentation / architecture refs

| Branch | Finding | Disposition |
|---|---|---|
| `architecture/canonical-data-model-and-ci-2026-10-31` | Three unique architecture docs are explicitly PROPOSAL / NOT APPROVED; October backend/frontend audit is historical. No runtime source delta. | KEEP as historical draft; no port |
| `chore/key-os-repository-organization-2026-10-31` | README/repository-status/archive organization snapshot; overlaps historical archive moves, no runtime source delta. | KEEP as historical |
| `docs/reconcile-key-os-policy-implementation-v2-2026-10-31` | Divergent policy-document draft. | KEEP; no merge |
| `docs/reconcile-key-os-policy-implementation-v3-2026-10-31` | Separate divergent policy-document draft, not a linear continuation of v2. | KEEP; no merge |
| `integration/pr145-phase-a-a1-catalogue-2026-12-13` | Documentation-only review snapshot with incorrect PR #145 attribution. | KEEP; corrected unverified copy only |
| `integration/pr145-phase-a-a1-catalogue-v2-2026-12-13` | Separate documentation-only variant; attribution issue remains. | KEEP; no merge |

The corrected static review is `docs/audits/CATALOGUE_A1_STATIC_REVIEW_UNVERIFIED_2026-12-13.md`. It explicitly marks the PR attribution as wrong and technical findings as unverified. It cannot authorize implementation or migration.

### Archive and session-resolver refs

- `ops/rebuild-normalized-archive-v1`: historical normalized archive snapshot. Its ZIP has 196 paths but four differing entries versus main; branch checksum manifest is stale. Old authz/CRM blobs are superseded. KEEP; do not restore or port.
- `spike/opaque-session-proof-v3`: isolated session-resolver spike with SQL 010, package, resolver, tests and a workflow. Main contains a more complete version under `spikes/postgres-session-resolver/`; keep the spike isolated.
- `spike/postgres-trusted-session-resolver`: alternate resolver source/test under the candidate app path. Main's isolated resolver proof is more complete; no runtime adoption.
- No session-resolver SQL is in the active manifest; no SQL was run.

### Backup refs

All 22 `backup/*` refs were compared against main and candidate #213. They resolve to 21 unique head SHAs; every unique SHA is an ancestor of both main and candidate (0 ahead / 0 changed files). The duplicate pair is:
- `backup/post-auth-foundation-integration-2026-12-13`
- `backup/pre-crm-runtime-integration-2026-12-13`
Both point to `ee892fefa6dd7b8c4f69b431136de7b2cecac2fc`. Keep both names for provenance.

### Live-count correction

Current snapshot: 240 refs / 237 unique SHAs; 200 PRs (136 merged, 63 closed-unmerged, 1 open); 193 local PR-head refs; 47 unlinked refs (22 backups, 25 non-backup). This corrects the older G176-era count of 47 closed-unmerged PR heads. No ref was deleted, force-pushed, rebased or merged.


## 13.1G192 — seven new reconciliation refs and current PR/branch counts (2026-12-25)

### Live counts

| Measure | Current |
|---|---:|
| Branch refs / unique head SHAs | 240 / 237 |
| PRs | 200 |
| Open / merged / closed-unmerged PRs | 1 / 136 / 63 |
| Unique PR-head refs | 193 (1 open, 129 merged, 63 closed-unmerged) |
| Unique PR-base refs | 22 |
| Refs with no PR-head association | 47 (22 backups, 25 non-backup) |
| Refs with neither PR-head nor PR-base association | 44 (22 backups, 22 non-backup) |
| Unique merged-PR head refs still exactly at merged SHA | 126 of 129 |

All PR head/base refs resolve to local branch refs. The three merged-head refs that moved after merge are `main`, `feature/key-os-twenty-workspace-foundation` (#145), and `security/voice-proxy-boundary-2026-10-31` (#10). No deletion is authorized by this count.

### Seven refs added after the 233-row baseline

| Branch | Head SHA | PR / state | Main comparison | Candidate comparison | Disposition |
|---|---|---|---:|---:|---|
| `reconcile/ap01-calendar-showing-current-main-2026-12-25` | `bd7543eed5625ea3f8723b316a1dcc653211e491` | #214 closed-unmerged | 73 / 24 / 58 files | 73 / 36 / 58 files | 47 blobs identical to #213, 11 differ, no missing paths; superseded candidate, preserve |
| `reconcile/ap01-stack-current-main-2026-12-25-g182` | `413aeeca7bc896b12c6742e08c098a9ac8fed17b` | #213 OPEN / DRAFT | 70 / 95 / 58 paths at G253 census | identical to PR #213 head | Sole active candidate; 58 changed paths; KEEP DRAFT / REWORK-SPLIT; AP-01 remains deferred |
| `reconcile/pr180-sparse-ledger-current-main-2026-12-25` | `d0ec96754814f20c6a4d27045fbe3ef80ff7a494` | #212 closed-unmerged | 2 / 28 / 2 files | 2 / 40 / 2 files | Superseded donor; preserve |
| `reconcile/pr180-sparse-migration-ledger-2026-12-25` | `0689890c1b72df20013c52dae342e0d8f1ce9b42` | no PR | 2 / 28 / 2 files | 2 / 40 / 2 files | Donor provenance; preserve |
| `reconcile/pr192-buyer-matching-hardening-2026-12-25` | `d3a84113e6dd3efbadcc2049a7d9d913473392a8` | #211 closed-unmerged | 8 / 30 / 8 files | 8 / 42 / 8 files | Superseded donor; preserve |
| `reconcile/pr209-approved-read-projections-2026-12-25` | `44f249aed1c4523294d163616566268bf2f56408` | #210 closed-unmerged | 9 / 32 / 7 files | 9 / 44 / 7 files | Superseded donor; preserve |
| `reconcile/pr209-pr192-buyer-matching-2026-12-25` | `3dfe6340e4438fc065a293d48b148578134e8606` | no PR | 8 / 32 / 7 files | 8 / 44 / 7 files | Combined donor provenance; preserve |

Compare columns are ahead / behind / changed paths. PR #214 has no unique path absent from #213; its 11 differing blobs are superseded versions. The #210/#211/#212 code is represented in #213; donor branches remain for provenance.

### Duplicate branch-head SHA groups

There are three duplicate-SHA groups across all 240 refs:
1. `a89fae5b59904e1966e12a7aa82e78404bbfd518`: `backup/final-integration-state-2026-12-13-v2` + `integration/mvp-code-2026-12-13`.
2. `ee892fefa6dd7b8c4f69b431136de7b2cecac2fc`: `backup/post-auth-foundation-integration-2026-12-13` + `backup/pre-crm-runtime-integration-2026-12-13`.
3. `7a1d21498d91b272fccec1f797634e303dfea502`: `backup/pre-integration-docs-branch-2026-12-13` + `docs/key-os-crm-permission-sales-contract-2026-12-13`.

The earlier G191 backup-only statement remains correct: 22 backup refs resolve to 21 unique SHAs, and every backup head is an ancestor of both main and #213. The three groups above describe all duplicate SHAs repository-wide.


## 13.1G193 — merged PR heads that advanced after merge (2026-12-25)

| Branch | Merged PR head | Current branch head | Post-merge delta | Current-main comparison | Disposition |
|---|---|---|---|---|---|
| `feature/key-os-twenty-workspace-foundation` (#145) | `27124329e1b2cd1e0f994f1a0991fbcebb117a45` | `3c7b016aace5870adf57135baac88ed989051be0` | 12 commits / 6 changed paths | 0 ahead? branch is historical; post-merge delta compared to PR head | KEEP; all workflow additions superseded by current main/PR150, migration 044 deferred |
| `security/voice-proxy-boundary-2026-10-31` (#10) | `50b7194adcdd8acc8632e8cb762f70f632ad1376` | `5f4f06587af9ac061838ca6955d7c49729877a85` | 1 commit / 1 changed workflow path | 33 ahead / 8,033 behind / 19 changed paths against main at review | KEEP; current main workflow/server are newer; no source delta |

Both branches were reviewed against their merged PR heads. #145's extra migration 044 is byte-identical to the deferred PR150 copy; repository/tests/docs are older than main. #10's only post-merge change is an older source-tree CI workflow; main has the later workflow and voice-proxy guard. Neither branch is a current implementation candidate. No branch was deleted or updated.

Merged-PR head counts: 129 unique refs; 126 current branch tips still exactly match a merged PR head; the three moved refs are `main`, #145 and #10.


## 13.1G194 — closed-unmerged legacy PR review, batch 1 (2026-12-25)

| PR | Current disposition |
|---|---|
| #8, #9 | Superseded in sequence by merged #10; no source delta to port |
| #11, #12, #13 | Historical architecture/relational-integrity/tenant-acceptance artifacts; current main contains later docs/tests |
| #19, #20, #21, #22 | Session-resolver spikes superseded by the more complete isolated main spike; no production wiring |
| #24 | Auth dependency outage semantics (401/503/403) are present in main with expanded authz/CRM HTTP tests; donor code/tests are older |
| #31, #41, #42 | Documentation superseded by merged PR #43 |
| #51 | Lead-assignment source/tests are present in main under `spikes/lead-assignment/`; INTERNAL_ONLY, not production-wired |
| #77 | Separate business-knowledge snapshot: 23 changed paths, 14 absent from main (business plan, academy, legacy HTML, strategy/design references). KEEP branch; no copy into product source without owner review |
| #153 | Validation-only changes already applied to the Phase2 branch now contained in main |
| #172 | Superseded by merged PR #175 |
| #173, #177 | Superseded by merged PR #178 |
| #179 | Stale AP-01 documentation (028/030/032); superseded by the later 028/029 reconciliation |
| #200 | Append-only manifest design superseded by filename-derived sparse-ID contract in #187/#203/#204 |

No branch ref changed. PR #77 remains the only distinct documentation snapshot in this batch; retain it separately. The other donors are superseded by later main/candidate content and remain as provenance.


## 13.1G198 — BRANCH-SYNC-06 live ref recount (2026-12-25)

Live GitHub branch search was paginated to completion (100 + 100 + 40 results; no further cursor): **240 branch refs**. This confirms the 240-ref inventory total; it does not authorize deleting any ref.

PR #213 was re-compared against live main after the G198 Release Control commit:
- Candidate head: 41c42ae3c2540ecc07b880fadc35ead6fea79de6.
- Merge base: 500890f642fe61dcf0f7a8f03a7862667e58911a.
- Comparison: **24 commits ahead / 21 behind / 60 changed paths**, status `diverged`.
- PR #213 remains the sole open Draft PR and GitHub reports mergeable=false. This candidate is not synchronized or merge-ready.
- Current main's active Event Core migration manifest was independently fetched and contains exactly 001–025. No AP-01 migration is registered.

Branch search pagination confirms the following exact current ref count. A fresh complete PR-state recount was not completed in this pass; do not reuse historical PR totals as live counts. The detailed branch rows and donor dispositions above remain historical snapshots where they name prior comparison counts.

Disposition: KEEP all 240 refs pending exact branch-level review; no branch deletion, rebase, force-push, or merge. Next: review the remaining orphan/non-PR branch families by exact head SHA and tree comparison against main; do not treat a branch's age, name, or merge ancestry alone as grounds for deletion.


## 13.1G199 — Complete live branch census (2026-12-25)

GitHub branch search was paginated to completion: 240 unique branch refs, 100 + 100 + 40 results. Prefix counts: docs 56; feat 23; fix 22; backup 22; finance 20; feature 19; integration 16; chore 7; reconcile 7; test 7; architecture 6; security 6; spike 6; unprefixed 5; audit 2; auth 2; ci 2; prep 2; and cfo-cockpit/design/infra/integrate/main/ops/source/validation one each. Keep all 240 pending per-ref SHA and tree review; no bulk deletion by prefix.

Fresh PR search returned 64 closed-unmerged PRs and one open PR (#213 Draft). The merged-PR search returned its 100-result cap and is not a complete merged count.

PR #213 live comparison: head 41c42ae3c2540ecc07b880fadc35ead6fea79de6; merge base 500890f642fe61dcf0f7a8f03a7862667e58911a; 24 ahead / 22 behind / 60 changed paths; diverged; mergeable=false. Do not merge. The PR base SHA in metadata is stale.

No refs changed; no tests/Actions/DB/SQL/runtime/browser/deployment run. Active manifest 001–025; AP-01 deferred.

## 13.1G201 — reconciliation branch blob review (2026-12-25)

Exact blob comparison against PR #213 confirms neither sparse-ledger side branch is a better transplant: `reconcile/pr180-sparse-migration-ledger-2026-12-25` has a runner identical to #213 but an obsolete 028/030/032 test; `reconcile/pr180-sparse-ledger-current-main-2026-12-25` has a test identical to #213 but lacks #213's explicit preflight-script rejection message in the runner. Preserve both refs; no transplant.

The #192 branch differs from #213 across its eight paths. Candidate contains newer integrated code/tests. Donor-only older UI copy/request-sequence tests are not ported; separate PostgreSQL assertion file remains excluded pending a valid migration/harness contract. Keep donor branch as provenance.

The #209 branch's catalog repository, task-scope repository and catalog test are blob-identical to #213. Its narrower shortlist projection was reviewed against current UI: #213's selected `property_id`, `unit_number`, `price`, `currency`, `project_name`, `city`, and `developer_name` are all consumed by the shortlist display or calendar handoff; internal/unneeded columns remain excluded. KEEP the current projection; no donor merge.

PR #213 live status after G200: 24 ahead / 25 behind / 60 changed paths; diverged; mergeable=false. This count includes the G200 and G201 Release Control updates on main. Keep all reconciliation refs. No tests/Actions/DB/SQL/runtime/browser/deployment acceptance run.

## 13.1G202 — backup/* ancestry verification (2026-12-25)

Fetched all 22 backup branch refs and compared each exact head SHA against main. All 22 are ancestors of main: ahead 0, behind positive, zero changed paths, merge base equal to the backup SHA. No backup contains a unique commit/tree delta missing from main. `backup/post-auth-foundation-integration-2026-12-13` and `backup/pre-crm-runtime-integration-2026-12-13` are exact duplicate refs at `ee892fefa6dd7b8c4f69b431136de7b2cecac2fc`.

Disposition: historical checkpoint, no merge required, preserve for now. No delete-branch action was available in the connected GitHub toolset; no ref was deleted. Continue with non-backup refs that may lack active PR associations.

## 13.1G203 — orphan branch family review (2026-12-25)

- `nivsuvorov-wq-patch-1..4`: all four refs are strict ancestors of main, zero unique paths/commits; historical only.
- `spike/opaque-session-proof*`: older isolated session-resolver spike variants; current main's spike is materially more advanced (Host cookie, idle timeout, absolute/idle expiry, CSRF hash loader). No transplant.
- `spike/postgres-trusted-session-resolver`: two old candidate-snapshot files absent from main; not active runtime and not a superior current spike implementation. Preserve as provenance.
- `test/buyer-matching-cross-agent-scope-coverage-2026-12-14`: two donor-only tests cover all five Buyer Matching repository operations for unassigned-agent denial and unsupported-role denial before DB access. Current source uses shared lockLead/validate guards, but main tests only prove these behaviors for get. Record as a genuine test-coverage gap; port only after Node tests can be run.
- Remaining `test/*` refs are diverged historical candidate/CI/test/archive snapshots; six require exact path/semantic review before final disposition.

No branches changed/deleted; no tests or runtime acceptance run.

## 13.1G203 — spike/test/patch branch-family disposition (2026-12-25)

Compared 17 refs on the live page-3 branch set against main by exact SHA.

- Four `nivsuvorov-wq-patch-*` refs: ahead 0, zero changed paths, strict ancestors of main. Historical patch checkpoints; no merge.
- Six `spike/*` refs: diverged from old merge base `723ce392a21ac12a6b71e31ca567da6c6d5397c1`, 2–22 ahead. Preserve dormant PostgreSQL trusted-session resolver/schema/CI experiment; no SQL or workflow activation. Related PR search returned closed session-proof/session-resolver spike PRs; v3 and candidate-local resolver had no matching PR result.
- Seven `test/*` refs: old-baseline isolated deltas. Actual HTTP route absence (2 ahead/2 paths), CRM unmounted route guard (1/1), remove forced process exit (3/3), PostgreSQL lead-scope acceptance (35/16), pagination acceptance (30/9), tenant isolation acceptance (18/6), and Buyer Matching cross-agent coverage (3/3). Preserve historical evidence; do not merge old source trees, workflows or ZIP/hash artifacts.
- Buyer Matching donor's three test cases absent from main: all-operation assignment-scope denial; all-operation unsupported-role rejection before DB acquisition; direct HTTP reads/mutations hiding unassigned leads. Closed PR title identifies it as superseded by #192. Preserve as donor for adaptation when tests can be run.

No branch was deleted, merged, rebased or force-pushed. No tests/Actions/DB/SQL/runtime/browser/deployment acceptance run. Next family: remaining docs/fix/feat/finance/integration refs.

## 13.1G204 — docs/feat/fix branch-family audit (indices 80–100; 2026-12-25)

Fetched 101 refs matching `docs/*`, `feat/*`, `fix/*`; exact comparisons for indices 80–100 yielded:

- 29-ahead/15-path `fix/auth-store-outage-status-v1`; 102/19 `fix/crm-interaction-audit-atomicity-v1`; 8/5 contact-identity warning; 4/9 relational-integrity; 11/8 task-visibility; 4/3 owner-lock; 2/2 request-integrity; 2/2 interaction lead-owner; 1/5 explicit action auth; 3/2 and 2/2 catalog BFF variants. Preserve as historical donors; no bulk merge, no spike SQL/workflow/ZIP/hash activation.
- Buyer Matching donors: held-showing UI 2/2; shortlist inventory 5/8; V2 acceptance 3/2; V2 evidence UI 2/2. Keep as provenance; compare to #213/#192/#209 before any targeted test port. Do not separately merge.
- Deal lifecycle donor 6/3: exact source file is older than main and lacks current property_id inventory transition/audit logic. No transplant.
- RC03 lead-read action enforcement v1 24/9 and v2 9/7: preserve for focused security review. V2 CRM HTTP adds explicit read-action authorization and response redaction absent in the same form in main; main's current shortlist HTTP mapping exposes repository suggestions. Do not replace whole module; conduct focused route/data-minimization review.
- Migration-ledger donor 139/44 contains obsolete manifest sequence 028/030/032/033/035; incompatible with PR #204's current 028/029 plan. Do not transplant manifest or activate SQL. General sparse-number/immutable-prefix validation is reusable only where verified against #213. `fix/sparse-migration-version-ledger` (6/2) is not a better runner/test pair than #213. PostgreSQL 001–025 acceptance branch (5/2) is a dormant harness donor; no acceptance claim.

No refs or source files changed; no tests/Actions/DB/SQL/runtime/browser/deployment acceptance run. Next continue the remaining docs/feat/fix indices 0–79, then perform targeted security and buyer/calendar reconciliation.

## 13.1G205 — documentation branch audit, indices 0–9 (2026-12-25)

Compared the first 10 of 101 `docs/*`/`feat/*`/`fix/*` refs against live main:

- `docs/agency-operating-process-architecture-draft` and `docs/approve-event-core-as-canonical-crm-backend`: ahead 0, no changed paths; ancestors of main.
- Single-agency architecture draft 13/4; approved D03/D04/D05 policy draft 6/6; authorization matrix draft 12/1; buyer-operations draft 27/5; CFO data-source draft 3/2; CFO no-data status 2/2. All are historical donor docs; corresponding main docs are newer/current copies. No overwrite or bulk merge.
- AP-01 proposal 4/1: donor contains additional historical review, but its §17.8 preserves obsolete PR #187 sequence 028/030/032/033/035. Main AP-01 copy includes a 2026-12-24 current-main reconciliation. Do not overwrite main or revive old sequence.
- Business knowledge base 9/23: donor `docs/INDEX.md` and compensation policy are older/smaller than main. Unique source PDFs and legacy archive materials are absent from main; preserve as archive-review queue, no bulk merge.

No refs/source changed. No tests/Actions/DB/SQL/runtime/browser/deployment acceptance. Next block indices 10–19.

## 13.1G206 — documentation branch audit, indices 10–19 (2026-12-25)

Compared the next 10 `docs/*`/`feat/*`/`fix/*` refs against live main:

- CFO register-integrity and snapshot-v1 refs: each 2 ahead/2 paths, older README/rebuild-spec snapshots; current main copies are newer. No overwrite or activation claim.
- Manager lead-scope status 1/1: old status snapshot; main REPOSITORY_STATUS is substantially newer.
- Contact-identity review design 2 ahead/0 changed paths: no tree delta. D04 trusted-principal ref is an ancestor (0 ahead/0 changed).
- Native employee auth decision 5/5: main decision doc is newer/larger. Engineering session/PR queue refs 3/3 and 1/3: old context snapshots; V2 working agreement has duplicate §10 and stale workflow rules. Current main working agreement is authoritative and binds task order to Release Control.
- Finalize policy records 5/5: older role/scope and buyer lifecycle drafts; main matrix is newer.
- Finance model evidence alignment 3/2: `AGENCY_FINANCIAL_MODEL_SPEC.md` is blob-identical to main; no model transplant.

No refs/source changed. No tests/Actions/DB/SQL/runtime/browser/deployment acceptance. Next block indices 20–29.

## 13.1G207 — documentation branch audit, indices 20–29 (2026-12-25)

Compared indices 20–29 of the `docs/*`/`feat/*`/`fix/*` set against main:

- Finance roadmap correction 3/3; agent compensation policy integration 2/2; key context passport 4/4; CRM deal contract 1/1; employee-auth status 1/1; finance integration status 3/3. Their corresponding main documents are newer/larger; no overwrite or bulk transplant.
- High-performance agency operating model, identity-session D03/D04, CRM permission-sales contract and end-to-end architecture audit are strict ancestors of main with zero changed paths.

No refs/source changed; no tests/Actions/DB/SQL/runtime/browser/deployment acceptance. Next block indices 30–39.

## 13.1G208 — documentation branch audit, indices 30–39 (2026-12-25)

Compared indices 30–39 against live main:

- Gate-A acceptance matrix and RC03 current-source route reconciliation refs: ancestors, zero changed paths.
- Product guardrails 6/5: older AGENTS/README/INDEX/guardrails; main versions are newer.
- Status-after-HTTP/task-version 5/3: historical architecture/status snapshots.
- Local development environment 3/3: Event Core `.env.example` blob-identical to main; no config transplant.
- Main repository structure audit 2/31: preserve legacy archive/business plan/academy/CFO/UI/ZIP sources for individual archive review; no bulk merge.
- Main source-of-truth 19/19: donor manifest/passport/README older than current main; current manifest is larger (53 KB vs 4.7 KB).
- MVP reuse map 3/2: target audit file identical to main.
- Buyer CRM gap report 2/1 and D01 owner decision 6/4: historical drafts; no overwrite of current status/decision register.

No refs/source changed; no tests/Actions/DB/SQL/runtime/browser/deployment acceptance. Next block indices 40–49.

## 13.1G206 — documentation branch audit, indices 10–19 (2026-12-25)

- CFO register-integrity and snapshot-v1 status branches: each 2 ahead/2 paths; old README/spec snapshots, superseded by main's larger 2026-12-24 versions.
- Manager lead-scope clarification: 1/1 old status doc, superseded by extensive main current-status sections.
- Contact identity review design: 2 ahead, zero changed paths. D-04 trusted-principal contract: behind, zero changed paths.
- Native employee auth decision: 5/5, old D-03/auth snapshot superseded by current approved security/session evidence.
- Engineering session/PR queue branches: 3/3 and 1/3, old INDEX/WORKING_AGREEMENT/REPOSITORY_STATUS snapshots.
- Finalize policy records: 5/5, older policy/process drafts; main includes owner-approved policy and current status.
- Finance-model evidence alignment: 3 ahead, zero changed paths; its spec blob is exactly identical to main.

No source or branch changes; no tests/Actions/DB/SQL/runtime/browser/deployment acceptance.

## 13.1G209 — documentation branch audit, indices 40–49 (2026-12-25)

Compared indices 40–49 against live main:

- Policy implementation v1 and HTTP/password acceptance review are ancestors with no tree delta.
- Policy implementation v2 (4/4), v3 (6/6), task-visibility status (3/3): older policy/lead assignment/buyer lifecycle/backend decision drafts; sampled current-main docs are larger/newer.
- Natural test shutdown, Node CI matrix and voice hardening: one-path old status snapshots.
- Context/PR-map refresh 2/2 and current-state refresh 1/1: old working-agreement/status snapshots; main's Release Control governance is authoritative.

No refs/source changed; no tests/Actions/DB/SQL/runtime/browser/deployment acceptance. Next block indices 50–59.

## 13.1G207 — documentation branch audit, indices 20–29 (2026-12-25)

- Finance roadmap correction (3/3): older finance decision/plan, spec and README; main contains current-main finance wiring/status correction.
- High-performance agency operating model, D03/D04 identity-session contract and 2026-12-13 CRM permission-sales contract: behind main, zero changed paths.
- Agent compensation policy (2/2): older policy/finance README; main has current CRM attribution/implementation boundary.
- Project context passport (4/4): older README/INDEX/passport/diagnostic snapshots; main passport is larger and includes G160 technical-status clarification.
- CRM deal contract (1/1): main adds owner decisions, developer-inventory/commission-path correction and lifecycle/migration boundary.
- Employee-auth status (1/1): old repository-status snapshot superseded by main's later reconciliation.
- End-to-end architecture audit: behind main, zero tree delta.
- Finance integration status (3/3): old repository-status/CFO contract/spec snapshots; main includes current money boundary and adapter/wiring status.

No source or branch changes; no tests/Actions/DB/SQL/runtime/browser/deployment acceptance. Next indices 30–39.

## 13.1G210 — docs/feature branch audit, indices 50–59 (2026-12-25)

Compared indices 50–59 against live main:

- Node22 verification docs 4/4: older candidate branch manifest; main copy newer. No new Node run.
- Single legal entity decision 1/1; current-source ZIP hash 1/1; security implementation status 5/3: historical docs/status snapshots.
- Buyer-matching merge sync 16/5: older calendar plan/source manifest; main versions larger and current.
- Working-agreement operating priority 1/1: old longer policy; main's Release Control-only queue rules prevail.
- Buyer Matching vertical slice 52/13: core repository file identical to main; no wholesale merge.
- Calendar BFF/UI/migration branches 48/27, 80/34, 31/18: old vertical-slice variants with unregistered 028/030/032/033 SQL; migration branch manifest identical to main 001–025. Not compatible with current PR #204 028/029 plan; keep SQL dormant.

No refs/source changed; no tests/Actions/DB/SQL/runtime/browser/deployment acceptance. Next block indices 60–69.

## 13.1G208 — documentation branch audit, indices 30–39 (2026-12-25)

- Gate-A acceptance matrix and RC03 current-source route reconciliation: behind main, zero changed paths.
- Product guardrails (6/5): historical PR template, AGENTS.md and guardrails donor; main guardrails file is larger/current. No overwrite; inspect current root policy before any selective reuse.
- Post-HTTP/task-version status branch (5/3): older backend/source-map/status docs; main has later integration evidence.
- Local development environment (3/3): server `.env.example` byte-identical to main; server README older than main and lacks current ingress/migration addenda; Local Admin env example donor-only. No copy.
- Main repository structure audit (2/31): historical archive relocation/renames; main audit has G155 current provenance notice. Do not replay old bulk renames/removals.
- Main source-of-truth branch (19/19): catalog 17,295 bytes vs main 69,570; manifest 4,690 vs main 53,227. Main has expanded current catalog/manifest/test map and #160/#168/current-source addenda. Preserve donor, never replace current artifacts.
- MVP reuse map (3/2): exact audit file already identical to main.
- Buyer CRM gap report (2/1): older longer draft; main has newer single-agency buyer workflow/implementation outline. Keep as decision history, no overwrite.
- D-01 owner-decision branch (6/4): older README/status/decision/gap report snapshots, superseded by main.

No refs/source changed; no tests/Actions/DB/SQL/runtime/browser/deployment acceptance. Next indices 40–49.

## 13.1G211 — feature branch audit, indices 60–69 (2026-12-25)

Compared indices 60–69 against live main:

- Calendar runtime HTTP 41/25 and held-showing feedback 90/35: old 028/030/032/033 calendar/showing source/test variants; incompatible with PR #204 028/029 plan. No merge or SQL activation.
- Contact identity preflight branches 2/5 and 5/5 plus review spike 1/9: dormant legacy identity/SQL/workflow experiments; no activation.
- Deal repository source in deal-command branch is blob-identical to main; migration 011 SQL in deal-entity branch is identical; finance migration 012 SQL in finance-core branch is identical. No source/SQL transplant.
- Employee credential repository and finance repository variants differ slightly from main; current main remains authoritative. Keep donor branches for targeted test review only.

No refs/source changed; no tests/Actions/DB/SQL/runtime/browser/deployment acceptance. Next block indices 70–79.

## 13.1G212 — feature/AP-01 donor audit, indices 70–79 (2026-12-25)

Compared indices 70–79 against main; targeted file blobs compared with candidate #213:

- Finance read-model source is blob-identical to main; PR #122 merged.
- First CRM cycle integration and lead-assignment command branches are isolated PostgreSQL/contact-identity/assignment spikes with workflows; keep dormant.
- Session-store branch 10/6 is an older auth/session source/SQL/test variant. Unified finance domain 3/3 is older documentation.
- Manager lead-read scope 51/18 is an older candidate authorization/lead-scope implementation plus session-resolver spike and ZIP/hash artifacts; lead-scope repository differs from #213. Keep as donor only.
- Append-only migration-runner branch 2/2 is inferior to #213's newer runner/test pair; do not transplant.
- Shortlist-to-showing PR #186 (85/34) and showing-feedback PR #187 (152/44) are closed/unmerged donor stacks; #213 supersedes them. Showing-feedback repository source itself is blob-identical to #213.
- AP-01 defer branch is closed PR #204 (224 ahead/58 paths; 1719 behind #213). PR body explicitly says superseded by #213. Preserve canonical deferred layout 028 attachments, 029 calendar, 030 showing integrity, 031 deferred, 032 links, 033 idempotency, 034 unused, 035 feedback. Active manifest remains 001–025; AP-01 SQL stays in `sql/deferred/ap01/`. Do not merge #204 separately.

No refs/source changed; no tests/Actions/DB/SQL/runtime/browser/deployment acceptance. #213 remains the selected integrated candidate.

## 13.1G213 — architecture/audit/auth branch audit (2026-12-25)

Compared the first 10 nonstandard refs against main:

- Architecture boundary/data-model/source-mapping branches: 30/8, 12/14, 3/3, 65/211 and 27/14; old drafts/candidate snapshots/workflows/archives. No wholesale merge.
- Repository-status refresh 3/2; relational-integrity audit 1/1; MVP-readiness audit 2/2: historical documentation, not current acceptance.
- Argon2id runtime branch is ancestor/no tree delta.
- Employee-login service branch 18/3: three auth source/test files differ from main; preserve as donor for targeted auth review, no replacement.

No refs/source changed; no tests/Actions/DB/SQL/runtime/browser/deployment acceptance.

## 13.1G214 — CFO/chore/CI/design branch audit (2026-12-25)

Compared CFO Cockpit demo 10/2; CI consolidation 22/13; repository organization 6/11; Node22 package support 7/5; post-stabilization/cleanup/foundation refs as ancestors; lockfile repair workflow 1/1; PostgreSQL16 CI snapshot 46/209; Node compatibility workflow 2/1; lead-assignment design 18/1; docs-status refresh 4/4.

Disposition: preserve old archive/CFO/CI snapshots as provenance; no bulk merge, workflow activation, lockfile transplant or acceptance claim. Main policy/docs remain authoritative. Three chore refs are ancestors with no tree delta.

No refs/source changed; no tests/Actions/DB/SQL/runtime/browser/deployment acceptance.

## 13.1G215 — feature/* branch-family audit (2026-12-25)

Compared all 19 `feature/*` refs against main:

- 13 are strict ancestors with zero changed paths (CRM interaction HTTP, MFA enrollment/login, current developer handoff, Phase2 UI, twenty-workspace foundation, workflow persistence final/integrated, Local Admin auth/API/workspace/intake/task UI and owner-first bootstrap).
- Six divergent donors: developer handoff v1 (6/6; migration 061); workflow execution steps 16/6, v2 16/6, v3 14/6, persistence 21/6, rebased persistence 4/4 (migrations 044/045, repository/tests and acceptance). Keep as future-scope provenance; no SQL/workflow activation or merge.

No refs/source changed; no tests/Actions/DB/SQL/runtime/browser/deployment acceptance.

## 13.1G216 — finance/* branch-family audit (2026-12-25)

Compared all 20 `finance/*` refs against main:

- CFO Cockpit feature slices: main kernel/view-model/register panel are newer; adapters in the register-integrity branch are blob-identical to main. No source replacement.
- Expense ledger and kernel agent-isolation branches 10/4 each; movement evidence 1/1; no-data states 3/3; period completeness 2/2; adapter contract 19/6; register snapshot 11/8: historical CFO feature donors. No CI activation or snapshot-as-fact import.
- Minimum deal/cash register docs 3/3 and rebased 4/3: current main docs remain authoritative.
- RUB decimal contract is an ancestor with zero tree delta.

No refs/source changed; no tests/Actions/DB/runtime acceptance.

## 13.1G217 — integration/prep/security/source branch audit (2026-12-25)

Compared the remaining integration/prep/security/ops/source/validation/infra refs:

- Buyer Matching schema branch 6/5: donor 025 blob-identical to main; donor 024 incorrectly carries metadata now separated into canonical main 025. Do not transplant 024. Buyer Matching runtime/first-slice variants 22/10 and 21/10; no wholesale merge.
- Showing-event feedback integration 115/38: old 028/030/032/033/035 chain; no merge.
- Prep PR #201 (156/46) and #202 (161/48): closed/unmerged; both PR bodies explicitly say superseded by #213; active manifest 001–025 and all AP-01 SQL deferred. No independent merge.
- CRM clean import 53/53 and manager MFA Local Admin 53/51: old wide auth/MFA candidate snapshots; no bulk merge or MFA/SQL/workflow activation.
- CRM audit 9/8 and manager lead-read 21/13: historical security donors plus ZIP/hash artifacts.
- Security principal/task-scope/HTTP-boundary/voice branches 18/14, 11/4, 6/5, 33/19, 6/5; Argon2id branch ancestor. Preserve only for targeted review; no session resolver SQL/workflow activation.
- Opaque-session proof 10/10 and normalized archive rebuild 31/15: dormant experiments; no activation.
- RC03 proxy validation 3/2: historical proxy/test donor.
- Finance exact-money branch 8/8: `rubMoney.mjs` and finance repository blobs identical to main.
- Infrastructure/recovery docs 4/4: three main copies newer/larger; provider matrix identical.
- Argon2id decision doc 1/1 and MVP baseline 2/2, catalogue A1 docs 3/2 and 2/2: historical docs. MVP code, 10p catalogue, PR145 extraction/preservation, infra design are ancestors with no tree delta.
- Source normalized candidate import 37/204: old candidate/workflow/audit/evidence/ZIP snapshot; preserve, no bulk restore.

No refs/source changed; no tests/Actions/DB/SQL/runtime/browser/deployment acceptance. PR #213 remains the selected integrated candidate.

## 13.1G218 — complete branch census and reconciliation-candidate tie-break (2026-12-25)

Live GitHub branch listing contains 240 refs including main (239 non-main): 22 backup, 6 spike, 7 test, 4 patch, 7 reconcile, 101 docs/feat/fix and 92 remaining-prefix refs. Every non-main ref is assigned a disposition in G200–G217/G202–G201. No branch ref was deleted, merged, force-pushed or rebased.

Reconciliation refs against candidate #213: `reconcile/ap01-stack-current-main-2026-12-25-g182` is exactly identical to #213. The alternate `reconcile/ap01-calendar-showing-current-main` is 73 ahead/36 behind/58 paths; deferred 028/029 SQL and core attachment/calendar/CRM HTTP source match #213, but runner is weaker and UI older. Keep #213. Sparse #180 refs split runner/test superiority; #213 pair is better. #192 remains donor only; #209 projection review closed in G201.

Fresh #213 live status after G217 docs updates: open Draft, unmerged, mergeable=false; 24 ahead / 76 behind / 60 changed paths; merge base `500890f642fe61dcf0f7a8f03a7862667e58911a`; candidate head `41c42ae3c2540ecc07b880fadc35ead6fea79de6`. Do not merge before tree-level reconciliation.

Active manifest remains 001–025; AP-01 SQL stays deferred. No tests/Actions/DB/SQL/runtime/browser/deployment acceptance run.

## 13.1G219 — path-level #213/main reconciliation findings (2026-12-25)

Static comparison of core source and active schema:

- #213 sparse migration runner/test is stronger than main's contiguous-only 001–025 validator; retains immutable prefix and deferred AP-01 files.
- Main Buyer Matching/timeline code queries `key_properties.status`, absent from migration 023; #213 correctly uses `external_availability`.
- Main deal lifecycle queries `key_deals.property_id` and mutates `key_properties.status`; migration 011 defines `booking_agent_id`, not `property_id`; migration 023 has no property status and explicitly forbids deal lifecycle mutating external availability. #213 uses booking-agent ownership and avoids inventory mutation.
- #213 CRM interaction adds same-lead/contact/agent completed-held-showing evidence keyed by calendarEventId; main lacks the gate.
- Main showing-feedback code calls unregistered `key_workflow_trigger_outbox`; active manifest has no such table (021 only background jobs/attempts). #213 defers trigger publication pending approved registry.
- #213 HTTP adds calendar/feedback routes, read-action authorization and response redaction; keep these additions.
- OPEN: task projection field-level consumer review; manager read vs agent-only feedback write policy review.

No source/branch changes; no tests/Actions/DB/SQL/runtime/browser/deployment acceptance.

## 13.1G220 — close projection/role reviews and repair attachment scope (2026-12-25)

- Task projection review closed: Local Admin CRM task UI consumes `id/title/status/priority/due_at`; candidate task repository returns exactly these fields.
- Manager showing-feedback read review closed: manager may read agency-wide and UI is read-only; agent may read own assigned events and remains sole feedback author. HTTP write additionally requires mutation verification and `interaction.record_and_followup`.
- Found invalid `key_deals.property_id` references in candidate attachment property-parent authorization; migration 011 does not define the column and no migration adds it. Replaced with active buyer shortlist (`key_buyer_requirements` + `key_buyer_shortlist_items`, active requirement and proposed/presented/interested status) OR assigned showing link. Manager read remains agency-wide; agent property writes denied. Updated test fixture/assertions. Commits: `23f4a601`, `3efbd6a`, `a1e5c99`, `b45a046`, `a114303`.
- Tests not run. Candidate #213 now head `a114303d3f1ee93fb9ba20d46fef7fa33faa164b`; compare main→candidate 29 ahead/80 behind/60 paths, merge base `500890f642fe61dcf0f7a8f03a7862667e58911a`; still open Draft/unmerged/mergeable=false.
- OPEN release gate: runtime composes calendar and feedback repositories although their 029/032/033/035 SQL remains deferred; prove routes cannot execute until approved schema activation or add an explicit feature gate.

## 13.1G221 — fail-closed AP-01 runtime gate (2026-12-25)

PR #213 runtime now takes `enableAp01Calendar=false` by default, validates the option as boolean, and only constructs calendar/showing-feedback repositories when explicitly enabled. The ordinary server entrypoint passes no flag, so AP-01 routes return 404 and do not query deferred tables. Added a test for default no-query/404 and explicit opt-in. SQL remains deferred/unregistered. Commits `389312c` and `908a952`; tests not run.

PR #213 head `908a95222187cc9658c46bdd7f018a7dc0f9dae0`; open Draft/unmerged/not mergeable; main→candidate 31 ahead/82 behind/60 paths; merge base `500890f642fe61dcf0f7a8f03a7862667e58911a`.

## 13.1G222 — AP-01 interaction route bypass closed (2026-12-25)

Ordinary interaction POST accepted `calendarEventId` even when calendar routes were disabled, creating a path to deferred `key_calendar_events`. Added fail-closed check in `crm-http.mjs`: return 404 before lead lookup/transaction when calendar repository is absent. Added runtime test asserting no calendar reads or interaction writes. Commits `5f02edf` and `766e557`; tests not run.

PR #213 head `766e557416636d92be4527c2e0b60665a692143a`; open Draft/unmerged/not mergeable; 33 ahead/84 behind/60 paths.

## 13.1G223 — AP-01 migration/source dependency crosswalk (2026-12-25)

Static crosswalk: 028 attachment schema allows the candidate's `quarantined` state/audit action; attachment property scope now uses active 024 shortlist or 029/032 showing relation, not nonexistent deal.property_id. 029 creates calendar/attendees; 030 adds explicit showing accountability and event-interaction FK; 032 links properties; 033 creates command idempotency used by calendar repository; 035 enforces append-only feedback on a completed held showing by responsible agent.

Calendar/feedback repositories are only constructed when `enableAp01Calendar=true`; normal runtime default is false and interaction POST carrying calendarEventId is blocked before DB work when disabled. Attachment HTTP handler is not composed. Deal lifecycle repository remains dormant and depends on a separate `key_deal_lifecycle_events` schema absent from active 001–025.

All AP-01 SQL remains deferred/unregistered; no SQL/tests/Actions/DB/runtime/browser/deployment acceptance run.

## 13.1G224 — AP-01 calendar UI gate (2026-12-25)

Added `AP01_CALENDAR_ENABLED=false` in Local Admin. Calendar nav is hidden in all workspaces, shortlist showing handoff is hidden, calendar/feedback loaders and navigation are guarded. Added UI contract test. Commits `929d886`, `3ad9205`, `419cb7e`, `93a4a5e`; tests not run.

PR #213 head `93a4a5eea480e6a550d2fe3a902d85e5e4a9e9e0`; open Draft/unmerged/not mergeable; main→candidate 37 ahead/88 behind/60 paths.

## 13.1G225 — Local Admin auth-proxy duplicate-block repair (2026-12-25)

Found candidate `event-core-auth-proxy.mjs` at 495 lines with three concatenated copies, duplicate exported function/helper declarations and a stray CRM route-array fragment. Replaced with one canonical 179-line module retaining one route allowlist and one proxy factory. Static structure: one `CRM_ROUTES`, one export; calendar/feedback routes present and still blocked downstream by default-off backend/UI gates. Commit `8cc2b6d8303a86689a6850fb1f3ed4bf4dc65c49`; tests not run.

PR #213 head `8cc2b6d8303a86689a6850fb1f3ed4bf4dc65c49`; open Draft/unmerged/not mergeable; main→candidate 38 ahead/90 behind/60 paths.

## 13.1G226 — current PR #213 checkpoint (2026-12-25)

PR #213 remains open Draft, unmerged, mergeable=false. Head `8cc2b6d8303a86689a6850fb1f3ed4bf4dc65c49`; stale base SHA `4d666795a8f7e5f30d638d5cd88f313d6a11149b`; live main→candidate 38 ahead/92 behind/60 changed paths; merge base `500890f642fe61dcf0f7a8f03a7862667e58911a`.

Next: tree-level reconcile all 60 paths against current main-only history; no inventory restart. No tests/Actions/DB/SQL/runtime/browser/deployment acceptance.

## Live branch/PR refresh — 2026-12-25 (G227)

- Branch API pages: 100 + 100 + 40 = **240 live refs** (including main).
- PR API pages: 100 + 100 + 4 = **204 PR records**: **1 open / 139 merged / 64 closed-unmerged**.
- The only open PR is #213, Draft, base `main`, head ref `reconcile/ap01-stack-current-main-2026-12-25-g182`.
- PR #213 head after final synchronization: `95210be395c15ae8698642a02bc2cd9072704743`. Against main `4fdd07512b413cf213822c26e5582b4e6ae013b0`, comparison was 40 ahead / 0 behind / 57 changed paths. The current main documentation checkpoint was subsequently updated; a final ref refresh is recorded in Release Control G227.
- No branch was created or deleted. The existing PR head was advanced with expected-SHA protection and synchronized to the refreshed main tree. Keep PR #213 Draft and unmerged pending review/acceptance gates.
- No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance performed.


## Live branch refresh — G231 (2026-12-25)

- Existing PR #213 branch head before refresh: `048189022a86a610112b2a02699195f9b1eb292d`; after refresh: `f5d283fc526f3d96b0839ca9f8c1ca8002af4f88`.
- Main baseline: `c151e9a8661bbc8a24cd621efba2b1a18184443f`. Live comparison: 46 ahead / 0 behind / 57 changed paths. PR remains the only known active candidate in this scope, Draft/open/unmerged.
- No branch created or deleted; no merge or acceptance run.


## Live branch refresh — G232 (2026-12-25)

- Current main at synchronization checkpoint: `3c50a868c95589e376a2c0216e3edc88eb5a81cf`.
- PR #213 existing branch `reconcile/ap01-stack-current-main-2026-12-25-g182` advanced from `d7e608301172d2fea1321fc6ca466cae1f12184c` to `a535efdd36a7e610ddd5f82abc84e82664f72843`.
- Live compare at this checkpoint: 48 ahead / 0 behind / 57 changed paths; merge base equals main. PR remains OPEN / DRAFT / UNMERGED.
- No branch was created or deleted; no merge or acceptance run. The PR's 57-path scope remains the reviewed AP-01 candidate package; do not activate migrations.

## 13.1G245 — live branch census and newly surfaced provenance (2026-12-25)

**Live census at main c9aaf6b16a9e7708f9f5a3a6b305a7b11b731b8a:** 243 branch refs (three API pages: 100 + 100 + 43) and 206 PR records (three pages: 100 + 100 + 6). PR state: 3 open / 139 merged / 64 closed-unmerged. All 243 branch names are now represented by the combined complete-reference table; 233 previous table rows were preserved, the main SHA was refreshed, and 10 previously unlisted rows were added. Of the 10, seven reconcile refs were already present in later G192/G218 census counts but absent from the older complete table; three interaction/reassignment refs were added after G218.

**Open PRs and exact branch comparisons against the G245 main snapshot:**
- #213 / reconcile/ap01-stack-current-main-2026-12-25-g182: 70 ahead / 30 behind / 58 changed paths; diverged; GitHub mergeable=false.
- #215 / feat/lead-interaction-history-main-first-v2-2026-12-25: 1 ahead / 30 behind / 8 changed paths; diverged; GitHub mergeable=false.
- #216 / fix/manager-lead-reassignment-ui-2026-12-25: 8 ahead / 30 behind / 2 changed paths; diverged; GitHub mergeable=false.

**Newly indexed closed-unmerged donor branches:**
- #214 / reconcile/ap01-calendar-showing-current-main-2026-12-25: 73 ahead / 169 behind / 58 paths; explicitly superseded by #213. #213 retains the required shortlist property_id, stronger HTTP/deal-lifecycle regression coverage and current-main control documents. Preserve #214 branch; no merge/delete.
- #212 / reconcile/pr180-sparse-ledger-current-main-2026-12-25: 2 ahead / 173 behind / 2 paths; explicitly superseded by #213.
- #211 / reconcile/pr192-buyer-matching-hardening-2026-12-25: 8 ahead / 175 behind / 8 paths; explicitly superseded by #213.
- #210 / reconcile/pr209-approved-read-projections-2026-12-25: 9 ahead / 177 behind / 7 paths; explicitly superseded by #213.

**Unassociated provenance refs added:**
- feat/lead-interaction-history-main-first-2026-12-25: 9 ahead / 32 behind / 8 paths; earlier interaction-history branch with no PR, superseded by the v2 branch. Preserve, do not port independently.
- reconcile/pr180-sparse-migration-ledger-2026-12-25: 2 ahead / 173 behind / 2 paths; sibling sparse-ledger variant with no PR. Its migration-runner source blob is identical to #213, while its migration-runner test blob differs; #213 uses the test blob from PR #212. Preserve both donor histories; do not replace the candidate's source/test pair without review.
- reconcile/pr209-pr192-buyer-matching-2026-12-25: 8 ahead / 177 behind / 7 paths; combined Buyer Matching/read-projection donor reconstruction with no PR. Preserve provenance; #213 is the designated consolidated candidate.

**Interaction-history branch tie-break:** original branch and v2 touch the same eight source/test paths. The CRM repository blob is identical; v2 refines the CRM HTTP contract/tests and UI/BFF tests. The original auth-proxy file is 335 lines; v2 is 173 lines. PR #215 points to v2 and remains Draft. Keep the original branch as provenance; v2 is the only current review candidate.

**Manager reassignment branch:** PR #216 contains eight commits and two changed paths (`public/app.js` plus its focused UI contract test). Keep Draft. The reported Local Admin full-suite result remains 79 passed / 64 failed / 2 skipped; focused reassignment tests passed, but exact-base comparison and browser acceptance remain outstanding.

**Historical PR closure refresh:** #180–#187, #192, #196, #201–#204 and #209–#212, #214 are CLOSED / UNMERGED where individually checked. #213/#215/#216 are the only open PRs. Closed donor refs remain preserved.

All old 233 table-row SHAs match current live refs except `main`, which advanced to the G245 census SHA; the 10 additional refs are enumerated above. No branch was created, moved, force-pushed or deleted. No PR was merged. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance were run.
## 13.1G249 — live ref and open-PR refresh (2026-12-25)

**Live snapshot:** main `46f9df61b44d4b256ac7651a6949423700bba159`; branch API 243 refs; PR API 206 records (3 open / 139 merged / 64 closed-unmerged). All 243 branch names are represented in the inventory. Two live SHA rows differed from the prior G245 table: `main` and the #213 AP-01 branch; both are refreshed in the complete-reference table. No branch ref was changed by this review.

**Open PR comparisons against G249 main:**
- #213 `reconcile/ap01-stack-current-main-2026-12-25-g182`: head `413aeeca7bc896b12c6742e08c098a9ac8fed17b`; base SHA `4d666795a8f7e5f30d638d5cd88f313d6a11149b`; 70 ahead / 41 behind / 58 changed paths; OPEN / DRAFT / diverged.
- #215 `feat/lead-interaction-history-main-first-v2-2026-12-25`: head `ae90513dbd09026f2fe93b0e625da2b9ce878ec9`; base SHA `f70a8094ca0e18c2755ce65b504c9c53c90cd872`; 1 ahead / 41 behind / 8 changed paths; OPEN / DRAFT / diverged.
- #216 `fix/manager-lead-reassignment-ui-2026-12-25`: head `77852b82781767c633c14209470b513eac8a6665`; base SHA `f70a8094ca0e18c2755ce65b504c9c53c90cd872`; 8 ahead / 41 behind / 2 changed paths; OPEN / DRAFT / diverged.
- All three PR base SHAs are behind current main. GitHub returned `mergeable=null` at review time; no mergeability claim is made. Do not merge or rebase any candidate as part of this inventory refresh.

**Disposition:** counts remain unchanged from G245; refresh only records current refs/PR comparisons. No branches were created, moved, force-pushed, merged or deleted. No Actions/tests/PostgreSQL/runtime/browser acceptance was run.
## G252 — live branch and open-PR refresh (2026-12-25)

**Comparison snapshot:** main `02d3404b7135706be62f408fe9693ff1e3675cc2`.
- Complete live branch pagination returned 243 refs (100 + 100 + 43). Every current branch name is already present in this inventory; no new or unclassified branch name was found. Existing G245 dispositions remain valid; no branch ref changed during this refresh.
- Live PR census returned 206 records: 3 OPEN, 139 MERGED, 64 CLOSED / UNMERGED. The only open PRs remain #213, #215 and #216.
- #213 head `413aeeca7bc896b12c6742e08c098a9ac8fed17b`, declared base `4d666795a8f7e5f30d638d5cd88f313d6a11149b`: 70 ahead / 59 behind / 58 changed paths; OPEN / DRAFT / diverged.
- #215 head `ae90513dbd09026f2fe93b0e625da2b9ce878ec9`, declared base `f70a8094ca0e18c2755ce65b504c9c53c90cd872`: 1 ahead / 59 behind / 8 changed paths; OPEN / DRAFT / diverged.
- #216 head `77852b82781767c633c14209470b513eac8a6665`, declared base `f70a8094ca0e18c2755ce65b504c9c53c90cd872`: 8 ahead / 59 behind / 2 changed paths; OPEN / DRAFT / diverged.
- All three base SHAs are behind the comparison snapshot. No mergeability is inferred from these comparisons. Dispositions remain: #213 KEEP DRAFT / REWORK-SPLIT with AP-01 migrations deferred; #215 PARK pending D-09; #216 KEEP DRAFT pending exact-base and browser acceptance.
- Since the prior G249 comparison snapshot `46f9df61b44d4b256ac7651a6949423700bba159`, main advanced 17 commits across 10 paths. The only non-documentation paths changed were two test fixtures (`postgres-acceptance.mjs` and `real-estate-catalog-repository.test.mjs`); no application runtime/source module changed. Those test edits are not acceptance results.
- No branch was created, moved, rebased, force-pushed, merged or deleted. No PR was merged. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance was run. Subsequent SYNC-07 documentation-only commits are outside this comparison snapshot and do not alter the above candidate source diff.
## G253 — SYNC-07 final live ref and PR comparison refresh (2026-12-25)

**Comparison snapshot:** main `c32e2727b575995c9082bff0eb1a380e67b0e256`.
- Complete live branch pagination returned 243 refs (100 + 100 + 43). Every current branch name is already present in this inventory; zero missing/new names. G245 dispositions and G252 branch classification remain unchanged.
- Live PR census returned 206 records: 3 OPEN, 139 MERGED, 64 CLOSED / UNMERGED. The only open PRs remain #213, #215 and #216.
- #213 head `413aeeca7bc896b12c6742e08c098a9ac8fed17b`, declared base `4d666795a8f7e5f30d638d5cd88f313d6a11149b`: 70 ahead / 74 behind / 58 changed paths; OPEN / DRAFT / diverged.
- #215 head `ae90513dbd09026f2fe93b0e625da2b9ce878ec9`, declared base `f70a8094ca0e18c2755ce65b504c9c53c90cd872`: 1 ahead / 74 behind / 8 changed paths; OPEN / DRAFT / diverged.
- #216 head `77852b82781767c633c14209470b513eac8a6665`, declared base `f70a8094ca0e18c2755ce65b504c9c53c90cd872`: 8 ahead / 74 behind / 2 changed paths; OPEN / DRAFT / diverged.
- No candidate is mergeable by implication; no mergeability claim is made. Dispositions remain #213 KEEP DRAFT / REWORK-SPLIT with AP-01 migrations deferred; #215 PARK pending D-09; #216 KEEP DRAFT pending exact-base and browser acceptance.
- Since G252, the main-only commits are documentation/control synchronization. The application-source baseline remains `f70a8094ca0e18c2755ce65b504c9c53c90cd872`; no runtime/source module changed. Test-only fixture corrections are recorded separately and have not been executed.
- No branch was created, moved, rebased, force-pushed, merged or deleted. No PR was merged. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance was run. Subsequent SYNC-07 documentation-only commits are outside this comparison snapshot.

## Current-main synchronization exit snapshot (2026-12-25)

**Current main at G253 review snapshot:** `72e5ef21f75249964b3e4886cd75f3002c5bab97`. The complete G252 branch census is reused: 243 branch refs and 206 PR records (3 OPEN / 139 MERGED / 64 CLOSED_UNMERGED). Current PR metadata confirms the same three open candidates: #213, #215 and #216.

- Current comparisons against main: #213 70 ahead / 100 behind / 58 changed paths; #215 1 ahead / 100 behind / 8 changed paths; #216 8 ahead / 100 behind / 2 changed paths. All remain OPEN / DRAFT / diverged. No mergeability is inferred.
- Dispositions remain #213 KEEP DRAFT / REWORK-SPLIT as the sole AP-01 review surface; #215 PARK pending D-09; #216 KEEP DRAFT pending exact-base and browser acceptance. Closed-unmerged donor refs and backup refs remain preserved under the G245/G252 dispositions.
- The main-side commit movement since G252 is documentation/control synchronization plus the two already-recorded test-only fixture corrections; no application runtime/source module changed. All current source/test acceptance claims remain NOT RUN.
- No branch was created, moved, rebased, force-pushed, merged or deleted. No PR was merged. The G252 complete census remains the source for the full 243-ref list; no duplicate inventory was created.

## G254 — SYNC-07 final live branch and PR census (2026-12-25)

**Comparison snapshot:** main `821ba30b18b2d4e00f4f783c3debec10d00df98f`. Live branch pagination returned 243 refs (100 + 100 + 43); the inventory has 243 rows. Every current branch name is present, no stale names exist, and the only SHA-prefix mismatch is `main`; all 242 non-main branch heads match the inventory.

Live PR pagination returned 206 records: 3 OPEN / 139 MERGED / 64 CLOSED-UNMERGED. The only open PRs remain #213, #215 and #216; all are Draft and unmerged.

- #213 head `413aeeca7bc896b12c6742e08c098a9ac8fed17b`, declared base `4d666795a8f7e5f30d638d5cd88f313d6a11149b`: 70 ahead / 114 behind / 58 changed paths; OPEN / DRAFT / diverged.
- #215 head `ae90513dbd09026f2fe93b0e625da2b9ce878ec9`, declared base `f70a8094ca0e18c2755ce65b504c9c53c90cd872`: 1 ahead / 114 behind / 8 changed paths; OPEN / DRAFT / diverged.
- #216 head `77852b82781767c633c14209470b513eac8a6665`, declared base `f70a8094ca0e18c2755ce65b504c9c53c90cd872`: 8 ahead / 114 behind / 2 changed paths; OPEN / DRAFT / diverged.
- No mergeability is inferred. Keep #213 KEEP DRAFT / REWORK-SPLIT with AP-01 deferred, #215 PARK pending D-09, and #216 KEEP DRAFT pending exact-base and browser acceptance.

**Preservation boundary:** all 243 refs are classified; no branch or PR was created, moved, rebased, force-pushed, merged, closed or deleted. Closed-unmerged donor refs and backup refs remain preserved. No tests, Actions, PostgreSQL, SQL, runtime, browser or deployment acceptance was run. This inventory update advances main after the pinned G254 snapshot.

## G255 — D-05 source remediation branch/PR refresh (2026-12-25)

**Main snapshot:** `50f9e6d4a81af2b36d3d5bd703442ec271c117de`. This advances the G254 snapshot `821ba30b18b2d4e00f4f783c3debec10d00df98f` by the D-05 lead-read source and focused-test commits plus documentation updates. Branch census remains 243 refs; no non-main branch SHA changed.

Current open PR comparisons at G255 main: #213 70 ahead / 118 behind / 58 paths; #215 1 / 118 / 8; #216 8 / 118 / 2. All remain OPEN / DRAFT / UNMERGED / diverged / mergeable=false.

- D-05 lead-read named-action enforcement is now in main. PR #213's corresponding lead-read hunk is redundant; retain #213 as KEEP DRAFT / REWORK-SPLIT for AP-01 and other candidate content. Do not merge the whole PR.
- #215 remains PARK pending D-09 interaction-history visibility. #216 remains KEEP DRAFT pending exact-base reconciliation and browser acceptance.
- No branch, PR, tag or release was created, moved, rebased, force-pushed, merged, closed or deleted. All donor and backup refs remain preserved.


## G256 — owner-authorized source remediation branch/PR refresh (2026-12-25)

**Main snapshot:** `fddd19701a41068b49a26817a152bf54bed7c2a2`. Live branch census remains 243 refs; no non-main branch SHA changed. PR census remains 206 records (3 OPEN / 139 MERGED / 64 CLOSED_UNMERGED).

Current open PR comparisons against G256 main: #213 70 ahead / 184 behind / 58 changed paths; #215 1 ahead / 184 behind / 8 changed paths; #216 8 ahead / 184 behind / 2 changed paths. All remain OPEN / DRAFT / UNMERGED / diverged. No merge is authorized by metadata.

- #213 remains KEEP DRAFT / REWORK-SPLIT; its D-05 lead-read hunk is redundant with main. Keep AP-01 deferred and do not merge the full PR.
- #215 remains PARK pending D-09 owner decision.
- #216 remains OPEN / DRAFT as donor provenance only. Its manager reassignment UI behavior was ported into main as a bounded source change; do not merge the PR. Browser/HTTP acceptance remains pending.
- No branch, PR, tag or release was created, moved, rebased, force-pushed, merged, closed or deleted. Closed-unmerged donor refs and backup refs remain preserved.
- No tests, Actions, PostgreSQL, SQL execution, migrations, runtime, browser or deployment acceptance was run. Gate A remains A-01–A-49 NOT RUN.


## G258 — live branch and open-PR reconciliation (2026-12-25)

- Current main snapshot: `c6ef58d57b23cad9da498759f5e6de2fd9e210c9`. Live branch API census: 243 refs total (main + 242 non-main). This is a count refresh; no refs were changed.
- Compared with current main: #213 is 70 ahead / 199 behind / 58 changed paths; #215 is 1 ahead / 199 behind / 8 changed paths; #216 is 8 ahead / 199 behind / 2 changed paths. All three are OPEN / DRAFT / UNMERGED. Heads: #213 `413aeeca7bc896b12c6742e08c098a9ac8fed17b`; #215 `ae90513dbd09026f2fe93b0e625da2b9ce878ec9`; #216 `77852b82781767c633c14209470b513eac8a6665`.
- #213 remains KEEP DRAFT / REWORK-SPLIT; #215 remains PARK pending D-09; #216 remains KEEP DRAFT as donor provenance only. Its manager reassignment UI behavior is already on main; do not merge the donor PR.
- All 15 commits from G257's pre-documentation snapshot `fddd19701a41068b49a26817a152bf54bed7c2a2` to current main are documentation-only. No application source, tests, SQL/migrations, package files or workflows changed.
- No branch, PR, tag or release was created, moved, rebased, force-pushed, merged, closed or deleted. Gate A remains A-01–A-49 NOT RUN; no tests/Actions/runtime/browser acceptance was performed.


## G259 — exact-main PR comparison refresh (2026-12-25)

- Exact comparison base: `7ecca571854b78b793269d9bb178f3c0b55fa7ec`. The G258→G259 comparison refresh covers ten documentation-only commits; no source/test delta occurred.
- PR #213: 70 ahead / 209 behind / 58 paths. PR #215: 1 ahead / 209 behind / 8 paths. PR #216: 8 ahead / 209 behind / 2 paths. All three remain OPEN / DRAFT / UNMERGED.
- Preserve dispositions: #213 KEEP DRAFT / REWORK-SPLIT; #215 PARK pending D-09; #216 KEEP DRAFT as donor provenance only. Recompute comparisons against exact current main before any future merge decision.


## G260 — newly surfaced feature/mvp-local-agent-provisioning (2026-12-25)

- Live census at G260 start: 244 refs total (main + 243 non-main). One current ref was not represented by the prior inventory: `feature/mvp-local-agent-provisioning`, head `54ba391753cb38a9afc2cc13604069f20a11ff1f`.
- The branch is PR #218 head. PR #218 is OPEN / DRAFT / UNMERGED, 13 ahead / 0 behind / 6 changed paths against G260 main `f686ed53d0138931e0cf74c9ff3b7bbf9ee096a0`.
- Scope: local agent provisioning CLI, employee credential repository policy context, employee credential tests, package script, and PostgreSQL acceptance fixture/migration sequence corrections. No changes were made to this branch.
- Disposition: KEEP DRAFT / MVP-CANDIDATE / VALIDATION REQUIRED. D-03's native employee-account model is OWNER-DECIDED; login identifier, initial provisioning, activation/reset delivery, MFA and remaining operational lifecycle details remain open. PR description says end-to-end provisioning acceptance has not passed. Do not merge, close or delete pending owner decision and isolated local DB workflow validation.
- The PR description reports CI overall failure, Local Admin acceptance failures and package-lock integrity failure; it separately claims Event Core PostgreSQL acceptance and Argon2id runtime checks passed on Node 22/24/26. These are recorded as PR-reported claims, not independently rerun evidence.
- Existing dispositions unchanged: #213 KEEP DRAFT / REWORK-SPLIT; #215 PARK pending D-09; #216 KEEP DRAFT as donor provenance only. No branch or PR was modified.

# PR #1–#151 Preservation & Integration Register

**Date:** 2026-12-13  
**Repository:** `nivsuvorov-wq/Agency`  
**Purpose:** Preserve every recoverable change from the PR history and integrate verified, non-duplicate work into `main` without loss.

> **CURRENT STATUS NOTICE (2026-12-15):** This register is historical evidence; the PR #145 and #151 rows below have been corrected to live GitHub status. PR #145 is CLOSED / MERGED into `feature/local-admin-task-status-actions` (1,527 commits, 160 changed files; base `3563e70c7eecfca8e4adaacbe2cc049fbcdc1a1a`; head `27124329e1b2cd1e0f994f1a0991fbcebb117a45`; merge commit `6942d8a799cf8239c103b4f951b240ebb8510f81`). Its head and merge commit are ancestors of current main; this was a merge into its declared feature-branch base, not a direct merge into main. PR #151 is CLOSED / UNMERGED (717 commits, 141 changed files; base `27124329e1b2cd1e0f994f1a0991fbcebb117a45`; head `1fa2084685d6b5cb7eb2436139e1cf3542be9880`). Its head is also an ancestor of current main through later integrations. PR state, commit ancestry and surviving tree content are separate questions. For PR #151, 71 head-tree paths are absent from current main (45 SQL paths preserved under `sql/deferred/pr151/`, 25 research documents absent from current docs/, and one archive ZIP), while 86 shared paths have changed blobs. The semantic replacement and path-provenance map is in `REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §§9.2–9.7 and §13; the corrected PR #145 map is `KEY_OS_PR145_PHASE_A_EXTRACTION_MAP_2026-12-13.md` §9. Do not treat the historical narrative below as live PR status and do not wholesale merge, restore or delete either donor branch.

## Executive status

GitHub PR search returned **141 PR records** with numbers at or below 151. Numbers not returned as PRs: **32, 33, 34, 45, 46, 47, 48, 49, 50, 128**. These are not presumed deleted work; they may be unused numbers or unavailable to the search result and must be reconciled against repository refs/issues before declaring the range complete.

- Reported merged PRs: 94
- Open PRs: 17
- Closed but not merged: 30
- Draft PRs (some overlap with closed/open): 43

**Important:** GitHub's `merged=true` only means merged into the PR's declared base branch. It does not mean the changes are in `main`. PR #131 is the confirmed example: its base was `integration/mvp-code-2026-12-13`, not `main`.

## Safety and integration principles

1. Preserve original PR branches and commits; do not delete branches as cleanup.
2. Do not equate PR number order with integration order.
3. For each PR, verify whether its patch/content is already present in `main`, present only in an intermediate branch, superseded by a later PR, or still unique.
4. Integrate unique changes in dependency order, not by blindly merging every branch.
5. Keep experiments and superseded alternatives recoverable; record why they were not selected.
6. Runtime changes require relevant CI and tests. A documentation merge is not proof of runtime readiness.
7. Do not force-push, reset, or replace `main`.
8. Keep the existing pre-integration backup refs. Create a separate integration branch from current `main`.

## Critical discoveries

- PR #131 is merged into `integration/mvp-code-2026-12-13`; it is not shown as merged into `main`.
- PRs #137–#145 form a dependency chain with each PR based on the previous feature branch. Integrate or cherry-pick only after reviewing the cumulative diff and its relationship to #131.
- PR #145 reports 1,527 commits; this is a strong signal to inspect its branch ancestry and patch scope rather than merge wholesale.
- PRs #146–#149 are closed, unmerged alternative workflow-step implementations. PR #150 is another final variant and #151 is a larger integrated workflow candidate. Compare all variants; do not import all competing implementations.
- PR #135 (exact-decimal money inputs) has previously reported failed CI. It is not safe to merge until failures are diagnosed and fixed.
- Closed, unmerged PRs are not discarded: some may contain tests, security hardening or design decisions later superseded by merged PRs. Their unique value must be assessed.

## PR inventory

| PR | Title | GitHub status | Base | Head | Commits |
|---|---|---|---|---|---|
| #1 | Chore/repository foundation 2026 10 31 | closed / merged | `main` | `chore/repository-foundation-2026-10-31` | 8 |
| #2 | chore: organize KEY OS repository and document current status | closed / merged | `main` | `chore/key-os-repository-organization-2026-10-31` | 6 |
| #3 | architecture: canonical KEY OS data model and GitHub Actions acceptance plan | closed / draft | `main` | `architecture/canonical-data-model-and-ci-2026-10-31` | 12 |
| #4 | ci: add KEY OS candidate checks and PostgreSQL 16 acceptance | closed / merged | `main` | `ci/key-os-postgres16-acceptance-2026-10-31` | 46 |
| #5 | source: import normalized KEY OS candidate and PostgreSQL fixes | closed / merged | `ci/key-os-postgres16-acceptance-2026-10-31` | `source/import-normalized-candidate-2026-10-31` | 16 |
| #6 | architecture: add canonical KEY OS data model and decision drafts | closed / merged | `main` | `architecture/canonical-data-model-drafts-2026-10-31` | 3 |
| #7 | ci: consolidate KEY OS checks into pinned source-tree workflow | closed / merged | `main` | `chore/ci-consolidation-2026-10-31` | 22 |
| #8 | architecture: map canonical domain and harden voice proxy boundary | closed / draft | `source/import-normalized-candidate-2026-10-31` | `architecture/canonical-source-mapping-2026-10-31` | 28 |
| #9 | architecture: canonical source mapping and voice proxy guard | closed / draft | `main` | `architecture/canonical-source-mapping-main-2026-10-31` | 26 |
| #10 | security: harden voice proxy binding and refresh KEY OS candidate | closed / merged | `main` | `security/voice-proxy-boundary-2026-10-31` | 32 |
| #11 | docs: refresh KEY OS architecture provenance and repository status | closed / draft | `main` | `architecture/repository-status-and-audit-refresh-2026-10-31` | 3 |
| #12 | audit: Event Core relational integrity gaps and acceptance plan | closed / draft | `main` | `audit/event-core-relational-integrity-2026-10-31` | 1 |
| #13 | test: expand KEY OS tenant isolation PostgreSQL acceptance | closed / draft | `main` | `test/tenant-isolation-acceptance-2026-10-31` | 18 |
| #14 | test: verify pagination cursor scope across agents and organizations | closed / draft | `test/tenant-isolation-acceptance-2026-10-31` | `test/pagination-scope-acceptance-2026-10-31` | 12 |
| #15 | fix: enforce Event Core relational integrity at PostgreSQL boundary | closed / merged | `main` | `fix/event-core-relational-integrity-2026-10-31` | 4 |
| #16 | Record owner decision: one agency and one legal entity | closed / merged | `main` | `docs/single-agency-single-legal-entity-decision-2026-10-31` | 1 |
| #17 | Define buyer operations and single-agency KEY OS CRM contract | closed / merged | `main` | `docs/buyer-operations-process-v0-1` | 27 |
| #18 | Add files via upload | closed / merged | `main` | `nivsuvorov-wq-patch-1` | 1 |
| #19 | Draft session schema and resolver spike | closed / draft | `main` | `spike/opaque-session-proof` | 2 |
| #20 | Session validation spike | closed / draft | `main` | `spike/opaque-session-proof-tests` | 5 |
| #21 | Session resolver isolated CI | closed / draft | `main` | `spike/opaque-session-proof-ci` | 8 |
| #22 | Add PostgreSQL session and trusted-principal proof | closed | `main` | `spike/opaque-session-proof-v2` | 22 |
| #23 | Draft KEY OS role and record-scope authorization matrix | closed / merged | `main` | `docs/authorization-matrix-draft-v0-1` | 12 |
| #24 | Distinguish auth dependency outages from invalid sessions | closed / draft | `spike/opaque-session-proof-v2` | `fix/auth-store-outage-status-v1` | 15 |
| #25 | Add PostgreSQL acceptance for two-agent lead isolation | closed / draft | `fix/auth-store-outage-status-v1` | `test/lead-scope-postgres-acceptance-v1` | 9 |
| #26 | docs: high-performance real estate agency operating model | open / draft | `main` | `docs/high-performance-agency-operating-model-v1` | 24 |
| #27 | docs: align KEY OS architecture with single-agency decision | closed / merged | `main` | `architecture/align-single-agency-boundary-v1` | 30 |
| #28 | docs: define audited lead assignment command contract | closed / merged | `main` | `design/lead-assignment-command-contract-v0-1` | 18 |
| #29 | feat: add manager-wide read scope for agency leads | closed / draft | `test/lead-scope-postgres-acceptance-v1` | `feat/manager-lead-read-scope-v1` | 16 |
| #30 | fix: write CRM interaction and task audit events atomically | closed / draft | `test/lead-scope-postgres-acceptance-v1` | `fix/crm-interaction-audit-atomicity-v1` | 67 |
| #31 | docs: align canonical architecture with single-agency boundary | closed / draft | `main` | `docs/align-single-agency-architecture-v1` | 13 |
| #35 | fix: enforce owner-approved task visibility | closed / merged | `main` | `fix/task-visibility-owner-rule-2026-10-31` | 11 |
| #36 | test: add isolated PostgreSQL opaque-session proof | closed / merged | `main` | `integration/opaque-session-proof-2026-10-31` | 10 |
| #37 | feat: add manager-wide lead read and distinguish auth outages | closed / merged | `main` | `integration/manager-lead-read-auth-2026-10-31` | 21 |
| #38 | fix: make CRM interaction, task and audit writes atomic | closed / merged | `main` | `integration/crm-interaction-audit-2026-10-31` | 9 |
| #39 | docs: reconcile task visibility status with merged baseline | closed / merged | `main` | `docs/reconcile-task-visibility-status-2026-10-31` | 3 |
| #40 | docs: reconcile buyer CRM implementation gap report | closed / draft | `main` | `docs/reconcile-buyer-crm-gap-report-2026-10-31` | 2 |
| #41 | docs: reconcile approved KEY OS policies with candidate implementation | closed / draft | `main` | `docs/finalize-policy-records-2026-10-31` | 5 |
| #42 | docs: approve Event Core as canonical CRM backend | closed / draft | `main` | `docs/approve-event-core-as-canonical-crm-backend` | 4 |
| #43 | docs: reconcile CRM architecture, permissions and identity evaluation | open / draft | `main` | `docs/identity-session-contract-d03-d04` | 134 |
| #44 | docs: design contact identity collision review workflow | closed / draft | `main` | `docs/contact-identity-review-design` | 2 |
| #51 | feat: prototype transactional lead assignment and task handoff | closed / draft | `main` | `feat/key-os-lead-assignment-command-spike-2026-10-31` | 3 |
| #52 | feat: prototype collision-safe contact intake and review cases | closed / draft | `main` | `feat/key-os-contact-identity-review-spike-2026-10-31` | 1 |
| #53 | docs: reconcile KEY OS backend ownership decision | closed / merged | `main` | `docs/reconcile-d01-owner-decision-2026-10-31` | 6 |
| #54 | feat: add read-only legacy contact identity preflight | closed / merged | `main` | `feat/key-os-contact-identity-preflight-2026-10-31` | 2 |
| #55 | test: integrate contact identity and proposed CRM ownership lock | closed / merged | `main` | `feat/key-os-first-crm-cycle-integration-audit-2026-10-31` | 6 |
| #56 | docs: decide native employee authentication model | closed / merged | `main` | `docs/decide-native-employee-auth-2026-10-31` | 5 |
| #57 | ci: validate canonical KEY OS candidate on Node 22, 24 and 26 | closed / merged | `main` | `ci/node-compatibility-matrix-2026-11-01` | 2 |
| #58 | docs: record Node 22/24/26 CI matrix results | closed / merged | `main` | `docs/record-node-ci-matrix-2026-11-01` | 1 |
| #59 | security: bound voice transcription provider responses | closed / merged | `main` | `security/voice-response-bounds-2026-11-01` | 6 |
| #60 | docs: record voice response hardening and main CI acceptance | closed / merged | `main` | `docs/record-voice-hardening-2026-11-01` | 1 |
| #61 | test: remove forced process exit from Event Core suites | closed / merged | `main` | `test/remove-forced-exit-2026-11-01` | 3 |
| #62 | docs: record natural test shutdown acceptance | closed / merged | `main` | `docs/record-natural-test-shutdown-2026-11-01` | 1 |
| #63 | docs: update current source snapshot checksum | closed / merged | `main` | `docs/update-current-source-zip-hash-2026-11-01` | 1 |
| #64 | docs: add KEY OS MVP readiness and code health audit | closed / merged | `main` | `audit/key-os-mvp-readiness-2026-11-01` | 2 |
| #65 | docs: reconcile candidate snapshot and CRM integration status | closed / merged | `main` | `docs-status-refresh-2026-11-01` | 4 |
| #66 | chore: align candidate Node engine requirements with CI | closed / merged | `main` | `chore/node22-engine-support-2026-11-01` | 7 |
| #67 | docs: clarify owner-approved manager lead-read scope | closed / merged | `main` | `docs/clarify-manager-lead-scope-2026-11-01` | 1 |
| #68 | docs: refresh verification after Node 22 alignment | closed / merged | `main` | `docs/refresh-node22-verification-2026-11-01` | 4 |
| #69 | fix: enforce current lead ownership for CRM interaction writes | closed / merged | `main` | `fix/crm-interaction-lead-owner-lock-2026-11-01` | 4 |
| #70 | docs: D-04 trusted principal boundary proposal | open / draft | `main` | `docs/d04-trusted-principal-contract-2026-11-01` | 1 |
| #71 | fix: enforce explicit CRM action and task transition policy | closed / merged | `main` | `fix/crm-http-explicit-action-authorization-2026-11-01` | 1 |
| #72 | docs: establish working agreement and business-first delivery priority | closed / merged | `main` | `docs/working-agreement-operating-priority-2026-11-01` | 1 |
| #73 | docs: draft agency operating process architecture | open / draft | `main` | `docs/agency-operating-process-architecture-draft-2026-11-01` | 2 |
| #74 | Add files via upload | closed / merged | `main` | `nivsuvorov-wq-patch-2` | 1 |
| #75 | Add files via upload | closed / merged | `main` | `nivsuvorov-wq-patch-3` | 1 |
| #76 | Add files via upload | closed / merged | `main` | `nivsuvorov-wq-patch-4` | 1 |
| #77 | docs: organize agency knowledge base and record compensation rules | closed | `main` | `docs/business-knowledge-base-2026-11-01` | 9 |
| #78 | docs: structure main repository and audit legacy materials | closed / merged | `main` | `docs/main-repository-structure-audit-2026-11-01` | 2 |
| #79 | docs(finance): integrate approved agent compensation policy | closed / merged | `main` | `docs/integrate-agent-compensation-policy` | 2 |
| #80 | docs: add KEY project context and decision passport | closed / merged | `main` | `docs/key-context-passport` | 4 |
| #81 | Define KEY's minimum deal and cash register | closed | `main` | `finance/minimum-deal-cash-register` | 3 |
| #82 | docs: establish session context and technical PR integration map | closed / merged | `main` | `docs/engineering-session-context-and-pr-queue-2026-11-01` | 3 |
| #83 | docs: establish session context and technical PR integration map | closed / merged | `main` | `docs/engineering-session-context-and-pr-queue-v2-2026-11-01` | 1 |
| #84 | fix: validate mutation request integrity before action authorization | closed / merged | `main` | `fix/crm-request-integrity-before-action-2026-11-01` | 2 |
| #85 | test: guard CRM routes from premature server mounting | closed / merged | `main` | `test/crm-routes-remain-unmounted-2026-11-01` | 1 |
| #86 | docs: consolidate working context and refresh KEY OS PR route | closed / merged | `main` | `docs/refresh-key-os-context-and-pr-map-2026-11-01` | 2 |
| #87 | test: verify CRM routes remain absent at actual HTTP boundary | closed / merged | `main` | `test/actual-http-crm-route-absence-2026-11-01` | 2 |
| #88 | docs: record current D-04 source audit and integration route | closed / merged | `main` | `docs/refresh-key-os-current-state-2026-11-01` | 1 |
| #89 | docs: record approved KEY OS security and first-slice permission policy | closed / merged | `main` | `docs/approved-d03-d04-d05-policy-2026-11-01` | 6 |
| #90 | security: implement approved first-slice principal and request policy primitives | closed / merged | `main` | `security/approved-session-principal-policy-2026-11-01` | 18 |
| #91 | docs: reconcile KEY OS security decisions and implementation status | closed / merged | `main` | `docs/update-security-policy-implementation-status-2026-11-01` | 5 |
| #92 | security: add actual HTTP acceptance for approved CRM boundary | closed / merged | `main` | `security/testable-crm-http-boundary-2026-11-01` | 6 |
| #93 | security: unify task status and handoff concurrency version | closed / merged | `main` | `security/shared-task-version-status-transition-2026-11-01` | 11 |
| #94 | docs: update KEY OS status after HTTP and task-version acceptance | closed / merged | `main` | `docs/keyos-status-after-http-and-task-version-acceptance-2026-11-01` | 5 |
| #95 | docs: rebase and refine minimum deal and cash register specification | closed / merged | `main` | `finance/minimum-deal-cash-register-rebased-2026-11-01` | 4 |
| #96 | finance: establish CFO Cockpit as the financial dashboard workstream | closed / merged | `main` | `finance/cfo-cockpit-foundation-2026-11-01` | 3 |
| #97 | finance: add tested CFO Cockpit calculation kernel v0.1 | closed / merged | `main` | `finance/cfo-cockpit-kernel-2026-11-01` | 13 |
| #98 | CFO Cockpit: separate demo metrics from verified finance | closed / draft | `main` | `cfo-cockpit/demo-data-and-finance-labels-2026-11-01` | 10 |
| #99 | Finance kernel: isolate agent calculations and block unallocated movements | closed / merged | `main` | `finance/cfo-kernel-agent-isolation-and-unallocated-gates-2026-11-01` | 10 |
| #100 | CFO Cockpit: add expense obligation ledger | closed / merged | `main` | `finance/cfo-expense-ledger-v01-2026-11-01` | 10 |
| #101 | CFO Cockpit: formalize register contract and adapters | closed / merged | `main` | `finance/cfo-register-adapters-contract-2026-11-01` | 19 |
| #102 | chore(finance): create isolated CFO Cockpit working copy | closed / merged | `main` | `finance/cfo-cockpit-working-copy-2026-11-01` | 4 |
| #103 | feat(finance): add canonical CFO Cockpit view model | closed / merged | `main` | `finance/cfo-cockpit-view-model-2026-11-01` | 7 |
| #104 | fix(finance): label legacy CFO metrics as demo-only | closed / merged | `main` | `finance/cfo-cockpit-demo-metric-labels-2026-11-01` | 5 |
| #105 | feat(finance): embed register-backed panel in CFO Cockpit | closed / merged | `main` | `finance/cfo-cockpit-register-status-panel-2026-11-01` | 4 |
| #106 | chore(finance): clean CFO Cockpit CI coverage | closed / merged | `main` | `finance/cfo-cockpit-ci-paths-cleanup-2026-11-01` | 3 |
| #107 | docs(finance): update CFO Cockpit implementation status | closed / merged | `main` | `finance/cfo-cockpit-spec-status-update-2026-11-01` | 5 |
| #108 | fix(finance): enforce CFO register identity and link integrity | closed / merged | `main` | `finance/cfo-cockpit-register-integrity-2026-11-01` | 4 |
| #109 | docs(finance): sync CFO register integrity status | closed / merged | `main` | `docs/cfo-register-integrity-status-2026-11-01` | 2 |
| #110 | feat(finance): add versioned CFO register snapshot validator | closed / merged | `main` | `finance/cfo-register-snapshot-v1-2026-11-01` | 11 |
| #111 | docs(finance): record CFO snapshot v1 and 60 passing tests | closed / merged | `main` | `docs/cfo-snapshot-v1-status-2026-11-01` | 2 |
| #112 | fix(finance): distinguish missing CFO data from zero | closed / merged | `main` | `finance/cfo-no-data-states-2026-11-01` | 3 |
| #113 | docs(finance): sync CFO no-data safeguards and 62 tests | closed / merged | `main` | `docs/cfo-no-data-status-2026-11-01` | 2 |
| #114 | fix(finance): warn about incomplete CFO register snapshots | closed / merged | `main` | `finance/cfo-period-completeness-warning-2026-11-01` | 2 |
| #115 | docs(finance): draft CFO data-source architecture decision | closed / merged | `main` | `docs/cfo-data-source-decision-draft-2026-11-01` | 3 |
| #116 | docs(architecture): approve unified CRM and finance domain | closed / merged | `main` | `feat/key-os-unified-finance-domain-2026-11-01` | 3 |
| #117 | docs(crm): propose canonical deal entity for finance integration | closed / merged | `main` | `docs/key-os-crm-deal-contract-2026-11-01` | 1 |
| #118 | feat(crm): add canonical booking entity in Event Core | closed / merged | `main` | `feat/key-os-deal-entity-migration-011-2026-11-01` | 8 |
| #119 | feat(crm): add guarded canonical deal creation command | closed / merged | `main` | `feat/key-os-deal-command-repository-2026-11-01` | 5 |
| #120 | feat(finance): add Finance domain to canonical Event Core | closed / merged | `main` | `feat/key-os-finance-core-migration-012-2026-11-01` | 13 |
| #121 | feat(finance): add guarded Event Core Finance write commands | closed / merged | `main` | `feat/key-os-finance-commands-2026-11-01` | 7 |
| #122 | feat(finance): add authorized Event Core Finance read models | closed / merged | `main` | `feat/key-os-finance-read-model-2026-11-01` | 6 |
| #123 | docs(key-os): align Finance status and CFO roadmap with Event Core | closed / merged | `main` | `docs/key-os-finance-integration-status-2026-11-01` | 3 |
| #124 | feat(auth): add canonical Event Core opaque session persistence | closed / merged | `main` | `feat/key-os-session-store-2026-11-01` | 10 |
| #125 | feat(auth): add guarded employee provisioning and credential lifecycle | closed / merged | `main` | `feat/key-os-employee-credentials-2026-11-01` | 21 |
| #126 | docs(auth): record employee authentication foundation and remaining gates | closed / merged | `main` | `docs/key-os-employee-auth-status-2026-11-01` | 1 |
| #127 | docs(infra): KEY OS Infrastructure Design v1 | open / draft | `main` | `infra/infrastructure-design-v1` | 9 |
| #129 | docs(security): select Node Argon2id adapter for Event Core | open / draft | `main` | `security/argon2id-package-selection-2026-11-01` | 1 |
| #130 | feat(auth): add fail-closed employee login service | closed / draft | `main` | `auth/employee-login-service-2026-11-01` | 18 |
| #131 | feat(key-os): compose auth, CRM and assignment candidates | closed / merged | `integration/mvp-code-2026-12-13` | `auth/argon2id-runtime-2026-11-01` | 103 |
| #132 | docs(key-os): introduce product guardrails and repository instructions | closed / merged | `main` | `docs/key-os-product-guardrails-2026-11-01` | 6 |
| #133 | docs(finance): define agency model and reconcile CFO roadmap | closed / merged | `main` | `docs/finance-model-roadmap-correction-2026-11-01` | 3 |
| #134 | docs(finance): align model with approved compensation and evidence pack | closed / merged | `main` | `docs/finance-model-evidence-alignment-2026-11-01` | 3 |
| #135 | fix(finance): enforce exact decimal money inputs | open | `main` | `finance/rub-decimal-contract-2026-11-01` | 21 |
| #136 | docs(audit): map reusable KEY OS MVP foundations | closed / merged | `main` | `docs/mvp-reuse-map-2026-12-09` | 3 |
| #137 | feat(crm): mount first-slice auth and CRM runtime | closed / merged | `integration/mvp-code-2026-12-13` | `feature/crm-interaction-http-vertical-slice` | 25 |
| #138 | feat(auth): add owner-only first manager bootstrap | open / draft | `feature/crm-interaction-http-vertical-slice` | `feature/owner-first-manager-bootstrap` | 15 |
| #139 | Implement employee TOTP enrollment and login challenge flow | open / draft | `feature/owner-first-manager-bootstrap` | `feature/employee-mfa-enrollment-login` | 71 |
| #140 | Add Local Admin login and MFA enrollment UI | open / draft | `feature/employee-mfa-enrollment-login` | `feature/local-admin-auth-mfa-ui` | 19 |
| #141 | Local Admin: authenticated CRM API bridge | open / draft | `feature/local-admin-auth-mfa-ui` | `feature/local-admin-crm-api-bridge` | 5 |
| #142 | Local Admin: authenticated CRM workspace | open / draft | `feature/local-admin-crm-api-bridge` | `feature/local-admin-crm-workspace` | 11 |
| #143 | Manager lead intake and initial agent assignment | open / draft | `feature/local-admin-crm-workspace` | `feature/local-admin-lead-intake-assignment-ui` | 58 |
| #144 | Local Admin: assigned task completion and cancellation | open / draft | `feature/local-admin-lead-intake-assignment-ui` | `feature/local-admin-task-status-actions` | 4 |
| #145 | feat(crm-ui): add Twenty-inspired workspace views foundation | closed / merged into base branch | `feature/local-admin-task-status-actions` | `feature/key-os-twenty-workspace-foundation` | 1527 |
| #146 | KEY OS: lease-fenced workflow step persistence | closed / draft | `feature/key-os-twenty-workspace-foundation` | `feature/key-os-workflow-execution-steps` | 16 |
| #147 | KEY OS: lease-fenced workflow step persistence | closed / draft | `feature/key-os-twenty-workspace-foundation` | `feature/key-os-workflow-execution-steps-v2` | 10 |
| #148 | KEY OS: lease-fenced workflow step persistence | closed / draft | `feature/key-os-twenty-workspace-foundation` | `feature/key-os-workflow-execution-steps-v3` | 14 |
| #149 | KEY OS: lease-fenced workflow step persistence | closed / draft | `feature/key-os-twenty-workspace-foundation` | `feature/key-os-workflow-step-persistence` | 21 |
| #150 | KEY OS: lease-fenced workflow step persistence | open / draft | `feature/key-os-twenty-workspace-foundation` | `feature/key-os-workflow-step-persistence-final` | 11 |
| #151 | KEY OS: workflow execution, durable effects and signed provider reconciliation | closed / unmerged | `feature/key-os-twenty-workspace-foundation` | `feature/key-os-workflow-steps-integrated` | 717 |

## PR numbers not returned by the repository PR listing

- #32: no PR record returned by the current listing. Verify whether an issue, deleted/renumbered PR, or no PR exists before treating it as missing work.
- #33: no PR record returned by the current listing. Verify whether an issue, deleted/renumbered PR, or no PR exists before treating it as missing work.
- #34: no PR record returned by the current listing. Verify whether an issue, deleted/renumbered PR, or no PR exists before treating it as missing work.
- #45: no PR record returned by the current listing. Verify whether an issue, deleted/renumbered PR, or no PR exists before treating it as missing work.
- #46: no PR record returned by the current listing. Verify whether an issue, deleted/renumbered PR, or no PR exists before treating it as missing work.
- #47: no PR record returned by the current listing. Verify whether an issue, deleted/renumbered PR, or no PR exists before treating it as missing work.
- #48: no PR record returned by the current listing. Verify whether an issue, deleted/renumbered PR, or no PR exists before treating it as missing work.
- #49: no PR record returned by the current listing. Verify whether an issue, deleted/renumbered PR, or no PR exists before treating it as missing work.
- #50: no PR record returned by the current listing. Verify whether an issue, deleted/renumbered PR, or no PR exists before treating it as missing work.
- #128: no PR record returned by the current listing. Verify whether an issue, deleted/renumbered PR, or no PR exists before treating it as missing work.

## Required disposition for every PR

Assign exactly one final disposition, with evidence:

- `IN_MAIN` — content is verified in current `main`.
- `INTEGRATE` — unique, relevant change not yet in `main`; integrate after dependencies and checks.
- `PARTIAL` — selected files/commits only; remainder is duplicate, obsolete or out of MVP scope.
- `SUPERSEDED` — later PR replaces it; compare unique tests/docs before closing the accounting.
- `ARCHIVE_EXPERIMENT` — retain branch and rationale; not selected for product runtime.
- `BLOCKED` — conflicts, failing checks, unclear provenance or unresolved dependency.
- `NO_PR_RECORD` — number absent from current PR search; continue repository-ref/issue reconciliation.

No PR is considered accounted for merely because it is closed. Every disposition must cite a commit, file path, later PR or retained branch.

## Immediate execution plan

1. Create a dedicated integration branch from current `main`.
2. Reconcile all PR records with current refs and main tree; include PRs #1–#151, including closed/unmerged and draft PRs.
3. Start with foundational Event Core/auth/CRM changes, validating each dependency.
4. Review #131's cumulative integration branch and selectively bring its unique changes into the clean integration branch.
5. Review #137–#145 sequentially, compare their cumulative patches, and avoid re-importing the same changes.
6. Reconcile finance PRs #95–#135; repair #135 failures before integration.
7. Compare workflow alternatives #146–#151 and retain only one validated implementation for MVP; preserve alternatives.
8. Bring in relevant product/architecture documentation and phased roadmap without dragging unrelated branch history.
9. Run full checks on the integration branch, then merge the verified integration result into `main` in controlled increments.

**Current release status:** NOT RELEASE READY. This register is an inventory checkpoint, not proof that every historical PR has been integrated.


## Integration checkpoint update — 2026-12-13

The controlled integration has now moved two clean, main-based runtime packages into `main`:

| Integration PR | Source scope | Result | Main merge commit |
|---|---|---|---|
| [#163](https://github.com/nivsuvorov-wq/Agency/pull/163) | First auth + CRM runtime slice, reconciling #131/#137 | Merged; 53 files (35 added, 18 modified) | `2ae9af9202454729c7fe17d299d456d93033dd69` |
| [#164](https://github.com/nivsuvorov-wq/Agency/pull/164) | Owner bootstrap, complete MFA challenge flow, manager lead intake, Local Admin CRM, reconciling #138–#144 | Merged; 51 files (21 added, 30 modified) | `c01d2d46c0339437d46e44a5a0efdb644898a3cd` |

Both donor lines and original PRs are preserved. Neither donor branch was merged wholesale into main. The import branches were created from current main and contained only the reviewed file-level deltas. No files were deleted.

### Updated disposition for the next groups

- PRs #131 and #137: their unique first-slice auth/CRM foundation is represented in main through #163.
- PRs #138–#144: their unique owner bootstrap, MFA lifecycle, manager intake and Local Admin workflow changes are represented in main through #164.
- PR #145 and PRs #146–#151: still not integrated. Their cumulative Twenty workspace and workflow execution changes require a separate path/dependency reconciliation; do not merge their large divergent branches wholesale.
- PR #135 Finance exact-decimal: bounded source changes are imported via PR #165; its workflow changes remain deferred and the original PR stays open/preserved. The previous failing CI checks remain unverified because Actions quota is exhausted.
- PRs #129/#130 and #146–#151 remain preserved as separate review candidates; no blanket merge is implied by these integration checkpoints.

### Verification status

GitHub Actions monthly quota is exhausted. No CI pass is claimed for #163 or #164. The source packages received static review, but local Node/PostgreSQL acceptance has not been run. Both packages remain internal integration candidates and are not production release approval.

**Current release status remains: NOT RELEASE READY.**


## PR #145–#151 disposition after second integration batch

- **#145 — preserve/defer.** Open Draft, 160 changed paths. Its cumulative branch is 1,836 commits ahead and 47 behind current main (229 changed paths). It spans CRM workspace metadata/views, relations, record pages, background jobs, attachments, calendar, catalogue, buyer matching, deal lifecycle, finance/marketing analytics and workflow engine. Do not merge wholesale.
- **Migration sequencing issue in #145:** duplicate prefixes 020, 021, 022 and 023 each identify two different SQL files. Before any extraction, establish a single explicit migration registry/order and verify all dependencies.
- **#146–#150 — preserve alternatives.** Five overlapping workflow-step persistence drafts, each approximately six files. Do not merge multiple variants; no current product need justifies continuing generic workflow-engine expansion.
- **#151 — preserve/freeze.** Open Draft, 139 changed paths; cumulative branch is 2,530 commits ahead and 47 behind current main (300 changed paths). It contains migrations 045–060, durable workflow effects/reconciliation, attachment scanning, showing and signed-contract additions. The branch's own static audit says no crm.workflow.execute.v1 worker handler, concrete provider adapter or operational KMS integration is connected. Not an operational automation feature and not safe as a wholesale merge.
- Showing/follow-up and signed-contract confirmation remain possible later bounded business slices; generic workflow/control-plane expansion is deferred.

**Current main integration checkpoint:** #163 and #164 are merged as clean, main-based squash commits. PRs #145–#151 remain preserved and unmerged. Continue with targeted direct-main candidates after a separate source review; PR #135's bounded source slice is already integrated through PR #165.

**Release status: NOT RELEASE READY.** No CI pass or local PostgreSQL acceptance is claimed while the Actions quota remains exhausted.


## Additional direct-main Finance checkpoint — PR #165

**PR #165** [integration: enforce exact finance decimal inputs](https://github.com/nivsuvorov-wq/Agency/pull/165) is merged into main at `b8b3470f826c480e7f90895f6d3c64d6a225fc0c`.

This is a clean 8-path import of the bounded changes from PR #135:
- Finance repository commands now reject JavaScript Number for monetary inputs and require decimal strings.
- RUB BigInt/kopeck parser and exact arithmetic primitives plus regression tests are included.
- Finance contract and staged exact-money migration documentation are included.
- CI workflow files from PR #135 were deferred until Actions capacity returns.
- The CFO kernel/adapters/snapshot/UI remain on the old numeric contract; this does not complete Finance migration.

PR #135 and its source branch remain preserved. The merge does not imply the complete Finance system is production-ready.


## Argon2id decision record — PR #166

The single-file engineering decision from PR #129 was preserved and updated through [PR #166](https://github.com/nivsuvorov-wq/Agency/pull/166), merged at `c24492f99304ae8b25d56f116e19c61ef898929e`.

It now records that `argon2@0.45.1` and the adapter are present in the internal Event Core candidate via PR #163, while native runtime acceptance, deployment-image compatibility, resource benchmarking and production approval remain open. PR #129 and its donor branch remain preserved.


## Infrastructure and recovery documentation — PR #167

The four documentation-only files from PR #127 were imported through clean-main PR #167, merged at `04bf505e68ced92e1521cd554804fe867e06d078`:
- Infrastructure Design v1.
- Provider Selection Matrix.
- Disaster Recovery Runbook v1.
- Railway staging readiness audit with a 2026-12-13 source-integration addendum.

These remain drafts. Railway is not approved, proposed RPO/RTO targets are untested, and the recovery runbook has not been exercised. The documents preserve the independent backup/recovery requirement; they do not create an off-platform backup or authorize deployment.


## Infrastructure and recovery docs — PR #167

PR #167 imported the four documentation-only files from PR #127 into main at `04bf505e68ced92e1521cd554804fe867e06d078`. The Railway readiness audit includes a dated addendum for the #163–#165 source integrations. Provider selection remains open, RPO/RTO targets remain untested, and no off-platform backup or restore rehearsal has been performed. These documents are drafts, not operational authorization.


## PR #145 — Phase A extraction map (2026-12-13)

PR #145 remains an open Draft donor; it was **not merged**. Current PR diff: 160 files, +24,617 / −191. Its branch is divergent from current `main` (1,836 commits ahead / 62 behind), so wholesale merge remains prohibited.

A static extraction map is now recorded in [KEY_OS_PR145_PHASE_A_EXTRACTION_MAP_2026-12-13.md](../architecture/KEY_OS_PR145_PHASE_A_EXTRACTION_MAP_2026-12-13.md). The selected Phase A sequence is:
1. canonical real-estate catalogue;
2. buyer requirements, deterministic matching and shortlist;
3. canonical booking/inventory linkage and append-only deal lifecycle;
4. showings/follow-up as a separate subsequent slice, after reconciling PR #151 dependencies;
5. minimal manager cockpit based only on accepted canonical data.

The donor branch contains duplicate migration numbers 020–023: object-field metadata/background-job queue; custom-field values/job scheduler; saved views/relation metadata; real-estate catalogue/record relations. Current main has candidate SQL migrations 001–019. Do not copy donor filenames or renumber in place. The extraction branch must create an explicit, unique migration registry and dependency map. Proposed Phase A-only numbering 020–023 is documented as a proposal, not applied schema.

The Phase A map also records blockers: the catalogue migration's optional `key_object_metadata` insert depends on the generic metadata migration; the booking migration replaces an existing deal audit function and requires trigger review; candidate catalogue/buyer repositories use JavaScript `Number` for monetary fields and must be reconciled with the exact-decimal boundary imported through #165; the donor's full runtime/HTTP/UI replacements must not be copied wholesale.

No PR #145 code or SQL was integrated by this checkpoint. No migrations were applied; no CI, local tests, PostgreSQL, browser acceptance or deployment is claimed. Preserve PR #145 and its branch unchanged.


## PR #145 disposition refresh — 2026-12-13

The follow-up source review supersedes the earlier suggestion to decompose PR #145 as a likely implementation donor. The current Phase A readiness audit and donor implementation master roadmap describe newer implementations in the project's working/source baseline and later donor branches. The exact ancestry of every referenced source slice into current `main` has not yet been proven; SOURCE_PRESENT must not be read as MERGED_TO_MAIN.

**Decision:** PR #145 remains open Draft and preserved for provenance, but no code from it is currently approved for extraction. Do not import its historical migrations 020–044 or its candidate runtime wholesale. The immediate work is path-and-commit ancestry reconciliation between current `main` and later source branches, then acceptance of the selected canonical implementation: migration manifest, Buyer Matching v2 (candidate migration 062), showing/property relation (candidate migration 057), deal lifecycle (candidate migration 061), document register (candidate migration 066), route/scope matrix and browser/PostgreSQL acceptance. Generic workflow engine, scheduler expansion and advanced metadata builder remain deferred.

Detailed capability map and evidence limits are recorded in [the PR #145 Phase A extraction decision](KEY_OS_PR_1_151_FIRST_TECHNICAL_RECONCILIATION_2026-12-13.md#pr-145--phase-a-extraction-and-supersession-decision-2026-12-13). No branch or file was deleted, no PR was closed, and no CI/test success is claimed.


## Current-main correction to historical PR #145/#151 narrative — 2026-12-24

The 2026-12-15 status notice at the top of this register remains the live PR-state reference. Later body sections (including the old “PR #145 remains open Draft” paragraph) are dated historical narrative and must not override that notice or the current Repository Cleanup Inventory.

- PR #145 is CLOSED / MERGED into its declared feature base at `6942d8a799cf8239c103b4f951b240ebb8510f81`; it was later carried into main through PR #170 merge `8e0378f2fd2e69969d521d8608109c8f33f4ebe2`. This was not a direct PR #145 → main merge, and it does not mean all 160 paths or donor migrations became active.
- PR #151 is CLOSED / UNMERGED; its 717-commit head is an ancestor of current main through the four-parent octopus merge `b6681b8cfafb1d1744c2ad120d2dc7727b3cf848`. Its content is selectively present/evolved/deferred, not wholesale integrated.
- Do not conflate the PR #151 Compare API changed-file count (141) with the cumulative branch-head tree inventory. Inventory §13.1G83 lists 23 PR #151 branch-only research documents; the status notice's cumulative head-tree count uses a broader path scope. Preserve both records with their stated scopes rather than silently rewriting one count.
- Use current Repository Cleanup Inventory §§13.1G74, G78 and G83–G82 plus Release Control for live path disposition and chronology. No branch or PR action is authorized by this correction.

Historical PR counts and narrative remain preserved as provenance. No source, SQL, migration, branch, ref, permission, test or data was changed.

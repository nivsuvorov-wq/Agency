# KEY OS PR consolidation register — 2026-12-13

**Purpose:** inventory every pull request currently visible in the repository so we can assemble a usable KEY OS for the first 10-person agency. This is a delivery register, not an architecture audit.

> **CURRENT STATUS NOTICE (2026-12-14):** This file is a historical PR register, not the live status source. Its 158 numbered register entries cover PR #1–#168; PR #169 is documented separately in later appended checkpoints. Those PR #169 checkpoints still describe it as Draft, which is obsolete. Live PR #169 is **MERGED** (2026-12-13) at merge commit `3393409bfffff3ded4cf3df30be507fcc80d8b0a`, from head `52a8a8aac69925eec3ceba792bd2393b139b413c`, with 30 changed files. PR #176 subsequently extended the active migration manifest to 001–025. The PostgreSQL acceptance harness in main remains stale; its current correction is in open Draft PR #204, not merged. Use `REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md` §10 for current PR #169–#209 dispositions and §9 for the PR #151 tree reconciliation. Preserve the historical checkpoints below as provenance; do not treat their old Draft/mergeability claims as live status.

## Product-first rule

The acceptance question is: can a 10-person agency use this to handle a buyer from first enquiry through developer catalogue/matching, showing, booking, signed contract and commission accounting?

Do not delay a useful working slice for architectural perfection or speculative scale. Preserve code and history; import bounded, coherent slices into `main`; run the strongest available checks; record honestly what was and was not tested. No blind whole-branch merges, but no endless audit loops either.

Scope: buyer purchase requests and developer-owned inventory only. No seller intake, secondary-market workflow, rental workflow or Finance Agent. Finance Core remains an internal control surface. Reuse existing CRM, Calendar, Tasks and Decision Center; do not create duplicate systems.

## Snapshot summary

- Repository PRs inventoried: **158** (PR numbers are not contiguous).
- Merged: **112**.
- Open: **15**.
- Closed without merge: **31**.
- Snapshot main HEAD: `1ceb03d86ca1fe03602be27df86c193f4714eda6` (2026-12-13).
- The merged count is GitHub PR state, not proof that every feature is in `main`: several PRs were merged into integration branches. Main inclusion must be checked by comparing commits/files against main.

## Immediate delivery picture

### Already imported into main through clean integration PRs
- **#163** — employee auth/session/MFA persistence and first CRM runtime slice; 53-file import.
- **#164** — manager bootstrap/MFA and Local Admin CRM workflow; 50-path integration package.
- **#165** — exact decimal-money input boundary and tests; not a complete Finance migration.
- **#166–#167** — security decision and infrastructure/recovery documentation.
- **#168 remains open** — bounded developer/project/property catalogue candidate; 14 changed paths; PostgreSQL and browser acceptance not run.

These are real forward steps. The next work should connect them into the buyer workflow, not restart the architecture.

### Integration candidates and donors that need reconciliation
- **#160** (`integration/mvp-code-2026-12-13`, 336 commits, 87 changed paths): cumulative Phase A auth/CRM/agent workspace candidate. It is a draft PR to main. Treat as a donor/reference branch, not as a second source of truth; compare against #163/#164 and current main to identify only missing capabilities.
- **#158** (`feature/crm-interaction-http-vertical-slice`, 127 commits): donor PR based on the preservation branch, not a clean main merge target. Its initial auth/CRM slice has already been imported in bounded form by #163; inspect for residual unique changes only.
- **#145** (`feature/key-os-twenty-workspace-foundation`, 1,527 commits, 160 changed paths): broad Twenty-inspired workspace branch. Do not merge wholesale. Extract only the operator UI needed for the 10-person workflow, reusing current CRM/calendar/tasks.
- **#151/#152**: workflow execution and developer handoff branches depend on the broad #145 foundation. Evaluate only the concrete first-release steps that make buyer → showing → developer-confirmed booking → signed contract work. Defer generic workflow infrastructure that does not enable that path.
- **#150**: latest workflow-step persistence candidate in a series (#146–#149 were closed without merge). Check whether its required behavior is already present in #151/#152 or main before extracting.
- **#168**: catalogue is the first bounded business-domain extraction. Prioritize acceptance and integration of the catalogue, then buyer requirements/matching, then showing and deal steps.
- **#135** remains open but its exact-money boundary was imported by #165. Compare and close/mark superseded only after confirming all unique changes are preserved.
- **#127 and #129** remain open documentation drafts whose relevant outcomes were recorded in #167 and #166 respectively. Confirm no unique material remains before disposition.
- **#154** is a documentation PR targeting an old feature branch, not main. Its current contracts should be reconciled into the current product docs, not treated as a code dependency.
- Old closed-unmerged PRs are preserved historical work, prototypes or superseded attempts. Do not try to merge them just because they are in the history.

## Next delivery sequence (short, practical)

1. **Finish #168 acceptance**: catalogue usable by manager and readable by agents; availability is an observation from developer with source/check timestamps, not guaranteed live stock.
2. **Buyer intake and assignment**: ensure new requests are explicitly purchase-only; manager can assign; agent can see their work and update interactions/tasks.
3. **Buyer requirements and matching**: capture budget/location/rooms/area/goal/payment/timing; match against developer inventory.
4. **Calendar and showing feedback**: schedule, record outcome and next action.
5. **Developer-confirmed booking and deal**: record confirmation without mandatory URL/document; signed contract is the commercial win event.
6. **Finance Core**: reconcile commission basis/receipt and agency payout controls; no Finance Agent.
7. **One end-to-end rehearsal** with synthetic data for 10-person operating roles; only then decide pilot readiness.

A blocker is P0 only if it prevents a real operator from safely completing one of these steps or would corrupt customer/developer/financial data. Other architecture hardening goes to later phases.

## File-level overlap checkpoint (2026-12-13)

GitHub changed-file lists were fetched for #160, #168 and #145:
- #160: 87 changed paths.
- #168: 14 changed paths; overlap with #160: 9.
- #145: 160 changed paths; overlap with #168: 9; overlap with #160: 16.

#168 paths are all under the older candidate workspace tree and include catalogue migration 020, Event Core catalogue repository/HTTP composition, Local Admin UI and focused tests. The overlap count with #160 is 9; this confirms #168 is not an unrelated new module, and the same paths must not be blindly imported twice. The exact paths are in the PR changed-file list; next compare the file contents/merge-base and current main to decide whether #168 is already partly present in #160 or has unique fixes.

#145's changed-file list includes both the business workflow candidates (catalogue, buyer matching, booking/deal, calendar/showing) and many broader metadata/workflow-engine files. Treat the PR as a source pool; only pull the minimum coherent vertical slice required for the 10-person buyer workflow.


## PR inventory

Status is the GitHub state at the snapshot. “Merged” does not necessarily mean merged into main; see the base branch column.

| PR | GitHub status | Base | Head | Title |
|---:|---|---|---|---|
| #1 | merged | `main` | `chore/repository-foundation-2026-10-31` | Chore/repository foundation 2026 10 31 |
| #2 | merged | `main` | `chore/key-os-repository-organization-2026-10-31` | chore: organize KEY OS repository and document current status |
| #3 | closed, not merged · draft | `main` | `architecture/canonical-data-model-and-ci-2026-10-31` | architecture: canonical KEY OS data model and GitHub Actions acceptance plan |
| #4 | merged | `main` | `ci/key-os-postgres16-acceptance-2026-10-31` | ci: add KEY OS candidate checks and PostgreSQL 16 acceptance |
| #5 | merged | `ci/key-os-postgres16-acceptance-2026-10-31` | `source/import-normalized-candidate-2026-10-31` | source: import normalized KEY OS candidate and PostgreSQL fixes |
| #6 | merged | `main` | `architecture/canonical-data-model-drafts-2026-10-31` | architecture: add canonical KEY OS data model and decision drafts |
| #7 | merged | `main` | `chore/ci-consolidation-2026-10-31` | ci: consolidate KEY OS checks into pinned source-tree workflow |
| #8 | closed, not merged · draft | `source/import-normalized-candidate-2026-10-31` | `architecture/canonical-source-mapping-2026-10-31` | architecture: map canonical domain and harden voice proxy boundary |
| #9 | closed, not merged · draft | `main` | `architecture/canonical-source-mapping-main-2026-10-31` | architecture: canonical source mapping and voice proxy guard |
| #10 | merged | `main` | `security/voice-proxy-boundary-2026-10-31` | security: harden voice proxy binding and refresh KEY OS candidate |
| #11 | closed, not merged · draft | `main` | `architecture/repository-status-and-audit-refresh-2026-10-31` | docs: refresh KEY OS architecture provenance and repository status |
| #12 | closed, not merged · draft | `main` | `audit/event-core-relational-integrity-2026-10-31` | audit: Event Core relational integrity gaps and acceptance plan |
| #13 | closed, not merged · draft | `main` | `test/tenant-isolation-acceptance-2026-10-31` | test: expand KEY OS tenant isolation PostgreSQL acceptance |
| #14 | closed, not merged · draft | `test/tenant-isolation-acceptance-2026-10-31` | `test/pagination-scope-acceptance-2026-10-31` | test: verify pagination cursor scope across agents and organizations |
| #15 | merged | `main` | `fix/event-core-relational-integrity-2026-10-31` | fix: enforce Event Core relational integrity at PostgreSQL boundary |
| #16 | merged | `main` | `docs/single-agency-single-legal-entity-decision-2026-10-31` | Record owner decision: one agency and one legal entity |
| #17 | merged | `main` | `docs/buyer-operations-process-v0-1` | Define buyer operations and single-agency KEY OS CRM contract |
| #18 | merged | `main` | `nivsuvorov-wq-patch-1` | Add files via upload |
| #19 | closed, not merged · draft | `main` | `spike/opaque-session-proof` | Draft session schema and resolver spike |
| #20 | closed, not merged · draft | `main` | `spike/opaque-session-proof-tests` | Session validation spike |
| #21 | closed, not merged · draft | `main` | `spike/opaque-session-proof-ci` | Session resolver isolated CI |
| #22 | closed, not merged | `main` | `spike/opaque-session-proof-v2` | Add PostgreSQL session and trusted-principal proof |
| #23 | merged | `main` | `docs/authorization-matrix-draft-v0-1` | Draft KEY OS role and record-scope authorization matrix |
| #24 | closed, not merged · draft | `spike/opaque-session-proof-v2` | `fix/auth-store-outage-status-v1` | Distinguish auth dependency outages from invalid sessions |
| #25 | closed, not merged · draft | `fix/auth-store-outage-status-v1` | `test/lead-scope-postgres-acceptance-v1` | Add PostgreSQL acceptance for two-agent lead isolation |
| #26 | open · draft | `main` | `docs/high-performance-agency-operating-model-v1` | docs: high-performance real estate agency operating model |
| #27 | merged | `main` | `architecture/align-single-agency-boundary-v1` | docs: align KEY OS architecture with single-agency decision |
| #28 | merged | `main` | `design/lead-assignment-command-contract-v0-1` | docs: define audited lead assignment command contract |
| #29 | closed, not merged · draft | `test/lead-scope-postgres-acceptance-v1` | `feat/manager-lead-read-scope-v1` | feat: add manager-wide read scope for agency leads |
| #30 | closed, not merged · draft | `test/lead-scope-postgres-acceptance-v1` | `fix/crm-interaction-audit-atomicity-v1` | fix: write CRM interaction and task audit events atomically |
| #31 | closed, not merged · draft | `main` | `docs/align-single-agency-architecture-v1` | docs: align canonical architecture with single-agency boundary |
| #35 | merged | `main` | `fix/task-visibility-owner-rule-2026-10-31` | fix: enforce owner-approved task visibility |
| #36 | merged | `main` | `integration/opaque-session-proof-2026-10-31` | test: add isolated PostgreSQL opaque-session proof |
| #37 | merged | `main` | `integration/manager-lead-read-auth-2026-10-31` | feat: add manager-wide lead read and distinguish auth outages |
| #38 | merged | `main` | `integration/crm-interaction-audit-2026-10-31` | fix: make CRM interaction, task and audit writes atomic |
| #39 | merged | `main` | `docs/reconcile-task-visibility-status-2026-10-31` | docs: reconcile task visibility status with merged baseline |
| #40 | closed, not merged · draft | `main` | `docs/reconcile-buyer-crm-gap-report-2026-10-31` | docs: reconcile buyer CRM implementation gap report |
| #41 | closed, not merged · draft | `main` | `docs/finalize-policy-records-2026-10-31` | docs: reconcile approved KEY OS policies with candidate implementation |
| #42 | closed, not merged · draft | `main` | `docs/approve-event-core-as-canonical-crm-backend` | docs: approve Event Core as canonical CRM backend |
| #43 | open · draft | `main` | `docs/identity-session-contract-d03-d04` | docs: reconcile CRM architecture, permissions and identity evaluation |
| #44 | closed, not merged · draft | `main` | `docs/contact-identity-review-design` | docs: design contact identity collision review workflow |
| #51 | closed, not merged · draft | `main` | `feat/key-os-lead-assignment-command-spike-2026-10-31` | feat: prototype transactional lead assignment and task handoff |
| #52 | closed, not merged · draft | `main` | `feat/key-os-contact-identity-review-spike-2026-10-31` | feat: prototype collision-safe contact intake and review cases |
| #53 | merged | `main` | `docs/reconcile-d01-owner-decision-2026-10-31` | docs: reconcile KEY OS backend ownership decision |
| #54 | merged | `main` | `feat/key-os-contact-identity-preflight-2026-10-31` | feat: add read-only legacy contact identity preflight |
| #55 | merged | `main` | `feat/key-os-first-crm-cycle-integration-audit-2026-10-31` | test: integrate contact identity and proposed CRM ownership lock |
| #56 | merged | `main` | `docs/decide-native-employee-auth-2026-10-31` | docs: decide native employee authentication model |
| #57 | merged | `main` | `ci/node-compatibility-matrix-2026-11-01` | ci: validate canonical KEY OS candidate on Node 22, 24 and 26 |
| #58 | merged | `main` | `docs/record-node-ci-matrix-2026-11-01` | docs: record Node 22/24/26 CI matrix results |
| #59 | merged | `main` | `security/voice-response-bounds-2026-11-01` | security: bound voice transcription provider responses |
| #60 | merged | `main` | `docs/record-voice-hardening-2026-11-01` | docs: record voice response hardening and main CI acceptance |
| #61 | merged | `main` | `test/remove-forced-exit-2026-11-01` | test: remove forced process exit from Event Core suites |
| #62 | merged | `main` | `docs/record-natural-test-shutdown-2026-11-01` | docs: record natural test shutdown acceptance |
| #63 | merged | `main` | `docs/update-current-source-zip-hash-2026-11-01` | docs: update current source snapshot checksum |
| #64 | merged | `main` | `audit/key-os-mvp-readiness-2026-11-01` | docs: add KEY OS MVP readiness and code health audit |
| #65 | merged | `main` | `docs-status-refresh-2026-11-01` | docs: reconcile candidate snapshot and CRM integration status |
| #66 | merged | `main` | `chore/node22-engine-support-2026-11-01` | chore: align candidate Node engine requirements with CI |
| #67 | merged | `main` | `docs/clarify-manager-lead-scope-2026-11-01` | docs: clarify owner-approved manager lead-read scope |
| #68 | merged | `main` | `docs/refresh-node22-verification-2026-11-01` | docs: refresh verification after Node 22 alignment |
| #69 | merged | `main` | `fix/crm-interaction-lead-owner-lock-2026-11-01` | fix: enforce current lead ownership for CRM interaction writes |
| #70 | open · draft | `main` | `docs/d04-trusted-principal-contract-2026-11-01` | docs: D-04 trusted principal boundary proposal |
| #71 | merged | `main` | `fix/crm-http-explicit-action-authorization-2026-11-01` | fix: enforce explicit CRM action and task transition policy |
| #72 | merged | `main` | `docs/working-agreement-operating-priority-2026-11-01` | docs: establish working agreement and business-first delivery priority |
| #73 | open · draft | `main` | `docs/agency-operating-process-architecture-draft-2026-11-01` | docs: draft agency operating process architecture |
| #74 | merged | `main` | `nivsuvorov-wq-patch-2` | Add files via upload |
| #75 | merged | `main` | `nivsuvorov-wq-patch-3` | Add files via upload |
| #76 | merged | `main` | `nivsuvorov-wq-patch-4` | Add files via upload |
| #77 | closed, not merged | `main` | `docs/business-knowledge-base-2026-11-01` | docs: organize agency knowledge base and record compensation rules |
| #78 | merged | `main` | `docs/main-repository-structure-audit-2026-11-01` | docs: structure main repository and audit legacy materials |
| #79 | merged | `main` | `docs/integrate-agent-compensation-policy` | docs(finance): integrate approved agent compensation policy |
| #80 | merged | `main` | `docs/key-context-passport` | docs: add KEY project context and decision passport |
| #81 | closed, not merged | `main` | `finance/minimum-deal-cash-register` | Define KEY's minimum deal and cash register |
| #82 | merged | `main` | `docs/engineering-session-context-and-pr-queue-2026-11-01` | docs: establish session context and technical PR integration map |
| #83 | merged | `main` | `docs/engineering-session-context-and-pr-queue-v2-2026-11-01` | docs: establish session context and technical PR integration map |
| #84 | merged | `main` | `fix/crm-request-integrity-before-action-2026-11-01` | fix: validate mutation request integrity before action authorization |
| #85 | merged | `main` | `test/crm-routes-remain-unmounted-2026-11-01` | test: guard CRM routes from premature server mounting |
| #86 | merged | `main` | `docs/refresh-key-os-context-and-pr-map-2026-11-01` | docs: consolidate working context and refresh KEY OS PR route |
| #87 | merged | `main` | `test/actual-http-crm-route-absence-2026-11-01` | test: verify CRM routes remain absent at actual HTTP boundary |
| #88 | merged | `main` | `docs/refresh-key-os-current-state-2026-11-01` | docs: record current D-04 source audit and integration route |
| #89 | merged | `main` | `docs/approved-d03-d04-d05-policy-2026-11-01` | docs: record approved KEY OS security and first-slice permission policy |
| #90 | merged | `main` | `security/approved-session-principal-policy-2026-11-01` | security: implement approved first-slice principal and request policy primitives |
| #91 | merged | `main` | `docs/update-security-policy-implementation-status-2026-11-01` | docs: reconcile KEY OS security decisions and implementation status |
| #92 | merged | `main` | `security/testable-crm-http-boundary-2026-11-01` | security: add actual HTTP acceptance for approved CRM boundary |
| #93 | merged | `main` | `security/shared-task-version-status-transition-2026-11-01` | security: unify task status and handoff concurrency version |
| #94 | merged | `main` | `docs/keyos-status-after-http-and-task-version-acceptance-2026-11-01` | docs: update KEY OS status after HTTP and task-version acceptance |
| #95 | merged | `main` | `finance/minimum-deal-cash-register-rebased-2026-11-01` | docs: rebase and refine minimum deal and cash register specification |
| #96 | merged | `main` | `finance/cfo-cockpit-foundation-2026-11-01` | finance: establish CFO Cockpit as the financial dashboard workstream |
| #97 | merged | `main` | `finance/cfo-cockpit-kernel-2026-11-01` | finance: add tested CFO Cockpit calculation kernel v0.1 |
| #98 | closed, not merged · draft | `main` | `cfo-cockpit/demo-data-and-finance-labels-2026-11-01` | CFO Cockpit: separate demo metrics from verified finance |
| #99 | merged | `main` | `finance/cfo-kernel-agent-isolation-and-unallocated-gates-2026-11-01` | Finance kernel: isolate agent calculations and block unallocated movements |
| #100 | merged | `main` | `finance/cfo-expense-ledger-v01-2026-11-01` | CFO Cockpit: add expense obligation ledger |
| #101 | merged | `main` | `finance/cfo-register-adapters-contract-2026-11-01` | CFO Cockpit: formalize register contract and adapters |
| #102 | merged | `main` | `finance/cfo-cockpit-working-copy-2026-11-01` | chore(finance): create isolated CFO Cockpit working copy |
| #103 | merged | `main` | `finance/cfo-cockpit-view-model-2026-11-01` | feat(finance): add canonical CFO Cockpit view model |
| #104 | merged | `main` | `finance/cfo-cockpit-demo-metric-labels-2026-11-01` | fix(finance): label legacy CFO metrics as demo-only |
| #105 | merged | `main` | `finance/cfo-cockpit-register-status-panel-2026-11-01` | feat(finance): embed register-backed panel in CFO Cockpit |
| #106 | merged | `main` | `finance/cfo-cockpit-ci-paths-cleanup-2026-11-01` | chore(finance): clean CFO Cockpit CI coverage |
| #107 | merged | `main` | `finance/cfo-cockpit-spec-status-update-2026-11-01` | docs(finance): update CFO Cockpit implementation status |
| #108 | merged | `main` | `finance/cfo-cockpit-register-integrity-2026-11-01` | fix(finance): enforce CFO register identity and link integrity |
| #109 | merged | `main` | `docs/cfo-register-integrity-status-2026-11-01` | docs(finance): sync CFO register integrity status |
| #110 | merged | `main` | `finance/cfo-register-snapshot-v1-2026-11-01` | feat(finance): add versioned CFO register snapshot validator |
| #111 | merged | `main` | `docs/cfo-snapshot-v1-status-2026-11-01` | docs(finance): record CFO snapshot v1 and 60 passing tests |
| #112 | merged | `main` | `finance/cfo-no-data-states-2026-11-01` | fix(finance): distinguish missing CFO data from zero |
| #113 | merged | `main` | `docs/cfo-no-data-status-2026-11-01` | docs(finance): sync CFO no-data safeguards and 62 tests |
| #114 | merged | `main` | `finance/cfo-period-completeness-warning-2026-11-01` | fix(finance): warn about incomplete CFO register snapshots |
| #115 | merged | `main` | `docs/cfo-data-source-decision-draft-2026-11-01` | docs(finance): draft CFO data-source architecture decision |
| #116 | merged | `main` | `feat/key-os-unified-finance-domain-2026-11-01` | docs(architecture): approve unified CRM and finance domain |
| #117 | merged | `main` | `docs/key-os-crm-deal-contract-2026-11-01` | docs(crm): propose canonical deal entity for finance integration |
| #118 | merged | `main` | `feat/key-os-deal-entity-migration-011-2026-11-01` | feat(crm): add canonical booking entity in Event Core |
| #119 | merged | `main` | `feat/key-os-deal-command-repository-2026-11-01` | feat(crm): add guarded canonical deal creation command |
| #120 | merged | `main` | `feat/key-os-finance-core-migration-012-2026-11-01` | feat(finance): add Finance domain to canonical Event Core |
| #121 | merged | `main` | `feat/key-os-finance-commands-2026-11-01` | feat(finance): add guarded Event Core Finance write commands |
| #122 | merged | `main` | `feat/key-os-finance-read-model-2026-11-01` | feat(finance): add authorized Event Core Finance read models |
| #123 | merged | `main` | `docs/key-os-finance-integration-status-2026-11-01` | docs(key-os): align Finance status and CFO roadmap with Event Core |
| #124 | merged | `main` | `feat/key-os-session-store-2026-11-01` | feat(auth): add canonical Event Core opaque session persistence |
| #125 | merged | `main` | `feat/key-os-employee-credentials-2026-11-01` | feat(auth): add guarded employee provisioning and credential lifecycle |
| #126 | merged | `main` | `docs/key-os-employee-auth-status-2026-11-01` | docs(auth): record employee authentication foundation and remaining gates |
| #127 | open · draft | `main` | `infra/infrastructure-design-v1` | docs(infra): KEY OS Infrastructure Design v1 |
| #129 | open · draft | `main` | `security/argon2id-package-selection-2026-11-01` | docs(security): select Node Argon2id adapter for Event Core |
| #130 | closed, not merged · draft | `main` | `auth/employee-login-service-2026-11-01` | feat(auth): add fail-closed employee login service |
| #131 | merged | `integration/mvp-code-2026-12-13` | `auth/argon2id-runtime-2026-11-01` | feat(key-os): compose auth, CRM and assignment candidates |
| #132 | merged | `main` | `docs/key-os-product-guardrails-2026-11-01` | docs(key-os): introduce product guardrails and repository instructions |
| #133 | merged | `main` | `docs/finance-model-roadmap-correction-2026-11-01` | docs(finance): define agency model and reconcile CFO roadmap |
| #134 | merged | `main` | `docs/finance-model-evidence-alignment-2026-11-01` | docs(finance): align model with approved compensation and evidence pack |
| #135 | open | `main` | `finance/rub-decimal-contract-2026-11-01` | fix(finance): enforce exact decimal money inputs |
| #136 | merged | `main` | `docs/mvp-reuse-map-2026-12-09` | docs(audit): map reusable KEY OS MVP foundations |
| #137 | merged | `integration/mvp-code-2026-12-13` | `feature/crm-interaction-http-vertical-slice` | feat(crm): mount first-slice auth and CRM runtime |
| #138 | merged | `integration/mvp-code-2026-12-13` | `feature/owner-first-manager-bootstrap` | feat(auth): add owner-only first manager bootstrap |
| #139 | merged | `integration/mvp-code-2026-12-13` | `feature/employee-mfa-enrollment-login` | Implement employee TOTP enrollment and login challenge flow |
| #140 | merged | `integration/mvp-code-2026-12-13` | `feature/local-admin-auth-mfa-ui` | Add Local Admin login and MFA enrollment UI |
| #141 | merged | `integration/mvp-code-2026-12-13` | `feature/local-admin-crm-api-bridge` | Local Admin: authenticated CRM API bridge |
| #142 | merged | `integration/mvp-code-2026-12-13` | `feature/local-admin-crm-workspace` | Local Admin: authenticated CRM workspace |
| #143 | merged | `integration/mvp-code-2026-12-13` | `feature/local-admin-lead-intake-assignment-ui` | Manager lead intake and initial agent assignment |
| #144 | merged | `integration/mvp-code-2026-12-13` | `feature/local-admin-task-status-actions` | Local Admin: assigned task completion and cancellation |
| #145 | open · draft | `feature/local-admin-task-status-actions` | `feature/key-os-twenty-workspace-foundation` | feat(crm-ui): add Twenty-inspired workspace views foundation |
| #146 | closed, not merged · draft | `feature/key-os-twenty-workspace-foundation` | `feature/key-os-workflow-execution-steps` | KEY OS: lease-fenced workflow step persistence |
| #147 | closed, not merged · draft | `feature/key-os-twenty-workspace-foundation` | `feature/key-os-workflow-execution-steps-v2` | KEY OS: lease-fenced workflow step persistence |
| #148 | closed, not merged · draft | `feature/key-os-twenty-workspace-foundation` | `feature/key-os-workflow-execution-steps-v3` | KEY OS: lease-fenced workflow step persistence |
| #149 | closed, not merged · draft | `feature/key-os-twenty-workspace-foundation` | `feature/key-os-workflow-step-persistence` | KEY OS: lease-fenced workflow step persistence |
| #150 | open · draft | `feature/key-os-twenty-workspace-foundation` | `feature/key-os-workflow-step-persistence-final` | KEY OS: lease-fenced workflow step persistence |
| #151 | open · draft | `feature/key-os-twenty-workspace-foundation` | `feature/key-os-workflow-steps-integrated` | KEY OS: workflow execution, durable effects and signed provider reconciliation |
| #152 | open · draft | `feature/key-os-workflow-steps-integrated` | `feature/key-os-developer-handoff-v1-current` | KEY OS: explicit developer document handoff milestones |
| #153 | closed, not merged · draft | `feature/key-os-phase2-won-milestone-ui` | `validation/rc-0.3-proxy-contract-2026-12-12` | RC-0.3: reject non-canonical CRM route aliases |
| #154 | open · draft | `feature/key-os-phase2-won-milestone-ui` | `docs/key-os-crm-permission-sales-contract-2026-12-13` | docs(KEY OS): record CRM permission and sales integration contract |
| #155 | merged | `main` | `integration/mvp-baseline-2026-12-13` | docs(integration): establish clean Phase A MVP integration baseline |
| #156 | merged | `integration/mvp-code-2026-12-13` | `main` | chore(integration): sync latest main into MVP integration line |
| #157 | merged | `integration/mvp-code-2026-12-13` | `main` | chore(integration): sync PR preservation register from main |
| #158 | open · draft | `integration/pr-1-151-preservation-2026-12-13` | `feature/crm-interaction-http-vertical-slice` | integration: import auth and first CRM runtime slice (#131, #137) |
| #159 | merged | `integration/mvp-code-2026-12-13` | `main` | chore(integration): sync PR technical reconciliation from main |
| #160 | open · draft | `main` | `integration/mvp-code-2026-12-13` | draft(integration): Phase A MVP candidate — auth, CRM and agent workspace |
| #161 | merged | `integration/mvp-code-2026-12-13` | `main` | chore(integration): sync runtime and CI reconciliation findings |
| #162 | merged | `integration/mvp-code-2026-12-13` | `main` | chore(integration): sync latest main audit checkpoint |
| #163 | merged | `main` | `integration/crm-first-slice-clean-import-2026-12-13` | integration: import first employee-auth and CRM runtime slice |
| #164 | merged | `main` | `integration/manager-mfa-local-admin-slice-2026-12-13` | integration: complete manager MFA and Local Admin CRM workflow |
| #165 | merged | `main` | `integration/finance-exact-money-boundary-2026-12-13` | integration: enforce exact finance decimal inputs |
| #166 | merged | `main` | `integration/argon2id-decision-record-2026-12-13` | docs: record Argon2id implementation checkpoint |
| #167 | merged | `main` | `integration/infrastructure-and-recovery-docs-2026-12-13` | docs: preserve infrastructure and disaster recovery baseline |
| #168 | open · draft | `main` | `integration/pr145-phase-a-extraction-2026-12-13` | Phase A A1: bounded real-estate catalogue foundation |


## PR #168 — first source-level integration checkpoint (2026-12-14)

Snapshot main HEAD: `3b90ef0b18a423d914ac7299abc49e129ca44c0e`.
PR #168 head: `6f4e7ca89b3f8c6de9993a5ac072925e676ea818`; PR base: `bac11174d2eec0959e57723545c7cd4a2ac797c5`.

GitHub compare:
- PR base → #168 head: 43 commits ahead, 0 behind, 14 changed files.
- current main → #168 head: diverged, 43 commits ahead and 278 behind.
- GitHub reports PR #168 `mergeable=false`; it is a draft and is not a direct merge candidate.

### What is genuinely new and useful
- `real-estate-catalog-repository.mjs` (286 lines) is absent from current main.
- `020_real_estate_catalog.sql` (172 lines) is absent from current main.
- two focused catalogue tests are absent from current main.
- #168 adds catalogue routes and a catalogue workspace to existing CRM files.

### Why whole-file import is unsafe
- #168's `crm-http.mjs` also removes the existing task-status PATCH handling while adding catalogue routes. Preserve current main task behavior and port only catalogue routes.
- #168's `app.js` removes the current manager-specific masking of contact details in the lead list/detail. Do not copy this file wholesale; preserve main's privacy behavior and port only the catalogue UI.
- #168's auth proxy is based on a substantially older snapshot; its small catalogue route allowlist additions should be ported into the current proxy, not replace it.
- #168 changes the existing CRM HTTP tests and PostgreSQL acceptance harness; selectively add catalogue assertions without replacing newer auth/CRM coverage.
- Its migration is numbered 020, while current main's migration history already reserves/uses the 020 namespace. Do not rename or apply it mechanically: canonical numbering/dependencies and timestamp availability checks must be reconciled first.

### Bounded integration decision
**Accept as source material, not as a mergeable PR.** Create a fresh integration branch from current main and port:
1. catalogue repository;
2. catalogue SQL rewritten into the approved canonical migration sequence (proposed 023 only after AP-01 dependency checks);
3. catalogue HTTP routes and their permission/mutation guards;
4. catalogue UI into current app.js while retaining manager contact masking and task status actions;
5. catalogue proxy allowlist and focused tests.

Do not import PR #168's full app.js, crm-http.mjs, auth proxy, migration registry or acceptance harness unchanged. Do not close the donor PR until all unique behavior is preserved and verified.

### Acceptance target for this slice
A manager can create/update developers, projects and properties; an agent can read permitted catalogue records; unavailable/stale developer availability is not presented as guaranteed stock. This slice is useful only when the UI, API and database migration work together. Merely adding the repository file is not completion.


## First 10-person catalogue integration branch — 2026-12-14

A new branch was created from current main: `integration/key-os-10p-catalogue`.
Latest branch HEAD: `095f68441d1058a6627df2b44e935030e129eb63`.
GitHub compare: 12 commits ahead, 0 behind, 12 changed files; main itself has not been changed by this implementation slice.

### Ported bounded capabilities
- Added `real-estate-catalog-repository.mjs` from #168 as source material.
- Added canonical `023_real_estate_catalog.sql`, not donor 020. Added database CHECK constraints requiring timestamps for non-unknown availability and for any recorded price.
- Added catalogue input contract tests and dedicated guarded HTTP route tests.
- Wired repository into first-slice Event Core runtime.
- Added catalogue API endpoints with named permissions: `catalog.read` (agent + manager), `catalog.manage` (manager only), plus existing CSRF/mutation verification.
- Added Local Admin proxy allowlist and proxy tests.
- Added catalogue UI and styles to the current main version of `app.js`, explicitly preserving the manager contact-data masking and existing task-status PATCH flow.

### Still required before merge
1. Add catalogue tests to a real executed run; no test has been executed in this session.
2. Run the Event Core unit suite. Package script is `node --test --test-concurrency=1 tests/*.test.mjs`.
3. Reconcile migration 023 with AP-01 canonical 021/022 chain and migration registry/runner. 023 exists on the branch but is not yet accepted/applied.
4. Add/verify PostgreSQL acceptance for the full migration and CRUD path.
5. Confirm current Local Admin page and Event Core BFF routes in a browser/E2E rehearsal.
6. Review UI behavior for agent read vs manager write, stale/unknown availability, and exact money input.
7. Only then open/advance a PR for merge.

**Status:** implementation in progress; not merged; not tested; not production-ready. CI quota remains exhausted. No claim of passing tests or database acceptance.


### Updated branch checkpoint — 2026-12-14

Latest `integration/key-os-10p-catalogue` HEAD: `57663481c395222c474b9d1306bfbed2bcf5754d`.
Current compare against main: 15 commits ahead, 1 behind; 13 changed files. The one behind commit is a subsequent main documentation/register update, not an application-code dependency. Sync this documentation-only main change before PR review.

Static source correction during review:
- The first route-matcher draft had malformed escaping/truncation in the Local Admin allowlist. It was replaced with a complete explicit route table and the Event Core catalogue regexes were corrected. The current branch source was re-fetched after correction.
- This is why the slice remains unmerged until an actual test run.

Owner-policy boundary:
- `catalog.read` (agent + manager) and `catalog.manage` (manager) have been added to the candidate action policy and tests.
- D-05 documentation marks both as **PROPOSED / owner confirmation pending**, not owner-approved. Do not merge or enable this capability in a release until the owner confirms the role split.

Current state:
- Implementation files and tests are authored on the isolated integration branch.
- No tests executed; no PostgreSQL migration applied; no browser/E2E run.
- CI remains unavailable due monthly quota.
- No PR opened and nothing merged into main.
- Next: sync main's latest docs commit, inspect full branch diff, resolve D-05 permission confirmation, then run unit tests if a local runtime is available. If tests cannot be run, keep the branch draft and state the gap; do not claim acceptance.

## Verification boundaries

- This register is generated from GitHub PR metadata, not from a complete file-by-file diff of every PR.
- No PR is automatically classified as safe to merge from its title or state.
- CI monthly quota is exhausted; no new CI success is claimed.
- PostgreSQL/browser/E2E execution is not claimed unless separately recorded for the specific candidate.
- Next reconciliation must compare current main with the candidate head and list unique files/commits; then select bounded missing functionality. Avoid more broad architecture audits.

### PR #169 — bounded catalogue integration (2026-12-14)

Draft PR: https://github.com/nivsuvorov-wq/Agency/pull/169
Branch: `integration/key-os-10p-catalogue`.

Owner has confirmed the first-release role split:
- Manager: create/update developers, projects and properties.
- Agent: read-only catalogue access for buyer matching.
- No delete authority; catalogue permissions do not grant buyer PII access.

Migration 023 was corrected to follow the canonical runner contract: no embedded BEGIN/COMMIT; object dependencies are main 003 (`key_users`) and 005 (`key_audit_events`). The canonical runner/manifest itself remains draft/unapproved; migration 023 must not be applied until that runner is accepted.

PR #169 is intentionally draft and not mergeable/releasable yet:
- 17 commits / 13 changed files at creation.
- Unit, PostgreSQL and browser tests have not been executed.
- CI quota is exhausted.
- Main has two documentation commits not yet in the branch; branch sync is being performed as a merge commit.
- No production database touched; nothing merged into main.

Next delivery gate: sync main, execute the focused and full unit suites locally if runtime is available, then PostgreSQL acceptance and browser rehearsal. Keep this PR draft until all gates pass.

### PR #169 current checkpoint — 2026-12-14

- PR: https://github.com/nivsuvorov-wq/Agency/pull/169
- Latest head: `59eec88155812db3a80be26ae3f91ff2110810b2`
- Current main: `a25cad7f8e248bf5bc537aadacb3adc007abda97`
- GitHub comparison: 20 commits ahead, 0 behind, 15 changed files.
- GitHub PR metadata: draft=true, mergeable=true, mergeable_state=clean. Mergeability is a GitHub diff/conflict signal only; it is not acceptance.

Corrections after first PR creation:
- Local Admin proxy was found to contain a duplicated copy of its body after an unsafe string replacement. It has been rebuilt from current main with only the three catalogue route patterns added; final file is 169 lines (main source was 167 lines).
- Migration 023 no longer embeds BEGIN/COMMIT; transaction boundary belongs to the canonical migration runner.
- AP-01 now records that 023 depends on both main 003 (`key_users`) and 005 (`key_audit_events`).
- Owner approved the catalogue role split; D-05 table and decision record updated.

Remaining blockers are unchanged:
- No tests executed (Event Core, Local Admin, PostgreSQL, browser/E2E).
- Canonical runner/manifest remains unapproved; do not apply migration 023.
- CI quota exhausted.
- PR stays draft; no merge to main and no production deployment.

### Automated workflow result — no runner execution

GitHub automatically created two pull_request workflow runs for PR #169 at head `bdf998db490d76e2d38670bc2604b00895ea6265`:
- Source-tree CI run 49165136017: 15 jobs reported failure.
- CRM compatibility audit run 49165136044: 1 job reported failure.

Inspection of the job metadata shows every job completed within seconds, with `runner_id=0` and an empty `steps` array. The workflow logs endpoint returned BlobNotFound. Therefore no test/build/PostgreSQL command is evidenced as having started; these statuses are not code-test failures and are not passes. This is consistent with the previously reported exhausted Actions quota, but the workflow metadata itself does not expose a detailed quota message.

Do not rerun Actions or claim test results until quota is restored. The source remains unverified by execution.

### Final checkpoint for this work session — 2026-12-14

- PR #169 head: `5e733aaf6027b96021679e36af441cd222bc7591`.
- Branch comparison: 23 commits ahead of main, 0 behind; 15 changed files.
- PR remains draft. GitHub reports mergeable=true, mergeable_state=unstable because required checks have not passed.
- Added explicit HTTP coverage for manager PATCH with optimistic version and agent write denial / no-delete boundary.
- Current Local Admin proxy is restored to the 167-line main implementation plus two explicit catalogue route patterns (169 lines total); no duplicated proxy body remains.
- Automated Actions runs described above were not executed on a runner. No test result is claimed.


### Corrected live checkpoint — PR #169 (2026-12-14)

The preceding checkpoints above are historical snapshots. The current live GitHub state is:
- PR: https://github.com/nivsuvorov-wq/Agency/pull/169
- Branch/head: `integration/key-os-10p-catalogue` / `16784b7ea744028739386a0141b9ae4d7dc3d9ac`
- Base/main: `a25cad7f8e248bf5bc537aadacb3adc007abda97`
- Comparison: 24 commits ahead, 0 behind, 15 changed files.
- PR remains open and draft; GitHub reports mergeable=true, mergeable_state=unstable. This is not test acceptance.

Static source review confirmed:
- Catalogue paths are inside the CRM authentication boundary.
- `createFirstSliceCrmRuntime` constructs and injects `createRealEstateCatalogRepository(pool)`.
- Agent read and manager write are represented in the named action policy; repository methods independently reject non-manager writes.
- The UI displays create/edit forms only for manager sessions.
- No DELETE route is exposed.
- Exact decimal-string price input, source timestamps, optimistic version checks, idempotency records, audit events and append-only property history are implemented in source.

Automated workflow evidence:
- Run 49165136017 (source-tree CI): 15 jobs failed.
- Run 49165136044 (CRM compatibility audit): 1 job failed.
- All 16 jobs returned empty step arrays; step inspection returned no steps; job-log download returned BlobNotFound. Therefore no test/build/PostgreSQL command is evidenced as having started. These are not test failures from executed code and not passes.
- No unit, PostgreSQL or browser/E2E test has been executed by this work session.

Release gates still open:
1. Canonical migration runner/manifest and checksum contract acceptance. Migration 023 is not to be applied before this.
2. Execute Event Core and Local Admin unit tests on a usable Node 22+ runtime.
3. PostgreSQL acceptance for migration 023 and catalogue write/read/version/idempotency behavior.
4. Browser rehearsal for manager create/update and agent read-only use.
5. Rehearse buyer request → catalogue search/matching as the next vertical slice.

No production database touched. No code merged to main.


### Latest live checkpoint — purchase intake + catalogue PR #169 (2026-12-14)

- PR: https://github.com/nivsuvorov-wq/Agency/pull/169
- Title: `[WIP] KEY OS: purchase intake + developer catalogue for 10-person agency`
- Branch/head: `integration/key-os-10p-catalogue` / `ea4bcc6d160d623cdcbb36af68a9ff887e0294f9`
- Base/main: `a25cad7f8e248bf5bc537aadacb3adc007abda97`
- GitHub comparison: 36 commits ahead, 0 behind, 22 changed files.
- PR is open and draft; GitHub reports mergeable=true, mergeable_state=unstable. Do not treat this as acceptance.

Ordered schema slice now present in the branch:
- 021 queue schema (tables/indexes/triggers only; no worker/provider delivery).
- 022 nullable purchase-only `key_leads.request_type`; only non-null value accepted is `purchase`; no historical backfill.
- 023 developer/project/property catalogue.
- All three SQL files omit embedded transaction wrappers; the canonical runner must own per-migration transaction and checksum ledger.

Buyer intake implementation:
- Manual CRM API requires explicit `requestType='purchase'`; sale, rental, missing request type and legacy `property`/`interestType` fields are rejected.
- Caller-supplied operational lead status is no longer accepted; server creates manual leads with `status='new'`.
- Scoped lead list/detail projections include `request_type`.
- NULL legacy/external leads remain unresolved and are shown as requiring clarification; no free-text inference or automatic disqualification.
- Source tests were updated for purchase-only ingress, seller/rental rejection, server-owned initial status and request-type projection. Tests remain unexecuted.

Catalogue implementation remains as previously recorded:
- Agent read-only; manager create/update; no DELETE.
- Runtime composition, authenticated HTTP routes, Local Admin proxy/UI, exact decimal price, source timestamps, optimistic version checks, command idempotency, audit and property history.

Latest Actions evidence on the current PR head:
- Run 49166311344: 15 jobs failed.
- Run 49166311393: 1 job failed.
- All 16 jobs had empty step arrays; step inspection returned no steps; job log download returned BlobNotFound. No test/build/PostgreSQL command is evidenced as having started. These are unavailable runner executions, not code-test failures or passes.
- No unit, PostgreSQL, migration-runner, or browser/E2E acceptance has been completed.

Release gates:
1. Implement and review canonical Event Core migration runner/manifest/checksum ledger and unknown-history refusal.
2. Run Node 22+ Event Core and Local Admin unit tests on a real runner.
3. Run PostgreSQL 16 fresh-install/upgrade tests for 021–023 and request_type/catalog invariants.
4. Rehearse manager purchase intake → agent assignment → catalogue search/matching in browser.
5. Keep PR #169 draft until all gates pass.

No production database touched. No code merged into main.


### Latest live checkpoint — canonical Event Core migration runner added (2026-12-14)

- PR: https://github.com/nivsuvorov-wq/Agency/pull/169
- Branch/head: `integration/key-os-10p-catalogue` / `3e9533727fb7c49f7e6d2a1cb2fd85d67f982719`
- Base/main: `a25cad7f8e248bf5bc537aadacb3adc007abda97`
- GitHub comparison: 51 commits ahead in PR history, 29 changed files at this checkpoint.
- PR remains open and draft; GitHub reports mergeable=true. This is not test acceptance.

New migration infrastructure on the PR branch:
- `server/src/migration-runner.mjs`: explicit runner; requires `DATABASE_MIGRATION_URL`, `DATABASE_URL` for role-separation verification, exact migration role, explicit non-production environment, and exact database confirmation.
- The target database name must explicitly identify the selected `development`, `test`, or `staging` environment; production-like names are refused.
- The migration role must be non-superuser, lack CREATEDB/CREATEROLE, and have CREATE on `public`. PostgreSQL 16+ is required.
- Fixed manifest contains only ordered migrations 001–023; standalone preflight SQL files are excluded.
- SHA-256 of exact source bytes is stored in `public.key_schema_migrations`; applied checksums are rechecked before pending migrations.
- Advisory lock serializes execution. Each migration and ledger insert are in one transaction. Donor outer BEGIN/COMMIT wrappers are normalized at execution time; procedural PL/pgSQL blocks are preserved.
- Fresh initialization refuses untracked public relations, routines and custom types. Existing schemas without a ledger, and empty ledgers with existing objects, are not automatically adopted.
- Added focused tests for SHA-256, manifest sequence, outer transaction normalization and unmatched wrappers; added `npm run migrate`.
- Added root audit note `docs/audits/KEY_OS_EVENT_CORE_MIGRATION_RUNNER_2026-12-14.md` and linked it from `docs/INDEX.md`.

Important status:
- Tests have been authored but not executed. No CI rerun was triggered because the monthly Actions quota is exhausted.
- No migration was applied to any database. No PostgreSQL fresh-install/upgrade acceptance or browser rehearsal has run.
- Existing databases require a separately reviewed adoption/reconciliation path; do not point this runner at an existing business database.
- PR #169 remains draft and must not be merged on the basis of static review alone.

Next practical gates:
1. Execute focused and full Node 22+ tests on an available local/remote runner.
2. Run fresh-install and upgrade acceptance against a disposable PostgreSQL 16 database with distinct least-privilege runtime and migration roles.
3. Verify idempotent rerun, checksum drift refusal, unknown history refusal, and transaction rollback.
4. Only then proceed to manager buyer intake → agent catalogue read/matching browser acceptance.

No production database touched. No code merged to main.


### Follow-up checkpoint — migration runner behavioral test coverage (2026-12-14)

- PR #169 head at this checkpoint: `e9bcf5f948ca2caa06b4ddcbc444619297999f86` (before this register update).
- Base/main: `a25cad7f8e248bf5bc537aadacb3adc007abda97`.
- PR remains open and draft; GitHub mergeability is a branch-diff signal only, not acceptance.
- Added behavior-level test cases using an isolated PostgreSQL-client test double:
  - Fresh install applies the ordered 001–023 sequence and records all checksums.
  - Second invocation is idempotent.
  - Changed source bytes for an applied migration trigger checksum refusal before new work.
  - Unknown migration history is refused.
  - A simulated failure rolls back the failed migration and its ledger write, retaining earlier committed migrations.
- Tightened the migration-role guard to require database-level CREATE privilege (without role-level CREATEDB) as well as CREATE on `public`; this supports the initial `pgcrypto` extension bootstrap while keeping the role non-superuser.
- Updated PR description and migration-runner audit note to describe the actual implementation and remaining acceptance gates.
- Tests are authored, not executed. The test double does not substitute for a real PostgreSQL 16 acceptance run. No database was connected or migrated; no production access; no CI rerun due exhausted monthly quota.
- Next: execute the focused Node 22+ test file and full suites when a runner is available; then run the disposable PostgreSQL 16 fresh-install and failure/rollback scenarios. Keep PR draft until evidence exists.

### Follow-up checkpoint — guarded PostgreSQL 16 acceptance harness added (2026-12-14)

- PR #169 head at this checkpoint: `25ac3a2cdbe7306e4991acff39ff4f028baf9297` (before this register update).
- Base/main: `a25cad7f8e248bf5bc537aadacb3adc007abda97`.
- PR metadata: open, draft, mergeable=true. This does not mean tests passed or that the PR is accepted.
- Added `server/scripts/run-migration-runner-postgres16-acceptance.mjs` and package command `npm run test:migrations:postgres`.
- The harness is fail-closed to a local, empty PostgreSQL 16 database named `keyos_test`. It uses the existing test guard account only to verify target identity and emptiness; schema application uses a separately checked migration role; the runtime role must connect to the same database as a distinct non-privileged role with no database/schema CREATE rights.
- The harness checks fresh application of 001–023, a second idempotent invocation, full ledger order, and existence of CRM, purchase request discriminator, catalogue and queue objects.
- The focused Node tests also now cover simulated fresh install, idempotent rerun, checksum drift refusal, unknown history refusal and rollback using a PostgreSQL-client test double.
- Neither the Node test suite nor the PostgreSQL harness has been executed. No database was connected or migrated. No CI rerun due exhausted monthly quota. No production access; no merge to main.
- Next acceptance: run the focused Node test file and full suites under Node 22+, then run the guarded harness only after the local disposable `keyos_test` database and least-privilege roles have been provisioned. The runner must remain draft until real execution evidence is recorded.

### Current live checkpoint — migration acceptance harness and guards (2026-12-14)

- PR #169 head: `6d67c243c8167bed4fad3ae942b06a4ab7cc9b7a`.
- Base/main: `a25cad7f8e248bf5bc537aadacb3adc007abda97`.
- 63 commits in PR history; 30 changed files. PR is open and draft; GitHub mergeable=true is only a diff/conflict signal.
- Added guarded `npm run test:migrations:postgres` harness, local-only and restricted to an empty PostgreSQL 16 database `keyos_test`; checks target emptiness, separate roles, fresh install 001–023, idempotent rerun, ledger order and core CRM/buyer/catalogue/queue schema objects.
- The guard account is used only for target verification; migration role performs schema changes; runtime role must be distinct and lack database/schema CREATE rights.
- Migration runner now requires database-level CREATE without role-level CREATEDB, and untracked schema detection includes composite relations.
- Test-double behavior tests cover fresh install, rerun, checksum drift, unknown history and rollback. Tests are authored but not executed.
- No database connection or migration was performed; no production access; no CI rerun due exhausted monthly quota; no merge to main.
- Next step is actual Node 22+ test execution, followed by the guarded local PostgreSQL 16 harness after the disposable DB and roles are provisioned. Do not mark accepted or merge before those results.


### Follow-up checkpoint — real-PostgreSQL refusal-path coverage (2026-12-14)

- PR #169 head before this register update: `1e40a6d5177a0c83f547a275b29938b2672937a3`; base/main: `a25cad7f8e248bf5bc537aadacb3adc007abda97`.
- PR metadata at checkpoint: open, draft, mergeable=true; 66 commits, 30 changed files. Mergeability is not acceptance.
- Extended `npm run test:migrations:postgres` to exercise two refusal paths against a real PostgreSQL ledger: temporarily alter and restore migration 001's checksum, and temporarily insert and remove an unknown history row. The harness must refuse both cases before it reports PASS.
- Updated the migration-runner audit note to distinguish these real-PostgreSQL refusal checks from rollback coverage: rollback remains covered only by the test double; the harness does not yet prove PostgreSQL transactional rollback.
- These changes are authored but not executed. No PostgreSQL connection was made, no database was migrated, no CI rerun was triggered, and main remains unchanged.
- Next gate: run Node 22+ tests and the guarded PostgreSQL 16 harness when a local disposable instance is available; add a real PostgreSQL failure/rollback fixture before calling migration acceptance complete.


### Merge-base reconciliation note — main contains 9 cleanup commits (2026-12-14)

- At the current PR checkpoint, GitHub reports PR #169 as 67 commits ahead and 9 commits behind `main`; mergeable=true does not remove this review requirement.
- The 9 commits on `main` are deletions of the nine split archive parts `twenty-main (1).zip.001` through `.009`. These files are not part of the current 30-file PR diff, but the branch has not incorporated the cleanup commits.
- Do not merge the PR merely because GitHub reports mergeable=true. Before merge, reconcile the branch with `main` and preserve the archive cleanup (do not reintroduce the deleted archive parts).
- No merge-base reconciliation was performed in this checkpoint; main remains unchanged.


### Merge-base reconciliation completed — main cleanup preserved (2026-12-14)

- Created merge commit `e8158178caee5aad07f8d8e5200ee920b9a584e2` on `integration/key-os-10p-catalogue`.
- Parents: previous integration head `cfe28a3cc294c17dddf586a014a93a2a27f0bab6` and current `main` head `aab32265284c21098f86dad5f53e0b17730b74b4`.
- The merge tree explicitly removes `twenty-main (1).zip.001` through `.009`, matching the cleanup already present on main. Recursive tree verification confirmed none of the nine paths remain.
- Post-sync comparison: integration branch is 69 commits ahead and 0 behind main; the 30-file feature diff remains. PR #169 is still open and draft; GitHub reports mergeable=true.
- This is branch synchronization only. No PR merge, no main write, no CI execution, no test execution, and no database access occurred.
- Next: obtain Node 22+ execution and PostgreSQL 16 acceptance evidence. Keep the PR draft until code behavior is tested; then proceed to buyer intake/catalogue end-to-end acceptance.


### Follow-up checkpoint — real PostgreSQL rollback fixture authored (2026-12-14)

- Added a guarded acceptance scenario that runs the actual migration runner against the disposable PostgreSQL 16 target with a temporary copy of migration 023 containing deliberately invalid SQL.
- Expected assertions: migrations 001–022 remain committed; migration 023's DDL and ledger insert are rolled back; the unmodified migration 023 then applies successfully; the next invocation is idempotent.
- The harness already includes real-PostgreSQL checksum-drift and unknown-history refusal checks.
- No local Node/PostgreSQL runtime was available through this GitHub-only execution path, so none of these tests have been run. This is not a pass.
- Branch synchronization remains complete: integration is based on current main with 0 commits behind; main has not been modified by this work.
- PR #169 remains draft. No production DB access, no schema migration, no CI execution, no merge.

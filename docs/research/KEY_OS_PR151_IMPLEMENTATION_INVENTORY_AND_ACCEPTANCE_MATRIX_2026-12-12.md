# KEY OS — PR #151 implementation inventory and acceptance matrix

**Review date:** 2026-12-12  
**Repository:** `nivsuvorov-wq/Agency`  
**Branch:** `feature/key-os-workflow-steps-integrated`  
**PR:** #151 — draft, open, not merged  
**Reviewed head:** `9453fc969bf005f4fe10e46677c519f28414be54`  
**Base:** `feature/key-os-twenty-workspace-foundation` at `27124329e1b2cd1e0f994f1a0991fbcebb117a45`

## 1. Executive result

The current PR contains 88 changed files, 443 commits, 11,516 additions and 157 deletions. The file inventory is:

| Area | Files | Assessment |
|---|---:|---|
| Event Core SQL migrations | 12 | Nine workflow-infrastructure migrations (045–053), two showing migrations (054–055), one signed-contract evidence migration (056) |
| Event Core source | 22 | Domain changes plus a disproportionately large workflow execution/effect/reconciliation implementation |
| Tests / PostgreSQL assertions | 11 | Test source exists; current PR head has no associated pull-request workflow runs returned by GitHub |
| Local Admin UI | 1 | Showing, analytics and signed-contract-related UI changes; attachment upload/review UI is not present |
| Project documentation | 38 | Extensive audits, designs, contracts and roadmap updates |
| Candidate documentation | 3 | Workflow/security contracts and lead lifecycle proposal |
| Decision register | 1 | Decision status updates |
| **Total** | **88** | **Large mixed-scope integration PR; not a single validated release unit** |

**Core finding:** PR #151 combines two very different kinds of work:
- useful agency-facing CRM completion: showing operations, follow-up, reporting, signed-contract outcome semantics;
- a large generic workflow security/control-plane expansion that is not connected to an executable workflow handler or real provider.

The first group is aligned with KEY OS product value. The second group is much more infrastructure than the current agency use cases justify and remains non-operational. It should not be treated as a reason to continue expanding the workflow engine.

This is a static source/documentation inventory. It is not a code-quality sign-off or runtime acceptance.

## 2. PR and verification status

- PR #151: `open`, `draft=true`, `merged=false`, `mergeable=false`.
- Reviewed head SHA: `9453fc969bf005f4fe10e46677c519f28414be54`.
- Base branch is the Twenty workspace foundation branch, not the default branch.
- GitHub Actions workflow-run lookup for the reviewed head and `pull_request` event returned an empty list.
- No current test execution, PostgreSQL acceptance, browser acceptance, migration application or deployment is evidenced by this review.
- Server package declares Node `>=22`; scripts include:
  - `npm test` → `node --test --test-concurrency=1 tests/*.test.mjs`
  - `npm run test:postgres`
  - `npm run test:postgres:safe` → guarded PostgreSQL 16 acceptance runner.
- No claim is made that any of these scripts passed.

## 3. Functional inventory and disposition

### A. Twenty-derived CRM foundations

Most of the original Twenty-derived CRM workspace work is already in the PR's ancestry rather than newly introduced by the latest diff. The current PR file list is therefore not a complete list of all CRM capabilities in the branch.

The donor audits and current branch evidence indicate source-level foundations for:
- metadata-driven objects, fields and relations;
- saved views, table/Kanban/calendar modes and recursive filter groups;
- record pages, widgets and custom-field visibility;
- global search and browser history/context restoration;
- tasks, interactions, calendar and record timeline;
- role/record/action authorization foundations;
- sales, marketing, operations, finance and agent KPI read models.

**Disposition:** retain these as the chosen architecture. Do not rebuild them. The outstanding program work is acceptance across the real agency roles and object types, permission verification, and targeted UX gap closure. This inventory does not certify their runtime completeness.

### B. Showing and follow-up — product-aligned implementation

Changed files include:
- `sql/054_crm_showing_integrity.sql`
- `sql/055_crm_showing_recontact_tasks.sql`
- `src/crm-calendar-event-repository.mjs`
- `src/crm-notification-repository.mjs`
- `src/crm-sales-analytics-repository.mjs`
- `src/crm-widget-aggregation-repository.mjs`
- `src/crm-http.mjs`
- `src/local-admin/public/app.js` (single UI file in the PR)
- showing-related unit/PostgreSQL assertions and design documents.

Source review confirms:
- A showing is represented by the existing calendar event with explicit purpose, not a second showing aggregate.
- The event-time responsible agent, attendance outcome and post-showing follow-up/recontact are connected to existing event/task/interaction/notification primitives.
- Manager correction of attendance and no-show recontact rules are implemented at repository level.
- Existing Sales Analytics and Widget Aggregation are extended rather than replaced by a new analytics subsystem.
- Appointment-date showing metrics are kept distinct from lead-cohort funnel metrics.

**Disposition:** keep. This is a genuine agency workflow improvement and is aligned with both the Topnlab domain audit and the Twenty calendar/activity patterns.

**Acceptance still required:** migrations 054/055 are unapplied; verify event creation, role scope, attendance, correction, duplicate/idempotent follow-up, cancellation/reopening, overdue notifications, analytics cohort boundaries and browser behavior.

### C. Signed-contract confirmation — correct business rule, incomplete operational chain

Changed files include:
- `sql/056_deal_signed_contract_evidence.sql`
- `src/deal-lifecycle-repository.mjs`
- `src/crm-attachment-repository.mjs`
- `src/crm-http.mjs`
- `src/authz.mjs`
- `src/crm-sales-analytics-repository.mjs`
- deal lifecycle and HTTP tests, PostgreSQL assertions, Local Admin changes and design documents.

Source review confirms:
- Booking remains distinct from contract signing.
- `contract_signed` requires a deal attachment reference and signed timestamp.
- The referenced attachment must belong to the same deal and be `available`, `scan_result='clean'`, have SHA-256 and `scanned_at`.
- Confirmation uses the manager-only `deal.contract.confirm_signed` action.
- Sales Analytics derives `won` from the append-only signed-contract lifecycle event, while operational completion remains separate.
- Evidence referenced by a signed lifecycle event cannot be soft-deleted through the attachment repository.

**Critical dependency gap:** the attachment repository's upload-completion path currently moves uploads to `quarantined`; the reviewed code does not establish a trusted scanner/hash pipeline that promotes an object to `available`. The Local Admin deal page also does not yet provide the complete upload/list/download and manager-review experience. Therefore the signed-contract command is guarded, but the end-to-end agent-upload → manager-review → confirm-signing path is not yet usable.

**Disposition:** keep the business semantics and narrow authorization/evidence guard. Do not expand into AI/OCR or a generic document platform. Complete the secure attachment lifecycle and existing deal-page UI before calling this workflow done.

### D. Workflow runtime / action effect / cryptographic control plane — overbuilt and not operational

Changed files include:
- migrations 045–053 (nine migrations);
- `crm-workflow-execution-repository.mjs` (about 1,000 lines in the reviewed source);
- action-effect repository and contracts;
- provider registry, executor contract, reconciliation verifier;
- signing-key lifecycle/control-plane contract and wake receipts;
- expanded PostgreSQL assertion source and extensive design documentation.

Source review confirms substantial persistence and contract machinery:
- execution/step persistence and lease fencing;
- durable action-effect state machine;
- provider registry snapshots pinned to executions;
- reconciliation evidence and append-only receipts;
- signing-key identity/version contracts;
- durable wake receipts and resume contracts.

However:
- `background-worker.mjs` registers `system.noop.v1` and `calendar.meeting_reminder.v1`; it does **not** register `crm.workflow.execute.v1`.
- No end-to-end generic workflow handler/runner is connected to the queue.
- No concrete provider adapter, production KMS signer/verifier integration, external provider dispatch or automatic reconciliation is established.
- The control-plane contracts and persistence therefore do not equal an operational workflow automation feature.
- No concrete agency automation has been approved that requires this generic machinery.

**Disposition:** freeze additional workflow-runtime and cryptographic-control-plane expansion. Do not remove the existing work blindly in this inventory pass. Before merge/release, the owner and technical reviewer should decide whether the workflow-only migrations/contracts remain as dormant groundwork or are split out of the product delivery PR. No additional workflow migrations or handlers should be added until a concrete agency use case is approved and a minimal vertical slice can run end to end.

### E. Documentation and scope control

The PR contains a large set of valuable audits and design records. The risk is that design documents become mistaken for delivered features.

**Disposition:** retain evidence documents, but use the master roadmap as the only priority authority. Mark each item as source-present, partial, design-only, not-found, runtime-verified or deferred. Historical implementation logs must not create new priorities.

## 4. Capability status register

| Capability | Status | Priority | Decision / next action |
|---|---|---:|---|
| Twenty CRM workspace foundations | `source-present / runtime-unverified` | P0 | Acceptance matrix; no rewrite |
| Saved views and nested filters | `source-present / runtime-unverified` | P0 | Test object coverage, role scope, legacy compatibility and SQL safety |
| Record pages/widgets/metadata | `source-present / runtime-unverified` | P0 | Test actual agent/manager pages and field permissions |
| Global search/navigation | `source-present / runtime-unverified` | P0 | Test coverage, relevance, scope and history |
| Tasks/calendar/interactions | `source-present / partial` | P0 | Test full daily workflow |
| Showing workflow | `source-present / partial` | P0 | Apply only after approval; PostgreSQL and browser acceptance |
| Showing analytics | `source-present / partial` | P0 | Verify cohort/attribution and query compatibility with migrations 054/055 |
| Signed-contract semantics | `source-present / partial` | P0 | Preserve manager-confirmed won milestone |
| Attachment security scan/promotion | `not-found / incomplete` | P0 dependency | Implement trusted scanner/hash path; fail closed |
| Deal attachment UI | `not-found / incomplete` | P0 dependency | Add controls inside existing deal page |
| Generic workflow runtime | `design + persistence / not operational` | Frozen | No expansion; explicit scope decision before merge |
| Provider action dispatch/KMS | `design-only / no live adapter` | Frozen | No real provider claims |
| Property publication / Avito | `design-only / deferred` | P1 deferred | Do not implement until owner reopens |
| Import/export | `not-found` | P1 candidate | Select first source and dedup rules after core acceptance |
| PBX call synchronization | `not-found / provider undecided` | Conditional | Wait for provider decision |
| Service cases | `not-found / scope undecided` | Conditional | No schema until approved |

## 5. Acceptance matrix — next validation work

| ID | Area | Required acceptance | Evidence required |
|---|---|---|---|
| A1 | Unit suite | Run all `tests/*.test.mjs` under Node 22+ | Full command output and exit code |
| A2 | PostgreSQL 16 | Run guarded acceptance including all migrations in order, repeat/idempotency and rollback/safety checks | Runner output, schema state, no production DB |
| A3 | Saved views/filters | Legacy and nested filters; manager/agent scope; injection and custom-field visibility | Unit + PostgreSQL assertions |
| A4 | Permissions | Object, record, field and named action matrix for actual roles | Positive and negative tests per route/repository |
| A5 | Showing | Create/edit/cancel/complete; attendance; manager correction; follow-up idempotency; no-show reopen | PostgreSQL + browser walkthrough |
| A6 | Analytics | Lead cohort vs appointment cohort; agent attribution; won vs completed | SQL fixtures + API/UI assertions |
| A7 | Signed contract | Upload → quarantine → trusted scan → available → manager review → confirm; unauthorized and replay attempts denied | Storage/scanner integration + PostgreSQL + browser |
| A8 | Regression | Search, workspace history, record pages, tasks/calendar unaffected | Browser acceptance |
| A9 | Workflow scope | Confirm no user-facing automation is represented as available until handler and approved use case exist | Architecture review; no runtime pass claim |

**Execution status:** none of A1–A9 was run in this inventory pass. The current GitHub Actions lookup returned no workflow runs for the reviewed head. Do not infer success or failure from absence of runs.

## 6. Recommended PR decomposition / release decision

Do not merge PR #151 as one 88-file feature bundle without an explicit scope review.

Preferred delivery split:
1. **CRM foundation baseline** — existing Twenty-derived workspace foundation, validated separately against its own acceptance gates.
2. **Agency workflow slice** — showing, follow-up and related analytics; migrations 054/055 and associated source/tests/UI.
3. **Signed-contract slice** — migration 056 and related lifecycle/auth/analytics changes, but only when secure attachment scanning and deal-page controls are included and tested.
4. **Workflow infrastructure** — migrations 045–053 and cryptographic provider control-plane contracts: separate architectural decision; frozen, not presented as an agency feature.

This is a proposed decomposition, not an instruction to rewrite branch history or delete commits immediately. First identify which PR ancestry already contains the CRM foundation and which changes can be isolated without destabilizing dependencies.

## 7. Immediate work order

1. **WP-01a — inventory correction:** reconcile PR ancestry and the current base branch; determine which CRM capabilities are inherited from earlier PRs versus added here.
2. **WP-01b — scope decision:** freeze workflow expansion and decide whether migrations 045–053 remain in this delivery or are split into a separate dormant foundation PR.
3. **WP-02 — validation:** obtain a working CI runner/log; run unit suite and guarded PostgreSQL 16 acceptance. Then browser acceptance for CRM workspace, permissions and showing.
4. **WP-03 — signed-contract completion:** trusted attachment scanning/hash/promotion, deal-page attachment controls and manager confirmation; then end-to-end acceptance.
5. **Only after these gates:** reopen import/export or publication work according to the master roadmap.

## 8. Review limitations

This review inspected PR metadata, changed-file inventory, current branch source for the worker, workflow execution repository, action-effect repository, showing/calendar/notification/analytics repositories, attachment repository, deal lifecycle repository, runtime wiring and migrations 054–056. It also checked the server package scripts and queried GitHub Actions runs for the reviewed head.

It did not perform a full line-by-line security audit of all 88 files, execute tests, provision PostgreSQL, run a browser, apply migrations, validate S3 storage, connect a scanner/KMS/provider, or deploy the system. Findings marked source-present are not runtime-verified.

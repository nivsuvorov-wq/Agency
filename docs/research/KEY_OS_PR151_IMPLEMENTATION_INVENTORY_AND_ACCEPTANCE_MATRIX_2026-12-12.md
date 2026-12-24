# KEY OS — PR #151 implementation inventory and acceptance matrix

**Review date:** 2026-12-24  
**Repository:** `nivsuvorov-wq/Agency`  
**Branch:** `feature/key-os-workflow-steps-integrated`  
**PR:** #151 — closed, unmerged (closed 2026-12-13; not merged into main)  
**Historical review checkpoint:** `1580e59dfceef6149df37994e5d1598a9fc21c46` (not the final PR head; see final head and live metadata below)  
**Base:** `feature/key-os-twenty-workspace-foundation` at `27124329e1b2cd1e0f994f1a0991fbcebb117a45`

**Scope note:** This document inventories the PR #151 donor branch relative to its feature-branch base; it is not a description of current default `main`. “Source-present” below refers to the reviewed PR head unless explicitly labelled current main. PR #151 was closed without merging into main.

## 1. Executive result

PR #151 remains a large mixed-scope integration. Consult the live PR metadata for current file/commit counts; these counts change as inventory and audit addenda are committed and must not be interpreted as runtime validation. These are PR-level GitHub counts, not a claim that every changed line has been runtime-validated. The file inventory is:

| Area | Files | Assessment |
|---|---:|---|
| Event Core SQL migrations | 17 | Workflow (045–053), showing (054–055), signed-contract evidence (056), calendar (057), attachment scan/review (058–059), optional signed-contract evidence correction (060), developer document handoff (061) |
| Event Core source | 32 | Domain changes plus a disproportionately large workflow execution/effect/reconciliation implementation |
| Event Core tests | 28 | Unit tests and PostgreSQL acceptance/assertion source; existence does not establish passing execution |
| Local Admin public assets | 2 | Main UI and styles; browser acceptance remains unverified |
| Local Admin source | 1 | Event Core auth proxy |
| Local Admin tests | 3 | Auth proxy, CRM deep-link and Local Admin tests |
| Project documentation | 50 | Audits, designs, contracts, implementation inventory and roadmap updates, including developer handoff V1 |
| Candidate documentation | 4 | Server and candidate architecture/security documentation |
| Other candidate files | 4 | Decision register, package manifest, README and environment example |
| Categorized subtotal | 141 | Reconciled to the complete live PR file list. |
| Unclassified against live PR file count | 0 | All 141 changed-file entries are assigned: migration 061 and developer handoff V1 are included in the corrected category counts above. |
| **Live PR total (2026-12-24)** | **141** | PR-level metadata only; not a single validated release unit. |

**Core finding:** PR #151 combines two very different kinds of work:
- useful agency-facing CRM completion: showing operations, follow-up, reporting, signed-contract outcome semantics;
- a large generic workflow security/control-plane expansion that is not connected to an executable workflow handler or real provider.

The first group is aligned with KEY OS product value. The second group is much more infrastructure than the current agency use cases justify and remains non-operational. It should not be treated as a reason to continue expanding the workflow engine.

This is a static source/documentation inventory. It is not a code-quality sign-off or runtime acceptance.

## 2. PR and verification status

- PR #151: `closed`, `draft=false`, `merged=false`, closed at 2026-12-13T22:07:55Z; it was not merged into default `main`.
- Final PR #151 head: `1fa2084685d6b5cb7eb2436139e1cf3542be9880` on `feature/key-os-workflow-steps-integrated`; base: `27124329e1b2cd1e0f994f1a0991fbcebb117a45` on `feature/key-os-twenty-workspace-foundation`.
- Live PR #151 metadata checked 2026-12-24: 717 commits, 141 changed files, 15,808 additions and 317 deletions. These are PR-level counts, not evidence that the changes are integrated into main or runtime-validated.
- PR #152: `closed`, `merged=true`, merged at 2026-12-13T22:01:48Z; its 22 commits / 9 files were merged into `feature/key-os-workflow-steps-integrated` at base `a264226d51da2dca69623a38fe184e0d147af0f0`. This was a merge into the PR #151 feature branch, not into default `main`.
- Historical CI check: three workflows were recorded failing on the earlier PR #151 branch baseline `a264226d51da2dca69623a38fe184e0d147af0f0` and on stacked PR #152. Job-step responses contained no step data and job-log downloads returned storage 404; exact causes could not be established. This is not a current CI result for final PR #151 head `1fa2084685d6b5cb7eb2436139e1cf3542be9880`.
- No workflow status for the final PR #151 head was established in this metadata refresh. No GitHub Actions workflow was triggered.
- Unit, PostgreSQL and browser acceptance remain unverified; no live migration or deployment is claimed.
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
- `contract_signed` requires a signed timestamp; an attachment reference is optional supporting evidence.
- When an optional attachment is supplied, it must belong to the same deal and be `available`, `scan_result='clean'`, have SHA-256 and `scanned_at`; manager review status does not gate signing.
- Confirmation uses the manager-only `deal.contract.confirm_signed` action.
- Sales Analytics derives `won` from the append-only signed-contract lifecycle event, while operational completion remains separate.
- Evidence referenced by a signed lifecycle event cannot be soft-deleted through the attachment repository.

**Current integration boundary:** the source contains a ClamAV INSTREAM scan path, MIME/OOXML validation, SHA-256 verification, quarantine promotion and stale-scan recovery. Optional S3 runtime wiring has been added to the active Event Core server, but S3 remains disabled by default and production provisioning plus full PostgreSQL/S3/ClamAV acceptance are still unverified. The Local Admin deal page has upload/list/download controls and a manager review queue; browser acceptance remains unverified.

The signed-contract lifecycle has now been corrected: signed_at remains required; an attachment is optional; when supplied it must be clean, available, integrity-verified and linked to the same deal. The manager-review status is not a prerequisite. Manager-only confirmation remains a commercial control based on the developer's signing status, not legal document approval.

**Disposition:** finish the business workflow and handoff checklist, and retain secure file handling only for files the agency has a justified need to keep. Do not expand into AI/OCR or a legal-document platform.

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
| A7 | Signed contract | Authorized manager confirms developer signing status + signed date; optional file evidence must be clean/available; internal review is not required | PostgreSQL + browser + optional storage/scanner integration |
| A8 | Regression | Search, workspace history, record pages, tasks/calendar unaffected | Browser acceptance |
| A9 | Workflow scope | Confirm no user-facing automation is represented as available until handler and approved use case exist | Architecture review; no runtime pass claim |

**Execution status:** none of A1–A9 was run in this inventory pass. The current GitHub Actions lookup returned no workflow runs for the reviewed head. Do not infer success or failure from absence of runs.

## 6. Recommended PR decomposition / release decision

Do not merge PR #151 as one 88-file feature bundle without an explicit scope review.

Preferred delivery split:
1. **CRM foundation baseline** — existing Twenty-derived workspace foundation, validated separately against its own acceptance gates.
2. **Agency workflow slice** — showing, follow-up and related analytics; migrations 054/055 and associated source/tests/UI.
3. **Signed-contract slice** — migrations 056/060 and related lifecycle/auth/analytics changes; manager confirmation must work without file upload, while any retained attachment remains subject to secure scanning.
4. **Workflow infrastructure** — migrations 045–053 and cryptographic provider control-plane contracts: separate architectural decision; frozen, not presented as an agency feature.

This is a proposed decomposition, not an instruction to rewrite branch history or delete commits immediately. First identify which PR ancestry already contains the CRM foundation and which changes can be isolated without destabilizing dependencies.

## 7. Immediate work order

1. **WP-01a — inventory correction:** reconcile PR ancestry and the current base branch; determine which CRM capabilities are inherited from earlier PRs versus added here.
2. **WP-01b — scope decision:** freeze workflow expansion and decide whether migrations 045–053 remain in this delivery or are split into a separate dormant foundation PR.
3. **WP-02 — validation:** obtain a working CI runner/log; run unit suite and guarded PostgreSQL 16 acceptance. Then browser acceptance for CRM workspace, permissions and showing.
4. **WP-03 — signed-contract completion:** developer handoff/status, manager-confirmed signing with signed date, optional secure file evidence and end-to-end acceptance.
5. **Only after these gates:** reopen import/export or publication work according to the master roadmap.

## 8. Review limitations

This review inspected PR metadata, changed-file inventory, current branch source for the worker, workflow execution repository, action-effect repository, showing/calendar/notification/analytics repositories, attachment repository, deal lifecycle repository, runtime wiring and migrations 054–056. It also checked the server package scripts and queried GitHub Actions runs for the reviewed head.

It did not perform a full line-by-line security audit of all 88 files, execute tests, provision PostgreSQL, run a browser, apply migrations, validate S3 storage, connect a scanner/KMS/provider, or deploy the system. Findings marked source-present are not runtime-verified.


---

## Source recheck addendum — current PR head `fcb93b790c14fca176c045df90298aaf210f6afd`

The attachment-related rows and statements above are superseded by this source recheck. The current branch contains additional implementation that was not represented in the earlier inventory.

### Corrected attachment status

| Capability | Current source evidence | Correct status |
|---|---|---|
| ClamAV client | `src/clamav-scanner.mjs`; active server reads `CLAMAV_HOST` and passes the scanner into CRM runtime | Implemented, runtime configuration only; no real daemon acceptance |
| Scan/hash/promotion | `src/crm-attachment-repository.mjs` validates content, compares byte count/SHA-256, scans, promotes quarantine to blob, and commits `available` only after a clean verdict | Source-present; integration unverified |
| File content validation | `src/attachment-content-validator.mjs` checks supported signatures, filename/MIME agreement, OOXML ZIP structure, CRC and expansion limits | Source-present; security test coverage/runtime unverified |
| S3 adapter/runtime | `src/s3-compatible-attachment-storage.mjs` plus `src/attachment-storage-runtime.mjs`; `server.mjs` lazily constructs the AWS SDK client and injects storage into CRM runtime | Runtime wiring present; disabled by default; package-lock is not synchronized with new AWS SDK dependencies |
| Active storage configuration | `server.mjs` calls `createAttachmentStorageFromEnv`; private storage remains disabled by default; when enabled, ClamAV is mandatory | Production endpoint/bucket/credentials and daemon are not provisioned; uploads remain disabled |
| Stale scan recovery | Existing background worker invokes `createAttachmentScanRecovery` on a bounded interval and returns stale scans to retryable quarantine | Source-present; PostgreSQL runtime acceptance unverified |
| Orphaned S3 object reconciliation | No S3 list/reconciliation operation is present in the adapter or worker | Not implemented |
| Deal attachment UI | Local Admin renders deal attachments, upload controls, scan/review statuses and download controls | Source-present; browser acceptance unverified |
| Manager review | Authenticated manager review queue and approve / reject / request-changes actions are present in API, repository and Local Admin | Source-present; authorization/browser acceptance unverified |
| Signed-contract gate | Manager confirmation requires signed_at; optional same-deal attachment must be clean/available/integrity-verified; internal review is not required | Source correction implemented; migration and end-to-end acceptance pending |

### Important implementation nuance

The scan path is diskless and bounded, but it is not a direct S3-to-ClamAV streaming pipeline: the repository first collects the quarantined object into a buffer capped at 50 MiB, validates it, and then passes that buffer to the ClamAV INSTREAM client. The process concurrency is limited to one attachment pipeline per Event Core process. Keep these memory and scaling characteristics explicit in deployment sizing.

### Remaining release blockers

1. Regenerate and commit package-lock.json for the declared AWS SDK dependencies; verify the selected package versions exist and npm ci succeeds. Until then, a clean install is not established.
2. Provision a real private S3-compatible endpoint/bucket and ClamAV daemon only if the agency's approved retention policy requires stored files. Keep storage disabled unless the complete configuration is valid; never silently fall back to a public or local store.
3. Add bounded orphan/stale-object reconciliation. It must compare only canonical KEY OS attachment keys against database state, apply a conservative minimum object age, and delete only objects proven not to be the current live object for a non-deleted attachment. Database/list failures must fail closed.
4. Add a real integration harness for PostgreSQL, private S3-compatible storage and ClamAV if agency uploads are retained. Cover clean/EICAR, scanner outage/timeout, malformed response, size/content mismatch, promotion failure, retry/recovery, optional manager review, download authorization and signed-contract confirmation with and without a file.
5. Run Node 22 unit tests, guarded PostgreSQL 16 acceptance and browser acceptance; record commands, commit SHA and exit codes. The current PR-head workflow lookup returned no runs, so there is no evidence of a passing CI run.
6. Keep PR #151 Draft and do not merge/deploy until these gates pass.

### Scope correction

The manager review UI and deal-page attachment controls are already present in source. Do not rebuild them. The next implementation focus is the active private-storage composition and safe object reconciliation, followed by end-to-end acceptance. AI/OCR and generic document intelligence remain out of V1.


## S3 runtime integration progress — source committed, validation pending

The active Event Core composition now imports `createAttachmentStorageFromEnv`, constructs the attachment storage adapter and injects it into `createFirstSliceCrmRuntime`. The storage remains disabled by default. When explicitly enabled, startup validates bucket/region, credential pairing, endpoint TLS and path-style settings. Production HTTP endpoints are rejected; a ClamAV host is mandatory whenever private S3 storage is enabled. The S3 client is closed during graceful shutdown.

Added:
- `src/attachment-storage-runtime.mjs` — fail-closed environment configuration and AWS SDK composition.
- `tests/attachment-storage-runtime.test.mjs` — disabled-by-default and invalid-configuration cases.
- updated `tests/server-wiring.test.mjs` — active S3/ClamAV composition assertions.
- `.env.example` — server-only private S3 settings.
- `package.json` — AWS SDK client and presigner dependencies.

**Important outstanding dependency task:** `package-lock.json` has not yet been regenerated for the two newly declared AWS SDK dependencies. Do not run `npm ci` or claim the test suite passes until the lockfile is regenerated and committed. The SDK packages must be installed from the lockfile before enabling S3.

**Still not done:** no bucket, credentials, endpoint or ClamAV daemon were provisioned; no live S3 request or PostgreSQL/S3/ClamAV integration test was run. The adapter does not yet include object listing/orphan reconciliation. Storage must remain disabled in every environment until the lockfile and deployment configuration are complete.


---

## Product-scope decision addendum — single-agency / developer legal handoff (2026-12-11)

The owner confirmed KEY OS is for one internally operated real-estate agency only. The agency works with developers whose own legal structures prepare, review and process transaction documents. This changes the product boundary and supersedes any earlier implication that KEY OS should provide a full legal-document approval workflow.

### Decision
- KEY OS owns agency CRM records, deal progress, operational checklist, document-request/receipt/handoff timestamps, responsible agent and developer-side status tracking.
- The developer's legal team owns legal preparation, legal review, signing package and registration process.
- A manager's signed-contract confirmation is a sales-lifecycle milestone, not a legal review of uploaded documents.
- Do not require manager approval of every uploaded file by default. Existing manager-review API/UI can remain dormant or be used only as an explicitly enabled internal completeness check.
- Do not collect passports, bank statements, income proofs or other sensitive documents merely because the developer requests them. Retain only the minimum agency copy with documented purpose, access and retention rules.
- If the agency does retain files, private storage, malware scanning, content validation, integrity checks and authorization remain mandatory. No unsafe upload bypass is authorized.
- AI/OCR, legal drafting, e-signature, legal-document classification and a separate legal workspace are out of V1.

### Roadmap correction
The next product-facing document work is a lightweight developer-handoff checklist and status timeline, not additional ClamAV/S3/manager-review features. The existing attachment security implementation is retained as a conditional capability for agency-held files; production storage and scanner provisioning should be completed only when the agency's actual document-retention policy and file use case are confirmed. No existing code or migration is deleted in this scope correction.

### Verification boundary
This addendum changes product priorities and acceptance criteria only. It does not change runtime code, migrations, permissions, data retention configuration or production storage state. PR #151 remains Draft/Open and unmerged; no tests, migrations or deployment were run by this decision update.


---

## Implementation addendum — optional signed-contract evidence (2026-12-11)

The lifecycle, HTTP boundary, deal-page UI and PostgreSQL acceptance fixture have been updated to match the owner's single-agency/developer-legal model:

- manager-only contract_signed confirmation still requires a valid signed_at and the existing named authorization;
- an attachment is optional; when supplied it must be same-deal, available, malware-clean and SHA-256 verified;
- manager review status no longer gates signed confirmation;
- the deal page offers an optional evidence attachment selector and permits confirmation without a file;
- migration 060 supersedes migration 056's mandatory-evidence check;
- PostgreSQL acceptance now applies migrations 056, 058, 059 and 060 and covers both optional evidence and no-file signing.

Source changes are committed, but no unit test, PostgreSQL acceptance, browser test, production storage test or deployment is claimed. Verify current CI for the latest PR head before treating this implementation as accepted.

## Implementation reconciliation — signed-contract milestone hardening (2026-12-11)

Source read-back confirms the owner-approved rule was already implemented before this pass: no attachment is required; signed date is required; manager review state is not a gate; optional evidence must be same-deal and technically clean/available/integrity-verified; manager-only named authorization remains. Migration 060 is the forward correction to migration 056. The Local Admin form already supports no-file confirmation and optional evidence selection.

This pass added a narrow validation guard in deal-lifecycle-repository.mjs: signed_at cannot be more than five minutes in the future (future_signed_at), with a corresponding unit-test case. The five-minute tolerance is for clock skew between systems. The test source was committed but not executed. No PostgreSQL migration, browser test, CI run, deployment or production storage activation is claimed.

## Current verification refresh — 2026-12-11 12:15 UTC

This addendum supersedes earlier statements in this document that no workflow runs were returned.

### Historical PR facts — 2026-12-11 (superseded by §12 live metadata recheck — 2026-12-24)

- PR #151 is still Draft / Open / unmerged. Current head `a264226d51da2dca69623a38fe184e0d147af0f0`; base `27124329e1b2cd1e0f994f1a0991fbcebb117a45`; GitHub reports 694 commits and 139 changed files.
- PR #152 is a separate Draft / Open PR stacked directly on PR #151. It adds the V1 developer handoff milestones using migration 061 and the existing append-only lifecycle; current inspected diff is 9 files. It must not be merged independently.
- PR #151's description has been corrected to match the live 694-commit / 139-file metadata. Its implementation inventory table has also been refreshed to 139 files.

### CI evidence and source-level blocker

- All three workflows fail on the exact PR #151 head and also fail on PR #152. Rerunning the three failed workflows on the PR #151 head produced the same failures.
- GitHub returns `logs_url: null` and `steps: null` for the failed jobs; downloading logs returns storage 404 and no artifacts exist. The exact runtime failure messages are unavailable.
- One independent deterministic source issue is confirmed: Event Core server `package.json` declares `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner`, while the matching `package-lock.json` root dependency set contains only `argon2` and `pg`. The canonical source-tree workflow runs `npm ci`, so the lockfile must be regenerated and the lockfile checksum manifest refreshed before this source baseline can pass clean installation. Do not hand-edit transitive lock metadata.
- No local unit, PostgreSQL 16, browser or production migration acceptance was executed. No database was changed and no deployment occurred.

### Handoff lifecycle correction in stacked PR #152

- New and legacy pre-contract paths now require `documents_handed_to_developer` before `contract_preparation`.
- Legacy `documents_preparation` and `mortgage_approval` states continue through the handoff path; already-progressed deals at `contract_preparation` or later are unaffected.
- Transition policy is exported as deeply frozen constants for direct unit assertions. A test verifies the exact allowed path and rejects the previous bypass.
- At this 2026-12-11 checkpoint, PR #152 was draft and runtime-unverified. The later live metadata recheck in §12 supersedes that status: PR #152 closed merged into the PR #151 feature branch at 1fa2084; this was not a merge into default main.

### Next release gates

1. Regenerate Event Core server `package-lock.json` from the exact declared `package.json` using npm, then update the lockfile checksum manifest.
2. Diagnose the CI runner/job failure from actual job logs once GitHub exposes them; rerun the canonical workflow.
3. Execute Node unit tests and guarded PostgreSQL 16 acceptance against the committed source.
4. Execute browser acceptance for agent and manager workflows.
5. Only then decide whether PR #151 should be split before integration; keep the generic workflow runtime frozen and outside the agency's first release scope.


### Clarification after inspecting workflow definitions and runtime imports

- The AWS SDK packages must **not** be removed from `package.json` as a workaround: `src/attachment-storage-runtime.mjs` dynamically imports both packages when S3 attachment storage is explicitly enabled, and `src/s3-compatible-attachment-storage.mjs` implements the adapter contract.
- The lockfile mismatch is a proven clean-install defect: the manifest declares both AWS packages, but the root package entry in the lockfile does not. It is not proven to be the cause of the currently observed GitHub Actions failures.
- The current failed source-tree run contains 15 failed matrix jobs; the Local Admin and first CRM workflows also fail. All three runs finish within seconds. GitHub's job API exposes no steps, runner details or logs for these failed jobs. Therefore we cannot conclude that npm, tests, PostgreSQL, or browser steps actually started; do not attribute these failures to source-code tests without evidence.
- The current execution environment cannot reach the npm registry (a metadata request timed out), and no npm cache contains the AWS packages. The lockfile has deliberately not been hand-edited. The correct repair requires running npm's lockfile generator in a registry-connected trusted environment, then refreshing `KEY_OS_CANDIDATE_POSTGRES16_LOCKFILES_2026-11-01.sha256`.
- No new Actions run or test execution was started during this follow-up. Existing failure records were inspected only.

## Showing donor-parity implementation refresh — 2026-12-11

The showing repository was rechecked against Victory's public ViewingSchedule implementation. KEY OS now adds a same-property scheduled-showing overlap guard to the existing calendar-event repository. The guard uses half-open interval comparison, excludes the event being updated, and executes after canonical property/project row locks inside the same transaction as the event/property write. Property inventory must still be available.

The earlier project status gate (active|completed) was removed because it was borrowed from booking semantics and was not validated as a viewing rule. Project eligibility for viewings remains unresolved. The current property-link junction cannot represent project-only appointments although the domain contract allows them; slot collision handling is therefore complete only for property-linked appointments.

Source files:
- Event Core: crm-calendar-event-repository.mjs — AUTHORED / FETCHED BACK
- Targeted fixtures: crm-calendar-event-availability.test.mjs — AUTHORED / NOT_RUN
- Event Core README, donor audit and master roadmap — UPDATED / FETCHED BACK

Acceptance:
- Unit tests: NOT_RUN
- GitHub Actions / CI: NOT RUN (do not launch; Actions limits are exhausted)
- PostgreSQL concurrency/race acceptance: NOT_RUN
- Browser acceptance: NOT_RUN
- Production migration/deployment: NOT RUN

Do not claim the lock-based race behavior is accepted until PostgreSQL concurrency acceptance is performed in an explicitly approved environment.

## Project-only showing target gap — design complete, implementation gated

Static trace now covers the full path: migration 057, Event Core repository, CRM HTTP allowlists, runtime composition, real-estate catalog routes and Local Admin property picker.

- Existing implementation supports multiple property targets only.
- Domain proposal allows multiple projects and properties, including a project-only visit.
- The generic record relation subsystem is not a suitable drop-in because its object registry and visibility projection do not cover calendar events/projects/properties, and its association lacks typed inventory FKs.
- The recommended next schema is a typed event-inventory junction with mandatory project FK and nullable property FK, composite property/project integrity, partial uniqueness, ordered targets and migration-057 backfill.
- Proposed migration number at the inspected branch snapshot: 066. This is a plan only; no migration file was created.
- The design and unresolved policy questions are recorded in `docs/research/KEY_OS_SHOWING_PROJECT_AND_PROPERTY_TARGETS_DESIGN_2026-12-12.md`.

**Owner decision recorded:** developer owns inventory availability and reservation confirmation. KEY OS does not reserve/hold/lock properties or projects. A project-only showing does not block all other showings in the ЖК. Availability is informational and must not hard-reject a showing solely because the latest cached property status is not `available`. A reservation may be recorded only from explicit developer/authorized-system confirmation with source and timestamp. The Event Core hard availability gate and same-property overlap rejection have now been removed (source commit `55494d75ecdf57764c20d927a7f80d3802c9d0d9`). Showing target validation resolves property identity only; it does not inspect cached status or lock inventory rows. A calendar/logistics overlap policy remains unapproved and is not enforced.

Still open: mandatory target for a showing, project visit/access eligibility, project-only overall reaction capture, and any separate calendar/logistics overlap policy. The proposed migration 066 remains unimplemented pending these contract details.

Regression fixtures were updated in commit `e378fc6939211ac76623fdc7ba9437626e7e0bf0` and are AUTHORED / NOT_RUN. They assert status-independent scheduling boundary and unknown-property validation, but deliberately stop after inventory identity resolution; they are not end-to-end create acceptance. CI, PostgreSQL, browser and deployment acceptance: NOT_RUN. CI must not be launched.


### Event Core correction — 2026-12-11

- **SOURCE_PRESENT:** showing target lookup no longer reads property status or locks project/property rows.
- **SOURCE_PRESENT:** same-property appointment overlap rejection removed; no unapproved logistics policy is enforced.
- **AUTHORED / NOT_RUN:** status-independent and unknown-ID regression fixtures updated.
- **NOT_RUN:** Node tests, PostgreSQL race acceptance, browser acceptance, deployment and CI (CI prohibited).


## End-to-end showing workflow audit — 2026-12-11

- **SOURCE_PRESENT:** multiple property targets per showing through propertyIds[]; backend permits an empty list.
- **SOURCE_PRESENT:** attendance outcome held | buyer_no_show | other_not_held after completed/ended showing.
- **SOURCE_PRESENT:** overall showing-linked interaction outcome interested | considering | not_interested | wants_another_showing, coupled to an atomic follow-up task.
- **SOURCE_PRESENT:** per-property versioned reaction history, reasoned corrections, idempotency, audit and workflow outbox.
- **UI GAP:** calendar creation exposes only the multiple-property picker; no explicit project-only target.
- **SCHEMA/API GAP:** no typed project target; targetless event is not a project visit.
- **CONTRACT QUESTION:** whether the overall post-showing interaction should continue requiring a follow-up task.
- **NOT REQUIRED BY CURRENT EVIDENCE:** separate project-feedback subsystem; project-only visit can use event-level interaction outcome.
- **NOT IMPLEMENTED:** typed project/property target union and migration 066.
- **NOT_RUN:** tests, PostgreSQL, browser, deployment and CI (CI prohibited).

## Proposed typed showing target contract — 2026-12-11

- **DESIGNED / NOT OWNER-APPROVED:** discriminated `inventoryItems[]` union: `{type:'project', projectId}` or `{type:'property', propertyId}`.
- **DESIGNED / NOT IMPLEMENTED:** migration 066 typed junction with project FK and composite property/project FK; backfill from migration 057; retain legacy properties projection during compatibility.
- **COMPATIBILITY:** legacy `propertyIds[]` maps to property targets; mutually exclusive with inventoryItems; PATCH omission preserves targets, supplied array replaces all.
- **SOURCE_PRESENT:** existing event/attendance/overall interaction/per-property feedback aggregates are reused; no new feedback subsystem.
- **PRODUCT DECISIONS OPEN:** project target mixed with same-project unit targets; targetless showing; multiple project targets; mandatory nextTask on overall reaction.
- **NOT IMPLEMENTED:** migration, API changes, read projection, UI picker/edit flow.
- **NOT_RUN:** tests, PostgreSQL migration/FK/trigger acceptance, browser and deployment; CI prohibited.

## Owner correction — apartment-only showings — 2026-12-11

- **OWNER-APPROVED DOMAIN RULE:** every showing must target at least one concrete property/unit; a project-only showing is invalid.
- **OWNER-APPROVED WORKFLOW:** multiple properties across multiple ЖК are strongly recommended as alternatives. ЖК is derived grouping from each property's project_id.
- **WITHDRAWN:** typed `project | property` inventoryItems union and migration 066 proposal. Existing `propertyIds[]` + migration 057 already supports multiple concrete units and project derivation.
- **NEXT IMPLEMENTATION:** require non-empty propertyIds on showing create and explicit replacement PATCH; omission on PATCH preserves links; update picker to group concrete units by ЖК and encourage cross-project alternatives.
- **UNCHANGED:** no availability/reservation enforcement; developer owns booking. Existing attendance, overall interaction and per-property feedback are reused.
- **NOT_IMPLEMENTED:** runtime validation/UI updates. Fixtures AUTHORED / NOT_RUN. CI prohibited; PostgreSQL and browser acceptance NOT_RUN.

## Apartment-only showing implementation — 2026-12-11

- **SOURCE_PRESENT / IMPLEMENTED:** Event Core create rejects targetless showings (`showing_requires_property`).
- **SOURCE_PRESENT / IMPLEMENTED:** Event Core PATCH rejects an empty effective property set; explicit empty/null replacement cannot remove the final target; omitted `propertyIds` preserves existing links.
- **SOURCE_PRESENT / IMPLEMENTED:** Local Admin requires a concrete lot for showing creation and groups picker results/selected lots by ЖК.
- **SOURCE_PRESENT / IMPLEMENTED:** property catalog search includes ЖК name; picker includes all inventory statuses and shows status as informational rather than treating `available` as a booking gate.
- **SCHEMA_UNCHANGED:** migration 057 and `propertyIds[]` remain canonical; no migration 066.
- **FIXTURES AUTHORED / NOT_RUN:** targetless create, empty PATCH, project-name search.
- **ACCEPTANCE NOT_RUN:** CI prohibited; tests not executed; PostgreSQL, browser and deployment acceptance not run.

- **SCOPE CONTROL:** all-status informational selection applies only to calendar showings; booking and buyer shortlist pickers retain available-only behavior.
- **OPEN UI GAP:** current calendar event edit is prompt-based and does not edit property links. Backend preserves omitted links and rejects targetless results; legacy targetless events require a future dedicated edit picker for repair.

## Dedicated showing edit UI — 2026-12-11

- **SOURCE_PRESENT / IMPLEMENTED:** scheduled showing opens a dedicated edit modal with title, start/end, status and selected property list.
- **SOURCE_PRESENT / IMPLEMENTED:** current lot links hydrate from event `properties[]`; picker groups by ЖК and supports cross-project additions/removals; full `propertyIds[]` sent with expected version/request ID.
- **SOURCE_PRESENT / IMPLEMENTED:** UI blocks empty selection and prevents opening editor for terminal or already-started showings; Event Core enforces frozen/target boundary and atomically audits before/after target sets.
- **SCOPE CONTROL:** meeting editor remains separate; booking and buyer-shortlist pickers retain available-only behavior.
- **FIXTURE AUTHORED / NOT_RUN:** audited multi-lot PATCH replacement.
- **ACCEPTANCE NOT_RUN:** no CI, tests, PostgreSQL, browser or deployment acceptance.

- **SOURCE_PRESENT / IMPLEMENTED:** dedicated calendar modal for scheduled future showings; preloads linked lots, groups and searches cross-ЖК alternatives, edits lot links and event details, sends optimistic `expectedVersion`, and uses existing audited Event Core PATCH. Completed/cancelled/started showings are not editable in this UI.
- **ACCEPTANCE NOT_RUN:** modal has not been exercised in a browser; tests/CI/PostgreSQL not run.

## Showing editor re-audit — 2026-12-11

- **SOURCE_PRESENT / STATICALLY_TRACED:** dedicated showing editor is wired from calendar event click; reads current `properties[]`; supports multi-lot, multi-ЖК replacement; guards terminal/started events and empty selection.
- **SOURCE_PRESENT / STATICALLY_TRACED:** Event Core update validates identities, synchronizes relation rows, returns updated properties, and writes before/after property IDs to audit in the same transaction.
- **SOURCE_PRESENT:** picker labels inventory states in Russian as catalog information only; booking and buyer-shortlist pickers retain available-only filters.
- **FIXTURE AUTHORED / NOT_RUN:** multi-lot PATCH replacement and audit before/after IDs.
- **ACCEPTANCE NOT_RUN:** no CI, tests, PostgreSQL, browser, or deployment acceptance.

## Post-end showing completion path — 2026-12-11

- **SOURCE_PRESENT / IMPLEMENTED:** dedicated calendar-card action appears for a scheduled showing after its planned end; sends status-only PATCH with expected version and request ID.
- **SOURCE_PRESENT / STATICALLY_TRACED:** PATCH route requires mutation verification, `calendar.event.update`, and additional `calendar.event.complete`; Event Core enforces completion only after end and writes versioned audit transactionally.
- **SOURCE_PRESENT / IMPLEMENTED:** unreachable `completed` option removed from pre-start edit modal. Calendar reload exposes existing attendance and per-property feedback controls.
- **FIXTURE AUTHORED / NOT_RUN:** status-only post-end completion and audit.
- **NOT_VERIFIED:** exact deployed `authorizeAction` grants for manager/responsible agent; verify role/action policy before acceptance.
- **ACCEPTANCE NOT_RUN:** CI, tests, PostgreSQL, browser and deployment not run.

- **SOURCE_PRESENT / IMPLEMENTED:** Local Admin prevents selecting more than the existing 20-lot maximum in both showing create and edit pickers.

## Calendar showing authorization — source verified

- **SOURCE_PRESENT / STATICALLY_TRACED:** active server uses `createEmployeeLoginRuntime`; its `authorizeAction` is built from `createFirstSliceActionAuthorizer()` and immutable `KEY_OS_FIRST_SLICE_ACTION_POLICY`, then injected into CRM HTTP handler.
- **VERIFIED ROLE MATRIX:** agent + manager: create/update/complete/cancel/record attendance; manager only: assign responsible agent and correct attendance; admin: none of these calendar actions.
- **STATICALLY_TRACED RECORD SCOPE:** agent updates require assignment/responsibility scope; showing-specific repository checks require the agent to be responsible and the showing scheduled. Manager role has broader record scope. Route additionally verifies mutation integrity and named action permissions.
- **FIXTURE AUTHORED / NOT_RUN:** explicit role matrix assertions added to `authz.test.mjs`.
- **ACCEPTANCE NOT RUN:** tests, CI, runtime role scenarios, PostgreSQL and browser acceptance remain NOT_RUN. Source verification is not deployment acceptance.

This section supersedes the earlier `NOT_VERIFIED` note about the action-policy grant configuration; the grant map is now statically confirmed in source, while runtime acceptance remains open.

## 12. Live PR metadata recheck — 2026-12-24

The dated counts in this document are historical snapshots, not current PR metadata. GitHub now reports PR #151 as **CLOSED / NOT MERGED** with 717 commits, 141 changed files, 15,808 additions and 317 deletions; reviewed HEAD remains `1fa2084685d6b5cb7eb2436139e1cf3542be9880`, based on `feature/key-os-twenty-workspace-foundation`. Earlier snapshots in this document recorded 88/443 and later 139/694. Do not compare those counts as though they describe one unchanged PR state.

This PR-level inventory is an acceptance-matrix artifact, not the live execution control for the complete repository. Full reconciliation of all commits, documents, branches and current-main dispositions continues under `docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md` §3C. The current metadata does not establish that the PR was merged or that any of its capabilities passed runtime acceptance.


## 13. Current-main integration boundary — 2026-12-24

**Current-main reference at the start of this reconciliation:** main HEAD cf4fe14a7812ffa3dab83d622f77a3f3d74a255d. The repository is public; README and package metadata identify KEY OS as an internal product that is not production-ready.

### PR #152 ancestry versus current tree

PR #152 is CLOSED / MERGED at 2026-12-13T22:01:48Z, with merge commit 1fa2084685d6b5cb7eb2436139e1cf3542be9880, 22 commits and 9 changed files. Its base was the PR #151 feature branch. PR #151 itself is CLOSED / NOT MERGED, with 717 commits and 141 changed files. The PR #152 merge commit is an ancestor of current main; this historical ancestry does not mean every file or runtime capability from that merge remains in the current tree.

### Current-main source/wiring/schema status

- **Present at source level:** deal-lifecycle-repository.mjs contains explicit developer handoff states and the signed-contract date/evidence rules; deal-lifecycle-repository.test.mjs contains transition-policy tests. These source files do not establish an active user workflow.
- **Not wired:** first-slice-crm-runtime.mjs does not compose the deal-lifecycle repository; crm-http.mjs does not expose a deal-lifecycle route; current Local Admin public/app.js has no deal-lifecycle/handoff panel.
- **Deferred schema:** migration 061 exists under sql/deferred/pr151/061_deal_developer_document_handoff.sql. The active sql/migrations.manifest.json ends at 025; migration 061 is not active and has not been applied. The root path sql/061_deal_developer_document_handoff.sql is not present. Current schema.test.mjs does not assert migration 061.
- **S3 storage:** attachment-storage-runtime.mjs and its unit test exist, but server.mjs does not instantiate the factory. Current package.json does not declare the AWS SDK dependencies needed when S3 is enabled. No provider provisioning or S3 runtime acceptance is established.
- **Acceptance:** no Node tests, PostgreSQL acceptance, migrations, browser walkthrough, GitHub Actions, runtime, S3, ClamAV or deployment were executed as part of this metadata reconciliation.

### Remaining documentation corrections

- The PR #151 inventory counts now reconcile to the live 141 changed-file list: 17 Event Core SQL migrations, 50 project documentation files, with the remaining categories unchanged.
- Older 2026-12-11 PR #151/#152 state notes in this file are historical checkpoints; §12 is the current live metadata record.
- Repository metadata description remains "Агенство недвижимости" (existing wording/typo), while README and package metadata describe the public KEY / KEY OS repository. The repository description field is not editable through the available GitHub actions in this session; treat that metadata update as an outstanding administrative correction, not as completed.

# KEY OS — Local Admin test contract reconciliation

**Date:** 2026-12-26  
**Status:** BASELINE CONFIRMED / CURRENT FULL SUITE STILL RED / NO RUNTIME CHANGE  
**Issue:** #217  
**Release authority:** Release Control remains authoritative.

## 1. Question answered: were the failures pre-existing?

Yes. The exact base snapshot required by Issue #217 was tested, not inferred.

A temporary draft PR #220 was created with base SHA `f70a8094ca0e18c2755ce65b504c9c53c90cd872` and documentation-only trigger files. The Local Admin workflow at that base runs the unmodified command `npm test` from `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin`.

- Baseline workflow run: `51982672884`.
- Baseline Local Admin job: `160722548251`.
- The step `Run Local Admin tests` completed **FAILURE**.
- Exact TAP summary: **140 tests / 74 pass / 64 fail / 2 skipped**.
- Browser/proxy syntax check passed. The failure is in the test command, not the syntax step.

This proves that the 64 Local Admin failures recorded in Issue #217 were present at the specified base SHA. It does not prove that every failure has the same root cause or that no later regression exists.

## 2. Current full-suite comparison

At candidate code head `601240638192338e245fd7b1686b57b4e7d45451`, the committed-source Source Tree job runs the same full Local Admin `npm test` command and captures its log:

- Source Tree run: `51982113927`.
- Node 22.23.4 source-integrity/unit/build job: `160720874658`.
- Diagnostic artifact: `17925107500` (`key-os-test-diagnostics-c07f438d978c6fb80e800f61b1777332058a6397-node-22.23.4`).
- Full Local Admin TAP summary: **181 tests / 132 pass / 47 fail / 2 skipped**.

The test inventory changed between snapshots (+41 test cases), so the raw failure delta (64 → 47) is not a one-to-one regression comparison. It is nevertheless clear that the broad Local Admin suite remains red.

The dedicated Local Admin authentication workflow on the current candidate runs only:
`node --test tests/auth-ui-contract.test.mjs tests/event-core-auth-proxy.test.mjs`.
At code/doc head `3c8b317001b83399f276aa11874497c79c1f3b8a`, job `160721991388` passed **22/22**. This focused green result must not be confused with the full `npm test` suite.

## 3. Failure classification

### 3.1 Baseline categories from Issue #217

| Baseline suite | Failures | Classification |
|---|---:|---|
| `crm-ui-request-sequence.test.mjs` | 49 | Mixed legacy source-contract expectations and deferred UI behavior; inspect individual test intent before changing |
| `auth-ui-contract.test.mjs` | 4 | Superseded auth contract assumptions; compare with the current owner-approved password-only/activation policy |
| `crm-record-tab-deep-link.test.mjs` | 4 | Old record-tab URL contract; current first-slice workspace does not expose the same record-tab model |
| `marketing-attribution-ui-contract.test.mjs` | 2 | Separate marketing surface; not first-agency CRM first-slice scope |
| `bff-http-integration.test.mjs` | 1 | At baseline, activation route returned 404; current focused BFF contract now covers public same-origin activation |
| `catalog-ui-request-sequence.test.mjs` | 1 | Legacy catalogue navigation/source contract |
| `finance-overview-request-sequence.test.mjs` | 1 | Deferred Finance workspace contract |
| `finance-payment-execution-boundary.test.mjs` | 1 | Deferred Finance workspace contract; do not expose payment execution to satisfy a test |
| `lead-list-request-sequence.test.mjs` | 1 | Legacy app-shell loader expectation; current first-slice lead list has a separate implementation |
| **Total** | **64** | All 64 confirmed present on exact base SHA |

### 3.2 Current full-suite residual

The current full Local Admin run reports 47 failures:

- 45 failing test cases in `crm-ui-request-sequence.test.mjs`.
- 1 failing file-level suite: `finance-overview-request-sequence.test.mjs`.
- 1 failing file-level suite: `finance-payment-execution-boundary.test.mjs`.

The 45 CRM request-sequence failures are predominantly static source-marker assertions. The test helper `sourceFunction()` reads `public/app.js` and searches for exact legacy function names/boundaries such as `loadCrmSalesAnalytics`, `loadCrmDealDocumentItems`, `loadCrmObjectRecord`, `loadCrmFinanceOverview`, and `openShowingEditModal`. These names are not a reliable oracle for the authenticated first-slice UI.

The current first-slice workspace is implemented in `public/crm-ui.js` and owns its own state/request sequences (e.g. `crmLoadLeads`, `crmLoadTasks`, `crmLoadInteractions`, assignment preview and status commands). `index.html` loads both `app.js` and `crm-ui.js`, but the legacy `.app-shell` is hidden; the authenticated workspace is `#crmWorkspace`. Tests that inspect hidden demo-shell implementation details do not establish behavior of the authenticated CRM workspace.

The two separate Finance suites fail because their source helpers require Finance loader/panel code in the legacy app bundle. Finance execution and the wider Finance workspace are not authorized first-slice functionality. Do not add a Finance panel, payment route, transfer action or other runtime surface merely to satisfy those tests.

### 3.3 Current positive evidence for the active first slice

At tested code head `601240638192338e245fd7b1686b57b4e7d45451`:

- CRM fast contracts passed on Node 22.23.4 / 24 / 26.
- CRM UI/BFF contract acceptance job `160720874796`: SUCCESS.
- Chromium browser acceptance job `160720874662`: SUCCESS; it exercised manager initial assignment and reassignment, explicit open-task handoff, and old/new agent lead/task scopes.
- Event Core PostgreSQL 16 acceptance jobs `160720874567`, `160720874642`, `160720874755`: SUCCESS, including the actual manager handoff HTTP/PostgreSQL scenario.
- The focused auth/BFF workflow on the later docs-only head passed 22/22.
- The current broad Local Admin suite still has 47 failures; focused acceptance does not erase that result.

## 4. Skill and donor evaluation

### E2E Testing Patterns — ADOPT METHODS

Pinned skill source: `wshobson/agents`, commit `6bd882757248cbe78282d8625b61fec169bf3045`, `plugins/developer-essentials/skills/e2e-testing-patterns/SKILL.md` and `references/details.md`.

Adopt:
- test user-visible behavior rather than internal function names;
- use deterministic response/visible-state waits, not fixed sleeps;
- isolate browser contexts and synthetic fixtures;
- use stable accessible selectors and Page Object helpers where they reduce duplication;
- keep a small number of high-value E2E flows and use repository/HTTP tests for lower-level contracts.

Do not add Cypress, Testing Library or another dependency. The repository already has Playwright-backed Chromium acceptance.

### Existing KEY OS browser acceptance — ADAPT AS PRIMARY DONOR

`apps/local-admin/scripts/acceptance/first-agency-browser.mjs` is the closest compatible donor: it runs the real authenticated Local Admin browser, BFF and Event Core flow with isolated contexts and synthetic fixtures. Extend this harness for first-slice behavior rather than copying a React/Next.js donor.

### NextCRM / Atomic CRM / Twenty — NO CODE ADOPTION

- NextCRM's previously reviewed authorization and negative-path patterns remain useful but do not solve the mismatch between legacy source-string tests and the current browser workspace.
- Atomic CRM is a different React/admin UI stack; its code is not compatible.
- Twenty does not provide the current KEY OS vanilla-browser/BFF contract.
- No runtime code, framework, dependency or data layer is adopted for this reconciliation.

## 5. Recommended reconciliation plan

1. Preserve every existing test and its intent. Do not delete, skip, quarantine or weaken failing assertions merely to obtain a green run.
2. Split the inventory by actual runtime surface:
   - **First-slice active:** login/activation, lead list/detail, qualification, operational status, interaction/task, manager assignment and explicit task handoff.
   - **Deferred/unmounted:** Finance, sales analytics, catalogue/object workspace, documents/attachments, record widgets/page layouts, calendar/showing and other legacy demo-shell flows.
3. For active first-slice cases, replace exact `app.js` function-name coupling with behavior-level tests against `#crmWorkspace` and the real BFF. Reuse the current Chromium harness; use repository/HTTP tests for idempotency and authorization internals.
4. For deferred cases, retain the original test sources and record them as deferred contract evidence. Do not mount deferred UI or add routes to satisfy them.
5. Keep the broad Source Tree gate red until the full suite is reconciled or an explicitly approved first-slice-vs-deferred gate split is documented. No automatic gate relaxation is authorized by this report.
6. Re-run the exact full Local Admin command and record per-suite PASS / FAIL / SKIP / NOT_RUN evidence after each bounded correction.

## 6. Decision and scope boundary

- Baseline requirement is satisfied: all 64 failures were observed at exact base SHA `f70a8094ca0e18c2755ce65b504c9c53c90cd872`.
- Current first-slice focused flows are green, but full Local Admin suite remains 47-fail / 2-skip.
- This report does not authorize new Finance, MFA, employee invitation, analytics, document, calendar or catalogue runtime features.
- No runtime source, database schema, migration, test assertion or CI gate was changed for Issue #217 during this research pass.
- Issue #217 remains OPEN pending test-inventory reconciliation and a deliberate gate-scope decision.

**Disposition:** BASELINE_CONFIRMED / ACTIVE_FIRST_SLICE_FOCUSED_GATES_GREEN / FULL_LOCAL_ADMIN_SUITE_RED / DEFERRED_SURFACES_NOT_IMPLEMENTED / NO_RUNTIME_CHANGE.


## 7. Exact residual test inventory at code head 6012406

The 45 failing cases inside `crm-ui-request-sequence.test.mjs` were reviewed by test name against the current authenticated workspace surface. They concern legacy/deferred functionality, not a failing first-slice lead/task/interaction/assignment command:

| Scope | Failing test cases |
|---|---|
| Custom fields, analytics and KPI | custom lead-value loader; sales analytics loader; KPI loader |
| Documents and attachments | deal document-register loader; attachment review queue; attachment list; document item detail; document list invalidation; lead detail update idempotency; deal document attachment idempotency; deal document status idempotency |
| Generic record/object workspace and widgets | object metadata refresh; record/object workspace invalidation; record widget refresh; switching record clears document/attachment state; object metadata fallback; workspace bootstrap/object history; related-object navigation; popstate object restoration; object collection stale-error handling; saved lead-view refresh; saved object-view completion; widget config save; widget config reload; failed deal record loading; missing record item handling; workspace bootstrap stale-route handling; page-layout reload; page-layout save; page-layout persistence |
| Broad lead relation/navigation surface | leaving lead workspace invalidates timeline/relation/matching/calendar reads; related-lead navigation |
| Finance | finance pagination; finance evidence detail; serialized Finance writes; stale Finance overview projections; mutation-vs-refresh outcome; Finance write lock; Finance movement history; Finance balances; Finance manager accounts/transfers |
| Showing and calendar | showing edit modal invalidation; calendar view invalidation; calendar create/update idempotency; showing modal focus after replacement |

The two additional file-level failures are `finance-overview-request-sequence.test.mjs` and `finance-payment-execution-boundary.test.mjs`. They are also deferred Finance surface contracts.

The active first-slice cases in the same file — manager assignment control, manual lead creation retry, lead interaction retry/occurredAt retention, and first-slice keyset lead pagination — are not among the 45 failures. This aligns with the passing CRM fast contracts, CRM UI/BFF contract acceptance, Chromium flow and Event Core PostgreSQL 16 acceptance. It does not turn the full suite green; it establishes that the residual failures are outside the currently mounted first-slice command set.

**Inventory decision:** keep these 47 residual failures visible in the broad gate. Do not repair them by restoring the legacy demo implementation or adding Finance/document/calendar/object-workspace runtime. Reconcile their scope and gate ownership separately from the active first-slice acceptance.


## 8. Source-path correction and one-job CI evidence — 2026-12-28

This section supersedes the source-architecture statements in §§3.2 and 7 where they refer to `public/crm-ui.js`, `#crmWorkspace`, or describe the authenticated workspace as implemented outside `public/app.js`.

### Verified current-main UI composition

- `apps/local-admin/public/index.html` loads `auth-ui.js` and `app.js`; it does not load `crm-ui.js`.
- Fetching `apps/local-admin/public/crm-ui.js` from the current default branch returned HTTP 404. Do not use that historical path as current runtime evidence.
- `.app-shell` is initially hidden in `index.html`, but `auth-ui.js` removes its `hidden` attribute after successful authentication and dispatches `keyos:authenticated`.
- `apps/local-admin/public/app.js` listens for that event, calls `loadCrmWorkspace()`, and `renderCrmWorkspace()` writes the authenticated workspace into `.page-wrap`. The active authenticated CRM UI is therefore in `public/app.js`; the demo shell is not evidence that the whole app remains hidden after login.
- Current source blob evidence retrieved from default branch: `index.html` `1baa3dcbdcd437bc136174af8a80f8f21a239580`; `auth-ui.js` `7d0347dc01922fbbc5b9955d52a8daa3ad2c32db`; `app.js` `d427c5d3aa472087cda25889a0d34dd7df47a5db`.

### Exact representative failure evidence

- Workflow run `52340971629`, push for merge commit `17eb0f7e33686574dbabd9f74d64afae8904910b`; job `161883921690`, exact name `Source integrity, unit tests and build (22.23.4)`, completed with `failure`.
- Its step summary: `Local Admin unit and contract tests` failed; `Event Core regression tests and build` passed; `Event Core server unit and contract tests` failed. Do not collapse these into one root cause.
- One-job log retrieval returned 3,658,516 characters / 35,359 lines. In-memory inspection of the first TAP failure records exposed explicit `location` paths in `apps/local-admin/tests/crm-ui-request-sequence.test.mjs` (including lines 20, 30, 40, 50 and 58) and errors such as `loadCustomLeadValues loader must exist`, `loadCrmSalesAnalytics loader must exist`, `loadCrmKpi loader must exist`, `loadCrmDealDocumentItems loader must exist`, and `loadCrmAttachmentReviewQueue loader must exist`.
- These are exact source-marker assertions: the test helper reads `public/app.js` and searches for those exact function declarations. The five named declarations are absent from current `public/app.js`. This establishes why those five assertions fail; it does not establish that every behavior in the authenticated CRM is absent. Their product-scope disposition remains per-feature: custom lead values, sales analytics/KPI, deal document register and attachment-review queue are not part of the currently approved first-slice acceptance set. Do not restore legacy helpers or enable deferred features solely to satisfy these tests.
- This is one representative Node 22 job only. It is not a complete extraction of the job's 130 failures, does not validate Node 24/26 log formats, and does not complete the cross-runtime inventory. No local test run or new CI run is claimed.

### Corrected diagnostic rule

Use the current source composition, not historical filenames or descriptions. For each failed identity, distinguish (1) source-marker mismatch, (2) behavior-level failure in the authenticated workspace, and (3) deferred feature contract. A missing function name alone is not proof of a user-visible defect. Validate active behavior through the actual authenticated entrypoint and existing browser/HTTP acceptance. Keep every failure visible in broad CI until the relevant test contract and gate ownership are reconciled; do not delete, skip, weaken or waive it.

# KEY OS — cross-module source and wiring audit

**Audit date:** 2026-12-11  
**Repository:** `nivsuvorov-wq/Agency`  
**Branch:** `feature/key-os-phase2-won-milestone-ui`  
**Historical branch status (2026-12-11):** INTERNAL_ONLY. **Current repository/product status (2026-12-24):** PUBLIC / INTERNAL_PRODUCT / NOT_PRODUCTION_READY. This audit's branch-specific wiring claims are superseded where its current-main reconciliation says otherwise.  
**Scope:** static source inspection of current Event Core composition, CRM HTTP handler, selected repositories and readiness documents. This is not runtime, PostgreSQL, browser or production acceptance.

## 1. Executive result

KEY OS already contains a broad, composed Event Core backend. The active server creates employee-auth runtime, creates the first-slice CRM runtime, and passes `crmRuntime.handleCrmRequest` into the HTTP server. The CRM runtime constructs and injects repositories for leads, contacts, tasks, interactions, calendar/showings, buyer matching, real-estate catalogue, deals, finance, analytics, notifications, workflow, metadata and attachments.

Therefore, the older blanket statement that the CRM HTTP handler is not mounted is stale for this branch. The current source proves composition and mount intent, not that every route is correctly authorized, reachable from the UI, or accepted in a running environment.

The main engineering risk is no longer simply “missing modules”. It is **coverage and closure**: route × role × record scope × repository × SQL × UI, together with migrations and operational acceptance.

## 2. Source evidence inspected

| Layer | Current source | Static finding |
|---|---|---|
| Server composition | `apps/event-core/server/src/server.mjs` | Creates PostgreSQL pool, employee login runtime, CRM runtime and HTTP server; passes `crmHandler: crmRuntime.handleCrmRequest`. |
| Employee auth | `src/employee-login-runtime.mjs` | Composes password verification, PostgreSQL rate limiter/session store, MFA, trusted principal resolver, mutation integrity verifier and action authorizer. Runtime config is explicit. |
| CRM composition | `src/first-slice-crm-runtime.mjs` | Constructs and injects the domain repositories listed below into one `createCrmHttpHandler`. |
| HTTP boundary | `src/crm-http.mjs` | Framework-neutral handler recognizes CRM path families, resolves principal before dispatch, and delegates to scoped repositories. Route-by-route policy and UI coverage still require a dedicated matrix. |
| Buyer matching | `src/buyer-matching-repository.mjs`, `buyer-matching-v2-evaluator.mjs`, `buyer-matching-explainer.mjs` | Requirement normalization, importance levels, matching evaluation, explainability, shortlist and showing feedback projection exist in source. |
| Calendar/showing | `src/crm-calendar-event-repository.mjs`, `src/crm-showing-feedback-repository.mjs` | Showing lifecycle, concrete property links, attendance and per-property feedback are implemented in source; detailed owner-approved semantics are recorded in the specialist showing design. |
| Real-estate catalogue | `src/real-estate-catalog-repository.mjs` | Developer/project/property reads and manager writes are composed and routed. Availability freshness/source-confirmation contract remains a gap; generic `updated_at` is not proof of developer confirmation. |
| Deals / lifecycle | `src/deal-repository.mjs`, `src/deal-lifecycle-repository.mjs` | Deal creation and lifecycle repositories are constructed and injected. Exact end-to-end sales journey and signed-contract evidence still need route/UI acceptance. |
| Tasks / interactions | `src/task-scope-repository.mjs`, `src/crm-repository.mjs` | Scoped task reads/status mutations and atomic interaction + follow-up command foundation exist. Do not treat every task/read path as complete without route and role verification. |
| Analytics / operations | `src/crm-sales-analytics-repository.mjs`, `src/agent-kpi-repository.mjs`, `src/crm-operations-repository.mjs`, `src/crm-marketing-analytics-repository.mjs`, `src/crm-widget-aggregation-repository.mjs`, `src/crm-marketing-spend-repository.mjs` | Read models are constructed and injected. Metric correctness, access scope and UI coverage are not accepted here. |
| Workflow / notifications | `src/crm-workflow-automation-repository.mjs`, `src/crm-workflow-engine-repository.mjs`, `src/crm-notification-repository.mjs` | Repositories are composed. This does not prove a complete producer → dispatcher → queue → worker → effect chain. Generic workflow expansion remains frozen. |
| Attachments | `src/crm-attachment-repository.mjs`, `src/s3-compatible-attachment-storage.mjs` | API/repository is composed. Server defaults to disabled S3-compatible storage when no storage runtime is enabled; enabling private storage requires scanner configuration. Storage lifecycle and browser acceptance remain open. |
| Metadata/workspace | object field, page layout/widget, relation metadata, saved view, record scope/command repositories | Backend foundations are composed. This audit does not certify full Twenty-parity UI or every object/view path. |

## 3. Capability register — current static status

Statuses are deliberately conservative. `SOURCE_PRESENT` means code exists and composition was traced; it does not mean production-ready.

| Capability | Status | What is already there | Remaining proof / gap |
|---|---|---|---|
| Employee login/session/MFA | SOURCE_PRESENT + NOT_RUNTIME_ACCEPTED | Auth runtime composed in active server | Exact env configuration, browser login/logout/expiry/revocation, CSRF/Origin, recovery, rate-limit and security acceptance |
| Lead/contact/interaction | SOURCE_PRESENT + PARTIAL | Scoped repositories, CRM command repository, timeline and HTTP handler | Full route × role × scope matrix; contact shared-identity edge cases; UI → BFF → Event Core trace |
| Assignment/reassignment | SOURCE_PRESENT + PARTIAL | Assignment runtime composed | Manager-only action, task handoff semantics, full history and concurrent ownership acceptance |
| Tasks/follow-up | SOURCE_PRESENT + PARTIAL | Task scope repository and interaction/follow-up foundation | Standalone task policy, route coverage, recipient policy, due-date/timezone and reminders acceptance |
| Buyer requirements/matching/shortlist | SOURCE_PRESENT + TEST_AUTHORED_NOT_RUN | V2 evaluator, canonical repository, explanation, shortlist and feedback projection | SQL/JS parity, query plan, pagination, stale inventory policy, full browser buyer journey |
| Catalogue | SOURCE_PRESENT + PARTIAL | Developer/project/property repository and HTTP route family | External source contract, import/reconciliation, data quality, source freshness and last-confirmed timestamps |
| Showings/feedback | SOURCE_PRESENT + TEST_AUTHORED_NOT_RUN | Calendar events, concrete lot links, completion/attendance, per-property feedback and dedicated edit UI | Browser acceptance, all route authorization paths, notification/reminder behavior and full buyer journey |
| Deals / signed milestone | SOURCE_PRESENT + PARTIAL | Deal repository, lifecycle repository, manager authorization seam | Booking evidence contract, transition policy, document handoff, won semantics and finance linkage acceptance |
| Finance | SOURCE_PRESENT + PARTIAL | Finance read/write repositories and named action authorization seams | Reconcile source of truth with separate CFO Cockpit, accounting invariants, negative role tests and end-to-end acceptance |
| Sales/marketing/agent/operations analytics | SOURCE_PRESENT + PARTIAL | Multiple read models and widget aggregation are composed | Metric dictionary parity, date boundaries, role scope, aggregation correctness and UI acceptance |
| Notifications/workflow | SOURCE_PRESENT + PARTIAL | Repositories are constructed and injected | No claim of operational dispatcher/worker/effect chain until producer-to-effect trace is proven; freeze expansion |
| Attachments | SOURCE_PRESENT + PARTIAL | API, metadata, review/download/upload-intent repository | Storage disabled by default unless explicitly configured; scanner, signed URL, retention, restore, malware and browser acceptance |
| Metadata / saved views / relations | SOURCE_PRESENT + PARTIAL | Backend repositories and route families | UI authoring and all object/role combinations, version conflicts and relation access acceptance |
| Import/export, Avito, PBX, partner inventory | DEFERRED / NOT ESTABLISHED | No accepted end-to-end capability established in this pass | Keep deferred until provider and business scope are approved |

## 4. Important product-boundary correction

The readiness document currently lists “canonical booking with inventory availability protection” as a required capability. That wording conflicts with the owner's explicit product decision and must not be used as an implementation requirement.

- The developer owns inventory availability and reservation confirmation.
- KEY OS records the developer-confirmed booking and manages the agency's buyer workflow.
- KEY OS must not reserve, lock, block or independently guarantee a property/unit.
- A showing is not a reservation. Availability is informational and freshness must be represented honestly.
- No cached availability gate, inventory lock or booking side effect may be introduced without a new owner decision.

Use “record developer-confirmed booking evidence” rather than “inventory availability protection” in the agency CRM release scope.

## 5. Donor reuse decisions

| Area | Donor direction | Decision |
|---|---|---|
| Matching | Keystone scoring examples | Do not replace KEY OS v2 with fixed additive scoring; retain only useful explanation/UI ideas after parity review. |
| CRM platform | Twenty | Use as architecture and behavior donor for object workspace, views, relations, record pages and permissions; do not copy AGPL source into closed KEY OS. |
| Real-estate workflow | Topnlab / Victory integration evidence | Borrow domain distinctions and source-mapping patterns; do not infer proprietary Topnlab internals from Victory's client/integration code. |
| Lead routing / follow-up | InsulaCRM and OpenEstate patterns | Compare only after current assignment and workflow path audit; no second routing/worker subsystem. |
| Transactional outbox | pg-trx-outbox / existing Event Core outbox | Keep existing Event Core outbox unless a proven gap is demonstrated; no library adoption based on feature lists alone. |

## 6. Ordered work packages

### P0 — finish the evidence map before new feature work
1. Build route × role × record scope × action × repository matrix from the full current `crm-http.mjs` and action policy.
2. Trace Local Admin/BFF requests to every core Event Core route; classify reachable, partially wired and orphaned UI controls.
3. Reconcile canonical migrations, migration runner/archive and runtime schema assumptions.
4. Trace lead intake → assignment → requirements → matching → shortlist → showing → attendance → feedback → developer-confirmed booking → signed milestone → finance event as one sequence.
5. Freeze generic workflow engine expansion; prove or reject the existing worker chain.
6. Reconcile CFO Cockpit and Event Core finance so only one canonical ledger is authoritative.

### P1 — close proven blockers
1. Define catalogue source provenance and `last_confirmed_at` / freshness semantics before displaying “current” availability.
2. Complete secure attachment storage/scanner/retention/restore acceptance if attachments remain in MVP.
3. Close route-level and browser acceptance for agent and manager daily workflows.
4. Stabilize metric definitions before adding configurable reports.

### Explicitly not to do
- Do not rewrite Matching Engine.
- Do not rebuild Twenty-style metadata, saved views, relations or analytics before exact gap proof.
- Do not create a second CRM, task store, calendar, workflow runtime, event bus or finance ledger.
- Do not add developer inventory reservation/locking to KEY OS.
- Do not run CI or tests under the current owner instruction.

## 7. Evidence and acceptance boundary

Inspected current-branch source SHAs:
- `server.mjs`: `32da2942f9be10fb3116d4df8c891ca935b1e4b8`
- `employee-login-runtime.mjs`: `31d628b2673ee9f927bbcf59ad16c1579151b853`
- `first-slice-crm-runtime.mjs`: `159b82f3a8dc46e4f16caac1b4a9e96deae5d73c`
- `crm-http.mjs`: `cecc871419edb29c2d40a892471c4c13aee14c93`
- `buyer-matching-repository.mjs`: `0df9f6e01b89e136d6aaec6e7d6aa10a57fb16fa`
- `crm-showing-feedback-repository.mjs`: `dc7856c7abac688eb121cdf28b1bc2a00994de80`
- `crm-record-scope-repository.mjs`: `bcd037ac2b6915a36d04e1e9b8421dfa35e9fe83`
- `task-scope-repository.mjs`: `e5378364fd7cff677066da76ece7d2cdbaee6bd1`

**Not performed:** tests, CI, PostgreSQL acceptance, browser acceptance, deployment, production configuration validation. All new or existing fixtures remain NOT_RUN unless separately evidenced. Product remains INTERNAL_ONLY.


## 8. Route × role × UI wiring follow-up

A deeper static trace of `crm-http.mjs`, `authz.mjs`, selected repositories and Local Admin `public/app.js` is recorded in [KEY_OS_ROUTE_ROLE_UI_WIRING_MATRIX_2026-12-11.md](KEY_OS_ROUTE_ROLE_UI_WIRING_MATRIX_2026-12-11.md).

New findings:
- Local Admin `crmRequest()` uses same-origin credentials and sends the CSRF token for non-GET requests; the handler is mounted directly in Event Core. This is a confirmed client request wrapper, not proof of browser acceptance.
- The task runtime injects a `statusTransitionPolicy` that always returns true, but the task repository still enforces the owner-approved agent-only open → completed/cancelled graph and current task-assignee SQL predicate under row lock. This is not a transition bypass; the hard-coded repository policy remains decisive.
- `admin` and `operations` are valid principal roles but have no first-slice named action grants. Domain repositories generally accept only agent/manager. Keep fail-closed; do not infer manager powers.
- **Confirmed P1 UI defect:** in Local Admin `renderCrmCalendar()`, the manager-only responsible-agent selector for showing creation is embedded as literal text inside the HTML string rather than evaluated. The selector will not render. Source line is in `apps/local-admin/public/app.js` near the `createForm` construction (current source SHA recorded in the route/UI matrix).
- Per-property feedback is explicitly responsible-agent/agent-only in the repository; manager calendar authority does not imply feedback write permission.

The next implementation candidate is a narrowly scoped correction of the malformed calendar create-form string, followed by browser acceptance when available. No code change was made during this audit.

## 9. Calendar selector correction and showing-feedback follow-up

The Local Admin showing-create form interpolation defect reported in section 8 was corrected in `apps/local-admin/public/app.js`. The manager-only `responsibleAgentId` selector now evaluates as JavaScript. Source was fetched again: corrected interpolation present, malformed literal absent. Browser acceptance remains NOT_RUN.

The showing feedback path was traced further:
- completion and attendance are separate calendar transitions;
- overall event reaction uses interaction + mandatory next task in one transaction;
- per-property reactions are separate versioned writes, each with idempotency, correction reason, audit and outbox;
- UI submits per-property changes sequentially after event summary, so the complete multi-property form is resumable/idempotent but not a single atomic transaction.

The requirement that overall reaction must create a next task remains an unresolved product policy. It is not changed without owner approval. See route/UI matrix section 8.


## 9. Property picker availability semantics correction — 2026-12-12

The current Local Admin UI source was re-fetched and found to add `status=available` to all non-calendar property-picker requests. That hid reserved/sold/off-market/unknown units from the buyer/shortlist picker, even though availability is informational and does not guarantee developer confirmation.

Corrected in `candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/local-admin/public/app.js`, commit `2e040f254ca1fbcca7d7d8e10cdc01f351e8fe4a`, blob SHA `1d0621a500ffc025bffd76881a841c9e9063bb5a`:
- removed the implicit `status=available` filter from all property-picker requests;
- made the result hint consistent: property status is informational;
- preserved visible status labels and all existing property identity/selection behavior.

This does not change Matching Engine ranking, developer availability, reservation ownership or showing rules. It does not create any inventory hold or booking side effect. Static source verification confirms the filter is absent and the informational hint is present. Browser acceptance NOT_RUN; no tests or CI run.


## 10. Active deal command booking-boundary correction — 2026-12-12

A complete static route-to-composition trace proved the manager deal-create endpoint was connected to the active runtime. The old `deal-repository.mjs` acquired property/project row locks, gated on `available` and project status, changed the property to `reserved`, and wrote property history/audit. That was a direct violation of the owner-approved developer-owned reservation boundary.

Corrected in commit `14d535e74dab530fdb7ecc110995eca3f2eccac9`:
- deal creation still records an agency-side deal after manager action;
- property/project reads now resolve identity only;
- no availability/bookability status gate, property/project row lock, inventory status update, property status history or reservation audit remains;
- UI language now makes clear that the developer has already confirmed booking and KEY OS only records it.

The runtime composition comment and PostgreSQL acceptance fixture were aligned. Fixture AUTHORED_NOT_RUN. Static re-fetch confirms removal; runtime/browser/PostgreSQL/tests/CI NOT_RUN.

The current deal-create form does not persist a dedicated developer reference/evidence artifact. Treat evidence capture as an open owner decision, not an excuse to reintroduce KEY OS inventory control.


## 11. Deal database audit and lifecycle trigger trace — 2026-12-12

The deal command was traced through migrations, not only the JavaScript repository. Migration 011 installs an AFTER INSERT audit trigger that appends `deal.booked`; migration 025 replaces the trigger function to include canonical project/property IDs; migration 026 seeds the first `booking_confirmed` lifecycle event. These writes are part of the same PostgreSQL transaction as the deal insert. The repository itself does not directly insert the deal audit row.

Migration 025's misleading column comment that implied inventory reservation was corrected in commit `143a6ee1ed334e6cfde0bd71ad209b5f5900940f`. Current blob SHA: `5978c1fb3947f0e4b88bd78dd43178773458dd52`.

The audit trail records the agency employee who entered the CRM record. It is not independent proof of a developer-side reservation. The current UI has no dedicated developer confirmation reference/evidence field; this remains an owner decision. PostgreSQL acceptance NOT_RUN.


## 12. Lifecycle terminal transitions no longer change inventory — 2026-12-12

A second inventory-boundary violation was found after deal creation was corrected: `deal-lifecycle-repository.mjs` changed `reserved` properties to `sold` on completion and back to `available` on cancellation, and gated terminal transitions on the property status. Removed all of these side effects. Agency deal lifecycle no longer writes catalogue status/history.

The authored PostgreSQL fixture now simulates a developer-owned `reserved` status and verifies it remains unchanged after cancellation and completion. Fixture AUTHORED_NOT_RUN. Source commit `9bb0d8115543c178a58344cf8475959d33af34c6`; lifecycle source SHA `34e41be11b948b99648176732bc85c729b064379`; fixture SHA `ec348fb136770264da86d1f516f6e403120e2ea4`.

This correction does not change lifecycle transition rules, manager-only contract-signed permission, attachment evidence behavior, or deal audit semantics. Runtime/PostgreSQL/browser acceptance NOT_RUN.


## 13. Agency deal cancellation wording clarified — 2026-12-12

The Local Admin `cancelled` deal status label now describes agency-side closure (`Сделка закрыта без результата`) rather than implying KEY OS cancelled the developer reservation. Analytics and manager summary labels were aligned. Browser acceptance NOT_RUN.

## 14. Finance UI → HTTP → runtime → repository → PostgreSQL trace — 2026-12-12

Static trace confirms a connected manager finance workspace for commission basis, receipts, reconciliation, expenses, expense payments, agent allocation and payout. Role/action checks exist at HTTP and runtime/repository layers; writes use transactions/idempotency and migration 012 database audit triggers. The read model keeps unreconciled movements separate from verified cash and explicitly distinguishes expected commission from actual receipt.

Gaps: no mounted refund/reversal command; `getDealFinance()` is not mounted by HTTP; commission-basis versioned edits have no repository/API/UI command; receipt can be recorded for deals without a basis or confirmed basis; evidence references are manager-entered strings and not independently verified; no bank feed/opening balances/statutory accounting. These are not claims of a production accounting system. Finance fixtures AUTHORED_NOT_RUN; PostgreSQL/browser/deployment acceptance NOT_RUN.

### Finance monthly compensation reporting caveat — 2026-12-12

Static read-model inspection shows monthly earned commission grouped by receipt/refund movement date and payout totals grouped by selected compensation month. The resulting monthly `net_due` is not a rolling carry-forward amount. Do not treat it as final payroll payable without an owner-approved reporting policy.

## 15. Finance owner decisions and enforcement — 2026-12-12

Receipt path now requires a confirmed, evidenced commission basis at repository level and filters the UI selector to eligible deals. Refund workflow is deferred; per-deal Finance panel is not part of the product scope. No new refund or per-deal UI route added. Fixture AUTHORED / NOT_RUN; no CI, DB or browser acceptance. See Release Control section 19.

## 16. Deal lifecycle → Finance handoff — 2026-12-12

Static trace: no automatic Finance side effect on deal lifecycle transition. Deal `completed` is not treated as developer cash received. Finance operations remain separate; confirmed basis gates agent allocation and commission receipt, reconciliation gates usable cash and payout capacity. No lifecycle/Finance coupling added. See Release Control section 20.

## 17. Deal documents and legal milestone wiring — 2026-12-12

Static trace covers deal-lifecycle-repository.mjs, crm-attachment-repository.mjs, crm-http.mjs, Local Admin app.js, and migrations 026/056/059/060/061.

- Deal lifecycle GET/POST routes are mounted; Local Admin loads lifecycle history and deal attachments, displays stage history and offers the next permitted stage. Manager-only contract_signed command requires signed date and manager authorization.
- Attachments are linked to deal parent records and support upload intent, scan, manager review, download and delete APIs. Deal UI renders attachment state/review labels and download action. Generic upload flow is not a typed legal document checklist.
- documents_requested, documents_received and documents_handed_to_developer are append-only lifecycle milestones; they do not prove specific files were received or accepted by an external party.
- Migration 061 extends the status constraint for explicit handoff stages. Migration 060 makes contract copy optional. Current UI says internal completeness review is optional and not legal review.
- Repository verifies an optional contract attachment is attached to the same deal and technically available/clean. It does not require review_status='approved'; this is consistent with the optional evidence policy. Do not add that gate without a changed owner decision.
- No document type/category, checklist item, per-document owner, external handoff receipt, version/supersession or expiry model was found in the traced deal path.

**Status:** route/UI/repository source is STATICALLY_TRACED; no runtime claim. The feature is milestone tracking plus generic attachments, not legal document management. Do not invent a universal required document list or legal approval logic. Tests, CI, PostgreSQL, storage/scanner runtime and browser acceptance NOT_RUN.

## 17. Deal lifecycle ↔ generic attachments ↔ developer legal boundary — 2026-12-12

Static wiring trace:
- Local Admin loads /api/crm/attachments?parentType=deal&parentId=... in the deal card and uploads through upload-intent → object storage PUT → complete/scan. HTTP mounts list, upload, complete, download and manager review actions; repository authorizes the parent deal and agent/manager scope.
- Uploads undergo content validation and ClamAV scanning before state becomes available. Generic manager review (approved / rejected / changes_requested) is separate, optional and audited. It is not developer legal review.
- Lifecycle history is loaded from /api/crm/deals/:id/lifecycle. Ordinary transitions are available to scoped agents/managers; contract_signed requires manager role plus deal.contract.confirm_signed and a past signed date.
- If a contract attachment is supplied, repository verifies same-deal parent, available state, clean scan, hash and scan timestamp. It does not require generic review_status='approved'; the manager-authorized lifecycle action is the confirmation. Attachment remains optional by migration 060.
- Migration 061 adds the document-preparation/request/receipt/developer-handoff milestones. They are lifecycle events, not typed documents or checklist rows.

Confirmed cross-module gap: no typed deal document catalogue/checklist, missing-document visibility, pack-completeness calculation, attachment-to-required-type relation, document-pack owner, or developer handoff acknowledgement is wired. Current “documents received/handed to developer” values are actor-attributed operational assertions with optional note only.

Boundary: developer legal team owns legal processing and registration; do not make contract copies mandatory or implement legal approval. If agency document-pack control is needed, obtain approved document types, ownership, completeness and handoff evidence rules first. No source changes or tests/CI/PostgreSQL/browser acceptance.

### Follow-up UI data-quality correction — 2026-12-12

Local Admin now leaves the actual contract-signing date blank until the manager enters it, rather than silently pre-filling the current time. Lifecycle history displays both the actual signed date (signed_at) and the separate time the agency recorded the milestone (created_at). This preserves the distinction between the underlying event and its later CRM entry. Source SHA: bcf9766a8907c87a1ecb15cc6ed0741aca84c10a. Static source verification only; browser acceptance NOT_RUN. No tests or CI run.

## 18. Donor parity — deal document checklist

- Twenty inspected: standard Attachment object, generic attachment categories, target-record relationship, shared file upload hook. Useful for generic file architecture; no typed deal checklist found in inspected files.
- Victory inspected: DocumentRequirement model + migration, per-deal Builder/TemplateRegistry, six document states, per-kind SLA and actor timestamps, optional client-document linkage. This is a separate application and its Topnlab client is an integration adapter. It is not proprietary Topnlab CRM source.
- KEY OS inspected: existing deal attachment pipeline is already connected to deal cards. Missing domain layer is typed requirement/checklist, conditional templates, per-document responsibility, evidence links and external handoff acknowledgement.
- Design proposal: docs/architecture/KEY_OS_DEAL_DOCUMENT_CHECKLIST_DESIGN_2026-12-12.md. No implementation made. No document taxonomy or workflow gate inferred from donor code. Tests/CI/PostgreSQL/browser acceptance NOT_RUN.


## Current-main reconciliation — 2026-12-24

This audit describes the feature/key-os-phase2-won-milestone-ui branch snapshot, not the current main composition. Main currently composes employee login/session, CRM, lead assignment, catalogue and Buyer Matching. It does not compose Finance repositories/read models, calendar/showing repositories, deal lifecycle, attachment storage/scanning or generic workflow execution into first-slice-crm-runtime.mjs/server.mjs. Main Local Admin's BFF allowlist has no Finance/calendar/showing/deal/attachment/workflow route family.

The root CFO Cockpit is a separate local UI/view-model surface and is not connected to an Event Core Finance runtime. Calendar/showing source is not mounted; deal-lifecycle source is present but migration 061 is deferred and there is no HTTP route; attachment modules are source-only with no S3/ClamAV runtime composition. Use the current implementation catalog and source manifest for current status. Branch-specific wiring statements above are historical. No tests, runtime, browser, PostgreSQL, S3, ClamAV or deployment acceptance was run.

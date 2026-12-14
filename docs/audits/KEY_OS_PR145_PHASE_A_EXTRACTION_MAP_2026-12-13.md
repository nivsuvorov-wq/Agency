# KEY OS — PR #145: Phase A extraction map

**Date:** 2026-12-13  
**Status:** static source review / extraction plan; no code imported by this document  
**Repository:** `nivsuvorov-wq/Agency`  
**PR:** [#145 — Twenty-inspired workspace foundation](https://github.com/nivsuvorov-wq/Agency/pull/145)  
**Donor branch:** `feature/key-os-twenty-workspace-foundation`  
**Current target:** `main`

## 1. Decision

Do not merge PR #145 as a whole and do not use its cumulative branch as the integration base.

At the time of this review, PR #145 contains 160 changed paths, approximately 24,617 additions and 191 deletions. Its donor branch compares to current `main` as **1,836 commits ahead / 62 behind**, with a divergent history and a 229-path cumulative comparison. A later implementation branch, `feature/key-os-phase2-won-milestone-ui`, compares to `main` as **5,292 commits ahead / 70 behind** (300 paths in the compare response). It contains a substantially evolved version of the same candidate application and later showing, buyer-feedback, signed-contract and document-handoff migrations. Neither branch is a safe merge base. A mergeable GitHub flag is not evidence that a branch is a safe product integration.

The PR contains valuable agency-domain slices, but it also combines unrelated platform capabilities, overlapping CRM/runtime changes, broad UI changes and conflicting migration numbers. Extract only bounded behavior onto a clean branch from the latest `main`, after dependency and source-of-truth reconciliation.

A direct path check confirmed that the current `main` does **not** contain the candidate-tree files `real-estate-catalog-repository.mjs`, `buyer-matching-repository.mjs`, `deal-lifecycle-repository.mjs` or migration `054_crm_showing_integrity.sql`; these files are present on `feature/key-os-phase2-won-milestone-ui`. Therefore the domain journey is not yet integrated into `main` at these paths. The later branch is the more evolved donor for the missing Phase A domain work, but its cumulative history must not be merged.

This document is an inventory and sequencing decision, not approval to apply migrations, deploy, run tests or import source code.

## 2. Phase A product boundary

The first product target is an operating agency of up to 10 people. The minimum business path is:

1. Manager creates/receives a lead and assigns it to an agent.
2. Agent qualifies the buyer and records requirements.
3. Agent searches available properties and prepares a shortlist.
4. Agent schedules a client meeting/showing and records its result and next step.
5. Manager confirms a booking against a canonical property.
6. The team tracks the transaction through the signed-contract milestone.
7. Owner/manager sees trustworthy sales and cash information from canonical sources.

Existing lead/auth/session foundations from PRs #163/#164 and the exact-money repository guard from #165 remain the current integrated baseline. Do not re-import those responsibilities from #145.

## 3. PR #145 capability disposition

| PR #145 capability | Phase | Decision | Reason / dependency |
|---|---|---|---|
| Real-estate catalogue: developers, projects, properties | A | Candidate for bounded extraction | Required canonical inventory; inspect current implementation before reuse |
| Buyer requirements and property shortlist | A | Candidate for bounded extraction | Directly supports qualification and property selection |
| Catalogue-to-requirement suggestions | A | Candidate, after parity review | Useful agent workflow; score is a transparent match ratio, not predictive ranking |
| Canonical booking-to-property linkage | A | Candidate for bounded extraction | Prevents free-text-only inventory booking; requires catalogue and transaction locking |
| Append-only deal lifecycle | A | Candidate, reconcile with later lifecycle work first | Booking is not the same as signed contract; current product roadmap has later lifecycle refinements |
| Calendar event / showing foundation | A | Reuse/extend existing calendar; do not import a second calendar | Showing must be one canonical client event, with attendance/result/follow-up |
| Meeting reminder jobs and scheduler | B | Defer | Worker, queue, scheduler and retry acceptance are not proven; reminders are not required to prove the first sales cycle |
| Lead table, timeline, relations, contact picker, lead editor | Existing baseline | Do not blindly re-import | Overlaps CRM/auth/runtime already integrated in #163/#164 and later work |
| Task agenda and task status UI | Existing baseline | Reuse | Avoid a second task model or status transition implementation |
| Saved views, nested filters and advanced grouping | B | Defer enhancements; preserve current implementation | First prove role scope and stable daily workspace |
| Generic object metadata / custom fields | B | Reuse existing foundation; no expansion | Avoid EAV rewrite and generic field-builder scope |
| Record page layouts, widgets and relation metadata | B | Reuse existing foundation; no universal page builder | Verify actual agency tasks before adding configuration UX |
| Global search | B | Defer expansion | Not a blocker for first sales cycle |
| Sales analytics | B | Defer broad analytics | First validate canonical funnel events and definitions |
| Marketing spend ledger / attribution | B | Defer | No approved source, budget process or attribution contract for initial 10-person team |
| Agent commission allocation and KPI plans | B | Defer self-service/configurable plans | Do not introduce a second Finance model; retain exact-money baseline and manager controls |
| Notification receipts | B | Defer | Not required for first working sales cycle |
| CRM workflow engine, graph compiler, versions, activation, executions, trigger outbox | C / frozen | Do not import | Generic automation expansion is explicitly frozen until a concrete agency process proves the need |
| Attachment subsystem and S3-compatible storage | B | Reconcile with later attachment/security work | Any real document storage requires private access, scanning/quarantine, retention and restore acceptance |
| Generic record page/widget builders | C | Defer | Platform expansion, not a Phase A business requirement |
| Architecture/marketing/workflow design documents | Reference only | Preserve, do not treat as executable scope | Existing roadmap and specialized audits supersede portions of the draft designs |

## 4. Migration collision register

The PR #145 donor branch contains duplicate migration prefixes inside its own changed-file set:

- `020_background_job_queue.sql` and `020_object_field_metadata.sql`
- `021_custom_field_values.sql` and `021_job_scheduler.sql`
- `022_crm_saved_views.sql` and `022_object_relation_metadata.sql`
- `023_real_estate_catalog.sql` and `023_record_relations.sql`

The migration runner currently sorts by numeric prefix and then filename, and its history records filenames/checksums. Therefore duplicate prefixes are not automatically duplicate migration identities; they do, however, leave dependency order implicit in lexical filename order and there is no semantic dependency registry in the inspected runner. This is deterministic but brittle and must be reviewed before extraction. The later implementation branch also contains duplicate migration prefixes `030_finance_audit_completeness.sql` / `030_notification_receipts.sql` and `061_deal_developer_document_handoff.sql` / `061_finance_accounts_transfers.sql`. Therefore the collision problem is not limited to PR #145. No migration from these branches may be copied or applied until the full sequence has been reconciled and an explicit dependency/order registry (or equivalent validated manifest) has been created.

Required pre-extraction work:

1. Inventory every migration already present in the selected current source branch and the exact `main` baseline.
2. Build a unique migration ID registry with explicit `depends_on`, preflight-only scripts, transactional behavior and checksums.
3. Resolve the 020–023 collisions without silently renumbering an already-applied migration.
4. Trace all foreign keys and repository/runtime imports for the catalogue → buyer requirements → booking → lifecycle chain.
5. Verify fresh-install and upgrade paths separately.
6. Confirm that later lifecycle migrations and signed-contract semantics supersede or extend the PR #145 version; do not restore an older transition graph.

Candidate domain dependency order (logical order only, not approved migration numbers):

`developers/projects/properties → buyer requirements/shortlists → canonical booking references → append-only deal lifecycle`.

The calendar/showing path must be mapped separately against the existing canonical calendar and later showing implementation; do not add a parallel showing table.

## 5. Source extraction boundaries

PR #145 source paths and the later implementation branch's evolved source are under the same candidate application tree:

`candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/`

Bounded domain modules to inspect as candidates:

- `sql/023_real_estate_catalog.sql`
- `sql/024_buyer_matching.sql`
- `sql/025_canonical_booking_inventory.sql`
- `sql/026_deal_lifecycle.sql`
- `src/real-estate-catalog-repository.mjs`
- `src/buyer-matching-repository.mjs`
- `src/deal-repository.mjs`
- `src/deal-lifecycle-repository.mjs`

Later branch additions that materially refine the Phase A journey and must be compared before choosing code:

- `src/crm-showing-feedback-repository.mjs`
- `src/buyer-matching-v2-evaluator.mjs` and `src/buyer-matching-explainer.mjs`
- `src/crm-calendar-event-repository.mjs` (showing/property linkage and command idempotency)
- migrations `054`, `055`, `057`, `062`, `063`, `065`, `066`, and the signed-contract/evidence migrations `067`–`073`

Cross-cutting dependencies that must be traced, not copied automatically:

- `src/first-slice-crm-runtime.mjs`
- `src/crm-http.mjs`
- `apps/local-admin/public/app.js`
- `apps/local-admin/public/styles.css`
- `apps/local-admin/src/event-core-auth-proxy.mjs`
- `sql/020_background_job_queue.sql`, `sql/021_job_scheduler.sql`, `sql/035_crm_calendar_events.sql`
- `src/background-job-repository.mjs`, `src/job-scheduler.mjs`, `src/crm-calendar-event-repository.mjs`

The runtime and Local Admin files are broad integration surfaces. A safe extraction must be a focused patch against the current canonical implementation, not a file replacement from the donor branch.

## 5A. Findings from the evolved Phase 2 implementation branch

The later branch is materially more advanced than the original PR #145 snapshot. Prefer its domain decisions as the current implementation evidence, subject to static and runtime acceptance:

- **Showing is an extension of the existing calendar event**, not a second showing aggregate. Migration 054 adds purpose, responsible agent and attendance result; 055 allows an event-linked recontact task without fabricating an interaction; 057 links one showing to multiple canonical properties/projects.
- **Showing feedback is append-only and versioned** (migrations 063/065). The repository restricts feedback to the responsible agent and held showings. Its current implementation imports `crm-workflow-trigger-outbox-repository.mjs`; this coupling must be traced and kept from turning on the frozen generic workflow engine merely to record buyer feedback.
- **Buyer matching v2 supersedes the simple equal-weight score** from the original PR #145 description. Migration 062 adds explicitness and per-criterion importance; the v2 evaluator exposes match/mismatch/unknown/unsupported criteria and explanations. Use this model as the candidate baseline, not the original ratio, after SQL/API/UI parity and permission review.
- **Signed contract is a commercial milestone, not a legal review.** Migration 056 initially required an attachment, migration 060 relaxed attachment evidence to optional, and migration 071 aligns the schema so `contract_signed` requires `signed_at` while a supporting attachment remains optional. This matches the product decision: manager confirmation from an authoritative developer update; no mandatory copied contract or legal approval queue.
- **Developer document handoff and deal document register are distinct.** Migration 061 extends the append-only lifecycle with handoff milestones; migration 066 adds manually created per-deal document items. Do not turn this into a generic legal-document platform or seeded checklist engine.
- The evolved lifecycle repository has a stricter explicit transition graph than the original PR #145 snapshot. Do not reintroduce the old transition graph or treat booking/registration/completion as the `won` milestone.

These are static source observations only. The evolved branch's presence of migrations and repositories does not establish that they were applied, tested, or accepted in a running environment.

## 6. Required acceptance before any Phase A import is called complete

- Catalogue reads and manager writes are authenticated, audited and scoped.
- Buyer requirement and shortlist operations are scoped to the lead's current owner/agency, idempotent and audited.
- Matching suggestions exclude unavailable/off-market inventory and already shortlisted properties; ranking inputs and limitations are visible.
- Booking locks the canonical property, rejects unavailable inventory, is idempotent and atomically records property history/audit.
- Deal lifecycle is append-only, serialized, scoped and consistent with the current signed-contract `won` milestone; booking or upload alone must not create `won`.
- Showing uses one canonical calendar event and has a verified attendance/result/follow-up path.
- Finance values remain decimal-safe; expected commission, received cash and payouts remain distinct.
- Role × record scope × action checks prove no cross-agent data leakage.
- Fresh-install and upgrade migration paths are reproducible.
- Browser/API/PostgreSQL acceptance is completed on synthetic data before pilot approval.

No tests, PostgreSQL, browser acceptance, migrations or deployment were executed as part of this static review. Do not describe the candidate functionality as validated or production-ready.

## 7. Next work sequence

1. Reconcile the current `main` baseline with `feature/key-os-phase2-won-milestone-ui` and the latest lifecycle/showing/attachment source refs. The latter is the most evolved implementation evidence currently identified, but it is highly divergent from `main`; treat it as a donor for bounded extraction, not a merge candidate.
2. Produce a path-level diff for the four domain slices (catalogue, buyer matching, booking, lifecycle) against the current canonical implementation.
3. Produce the migration registry and resolve the 020–023 collisions.
4. Select only missing Phase A behavior; create a clean integration branch from the latest `main`.
5. Implement focused patches, preserve donor branches/PRs, and update the integration register after each bounded import.
6. Do not open workflow-engine, marketing-attribution, generic builder or advanced analytics work until the first 10-person agency sales cycle is accepted.

## 8. Related decisions

- Product phase boundary: `docs/strategy/KEY_OS_PRODUCT_STRATEGY_AND_PHASED_ROADMAP_2026-12-13.md`
- Phase A readiness: `docs/audits/KEY_OS_PHASE_A_MVP_READINESS_AUDIT_2026-12-13.md`
- PR preservation register: `docs/audits/KEY_OS_PR_001_151_PRESERVATION_INTEGRATION_REGISTER_2026-12-13.md`
- Technical reconciliation: `docs/audits/KEY_OS_PR_1_151_FIRST_TECHNICAL_RECONCILIATION_2026-12-13.md`
- Donor roadmap: `docs/architecture/KEY_OS_DONOR_IMPLEMENTATION_MASTER_ROADMAP_2026-12-12.md`

**Owner decision:** this map narrows engineering scope. It does not authorize production data, migrations, deployment, external integrations or a pilot.


## 8. AP-00 current-main correction (2026-12-13)

The later AP-00 direct source review is authoritative for the current main baseline: `docs/audits/KEY_OS_AP00_BASELINE_PROVENANCE_FREEZE_2026-12-13.md`. It confirms that main already owns `020_crm_history_integrity.sql`; therefore the bounded catalogue donor migration `020_real_estate_catalog.sql` in PR #168 cannot be imported as numbered. The complete PR #145 donor filename inventory also reveals duplicate prefixes 020, 021, 022 and 023; the evolved phase2 branch adds duplicate prefixes 030 and 061. The dedicated catalogue, Buyer Matching v2, deal lifecycle and showing/property-link repositories remain donor-only/missing from main. Do not rely on older statements in this extraction map as evidence of main integration; use AP-00 plus the current traceability matrix.


## 9. Current-main ancestry and path correction — 2026-12-15

**This section supersedes the earlier PR-status, branch-divergence and “missing from main” statements above wherever they conflict.** The original extraction map remains historical provenance; it is not the current implementation authority or task order.

### 9.1 Live PR and ancestry facts

- PR #145 is **CLOSED / MERGED** (2026-12-13T22:01:39Z) into its declared base branch, feature/local-admin-task-status-actions. Base SHA: 3563e70c7eecfca8e4adaacbe2cc049fbcdc1a1a. Head branch: feature/key-os-twenty-workspace-foundation. Head SHA: 27124329e1b2cd1e0f994f1a0991fbcebb117a45. Merge commit: 6942d8a799cf8239c103b4f951b240ebb8510f81.
- PR #151 is **CLOSED / UNMERGED**. Its base is feature/key-os-twenty-workspace-foundation at 27124329e1b2cd1e0f994f1a0991fbcebb117a45; its head is feature/key-os-workflow-steps-integrated at 1fa2084685d6b5cb7eb2436139e1cf3542be9880.
- At current main 3d9e6e67141478c7829a175774a99d3c831e23d7, PR #145's head and merge commit are ancestors of main (main is respectively 4,680 and 4,679 commits ahead, 0 behind). PR #151's head is also an ancestor of main (6,207 ahead, 0 behind). Thus these PRs' commit histories are reachable from main even though PR #145 merged into a feature branch and PR #151 itself did not merge.
- The earlier 1,836/62 and 5,292/70 branch comparisons are historical snapshots, not current ancestry status.

### 9.2 Current-main source-path correction

The following paths are present in the current main tree. Presence does not imply full workflow wiring or acceptance:

| Capability / artifact | Current-main path | Current status |
|---|---|---|
| Developer/project/property catalogue repository | candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/real-estate-catalog-repository.mjs | SOURCE + MOUNTED IN EVENT CORE / BFF ROUTE WIRED / NOT ACCEPTED. See Main Implementation Catalog §4.4. |
| Buyer Matching repository | candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/buyer-matching-repository.mjs | SOURCE + RUNTIME/HTTP/BFF/UI IN MAIN / NOT ACCEPTED. Migrations 024–025 are in the active manifest but have not been applied. See §4.5. |
| Deal lifecycle repository | candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/src/deal-lifecycle-repository.mjs | PARTIAL SOURCE / NOT MOUNTED. The full booking/deal/document workflow is not accepted. See §4.7. |
| Showing integrity migration | candidate/KEY_OS_UNIFIED_INTEGRATION_CANDIDATE_2026-10-25/apps/event-core/server/sql/deferred/pr151/054_crm_showing_integrity.sql | DEFERRED / NOT ACTIVE. It is preserved under deferred/pr151 and is not in the active migration manifest 001–025. |

The earlier statement that these repository files and migration 054 are absent from main is superseded. Do not re-import these files merely because the historical extraction map described them as donor-only. Do not treat source presence or ancestry as proof of runtime, PostgreSQL, browser or production acceptance.

### 9.3 Current authority and disposition

- Current task order and release boundary: docs/releases/KEY_OS_FIRST_AGENCY_RELEASE_CONTROL_2026-12-12.md.
- Current source presence and wiring: docs/architecture/KEY_OS_MAIN_IMPLEMENTATION_CATALOG_2026-12-14.md §§4.4–4.7 and docs/architecture/KEY_OS_MAIN_SOURCE_MANIFEST_2026-12-14.json.
- PR #151 path, SQL and document provenance: docs/audits/REPOSITORY_CLEANUP_INVENTORY_2026-12-14.md §§9.2–9.7 and §13.
- Preserve PR #145 and #151 history/refs as provenance. Do not wholesale merge, restore old trees, or duplicate already-present source. No tests, CI, migrations, database operations, deployment or application-code changes were performed for this correction.
